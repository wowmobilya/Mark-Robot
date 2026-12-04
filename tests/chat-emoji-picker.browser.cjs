'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),asset=path.join(root,'modules/chat/emoji-data-18.json');
const catalog=JSON.parse(fs.readFileSync(asset,'utf8'));
const origin='https://emoji-picker.test';

test('the shipped Unicode catalog keeps all fully qualified sequences and their provenance',()=>{
  const entries=Object.values(catalog.groups).flat();
  assert.equal(catalog.version,'18.0');
  assert.equal(catalog.source,'https://www.unicode.org/Public/18.0.0/emoji/emoji-test.txt');
  assert.match(catalog.sourceSha256,/^[a-f0-9]{64}$/u);
  assert.match(fs.readFileSync(path.join(root,'modules/chat/emoji-data-LICENSE.txt'),'utf8'),/UNICODE LICENSE V3/);
  assert.equal(Object.keys(catalog.groups).length,9);
  assert.equal(entries.length,3963);
  assert.equal(new Set(entries.map(([value])=>value)).size,entries.length);
  for(const emoji of ['👩🏾‍💻','🇹🇷','🙂‍↔️','❤️'])
    assert(entries.some(([value])=>value===emoji),'catalog keeps '+emoji);
});

async function openFixture(t,response){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{headless:true,executablePath:process.env.CHROMIUM_PATH}:{});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:650}});
  page.setDefaultTimeout(6000);
  await page.route(origin+'/',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body><section id="page-chat"><section class="wf-chat"><textarea id="draft">قبل بعد</textarea><details class="wf-chat-emoji-picker"><summary>إيموجي</summary><div class="wf-chat-emoji-menu"></div></details></section></section></body></html>`}));
  await page.route(origin+'/modules/chat/emoji-data-18.json',response);
  await page.goto(origin+'/');
  for(const css of ['styles.css'])await page.addStyleTag({path:path.join(root,'modules/chat',css)});
  await page.addScriptTag({path:path.join(root,'modules/chat/emoji-picker.js')});
  await page.evaluate(()=>{
    const group=document.querySelector('details'),menu=group.querySelector('div'),owner=document.querySelector('#draft');
    owner.setSelectionRange(4,4);
    WFChatEmojiPicker.attach({group,menu,owner,fallback:['👍','😂'],locale:'ar',insert(value){
      owner.setRangeText(value,owner.selectionStart,owner.selectionEnd,'end');
      group.open=false;owner.focus();return true;
    }});
  });
  return page;
}

test('the Arabic composer downloads once on opening, searches and inserts a full emoji sequence at the caret',async t=>{
  let requests=0,release;
  const hold=new Promise(resolve=>{release=resolve;});
  const page=await openFixture(t,async route=>{requests++;await hold;await route.fulfill({path:asset,contentType:'application/json'});});
  assert.equal(requests,0);
  await page.getByText('إيموجي',{exact:true}).click();
  await page.locator('[data-emoji="👍"]').waitFor();
  const search=page.getByRole('searchbox');
  assert.equal(await search.isDisabled(),true);
  release();
  const animals=page.getByRole('button',{name:'الحيوانات والطبيعة'});
  await animals.click();
  const grid=page.locator('.wf-chat-emoji-grid');
  assert.equal(await grid.getByRole('button').count(),54);
  const layout=await page.locator('.wf-chat-emoji-menu').evaluate(panel=>{
    const r=panel.getBoundingClientRect(),cell=panel.querySelector('[data-emoji]').getBoundingClientRect();
    return {panelHeight:r.height,panelWidth:r.width,cellWidth:cell.width,cellHeight:cell.height};
  });
  assert(layout.panelHeight<=313&&layout.panelWidth<=320,JSON.stringify(layout));
  assert(layout.cellWidth>=44&&layout.cellHeight>=44,JSON.stringify(layout));
  const first=await grid.getByRole('button').first().getAttribute('data-emoji');
  await page.getByRole('button',{name:'التالي',exact:true}).click();
  assert.notEqual(await grid.getByRole('button').first().getAttribute('data-emoji'),first);
  assert.equal(await grid.getByRole('button').count(),54);
  assert.equal(await page.locator('details').evaluate(node=>node.open),true);
  await search.fill('woman technologist medium-dark');
  const choice=grid.locator('[data-emoji="👩🏾‍💻"]');
  await choice.click();
  assert.equal(await page.locator('#draft').inputValue(),'قبل 👩🏾‍💻بعد');
  assert.equal(await page.locator('details').evaluate(node=>node.open),false);
  await page.getByText('إيموجي',{exact:true}).click();
  await page.getByRole('button',{name:'الأخيرة',exact:true}).click();
  assert.equal(await grid.getByRole('button').first().getAttribute('data-emoji'),'👩🏾‍💻');
  assert.equal(requests,1);
});

test('the composer keeps common emoji if the public catalog is unavailable and retries only on demand',async t=>{
  let requests=0;
  const page=await openFixture(t,route=>++requests===1?route.fulfill({status:503}):route.fulfill({path:asset,contentType:'application/json'}));
  await page.getByText('إيموجي',{exact:true}).click();
  await page.getByText('تعذّر تحميل المجموعة الكاملة.',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-emoji="👍"]').isVisible(),true);
  assert.equal(requests,1);
  await page.getByRole('button',{name:'أعد المحاولة'}).click();
  await page.getByRole('button',{name:'الأعلام',exact:true}).waitFor();
  assert.equal(requests,2);
});
