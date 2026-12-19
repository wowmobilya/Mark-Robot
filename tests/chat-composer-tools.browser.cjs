const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const source=path.join(__dirname,'..','modules','chat');

async function fixture(t,{locale='en',initial='',limit=8000,viewport={width:360,height:700}}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport,hasTouch:true});
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <style>:root{--text:#17303b;--text2:#465761;--card:#fff;--bg:#f4f8f9;--border:#c1cbd0;--brand-primary:#28637f;--ui-soft:#e6f2f6}dialog{width:min(480px,calc(100% - 50px));max-height:83dvh;overflow:auto;border:1px solid var(--border);border-radius:14px}</style>
    <textarea aria-label="Draft"></textarea><button id="tools" type="button">Tools</button>`);
  await page.addStyleTag({path:path.join(source,'composer-tools.css')});
  await page.addScriptTag({path:path.join(source,'composer-tools.js')});
  await page.evaluate(({locale,initial,limit})=>{
    document.documentElement.lang=locale;
    document.documentElement.dir=locale==='ar'?'rtl':'ltr';
    const draft=document.querySelector('textarea');
    draft.maxLength=limit;
    draft.value=initial;
    draft.setSelectionRange(initial.length,initial.length);
    const binding=window.fixture={allowed:true,scope:'room-1',inputs:[],draft};
    draft.addEventListener('input',event=>binding.inputs.push([draft.value,event.bubbles]));
    const tools=WFChatComposerTools.create({
      draft,lang:()=>locale,scope:()=>binding.scope,allowed:()=>binding.allowed,
      dialog(title){
        const d=document.createElement('dialog'),body=document.createElement('section');
        d.setAttribute('aria-label',title);d.append(body);document.body.append(d);d.showModal();
        d.addEventListener('close',()=>d.remove(),{once:true});
        return {d,body};
      }
    });
    binding.tools=tools;
    const button=document.querySelector('#tools');
    button.textContent=tools.label();button.onclick=tools.open;
  },{locale,initial,limit});
  const draft=page.locator('textarea');
  const action=key=>page.locator('dialog [data-draft-action="'+key+'"]');
  return {page,draft,action,open:()=>page.locator('#tools').click()};
}

test('draft actions use one editor, preserve original handles/links and dispatch ordinary input',async t=>{
  const initial='  alpha @Me https://example.org/Az\n \n\nsecond  ';
  const {page,draft,action,open}=await fixture(t,{initial});
  await open();
  const update=async(key,value)=>{
    await action(key).click();
    assert.equal(await draft.inputValue(),value,key);
  };
  await update('trim','alpha @Me https://example.org/Az\n \n\nsecond');
  await update('compact','alpha @Me https://example.org/Az\n\nsecond');
  await update('bullets','• alpha @Me https://example.org/Az\n\n• second');
  await update('numbers','1. alpha @Me https://example.org/Az\n\n2. second');
  await update('checklist','- [ ] alpha @Me https://example.org/Az\n\n- [ ] second');
  await update('quote','> alpha @Me https://example.org/Az\n\n> second');
  await update('upper','> ALPHA @Me https://example.org/Az\n\n> SECOND');
  await update('lower','> alpha @Me https://example.org/Az\n\n> second');
  await update('line','> alpha @Me https://example.org/Az\n\n> second\n');
  const checkpoint=await draft.inputValue();
  await update('clear','');
  await update('undo',checkpoint);
  const inputs=await page.evaluate(()=>fixture.inputs);
  assert.equal(inputs.length,11);
  assert.ok(inputs.every(([,bubbles])=>bubbles));
  assert.match(await page.locator('.wf-draft-stats').innerText(),/8,000/);
  await action('done').click();
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await draft.evaluate(element=>element===document.activeElement),true);
});

test('selection, Turkish casing, maximum length, keyboard opening and abort on room switch',async t=>{
  const {page,draft,action,open}=await fixture(t,{locale:'tr',initial:'önce i @İpek sonra',limit:22});
  await draft.focus();
  await draft.evaluate(element=>element.setSelectionRange(5,12,'backward'));
  await draft.press('Control+Shift+E');
  await page.getByRole('dialog',{name:'Taslak araçları'}).waitFor();
  assert.equal(await page.getByRole('radio',{name:'Seçili metin'}).isChecked(),true);
  await action('upper').click();
  assert.equal(await draft.inputValue(),'önce İ @İpek sonra');
  await action('undo').click();
  assert.equal(await draft.inputValue(),'önce i @İpek sonra');
  assert.deepEqual(await draft.evaluate(el=>[el.selectionStart,el.selectionEnd,el.selectionDirection]),[5,12,'backward']);
  await page.getByRole('radio',{name:'Tüm taslak'}).check();
  await action('checklist').click();
  assert.equal(await draft.inputValue(),'önce i @İpek sonra');
  assert.match(await page.getByRole('status').textContent(),/sınırını aşar/);
  await page.evaluate(()=>{fixture.scope='room-2';fixture.draft.value='other draft';});
  await action('clear').click();
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await draft.inputValue(),'other draft');
  await page.evaluate(()=>{fixture.allowed=false;});
  await open();
  assert.equal(await page.locator('dialog').count(),0);
});

test('Arabic narrow tools wrap, honor reduced motion and reject a stale draft value',async t=>{
  const {page,draft,action,open}=await fixture(t,{locale:'ar',initial:'مسودة قصيرة',viewport:{width:320,height:600}});
  await page.emulateMedia({reducedMotion:'reduce'});
  await open();
  const dialog=page.getByRole('dialog',{name:'أدوات الكتابة'});
  assert.equal(await action('trim').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.evaluate(()=>fixture.draft.value='تعديل متزامن');
  await action('clear').click();
  assert.equal(await draft.inputValue(),'تعديل متزامن');
  assert.match(await page.getByRole('status').innerText(),/تغيّرت المسودة/);
  await page.keyboard.press('Escape');
  // Escape hides the dialog from the accessibility tree before its native
  // close handler removes it. Wait for DOM removal before testing disposal.
  await page.locator('dialog').waitFor({state:'detached'});
  await page.evaluate(()=>fixture.tools.dispose());
  await draft.focus();
  await draft.press('Control+Shift+E');
  assert.equal(await page.locator('dialog').count(),0);
});

test('the Mark Chat attachment menu edits the open room and saves through chat.draft',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.route('https://chat-draft-tools.test/',route=>route.fulfill({
    contentType:'text/html',
    body:'<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="mainContent"><section id="page-chat" class="page active"><div id="chat"></div></section></main>'
  }));
  await page.goto('https://chat-draft-tools.test/');
  const modules=path.dirname(source);
  for(const file of ['files/styles.css','chat/styles.css','chat/composer-tools.css']){
    await page.addStyleTag({path:path.join(modules,file)});
  }
  for(const file of ['files/core.js','chat/core.js','chat/composer-tools.js','chat/workspace.js']){
    await page.addScriptTag({path:path.join(modules,file)});
  }
  await page.evaluate(()=>{
    const me={id:crypto.randomUUID(),name:'عضو',role:'owner'};
    const room={id:crypto.randomUUID(),name:'غرفة التجربة',kind:'group',role:'owner'};
    const second={...room,id:crypto.randomUUID(),name:'غرفة ثانية'};
    window.scopedWrites={roomId:room.id,secondRoom:second.id,drafts:[],sends:[]};
    window.WFNativeChatAdapter={mount(options){window.switchChatRoom=options.open;return {dispose(){}};}};
    WFChat.mount({lang:'ar',container:document.getElementById('chat'),params:{roomId:room.id},api:{
      can:()=>true,getSession:()=>({authenticated:true,userId:me.id,currentAccount:me}),
      localComposer:{get:async()=>null,put:async()=>true},
      async request(action,payload){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms')return {rooms:[room,second]};
        if(action==='chat.feed')return {messages:[],prefs:{draftRevision:'1',draft:payload.roomId===room.id?'أولاً\nثانياً':'الغرفة الثانية'}};
        if(action==='chat.draft'){scopedWrites.drafts.push(payload);return {saved:true,draftRevision:'2'};}
        if(action==='chat.send')scopedWrites.sends.push(payload);
        return {};
      }
    }});
  });
  const field=page.locator('.wf-chat-composer textarea');
  await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea')?.value==='أولاً\nثانياً');
  await page.locator('.wf-chat-attachments > summary').tap();
  await page.getByRole('button',{name:'أدوات الكتابة',exact:true}).tap();
  await page.getByRole('dialog',{name:'أدوات الكتابة'}).waitFor();
  await page.locator('[data-draft-action="numbers"]').tap();
  await page.locator('[data-draft-action="done"]').tap();
  const formatted='1. أولاً\n2. ثانياً';
  assert.equal(await field.inputValue(),formatted);
  await page.waitForFunction(text=>scopedWrites.drafts.some(row=>row.text===text&&row.roomId===scopedWrites.roomId),formatted);
  assert.equal(await page.evaluate(()=>scopedWrites.sends.length),0);
  await page.locator('.wf-chat-attachments > summary').tap();
  await page.getByRole('button',{name:'أدوات الكتابة',exact:true}).tap();
  const oldTools=page.getByRole('dialog',{name:'أدوات الكتابة'});
  await oldTools.waitFor();
  await page.evaluate(()=>switchChatRoom(scopedWrites.secondRoom));
  await oldTools.waitFor({state:'hidden'});
  assert.equal(await field.inputValue(),'الغرفة الثانية');
});
