import {z} from 'npm:zod@4.6.7';
import {createSubscriptionHandler} from './service.mjs';

const keys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}');
Deno.serve(createSubscriptionHandler({
  env:(name:string)=>Deno.env.get(name),
  schedule:(task:Promise<unknown>)=>EdgeRuntime.waitUntil(task),
  z,orderMailKey:Deno.env.get('RESEND_API_KEY'),
  url:Deno.env.get('SUPABASE_URL'),
  serviceKey:keys.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  origins:(Deno.env.get('WOW_ALLOWED_ORIGINS')||'https://markrobot.wowfurniture.com.tr,https://galeri.wowfurniture.com.tr')
    .split(',').map(value=>value.trim()).filter(Boolean)
}));
