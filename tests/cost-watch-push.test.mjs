import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createECDH} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {sendCostPush} from '../supabase/functions/mark-cost-watch/push.mjs';
import {z} from '../supabase/node_modules/zod/index.js';
const req=createRequire(new URL('../supabase/package.json',import.meta.url));
const webPush=req('web-push');
const keys=()=>({p256dh:createECDH('prime256v1').generateKeys().toString('base64url'),auth:randomBytes(16).toString('base64url')});
const vapid={...webPush.generateVAPIDKeys(),subject:'https://markrobot.wowfurniture.com.tr'};
const endpoint='https://fcm.googleapis.com/fcm/send/test';
const read=path=>readFile(new URL(path,import.meta.url),'utf8');

test('billing requires current founder session, separate opt-in, scoped warning and a single valid worker claim',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const q=async(text,values)=>(await db.query(text,values)).rows[0];
 await db.exec('create schema if not exists wow_ops;create schema if not exists wow_limits;');
 for(const m of ['platform-companies','provider-usage','hosting-billing','cost-watch','cost-watch-push','cost-watch-push'])
  await db.exec(await read('../supabase/modules/'+m+'.sql'));
 const owner=randomUUID(),sid=randomUUID(),workspace=randomUUID(),device='admin-approval-'+randomUUID(),key=keys();
 await q("insert into public.wow_workspaces(id,name) values($1,'demo')",[workspace]);
 await q('insert into auth.users(id,email_confirmed_at) values($1,now())',[owner]);
 await q('insert into auth.sessions(id,user_id) values($1,$2)',[sid,owner]);
 await q("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,'demo@example.invalid','demo','demo','owner')",[owner,workspace]);
 await q('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sid,owner]);
 await q('insert into public.wow_platform_owners(user_id) values($1)',[owner]);
 await q("update mark_cost.worker set recipient=sha256(convert_to($1,'UTF8'))",[owner]);
 await q("update public.wow_push_control set enabled=true,project_origin='https://sldthbnigivpsqixccah.supabase.co'");
 for(const [k,v] of Object.entries({vapid_public:vapid.publicKey,vapid_private:vapid.privateKey,vapid_subject:vapid.subject,worker_token:randomUUID()}))
  await q("insert into vault.secrets(name,secret) values($1,$2)",['wow_push_'+k,v]);
 await q(`insert into public.wow_push_subscriptions(workspace_id,account_id,session_id,session_version,device_id,endpoint,endpoint_hash,p256dh,auth_key)
 values($1,$2,$3,1,$4,$5,repeat('a',64),$6,$7)`,[workspace,owner,sid,device,endpoint,key.p256dh,key.auth]);
 const rpc=async(op,ticket,data={})=>(await q('select public.mark_cost_push($1,$2,$3) as r',[op,ticket,JSON.stringify(data)])).r;
 const bind=async(enabled,dev=device)=>(await q('select public.wow_billing_push($1,$2) as r',[dev,enabled])).r;
 const role=async(name)=>db.exec('reset role;set role '+name);
 const observe=async()=>{
  await db.exec('reset role');
  await q("update mark_cost.worker set wake_at=now()-interval '1 hour'");await q('select mark_cost.wake()');
  const {ticket}=await q("select headers->>'x-watch-ticket' ticket from net.local_test_calls order by id desc limit 1");
  await role('service_role');
  assert.equal((await rpc('prepare',ticket)).accepted,false);
  for(const op of ['claim','observe']){
   const {r}=await q('select public.mark_cost_worker($1,$2,$3) as r',[op,ticket,JSON.stringify({invoices:[],canMail:false})]);
   assert.equal(r.accepted,true);
  }
  return ticket;
 };
 await q("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:owner,session_id:sid})]);
 await role('anon');await assert.rejects(bind(true),/permission denied/);
 await role('authenticated');await assert.rejects(rpc('prepare',randomUUID()),/permission denied/);
 await assert.rejects(q('select * from mark_cost.push_opt_in'),/permission denied/);
 assert.equal((await bind(null)).enabled,false);
 assert.equal((await bind(true,'admin-approval-'+randomUUID())).available,false);
 let ticket=await observe();assert.deepEqual((await rpc('prepare',ticket)).devices,[]);
 await role('authenticated');assert.equal((await bind(true)).enabled,true);
 ticket=await observe();assert.equal((await rpc('prepare',randomUUID())).accepted,false);
 assert.equal((await rpc('prepare',ticket)).devices.length,1);
 assert.equal((await rpc('prepare',ticket)).accepted,false);
 await role('authenticated');assert.equal((await bind(false)).enabled,false);
 await role('service_role');assert.equal((await rpc('recheck',ticket)).allowed,undefined);
 await role('authenticated');await bind(true);
 ticket=await observe();let calls=0;
 await sendCostPush({ticket,z,rpc,generateRequestDetails:webPush.generateRequestDetails,fetchImpl:async(url,options)=>{
  calls++;assert.equal(url,endpoint);assert.equal(options.redirect,'error');
  assert.equal(options.headers['Content-Encoding'],'aes128gcm');
  assert.ok(!Buffer.from(options.body).toString().includes('billing'));return new Response(null,{status:201});
 }});
 assert.equal(calls,1);
 await db.exec('reset role');assert.equal((await q("select outcome from mark_cost.push_opt_in")).outcome,'accepted');
 await q("insert into mark_cost.warnings(provider,kind,fingerprint,owner_key) values('personal','due',sha256('other'),sha256('unknown'))");
 ticket=await observe();assert.deepEqual((await rpc('prepare',ticket)).devices,[]);
 await db.exec('reset role;update public.wow_push_subscriptions set active=false');
 assert.equal((await q('select count(*)::int n from mark_cost.push_opt_in')).n,0);
});

test('no outbound request for foreign origin, expired binding, revoked consent or unknown provider',async()=>{
 for(const mode of ['host','expired','revoked','invalid','timeout']){
  const binding=randomUUID(),ticket=randomUUID();
  const device={binding,language:'en',until:mode==='expired'?new Date(Date.now()-1).toISOString():null,
   subscription:{endpoint:mode==='host'?'https://invalid.example.org':endpoint,keys:keys()}};
  let calls=0,finalState;
  const rpc=async(op,id,data)=>{
   assert.equal(id,ticket);
   if(op==='prepare')return {accepted:true,devices:[device],vapid};
   if(op==='recheck')return {accepted:true,allowed:mode==='revoked'?[]:[binding]};
   assert.equal(op,'finish');finalState=data.outcomes[0]?.state;
  };
  await sendCostPush({z,ticket,rpc,generateRequestDetails:(...args)=>{
   const result=webPush.generateRequestDetails(...args);
   if(mode==='invalid')result.endpoint='https://invalid.example.org';
   return result;
  },fetchImpl:async()=>{calls++;throw Error('timeout');}});
  assert.equal(calls,mode==='timeout'?1:0);
  assert.equal(finalState,mode==='revoked'?undefined:mode==='timeout'?'unknown':'unavailable');
 }
});

test('mobile device settings require explicit billing opt-in and reconcile a lost response without resubmitting',async t=>{
 const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
 await page.route('https://admin.test/platform/',r=>r.fulfill({contentType:'text/html',body:'<html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width"><section class="platform-notification-settings"></section></html>'}));
 await page.goto('https://admin.test/platform/');
 await page.addStyleTag({content:await read('../platform/owner-alerts.css')});
 await page.addScriptTag({content:await read('../platform/owner-alert-device.js')});
 await page.evaluate(()=>{
  let sub,on=false;
  window.costLog=[];
  Object.defineProperty(window,'Notification',{value:{permission:'granted'}});
  Object.defineProperty(navigator.serviceWorker,'getRegistration',{value:async()=>({active:true,scope:location.href,pushManager:{
   getSubscription:async()=>sub,subscribe:async()=>sub={toJSON:()=>({}),unsubscribe:async()=>{sub=null;return true;}}
  }})});
  const request=async(action,data)=>{
   if(action==='push.config')return {publicKey:'A'.repeat(87)};
   if(action==='push.subscribe')return {subscribed:true};
   if(action==='push.unsubscribe')return {};
   if(action==='billingPush'){
    costLog.push(data.enabled);
    if(data.enabled!==null)on=data.enabled;
    if(data.enabled===true)throw Error('ambiguous');
    return {ok:true,available:true,enabled:on};
   }
   throw Error('Unexpected action');
  };
  window.handle=WFPlatformOwnerAlertDevice.mount({box:document.querySelector('section'),request,language:'ar',userId:'mock-id'});
 });
 const tap=name=>page.getByRole('button',{name}).tap({timeout:4000});
 await tap('تفعيل إشعارات هذا الجهاز');
 await page.getByRole('button',{name:'تفعيل تنبيهات الفواتير'}).waitFor({timeout:4000});
 assert.deepEqual(await page.evaluate(()=>costLog),[null]);
 await tap('تفعيل تنبيهات الفواتير');
 await tap('التحقق من تنبيهات الفواتير');
 await tap('إيقاف تنبيهات الفواتير');
 assert.deepEqual(await page.evaluate(()=>costLog),[null,true,null,false]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await tap('إيقاف إشعارات هذا الجهاز');
 assert.equal(await page.getByRole('button',{name:/تنبيهات الفواتير/}).count(),0);
 await page.evaluate(()=>handle.dispose());
});

test('worker uses fixed localized copy and a fixed admin destination, rejects expired and untrusted routes',async()=>{
 const {runInNewContext}=await import('node:vm');
 const handlers={},notices=[];let opened;
 const self={location:{href:'https://admin.test/platform/sw.js'},addEventListener:(name,cb)=>{handlers[name]=cb;},
  registration:{showNotification:(title,options)=>notices.push({title,...options})},clients:{openWindow:url=>{opened=url;}}};
 runInNewContext(await read('../platform/sw.js'),{self,URL});
 const push=values=>handlers.push({waitUntil(){},data:{json:()=>({kind:'billing.alert',route:'settings',language:'ar',
  validUntil:new Date(Date.now()+20000).toISOString(),url:'https://invalid.example',body:'private 100.00',...values})}});
 push({validUntil:new Date(0).toISOString()});push({route:'bad'});push({language:'__proto__'});
 assert.equal(notices.length,0);
 push({});assert.equal(notices.length,1);assert.equal(notices[0].body,'راجع تنبيهات الفواتير في الإعدادات.');
 assert.doesNotMatch(JSON.stringify(notices),/invalid|100|private/);
 handlers.notificationclick({notification:{...notices[0],close(){}},waitUntil(){}});
 assert.equal(opened,'https://admin.test/platform/#settings');
});
