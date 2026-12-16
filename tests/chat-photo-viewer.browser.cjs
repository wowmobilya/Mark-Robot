'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {prepare,launch,screenshot,webKit}=require('./fixtures/chat-reentry.cjs');
test('one tap shows an authorized photo, touch and keyboard zoom, and video filenames remain visible',async t=>{
 const browser=await launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(6000);
 const png=Buffer.from(await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=600;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#c1e3dd';ctx.fillRect(0,0,900,600);
  ctx.fillStyle='#196d62';ctx.fillRect(100,150,700,300);ctx.fillStyle='white';ctx.font='70px sans-serif';ctx.fillText('WOW',350,325);
  return canvas.toDataURL().split(',')[1];
 }),'base64');
 const clip=fs.readFileSync(path.join(__dirname,'fixtures/one-second-pattern.webm'));
 const name='عرض غرفة المعيشة 2026 - نموذج 184.webm';
 const samples=[['image','image/png','photo.png',png],['video','video/webm',name,clip]].map(([kind,mime,name,bytes])=>
  ({id:crypto.randomUUID(),kind,mime,name,bytes:bytes.length,digest:crypto.createHash('sha256').update(bytes).digest('hex')}));
 await page.route('https://private.test/storage/**',r=>{
  const photo=r.request().url().includes(samples[0].id);
  return r.fulfill({contentType:photo?'image/png':'video/webm',body:photo?png:clip,headers:{'access-control-allow-origin':'*'}});
 });
 await prepare(page,{lang:'ar',samples});
 const video=page.locator('[data-media-kind=video]'),caption=video.locator('.wf-chat-media-caption');
 assert.equal(await caption.innerText(),name);
 assert(await caption.evaluate(c=>c.offsetHeight>0&&c.scrollWidth<=c.clientWidth+1&&
  c.getBoundingClientRect().top>=c.parentNode.querySelector('video').getBoundingClientRect().bottom-1));
 await screenshot(page,'chat-media-name');
 await video.tap();
 assert.equal(await page.locator('.wf-chat-video-viewer header h3').innerText(),name);
 assert.equal(await page.locator('.wf-chat-video-viewer video').getAttribute('aria-label'),name);
 await page.keyboard.press('Escape');
 const card=page.locator('[data-media-kind=image]'),d=page.locator('.wf-chat-photo-viewer[open]'),stage=d.locator('.wf-chat-photo-stage');
 const ready=async()=>page.waitForFunction(()=>document.querySelector('.wf-chat-photo-viewer img')?.naturalWidth===900);
 await card.tap();await ready();
 assert(await d.evaluate(el=>el.offsetWidth===innerWidth&&el.offsetHeight===innerHeight&&el.scrollWidth===el.clientWidth));
 await screenshot(page,'chat-media-photo');
 const zoom=()=>stage.getAttribute('data-zoomed');
 await stage.tap();await stage.tap();assert.equal(await zoom(),'true');
 await page.keyboard.press('0');assert.equal(await zoom(),'false');
 if(!webKit){
  const session=await page.context().newCDPSession(page);
  const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((x,id)=>({x,y:395,id}))});
  await touch('touchStart',[130,260]);await touch('touchMove',[40,350]);await touch('touchEnd',[]);
  assert.equal(await zoom(),'true');
  await touch('touchStart',[190]);await touch('touchMove',[260]);await touch('touchEnd',[]);
  assert(await d.locator('img').evaluate(img=>new DOMMatrix(getComputedStyle(img).transform).m41>0));
  await page.keyboard.press('0');
  await stage.evaluate(el=>el.focus());
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:200,y:350}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:200,y:530}]});
  await touch('touchEnd',[]);
  await d.waitFor({state:'detached'});await card.press('Enter');await ready();
 }
 for(const [width,height] of [[320,568],[844,390],[768,1024],[1280,800]]){
  await page.setViewportSize({width,height});
  assert(await d.evaluate(el=>el.scrollWidth===el.clientWidth&&el.querySelector('img').clientHeight>100&&
    [...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44)));
 }
 await page.keyboard.press('+');assert.equal(await zoom(),'true');
 await page.keyboard.press('Escape');await d.waitFor({state:'detached'});
 assert.equal(await card.count(),1);
 await card.press('Enter');await ready();
 await page.evaluate(()=>{window.allowed=false;dispatchEvent(new Event('wf-account-access-change'));});
 await d.waitFor({state:'detached'});
});
