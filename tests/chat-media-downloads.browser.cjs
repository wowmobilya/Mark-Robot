'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {launch,prepare}=require('./fixtures/chat-reentry.cjs');
const pdf=fs.readFileSync(path.join(__dirname,'fixtures/two-page-shapes.pdf'));
const sample=(data=pdf,kind='pdf',mime='application/pdf')=>({id:crypto.randomUUID(),kind,mime,bytes:data.length,name:'Media '+kind,
  digest:crypto.createHash('sha256').update(data).digest('hex')});
async function setup(t,{lang='en',width=390,samples=[sample()],handler}={}){
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:true,isMobile:width<500,reducedMotion:'reduce'});
  page.setDefaultTimeout(5500);
  const errors=[],downloads=[];
  page.on('pageerror',err=>errors.push(err.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.route('https://private.test/storage/**',async r=>{
    const id=new URL(r.request().url()).pathname.split('/').pop();
    downloads.push(id);
    if(handler)return handler(r,id);
    return r.fulfill({body:pdf,contentType:'application/pdf',headers:{'access-control-allow-origin':'*'}});
  });
  await prepare(page,{lang,samples,beforeOpen:()=>{
    window.link=new EventTarget();
    Object.defineProperty(navigator,'connection',{configurable:true,value:link});
    window.changeLink=(type,saveData=false)=>{link.type=type;link.saveData=saveData;link.dispatchEvent(new Event('change'));};
  }});
  await page.locator('[data-msg="64"]').waitFor({state:'attached'});
  async function open(){
    await page.locator('.wf-chat-head .wf-chat-more-tools>summary').tap();
    await page.locator('.wf-chat-head').getByRole('button',{name:lang==='ar'?'إعدادات الدردشة':'Chat settings',exact:true}).tap();
    await page.locator('[data-setting=storage]').tap();
    await page.locator('.wf-chat-media-settings summary').focus();await page.keyboard.press('Enter');
    await page.locator('[data-media-choice=image]').waitFor();
    assert.ok(await page.locator('.wf-chat-settings-content').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  const choice=kind=>page.locator('[data-media-choice='+kind+']');
  const close=async()=>{for(let n=0;n<2;n++)await page.locator('.wf-chat-settings-back').tap();};
  const requests=()=>page.evaluate(()=>requestLog.filter(r=>r.action==='chat.asset').map(r=>r.payload.messageId));
  return {page,downloads,open,close,choice,requests};
}

test('Arabic per-type choices honor unknown connections and data saver, then reopen a PDF offline',async t=>{
  const {page,open,close,choice,downloads,requests}=await setup(t,{lang:'ar',width:360});
  await open();
  assert.equal(await choice('pdf').inputValue(),'manual');
  assert.equal(await choice('image').inputValue(),'preview');
  await choice('pdf').selectOption('wifi');await close();
  await page.waitForTimeout(300);assert.deepEqual(await requests(),[]);
  await page.evaluate(()=>changeLink('wifi',true));await page.waitForTimeout(280);assert.deepEqual(await requests(),[]);
  await page.evaluate(()=>changeLink('wifi'));
  await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.asset'));
  await page.waitForTimeout(350);
  assert.deepEqual(await requests(),['64']);assert.equal(downloads.length,1);
  await page.context().setOffline(true);
  await page.evaluate(()=>WFModules.open('chat',{roomId:room.id}));
  await page.locator('[data-msg="64"] .wf-chat-file').tap();
  await page.locator('dialog canvas').waitFor();
  assert.equal(downloads.length,1);
  await page.keyboard.press('Escape');
  await open();assert.equal(await choice('pdf').inputValue(),'wifi');
});

test('manual photo mode suppresses remote previews after re-entry, while tap still fetches the picture',async t=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  const {page,open,close,choice,requests,downloads}=await setup(t,{width:820,samples:[sample(png,'image','image/png')],
    handler:r=>r.fulfill({body:png,contentType:'image/png',headers:{'access-control-allow-origin':'*'}})});
  await page.locator('.wf-chat-inline-media[data-media-state=ready]').waitFor();
  await open();await choice('image').selectOption('manual');await close();
  const before=downloads.length,count=(await requests()).length;
  await page.evaluate(()=>WFModules.open('chat',{roomId:room.id}));
  await page.locator('.wf-chat-inline-media').waitFor();
  await page.waitForTimeout(260);assert.equal(downloads.length,before);assert.equal((await requests()).length,count);
  await page.locator('.wf-chat-inline-media').tap();
  await page.waitForFunction(()=>document.querySelector('dialog img')?.naturalWidth===1);
  assert.equal(downloads.length,before+1);
});

test('automatic downloads only run on visible safe files and two transfers at a time',async t=>{
  const samples=Array.from({length:20},()=>sample());
  samples[19].bytes=2*1024*1024+1;
  samples[18].mime='application/octet-stream';
  const pending=[];
  const {page,open,close,choice,requests}=await setup(t,{width:1366,samples,handler:r=>new Promise(resolve=>pending.push(async()=>{
    await r.fulfill({body:pdf,contentType:'application/pdf',headers:{'access-control-allow-origin':'*'}}).catch(()=>{});resolve();
  }))});
  await open();await choice('pdf').selectOption('always');await close();
  await page.waitForFunction(()=>requestLog.filter(r=>r.action==='chat.asset').length>=2);
  await page.waitForTimeout(250);
  const ids=await requests();
  assert.equal(ids.length,2);
  assert.ok(ids.every(id=>Number(id)>45&&Number(id)<63));
  assert.ok(await page.evaluate(ids=>{
    const feed=document.querySelector('.wf-chat-feed').getBoundingClientRect();
    return ids.every(id=>{const row=document.querySelector('[data-msg="'+id+'"] .wf-chat-file').getBoundingClientRect();return row.top<feed.bottom&&row.bottom>feed.top;});
  },ids));
  await page.evaluate(()=>changeLink('wifi',true));
  await Promise.all(pending.map(release=>release()));
  await page.waitForTimeout(200);assert.deepEqual(await requests(),ids);
});

test('leaving a room aborts a pending automatic download',async t=>{
  const {page,open,close,choice}=await setup(t);
  await page.evaluate(()=>{
    const original=window.fetch;
    window.fetch=(url,options)=>{
      if(!String(url).startsWith('https://private.test/storage/'))return original(url,options);
      window.pendingMedia=options.signal;
      return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));
    };
  });
  await open();await choice('pdf').selectOption('always');await close();
  await page.waitForFunction(()=>!!window.pendingMedia&&!pendingMedia.aborted);
  await page.locator('.wf-chat-head .wf-chat-back').tap();
  await page.waitForFunction(()=>pendingMedia.aborted);
});
