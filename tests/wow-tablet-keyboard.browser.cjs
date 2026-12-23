'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const root=path.resolve(__dirname,'..');
const tablet={width:777,height:1164},phone={width:390,height:844};
const apps=['chat','showroom','accounting','management'];
async function fixture(browser,{app='accounting',viewport=tablet,screen=viewport,touch=true,saved='wow',noScreen=false}={}){
  const page=await browser.newPage({viewport,screen,hasTouch:touch,serviceWorkers:'block',locale:'ar',reducedMotion:'reduce'});
  page.setDefaultTimeout(4000);
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:
    '<!doctype html><html dir="rtl" lang="ar"><body><main class="page active">'+
    '<input id="prName"><input id="qblInput"><input id="prHsCode"><input id="prDesc">'+
    '</main><section id="stab-language"></section></body></html>'}));
  await page.goto('https://keyboard.test/');
  await page.evaluate(({app,saved,noScreen})=>{
    if(app==='chat')window.WFMarkChatApp=true;
    else if(app==='management')window.WFAndroidEdition={management:true};
    else if(app!=='mark')window.WFBusinessApp=app;
    if(saved)localStorage.setItem('wf_touch_keyboard_mode',saved);
    if(noScreen)Object.defineProperty(window,'screen',{value:{width:0,height:0}});
    window.QBL={phase:1};
    window.qblDropdownOpen=false;
    window.camera=[];
    window.qblStopCamera=()=>camera.push('stop');
    window.qblStartCamera=()=>camera.push('start');
    window.getCurrentPage=()=>'quick-barcode';
  },{app,saved,noScreen});
  await page.addStyleTag({path:path.join(root,'touch-keyboard.css')});
  await page.addScriptTag({path:path.join(root,'touch-keyboard.js')});
  return page;
}
async function nativeField(page){
  const name=page.locator('#prName');
  await name.tap();
  assert.equal(await name.evaluate(el=>document.activeElement===el&&!el.readOnly&&el.inputMode!=='none'),true);
  assert.equal(await page.locator('#wfTouchKeyboard[open],#wfTouchKeyboardEditor,.wf-tk-choice').count(),0);
}
for(const engine of [chromium,webkit]){
  test(engine.name()+' WOW tablets keep native fields through rotation, split view and stale preferences',async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    for(const app of apps){
      const page=await fixture(browser,{app});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await nativeField(page);
      await page.locator('#prName').fill('مسودة 14');
      for(const [width,height] of [[1164,777],[380,600],[777,1164]]){
        await page.setViewportSize({width,height});
        await page.locator('#prName').blur();
        await nativeField(page);
        assert.equal(await page.locator('#prName').inputValue(),'مسودة 14');
      }
      assert.equal(await page.evaluate(()=>localStorage.getItem('wf_touch_keyboard_mode')),'wow');
      await page.locator('#qblInput').tap();
      await page.locator('#qblInput').blur();
      assert.deepEqual(await page.evaluate(()=>camera),['stop','start']);
      assert.equal(await page.locator('#prHsCode[readonly],#prDesc[readonly]').count(),2);
      assert.deepEqual(errors,[]);
      await page.close();
    }
    for(const config of [
      {viewport:phone,screen:tablet},{viewport:{width:600,height:900},saved:null},
      {viewport:tablet,noScreen:true},{viewport:{width:980,height:520},noScreen:true},
      {viewport:{width:520,height:980},noScreen:true}
    ]){
      const page=await fixture(browser,config);
      await nativeField(page);await page.close();
    }
  });
  test(engine.name()+' phone, desktop and main workspace keep their keyboard preferences',async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    for(const config of [
      {viewport:phone},{viewport:{width:844,height:390},app:'management'},
      {touch:false},{app:'mark'},{viewport:{width:599,height:1000}}
    ]){
      const page=await fixture(browser,config);
      const input=page.locator('#prName');
      if(config.touch===false)await input.click();else await input.tap();
      await page.locator('#wfTouchKeyboard[open]').waitFor();
      await page.close();
    }
    for(const config of [{touch:false,saved:null},{viewport:phone,saved:null},{viewport:phone,saved:'device'}]){
      const page=await fixture(browser,config);
      const input=page.locator('#prName');
      if(config.touch===false)await input.click();else await input.tap();
      await input.fill('test');
      assert.equal(await input.inputValue(),'test');
      assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
      await page.close();
    }
  });
}

