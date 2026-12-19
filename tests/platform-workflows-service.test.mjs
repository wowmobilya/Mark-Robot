import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';
import {createPlatformWorkflowActions} from '../supabase/functions/wow-cloud/modules/platform-workflows.mjs';

test('founder manufacturing runs through the actual Edge and PostgreSQL boundary',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const read=f=>readFile(new URL('../supabase/'+f,import.meta.url),'utf8');
 for(const file of JSON.parse(await read('release.json')).migrations.slice(1))await db.exec(await read(file));
 const a=uid(),b=uid(),tokens=new Map(),origin='https://founder-workflows.fixture.invalid';
 for(const [id,name] of [[a,'Company A'],[b,'Company B']])await db.query('insert into wow_workspaces(id,name) values($1,$2)',[id,name]);
 async function person(workspace=null){
  const userId=uid(),sessionId=uid(),email=userId+'@fixture.invalid';
  await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
  if(workspace){
   await db.query("insert into wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,$4,$4,'owner')",[userId,workspace,email,userId.slice(0,8)]);
   await db.query('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
  }
  const token='fixture.'+Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64url')+'.signature';tokens.set(token,userId);return {userId,sessionId,token};
 }
 const founder=await person(),ownerA=await person(a),ownerB=await person(b);
 await db.query('insert into wow_platform_owners(user_id) values($1)',[founder.userId]);
 async function record(wid,actor,id,payload,store='products'){
  await db.query('insert into wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,$2,$3::jsonb,$4::jsonb,1,$5)',[wid,store,JSON.stringify(id),JSON.stringify({id,...payload}),actor]);
 }
 await record(a,ownerA.userId,7,{name:'Panel A',price:999,secret:'not exported'});
 await record(a,ownerA.userId,'7',{name:'Text panel A'});await record(b,ownerB.userId,7,{name:'Private B'});
 await record(a,ownerA.userId,'main',{materialLibrary:{materials:[{id:'sheet',name:'MDF',unit:'m²'}]}},'settings');
 let beforeTarget=null;
 const remote=createRestDependencies({url:origin,serviceKey:'sb_secret_fixture',fetch:async(raw,options)=>{
  const path=new URL(raw).pathname;
  if(path==='/auth/v1/user')return Response.json({id:tokens.get(options.headers.authorization.replace(/^Bearer /,'')),is_anonymous:false});
  const body=JSON.parse(options.body);let sql,params;
  if(path==='/rest/v1/rpc/wow_books_scope'){sql='select public.wow_books_scope($1,$2) result';params=[body.p_user,body.p_session];}
  else if(path==='/rest/v1/rpc/wow_platform_require'){sql='select wow_platform_require($1,$2) result';params=[body.p_user,body.p_session];}
  else if(path==='/rest/v1/rpc/wow_platform_workflow_service'){
   if(beforeTarget){const action=beforeTarget;beforeTarget=null;await action();}
   sql='select wow_platform_workflow_service($1,$2,$3,$4,$5::jsonb) result';params=[body.p_user,body.p_session,body.p_workspace,body.p_action,JSON.stringify(body.p_data)];
  }else if(path==='/rest/v1/rpc/wow_workflow_jobs'){sql='select wow_workflow_jobs($1,$2) result';params=[body.p_workspace,body.p_id];}
  else if(path==='/rest/v1/rpc/wow_workflow_ready'){sql='select wow_workflow_ready($1,$2,$3,$4::jsonb,$5::jsonb) result';params=[body.p_workspace,body.p_id,body.p_revision,body.p_materials&&JSON.stringify(body.p_materials),body.p_path&&JSON.stringify(body.p_path)];}
  else assert.fail(path);
  try{return Response.json((await db.query(sql,params)).rows[0].result);}
  catch(e){if(e.code!=='P0001')console.error('Founder fixture SQL',e.message,e.where);return Response.json({code:e.code,message:e.message},{status:400});}
 }});
 const app=createHandler({...remote,origins:[origin],moduleActions:createPlatformWorkflowActions(remote)});
 async function call(method,workspaceId=a,data={},who=founder,status=200){
  const response=await app(new Request(origin+'/functions/v1/wow-cloud',{method:'POST',headers:{origin,'Content-Type':'application/json',...(who?{authorization:'Bearer '+who.token}:{})},body:JSON.stringify({action:'platform.workflow.'+method,workspaceId,...data})}));
  const result=await response.json();assert.equal(response.status,status,method+' '+JSON.stringify(result));return result;
 }
 await t.test('only live founder sessions can target companies; context preserves typed IDs and strips business details',async()=>{
  await call('status',a,{},null,401);await call('status',a,{},ownerA,403);
  const status=await call('status');assert.equal(status.workspaceId,a);assert.equal(status.canDesign,true);assert.equal(status.canEditTasks,false);
  assert.deepEqual(status.accounts.map(x=>x.id),[ownerA.userId]);
  const ctx=await call('context');assert.equal(ctx.name,'Company A');assert.deepEqual(new Set(ctx.products.map(p=>p.id)),new Set([7,'7']));
  assert.deepEqual(ctx,{ok:true,name:'Company A',offset:0,hasMore:false,workspaceId:a,products:ctx.products});
  assert.equal(ctx.products.length,2);
  assert.deepEqual(ctx.products.find(p=>p.id===7),{id:7,name:'Panel A'});
  assert.deepEqual(ctx.products.find(p=>p.id==='7'),{id:'7',name:'Text panel A'});
  assert.deepEqual((await call('context',b)).products,[{id:7,name:'Private B'}]);
  await call('context',a,{offset:0,store:'payments'},founder,422);await call('status',uid(),{},founder,404);
  const rights=(await db.query("select has_function_privilege('anon','wow_platform_workflow_service(uuid,uuid,uuid,text,jsonb)','execute') anonymous,has_function_privilege('authenticated','wow_platform_workflow_service(uuid,uuid,uuid,text,jsonb)','execute') signed,has_function_privilege('service_role','wow_workflow.execute(uuid,jsonb,text,jsonb)','execute') private_executor,has_function_privilege('service_role','wow_platform_workflow_service(uuid,uuid,uuid,text,jsonb)','execute') gateway")).rows[0];
  assert.deepEqual(rights,{anonymous:false,signed:false,private_executor:false,gateway:true});
 });
 await t.test('founder edits, repairs materials and advances with an auditable real actor and isolated target',async()=>{
  const id=uid(),graph={trigger:'manual',nodes:[{id:'s',type:'start',label:'Start'},{id:'review',type:'materialReview',label:'Check materials',recipients:[{kind:'owner'}]},{id:'build',type:'task',label:'Build',recipients:[{kind:'owner'}]},{id:'e',type:'finish',label:'Finish'}],edges:[{from:'s',to:'review'},{from:'review',to:'build'},{from:'build',to:'e'}]};
  await call('definition.save',a,{requestId:uid(),id,expectedRevision:0,title:'Assembly A',graph});await call('definition.publish',a,{requestId:uid(),id,expectedRevision:1});
  const started=await call('run.start',a,{requestId:uid(),definitionId:id,sourceKind:'manual',sourceId:uid(),sourceRevision:1,lines:[{lineId:'panel',productId:7,variantKey:'base',label:'Panel A',quantity:'2',unit:'pc'}]});
  let run=await call('run',a,{id:started.runId});assert.equal(run.run.currentNode.id,'review');
  await call('run.advance',a,{requestId:uid(),id:started.runId,expectedRevision:run.run.revision,reason:'Must repair first'},founder,409);
  await call('recipe.save',a,{requestId:uid(),expectedRevision:0,recipe:{productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[{id:'panel',catalogId:'sheet',label:'MDF',quantity:'0.5',unit:'m²'}]}});
  await call('run.recalculate',a,{requestId:uid(),id:started.runId,expectedRevision:run.run.revision});
  run=await call('run',a,{id:started.runId});assert.equal(run.materials.requirements[0].quantity,'1');
  const advance={requestId:uid(),id:started.runId,expectedRevision:run.run.revision,reason:'Reviewed physical cutting sheet'};
  await call('run.advance',a,advance);await call('run.advance',a,advance);
  run=await call('run',a,{id:started.runId});assert.equal(run.run.currentNode.id,'build');
  await call('run',b,{id:started.runId},founder,404);assert.deepEqual((await call('definitions',b)).items,[]);
  const records=(await db.query('select actor,details from wow_workflow.events where run_id=$1 and actor is not null',[started.runId])).rows;
  assert.ok(records.length>0);assert.ok(records.every(r=>r.actor===founder.userId));
  assert.equal((await db.query('select count(*)::int n from wow_accounts where id=$1',[founder.userId])).rows[0].n,0);
  assert.ok((await db.query('select count(*)::int n from wow_platform_company_audit where actor_id=$1 and workspace_id=$2',[founder.userId,a])).rows[0].n>=4);
  assert.ok((await db.query('select count(*)::int n from wow_workflow.management_access where actor=$1 and wid=$2',[founder.userId,a])).rows[0].n>=5);
 });
 await t.test('authorization is rechecked after Edge preflight, and suspended or expired scopes never return data',async()=>{
  beforeTarget=()=>db.query('update wow_platform_owners set active=false where user_id=$1',[founder.userId]);
  await call('context',a,{},founder,403);await db.query('update wow_platform_owners set active=true where user_id=$1',[founder.userId]);
  await db.query("update wow_workspaces set status='suspended' where id=$1",[b]);await call('status',b,{},founder,403);
  await db.query("update auth.sessions set not_after=now()-interval '1 minute' where id=$1",[founder.sessionId]);await call('context',a,{},founder,403);
 });
});
