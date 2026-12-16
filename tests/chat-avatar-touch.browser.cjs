'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const crypto=require('node:crypto');
const {prepare}=require('./fixtures/chat-reentry.cjs');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');

for(const engine of [chromium,webkit])test('Chat avatar zoom and nonblocking save · '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const photo=Buffer.from(await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=920;canvas.height=610;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#196d62';ctx.fillRect(0,0,920,610);
    ctx.fillStyle='white';ctx.fillRect(210,130,220,220);
    return canvas.toDataURL().split(',')[1];
  }),'base64');
  await page.route('https://chat.test/',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
    <html dir="rtl" lang="ar"><meta name="viewport" content="width=device-width,initial-scale=1">
    <main id="page-chat" class="active wf-module-page"><div class="wf-ops-body"></div></main></html>`}));
  await page.route('https://storage.test/**',r=>r.fulfill({contentType:'image/png',body:photo}));
  await page.goto('https://chat.test/');
  for(const file of ['modules/files/styles.css','modules/chat/styles.css'])await page.addStyleTag({path:path.join(root,file)});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])
    await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(()=>{
    window.WFMarkChatApp=true;window.WOW_CLOUD_CONFIG={projectUrl:'https://storage.test'};
    const me={id:crypto.randomUUID(),role:'owner',name:'Hasan',username:'hasan',status:''};
    const peer={id:crypto.randomUUID(),name:'Marwa',avatar:crypto.randomUUID()};
    const room={id:crypto.randomUUID(),kind:'direct',name:peer.name,peer};
    window.uploads=0;window.saves=0;window.active=true;
    const api={can:()=>active,getSession:()=>({authenticated:true,currentAccount:me,userId:me.id}),
      async request(action,data){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms')return {rooms:[room]};
        if(action==='chat.feed')return {messages:[],prefs:{wallpaper:'plain'}};
        if(action==='chat.members')return {members:[]};
        if(action==='chat.asset')return {url:'https://storage.test/storage/v1/object/sign/mark-robot-private/avatar.png',expiresAt:new Date(Date.now()+60000).toISOString()};
        if(action==='chat.upload'){
          window.uploads++;await new Promise(resolve=>window.finish=resolve);
          return {asset:{id:crypto.randomUUID()}};
        }
        if(action==='chat.profile'){window.saves++;return {me:{...me,avatar:data.assetId}};}
        return {};
      }};
    window.chat=WFChat.mount({container:document.querySelector('.wf-ops-body'),api,lang:'ar',params:{roomId:room.id}});
  });
  const viewer=page.locator('.wf-chat-photo-viewer[open]'),stage=viewer.locator('.wf-chat-photo-stage');
  await page.locator('.wf-chat-contact-trigger').tap();
  const contact=page.locator('.wf-chat-contact-profile [role=button]');
  await contact.tap();
  assert.equal(await viewer.locator('img[src]').count(),0,'signed source stays in the parent');
  assert.equal(await stage.locator('canvas').count(),1);
  if(engine===chromium){
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,xs)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:390,id}))});
    await touch('touchStart',[135,255]);await touch('touchMove',[46,344]);await touch('touchEnd',[]);
    assert.equal(await stage.getAttribute('data-zoomed'),'true');
    await touch('touchStart',[190]);await touch('touchMove',[245]);await touch('touchCancel',[]);
    const position=()=>stage.locator('canvas').evaluate(c=>new DOMMatrix(getComputedStyle(c).transform).m41);
    assert.ok(await position()>0);
    await touch('touchStart',[245]);await touch('touchMove',[140]);await touch('touchEnd',[]);
    assert.ok(await position()<0);
  }else{
    await stage.tap();await stage.tap();
    assert.equal(await stage.getAttribute('data-zoomed'),'true');
  }
  await page.keyboard.press('Escape');await viewer.waitFor({state:'detached'});
  assert.equal(await contact.evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('Escape');await contact.waitFor({state:'detached'});
  await page.locator('.wf-chat-head .wf-chat-more-tools>summary').tap();
  await page.getByRole('button',{name:'إعدادات المحادثة',exact:true}).tap();
  await page.locator('.wf-chat-profile-entry').first().tap();
  const editor=page.locator('.wf-chat-avatar-control'),save=page.getByRole('button',{name:'حفظ',exact:true});
  const choose=async name=>editor.locator('input[type=file]').setInputFiles({
    name,mimeType:'image/png',buffer:Buffer.concat([photo,Buffer.alloc(128*1024)])});
  await choose('first.png');
  const preview=editor.locator('.wf-chat-avatar-preview[role=button]');
  await preview.waitFor();assert.equal(await page.evaluate(()=>uploads),0);
  const url=await preview.locator('img').getAttribute('src');assert.match(url,/^blob:/);
  await save.tap();await page.waitForFunction(()=>uploads===1);
  assert.ok(await editor.locator('progress').isVisible());
  await preview.tap();await page.keyboard.press('+');assert.equal(await stage.getAttribute('data-zoomed'),'true');
  await page.keyboard.press('Escape');await viewer.waitFor({state:'detached'});
  await choose('second.png');
  await page.evaluate(()=>finish());await page.waitForFunction(()=>!document.querySelector('.wf-chat-avatar-control progress:not([hidden])'));
  assert.equal(await page.evaluate(()=>saves),0,'the earlier upload cannot commit over a new selection');
  assert.equal(await page.evaluate(url=>fetch(url).then(()=>true,()=>false),url),false);
  await save.tap();await page.waitForFunction(()=>uploads===2);
  await page.evaluate(()=>finish());await editor.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>saves),1);
  await page.locator('.wf-chat-contact-trigger').tap();await contact.tap();
  await page.evaluate(()=>{window.active=false;dispatchEvent(new Event('wf-account-access-change'));});
  await viewer.waitFor({state:'detached'});assert.deepEqual(errors,[]);
});

test('Message photo zoom survives the transition from visible thumbnail to verified file',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(6000);
  const photo=Buffer.from(await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=900;canvas.height=600;
    return canvas.toDataURL().split(',')[1];
  }),'base64');
  let finish;
  const delayed=new Promise(resolve=>{finish=resolve;});
  await page.route('https://private.test/storage/**',async r=>{
    if(r.request().resourceType()==='fetch')await delayed;
    return r.fulfill({contentType:'image/png',body:photo,headers:{'access-control-allow-origin':'*'}});
  });
  await prepare(page,{lang:'ar',samples:[{id:crypto.randomUUID(),kind:'image',name:'sample.png',
    mime:'image/png',bytes:photo.length,digest:crypto.createHash('sha256').update(photo).digest('hex')}]});
  await page.locator('[data-media-kind=image][data-media-state=ready]').tap();
  const stage=page.locator('.wf-chat-photo-stage');
  await stage.locator('canvas').waitFor();await page.keyboard.press('+');
  assert.equal(await stage.getAttribute('data-zoomed'),'true');
  assert.ok(await stage.locator('progress').isVisible());finish();
  await stage.locator('canvas').waitFor({state:'detached'});
  assert.equal(await stage.locator('img').evaluate(n=>new DOMMatrix(getComputedStyle(n).transform).m11),1.5);
});
