import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {communicationsFixture} from './fixtures/communications.mjs';
import {createOperationsReportAction,createHostResourceReader,parseHostResources} from '../supabase/functions/wow-cloud/modules/platform-operations-report.mjs';

test('the founder report exposes bounded measurements and sanitizes operational errors',async t=>{
  const f=await communicationsFixture();
  t.after(()=>f.db.close());
  for(const name of ['platform-companies','platform-operations-report','platform-operations-report']){
    await f.db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  }
  await f.db.query('insert into public.wow_platform_owners(user_id) values($1)',[f.foreign.userId]);
  await f.db.query(`insert into wow_ops.settings(workspace_id,last_tick_at,last_result) values
    ($1,now()-interval '20 minutes','{"status":"failed"}'),($2,now(),'{}')`,[f.workspace,f.foreignWorkspace]);
  await f.db.query(`insert into wow_ops.incidents(workspace_id,code,severity,active,details,first_seen_at)
    values ($1,'RLS_DISABLED','critical',true,'{"secret":"customer details"}',now()-interval '1 hour')`,[f.workspace]);
  await f.db.query(`insert into wow_ops.runs(workspace_id,status,error_code,started_at,finished_at)
    select $1,'failed',case when i=1 then 'customer error PRIVATE' else '23505' end,now()-i*interval '1 minute',now()-i*interval '1 minute'
    from generate_series(1,12) i`,[f.workspace]);
  const run=async(actor)=>(await f.db.query('select public.wow_platform_operations_report($1,$2) as report',[actor.userId,actor.sessionId])).rows[0].report;
  const api=createOperationsReportAction({operationsReport:run})['platform.operationsReport'];
  await assert.rejects(api({actor:f.owner}),/ACCESS_DENIED/);
  const result=await api({actor:f.foreign,body:{userId:f.owner.userId,query:'ignored'}});
  assert.deepEqual(result.storage,{bytes:0,knownBytes:0,unknownSizes:0,objectCount:0});
  await f.db.query("insert into storage.buckets(id,name) values('resource-test','resource-test')");
  await f.db.query(`insert into storage.objects(bucket_id,name,metadata) values('resource-test','synthetic-private-a','{"size":125}'::jsonb),('mark-robot-private','synthetic-private-b','{"size":75}'::jsonb)`);
  assert.deepEqual((await run(f.foreign)).storage,{bytes:200,knownBytes:200,unknownSizes:0,objectCount:2});
  await f.db.query("insert into storage.objects(bucket_id,name,metadata) values('resource-test','synthetic-private-c','{}'::jsonb)");
  const partial=await run(f.foreign);
  assert.deepEqual(partial.storage,{bytes:null,knownBytes:200,unknownSizes:1,objectCount:3});
  assert(!JSON.stringify(partial).includes('synthetic-private'));
  assert.equal(result.healthy,false);
  assert.equal(result.activeIncidents,1);
  assert.equal(result.incidents[0].code,'RLS_DISABLED');
  assert.equal(result.scheduler.configured,true);
  assert.equal(result.scheduler.staleWorkspaces,1);
  assert.equal(result.scheduler.enabledWorkspaces,2);
  assert.equal(result.scheduler.failedRuns24h,12);
  assert.equal(result.recentFailures.length,10);
  assert.equal(result.recentFailures[0].code,null);
  assert.equal(result.recentFailures[1].code,'23505');
  assert.ok(result.database.bytes>0);
  assert.ok(result.database.maxConnections>0);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE|customer details|workspaceId|query/);
  const grant=(await f.db.query("select has_function_privilege('authenticated','public.wow_platform_operations_report(uuid,uuid)','execute') as access")).rows[0];
  assert.equal(grant.access,false);
});

test('host resource reader reports only measured gauges for this database host and bounded filesystem',async()=>{
  const project='fixture',labels='supabase_project_ref="fixture",service_type="db"';
  const sample=[
    'node_memory_MemTotal_bytes{'+labels+'} 2e9','node_memory_MemAvailable_bytes{'+labels+'} 400000000',
    ...['0','1'].map(cpu=>'node_cpu_seconds_total{'+labels+',cpu="'+cpu+'",mode="idle"} 123'),
    'node_filesystem_size_bytes{'+labels+',fstype="ext4",mountpoint="/"} 100000',
    'node_filesystem_size_bytes{'+labels+',fstype="ext4",mountpoint="/data"} 200000',
    'node_filesystem_avail_bytes{'+labels+',fstype="ext4",mountpoint="/data"} 0',
    'node_memory_MemTotal_bytes{supabase_project_ref="other",service_type="db"} 123',
    'node_filesystem_size_bytes{'+labels+',fstype="tmpfs",mountpoint="/tmp"} 123'
  ].join('\n');
  const parsed=parseHostResources(sample,project);
  assert.deepEqual(parsed,{logicalCpus:2,memory:{total:2e9,available:4e8},disk:{mount:'/data',total:200000,available:0}});
  assert.equal(parseHostResources(sample+'\nnode_memory_MemTotal_bytes{'+labels+'} 2e9',project).memory,null);
  assert.equal(parseHostResources(sample+'\nnode_cpu_seconds_total{'+labels+',cpu="0",mode="idle"} 123',project).logicalCpus,null);
  assert.equal(parseHostResources('# no measurements',project),null);
  let calls=0,time=Date.now(),status=200;
  const reader=createHostResourceReader({projectUrl:'https://fixture.supabase.co',secretKey:'synthetic',now:()=>time,
    fetcher:async(url,options)=>{
      calls++;assert.equal(url.href,'https://fixture.supabase.co/customer/v1/privileged/metrics');
      assert.equal(options.redirect,'error');assert.equal(options.headers.Authorization,'Basic '+btoa('service_role:synthetic'));
      return new Response(sample,{status});
    }});
  const action=createOperationsReportAction({operationsReport:async actor=>{if(actor!=='verified')throw Error('denied');return {healthy:true};},readHostResources:reader})['platform.operationsReport'];
  await assert.rejects(action({actor:'outsider'}),/denied/);assert.equal(calls,0);
  const [one,two]=await Promise.all([action({actor:'verified'}),action({actor:'verified'})]);
  assert.deepEqual(one.host,{...parsed,checkedAt:new Date(time).toISOString()});assert.deepEqual(one,two);assert.equal(calls,1);
  assert(!JSON.stringify(one).includes('synthetic'));
  time+=60001;status=403;assert.deepEqual(await action({actor:'verified'}),{healthy:true,host:null});assert.equal(calls,2);
  assert.equal(await createHostResourceReader({projectUrl:'https://fixture.test',secretKey:'test',fetcher(){assert.fail('untrusted host');}})(),null);
});

test('ambiguous hosts, conflicting mounted volumes and malformed label sets are not combined',()=>{
  const tags='supabase_project_ref="fixture",service_type="db"';
  const memory='node_memory_MemTotal_bytes{'+tags+',instance="primary"} 100';
  const other='node_memory_MemAvailable_bytes{'+tags+',instance="replica"} 50';
  assert.equal(parseHostResources(memory+'\n'+other,'fixture'),null);
  const mount=tags+',mountpoint="/data",fstype="ext4"';
  const volumes='node_filesystem_size_bytes{'+mount+',device="one"} 100\nnode_filesystem_avail_bytes{'+mount+',device="two"} 50';
  assert.equal(parseHostResources(volumes,'fixture'),null);
  for(const bad of [tags+',service_type="db"',tags+',invalid text'])assert.equal(parseHostResources('node_memory_MemTotal_bytes{'+bad+'} 100','fixture'),null);
  const good='node_memory_MemAvailable_bytes{instance="primary",service_type="db",supabase_project_ref="fixture"} 50';
  assert.deepEqual(parseHostResources(memory+'\n'+good,'fixture').memory,{total:100,available:50});
});
