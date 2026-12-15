import {z} from 'npm:zod@4.6.7';
import {createHandler} from './service.mjs';
const keys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}');
const env=Object.fromEntries(['WOW_CF_BILLING_TOKEN','WOW_CF_ANALYTICS_TOKEN','WOW_CF_ACCOUNT_ID','RESEND_API_KEY']
  .map(name=>[name,Deno.env.get(name)]));
Deno.serve(createHandler({env,z,url:Deno.env.get('SUPABASE_URL'),
  serviceKey:keys.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}));
