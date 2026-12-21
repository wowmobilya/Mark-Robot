import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createHandler, sha256} from '../supabase/functions/wow-cloud/core.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';
import {createAccountRecovery} from '../supabase/functions/wow-cloud/modules/account-recovery.mjs';

// Run the real HTTP handler, REST adapter and mail renderer. Only the two outgoing
// transports are replaced. The SQL suite independently checks the actual database.
const origin = 'https://workspace.test', email = 'person@example.test';
const username = 'example', password = 'New fixture password', digest = /^[0-9a-f]{64}$/;
const json = (body, status = 200) => Response.json(body, {status});
const token = id => 'fixture.' + Buffer.from(JSON.stringify({session_id:id})).toString('base64url') + '.fixture';
const codes = ['auth.recoveryStart', 'auth.recoveryCode', 'auth.recoveryFinish'];
const privateActions = ['recovery.status', 'recovery.send', 'recovery.confirm'];

function fixture(config = {}) {
  const actor = {userId:randomUUID(), sessionId:randomUUID()};
  const workspaceId = randomUUID(), access = token(actor.sessionId);
  const target = {workspaceId, accountId:actor.userId, operationId:randomUUID(), sessionVersion:2};
  const session = {access_token:access, refresh_token:'fixture-refresh', user:{id:actor.userId}};
  const state = {now:Date.UTC(2026,11,1), verified:false, revoked:false, eligible:true, mailStatus:200, updateStatus:200};
  const calls = [], steps = [], mail = [], tasks = [], unexpected = [];
  let pending;
  function recovery(action, data) {
    steps.push({action, data});
    if (action === 'status') {
      if (state.revoked) return json({code:'P0001',message:'SESSION_REVOKED'}, 400);
      return json({allowed:state.eligible, verified:state.verified, workspaceId, username, sessionVersion:1});
    }
    if (action === 'verify' || action === 'reset') {
      if (state.limited) return json({limited:true});
      if (!state.eligible) return json({allowed:false});
      pending = {action, ...data};
      return json({allowed:true});
    }
    if (!pending || pending.requestId !== data.requestId || pending.proof !== data.proof)
      return json({allowed:false});
    if (action === 'cancel') {
      pending = null;
      return json({allowed:false});
    }
    if (action === 'confirm' && pending.action === 'verify' && pending.sessionId === data.sessionId) {
      state.verified = true;
      pending = null;
      return json({verified:true});
    }
    if (action === 'redeem' && pending.action === 'reset') {
      pending = {action:'change', requestId:data.requestId, proof:data.ticketHash};
      return json({allowed:true});
    }
    if (action === 'change' && pending.action === 'change') {
      state.revoked = true;
      pending = null;
      return json(target);
    }
    return json({allowed:false});
  }
  async function provider(url, init) {
    const path = url.replace('https://provider.test','');
    const body = init.body && JSON.parse(init.body);
    calls.push({path, body, method:init.method, authorization:init.headers.authorization});
    switch (path) {
      case '/auth/v1/user': return json(session.user);
      case '/auth/v1/token?grant_type=password':
        if (body.password !== 'fixture-password') return json({message:'private provider reason'},400);
        return json(state.reauth ? {...session,access_token:token(state.reauth)} : session);
      case '/auth/v1/token?grant_type=refresh_token': return json(session);
      case '/auth/v1/logout?scope=local': return json({});
      case '/rest/v1/rpc/wow_service':
        if (body.p_action === 'auth.resolve')
          return json({userId:actor.userId, email:'internal@example.test', attemptId:'fixture-attempt'});
        if (['auth.succeeded','auth.failed'].includes(body.p_action)) return json({});
        break;
      case '/rest/v1/rpc/wow_password_login_version': return json(1);
      case '/rest/v1/rpc/wow_device_session':
      case '/rest/v1/rpc/wow_session_refresh': return json({workspaceId,identity:{currentAccount:{id:actor.userId}}});
      case '/rest/v1/rpc/wow_books_scope': return json({restricted:false});
      case '/rest/v1/rpc/wow_recovery_step': return recovery(body.p_action, body.p_data);
      case '/auth/v1/admin/users/' + actor.userId:
        if (!state.revoked) unexpected.push('provider write before rotation');
        return state.updateStatus === 200 ? json(session.user) : json({message:'private provider reason'}, state.updateStatus);
      case '/rest/v1/rpc/wow_password_rotation_complete': return json({...target,completed:!state.unconfirmed});
    }
    unexpected.push(path);
    return json({},500);
  }
  async function mailer(url, init) {
    const body = JSON.parse(init.body);
    const code = body.text.match(/^\d{6}$/m)?.[0];
    mail.push({url, body, code, method:init.method, redirect:init.redirect, idempotency:init.headers['Idempotency-Key']});
    if (state.networkError) throw Error('private provider reason');
    return json(state.mailStatus === 200 ? {id:randomUUID()} : {message:'private provider reason'}, state.mailStatus);
  }
  const remote = createRestDependencies({url:'https://provider.test', serviceKey:'fixture-only', fetch:provider});
  const recoveryFlow = createAccountRecovery({...remote, origins:[origin], enabled:true,
    apiKey:'fixture-mail', otpKey:'fixture-only'.repeat(4), now:()=>state.now, ...config,
    fetcher:mailer, background:task=>tasks.push(task)});
  const handler = createHandler({...remote, origins:[origin], issueRecoveryReceipt:recoveryFlow.issue,
    moduleActions:recoveryFlow.actions, publicActions:recoveryFlow.publicActions});
  async function call(action, data = {}, {status=200, site=origin, bearer=privateActions.includes(action)?access:null} = {}) {
    const response = await handler(new Request('https://edge.test', {method:'POST',
      headers:{'content-type':'application/json', ...(site && {origin:site}), ...(bearer && {authorization:'Bearer '+bearer})},
      body:JSON.stringify({action, ...data})}));
    const result = await response.json();
    assert.deepEqual(unexpected,[]);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(response.status,status,action+' '+(result.error?.code || ''));
    assert.equal(result.ok,status === 200);
    return result;
  }
  const login = (extra={}) => call('auth.signIn',{workspaceId, username, password:'fixture-password',...extra});
  const flush = () => Promise.all(tasks.splice(0));
  return {actor, workspaceId, target, state, calls, steps, mail, tasks, call, login, flush};
}

function onlyError(code,extra={}) {
  return {ok:false,error:{code,message:code,...extra}};
}
function accepted(result) {
  assert.deepEqual(result,{ok:true,accepted:true,requestId:result.requestId});
  assert.match(result.requestId,/^[a-f0-9-]{36}$/);
}

test('Edge bootstrap registers private actions, the public recovery endpoints and password login receipts', () => {
  const source = readFileSync(new URL('../supabase/functions/wow-cloud/index.ts', import.meta.url),'utf8');
  assert.match(source,/createAccountRecovery\(\{\.\.\.remote,origins/);
  assert.match(source,/moduleActions\s*=\s*\{[^}]*\.\.\.accountRecovery\.actions/);
  assert.match(source,/publicActions:\{[^}]*\.\.\.accountRecovery\.publicActions/);
  assert.match(source,/issueRecoveryReceipt:\s*accountRecovery\.issue/);
  assert.match(source,/WOW_RECOVERY_OTP_KEY/);
});

test('only a fresh password sign-in supplies a receipt for that session, never refresh or founder login', async () => {
  const f = fixture();
  const {recoveryReceipt:loginReceipt} = await f.login();
  assert.match(loginReceipt,/^\d{13}\.[0-9a-f]{64}$/);
  const status = {ok:true,configured:true,required:true,reauthenticate:false};
  assert.deepEqual(await f.call('recovery.status',{loginReceipt}),status);
  assert.deepEqual(f.steps[0].data,f.actor);
  assert.deepEqual(await f.call('recovery.status',{loginReceipt},{bearer:token(randomUUID())}),{...status,reauthenticate:true});
  assert.equal('recoveryReceipt' in await f.call('auth.refresh',{refreshToken:'fixture-refresh'}),false);
  assert.equal('recoveryReceipt' in await f.login({founderOnly:true}),false);
  f.state.now += 600001;
  assert.deepEqual(await f.call('recovery.status',{loginReceipt}),{...status,reauthenticate:true});
});

test('disabled or incomplete configuration preserves login and gives no recovery prompt', async () => {
  for (const options of [{enabled:false},{apiKey:''},{otpKey:''}]) {
    const f = fixture(options);
    assert.equal('recoveryReceipt' in await f.login(),false);
    assert.deepEqual(await f.call('recovery.status'),{ok:true,configured:false});
    for (const action of [...codes,'recovery.send','recovery.confirm'])
      assert.deepEqual(await f.call(action,{},{status:503}),onlyError('RECOVERY_UNAVAILABLE'));
    assert.deepEqual(f.steps,[]);
    assert.deepEqual(f.mail,[]);
  }
});

test('all actions require a permitted origin, and enrollment also requires a signed-in user', async () => {
  const f = fixture();
  for (const action of privateActions)
    assert.deepEqual(await f.call(action,{},{status:401,bearer:null}),onlyError('AUTH_REQUIRED'));
  for (const action of [...privateActions,...codes]) {
    for (const site of [null,'https://other.test'])
      assert.equal((await f.call(action,{},{status:403,site})).error.code,'ORIGIN_DENIED');
  }
  assert.deepEqual(f.steps,[]);
  assert.deepEqual(f.mail,[]);
});

test('fresh enrollment normalizes the address, binds the signed-in actor and returns only public fields', async () => {
  const f = fixture();
  const {recoveryReceipt:loginReceipt} = await f.login();
  const response = await f.call('recovery.send',{email:' Person@Example.test ',locale:'ar',loginReceipt});
  accepted(response);
  const {requestId} = response, [sent] = f.mail;
  assert.equal(sent.url,'https://api.resend.com/emails');
  assert.equal(sent.method,'POST');
  assert.equal(sent.redirect,'error');
  assert.equal(sent.idempotency,'wow-recovery-'+requestId);
  assert.deepEqual(sent.body.to,[email]);
  assert.match(sent.code,/^\d{6}$/);
  assert.equal(f.calls.filter(c=>c.path.endsWith('grant_type=password')).length,1);
  const verify = f.steps.at(-1);
  assert.equal(verify.action,'verify');
  assert.match(verify.data.proof,digest);
  assert.deepEqual(verify.data,{...f.actor,requestId,emailHash:await sha256(email),proof:verify.data.proof});
  const confirm = {requestId,code:sent.code};
  assert.deepEqual(await f.call('recovery.confirm',confirm),{ok:true,verified:true});
  assert.deepEqual(f.steps.at(-1).data,{...f.actor,requestId,proof:verify.data.proof});
  assert.deepEqual(await f.call('recovery.status',{loginReceipt}),{ok:true,configured:true,required:false,reauthenticate:false});
  assert.deepEqual(await f.call('recovery.send',{loginReceipt,email},{status:409}),onlyError('RECOVERY_CHANGED'));
  assert.equal(f.mail.length,1);
});

test('expired receipt prompts for the current password, signs out the temporary session only', async () => {
  const f = fixture();
  const {recoveryReceipt:loginReceipt} = await f.login();
  f.state.now += 601000;
  const input = {email,loginReceipt};
  assert.deepEqual(await f.call('recovery.send',input,{status:422}),onlyError('REAUTH_REQUIRED'));
  assert.deepEqual(await f.call('recovery.send',{...input,currentPassword:'wrong'},{status:422}),onlyError('REAUTH_REQUIRED'));
  assert.deepEqual(f.mail,[]);
  f.state.reauth = randomUUID();
  accepted(await f.call('recovery.send',{...input,currentPassword:'fixture-password'}));
  const logouts = f.calls.filter(c=>c.path.includes('/logout'));
  assert.deepEqual(logouts.map(c=>[c.path,c.authorization]),[['/auth/v1/logout?scope=local','Bearer '+token(f.state.reauth)]]);
  assert.deepEqual(f.calls.filter(c=>c.body?.p_action==='auth.resolve').at(-1).body.p_data,{workspaceId:f.workspaceId,username});
  assert.equal(f.mail.length,1);
});

test('invalid addresses, invalid codes and rate limiting do not send mail', async () => {
  const f = fixture();
  const {recoveryReceipt:loginReceipt} = await f.login();
  assert.deepEqual(await f.call('recovery.send',{email:'not-an-email',loginReceipt},{status:422}),onlyError('INVALID_EMAIL'));
  for (const action of ['auth.recoveryCode','recovery.confirm'])
    assert.deepEqual(await f.call(action,{requestId:randomUUID(),code:'123'},{status:422}),onlyError('INVALID_CODE'));
  assert.deepEqual(f.steps,[]);
  f.state.limited = true;
  assert.deepEqual(await f.call('recovery.send',{email,loginReceipt},{status:429}),onlyError('RATE_LIMITED'));
  assert.deepEqual(f.mail,[]);
});

test('definitive mail refusal cancels precisely the outstanding proof without leaking provider messages', async () => {
  const f = fixture();
  const {recoveryReceipt:loginReceipt} = await f.login();
  f.state.mailStatus = 422;
  assert.deepEqual(await f.call('recovery.send',{email,loginReceipt},{status:503}),onlyError('RECOVERY_MAIL_FAILED'));
  const {requestId,proof} = f.steps.at(-2).data;
  assert.deepEqual(f.steps.at(-1),{action:'cancel',data:{requestId,proof}});
  assert.equal(f.mail.length,1);
});

test('public reset has the same minimal response for unknown, limited and unavailable delivery', async t => {
  const warn = t.mock.method(console,'warn',()=>{});
  for (const state of [{eligible:false},{limited:true},{networkError:true},{mailStatus:422}]) {
    const f = fixture();
    Object.assign(f.state,state);
    accepted(await f.call('auth.recoveryStart',{email,username}));
    await f.flush();
    assert.equal(f.mail.length,state.limited || !f.state.eligible ? 0 : 1);
    assert.equal(f.steps.some(s=>s.action==='change'),false);
  }
  for (const call of warn.mock.calls) assert.deepEqual(call.arguments,['RECOVERY_MAIL_DEFERRED']);
});

async function reset(f) {
  f.state.verified = true;
  const result = await f.call('auth.recoveryStart',{workspaceId:f.workspaceId, username:'EXAMPLE', email});
  accepted(result);
  assert.equal(f.tasks.length,1);
  await f.flush();
  const {requestId} = result;
  const {proof} = f.steps[0].data;
  assert.deepEqual(f.steps[0],{action:'reset',data:{workspaceId:f.workspaceId,username,emailHash:await sha256(email),requestId,proof}});
  const code = f.mail[0].code;
  const {ticket,...publicResult} = await f.call('auth.recoveryCode',{requestId,code});
  assert.deepEqual(publicResult,{ok:true});
  assert.match(ticket,digest);
  assert.deepEqual(f.steps.at(-1),{action:'redeem',data:{requestId,proof,ticketHash:await sha256(ticket)}});
  return {requestId,ticket};
}

test('reset redeems a code once and starts revocation before a single provider update and bound completion', async () => {
  const f = fixture();
  const input = await reset(f);
  const {requestId,ticket} = input;
  assert.deepEqual(await f.call('auth.recoveryCode',{requestId,code:f.mail[0].code},{status:422}),onlyError('INVALID_CODE'));
  assert.deepEqual(await f.call('auth.recoveryFinish',{...input,newPassword:'short'},{status:422}),onlyError('INVALID_PASSWORD'));
  assert.equal(f.state.revoked,false);
  const change = {...input,newPassword:password};
  assert.deepEqual(await f.call('auth.recoveryFinish',change),{ok:true,changed:true});
  assert.deepEqual(f.steps.at(-1),{action:'change',data:{requestId,proof:await sha256(ticket)}});
  const completion = f.calls.at(-1);
  assert.equal(completion.path,'/rest/v1/rpc/wow_password_rotation_complete');
  assert.deepEqual(completion.body,{p_actor:f.actor.userId,p_account:f.actor.userId,p_workspace:f.workspaceId,
    p_operation:f.target.operationId,p_outcome:'changed'});
  assert.deepEqual(await f.call('auth.recoveryFinish',change,{status:422}),onlyError('INVALID_CODE'));
  assert.deepEqual(await f.call('recovery.status',{},{status:401}),onlyError('SESSION_REVOKED'));
  const writes = f.calls.filter(c=>c.method==='PUT');
  assert.equal(writes.length,1);
  assert.equal(writes[0].path,'/auth/v1/admin/users/'+f.actor.userId);
  assert.deepEqual(writes[0].body,{password});
});

test('provider rejection or uncertain completion never reports reset success or repeats the password write', async () => {
  for (const [updateStatus,unconfirmed,outcome] of [[422,false,'rejected'],[503,false,'unconfirmed'],[200,true,'changed']]) {
    const f = fixture();
    Object.assign(f.state,{updateStatus,unconfirmed});
    const input = await reset(f);
    const rejected = outcome==='rejected';
    assert.deepEqual(await f.call('auth.recoveryFinish',{...input,newPassword:password},{status:rejected?422:503}),
      onlyError(rejected?'INVALID_PASSWORD':'PASSWORD_RESET_UNCONFIRMED',{sessionsRevoked:true}));
    assert.equal(f.calls.at(-1).body.p_outcome,outcome);
    assert.equal(f.calls.filter(c=>c.method==='PUT').length,1);
  }
});
