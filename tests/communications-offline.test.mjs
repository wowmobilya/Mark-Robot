import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,webcrypto} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {IDBFactory} from 'fake-indexeddb';
import {communicationsFixture} from './fixtures/communications.mjs';
import {localDOM} from './fixtures/module-dom.mjs';
const require=createRequire(import.meta.url);
const core=require('../modules/communications/core.js');
const Store=require('../modules/platform/offline/store.js');
const Transport=require('../modules/platform/offline/transport.js');
const script=await readFile(new URL('../modules/communications/workspace.js',import.meta.url),'utf8');
const walk=node=>[node,...node.children.flatMap(walk)];
const button=(root,label)=>walk(root).find(n=>n.tagName==='BUTTON'&&n.textContent===core.text(label,'en'));
const field=(root,label)=>walk(root).find(n=>n.tagName==='LABEL'&&n.ownText===core.text(label,'en')).lastElementChild;
const dialog=root=>walk(root).find(n=>n.tagName==='DIALOG'&&n.open);
async function until(condition){
 for(let i=0;i<600&&!condition();i++)await new Promise(resolve=>setTimeout(resolve,5));
 assert(condition(),'UI did not settle');
}
function open(api,params={}){
 const {doc,body}=localDOM();let definition;
 const window={document:doc,crypto:{randomUUID},WFCommunicationsCore:core,WFModules:{register:value=>definition=value}};
 vm.runInNewContext(script,{window,Intl});
 const instance=definition.mount({container:body,api,locale:()=> 'en',params});
 return {body,instance};
}

test('cached contacts, archive preview and conflict review never authorize a send or replace the full message',async()=>{
 const contact={kind:'company',id:7,name:'Fixture',company:'Example'};
 const row={id:randomUUID(),source:{kind:'company',id:7},subject:'Cached subject',body:'Only an excerpt',status:'draft',channel:'email'};
 const miss=()=>{throw Object.assign(Error('OFFLINE_NOT_CACHED'),{code:'OFFLINE_NOT_CACHED'});};
 const api={can:p=>p!=='orders.view',getConnection:()=>({online:false}),
  request:async action=>action==='communications.list'?{items:[row,{...row,source:{kind:'order'},body:'Restricted order'}]}:miss(),
  readCached:async action=>action==='communications.contacts'?{items:[contact]}:null,
  listOutbox:async()=>[{queueId:'conflict',action:'communications.save',status:'conflict'},{queueId:'hidden',action:'communications.save',status:'quarantined'}],
  getDraft:async id=>{assert.equal(id,'conflict');return {action:'communications.save',status:'conflict',payload:{id:randomUUID(),source:row.source,body:'Local edits'}};}
 };
 const {body,instance}=open(api,{source:row.source});
 await until(()=>dialog(body)?.textContent.includes('Example'));
 assert(!button(dialog(body),'send'));await button(dialog(body),'close').fire('click');
 assert(!body.textContent.includes('Restricted order'));assert(body.textContent.includes('Local edits'));
 assert(body.textContent.includes(core.text('reviewDraft','en')));
 const card=walk(body).find(node=>node.tagName==='ARTICLE'&&node.textContent.includes(row.subject));
 await button(card,'detail').fire('click');
 assert(dialog(body).textContent.includes('Only an excerpt'));assert(!button(dialog(body),'edit'));
 assert(!button(dialog(body),'send'));assert(!button(body,'remove'));
 instance.dispose();
});

test('a template save locks edits and deletion until it settles, then preserves the form on failure',async()=>{
 const template={id:randomUUID(),name:'One',subject:'Fixture',language:'en',body:'Original',version:1};
 const attempts=[];let rejectRequest;
 const api={can:()=>true,request:async(action,data)=>{
  if(action==='communications.templates')return {items:[template]};
  if(action==='communications.template.save'||action==='communications.template.delete'){
   attempts.push([action,data.commandId]);return new Promise((_,reject)=>{rejectRequest=reject;});
  }
  return {items:[]};
 }};
 const {body,instance}=open(api);
 await until(()=>!body.textContent.includes(core.text('busy','en')));
 await button(body,'templates').fire('click');await button(dialog(body),'edit').fire('click');
 const editor=dialog(body),subject=field(editor,'subject');
 subject.value='Edited subject';
 const save=button(editor,'templateSave'),remove=button(editor,'remove'),inFlight=save.fire('click');
 for(const key of ['templateName','language','subject','body'])assert(field(editor,key).disabled);
 assert(save.disabled&&remove.disabled);
 await save.fire('click');await remove.fire('click');assert.equal(attempts.length,1);
 rejectRequest(Error('DEVICE_STORAGE_FULL'));await inFlight;
 assert.equal(dialog(body),editor);assert.equal(subject.value,'Edited subject');assert(!subject.disabled&&!save.disabled&&!remove.disabled);
 const retry=save.fire('click');assert.deepEqual(attempts[1],attempts[0]);
 rejectRequest(Error('DEVICE_STORAGE_FULL'));await retry;
 const deleting=remove.fire('click');assert(subject.disabled&&save.disabled&&remove.disabled);
 await save.fire('click');assert.equal(attempts.length,3);rejectRequest(Error('NETWORK'));await deleting;
 assert(!subject.disabled&&!save.disabled&&!remove.disabled);instance.dispose();
});

test('offline filtered search requests an authorized base copy after invalidation and never retries an access denial',async()=>{
 const contact={kind:'company',id:7,name:'Local account'};
 const row={id:randomUUID(),source:contact,subject:'Local archive',body:'Excerpt',channel:'email',status:'draft'};
 const requests=[];let denied=false;
 const api={can:()=>true,getConnection:()=>({online:false}),readCached:async()=>null,
  request:async(action,p)=>{
   requests.push([action,p.search]);
   if(denied)throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
   if(p.search||action==='communications.recipient')throw Object.assign(Error('OFFLINE_NOT_CACHED'),{code:'OFFLINE_NOT_CACHED'});
   return {items:action==='communications.list'?[row]:action==='communications.contacts'?[contact]:[],_sync:{stale:true}};
  }};
 const {body,instance}=open(api);
 await until(()=>body.textContent.includes('Local archive'));
 field(body,'search').value='local';await button(body,'find').fire('click');
 assert.equal(requests.filter(([a,s])=>a==='communications.list'&&!s).length,2);
 assert(body.textContent.includes('Local archive'));
 await button(body,'compose').fire('click');
 const editor=dialog(body);field(editor,'find').value='local';await button(editor,'find').fire('click');
 assert.equal(field(editor,'recipient').options.length,2);
 denied=true;const count=requests.length;
 await button(editor,'find').fire('click');
 assert.equal(requests.length,count+1);assert.equal(field(editor,'recipient').options.length,1);
 instance.dispose();
});

test('offline correspondence survives remount, syncs on resume and replays a lost acknowledgment without sending',async t=>{
 const f=await communicationsFixture();t.after(()=>f.db.close());
 const store=Store.create({indexedDB:new IDBFactory(),uuid:randomUUID});
 const id={owner:'test-owner/company',scope:'epoch',runtime:'runtime',cloudVersion:1,localVersion:1,verifiedAt:Date.now()};
 let online=true,lose=true;const writes=[];
 const engine=Transport.create({identity:()=>id,can:()=>true,store,crypto:webcrypto,channel:null,isOnline:()=>online,isVisible:()=>true,
  remote:async(action,p,guard)=>{
   guard();assert(online);
   const result=await f.call(action.slice('communications.'.length),p,f.staff);
   if(action.endsWith('.save')){
    writes.push([action,p.commandId]);
    if(lose){lose=false;throw Object.assign(Error('NETWORK'),{code:'NETWORK',status:0});}
   }
   return result;
  }
 });
 engine.start();t.after(()=>engine.dispose());
 const view=engine.view('communications.view'),api={...view,can:()=>true};
 await api.request('communications.contacts',{kind:'company',search:'',limit:50});
 online=false;engine.resumed();
 const {body,instance}=open(api);
 await until(()=>!body.textContent.includes(core.text('busy','en')));
 await button(body,'compose').fire('click');
 const editor=dialog(body);
 field(editor,'find').value='furniture';await button(editor,'find').fire('click');
 const people=field(editor,'recipient');assert.equal(people.options.length,2);
 people.value=people.options[1].value;await people.fire('change');
 const save=button(editor,'save');assert.equal(save.disabled,false);
 await save.fire('click');assert(dialog(body));assert.equal((await api.listOutbox()).length,0);
 field(editor,'subject').value='Offline subject';field(editor,'body').value='Private draft content';
 await Promise.all([save.fire('click'),save.fire('click')]);
 assert(!dialog(body));assert(body.textContent.includes('Offline subject'));
 await button(body,'templates').fire('click');
 const template=dialog(body);field(template,'templateName').value='Offline pattern';field(template,'subject').value='Welcome';
 field(template,'body').value='Hello {{unknown}}';await button(template,'templateSave').fire('click');
 assert(dialog(body));field(template,'body').value='Hello {{name}}';await button(template,'templateSave').fire('click');
 assert.equal((await api.listOutbox()).length,2);assert.equal(writes.length,0);
 instance.dispose();
 const reopened=open(api);t.after(()=>reopened.instance.dispose());
 await until(()=>reopened.body.textContent.includes('Offline pattern'));
 assert(reopened.body.textContent.includes('Private draft content'));assert(!button(reopened.body,'send'));
 online=true;engine.resumed();
 await until(()=>writes.length===3&&!reopened.body.textContent.includes(core.text('localDraft','en'))&&reopened.body.textContent.includes('Offline subject'));
 assert.deepEqual(writes[0],writes[1]);
 assert.equal((await api.listOutbox()).length,0);
 assert.equal((await f.call('list',{})).items.length,1);
 assert.equal((await f.call('templates',{})).items.length,1);
 assert.equal(f.sends.length,0);
});
