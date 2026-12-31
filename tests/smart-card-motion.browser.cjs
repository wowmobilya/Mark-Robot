const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const markShellPromptsSeen = require('./fixtures/seen-shell-prompts.cjs');

async function loadShell(page) {
  const root=path.resolve(__dirname,'..');
  await markShellPromptsSeen(page);
  await page.route('**/*', async route => {
    const url=new URL(route.request().url());
    if(url.origin!=='https://card.test')return route.abort();
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({path:file});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto('https://card.test/',{waitUntil:'domcontentloaded'});
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
}

test('smart-card turns immediately through rapid input in RTL and reduced motion', async t => {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath: process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());

  for (const [width, touch] of [[390, true], [820, true], [1440, false]]) {
    const page = await browser.newPage({viewport:{width,height:900},hasTouch:touch,serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await loadShell(page);
    await page.locator('.wf-greeting-flip[data-smart-face] .wf-smart-page[aria-current="page"]').waitFor();
    const result = await page.evaluate(async () => {
      const card = document.querySelector('.wf-greeting-flip');
      const track = card.querySelector('.wf-greeting-faces');
      const initialBounds = card.getBoundingClientRect().height;
      const rtl = document.documentElement.dir === 'rtl';
      const selected = () => card.dataset.smartFace;
      const pick = id => card.querySelector(`.wf-smart-page[aria-controls="${id}"]`).click();
      pick('wfGreetingRobot');
      const expected = ['greetingCard', 'tipCardStandalone', 'wfGreetingLogo'];
      const states = expected.map(id => {
        pick(id);
        return [
          selected(), track.querySelectorAll('[aria-hidden="false"]:not([inert])').length,
          track.querySelectorAll('[data-smart-leaving][aria-hidden="true"][inert]').length
        ];
      });
      const activeAnimations = track.querySelector('#wfGreetingLogo').getAnimations();
      const motion = activeAnimations.map(animation => {
        const frames=animation.effect.getKeyframes();
        const property='translate' in frames[0]?'translate':'opacity';
        return {duration:animation.effect.getTiming().duration,property,values:frames.map(f=>parseFloat(f[property]))};
      });
      await Promise.allSettled(activeAnimations.map(animation => animation.finished));
      await new Promise(requestAnimationFrame);
      return {states, expected, motion, rtl, leftovers:track.querySelectorAll('[data-smart-leaving]').length,
        finalFace:selected(), resized:card.getBoundingClientRect().height !== initialBounds};
    });
    assert.deepEqual(result.states, result.expected.map((id, i) => [id, 1, i===1?0:1]));
    assert.equal(result.finalFace, result.expected.at(-1));
    assert.equal(result.leftovers, 0);
    assert.equal(result.resized, false);
    assert.deepEqual(result.motion, [
      {duration:120,property:'translate',values:[(result.rtl?-1:1)*(width<=600?16:24),0]},
      {duration:120,property:'opacity',values:[.6,1]}
    ]);

    const reversing=await page.evaluate(async()=>{
      const card=document.querySelector('.wf-greeting-flip');
      const pick=id=>card.querySelector(`.wf-smart-page[aria-controls="${id}"]`).click();
      const previous=document.getElementById(card.dataset.smartFace);
      pick('tipCardStandalone');
      for(const leaving of previous.getAnimations()) leaving.currentTime=60;
      const before=getComputedStyle(previous);
      const pose=[parseFloat(before.translate),Number(before.opacity)];
      pick(previous.id);
      const animations=previous.getAnimations();
      const after=getComputedStyle(previous);
      return {pose,selected:card.dataset.smartFace,animations:animations.length,
        entering:card.querySelectorAll('.wf-greeting-faces [aria-hidden="false"]:not([inert])').length,
        leaving:card.querySelectorAll('[data-smart-leaving]').length,
        reentry:[parseFloat(after.translate)||0,Number(after.opacity)]};
    });
    assert.ok(Math.abs(reversing.pose[0])>0 && reversing.pose[1]<1);
    assert.equal(reversing.selected,'wfGreetingLogo');
    assert.equal(reversing.animations,0);
    assert.equal(reversing.entering,1);
    assert.equal(reversing.leaving,0);
    assert.deepEqual(reversing.reentry,[0,1]);
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
      const card = document.querySelector('.wf-greeting-flip');
      // Capture the entering face in the key event so CI load cannot outlast the animation.
      card.addEventListener('keydown', () => {
        const entering = document.getElementById(card.dataset.smartFace);
        card.rtlEntry = parseFloat(entering.getAnimations()[0]?.effect.getKeyframes()[0].translate);
      }, {once:true});
    });
    const pager = page.locator('.wf-smart-page[aria-current="page"]');
    await pager.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await pager.getAttribute('aria-controls'), 'wfGreetingWeather');
    assert.equal(await pager.evaluate(button => button === document.activeElement), true);
    assert.equal(await page.locator('.wf-greeting-flip').evaluate(card => card.rtlEntry), width<=600?16:24);

    const gestures = await page.evaluate(() => {
      const card=document.querySelector('.wf-greeting-flip');
      const track=card.querySelector('.wf-greeting-faces');
      const selected=()=>card.dataset.smartFace;
      const tapWithSwipe=(dx,dy,target=track,cancel=false)=>{
        const data={pointerId:21,pointerType:'touch',isPrimary:true,bubbles:true};
        target.dispatchEvent(new PointerEvent('pointerdown',{...data,clientX:100,clientY:100}));
        target.dispatchEvent(new PointerEvent(cancel?'pointercancel':'pointerup',{...data,clientX:100+dx,clientY:100+dy}));
      };
      const initial=selected();
      tapWithSwipe(62,6);
      const next=selected();
      track.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
      const afterCompatibilityClick=selected();
      tapWithSwipe(18,80);
      const vertical=selected();
      tapWithSwipe(63,2,track,true);
      const cancelled=selected();
      tapWithSwipe(-62,4);
      const returned=selected();
      document.documentElement.dir='ltr';
      tapWithSwipe(-62,4);
      const ltrNext=selected();
      document.documentElement.dir='rtl';
      return {initial,next,afterCompatibilityClick,vertical,cancelled,returned,ltrNext};
    });
    assert.deepEqual(gestures,{
      initial:'wfGreetingWeather',next:'wfGreetingLogo',afterCompatibilityClick:'wfGreetingLogo',
      vertical:'wfGreetingLogo',cancelled:'wfGreetingLogo',returned:'wfGreetingWeather',ltrNext:'wfGreetingLogo'
    });
    if (engine === chromium && width === 390) {
      const track = page.locator('.wf-greeting-faces');
      const start = await track.evaluate(node => {
        const bounds = node.getBoundingClientRect();
        const x = bounds.left+60;
        for (const ratio of [.35,.55,.7]) {
          const y = bounds.top+bounds.height*ratio;
          const target = document.elementFromPoint(x,y);
          if (node.contains(target) && !target.closest('button,a,input,select,textarea,summary,[role=button]')) return {x,y};
        }
        throw Error('No touch point reached the smart-card face');
      });
      const touch = await page.context().newCDPSession(page);
      try {
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
        for(const offset of [-12,-35,-55]) {
          await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+offset,y:start.y}]});
        }
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        assert.equal(await pager.getAttribute('aria-controls'),'wfGreetingWeather','the browser delivers a single RTL swipe');
      } finally {await touch.detach();}
    }

    // The upcoming lifecycle check needs a fresh transition to the logo.
    await page.locator('.wf-smart-page[aria-controls="wfGreetingWeather"]').click();

    await page.locator('[data-smart-leaving]').waitFor({state:'detached'});
    const {leftAt, ...beforeLeave} = await page.evaluate(async () => {
      document.querySelector('.wf-smart-page[aria-controls="wfGreetingLogo"]').click();
      const wasTurning = !!document.querySelector('[data-smart-leaving]');
      showPage('products');
      await Promise.resolve();
      return {wasTurning, stillTurning:!!document.querySelector('[data-smart-leaving]'), leftAt:performance.now()};
    });
    assert.deepEqual(beforeLeave, {wasTurning:true,stillTurning:false});
    // Normal entry requires both the 200 ms rapid-route window and the
    // adaptive pause after a slow input frame to have ended.
    await page.waitForFunction(start => performance.now() - start >= 200 &&
      !document.documentElement.hasAttribute('data-wf-calm'), leftAt);
    const surfaces = await page.evaluate(() => {
      const capture = element => {
        const animation = element.getAnimations()[0];
        return animation && {
          duration: animation.effect.getTiming().duration,
          frames: animation.effect.getKeyframes().map(frame => [frame.transform || 'none', Number(frame.opacity)])
        };
      };
      showPage('companies');
      const route = capture(document.getElementById('page-companies'));
      const sidebar = document.getElementById('sidebar');
      toggleSidebar();
      const menuOpened = sidebar.classList.contains('open');
      const menuAnimations = document.getElementById('wf-nav-main').getAnimations().length;
      closeSidebar();
      const menuClosed = !sidebar.classList.contains('open');
      showPage('settings');
      document.querySelector('#page-settings .tab-btn[onclick*="company"]').click();
      const dialog = document.getElementById('wfSettingsDialog');
      const opened = dialog.open;
      switchTab('bank');
      const inner = capture(document.getElementById('stab-bank'));
      dialog.close();
      showPage('dashboard');
      return {route, inner, menuOpened, menuClosed, menuAnimations, opened};
    });
    assert.equal(surfaces.opened, true);
    assert.deepEqual(surfaces.route, {duration:170, frames:[['none', .78], ['none', 1]]});
    assert.deepEqual(surfaces.inner, {duration:110, frames:[['translateY(4px)', .86], ['none', 1]]});
    assert.equal(surfaces.menuOpened, true);
    assert.equal(surfaces.menuClosed, true);
    assert.equal(surfaces.menuAnimations, 0);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    await page.locator('.wf-smart-page[aria-controls="greetingCard"]').click();
    assert.equal(await pager.getAttribute('aria-controls'), 'greetingCard');
    assert.equal(await page.locator('[data-smart-leaving]').count(), 0);
    assert.equal(await page.locator('#greetingCard').evaluate(face =>
      face.getAnimations().filter(animation => animation.transitionProperty !== 'visibility').length
    ), 0);
    const reducedSurfaces = await page.evaluate(() => {
      showPage('companies');
      const route = document.getElementById('page-companies').getAnimations().length;
      showPage('settings');
      document.querySelector('#page-settings .tab-btn[onclick*="company"]').click();
      const dialog = document.getElementById('wfSettingsDialog');
      switchTab('bank');
      const settings = document.getElementById('stab-bank').getAnimations().length;
      dialog.close();
      return {route, settings};
    });
    assert.deepEqual(reducedSurfaces, {route:0, settings:0});
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test('compact drawer opens at its touch position and releases access while sliding closed', async t => {
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for(const [width,height,dir] of [[390,844,'rtl'],[390,844,'ltr'],[1100,1280,'rtl']]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
    await loadShell(page);
    const result=await page.evaluate(async direction=>{
      document.documentElement.dir=direction;
      const drawer=document.getElementById('sidebar'), shade=document.getElementById('sideOv');
      wfApplySidebarLayout();
      getComputedStyle(drawer).transform;
      await Promise.allSettled(drawer.getAnimations().map(a=>a.finished));
      if(!wfCompactSidebarMedia().matches)throw Error('Fixture must enter the compact drawer');
      const animate=(el,property)=>el.getAnimations().find(a=>a.transitionProperty===property);
      const offset=()=>new DOMMatrixReadOnly(getComputedStyle(drawer).transform).m41;
      const opacity=()=>Number(getComputedStyle(shade).opacity);
      const width=drawer.offsetWidth;
      const closed=offset();
      const point=(el,property,progress)=>{
        getComputedStyle(el)[property];
        const a=animate(el,property);
        if(!a)throw Error('Missing transition for '+property);
        a.currentTime=a.effect.getTiming().duration*progress;
        return a;
      };
      toggleSidebar();
      await Promise.resolve();
      // Opening fades in at the final hit position, closing slides out.
      point(drawer,'opacity',.5);
      point(shade,'opacity',.5);
      const midOpen=offset(), midShade=opacity(), midPanel=Number(getComputedStyle(drawer).opacity);
      const close=document.getElementById('wfSidebarClose');
      const rect=close.getBoundingClientRect();
      const canClose=close.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
      closeSidebar();
      await Promise.resolve();
      const reversedAt=offset();
      const afterClose={inert:drawer.inert,pointer:getComputedStyle(drawer).pointerEvents,shadePointer:getComputedStyle(shade).pointerEvents};
      point(drawer,'transform',.5);
      point(shade,'opacity',.5);
      const halfwayBack=offset(), fadingBack=opacity();
      await Promise.allSettled([...drawer.getAnimations(),...shade.getAnimations()].map(a=>a.finished));
      return {closed,width,midOpen,midPanel,midShade,canClose,reversedAt,halfwayBack,fadingBack,afterClose,
        finalShade:opacity(),finalOffset:offset(),visibility:getComputedStyle(drawer).visibility};
    },dir);
    assert.equal(Math.round(result.closed),(dir==='rtl'?1:-1)*result.width);
    assert.equal(result.midOpen,0);
    assert.equal(result.canClose,true);
    assert.ok(result.midPanel>0&&result.midPanel<1);
    assert.ok(result.midShade>0&&result.midShade<1);
    assert.ok(Math.abs(result.reversedAt-result.midOpen)<6,'reversal stays at the current frame');
    assert.ok(result.halfwayBack/result.closed>0&&result.halfwayBack/result.closed<1);
    assert.ok(result.fadingBack<result.midShade);
    assert.deepEqual(result.afterClose,{inert:true,pointer:'none',shadePointer:'none'});
    assert.equal(result.finalShade,0);
    assert.equal(Math.round(result.finalOffset),Math.round(result.closed));
    assert.equal(result.visibility,'hidden');
    if(width===390){
      if(dir==='rtl'){
        const selected=await page.evaluate(()=>{
          const home=document.querySelector('#wf-nav-main [data-wf-section="home"]');
          const routes=[...home.querySelectorAll('.nav-item')].map(item=>item.getAttribute('onclick')?.match(/showPage\('([^']+)'/)?.[1]||item.dataset.page);
          const row=home.querySelector('.nav-item[aria-current="page"]');
          const label=row.children[1],icon=row.querySelector('.nav-icon');
          const ctx=document.createElement('canvas').getContext('2d');
          const luminance=color=>{
            ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
            const [r,g,b]=[...ctx.getImageData(0,0,1,1).data].slice(0,3).map(value=>{
              const channel=value/255;
              return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4;
            });
            return .2126*r+.7152*g+.0722*b;
          };
          const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
          const contrast=['light','dark'].map(theme=>{
            document.documentElement.dataset.theme=theme;
            return [
              ratio(luminance(getComputedStyle(label).color),luminance(getComputedStyle(row).backgroundColor)),
              ratio(luminance(getComputedStyle(icon.querySelector('svg')||icon).color),luminance(getComputedStyle(icon).backgroundColor))
            ];
          });
          return {routes,contrast};
        });
        assert.deepEqual(selected.routes.slice(0,4),['dashboard','daily-tasks','review-center','global-search']);
        for(const [textContrast,iconContrast] of selected.contrast){
          assert.ok(textContrast>=4.5,'selected row text contrast '+textContrast);
          assert.ok(iconContrast>=3,'selected icon contrast '+iconContrast);
        }
        await page.evaluate(()=>{showPage('companies');toggleSidebar();});
        await page.locator('#sideOv').click({position:{x:8,y:100}});
        await page.waitForFunction(()=>document.getElementById('sidebar').inert);
        assert.equal(await page.locator('#page-companies').evaluate(el=>el.classList.contains('active')),true);
        const trigger=page.locator('#page-companies .wf-section-menu').first();
        await trigger.click();
        await page.locator('#wfSidebarClose').evaluate(button=>button.focus());
        await page.keyboard.press('Escape');
        await page.waitForFunction(()=>document.getElementById('sidebar').inert);
        assert.equal(await trigger.evaluate(button=>button===document.activeElement),true);
        assert.equal(await page.locator('#page-companies').evaluate(el=>el.classList.contains('active')),true);
        await trigger.click();
        const swipes=await page.evaluate(()=>{
          const drawer=document.getElementById('sidebar');
          const send=(type,point)=>{
            const event=new Event(type,{bubbles:true});
            Object.defineProperty(event,type==='touchstart'?'touches':'changedTouches',{value:[point]});
            drawer.dispatchEvent(event);
          };
          const swipe=(identifier,clientY)=>{
            send('touchstart',{identifier:1,clientX:180,clientY:100});
            send('touchend',{identifier,clientX:280,clientY});
            return drawer.classList.contains('open');
          };
          return [swipe(2,100),swipe(1,185),swipe(1,105)];
        });
        assert.deepEqual(swipes,[true,true,false]);
        assert.equal(await page.locator('#page-companies').evaluate(el=>el.classList.contains('active')),true);
        await page.evaluate(()=>showPage('dashboard'));
      }
      await page.emulateMedia({reducedMotion:'reduce'});
      const reduced=await page.evaluate(()=>{
        toggleSidebar();
        return ['sidebar','sideOv'].map(id=>{
          const element=document.getElementById(id);
          return [getComputedStyle(element).visibility,element.getAnimations().length];
        });
      });
      assert.deepEqual(reduced,[['visible',0],['visible',0]]);
    }
    await page.close();
  }
});

test('rapid phone navigation does not queue page fades or stagger the next home cards', async t => {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  await page.clock.install();
  await loadShell(page);
  // An overloaded runner can take longer than the 200 ms rapid-entry window
  // to present one frame. Step one frame per route on the browser clock.
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 5000)));
  const visits = [];
  for (const route of ['companies','products','dashboard','products','companies','dashboard']) {
    visits.push(await page.evaluate(route => {
      showPage(route);
      const active = document.querySelector('.page.active');
      return {id:active.id,rapid:active.hasAttribute('data-wf-rapid-entry')};
    },route));
    await page.clock.runFor(16);
  }
  const result = await page.evaluate(() => {
    const home = document.getElementById('page-dashboard');
    return {rapid:home.hasAttribute('data-wf-rapid-entry'),animations:home.getAnimations().length,
      delay:getComputedStyle(home.querySelector('.stats-grid .stat-card:nth-child(2)')).animationDelay};
  });
  assert.deepEqual(visits.map(visit=>visit.id),['page-companies','page-products','page-dashboard','page-products','page-companies','page-dashboard']);
  assert.deepEqual(visits.map(visit=>visit.rapid),[false,true,true,true,true,true]);
  assert.deepEqual([result.rapid,result.animations,result.delay],[true,0,'0s']);
  await page.clock.runFor(200);
  assert.equal(await page.evaluate(() => {
    showPage('products');
    return document.querySelector('.page.active').hasAttribute('data-wf-rapid-entry');
  }),false);
});
