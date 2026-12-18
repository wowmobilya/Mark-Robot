'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const file=path.resolve(__dirname,'../modules/platform/push/wow-device-feedback.js');

for(const engine of [chromium,webkit]){
  test(engine.name()+' ignores gesture ends and tolerates a missing audio device',async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const errors=[];
    const page=await browser.newPage({viewport:{width:360,height:760},hasTouch:true});
    page.on('pageerror',err=>errors.push(err.message));
    await page.setContent('<main></main>');
    await page.evaluate(()=>{
      window.attempts=0;
      window.AudioContext=class{constructor(){attempts++;throw Error('No audio device');}};
      window.WFMarkChatApp=true;
    });
    await page.addScriptTag({path:file});
    await page.evaluate(()=>{WFDeviceFeedback.mount(document.querySelector('main'),()=> 'en');});
    if(engine===chromium){
      const client=await page.context().newCDPSession(page);
      for(const [type,x] of [['touchStart',280],['touchMove',210],['touchMove',110],['touchEnd',110]]){
        await client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:630}]});
      }
      assert.equal(await page.evaluate(()=>attempts),0);
    }
    await page.getByRole('button',{name:'Preview'}).tap();
    await page.getByRole('button',{name:/Ringtone/}).tap();
    assert.ok(await page.evaluate(()=>attempts>0));
    assert.equal(await page.evaluate(()=>WFDeviceFeedback.getAudioContext()),null);
    assert.deepEqual(errors,[]);
  });
  test(engine.name()+' pending previews share one resume and cannot play after disposal',async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const page=await browser.newPage();
    await page.setContent('<main></main>');
    await page.evaluate(()=>{
      window.resumes=window.sounds=0;
      window.AudioContext=class{
        state='suspended';
        resume(){resumes++;return new Promise(resolve=>{window.finish=()=>{this.state='running';resolve();};});}
        createOscillator(){sounds++;throw Error('Unexpected playback');}
      };
      window.WFMarkChatApp=true;
    });
    await page.addScriptTag({path:file});
    await page.evaluate(()=>{window.view=WFDeviceFeedback.mount(document.querySelector('main'),()=> 'en');});
    await page.getByRole('button',{name:/Ringtone/}).click();
    await page.getByRole('button',{name:'Preview'}).click();
    const values=await page.evaluate(async()=>{
      view.dispose();finish();
      await new Promise(requestAnimationFrame);
      return [resumes,sounds];
    });
    assert.deepEqual(values,[1,0]);
  });
}
