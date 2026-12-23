'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const {prepare}=require('./fixtures/chat-reentry.cjs');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
let browser;
test.before(async()=>{browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});});
test.after(()=>browser?.close());

for(const lang of ['ar','en'])test(engine.name()+' '+lang+' resolves a final direction change without opening the wrong page',async t=>{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];
  t.after(async()=>{await page.close();assert.deepEqual(errors,[]);});
  page.setDefaultTimeout(7000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>route.abort());
  await prepare(page,{lang,employee:true,beforeOpen:()=>{
    window.WFMarkChatApp=true;
    document.documentElement.dataset.wfChatApp='';
    window.WOWStatusTransport={request:async()=>({items:[],enabled:true,hours:24})};
  }});
  for(const file of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js','modules/chat/status.js'])
    await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  await page.locator('[data-msg="64"]').waitFor();
  await page.locator('.wf-chat-back').press('Enter');
  const dock=page.locator('.wf-chat-dock'),row=page.locator('.wf-chat-room').first();
  const status=page.locator('#wow-chat-status[open][data-mode=list] .ws-body');
  const current=()=>dock.locator('[aria-current=page]').getAttribute('data-tab');
  const rooms=async()=>{
    if(await current()!=='rooms')await dock.locator('[data-tab=rooms]').evaluate(b=>b.click());
    await row.waitFor();
    await page.locator('.wf-chat-neighbor').waitFor({state:'detached'});
  };
  // Dispatch touchend with its own changedTouches position. In a coalesced
  // input frame the OS never emitted a touchmove at that final coordinate.
  async function sweep(surface,moves,end,cancel=false){
    return surface.evaluate((el,{moves,end,sign,cancel})=>{
      const dock=document.querySelector('.wf-chat-dock'),clicks=[];
      const capture=e=>clicks.push(e.target.closest('[data-tab]')?.dataset.tab);
      const dispatch=(type,[dx,dy])=>{
        const point={identifier:37,target:el,clientX:195+sign*dx,clientY:270+dy};
        const e=Object.assign(new Event(type,{bubbles:true,cancelable:true}),{
          touches:type==='touchstart'||type==='touchmove'?[point]:[],changedTouches:[point]
        });
        el.dispatchEvent(e);
        return e.defaultPrevented;
      };
      dock.addEventListener('click',capture,true);
      try{
        dispatch('touchstart',[0,0]);
        const consumed=moves.map(point=>dispatch('touchmove',point));
        const preview=document.querySelector('.wf-chat-neighbor')?.dataset.pane||null;
        dispatch(cancel?'touchcancel':'touchend',end);
        return {consumed,preview,clicks,
          tab:dock.querySelector('[aria-current=page]').dataset.tab,
          dangling:document.querySelector('.wf-chat-neighbor')?.dataset.pane||null};
      }finally{dock.removeEventListener('click',capture,true);}
    },{moves,end,sign:lang==='ar'?1:-1,cancel});
  }
  for(const preference of ['no-preference','reduce']){
    await page.emulateMedia({reducedMotion:preference});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await t.test(preference+' coalesced end across the blocked edge commits only the new direction',async()=>{
      await rooms();
      const result=await sweep(row,[[-96,2]],[110,5]);
      assert.deepEqual(result.clicks,['status']);
      assert.equal(result.tab,'status');
      await status.waitFor();
    });
    await t.test(preference+' final reversal from the middle discards the old preview and clicks once',async()=>{
      if(await current()!=='status')await dock.locator('[data-tab=status]').evaluate(b=>b.click());
      await status.waitFor();
      const result=await sweep(status,[[96,5]],[-116,7]);
      assert.deepEqual(result.clicks,['rooms']);
      assert.equal(result.tab,'rooms');
      if(result.preview)assert.notEqual(result.dangling,result.preview);
      await rooms();
    });
    await t.test(preference+' short ambiguous diagonal leaves scrolling available before horizontal intent wins',async()=>{
      await rooms();
      const result=await sweep(row,[[10,10],[100,13]],[108,15]);
      assert.deepEqual(result.consumed,[false,true]);
      assert.deepEqual(result.clicks,['status']);
      assert.equal(result.tab,'status');
      await status.waitFor();
    });
    await t.test(preference+' vertical intent, sustained diagonal, short return and cancellation do not navigate',async()=>{
      await rooms();
      for(const [moves,end,cancel] of [
        [[[9,18],[104,24]],[110,26]],
        [[[11,10],[22,21],[90,26]],[100,28]],
        [[[102,2]],[-8,3]],
        [[[90,4]],[-105,3]],
        [[[-85,4]],[106,6],true]
      ]){
        const result=await sweep(row,moves,end,cancel);
        assert.deepEqual(result.clicks,[]);
        assert.equal(result.tab,'rooms');
        await rooms();
      }
    });
  }
});
