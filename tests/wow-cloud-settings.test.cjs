'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const createUI=require('../modules/platform/cloud/wow-cloud-settings.js');
const createAccountsUI=require('../accounts-settings.js'),policy=require('../accounts-policy.js');
function fixture({mode='local',accounts=false}={}){
  const pending=[],calls=[],observers=[],subscribers=new Set();let doc,fail;
  class Event{constructor(type,options={}){this.type=type;Object.assign(this,options);}preventDefault(){}}
  class Element{
    constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.parentElement=null;this.dataset={};this.attrs={};this.listeners={};this.style={};this._text='';this._classes=new Set();this.value='';this.disabled=false;this.hidden=false;this.required=false;this.customValidity='';this.classList={contains:key=>this._classes.has(key),add:(...keys)=>keys.forEach(key=>this._classes.add(key)),toggle:(key,on)=>{on?this._classes.add(key):this._classes.delete(key);}};}
    set className(value){this._classes=new Set(value.split(/\s+/).filter(Boolean));}get className(){return [...this._classes].join(' ');}
    set textContent(value){this._text=String(value);this.children=[];}get textContent(){return this._text+this.children.map(child=>child.textContent).join('');}
    get firstElementChild(){return this.children[0]||null;}
    append(...nodes){for(const node of nodes){node.remove();node.parentElement=this;this.children.push(node);}}
    prepend(node){node.remove();node.parentElement=this;this.children.unshift(node);}
    replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes);}
    remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(node=>node!==this);this.parentElement=null;}
    setAttribute(key,value){this.attrs[key]=String(value);}getAttribute(key){if(key.startsWith('data-'))return this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]??null;return this.attrs[key]??null;}
    matches(selector){return selector.split(',').some(part=>{part=part.trim();return part[0]==='.'?this._classes.has(part.slice(1)):part[0]==='#'?this.id===part.slice(1):part[0]==='['?this.getAttribute(part.slice(1,-1))!=null:this.tagName===part.toUpperCase();});}
    querySelectorAll(selector){return this.children.flatMap(child=>[...(child.matches(selector)?[child]:[]),...child.querySelectorAll(selector)]);}querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
    addEventListener(type,callback){(this.listeners[type]??=[]).push(callback);}dispatchEvent(event){event.target??=this;for(const callback of this.listeners[event.type]||[]){const result=callback(event);if(result?.then)pending.push(result);}}
    click(){if(!this.disabled){const tab=this.getAttribute('onclick')?.match(/^switchTab\('([^']+)'\)$/);if(tab)root.switchTab(tab[1]);this.dispatchEvent(new Event('click'));}}focus(){doc.activeElement=this;}select(){}setCustomValidity(value){this.customValidity=value;}
    reportValidity(){if(this.tagName==='FORM')return this.querySelectorAll('input').every(input=>input.reportValidity());return this.disabled||!this.customValidity&&(!this.required||!!this.value)&&(!this.minLength||this.value.length>=this.minLength);}
  }
  doc=new Element('document');doc.documentElement=new Element('html');doc.documentElement.lang='en';doc.append(doc.documentElement);doc.createElement=tag=>new Element(tag);doc.getElementById=id=>doc.querySelector('#'+id);
  const page=new Element('section');page.id='page-settings';page.className='active';doc.documentElement.append(page);
  const workspace=new Element();workspace.className='wf-settings-workspace';page.append(workspace);const tabs=new Element();tabs.className='tabs';const content=new Element();content.className='wf-settings-content';workspace.append(tabs,content);
  const root=new Element('window');root.document=doc;root.CustomEvent=Event;root.MutationObserver=class{constructor(fn){observers.push(fn);}observe(){}};root.switchTab=()=>{};root.showPage=()=>{};root.location={href:mode==='remote'?'https://wow.example/?wf-cloud=owner&workspace=space-1#settings':'https://wow.example/#settings'};root.navigator={clipboard:{writeText:async value=>calls.push({copy:value})}};
  let state={configured:true,revision:1,accounts:[],audit:[],mode,authenticated:false,workspaceId:null,currentAccount:null,connection:'idle',role:null};
  const publish=()=>{for(const subscriber of subscribers)subscriber(structuredClone(state));};
  const client={getSnapshot:()=>structuredClone(state),subscribe:fn=>{subscribers.add(fn);return()=>subscribers.delete(fn);},isConfigured:()=>true,isRemote:()=>mode==='remote',isLinkedOwner:()=>mode==='local'&&!!state.workspaceId,getConfig:()=>({dashboardUrl:'https://supabase.com/dashboard/project/example'}),entryUrl:()=>`https://wow.example/?wf-cloud=employee&workspace=${state.workspaceId}#dashboard`,
    async signIn(input){calls.push({action:'signIn',input:structuredClone(input)});if(fail)throw fail;const account={id:'owner',name:'Owner',username:'owner',role:'owner',status:'active',sessionVersion:1,permissions:policy.presets('owner')};state={...state,authenticated:true,workspaceId:'space-1',currentAccount:account,accounts:[account],role:'owner',connection:'online'};publish();},
    async enrollOwner(input){calls.push({action:'enrollOwner',input:structuredClone(input)});return this.signIn(input);},async refresh(){return state;},async signOut(){state={...state,authenticated:false,currentAccount:null};publish();}};
  root.WFCloudClient={getClient:()=>client,isRemoteMode:()=>mode==='remote'};root.WFAppUpdates={registerGuard(){}};root.wfInitializeCloudSync=async()=>{calls.push({action:'initializeSync'});};
  root.WFAccountPolicy=policy;root.WFAccountAccess={ready:Promise.resolve(),service:client};
  const api=createUI(root);if(accounts)createAccountsUI(root);doc.dispatchEvent(new Event('DOMContentLoaded'));root.switchTab('cloud');
  const settle=async()=>{for(let i=0;i<6;i++){await Promise.resolve();if(pending.length)await Promise.all(pending.splice(0));}};
  const input=(key,value)=>{const field=doc.getElementById('wfCloud-'+key);assert(field,key);field.value=value;field.dispatchEvent(new Event('input'));return field;};
  return {root,doc,api,calls,client,settle,input,setState:patch=>{Object.assign(state,patch);publish();},panel:doc.getElementById('stab-cloud'),fail:value=>{fail=value;},button:caption=>doc.getElementById('stab-cloud').querySelectorAll('button').find(button=>button.textContent===caption),language:value=>{doc.documentElement.lang=value;for(const observe of observers)observe();}};
}

test('cloud sign-in uses shared settings actions, clears secrets, and does not leave a dirty hidden form',async()=>{
  const h=fixture();h.input('username','owner');const password=h.input('password','Owner password 2026');
  const actions=h.api.getSettingsActions();assert.equal(actions.canSave,true);actions.save.click();await h.settle();
  assert.equal(h.calls[0].action,'signIn');assert.equal(password.value,'');assert.equal(h.api.getSettingsActions(),null);
  assert.equal(h.api.hasUnsavedChanges(),false);assert(h.calls.some(call=>call.action==='initializeSync'));
});

test('owner enrollment submits explicit setup proof and clears it after failure',async()=>{
  const h=fixture();h.button('Set up Mark Robot owner').click();h.input('setupToken','private-proof');h.input('name','Owner');h.input('username','owner');h.input('password','Owner password 2026');h.input('confirmPassword','Owner password 2026');
  h.fail(Object.assign(Error('NETWORK'),{code:'NETWORK'}));h.api.getSettingsActions().save.click();await h.settle();
  assert.equal(h.calls[0].input.setupToken,'private-proof');assert.equal(h.doc.getElementById('wfCloud-setupToken').value,'');
  assert(h.panel.textContent.includes('Could not reach Mark Robot'));assert(!h.panel.textContent.includes('Account verified'));
});

test('a locally linked owner keeps the explicit same-tab remote account administration link',async()=>{
  const h=fixture();await h.client.signIn({});await h.settle();const link=h.panel.querySelectorAll('a').find(link=>link.textContent==='Manage cloud accounts');assert(link);
  const url=new URL(link.href);assert.equal(url.searchParams.get('wf-cloud'),'employee');assert.equal(url.searchParams.get('wf-accounts'),'cloud');assert.equal(url.searchParams.get('workspace'),'space-1');assert.equal(link.target,undefined);
  const deviceLink=h.panel.querySelectorAll('a').find(link=>link.textContent==='Add another device');
  const deviceUrl=new URL(deviceLink.href);assert.equal(deviceUrl.searchParams.get('wf-device'),'add');assert.equal(deviceUrl.searchParams.get('workspace'),'space-1');
});

test('a remote owner opens the existing accounts editor without entering the employee route',async()=>{
  const h=fixture({mode:'remote',accounts:true});await h.client.signIn({});await h.settle();const location=h.root.location.href;
  const action=h.panel.querySelectorAll('button,a').find(node=>node.textContent==='Manage cloud accounts');assert(action);action.click();await h.settle();
  const accounts=h.doc.getElementById('stab-accounts');assert.equal(accounts.style.display,'block');assert(accounts.textContent.includes('Owner'));
  assert.equal(h.panel.style.display,'none');assert.equal(h.root.location.href,location);assert.equal(h.client.getSnapshot().authenticated,true);assert.equal(h.client.getSnapshot().currentAccount.id,'owner');
});

test('a remote owner can open the device account form from company settings',async()=>{
  const h=fixture({mode:'remote',accounts:true});await h.client.signIn({});await h.settle();
  h.button('Add another device').click();await h.settle();
  assert(h.doc.getElementById('wfAccountEditor'));assert.equal(h.root.WFAccounts.getSettingsActions().save.textContent,'Create device account');
  assert.equal(h.client.getSnapshot().currentAccount.id,'owner');
});

test('returning to local device accounts explicitly opts out of automatic owner continuation',async()=>{
  const h=fixture({mode:'remote'});await h.client.signIn({});await h.settle();
  const local=h.panel.querySelectorAll('a').find(anchor=>anchor.textContent==='Return to device workspace');assert(local);
  const url=new URL(local.href);assert.equal(url.searchParams.get('wf-cloud'),'local');assert.equal(url.searchParams.has('workspace'),false);assert.equal(url.searchParams.has('wf-accounts'),false);
});

test('changing settings language preserves entered credentials until submission',()=>{
  const h=fixture();h.input('username','owner');const password=h.input('password','Owner password 2026');
  const titles={ar:'الشركة والمزامنة',tr:'Şirket ve eşitleme',fr:'Société et synchronisation',ru:'Компания и синхронизация',en:'Company and sync'};
  for(const lang of ['ar','tr','fr','ru','en']){h.language(lang);assert.equal(password.value,'Owner password 2026');assert(h.api.getSettingsActions());assert.equal(h.panel.querySelector('h2').textContent,titles[lang]);}
  h.root.switchTab('company');assert.equal(password.value,'');
});

test('sync engine failures remain visible even when the account is connected',async()=>{
  const h=fixture();await h.client.signIn({});let status={linked:true,connection:'error',lastError:'MEDIA_TOO_LARGE',pendingCount:2};
  h.root.WFCloudSyncEngine={getSnapshot:()=>status,subscribe:()=>()=>{}};
  h.root.dispatchEvent(new h.root.CustomEvent('wf-cloud-sync-change'));await h.settle();
  const connection=h.panel.querySelectorAll('.wf-cloud-metric')[0];
  assert.equal(connection.querySelector('strong').textContent,'Sync needs attention');
  assert(h.panel.textContent.includes('8 MiB'));assert(h.panel.textContent.includes('MEDIA_TOO_LARGE'));
  assert(!h.panel.textContent.includes('Connected and verified'));
  status={...status,connection:'idle',lastError:null,pendingCount:0};h.api.refresh();await h.settle();
  assert.equal(connection.querySelector('strong').textContent,'Connected and verified');
  assert(!h.panel.textContent.includes('MEDIA_TOO_LARGE'));
});

test('sync errors describe atomic save limits and unsupported media in all app languages',()=>{
  const h=fixture();
  assert.match(h.api.describeError({code:'SYNC_BATCH_TOO_LARGE'}),/100.*Nothing from this save/i);
  assert.match(h.api.describeError({code:'MEDIA_TOO_LARGE'}),/8 MiB/);
  assert.match(h.api.describeError({code:'UNSUPPORTED_SYNC_VALUE'}),/nested|embedded/i);
  for(const lang of ['ar','tr','fr','ru','en']){h.language(lang);assert(h.api.describeError({code:'SYNC_BATCH_TOO_LARGE'}).includes('100'));assert(h.api.describeError({code:'MEDIA_TOO_LARGE'}).includes('8 MiB'));}
});

test('conflict records identify affected rows and require an explicit inline confirmation',async()=>{
  const h=fixture();await h.client.signIn({});let resolved=false;
  h.root.WFCloudSyncEngine={getSnapshot:()=>({linked:true,conflictCount:resolved?0:1,pendingCount:1}),subscribe:()=>()=>{},
    listConflicts:async()=>resolved?[]:[{id:'batch:a',batchId:'a',reason:'CONFLICT',conflicts:[{store:'invoices',id:'invoice-7'}]}],
    exportConflict:async()=>({batches:[]}),resolveConflict:async(batchId,options)=>{h.calls.push({action:'resolve',batchId,options});resolved=true;},syncNow:async()=>{}};
  h.root.dispatchEvent(new h.root.CustomEvent('wf-cloud-sync-change'));await h.settle();
  assert(h.panel.textContent.includes('invoice-7'));assert(h.button('Export local changes to review'));
  h.button('Use cloud version').click();await h.settle();assert(!h.calls.some(call=>call.action==='resolve'));
  assert(h.panel.textContent.includes('dependent operations'));
  h.button('Confirm this choice').click();await h.settle();
  assert.deepEqual(h.calls.find(call=>call.action==='resolve'),{action:'resolve',batchId:'a',options:{strategy:'server'}});
});

function observedDevice(navigator){
  const h=fixture({mode:'remote'}),requests=[];
  Object.assign(h.root.navigator,navigator);
  Object.assign(h.root,{screen:{width:390,height:844},innerWidth:390,innerHeight:714,devicePixelRatio:3});
  h.client.request=async(action,report,options)=>{options.assertAuthorized();requests.push({action,report});};
  h.setState({authenticated:true,userId:'user-test',workspaceId:'workspace-test',authGeneration:1});
  return {...h,requests};
}
test('device observation uses explicit Android model and product versions and releases only permitted hints',async()=>{
  let requested;
  const h=observedDevice({userAgent:'Mozilla/5.0 (Linux; Android 10; K) Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.0.0',
    userAgentData:{platform:'Android',mobile:true,async getHighEntropyValues(fields){requested=fields;return {model:'SM-S928B',
      platformVersion:'15.0.0',fullVersionList:[{brand:'Chromium',version:'131.0.0.0'},{brand:'Microsoft Edge',version:'131.0.22.4'}]};}}});
  await h.settle();
  assert.deepEqual(requested,['platformVersion','fullVersionList','model']);
  assert.equal(h.requests.length,1);
  const {userAgent,...report}=h.requests[0].report;
  assert.deepEqual(report,{formFactor:'phone',platformName:'Android',platformVersion:'15.0.0',browserName:'Edge',
    browserVersion:'131.0.22.4',model:'SM-S928B',screenWidth:390,screenHeight:844,viewportWidth:390,viewportHeight:714,pixelRatio:3});
  h.api.refresh();await h.settle();assert.equal(h.requests.length,1);
});
test('iOS Safari preserves real versions, omits frozen OS, and never infers a model from a screen',async()=>{
  for(const [ua,platform,expected] of [
    ['(iPhone; CPU iPhone OS 17_4 like Mac OS X) Version/17.4 Mobile/15E148 Safari/604.1','iPhone',['phone','iOS','17.4','17.4']],
    ['(iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/26.1 Mobile/15E148 Safari/604.1','iPhone',['phone','iOS',null,'26.1']],
    ['(Macintosh; Intel Mac OS X 10_15_7) Version/18.4 Safari/605.1.15','MacIntel',['tablet','iPadOS',null,'18.4']]
  ]){
    const h=observedDevice({userAgent:'Mozilla/5.0 '+ua,platform,maxTouchPoints:5});
    await h.settle();const r=h.requests[0].report;
    assert.deepEqual([r.formFactor,r.platformName,r.platformVersion,r.browserVersion],expected);
    assert.equal(r.browserName,'Safari');assert.equal(r.model,null);
  }
});
test('denied or stale UA hints preserve a coarse report only in its original session',async()=>{
  const basic=observedDevice({userAgent:'Mozilla/5.0 (Linux; Android 10; K) Chrome/130.0.0.0 Mobile Safari/537.36',
    userAgentData:{platform:'Android',getHighEntropyValues:()=>Promise.reject(Error('denied'))}});
  await basic.settle();
  assert.equal(basic.requests[0].report.model,null);assert.equal(basic.requests[0].report.platformVersion,null);
  assert.equal(basic.requests[0].report.browserVersion,'130');
  let finish;
  const stale=observedDevice({userAgent:'Windows NT 10.0 Chrome/130.0.0.0 Edg/130.0.0.0',
    userAgentData:{platform:'Windows',getHighEntropyValues:()=>new Promise(resolve=>{finish=resolve;})}});
  stale.setState({authenticated:false,authGeneration:2});finish({platformVersion:'15.0.0'});
  await stale.settle();assert.equal(stale.requests.length,0);
});
test('resizing coalesces orientation changes and stores the most recent geometry once',async(t)=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1730000000000});
  const h=observedDevice({userAgent:'Firefox/137.0'});
  await h.settle();assert.equal(h.requests.length,1);
  Object.assign(h.root,{screen:{width:844,height:390},innerWidth:844,innerHeight:309});
  h.root.dispatchEvent(new h.root.CustomEvent('resize'));
  t.mock.timers.tick(950);await h.settle();assert.equal(h.requests.length,1);
  h.root.innerHeight=320;h.root.dispatchEvent(new h.root.CustomEvent('resize'));
  t.mock.timers.tick(950);await h.settle();
  t.mock.timers.tick(300000);await h.settle();assert.equal(h.requests.length,2);
  assert.equal(h.requests[1].report.viewportHeight,320);assert.equal(h.requests[1].report.screenWidth,844);
  h.root.dispatchEvent(new h.root.CustomEvent('resize'));t.mock.timers.tick(3600);await h.settle();assert.equal(h.requests.length,2);
});

test('transient observation failure retries once after backoff and cancels when the workspace locks',async(t)=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1730000000000});
  const h=observedDevice({userAgent:'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0 Edg/130.0.0.0',
    userAgentData:{platform:'Windows',async getHighEntropyValues(){return {platformVersion:'15.0.0'};}}});
  let attempts=0;h.client.request=async(action,report)=>{attempts++;assert.equal(report.platformVersion,'11+');if(attempts===1)throw Error('offline');};
  await h.settle();assert.equal(attempts,1);
  h.api.refresh();await h.settle();assert.equal(attempts,1);
  t.mock.timers.tick(60000);await h.settle();assert.equal(attempts,2);
  h.root.document.documentElement.dataset.wfAccountState='locked';
  h.root.dispatchEvent(new h.root.CustomEvent('wf-account-access-change'));h.api.refresh();
  t.mock.timers.tick(3600000);await h.settle();assert.equal(attempts,2);
});
