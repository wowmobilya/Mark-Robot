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
        window.controller=WOWRobotDrafts.mount({host:document.querySelector('.mg-editor'),draft,language:()=>language,active:()=>window.current,delivery:window.delivery});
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
    assert.equal(await action('chat').count(),0);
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
    // No external transport. A suggested recipient is not a destination.
    await page.evaluate(()=>{
      window.current=true;
      window.allowed=false;
      const id=i=>'f59c9fe1-536f-4de3-bbf7-91d46079000'+i;
      if (!crypto.randomUUID) {
        let sequence=0;
        Object.defineProperty(crypto,'randomUUID',{value:()=>id(++sequence)});
      }
      window.calls=[];window.sent=[];
      window.roster=[
        {name:'Owner',username:'owner',owner:true,id:id(0)},
        {name:'Maya',username:'maya1',owner:false,id:id(1)},
        {name:'Maya',username:'maya2',owner:false,id:id(2)},
        {name:'Customer',role:'customer',username:'buyer',owner:false,id:id(3)}
      ];
      window.rooms=[{kind:'group',id:id(4),name:'Assembly'},{kind:'team',id:id(5),name:''},{kind:'direct',name:'Buyer',id:id(6)}];
      window.delivery={
        allowed:()=>window.allowed,
        request:async(action,payload)=>{
          window.calls.push([action,payload]);
          if(action==='chat.people'&&payload.staffOnly===true)return {people:window.roster.filter(p=>p.username.includes(payload.query))};
          if(action==='chat.rooms')return {rooms:window.rooms};
          if(action==='chat.direct')return {roomId:id(7)};
          if(action==='chat.send'){
            if(window.defer)return new Promise(resolve=>window.complete=resolve);
            if(window.badReceipt)return {queued:true,id:'123'};
            return {id:'998877'};
          }
          throw Error(action);
        },
        onSent:info=>window.sent.push(info)
      };
    });
    const sample={kind:'message',recipient:'Maya',text:'  جاهز للشحن  '};
    const recipients=page.locator('.mg-destination');
    const calls=action=>page.evaluate(action=>window.calls.filter(([name])=>name===action).map(([,data])=>data),action);
    const sent=()=>page.evaluate(()=>window.sent);
    await mount('ar',sample);
    assert.equal(await action('chat').count(),0);
    await page.evaluate(()=>window.allowed=true);
    await mount('en',{kind:'proforma'});
    assert.equal(await action('chat').count(),0);
    await page.setViewportSize({width:320,height:720});
    for (const lang of ['en','tr','ru','fr','ar']) {
      await mount(lang,sample);
      await action('chat').click();
      await recipients.first().waitFor();
      assert.equal(await recipients.count(),4);
      assert.equal(await page.locator('.mg-draft').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true,lang);
      await action('cancel').click();
    }
    assert.deepEqual(await calls('chat.send'),[]);
    await action('chat').click();
    await field('search').fill('maya2');
    await recipients.filter({hasText:'@maya2'}).click();
    assert.match(await page.locator('.mg-draft-to').textContent(),/@maya2/);
    assert.deepEqual(await calls('chat.direct'),[]);
    await field('text').fill('راجع الطلب');
    assert.equal(await action('send').count(),0);
    await action('chat').click();
    await recipients.filter({hasText:'@maya2'}).click();
    await page.evaluate(()=>window.roster[2].name='Changed');
    await action('send').click();
    assert.deepEqual(await calls('chat.direct'),[]);
    assert.deepEqual(await sent(),[]);
    await action('chat').click();
    await recipients.filter({hasText:'@maya1'}).click();
    await page.evaluate(()=>window.badReceipt=true);
    await action('send').click();
    assert.deepEqual(await calls('chat.direct'),[{targetId:'f59c9fe1-536f-4de3-bbf7-91d460790001'}]);
    assert.deepEqual(await sent(),[]);
    await page.evaluate(()=>window.badReceipt=false);
    await action('send').click();
    const [first,second]=await calls('chat.send');
    assert.equal(first.roomId,'f59c9fe1-536f-4de3-bbf7-91d460790007');
    assert.equal(first.draftRevision,null);
    assert.match(first.requestId,/^[a-f0-9-]{36}$/i);
    assert.deepEqual(first,second);
    assert.deepEqual(await sent(),[{kind:'message',text:'راجع الطلب',recipient:'Maya · @maya1'}]);
    assert.equal(await action('chat').isVisible(),false);
    await field('recipient').fill('Maya');
    await action('chat').click();
    await recipients.filter({hasText:'@maya1'}).click();
    assert.equal(await action('send').count(),0);
    assert.equal((await calls('chat.send')).length,2);
    await field('text').fill('مرحبا');
    await action('chat').click();
    await recipients.filter({hasText:'Assembly'}).click();
    await action('send').click();
    const group=(await calls('chat.send')).at(-1);
    assert.equal(group.roomId,'f59c9fe1-536f-4de3-bbf7-91d460790004');
    assert.notEqual(group.requestId,first.requestId);
    assert.equal((await sent()).length,2);
    await mount('en',sample);
    await action('chat').click();
    await recipients.filter({hasText:'Company team'}).click();
    await page.evaluate(()=>window.allowed=false);
    await action('send').click();
    assert.equal((await calls('chat.send')).length,3);
    await page.evaluate(()=>{window.allowed=true;window.defer=true;});
    await mount('en',sample);
    await action('chat').click();
    await recipients.filter({hasText:'Company team'}).click();
    await action('send').click();
    assert.equal(await action('send').isDisabled(),true);
    assert.equal((await calls('chat.send')).at(-1).roomId,'f59c9fe1-536f-4de3-bbf7-91d460790005');
    await page.evaluate(()=>{window.current=false;dispatchEvent(new Event('wf-cloud-session-change'));window.complete({id:'456'});});
    assert.equal(await page.locator('.mg-draft').count(),0);
    assert.equal((await sent()).length,2);
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
  } finally {
    await browser.close();
  }
});
