'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const repo=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
async function fixture(t,{width=360,lang='ar',feedback=false}={}){
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width,height:720}}),external=[];page.setDefaultTimeout(5000);
 await page.route('**/*',r=>{
  if(new URL(r.request().url()).origin!=='https://chat-location.test'){external.push(r.request().url());return r.abort();}
  return r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"><meta name="viewport" content="width=device-width"><main id="host"></main><button id="ordinary">Test button</button></html>'});
 });
 await page.goto('https://chat-location.test/');
 if(feedback)return {page,external};
 for(const f of ['modules/files/styles.css','modules/chat/location.css'])await page.addStyleTag({path:path.join(repo,f)});
 for(const f of ['modules/files/core.js','modules/chat/location.js'])await page.addScriptTag({path:path.join(repo,f)});
 await page.evaluate(lang=>{
  window.identity={userId:'synthetic-user',workspaceId:'synthetic-workshop',sessionVersion:1,authenticated:true,authGeneration:1};
  window.r={id:'r1',kind:'direct',name:'Synthetic recipient'},window.right=true;window.sent=[];window.draft=[];window.geos=[];
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(ok,fail,options){geos.push({ok,fail,options});}}});
  const C=WFFileCore,api={can:()=>right,getSession:()=>identity,request:(action,p)=>sent.push([action,p])};
  const ui=C.surface(host,api,()=>lang,{close:['Close','إغلاق','Kapat','Fermer','Закрыть']});
  window.loc=WFChatLocation.create({api,lang:()=>lang,room:()=>r,roomNow:id=>r?.id===id,dialog:ui.dialog,el:C.el,act:C.button,
   stage:entry=>{if(window.full)return false;draft.push(entry);return true;}});
  window.addChoice=()=>host.replaceChildren(loc.choice(r)||document.createTextNode(''));addChoice();
  window.fix=(overrides={})=>geos.at(-1).ok({timestamp:Date.now(),coords:{latitude:12.3456784,longitude:-0.0000001,accuracy:7.5},...overrides});
 },lang);
 return {page,external};
}
test('one-time capture names its recipient, previews locally, and inserts a bounded map link only on explicit choice',async t=>{
 for(const [width,lang] of [[360,'ar'],[1120,'en']]){
  const {page,external}=await fixture(t,{width,lang}),open=page.locator('#host>button'),dlg=page.getByRole('dialog');
  await open.click();await page.evaluate(()=>document.querySelector('[data-location-capture]').click());assert.equal(await page.evaluate(()=>geos.length),0);assert.match(await dlg.innerText(),/Synthetic recipient/);
  const capture=dlg.locator('[data-location-capture]'),insert=dlg.locator('[data-location-insert]');
  await capture.click();await page.evaluate(()=>fix());assert.match(await dlg.innerText(),/12\.345678/);
  assert.equal(await dlg.locator('time[datetime]').count(),1);
  assert.deepEqual(await page.evaluate(()=>geos[0].options),{enableHighAccuracy:true,maximumAge:0,timeout:15000});
  assert.deepEqual(await page.evaluate(()=>[sent,draft,localStorage.length,sessionStorage.length]),[[],[],0,0]);
  assert(await dlg.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await page.evaluate(()=>window.full=true);await insert.click();assert.equal(await dlg.isVisible(),true);assert.equal(await page.evaluate(()=>draft.length),0);
  await page.evaluate(()=>window.full=false);await insert.click();
  const link='https://www.openstreetmap.org/?mlat=12.345678&mlon=0.000000#map=17/12.345678/0.000000';
  assert.deepEqual(await page.evaluate(()=>draft),[{roomId:'r1',text:link}]);assert.equal(await page.evaluate(()=>sent.length),0);
  const rendered=await page.evaluate(link=>{
    const good=loc.render({text:link}),a=good.querySelector('a');host.append(good);
    const bad=[link+'<img onerror=alert(1)>',link.replace('.org/','.org.evil.invalid/'),link.replace('12.345678','92.000000'),
     link.replace('#map=17/12.345678','#map=17/77.000000'),link.replace('&mlon','%26mlon'),'javascript:alert(1)','Hello\n'+link];
    return {href:a.href,label:good.textContent,rel:a.rel,invalid:bad.map(text=>loc.render({text})===null)};
  },link);
  assert.equal(rendered.href,link);assert.match(rendered.rel,/noreferrer/);assert(rendered.invalid.every(Boolean));assert.doesNotMatch(rendered.label,/verified|GPS/i);assert.equal(external.length,0);
  await page.close();
 }
});
test('denial, timeout, room switch, identity retirement and dismissal drop coordinates without changing any draft',async t=>{
 const {page,external}=await fixture(t,{lang:'en'}),open=page.locator('#host>button'),dlg=page.getByRole('dialog');
 await open.click();const capture=dlg.locator('[data-location-capture]'),insert=dlg.locator('[data-location-insert]');
 for(const [code,pattern] of [[1,/permission|allow/i],[3,/time|couldn’t get/i]]){
  await capture.click();await page.evaluate(code=>geos.at(-1).fail({code}),code);assert.match(await dlg.locator('[role=status]').innerText(),pattern);assert.equal(await insert.isVisible(),false);
 }
 await capture.click();await page.evaluate(()=>fix({coords:{latitude:Infinity,longitude:0,accuracy:1}}));assert.equal(await insert.isVisible(),false);
 await capture.click();await page.evaluate(()=>{r={id:'other',kind:'group',name:'Other team'};fix();});assert.equal(await dlg.count(),0);
 await page.evaluate(()=>addChoice());await open.click();await capture.click();await page.evaluate(()=>{identity.authGeneration++;fix();});assert.equal(await dlg.count(),0);
 await open.click();await capture.click();await page.keyboard.press('Escape');await page.evaluate(()=>fix());assert.equal(await dlg.count(),0);
 await open.click();await capture.click();await page.evaluate(()=>fix());await page.evaluate(()=>{right=false;document.querySelector('[data-location-insert]').click();});assert.equal(await dlg.count(),0);
 await page.evaluate(()=>{right=true;addChoice();});await open.click();await capture.click();await page.evaluate(()=>{loc.dispose();fix();});
 assert.deepEqual(await page.evaluate(()=>[sent,draft,localStorage.length,sessionStorage.length]),[[],[],0,0]);assert.equal(await dlg.count(),0);assert.equal(external.length,0);
});

test('the picker offers the other company languages with localized capture and insertion controls',async t=>{
 for(const [lang,capture,insert] of [['tr','Konumumu al','Taslağa ekle'],['fr','Obtenir ma position','Insérer dans le brouillon'],['ru','Определить местоположение','Вставить в черновик']]){
  const {page}=await fixture(t,{lang,width:360});await page.locator('#host>button').click();
  const dlg=page.getByRole('dialog');await dlg.getByRole('button',{name:capture,exact:true}).click();await page.evaluate(()=>fix());
  assert.equal(await dlg.getByRole('button',{name:insert,exact:true}).isVisible(),true);await page.close();
 }
});

test('a browser-granted emulated position produces the preview and unsupported contexts keep capture disabled',async t=>{
 const {page,external}=await fixture(t,{lang:'en'});
 await page.context().grantPermissions(['geolocation'],{origin:'https://chat-location.test'});
 await page.context().setGeolocation({latitude:-15.25,longitude:120.125,accuracy:9});
 await page.evaluate(()=>{delete navigator.geolocation;});
 await page.locator('#host>button').click();const dlg=page.getByRole('dialog');
 await dlg.locator('[data-location-capture]').click();await dlg.getByText('-15.250000, 120.125000').waitFor();
 assert.deepEqual(await page.evaluate(()=>[sent,draft]),[[],[]]);await page.keyboard.press('Escape');
 await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:undefined}));
 await page.locator('#host>button').click();assert.equal(await dlg.locator('[data-location-capture]').isDisabled(),true);
 assert.match(await dlg.locator('[role=status]').innerText(),/unavailable/i);assert.equal(external.length,0);
});

test('button vibration requires an opted-in real click, tolerates unavailable hardware and keeps notification choices independent',async t=>{
 const {page}=await fixture(t,{feedback:true,lang:'en'}),errors=[];page.on('pageerror',error=>errors.push(error.message));
 // Supply a device API only. The real engine evaluates trusted events delivered by Playwright.
 await page.addInitScript(()=>{window.pulses=[];Object.defineProperty(navigator,'vibrate',{configurable:true,value:pattern=>{pulses.push(pattern);return true;}});});
 await page.reload();
 await page.addScriptTag({path:path.join(repo,'modules/platform/push/wow-push-device.js')});
 await page.addScriptTag({path:path.join(repo,'modules/platform/push/wow-device-feedback.js')});
 await page.evaluate(()=>WFDeviceFeedback.mount(host,()=>'en'));
 const haptic=page.getByRole('checkbox',{name:'Button vibration',exact:true}),normal=page.locator('#ordinary');
 assert.equal(await haptic.isChecked(),false);await normal.click();assert.deepEqual(await page.evaluate(()=>pulses),[]);
 await page.getByRole('checkbox',{name:'Notification vibration',exact:true}).uncheck();await page.getByRole('checkbox',{name:'Notification sound',exact:true}).uncheck();
 await haptic.check();await page.evaluate(()=>ordinary.click());assert.deepEqual(await page.evaluate(()=>pulses.filter(n=>n!==0)),[]);
 await normal.dblclick();const values=await page.evaluate(()=>pulses.filter(n=>Array.isArray(n)||n>0));assert.equal(values.length,1);assert(values[0]>=1&&values[0]<=24);
 await page.evaluate(()=>WFDeviceFeedback.alert());assert.deepEqual(await page.evaluate(()=>pulses.filter(n=>Array.isArray(n)||n>0)),values);
 const prefs=await page.evaluate(()=>JSON.parse(localStorage.getItem('wf-device-feedback-v1')));assert.equal(prefs.haptics,true);assert.equal(prefs.sound,false);assert.equal(prefs.vibration,false);
 const state=await page.evaluate(async()=>WFPushDevice.create(indexedDB).read());assert.equal(state.feedback.sound,false);assert.equal(state.feedback.vibration,false);
 for(const [action,pulse] of [['record-start',22],['record-stop',16]]){
  await normal.evaluate((button,action)=>{button.dataset.wfHaptic=action;},action);
  await page.waitForTimeout(125);const before=await page.evaluate(()=>pulses.length);await normal.click();
  assert.deepEqual(await page.evaluate(index=>pulses.slice(index),before),[pulse],'recording actions produce one preference-controlled pulse');
 }
 await page.reload();await page.addScriptTag({path:path.join(repo,'modules/platform/push/wow-device-feedback.js')});await page.evaluate(()=>WFDeviceFeedback.mount(host,()=>'en'));assert.equal(await haptic.isChecked(),true);
 await haptic.uncheck();assert(await page.evaluate(()=>pulses.includes(0)));await normal.click();assert.deepEqual(await page.evaluate(()=>pulses.filter(n=>Array.isArray(n)||n>0)),[]);
 await haptic.check();await page.evaluate(()=>{
  ordinary.addEventListener('click',()=>{
    Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));WFDeviceFeedback.alert();
  },{once:true});
 });
 await normal.click();assert.deepEqual(await page.evaluate(()=>pulses.slice(-2)),[12,0]);
 await page.evaluate(()=>{delete document.hidden;Object.defineProperty(navigator,'vibrate',{value:()=>{throw Error('hardware unavailable');},configurable:true});});
 await page.waitForTimeout(130);await normal.click();
 await page.evaluate(()=>{Object.defineProperty(navigator,'vibrate',{value:undefined,configurable:true});host.replaceChildren();WFDeviceFeedback.mount(host,()=>'en');});
 assert.equal(await page.getByRole('checkbox',{name:/Button vibration/}).isDisabled(),true);assert.match(await page.locator('#host').innerText(),/unavailable|unsupported/i);assert.deepEqual(errors,[]);
});

test('existing device mute, volume and touch sound survive the haptics upgrade and worker binding repair',async t=>{
 const {page}=await fixture(t,{feedback:true,lang:'en'});
 await page.evaluate(()=>localStorage.setItem('wf-device-feedback-v1',JSON.stringify({sound:false,vibration:false,touch:true,volume:18})));
 await page.addScriptTag({path:path.join(repo,'modules/platform/push/wow-push-device.js')});
 await page.addScriptTag({path:path.join(repo,'modules/platform/push/wow-device-feedback.js')});
 await page.evaluate(()=>WFDeviceFeedback.mount(host,()=>'en'));
 assert.equal(await page.getByRole('checkbox',{name:'Button sounds',exact:true}).isChecked(),true);
 assert.equal(await page.getByRole('checkbox',{name:/Button vibration/}).isChecked(),false);
 assert.equal(await page.getByRole('slider').inputValue(),'18');
 assert.deepEqual(await page.evaluate(async()=>(await WFPushDevice.create(indexedDB).read()).feedback),{sound:false,vibration:false});
});
