'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path'),policy=require('../accounts-policy.js');
const source=name=>fs.readFileSync(path.join(__dirname,'../modules',name),'utf8');

async function prepare({app,chat=false,mode='remote',linkedOwner=false,allowed=true,hidden=false,stopAfter=Infinity,advance=false}={}){
  const calls=[],events={},tasks=new Set();
  const account={id:'fixture',role:'owner',status:'active',sessionVersion:1};
  const state={authenticated:true,mode,linkedOwner,workspaceId:'workspace',userId:account.id,
    currentAccount:account,authGeneration:1,sessionVersion:1};
  const root={WFBusinessApp:app,WFMarkChatApp:chat,WFAccountPolicy:policy,WFOperations:{},
    navigator:{onLine:true},document:{hidden,createElement:()=>({}),getElementById:()=>null,documentElement:{lang:'en'}},
    WFCloud:{getSnapshot:()=>state,getConfig:()=>({endpoint:'fixture'})},
    WFAccountAccess:{service:{getSnapshot:()=>({configured:true,currentAccount:account})},
      appAllowed:()=>allowed,canRoute:route=>policy.canRoute(account,route),can:key=>policy.can(account,key)},
    addEventListener:(key,fn)=>{events[key]=fn;},
    WFModuleTransport:{create:()=>({start(){},update(){},view(permission,active){
      return {getConnection:()=>({pending:0}),dispose(){},async request(action,input){
        calls.push({action,...input,authorized:active()&&policy.can(account,permission)});
        if(calls.length===stopAfter)state.authGeneration++;
        return {items:Array(100).fill({}),hasMore:true,more:true};
      }};
    }})}};
  let time=1000;
  const context=vm.createContext({window:root,Date:class extends Date{static now(){return time;}},queueMicrotask,clearTimeout:fn=>tasks.delete(fn),
    setTimeout(fn,ms){if(ms===120)queueMicrotask(fn);else tasks.add(fn);return fn;}});
  vm.runInContext(source('business-apps/routes.js'),context);
  vm.runInContext(source('platform/registry.js'),context);
  const visit=async()=>{
    events.pageshow();await Promise.resolve();
    for(const next of [...tasks]){tasks.delete(next);await next();}
  };
  await visit();await visit();
  if(advance)for(let i=0;i<9;i++){time+=300001;await visit();}
  return calls;
}

test('Mark prepares both authorized sets once within one paging budget',async()=>{
  const calls=await prepare(),has=(action,tab)=>calls.some(r=>r.action===action&&(!tab||r.tab===tab));
  assert(calls.every(r=>r.authorized&&!r.cleanup&&/\.(list|snapshot|orders|personal|templates|contacts|status)$/.test(r.action)));
  for(const pair of [['finance.list','boxes'],['payroll.list','slips'],['metals.list','holdings'],['gallery.snapshot'],
    ['gallery.personal'],['gallery.orders'],['files.list'],['communications.list']])assert(has(...pair),pair.join('/'));
  assert.equal(calls.filter(r=>r.action==='files.list').length,1);
  assert.equal(calls.filter(r=>r.offset>0).length,12);
  assert(calls.every(r=>!r.offset||r.offset<=400));
  assert.deepEqual(await prepare({mode:'local',linkedOwner:true}),calls);
});

test('preparation respects app boundaries, page visibility and changes of session',async()=>{
  for(const args of [{chat:true},{app:'other'},{hidden:true},{allowed:false},{mode:'local'}])
    assert.deepEqual(await prepare(args),[],JSON.stringify(args));
  const accounting=await prepare({app:'accounting'}),sales=await prepare({app:'showroom'});
  assert(accounting.some(r=>r.action==='finance.list')&&!accounting.some(r=>r.action==='gallery.snapshot'));
  assert(sales.some(r=>r.action==='gallery.snapshot')&&!sales.some(r=>r.action==='finance.list'));
  const restarted=await prepare({stopAfter:1});
  assert.equal(restarted[0].offset,0);
  assert.equal(restarted[1].offset,0);
  assert.equal(restarted.length,1+(await prepare()).length);
});
test('background paging rotates the budget and resumes beyond the first 500 rows',async()=>{
  const calls=await prepare({advance:true});
  assert(calls.every(r=>r.authorized));
  assert(calls.some(r=>r.tab==='boxes'&&r.offset===500));
  assert(calls.some(r=>r.action==='gallery.personal'&&r.offset>0));
  assert(calls.filter(r=>r.offset>0).length<=120);
});
