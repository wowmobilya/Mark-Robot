'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const {pending}=require('../modules/chat/delivery.js');
const root=path.resolve(__dirname,'..');

test('delivery follow-up uses valid saved dates and excludes delivered or archived records',()=>{
  const rows=pending([
    {id:4,deliveryDate:'2026-03-04',delivered:true},
    {id:5,deliveryDate:'2026-02-31'},
    {id:6,deliveryDate:'2026-03-06',archived:true},
    {id:3,deliveryDate:'2026-03-06'},
    {id:2,deliveryDate:'2026-03-04',invNo:'M92'},
    {id:1,deliveryDate:'2026-03-02'}
  ],'2026-03-04');
  assert.deepEqual(rows.map(r=>[r.id,r.state]),[[1,'overdue'],[2,'today'],[3,'upcoming']]);
  assert.equal(rows[1].number,'M92');
});

test('Mark Smart Mode opens as a separate chat page and gates invoice access',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:650}});
  await page.route('https://smart-chat.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><body><section id="page-chat" class="page active"><div id="app"></div></section></body></html>'}));
  await page.goto('https://smart-chat.test/');
  for(const file of ['mark-night.css','ui-identity.css','modules/chat/styles.css','modules/chat/settings.css'])await page.addStyleTag({path:path.join(root,file)});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/settings.js','modules/chat/delivery.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(()=>{
    const me={id:crypto.randomUUID(),name:'Owner',role:'owner'};
    const workspaceId=crypto.randomUUID();
    window.allowInvoices=true;
    window.invoiceRows=[{id:11,deliveryDate:'2020-01-01',invNo:'MARK-11'},{id:13,deliveryDate:'2099-01-01',invNo:'MARK-13'}];
    window.opened=[];
    window.copied=[];
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>copied.push(text)}});
    window.WFOperations={state:()=>({invoices:invoiceRows})};
    window.previewSaved=id=>opened.push(id);
    const api={
      can:permission=>permission!=='invoices.view'||window.allowInvoices,
      getSession:()=>({authenticated:true,userId:me.id,workspaceId,currentAccount:me}),
      async request(action){if(action==='chat.init')return {me};if(action==='chat.rooms')return {rooms:[]};return {};}
    };
    WFChat.mount({api,container:document.querySelector('#app'),lang:'ar'});
  });
  const more=page.locator('.wf-chat-dock [data-tab="more"]');
  const smart=page.getByRole('region',{name:'وضع مارك الذكي'});
  await more.click();
  await page.locator('[data-setting=smart]').click();
  await smart.waitFor();
  assert.equal(await smart.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  const search=smart.getByRole('searchbox',{name:'ابحث برقم الفاتورة'});
  await search.fill('mark-١٣');
  assert.equal(await smart.getByText('MARK-13').count(),1);
  assert.equal(await smart.getByText('MARK-11').count(),0);
  await search.fill('unavailable');
  assert.equal(await smart.getByText('ما في فواتير مطابقة للبحث.').isVisible(),true);
  await search.clear();
  await smart.getByRole('button',{name:/متأخرة/}).click();
  assert.equal(await smart.getByText('MARK-11').count(),1);
  assert.equal(await smart.getByText('MARK-13').count(),0);
  await smart.getByRole('button',{name:'عرض الفاتورة'}).click();
  assert.deepEqual(await page.evaluate(()=>opened),[11]);
  await smart.getByRole('button',{name:'نسخ نص التذكير'}).click();
  assert.match(await page.evaluate(()=>copied[0]),/MARK-11.*متأخرة/);
  await page.evaluate(()=>{
    invoiceRows[0].delivered=true;
    dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['invoices']}}));
  });
  await smart.getByText('MARK-11').waitFor({state:'detached'});
  await smart.getByRole('button',{name:/قادمة/}).click();
  assert.equal(await smart.getByText('MARK-13').count(),1);
  await page.evaluate(()=>{
    window.allowInvoices=false;
    dispatchEvent(new Event('wf-account-access-change'));
  });
  await smart.waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(()=>opened),[11]);
  await more.click();
  assert.equal(await page.locator('[data-setting=smart]').count(),0);
});
