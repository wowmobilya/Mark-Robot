'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
test('company report contact scopes pending private answers and issues no message or network writes',async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:360,height:740}}),root=path.resolve(__dirname,'..'),external=[];
  await page.route('https://contact.test/**',r=>r.request().url().endsWith('mark-face.svg')?
    r.fulfill({path:path.join(root,'assets/mark-face.svg'),contentType:'image/svg+xml'}):r.fulfill({contentType:'text/html',body:'<html lang="ar" dir="rtl"><body><main></main></body></html>'}));
  page.on('request',r=>{if(!r.url().startsWith('https://contact.test/'))external.push(r.url());});
  await page.goto('https://contact.test/');
  for(const f of ['modules/files/core.js','modules/chat/report-contact.js'])await page.addScriptTag({path:path.join(root,f)});
  await page.evaluate(()=>{
   window.speechRequests=[];window.MarkReportSpeechPort={postMessage:s=>speechRequests.push(JSON.parse(s))};window.access='one';window.WFMarkVoice={accountScope:()=>access};window.calls=0;
   const api={getSession:()=>({authenticated:true,role:window.testRole||'owner',workspaceId:'qa',userId:'user'}),can:()=>true};
   const data=['تقرير اليوم','المبيعات ١٢٫٠٣ دولار','الدفعات ٥ دولارات','المبالغ المعادة صفر'];
   const segments=data.map((text,i)=>{const start=data.slice(0,i).join(' ').length+(i?1:0);return{text,start,end:start+text.length};});
   window.wfBusinessOverviewSnapshot=async()=>{calls++;if(window.block)await new Promise(r=>window.finishAnswer=r);return {reportComplete:true,narration:data.join(' '),narrationSegments:segments,summarySegmentIndexes:[1,2,3]};};
   const ui=WFFileCore.surface(document.querySelector('main'),api,()=> 'ar',{});
   window.contact=WFCompanyReportContact.create({api,lang:()=> 'ar',el:WFFileCore.el,act:WFFileCore.button,dialog:ui.dialog});
   document.querySelector('main').append(contact.button());
  });
  assert.equal(await page.evaluate(()=>{window.testRole='employee';return contact.open();}),false);
  assert.equal(await page.locator('dialog[open]').count(),0);
  await page.evaluate(()=>window.testRole='owner');
  await page.locator('[data-room-id]').click();
  await page.getByText('الدفعات ٥ دولارات',{exact:false}).first().waitFor();
  assert.equal(await page.locator('dialog[open] img[src="/assets/mark-face.svg"]').count(),1);
  await page.locator('[data-mark-report-mic]').click();
  await page.evaluate(()=>MarkReportSpeechPort.onmessage({data:JSON.stringify({id:speechRequests[0].id,status:'result',text:'قديش كانت مبيعاتنا اليوم؟'})}));
  assert.equal(await page.getByRole('textbox').inputValue(),'قديش كانت مبيعاتنا اليوم؟');
  assert.equal(await page.evaluate(()=>calls),1);
  await page.getByRole('textbox').fill('كم كانت مبيعات اليوم؟');await page.getByRole('button',{name:'اسأل',exact:true}).click();
  assert.equal(await page.locator('.wf-mark-chat-answer section').count(),2);
  await page.getByRole('textbox').fill('مبيعات أحمد');await page.getByRole('button',{name:'اسأل',exact:true}).click();
  await page.getByText('ما لقيت جواب',{exact:false}).waitFor();
  assert.equal(await page.evaluate(()=>calls),2);
  await page.evaluate(()=>window.block=true);await page.locator('[data-topic="sales"]').click();
  await page.evaluate(()=>{access='two';contact.check();finishAnswer();});
  assert.equal(await page.locator('dialog[open]').count(),0);assert.doesNotMatch(await page.locator('body').textContent(),/١٢٫٠٣/);
  await page.evaluate(()=>access=null);await page.locator('[data-room-id]').click();assert.equal(await page.locator('dialog[open]').count(),0);
  assert.deepEqual(external,[]);
 }finally{await browser.close();}
});

test('licensed Arabic report greeting verifies integrity, decodes and starts real WebAudio on a click',async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage(),dir=path.resolve(__dirname,'..');
  await page.route('https://contact.test/**',r=>{
   const pathname=new URL(r.request().url()).pathname;
   if(pathname==='/')return r.fulfill({contentType:'text/html',body:'<button>تشغيل</button>'});
   if(!['/mark-voice-profile.js','/mark-voice.js','/assets/robot-identity/report-greeting-hassan-ar.mp3'].includes(pathname))return r.abort();
   return r.fulfill({path:path.join(dir,pathname),contentType:pathname.endsWith('mp3')?'audio/mpeg':'application/javascript'});
  });
  await page.goto('https://contact.test/');for(const name of ['mark-voice-profile.js','mark-voice.js'])await page.addScriptTag({url:'/'+name});
  await page.evaluate(()=>document.querySelector('button').onclick=async()=>{
   const context=new AudioContext();try{
    await context.resume();const decoded=await context.decodeAudioData(await WFMarkVoice.audioBytes(WFMarkVoice.reportGreeting));
    const data=decoded.getChannelData(0);let peak=0;for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));
    const source=context.createBufferSource();source.buffer=decoded;source.connect(context.destination);source.start();
    document.body.dataset.playback=JSON.stringify({duration:decoded.duration,peak,state:context.state});source.stop();
   }finally{await context.close();}
  });
  await page.getByRole('button').click();await page.waitForFunction(()=>document.body.dataset.playback);
  const proof=await page.evaluate(()=>JSON.parse(document.body.dataset.playback));assert.ok(proof.duration>2&&proof.peak>0.02);assert.equal(proof.state,'running');
 }finally{await browser.close();}
});
