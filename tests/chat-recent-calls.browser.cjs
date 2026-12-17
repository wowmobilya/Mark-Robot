'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

for(const engine of [chromium,webkit])test(engine.name()+' recent calls group like events, expose details and keep calling separate',async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:660},hasTouch:true,reducedMotion:'reduce',timezoneId:'UTC'});
  page.setDefaultTimeout(4500);
  await page.setContent('<!doctype html><html lang="ar" dir="rtl" data-theme="dark"><body><main></main></body></html>');
  await page.addStyleTag({path:path.join(__dirname,'../modules/chat/call-directory.css')});
  await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-directory.js')});
  await page.clock.install({time:new Date('2026-12-17T12:00:00Z')});
  await page.evaluate(()=>{
    const room={id:'room',kind:'direct',peer:{id:'peer',name:'ليلى '+('LONG'.repeat(40))}};
    const calls=[
      [36,'peer','video','completed'],[37,'peer','video','completed'],
      [38,'me','video','completed'],[39,'me','audio','completed'],
      [40,'me','audio','missed'],[41,'peer','audio','missed'],
      [719,'peer','audio','missed'],[721,'peer','audio','missed']
    ].map(([minutes,callerId,kind,status],i)=>({roomId:room.id,id:'call'+i,callerId,kind,status,
      createdAt:new Date(Date.now()-minutes*60000).toISOString(),durationSeconds:70+i}));
    window.dials=[];
    window.directory=WFChatCallDirectory.create({
      host:document.querySelector('main'),lang:()=>document.documentElement.lang,userId:()=>'me',
      online:()=>true,allowed:()=>true,busy:()=>false,currentRooms:()=>[room],roomName:r=>r.peer.name,
      request:async()=>({history:calls}),redial:(target,kind)=>window.dials.push([target.id,kind]),
      addAvatar:row=>{const n=document.createElement('span');n.className='wf-chat-avatar';row.append(n);}
    });
    directory.open();
  });
  const rows=page.locator('.wf-directory-row'),first=rows.first(),summary=first.locator('summary');
  await summary.waitFor();
  assert.equal(await rows.count(),7);
  assert.equal(await first.locator('.wf-directory-count').innerText(),'(2)');
  assert.match(await summary.locator('time').innerText(),/36/);
  await summary.tap();
  const detail=first.locator('.wf-directory-history');
  assert.equal(await detail.isVisible(),true);
  assert.equal(await detail.locator('time').count(),2);
  assert.deepEqual(await detail.locator('bdi').allTextContents(),['1:10','1:11']);
  assert.equal(await detail.evaluate(n=>getComputedStyle(n).animationName),'none');
  await page.clock.fastForward(61000);
  assert.match(await summary.locator('time').innerText(),/37/);
  assert.equal(await detail.isVisible(),true);
  await summary.press('Enter');
  assert.equal(await detail.isVisible(),false);
  for(const [width,language] of [[320,'ar'],[320,'ru'],[360,'tr'],[820,'fr'],[1366,'en']]){
    await page.setViewportSize({width,height:740});
    await page.evaluate(lang=>{
      const html=document.documentElement;html.lang=lang;html.dir=lang==='ar'?'rtl':'ltr';
      html.dataset.theme=lang==='ar'?'dark':'light';html.style.fontSize='125%';directory.render();
    },language);
    await summary.press('Space');
    assert.equal(await detail.isVisible(),true);
    assert.equal(await page.locator('.wf-directory-scroll,.wf-directory-row,.wf-directory-filter').evaluateAll(
      nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)),true,language+' should fit');
    await summary.press('Space');
  }
  assert.deepEqual(await page.evaluate(()=>window.dials),[]);
  await first.locator('.wf-directory-redial').tap();
  assert.deepEqual(await page.evaluate(()=>window.dials),[['room','video']]);
  await page.evaluate(()=>directory.dispose());
});
