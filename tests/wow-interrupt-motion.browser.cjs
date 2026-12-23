'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..');
const motion=path.join(process.env.WOW_ROUTE_ASSETS||base,'ui-navigation-motion.js');

for(const engine of [chromium,webkit])test(engine.name()+' interruptible WOW navigation',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  for(const [app,width,height] of [
    ['accounting',360,740],['showroom',1180,820],['management',820,1180],['chat',390,844]
  ])await t.test(app,async t=>{
    const page=await browser.newPage({viewport:{width,height},locale:'ar',hasTouch:true,reducedMotion:'no-preference'});
    t.after(()=>page.close());
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setContent('<!doctype html><html dir="rtl" lang="ar"><style>button{min-width:60px;min-height:48px}svg{width:20px;height:20px}.page:not(.active){display:none}</style>'+
      '<button aria-pressed="false" id="switcher"><svg aria-hidden="true"></svg>تنقّل</button>'+
      '<section id="one" class="page active"><h2><svg aria-hidden="true"></svg><span>الأول</span></h2>'+
      '<article style="opacity:.85">بيانات</article><div id="later"></div></section>'+
      '<section id="two" class="page"><h2>الثاني</h2></section><aside>نشط</aside></html>');
    await page.evaluate(app=>{
      if(app==='management')window.WFAndroidEdition={management:true};
      else if(app==='chat')window.WFMarkChatApp=true;
      else window.WFBusinessApp=app;
    },app);
    await page.addScriptTag({path:path.join(base,'vendor/motion-15.0.2/dom-mini.js')});
    await page.addScriptTag({path:motion});
    const result=await page.evaluate(()=>{
      const api=WFNavigationMotion,first=document.querySelector('#one'),second=document.querySelector('#two');
      const control=document.querySelector('#switcher'),panel=first.querySelector('article');
      const heading=first.querySelector('span'),outside=document.querySelector('aside');
      const pending=new Promise(()=>{});
      let skip=0,late,reads=0,commands=0;
      heading.startViewTransition=update=>{
        late=update;
        return {ready:pending,finished:pending,skipTransition(){skip++;}};
      };
      control.focus();
      const position=()=>{const r=control.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
      const before=position();
      api.enterPage(first);
      api.reveal(panel);
      api.turnCaption(heading,'التالي');
      api.reveal(outside);
      const moving=panel.getAnimations().length>0;
      control.addEventListener('click',()=>{
        const toSecond=++commands%2===1;
        first.classList.toggle('active',!toSecond);
        second.classList.toggle('active',toSecond);
        control.setAttribute('aria-pressed',String(toSecond));
        api.enterPage(toSecond?second:first);
      });
      control.click();
      const nav=[panel.getAnimations().length,panel.style.opacity,heading.textContent,skip,outside.getAnimations().length>0];
      const hidden=first.querySelector('#later');
      hidden.getBoundingClientRect=()=>{reads++;return {width:20,height:20,left:0,top:0};};
      api.reveal(hidden);
      api.handoffGlyph(hidden,{width:20,height:20,left:16,top:0});
      heading.textContent='الأحدث';
      late();
      for(let i=0;i<30;i++)control.click();
      const stable=JSON.stringify(position())===JSON.stringify(before);
      return {moving,nav,reads,commands,stable,selected:control.getAttribute('aria-pressed'),
        focus:document.activeElement===control,caption:heading.textContent,
        stale:first.getAnimations({subtree:true}).length,rapid:second.hasAttribute('data-wf-rapid-entry')};
    });
    assert.deepEqual(result,{moving:true,nav:[0,'0.85','التالي',1,true],reads:0,commands:31,stable:true,
      selected:'true',focus:true,caption:'الأحدث',stale:0,rapid:true});
    await page.locator('#switcher').tap();
    await page.locator('#one').waitFor();
    await page.locator('#switcher').press('Enter');
    await page.locator('#two').waitFor({timeout:2000});
    await page.evaluate(()=>{
      const heading=document.querySelector('#two h2'),pending=new Promise(()=>{});
      heading.startViewTransition=()=>({ready:pending,finished:pending,skipTransition(){}});
      WFNavigationMotion.turnCaption(heading,'متاح');
    });
    await page.waitForFunction(()=>document.querySelector('#two h2').textContent==='متاح',undefined,{timeout:2000});
    await page.evaluate(()=>{window.motionPreference=matchMedia('(prefers-reduced-motion: reduce)');});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>window.motionPreference.matches,undefined,{timeout:2000});
    const reduced=await page.evaluate(()=>{
      const page=document.querySelector('#two'),title=page.querySelector('h2');
      WFNavigationMotion.enterPage(page);
      WFNavigationMotion.reveal(title);
      WFNavigationMotion.turnCaption(title,'فوري');
      return [title.textContent,page.getAnimations({subtree:true}).length];
    });
    assert.deepEqual(reduced,['فوري',0]);
    assert.deepEqual(errors,[]);
  });
});
