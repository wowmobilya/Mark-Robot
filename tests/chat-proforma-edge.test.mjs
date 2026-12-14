import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createChatProformaActions} from '../supabase/functions/wow-cloud/modules/chat-proforma.mjs';
import {workspaceOwnsPath as ownsWorkspaceObject} from '../supabase/functions/wow-cloud/company-storage.mjs';
const actor={userId:randomUUID(),sessionId:randomUUID()},workspaceId=randomUUID();
const key='f'.repeat(64);
const photo={workspaceId,mediaId:'xyz',contentType:'image/png',size:123,
  storagePath:workspaceId+'/'+key+'/'+key+'.png'};
function fixture(){
  const db=[],signed=[];
  const actions=createChatProformaActions({
    moduleRpc:(rpc,op,data)=>{db.push({rpc,op,data});return op==='photo'?fixture.image:{ok:true};},
    storage:{ownsWorkspaceObject,sign:(path,seconds)=>{signed.push({path,seconds});return 'signed';}}
  });
  const run=(op,body={})=>actions['chat.proforma.'+op]({actor,body:{action:'chat.proforma.'+op,...body}});
  return {run,signed,db};
}
test('pro forma actions derive scope from the session and reject undocumented or ambiguous inputs',async()=>{
  const {run,db}=fixture(),line={invoiceId:7,key,revision:0,ready:2};
  await run('set',line);
  assert.deepEqual(db[0],{rpc:'wow_chat_proforma_service',op:'set',data:{...line,...actor}});
  await run('detail',{invoiceId:'7'});assert.equal(db[1].data.invoiceId,'7');
  await run('list',{query:'  PL12  '});assert.equal(db[2].data.query,'PL12');
  for(const input of [{workspaceId},{sessionId:actor.sessionId},{priceUSD:5},{ready:1.1},{ready:-1},{key:'aaa'},{revision:'1'},{invoiceId:' 7'}]){
    await assert.rejects(run('set',{...line,...input}),{code:'INVALID_REQUEST'});
  }
  const grant={id:randomUUID(),prices:false,edit:true};
  for(const grants of [[grant,grant],[{...grant,prices:'false'}],[{...grant,owner:true}],Array(501).fill(grant)]){
    await assert.rejects(run('configure',{grants,revision:0}),{code:'INVALID_REQUEST'});
  }
  assert.equal(db.length,3);
  await run('configure',{grants:[grant],revision:1});
  assert.deepEqual(db.at(-1).data.grants,[grant]);
  for(const cursor of [{id:7,due:'2026-01-02'},{id:'7',due:''}]){
    await run('list',{cursor});assert.deepEqual(db.at(-1).data.cursor,cursor);
  }
  for(const cursor of [null,[],{due:'',id:1,key:1},{due:'bad',id:1},{due:'',id:{}},{due:''}]){
    await assert.rejects(run('list',{cursor}),{code:'INVALID_REQUEST'});
  }
});
test('only a resolved raster in the same company may receive a one minute photo link',async()=>{
  const {run,signed,db}=fixture(),args={key,invoiceId:7,mediaVersion:'a'.repeat(64)};
  await assert.rejects(run('photo',{...args,mediaVersion:'bad'}),{code:'INVALID_REQUEST'});
  await assert.rejects(run('photo',{...args,storagePath:photo.storagePath}),{code:'INVALID_REQUEST'});
  for(const invalid of [{workspaceId:randomUUID()},{contentType:'image/svg+xml'},{size:9000000},{storagePath:workspaceId+'/../photo.png'},{image:'https://example.com/x'}]){
    fixture.image={...photo,...invalid};
    await assert.rejects(run('photo',args),{code:'INVALID_MEDIA'});
  }
  assert.equal(signed.length,0);
  fixture.image=photo;
  assert.deepEqual(await run('photo',args),{url:'signed',contentType:'image/png',size:123});
  assert.deepEqual(signed,[{path:photo.storagePath,seconds:60}]);
  assert.equal(db.at(-1).data.mediaVersion,args.mediaVersion);
  fixture.image={image:'data:image/webp;base64,AAAA'};
  assert.deepEqual(await run('photo',args),fixture.image);
});
test('live board actions are registered at both authenticated boundaries',async()=>{
  const src=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
  const schema=JSON.parse(await src('supabase/release.json'));
  assert.ok(schema.migrations.includes('modules/chat-proforma.sql'));
  assert.ok(schema.migrations.indexOf('modules/chat-proforma-v2.sql')>schema.migrations.indexOf('modules/chat-proforma.sql'));
  assert.match(await src('supabase/functions/wow-cloud/rest.mjs'),/'wow_chat_proforma_service'/);
  assert.match(await src('supabase/functions/wow-cloud/index.ts'),/\.\.\.createChatProformaActions\(remote\)/);
});
