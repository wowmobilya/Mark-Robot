import { createTeamEntry } from './handler.mjs';

const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}');
const service = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');

Deno.serve(createTeamEntry({
  url: Deno.env.get('SUPABASE_URL')!,
  apikey: keys.default || Deno.env.get('SUPABASE_ANON_KEY'),
  serviceKey: service.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
}));
