'use strict';
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const repo = path.resolve(__dirname, '..');
const engine = process.env.BROWSER_ENGINE === 'webkit' ? 'webkit' : 'chromium';
let browser;
before(async () => {
  browser = await (engine === 'webkit' ? webkit : chromium).launch(engine === 'webkit' ? {headless:true} : {
    executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless:true
  });
});
after(async () => { await browser?.close(); });

async function fixture(t, {lang='en', width=390, height=800, duration=4}={}) {
  const page = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce', hasTouch:true});
  t.after(() => page.close());
  await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{configurable:true,value:{effectiveType:'4g',saveData:true}}));
  await page.route('https://voice.test/', route => route.fulfill({contentType:'text/html', body:`<!doctype html>
    <html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>*{box-sizing:border-box}body{margin:0;padding:12px;font:16px system-ui;--brand-primary:#196643;--text:#17291e;--text2:#546658;--card:white;--border:#ccd5ce;--collab-accent:#196643;background:#f3f6f2;color:var(--text)}
    #history{display:grid;gap:8px}.wf-chat-line{display:flex}.wf-chat-bubble{max-width:86%;padding:8px;border:1px solid var(--border);border-radius:12px;background:white}.wf-chat-draft-info,.wf-chat-trailing-tools{margin-top:12px}</style>
    <main id="page-chat"><section class="wf-chat"><section id="history"></section><section class="wf-chat-composer">
    <div class="wf-chat-draft-info"></div><div class="wf-chat-send-tools"><div class="wf-chat-trailing-tools"></div></div></section></section></main></html>`}));
  await page.goto('https://voice.test/');
  for (const file of ['modules/files/core.js','modules/chat/voice-notes.js']) {
    if (fs.existsSync(path.join(repo,file))) await page.addScriptTag({path:path.join(repo,file)});
  }
  const css = path.join(repo,'modules/chat/voice-notes.css');
  if (fs.existsSync(css)) await page.addStyleTag({path:css});
  assert(await page.evaluate(() => typeof window.WFChatVoiceNotes?.create === 'function'), 'opening an audio message must provide its inline player');
  await page.evaluate(({lang,duration}) => {
    const sampleRate=8000, samples=sampleRate*duration, bytes=new ArrayBuffer(44+samples*2), view=new DataView(bytes);
    function label(offset,value){for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));}
    label(0,'RIFF');view.setUint32(4,36+samples*2,true);label(8,'WAVE');label(12,'fmt ');
    view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,sampleRate,true);
    view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);label(36,'data');view.setUint32(40,samples*2,true);
    for(let i=0;i<samples;i++)view.setInt16(44+i*2,Math.round((i<sampleRate?0:800)*Math.sin(2*Math.PI*220*i/sampleRate)*(1+.8*Math.sin(i/380))),true);
    window.sample=new File([bytes],'voice-12345.wav',{type:'audio/wav'});
    window.language=lang;window.currentRoom='room-a';window.allowed=true;window.mode='ok';window.loads=[];window.issued=[];window.revoked=[];window.micRequests=0;
    if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=()=>{micRequests++;throw Error('No microphone in fixture');};
    const make=URL.createObjectURL.bind(URL), revoke=URL.revokeObjectURL.bind(URL);
    URL.createObjectURL=blob=>{const url=make(blob);issued.push(url);return url;};
    URL.revokeObjectURL=url=>{revoked.push(url);revoke(url);};
    const createMessage=id=>({id,roomId:'room-a',asset:{id:'asset-'+id,kind:'audio',mime:'audio/wav',name:'voice-12345.wav',bytes:sample.size},expiresAt:null});
    window.rows=[createMessage('1'),createMessage('2')];
    const {el,button}=WFFileCore;
    window.voice=WFChatVoiceNotes.create({el,act:button,lang:()=>language,roomNow:id=>allowed&&id===currentRoom,load:async(m,signal)=>{
      loads.push({id:m.id,signal});
      if(mode==='pending')await new Promise(resolve=>window.continueLoad=resolve);
      if(mode==='network')throw Error('DOWNLOAD_FAILED');
      if(mode==='denied'||!allowed)throw Error('ACCESS_DENIED');
      if(mode==='invalid')return new Blob(['not audio'],{type:'audio/wav'});
      return sample;
    }});
    window.render=()=>{voice.sync(rows,currentRoom);const history=document.querySelector('#history');history.replaceChildren();
      for(const m of rows){const item=voice.player(m);if(!item)continue;const row=el('article',null,'wf-chat-line'),bubble=el('div',null,'wf-chat-bubble');row.dataset.id=m.id;bubble.append(item);row.append(bubble);history.append(row);}
    };
    window.mountRecorder=(canPause=true)=>{
      window.actions=[];window.recordPaused=false;window.recordElapsed=6500;
      const bar=voice.recordControls({elapsed:()=>recordElapsed, paused:()=>recordPaused,canPause,
        togglePause:()=>{recordPaused=!recordPaused;actions.push('pause');},review:()=>actions.push('review'),send:()=>actions.push('send'),cancel:()=>actions.push('cancel')});
      document.querySelector('.wf-chat-trailing-tools').replaceChildren(bar);
    };
    render();
  },{lang,duration});
  return page;
}

test('posted clips fetch on tap and preserve position across pause, speed changes and feed refresh', async t => {
  const page=await fixture(t), first=page.locator('[data-id="1"]');
  assert.deepEqual(await page.evaluate(()=>[loads.length,issued.length,micRequests]),[0,0,0]);
  await first.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.15);
  await first.getByRole('button',{name:'Pause voice note',exact:true}).click();
  const paused=await page.evaluate(()=>document.querySelector('audio').currentTime);
  await page.evaluate(()=>render());
  assert.equal(await page.evaluate(()=>document.querySelector('audio').paused),true);
  const speed=first.getByRole('button',{name:/Playback speed/});
  await speed.click();assert.equal(await page.evaluate(()=>document.querySelector('audio').playbackRate),1.5);
  await speed.click();assert.equal(await page.evaluate(()=>document.querySelector('audio').playbackRate),2);
  const seek=first.getByRole('slider');await seek.focus();await seek.press('End');await seek.press('ArrowLeft');
  await page.waitForFunction(p=>document.querySelector('audio').currentTime>p+2,paused);
  await first.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('audio').ended);
  assert.equal(await page.evaluate(()=>loads.length),1);
  assert.equal(await first.getByRole('button',{name:'Play voice note',exact:true}).count(),1);
  assert.equal(await first.getByText('Listened',{exact:true}).count(),1);
});

test('listening tools seek in five-second steps, choose an exact speed, repeat one note and recover focus',async t=>{
  const page=await fixture(t,{width:320,lang:'ar',duration:16});
  const first=page.locator('[data-id="1"]'),second=page.locator('[data-id="2"]');
  const tools=first.getByRole('button',{name:'أدوات الاستماع'});
  await tools.click();
  const strip=first.getByRole('group',{name:'أدوات الاستماع'});
  await strip.waitFor();
  const box=await strip.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=320);
  assert.equal(await strip.getByRole('button',{name:'تقدّم 5 ثوانٍ'}).isDisabled(),true);
  assert.equal(await page.evaluate(()=>loads.length),0);
  await strip.getByRole('combobox',{name:'سرعة التشغيل'}).selectOption('0.75');
  await strip.getByRole('checkbox',{name:'كرّر هذه الرسالة'}).check();
  await first.getByRole('button',{name:'تشغيل الرسالة الصوتية',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.15);
  assert.deepEqual(await page.evaluate(()=>[document.querySelector('audio').playbackRate,document.querySelector('audio').loop]),[.75,true]);
  await first.getByRole('button',{name:'إيقاف الرسالة مؤقتاً',exact:true}).click();
  const slider=first.getByRole('slider');
  await slider.evaluate(input=>{input.value='1';input.dispatchEvent(new Event('input',{bubbles:true}));});
  const position=()=>page.evaluate(()=>document.querySelector('audio').currentTime);
  const initial=await position();
  await strip.getByRole('button',{name:'تقدّم 5 ثوانٍ'}).click();
  assert.ok(Math.abs(await position()-initial-5)<.25);
  assert.match(await strip.locator('.wf-voice-remaining').innerText(),/المتبقي · 0:10/);
  await strip.getByRole('button',{name:'ارجع 5 ثوانٍ'}).click();
  assert.ok(Math.abs(await position()-initial)<.25);
  await slider.press('PageUp');assert.ok(Math.abs(await position()-initial-5)<.25);
  await slider.press('PageDown');assert.ok(Math.abs(await position()-initial)<.25);
  await strip.getByRole('button',{name:'اذهب إلى البداية'}).click();
  assert.ok(await position()<.15);
  await strip.getByRole('button',{name:'تقدّم 5 ثوانٍ'}).click();
  await second.getByRole('button',{name:'تشغيل الرسالة الصوتية',exact:true}).click();
  await second.getByRole('button',{name:'إيقاف الرسالة مؤقتاً',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.querySelector('audio').loop),false);
  assert.match(await first.locator('.wf-voice-hint').innerText(),/تابع من 0:05/);
  await strip.getByRole('button',{name:'تقدّم 5 ثوانٍ'}).click();
  assert.equal(await page.evaluate(()=>loads.length),2,'seeking the paused note does not fetch it');
  await strip.getByRole('button',{name:'ارجع 5 ثوانٍ'}).press('Escape');
  assert.equal(await tools.getAttribute('aria-expanded'),'false');
  assert.equal(await tools.evaluate(node=>node===document.activeElement),true);
  await first.getByRole('button',{name:'تشغيل الرسالة الصوتية',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>9.8);
});

test('voice tools open once, respect reduced motion, localize their labels and retire on lost access',async t=>{
  const page=await fixture(t,{width:320,lang:'ar'});
  const first=page.locator('[data-id="1"]'),second=page.locator('[data-id="2"]');
  const tools=first.getByRole('button',{name:'أدوات الاستماع'});
  await tools.click();
  const strip=first.getByRole('group',{name:'أدوات الاستماع'});
  assert.equal(await strip.evaluate(node=>node.getAnimations().length),0);
  await second.getByRole('button',{name:'أدوات الاستماع'}).click();
  assert.equal(await tools.getAttribute('aria-expanded'),'false');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{document.documentElement.dataset.wfMotion='reduced';language='fr';render();});
  await first.getByRole('button',{name:'Outils d’écoute'}).click();
  await first.getByRole('button',{name:'Reculer de 5 secondes'}).waitFor();
  assert.equal(await first.locator('.wf-voice-listening').evaluate(node=>node.getAnimations().length),0);
  assert.deepEqual(await first.getByRole('combobox',{name:'Vitesse de lecture'}).locator('option').allTextContents(),
    ['0.75×','1×','1.25×','1.5×','1.75×','2×']);
  await page.evaluate(()=>{allowed=false;voice.sync([],currentRoom);});
  assert.equal(await first.locator('.wf-voice-listening').isVisible(),false);
  assert.equal(await first.getByRole('button',{name:'Outils d’écoute'}).isDisabled(),true);
  assert.deepEqual(await page.evaluate(()=>[loads.length,issued.length,micRequests]),[0,0,0]);
});

test('a second voice note or recorder interrupts playback and a local draft stays staged when paused',async t=>{
  const page=await fixture(t),first=page.locator('[data-id="1"]'),second=page.locator('[data-id="2"]');
  await first.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.1);
  await second.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('audio:not([src=""])').length>0&&loads.length===2&&Array.from(document.querySelectorAll('audio')).some(a=>!a.paused&&a.currentTime>.1));
  assert.equal(await first.getByRole('button',{name:'Play voice note',exact:true}).count(),1);
  assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('audio')).filter(a=>!a.paused).length),1);
  await page.evaluate(()=>{window.slot=document.querySelector('.wf-chat-draft-info');slot.append(voice.draftPlayer(sample));});
  const draft=page.locator('.wf-chat-draft-info');
  await draft.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('audio')).some(a=>!a.paused&&a.currentTime>.1));
  await draft.getByRole('button',{name:'Pause voice note',exact:true}).click();
  assert(await page.evaluate(()=>slot.firstChild===voice.draftPlayer(sample)));
  assert.equal(await page.evaluate(()=>loads.length),2);
  await draft.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.evaluate(()=>mountRecorder());
  assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('audio')).some(a=>!a.paused)),false);
  await page.evaluate(()=>{voice.clearDraft();voice.dispose();});
  assert(await page.evaluate(()=>issued.every(u=>revoked.includes(u))));
});

test('cancelled, removed, expired or unauthorized pending clips cannot start later',async t=>{
  const page=await fixture(t), first=page.locator('[data-id="1"]');
  await page.evaluate(()=>window.mode='pending');
  for(const reason of ['cancel','removed','room','expired','permission','dispose']){
    await first.getByRole('button',{name:'Play voice note',exact:true}).click();
    await first.getByRole('button',{name:'Cancel loading',exact:true}).waitFor();
    if(reason==='cancel')await first.getByRole('button',{name:'Cancel loading',exact:true}).click();
    await page.evaluate(reason=>{
      if(reason==='removed')voice.sync([],currentRoom);
      if(reason==='room'){currentRoom='room-b';voice.sync([],currentRoom);}
      if(reason==='permission')allowed=false;
      if(reason==='expired')rows[0].expiresAt=new Date(Date.now()-200).toISOString();
      if(reason==='dispose')voice.dispose();
      continueLoad();
    },reason);
    await page.waitForFunction(()=>!document.querySelector('[aria-label="Cancel loading"]'));
    assert.equal(await page.evaluate(()=>issued.length),0,reason);
    if(['cancel','removed','room','dispose'].includes(reason))assert.equal(await page.evaluate(()=>loads.at(-1).signal.aborted),true,reason);
    if(reason!=='dispose')await page.evaluate(()=>{allowed=true;currentRoom='room-a';rows=rows.map(m=>({...m,expiresAt:null}));render();});
  }
});

test('network and decoding failures expose a retry while hidden or revoked media stops immediately',async t=>{
  const page=await fixture(t), first=page.locator('[data-id="1"]');
  await page.evaluate(()=>window.mode='network');
  await first.getByRole('button',{name:'Play voice note',exact:true}).click();
  await first.getByRole('button',{name:'Retry voice note',exact:true}).waitFor();
  await page.evaluate(()=>window.mode='invalid');await first.getByRole('button',{name:'Retry voice note',exact:true}).click();
  await first.getByRole('button',{name:'Retry voice note',exact:true}).waitFor();
  assert(await page.evaluate(()=>issued.length===1&&revoked.includes(issued[0])));
  await page.evaluate(()=>window.mode='ok');await first.getByRole('button',{name:'Retry voice note',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.1);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('audio')).some(a=>!a.paused)),false);
  await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await first.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('audio')).some(a=>!a.paused));
  await page.evaluate(()=>window.allowed=false);
  await page.waitForFunction(()=>issued.every(u=>revoked.includes(u))&&Array.from(document.querySelectorAll('audio')).every(a=>a.paused));
  assert(await first.getByRole('button').first().isDisabled());
});

test('recording actions follow explicit taps and elapsed time, including on narrow RTL and landscape screens',async t=>{
  for(const [lang,width,height] of [['ar',320,640],['en',667,375]]){
    const page=await fixture(t,{lang,width,height});
    const labels=lang==='ar'?['إيقاف التسجيل مؤقتاً','متابعة التسجيل','مراجعة التسجيل','إرسال الرسالة الصوتية','حذف التسجيل']:['Pause recording','Resume recording','Review recording','Send voice note','Discard recording'];
    const first=page.locator('[data-id="1"]'),play=first.getByRole('button').first();
    await play.click();await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.1);
    if(process.env.VOICE_SCREENSHOT_DIR){fs.mkdirSync(process.env.VOICE_SCREENSHOT_DIR,{recursive:true});
      await page.screenshot({path:path.join(process.env.VOICE_SCREENSHOT_DIR,engine+'-'+lang+'-playing.png')});}
    await page.evaluate(()=>mountRecorder());
    const bar=page.locator('.wf-chat-trailing-tools');
    await bar.getByText('0:06',{exact:true}).waitFor();assert.deepEqual(await page.evaluate(()=>actions),[]);
    await bar.getByRole('button',{name:labels[0],exact:true}).click();await bar.getByRole('button',{name:labels[1],exact:true}).waitFor();
    if(process.env.VOICE_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.VOICE_SCREENSHOT_DIR,engine+'-'+lang+'-recording.png')});
    const boxes=await bar.getByRole('button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    assert(boxes.every(box=>Math.abs(box.top-boxes[0].top)<1),'recording actions occupy one row');
    for(const box of boxes){
      assert(box.left>=0&&box.right<=width&&box.width>=43&&box.height>=43,JSON.stringify(box));
    }
    const layout=await page.evaluate(()=>({content:document.documentElement.scrollWidth,viewport:innerWidth,
      overflow:[...document.querySelectorAll('*')].filter(node=>{
        const {left,right}=node.getBoundingClientRect();return left<-.5||right>innerWidth+.5;
      }).map(node=>node.className?.baseVal||node.className||node.localName)}));
    assert.ok(layout.content<=layout.viewport,JSON.stringify(layout));
    await bar.getByRole('button',{name:labels[1],exact:true}).click();
    await bar.getByRole('button',{name:labels[2],exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>actions),['pause','pause','review']);
    await page.evaluate(()=>mountRecorder(false));assert.equal(await bar.getByRole('button',{name:labels[0],exact:true}).count(),0);
    await bar.getByRole('button',{name:labels[4],exact:true}).click();assert.deepEqual(await page.evaluate(()=>actions),['cancel']);
    await page.evaluate(()=>mountRecorder());await bar.getByRole('button',{name:labels[3],exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>[...actions,micRequests]),['send',0]);await page.close();
  }
});

test('a voice draft recorded by the browser can be reviewed and sought before its first playback finishes',async t=>{
  const page=await fixture(t);
  if (!await page.evaluate(()=>typeof MediaRecorder==='function')) { t.skip('This engine build has no native MediaRecorder');return; }
  await page.evaluate(()=>{
    const button=document.createElement('button');button.textContent='Create test audio';document.body.append(button);
    button.onclick=async()=>{
      const context=new AudioContext();await context.resume();
      const stream=context.createMediaStreamDestination(),oscillator=context.createOscillator(),gain=context.createGain();
      gain.gain.value=.02;oscillator.connect(gain).connect(stream);oscillator.start();
      const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(m=>MediaRecorder.isTypeSupported(m));
      const rec=new MediaRecorder(stream.stream,type?{mimeType:type}:{}),parts=[];
      rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      rec.onstop=async()=>{
        oscillator.stop();for(const track of stream.stream.getTracks())track.stop();await context.close();
        const file=new File(parts,'voice-245.webm',{type:rec.mimeType});
        document.querySelector('.wf-chat-draft-info').append(voice.draftPlayer(file));
      };
      rec.start(250);setTimeout(()=>rec.stop(),2600);
    };
  });
  await page.getByRole('button',{name:'Create test audio'}).click();
  const draft=page.locator('.wf-chat-draft-info');
  await draft.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.1);
  await draft.getByRole('button',{name:'Pause voice note',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('.wf-chat-draft-info input').disabled,null,{timeout:4000});
  const slider=draft.getByRole('slider');
  assert(Number(await slider.getAttribute('max'))>=2,'native duration available before playback finishes');
  await slider.focus();await slider.press('End');await slider.press('ArrowLeft');
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>1.5);
  assert.equal(await page.evaluate(()=>loads.length),0);
});

test('short decoded notes draw their actual silence and peaks and retire the waveform on loss of access',async t=>{
  const page=await fixture(t),first=page.locator('[data-id="1"]'), waveform=first.locator('.wf-voice-wave');
  assert.equal(await waveform.count(),0);
  await first.getByRole('button',{name:'Play voice note',exact:true}).click();
  await waveform.waitFor({timeout:3000});
  const bounds=await waveform.locator('path').first().evaluate(p=>{const {x,width,height}=p.getBBox();return {x,width,height};});
  assert(bounds.x>=26&&bounds.width>60&&bounds.height>10,JSON.stringify(bounds));
  await page.evaluate(()=>{allowed=false;voice.sync(rows,currentRoom);});
  assert.equal(await waveform.count(),0);
});

test('changing the workspace language updates an active note and its native range without restarting it',async t=>{
  const page=await fixture(t),first=page.locator('[data-id="1"]');
  await first.getByRole('button',{name:'Play voice note',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.1);
  await page.evaluate(()=>{language='fr';render();});
  assert.equal(await first.getByRole('button',{name:'Mettre le message en pause'}).count(),1);
  assert.equal(await first.getByRole('slider',{name:'Position de lecture'}).count(),1);
  assert.equal(await page.evaluate(()=>loads.length===1&&!document.querySelector('audio').paused),true);
});

async function workspace(t,lang) {
  const page=await fixture(t,{lang,width:320,height:660});
  const integration=process.env.CHAT_VOICE_WORKSPACE_ROOT || repo;
  const index=fs.readFileSync(path.join(integration,'index.html'),'utf8');
  await page.evaluate(()=>{
    voice.dispose();document.querySelectorAll('style').forEach(s=>s.remove());
    document.documentElement.className='wf-section-mode';
    document.body.innerHTML='<main id="mainContent" class="main"><section id="page-chat" class="page active wf-ops-page wf-module-page"><header class="sct-sticky-header wf-heading-row"><div class="sct-sticky-title wf-centered-heading"><h1></h1></div></header><div class="wf-module-statusbar"></div><div class="wf-ops-body"></div></section></main>';
    document.querySelector('h1').textContent=language==='ar'?'الدردشة':'Chat';
  });
  const styles=[];
  for (const item of index.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi)) {
    if(item[1])styles.push(item[1]);
    else if(!item[2].includes(':')){
      const file=path.join(integration,item[2].split('?')[0]);
      if(fs.existsSync(file))styles.push(fs.readFileSync(file,'utf8'));
    }
  }
  await page.addStyleTag({content:styles.join('\n')});
  await page.addStyleTag({path:path.join(repo,'modules/chat/voice-notes.css')});
  for(const file of ['modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(integration,file)});
  const bytes=await page.evaluate(async()=>Array.from(new Uint8Array(await sample.arrayBuffer())));
  const downloads=[];
  await page.route('https://voice.test/storage/v1/object/sign/mark-robot-private/**',r=>{
    downloads.push(r.request().url());return r.fulfill({contentType:'audio/wav',body:Buffer.from(bytes)});
  });
  await page.evaluate(()=>{
    window.WOW_CLOUD_CONFIG={projectUrl:location.origin};window.requests=[];window.sessionVersion=1;
    const me={id:crypto.randomUUID(),role:'owner'}, room={id:crypto.randomUUID(),kind:'team',name:language==='ar'?'فريق التصنيع':'Workshop team',unread:0};
    const messages=rows.map((m,i)=>({...m,roomId:room.id,authorId:i===1?me.id:'peer',author:i===1?(language==='ar'?'أنا':'Me'):(language==='ar'?'ورشة التجميع':'Assembly team'),text:i===1?(language==='ar'?'تأكيد قياس الرف قبل القص.':'Confirm the shelf measurement before cutting.'):'',createdAt:new Date(Date.UTC(2026,10,29,8,20+i)).toISOString()}));
    const api={getSession:()=>({currentAccount:me,workspaceId:'synthetic',sessionVersion}),can:p=>allowed&&['chat.view','chat.edit'].includes(p),async request(action,body){
      requests.push(action);
      if(action==='chat.sendFile'){window.sentAudio=body;return {id:'509'};}
      if(action==='chat.init')return {me};
      if(action==='chat.rooms')return {rooms:[room]};
      if(action==='chat.members')return {members:[]};
      if(action==='chat.feed')return {messages,prefs:{wallpaper:'plain',readId:'2'},readByPeer:'2'};
      if(action==='chat.asset'){
        if(mode==='pending')await new Promise(resolve=>window.resolveHandle=resolve);
        return {url:location.origin+'/storage/v1/object/sign/mark-robot-private/test-audio'};
      }
      return {};
    }};
    window.chat=WFChat.mount({container:document.querySelector('.wf-ops-body'),api,lang:language,params:{roomId:room.id}});
  });
  await page.locator('.wf-chat-line').first().waitFor();
  return {page,downloads};
}

test('the real workspace rechecks the bound account before using a signed audio handle',async t=>{
  const {page,downloads}=await workspace(t,'ar');
  const first=page.locator('[data-msg="1"]'),second=page.locator('[data-msg="2"]');
  assert.equal(await page.evaluate(()=>requests.includes('chat.asset')),false);
  await first.locator('.wf-chat-menu').click();
  await page.getByRole('dialog').getByRole('button',{name:'تفاصيل الملف الصوتي'}).waitFor();
  await page.getByRole('dialog').evaluate(dialog=>dialog.close());
  assert.equal(await page.evaluate(()=>requests.includes('chat.asset')),false);
  assert.equal(await first.getByRole('button',{name:'تشغيل الرسالة الصوتية'}).count(),1);
  await first.getByRole('button',{name:'تشغيل الرسالة الصوتية'}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.5);
  assert.equal(downloads.length,1);assert.equal(await page.evaluate(()=>micRequests),0);
  if(process.env.VOICE_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.VOICE_SCREENSHOT_DIR,engine+'-workspace-ar-playing.png')});
  await page.evaluate(()=>window.mode='pending');await second.getByRole('button',{name:'تشغيل الرسالة الصوتية'}).click();
  await page.waitForFunction(()=>typeof resolveHandle==='function');
  await page.evaluate(()=>{sessionVersion++;resolveHandle();});
  await page.waitForFunction(()=>!document.querySelector('[aria-label="إلغاء التحميل"]'));
  assert.equal(downloads.length,1);
  assert(await page.evaluate(()=>issued.every(u=>revoked.includes(u))));
  await page.evaluate(()=>chat.dispose());
});

test('reviewing and discarding real workspace capture keeps the synthetic recording local',async t=>{
  const {page}=await workspace(t,'ar');
  if(!await page.evaluate(()=>typeof MediaRecorder==='function')) {t.skip('This engine build has no native MediaRecorder');return;}
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      micRequests++;const context=new AudioContext();window.fixtureContext=context;await context.resume();
      const out=context.createMediaStreamDestination(),tone=context.createOscillator(),gain=context.createGain();
      gain.gain.value=.02;tone.connect(gain).connect(out);tone.start();return out.stream;
    };
  });
  const tools=page.locator('.wf-chat-send-tools'),draft=page.locator('.wf-chat-draft-info');
  await tools.getByRole('button',{name:'رسالة صوتية',exact:true}).click();
  await tools.getByRole('button',{name:'إيقاف التسجيل مؤقتاً'}).waitFor();
  await tools.getByText('0:01',{exact:true}).waitFor();
  await tools.getByRole('button',{name:'إيقاف التسجيل مؤقتاً'}).click();
  const status=await tools.locator('.wf-voice-record-status').boundingBox();
  assert(status.height<28,'paused Arabic status fits a single line inside the actual 320px workspace');
  if(process.env.VOICE_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.VOICE_SCREENSHOT_DIR,engine+'-workspace-ar-paused-recording.png')});
  await tools.getByRole('button',{name:'متابعة التسجيل'}).click();
  await tools.getByRole('button',{name:'مراجعة التسجيل'}).click();
  await draft.locator('.wf-voice-wave').waitFor();
  await page.waitForFunction(()=>/0:00 \/ 0:0[1-9]/.test(document.querySelector('.wf-chat-draft-info .wf-voice-time')?.innerText));
  await draft.getByRole('button',{name:'تشغيل الرسالة الصوتية'}).click();
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.1);
  await draft.getByRole('button',{name:'إيقاف الرسالة مؤقتاً'}).click();
  await draft.getByRole('button',{name:'إلغاء',exact:true}).click();
  assert.equal(await draft.locator('.wf-voice-note').count(),0);
  assert.deepEqual(await page.evaluate(()=>[requests.includes('chat.sendFile'),requests.includes('chat.send'),micRequests]),[false,false,1]);
  await page.evaluate(async()=>{chat.dispose();await fixtureContext.close();});
});

async function recordingWorkspace(t,lang='ar'){
  const result=await workspace(t,lang),{page}=result;
  if(!await page.evaluate(()=>typeof MediaRecorder==='function')){t.skip('This engine build has no native MediaRecorder');return;}
  await page.evaluate(async()=>{
    const context=new AudioContext(),oscillator=context.createOscillator(),gain=context.createGain();
    await context.resume();gain.gain.value=.03;oscillator.connect(gain);oscillator.start();
    window.captureTest={context,streams:[],mode:'ready'};
    navigator.mediaDevices.getUserMedia=async()=>{
      micRequests++;
      if(captureTest.mode==='denied')throw new DOMException('Denied','NotAllowedError');
      const out=context.createMediaStreamDestination();gain.connect(out);captureTest.streams.push(out.stream);
      if(captureTest.mode==='pending')await new Promise(resolve=>captureTest.allow=resolve);
      return out.stream;
    };
  });
  return result;
}
async function pressMic(page){
  const mic=page.locator('.wf-chat-primary-action[data-action=voice]');
  await mic.hover(); // Wait for the composer to settle after a cancellation or room redraw.
  const {x,y,width,height}=await mic.boundingBox();
  const point={x:x+width/2,y:y+height/2};
  await page.mouse.move(point.x,point.y);await page.mouse.down();return point;
}
test('holding the bottom mic sends the recorded file exactly once on release and consumes the following click',async t=>{
  const h=await recordingWorkspace(t);if(!h)return;
  const {page}=h;
  assert.equal(await page.locator('[data-attachment=voice]').count(),0);
  const original=await page.locator('.wf-chat-primary-action').elementHandle();
  await pressMic(page);await page.getByText('اسحب للإلغاء',{exact:true}).waitFor();
  assert.equal(await original.evaluate(n=>n===document.querySelector('.wf-chat-held-mic')),true);
  await page.getByText('ارفع إصبعك للإرسال · اسحب للأعلى للتثبيت',{exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelector('.wf-chat-record-time')?.textContent.includes('0:01'));
  assert.equal(await page.evaluate(()=>requests.includes('chat.sendFile')),false);
  await page.mouse.up();
  await page.waitForFunction(()=>window.sentAudio&&document.querySelector('.wf-chat-primary-action[data-action=voice]:enabled'));
  await page.locator('.wf-chat-primary-action').evaluate(n=>n.click());
  assert.equal(await page.locator('.wf-chat-slide-hint').count(),0);
  assert.deepEqual(await page.evaluate(()=>[micRequests,requests.filter(a=>a==='chat.sendFile').length,captureTest.streams[0].active,
    sentAudio.mime.startsWith('audio/'),!!sentAudio.data,!!sentAudio.requestId]),[1,1,false,true,true,true]);
  await page.evaluate(()=>captureTest.context.close());
});

test('sliding inward cancels and sliding up locks without sending in both layout directions',async t=>{
  for(const lang of ['ar','en']){
    const h=await recordingWorkspace(t,lang);if(!h)return;
    const {page}=h,held=page.locator('.wf-chat-slide-hint'),info=page.locator('.wf-chat-draft-info');
    let p=await pressMic(page);await held.waitFor();
    const inward=await held.getAttribute('data-inward')==='right'?1:-1;
    await page.mouse.move(p.x+inward*78,p.y,{steps:4});await page.mouse.up();
    await page.getByText(lang==='ar'?'أُلغي التسجيل':'Recording canceled',{exact:true}).waitFor();
    assert.equal(await info.locator('.wf-voice-note').count(),0);
    p=await pressMic(page);await held.waitFor();
    await page.mouse.move(p.x,p.y-78,{steps:4});await page.mouse.up();
    await page.locator('.wf-voice-record').waitFor();assert.equal(await held.count(),0);
    await page.waitForFunction(()=>captureTest.streams.at(-1).active);
    await page.getByRole('button',{name:lang==='ar'?'حذف التسجيل':'Discard recording',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>[micRequests,requests.includes('chat.sendFile'),captureTest.streams.some(s=>s.active)]),[2,false,false]);
    await page.evaluate(()=>captureTest.context.close());
  }
});

test('release during microphone permission, interrupted capture, rejected permission and keyboard activation respect the original gesture',async t=>{
  const h=await recordingWorkspace(t,'en');if(!h)return;
  const {page}=h,button=page.locator('.wf-chat-primary-action[data-action=voice]');
  await page.evaluate(()=>{captureTest.mode='pending';});
  await pressMic(page);
  await page.evaluate(()=>chat.updateLanguage('en')); // A normal composer redraw can arrive during the hold threshold.
  await page.waitForFunction(()=>typeof captureTest.allow==='function');
  assert.equal(await page.evaluate(()=>chat.hasUnsavedChanges()),true);
  assert.equal(await page.locator('.wf-chat-slide-hint').count(),0);
  await page.mouse.up();await page.evaluate(()=>captureTest.allow());
  await page.waitForFunction(()=>!captureTest.streams[0].active);
  assert.equal(await page.locator('[data-recording],.wf-chat-draft-info .wf-voice-note').count(),0);
  await page.evaluate(()=>{captureTest.mode='ready';});
  await pressMic(page);await page.locator('.wf-chat-slide-hint').waitFor();
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));await page.mouse.up();
  assert.equal(await page.locator('[data-recording],.wf-chat-slide-hint').count(),0);
  await page.evaluate(()=>{captureTest.mode='denied';});await button.click();
  await page.waitForFunction(()=>!document.querySelector('[data-capture-pending]')&&micRequests===3);
  assert.equal(await page.locator('[data-recording]').count(),0);
  await page.evaluate(()=>{captureTest.mode='ready';});await button.focus();await page.keyboard.press('Enter');
  await page.locator('.wf-voice-record').waitFor();
  assert.equal(await page.locator('.wf-voice-review').evaluate(button=>document.activeElement===button),true);
  await page.getByRole('button',{name:'Discard recording'}).click();
  assert.deepEqual(await page.evaluate(()=>[micRequests,requests.includes('chat.sendFile'),captureTest.streams.some(s=>s.active)]),[4,false,false]);
  await page.evaluate(()=>captureTest.context.close());
});

test('a real Chromium touch hold shows the Arabic hint and honors the device vibration preference on cancellation',async t=>{
  if(engine!=='chromium'){t.skip('Chromium DevTools touchscreen input');return;}
  const h=await recordingWorkspace(t);if(!h)return;
  const {page}=h;
  await page.evaluate(()=>{
    window.pulses=[];Object.defineProperty(navigator,'vibrate',{configurable:true,value:n=>{pulses.push(n);return true;}});
    localStorage.setItem('wf-device-feedback-v1',JSON.stringify({haptics:true,vibration:false,sound:false,touch:false}));
  });
  await page.addScriptTag({path:path.join(repo,'modules/platform/push/wow-device-feedback.js')});
  const session=await page.context().newCDPSession(page);
  const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  for(const enabled of [true,false]){
    if(!enabled)await page.evaluate(()=>{
      localStorage.setItem('wf-device-feedback-v1',JSON.stringify({haptics:false,vibration:false,sound:false,touch:false}));
      window.dispatchEvent(new StorageEvent('storage',{key:'wf-device-feedback-v1'}));pulses.length=0;
    });
    const mic=page.locator('.wf-chat-primary-action[data-action=voice]'),box=await mic.boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    await touch('touchStart',[{x,y,id:1}]);const hint=page.getByText('اسحب للإلغاء',{exact:true});await hint.waitFor();
    assert.equal(await hint.evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight),true);
    if(enabled&&process.env.VOICE_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.VOICE_SCREENSHOT_DIR,'arabic-held-microphone.png')});
    const dir=await hint.getAttribute('data-inward')==='right'?1:-1;
    await page.waitForTimeout(140);await touch('touchMove',[{x:x+76*dir,y,id:1}]);await touch('touchEnd',[]);
    await page.getByText('أُلغي التسجيل',{exact:true}).waitFor();assert.equal(await hint.count(),0);
    assert.deepEqual(await page.evaluate(()=>pulses.filter(n=>n>0)),enabled?[22,16]:[]);
  }
  assert.deepEqual(await page.evaluate(()=>[micRequests,requests.includes('chat.sendFile'),captureTest.streams.some(s=>s.active)]),[2,false,false]);
  await session.detach();await page.evaluate(()=>captureTest.context.close());
});

test('eligible small visible voice notes prefetch once and replay without another download',async t=>{
 const page=await fixture(t);
 await page.evaluate(()=>{navigator.connection.saveData=false;rows=rows.map(r=>({...r,id:'fast'+r.id}));render();});
 await page.waitForFunction(()=>loads.length===2);
 const first=page.locator('[data-id="fast1"]');
 await first.getByRole('button',{name:'Play voice note',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>0.1);
 assert.equal(await page.evaluate(()=>loads.length),2);
 await page.evaluate(()=>voice.stopPlayback());await first.getByRole('button',{name:'Play voice note',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>0);
 assert.equal(await page.evaluate(()=>loads.length),2);
});
