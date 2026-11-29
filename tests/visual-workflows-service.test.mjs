import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';
import {createRestDependencies} from '../supabase/functions/wow-cloud/rest.mjs';
import {createWorkflowService} from '../supabase/functions/wow-cloud/modules/visual-workflows.mjs';
import manufacturing from '../manufacturing-core.js';
import {createPushWorker} from '../supabase/functions/wow-cloud/push-worker.mjs';

const endpoint='https://workflows.fixture.invalid';
const uid=randomUUID,fields=(data={})=>({requestId:uid(),...data});
const recipe=(productId=7,material='fabric')=>({productId,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[
  {id:'cover',catalogId:material,label:'Fabric',unit:'m',quantity:'6.5'}]});
const line=(productId=7,quantity='2')=>({lineId:'line-1',productId,label:'Model',variantKey:'base',quantity,unit:'pc'});
function graph(trigger,selection=[{kind:'owner'}]){
  return {trigger,nodes:[{id:'s',type:'start',label:'Start'},{id:'choice',type:'decision',label:'Check recipe'},
    {id:'review',type:'materialReview',label:'Resolve missing links',recipients:[{kind:'owner'}]},
    {id:'build',type:'task',label:'Build',recipients:selection},{id:'ping',type:'notify',label:'Ready',recipients:[{kind:'owner'}]},
    {id:'e',type:'finish',label:'End'}],edges:[{from:'s',to:'choice'},{from:'choice',to:'review',when:'materialsUnresolved'},
      {from:'choice',to:'build',when:'otherwise'},{from:'review',to:'build'},{from:'build',to:'ping'},{from:'ping',to:'e'}]};
}

test('visual workflows enforce trusted capture, tenant permissions and exact material demand through real Edge and SQL',async t=>{
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 const read=f=>readFile(new URL('../supabase/'+f,import.meta.url),'utf8');
 for(const file of JSON.parse(await read('release.json')).migrations.slice(1))await db.exec(await read(file));
 await db.exec(await read('modules/visual-workflows.sql'));
 const wid=uid(),other=uid(),tokens=new Map();
 for(const id of [wid,other])await db.query('insert into wow_workspaces(id,name) values($1,$2)',[id,id]);
 async function account(w,role,permissions=[]){
   const userId=uid(),sessionId=uid(),login=userId.slice(0,8),email=login+'@fixture.invalid';
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
   await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
   await db.query('insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[userId,w,email,login,role,permissions]);
   await db.query('insert into wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
   const token='fixture.'+Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64url')+'.fixture';
   tokens.set(token,userId);return {userId,sessionId,token};
 }
 const owner=await account(wid,'owner'),staff=await account(wid,'carpentry',['tasks.view','tasks.edit']),
   foreman=await account(wid,'assembly',['manufacturing.view','manufacturing.edit','tasks.view','tasks.edit']),
   outsider=await account(other,'owner'),customer=await account(wid,'customer');
 const remote=createRestDependencies({url:endpoint,serviceKey:'sb_secret_fixture',fetch:async(url,opt)=>{
   const path=new URL(url).pathname;
   if(path==='/auth/v1/user')return Response.json({id:tokens.get(opt.headers.authorization.replace(/^Bearer /,'')),is_anonymous:false});
   const b=JSON.parse(opt.body),queries={
    '/rest/v1/rpc/wow_workflow_service':['select public.wow_workflow_service($1,$2,$3,$4::jsonb) v',[b.p_user,b.p_session,b.p_action,JSON.stringify(b.p_data)]],
    '/rest/v1/rpc/wow_workflow_jobs':['select public.wow_workflow_jobs($1,$2) v',[b.p_workspace,b.p_id]],
    '/rest/v1/rpc/wow_workflow_ready':['select public.wow_workflow_ready($1,$2,$3,$4::jsonb,$5::jsonb) v',[b.p_workspace,b.p_id,b.p_revision,b.p_materials&&JSON.stringify(b.p_materials),b.p_path&&JSON.stringify(b.p_path)]]
   };assert(queries[path],path);
   try{return Response.json((await db.query(...queries[path])).rows[0].v);}
   catch(e){if(e.code!=='P0001')console.error('Workflow SQL fixture',e.message,e.where);return Response.json({code:e.code,message:e.message},{status:400});}
 }});
 const service=createWorkflowService(remote),app=createHandler({...remote,origins:[endpoint],moduleActions:service.actions});
 async function call(who,op,data={},status=200){
   const res=await app(new Request(endpoint+'/functions/v1/wow-cloud',{method:'POST',headers:{origin:endpoint,'Content-Type':'application/json',...(who?{authorization:'Bearer '+who.token}:{})},
     body:JSON.stringify({action:'workflow.'+op,...data})}));
   const body=await res.json();assert.equal(res.status,status,op+' '+JSON.stringify(body).slice(0,260));return body;
 }
 async function record(store,id,payload){
   await db.query('insert into wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,$2,$3::jsonb,$4::jsonb,1,$5)',
    [wid,store,JSON.stringify(id),JSON.stringify({id,...payload}),owner.userId]);
 }
 async function commit(id,baseRevision,value,origin='live',batch=uid()){
   const request={userId:owner.userId,sessionId:owner.sessionId,expectedSessionVersion:1,origin,batchId:batch,deviceId:'workshop-fixture',requestHash:'b'.repeat(64),projected:[],
     operations:[{kind:value?'put':'delete',store:'invoices',id,baseRevision,value}]};
   return (await db.query("select public.wow_service('sync.commit',$1::jsonb) result",[JSON.stringify(request)])).rows[0].result;
 }
 function ticket(id){
   return manufacturing.merge({id,invNo:'N-'+id,companyName:'PRIVATE CUSTOMER',items:[{productId:7,name:'Model',qty:2,price:999}]},
    {kind:'create',id,ticketId:'ticket-'+id,at:new Date().toISOString()});
 }
 const manual=uid(),invoice=uid(),gallery=uid(),department='workshop';
 async function define(id,g){
   await call(owner,'definition.save',fields({expectedRevision:0,id,title:'Fixture '+g.trigger,graph:g}));
   await call(owner,'definition.publish',fields({expectedRevision:1,id}));
 }
 await t.test('service-only schema, fresh scopes, department and graph revision validation',async()=>{
   const rights=(await db.query("select has_schema_privilege('anon','wow_workflow','usage') a,has_function_privilege('authenticated','public.wow_workflow_jobs(uuid,uuid)','execute') j,has_function_privilege('authenticated','public.wow_workflow_service(uuid,uuid,text,jsonb)','execute') s,has_function_privilege('service_role','public.wow_workflow_ready(uuid,uuid,integer,jsonb,jsonb)','execute') w")).rows[0];
   assert.deepEqual(rights,{a:false,j:false,s:false,w:true});
   await call(null,'status',{},401);await call(customer,'status',{},403);await call(owner,'status',{workspaceId:other},422);
   assert.deepEqual((await call(staff,'status')).accounts,[]);await call(staff,'recipes',{},403);
   const status=await call(owner,'status');assert.equal(status.canDesign,true);assert.deepEqual(status.channels,{inApp:true,phone:false,push:false,email:false,whatsapp:false});
   await call(owner,'departments.save',fields({expectedRevision:0,departments:[{id:department,label:'Workshop',accountIds:[outsider.userId]}]}),422);
   await call(owner,'departments.save',fields({expectedRevision:0,departments:[{id:department,label:'Workshop',accountIds:[staff.userId]}]}));
   await define(manual,graph('manual',[{kind:'department',id:department},{kind:'account',id:staff.userId}]));
   await define(invoice,graph('invoiceTicket'));await define(gallery,graph('galleryAcceptance'));
   const invalid=uid(),g=graph('manual');g.edges.pop();
   await call(owner,'definition.save',fields({id:invalid,expectedRevision:0,title:'Incomplete',graph:g}));
   await call(owner,'definition.publish',fields({id:invalid,expectedRevision:1}),422);
   await call(foreman,'definition.save',fields({id:invalid,expectedRevision:1,title:'Cannot',graph:g}),403);
   assert.equal((await call(foreman,'definitions')).items.length,3);
   const malformed=(await db.query("select wow_workflow.ticket_lines($1::jsonb) value",[JSON.stringify({lines:[{id:{secret:'private'},item:{name:{privatePrice:999},productId:{secret:'private'},qty:{secret:'private'}}}]})])).rows[0].value;
   assert.deepEqual(malformed,[{lineId:null,productId:null,label:'',quantity:null,variantKey:'base',unit:'pc'}]);
   assert.deepEqual((await call(outsider,'definitions')).items,[]);
   const probe=uid();await define(probe,graph('manual'));
   await call(owner,'definition.save',fields({id:probe,expectedRevision:1,title:'Unpublished invoice title',graph:graph('invoiceTicket')}));
   const ownerDefinition=(await call(owner,'definitions')).items.find(x=>x.id===probe);
   assert.equal(ownerDefinition.title,'Unpublished invoice title');assert.equal(ownerDefinition.graph.trigger,'invoiceTicket');
   assert.equal(ownerDefinition.publishedTitle,'Fixture manual');assert.equal(ownerDefinition.publishedTrigger,'manual');
   const starterDefinition=(await call(foreman,'definitions')).items.find(x=>x.id===probe);
   assert.equal(starterDefinition.title,'Fixture manual');assert.equal(starterDefinition.publishedTrigger,'manual');
   const unpublished=(await call(owner,'definitions')).items.find(x=>x.id===invalid);
   assert.equal(unpublished.publishedTrigger,null);assert.equal(unpublished.publishedTitle,null);

 });
 await t.test('versioned recipes, typed products and validated catalog mappings',async()=>{
   for(const id of [7,'7'])await record('products',id,{name:'Model',price:9999});
   await record('settings','main',{materialLibrary:{materials:[{id:'fabric',name:'Fabric',unit:'m',unitPrice:777}]}});
   const data=fields({expectedRevision:0,recipe:recipe()});
   assert.equal((await call(owner,'recipe.save',data)).revision,1);assert.equal((await call(owner,'recipe.save',data)).revision,1);
   await call(owner,'recipe.save',{...data,recipe:recipe('7')},409);
   await call(owner,'recipe.save',fields({expectedRevision:0,recipe:recipe(8)}),404);
   await call(owner,'recipe.save',fields({expectedRevision:0,recipe:recipe(7,'unlinked')}),422);
   await call(owner,'recipe.save',fields({expectedRevision:0,recipe:{...recipe(),unitPrice:12}}),422);
   await db.query("update wow_records set payload=jsonb_set(payload,'{materialLibrary,materials}',(payload#>'{materialLibrary,materials}')||jsonb_build_array(jsonb_build_object('id','fabric','unit',null))) where workspace_id=$1 and store='settings'",[wid]);
   await call(owner,'recipe.save',fields({expectedRevision:1,recipe:recipe()}),422);
   await db.query("update wow_records set payload=payload#-'{materialLibrary,materials,1}' where workspace_id=$1 and store='settings'",[wid]);
   const q=await call(foreman,'recipes');assert.deepEqual(q.catalog,[{id:'fabric',label:'Fabric',unit:'m'}]);
 });
 let run1,typed,auto;
 await t.test('source pinning, double starts, immutable versions, task-only inbox and single step completion',async()=>{
   const input=fields({definitionId:manual,sourceKind:'manual',sourceId:uid(),sourceRevision:1,lines:[line()]});
   run1=(await call(owner,'run.start',input)).runId;assert.equal((await call(owner,'run.start',input)).runId,run1);
   await call(owner,'run.start',{...input,requestId:uid(),lines:[line(7,'4')]},409);
   await call(owner,'run.start',{...input,requestId:uid(),sourceId:uid(),lines:[{...line(),privatePrice:9}]},422);
   const checkpoint=await call(owner,'run',{id:run1});assert.equal(checkpoint.materials.requirements[0].quantity,'13');assert.equal(checkpoint.run.currentNode.id,'build');
   await call(staff,'run',{id:run1},403);await call(outsider,'run',{id:run1},404);
   const inbox=(await call(staff,'inbox')).items.filter(i=>i.runId===run1);assert.equal(inbox.length,1);
   await call(owner,'task.complete',fields({id:inbox[0].id,expectedRevision:inbox[0].revision}),404);
   const done=fields({id:inbox[0].id,expectedRevision:inbox[0].revision});
   await call(staff,'task.complete',done);await call(staff,'task.complete',done);
   await call(staff,'task.complete',{...done,requestId:uid()},409);
   assert.equal((await call(owner,'run',{id:run1})).run.state,'completed');
   assert.equal((await call(owner,'inbox')).items.filter(i=>i.runId===run1&&i.state==='notice').length,1);
   typed=(await call(owner,'run.start',fields({...input,requestId:uid(),sourceId:uid(),lines:[line('7')]}))).runId;
   assert.equal((await call(owner,'run',{id:typed})).run.currentNode.id,'review');
   const aggregate=await call(owner,'materials',{runIds:[run1,typed]});assert.equal(aggregate.totals[0].quantity,'13');assert.equal(aggregate.unresolved[0].code,'RECIPE_MISSING');
   assert.equal(aggregate.availability,'unknown');await call(outsider,'materials',{runIds:[run1]},404);
 });
 await t.test('actual sync.commit captures live tickets once, never restored records or old revisions',async()=>{
   const original=ticket('I-270'),batch=uid();
   await commit(original.id,0,original,'live',batch);await commit(original.id,0,original,'live',batch);
   const first=await db.query("select id,state,input from wow_workflow.runs where source_kind='invoiceTicket'");
   assert.equal(first.rows.length,1);auto=first.rows[0].id;assert.equal(first.rows[0].state,'preparing');
   assert.doesNotMatch(JSON.stringify(first.rows[0].input),/price|PRIVATE CUSTOMER|9999|777/i);
   const edited=recipe();edited.components[0].quantity='20';
   await call(owner,'recipe.save',fields({expectedRevision:1,recipe:edited}));
   // Use the real scheduled SQL target, authenticated worker and empty push queue.
   // pg_net is a local fixture: this cannot reach any device or provider.
   assert.equal((await call(owner,'status')).backgroundConfigured,false);
   assert.equal((await db.query('select wow_workflow.wake() id')).rows[0].id,null);
   const host='https://abcdefghijklmnopqrst.supabase.co',token='t'.repeat(44);
   await db.query('select public.wow_push_configure($1::jsonb)',[JSON.stringify({projectUrl:host,publicKey:'a'.repeat(87),privateKey:'b'.repeat(43),workerToken:token})]);
   assert.equal((await call(owner,'status')).backgroundConfigured,true);
   const command=(await db.query("select command from cron.job where jobname='wow-workflow-reconcile' and active")).rows[0].command;
   assert((await db.query(command)).rows[0].wake);assert.equal((await db.query(command)).rows[0].wake,null);
   const wake=(await db.query("select url,headers,body from net.local_test_calls where url like '%/push-worker' order by id desc limit 1")).rows[0];
   const worker=createPushWorker({rpc:async(action,data)=>(await db.query('select public.wow_push_worker($1,$2::jsonb) v',[action,JSON.stringify(data)])).rows[0].v,
     maintenance:()=>service.process(),generateRequestDetails:()=>assert.fail('no external deliveries'),fetch:()=>assert.fail('no real network')});
   const denied=await worker(new Request(wake.url,{method:'POST'}));assert.equal(denied.status,401);
   const executed=await worker(new Request(wake.url,{method:'POST',headers:wake.headers,body:JSON.stringify(wake.body)}));
   assert.equal(executed.status,200);assert.equal((await executed.json()).maintenance,'completed');
   await Promise.all([service.process(),service.process()]);
   let result=await call(owner,'run',{id:auto});assert.equal(result.materials.requirements[0].quantity,'13');
   assert.equal(result.materials.lines[0].recipe.revision,1);assert.equal(result.run.currentNode.id,'build');
   const updated=manufacturing.merge(original,{kind:'update',id:original.id,ticketId:original.manufacturingTicket.id,lineId:'line-1',changes:{status:'in_progress'},base:{status:'pending'},at:new Date().toISOString()});
   await commit(original.id,1,updated);
   const restore=ticket('RESTORED');await commit(restore.id,0,restore,'restore');const historical=ticket('OLD');await commit(historical.id,0,historical,'bootstrap');
   assert.equal((await db.query("select count(*)::int n from wow_workflow.runs where source_kind='invoiceTicket'")).rows[0].n,1);
   const preview=await call(owner,'source.preview',{definitionId:invoice,sourceKind:'invoiceTicket',sourceId:restore.id});
   assert.equal(preview.sourceRevision,1);assert.doesNotMatch(JSON.stringify(preview),/private customer|price/i);
   await call(owner,'run.start',fields({definitionId:invoice,sourceKind:'invoiceTicket',sourceId:restore.id,sourceRevision:2}),409);
   await call(owner,'run.start',fields({definitionId:invoice,sourceKind:'invoiceTicket',sourceId:restore.id,sourceRevision:1,lines:[]}),422);
   const imported=await call(owner,'run.start',fields({definitionId:invoice,sourceKind:'invoiceTicket',sourceId:restore.id,sourceRevision:1}));
   assert.equal((await call(owner,'run',{id:imported.runId})).materials.requirements[0].quantity,'40');
   await commit(original.id,2,null);result=await call(owner,'run',{id:auto});assert.equal(result.run.state,'cancelled');
 });
 await t.test('accepted gallery import reads canonical order only, override has one-run scope, revoked actors fail',async()=>{
   const order=uid();
   await db.query("insert into wow_gallery_orders(id,workspace_id,account_id,number,customer_name) values($1,$2,$3,'O1','PRIVATE')",[order,wid,owner.userId]);
   await db.query("insert into wow_gallery_lines(order_id,product_id,name,price_minor,currency,quantity,position) values($1,'7','Model',99,'USD',3,1)",[order]);
   const src={definitionId:gallery,sourceKind:'galleryAcceptance',sourceId:order};
   await call(owner,'source.preview',src,404);await db.query("update wow_gallery_orders set status='manufacturing',version=2 where id=$1",[order]);
   const pv=await call(owner,'source.preview',src);assert.equal(pv.lines[0].productId,7);assert.doesNotMatch(JSON.stringify(pv),/price|PRIVATE/i);
   await call(foreman,'source.preview',src,403);
   const changed=recipe();changed.components[0].quantity='0.125';
   const started=await call(owner,'run.start',fields({...src,sourceRevision:2,overrides:[{lineId:pv.lines[0].lineId,recipe:changed}]}));
   const r=await call(owner,'run',{id:started.runId});assert.equal(r.materials.requirements[0].quantity,'0.375');assert.equal(r.materials.lines[0].override,true);
   await call(owner,'run.start',fields({...src,sourceKind:'gallerySale',sourceRevision:2}),422);
   await db.query("update wow_gallery_lines set quantity=4 where order_id=$1",[order]);
   await db.query("update wow_gallery_orders set version=3 where id=$1",[order]);
   const held=await call(owner,'run',{id:started.runId});assert.equal(held.run.state,'needsReview');assert.equal(held.run.reviewCode,'SOURCE_CHANGED');
   const stale=await call(owner,'materials',{runIds:[started.runId]});assert.equal(stale.totals.length,0);assert.equal(stale.unresolved[0].code,'SOURCE_CHANGED');
   const preview=await call(owner,'source.preview',src);
   const amendment=fields({...src,sourceRevision:preview.sourceRevision});
   // Let the canonical amendment commit, interrupt before its compute callback, then deliver the old callback.
   const paused=await remote.workflowRpc(owner,'run.start',amendment);
   await remote.workflowReady(wid,paused.runId,r.run.revision,r.materials,r.run.path);
   assert.equal((await db.query('select state from wow_workflow.runs where id=$1',[paused.runId])).rows[0].state,'preparing');
   const amended=await call(owner,'run.start',amendment);assert.equal(amended.runId,started.runId);
   const current=await call(owner,'run',{id:amended.runId});assert.equal(current.materials.requirements[0].quantity,'0.5');
   assert.equal(current.run.currentNode.id,'build');assert(current.run.history.some(e=>e.kind==='sourceAmended'));
   assert.equal((await call(owner,'inbox')).items.filter(i=>i.runId===started.runId&&i.state==='open').length,1);
   assert.equal((await db.query('select source_revision from wow_workflow.source_history where run_id=$1',[amended.runId])).rows.length,1);
   await db.query("update wow_gallery_orders set status='cancelled',version=4 where id=$1",[order]);assert.equal((await call(owner,'run',{id:started.runId})).run.state,'cancelled');
   const unattended=await call(owner,'run.start',fields({definitionId:manual,sourceKind:'manual',sourceId:uid(),sourceRevision:1,lines:[]}));
   let open=(await call(staff,'inbox')).items.find(i=>i.runId===unattended.runId&&i.state==='open');assert(open);
   await db.query("update wow_accounts set status='suspended' where id=$1",[staff.userId]);
   const escalated=(await call(owner,'inbox')).items.find(i=>i.runId===unattended.runId&&i.state==='open');assert.equal(escalated.fallback,true);
   await db.query("update wow_accounts set status='active' where id=$1",[staff.userId]);
   await call(owner,'task.complete',fields({id:escalated.id,expectedRevision:escalated.revision}),403);
   await db.query("update wow_sessions set closed_at=now() where session_id=$1",[staff.sessionId]);await call(staff,'inbox',{},401);
 });

 await t.test('opaque 180-unit invoice/model IDs freeze and import unchanged alongside ordinary requirements',async()=>{
   const longId=' '+'😀'.repeat(89)+' ',longModel='p'.repeat(129)+' ';
   await record('products',longModel,{name:'Long model'});
   await call(owner,'recipe.save',fields({expectedRevision:0,recipe:recipe(longModel)}));
   function customTicket(id,pid){const saved=ticket(id);saved.manufacturingTicket.lines[0].item.productId=pid;return saved;}
   await commit(longId,0,customTicket(longId,longModel));await commit('ordinary-mixed-id',0,ticket('ordinary-mixed-id'));
   const scoped=await call(owner,'materials');const fabric=scoped.totals.find(row=>row.catalogId==='fabric');
   assert(fabric.sources.some(s=>s.sourceId===longId&&s.productId===longModel&&s.quantity==='13'));
   assert(fabric.sources.some(s=>s.sourceId==='ordinary-mixed-id'&&s.productId===7&&s.quantity==='40'));
   const historical=' '+'i'.repeat(178)+' ';await commit(historical,0,customTicket(historical,longModel),'restore');
   const design={definitionId:invoice,sourceKind:'invoiceTicket',sourceId:historical};
   const pv=await call(owner,'source.preview',design);assert.equal(pv.lines[0].productId,longModel);
   const started=await call(owner,'run.start',fields({...design,sourceRevision:pv.sourceRevision}));
   assert.equal((await call(owner,'run',{id:started.runId})).materials.sourceId,historical);
   await call(owner,'source.preview',{...design,sourceId:historical+'x'},422);
   for(const [value,expected] of [[longId,true],[longId+'x',false],[7,true],[' 7 ',true],['bad\rkey',false],[1.5,false],[{},false]]){
     assert.equal((await db.query('select wow_workflow.record_id_ok($1::jsonb) ok',[JSON.stringify(value)])).rows[0].ok,expected);
   }
   // Emulate an older damaged source held for review. It cannot hide valid tenant demand.
   await db.query("insert into wow_workflow.runs(wid,definition,version,source_kind,source_id,source_revision,input,state) values($1,$2,1,'invoiceTicket',$3::jsonb,1,'{}','needsReview')",
     [wid,invoice,JSON.stringify('invalid'.repeat(30))]);
   await db.query("update wow_workflow.runs set materials=jsonb_set(materials,'{workspaceId}',to_jsonb($1::text)) where wid=$2 and source_id=to_jsonb('ordinary-mixed-id'::text)",[other,wid]);
   const degraded=await call(owner,'materials');assert(degraded.unresolved.some(e=>e.code==='INVALID_SOURCE'));
   assert(degraded.unresolved.some(e=>e.sourceId==='ordinary-mixed-id'&&e.code==='INVALID_SNAPSHOT'));
   assert(degraded.totals[0].sources.some(s=>s.sourceId===longId));
 });
 async function galleryFixture(def,selectors){
   await define(def,graph('galleryAcceptance',selectors));
   const id=uid();await db.query("insert into wow_gallery_orders(id,workspace_id,account_id,number,customer_name,status) values($1,$2,$3,$4,'Fixture','manufacturing')",[id,wid,owner.userId,id]);
   await db.query("insert into wow_gallery_lines(order_id,product_id,name,price_minor,currency,quantity,position) values($1,'7','Model',99,'USD',3,1)",[id]);
   const src={definitionId:def,sourceKind:'galleryAcceptance',sourceId:id};
   const start=await call(owner,'run.start',fields({...src,sourceRevision:1}));
   return {src,id,runId:start.runId};
 }
 async function amend(id){
   await db.query('update wow_gallery_lines set quantity=quantity+1 where order_id=$1',[id]);
   await db.query('update wow_gallery_orders set version=version+1 where id=$1',[id]);
 }
 await t.test('source amendments honor a pinned gallery definition after its live trigger is replaced',async()=>{
   const def=uid(),{src,id,runId}=await galleryFixture(def,[{kind:'owner'}]);
   await call(owner,'definition.save',fields({id:def,expectedRevision:1,title:'Republished as manual',graph:graph('manual')}));
   await call(owner,'definition.publish',fields({id:def,expectedRevision:2}));
   await amend(id);
   const pv=await call(owner,'source.preview',src);assert.equal(pv.sourceRevision,2);
   await call(outsider,'source.preview',src,404);await call(foreman,'source.preview',src,403);
   assert.equal((await call(owner,'run.start',fields({...src,sourceRevision:pv.sourceRevision}))).runId,runId);
   const result=await call(owner,'run',{id:runId});assert.equal(result.run.definitionRevision,1);assert.equal(result.materials.requirements[0].quantity,'80');
   const newOrder=uid();await db.query("insert into wow_gallery_orders(id,workspace_id,account_id,number,customer_name,status) values($1,$2,$3,$4,'Fixture','manufacturing')",[newOrder,wid,owner.userId,newOrder]);
   await call(owner,'source.preview',{...src,sourceId:newOrder},404);await call(owner,'run.start',fields({...src,sourceId:newOrder,sourceRevision:1}),404);
 });
 await t.test('an amended live task reopens for a returning department member once in the current generation',async()=>{
   const a=await account(wid,'custom',['tasks.view','tasks.edit']),b=await account(wid,'custom',['tasks.view','tasks.edit']);
   let rev=(await call(owner,'status')).departmentRevision;
   async function assign(person){
     rev=(await call(owner,'departments.save',fields({expectedRevision:rev,departments:[{id:'cycle',label:'Cycle',accountIds:[person.userId]}]}))).revision;
   }
   await assign(a);
   const f=await galleryFixture(uid(),[{kind:'department',id:'cycle'}]);
   const myItems=async(person)=>(await call(person,'inbox')).items.filter(i=>i.runId===f.runId&&i.nodeId==='build');
   const [original]=await myItems(a);assert.equal(original.state,'open');await amend(f.id);
   await assign(b);await call(owner,'run.start',fields({...f.src,sourceRevision:2}));
   const [interim]=await myItems(b);assert.equal(interim.state,'open');await assign(a);
   assert.deepEqual(await myItems(b),[]);
   await call(b,'task.complete',fields({id:interim.id,expectedRevision:interim.revision}),403);
   const [restored]=await myItems(a);assert.equal(restored.state,'open');assert(restored.revision>original.revision);
   await call(a,'task.complete',fields({id:original.id,expectedRevision:original.revision}),409);
   await call(a,'task.complete',fields({id:restored.id,expectedRevision:restored.revision}));
   assert.equal((await myItems(a))[0].state,'done');
   const result=await call(owner,'run',{id:f.runId});assert.equal(result.run.state,'completed');
   assert.equal(result.run.history.filter(e=>e.nodeId==='build'&&e.kind==='completed').length,1);
 });
 await t.test('partial gallery amendments retain unchanged line overrides and explicit clearing stays deliberate',async()=>{
   const def=uid(),order=uid();await define(def,graph('galleryAcceptance'));
   for(const id of [70,80,'80']){
     await record('products',id,{name:'Amendment model '+id});
     const standard=recipe(id);standard.components[0].quantity='10';
     await call(owner,'recipe.save',fields({expectedRevision:0,recipe:standard}));
   }
   await db.query("insert into wow_gallery_orders(id,workspace_id,account_id,number,customer_name,status) values($1,$2,$3,$4,'Fixture','manufacturing')",[order,wid,owner.userId,order]);
   for(const id of [70,80])await db.query("insert into wow_gallery_lines(order_id,product_id,name,price_minor,currency,quantity,position) values($1,$2::jsonb,'Amendment model',0,'USD',1,$3)",[order,JSON.stringify(id),id]);
   const src={definitionId:def,sourceKind:'galleryAcceptance',sourceId:order};
   let pv=await call(owner,'source.preview',src);
   const override=(productId,quantity)=>{
     const body=recipe(productId);body.components[0].quantity=quantity;
     return {lineId:pv.lines.find(l=>l.productId===productId).lineId,recipe:body};
   };
   const start=await call(owner,'run.start',fields({...src,sourceRevision:pv.sourceRevision,overrides:[override(70,'2'),override(80,'3')]}));
   const requirements=async()=>{
     const result=await call(owner,'run',{id:start.runId});
     return result.materials.lines.map(l=>({productId:l.productId,override:l.override,quantity:result.materials.requirements.find(r=>r.lineId===l.lineId).quantity}));
   };
   const changeQuantity=async quantity=>{
     await db.query('update wow_gallery_lines set quantity=$2 where order_id=$1',[order,quantity]);
     await db.query('update wow_gallery_orders set version=version+1 where id=$1',[order]);
     pv=await call(owner,'source.preview',src);
   };
   await changeQuantity(2);
   const partial=fields({...src,sourceRevision:pv.sourceRevision,overrides:[override(70,'4')]});
   await call(owner,'run.start',partial);
   assert.deepEqual(await requirements(),[{productId:70,override:true,quantity:'8'},{productId:80,override:true,quantity:'6'}]);
   assert.equal((await call(owner,'run.start',partial)).runId,start.runId);
   await call(owner,'run.start',fields({...src,sourceRevision:1,overrides:[override(70,'5')]}),409);
   assert.equal((await db.query('select count(*)::int n from wow_workflow.source_history where run_id=$1',[start.runId])).rows[0].n,1);
   await changeQuantity(3);
   await call(owner,'run.start',fields({...src,sourceRevision:pv.sourceRevision}));
   assert.deepEqual(await requirements(),[{productId:70,override:true,quantity:'12'},{productId:80,override:true,quantity:'9'}]);
   await db.query("delete from wow_gallery_lines where order_id=$1 and product_id='80'::jsonb",[order]);
   await db.query("insert into wow_gallery_lines(order_id,product_id,name,price_minor,currency,quantity,position) values($1,'\"80\"'::jsonb,'Replacement model',0,'USD',4,80)",[order]);
   await changeQuantity(4);
   await call(owner,'run.start',fields({...src,sourceRevision:pv.sourceRevision}));
   assert.deepEqual(await requirements(),[{productId:70,override:true,quantity:'16'},{productId:'80',override:false,quantity:'40'}]);
   assert.equal((await db.query('select jsonb_array_length(input->\'overrides\') n from wow_workflow.runs where id=$1',[start.runId])).rows[0].n,1);
   await changeQuantity(5);
   await call(owner,'run.start',fields({...src,sourceRevision:pv.sourceRevision,overrides:[]}));
   assert.deepEqual(await requirements(),[{productId:70,override:false,quantity:'50'},{productId:'80',override:false,quantity:'50'}]);
 });
});
