const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const repo=path.resolve(__dirname,'..');
const routes=['cad','chat','mark-designer'];
const shortcut=route=>route==='chat'?'#wfMarkChatButton':`[data-quick-route="${route}"]`;

async function fixture(t,{reducedMotion='no-preference'}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:820},hasTouch:true,reducedMotion,serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const tiles=['cad','mark-designer'].map(route=>`<button type="button" data-quick-route="${route}" hidden>
    <span class="wf-quick-tool-icon" aria-hidden="true"></span><span class="wf-quick-tool-copy"><span></span></span>
  </button>`).join('');
  await page.route('https://section-flight.test/**',async request=>{
    const pathname=new URL(request.request().url()).pathname;
    if(pathname==='/')return request.fulfill({contentType:'text/html',body:`<!doctype html>
      <html lang="ar" dir="rtl" data-wf-account-state="ready"><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>:root{--card:#fff;--text:#17303b;--border:#c5cdd2}.page:not(.active){display:none}
      body{margin:0}#wfHomeQuickTools{margin:85px 12px}.page>button,button.exit{display:block;position:fixed;top:48%;left:42%;padding:12px}</style>
      <nav class="navbar"><div class="wf-header-controls"></div></nav>
      <section class="page active" id="page-dashboard"><div class="wf-greeting-flip"><div id="wfHomeQuickTools" class="wf-home-quick-tools" hidden>${tiles}</div></div></section>
      <section class="page" id="page-cad"><button type="button" onclick="showPage('dashboard')">Return from CAD</button></section>
      <section class="page" id="page-chat"><button type="button" onclick="showPage('dashboard')">Return from Chat</button></section>
      <section class="page" id="page-mark-designer"><div class="mount"></div></section><section class="page" id="page-other"></section>
      </html>`});
    if(pathname==='/mark-designer/web/index.html')return request.fulfill({
      contentType:'text/html',
      body:'<!doctype html><style>button{position:fixed;top:48%;left:42%;padding:12px}</style><button type="button" onclick="window.exitMarkDesigner()">Return from Designer</button>'
    });
    if(/^\/assets\/mark-section\/[a-z-]+\.webp$/.test(pathname)){
      return request.fulfill({path:path.join(repo,pathname.slice(1)),contentType:'image/webp'});
    }
    return request.abort();
  });
  await page.goto('https://section-flight.test/');
  for(const file of ['home-quick-tools.css','mark-section-motion.css']){
    await page.addStyleTag({path:path.join(repo,file)});
  }
  await page.evaluate(()=>{
    const allowed=new Set(['dashboard','cad','chat','mark-designer','other']);
    const actor={id:'fixture-employee',status:'active',sessionVersion:1};
    const scope={workspaceId:'fixture-workspace',userId:actor.id,sessionVersion:1,authGeneration:1,currentAccount:actor};
    const state=window.fixture={allowed,blockedAtNavigation:null,calls:[],origin:null};
    window.WFAccountAccess={canRoute:route=>allowed.has(route),can:key=>key==='chat.view'&&allowed.has('chat'),
      actor:()=>actor,ready:Promise.resolve()};
    window.WFCloud={getSnapshot:()=>scope};
    window.WFCad={canOpen:()=>allowed.has('mark-designer')};
    window.WFModules={open:route=>showPage(route)};
    window.WFOperations={
      register({id}){const page=document.getElementById('page-'+id);return {page,body:page.querySelector('.mount')};},
      locale:()=>'ar'
    };
    window.showPage=function(route,options){
      state.calls.push([route,options??null]);
      if(!allowed.has(route)||state.blockedAtNavigation===route)return false;
      const target=document.getElementById('page-'+route);
      if(!target)return false;
      for(const section of document.querySelectorAll('.page'))section.classList.toggle('active',section===target);
      return 'routed:'+route;
    };
    document.addEventListener('click',event=>{
      const button=event.target.closest('[data-quick-route],[data-quick-description]');
      const image=button?.querySelector('.wf-mark-section-art');
      if(!image||!button.closest('#wfHomeQuickTools'))return;
      const {width,left,top,height}=image.getBoundingClientRect();
      state.origin={width,left,top,height,asset:image.querySelector('image').getAttribute('href')};
    },true);
  });
  for(const file of ['mark-section-icons.js','mark-section-transition.js','home-quick-tools.js',
    'modules/chat/entry.js','mark-designer-entry.js']){
    await page.addScriptTag({path:path.join(repo,file)});
  }
  await page.locator('#wfHomeQuickTools #wfMarkChatButton').waitFor();
  return page;
}

const closeTo=(actual,expected,tolerance=1)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`);

async function samples(page,route,phase){
  const layer=page.locator(`.wf-section-flight[data-route="${route}"][data-phase="${phase}"]`);
  await layer.waitFor({state:'attached'});
  return layer.evaluate(async (layer,phase)=>{
    const image=layer.querySelector('img');
    const motion=image.getAnimations()[0];
    motion.pause();
    await motion.ready;
    const sample=time=>{
      motion.currentTime=time;
      const {left,top,width,height}=image.getBoundingClientRect();
      return {left,top,width,height};
    };
    const duration=motion.effect.getTiming().duration;
    const small=sample(phase==='enter'?0:duration*.995);
    const large=sample(phase==='enter'?duration*.68:duration*.01);
    const passive=layer.inert&&layer.getAttribute('aria-hidden')==='true'&&
      getComputedStyle(layer).pointerEvents==='none'&&image.alt==='';
    const target=document.elementFromPoint(innerWidth*.5,innerHeight*.5);
    const popover=typeof layer.showPopover==='function'&&layer.matches(':popover-open');
    const asset=image.src;
    await image.decode();
    motion.play();
    return {small,large,passive,popover,asset,hitFlight:layer.contains(target),documentWidth:document.documentElement.clientWidth,
      documentHeight:document.documentElement.clientHeight,origin:fixture.origin};
  },phase);
}

test('each Home artwork makes a passive round trip from its actual tile, including Designer above its modal',async t=>{
  const page=await fixture(t);
  for(const route of routes){
    const tile=page.locator(shortcut(route));
    await tile.tap();
    assert.equal(await page.locator('.page.active').getAttribute('id'),'page-'+route);
    const entry=await samples(page,route,'enter');
    closeTo(entry.small.left,entry.origin.left,2);
    closeTo(entry.small.top,entry.origin.top,2);
    closeTo(entry.small.width,entry.origin.width,2);
    closeTo(entry.large.left+entry.large.width/2,entry.documentWidth/2,2);
    closeTo(entry.large.top+entry.large.height/2,entry.documentHeight/2,2);
    assert.ok(entry.large.width>=entry.small.width*2.8);
    assert.equal(entry.asset,entry.origin.asset);
    assert.equal(entry.passive,true);
    assert.equal(entry.hitFlight,false);
    if(route==='mark-designer'){
      assert.equal(entry.popover,true,'the aircraft uses the top layer above Designer’s modal');
      await page.frameLocator('dialog[open] iframe').getByRole('button',{name:'Return from Designer'}).tap();
    }else{
      await page.getByRole('button',{name:route==='cad'?'Return from CAD':'Return from Chat'}).tap();
    }
    const back=await samples(page,route,'return');
    assert.equal(back.asset,entry.asset);
    assert.equal(back.passive,true);
    assert.equal(back.hitFlight,false);
    assert.ok(back.large.width>=back.small.width*2.8,JSON.stringify(back));
    const home=await page.locator(`#wfHomeQuickTools ${shortcut(route)} .wf-mark-section-art`).boundingBox();
    closeTo(back.small.left+back.small.width/2,home.x+home.width/2,5);
    closeTo(back.small.top+back.small.height/2,home.y+home.height/2,5);
    await page.locator('.wf-section-flight').waitFor({state:'detached'});
  }
  assert.deepEqual(await page.evaluate(()=>fixture.calls.map(([route])=>route)),
    ['cad','dashboard','chat','dashboard','mark-designer','dashboard']);
});

test('denied navigation, motion preferences and direct routes do not inherit a previous shortcut cue',async t=>{
  const page=await fixture(t,{reducedMotion:'reduce'});
  await page.locator(shortcut('cad')).tap();
  await page.getByRole('button',{name:'Return from CAD'}).tap();
  assert.equal(await page.locator('.wf-section-flight').count(),0);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{document.documentElement.dataset.wfMotion='reduced';});
  await page.locator(shortcut('chat')).tap();
  await page.getByRole('button',{name:'Return from Chat'}).tap();
  assert.equal(await page.locator('.wf-section-flight').count(),0);
  await page.evaluate(()=>{
    delete document.documentElement.dataset.wfMotion;
    fixture.allowed.delete('mark-designer');
    dispatchEvent(new Event('wf-account-access-change'));
  });
  const denied=await page.evaluate(()=>{
    const tile=document.querySelector('[data-quick-route="mark-designer"]');
    const prior=fixture.calls.length;
    tile.click();
    return {hidden:tile.hidden,tileCalls:fixture.calls.length-prior,result:showPage('mark-designer',{source:'direct'})};
  });
  assert.deepEqual(denied,{hidden:true,tileCalls:0,result:false});
  const direct=await page.evaluate(async()=>{
    fixture.blockedAtNavigation='cad';
    document.querySelector('[data-quick-route="cad"]').click();
    const afterDenied=document.querySelector('.page.active').id;
    fixture.blockedAtNavigation=null;
    const result=showPage('cad',{source:'direct'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    return {afterDenied,result,flights:document.querySelectorAll('.wf-section-flight').length,
      latest:fixture.calls.at(-1)};
  });
  assert.deepEqual(direct,{afterDenied:'page-dashboard',result:'routed:cad',flights:0,latest:['cad',{source:'direct'}]});
});

test('rapid replacement cancels the old artwork and session lock clears the current visual layer',async t=>{
  const page=await fixture(t);
  await page.locator(shortcut('cad')).tap();
  await page.locator('.wf-section-flight[data-route="cad"]').waitFor({state:'attached'});
  await page.evaluate(async()=>{
    showPage('dashboard');
    await new Promise(queueMicrotask);
    document.getElementById('wfMarkChatButton').click();
  });
  const active=page.locator('.wf-section-flight[data-route="chat"][data-phase="enter"]');
  await active.waitFor({state:'attached'});
  assert.equal(await page.locator('.wf-section-flight').count(),1);
  assert.equal(await page.locator('.page.active').getAttribute('id'),'page-chat');
  await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';});
  await page.locator('.wf-section-flight').waitFor({state:'detached'});
  assert.equal(await page.locator('.page.active').getAttribute('id'),'page-chat');
});
