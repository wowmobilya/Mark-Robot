import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {communicationsFixture} from './fixtures/communications.mjs';
import {discoverApps,buildRegistry} from '../scripts/build-app-registry.mjs';
import {createPlatformActions} from '../supabase/functions/wow-cloud/modules/platform-companies.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';

test('release detects a new top-level application without registering a mock or an external manifest',async t=>{
  await buildRegistry(true);
  const base=await mkdtemp(join(tmpdir(),'markregistry-'));t.after(()=>rm(base,{recursive:true,force:true}));
  const dir=join(base,'warehouse');await mkdir(dir);
  const manifest={id:'/warehouse/',scope:'/warehouse/',start_url:'/warehouse/',name:'Warehouse'};
  const save=()=>writeFile(join(dir,'manifest.webmanifest'),JSON.stringify(manifest));
  await save();assert.deepEqual(await discoverApps(base),[]);
  await writeFile(join(dir,'index.html'),'');assert.equal((await discoverApps(base))[0].id,'warehouse');
  manifest.name_localized={ar:{value:'المخزن',dir:'rtl',lang:'ar'},fr:'Entrepôt'};
  await save();assert.deepEqual((await discoverApps(base))[0].names,['المخزن','Warehouse','Warehouse','Entrepôt','Warehouse']);
  manifest.start_url='https://example.com';await save();await assert.rejects(discoverApps(base),/scope/);
});
test('server resolves the app namespace from the authorized command, not user fields',async()=>{
  let checked='',called=false;
  const handler=createHandler({auth:{getUser:async()=>({id:'owner'})},requireApp:async(actor,key)=>{
    checked=key;return {allowed:false};
  },moduleActions:{'app.warehouse.list':()=>{called=true;}}});
  const token=Buffer.from(JSON.stringify({session_id:'0'.repeat(36)})).toString('base64');
  const result=await handler(new Request('https://fixture.test',{method:'POST',headers:{authorization:'Bearer a.'+token+'.b','content-type':'application/json'},
    body:JSON.stringify({action:'app.warehouse.list',appId:'chat',workspaceId:'fake'})}));
  assert.equal(result.status,403);assert.equal(checked,'warehouse');assert.equal(called,false);
});
test('application access is founder only, revisioned, isolated, audited, and checked inside live service calls',async t=>{
  const f=await communicationsFixture();t.after(()=>f.db.close());
  const db=f.db,load=async name=>db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  for(const name of ['platform-companies','voice-calls','chat-presence','platform-apps','platform-app-catalog','platform-apps','platform-app-catalog'])await load(name);
  const rpc=async(sql,params)=> (await db.query('select '+sql+' as r',params)).rows[0].r;
  const platformApps=(a,w,change)=>rpc('public.wow_platform_apps($1,$2,$3,$4)',[a.userId,a.sessionId,w,change?JSON.stringify(change):null]);
  const actions=createPlatformActions({platformApps});
  const action=(actor,w,change)=>actions['platform.company.apps.'+(change?'set':'get')]({actor,body:{workspaceId:w,...change&&{change}}});
  const get=(w=f.workspace)=>action(f.owner,w);
  const patch={appId:'chat',enabled:true,blockedRoles:['custom'],confirmed:true,revision:0};
  const apply=(delta={},w=f.workspace)=>action(f.owner,w,{...patch,...delta});
  const module=(service,name,actor)=>rpc('public.wow_'+service+'($1,$2)',[name,JSON.stringify(actor)]);
  const readAll=actor=>module('service','session.snapshot',actor).then(r=>r.identity.restrictedApps);
  const read=actor=>readAll(actor).then(list=>list.filter(k=>['mark','showroom','accounting','chat'].includes(k)));
  const room=actor=>module('chat_service','rooms',actor);
  await assert.rejects(get(),/ACCESS_DENIED/);
  await db.query('insert into public.wow_platform_owners(user_id) values($1)',[f.owner.userId]);
  await assert.rejects(action({...f.owner,sessionId:f.staff.sessionId},f.workspace,patch),/ACCESS_DENIED/);
  await assert.rejects(action(f.staff,f.foreignWorkspace,patch),/ACCESS_DENIED/);
  for(const role of ['anon','authenticated']){
    assert.equal(await rpc("has_function_privilege($1,'public.wow_platform_apps(uuid,uuid,uuid,jsonb)','execute')",[role]),false);
    assert.equal(await rpc("has_schema_privilege($1,'wow_apps','usage')",[role]),false);
    assert.equal(await rpc("has_table_privilege($1,'wow_apps.access','select')",[role]),false);
  }
  for(const delta of [{confirmed:false},{appId:'platform'},{appId:'unknown'},{blockedRoles:['root']},{blockedRoles:['sales','sales']},{enabled:0},{workspaceId:f.foreignWorkspace}])
    await assert.rejects(apply(delta),/INVALID_REQUEST/);
  await assert.rejects(platformApps(f.owner,f.workspace,{...patch,blockedRoles:[null]}),/INVALID_REQUEST/);
  const ownerAccess=()=>rpc("wow_apps.allowed($1,'owner','management')",[f.workspace]);
  assert.equal(await ownerAccess(),false);
  await assert.rejects(apply({appId:'management',blockedRoles:[]}),/INVALID_REQUEST/);
  await apply({appId:'management',blockedRoles:['manager','sales','carpentry','assembly','warehouse','customer','custom']});
  assert.equal(await ownerAccess(),true);
  assert.equal(await rpc("wow_apps.allowed($1,'manager','management')",[f.workspace]),false);
  await apply({appId:'management',enabled:false,revision:1,blockedRoles:[]});
  assert.equal(await ownerAccess(),false);
  const value=await get();assert.deepEqual(value.apps.map(x=>x.appId),(await discoverApps()).map(a=>a.id).filter(k=>k!=='platform').sort());assert.equal(value.roles.custom,2);
  assert.equal(value.apps.find(x=>x.appId==='showroom').count,1);
  assert.equal((await get(f.foreignWorkspace)).roles.custom,undefined);
  assert.equal(JSON.stringify(value).includes('Furniture client'),false);
  assert.deepEqual(await read(f.staff),[]);await room(f.owner);
  await apply();await assert.rejects(apply(),/CONFLICT/);
  assert.deepEqual(await read(f.staff),['chat']);assert.deepEqual(await read(f.owner),[]);
  await assert.rejects(room(f.staff),/APP_ACCESS_DENIED/);
  assert.equal(await rpc("wow_apps.permitted($1,'@offline')",[f.staff.userId]),false);
  assert.equal(await rpc("wow_apps.permitted($1,'@offline')",[f.owner.userId]),true);
  await apply({revision:1,enabled:false});
  assert.deepEqual(await read(f.owner),['chat']);await assert.rejects(room(f.owner),/APP_ACCESS_DENIED/);
  await assert.rejects(module('voice_service','inbox',f.owner),/APP_ACCESS_DENIED/);
  await assert.rejects(module('chat_presence_service','status',f.owner),/APP_ACCESS_DENIED/);
  await room(f.foreign);assert.deepEqual(await read(f.foreign),[]);
  await apply({appId:'accounting',enabled:false});await assert.rejects(module('finance_service','finance.list',f.owner),/APP_ACCESS_DENIED/);
  await apply({appId:'showroom',enabled:false});await assert.rejects(module('gallery_service','gallery.snapshot',f.owner),/APP_ACCESS_DENIED/);
  assert.equal(await rpc("wow_apps.permitted($1,'@business')",[f.owner.userId]),true);
  await apply({appId:'mark',enabled:false});await assert.rejects(module('service','sync.pull',f.owner),/APP_ACCESS_DENIED/);
  await apply({revision:2,blockedRoles:[]});await room(f.owner);
  const chat=(await get()).apps.find(x=>x.appId==='chat');assert.equal(chat.revision,3);assert.equal(chat.history.length,3);
  assert.equal(await rpc("(select count(*)::int from public.wow_platform_company_audit where workspace_id=$1 and action like 'app.%')",[f.workspace]),8);
  await db.exec("insert into wow_apps.catalog(app_id,listed) values('fixture-warehouse',true)");
  assert.equal((await get()).apps.find(x=>x.appId==='fixture-warehouse').enabled,false);
  assert.ok((await readAll(f.owner)).includes('fixture-warehouse'));
  await apply({appId:'fixture-warehouse',blockedRoles:[]});
  assert.equal((await readAll(f.owner)).includes('fixture-warehouse'),false);
  assert.ok((await readAll(f.foreign)).includes('fixture-warehouse'));
  for(let revision=1;revision<=7;revision++)await apply({appId:'fixture-warehouse',revision,enabled:revision%2===0});
  assert.deepEqual((await get()).apps.find(x=>x.appId==='fixture-warehouse').history.map(h=>h.revision),[8,7,6,5,4]);
});

test('app modules receive only a verified scope and cannot be registered with malformed namespaces',async()=>{
  const workspaceId='7dfa1a20-c133-4fd2-870e-8c07ac51bf69',sessionId='04bce7e1-55b3-41d8-ab9d-c003ab266bca';
  for(const bad of ['app.x','app..read','app.platform.read','app.Bad.read','app.name..query','app.site.','app.site.read.','app.x.3']){
    assert.throws(()=>createHandler({moduleActions:{[bad]:async()=>({})}}),e=>e.code==='SERVER_CONFIGURATION');
  }
  const action='app.salon-sales.orders.list',token=Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64');
  let received,grant={allowed:true,role:'sales',workspaceId};
  const fn=createHandler({auth:{getUser:async()=>({id:'verified'})},requireApp:async(a,key)=>key==='salon-sales'?grant:null,
    moduleActions:{[action]:ctx=>{received=ctx;return {count:1}}},
    policy:{can:()=>true},rpc:async()=>({identity:{currentAccount:{role:'owner'},restrictedApps:['chat']}})});
  const run=body=>fn(new Request('https://fixture.test',{method:'POST',headers:{authorization:'Bearer a.'+token+'.b','content-type':'application/json'},body:JSON.stringify({action,...body})}));
  assert.equal((await run({workspaceId,appId:'salon-sales',limit:2})).status,200);
  assert.deepEqual(received,{actor:{userId:'verified',sessionId},scope:{workspaceId,role:'sales',appId:'salon-sales'},body:{action,limit:2}});
  received=null;
  for(const key of ['appId','workspaceId','role','actor','accountId','sessionId','tenantId','userId','scope']){
    assert.equal((await run({[key]:'override'})).status,403);
  }
  for(const g of [{allowed:true},{allowed:true,role:'root',workspaceId},{allowed:true,role:'manager',workspaceId:'invalid'}]){
    grant=g;assert.equal((await run({})).status,403);
  }
  assert.equal(received,null);
  assert.equal((await run({action:'permissions.assert',permission:'chat.view'})).status,403);
  assert.equal((await run({action:'permissions.assert',permission:'finance.view'})).status,200);
});
