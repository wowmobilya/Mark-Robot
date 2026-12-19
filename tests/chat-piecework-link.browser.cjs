'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
for(const engine of [chromium,webkit])test(engine.name()+' production link follows late grants and revocation in the open chat page',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:520},hasTouch:true});
  await page.setContent('<main dir="rtl"></main>');
  await page.addScriptTag({path:path.resolve(__dirname,'../modules/chat/settings.js')});
  await page.evaluate(()=>{
    window.WFMarkChatApp=true;
    window.WFPieceworkWorker={chatItem:()=>window.enabled?{id:'piecework',title:'تسجيل إنتاجي',description:window.section,onSelect(){window.opens++;}}:null};
    window.opens=0;
    window.screenUI=WFChatSettings.create({host:document.querySelector('main'),title:()=>'المزيد',back:()=>'رجوع',
      groups:()=>[{title:'الإعدادات',items:[{id:'chats',title:'المحادثات',onSelect(){}}]}]});
    screenUI.open();
    document.querySelector('[data-setting="chats"]').focus();
  });
  const row=page.locator('[data-setting=piecework]');
  const grant=(name)=>page.evaluate(name=>{
    window.enabled=!!name;window.section=name;
    window.dispatchEvent(new Event('wf-piecework-changed'));
  },name);
  assert.equal(await row.count(),0);
  await grant('CNC');
  assert.equal(await row.count(),1);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.setting),'chats');
  await grant('البوية');
  assert.equal(await row.locator('small').textContent(),'البوية');
  await row.tap();
  assert.equal(await page.evaluate(()=>opens),1);
  await row.focus();await grant('');
  assert.equal(await row.count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.setting),'chats');
  await page.evaluate(()=>screenUI.close());await grant('CNC');
  assert.equal(await row.count(),0);
});
