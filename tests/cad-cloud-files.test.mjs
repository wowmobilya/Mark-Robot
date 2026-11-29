import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,webcrypto} from 'node:crypto';
import Cloud from '../cad-cloud.js';
import Cad from '../cad-core.js';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createFilesActions} from '../supabase/functions/wow-cloud/modules/files.mjs';

test('CAD copies use real private file reservations, owner/tenant rules and immutable UTF8 with a synthetic provider',async()=>{
 const db=await createProviderTestDatabase(),objects=new Map(),projectUrl='https://cad-fixture.supabase.co';let puts=0;
 try{
  await db.exec(await readFile(new URL('../supabase/modules/files.sql',import.meta.url),'utf8'));
  const actions=createFilesActions({
   moduleRpc:async(fn,action,data)=>{
    assert.equal(fn,'wow_files_service');
    try{return (await db.query('select public.wow_files_service($1,$2::jsonb) result',[action,JSON.stringify(data)])).rows[0].result;}
    catch(e){throw Object.assign(Error(e.message),{code:e.message});}
   },
   storage:{
    async put(path,bytes,mime){puts++;assert.equal(mime,'text/plain');objects.set(path,new Uint8Array(bytes));},
    async sign(path,ttl){
     assert(objects.has(path));assert.equal(ttl,60);
     return projectUrl+'/storage/v1/object/sign/mark-robot-private/companies/Fixture--'+path.split('/')[1]+'/'+path+'?token=synthetic';
    }
   }
  });
  const workspaceId=randomUUID(),otherWorkspace=randomUUID();
  await db.query('insert into public.wow_workspaces(id,name) values ($1,$2),($3,$4)',[workspaceId,'CAD fixture',otherWorkspace,'Other fixture']);
  async function account(name,wid=workspaceId,role='custom',permissions=['files.view','files.edit','files.export','manufacturing.view']){
   const userId=randomUUID(),sessionId=randomUUID();await db.query('insert into auth.users(id) values ($1)',[userId]);
   await db.query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values ($1,$2,$3,$4,$5,$6,$7)',
    [userId,wid,name+'@fixture.invalid',name,name,role,permissions]);
   await db.query('insert into auth.sessions(id,user_id) values ($1,$2)',[sessionId,userId]);
   await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values ($1,$2,1)',[sessionId,userId]);
   return {userId,sessionId,workspaceId:wid};
  }
  function adapter(actor,{loseFirstReceipt=false}={}){
   let lose=loseFirstReceipt;
   return Cloud.create({projectUrl,crypto:webcrypto,getScope:()=>JSON.stringify(actor),getIdentity:()=>actor,can:()=>true,
    request:async(action,body,opts)=>{
     opts.assertAuthorized();const result=await actions[action]({actor,body});opts.assertAuthorized();
     if(lose&&action==='files.upload'){lose=false;throw Object.assign(Error('NETWORK'),{code:'NETWORK'});}return result;
    },
    fetch:async(url,opts)=>{
     assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
     const pathname=new URL(url).pathname,canonical='files/'+pathname.split('/files/')[1],bytes=objects.get(canonical);
     assert(bytes,'signer must resolve to a stored private object');
     return new Response(bytes,{headers:{'Content-Type':'text/plain; charset=utf-8','Content-Length':String(bytes.length)}});
    }
   });
  }
  const author=await account('author'),companyOwner=await account('company_owner',workspaceId,'owner'),otherOwner=await account('other_owner',otherWorkspace,'owner');
  const api=adapter(author,{loseFirstReceipt:true}),project={format:'mark-furniture-cad',version:1,units:'mm',name:'طاولة خاصة',parts:[
   {id:'top',name:'سطح',material:'خشب',type:'panel',x:0,y:0,width:800,height:600,quantity:1}
  ]};
  const text=Cad.exportProject(project),input={name:'طاولة.markcad.json',text,requestId:randomUUID()};
  await assert.rejects(api.save(input),{code:'NETWORK'});
  const saved=await api.save(input);assert.notEqual(saved.id,input.requestId);assert.equal(puts,1,'a receipt retry does not upload another object');
  const rows=(await db.query('select id,request_id,owner_id,workspace_id,name,bytes,digest,state from wow_collab.files')).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].id,saved.id);assert.equal(rows[0].request_id,input.requestId);
  assert.equal(rows[0].owner_id,author.userId);assert.equal(rows[0].workspace_id,workspaceId);assert.equal(rows[0].bytes,Buffer.byteLength(text));assert.equal(rows[0].state,'ready');
  const listing=await api.list({offset:0});assert.equal(listing.files.length,1);assert.equal(listing.files[0].id,saved.id);assert.equal(listing.nextOffset,null);
  const opened=await api.read({id:saved.id});assert.deepEqual(opened,{name:input.name,text});assert.deepEqual(Cad.parseProject(opened.text),Cad.validateProject(project));
  for(const person of [companyOwner,otherOwner]){
   const privateApi=adapter(person);assert.deepEqual(await privateApi.list({offset:0}),{files:[],nextOffset:null});
   await assert.rejects(privateApi.read({id:saved.id}),{code:'ACCESS_DENIED'});
  }
  // Client capability state may be stale. Existing SQL remains authoritative.
  const noExport=await account('no_export',workspaceId,'custom',['files.view','files.edit','manufacturing.view']),restricted=adapter(noExport);
  const restrictedCopy=await restricted.save({...input,requestId:randomUUID()});
  await assert.rejects(restricted.read({id:restrictedCopy.id}),{code:'ACCESS_DENIED'});
  await db.query("update public.wow_accounts set permissions=ARRAY['files.view','manufacturing.view'] where id=$1",[author.userId]);
  await assert.rejects(api.save({...input,requestId:randomUUID()}),{code:'SESSION_REVOKED'});
  assert.equal((await db.query('select count(*)::int count from wow_collab.files')).rows[0].count,2);
 }finally{await db.close();}
});
