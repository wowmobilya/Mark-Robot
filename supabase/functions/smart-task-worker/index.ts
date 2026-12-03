import { makeSmartWorker } from "./worker.ts";

function serverKey(): string {
  try {
    const managed = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}")
      ?.default;
    if (typeof managed === "string" && managed.startsWith("sb_secret_")) {
      return managed;
    }
  } catch {
    // Local stacks may only expose the legacy service role key.
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const runtime = (globalThis as typeof globalThis & {
  EdgeRuntime?: { waitUntil(work: Promise<void>): void };
}).EdgeRuntime;

Deno.serve(makeSmartWorker({
  webhookSecret: Deno.env.get("SMART_WORKER_SECRET") ?? "",
  supabaseUrl: (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, ""),
  serviceKey: serverKey(),
  hfToken: Deno.env.get("HF_TOKEN") ?? "",
}, runtime ? { waitUntil: (work) => runtime.waitUntil(work) } : {}));
