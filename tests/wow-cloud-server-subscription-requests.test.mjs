import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,createHash,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createSubscriptionHandler} from '../supabase/functions/mark-subscriptions/service.mjs';

const {z}=createRequire(new URL('../supabase/package.json',import.meta.url))('zod');
const origin='https://fixture.invalid',url='https://fixture.supabase.invalid';
const read=path=>readFile(new URL('../supabase/'+path,import.meta.url),'utf8');
const apply=()=>({action:'subscription.apply',requestId:uuid(),app:'showroom',name:'Ali Mark',
  companyName:'New Shop',contact:'+٩٠ (555) 125-4567'});
const list='platform.subscriptionRequests.list',review='platform.subscriptionRequests.review';
function endpoint(rpc){
  const auth=new Map();
  const handle=createSubscriptionHandler({z,url,serviceKey:'sb_secret_fixture',origins:[origin],fetch:async(input,init)=>{
    assert.equal(init.headers.apikey,'sb_secret_fixture');
    assert.equal(init.redirect,'error');
    if(input===url+'/auth/v1/user'){
      const person=auth.get(init.headers.authorization);
      return person?Response.json(person):Response.json({},{status:401});
    }
    assert.equal(init.headers.authorization,undefined);
    try{return Response.json(await rpc(input.split('/').at(-1),JSON.parse(init.body)));}
    catch(error){return Response.json({code:error.code,message:error.message},{status:400});}
  }});
  async function post(body,actor,expected=200,options={}){
    const headers={origin,'content-type':'application/json','cf-connecting-ip':'192.0.2.5',...options};
    if(actor){
      const payload=Buffer.from(JSON.stringify({sub:actor.userId,session_id:actor.sessionId})).toString('base64url');
      headers.authorization='Bearer header.'+payload+'.sig';
      auth.set(headers.authorization,{id:actor.userId,is_anonymous:actor.anonymous===true});
    }
    const response=await handle(new Request(origin,{method:'POST',headers,body:JSON.stringify(body)}));
    const result=await response.json();
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(response.status,expected,JSON.stringify(result));
    assert.equal(result.ok,expected===200);
    return result;
  }
  return {post,handle};
}

test('Edge validates inputs and routes founder and company controls to distinct RPCs',async()=>{
  const calls=[],userId=uuid(),sessionId=uuid(),workspaceId=uuid(),accountId=uuid(),actor={userId,sessionId};
  const {post,handle}=endpoint((name,args)=>{
    calls.push([name,args]);
    return {workspaceId,members:[],total:0};
  });
  assert.equal((await handle(new Request(origin,{method:'OPTIONS',headers:{origin}}))).status,204);
  await post(apply(),null,403,{origin:'https://foreign.invalid'});
  await post({...apply(),name:'A'.repeat(4400)},null,413);
  for(const extra of [{role:'owner'},{password:'do not accept'},{userId},{sourceHash:'spoofed'},{workspaceId},
    {companyName:'test\u202e'},{contact:'1234'},{app:'@business'}])await post({...apply(),...extra},null,422);
  await post({action:list},null,401);
  await post({action:list},{...actor,anonymous:true},401);
  await post({action:list},null,401,{authorization:'Bearer bad.jwt.invalid'});
  const update={workspaceId,accountId,denied:['chat'],version:'a'.repeat(32),confirmed:true};
  for(const extra of [{confirmed:false},{denied:['mark']},{denied:['chat','chat']},{version:'old'},{p_user:uuid()}]){
    await post({action:'subscription.members.set',...update,...extra},actor,422);
  }
  assert.equal(calls.length,0);
  for(const [prefix,rpc] of [['platform.memberApps','wow_platform_member_apps'],['subscription.members','wow_owner_member_apps']]){
    await post({action:prefix+'.list',workspaceId,offset:25},actor);
    await post({action:prefix+'.set',...update},actor);
    assert.deepEqual(calls.splice(0),[
      [rpc,{p_user:userId,p_session:sessionId,p_workspace:workspaceId,p_account:null,p_denied:null,p_version:null,p_offset:25}],
      [rpc,{p_user:userId,p_session:sessionId,p_workspace:workspaceId,p_account:accountId,p_denied:['chat'],p_version:update.version,p_offset:0}]
    ]);
  }
});

test('subscription requests verify live identities, company boundaries, effective grants and plan changes',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  for(const migration of JSON.parse(await read('release.json')).migrations.slice(1))await db.exec(await read(migration));
  await db.exec(await read('modules/subscription-requests.sql')); // reapplying must be safe
  const run=(sql,...args)=>db.query(sql,args);
  const value=async(sql,...args)=>(await run(sql,...args)).rows[0].value;
  const asRole=async(role,fn)=>{
    await db.exec('set role '+role);
    try{return await fn();}finally{await db.exec('reset role');}
  };
  const rpcInputs=[];
  const {post}=endpoint((name,args)=>{
    if(['wow_owner_member_apps','wow_platform_member_apps'].includes(name)){
      return asRole('service_role',()=>value('select public.'+name+'($1,$2,$3,$4,$5::text[],$6,$7) as value',
        args.p_user,args.p_session,args.p_workspace,args.p_account,args.p_denied,args.p_version,args.p_offset));
    }
    assert.equal(name,'wow_subscription_requests');
    assert.equal(Object.hasOwn(args.p_data,'setupToken'),false);
    assert.equal(Object.hasOwn(args.p_data,'replyToken'),false);
    assert.equal(Object.hasOwn(args.p_data,'pushToken'),false);
    rpcInputs.push(JSON.stringify(args.p_data));
    return asRole('service_role',()=>value('select public.wow_subscription_requests($1,$2::jsonb) as value',args.p_action,args.p_data));
  });
  const a=uuid(),b=uuid(),plan=uuid();
  await run("insert into public.wow_workspaces(id,name) values($1,'Shop A'),($2,'Shop B')",a,b);
  async function person(wid,role,permissions=[]){
    const userId=uuid(),sessionId=uuid(),name='staff'+userId.slice(0,8),email=name+'@fixture.invalid';
    await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',userId,email);
    await run('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
    if(wid){
      await run('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',userId,wid,email,name,role,permissions);
      await run('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',sessionId,userId);
    }else await run('insert into public.wow_platform_owners(user_id) values($1)',userId);
    return {userId,sessionId};
  }
  const founder=await person(),owner=await person(a,'owner'),staff=await person(a,'sales',['invoices.view']),
    other=await person(b,'sales',['chat.view']),customer=await person(a,'customer',['gallery.view']);
  const activate=wid=>run("insert into wow_limits.subscriptions(workspace_id,plan_id,expires_at) values($1,$2,now()+interval '1 day')",wid,plan);
  await run("insert into wow_limits.plans(id,name,updated_by) values($1,'Starter',$2)",plan,founder.userId);
  await activate(a);await activate(b);
  const status={action:'subscription.status',workspaceId:a,app:'chat'};
  const request={...status,action:'subscription.request',requestId:uuid(),kind:'access'};
  const approve=(id,workspaceId=a)=>({action:review,decision:'approve',id,workspaceId});

  await t.test('no direct grants, private schema and service-only RPC',async()=>{
    assert.equal(await value("select relrowsecurity as value from pg_class where oid='wow_limits.subscription_requests'::regclass"),true);
    for(const role of ['anon','authenticated','service_role']){
      await assert.rejects(asRole(role,()=>run('select * from wow_limits.subscription_requests')),/permission denied/);
      await assert.rejects(asRole(role,()=>run('select * from wow_apps.member_limits')),/permission denied/);
      for(const rpc of ['wow_owner_member_apps','wow_platform_member_apps']){
        if(role!=='service_role')await assert.rejects(asRole(role,()=>run('select public.'+rpc+'($1,$2,$3)',owner.userId,owner.sessionId,a)),/permission denied/);
      }
      if(role!=='service_role')await assert.rejects(asRole(role,()=>run("select public.wow_subscription_requests('subscription.apply','{}')")),/permission denied/);
    }
  });
  await t.test('public replay is opaque and cannot create a user or approve an unrelated company',async()=>{
    const body=apply(),receipt=await post(body);
    assert.deepEqual(receipt,{ok:true,id:body.requestId,state:'pending'});
    await post(body);await post({...body,requestId:uuid()});
    assert.equal(await value('select count(*)::int as value from public.wow_workspaces'),2);
    assert.equal(await value('select count(*)::int as value from public.wow_accounts'),4);
    await post({action:list},owner,403);
    const page=await post({action:list},founder);
    assert.equal(page.total,1);
    const [row]=page.requests;
    assert.notEqual(row.inApp,true);
    assert.equal(row.contact,'+905551254567');
    assert.equal(row.workspaceId,null);assert.equal(row.sourceHash,undefined);
    assert.equal((await post(approve(row.id),founder,409)).error.code,'SUBSCRIPTION_NOT_ACTIVE');
    const fresh=uuid();
    await run("insert into public.wow_workspaces(id,name) values($1,'New Shop')",fresh);
    await post(approve(row.id,fresh),founder,409);
    await activate(fresh);
    assert.equal((await post(approve(row.id,fresh),founder)).state,'approved');
    assert.deepEqual(await post(body),receipt);
    assert.equal((await post({action:list},founder)).total,0);
    assert.equal((await post({action:list,state:'approved'},founder)).total,1);
    await post({action:review,decision:'reject',id:row.id},founder,409);
  });
  await t.test('owner restrictions apply to one employee, survive a schema replay and cannot undo a founder restriction',async()=>{
    const peer=await person(a,'sales',['invoices.view']),secondOwner=await person(a,'owner');
    const requestList={action:'subscription.members.list',workspaceId:a};
    const pick=(who,prefix='subscription.members')=>({...requestList,action:prefix+'.list',accountId:who.userId});
    const set=(who,version,denied,prefix='subscription.members')=>({...pick(who,prefix),action:prefix+'.set',version,denied,confirmed:true});
    const identity=actor=>value("select public.wow_service('session.snapshot',$1::jsonb)->'identity' as value",actor);
    const offline=actor=>value("select wow_apps.permitted($1,'@offline') as value",actor.userId);
    const view=actor=>post({...status,app:'showroom'},actor).then(result=>result.subscription.hasAccess);
    await post(requestList,staff,403);
    await post({...requestList,workspaceId:b},owner,403);
    await post(pick(staff,'platform.memberApps'),owner,403);
    for(const blocked of [owner,secondOwner,customer,other]){
      await post(pick(blocked),owner,403);
      await post(set(blocked,'0'.repeat(32),['showroom']),owner,403);
    }
    const records=await post(requestList,owner);
    assert.deepEqual(records.members.map(x=>x.id).sort(),[peer.userId,staff.userId].sort());
    const row=records.members.find(x=>x.id===peer.userId);
    assert.equal(await offline(peer),true);
    assert.equal(await view(peer),true);
    const before=await identity(peer);
    const restricted=await post(set(peer,row.version,['showroom','chat']),owner);
    assert.equal(await view(peer),false);
    assert.equal(await view(staff),true);
    assert.equal(await offline(peer),false);assert.equal(await offline(staff),true);
    const after=await identity(peer);
    assert.equal(after.revision,before.revision+1);
    assert.ok(after.restrictedApps.includes('showroom'));
    assert.ok(!after.allowedApps.includes('showroom'));
    assert.ok((await identity(staff)).allowedApps.includes('showroom'));
    await post(set(peer,row.version,[]),owner,409);
    await db.exec(await read('modules/platform-apps.sql'));
    assert.equal(await view(peer),false);
    assert.equal(await offline(peer),false);
    assert.ok(!(await identity(peer)).allowedApps.includes('showroom'));
    await post(set(peer,restricted.members[0].version,[]),owner);
    assert.equal(await view(peer),true);
    const adminRow=(await post(pick(peer,'platform.memberApps'),founder)).members[0];
    await post(set(peer,adminRow.version,['showroom'],'platform.memberApps'),founder);
    const locked=(await post(pick(peer),owner)).members[0];
    assert.ok(locked.locked.includes('showroom'));
    await post(set(peer,locked.version,['showroom']),owner,403);
    await post(set(peer,locked.version,[]),owner);
    assert.equal(await view(peer),false);
    assert.equal(await view(staff),true);
    assert.equal(await offline(peer),false);
    await post({...request,workspaceId:b},peer,403);
  });
  await t.test('provisioning atomically creates one company, plan, unredeemed invitation and bound approval',async()=>{
    const subject={...apply(),app:'management',companyName:'Atomic Shop',contact:'atomic@fixture.invalid'};
    await post(subject,null,200,{'cf-connecting-ip':'192.0.2.77'});
    await post({...subject,replyToken:randomBytes(32).toString('hex')},null,200,{'cf-connecting-ip':'192.0.2.77'});
    const row=(await post({action:list},founder)).requests.find(x=>x.companyName===subject.companyName);
    assert.notEqual(row.inApp,true); // A replay cannot bind an older request to a new device.
    const setupToken=randomBytes(32).toString('hex');
    const claim=createHash('sha256').update(setupToken).digest('hex');
    const provision={action:'platform.subscriptionRequests.provision',id:row.id,setupToken,
      subscription:{mode:'trial',planId:plan,planVersion:1,durationDays:7}};
    const count=()=>value("select count(*)::int as value from public.wow_workspaces where name='Atomic Shop'");
    await post({...provision,deliverToDevice:true},founder,409);
    await post({...provision,deliverToDevice:true,authorizeOwner:true},founder,409);
    await post(provision,staff,403);
    await post({...provision,name:'Cannot override the company'},founder,422);
    await post({...provision,subscription:{...provision.subscription,planVersion:2}},founder,409);
    assert.equal(await count(),0);
    assert.equal(await value("select count(*)::int as value from public.wow_setup_claims where token_hash=$1",claim),0);
    const receipt=await post(provision,founder);
    assert.equal(receipt.state,'approved');
    assert.equal(receipt.id,row.id);
    assert.equal(receipt.subscription.mode,'trial');
    assert.equal(receipt.subscription.planId,plan);
    assert.equal(receipt.subscription.durationDays,7);
    assert.equal(JSON.stringify(receipt).includes(claim),false);
    assert.equal(JSON.stringify(receipt).includes(setupToken),false);
    assert.equal(await count(),1);
    assert.equal(await value("select count(*)::int as value from public.wow_accounts where workspace_id=$1",receipt.workspaceId),0);
    assert.equal(await value("select count(*)::int as value from public.wow_setup_claims where workspace_id=$1 and token_hash=$2 and used_at is null and expires_at between now()+interval '59 minutes' and now()+interval '61 minutes'",receipt.workspaceId,claim),1);
    assert.deepEqual(await post(provision,founder),receipt);
    assert.equal(await value("select revision as value from wow_apps.access where app_id='management' and workspace_id=$1",receipt.workspaceId),1);
    assert.equal(await value("select wow_apps.allowed($1,'owner','management') as value",receipt.workspaceId),true);
    assert.equal(await value("select wow_apps.allowed($1,'manager','management') as value",receipt.workspaceId),false);
    assert.equal(await value("select wow_apps.allowed($1,'owner','management') as value",b),false);
    await post(provision,await person(),409);
    await post({...provision,subscription:{...provision.subscription,durationDays:10}},founder,409);
    await post({...provision,setupToken:randomBytes(32).toString('hex')},founder,409);
    await run("update public.wow_setup_claims set expires_at=now()-interval '1 minute' where token_hash=$1",claim);
    await post(provision,founder,409);
    assert.equal(await count(),1);
  });
  function applications(){
    const token=()=>randomBytes(32).toString('hex');
    const digest=secret=>createHash('sha256').update(secret).digest('hex');
    const headers={'cf-connecting-ip':'192.0.2.85'};
    const application=label=>({...apply(),app:'management',companyName:label+' Store',
      contact:label+'@fixture.invalid',replyToken:token()});
    const reply=({requestId,app,replyToken})=>({action:'subscription.reply',requestId,app,replyToken});
    const opaque=({requestId})=>({id:requestId,state:'pending',ok:true});
    const submit=async body=>assert.deepEqual(await post(body,null,200,headers),opaque(body));
    async function locate(body){
      const matches=(await post({action:list},founder)).requests.filter(r=>r.companyName===body.companyName);
      assert.equal(matches.length,1);
      assert.equal(matches[0].inApp,true);
      assert.doesNotMatch(JSON.stringify(matches),/hash|token|[0-9a-f]{64}/i);
      return matches[0].id;
    }
    const create=id=>({action:'platform.subscriptionRequests.provision',id,setupToken:token(),deliverToDevice:true,
      subscription:{mode:'trial',planId:plan,planVersion:1,durationDays:7}});
    return {token,digest,application,reply,opaque,submit,locate,create};
  }
  await t.test('direct delivery alone preserves separate approval by the founder',async()=>{
    const {token,digest,application,reply,opaque,submit,locate,create}=applications();
    const body=application('direct'),check=reply(body),wrong=token();
    await submit(body);
    await submit(body);
    await submit({...body,replyToken:wrong});
    const duplicate={...body,requestId:uuid(),replyToken:token()};
    await submit(duplicate);
    assert.deepEqual(await post(check),opaque(body));
    const direct=create(await locate(body));
    await post(direct,owner,403);
    const approved=await post(direct,founder);
    assert.equal(approved.deliveredToDevice,true);
    assert.equal(approved.state,'approved');
    assert.ok(Date.parse(approved.expiresAt)>Date.now());
    assert.doesNotMatch(JSON.stringify(approved),/hash|token|[0-9a-f]{64}/i);
    await submit(body);
    assert.deepEqual(await post({...direct,setupToken:token()},founder),approved);
    await post({...direct,authorizeOwner:true},founder,409);
    const manualRetry={...direct};delete manualRetry.deliverToDevice;
    await post(manualRetry,founder,409);
    await post(direct,await person(),409);
    await post({...direct,subscription:{...direct.subscription,durationDays:9}},founder,409);
    await post({...check,replyToken:undefined},null,422);
    for(const candidate of [reply(duplicate),{...check,replyToken:wrong},
      {...check,app:'showroom'},{...check,requestId:uuid()},{...check,requestId:direct.id}]){
      assert.deepEqual(await post(candidate),opaque(candidate));
    }
    const delivered=await post(check);
    assert.match(delivered.setupToken,/^[a-f0-9]{64}$/);
    assert.notEqual(delivered.setupToken,direct.setupToken);
    assert.notEqual(delivered.setupToken,body.replyToken);
    assert.deepEqual(delivered,{ok:true,id:body.requestId,state:'approved',setupToken:delivered.setupToken,
      workspaceId:approved.workspaceId,expiresAt:approved.expiresAt});
    assert.deepEqual(await post(check),delivered);
    const claimHash=digest(delivered.setupToken),workspaceId=approved.workspaceId;
    assert.deepEqual((await run('select token_hash from public.wow_setup_claims where workspace_id=$1',workspaceId)).rows,
      [{token_hash:claimHash}]);
    const record=await value('select to_jsonb(r) as value from wow_limits.subscription_requests r where id=$1',direct.id);
    for(const raw of [body.replyToken,direct.setupToken,delivered.setupToken]){
      assert.equal(rpcInputs.some(input=>input.includes(raw)),false);
      assert.equal(JSON.stringify(record).includes(raw),false);
    }
    await run("update public.wow_workspaces set status='suspended' where id=$1",workspaceId);
    assert.deepEqual(await post(check),{ok:true,id:body.requestId,state:'expired'});
    await run("update public.wow_workspaces set status='active' where id=$1",workspaceId);
    assert.deepEqual(await post(check),delivered);
    const userId=uuid(),email=userId+'@fixture.invalid';
    await run('insert into auth.users(id,email) values($1,$2)',userId,email);
    const claim={workspaceId,claimHash,userId,email,profile:{name:'First owner',username:'firstowner',role:'owner',permissions:[]}};
    assert.deepEqual(await value("select public.wow_owner_enrollment('setup.claim',$1::jsonb) as value",claim),
      {workspaceId,pendingApproval:true});
    assert.equal(await value('select status as value from public.wow_accounts where id=$1',userId),'suspended');
    const alerts=await value('select public.wow_platform_owner_alerts($1,$2,0) as value',founder.userId,founder.sessionId);
    assert.equal(alerts.requests.filter(r=>r.workspaceId===workspaceId&&r.username==='firstowner').length,1);
    assert.deepEqual(await post(check),{ok:true,id:body.requestId,state:'submitted'});
    await post(direct,founder,409);
    await post({...direct,authorizeOwner:true},founder,409);
    await value("select public.wow_founder_activation($1,$2,'company.approveOwner',$3::jsonb) as value",
      founder.userId,founder.sessionId,{workspaceId,ownerId:userId});
    assert.deepEqual(await post(check),{ok:true,id:body.requestId,state:'active',workspaceId});
    assert.deepEqual(await post({...check,replyToken:wrong}),opaque(body));
    await run("update wow_limits.subscription_requests set created_at=now()-interval '15 days' where id=$1",direct.id);
    assert.deepEqual(await post(check),opaque(body));

    for(const state of ['rejected','invitation','expired']){
      const subject=application(state);
      await submit(subject);
      const id=await locate(subject);
      if(state==='rejected')await post({action:review,id,decision:'reject'},founder);
      else {
        const provision=create(id);
        if(state==='invitation')delete provision.deliverToDevice;
        const result=await post(provision,founder);
        if(state==='expired'){
          await run("update public.wow_setup_claims set expires_at=now()-interval '1 minute' where workspace_id=$1",result.workspaceId);
          await post(provision,founder,409);
        }
      }
      assert.deepEqual(await post(reply(subject)),{ok:true,id:subject.requestId,state});
      assert.deepEqual(await post({...reply(subject),replyToken:body.replyToken}),opaque(subject));
    }
    const stale=application('stale');
    await submit(stale);
    const id=await locate(stale);
    await run("update wow_limits.subscription_requests set created_at=now()-interval '14 days' where id=$1",id);
    assert.equal((await post({action:list},founder)).requests.find(row=>row.id===id).inApp,false);
    await post(create(id),founder,409);
    await post({...create(id),authorizeOwner:true},founder,409);
    await post({action:review,id,decision:'reject'},founder);
    assert.deepEqual(await post(reply(stale)),opaque(stale));
  });
  await t.test('one explicit founder authorization applies only to the named owner and original live device invitation',async()=>{
    const {token,digest,application,reply,opaque,submit,locate,create}=applications();
    const body={...application('single'),name:'Mónica Öztürk',pushToken:token()},check=reply(body);
    await post({...body,app:'showroom'},null,422);
    await post({...body,replyToken:undefined},null,422);
    await post({...body,authorizeOwner:true},null,422);
    await submit(body);
    const provision={...create(await locate(body)),authorizeOwner:true};
    const sealed=()=>value('select reply_notice as value from wow_limits.subscription_requests where id=$1',provision.id);
    const initial=await sealed();
    assert.ok(initial&&initial.length>100&&!initial.includes(body.pushToken));
    assert.ok(!rpcInputs.join('').includes(body.pushToken));
    await post({...check,replyToken:token(),pushToken:token()});
    assert.equal(await sealed(),initial);
    await post({...check,pushToken:token()});
    assert.notEqual(await sealed(),initial);
    await post({...provision,deliverToDevice:false},founder,422);
    await post({...provision,deliverToDevice:undefined},founder,422);
    await post(provision,owner,403);
    const issued=await post(provision,founder);
    assert.equal(issued.deliveredToDevice,true);
    assert.equal(issued.ownerAuthorized,true);
    assert.equal(await sealed(),null);
    assert.doesNotMatch(JSON.stringify(issued),/replyNotice|noticeBinding|pushToken/);
    await post({...check,pushToken:token()});
    assert.equal(await sealed(),null);
    assert.deepEqual(await post({...provision,setupToken:token()},founder),issued);
    assert.deepEqual(await post({...check,replyToken:token()}),opaque(body));
    const delivered=await post(check),workspaceId=issued.workspaceId;
    assert.match(delivered.setupToken,/^[a-f0-9]{64}$/);
    assert.deepEqual(delivered,{ok:true,id:body.requestId,state:'approved',workspaceId,expiresAt:issued.expiresAt,
      ownerAuthorized:true,ownerName:body.name,setupToken:delivered.setupToken});
    const userId=uuid(),email=userId+'@fixture.invalid';
    await run('insert into auth.users(id,email) values($1,$2)',userId,email);
    const claimHash=digest(delivered.setupToken);
    const receiptHash=({app,requestId,replyToken})=>digest('wow/receipt/v1/'+app+'/'+requestId.toLowerCase()+'/'+replyToken);
    const proof={applicationReceiptHash:receiptHash(body)};
    const claim=(name=body.name.normalize('NFD'),binding=proof)=>value("select public.wow_owner_enrollment('setup.claim',$1::jsonb) as value",
      {workspaceId,claimHash,userId,email,...binding,profile:{name,username:'singleowner',role:'owner',permissions:[]}});
    const audit=()=>value("select count(*)::int as value from public.wow_platform_company_audit where workspace_id=$1 and actor_id=$2 and action='owner_approved'",workspaceId,founder.userId);
    const denied=async (name,binding)=>{
      await assert.rejects(claim(name,binding),/ACCESS_DENIED/);
      assert.equal(await value('select count(*)::int as value from public.wow_accounts where workspace_id=$1',workspaceId),0);
      assert.equal(await value('select used_at is null as value from public.wow_setup_claims where token_hash=$1',claimHash),true);
      assert.equal(await audit(),0);
    };
    await denied(body.name,{});
    for(const change of [{app:'chat'},{requestId:uuid()},{replyToken:token()}]){
      await denied(body.name,{applicationReceiptHash:receiptHash({...body,...change})});
    }
    await denied('Other Person');
    await run('update public.wow_platform_owners set active=false where user_id=$1',founder.userId);
    await denied();
    await run('update public.wow_platform_owners set active=true where user_id=$1',founder.userId);
    const access=enabled=>run("update wow_apps.access set enabled=$2 where workspace_id=$1 and app_id='management'",workspaceId,enabled);
    await access(false);
    await denied();
    await access(true);
    await run("update wow_limits.subscriptions set expires_at=now()-interval '1 day' where workspace_id=$1",workspaceId);
    await denied();
    await run("update wow_limits.subscriptions set expires_at=now()+interval '1 day' where workspace_id=$1",workspaceId);
    const result=await claim();
    assert.equal(result.workspaceId,workspaceId);
    assert.notEqual(result.pendingApproval,true);
    assert.equal(await value('select status as value from public.wow_accounts where id=$1 and workspace_id=$2',userId,workspaceId),'active');
    assert.equal(await value('select approved_at is not null and approved_by=$3 as value from public.wow_owner_approval_requests where workspace_id=$1 and owner_id=$2',workspaceId,userId,founder.userId),true);
    const inbox=await value('select public.wow_platform_owner_alerts($1,$2,0) as value',founder.userId,founder.sessionId);
    assert.equal(inbox.total,0);
    assert.deepEqual(await post(check),{ok:true,id:body.requestId,state:'active',workspaceId});
    await assert.rejects(claim(),/SETUP_PROOF_INVALID/);
    await post(provision,founder,409);
    assert.equal(await audit(),1);
    await access(false);
    const blocked=await post(check);
    assert.notEqual(blocked.state,'active');
    assert.equal(blocked.setupToken,undefined);
  });
  await t.test('replacing a preauthorized invitation invalidates the old proof and restores separate owner review',async()=>{
    const {application,reply,submit,locate,create,digest,token}=applications();
    const body=application('reissued');
    await submit(body);
    const provision={...create(await locate(body)),authorizeOwner:true};
    const {workspaceId}=await post(provision,founder);
    const original=await post(reply(body));
    assert.equal(original.ownerAuthorized,true);
    const replacement=digest(token());
    await value("select public.wow_founder_activation($1,$2,'company.reissue',$3::jsonb) as value",
      founder.userId,founder.sessionId,{workspaceId,claimHash:replacement,expiresAt:new Date(Date.now()+3600000).toISOString()});
    assert.deepEqual(await post(reply(body)),{ok:true,id:body.requestId,state:'expired'});
    await post(provision,founder,409);
    const userId=uuid(),email=userId+'@fixture.invalid';
    await run('insert into auth.users(id,email) values($1,$2)',userId,email);
    const claim=claimHash=>value("select public.wow_owner_enrollment('setup.claim',$1::jsonb) as value",
      {workspaceId,claimHash,userId,email,profile:{name:body.name,username:'replacement',role:'owner',permissions:[]}});
    await assert.rejects(claim(digest(original.setupToken)),/SETUP_PROOF_INVALID/);
    assert.deepEqual(await claim(replacement),{workspaceId,pendingApproval:true});
    assert.equal(await value('select status as value from public.wow_accounts where id=$1',userId),'suspended');
    assert.equal(await value("select count(*)::int as value from public.wow_platform_company_audit where workspace_id=$1 and action='owner_approved'",workspaceId),0);
  });
  await t.test('verified member, strict company and app scoping, member-specific grants and review',async()=>{
    await post(status,other,403);
    await post(request,other,403);
    await post(status,customer,403);
    await post(status,{...staff,sessionId:owner.sessionId},401);
    await post({...request,userId:owner.userId},staff,422);
    await post({...request,app:'unlisted'},staff,422);
    const initial=await post(status,staff);
    assert.equal(initial.subscription.plan,'Starter');
    assert.equal(initial.subscription.active,true);
    assert.equal(initial.subscription.hasAccess,false);
    const pending=await post(request,staff);
    assert.deepEqual(await post({...request,requestId:uuid()},staff),pending);
    await post({...request,kind:'renew'},staff,409);
    assert.equal((await post(status,staff)).requests.length,1);
    assert.equal((await post(status,owner)).requests.length,0);
    assert.equal((await post({...status,app:'showroom'},staff)).requests.length,0);
    assert.equal((await post({...status,workspaceId:b},other)).requests.length,0);
    await post(approve(pending.id),owner,403);
    await post(approve(pending.id,b),founder,403);
    await post(approve(pending.id),founder,409);
    await run("update wow_accounts set permissions=array['chat.view'] where id=$1",staff.userId);
    await post(status,staff,401); // real permission changes invalidate the old session
    staff.sessionId=uuid();
    await run('insert into auth.sessions(id,user_id) values($1,$2)',staff.sessionId,staff.userId);
    await run('insert into public.wow_sessions(session_id,account_id,session_version) select $1,id,session_version from public.wow_accounts where id=$2',staff.sessionId,staff.userId);
    await run("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'chat',true,array['sales'],1,now())",a);
    await post(approve(pending.id),founder,409);
    await run("update wow_apps.access set blocked_roles='{}' where workspace_id=$1 and app_id='chat'",a);
    await run("insert into wow_apps.member_limits(workspace_id,account_id,founder_denied,changed_by) values($1,$2,array['chat'],$3)",a,staff.userId,founder.userId);
    await post(approve(pending.id),founder,409);
    assert.equal((await post(status,staff)).subscription.hasAccess,false);
    await run("update wow_apps.member_limits set founder_denied='{}' where workspace_id=$1 and account_id=$2",a,staff.userId);
    assert.equal((await post(approve(pending.id),founder)).state,'approved');
    assert.equal((await post(approve(pending.id),founder)).state,'approved');
    assert.equal((await post(request,staff)).state,'approved');
    assert.equal((await post({...request,requestId:uuid()},staff,409)).error.code,'ACCESS_ALREADY_GRANTED');
    const final=await post(status,staff);
    assert.equal(final.subscription.hasAccess,true);
    assert.equal(final.requests[0].state,'approved');
  });
  await t.test('renewal needs a live plan change, rejection never grants rights and revoked sessions stop working',async()=>{
    const renewal={...request,kind:'renew',requestId:uuid()};
    const {id}=await post(renewal,staff);
    await post(approve(id),founder,409);
    await run("update wow_limits.subscriptions set expires_at=now()-interval '1 day' where workspace_id=$1",a);
    assert.equal((await post(status,staff)).subscription.active,false);
    await post(approve(id),founder,409);
    await run("update wow_limits.subscriptions set expires_at=now()+interval '30 days' where workspace_id=$1",a);
    assert.equal((await post(approve(id),founder)).state,'approved');
    const second=await post({...request,app:'accounting',requestId:uuid()},staff);
    await post({action:review,decision:'reject',id:second.id},founder);
    const result=await post({...status,app:'accounting'},staff);
    assert.equal(result.requests[0].state,'rejected');assert.equal(result.subscription.hasAccess,false);
    await run('update public.wow_sessions set closed_at=now() where session_id=$1',staff.sessionId);
    await post(status,staff,401);
    await run('delete from auth.sessions where id=$1',founder.sessionId);
    await post({action:list},founder,403);
  });
  await t.test('public intake is bounded across changing request IDs',async()=>{
    const count=()=>value("select count(*)::int as value from wow_limits.subscription_requests where kind='new'");
    const before=await count();
    for(let i=0;i<7;i++)await post({...apply(),contact:'person'+i+'@fixture.invalid'});
    await post({...apply(),contact:'another@fixture.invalid'},null,429);
    assert.equal(await count(),before+7);
  });
});
