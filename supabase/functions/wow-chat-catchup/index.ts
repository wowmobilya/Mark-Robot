import { chatCatchup } from '../wow-cloud/chat-catchup.mjs';

const endpoint = new URL('/rest/v1/rpc/wow_chat_catchup', Deno.env.get('SUPABASE_URL')!);
const historyEndpoint = new URL('/rest/v1/rpc/wow_chat_catchup_history', endpoint);
const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const key = keys.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const remote = {
  async chatCatchup(binding: string, after: string, time: string, proof: string, history: boolean) {
    if (!key) throw new Error('Unavailable');
    const response = await fetch(history ? historyEndpoint : endpoint, {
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

Deno.serve((request: Request) => chatCatchup(request, remote));
