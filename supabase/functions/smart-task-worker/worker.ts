const router = "https://router.huggingface.co";
export const resultBucket = "smart-task-results";
const imageModelPath = "/fal-ai/flux/schnell";
const textModel = "Qwen/Qwen3-32B:deepinfra";
const bodyLimit = 16_384;
const imageLimit = 8 * 1024 * 1024;
const providerJsonLimit = Math.ceil(imageLimit * 4 / 3) + 8192;
const providerTimeoutMs = 85_000;
const dataApiTimeoutMs = 8_000;
const uuidPattern =
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

type RecordValue = Record<string, unknown>;
type Runtime = {
  fetch: typeof fetch;
  waitUntil?: (work: Promise<void>) => void;
  sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  log: (code: string) => void;
};
type Config = {
  webhookSecret: string;
  supabaseUrl: string;
  serviceKey: string;
  hfToken: string;
};
type Task = {
  id: string;
  user_id: string;
  task_type: string;
  input_data: unknown;
  lease_token: string;
};
type Result = {
  p_output_path?: string;
  p_output_text?: string;
  p_error_code?: string;
  p_retryable?: boolean;
};
type ImageFormat = { extension: "jpg" | "png" | "webp"; type: string };

class TaskError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(code: string, retryable = false) {
    super(code);
    this.code = code;
    this.retryable = retryable;
  }
}

function object(value: unknown): RecordValue | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as RecordValue
    : undefined;
}

function uuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function reply(status: number, body: RecordValue): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function readBytes(
  body: Request | Response,
  limit: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const length = body.headers.get("content-length");
  if (length && Number(length) > limit) throw new TaskError("BODY_TOO_LARGE");
  if (!body.body) throw new TaskError("INVALID_BODY");
  const reader = body.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new TaskError("BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return data;
}

async function readJson(
  body: Request | Response,
  limit: number,
): Promise<unknown> {
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(
      await readBytes(body, limit),
    ),
  );
}

async function matchesSecret(header: string, secret: string): Promise<boolean> {
  if (header.length > 512) return false;
  const encode = new TextEncoder();
  const [left, right] = await Promise.all(
    [header, secret].map(async (value) =>
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", encode.encode(value)),
      )
    ),
  );
  let difference = 0;
  for (let i = 0; i < left.length; ++i) difference |= left[i] ^ right[i];
  return difference === 0;
}

function payloadId(value: unknown): string | null {
  const payload = object(value);
  if (!payload) throw new TaskError("INVALID_BODY");
  if (Object.keys(payload).length === 0) return null;
  if (Object.keys(payload).length === 1 && uuid(payload.task_id)) {
    return payload.task_id;
  }
  const record = object(payload.record);
  if (
    payload.type === "INSERT" && payload.schema === "public" &&
    payload.table === "smart_tasks" && uuid(record?.id)
  ) {
    return record.id;
  }
  throw new TaskError("INVALID_BODY");
}

function taskFrom(value: unknown): Task | null {
  if (Array.isArray(value) && value.length === 0) return null;
  const row = Array.isArray(value) && value.length === 1
    ? object(value[0])
    : undefined;
  if (
    !row || !uuid(row.id) || !uuid(row.user_id) || !uuid(row.lease_token) ||
    typeof row.task_type !== "string"
  ) {
    throw new TaskError("CLAIM_RESPONSE");
  }
  return {
    id: row.id,
    user_id: row.user_id,
    task_type: row.task_type,
    lease_token: row.lease_token,
    input_data: row.input_data,
  };
}

function taskPrompt(value: unknown): string {
  const input = object(value);
  const prompt = typeof input?.prompt === "string" ? input.prompt.trim() : "";
  if (
    !prompt || Array.from(prompt).length > 2000 ||
    Object.keys(input ?? {}).length !== 1
  ) {
    throw new TaskError("INVALID_INPUT");
  }
  return prompt;
}

function imageFormat(bytes: Uint8Array): ImageFormat {
  const hasBytes = (at: number, pattern: number[]) =>
    pattern.every((byte, index) => bytes[at + index] === byte);
  if (
    bytes.byteLength >= 33 && hasBytes(0, [137, 80, 78, 71, 13, 10, 26, 10])
  ) {
    return { extension: "png", type: "image/png" };
  }
  if (
    bytes.byteLength >= 20 && hasBytes(0, [255, 216, 255]) &&
    hasBytes(bytes.byteLength - 2, [255, 217])
  ) {
    return { extension: "jpg", type: "image/jpeg" };
  }
  if (
    bytes.byteLength >= 20 && hasBytes(0, [82, 73, 70, 70]) &&
    hasBytes(8, [87, 69, 66, 80])
  ) {
    return { extension: "webp", type: "image/webp" };
  }
  throw new TaskError("PROVIDER_OUTPUT");
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

function adminHeaders(key: string, extra?: Record<string, string>): Headers {
  const headers = new Headers(extra);
  headers.set("apikey", key);
  // Legacy keys are JWTs; managed sb_secret keys are authenticated by the API gateway.
  if (!key.startsWith("sb_secret_")) {
    headers.set("Authorization", "Bearer " + key);
  }
  return headers;
}

async function rpc(
  config: Config,
  runtime: Runtime,
  name: string,
  body: RecordValue,
): Promise<unknown> {
  const response = await runtime.fetch(
    config.supabaseUrl + "/rest/v1/rpc/" + name,
    {
      method: "POST",
      headers: adminHeaders(config.serviceKey, {
        "Content-Type": "application/json",
      }),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(dataApiTimeoutMs),
      redirect: "error",
    },
  );
  if (!response.ok) {
    await response.body?.cancel();
    throw new TaskError("DATABASE_" + response.status);
  }
  return readJson(response, 32_768);
}

async function providerJson(
  config: Config,
  runtime: Runtime,
  path: string,
  signal: AbortSignal,
  input?: RecordValue,
  max = 64_000,
): Promise<unknown> {
  let response: Response;
  try {
    response = await runtime.fetch(router + path, {
      method: input ? "POST" : "GET",
      headers: {
        "Authorization": "Bearer " + config.hfToken,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: input ? JSON.stringify(input) : undefined,
      signal,
      redirect: "error",
    });
  } catch {
    // A transport failure may occur after a provider accepted paid work. Never
    // silently submit the same prompt again in response to this condition.
    throw new TaskError(
      signal.aborted ? "PROVIDER_TIMEOUT" : "PROVIDER_CONNECTION",
    );
  }
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 402) throw new TaskError("PROVIDER_CREDITS");
    if (response.status === 401 || response.status === 403) {
      throw new TaskError("PROVIDER_ACCESS");
    }
    if (response.status === 429) throw new TaskError("PROVIDER_LIMIT", !!input);
    if (response.status === 422 || response.status === 400) {
      throw new TaskError("PROVIDER_REJECTED");
    }
    throw new TaskError("PROVIDER_UNAVAILABLE");
  }
  try {
    return await readJson(response, max);
  } catch {
    throw new TaskError(
      signal.aborted ? "PROVIDER_TIMEOUT" : "PROVIDER_OUTPUT",
    );
  }
}

async function fetchImage(
  value: unknown,
  runtime: Runtime,
  signal: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof value !== "string" || value.length > providerJsonLimit) {
    throw new TaskError("PROVIDER_OUTPUT");
  }
  const data = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/
    .exec(value)?.[1];
  if (data) {
    if (data.length > Math.ceil(imageLimit / 3) * 4) {
      throw new TaskError("BODY_TOO_LARGE");
    }
    const decoded = atob(data);
    if (decoded.length > imageLimit) throw new TaskError("BODY_TOO_LARGE");
    const bytes = new Uint8Array(decoded.length);
    for (let i = 0; i < bytes.length; ++i) bytes[i] = decoded.charCodeAt(i);
    return bytes;
  }
  // Legacy Fal responses may return managed media instead of inline data.
  const url = new URL(value);
  if (
    url.protocol !== "https:" || url.port || url.username || url.password ||
    (url.hostname !== "fal.media" && !url.hostname.endsWith(".fal.media"))
  ) {
    throw new TaskError("PROVIDER_OUTPUT");
  }
  const response = await runtime.fetch(url, { signal, redirect: "error" });
  if (!response.ok) {
    await response.body?.cancel();
    throw new TaskError("PROVIDER_OUTPUT");
  }
  return readBytes(response, imageLimit);
}

async function renderRoom(
  config: Config,
  runtime: Runtime,
  prompt: string,
  signal: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  const route = "/fal-ai";
  const queue = "?_subdomain=queue";
  const start = object(
    await providerJson(
      config,
      runtime,
      route + imageModelPath + queue,
      signal,
      {
        prompt:
          "Photo-realistic furniture interior concept based on this brief: " +
          prompt,
        image_size: { width: 1024, height: 768 },
        num_images: 1,
        num_inference_steps: 4,
        enable_safety_checker: true,
        output_format: "jpeg",
        sync_mode: true,
      },
    ),
  );
  const requestId = start?.request_id;
  if (!uuid(requestId) || typeof start?.response_url !== "string") {
    throw new TaskError("PROVIDER_OUTPUT");
  }
  const completion = new URL(start.response_url);
  const allowedPaths = [
    "/fal-ai/flux/requests/" + requestId,
    imageModelPath + "/requests/" + requestId,
  ];
  if (
    completion.origin !== "https://queue.fal.run" || completion.username ||
    completion.password ||
    completion.search || completion.hash ||
    !allowedPaths.includes(completion.pathname)
  ) {
    throw new TaskError("PROVIDER_OUTPUT");
  }
  const path = route + completion.pathname;
  let status = start.status;
  while (status !== "COMPLETED") {
    if (status !== "IN_QUEUE" && status !== "IN_PROGRESS") {
      throw new TaskError("PROVIDER_OUTPUT");
    }
    await runtime.sleep(1200, signal);
    status = object(
      await providerJson(config, runtime, path + "/status" + queue, signal),
    )?.status;
  }
  const output = object(
    await providerJson(
      config,
      runtime,
      path + queue,
      signal,
      undefined,
      providerJsonLimit,
    ),
  );
  if (
    Array.isArray(output?.has_nsfw_concepts) &&
    output.has_nsfw_concepts[0] === true
  ) {
    throw new TaskError("PROVIDER_REJECTED");
  }
  return fetchImage(
    Array.isArray(output?.images) ? object(output.images[0])?.url : undefined,
    runtime,
    signal,
  );
}

async function suggestDecor(
  config: Config,
  runtime: Runtime,
  prompt: string,
  signal: AbortSignal,
): Promise<string> {
  const response = object(
    await providerJson(config, runtime, "/v1/chat/completions", signal, {
      model: textModel,
      messages: [
        {
          role: "system",
          content:
            "Give concise, practical suggestions for furniture placement and decoration in the user's language. Respond in plain text. Do not assume exact room dimensions or certify structural, electrical, or building safety.",
        },
        { role: "user", content: prompt + "\n/no_think" },
      ],
      stream: false,
      max_tokens: 700,
      temperature: 0.45,
    }),
  );
  const message = Array.isArray(response?.choices)
    ? object(object(response.choices[0])?.message)
    : undefined;
  const content = typeof message?.content === "string"
    ? message.content.replace(/^\s*<think>[\s\S]*?<\/think>\s*/i, "").trim()
    : "";
  if (!content) throw new TaskError("PROVIDER_OUTPUT");
  return Array.from(content).slice(0, 8000).join("");
}

async function saveImage(
  config: Config,
  runtime: Runtime,
  task: Task,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const format = imageFormat(bytes);
  const path =
    `${task.user_id}/${task.id}/${task.lease_token}.${format.extension}`;
  const response = await runtime.fetch(
    config.supabaseUrl + "/storage/v1/object/" + resultBucket + "/" + path,
    {
      method: "POST",
      headers: adminHeaders(config.serviceKey, {
        "Content-Type": format.type,
        "x-upsert": "false",
        "Cache-Control": "private, no-store",
      }),
      body: bytes,
      signal: AbortSignal.timeout(dataApiTimeoutMs),
      redirect: "error",
    },
  );
  await response.body?.cancel();
  if (!response.ok) throw new TaskError("OUTPUT_STORAGE");
  return path;
}

async function removeOrphan(
  config: Config,
  runtime: Runtime,
  path: string,
): Promise<void> {
  try {
    const response = await runtime.fetch(
      config.supabaseUrl + "/storage/v1/object/" + resultBucket,
      {
        method: "DELETE",
        headers: adminHeaders(config.serviceKey, {
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({ prefixes: [path] }),
        signal: AbortSignal.timeout(dataApiTimeoutMs),
        redirect: "error",
      },
    );
    await response.body?.cancel();
    if (!response.ok) runtime.log("ORPHAN_CLEANUP");
  } catch {
    runtime.log("ORPHAN_CLEANUP");
  }
}

async function runTask(
  config: Config,
  runtime: Runtime,
  task: Task,
): Promise<void> {
  const signal = AbortSignal.timeout(providerTimeoutMs);
  let result: Result;
  try {
    const prompt = taskPrompt(task.input_data);
    if (task.task_type === "room_render") {
      const image = await renderRoom(config, runtime, prompt, signal);
      result = { p_output_path: await saveImage(config, runtime, task, image) };
    } else if (task.task_type === "decor_suggestion") {
      result = {
        p_output_text: await suggestDecor(config, runtime, prompt, signal),
      };
    } else {
      throw new TaskError("UNKNOWN_TASK_TYPE");
    }
  } catch (error) {
    const code = error instanceof TaskError
      ? error.code
      : signal.aborted
      ? "PROVIDER_TIMEOUT"
      : "WORKER_INTERNAL";
    result = {
      p_error_code: code,
      p_retryable: error instanceof TaskError && error.retryable,
    };
  }
  const body = {
    p_task_id: task.id,
    p_lease_token: task.lease_token,
    ...result,
  };
  try {
    const finished = await rpc(config, runtime, "finish_smart_task", body);
    if (finished === false && result.p_output_path) {
      await removeOrphan(config, runtime, result.p_output_path);
    }
    if (typeof finished !== "boolean") runtime.log("FINISH_RESPONSE");
  } catch {
    // Retrying only the database acknowledgement never resubmits inference.
    // On an ambiguous acknowledgement preserve the private output object.
    try {
      await rpc(config, runtime, "finish_smart_task", body);
    } catch {
      runtime.log("FINISH_UNAVAILABLE");
    }
  }
}

export function makeSmartWorker(
  config: Config,
  overrides: Partial<Runtime> = {},
) {
  const runtime: Runtime = {
    fetch: globalThis.fetch,
    sleep: delay,
    log: (code) => console.warn("smart-task-worker", code),
    ...overrides,
  };
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return reply(405, { error: "METHOD" });
    if (config.webhookSecret.length < 32 || config.webhookSecret.length > 512) {
      return reply(503, { error: "WORKER_DISABLED" });
    }
    if (
      !await matchesSecret(
        request.headers.get("x-smart-worker-secret") ?? "",
        config.webhookSecret,
      )
    ) {
      return reply(401, { error: "AUTH" });
    }
    if (!config.supabaseUrl || !config.serviceKey || !config.hfToken) {
      return reply(503, { error: "WORKER_DISABLED" });
    }
    let taskId: string | null;
    try {
      taskId = payloadId(await readJson(request, bodyLimit));
    } catch {
      return reply(400, { error: "INVALID_BODY" });
    }
    let task: Task | null;
    try {
      task = taskFrom(
        await rpc(config, runtime, "claim_smart_task", { p_task_id: taskId }),
      );
    } catch {
      return reply(503, { error: "QUEUE_UNAVAILABLE" });
    }
    if (!task) return reply(200, { accepted: false });
    const work = runTask(config, runtime, task);
    if (runtime.waitUntil) runtime.waitUntil(work);
    else await work;
    return reply(202, { accepted: true });
  };
}
