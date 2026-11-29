import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {communicationsFixture} from './fixtures/communications.mjs';
import {createPlatformActions} from '../supabase/functions/wow-cloud/modules/platform-companies.mjs';

test('session observations accept legacy and detailed clients, restrict founder reads and validate optional fields',async t=>{
  const f=await communicationsFixture();t.after(()=>f.db.close());
  const apply=async file=>f.db.exec(await readFile(new URL('../supabase/modules/'+file+'.sql',import.meta.url),'utf8'));
  await f.db.exec('alter table auth.sessions add column ip inet, add column user_agent text');
  await apply('platform-companies');await apply('platform-device-observations');await apply('platform-device-observations');
  await f.db.query('insert into public.wow_platform_owners(user_id) values($1)',[f.foreign.userId]);
  const rpc=async(actor,action,body)=>(await f.db.query('select public.wow_client_devices_rpc($1,$2,$3,$4) result',
    [actor.userId,actor.sessionId,action,JSON.stringify(body)])).rows[0].result;
  const handlers=createPlatformActions({deviceObservations:rpc});
  const base={formFactor:'phone',platformName:'Android',browserName:'Chrome',userAgent:'fixture',screenWidth:390,screenHeight:844};
  const list=async(actor=f.foreign,workspaceId=f.workspace)=>handlers['platform.company.inspect']({actor,body:{section:'devices',offset:0,workspaceId}});
  const report=async(body,actor=f.owner)=>handlers['device.observe']({actor,body:{...base,...body}});
  assert.deepEqual(await report({}),{recorded:true});
  const own=async()=>(await list()).items.find(row=>row.id===f.owner.sessionId);
  assert.equal((await own()).reportedModel,null);
  await report({model:'Pixel 8 Pro',launchMode:'standalone',platformVersion:'15.0.0',browserVersion:'130.1.2.4',viewportWidth:390,viewportHeight:712,pixelRatio:2.63,
    accountId:f.foreign.userId,workspaceId:f.foreignWorkspace,sessionId:f.foreign.sessionId});
  await report({});
  const row=await own();
  assert.equal(row.launchMode,'standalone');
  assert.match(row.displayReference,/^[0-9a-f]{32}$/);
  const selected=(reference,workspaceId=f.workspace)=>handlers['platform.company.inspect']({actor:f.foreign,body:{section:'devices',offset:0,workspaceId,reference}});
  assert.equal((await selected(row.displayReference)).total,1);
  assert.equal((await selected(row.displayReference,f.foreignWorkspace)).total,0);
  await assert.rejects(selected(f.owner.sessionId),/INVALID_REQUEST/);
  await assert.rejects(report({launchMode:'guessed'}),/INVALID_REQUEST/);
  assert.deepEqual([row.reportedModel,row.reportedPlatformVersion,row.reportedBrowserVersion,row.reportedViewportWidth,row.reportedViewportHeight,row.reportedPixelRatio],
    ['Pixel 8 Pro','15.0.0','130.1.2.4',390,712,2.63]);
  assert.equal((await list(f.foreign,f.foreignWorkspace)).items.some(r=>r.reportedModel==='Pixel 8 Pro'),false);
  assert.equal((await list()).items.find(r=>r.id===f.staff.sessionId).reportedAt,null);
  await assert.rejects(list(f.owner),/ACCESS_DENIED/);
  for(const invalid of [{model:'<svg>'},{platformName:123},{userAgent:{}},{model:'x'.repeat(81)},{platformVersion:'Win.11'},{browserVersion:130},{pixelRatio:17},
    {pixelRatio:0},{pixelRatio:1.234},{viewportWidth:'900'},{viewportHeight:10001},{viewportWidth:0},{screenHeight:-1}]){
    await assert.rejects(report(invalid),/INVALID_REQUEST/);
  }
  await report({model:null,platformVersion:null,browserVersion:null});assert.equal((await own()).reportedModel,null);
});
