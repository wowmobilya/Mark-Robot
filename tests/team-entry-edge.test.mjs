import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createTeamEntry} from '../supabase/functions/wow-team-entry/handler.mjs';

const origin='https://markrobot.wowfurniture.com.tr',url='https://fixture.invalid',apikey='sb_publishable_fixture',serviceKey='sb_secret_fixture';
const owner='11111111-1111-4111-8111-111111111111',employee='22222222-2222-4222-8222-222222222222';
const workspaceId='33333333-3333-4333-8333-333333333333',sessionId='44444444-4444-4444-8444-444444444444';
const claimId='55555555-5555-4555-8555-555555555555',email='employee@fixture.invalid';
const rpc='/rest/v1/rpc/wow_team_entry',auth='/auth/v1/user',lookup='/auth/v1/admin/users/'+employee;
const generate='/auth/v1/admin/generate_link',verify='/auth/v1/verify',logout='/auth/v1/logout?scope=local';
const sha=value=>createHash('sha256').update(value).digest('hex');
const exp=Math.floor(Date.now()/1000)+1800;
const token=(sub,extra={})=>'header.'+Buffer.from(JSON.stringify({sub,role:'authenticated',session_id:sessionId,exp,...extra})).toString('base64url')+'.signature';
const bearer='Bearer '+token(owner);
const issue={action:'team.issue',accountId:employee};
const redeem={action:'team.redeem',app:'chat',phone:'a'.repeat(64),tokenHash:'b'.repeat(64),installationProof:'c'.repeat(64)};
const account={id:employee,role:'sales',status:'active',permissions:['chat.view'],sessionVersion:3};
const opened={workspaceId,identity:{currentAccount:account,allowedApps:['chat','showroom','accounting'],revision:1,accounts:[account],audit:[]}};
const claim={workspaceId,userId:employee,email,claimId,version:3};
const generated={user:{id:employee,email},properties:{verification_type:'magiclink',hashed_token:'fixtureOTP'}};
const session={access_token:token(employee),refresh_token:'fixtureRefresh',user:{email}};
const busy=()=>Response.json({code:'P0001',message:'TEAM_BUSY'},{status:400});
function fixture(override=()=>{}){
  const calls=[],sleeps=[];
  const handler=createTeamEntry({url,apikey,serviceKey,sleep:async ms=>sleeps.push(ms),fetcher:async(endpoint,options)=>{
    const path=endpoint.slice(url.length),body=options.body&&JSON.parse(options.body);
    const action=path===rpc?body.p_action:path;
    calls.push({path,action,...options,body});
    const custom=await override(action,body,calls);
    if(custom!==undefined)return custom instanceof Response?custom:Response.json(custom);
    if(action===auth)return Response.json(options.headers.authorization===bearer?{id:owner}:{id:employee,email});
    if(action==='issue')return Response.json({workspaceId,companyName:'Fixture',apps:['chat','accounting'],extra:'private'});
    if(action==='claim')return Response.json(claim);
    if(action===lookup)return Response.json({id:employee,email});
    if(action===generate)return Response.json(generated);
    if(action===verify)return Response.json(session);
    if(action==='open')return Response.json({...opened,internal:'private'});
    if(action===logout)return new Response(null,{status:204});
    throw Error('Unexpected route');
  }});
  const send=async(body=redeem,headers={},method='POST')=>{
    const request=new Request(url+'/functions/v1/wow-team-entry',{method,
      headers:{origin,'user-agent':body?.action==='team.issue'?'Android WowManagementAndroid/1':'Android WowChatAndroid/1','content-type':'application/json',...headers},
      body:method==='POST'?JSON.stringify(body):undefined});
    const response=await handler(request);
    return {status:response.status,headers:response.headers,body:response.status===204?null:await response.json()};
  };
  return {calls,sleeps,send,actions:()=>calls.map(c=>c.action)};
}
test('team.issue validates Auth and derives actor credentials from the verified token before issuing',async()=>{
  const f=fixture(),res=await f.send(issue,{authorization:bearer});
  assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
  assert.equal(res.headers.get('access-control-allow-origin'),origin);
  assert.deepEqual(f.actions(),[auth,'issue']);
  const {tokenHash}=res.body;
  assert.match(tokenHash,/^[a-f0-9]{64}$/);
  assert.deepEqual(res.body,{ok:true,tokenHash,workspaceId,companyName:'Fixture',apps:['chat','accounting']});
  assert.deepEqual(f.calls[1].body,{p_action:'issue',p_data:{accountId:employee,userId:owner,sessionId,digest:sha(tokenHash)}});
  assert.equal(f.calls[0].headers.authorization,bearer);
  assert.equal(f.calls[0].headers.apikey,apikey);
  assert.equal(f.calls[1].headers.apikey,serviceKey);
  assert.equal(f.calls[1].headers.authorization,undefined);
});
test('WebView with a default HTTP UA requires the matching app header, not just an Android browser',async()=>{
  const ua='Mozilla/5.0 (Linux; Android 16; K; wv) AppleWebKit/537.36 Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36';
  const f=fixture(),header='x-wow-team-app';
  assert.match((await f.send(null,{},'OPTIONS')).headers.get('access-control-allow-headers'),/x-wow-team-app/i);
  assert.equal((await f.send(issue,{'user-agent':ua,authorization:bearer})).body.error.code,'MANAGEMENT_APP_REQUIRED');
  for(const [agent,hint] of [[ua,'chat'],[ua.replace('; wv',''),'management'],[ua+' WowFullAndroid/1','management'],
    [ua+' AndroidBusiness/1','management'],[ua+' WowManagementAndroid/1','accounting'],[ua,'management, chat']]){
    assert.equal((await f.send(issue,{'user-agent':agent,[header]:hint,authorization:bearer})).status,403);
  }
  assert.equal((await f.send(redeem,{'user-agent':ua,[header]:'accounting'})).status,403);
  assert.equal((await f.send(issue,{'user-agent':ua,[header]:'management'})).status,401);
  assert.deepEqual(f.actions(),[]);
  assert.equal((await f.send(issue,{'user-agent':ua,[header]:'management',authorization:bearer})).status,200);
  assert.deepEqual(f.actions(),[auth,'issue']);
  for(const app of ['accounting','showroom','chat']){
    const g=fixture();
    assert.equal((await g.send({...redeem,app},{'user-agent':ua,[header]:app})).status,200);
    assert.deepEqual(g.actions(),['claim',lookup,generate,verify,auth,'open']);
  }
});
test('scoped owner guidance and provider errors never disclose employee details to a redeemer',async()=>{
  for(const message of ['OWNER_REQUIRED','EMPLOYEE_DEVICE_BLOCKED','EMPLOYEE_INACTIVE','EMPLOYEE_EXPIRED','EMPLOYEE_AUTH_UNAVAILABLE','SESSION_REVOKED']){
    const f=fixture(k=>['issue','claim'].includes(k)?Response.json({code:'P0001',message,details:email},{status:400}):undefined);
    assert.deepEqual((await f.send(issue,{authorization:bearer})).body,{ok:false,error:{code:message,message}});
    assert.equal((await f.send()).body.error.code,'ACCESS_DENIED');
  }
  const f=fixture(k=>k==='issue'?Response.json({code:'PGRST202',message:email},{status:404}):undefined);
  assert.equal((await f.send(issue,{authorization:bearer})).body.error.code,'SERVICE_UNAVAILABLE');
  assert.deepEqual(f.actions(),[auth,'issue']);
});
test('issue rejects missing, anonymous, expired or mismatched credentials and never trusts a supplied actor',async()=>{
  for(const [header,custom] of [[{},undefined],[{authorization:bearer},{id:owner,is_anonymous:true}],
    [{authorization:bearer},{id:employee}],[{authorization:'Bearer '+token(owner,{exp:1})},{id:owner}],
    [{authorization:'Bearer '+token(owner,{session_id:'bad'})},{id:owner}],[{authorization:bearer},Response.json({error:'private'},{status:401})]]){
    const f=fixture(action=>action===auth?custom:undefined);
    assert.equal((await f.send(issue,header)).status,401);assert.ok(!f.actions().includes('issue'));
  }
  const f=fixture();assert.equal((await f.send({...issue,userId:owner},{authorization:bearer})).status,400);
  for(const ua of ['AndroidBusiness/1','WowChatAndroid/1','WowFullAndroid/1','WowManagementAndroid/1 WowChatAndroid/1'])
    assert.equal((await f.send(issue,{authorization:bearer,'user-agent':ua})).status,403);
  assert.equal((await f.send({...redeem,phone:redeem.tokenHash})).status,403);
  assert.deepEqual(f.calls,[]);
});
test('origin, preflight, method, native app, body and credential checks precede any service request',async()=>{
  const f=fixture();
  assert.equal((await f.send(null,{},'OPTIONS')).status,204);
  assert.equal((await f.send(null,{},'GET')).status,405);
  for(const headers of [{origin:''},{origin:origin+'.invalid'},{'user-agent':'browser'},{'user-agent':'AndroidBusiness/1'},
    {'user-agent':'WowManagementAndroid/1 WowChatAndroid/1'},{authorization:bearer}]){
    assert.equal((await f.send(redeem,headers)).status,403);
  }
  for(const change of [{installationProof:'wrong'},{phone:'A'.repeat(64)},{tokenHash:['a'.repeat(64)]},{app:'mark'},
    {userId:employee},{workspaceId},{action:'claim'},{claimId}]){
    assert.equal((await f.send({...redeem,...change})).status,400);
  }
  assert.equal((await f.send({...redeem,phone:'0'.repeat(3000)})).status,413);
  assert.deepEqual(f.calls,[]);
});
for(const app of ['chat','accounting','showroom'])test(app+' uses only bound digests, the verified employee and one independent session',async()=>{
  const f=fixture();
  const response=await f.send({...redeem,app},{'user-agent':app==='chat'?'Android WowChatAndroid/1':'Android MarkBusiness/1.1 AndroidBusiness/1'});
  assert.equal(response.status,200);assert.deepEqual(f.actions(),['claim',lookup,generate,verify,auth,'open']);
  const binding={app,digest:sha(redeem.tokenHash),phoneHash:sha(redeem.phone)};
  assert.deepEqual(f.calls[0].body,{p_action:'claim',p_data:binding});
  assert.deepEqual(f.calls[1].method,'GET');
  assert.deepEqual(f.calls[2].body,{type:'magiclink',email});
  assert.deepEqual(f.calls[3].body,{type:'email',token_hash:'fixtureOTP'});
  assert.equal(f.calls[4].headers.authorization,'Bearer '+token(employee));
  assert.deepEqual(f.calls[5].body,{p_action:'open',p_data:{...binding,claimId,userId:employee,sessionId,
    installationHash:sha(employee+':'+redeem.installationProof)}});
  for(const call of f.calls){
    assert.equal(call.redirect,'error');assert.equal(call.credentials,'omit');
    assert.equal(call.headers.apikey,[rpc,lookup,generate].includes(call.path)?serviceKey:apikey);
  }
  assert.deepEqual(response.body,{ok:true,...opened,session:{access_token:token(employee),refresh_token:'fixtureRefresh',expires_at:exp}});
});
test('identity must exist before generating a link and match the generated user before OTP exchange',async()=>{
  for(const [action,data,forbidden] of [['claim',{...claim,userId:'bad'},lookup],
    [lookup,Response.json({message:'missing'},{status:404}),generate],[lookup,{id:owner,email},generate],
    [lookup,{id:employee,email:'other@fixture.invalid'},generate],[lookup,{id:employee,email,is_anonymous:true},generate],
    [generate,{...generated,user:{id:owner,email}},verify],[generate,{...generated,properties:{verification_type:'signup'}},verify]]){
    const f=fixture(key=>key===action?data:undefined);assert.equal((await f.send()).status,403);
    assert.equal(f.actions().includes(forbidden),false);
  }
});
test('late Auth, epoch, scope or open failures close only the new session without disclosing any credentials',async()=>{
  for(const [action,data] of [[auth,{id:owner,email}],[auth,{id:employee,email,is_anonymous:true}],
    ['open',{...opened,workspaceId:owner}],['open',{...opened,identity:{...opened.identity,allowedApps:['showroom']}}],
    ['open',Response.json({code:'P0001',message:'DEVICE_LIMIT_REACHED',details:email},{status:400})],
    ...[{id:owner},{sessionVersion:4},{role:'owner'},{role:'customer'},{status:'suspended'}].map(change=>
      ['open',{...opened,identity:{...opened.identity,currentAccount:{...account,...change}}}])]){
    const f=fixture(key=>key===action?data:undefined),result=await f.send();
    assert.equal(result.body.ok,false);assert.equal(f.actions().at(-1),logout);
    assert.equal(f.calls.at(-1).headers.authorization,'Bearer '+token(employee));
    for(const value of [serviceKey,session.access_token,session.refresh_token,email,claimId,redeem.tokenHash,'fixtureOTP']){
      assert.equal(JSON.stringify(result.body).includes(value),false);
    }
  }
});
test('only explicit TEAM_BUSY at claim retries with a bounded budget',async()=>{
  const ok=fixture((key,_,calls)=>key==='claim'&&calls.length<3?busy():undefined);
  assert.equal((await ok.send()).status,200);assert.deepEqual(ok.sleeps,[250,500]);
  const blocked=fixture(key=>key==='claim'?busy():undefined);
  assert.equal((await blocked.send()).status,409);assert.equal(blocked.calls.length,5);
  for(const stage of ['claim','open',verify]){
    const f=fixture(key=>{if(key===stage)throw Error('private '+email);});
    const res=await f.send();assert.equal(res.status,503);assert.equal(f.actions().filter(x=>x===stage).length,1);
    assert.deepEqual(f.sleeps,[]);assert.equal(JSON.stringify(res.body).includes(email),false);
    if(stage==='open')assert.equal(f.actions().at(-1),logout);
  }
});
test('team activation accepts a distinct employee phone only at the authenticated open step',async()=>{
  const f=fixture(),employeePhone='7'.repeat(64);
  for(const value of [redeem.phone,redeem.installationProof,redeem.tokenHash,[],null,'bad']){
    assert.equal((await f.send({...redeem,employeePhone:value})).status,400);
  }
  const response=await f.send({...redeem,employeePhone});
  assert.equal(response.status,200);
  assert.equal(f.calls[0].body.p_data.employeePhoneHash,undefined);
  assert.equal(f.calls[5].body.p_data.employeePhoneHash,sha(employee+':employee-phone:'+employeePhone));
  assert.equal(JSON.stringify([response.body,f.calls]).includes(employeePhone),false);
});
