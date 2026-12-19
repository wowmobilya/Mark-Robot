import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';
import {createLabelActions} from '../supabase/functions/wow-cloud/modules/label-translation.mjs';
import {createAssistantProvider} from '../supabase/functions/wow-cloud/modules/assistant-provider.mjs';

const origin='https://labels.fixture.invalid';
const config=(patch={})=>({domain:'furniture-hardware',customDomainName:'',onlineEnabled:true,glossary:[],protectedTerms:[],...patch});
const example=(patch={})=>({revision:1,requestId:randomUUID(),field:'categoryName',sourceLanguage:'en',text:'Patterned workshop shelf',targets:['tr','fr'],...patch});
const cleared={tr:'Atölye rafı',fr:'Étagère d’atelier'};
const fixtureSecret='private-fixture-only-do-not-send';

test('authenticated app and founder label actions share live tenant policy, budgets and encrypted idempotent receipts',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const load=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
  for(const file of JSON.parse(await load('release.json')).migrations.slice(1))await db.exec(await load(file));
  await db.exec(await load('modules/label-translation.sql'));
  const workspace=randomUUID(),other=randomUUID(),actors=new Map();
  for(const id of [workspace,other])await db.query('insert into wow_workspaces(id,name) values($1,$2)',[id,'Fixture '+id]);
  async function account(wid,role){
    const userId=randomUUID(),sessionId=randomUUID(),login=userId.slice(0,8),email=login+'@fixture.invalid';
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await db.query('insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,$5)',[userId,wid,email,login,role]);
    await db.query('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    const token='fixture.'+Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64url')+'.fixture';
    actors.set(token,userId);return {userId,sessionId,token};
  }
  const owner=await account(workspace,'owner'),colleague=await account(workspace,'sales'),
    outsider=await account(other,'owner'),founder=await account(other,'owner');
  await db.query('insert into wow_platform_owners(user_id) values($1)',[founder.userId]);
  const [can]= (await db.query("select has_function_privilege('anon',oid,'execute') a,has_function_privilege('authenticated',oid,'execute') b,has_function_privilege('service_role',oid,'execute') s from pg_proc where proname='wow_label_service'")).rows;
  assert.deepEqual(can,{a:false,b:false,s:true});

  let calls=0,reply=()=>cleared,hook; const remoteInputs=[],sqlCalls=[];
  const provider=createAssistantProvider({apiKey:fixtureSecret,model:'fixture-model',receiptKey:'8b'.repeat(32),fetch:async(raw,options)=>{
    assert.equal(String(raw),'https://api.openai.com/v1/responses');
    const body=JSON.parse(options.body);assert.equal(body.store,false);assert.deepEqual(body.tools,[]);
    assert.deepEqual(Object.keys(body.input[0].content[0]).sort(),['text','type']);const input=JSON.parse(body.input[0].content[0].text);
    assert.deepEqual(Object.keys(input).sort(),['domain','label','sourceLanguage','targets']);
    calls++;remoteInputs.push(input);await hook?.();
    return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(reply(input))}]}]});
  }});
  const remote=createRestDependencies({url:origin,serviceKey:'sb_secret_fixture',fetch:async(raw,options)=>{
    const url=new URL(raw);assert.equal(url.origin,origin);
    if(url.pathname==='/auth/v1/user'){
      const id=actors.get(options.headers.authorization?.replace(/^Bearer /,''));
      return id?Response.json({id,is_anonymous:false}):Response.json({message:'invalid'},{status:401});
    }
    if(url.pathname==='/rest/v1/rpc/wow_books_scope'){
      const body=JSON.parse(options.body);
      return Response.json((await db.query('select public.wow_books_scope($1,$2) as value',[body.p_user,body.p_session])).rows[0].value);
    }
    assert.equal(url.pathname,'/rest/v1/rpc/wow_label_service');const body=JSON.parse(options.body);
    sqlCalls.push({action:body.p_action,data:body.p_data});
    try{return Response.json((await db.query('select public.wow_label_service($1,$2,$3,$4::jsonb) v',
      [body.p_user,body.p_session,body.p_action,JSON.stringify(body.p_data)])).rows[0].v);}
    catch(err){return Response.json({code:err.code,message:err.message},{status:400});}
  }});
  const app=createHandler({...remote,origins:[origin],moduleActions:createLabelActions({...remote,provider})});
  const offline=createHandler({...remote,origins:[origin],moduleActions:createLabelActions({...remote,provider:createAssistantProvider()})});
  async function call(who,action,fields={},expected=200,handler=app){
    const res=await handler(new Request(origin+'/functions/v1/wow-cloud',{method:'POST',headers:{
      origin,'content-type':'application/json',...(who?{authorization:'Bearer '+who.token}:{})},body:JSON.stringify({action,...fields})}));
    const body=await res.json();assert.equal(res.status,expected,action+' '+JSON.stringify(body));
    assert.equal(res.headers.get('Cache-Control'),'no-store');
    if(expected!==200)assert.deepEqual(Object.keys(body.error).sort(),['code','message']);
    return body;
  }
  const resetCooldown=()=>db.query("update wow_labels.requests set started_at=now()-interval '4 seconds' where actor=$1 and started_at>now()-interval '4 seconds'",[owner.userId]);

  await t.test('defaults and revisions are tenant-scoped and actor-checked in both interfaces',async()=>{
    await call(null,'labels.status',{},401);
    await call(colleague,'labels.status',{},403);
    await call(owner,'labels.status',{workspaceId:other},422);
    await call(outsider,'platform.labels.status',{workspaceId:workspace},403);
    const def=await call(owner,'labels.status');assert.equal(def.revision,0);assert.equal(def.domain,'general');
    assert.equal(def.providerConfigured,true);assert.equal(def.onlineEnabled,false);assert.equal(Object.hasOwn(def,'workspaceId'),false);
    assert.equal((await call(owner,'labels.status',{},200,offline)).providerConfigured,false);
    const remoteOff=await call(owner,'labels.suggest',example({revision:0}));
    assert.deepEqual(remoteOff.unresolved.sort(),['fr','tr']);assert.equal(calls,0);
    const c=config({glossary:[{id:randomUUID(),labels:{en:'Cable cradle',tr:'Kablo beşiği',fr:'Support de câble'}}],protectedTerms:['Fixturemark']});
    await call(owner,'labels.configure',{...c,expectedRevision:0,providerConfigured:true},422);
    await call(owner,'labels.configure',{...c,expectedRevision:0,glossary:[{id:randomUUID(),labels:{en:'one'}}]},422);
    await call(owner,'labels.configure',{...c,expectedRevision:0,protectedTerms:['sb_secret_syntheticsecret']},422);
    const settings=await call(founder,'platform.labels.configure',{workspaceId:workspace,...c,expectedRevision:0});assert.equal(settings.revision,1);
    assert.deepEqual((await call(owner,'labels.status')).glossary,c.glossary);
    assert.equal((await call(outsider,'labels.status')).domain,'general');
    await call(owner,'labels.configure',{...config(),expectedRevision:0},409);
    assert.equal((await call(owner,'labels.configure',{...c,expectedRevision:1})).revision,1);
    assert.ok(!JSON.stringify(settings).includes(fixtureSecret));
  });

  await t.test('private input is rejected and company glossary, brands and unavailable provider never call an external service',async()=>{
    for(const bad of [{field:'invoice'},{text:'demo@example.invalid'},{text:'42.12, 29.45'},{text:'12345678'},{text:'abc\nxyz'},
      {text:'https://fixture.invalid/private'},{text:'$230'},{text:'sk-secretfixturevalue'},{text:'a'.repeat(81)},{targets:['fr','fr']},{targets:['en']},{actorId:owner.userId}]){
      await call(owner,'labels.suggest',example(bad),422);
    }
    const hit=await call(owner,'labels.suggest',example({text:'Cable cradle'}));assert.deepEqual(hit.labels,{fr:'Support de câble',tr:'Kablo beşiği'});
    assert.deepEqual(hit.origins,{fr:'company-glossary',tr:'company-glossary'});
    assert.deepEqual((await call(owner,'labels.suggest',example({text:'Fixturemark'}))).origins,{fr:'preserved',tr:'preserved'});
    assert.deepEqual((await call(owner,'labels.suggest',example({text:'Fixturemark special shelf'}))).unresolved.sort(),['fr','tr']);
    const missing=await call(owner,'labels.suggest',example(),200,offline);assert.deepEqual(missing.labels,{});assert.equal(calls,0);
  });

  await t.test('one charged attempt, duplicate in flight, same sealed replay, exact mismatch, expired result, and fresh privacy checks',async()=>{
    let started,deliver;
    const entered=new Promise(resolve=>{started=resolve;});hook=()=>{started();return new Promise(resolve=>{deliver=resolve;});};
    const input=example(),first=call(owner,'labels.suggest',input);
    await entered;
    const dup=await call(owner,'labels.suggest',input,409);assert.equal(dup.error.code,'AI_IN_PROGRESS');deliver();
    const answer=await first;assert.deepEqual(answer.labels,cleared);hook=null;
    assert.deepEqual((await call(owner,'labels.suggest',input)).labels,cleared);assert.equal(calls,1);
    assert.equal((await call(owner,'labels.suggest',{...input,targets:['fr','tr']},409)).error.code,'IDEMPOTENCY_MISMATCH');
    assert.equal((await call(owner,'labels.suggest',example(),429)).error.code,'RATE_LIMITED');
    assert.equal(remoteInputs[0].domain,'furniture-hardware');
    assert.ok(!JSON.stringify(remoteInputs).includes('Fixturemark'));
    const receipt=(await db.query('select to_jsonb(r)::text v from wow_labels.requests r where request_id=$1',[input.requestId])).rows[0].v;
    assert.ok(!receipt.includes(input.text)&&!receipt.includes(cleared.fr));
    assert.ok(sqlCalls.filter(r=>['reserve','settle','release'].includes(r.action)).every(r=>!JSON.stringify(r.data).includes(input.text)));
    await db.query("update wow_labels.requests set expires_at=now()-interval '1 minute' where request_id=$1",[input.requestId]);
    assert.equal((await call(owner,'labels.suggest',input,410)).error.code,'AI_RECEIPT_EXPIRED');assert.equal(calls,1);
    await db.exec('select wow_labels.prune()');assert.equal((await db.query('select sealed from wow_labels.requests where request_id=$1',[input.requestId])).rows[0].sealed,null);
  });

  await t.test('malformed provider declines and guarded replay never repeat or deliver injected markup',async()=>{
    await resetCooldown();reply=()=>({tr:'<img src=x>',fr:cleared.fr});
    const bad=example();assert.equal((await call(owner,'labels.suggest',bad,502)).error.code,'AI_PROVIDER_OUTPUT');
    const count=calls;assert.equal((await call(owner,'labels.suggest',bad,502)).error.code,'AI_PROVIDER_OUTPUT');assert.equal(calls,count);
    await resetCooldown();reply=()=>({tr:null,fr:cleared.fr});
    const uncertain=await call(owner,'labels.suggest',example());assert.deepEqual(uncertain.labels,{fr:cleared.fr});assert.deepEqual(uncertain.unresolved,['tr']);
    reply=()=>cleared;
  });

  await t.test('the same founder request UUID in two workspaces uses each tenant domain, action scope and receipt',async()=>{
    await call(founder,'platform.labels.configure',{workspaceId:other,expectedRevision:0,...config({domain:'sofa-manufacturing'})});
    const fields=example(),before=calls;
    reply=input=>({...cleared,fr:input.domain==='sofa-manufacturing'?'Étagère pour sièges':'Étagère de quincaillerie'});
    const first=await call(founder,'platform.labels.suggest',{workspaceId:workspace,...fields});
    await db.query("update wow_labels.requests set started_at=now()-interval '4 seconds' where actor=$1 and request_id=$2",[founder.userId,fields.requestId]);
    const second=await call(founder,'platform.labels.suggest',{workspaceId:other,...fields});
    assert.notEqual(first.labels.fr,second.labels.fr);assert.equal(calls-before,2);
    assert.equal((await call(founder,'platform.labels.suggest',{workspaceId:workspace,...fields})).labels.fr,first.labels.fr);
    assert.equal((await call(founder,'labels.suggest',fields,409)).error.code,'IDEMPOTENCY_MISMATCH');
    await db.query("update wow_labels.requests set started_at=now()-interval '2 days' where actor=$1",[founder.userId]);
    reply=()=>cleared;
    const privateName='Tenant specialty workshop';
    await call(outsider,'labels.configure',{expectedRevision:1,...config({domain:'custom',customDomainName:privateName})});
    const preview=await call(outsider,'labels.suggest',example({revision:2}));assert.deepEqual(preview.labels,cleared);
    assert.equal(remoteInputs.at(-1).domain,'general');assert.ok(!JSON.stringify(remoteInputs).includes(privateName));
  });

  await t.test('day budgets are atomic and a provider result loses access when the company policy or current session changes in flight',async()=>{
    await resetCooldown();
    const n=(await db.query("select count(*)::int n from wow_labels.requests where actor=$1 and state<>'local'",[owner.userId])).rows[0].n;
    await db.query("insert into wow_labels.requests(workspace_id,actor,request_id,session_id,request_hash,revision,scope,state,started_at) select $1,$2,gen_random_uuid(),$3,repeat('0',64),1,'company','failed',now()-interval '6 seconds' from generate_series(1,$4::int)",[workspace,owner.userId,owner.sessionId,10-n]);
    const atLimit=calls;await call(owner,'labels.suggest',example(),429);assert.equal(calls,atLimit);
    await db.query("update wow_labels.requests set started_at=now()-interval '2 days' where actor=$1",[owner.userId]);
    await db.query("insert into wow_labels.requests(workspace_id,actor,request_id,session_id,request_hash,revision,scope,state,started_at) select $1,$2,gen_random_uuid(),$3,repeat('0',64),1,'platform','failed',now()-interval '6 seconds' from generate_series(1,20)",[workspace,founder.userId,founder.sessionId]);
    await call(owner,'labels.suggest',example(),429);
    await db.query("update wow_labels.requests set started_at=now()-interval '2 days' where actor=$1",[founder.userId]);
    hook=async()=>{await call(founder,'platform.labels.configure',{workspaceId:workspace,expectedRevision:1,...config({onlineEnabled:false})});};
    await call(owner,'labels.suggest',example(),409);
    hook=null;
    await call(founder,'platform.labels.configure',{workspaceId:workspace,expectedRevision:2,...config()});
    await resetCooldown();
    hook=async()=>{await db.query('update wow_sessions set closed_at=now() where session_id=$1',[owner.sessionId]);};
    await call(owner,'labels.suggest',example({revision:3}),401);hook=null;
    await call(owner,'labels.status',{},401);
  });
});
