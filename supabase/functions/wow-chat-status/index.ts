import { createChatStatus } from './handler.mjs';

const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const key = keys.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const handler = createChatStatus({
  base: Deno.env.get('SUPABASE_URL'),
  key,
  background: (work: Promise<unknown>) => EdgeRuntime.waitUntil(work)
});
Deno.serve(handler);
