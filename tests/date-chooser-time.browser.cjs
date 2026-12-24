'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path'),base=path.resolve(__dirname,'..');
for(const engine of [chromium,webkit])test('Local accounting clock respects civil dates, minute steps, scheduling and DST in '+engine.name(),async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const page=await browser.newPage({timezoneId:'America/New_York',locale:'ar',isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block',viewport:{width:320,height:690}});
 page.setDefaultTimeout(4500);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='https://date.test')return r.abort();
   if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl" data-mark-app="accounting"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@font-face{font-family:Alex;src:url(/chat/fonts/alexandria.woff2)}html{--mk-fill:#874f3c;--mk-ink:#80442f;--mk-line:#e6d4c9;--mk-tint:#f8ebe4;--text:#302520;--text2:#695f59;font:15px Alex,sans-serif}body{background:#f8f6f4;margin:20px}input{min-height:44px}[data-theme=dark]{--mk-tint:#40302a;--mk-ink:#f2bda3;--mk-line:#645048;--text:#f5f0ec;--text2:#c4baba;--card:#1e2022;color-scheme:dark}</style><body><div class="wf-fin"><label>موعد التسعير<input name="at" type="datetime-local" value="2028-02-28T23:45" required></label></div></body></html>'});
   if(u.pathname==='/chat/fonts/alexandria.woff2')return r.fulfill({path:path.join(base,u.pathname)});
   return r.abort();
 });
 await page.clock.setFixedTime(new Date('2028-02-29T04:50:00Z')); // 23:50 on Feb 28 in New York.
 await page.goto('https://date.test/');
 await page.evaluate(()=>{
   window.WFBusinessApp='accounting';
   window.changes=[];
   const field=document.querySelector('[name=at]');
   for(const ev of ['input','change'])field.addEventListener(ev,e=>changes.push([e.type,e.target.value]));
   window.WFAccountAccess={can:()=>true};
   window.requests=[];
   window.WFCloud={getSnapshot:()=>({authenticated:true,workspaceId:'sample',userId:'sample',authGeneration:1}),can:()=>true,
    request:async action=>{requests.push(action);return {contact:{email:'sample@example.test'},providers:{email:true},items:[]}}};
 });
 await page.addStyleTag({path:path.join(base,'modules/business-apps/date-chooser.css')});
 for(const js of ['modules/business-apps/date-chooser.js','statement-delivery.js'])await page.addScriptTag({path:path.join(base,js)});
 const at=page.locator('[name=at]'),dlg=page.locator('#wfDateChooser[open]'),hour=dlg.locator('.wd-hour'),minute=dlg.locator('.wd-minute'),apply=dlg.locator('.wd-apply');
 const snap=async name=>{
   await page.evaluate(()=>document.fonts.ready);
   assert.deepEqual(await dlg.evaluate(n=>{
     const hit=selector=>{const el=n.querySelector(selector),r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
     return [n.scrollWidth<=n.clientWidth+1,n.scrollHeight<=n.clientHeight+1,hit('.wd-hour'),hit('.wd-minute'),hit('.wd-apply'),hit('.wd-close')];
   }),[true,true,true,true,true,true],name);
   if(process.env.WOW_CALENDAR_SHOTS)await dlg.screenshot({path:path.join(process.env.WOW_CALENDAR_SHOTS,engine.name()+'-clock-'+name+'.png')});
 };
 await at.tap();await dlg.waitFor();
 assert.equal(await hour.inputValue(),'23');assert.equal(await minute.inputValue(),'45');
 assert.equal(await dlg.locator('[aria-current=date]').getAttribute('data-day'),'2028-02-28');
 await dlg.locator('[data-day="2028-02-29"]').tap();await hour.selectOption('00');await minute.selectOption('05');
 await snap('phone');
 assert.equal(await at.inputValue(),'2028-02-28T23:45');
 await page.keyboard.press('Escape');assert.deepEqual(await page.evaluate(()=>changes),[]);
 await at.evaluate(el=>{el.min='2028-02-28T23:45';el.max='2028-02-29T00:30';el.step='900'});
 await at.tap();await dlg.locator('[data-day="2028-02-29"]').tap();
 assert.ok(await apply.isDisabled());await hour.selectOption('00');await minute.selectOption('06');assert.ok(await apply.isDisabled());
 await minute.selectOption('15');await apply.tap();
 assert.equal(await at.inputValue(),'2028-02-29T00:15');
 assert.deepEqual(await page.evaluate(()=>changes),[['input','2028-02-29T00:15'],['change','2028-02-29T00:15']]);
 await at.evaluate(el=>{el.min='';el.max='';el.step='60';el.value='2028-03-12T01:45'});
 await at.tap();await hour.selectOption('02');assert.ok(await apply.isDisabled());
 await hour.selectOption('03');await apply.tap();
 assert.equal(await at.inputValue(),'2028-03-12T03:45');
 await page.setViewportSize({width:740,height:320});
 await at.tap();await snap('landscape');await dlg.locator('.wd-close').tap();
 await page.setViewportSize({width:712,height:1067});
 await page.evaluate(()=>{
   document.documentElement.dataset.theme='dark';
   WFStatementDelivery.open({file:new Blob([]),companyId:'fixture',language:'ar',reportTitle:'test'});
 });
 const schedule=page.locator('.wsa-delivery [type=datetime-local]');
 await schedule.tap();await dlg.waitFor();
 assert.equal(await dlg.locator('[aria-pressed=true][data-day]').getAttribute('data-day'),'2028-02-29');
 assert.equal(await hour.inputValue(),'00');assert.equal(await minute.inputValue(),'20');
 await snap('schedule');
 await dlg.locator('.wd-jump').nth(1).tap();assert.ok(await apply.isDisabled());
 await dlg.locator('.wd-shortcuts .wd-type').tap();await dlg.locator('.wd-typed').fill('٣١/١٢/٢٠٢٨');
 await hour.selectOption('23');await minute.selectOption('59');await apply.tap();
 assert.equal(await schedule.inputValue(),'2028-12-31T23:59');
 await schedule.tap();await dlg.locator('.wd-next').tap();await dlg.locator('[data-day="2029-01-01"]').tap();
 await hour.selectOption('00');await minute.selectOption('00');await apply.tap();
 assert.equal(await schedule.inputValue(),'2029-01-01T00:00');
 await schedule.tap();await page.evaluate(()=>document.querySelector('.wsa-delivery').close());
 await dlg.waitFor({state:'hidden'});
 assert.deepEqual(await page.evaluate(()=>requests),['statement.list']);
 await page.evaluate(()=>{document.documentElement.lang='fr';document.documentElement.dir='ltr'});
 await at.tap();assert.equal(await minute.getAttribute('aria-label'),'Minute');await dlg.locator('.wd-close').tap();
 assert.deepEqual(errors,[]);
});
