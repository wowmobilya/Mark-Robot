import { businessCatchup, businessRemote } from '../wow-cloud/business-catchup.mjs';

const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}');
const service = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const remote = businessRemote({
  url: Deno.env.get('SUPABASE_URL')!,
  apikey: keys.default || Deno.env.get('SUPABASE_ANON_KEY'),
  serviceKey: service.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  origins: Deno.env.get('WOW_ALLOWED_ORIGINS')?.split(',').map(origin => origin.trim()).filter(Boolean)
});

Deno.serve((request: Request) => businessCatchup(request, remote));
