const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{randomUUID}=require('node:crypto');
const source=readFileSync(path.join(__dirname,'../modules/platform/cloud/wow-cloud-client.js'),'utf8');
function harness(){
 const disk=new (require('fake-indexeddb').IDBFactory)();
 const calls=[],storage=new Map(),listeners=[],userId=randomUUID(),workspaceId=randomUUID();
 let pause=null;let now=Date.now(),validRefresh='',version=1,role='sales',revoke=false,leaseExpired=false;
 const locks=new Map(),lock={request(key,callback){const next=(locks.get(key)||Promise.resolve()).catch(()=>{}).then(callback);locks.set(key,next);return next;}};
 const config={enabled:true,endpoint:'https://wow.test/api',publishableKey:'fixture',workspaceId};
 const provider=async(url,options)=>{
   const body=JSON.parse(options.body);calls.push(body.action);
   if(leaseExpired&&!body.action.startsWith('auth.'))return Response.json({ok:false,error:{code:'SESSION_EXPIRED'}},{status:401});
   if(body.action==='auth.refresh'&&(revoke||validRefresh!==body.refreshToken))return Response.json({ok:false,error:{code:'SESSION_REVOKED'}},{status:401});
   const account={id:userId,name:'Fixture',status:'active',role,sessionVersion:version,permissions:['chat.view']};
   const reply={ok:true,workspaceId,identity:{currentAccount:account,accounts:[account],audit:[]}};
   if(body.action==='auth.refresh'||body.action==='auth.signIn'){
     leaseExpired=false;validRefresh=randomUUID();reply.session={access_token:'access-'+randomUUID(),refresh_token:validRefresh,expires_at:Math.floor(now/1000)+3600};
   }
   if(body.action==='auth.refresh'&&pause){const wait=pause;pause=null;await wait();}
   return Response.json(reply);
 };
 const getKey=()=>[...storage.keys()].find(k=>k.startsWith('wf_wow_member_v1'));
 function tab({online=true,workspace=workspaceId,installed=false,webLocks=true}={}){
   const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
   const window={location:{search:installed?'':'?wf-cloud=employee&workspace='+workspace},navigator:{onLine:online,locks:webLocks?lock:undefined},indexedDB:disk,crypto:{randomUUID},
     localStorage,sessionStorage:{getItem:()=>null,removeItem(){}},addEventListener(name,fn){if(name==='storage')listeners.push(fn);}};
   const ctx=vm.createContext({window,module:{exports:{}},URL,URLSearchParams,setTimeout,clearTimeout,AbortController});
   vm.runInContext(source,ctx);
   return ctx.module.exports.create({config,...installed?{}:{mode:'remote'},fetch:provider,now:()=>now,getLocalSnapshot:()=>({configured:false,currentAccount:null})});
 }
 return {tab,calls,storage,getKey,advance:ms=>{now+=ms;},trigger:()=>listeners.forEach(fn=>fn({key:getKey()||null})),
   holdNext:fn=>{pause=fn;},expireLease:()=>{leaseExpired=true;},version:()=>version++,switchRole:(value='owner')=>{role=value;},revoke:()=>{revoke=true;}};
}
const signIn=(client,rememberDevice=true)=>client.signIn({username:'fixture',password:'temporary test password',rememberDevice});
test('employee persists by default, supports explicit opt-out and verifies a new lease after a long absence',async()=>{
 const h=harness(),a=h.tab();await signIn(a,false);assert(!h.getKey());
 await a.signIn({username:'fixture',password:'temporary test password'});const initial=JSON.parse(h.storage.get(h.getKey()));
 for(const secret of ['temporary test password','access-','chat.view'])assert(!JSON.stringify(initial).includes(secret));
 h.advance(25*60000);const b=h.tab({installed:true});await b.ready;assert(b.getSnapshot().authenticated);
 const next=JSON.parse(h.storage.get(h.getKey()));assert.notEqual(next.refreshToken,initial.refreshToken);
 assert.equal(next.active,initial.active);assert.equal(next.started,initial.started);assert(!h.calls.includes('session.touch'));
 h.advance(45*86400000);const c=h.tab({webLocks:false,installed:true});await c.ready;assert(c.getSnapshot().authenticated);assert(h.getKey());assert.equal(h.calls.filter(x=>x==='auth.signIn').length,2);
});
test('server acknowledged work advances idle only and explicit logout fences other tabs',async()=>{
 const h=harness(),a=h.tab();await signIn(a);const original=JSON.parse(h.storage.get(h.getKey()));
 for(let i=0;i<15;i++){h.advance(29*60000);assert(a.touch());await a.refresh();}
 const b=h.tab();await b.ready;assert(b.getSnapshot().authenticated);
 const saved=JSON.parse(h.storage.get(h.getKey()));assert.equal(saved.started,original.started);assert(saved.active>original.active);
 h.advance(29*60000);assert(b.touch());await b.refresh();h.advance(16*60000);await b.refresh();assert(b.getSnapshot().authenticated);
 await signIn(a);const c=h.tab();await c.ready;assert(c.getSnapshot().authenticated);
 await a.signOut();h.trigger();assert(!c.getSnapshot().authenticated&&!h.getKey());
});
test('employee restore requires live verification, exact workspace, role and session epoch',async()=>{
 for(const fail of ['offline','role','version','revocation','scope']){
   const h=harness(),a=h.tab();await signIn(a);
   if(fail==='role')h.switchRole();if(fail==='version')h.version();if(fail==='revocation')h.revoke();
   const calls=h.calls.length,b=h.tab({online:fail!=='offline',...(fail==='scope'?{workspace:randomUUID()}:{})});await b.ready;
   assert.equal(b.getSnapshot().authenticated,false);
   if(['offline','scope'].includes(fail)){assert.equal(h.calls.length,calls);assert(h.getKey());}else assert(!h.getKey());
 }
});


test('browser without Web Locks remembers the exact workspace account across freshly opened tabs',async()=>{
 const h=harness(),a=h.tab({webLocks:false});await a.signIn({username:'fixture',password:'temporary test password'});
 const b=h.tab({webLocks:false,installed:true});await b.ready;assert(b.getSnapshot().authenticated);assert.equal(b.getSnapshot().userId,a.getSnapshot().userId);assert.equal(b.getSnapshot().resumedDevice,true);assert.equal(a.getSnapshot().resumedDevice,false);
 await b.signOut();assert.equal(a.getSnapshot().authenticated,false);assert.equal((await h.tab({webLocks:false}).ready).authenticated,false);
});

test('an expired server lease renews and retries the rejected request with its original authorized identity',async()=>{
 const h=harness(),client=h.tab();await signIn(client);h.expireLease();
 let guards=0;const result=await client.request('sync.pull',{cursor:25},{assertAuthorized:()=>{guards++;}});
 assert.equal(result.ok,true);assert(guards>=2);assert.deepEqual(h.calls,['auth.signIn','sync.pull','auth.refresh','sync.pull']);
 h.revoke();h.expireLease();await assert.rejects(client.request('sync.pull'),{code:'SESSION_REVOKED'});
 assert.equal(client.getSnapshot().authenticated,false);assert(!h.getKey());
});

test('an explicitly verified workspace owner or customer keeps their own role after reopening',async()=>{
 for(const role of ['owner','customer']){
  const h=harness();h.switchRole(role);const first=h.tab();await first.signIn({username:'fixture',password:'temporary test password'});
  const reopened=h.tab({installed:true});await reopened.ready;assert.equal(reopened.getSnapshot().role,role);
  h.switchRole('sales');const switched=h.tab({installed:true});await switched.ready;assert.equal(switched.getSnapshot().currentAccount,null);assert(!h.getKey());
 }
});

test('two cold tabs without Web Locks serialize a rotating credential even when the first verified response is delayed',async()=>{
 const h=harness(),initial=h.tab({webLocks:false});await signIn(initial);
 let enter,release;const started=new Promise(r=>enter=r),pending=new Promise(r=>release=r);
 h.holdNext(async()=>{enter();await pending;});
 const a=h.tab({webLocks:false});await started;const b=h.tab({webLocks:false});
 await new Promise(r=>setTimeout(r,20));assert.equal(h.calls.filter(action=>action==='auth.refresh').length,1);
 release();await Promise.all([a.ready,b.ready]);assert(a.getSnapshot().authenticated);assert(b.getSnapshot().authenticated);assert(initial.getSnapshot().authenticated);
 await b.signOut();assert.equal(a.getSnapshot().currentAccount,null);
});
