import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {automationLanguage,createCustomerAutomation} from '../supabase/functions/wow-cloud/modules/customer-automation.mjs';

const workspace=randomUUID(),other=randomUUID(),actor={userId:randomUUID(),sessionId:randomUUID()};
const account={apiKey:'a'.repeat(32),apiHash:'b'.repeat(64),sender:'Shop'};
const config={enabled:true,tenants:JSON.stringify({[workspace]:account})};
const delivery={invoiceProviders:id=>({email:true,whatsapp:id===other})};
const job={workspace,destination:'+905551234567',invoice:{language:'en',number:'PF-123',buyer:'Confidential',total:9827,lines:[{name:'Masa takımı'}]}};
const get={action:'customerAutomation.get',workspaceId:workspace};
const change={customerId:23,phone:job.destination,whatsapp:false,sms:true,blocked:false};
const set={...get,action:'customerAutomation.set',revision:0,whatsapp:false,sms:true,changes:[change]};
const senderUrl='https://api.iletimerkezi.com/v1/get-sender/json';
const sendUrl='https://api.iletimerkezi.com/v1/send-sms/json';
const approved=()=>Response.json({response:{status:{code:200},senders:{sender:['Shop']}}});
const accepted={response:{status:{code:200},order:{id:'312891245'}}};
function fixture(options={}){
  const calls=[];
  const api=createCustomerAutomation({config,delivery,fetch:async(url,init)=>{
    calls.push({url,...init});
    if(url===senderUrl)return (options.header||approved)();
    if(url===sendUrl)return options.post?options.post():Response.json(accepted);
    throw Error('Unexpected endpoint');
  },...options});
  return {...api,calls};
}

test('automation settings use only verified identity, scoped providers and whitelisted data',async()=>{
  const requests=[];
  const {actions,calls,providers}=fixture({moduleRpc:async(...args)=>{
    requests.push(args);
    if(args[2].userId!==actor.userId)throw Error('ACCESS_DENIED');
    return {revision:1,providers:{email:true}};
  }});
  const available={sms:true,whatsapp:false};
  assert.deepEqual(providers(workspace),available);
  assert.deepEqual(providers(other),{sms:false,whatsapp:true});
  for(const body of [get,{...get,search:'مفروشات'},set]){
    assert.deepEqual(await actions[body.action]({actor,body}),{revision:1,providers:available});
    const {action,...payload}=body;
    assert.deepEqual(requests.at(-1),['wow_customer_automation',action.split('.')[1],{...actor,...payload,providers:available}]);
  }
  await assert.rejects(actions[set.action]({actor:{...actor,userId:other},body:set}),/ACCESS_DENIED/);
  await assert.rejects(actions[get.action]({actor:{userId:actor.userId},body:get}),/AUTH_REQUIRED/);
  assert.equal(calls.length,0);
});

test('rejects untrusted action, identity, provider, revision and per-customer fields before RPC',async()=>{
  let count=0;
  const {actions}=fixture({moduleRpc:async()=>{count++;}});
  for(const fields of [{workspaceId:23},{action:'customerAutomation.get'},{providers:{}},{userId:other},
    {sessionId:other},{revision:-1},{revision:1.01},{whatsapp:1},{sms:'false'},{changes:null},{search:'x'},
    {changes:Array(101).fill(change)},...[{blocked:null},{customerId:{}},{customerId:''},{phone:4},{sms:1},{recipient:'x'}]
      .map(update=>({changes:[{...change,...update}]}))]){
    await assert.rejects(actions[set.action]({actor,body:{...set,...fields}}),/INVALID_REQUEST/);
  }
  await assert.rejects(actions[get.action]({actor,body:{...get,revision:2}}),/INVALID_REQUEST/);
  for(const search of [24,'x'.repeat(81),'x\ny'])await assert.rejects(actions[get.action]({actor,body:{...get,search}}),/INVALID_REQUEST/);
  assert.equal(count,0);
  const changes=Array.from({length:100},(_,i)=>({...change,customerId:'id-'+i,blocked:true,sms:false}));
  await actions[set.action]({actor,body:{...set,changes}});
  assert.equal(count,1);
});

test('disabled, missing, invalid and foreign SMS configs and non-Turkish mobile numbers fail closed',async()=>{
  for(const conf of [{},{...config,enabled:'true'},{enabled:true,tenants:'{'},...[
    {sender:[]},{sender:'x'.repeat(12)},{sender:'   '},{sender:'APITEST'},{sender:'Mağaza'},
    {apiKey:' '},{apiKey:null},{apiKey:'invalid'},{apiHash:null},{apiHash:123},{apiHash:'not-hex'}
  ].map(fields=>({enabled:true,tenants:JSON.stringify({[workspace]:{...account,...fields}})}))]){
    const {providers,calls,sendSms}=fixture({config:conf});
    assert.equal(providers(workspace).sms,false);
    assert.deepEqual(await sendSms(job,()=>true),{status:'cancelled'});
    assert.equal(calls.length,0);
  }
  const {calls,sendSms}=fixture();
  for(const fields of [{workspace:other},{destination:'+902121234567'},{destination:'+15551234567'},
    {destination:'05551234567'},{destination:'+9055512345678'},{destination:[job.destination]},{invoice:null}]){
    assert.deepEqual(await sendSms({...job,...fields},()=>true),{status:'cancelled'});
  }
  assert.deepEqual(await sendSms(job),{status:'cancelled'});
  assert.equal(calls.length,0);
});

test('sender verification and dispatch use only the selected tenant credentials',async()=>{
  const second={apiKey:'c'.repeat(32),apiHash:'d'.repeat(64),sender:'Second'};
  const {calls,sendSms}=fixture({
    config:{enabled:true,tenants:JSON.stringify({[workspace]:account,[other]:second})},
    header:()=>Response.json({response:{status:{code:200},senders:{sender:['Shop','Second']}}})
  });
  for(const [id,credentials] of [[workspace,account],[other,second]]){
    const result=await sendSms({...job,workspace:id},()=>true);
    assert.deepEqual(result,{status:'accepted',receipt:'312891245'});
    const [check,dispatch]=calls.slice(-2).map(call=>JSON.parse(call.body).request);
    assert.deepEqual(check,{authentication:{key:credentials.apiKey,hash:credentials.apiHash}});
    assert.deepEqual(dispatch.authentication,check.authentication);
    assert.equal(dispatch.order.sender,credentials.sender);
  }
});

test('unapproved headers, malformed preflight and withdrawn consent cannot dispatch a message',async()=>{
  for(const header of [...[['shop'],['Other'],'Shop',[]]
      .map(sender=>()=>Response.json({response:{status:{code:200},senders:{sender}}})),
    ()=>Response.json({response:{status:{code:401},senders:{sender:['Shop']}}}),
    ()=>new Response(null,{status:403}),()=>new Response('!'),()=>new Response('x'.repeat(16385)),()=>{throw Error('timeout');}]){
    const {calls,sendSms}=fixture({header});
    let auth=0;
    assert.deepEqual(await sendSms(job,()=>{auth++;return true;}),{status:'failed'});
    assert.equal(auth,0);
    assert.deepEqual(calls.map(call=>call.url),[senderUrl]);
  }
  for(const authorize of [()=>false,()=>1,()=>({valid:true}),async()=>{throw Error('revoked');}]){
    const {calls,sendSms}=fixture();
    assert.deepEqual(await sendSms(job,authorize),{status:'cancelled'});
    assert.deepEqual(calls.map(call=>call.url),[senderUrl]);
  }
});

test('one live authorization permits one transactional SMS, with only the safe reference and local mobile number',async()=>{
  const {calls,sendSms}=fixture();
  let authorized=false;
  const authorize=async()=>{
    if(authorized)return false;
    authorized=true;
    return calls.length===1&&calls[0].url===senderUrl;
  };
  assert.deepEqual(await sendSms(job,authorize),{status:'accepted',receipt:'312891245'});
  assert.deepEqual(await sendSms(job,authorize),{status:'cancelled'});
  assert.deepEqual(calls.map(call=>call.url),[senderUrl,sendUrl,senderUrl]);
  for(const call of calls){
    assert.equal(call.method,'POST');
    assert.equal(call.redirect,'error');
    assert.equal(call.cache,'no-store');
    assert.ok(call.signal instanceof AbortSignal);
    assert.deepEqual(call.headers,{'Content-Type':'application/json'});
  }
  const authentication={key:account.apiKey,hash:account.apiHash};
  assert.deepEqual(JSON.parse(calls[0].body),{request:{authentication}});
  assert.deepEqual(JSON.parse(calls[1].body),{request:{authentication,order:{
    sender:'Shop',iys:'0',message:{text:'Your pro forma PF-123 is ready.',receipents:{number:['905551234567']}}
  }}});
});

test('timeouts, duplicate orders, ambiguous codes and incomplete receipts never trigger a retry or false acceptance',async()=>{
  for(const [post,expected] of [
    [()=>{throw Error('timeout');},'uncertain'],
    [()=>new Response('broken'),'uncertain'],
    [()=>new Response('x'.repeat(16385)),'uncertain'],
    [()=>Response.json(accepted,{status:202}),'uncertain'],
    [()=>Response.json({response:{status:{code:'200'},order:{id:'123'}}}),'uncertain'],
    [()=>Response.json({response:{status:{code:451}}}),'uncertain'],
    [()=>Response.json({response:{status:{code:450}}}),'failed'],
    [()=>Response.json({response:{status:{code:450},order:{id:'123'}}}),'uncertain'],
    ...[408,429,451,500,503].map(status=>[()=>new Response(null,{status}),'uncertain']),
    ...[400,401,402,422,450,452,466,468].map(status=>[()=>new Response(null,{status}),'failed']),
    ...[undefined,null,123,'','0','1.3','invalid receipt','9'.repeat(65)].map(id=>[
      ()=>Response.json({response:{status:{code:200},order:{id}}}),'uncertain'
    ])
  ]){
    const {calls,sendSms}=fixture({post});
    assert.deepEqual(await sendSms(job,async()=>true),{status:expected});
    assert.deepEqual(calls.map(call=>call.url),[senderUrl,sendUrl]);
  }
});

test('local language selection uses only product names when needed and keeps five templates within one Unicode segment',async()=>{
  for(const [language,name,prefix] of [
    ['ar','طقم غرفة النوم','فاتورتك'],['tr','Köşe koltuk takımı','Proforma'],
    ['en','Oak dining chairs','Your'],['fr','Canapé d’angle','Votre'],['ru','Стол обеденный','Ваш']
  ]){
    const invoice={number:'PF-12345678901234567',language:'unsupported',lines:[{name}]};
    assert.equal(automationLanguage(invoice),language);
    assert.equal(automationLanguage({...invoice,printLang:'fr'}),'fr');
    const {calls,sendSms}=fixture();
    await sendSms({...job,invoice},()=>true);
    const {text}=JSON.parse(calls[1].body).request.order.message;
    assert.ok(text.startsWith(prefix)&&text.includes(invoice.number)&&text.length<=65&&!text.includes(name));
  }
  assert.equal(automationLanguage({buyer:'طقم غرفة النوم',lines:[{name:'XYZ 24'}]}),'en');
  assert.equal(automationLanguage({lines:[{name:'гостиная sandalye'}]}),'en');
  for(const number of ['https://example.test/42','PF-12\nSend money', 'x'.repeat(120)]){
    const {calls,sendSms}=fixture();
    await sendSms({...job,invoice:{...job.invoice,number}},()=>true);
    assert.equal(JSON.parse(calls[1].body).request.order.message.text,'Your pro forma is ready.');
  }
});
