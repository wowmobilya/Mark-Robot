const test=require('node:test'),assert=require('node:assert/strict');
const {CHAT_INTERVAL,blocking,createCoordinator,createChecker,createDraftTracker,visibleElement}=require('../app-updates.js');
const worker=(state='activated')=>({state});
function coordinator(options={}){
  let safety={visible:true,idle:true,route:'dashboard'},stored=null,reloads=0,clock=1000;
  const boot=options.boot??worker();
  const api=createCoordinator({bootController:boot,release:'174',getSafety:()=>safety,readGuard:()=>stored,writeGuard:value=>{stored=value;return true;},reload:()=>reloads++,now:()=>clock,...options});
  return {api,boot,set:value=>safety={...safety,...value},get reloads(){return reloads;},get stored(){return stored;},advance:value=>clock+=value};
}
test('only a different activated controller becomes an available update',()=>{
  const a=coordinator();
  for(const value of [null,a.boot,worker('installing'),worker('installed'),worker('activating'),worker('redundant')])assert.equal(a.api.changed(value),false);
  assert.equal(a.api.status().available,false);
  const next=worker();assert.equal(a.api.changed(next),true);assert.equal(a.api.status().available,true);assert.equal(a.api.changed(next),false);assert.equal(a.reloads,0);
});
test('the first controller claim is an installation, not an update notification',()=>{
  const a=coordinator({bootController:null});assert.equal(a.api.changed(worker()),false);assert.equal(a.api.status().available,false);
  assert.equal(a.api.changed(worker()),true);
});
test('no pending update performs no form safety scans, while an actual update checks the latest guard',()=>{
  let reads=0,safety={visible:true,idle:true,route:'dashboard'};
  const a=coordinator({getSafety:()=>{reads++;return safety;}});
  for(let index=0;index<100;index++)assert.equal(a.api.status().canReload,false);
  assert.equal(a.api.attempt(true),false);assert.equal(reads,0);
  a.api.changed(worker());assert(reads>0);safety={...safety,dirty:true};
  assert.equal(a.api.attempt(true),false);assert.equal(a.api.status().reason,'draft');assert.equal(a.reloads,0);
});
test('automatic reload rechecks current drafts and runs only once on a clean idle dashboard',()=>{
  const a=coordinator();a.api.changed(worker());assert.equal(a.api.status().canAutoReload,true);
  a.set({dirty:true});assert.equal(a.api.attempt(),false);assert.equal(a.api.attempt(true),false);assert.equal(a.reloads,0);
  a.set({dirty:false});assert.equal(a.api.attempt(),true);assert.equal(a.reloads,1);assert.equal(a.api.attempt(true),false);
  assert.deepEqual(a.stored,{key:'from-release:174',at:1000});
});
test('dialogs, editing, speech, camera, pending writes, packs and hidden pages block both refresh paths',()=>{
  for(const key of ['dirty','editing','dialog','busy','speech','camera','downloading','sessionUnsafe']){
    const a=coordinator();a.api.changed(worker());a.set({[key]:true});assert.equal(a.api.attempt(),false,key);assert.equal(a.api.attempt(true),false,key);
  }
  assert.equal(blocking({visible:false}),'hidden');
  const a=coordinator();a.api.changed(worker());a.set({visible:false});assert.equal(a.api.attempt(true),false);
});
test('a clean section may be refreshed explicitly while automatic refresh waits for the dashboard and idle state',()=>{
  const a=coordinator();a.api.changed(worker());a.set({route:'products'});assert.equal(a.api.attempt(),false);assert.equal(a.api.attempt(true),true);
  const b=coordinator();b.api.changed(worker());b.set({idle:false});assert.equal(b.api.attempt(),false);
});
test('the same release cannot enter an automatic reload loop across page boots',()=>{
  const stored={key:'from-release:174',at:0};
  const a=coordinator({readGuard:()=>stored,now:()=>24*60*60*1000});a.api.changed(worker());assert.equal(a.api.attempt(),false);assert.equal(a.api.status().canAutoReload,false);assert.equal(a.api.attempt(true),true);
  const b=coordinator({release:'175',readGuard:()=>stored});b.api.changed(worker());assert.equal(b.api.attempt(),true);
});
test('the deployed page can update after a device already completed the release 211 reload',()=>{
  const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
  const release=/<script\b[^>]*src="app-updates\.js[^\"]*"[^>]*data-release="([^\"]+)"/.exec(html)?.[1];
  assert(release,'the page must identify the running release for its update guard');
  const a=coordinator({release,readGuard:()=>({key:'from-release:211',at:0})});
  a.api.changed(worker());
  assert.equal(a.api.attempt(),true,'an earlier release must not suppress this release\'s safe automatic update');
  assert.equal(a.reloads,1);
});
test('unavailable loop-guard storage disables automatic refresh but preserves an explicit safe refresh',()=>{
  const a=coordinator({writeGuard:()=>false});a.api.changed(worker());assert.equal(a.api.attempt(),false);assert.equal(a.api.status().canAutoReload,false);assert.equal(a.api.attempt(true),true);
});
test('Later prevents delayed automatic reload; another actual controller can offer its own update',()=>{
  const a=coordinator();a.api.changed(worker());a.api.dismiss();assert.equal(a.api.attempt(),false);assert.equal(a.api.status().dismissed,true);
  a.api.reveal();assert.equal(a.api.status().dismissed,false);a.api.dismiss();a.api.changed(worker());assert.equal(a.api.status().dismissed,false);
});
test('update checks coalesce focus and online events and never run hidden or offline',async()=>{
  let visible=true,online=true,clock=0,calls=0,finish;
  const check=createChecker({visible:()=>visible,online:()=>online,now:()=>clock,registration:async()=>({update(){calls++;return new Promise(resolve=>finish=resolve);}})});
  const first=check();assert.equal(check(),first);assert.equal(check(true),first);await new Promise(setImmediate);
  assert.equal(calls,1);finish();assert.equal(await first,true);assert.equal(await check(),false);
  clock=10000;visible=false;assert.equal(await check(true),false);visible=true;online=false;assert.equal(await check(true),false);assert.equal(calls,1);
  online=true;const second=check();await new Promise(setImmediate);finish();assert.equal(await second,true);assert.equal(calls,2);
});
test('a registration or network failure is recoverable without throwing into the workspace',async()=>{
  let fail=true,clock=0;
  const check=createChecker({visible:()=>true,online:()=>true,now:()=>clock,registration:async()=>{if(fail)throw new Error('offline');return {update:async()=>{}};}});
  assert.equal(await check(),false);fail=false;clock=10000;assert.equal(await check(),true);
});
function drafts(){const root={isConnected:true,value:'saved',revision:{}},api=createDraftTracker({snapshot:item=>item.value,revision:item=>item.revision});return {root,api};}
test('typing, reverting and programmatic field changes are distinguished from focus alone',()=>{
  const {root,api}=drafts();api.begin(root);assert.equal(api.dirty(),false);
  root.value='draft';api.touch(root);assert.equal(api.dirty(),true);root.value='saved';assert.equal(api.dirty(),false);
  root.value='picker selection';assert.equal(api.dirty(),true);api.clean(root);assert.equal(api.dirty(),false);
});
test('uploads and changes held outside visible inputs remain dirty until a real save or discard',()=>{
  const {root,api}=drafts();api.begin(root);api.touch(root,true);assert.equal(api.dirty(),true);
  root.revision={archivedAnotherCategory:true};assert.equal(api.dirty(),true,'unrelated settings changes do not clear a draft');
  api.clean(root);assert.equal(api.dirty(),false);
  api.touch(root);assert.equal(api.dirty(),true,'an input event without a captured baseline is conservative');
});
test('failed submits and unrelated later writes cannot mark drafts saved',()=>{
  const {root,api}=drafts();api.begin(root);api.touch(root,true);api.submitted(root);api.settled(root);assert.equal(api.dirty(),true);
  root.revision={archivedAnotherCategory:true};api.settled(root);assert.equal(api.dirty(),true);
  api.submitted(root);root.revision={committedOwnSave:true};assert.equal(api.dirty(),true,'wait for the save activity to settle');api.settled(root);assert.equal(api.dirty(),false);
});
test('a write before submit is not mistaken for that submit succeeding; new edits cancel the pending acknowledgement',()=>{
  const {root,api}=drafts();api.begin(root);api.touch(root,true);root.revision={other:true};api.submitted(root);api.settled(root);assert.equal(api.dirty(),true);
  api.submitted(root);api.touch(root,true);root.revision={saved:true};api.settled(root);assert.equal(api.dirty(),true);
  root.isConnected=false;assert.equal(api.dirty(),false);
});
test('legacy opacity-hidden, offscreen and parent-hidden dialogs do not block updates forever',()=>{
  const viewport={top:0,left:0,right:400,bottom:800},rect={top:30,left:10,right:390,bottom:700};
  const el={getClientRects:()=>[rect],getBoundingClientRect:()=>rect,getAttribute:()=>null,css:{opacity:'1',display:'block',visibility:'visible'}};
  const style=node=>node.css;assert.equal(visibleElement(el,style,viewport),true);
  el.css.opacity='0';assert.equal(visibleElement(el,style,viewport),false);el.css.opacity='1';
  rect.left=401;rect.right=800;assert.equal(visibleElement(el,style,viewport),false);rect.left=10;rect.right=390;
  el.parentElement={getAttribute:()=>null,css:{opacity:'0'}};assert.equal(visibleElement(el,style,viewport),false);
  el.parentElement.css={opacity:'1'};el.parentElement.hidden=true;assert.equal(visibleElement(el,style,viewport),false);
});
function browserFixture(userAgent=""){
  const vm=require('node:vm'),fs=require('node:fs'),events=()=>({handlers:{},addEventListener(name,fn){(this.handlers[name]??=[]).push(fn);},emit(name,event={}){for(const fn of this.handlers[name]||[])fn(event);}});
  const ids=new Map(),timers=new Map();let timerID=0,reloads=0,registerArgs,scans=0,clock=Date.now();
  function node(tag){return Object.assign(events(),{tagName:tag.toUpperCase(),dataset:{},children:[],attrs:{},hidden:false,classList:{add(){}},style:{setProperty(){}},append(...children){this.children.push(...children);for(const child of children)if(child.id)ids.set(child.id,child);},setAttribute(name,value){this.attrs[name]=value;},getAttribute(name){return this.attrs[name]??null;},removeAttribute(name){delete this.attrs[name];},getClientRects(){return this.hidden?[]:[{}];},querySelector(){return null;},querySelectorAll(){return [];}});}
  const page=node('section');page.id='page-dashboard';const robot=node('div');ids.set('wfGreetingRobot',robot);
  const document=Object.assign(events(),{baseURI:'https://example.invalid/',currentScript:{src:'https://example.invalid/app-updates.js',dataset:{release:'174'}},documentElement:{lang:'ar'},body:node('body'),visibilityState:'visible',readyState:'complete',activeElement:null,createElement:node,getElementById:id=>ids.get(id)||null,querySelector:selector=>selector==='.page.active'?page:null,querySelectorAll:()=>{scans++;return [];}});
  const registration=Object.assign(events(),{updates:0,async update(){this.updates++;}});
  const sw=Object.assign(events(),{controller:Object.assign(events(),worker()),async register(...args){registerArgs=args;return registration;}});
  const context=Object.assign(events(),{document,navigator:{serviceWorker:sw,onLine:true,userAgent},S:{settings:{},invoices:[],payments:[]},location:{reload:()=>reloads++},getComputedStyle:()=>({visibility:'visible'}),sessionStorage:{getItem:()=>null,setItem(){}},MutationObserver:class{observe(){}},Date:class extends Date{static now(){return clock;}},URL,queueMicrotask,console,setTimeout:(fn,delay)=>{timers.set(++timerID,{fn,delay,interval:false});return timerID;},clearTimeout:id=>timers.delete(id),setInterval:(fn,delay)=>{timers.set(++timerID,{fn,delay,interval:true});return timerID;},clearInterval:id=>timers.delete(id)});
  context.window=context;vm.createContext(context);
  vm.runInContext('let wfPendingSettingsLogo; const DEFAULT_WOW_LOGO="default-logo"; function resetSettingsLogo(){wfPendingSettingsLogo=DEFAULT_WOW_LOGO;}',context);
  vm.runInContext(fs.readFileSync(require.resolve('../app-updates.js'),'utf8'),context);
  return {context,document,node,evaluate:source=>vm.runInContext(source,context),advance:milliseconds=>{clock+=milliseconds;},sw,registration,robot,page,ids,timers,get scans(){return scans;},get registerArgs(){return registerArgs;},get reloads(){return reloads;}};
}
test('browser integration registers the real worker without cache reuse or an extra initial update fetch',async()=>{
  const f=browserFixture();await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.equal(f.registerArgs[0],'sw.js');assert.equal(f.registerArgs[1].updateViaCache,'none');assert.equal(f.registration.updates,0);
  f.registration.installing={state:'installed',addEventListener(){}};f.registration.emit('updatefound');assert.equal(f.context.WFAppUpdates.status().available,false);
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');assert.equal(f.context.WFAppUpdates.status().available,true);assert.equal(f.reloads,0);
});
test('employee can reopen a dismissed preparing update, including a failed installation',async()=>{
  const f=browserFixture();await settleUpdate();
  f.context.WFAccountAccess={service:{getSnapshot:()=>({currentAccount:{role:'employee'}}),canResumeAfterReload:()=>true}};
  const worker=f.node('worker');worker.state='installing';f.registration.installing=worker;f.registration.emit('updatefound');
  const banner=f.ids.get('wfAppUpdate');
  assert.equal(banner.hidden,false);assert.equal(banner.dataset.state,'installing');
  const actions=banner.children[2],refresh=actions.children[0],later=actions.children[1];
  assert.equal(refresh.disabled,true);later.emit('click');assert.equal(banner.hidden,true);assert.equal(f.ids.has('wfAppUpdateReopen'),false);
  f.context.WFAppUpdates.reveal();assert.equal(banner.hidden,false);worker.state='redundant';worker.emit('statechange');
  assert.equal(banner.dataset.state,'blocked');assert.equal(refresh.disabled,false);
  later.emit('click');f.context.WFAppUpdates.reveal();assert.equal(banner.hidden,false);
  assert.equal(f.reloads,0);
});
test('the native installer and the centered web update never share the screen',async()=>{
  const f=browserFixture('Android MarkRobotAndroid/0.6.37');await settleUpdate();
  const worker=f.node('worker');worker.state='installing';
  f.registration.installing=worker;f.registration.emit('updatefound');
  const banner=f.ids.get('wfAppUpdate');
  assert.equal(banner.hidden,false);
  f.context.emit('wf-native-update-visibility',{detail:{open:true}});assert.equal(banner.hidden,true);
  f.sw.emit('message',{source:worker,data:{type:'wf-shell-precache',checked:3,total:4}});
  assert.equal(banner.hidden,true);
  f.context.emit('wf-native-update-visibility',{detail:{open:false}});assert.equal(banner.hidden,false);
  assert.equal(banner.children[1].children[2].value,3);
  f.document.hasFocus=()=>false;f.context.emit('blur');assert.equal(banner.hidden,true);
  f.document.hasFocus=()=>true;f.context.emit('focus');assert.equal(banner.hidden,false);
});
test('retry shows an indeterminate checking phase and preserves dismissal when installation starts',async()=>{
  const f=browserFixture();await settleUpdate();
  const failed=f.node('worker');failed.state='installing';
  f.registration.installing=failed;f.registration.emit('updatefound');
  failed.state='redundant';failed.emit('statechange');
  const banner=f.ids.get('wfAppUpdate'),[retry,later]=banner.children[2].children;
  let resolveCheck;f.registration.update=()=>new Promise(resolve=>{resolveCheck=resolve;});
  retry.emit('click');await settleUpdate();
  assert.equal(banner.dataset.phase,'checking');assert.equal(banner.children[1].children[2].hidden,false);
  assert.equal(banner.children[1].children[3].hidden,true);
  later.emit('click');assert.equal(banner.hidden,true);
  const next=f.node('worker');next.state='installing';f.registration.installing=next;f.registration.emit('updatefound');
  assert.equal(banner.dataset.phase,'installing');assert.equal(banner.hidden,true);
  resolveCheck();await settleUpdate();assert.equal(banner.hidden,true);assert.equal(f.reloads,0);
});
test('shell preparation reports only verified counters from the installing worker',async()=>{
  const f=browserFixture();await settleUpdate();const worker=f.node('worker');worker.state='installing';
  f.registration.installing=worker;f.registration.emit('updatefound');
  const banner=f.ids.get('wfAppUpdate'),meter=banner.children[1].children[2],label=banner.children[1].children[3];
  const progress=(source,checked,total)=>f.sw.emit('message',{source,data:{type:'wf-shell-precache',checked,total}});
  assert.equal(meter.hidden,false);assert.equal(label.hidden,true);assert.equal(banner.dataset.phase,'installing');progress({},1,4);assert.equal(label.hidden,true);
  progress(worker,2,4);assert.equal(meter.value,2);assert.equal(meter.max,4);assert.match(label.textContent,/2 \/ 4/);
  progress(worker,1,4);progress(worker,5,4);assert.equal(meter.value,2);
  worker.state='activating';worker.emit('statechange');assert.equal(meter.hidden,false);assert.equal(label.hidden,true);assert.equal(banner.dataset.phase,'activating');assert.equal(f.reloads,0);
});
for(const provider of ['local','cloud'])test('an update waits for a reload-safe '+provider+' session without signing out a memory-only account',async()=>{
  const f=browserFixture();await settleUpdate();
  let resumable=false;
  const service={canResumeAfterReload:()=>resumable};
  if(provider==='local')f.context.WFAccountAccess={service};else f.context.WFCloud=service;
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal(f.context.WFAppUpdates.status().reason,'session');
  assert.equal(f.context.WFAppUpdates.status().canAutoReload,false);
  assert.equal(f.context.WFAppUpdates.refresh(),false);assert.equal(f.reloads,0);
  resumable=true;
  assert.equal(f.context.WFAppUpdates.status().canReload,true);
  assert.equal(f.context.WFAppUpdates.refresh(),true);assert.equal(f.reloads,1);
});
test('unavailable session continuation storage holds an update instead of forcing a sign-out',async()=>{
  const f=browserFixture();await settleUpdate();
  f.context.WFCloud={canResumeAfterReload(){throw Error('storage unavailable');}};
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal(f.context.WFAppUpdates.refresh(),false);assert.equal(f.reloads,0);
  assert.equal(f.context.WFAppUpdates.status().reason,'session');
});
function settleUpdate(){return new Promise(setImmediate);}
test('ordinary typing and speech status do not scan dialog or header geometry without an update',async()=>{
  const f=browserFixture();await new Promise(setImmediate);const before=f.scans;
  const {target}=draftRoot(f,'page-add-company');
  f.document.emit('pointerdown',{target});
  for(let index=0;index<20;index++){f.document.emit('input',{target});f.context.emit('wf-robot-speaking');}
  assert.equal(f.scans,before);
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');assert(f.scans>before);
});
test('update clocks stop in hidden or suspended pages and resume once after a cached-page return',async()=>{
  const f=browserFixture();await new Promise(setImmediate);
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal([...f.timers.values()].filter(timer=>timer.interval).length,1);
  f.document.visibilityState='hidden';f.document.emit('visibilitychange');assert.equal(f.timers.size,0);
  f.context.emit('wf-robot-speaking');assert.equal(f.timers.size,0);
  f.document.visibilityState='visible';f.document.emit('visibilitychange');
  assert.equal([...f.timers.values()].filter(timer=>timer.interval).length,1);
  f.context.emit('pagehide',{persisted:true});assert.equal(f.timers.size,0);
  f.context.emit('focus');f.context.emit('wf-robot-speaking');assert.equal(f.timers.size,0);
  f.context.emit('pageshow',{persisted:true});
  assert.equal([...f.timers.values()].filter(timer=>timer.interval).length,1);
  assert.equal([...f.timers.values()].filter(timer=>timer.delay===60000).length,1);
  assert.equal(f.reloads,0);
});
test('browser integration defers real refresh through report loading and pack downloads',async()=>{
  const f=browserFixture();await Promise.resolve();await Promise.resolve();await Promise.resolve();
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  f.robot.dataset.voiceActive='true';assert.equal(f.context.WFAppUpdates.refresh(),false);assert.equal(f.reloads,0);
  f.robot.dataset.voiceActive='false';f.context.WFOfflineVoice={list:()=>[{locale:'ar'}],getStatus:()=>({state:'downloading'})};assert.equal(f.context.WFAppUpdates.refresh(),false);
  f.context.WFOfflineVoice.getStatus=()=>({state:'ready'});assert.equal(f.context.WFAppUpdates.refresh(),true);assert.equal(f.reloads,1);
});
test('an active shared Mark pack download blocks refresh after returning to the dashboard',async()=>{
  const f=browserFixture();await new Promise(setImmediate);
  f.context.WFReferenceVoice={list:()=>[{locale:'ar'},{locale:'en'}],getStatus:()=>({state:'downloading'})};
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal(f.context.WFAppUpdates.status().reason,'busy');assert.equal(f.context.WFAppUpdates.refresh(),false);
  assert.equal(f.reloads,0);f.context.WFReferenceVoice.getStatus=()=>({state:'ready'});
  assert.equal(f.context.WFAppUpdates.refresh(),true);assert.equal(f.reloads,1);
});
test('previously viewed saved product and company images do not prevent refreshing the dashboard',async()=>{
  const f=browserFixture();await new Promise(setImmediate);
  Object.assign(f.context.S,{prImgData:'data:saved',logoData:'data:saved',editPrId:'saved-product',editCoId:'saved-company',editInvId:'saved-invoice',invItems:[{saved:true}]});
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');assert.equal(f.context.WFAppUpdates.status().canReload,true);
  f.page.id='page-add-product';assert.equal(f.context.WFAppUpdates.status().canReload,false);
});
function draftRoot(f,id,fields=[]){
  const root=f.node('section');root.id=id;root.isConnected=true;root.querySelectorAll=()=>fields;f.ids.set(id,root);
  const target=f.node('button');target.closest=selector=>selector==='button'?target:root;target.matches=()=>false;
  return {root,target};
}
test('a pending lexical company-logo reset blocks refresh until reverted or saved',async()=>{
  const f=browserFixture();await new Promise(setImmediate);f.context.S.settings.logo='custom-company-logo';
  const {target}=draftRoot(f,'stab-company');target.setAttribute('onclick','resetSettingsLogo()');
  f.document.emit('pointerdown',{target});f.evaluate('resetSettingsLogo()');f.document.emit('click',{target});
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal(f.context.wfPendingSettingsLogo,undefined,'pending logo is lexical, not a window property');
  assert.equal(f.context.WFAppUpdates.status().reason,'draft');assert.equal(f.context.WFAppUpdates.refresh(),false);assert.equal(f.reloads,0);
  f.evaluate('wfPendingSettingsLogo=undefined');assert.equal(f.context.WFAppUpdates.status().canReload,true);
});
test('resetting an already-default company logo does not manufacture an unsaved draft',async()=>{
  for(const saved of ['default-logo',undefined]){
    const f=browserFixture();await new Promise(setImmediate);f.context.S.settings.logo=saved;
    const {target}=draftRoot(f,'stab-company');target.setAttribute('onclick','resetSettingsLogo()');
    f.document.emit('pointerdown',{target});f.evaluate('resetSettingsLogo()');f.document.emit('click',{target});
    f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');assert.equal(f.context.WFAppUpdates.status().canReload,true);
  }
});
test('only a cashbox commit acknowledgment clears its draft, and later edits block refresh again',async()=>{
  const f=browserFixture();await new Promise(setImmediate);
  const currency={name:'currency',value:'TRY'},type={name:'type',value:'receipt'},amount={name:'amount',value:''};
  const {target}=draftRoot(f,'page-cashboxes',[currency,type,amount]);
  f.document.emit('pointerdown',{target});currency.value='USD';type.value='expense';amount.value='15';f.document.emit('input',{target});f.document.emit('submit',{target});
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal(f.context.WFAppUpdates.refresh(),false,'pending or failed save has no commit acknowledgment');
  amount.value='';f.document.emit('wf-cashbox-entry-saved',{target});
  assert.equal(currency.value,'USD');assert.equal(type.value,'expense');assert.equal(f.context.WFAppUpdates.status().canReload,true,'retained selectors are no longer a dirty draft');
  amount.value='8';f.document.emit('input',{target});assert.equal(f.context.WFAppUpdates.refresh(),false);assert.equal(f.reloads,0);
});
test('cashbox module emits its acknowledgment after committed clearing, never after a failed write',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  function cashFixture(){
    const notices=[];let finish,fail;
    const field=value=>({value,options:[],add(option){this.options.push(option);if(!this.value)this.value=option.value;},replaceChildren(...options){this.options=options;this.value=options[0]?.value||'';},closest:()=>({hidden:false,dataset:{}})});
    const fields={currency:field('USD'),type:field('expense'),amount:field('15'),target:field('TRY'),received:field(''),note:field('draft')},button={disabled:false,dataset:{}},status={},output={},list={replaceChildren(){},append(){}};
    const form={elements:fields,querySelector:()=>button,dispatchEvent:event=>notices.push({type:event.type,bubbles:event.bubbles,amount:fields.amount.value,note:fields.note.value})};
    const box={querySelector:selector=>({'form':form,'[role=status]':status,'output':output,'ol':list})[selector],querySelectorAll:()=>[]};
    const page={querySelector:selector=>selector==='header'?{after(){}}:null,classList:{contains:()=>false}};
    const context={document:{documentElement:{lang:'ar'},getElementById:()=>null,querySelector:()=>page,querySelectorAll:()=>[],createElement:()=>box},MutationObserver:class{observe(){}},Option:class{constructor(label,value){this.textContent=label;this.value=value;}},CustomEvent:class{constructor(type,options){this.type=type;Object.assign(this,options);}},FormData:class{constructor(){return Object.entries(fields).map(([key,field])=>[key,field.value]);}},wfNewRecordId:()=> 'test',dbPut:()=>new Promise((resolve,reject)=>{finish=resolve;fail=reject;}),dbGetAllKeysRaw:async()=>[],dbGetAll:async()=>[],WOWStatementCore:{collectPayments:()=>({groups:new Map(),unattached:[]})},Intl,Date};
    vm.runInNewContext(fs.readFileSync(require.resolve('../cashboxes.mjs'),'utf8').replaceAll('export function ','function ')+'\nmount();',context);
    return {fields,notices,submit:()=>form.onsubmit({preventDefault(){}}),commit:()=>finish(),reject:()=>fail(new Error('write failed'))};
  }
  const success=cashFixture(),pending=success.submit();assert.deepEqual(success.notices,[]);assert.equal(success.fields.amount.value,'15');success.commit();await pending;
  assert.deepEqual(success.notices,[{type:'wf-cashbox-entry-saved',bubbles:true,amount:'',note:''}]);assert.equal(success.fields.currency.value,'USD');assert.equal(success.fields.type.value,'expense');
  const failure=cashFixture(),rejected=failure.submit();failure.reject();await rejected;assert.deepEqual(failure.notices,[]);assert.equal(failure.fields.amount.value,'15');assert.equal(failure.fields.note.value,'draft');
});
test('a replacement worker waits while the visible chat is open, including after returning from background',()=>{
  const a=coordinator();a.set({route:'chat',visible:false});a.api.changed(worker());assert.equal(a.api.attempt(),false);
  a.set({visible:true,idle:true});assert.equal(a.api.attempt(),false);assert.equal(a.reloads,0);
});

test('automatic updates in phone chat require a confirmed idle inbox and still recheck all live guards',()=>{
  const a=coordinator();a.set({route:'chat',preserveResumedDocument:true,waitForChatInbox:true});
  a.api.changed(worker());assert.equal(a.api.status().canReload,false);
  a.set({chatInboxIdle:true,waitForChatInbox:false});assert.equal(a.api.status().canAutoReload,true);
  for(const key of ['dirty','editing','dialog','busy','speech','camera','downloading','sessionUnsafe']){
    a.set({[key]:true});assert.equal(a.api.attempt(),false,key);assert.equal(a.api.attempt(true),false,key);a.set({[key]:false});
  }
  a.set({chatInboxIdle:false,waitForChatInbox:true});assert.equal(a.api.attempt(),false);
  a.set({chatInboxIdle:true,waitForChatInbox:false});assert.equal(a.api.attempt(),true);assert.equal(a.reloads,1);
});

test('standalone chat checks at the phone cadence and requires approval once the inbox is safe',async()=>{
  const f=browserFixture();f.evaluate('Date.now=()=>1e13');f.context.WFMarkChatApp=true;f.page.id='page-chat';
  let inbox=false,resumable=false;
  f.context.WFModules={canAutoUpdateChatInbox:()=>inbox};
  f.context.WFCloud={canResumeAfterReload:()=>resumable};
  await settleUpdate();
  assert.equal([...f.timers.values()].filter(timer=>timer.delay===CHAT_INTERVAL).length,1);
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  const banner=f.ids.get('wfAppUpdate');assert.equal(banner.hidden,true);assert.equal(f.context.WFAppUpdates.refresh(),false);
  inbox=true;
  const tick=[...f.timers.values()].find(timer=>timer.interval).fn;
  tick();assert.equal(banner.hidden,true);assert.equal(f.context.WFAppUpdates.status().reason,'session');
  resumable=true;tick();
  assert.equal(banner.hidden,false);
  assert.equal(f.context.WFAppUpdates.status().canAutoReload,false);
  inbox=false;assert.equal(f.context.WFAppUpdates.refresh(),false);
  assert.equal(f.reloads,0,'an incoming call or open thread blocks even a manual request');
  inbox=true;tick();assert.equal(f.context.WFAppUpdates.refresh(),true);assert.equal(f.reloads,1);
});

test('Android checks coalesce with foreground and reconnect while native editing remains protected',async()=>{
  const f=browserFixture('Android MarkRobotAndroid/0.6.39');f.evaluate('Date.now=()=>1e13');f.page.id='page-chat';
  f.context.WFModules={canAutoUpdateChatInbox:()=>true};f.context.WFCloud={canResumeAfterReload:()=>true};
  let nativeInbox=true;
  const query=f.document.querySelector;
  f.document.querySelector=selector=>selector==='#page-chat .wf-chat[data-native-chat-presented]'?(nativeInbox?f.node('section'):null):query(selector);
  await settleUpdate();
  f.context.emit('focus');f.context.emit('online');await settleUpdate();
  assert.equal(await f.context.WFAppUpdates.check(),false);assert.equal(f.registration.updates,1);
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal(f.context.WFAppUpdates.status().canReload,false);
  nativeInbox=false;f.context.emit('wf-native-update-visibility',{detail:{open:true}});
  assert.equal(f.context.WFAppUpdates.status().canAutoReload,false);
  f.context.emit('wf-native-update-visibility',{detail:{open:false}});
  assert.equal(f.context.WFAppUpdates.status().canAutoReload,true);
  f.document.visibilityState='hidden';f.document.emit('visibilitychange');assert.equal(await f.context.WFAppUpdates.check(),false);
  f.document.visibilityState='visible';f.advance(10000);
  f.context.navigator.onLine=false;f.document.emit('visibilitychange');await settleUpdate();assert.equal(f.registration.updates,1);
  f.context.navigator.onLine=true;f.context.emit('online');f.context.emit('focus');await settleUpdate();assert.equal(f.registration.updates,2);
  assert.equal(f.reloads,0);
});

test('an Android task opening on the dashboard keeps its live document when a new update becomes ready',async()=>{
  const f=browserFixture('Android MarkRobotAndroid/0.6.36');
  f.evaluate('Date.now=()=>1e13');await settleUpdate();
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal(f.context.WFAppUpdates.status().canAutoReload,false);
  assert.equal(f.context.WFAppUpdates.status().canReload,true);
  assert.ok(f.context.WFAppUpdates.refresh());
  assert.equal(f.reloads,1);
});

test('a browser document restored from the back-forward cache keeps a pending update manual',async()=>{
  const f=browserFixture();f.evaluate('Date.now=()=>1e13');await settleUpdate();
  f.context.emit('pagehide',{persisted:true});
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  f.context.emit('pageshow',{persisted:true});
  assert.equal(f.context.WFAppUpdates.status().canAutoReload,false);
  assert.equal(f.context.WFAppUpdates.status().canReload,true);
  assert.equal(f.reloads,0);
});

test('returning to an idle Android dashboard retains its document when a replacement worker activates',async()=>{
  const f=browserFixture('Android MarkRobotAndroid/0.6');
  f.evaluate('Date.now=()=>1e13');await settleUpdate();
  f.document.visibilityState='hidden';f.document.emit('visibilitychange');
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  f.document.visibilityState='visible';f.document.emit('visibilitychange');f.context.emit('focus');
  assert.equal(f.context.WFAppUpdates.status().available,true);
  assert.equal(f.context.WFAppUpdates.status().canAutoReload,false);
  assert.equal([...f.timers.values()].some(timer=>timer.delay===750),false);
  assert.equal(f.reloads,0);assert.ok(f.context.WFAppUpdates.refresh());assert.equal(f.reloads,1);
});

test('employee builds 33 through 35 open the signed new Android update only on explicit download',async()=>{
  for(const version of ['0.6.27','0.6.28','0.6.29','0.6.30','0.6.31']){
    const f=browserFixture('Android MarkRobotAndroid/'+version);await settleUpdate();
    f.document.documentElement.dataset={wfAccountState:'ready'};f.page.id='page-manufacturing';
    f.context.WFAccountAccess={service:{getSnapshot:()=>({currentAccount:{role:'employee',status:'active'}})}};
    let target='';f.context.location.assign=url=>{target=url;};f.context.emit('resize');
    const banner=f.ids.get('wfAppUpdate'),download=banner.children[2].children[0],current=['0.6.30','0.6.31'].includes(version);
    assert.equal(banner.hidden,current);assert.equal(target,'');
    if(!current)assert.match(download.textContent,/0\.6\.31/);
    download.emit('click');assert.equal(target,current?'':'https://wowmobilya.github.io/Mark-Robot/android-updates/releases/mark-robot-37.apk');
  }
});
test('explicit refresh returns once to the visible authorized section and settings tab only',async()=>{
 for(const route of ['cad','settings','products']){
  const f=browserFixture();await settleUpdate();
  const {context,document}=f,access={id:'a',allowed:true};
  context.history={state:{page:'dashboard'},replaceState(state){this.state=state;}};
  context.location.hash='#dashboard';f.page.id='page-'+route;f.ids.set(f.page.id,f.page);
  context.WFAccountAccess={canRoute:()=>access.allowed,service:{getSnapshot:()=>({currentAccount:{id:access.id},workspaceId:'w'})}};
  const button=f.node('button');button.id='wf-settings-tab-about';let clicks=0;
  button.closest=()=>null;button.click=()=>{clicks++;};
  const old=document.querySelector;document.querySelector=s=>s==='#page-settings .tab-btn.active'?button:old(s);
  const all=document.querySelectorAll;document.querySelectorAll=s=>s==='#page-settings .tab-btn'?[button]:all(s);
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  assert.equal(context.WFAppUpdates.refresh(),true);
  const stored=context.history.state.wfManualUpdateView;
  assert.equal(stored.route,route);assert.equal(stored.tab,route==='settings'?'about':'');
  const resumed=context.WFAppUpdates.takeReturnView();assert.equal(resumed.route,route);
  context.WFAppUpdates.restoreSettings(resumed.tab);assert.equal(clicks,route==='settings'?1:0);
  assert.equal(context.WFAppUpdates.takeReturnView(),null);
  context.history.state.wfManualUpdateView=stored;access.allowed=false;
  assert.equal(context.WFAppUpdates.takeReturnView().route,'dashboard');
  context.history.state.wfManualUpdateView=stored;access.allowed=true;access.id='b';
  assert.equal(context.WFAppUpdates.takeReturnView().route,'dashboard');
  context.history.state.wfManualUpdateView=stored;context.location.hash='#files';
  assert.equal(context.WFAppUpdates.takeReturnView(),null);
 }
});

async function pendingCoverFixture(){
  const f=browserFixture(),frames=[],writes=[];
  let visible=false,cancellations=0,account='a';
  f.context.WFStartupCover={show(){visible=true;},cancelUpdate(){visible=false;cancellations++;}};
  f.context.WFAccountAccess={canRoute:()=>true,service:{getSnapshot:()=>({workspaceId:'w',currentAccount:{id:account}})}};
  f.context.history={state:{},replaceState(state){this.state=state;}};
  f.context.requestAnimationFrame=fn=>frames.push(fn);
  f.context.sessionStorage.setItem=(key,value)=>writes.push([key,value]);
  await settleUpdate();
  f.sw.controller={state:'activated',addEventListener(){}};f.sw.emit('controllerchange');
  return {...f,get reloadCount(){return f.reloads;},get visible(){return visible;},get cancellations(){return cancellations;},
    writes,switchAccount(){account='b';},paint(){while(frames.length)frames.shift()();}};
}
test('a cover in flight rechecks the workspace and safely releases an interrupted update for retry',async()=>{
  for(const interrupt of ['draft','navigation','account','background','native-dialog']){
    const f=await pendingCoverFixture(),api=f.context.WFAppUpdates;
    f.page.id='page-cad';f.ids.set(f.page.id,f.page);
    assert.equal(api.refresh(),true);assert.equal(api.refresh(),false);
    const fallback=[...f.timers.values()].find(t=>t.delay===160).fn;
    let reset=()=>{};
    if(interrupt==='draft')reset=api.registerGuard('cad',()=>true);
    if(interrupt==='navigation'){f.page.id='page-products';f.ids.set(f.page.id,f.page);}
    if(interrupt==='account')f.switchAccount();
    if(interrupt==='background'){
      f.document.visibilityState='hidden';f.document.emit('visibilitychange');
      f.document.visibilityState='visible';f.document.emit('visibilitychange');
    }
    if(interrupt==='native-dialog'){
      f.context.emit('wf-native-update-visibility',{detail:{open:true}});
      reset=()=>f.context.emit('wf-native-update-visibility',{detail:{open:false}});
    }
    f.paint();fallback();
    assert.equal(f.reloadCount,0,interrupt);assert.equal(f.cancellations,1,interrupt);
    assert.equal(f.visible,false,interrupt);assert.equal(f.writes.length,0,interrupt);
    assert.equal(f.context.history.state.wfManualUpdateView,undefined);
    reset();assert.equal(api.refresh(),true);const retry=[...f.timers.values()].find(t=>t.delay===160).fn;
    retry();f.paint();fallback();assert.equal(f.reloadCount,1);assert.equal(f.writes.length,1);
  }
});
test('activity during an automatic update cover keeps the dashboard open without consuming the reload guard',async()=>{
  const f=await pendingCoverFixture();f.advance(3000);
  const tick=[...f.timers.values()].find(t=>t.interval&&t.delay===1000);
  tick.fn();[...f.timers.values()].find(t=>t.delay===750).fn();
  assert.equal(f.visible,true);
  f.document.emit('pointerdown',{target:f.page});
  f.paint();assert.equal(f.reloadCount,0);assert.equal(f.visible,false);assert.deepEqual(f.writes,[]);
});

test('a cancelled WebView reload returns to the current page and can be retried manually',async()=>{
  const f=await pendingCoverFixture(),api=f.context.WFAppUpdates;
  f.page.id='page-cad';f.ids.set(f.page.id,f.page);
  assert.equal(api.refresh(),true);f.paint();
  assert.equal(f.reloadCount,1);assert.equal(f.visible,true);
  const timer=[...f.timers.values()].find(t=>t.delay===2500);
  timer.fn();
  assert.equal(f.visible,false);assert.equal(api.status().canReload,true);
  assert.equal(api.status().canAutoReload,false);assert.equal(f.context.history.state.wfManualUpdateView,undefined);
  api.reveal();assert.equal(api.refresh(),true);f.paint();
  assert.equal(f.reloadCount,2);
});

test('update progress coalesces busy frames without delaying endpoints, retries or activation',async()=>{
  const f=browserFixture();await settleUpdate();
  const frames=new Map();let seq=0;
  f.context.requestAnimationFrame=cb=>{frames.set(++seq,cb);return seq;};
  f.context.cancelAnimationFrame=id=>frames.delete(id);
  function start(){
    const worker=f.node('worker');worker.state='installing';
    f.registration.installing=worker;f.registration.emit('updatefound');
    return worker;
  }
  const first=start(),banner=f.ids.get('wfAppUpdate'),meter=banner.children[1].children[2];
  const count=(source,checked)=>f.sw.emit('message',{source,data:{type:'wf-shell-precache',checked,total:500}});
  count(first,1);assert.equal(meter.value,1);
  for(let n=2;n<=450;n++)count(first,n);
  assert.equal(frames.size,1);assert.equal(meter.value,1);
  const [id,draw]=[...frames][0];frames.delete(id);draw();assert.equal(meter.value,450);
  count(first,451);assert.equal(frames.size,1);
  const retry=start();assert.equal(frames.size,0);
  count(first,500);count(retry,5);assert.equal(meter.value,5);
  count(retry,6);count(retry,500);assert.equal(meter.value,500);assert.equal(frames.size,0);
  retry.state='activating';retry.emit('statechange');
  assert.equal(banner.dataset.phase,'activating');assert.equal(f.reloads,0);
});
