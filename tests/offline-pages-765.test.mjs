import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const read=file=>readFile(new URL('../supabase/'+file,import.meta.url),'utf8');
const migration='modules/offline-pages-765.sql';
const lf=text=>text.replaceAll('\r\n','\n');

test('765 upgrades only recognized gallery/files blocks, preserves later controls and has fresh-install parity',async t=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const manifest=JSON.parse(await read('release.json')),upgrade=lf(await read(migration));
  for(const file of manifest.migrations.slice(1)){
    if(file===migration)break;
    await db.exec(await read(file));
    if(file==='modules/customer-automation.sql')break;
  }
  const state=async()=>(await db.query(`
    select proname,pg_get_functiondef(oid) as body,proacl,
      has_function_privilege('anon',oid,'execute') as anon,
      has_function_privilege('authenticated',oid,'execute') as authenticated,
      has_function_privilege('service_role',oid,'execute') as service
    from pg_proc where pronamespace='public'::regnamespace and proname in
      ('wow_gallery_quote_fields','wow_gallery_quote','wow_gallery_order_json',
       'wow_gallery_media_path','wow_gallery_service','wow_files_service')
    order by proname`)).rows.map(r=>({...r,body:lf(r.body)}));
  const fresh=await state();
  assert.equal(fresh.length,6);
  for(const row of fresh){
    assert.equal(row.anon||row.authenticated,false);
    if(row.proname.endsWith('_service')){
      assert.equal(row.service,true);
      assert.match(row.body,/wow_apps\.require_access/);
      assert.match(row.body,/wow_limits\.storage_override/);
    }
  }
  assert.match(fresh.find(r=>r.proname==='wow_files_service').body,/wow_storage_company\.object_present/);
  assert.equal(fresh.find(r=>r.proname==='wow_gallery_service').body.match(/wow\.workflow_gallery_acceptance/g)?.length,2);
  await db.exec(upgrade);assert.deepEqual(await state(),fresh);

  // Reconstruct the six predecessor fragments in memory, leaving every later
  // guard and service modification intact. No Git checkout is required in CI.
  const legacy=new Map(fresh.map(r=>[r.proname,r.body]));
  const patches=[...upgrade.matchAll(/\('public\.([a-z_]+)\([^']+\)'::regprocedure,\s*\$old\$([\s\S]+?)\$old\$,\s*\$new\$([\s\S]+?)\$new\$\)/g)];
  assert.equal(patches.length,6);
  for(const [,name,oldBlock,newBlock] of patches){
    const body=legacy.get(name);
    assert.equal(body.split(newBlock).length,2);
    legacy.set(name,body.replace(newBlock,()=>oldBlock));
  }
  legacy.delete('wow_gallery_quote_fields');
  for(const body of legacy.values())await db.exec(body);
  await db.exec('drop function public.wow_gallery_quote_fields(jsonb,jsonb,public.wow_gallery_listings,jsonb); drop index wow_collab.files_ready_page;');
  const files=legacy.get('wow_files_service');
  await db.exec(files.replace('with matches as materialized (','with matches as ('));
  const drifted=await state();
  await assert.rejects(db.exec(upgrade),/OFFLINE_765_UNEXPECTED_DEFINITION/);
  await db.exec('rollback');
  assert.deepEqual(await state(),drifted,'a mismatched files service rolls back gallery changes too');
  await db.exec(files);
  await db.exec(upgrade);
  assert.deepEqual(await state(),fresh);
  await db.exec(upgrade);
  assert.deepEqual(await state(),fresh);
});
