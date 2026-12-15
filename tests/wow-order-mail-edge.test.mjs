import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {createSubscriptionHandler} from '../supabase/functions/mark-subscriptions/service.mjs';
const {z}=createRequire(new URL('../supabase/package.json',import.meta.url))('zod');
const api='https://fixture.invalid',origin='https://shop.test',ticket=randomUUID(),id=randomUUID(),user=randomUUID(),session=randomUUID(),space=randomUUID();
const to='customer@example.test',uid=randomUUID();
const stages=['pending','manufacturing','ready','delivered'];
const fixture={id,to,number:'A35',items:[{name:'Chair',quantity:2}],language:'ar',stage:'pending',includeItems:true,internal:'secret'};
const quota={used:0,limit:100,resets_at:new Date(Date.now()+900000).toISOString()};
const request=(headers={},body={})=>new Request(api,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
const hdr={'x-wow-order-ticket':ticket};
function setup(opts={}){
 const ops=[],sent=[];
 const fake=async (url,init)=>{
  const body=init.body&&JSON.parse(init.body);
  assert.equal(init.redirect,'error');
  if(url===api+'/auth/v1/user')return Response.json({id:user});
  if(url===api+'/rest/v1/rpc/wow_order_mail_settings'){
   ops.push(body);
   return Response.json({workspaceId:opts.space||space,available:true,version:1,mode:'selected',language:'ar',stages,includeItems:false,customerIds:[uid],
    customers:[{name:'N',id:uid,email:'n•••@example.test',privateNote:'hidden'}],total:1,
    stats:{queued:0,accepted:1,delivered:3,failed:0,skipped:1},internal:'hidden'});
  }
  if(url===api+'/rest/v1/rpc/wow_order_mail_worker'){
   if(body.p_ticket!==ticket)return Response.json({});
   ops.push(body);
   if(body.p_action==='claim')return Response.json(opts.claim||{action:'send'});
   if(body.p_action==='prepare')return Response.json(opts.job||fixture);
   return Response.json({ok:true});
  }
  assert.equal(init.headers.Authorization,'Bearer fake-test');
  if(url==='https://api.resend.com/usage')return Response.json({object:'usage',emails:{daily:opts.quota||quota,monthly:quota}});
  if(url==='https://api.resend.com/emails/'+id)return Response.json({id:opts.messageId||id,last_event:'delivered'});
  assert.equal(url,'https://api.resend.com/emails');
  sent.push({body,key:init.headers['Idempotency-Key']});
  if(opts.timeout)throw Error('uncertain');
  return Response.json({id});
 };
 return {ops,sent,handle:createSubscriptionHandler({z,origins:[origin],url:api,serviceKey:'sb_secret_fixture',orderMailKey:'fake-test',fetch:fake})};
}
test('order worker never accepts a browser ticket or a client recipient',async()=>{
 const {ops,sent,handle}=setup();
 for(const headers of [{...hdr,origin},{'x-wow-order-ticket':randomUUID()},{'x-wow-order-ticket':'bad'}])
  assert.equal((await handle(request(headers))).status,403);
 assert.equal(ops.length,0);
 assert.equal((await handle(request(hdr,{to:'other@example.test',subject:'spoof'}))).status,204);
 assert.deepEqual(ops.map(o=>o.p_action),['claim','prepare','finish']);
 assert.equal(sent.length,1);assert.equal(sent[0].key,'wow-order/'+id);
 const {body}=sent[0];
 assert.deepEqual(body.to,[to]);assert.equal(body.from,'WOW Furniture <info@wowfurniture.com.tr>');
 assert.equal(body.attachments.length,2);
 const signature=body.attachments[1];
 assert.equal(signature.content_id,'wow-signature');assert.ok(body.html.includes('src="cid:wow-signature"'));
 assert.equal(signature.content_type,'image/jpeg');assert.ok(!signature.path);
 assert.ok(Buffer.from(signature.content,'base64').equals(readFileSync(new URL('../assets/wow-mail-avatar.jpg',import.meta.url))));
 const [banner]=body.attachments;
 assert.equal(banner.content_id,'wow-furniture');assert.equal(banner.content_type,'image/jpeg');
 assert.ok(body.html.includes('src="cid:'+banner.content_id+'"'));assert.ok(!banner.path);
 const bytes=Buffer.from(banner.content,'base64');assert.equal(bytes.readUInt16BE(),0xffd8);assert.ok(bytes.length<95000);
 assert.ok(bytes.equals(readFileSync(new URL('../assets/wow-order-ivory.jpg',import.meta.url))));
 assert.match(body.html,/A35/);assert.match(body.text,/Chair/);assert.doesNotMatch(JSON.stringify({...body,attachments:undefined}),/spoof|secret/);
 assert.deepEqual(ops.at(-1).p_data,{state:'accepted',providerId:id});
});
test('budget reserve, revoked or invalid destination never POST and uncertain POST never replays',async()=>{
 for(const q of [{...quota,used:91},{...quota,limit:null},{...quota,resets_at:'bad'}]){
  const {handle,ops,sent}=setup({quota:q});
  assert.equal((await handle(request(hdr))).status,503);assert.equal(sent.length,0);
  assert.deepEqual(ops.map(o=>o.p_action),['claim','defer']);
 }
 for(const job of [{},{id,to:'x@example.test,y@example.test'}]){
  const {handle,sent}=setup({job});await handle(request(hdr));assert.equal(sent.length,0);
 }
 const {handle,sent,ops}=setup({timeout:true});
 assert.equal((await handle(request(hdr))).status,503);assert.equal(sent.length,1);
 assert.equal(ops.at(-1).p_data.state,'uncertain');
});
test('polling checks provider id and never submits another message',async()=>{
 for(const messageId of [id,randomUUID()]){
  const {handle,sent,ops}=setup({claim:{action:'poll',providerId:id},messageId});
  assert.equal((await handle(request(hdr))).status,204);assert.equal(sent.length,0);
  assert.equal(ops.at(-1).p_data.state,messageId===id?'delivered':'accepted');
 }
});
test('session-bound owner API validates scope and strips unexpected fields both ways',async()=>{
 const {handle,ops}=setup(),payload=Buffer.from(JSON.stringify({sub:user,session_id:session})).toString('base64url');
 const auth={origin,authorization:'Bearer header.'+payload+'.test'};
 const data={action:'subscription.orderMail.set',mode:'selected',language:'ar',stages,includeItems:false,version:0,workspaceId:space,customerIds:[uid]};
 assert.equal((await handle(request({origin},data))).status,401);
 for(const extra of [{customerIds:[]},{customerIds:[uid,uid]},{mode:'all'},{email:to},{userId:user},{customerIds:['bad']},{mode:'unknown'},{stages:[]},{stages:['ready','ready']},{stages:['cancelled']},{includeItems:'true'},{preview:true}]){
  assert.equal((await handle(request(auth,{...data,...extra}))).status,422);
 }
 assert.equal(ops.length,0);
 for(const extra of [{stages:undefined},{includeItems:undefined}])
  assert.equal((await handle(request(auth,{...data,...extra}))).status,409);
 assert.equal(ops.length,0);
 const res=await handle(request(auth,data));assert.equal(res.status,200);
 const response=await res.text();
 assert.doesNotMatch(response,/hidden|privateNote/);
 assert.deepEqual(JSON.parse(response).stages,stages);assert.equal(JSON.parse(response).includeItems,false);
 const full={...data,customerIds:Array.from({length:100},()=>randomUUID())};
 assert.ok(JSON.stringify(full).length>4096);
 assert.equal((await handle(request(auth,full))).status,200);
 assert.equal((await handle(request(auth,{...full,customerIds:[...full.customerIds,randomUUID()]}))).status,422);
 assert.deepEqual(ops[0],{p_user:user,p_session:session,p_workspace:space,p_input:{mode:'selected',language:'ar',stages,includeItems:false,version:0,customerIds:[uid]}});
 assert.equal((await setup({space:randomUUID()}).handle(request(auth,{workspaceId:space,action:'subscription.orderMail.get'}))).status,503);
});

test('each stage uses an independent delivery key and hides line items on request',async()=>{
 const keys=new Set(),subjects=new Set();
 for(const stage of stages){
  const job={...fixture,id:randomUUID(),stage,includeItems:false};
  const {handle,sent}=setup({job});
  assert.equal((await handle(request(hdr,{preview:true,includeItems:true,stage:'pending'}))).status,204);
  assert.equal(sent.length,1);
  const {body,key}=sent[0];assert.equal(key,'wow-order/'+job.id);
  assert.doesNotMatch(JSON.stringify({...body,attachments:undefined}),/Chair|معاينة/);
  keys.add(key);subjects.add(body.subject);
 }
 assert.equal(keys.size,4);assert.equal(subjects.size,4);
});
test('sample only from private founder ticket and never with a real order',async()=>{
 for(const patch of [{stage:'other'},{stage:undefined},{includeItems:null},{preview:true},{language:'zz'}]){
  const {handle,sent}=setup({job:{...fixture,...patch}});
  assert.equal((await handle(request(hdr))).status,422);assert.equal(sent.length,0);
 }
 const claim={action:'preview'};
 const bad=setup({claim});assert.equal((await bad.handle(request(hdr))).status,422);assert.equal(bad.sent.length,0);
 const {handle,sent}=setup({claim,job:{...fixture,preview:true}});
 assert.equal((await handle(request(hdr,{to:'spoof@example.test'}))).status,204);
 assert.equal(sent.length,1);assert.deepEqual(sent[0].body.to,[to]);
 assert.equal(sent[0].key,'wow-order-preview/'+id);
 assert.match(sent[0].body.subject,/^\[معاينة\].*WOW-0052/);
 assert.doesNotMatch(JSON.stringify({...sent[0].body,attachments:undefined}),/Chair|A35|spoof/);
});
