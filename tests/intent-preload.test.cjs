'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../modules/finance/entry.js'),'utf8');

function fixture(options={}){
  const listeners=new Map(),routes=new Map(),links=[],scripts=[],timers=new Set();
  const origin='https://app.test';
  const state={allowed:true,...options};
  const document={
    currentScript:{src:(state.cdn||origin)+'/modules/finance/entry.js?v=1'},
    hidden:state.hidden,documentElement:{dataset:{wfAccountState:state.locked?'locked':'ready'}},
    addEventListener:(type,fn)=>listeners.set(type,fn),
    removeEventListener(type,fn){assert.equal(fn,listeners.get(type));listeners.delete(type);},
    createComment:()=>({remove(){this.parentNode=null;}}),
    createElement:tag=>({tag,remove(){this.removed=true;}}),
    head:{append(item){
      if(item.tag==='link'){links.push(item);return;}
      scripts.push(item);
      queueMicrotask(()=>{
        if(state.failures-->0)return item.onerror();
        if(new URL(item.src).pathname.endsWith('/core.js'))window.WFFinanceCore={};
        else if(window.WFFinanceCore)window.WFFinanceEntry.provide(ctx=>ctx.route);
        item.onload();
      });
    }}
  };
  const window={
    location:{origin},document,WFBusinessApp:state.app||'accounting',WFMarkChatApp:state.chat,
    navigator:{onLine:!state.offline,connection:{saveData:state.saveData,effectiveType:state.speed}},
    WFBusinessRoutes:{directory:()=>!state.outside},
    WFAccountAccess:{canRoute:()=>!state.denied,isRevalidating:()=>state.revalidating},
    WFModules:{can:key=>state.allowed&&key===state.route+'.view',register:def=>routes.set(def.id,def)}
  };
  vm.runInNewContext(source,{window,document,URL,setTimeout:fn=>{timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn)});
  function fire(type,id='finance',attribute='wfModuleRoute',extra={}){
    state.route=id;
    const button={dataset:{[attribute]:id},isConnected:true,closest:()=>state.disabled,contains:()=>false};
    listeners.get(type)?.({type,isTrusted:true,pointerType:'mouse',button:0,target:{closest:()=>button},...extra});
  }
  function mount(id='finance'){
    return routes.get(id).mount({route:id,container:{append(marker){marker.parentNode=this;}},api:{can:()=>state.allowed}});
  }
  return {fire,mount,links,scripts,listeners,window,state,flush:()=>[...timers].forEach(fn=>fn())};
}
test('finance, payroll and metals share two non-executing, same-origin hints on actual intent',async()=>{
  for(const [type,id,field] of [['pointerover','finance','wfModuleRoute'],['focusin','metals','page'],['pointerdown','payroll','mkRoute']]){
    const f=fixture();assert.equal(f.links.length,0);
    f.fire(type,id,field);
    if(type!=='pointerdown'){assert.equal(f.links.length,0);f.flush();}
    f.fire('pointerdown');f.flush();
    assert.equal(f.listeners.size,0);
    assert.equal(f.scripts.length,0);
    assert.equal(f.links.length,2);
    for(const hint of f.links){
      assert.equal(hint.rel,'preload');assert.equal(hint.as,'script');assert.equal(hint.fetchPriority,'low');
      assert.equal(new URL(hint.href).origin,'https://app.test');
      hint.onload();assert.equal(hint.removed,true);
    }
    assert.equal(await f.mount(id),id);
    assert.deepEqual(f.links.map(a=>a.href),f.scripts.map(a=>a.src));
  }
});
test('do not speculate outside the active authorized route, network budget or visible app',()=>{
  for(const options of [{hidden:true},{locked:true},{disabled:true},{allowed:false},{outside:true},{denied:true},
    {revalidating:true},{saveData:true},{offline:true},{speed:'slow-2g'},{speed:'2g'},{app:'showroom'},{chat:true},{cdn:'https://other.test'}]){
    const f=fixture(options);f.fire('pointerdown');f.flush();
    assert.equal(f.links.length,0,JSON.stringify(options));
  }
  const f=fixture();
  for(const extra of [{isTrusted:false},{button:2},{isPrimary:false}])f.fire('pointerdown','payroll','mkRoute',extra);
  f.fire('pointerdown','constructor');f.fire('pointerdown','customers');
  f.fire('pointerover','finance','page',{pointerType:'touch'});f.flush();
  f.fire('pointerover');f.fire('pointerout');f.flush();
  f.fire('focusin');f.fire('focusout');f.flush();
  f.fire('focusin');f.state.allowed=false;f.flush();
  assert.equal(f.links.length,0);
});
test('core already requested is not hinted again, and the explicit mount still requires permission',async()=>{
  const f=fixture();
  const core=f.window.WFFinanceEntry.loadCore();f.fire('pointerdown');await core;
  assert.equal(f.links.length,1);assert.match(f.links[0].href,/workspace\.js/);
  f.state.allowed=false;assert.equal(await f.mount(),undefined);assert.equal(f.scripts.length,1);
});
test('failed preloads get at most one recovery per static script and never retry a data request',async()=>{
  const f=fixture({failures:2});f.fire('pointerdown');f.links.forEach(h=>h.onerror());
  assert.equal(await f.mount(),'finance');assert.equal(f.scripts.length,4);
  const blocked=fixture({failures:10});blocked.fire('pointerdown');
  await assert.rejects(blocked.mount(),/FINANCE_ASSET_UNAVAILABLE/);
  assert.equal(blocked.scripts.length,3);
  const offline=fixture({failures:10});offline.fire('pointerdown');offline.window.navigator.onLine=false;
  await assert.rejects(offline.mount(),/FINANCE_ASSET_UNAVAILABLE/);
  assert.equal(offline.scripts.length,2);
});
