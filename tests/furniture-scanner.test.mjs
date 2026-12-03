import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createProviderTestDatabase } from '../supabase/testing/provider-fixtures.mjs';
import { makeScanner, validCapture, validModel } from '../supabase/functions/universal-3d-scanner/worker.ts';

const smart = await readFile(new URL('../supabase/modules/smart-tasks.sql', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/modules/furniture-scanner.sql', import.meta.url), 'utf8');

test('furniture jobs bind storage paths and worker leases to the owning WOW account', async t => {
  const db = await createProviderTestDatabase();
  t.after(() => db.close());
  await db.exec(`grant usage on schema auth,storage to anon,authenticated;
    grant select,insert,update,delete on storage.objects to authenticated;
    create policy existing_storage_policy on storage.objects for all to authenticated using (true) with check (true);`);
  await db.exec(smart);
  await db.exec(migration);
  await db.exec(migration);
  const workspace = randomUUID();
  await db.query("insert into public.wow_workspaces(id,name) values($1,'Scanner')", [workspace]);
  async function account(name) {
    const id = randomUUID(), sid = randomUUID(), email = `${name}@example.test`;
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [id,email]);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)', [sid,id]);
    await db.query(`insert into public.wow_accounts(id,workspace_id,login_email,username,name,role)
      values($1,$2,$3,$4,$4,'owner')`, [id,workspace,email,name]);
    await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)', [sid,id]);
    return {id,sid};
  }
  const owner = await account('designer'), peer = await account('peer');
  const query = (actor, sql, args=[]) => db.transaction(async tx => {
    await tx.exec(`set local role ${actor ? 'authenticated' : 'service_role'}`);
    if (actor) await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({sub:actor.id,session_id:actor.sid})]);
    return (await tx.query(sql,args)).rows;
  });
  const request = randomUUID();
  const reserve = (actor,id=request) => query(actor,"select * from public.reserve_furniture_scan($1,'android','image/png')",[id]);
  const [scan] = await reserve(owner);
  assert.equal((await reserve(owner))[0].id,scan.id);
  assert.equal(scan.status,'awaiting_upload');
  assert.equal(scan.capture_path,`${owner.id}/${scan.id}/original.png`);
  assert.deepEqual(await query(peer,'select id from public.furniture_products'),[]);
  assert.equal((await db.query("select count(*)::int as n from pg_publication_tables where pubname='supabase_realtime' and tablename='furniture_products'")).rows[0].n,1);

  const submit = actor => query(actor,'select * from public.submit_furniture_scan($1)',[scan.id]);
  await assert.rejects(submit(peer),/ACCESS_DENIED/);
  await assert.rejects(submit(owner),/FURNITURE_CAPTURE_MISSING/);
  const raw = `insert into storage.objects(bucket_id,name,metadata) values('raw-captures',$1,'{"mimetype":"image/png","size":128}')`;
  await assert.rejects(query(peer,raw,[scan.capture_path]),/row-level security/);
  await query(owner,raw,[scan.capture_path]);
  assert.deepEqual(await query(owner,"select name from storage.objects where bucket_id='raw-captures'"),[]);
  await db.query("select vault.create_secret($1,'furniture_scanner_worker_secret')", ['test-secret'.repeat(4)]);
  assert.equal((await submit(owner))[0].status,'queued');
  assert.equal((await submit(owner))[0].id,scan.id);
  assert.deepEqual((await db.query('select body from net.local_test_calls')).rows,[{body:{scan_id:scan.id}}]);
  const claim = () => query(null,'select * from public.claim_furniture_scan($1)',[scan.id]);
  await assert.rejects(query(owner,'select * from public.claim_furniture_scan($1)',[scan.id]),/permission denied/);
  const [first] = await claim();
  assert.deepEqual(await claim(),[]);
  assert.equal(first.provider_ticket,null);
  const ticket = randomUUID();
  assert.deepEqual(await query(null,'select public.begin_furniture_scan_send($1,$2) as ok',[scan.id,first.lease_token]),[{ok:true}]);
  assert.deepEqual(await query(null,'select public.begin_furniture_scan_send($1,$2) as ok',[scan.id,first.lease_token]),[{ok:false}]);
  assert.deepEqual(await query(null,'select public.finish_furniture_scan($1,$2,$3) as ok',[scan.id,first.lease_token,ticket]),[{ok:true}]);
  assert.deepEqual(await claim(),[]);
  await db.query("update wow_furniture.jobs set available_at=now()-interval '1 second' where scan_id=$1",[scan.id]);
  const [second] = await claim();
  assert.equal(second.provider_ticket,ticket);
  assert.notEqual(second.lease_token,first.lease_token);
  const output = `${owner.id}/${scan.id}/${second.lease_token}.glb`;
  await db.query("insert into storage.objects(bucket_id,name) values('furniture-models',$1)",[output]);
  assert.deepEqual(await query(owner,"select name from storage.objects where bucket_id='furniture-models'"),[]);
  await assert.rejects(query(null,'select public.finish_furniture_scan($1,$2,null,$3)',[scan.id,second.lease_token,'foreign.glb']),/INVALID_FURNITURE_MODEL/);
  assert.deepEqual(await query(null,'select public.finish_furniture_scan($1,$2,null,$3) as ok',[scan.id,second.lease_token,output]),[{ok:true}]);
  assert.deepEqual(await query(owner,"select name from storage.objects where bucket_id='furniture-models'"),[{name:output}]);
  assert.deepEqual(await query(peer,"select name from storage.objects where bucket_id='furniture-models'"),[]);

  const [abandoned] = await reserve(owner,randomUUID());
  await query(owner,raw,[abandoned.capture_path]);
  await query(owner,'select * from public.submit_furniture_scan($1)',[abandoned.id]);
  const [inFlight] = await query(null,'select * from public.claim_furniture_scan($1)',[abandoned.id]);
  await query(null,'select public.begin_furniture_scan_send($1,$2)',[abandoned.id,inFlight.lease_token]);
  await db.query("update wow_furniture.jobs set lease_until=now()-interval '1 second' where scan_id=$1",[abandoned.id]);
  assert.deepEqual(await query(null,'select * from public.claim_furniture_scan($1)',[abandoned.id]),[]);
  assert.deepEqual(await query(owner,'select status,error_code from public.furniture_products where id=$1',[abandoned.id]),[
    {status:'failed',error_code:'SCAN_SUBMISSION_UNKNOWN'},
  ]);

  await db.query('update public.wow_sessions set closed_at=now() where session_id=$1',[owner.sid]);
  assert.deepEqual(await query(owner,'select id from public.furniture_products'),[]);
});

const model = await readFile(new URL('../flutter/smart_studio/assets/console.glb', import.meta.url));
const fixturePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR4EAAAAASUVORK5CYII=','base64');
const id = '4c010abb-817e-4f48-ab58-ce7f91003055';
const user = '2c012abb-817e-4f48-ab58-ce7f91003055';
const lease = '5c010abb-817e-4f48-ab58-ce7f91003055';
const ticket = '7c010abb-817e-4f48-ab58-ce7f91003055';
const secret = 'test-scanner-secret'.repeat(3);
const config = {projectUrl:'https://test.supabase.co',serviceKey:'sb_secret_test',workerSecret:secret,
  providerUrl:'https://private-scanner.hf.space',providerToken:'test-hf-scoped'};

test('edge posts one actual Hunyuan async request, preserves its ticket and uploads verified GLB', async () => {
  let claimedTicket = null;
  const calls = [], errors = [];
  const scanner = makeScanner(config,{log:x=>errors.push(x),fetch:async(raw,request)=>{
    const u = new URL(raw);
    calls.push(`${request.method || 'GET'} ${u.pathname}`);
    assert.equal(request.redirect,'error');
    if (u.hostname.endsWith('.hf.space')) assert.equal(request.headers.authorization,'Bearer test-hf-scoped');
    else assert.equal(request.headers.apikey,'sb_secret_test');
    if (u.pathname.endsWith('/claim_furniture_scan')) return Response.json([{id,user_id:user,lease_token:lease,provider_ticket:claimedTicket,capture_mime:'image/png',capture_path:`${user}/${id}/original.png`}]);
    if (u.pathname.endsWith('/begin_furniture_scan_send')) return Response.json(true);
    if (u.pathname.endsWith('/original.png')) return new Response(fixturePng);
    if (u.pathname === '/send') {
      assert.deepEqual(JSON.parse(request.body),{image:fixturePng.toString('base64'),remove_background:true,texture:true,type:'glb'});
      return Response.json({uid:ticket});
    }
    if (u.pathname === `/status/${ticket}`) return Response.json({status:'completed',model_base64:model.toString('base64')});
    if (u.pathname.endsWith('.glb')) { assert.deepEqual(Buffer.from(request.body),model); return Response.json({}); }
    if (u.pathname.endsWith('/finish_furniture_scan')) {
      const payload=JSON.parse(request.body);
      if (payload.p_ticket) { assert.equal(payload.p_ticket,ticket); claimedTicket=ticket; }
      else assert.equal(payload.p_model_path,`${user}/${id}/${lease}.glb`);
      return Response.json(true);
    }
    if (request.method==='DELETE' && u.pathname.endsWith('/raw-captures')) return Response.json([]);
    throw Error(`Unexpected fixture request ${u.pathname}`);
  }});
  const request = header => new Request('https://test.supabase.co/functions/v1/universal-3d-scanner',{method:'POST',headers:{'x-scanner-secret':header},body:JSON.stringify({scan_id:id})});
  assert.equal((await scanner(request('bad'))).status,401);
  assert.deepEqual(calls,[]);
  assert.equal((await scanner(request(secret))).status,202);
  assert.equal((await scanner(request(secret))).status,202);
  assert.equal(calls.filter(url=>url==='POST /send').length,1);
  assert.deepEqual(errors,[]);
  assert.ok(calls.includes('DELETE /storage/v1/object/raw-captures'));
});

test('scanner validates bounded photo dimensions and rejects GLBs which can load remote resources', () => {
  assert.ok(validCapture(fixturePng,'image/png'));
  const modified = Buffer.from(fixturePng); modified.writeUInt32BE(5000,16);
  assert.equal(validCapture(modified,'image/png'),false);
  assert.equal(validCapture(fixturePng,'image/jpeg'),false);
  assert.ok(validModel(model));
  const external = {asset:{version:'2.0'},meshes:[{}],buffers:[{byteLength:4,uri:'https://outside.invalid/model.bin'}]};
  const rawJson = JSON.stringify(external), aligned = rawJson.padEnd(Math.ceil(rawJson.length/4)*4,' ');
  const untrusted = Buffer.alloc(20+aligned.length+8+4);
  untrusted.write('glTF');untrusted.writeUInt32LE(2,4);untrusted.writeUInt32LE(untrusted.length,8);
  untrusted.writeUInt32LE(aligned.length,12);untrusted.write('JSON',16);untrusted.write(aligned,20);
  untrusted.writeUInt32LE(4,20+aligned.length);untrusted.write('BIN\0',24+aligned.length);
  assert.equal(validModel(untrusted),false);
});

test('an uncertain provider POST completes with a terminal code rather than a duplicate GPU retry', async () => {
  const calls=[];
  const scanner=makeScanner(config,{fetch:async(raw,request)=>{
    const path=new URL(raw).pathname;
    calls.push(path);
    if (path.endsWith('/claim_furniture_scan')) return Response.json([{id,user_id:user,lease_token:lease,provider_ticket:null,capture_mime:'image/png',capture_path:`${user}/${id}/original.png`}]);
    if (path.endsWith('/begin_furniture_scan_send')) return Response.json(true);
    if (path.endsWith('/original.png')) return new Response(fixturePng);
    if (path==='/send') throw new DOMException('Lost connection after request', 'TimeoutError');
    if (path.endsWith('/finish_furniture_scan')) {
      const payload=JSON.parse(request.body);
      assert.equal(payload.p_error_code,'SCAN_SUBMISSION_UNKNOWN');
      assert.equal(payload.p_retry,false);
      return Response.json(true);
    }
    if (request.method==='DELETE'&&path.endsWith('/raw-captures')) return Response.json([]);
    throw Error(`Unexpected fixture request ${path}`);
  }});
  await scanner(new Request('https://test.supabase.co/functions/v1/universal-3d-scanner',{method:'POST',headers:{'x-scanner-secret':secret},body:'{}'}));
  assert.equal(calls.filter(path=>path==='/send').length,1);
  assert.ok(calls.includes('/storage/v1/object/raw-captures'));
});
