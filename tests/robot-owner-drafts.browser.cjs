'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {chromium,firefox,webkit}=require('playwright');
const path=file=>join(__dirname,'..',file);

for (const engine of [chromium,firefox,webkit]) test('Private, editable WOW Robot drafts in '+engine.name(),async()=>{
  const browser=await engine.launch({headless:true});
  try {
    const context=await browser.newContext({viewport:{width:320,height:720},reducedMotion:'reduce'});
    const page=await context.newPage();
    const errors=[], requests=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',req=>requests.push(req.url()));
    await context.route('**/*',route=>route.abort());
    page.setDefaultTimeout(3500);
    await page.setContent(`<html data-wow-edition="management"><style>*{box-sizing:border-box}</style>
      <dialog open id="wowOwnerGuide" class="ms-dialog mg-window"><div class="mg-host">
      <section class="mg-guide"><div class="mg-head">WOW Robot</div>
      <div class="mg-stage"><div class="mg-review"><div class="mg-editor"></div></div></div></section>
      </div></dialog></html>`);
    for(const file of ['management/dashboard.css','platform/assistant/guide-call.css','management/robot-drafts.css'])
      await page.addStyleTag({path:path(file)});
    await page.addScriptTag({path:path('management/robot-drafts.js')});
    assert.equal(await page.evaluate(()=>typeof window.WOWRobotDrafts),'undefined');
    await page.evaluate(()=>{
      window.WFAndroidEdition={management:true};
      window.current=true;
      window.events=[];
      Object.defineProperty(navigator,'share',{configurable:true,value:async data=>events.push(['share',data])});
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>events.push(['copy',text])}});
      const append=Element.prototype.append;
      Element.prototype.append=function(...nodes){
        const value=append.apply(this,nodes);
        for(const node of nodes) if(node?.tagName==='IFRAME') {
          node.contentWindow.print=()=>events.push(['print',node.contentDocument.body.textContent]);
        }
        return value;
      };
    });
    await page.addScriptTag({path:path('management/robot-drafts.js')});
    async function mount(language,draft){
      await page.evaluate(({language,draft})=>{
        window.controller?.dispose();
        document.documentElement.dir=language==='ar'?'rtl':'ltr';
        window.controller=WOWRobotDrafts.mount({host:document.querySelector('.mg-editor'),draft,language:()=>language,active:()=>window.current});
      },{language,draft});
    }
    const field=key=>page.locator('[data-draft-field="'+key+'"]');
    const action=key=>page.locator('[data-draft-action="'+key+'"]');
    const total=()=>page.locator('[data-draft-total]').textContent();
    const events=()=>page.evaluate(()=>window.events);
    for (const lang of ['ar','tr','ru','en','fr']) {
      await mount(lang,{kind:'proforma'});
      assert.equal(await field('price').inputValue(),'');
      assert.equal(await field('currency').inputValue(),'');
      assert.equal(await page.locator('.mg-draft').getAttribute('lang'),lang);
      assert.equal(await page.locator('.mg-draft').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true,lang);
      await action('copy').click();
      assert.equal(await field('recipient').getAttribute('aria-invalid'),'true');
    }
    await mount('ar',{kind:'proforma',recipient:'عميل تجريبي',currency:'USD',items:[{name:'طاولة',qty:3,price:null}]});
    assert.match(await total(),/—/);
    await action('share').click();
    assert.equal(await field('price').getAttribute('aria-invalid'),'true');
    assert.deepEqual(await events(),[]);
    await field('price').fill('٠٫١٠');
    assert.match(await total(),/0\.30 USD/);
    await action('add').click();
    assert.match(await total(),/—/);
    await field('name').nth(1).fill('<img src=x onerror="alert(1)">');
    await field('qty').nth(1).fill('1,5');
    await field('price').nth(1).fill('1.01');
    assert.match(await total(),/1\.82 USD/);
    await action('copy').click();
    const [[kind,text]]=await events();
    assert.equal(kind,'copy');
    assert.ok(text.includes('1.82 USD'));
    assert.ok(text.includes('<img src=x'));
    await action('print').click();
    assert.equal((await events())[1][0],'print');
    assert.ok((await events())[1][1].includes('1.82 USD'));
    assert.equal(await page.locator('.mg-draft img').count(),0);
    await action('remove').last().click();
    assert.match(await total(),/0\.30 USD/);
    await field('price').fill('0');
    assert.match(await total(),/0\.00 USD/);
    await field('price').fill('-1');
    assert.match(await total(),/—/);
    await field('price').fill('0.335');
    assert.match(await total(),/1\.01 USD/);
    await action('share').click();
    await field('price').fill('0.336');
    assert.equal(await action('confirm').count(),0);
    await action('share').click();
    await action('cancel').click();
    assert.equal((await events()).length,2);
    await page.setViewportSize({width:820,height:820});
    await mount('en',{kind:'message',recipient:'Team A',text:'Review tomorrow'});
    await action('share').click();
    assert.equal((await events()).length,2);
    await field('text').fill('Revised');
    assert.equal(await action('confirm').count(),0);
    await action('share').click();
    await action('confirm').click();
    assert.deepEqual((await events()).at(-1),['share',{text:'Revised'}]);
    await action('share').click();
    await page.evaluate(()=>window.current=false);
    await action('confirm').click();
    assert.equal(await page.locator('.mg-draft').count(),0);
    assert.equal((await events()).length,3);
    await mount('tr',{kind:'message'});
    assert.equal(await page.locator('.mg-draft').count(),0);
    await page.evaluate(()=>{window.current=true;delete navigator.share;Object.defineProperty(navigator,'clipboard',{value:undefined});});
    await mount('fr',{kind:'message',recipient:'Équipe',text:'Bonjour'});
    assert.equal(await action('share').count(),0);
    await action('copy').click();
    assert.equal(await page.locator('.mg-draft-manual').inputValue(),'Bonjour');
    await page.evaluate(()=>{window.current=false;dispatchEvent(new Event('wf-cloud-session-change'));});
    assert.equal(await page.locator('.mg-draft').count(),0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
  } finally {
    await browser.close();
  }
});
