'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {prepare,launch}=require('./fixtures/chat-reentry.cjs');
test('opened PDF, image, voice and video replay in the room from encrypted bytes without network',async t=>{
 const browser=await launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:400,height:800}});page.setDefaultTimeout(8000);
 const visual=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const c=canvas.getContext('2d');
  c.fillStyle='green';c.fillRect(0,0,64,64);const png=canvas.toDataURL().split(',')[1];
  return {png};
 });
 const wav=Buffer.alloc(16044);wav.write('RIFF');wav.writeUInt32LE(16036,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(16000,40);
 const samples=[],bytes=new Map();
 for(const [kind,mime,data] of [['pdf','application/pdf',fs.readFileSync(path.join(__dirname,'fixtures/two-page-shapes.pdf'))],['image','image/png',Buffer.from(visual.png,'base64')],['audio','audio/wav',wav],['video','video/webm',fs.readFileSync(path.join(__dirname,'fixtures/one-second-pattern.webm'))]]){
  const row={id:crypto.randomUUID(),kind,mime,bytes:data.length,name:'QA '+kind,digest:crypto.createHash('sha256').update(data).digest('hex')};samples.push(row);bytes.set(row.id,data);
 }
 let downloading=0,offline=false;
 await page.route('https://private.test/storage/**',async r=>{const id=new URL(r.request().url()).pathname.split('/').pop(),row=samples.find(x=>x.id===id);
  if(offline)return r.abort();downloading++;await r.fulfill({body:bytes.get(id),contentType:row.mime,headers:{'access-control-allow-origin':'*'}});});
 await prepare(page,{samples});
 async function inspect(){
  for(const s of samples){
   const msg=page.locator('[data-msg="'+(61+samples.indexOf(s))+'"]');
   if(s.kind==='audio'){
    await msg.getByRole('button',{name:'Play voice note',exact:true}).click();await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.1);continue;
   }
   await msg.locator('.wf-chat-inline-media,.wf-chat-file').first().click();
   if(s.kind==='pdf'){await page.locator('dialog canvas').waitFor();await page.getByText('1 / 2',{exact:true}).waitFor();}
   if(s.kind==='image')await page.waitForFunction(()=>document.querySelector('dialog img')?.naturalWidth===64);
   if(s.kind==='video'){await page.locator('dialog video').evaluate(async v=>{try{await v.play()}catch(e){throw Error(JSON.stringify({code:v.error?.code,error:v.error?.message,url:v.src.slice(0,8),mime:v.canPlayType('video/webm;codecs=vp8'),bytes:(await(await fetch(v.src)).blob()).size}));}});await page.waitForFunction(()=>document.querySelector('dialog video')?.currentTime>0);}
   await page.getByRole('button',{name:'Close',exact:true}).click();
  }
 }
 await inspect();await page.waitForTimeout(180);
 const count=downloading;offline=true;await page.context().setOffline(true);
 await page.evaluate(()=>WFModules.open('chat',{roomId:room.id}));await inspect();
 assert.equal(downloading,count);assert.match(page.url(),/^https:\/\/reentry\.test\//);
});
