import { makeScanner } from "./worker.ts";

function serviceKey(): string {
  try {
    const value =
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
    if (typeof value === "string" && value.startsWith("sb_secret_")) {
      return value;
    }
  } catch { /* Local environment may expose a legacy service JWT instead. */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const runtime = (globalThis as typeof globalThis & {
  EdgeRuntime?: { waitUntil(task: Promise<void>): void };
}).EdgeRuntime;

Deno.serve(makeScanner({
  projectUrl: Deno.env.get("SUPABASE_URL") ?? "",
  serviceKey: serviceKey(),
  workerSecret: Deno.env.get("FURNITURE_SCANNER_WORKER_SECRET") ?? "",
  providerUrl: Deno.env.get("FURNITURE_HF_SPACE_URL") ?? "",
  providerToken: Deno.env.get("FURNITURE_HF_TOKEN") ?? "",
  providerSecret: Deno.env.get("FURNITURE_PROVIDER_SECRET"),
}, runtime ? { waitUntil: (task) => runtime.waitUntil(task) } : {}));
