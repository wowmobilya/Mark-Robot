import { managementCatchup } from '../wow-cloud/management-catchup.mjs';

const endpoint = new URL('/rest/v1/rpc/wow_management_catchup', Deno.env.get('SUPABASE_URL')!);
const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const key = keys.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const remote = {
  async managementCatchup(binding: string, after: string, time: string, proof: string) {
    if (!key) throw new Error('Unavailable');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: key,
        ...(key.startsWith('sb_secret_') ? {} : {Authorization: 'Bearer ' + key}),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_binding: binding, p_after: after, p_time: time, p_proof: proof }),
      redirect: 'error',
      signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Unavailable');
    }
    return response.json();
  }
};

Deno.serve((request: Request) => managementCatchup(request, remote));
