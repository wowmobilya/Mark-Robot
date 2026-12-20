'use strict';
// Run from the repository root with node --test tests/room-camera-lifecycle.browser.cjs
// The only media comes from a blank canvas. Serve only local fixture assets.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'..');
const origin = 'https://designer.test';
const fixture = '/mark-designer/web/index.html';
const model = {name:'Bench',parts:[{
  id:'Seat',plane:'xy',origin:[20,70,480],outline:[[0,0],[1550,0],[1550,620],[0,620]],
  thickness:100,finish:'upholstery'
}]};

test('Room preview handles denial and hidden camera requests, then releases the studio', {timeout:35000}, async t=>{
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH || undefined,
    args:['--host-resolver-rules=MAP * ~NOTFOUND','--disable-background-networking','--enable-unsafe-swiftshader']
  });
  t.after(()=>browser.close());
  const page = await browser.newPage({
    viewport:{width:390,height:844},hasTouch:true,offline:true,serviceWorkers:'block'
  });
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname===fixture)return route.fulfill({contentType:'text/html; charset=utf-8',body:
      '<html lang="ar"><div id="planPane"><div class="orbitbar"><div class="buttons"></div></div></div>'+
      '<script>window.model=()=>('+JSON.stringify(model)+')</script><script src="orbit.js"></script><script src="room-ar.js"></script>'});
    const file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.m?js$/.test(file)?{contentType:'text/javascript; charset=utf-8'}:{})});
  });
  await page.goto(origin+fixture);
  for(const mode of ['denied','streaming','pending']){
    const start=performance.now();
    await page.locator('[data-room-start]').tap();
    const dialog=page.locator('dialog[data-cad-model-studio][open]');
    const studio=dialog.frameLocator('iframe');
    await studio.locator('#tools').waitFor();
    const readyMs=performance.now()-start;
    const result=await studio.locator('#launch').evaluate(async(launch,mode)=>{
      const video=document.getElementById('room-camera');
      const canvas=document.createElement('canvas');
      canvas.width=80;
      canvas.height=60;
      const stream=canvas.captureStream(1);
      const [track]=stream.getVideoTracks();
      const hint=document.querySelector('#ar-hint').textContent;
      let resolveRequest;
      let requested=0;
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
        requested++;
        if(mode==='denied')throw new DOMException('fixture','NotAllowedError');
        if(mode==='pending')await new Promise(resolve=>resolveRequest=resolve);
        return stream;
      }});
      try{
        launch.click();
        if(mode==='streaming'){
          for(let n=0;n<25&&video.hidden;n++){
            canvas.getContext('2d').fillRect(0,0,80,60);
            track.requestFrame?.();
            await new Promise(resolve=>setTimeout(resolve,60));
          }
          if(video.hidden)throw Error('Canvas video did not start');
        }
        if(mode!=='denied'){
          Object.defineProperty(document,'hidden',{configurable:true,value:true});
          document.dispatchEvent(new Event('visibilitychange'));
          resolveRequest?.();
        }
        await new Promise(resolve=>setTimeout(resolve,0));
        return {requested,attached:video.srcObject!==null,disabled:launch.disabled,
          statusChanged:hint!==document.querySelector('#ar-hint').textContent,track:track.readyState};
      }finally{
        document.querySelector('#room-close').click();
        track.stop();
      }
    },mode);
    await dialog.locator('button').first().tap();
    await page.locator('dialog[data-cad-model-studio]').waitFor({state:'detached'});
    t.diagnostic(JSON.stringify({mode,readyMs,...result}));
    assert.equal(page.frames().length,1);
    assert.deepEqual(await page.evaluate(()=>model()),model);
    assert.equal(result.requested,1);
    assert.equal(result.attached,false,'A hidden preview retained a camera stream during '+mode);
    assert.equal(result.disabled,false);
    if(mode==='denied')assert.ok(result.statusChanged);
    else assert.equal(result.track,'ended');
  }
  assert.deepEqual(errors,[]);
});
