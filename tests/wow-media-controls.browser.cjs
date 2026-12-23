'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{test}=require('node:test');
const {prepare,launch,webKit,screenshot}=require(path.resolve('tests/fixtures/chat-reentry.cjs'));
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const photo=fs.readFileSync('assets/call-backgrounds/loft.webp'),video=fs.readFileSync('tests/fixtures/one-second-pattern.webm');
const asset=(kind,mime,name,data)=>({id:crypto.randomUUID(),kind,mime,name,bytes:data.length,digest:hash(data)});
const image=asset('image','image/webp','صالة العرض.webp',photo),clip=asset('video','video/webm','فيديو تجريبي.webm',video);
async function setup(t,{lang='ar',mode='good',samples=[image,clip],size=[390,844]}={}){
 const browser=await launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:size[0],height:size[1]},hasTouch:true,isMobile:true,acceptDownloads:true,reducedMotion:lang==='ar'?'reduce':'no-preference'});
 const errors=[];page.setDefaultTimeout(7500);
 page.on('pageerror',e=>errors.push(String(e)));t.after(()=>assert.deepEqual(errors,[]));
 let state=mode,failed=0;
 await page.route(/^https?:/,r=>r.abort());
 await page.route('https://private.test/storage/**',async r=>{
  if(state==='fail'){failed++;return r.fulfill({status:503,headers:{'access-control-allow-origin':'*'}});}
  const isPhoto=r.request().url().includes(image.id);
  return r.fulfill({body:state==='bad-data'?Buffer.alloc(photo.byteLength):isPhoto?photo:video,contentType:isPhoto?'image/webp':clip.mime,headers:{'access-control-allow-origin':'*'}});
 });
 await page.addInitScript(mode=>{window.mode=mode;},mode);
 await prepare(page,{lang,samples,employee:true,beforeOpen:()=>{
  document.documentElement.dataset.wfChatApp='';window.WFMarkChatApp=true;
  const req=WFCloud.request;
  WFCloud.request=async(action,data,...rest)=>{
   if(mode==='denied'&&action==='chat.asset'&&document.querySelector('dialog.wf-chat-photo-viewer[open]')){window.denied=true;throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});}
   const res=await req(action,data,...rest);
   if(mode==='expiring'&&action==='chat.feed')res.messages.forEach(m=>{if(m.asset)m.expiresAt=new Date(Date.now()+120000).toISOString();});
   return res;
  };
  window.urls=new Set();const create=URL.createObjectURL.bind(URL),release=URL.revokeObjectURL.bind(URL);
  URL.createObjectURL=blob=>{const id=create(blob);urls.add(id);return id};
  URL.revokeObjectURL=id=>{urls.delete(id);return release(id)};
  if(mode==='hold'){
   const fetcher=window.fetch;
   window.fetch=(url,opts)=>{
    if(String(url).startsWith('https://private.test/storage/')&&opts?.signal&&document.querySelector('dialog.wf-chat-photo-viewer[open]')){
     window.started=true;
     return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>{window.cancelled=true;reject(new DOMException('','AbortError'));},{once:true}));
    }
    return fetcher(url,opts);
   };
  }
 }});
 const card=kind=>page.locator('[data-media-kind='+kind+']');
 const d=page.locator('dialog.wf-chat-photo-viewer[open]');
 const close=async()=>{await d.locator('header button:not(.wf-chat-media-download)').tap();await d.waitFor({state:'detached'});};
 return {page,card,d,close,setMode:v=>{state=v},failure:()=>failed};
}
async function ready(d,kind){
 const sel=kind==='image'?'img':'video';
 const media=d.locator(sel);
 await media.waitFor();
 await d.locator('[aria-busy=false]').first().waitFor();
 return media;
}
async function checkLayout(t,d,label){
 const data=await d.evaluate(d=>{
  const r=d.getBoundingClientRect(),media=d.querySelector('video,img')?.getBoundingClientRect(),stage=d.querySelector('.wf-chat-video-stage,.wf-chat-photo-stage').getBoundingClientRect();
  const btns=[...d.querySelectorAll('button,select')].filter(b=>b.getClientRects().length).map(b=>{
   const s=b.getBoundingClientRect();return s.width>=44&&s.height>=44&&s.top>=0&&s.bottom<=innerHeight+1&&b.contains(document.elementFromPoint(s.x+s.width/2,s.y+s.height/2));
  });
  return {size:[r.width,r.height],available:document.querySelector('nav.navbar').getBoundingClientRect().width||document.documentElement.clientWidth,viewport:[innerWidth,innerHeight],overflow:d.scrollWidth-d.clientWidth,controls:btns,stage:[stage.width,stage.height],media:media&&[media.width,media.height]};
 });t.diagnostic(label+' '+JSON.stringify(data));
 assert.ok(data.size[0]>=data.available-1&&data.size[1]>=data.viewport[1]-5&&data.overflow<=1&&data.controls.every(Boolean)&&data.stage[1]>=100);
 if(data.media)assert.ok(Math.abs(data.media[0]-data.stage[0])<=1&&Math.abs(data.media[1]-data.stage[1])<=1);
}
const root=path.dirname(__filename)
test('Photo and video pager, protected local save, and selection',async t=>{
 const {page,card,d,close}=await setup(t);
 await card('image').waitFor()
 await page.locator('.wow-media-save').first().waitFor({timeout:4000})
 const button=page.locator('.wow-media-save').first()
 await button.tap()
 await page.waitForFunction(()=>document.querySelector('.wow-media-save')?.dataset.cacheState==='ready',null,{timeout:5000})
 await screenshot(page,'saved')
 await card('image').tap()
 await ready(d,'image')
 const nav=d.locator('.wow-viewer-nav')
 assert.equal(await nav.locator('bdi').innerText(),'1 / 2')
 await screenshot(page,'pager')
 await page.keyboard.press('ArrowLeft')
 await page.waitForFunction(()=>document.querySelector('dialog[open] .wow-viewer-nav bdi')?.textContent==='2 / 2')
 await d.locator('.wf-chat-media-download').waitFor()
 await screenshot(page,'clip')
 await nav.locator('button').first().tap()
 await ready(d,'image')
 const box=await d.locator('.wf-chat-photo-stage').boundingBox()
 const y=box.y+box.height*.5, x=p=>box.x+box.width*p
 if(webKit){
   await page.mouse.move(x(.2),y)
   await page.mouse.down()
   await page.mouse.move(x(.8),y,{steps:6})
   await page.mouse.up()
 }else{
   const cdp=await page.context().newCDPSession(page)
   for(const [type,p] of [['touchStart',.2],['touchMove',.4],['touchMove',.78],['touchEnd',0]]){
     await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:x(p),y}]:[]})
   }
   await cdp.detach()
 }
 await page.waitForFunction(()=>document.querySelector('dialog[open] .wow-viewer-nav bdi')?.textContent==='2 / 2')
 await close()
 await page.locator('.wf-chat-media-pick').first().tap()
 await card('video').tap()
 assert.equal(await page.locator('.wf-chat-line.chosen').count(),2)
 assert.equal(await d.count(),0)
 await screenshot(page,'both')
})
test('No local save or gallery on expiring media',async t=>{
 const {page,card,d,close}=await setup(t,{mode:'expiring'})
 await card('image').tap()
 await ready(d,'image')
 assert.equal(await d.locator('.wow-viewer-nav,.wf-chat-media-download').count(),0)
 await close()
 assert.equal(await page.locator('.wow-media-save').count(),0)
})

