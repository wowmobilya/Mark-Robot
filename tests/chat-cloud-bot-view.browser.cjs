'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');

async function mount(t,{viewport,lang='en',configured=true,microphone=false,reducedMotion='no-preference'}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport,reducedMotion});
  await page.route('https://cloud-bot.test/**',route=>route.request().url().endsWith('/assets/mark-face.svg')?
    route.fulfill({path:path.join(root,'assets/mark-face.svg')}):route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="${lang}"${lang==='ar'?' dir="rtl" data-theme="dark"':''}><body><main id="host"><button id="trigger">Assistant</button></main></body></html>`}));
  await page.goto('https://cloud-bot.test/');
  for(const file of ['mark-night.css','ui-identity.css','modules/chat/styles.css','modules/chat/cloud-bot.css'])await page.addStyleTag({path:path.join(root,file)});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/cloud-bot-view.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(({lang,configured,microphone})=>{
    Object.assign(window,{requests:[],transcriptions:[],failOnce:false,aborted:0,withheld:null,trackStops:0,allowed:true});
    if(microphone){
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){trackStops++;}}]})}});
      window.MediaRecorder=class {
        static isTypeSupported(){return true;}
        constructor(stream,{mimeType}){this.mimeType=mimeType;this.state='inactive';}
        start(){this.state='recording';}
        stop(){
          this.state='inactive';
          queueMicrotask(()=>{this.ondataavailable?.({data:new Blob(['fixture'],{type:'audio/webm'})});this.onstop?.();});
        }
      };
    }
    const host=document.querySelector('#host');
    window.panel=WFChatCloudBotView.create({
      host,language:()=>lang,allowed:()=>allowed,
      status:async()=>({provider:{configured,webSearchConfigured:configured,transcriptionConfigured:microphone}}),
      reply:async(payload,signal)=>{
        requests.push(payload);
        signal.addEventListener('abort',()=>aborted++);
        if(failOnce){failOnce=false;throw Error('Temporary service error.');}
        if(payload.message==='hold')return new Promise(resolve=>{withheld=resolve;});
        return {answer:{text:'Answer <script>plain</script>',references:[
          {url:'https://example.com/sources',title:'Verified resource',startIndex:0,endIndex:6},
          {url:'http://example.com/old',title:'Unsecured source'},
          {url:'javascript:alert(1)',title:'Unsafe source'},
          {url:'https://u:p@example.com/source',title:'Credentials'}
        ],webSearched:payload.webSearch}};
      },
      transcribe:async blob=>{transcriptions.push({type:blob.type,bytes:blob.size});return {text:'Transcribed question'};}
    });
    document.querySelector('#trigger').addEventListener('click',()=>panel.open());
  },{lang,configured,microphone});
  return page;
}

test('daily questions use the separate drawer, per-turn web search, and safe citations',async t=>{
  const page=await mount(t,{viewport:{width:1250,height:900},reducedMotion:'reduce'});
  await page.locator('#trigger').focus();
  await page.keyboard.press('Control+i');
  const drawer=page.getByRole('dialog',{name:'Daily Life Assistant'});
  await drawer.waitFor();
  assert.equal(await drawer.evaluate(node=>getComputedStyle(node).animationName),'none');
  const rect=await drawer.boundingBox();
  assert.ok(rect.x>0&&rect.width<1250&&Math.abs(rect.x+rect.width-1250)<2);
  const input=drawer.getByRole('textbox',{name:'Your question'}),send=drawer.getByRole('button',{name:'Ask Mark'});
  const search=drawer.getByRole('checkbox',{name:'Search the web for this question'});
  await input.fill('First question');await send.click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await drawer.locator('script').count(),0);
  await input.fill('Check a website');await search.check();await send.click();
  await drawer.getByRole('link',{name:'Verified resource',exact:true}).waitFor();
  assert.equal(await drawer.getByRole('link').count(),2);
  assert.equal(await drawer.getByRole('link',{name:'Verified resource',exact:true}).getAttribute('rel'),'noopener noreferrer');
  assert.equal(await drawer.locator('.wf-chat-cloud-citation').getAttribute('href'),'https://example.com/sources');
  assert.equal(await search.isChecked(),false);
  assert.deepEqual(await page.evaluate(()=>requests.map(({message,webSearch,history})=>({message,webSearch,history}))),[
    {message:'First question',webSearch:false,history:[]},{message:'Check a website',webSearch:true,history:[]}
  ]);
  await input.fill('Follow-up');await send.click();
  await drawer.getByText('Answer <script>plain</script>').last().waitFor();
  assert.equal(await page.evaluate(()=>requests[2].history[2].text),'Check a website');
  await page.keyboard.press('Escape');await drawer.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>document.activeElement.id),'trigger');
});

test('failed replies reuse the attempt ID and stopping a request ignores the late reply',async t=>{
  const page=await mount(t,{viewport:{width:820,height:1100}});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog'),input=drawer.getByRole('textbox'),send=drawer.getByRole('button',{name:'Ask Mark'});
  await page.evaluate(()=>{failOnce=true;});
  await input.fill('Retry this');await send.click();
  await drawer.getByText('Temporary service error.').waitFor();
  assert.equal(await input.inputValue(),'Retry this');
  await send.click();await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await page.evaluate(()=>requests[0].requestId===requests[1].requestId),true);
  await input.fill('hold');await send.click();
  await drawer.getByRole('button',{name:'Stop request'}).click();
  await page.evaluate(()=>withheld({answer:{text:'Late response'}}));
  assert.equal(await page.evaluate(()=>aborted),1);
  assert.equal(await drawer.getByText('Late response').count(),0);
  assert.equal(await input.inputValue(),'hold');
});

test('the compact Arabic drawer reviews a recording and a transcript before asking',async t=>{
  const page=await mount(t,{viewport:{width:320,height:650},lang:'ar',microphone:true});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog',{name:'مساعد الحياة اليومية'});
  assert.equal(await drawer.evaluate(node=>node.scrollWidth<=node.clientWidth&&getComputedStyle(node).direction==='rtl'),true);
  await drawer.getByRole('button',{name:'سجّل سؤالًا'}).click();
  await drawer.getByRole('button',{name:'أنهِ التسجيل'}).click();
  const transcribe=drawer.getByRole('button',{name:'حوّل التسجيل إلى نص'});
  await transcribe.waitFor();
  assert.equal(await drawer.locator('audio[src^="blob:"]').count(),1);
  assert.equal(await page.evaluate(()=>transcriptions.length),0);
  await transcribe.click();
  await drawer.getByText('أضيف نص التسجيل إلى حقل السؤال للمراجعة.').waitFor();
  assert.equal(await drawer.getByRole('textbox',{name:'سؤالك'}).inputValue(),'Transcribed question');
  assert.deepEqual(await page.evaluate(()=>transcriptions),[{type:'audio/webm',bytes:7}]);
  assert.equal(await page.evaluate(()=>requests.length),0);
  await drawer.getByRole('button',{name:'اسأل مارك'}).click();
  await drawer.getByText('Answer <script>plain</script>').waitFor();
  assert.equal(await page.evaluate(()=>requests[0].message),'Transcribed question');
  await drawer.getByRole('button',{name:'سجّل سؤالًا'}).click();
  await drawer.getByRole('button',{name:'أنهِ التسجيل'}).waitFor();
  const tracks=await page.evaluate(()=>trackStops);
  await drawer.getByRole('button',{name:'إغلاق المساعد'}).click();
  await drawer.waitFor({state:'detached'});
  assert.ok(await page.evaluate(()=>trackStops)>tracks);
});

test('an unconfigured account can write a draft but cannot dispatch it',async t=>{
  const page=await mount(t,{viewport:{width:390,height:780},configured:false});
  await page.locator('#trigger').click();
  const drawer=page.getByRole('dialog');
  await drawer.getByText('The assistant service is unavailable for this account right now.').waitFor();
  await drawer.getByRole('textbox').fill('Draft stays in the drawer');
  assert.equal(await drawer.getByRole('button',{name:'Ask Mark'}).isEnabled(),false);
  assert.equal(await drawer.getByRole('checkbox').count(),0);
  assert.equal(await page.evaluate(()=>requests.length),0);
});
