const captureLimit = 8 * 1024 * 1024;
const modelLimit = 24 * 1024 * 1024;
const maxProviderResponse = (modelLimit * 4) / 3 + 8192;
const decoder = new TextDecoder("utf-8", { fatal: true });
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const suffixes = new Map([["image/jpeg", "jpg"], ["image/png", "png"], [
  "image/webp",
  "webp",
]]);

type Config = {
  projectUrl: string;
  serviceKey: string;
  workerSecret: string;
  providerUrl: string;
  providerToken: string;
  providerSecret?: string;
};
type Runtime = {
  fetch?: typeof fetch;
  waitUntil?: (task: Promise<void>) => void;
  log?: (code: string) => void;
};
type Job = {
  id: string;
  user_id: string;
  capture_path: string;
  capture_mime: string;
  lease_token: string;
  provider_ticket: string | null;
};
type Dict = Record<string, unknown>;

class ScanError extends Error {
  readonly code: string;
  readonly retry: boolean;
  constructor(code: string, retry = false) {
    super(code);
    this.code = code;
    this.retry = retry;
  }
}

function uuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function object(value: unknown): Dict | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Dict
    : null;
}

function cleanOrigin(raw: string, provider = false): string {
  try {
    const url = new URL(raw);
    if (
      url.username || url.password || url.pathname !== "/" || url.search ||
      url.hash
    ) return "";
    if (
      provider &&
      (url.protocol !== "https:" || url.port ||
        !/^[a-z0-9-]+\.hf\.space$/.test(url.hostname))
    ) return "";
    if (
      !provider && url.protocol !== "https:" &&
      (url.protocol !== "http:" ||
        !["localhost", "127.0.0.1", "kong"].includes(url.hostname))
    ) return "";
    return url.origin;
  } catch {
    return "";
  }
}

async function sameSecret(value: string, secret: string): Promise<boolean> {
  if (value.length > 256) return false;
  const encoder = new TextEncoder();
  const digests = await Promise.all(
    [value, secret].map(async (entry) =>
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", encoder.encode(entry)),
      )
    ),
  );
  let difference = 0;
  for (let i = 0; i < 32; i++) difference |= digests[0][i] ^ digests[1][i];
  return difference === 0;
}

async function bytes(
  message: Request | Response,
  limit: number,
): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(message.headers.get("content-length")) > limit) {
    throw new ScanError("SCAN_BODY_TOO_LARGE");
  }
  if (!message.body) throw new ScanError("SCAN_INVALID_RESPONSE");
  const reader = message.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        throw new ScanError("SCAN_BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(size);
  let position = 0;
  for (const chunk of chunks) {
    result.set(chunk, position);
    position += chunk.byteLength;
  }
  return result;
}

async function json(
  message: Request | Response,
  limit = 16_384,
): Promise<unknown> {
  return JSON.parse(decoder.decode(await bytes(message, limit)));
}

function ascii(input: Uint8Array, start: number, count: number): string {
  return String.fromCharCode(...input.subarray(start, start + count));
}

function toBase64(input: Uint8Array): string {
  const chunks: string[] = [];
  // Keep each non-final block a multiple of three to avoid intermediate padding.
  for (let start = 0; start < input.length; start += 0x6000) {
    chunks.push(btoa(ascii(input, start, 0x6000)));
  }
  return chunks.join("");
}

function fromBase64(input: string): Uint8Array<ArrayBuffer> {
  const decoded = atob(input);
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index++) {
    bytes[index] = decoded.charCodeAt(index);
  }
  return bytes;
}

export function validCapture(input: Uint8Array, mime: string): boolean {
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const sizeOk = (w: number, h: number) =>
    w > 0 && h > 0 && w <= 4096 && h <= 4096;
  if (input.length < 25 || input.length > captureLimit) return false;
  if (mime === "image/png") {
    return view.getUint32(0) === 0x89504e47 &&
      view.getUint32(4) === 0x0d0a1a0a &&
      view.getUint32(8) === 13 && ascii(input, 12, 4) === "IHDR" &&
      sizeOk(view.getUint32(16), view.getUint32(20));
  }
  if (mime === "image/jpeg") {
    if (view.getUint16(0) !== 0xffd8) return false;
    for (let index = 2; index + 4 < input.length;) {
      if (input[index++] !== 0xff) return false;
      while (input[index] === 0xff) index++;
      if (index + 2 >= input.length) return false;
      const marker = input[index++];
      const length = view.getUint16(index);
      if (length < 2 || index + length > input.length || marker === 0xda) {
        return false;
      }
      if (
        [
          0xc0,
          0xc1,
          0xc2,
          0xc3,
          0xc5,
          0xc6,
          0xc7,
          0xc9,
          0xca,
          0xcb,
          0xcd,
          0xce,
          0xcf,
        ].includes(marker)
      ) {
        return length >= 8 &&
          sizeOk(view.getUint16(index + 5), view.getUint16(index + 3));
      }
      index += length;
    }
    return false;
  }
  if (
    mime !== "image/webp" || ascii(input, 0, 4) !== "RIFF" ||
    ascii(input, 8, 4) !== "WEBP" ||
    view.getUint32(4, true) + 8 !== input.length
  ) return false;
  const chunk = ascii(input, 12, 4);
  if (chunk === "VP8X" && input.length >= 30 && !(input[20] & 2)) {
    const u24 = (at: number) =>
      input[at] | input[at + 1] << 8 | input[at + 2] << 16;
    return sizeOk(1 + u24(24), 1 + u24(27));
  }
  if (chunk === "VP8L" && input[20] === 0x2f) {
    const bits = view.getUint32(21, true);
    return sizeOk(1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff));
  }
  return chunk === "VP8 " && input.length >= 30 && input[23] === 0x9d &&
    input[24] === 1 && input[25] === 0x2a &&
    sizeOk(
      view.getUint16(26, true) & 0x3fff,
      view.getUint16(28, true) & 0x3fff,
    );
}

export function validModel(data: Uint8Array): boolean {
  if (
    data.length < 36 || data.length > modelLimit || ascii(data, 0, 4) !== "glTF"
  ) return false;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const jsonLength = view.getUint32(12, true);
  const bin = 20 + jsonLength;
  if (
    view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== data.length ||
    !jsonLength || jsonLength % 4 || jsonLength > 2 * 1024 * 1024 ||
    bin + 8 > data.length || ascii(data, 16, 4) !== "JSON"
  ) return false;
  const binLength = view.getUint32(bin, true);
  if (
    !binLength || binLength % 4 || binLength + bin + 8 !== data.length ||
    ascii(data, bin + 4, 4) !== "BIN\0"
  ) return false;
  try {
    const model = object(JSON.parse(decoder.decode(data.subarray(20, bin))));
    if (
      object(model?.asset)?.version !== "2.0" ||
      !Array.isArray(model?.meshes) || !model.meshes.length ||
      !Array.isArray(model.buffers) || model.buffers.length !== 1
    ) return false;
    const length = object(model.buffers[0])?.byteLength;
    if (
      typeof length !== "number" || !Number.isInteger(length) || length <= 0 ||
      binLength < length || binLength - length > 3
    ) return false;
    if (!Array.isArray(model.bufferViews) || !Array.isArray(model.accessors)) {
      return false;
    }
    for (const entry of model.bufferViews) {
      const item = object(entry);
      const start = item?.byteOffset ?? 0;
      const size = item?.byteLength;
      if (
        item?.buffer !== 0 || typeof start !== "number" ||
        typeof size !== "number" ||
        !Number.isInteger(start) || !Number.isInteger(size) || start < 0 ||
        size <= 0 || start + size > length
      ) return false;
    }
    let elementCount = 0;
    for (const entry of model.accessors) {
      const count = object(entry)?.count;
      if (
        typeof count !== "number" || !Number.isInteger(count) || count <= 0 ||
        count > 2_000_000
      ) return false;
      elementCount += count;
      if (elementCount > 12_000_000) return false;
    }
    for (const entry of model.meshes) {
      const primitives = object(entry)?.primitives;
      if (!Array.isArray(primitives) || !primitives.length) return false;
      for (const part of primitives) {
        const position = object(object(part)?.attributes)?.POSITION;
        if (
          typeof position !== "number" || !Number.isInteger(position) ||
          !model.accessors[position]
        ) return false;
      }
    }
    // Only embedded buffers and textures. Untrusted remote resources must never reach a viewer.
    const nodes: unknown[] = [model];
    while (nodes.length) {
      const value = nodes.pop();
      if (Array.isArray(value)) {
        for (const entry of value) nodes.push(entry);
      } else if (value && typeof value === "object") {
        if (Object.hasOwn(value, "uri")) return false;
        for (const child of Object.values(value)) nodes.push(child);
      }
    }
    return true;
  } catch {
    return false;
  }
}

function jobFrom(value: unknown): Job | null {
  if (!Array.isArray(value) || !value.length) return null;
  const job = object(value[0]);
  if (
    !job || !uuid(job.id) || !uuid(job.user_id) || !uuid(job.lease_token) ||
    (job.provider_ticket !== null && !uuid(job.provider_ticket)) ||
    typeof job.capture_mime !== "string" ||
    !suffixes.has(job.capture_mime) ||
    job.capture_path !==
      `${job.user_id}/${job.id}/original.${suffixes.get(job.capture_mime)}`
  ) {
    throw new ScanError("SCAN_INVALID_JOB");
  }
  return job as Job;
}

export function makeScanner(config: Config, runtime: Runtime = {}) {
  const fetcher = runtime.fetch ?? fetch;
  const log = runtime.log ?? ((code: string) => console.warn(code));
  const project = cleanOrigin(config.projectUrl);
  const provider = cleanOrigin(config.providerUrl, true);
  const admin = {
    apikey: config.serviceKey,
    ...(config.serviceKey.startsWith("sb_secret_")
      ? {}
      : { authorization: `Bearer ${config.serviceKey}` }),
  };
  const providerAuth = {
    authorization: `Bearer ${config.providerToken}`,
    ...(config.providerSecret
      ? { "x-mark-scanner-key": config.providerSecret }
      : {}),
  };

  function request(url: string, init: RequestInit, timeout = 12_000) {
    return fetcher(url, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(timeout),
    });
  }

  async function rpc(name: string, body: Dict): Promise<unknown> {
    const res = await request(`${project}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { ...admin, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new ScanError("SCAN_DATABASE_UNAVAILABLE");
    return json(res);
  }

  async function removeObject(bucket: string, path: string): Promise<void> {
    try {
      const res = await request(`${project}/storage/v1/object/${bucket}`, {
        method: "DELETE",
        headers: { ...admin, "content-type": "application/json" },
        body: JSON.stringify({ prefixes: [path] }),
      });
      if (!res.ok) log("SCAN_STORAGE_CLEANUP");
    } catch {
      log("SCAN_STORAGE_CLEANUP");
    }
  }

  function finish(job: Job, fields: Dict) {
    return rpc("finish_furniture_scan", {
      p_scan_id: job.id,
      p_lease_token: job.lease_token,
      ...fields,
    });
  }

  async function send(job: Job) {
    let capture: Uint8Array<ArrayBuffer>;
    try {
      const res = await request(
        `${project}/storage/v1/object/authenticated/raw-captures/${job.capture_path}`,
        { headers: admin },
      );
      if (!res.ok) {
        throw new ScanError(
          "SCAN_CAPTURE_UNAVAILABLE",
          res.status >= 500 || res.status === 429,
        );
      }
      capture = await bytes(res, captureLimit);
    } catch (error) {
      if (error instanceof ScanError) throw error;
      throw new ScanError("SCAN_CAPTURE_UNAVAILABLE", true);
    }
    if (!validCapture(capture, job.capture_mime)) {
      throw new ScanError("SCAN_INVALID_IMAGE");
    }
    const active = await rpc("begin_furniture_scan_send", {
      p_scan_id: job.id,
      p_lease_token: job.lease_token,
    });
    if (active !== true) return;
    let ticket: unknown;
    try {
      const result = await request(`${provider}/send`, {
        method: "POST",
        headers: { ...providerAuth, "content-type": "application/json" },
        body: JSON.stringify({
          image: toBase64(capture),
          remove_background: true,
          texture: true,
          type: "glb",
        }),
      }, 18_000);
      if (result.status === 429) {
        throw new ScanError("SCAN_PROVIDER_BUSY", true);
      }
      if ([400, 401, 403, 404, 413, 422].includes(result.status)) {
        throw new ScanError("SCAN_PROVIDER_REJECTED");
      }
      if (result.ok) ticket = object(await json(result))?.uid;
    } catch (error) {
      if (
        error instanceof ScanError &&
        ["SCAN_PROVIDER_BUSY", "SCAN_PROVIDER_REJECTED"].includes(error.code)
      ) throw error;
      throw new ScanError("SCAN_SUBMISSION_UNKNOWN");
    }
    if (!uuid(ticket)) throw new ScanError("SCAN_SUBMISSION_UNKNOWN");
    await finish(job, { p_ticket: ticket });
  }

  async function poll(job: Job) {
    let status: Dict | null;
    try {
      const res = await request(`${provider}/status/${job.provider_ticket}`, {
        headers: providerAuth,
      }, 24_000);
      if (res.status === 404) throw new ScanError("SCAN_PROVIDER_JOB_LOST");
      if (!res.ok) {
        throw new ScanError(
          "SCAN_PROVIDER_UNAVAILABLE",
          res.status === 429 || res.status >= 500,
        );
      }
      status = object(await json(res, maxProviderResponse));
    } catch (error) {
      if (error instanceof ScanError) throw error;
      throw new ScanError("SCAN_PROVIDER_UNAVAILABLE", true);
    }
    if (
      status?.status === "queued" || status?.status === "processing" ||
      status?.status === "texturing"
    ) {
      await finish(job, { p_ticket: job.provider_ticket });
      return;
    }
    if (status?.status === "failed" || status?.status === "error") {
      throw new ScanError("SCAN_PROVIDER_FAILED");
    }
    if (
      status?.status !== "completed" ||
      typeof status.model_base64 !== "string" ||
      status.model_base64.length > modelLimit * 4 / 3
    ) {
      throw new ScanError("SCAN_INVALID_MODEL");
    }
    let model: Uint8Array<ArrayBuffer>;
    try {
      model = fromBase64(status.model_base64);
    } catch {
      throw new ScanError("SCAN_INVALID_MODEL");
    }
    if (!validModel(model)) throw new ScanError("SCAN_INVALID_MODEL");
    const path = `${job.user_id}/${job.id}/${job.lease_token}.glb`;
    try {
      const saved = await request(
        `${project}/storage/v1/object/furniture-models/${path}`,
        {
          method: "POST",
          headers: {
            ...admin,
            "content-type": "model/gltf-binary",
            "cache-control": "max-age=60",
            "x-upsert": "false",
          },
          body: model,
        },
        25_000,
      );
      if (!saved.ok) throw new ScanError("SCAN_MODEL_STORAGE", true);
    } catch {
      throw new ScanError("SCAN_MODEL_STORAGE", true);
    }
    // Delete only on a definitively stale/revoked write. An unknown DB response can already be committed.
    const committed = await finish(job, { p_model_path: path });
    if (committed === false) await removeObject("furniture-models", path);
    if (committed === true) {
      await removeObject("raw-captures", job.capture_path);
    }
  }

  async function run(scanId: string | null) {
    const job = jobFrom(
      await rpc("claim_furniture_scan", { p_scan_id: scanId }),
    );
    if (!job) return;
    try {
      if (job.provider_ticket) await poll(job);
      else await send(job);
    } catch (error) {
      const failure = error instanceof ScanError ? error : new ScanError(
        "SCAN_WORKER_UNAVAILABLE",
        Boolean(job.provider_ticket),
      );
      // Leave an unresolved database operation for lease recovery instead of overwriting a possible success.
      if (failure.code === "SCAN_DATABASE_UNAVAILABLE") {
        log(failure.code);
        return;
      }
      const settled = await finish(job, {
        p_error_code: failure.code,
        p_retry: failure.retry,
      });
      if (settled === true && !failure.retry) {
        await removeObject("raw-captures", job.capture_path);
      }
    }
  }

  const response = (status: number, code: string) =>
    Response.json({ code }, {
      status,
      headers: { "cache-control": "no-store" },
    });
  return async (req: Request): Promise<Response> => {
    if (req.method !== "POST") return response(405, "METHOD_NOT_ALLOWED");
    if (
      config.workerSecret.length < 32 || config.workerSecret.length > 256 ||
      !await sameSecret(
        req.headers.get("x-scanner-secret") ?? "",
        config.workerSecret,
      )
    ) return response(401, "UNAUTHORIZED");
    if (!project || !provider || !config.providerToken || !config.serviceKey) {
      return response(503, "SCANNER_NOT_CONFIGURED");
    }
    let scanId: string | null = null;
    try {
      const args = object(await json(req, 2048));
      if (
        !args ||
        (Object.keys(args).length &&
          !(Object.keys(args).length === 1 && uuid(args.scan_id)))
      ) throw Error();
      if (uuid(args.scan_id)) scanId = args.scan_id;
    } catch {
      return response(400, "INVALID_BODY");
    }
    const work = run(scanId).catch(() => log("SCAN_WORKER_UNAVAILABLE"));
    if (runtime.waitUntil) runtime.waitUntil(work);
    else await work;
    return response(202, "ACCEPTED");
  };
}
