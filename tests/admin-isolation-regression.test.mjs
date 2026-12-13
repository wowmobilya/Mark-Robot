import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFile,mkdir,mkdtemp,readFile,rm,unlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import {communicationsFixture} from './fixtures/communications.mjs';
import {createPlatformActions} from '../supabase/functions/wow-cloud/modules/platform-companies.mjs';

// Run the real release generator in a private project. Never change the checkout's
// manifests or use a hand-written catalog in place of the generated migration.
test('generated admin and SQL catalogs preserve per-company grants across app releases',async t=>{
  const root=await mkdtemp(join(tmpdir(),'mark-app-release-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,'scripts'));
  await mkdir(join(root,'supabase','modules'),{recursive:true});
  const generator=join(root,'scripts','build-app-registry.mjs');
  await copyFile(new URL('../scripts/build-app-registry.mjs',import.meta.url),generator);
  const {buildRegistry}=await import(pathToFileURL(generator).href);
  async function install(id,name){
    const dir=join(root,id),scope=id?'/'+id+'/':'/';
    await mkdir(dir,{recursive:true});
    await writeFile(join(dir,'index.html'),'<!doctype html>');
    await writeFile(join(dir,id?'manifest.webmanifest':'manifest.json'),JSON.stringify({
      id:scope,scope,start_url:scope,name:name||id||'Mark',name_localized:{ar:name||id||'مارك'}
    }));
  }
  for(const id of ['','platform','chat','showroom','accounting'])await install(id);
  const {db,workspace:a,foreignWorkspace:b,owner,foreign,staff}=await communicationsFixture();
  t.after(()=>db.close());
  for(const mod of ['platform-companies','voice-calls','chat-presence','platform-apps'])
    await db.exec(await readFile(new URL('../supabase/modules/'+mod+'.sql',import.meta.url),'utf8'));
  await db.query('insert into public.wow_platform_owners(user_id) values($1)',[owner.userId]);
  const rpc=async(sql,args)=>(await db.query('select '+sql+' as result',args)).rows[0].result;
  const actions=createPlatformActions({platformApps:(actor,id,change)=>
    rpc('public.wow_platform_apps($1,$2,$3,$4)',[actor.userId,actor.sessionId,id,change])});
  const report=(workspaceId,change)=>actions['platform.company.apps.'+(change?'set':'get')]({
    actor:owner,body:{workspaceId,...(change?{change}:{})}
  });
  const id='test-warehouse';
  const grant=(workspaceId,blockedRoles)=>report(workspaceId,{appId:id,enabled:true,blockedRoles,confirmed:true,revision:0});
  const policy=async workspaceId=>(await report(workspaceId)).apps.find(app=>app.appId===id);
  const access=actor=>rpc('public.wow_app_require($1,$2,$3)',[actor.userId,actor.sessionId,id]);
  const denied=actor=>assert.rejects(access(actor),/APP_ACCESS_DENIED/);
  async function release(){
    await buildRegistry();
    await buildRegistry(true);
    const window={};
    runInNewContext(await readFile(join(root,'platform','app-catalog.js'),'utf8'),{window});
    const apps=Array.from(window.WFPlatformCatalog);
    await db.exec(await readFile(join(root,'supabase','modules','platform-app-catalog.sql'),'utf8'));
    const ids=apps.map(app=>app.id).filter(key=>key!=='platform').sort();
    for(const company of [a,b])assert.deepEqual((await report(company)).apps.map(app=>app.appId).sort(),ids);
    return apps.find(app=>app.id===id);
  }
  assert.equal(await release(),undefined);
  await install(id,'المستودع');
  assert.equal((await release()).names[0],'المستودع');
  for(const actor of [owner,staff,foreign])await denied(actor);
  await grant(a,['custom']);
  assert.equal((await access(owner)).workspaceId,a);
  await denied(staff);
  await denied(foreign);
  const before=await policy(a);
  await install(id,'مستودع جديد');
  assert.equal((await release()).names[0],'مستودع جديد');
  assert.deepEqual(await policy(a),before);
  assert.equal((await policy(b)).revision,0);
  await grant(b,[]);
  assert.equal((await access(foreign)).workspaceId,b);
  assert.deepEqual(await policy(a),before);
  await denied(staff);
  await unlink(join(root,id,'index.html'));
  assert.equal(await release(),undefined);
  await install(id,'مستودع بديل');
  await release();
  for(const actor of [owner,staff,foreign])await denied(actor);
  for(const company of [a,b]){
    const row=await policy(company);
    assert.equal(row.enabled,false);
    assert.equal(row.history[0].retired,true);
    await assert.rejects(grant(company,[]),/CONFLICT/);
  }
});

test('catalog content changes invalidate both Admin and its offline assets',async()=>{
  const {withAdminCatalog,withAdminAssets}=await import('../scripts/build-release-notes.mjs');
  const panel='<script src="app-catalog.js?v=632" defer></script>';
  const worker="['./platform/index.html','./platform/app-catalog.js?v=632']";
  const once=withAdminCatalog(panel,'mark\nchat'),twice=withAdminCatalog(once,'mark\nchat\nwarehouse');
  assert.notEqual(once,twice);
  assert.equal(withAdminCatalog(once,'mark\r\nchat'),once);
  const cached=withAdminAssets(withAdminAssets(worker,once),twice);
  assert.ok(cached.includes(twice.match(/src="([^"]+)/)[1]));
  assert.ok(!cached.includes(once.match(/src="([^"]+)/)[1]));
  assert.throws(()=>withAdminCatalog(panel+panel,'x'));
  const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
  const html=await read('platform/index.html');
  assert.equal(withAdminCatalog(html,await read('platform/app-catalog.js')),html);
});
