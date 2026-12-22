'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium,webkit} = require('playwright');

const crypto=require('node:crypto');
// Synthetic grants and encryption, with a local test film for real decoding.
const root = path.resolve(__dirname,'..');
const sample = path.join(root,'mark-designer/web/examples/studio-sofa.mp4');
const locales = {ar:'العربية',en:'English',tr:'Türkçe',fr:'Français',ru:'Русский'};
const key=crypto.randomBytes(32),encoded=key.toString('base64');
const movie=fs.readFileSync(sample);
function seal(name,fault){
  const caption=Buffer.from('WEBVTT\n\n00:00:00.000 --> 00:00:03.000\n'+name+'\n');
  const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from('WOW-732/'+(fault==='role'?'invalid':name)));
  const size=Buffer.alloc(4);size.writeUInt32BE(fault==='length'?0xffffffff:caption.length);
  const opaque=Buffer.concat([iv,cipher.update(size),cipher.update(caption),cipher.update(movie),cipher.final(),cipher.getAuthTag()]);
  if(fault==='tamper')opaque[20]^=1;
  return opaque;
}
async function fixture(t){
  const state = {requests:[],failure:false};
  const files = ['worker-rewards.js','worker-rewards.css','ui-motion.css','modules/chat/styles.css'];
  const server = http.createServer((req,res)=>{
    const file = req.url.slice(1);
    const send = (mime,data,status=200)=>{res.writeHead(status,{'Content-Type':mime});res.end(data);};
    if(!file)return send('text/html; charset=utf-8',`<!doctype html>
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <link rel="stylesheet" href="/ui-motion.css"><link rel="stylesheet" href="/modules/chat/styles.css">
      <link rel="stylesheet" href="/worker-rewards.css"><script src="/worker-rewards.js"></script>
      <main id="page-chat" class="active"><div class="wf-chat"><nav class="wf-chat-dock"></nav></div></main>`);
    if(files.includes(file))return send(file.endsWith('.css')?'text/css':'text/javascript',fs.readFileSync(path.join(root,file)));
    const match=/^chat\/rewards-guide\/732\/((owner|employee)-(ar|en|tr|fr|ru))\.bin$/.exec(file);
    if(!match)return send('text/plain','',404);
    state.requests.push(file);state.headers=req.headers;
    if(state.failure==='html')return send('text/html','<!doctype html>');
    if(state.failure==='redirect'){res.writeHead(302,{Location:'/'});res.end();return;}
    if(state.failure==='oversize'||state.failure==='stall'){
      res.on('close',()=>state.cancelled=true);
      res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':state.failure==='oversize'?40000000:5000});
      res.flushHeaders();return;
    }
    if(state.failure==='network')return send('text/plain','',503);
    return send('application/octet-stream',seal(match[1],state.failure));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();server.closeAllConnections();});
  state.url='http://127.0.0.1:'+server.address().port;
  return state;
}
async function open(page,url,lang,chat=true,enabled=true,role='employee',keyboard=false,scores=[32,27,21,14,11,-1],actor='id0',workspace='workspace'){
  await page.goto(url);
  if(keyboard)await page.addScriptTag({path:path.join(root,'touch-keyboard.js')});
  await page.evaluate(({lang,chat,enabled,role,encoded,scores,actor,workspace})=>{
    document.documentElement.lang=lang;
    document.documentElement.dir=lang==='ar'?'rtl':'ltr';
    window.WFMarkChatApp=chat;
    window.active=true;window.grant={role,key:encoded,edition:'728'};
    window.detach=WFWorkerRewards.bindChatAvatars(()=>{});
    const rows=scores.map((points,i)=>({accountId:'id'+i,name:'Person '+i,points,rank:i+1}));
    window.calls=[];
    window.rewards=WFWorkerRewards.open({
      language:lang+'-XX',workspaceId:workspace,actorId:actor,current:()=>active,standings:{},
      present(panel){
        if(!chat||innerWidth>=720)return false;
        panel.dataset.chatPane='';
        document.querySelector('.wf-chat-dock').before(panel);panel.show();return true;
      },
      async request(kind){
        calls.push(kind);
        if(kind==='board')return {workspaceId:workspace,selfId:actor,rows,enabled,canManage:role==='owner'};
        if(kind==='guide'){
          if(window.deny)throw Object.assign(Error('ACCESS_DENIED'),{status:403});
          return {...window.grant};
        }
        if(kind==='detail')return {...rows[0],earnedUsd:300,promotions:0,history:[]};
        throw Error('unexpected action');
      }
    });
  },{lang,chat,enabled,role,encoded,scores,actor,workspace});
  await page.locator('.wr-layout').waitFor();
}
const action = (page,id)=>page.locator('[data-reward-action="'+id+'"]');
const playing = page=>page.waitForFunction(()=>{
  const video=document.querySelector('.wr-viewer video');
  return video&&!video.paused&&video.videoWidth>0&&video.currentTime>0;
});
async function watch(page){
  const play=action(page,'playVideo');
  await page.waitForFunction(()=>document.querySelector('.wr-viewer video')?.readyState>=1);
  if(await page.locator('.wr-viewer video').evaluate(v=>v.paused))await play.tap();
  await playing(page);
}
for(const engine of [chromium,webkit])test('WOW Chat protected reward guide · '+engine.name(),{timeout:90000},async t=>{
  const state=await fixture(t),browser=await engine.launch();t.after(()=>browser.close());
  // Windows WebKit can decode the same MP4 over HTTP but its Blob media port may reject it.
  // Probe with the untouched fixture, independent of the app and its decryption path.
  const probe=await browser.newPage();
  const supported=await probe.evaluate(async base64=>{
    const v=document.body.appendChild(document.createElement('video'));
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    const result=new Promise(resolve=>{
      v.onloadedmetadata=()=>resolve(true);v.onerror=()=>resolve(v.error?.code);
    });
    v.muted=true;v.playsInline=true;
    v.src=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));v.load();
    return result;
  },movie.toString('base64'));
  await probe.close();
  if(supported!==true){
    assert.equal(engine,webkit);assert.equal(supported,4);
    t.diagnostic('WebKit rejects direct MP4 Blob URLs. Checking decrypted asset creation, layout, error and disposal only.');
  }
  for(const [lang,width,height,role] of [['ar',320,640,'owner'],['tr',640,320,'employee'],['fr',390,844,'employee'],['ru',820,1180,'owner'],['en',1280,800,'employee']]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,
      reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6500);
    state.requests.length=0;
    await open(page,state.url,lang,true,true,role);
    const trigger=action(page,'videoGuide'),viewer=page.locator('.wr-viewer'),video=viewer.locator('video');
    assert.equal(await page.locator('.wr-segments button').count(),2);
    if(lang==='ru')assert.deepEqual(await page.locator('.wr-score small').allTextContents(),
      ['балла','баллов','балл','баллов','баллов','балл']);
    assert.ok(await trigger.evaluate(b=>b.offsetHeight>=44&&b.parentElement.scrollWidth<=b.parentElement.clientWidth+1));
    assert.equal(await page.evaluate(()=>document.activeElement.matches('input,textarea')),false);
    assert.deepEqual(state.requests,[]);
    if(supported!==true)await page.evaluate(()=>{
      window.guideObjects=[];
      const create=URL.createObjectURL.bind(URL);
      URL.createObjectURL=blob=>{window.guideObjects.push([blob.type,blob.size]);return create(blob);};
    });
    await trigger.tap();
    if(supported===true)await watch(page);
    else await action(page,'retryVideo').waitFor();
    assert.equal(await viewer.getAttribute('data-role'),role);
    assert.equal(await viewer.locator('small').first().innerText(),locales[lang]);
    const fit=async()=>{
      assert.ok(await viewer.evaluate((el,tablet)=>{
        const box=el.getBoundingClientRect();
        const fits=tablet
          ? el.matches('section') && !el.closest('.wr-viewer:modal') &&
            Math.abs(box.x)<1 && Math.abs(box.y)<1 &&
            Math.abs(box.width-innerWidth)<1 && Math.abs(box.height-innerHeight)<1
          : el.matches(':modal');
        return fits&&el.scrollWidth<=el.clientWidth+1&&
        el.scrollHeight<=el.clientHeight+1&&el.querySelector('video').clientHeight>100&&
        Array.from(el.querySelectorAll('button:not([hidden])')).every(b=>b.offsetHeight>=44);},Math.min(width,height)>=600));
    };
    await fit();
    assert.equal(await viewer.evaluate(el=>getComputedStyle(el).direction),lang==='ar'?'rtl':'ltr');
    if(lang==='ar')assert.equal(await viewer.evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await viewer.locator('a,[download],video[controls],input,[role=slider],[data-reward-action=expandVideo]').count(),0);
    if(supported!==true){
      assert.equal(await video.getAttribute('src'),null);
      assert.deepEqual(await page.evaluate(()=>guideObjects.find(([type])=>type==='video/mp4')),['video/mp4',movie.length]);
      assert.ok(await page.evaluate(()=>guideObjects.some(([type])=>type==='text/vtt')));
      await page.setViewportSize({width:height,height:width});await fit();
      await action(page,'closeVideo').tap();await viewer.waitFor({state:'detached'});
      assert.deepEqual(errors,[]);await page.close();continue;
    }
    assert.ok(await video.evaluate(v=>v.playsInline&&v.disableRemotePlayback&&v.disablePictureInPicture&&
      !v.dispatchEvent(new Event('contextmenu',{bubbles:true,cancelable:true}))&&v.textTracks[0].mode==='disabled'));
    const urls=await video.evaluate(v=>[v.src,v.querySelector('track').src]);
    assert.ok(urls.every(u=>u.startsWith('blob:')));
    const play=action(page,'playVideo');
    await play.tap();assert.ok(await video.evaluate(v=>v.paused));
    const paused=await video.evaluate(v=>{
      const at=v.currentTime;
      v.currentTime=v.duration-.05;v.playbackRate=3;
      v.dispatchEvent(new Event('ended'));
      return at;
    });
    await page.waitForFunction(at=>{
      const v=document.querySelector('.wr-viewer video');
      return !v.seeking&&Math.abs(v.currentTime-at)<.06&&v.playbackRate===1;
    },paused);
    await page.keyboard.press('End');await page.keyboard.press('ArrowRight');
    assert.ok(await video.evaluate((v,at)=>v.paused&&Math.abs(v.currentTime-at)<.06,paused));
    await action(page,'muteVideo').tap();assert.ok(await video.evaluate(v=>v.muted));
    assert.equal(await action(page,'captions').count(),0);
    await video.evaluate(v=>{v.textTracks[0].mode='hidden';});
    await page.waitForFunction(()=>document.querySelector('.wr-viewer video').textTracks[0].cues?.length>0);
    assert.equal(await video.evaluate(v=>v.textTracks[0].mode),'hidden');
    assert.equal(await video.evaluate(v=>v.textTracks[0].cues[0].text),role+'-'+lang);
    assert.deepEqual(state.requests,['chat/rewards-guide/732/'+role+'-'+lang+'.bin']);
    assert.equal(await viewer.getAttribute('data-expanded'),null);
    assert.ok(await viewer.evaluate(el=>!!el.closest('#wfWorkerRewards')&&!document.fullscreenElement));
    await page.setViewportSize({width:height,height:width});await fit();
    await page.setViewportSize({width,height});
    await play.tap();await playing(page);
    await video.evaluate(v=>{window.lastVideo=v;v.currentTime=v.duration;});
    await page.waitForFunction(()=>!lastVideo.seeking&&lastVideo.currentTime<lastVideo.duration-1);
    if(await video.evaluate(v=>v.paused))await play.tap();
    await page.waitForFunction(()=>lastVideo.currentTime>.6);
    await page.keyboard.press('Escape');await viewer.waitFor({state:'detached'});
    assert.equal(await trigger.getAttribute('data-viewing'),'resume');
    assert.ok(await trigger.evaluate(b=>b===document.activeElement&&lastVideo.paused&&!lastVideo.hasAttribute('src')));
    assert.deepEqual(await page.evaluate(urls=>Promise.all(urls.map(u=>fetch(u).then(()=>true,()=>false))),urls),[false,false]);
    await action(page,'mine').tap();await trigger.tap();await watch(page);
    assert.ok(await video.evaluate(v=>v.currentTime>=.55));
    assert.equal(state.requests.length,1);
    await action(page,'closeVideo').tap();await viewer.waitFor({state:'detached'});
    assert.equal(await page.locator('.wr-mine').count(),1);
    assert.deepEqual(await page.evaluate(()=>calls),['board','guide','detail','guide']);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

test('A device bookmark survives reload, resists skipping and only finishes on natural end',async t=>{
  const state=await fixture(t),browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:720},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(8000);
  const trigger=action(page,'videoGuide'),close=action(page,'closeVideo'),video=page.locator('.wr-viewer video');
  await open(page,state.url,'en');
  await trigger.tap();await watch(page);
  await page.evaluate(()=>{window.dispatchEvent(new Event('offline'));window.dispatchEvent(new Event('online'));});
  await page.waitForFunction(()=>document.querySelector('video')?.currentTime>=.8);
  await action(page,'playVideo').tap();
  const at=await video.evaluate(v=>v.currentTime);
  for(let i=0;i<4;i++){
    await video.evaluate(v=>{v.currentTime+=.12;});
    await page.waitForFunction(()=>!document.querySelector('video').seeking);
  }
  assert.ok(await video.evaluate((v,at)=>Math.abs(at-v.currentTime)<.02,at));
  await close.tap();
  await open(page,state.url,'en');
  assert.equal(await trigger.getAttribute('data-viewing'),'resume');
  state.failure='network';
  await trigger.tap();await watch(page);
  assert.ok(await video.evaluate((v,at)=>v.currentTime>=at-.02,at));
  assert.equal(state.requests.length,1);
  await page.waitForFunction(()=>document.querySelector('video').ended);
  assert.equal(await action(page,'playVideo').getAttribute('aria-label'),'Replay video');
  await close.tap();
  assert.equal(await trigger.getAttribute('data-viewing'),'complete');
  await trigger.tap();await watch(page);
  assert.ok(await video.evaluate(v=>v.currentTime<.6));
  await close.tap();
  await open(page,state.url,'en',true,true,'owner');
  assert.equal(await trigger.getAttribute('data-viewing'),'new');
  await open(page,state.url,'tr');
  assert.equal(await trigger.getAttribute('data-viewing'),'new');
  await open(page,state.url,'en',true,true,'employee',false,undefined,'id1');
  assert.equal(await trigger.getAttribute('data-viewing'),'new');
  await open(page,state.url,'en',true,true,'employee',false,undefined,'id0','other');
  assert.equal(await trigger.getAttribute('data-viewing'),'new');
});

test('Team summary keeps all scores during filtering and handles empty or negative teams',async t=>{
  const state=await fixture(t),browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:640},isMobile:true,hasTouch:true});
  const stats=page.locator('.wr-stat strong bdi'),rows=page.locator('.wr-rows .wr-row');
  await open(page,state.url,'en',true,true,'employee',false,[8,0,-3]);
  assert.deepEqual(await stats.allTextContents(),['8','1.7']);
  await page.locator('[data-reward-search]').fill('Person 2');
  assert.deepEqual(await stats.allTextContents(),['8','1.7']);
  assert.equal(await rows.count(),1);
  assert.equal(await page.locator('.wr-matches bdi').textContent(),'1 / 3');
  await action(page,'reset').tap();
  assert.equal(await rows.count(),3);
  assert.ok(await page.locator('.wr-matches').isHidden());
  await open(page,state.url,'en',true,true,'employee',false,[-2,-4,-6]);
  assert.deepEqual(await stats.allTextContents(),['-2','-4']);
  await open(page,state.url,'en',true,true,'employee',false,[]);
  assert.deepEqual(await page.locator('.wr-stat strong').allTextContents(),['—','—']);
  assert.deepEqual(state.requests,[]);
});

test('Corrupt sealed guide is replaced once and reused, including after denied access',async t=>{
  const state=await fixture(t),browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({hasTouch:true});page.setDefaultTimeout(6000);
  await open(page,state.url,'en');
  await page.evaluate(async()=>{
    const cache=await caches.open('wow-chat-rewards-sealed-732');
    await cache.put('/chat/rewards-guide/732/employee-en.bin',new Response(new Uint8Array(128),{headers:{'Content-Type':'application/octet-stream'}}));
  });
  const trigger=action(page,'videoGuide'),retry=action(page,'retryVideo');
  await trigger.tap();await watch(page);await action(page,'closeVideo').tap();
  await page.evaluate(()=>window.deny=true);await trigger.tap();await retry.waitFor();
  await page.evaluate(()=>window.deny=false);state.failure='network';await retry.tap();await watch(page);
  assert.deepEqual(await page.evaluate(()=>calls),['board','guide','guide','guide']);
  assert.equal(state.requests.length,1);
});

test('Android Chat authenticates every open, fails closed, retries and caches only ciphertext',async t=>{
  const state=await fixture(t),browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:720},isMobile:true,hasTouch:true,
    userAgent:'Android 15 WowLocalChat/1 WowChatAndroid/1',reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const trigger=action(page,'videoGuide'),close=action(page,'closeVideo'),retry=action(page,'retryVideo');
  for(const [chat,enabled] of [[false,true],[true,false]]){
    await open(page,state.url,'en',chat,enabled);assert.equal(await trigger.count(),0);
  }
  await open(page,state.url,'en',true,false,'owner');
  await page.evaluate(()=>{document.cookie='scope=private';window.deny=true;});
  await trigger.tap();await retry.waitFor();
  await page.evaluate(()=>{window.deny=false;window.grant.role='employee';});
  await retry.tap();await retry.waitFor();
  assert.deepEqual(state.requests,[]);
  await page.evaluate(()=>{window.grant.role='owner';});
  state.failure='stall';
  const response=page.waitForResponse(r=>r.url().endsWith('.bin'));
  await retry.tap();await response;
  const emblem=page.locator('.wr-videoLoading'),notice=page.locator('.wr-videoNotice [role=status]');
  assert.equal(await emblem.isVisible(),true);
  assert.equal(await emblem.evaluate(el=>getComputedStyle(el,'::before').animationName),'none');
  assert.match(await notice.textContent(),/Loading video/);
  assert.equal(await notice.evaluate(el=>el.offsetWidth),1);
  await close.tap();
  for(let n=0;n<50&&!state.cancelled;n++)await new Promise(resolve=>setTimeout(resolve,20));
  assert.equal(state.cancelled,true);
  state.failure='network';await trigger.tap();await retry.waitFor();
  assert.equal(await emblem.isVisible(),false);
  assert.ok(await notice.evaluate(el=>el.offsetWidth)>1);
  for(const bad of ['html','tamper','role','length','oversize','redirect']){
    state.failure=bad;
    const received=page.waitForRequest(r=>r.url().endsWith('.bin'));
    await retry.tap();await received;await retry.waitFor();
    assert.equal(await page.locator('.wr-viewer video[src]').count(),0);
  }
  state.failure=false;await retry.tap();await watch(page);
  assert.equal(await emblem.isVisible(),false);
  assert.equal(state.headers.cookie,undefined);assert.equal(state.headers.referer,undefined);
  assert.ok(await page.evaluate(async()=>{
    const cache=await caches.open('wow-chat-rewards-sealed-732'),keys=await cache.keys();
    if(keys.length!==1||!keys[0].url.endsWith('/owner-en.bin'))return false;
    const response=await cache.match(keys[0]);
    return response.headers.get('content-type')==='application/octet-stream'&&!(await response.text()).includes('WEBVTT');
  }));
  await close.tap();state.requests.length=0;
  await page.evaluate(()=>window.deny=true);await trigger.tap();await retry.waitFor();
  assert.equal(await page.locator('.wr-viewer video[src]').count(),0);
  assert.deepEqual(state.requests,[]);
  await close.tap();
  for(const reason of ['hidden','unmount','destroy','remove','session','back']){
    await open(page,state.url,'en',true,true,'owner');
    await trigger.tap();await watch(page);
    await page.evaluate(reason=>{
      window.lastVideo=document.querySelector('.wr-viewer video');
      if(reason==='hidden'){
        Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'));
      }else if(reason==='unmount')detach();
      else if(reason==='destroy')rewards.dispose();
      else if(reason==='remove')document.querySelector('.wf-chat').remove();
      else if(reason==='back')document.querySelector('.wr-viewer').requestClose();
      else{window.active=false;window.dispatchEvent(new Event('wf-cloud-session-change'));}
    },reason);
    await page.locator('.wr-viewer').waitFor({state:'detached'});
    assert.ok(await page.evaluate(()=>lastVideo.paused&&!lastVideo.hasAttribute('src')),reason);
  }
  assert.deepEqual(errors,[]);
});

test('Rewards keeps the tablet keyboard closed until the user taps a field',async t=>{
  const state=await fixture(t),browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(5000);await open(page,state.url,'ar',true,true,'owner',true);
  const isOpen=()=>page.evaluate(()=>WFTouchKeyboard.isOpen);
  assert.equal(await isOpen(),false);
  await action(page,'group').tap();await action(page,'podium').tap();await action(page,'reset').tap();
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await isOpen(),false);
  await page.locator('[data-reward-search]').tap();
  assert.equal(await isOpen(),true);
});

test('Chat rewards switch follows touch, handles short flicks and respects both ends',async t=>{
  const state=await fixture(t),browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:720},isMobile:true,hasTouch:true});
  const cdp=await page.context().newCDPSession(page);
  const segments=page.locator('.wr-segments');
  for(const lang of ['ar','en']){
    await open(page,state.url,lang);
    const forward=lang==='ar'?-1:1;
    const selected=()=>segments.getAttribute('data-selected');
    async function drag(dx,dy=0,checkTravel=false){
      const bounds=await segments.boundingBox(),x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
      const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      await touch('touchStart',[{x,y}]);
      await touch('touchMove',[{x:x+dx*forward,y:y+dy}]);
      if(checkTravel)assert.equal(await segments.evaluate(el=>el.style.getPropertyValue('--wr-slide')),dx*forward+'px');
      await touch('touchEnd',[]);
    }
    await drag(2,26);assert.equal(await selected(),'standings');
    await drag(-20);assert.equal(await selected(),'standings');
    await drag(20);assert.equal(await selected(),'mine');
    await drag(20);assert.equal(await selected(),'mine');
    await drag(-20);assert.equal(await selected(),'standings');
    await drag(54,0,true);assert.equal(await selected(),'mine');
    await action(page,'standings').tap();assert.equal(await selected(),'standings');
    assert.equal(await segments.evaluate(el=>el.style.getPropertyValue('--wr-slide')),'');
  }
  assert.deepEqual(state.requests,[]);
});


test('Tablet guide uses the existing rewards page, handles rotation and returns to standings',async t=>{
  const state=await fixture(t),browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:711,height:968},
    screen:{width:711,height:1138},locale:'ar',reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  await open(page,state.url,'ar');
  const trigger=action(page,'videoGuide'), screen=page.locator('section.wr-viewer');
  await trigger.tap();await watch(page);
  await action(page,'playVideo').tap();
  await action(page,'playVideo').tap();
  await page.locator('section.wr-viewer[data-playing-only]').waitFor();
  await screen.locator('video').tap();
  await page.locator('section.wr-viewer:not([data-playing-only])').waitFor();
  await action(page,'playVideo').tap();
  const before=await screen.locator('video').evaluate(v=>v.currentTime);
  for(const [width,height] of [[711,968],[1138,541],[777,1164],[1164,777],[1280,800]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>document.querySelector('.wr-viewer')?.offsetWidth===innerWidth);
    assert.equal(await page.locator('dialog.wr-viewer').count(),0);
    assert.deepEqual(await screen.boundingBox(),{x:0,y:0,width,height});
    assert.deepEqual(await screen.locator('video').boundingBox(),{x:0,y:0,width,height});
    assert.equal(await page.locator('.wr-layout').isVisible(),false);
    assert.equal(await screen.evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.ok(await screen.evaluate(el=>[...el.querySelectorAll('button')].filter(b=>b.offsetWidth).every(b=>{
      const r=b.getBoundingClientRect();
      return r.width>=44&&r.height>=44&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&
        b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })));
    const frame=await screen.locator('video').evaluate(v=>[getComputedStyle(v).objectFit,v.paused,Math.round(v.currentTime*10)]);
    assert.deepEqual(frame,['contain',true,Math.round(before*10)]);
    if(process.env.WOW_GUIDE_PREVIEW)await page.screenshot({path:path.join(process.env.WOW_GUIDE_PREVIEW,'guide-'+width+'x'+height+'.png')});
  }
  assert.equal(state.requests.length,1);
  await page.locator('#wfWorkerRewards').evaluate(d=>d.dispatchEvent(new Event('cancel',{cancelable:true})));
  await screen.waitFor({state:'detached'});
  assert.ok(await trigger.evaluate(b=>b===document.activeElement));
  assert.equal(await page.locator('.wr-layout').isVisible(),true);
  await trigger.tap();await action(page,'closeVideo').tap();
  await screen.waitFor({state:'detached'});
  assert.equal(await page.locator('#wfWorkerRewards[data-guide-screen]').count(),0);
  const desktop=await browser.newPage({viewport:{width:1280,height:800},hasTouch:false});
  await open(desktop,state.url,'en');await action(desktop,'videoGuide').click();
  const popup=desktop.locator('dialog.wr-viewer:modal');
  await popup.waitFor({timeout:4500});
  assert.ok((await popup.boundingBox()).width<1280);
  await desktop.keyboard.press('Escape');
  await popup.waitFor({state:'detached'});
});
