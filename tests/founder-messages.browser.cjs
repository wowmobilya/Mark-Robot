'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{randomUUID}=require('crypto');
const {chromium,webkit}=require('playwright');
const {start,companies,layout,origin}=require('./fixtures/admin-smart.cjs');
const base=path.resolve(__dirname,'..');
function item(fromFounder,text){return {id:randomUUID(),text,fromFounder,senderName:fromFounder?'Mark':'Owner',createdAt:new Date().toISOString()};}
async function setup(t,engine,width,height,lang){
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height},locale:lang,hasTouch:true,isMobile:width<800,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',colorScheme:lang==='ar'?'dark':'light'});
  page.setDefaultTimeout(6000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.addInitScript(()=>{
    window.calls=[];
    Object.defineProperty(window,'WFFounderCalls',{get:()=>({mount:({founder})=>{
      window.calls.push(['mount',founder]);
      return {start(...args){window.calls.push(['start',...args]);},refresh(){window.calls.push(['refresh']);},dispose(){window.calls.push(['dispose']);}};
    }}),set(){}});
  });
  return page;
}

for(const [engine,width,height,lang] of [[chromium,320,640,'ar'],[webkit,820,1180,'fr'],[chromium,1440,900,'en']]){
  test('Private founder thread · '+engine.name()+' '+lang+' · trusted company, retry, history and call handoff',async t=>{
    const page=await setup(t,engine,width,height,lang),id=companies[0].id;
    const writes=[],reads=[],cursor=randomUUID(),older=item(false,'earlier'),m=item(false,'<img src=x> Arabic العربية '+ 'x'.repeat(108));
    let drop=true,wrong=false;
    await start(page,lang,async(b,r)=>{
      if(b.action==='platform.founder.message.list'){
        reads.push(b);
        await r.fulfill({json:{ok:true,workspaceId:wrong?companies[1].id:id,ownerName:'Owner',companyName:'Business',founderName:'Founder',
          messages:b.before?[older,m]:[m],next:b.before?null:cursor}});return true;
      }
      if(b.action==='platform.founder.message.send'){
        writes.push(b);
        if(drop){drop=false;await r.abort();return true;}
        await r.fulfill({json:{ok:true,message:item(true,b.text)}});return true;
      }
      return false;
    });
    await page.evaluate(id=>location.hash='company/'+id,id);
    const launch=page.locator('.platform-tool-contact:visible'),dialog=page.locator('.wfm-dialog[open]');
    await launch.tap();await dialog.locator('.wfm-bubble').waitFor();
    assert.equal(reads[0].workspaceId,id);
    assert.equal(await dialog.locator('img').count(),0);
    assert.equal(await dialog.locator('.wfm-text').innerText(),m.text);
    assert.equal(await dialog.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    await layout(page);
    assert(await dialog.evaluate(d=>[d,...d.querySelectorAll('.wfm-head,.wfm-form,.wfm-content,.wfm-bubble')].every(n=>n.scrollWidth<=n.clientWidth+1)));
    await dialog.locator('.wfm-older').tap();await dialog.locator('.wfm-text').nth(1).waitFor();
    assert.equal(reads.at(-1).before,cursor);
    assert.equal(await dialog.locator('.wfm-text').first().innerText(),older.text);
    const input=dialog.locator('textarea');await input.fill('Hello');await input.press('Shift+Enter');await input.press('Enter');
    await dialog.locator('.wfm-retry').waitFor();assert.equal(writes.length,1);
    assert.equal(writes[0].workspaceId,id);assert.equal(writes[0].text,'Hello');assert.equal((await input.inputValue()).trim(),'Hello');
    await dialog.locator('.wfm-retry').tap();await dialog.locator('[data-mine=true]').waitFor();
    assert.deepEqual(writes[1],writes[0]);assert.equal(await input.inputValue(),'');
    assert.equal(await page.evaluate(()=>calls.filter(c=>c[0]==='start').length),0);
    await dialog.locator('.wfm-video').tap();
    assert.deepEqual(await page.evaluate(()=>calls.at(-1)),['start','video',id]);
    await page.evaluate(()=>dispatchEvent(new Event('wow-founder-call-open')));await dialog.waitFor({state:'detached'});
    wrong=true;
    await page.evaluate(data=>navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{origin:location.origin,data})),
      {type:'wow-founder-open',workspaceId:id,contactId:randomUUID(),kind:'founder.message'});
    await dialog.locator('.wfm-notice:not(:empty)').waitFor();
    assert(await dialog.locator('textarea').isDisabled());assert.equal(await dialog.locator('.wfm-bubble,.wfm-video').count(),0);
    await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  });
}
test('Owner mode · no caller-selected workspace, late response ignored after sign-out',async t=>{
  const page=await setup(t,chromium,390,780,'ar');
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><body></body>'}));
  await page.goto(origin);
  await page.addStyleTag({path:path.join(base,'modules/founder-contact/messages.css')});
  await page.addScriptTag({path:path.join(base,'modules/founder-contact/messages.js')});
  await page.evaluate(({workspaceId,m})=>{
    window.reads=[];window.key='owner';
    window.ui=WFFounderMessages.mount({scope:()=>window.key,lang:'ar',founder:false,request:async(action,body)=>{
      window.reads.push([action,body]);
      if(action.endsWith('.send'))return new Promise(resolve=>window.finish=()=>resolve({message:{...m,text:body.text,fromFounder:false}}));
      return {workspaceId,companyName:'A',founderName:'Mark',ownerName:'Owner',messages:[m],next:null};
    }});
    ui.open('ignored');
  },{workspaceId:randomUUID(),m:item(true,'خبر')});
  await page.locator('.wfm-audio').tap();
  assert.deepEqual(await page.evaluate(()=>calls.at(-1)),['start','audio']);
  await page.locator('.wfm-input').fill('Hi');await page.locator('.wfm-send').tap();
  assert.deepEqual(await page.evaluate(()=>reads[0]),['founder.message.list',{}]);
  assert.deepEqual(await page.evaluate(()=>Object.keys(reads.at(-1)[1]).sort()),['requestId','text']);
  await page.evaluate(()=>{window.key='';ui.refresh();finish();});
  assert.equal(await page.locator('.wfm-dialog').count(),0);
  assert.deepEqual(await page.evaluate(()=>calls.at(-1)),['dispose']);
});
