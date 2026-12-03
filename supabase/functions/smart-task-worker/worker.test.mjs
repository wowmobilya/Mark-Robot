import assert from "node:assert/strict";
import { test } from "node:test";
import { makeSmartWorker } from "./worker.ts";

const config = {
  webhookSecret: "local-test-secret-with-at-least-thirty-two-characters",
  supabaseUrl: "https://local-project.example",
  serviceKey: "sb_secret_test",
  hfToken: "test-inference-token",
};
const task = {
  id: "1d5adc70-43f4-4b6f-9654-d74e7dd7313c",
  user_id: "a97a89d7-bd2b-457f-861f-c57a0c1ceefc",
  lease_token: "303b6094-dfcb-48f5-baad-ff85614ba58d",
  task_type: "room_render",
  input_data: { prompt: " Living room with a green sofa. " },
};
const requestId = "ff7f5b31-88b3-4965-be2f-f40af625bc15";
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jgR8AAAAASUVORK5CYII=";
const objectPath = `${task.user_id}/${task.id}/${task.lease_token}.png`;
const headers = { "x-smart-worker-secret": config.webhookSecret };
const request = (body = {}, customHeaders = headers) =>
  new Request("https://worker.example/", {
    method: "POST",
    headers: customHeaders,
    body: JSON.stringify(body),
  });

function workerFixture(
  { row = task, finish = true, start, poll, result, chat } = {},
) {
  const calls = [];
  let pending;
  const handler = makeSmartWorker(config, {
    sleep: async () => {},
    waitUntil: (promise) => {
      pending = promise;
    },
    log: () => {},
    fetch: async (url, init) => {
      const address = new URL(url);
      const sent = typeof init.body === "string"
        ? JSON.parse(init.body)
        : init.body;
      const requestHeaders = new Headers(init.headers);
      calls.push({ address, sent, method: init.method, requestHeaders });
      assert.equal(init.redirect, "error");
      assert(init.signal);
      if (address.origin === config.supabaseUrl) {
        assert.equal(requestHeaders.get("apikey"), config.serviceKey);
        assert.equal(requestHeaders.has("authorization"), false);
        if (address.pathname.endsWith("claim_smart_task")) {
          return Response.json(row ? [row] : []);
        }
        if (address.pathname.endsWith("finish_smart_task")) {
          if (finish === "ambiguous") throw new Error("response lost");
          return Response.json(finish);
        }
        return Response.json({ ok: true });
      }
      assert.equal(address.origin, "https://router.huggingface.co");
      assert.equal(
        requestHeaders.get("authorization"),
        "Bearer " + config.hfToken,
      );
      if (address.pathname.endsWith("chat/completions")) {
        return chat ? chat() : Response.json({
          choices: [{
            message: {
              content: "<think>hidden</think> رتّب الأريكة قرب الحائط.",
            },
          }],
        });
      }
      if (address.pathname.endsWith("schnell")) {
        return start ? start() : Response.json({
          status: "IN_QUEUE",
          request_id: requestId,
          response_url: "https://queue.fal.run/fal-ai/flux/requests/" +
            requestId,
        });
      }
      if (address.pathname.endsWith("/status")) {
        return poll ? poll() : Response.json({ status: "COMPLETED" });
      }
      if (address.pathname.includes("/requests/")) {
        return result ? result() : Response.json({
          images: [{ url: "data:image/png;base64," + png }],
        });
      }
      assert.fail("unexpected request " + address.href);
    },
  });
  return {
    handler,
    calls,
    drain: async () => {
      assert(pending);
      await pending;
    },
  };
}

test("scheduler rejects unauthenticated and invalid payloads before claiming a task", async () => {
  const { handler, calls } = workerFixture();
  assert.equal((await handler(request({}, {}))).status, 401);
  assert.equal((await handler(request({ task_id: "../../bad" }))).status, 400);
  assert.equal(
    (await handler(
      request({
        type: "UPDATE",
        schema: "public",
        table: "smart_tasks",
        record: { id: task.id },
      }),
    )).status,
    400,
  );
  assert.equal(
    (await handler(request({ prompt: "x".repeat(17000) }))).status,
    400,
  );
  assert.equal(
    (await handler(new Request("https://worker.example/"))).status,
    405,
  );
  assert.deepEqual(calls, []);
  const empty = workerFixture({ row: null });
  assert.deepEqual(await (await empty.handler(request())).json(), {
    accepted: false,
  });
  assert.deepEqual(empty.calls[0].sent, { p_task_id: null });
});

test("FLUX execution is backgrounded, uses only DB prompt and stores a private leased image", async () => {
  let release;
  const startWait = new Promise((resolve) => {
    release = resolve;
  });
  const { handler, calls, drain } = workerFixture({
    start: async () => {
      await startWait;
      return Response.json({
        status: "IN_QUEUE",
        request_id: requestId,
        response_url: "https://queue.fal.run/fal-ai/flux/requests/" + requestId,
      });
    },
  });
  const accepted = await handler(
    request({
      type: "INSERT",
      table: "smart_tasks",
      schema: "public",
      record: {
        id: task.id,
        input_data: { prompt: "untrusted event payload" },
      },
    }),
  );
  assert.equal(accepted.status, 202);
  assert.deepEqual(await accepted.json(), { accepted: true });
  assert.deepEqual(calls[0].sent, { p_task_id: task.id });
  assert(
    !calls.some(({ address }) =>
      address.pathname.endsWith("finish_smart_task")
    ),
  );
  release();
  await drain();
  assert.match(calls[1].sent.prompt, /Living room with a green sofa\./);
  assert(!calls[1].sent.prompt.includes("untrusted"));
  assert.equal(calls[1].sent.sync_mode, true);
  assert.equal(
    calls[2].address.pathname,
    "/fal-ai/fal-ai/flux/requests/" + requestId + "/status",
  );
  const upload = calls[4];
  assert.equal(
    upload.address.pathname,
    "/storage/v1/object/smart-task-results/" + objectPath,
  );
  assert.equal(upload.requestHeaders.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(upload.sent), Buffer.from(png, "base64"));
  assert.deepEqual(calls[5].sent, {
    p_task_id: task.id,
    p_lease_token: task.lease_token,
    p_output_path: objectPath,
  });
});

test("decor text goes straight to the private task row, with no storage upload", async () => {
  const { handler, calls, drain } = workerFixture({
    row: { ...task, task_type: "decor_suggestion" },
  });
  assert.equal((await handler(request({ task_id: task.id }))).status, 202);
  await drain();
  assert.equal(calls.length, 3);
  assert.equal(calls[1].sent.model, "Qwen/Qwen3-32B:deepinfra");
  assert.deepEqual(calls[2].sent, {
    p_task_id: task.id,
    p_lease_token: task.lease_token,
    p_output_text: "رتّب الأريكة قرب الحائط.",
  });
});

test("only initial provider rate limits request retry and empty credits are terminal", async () => {
  for (
    const [caseOptions, error, retry] of [
      [
        { start: () => new Response(null, { status: 429 }) },
        "PROVIDER_LIMIT",
        true,
      ],
      [
        { start: () => new Response(null, { status: 402 }) },
        "PROVIDER_CREDITS",
        false,
      ],
      [
        { poll: () => new Response(null, { status: 429 }) },
        "PROVIDER_LIMIT",
        false,
      ],
    ]
  ) {
    const { handler, calls, drain } = workerFixture(caseOptions);
    await handler(request());
    await drain();
    assert.deepEqual(calls.at(-1).sent, {
      p_task_id: task.id,
      p_lease_token: task.lease_token,
      p_error_code: error,
      p_retryable: retry,
    });
  }
});

test("remote queue completions and hosted images are limited to allowed origins", async () => {
  const badQueue = workerFixture({
    start: () =>
      Response.json({
        status: "IN_PROGRESS",
        request_id: requestId,
        response_url: "https://other.example/fal-ai/flux/requests/" + requestId,
      }),
  });
  const badImage = workerFixture({
    result: () =>
      Response.json({ images: [{ url: "https://fal.media.invalid/file" }] }),
  });
  for (const { handler, calls, drain } of [badQueue, badImage]) {
    await handler(request());
    await drain();
    assert.equal(calls.at(-1).sent.p_error_code, "PROVIDER_OUTPUT");
    assert(
      !calls.some(({ address }) => address.pathname.startsWith("/storage/")),
    );
    assert(
      calls.every(({ address }) =>
        [config.supabaseUrl, "https://router.huggingface.co"].includes(
          address.origin,
        )
      ),
    );
  }
});

test("stale lease cleanup is restricted to the attempt file and unknown commits preserve it", async () => {
  for (const finish of [false, "ambiguous"]) {
    const { handler, calls, drain } = workerFixture({ finish });
    await handler(request());
    await drain();
    const deletes = calls.filter((call) => call.method === "DELETE");
    if (finish === false) {
      assert.deepEqual(deletes.map((call) => call.sent), [{
        prefixes: [objectPath],
      }]);
    } else {
      assert.deepEqual(deletes, []);
      assert.equal(
        calls.filter(({ address }) =>
          address.pathname.endsWith("finish_smart_task")
        ).length,
        2,
      );
      assert.equal(
        calls.filter(({ address }) => address.pathname.endsWith("schnell"))
          .length,
        1,
      );
    }
  }
});
