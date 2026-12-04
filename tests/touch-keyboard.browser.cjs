// Optional real-browser boundary checks: node --test tests/touch-keyboard.browser.cjs
const {test,after}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');let browser;
after(async()=>{await browser?.close();});

async function fixture(t,{touch=true,lang='en',html='',localAccounts=false}={}){
  browser ||= process.env.BROWSER_ENGINE==='webkit'?await webkit.launch():await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const context=await browser.newContext({hasTouch:touch,viewport:{width:1280,height:900}});
  const page=await context.newPage();t.after(()=>context.close());
  if(localAccounts){
    // A local, secure origin gives the real identity provider IndexedDB and Web Crypto.
    await page.route('https://keyboard.test/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
    await page.goto('https://keyboard.test/');
    await page.setViewportSize({width:390,height:844});
  }
  await page.setContent('<!doctype html><html lang="'+lang+'"><head><style>body{font:16px sans-serif}input,textarea,button{min-height:32px}label{display:block;margin:8px}section{padding:10px}</style></head><body><section id="workspace"><label>Name <input id="name" value="draft"></label><label>Other <input id="other" value="untouched"></label>'+html+'</section></body></html>');
  for(const file of ['touch-keyboard.css','touch-keyboard.js'])if(fs.existsSync(path.join(root,file))){if(file.endsWith('.css'))await page.addStyleTag({path:path.join(root,file)});else await page.addScriptTag({path:path.join(root,file)});}
  await page.evaluate(()=>{window.seen=[];for(const event of ['input','change','blur'])document.addEventListener(event,e=>{if(e.target.closest?.('#workspace'))seen.push([e.target.id||e.target.name,event,e.target.value]);},true);});
  return page;
}
const action=async(page,key)=>{
  const target=page.locator('#wfTouchKeyboard [data-action="'+key+'"]:visible').first();
  if(!await target.count()&&['select','undo','left','right','paste','clear'].includes(key))await page.locator('#wfTouchKeyboard [data-action="tools"]').click();
  return target.click();
};
const chooseKeys=async(page,language)=>{await action(page,'language');await page.locator('#wfTouchKeyboard [data-language="'+language+'"]').click();};
const key=(page,value)=>page.locator('#wfTouchKeyboard [data-key]').evaluateAll((buttons,text)=>{const button=buttons.find(b=>b.dataset.key===text);if(!button)throw new Error('No key '+text);button.click();},value);
const select=async(page,start,end=start)=>page.locator('#wfTouchKeyboardEditor:not([hidden])').evaluate((el,range)=>{el.setSelectionRange(...range);},[start,end]);
const paste=async(page,text)=>page.locator('#wfTouchKeyboardEditor:not([hidden])').evaluate((el,text)=>{const data=new DataTransfer();data.setData('text/plain',text);el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));},text);
const preference=async(page,scope,value)=>{await page.locator(scope+' .wf-tk-choice-button').click();await page.locator('#wfKeyboardPreferences [data-keyboard-mode="'+value+'"]').click();};

test('a wide touch PC gets the app keyboard while an ordinary desktop keeps direct typing',async t=>{
  const desktop=await fixture(t,{touch:false});await desktop.locator('#name').fill('Hardware');
  assert.equal(await desktop.locator('#name').inputValue(),'Hardware');assert.equal(await desktop.locator('#wfTouchKeyboard[open]').count(),0);
  const touch=await fixture(t);await touch.locator('#name').click();
  assert.equal(await touch.locator('#wfTouchKeyboard[open]').count(),1,'touch capability, not narrow viewport, selects the keyboard');
  assert.equal(await touch.locator('#wfTouchKeyboardEditor').getAttribute('inputmode'),'none');
  assert.equal(await touch.locator('#wfTouchKeyboardEditor').evaluate(el=>el.readOnly),true);
  assert.equal(await touch.locator('#name').evaluate(el=>el.readOnly),false,'source fields retain their original editability');
});

test('a late compatibility click from the opening tap keeps the keyboard open',async t=>{
  const page=await fixture(t);
  const field=page.locator('#name');
  const bounds=await field.boundingBox();
  const point={x:Math.round(bounds.x+bounds.width/2),y:Math.round(bounds.y+bounds.height/2)};
  await field.evaluate(async(input,{x,y})=>{
    const options={bubbles:true,pointerId:1,pointerType:'touch',clientX:x,clientY:y,button:0};
    input.dispatchEvent(new PointerEvent('pointerdown',options));
    input.dispatchEvent(new PointerEvent('pointerup',options));
    await new Promise(requestAnimationFrame);
    const dialog=document.querySelector('#wfTouchKeyboard[open]');
    if(!dialog)throw new Error('The tap did not open the keyboard');
    const rect=dialog.getBoundingClientRect();
    if(y>=rect.top&&y<=rect.bottom&&x>=rect.left&&x<=rect.right)throw new Error('Tap must be outside the dialog');
    dialog.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:x,clientY:y}));
  },point);
  const pad=page.locator('#wfTouchKeyboard[open]');
  assert.equal(await pad.count(),1);
  await page.touchscreen.tap(point.x,point.y);
  await pad.waitFor({state:'detached'});
  assert.equal(await field.inputValue(),'draft');
});

test('selection replacement and grapheme backspace update the live draft and commit once',async t=>{
  const page=await fixture(t);await page.locator('#name').evaluate(el=>el.value='ab👨‍👩‍👧‍👦cd');await page.locator('#name').click();
  await select(page,2,13);await key(page,'x');assert.equal(await page.locator('#name').inputValue(),'abxcd');
  await paste(page,'é');assert.equal(await page.locator('#name').inputValue(),'abxécd');
  await action(page,'backspace');assert.equal(await page.locator('#name').inputValue(),'abxcd');
  await paste(page,'e\u0301');await action(page,'backspace');assert.equal(await page.locator('#name').inputValue(),'abxcd','a combining accent is deleted with its letter');
  assert.equal(await page.evaluate(()=>seen.filter(e=>e[1]==='change').length),0);
  await action(page,'done');assert.equal(await page.locator('#other').inputValue(),'untouched');
  assert.equal(await page.evaluate(()=>seen.filter(e=>e[1]==='change').length),1);assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
  await page.waitForTimeout(30);assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0,'closing does not reopen through focus restoration');
});

test('numeric drafts retain a trailing decimal and normalize Arabic digits without losing a pending sign',async t=>{
  const page=await fixture(t,{html:'<label>Amount <input id="amount" type="number" step="any" value="12.5"></label>'});await page.locator('#amount').click();
  await action(page,'select');await key(page,'-');assert.equal(await page.locator('#amount').inputValue(),'12.5','an incomplete sign is held in the editor');
  await key(page,'2');await key(page,'.');assert.equal(await page.locator('#wfTouchKeyboardEditor').inputValue(),'-2.');
  assert.equal(await page.locator('#amount').inputValue(),'-2');await key(page,'5');assert.equal(await page.locator('#amount').inputValue(),'-2.5');
  await action(page,'select');await paste(page,'١٢٫٧٥');assert.equal(await page.locator('#amount').inputValue(),'12.75');
  await key(page,'.');assert.equal(await page.locator('#amount').inputValue(),'12.75','a second decimal is rejected');
  await action(page,'done');assert.deepEqual(await page.evaluate(()=>seen.filter(e=>e[0]==='amount'&&e[1]==='change')),[['amount','change','12.75']]);
});

test('file, date, select, readonly and disabled controls keep their existing behavior',async t=>{
  const page=await fixture(t,{html:'<input id="file" type="file"><input id="date" type="date"><select id="choice"><option>A</option><option>B</option></select><input id="readonly" readonly value="calculated"><fieldset disabled><input id="disabled" value="locked"></fieldset>'});
  const result=await page.evaluate(()=>['file','date','choice','readonly','disabled'].map(id=>{const el=document.getElementById(id);const event=new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerType:'touch'});el.dispatchEvent(event);return [id,event.defaultPrevented];}));
  assert.deepEqual(result,[['file',false],['date',false],['choice',false],['readonly',false],['disabled',false]]);assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
});

test('all five layouts enter their own characters and Turkish shift preserves dotted I',async t=>{
  const page=await fixture(t);await page.locator('#name').click();await action(page,'clear');
  for(const [lang,char]of [['ar','ض'],['tr','ğ'],['en','q'],['fr','é'],['ru','й']]){await chooseKeys(page,lang);await key(page,char);}
  assert.equal(await page.locator('#name').inputValue(),'ضğqéй');await chooseKeys(page,'tr');await action(page,'shift');await key(page,'İ');
  assert.equal(await page.locator('#name').inputValue(),'ضğqéйİ');
  await page.evaluate(()=>document.documentElement.lang='fr');await page.waitForTimeout(20);assert.equal(await page.locator('#name').inputValue(),'ضğqéйİ','interface translation preserves the draft');
});

test('late-added fields and fields replaced by their input handler remain editable',async t=>{
  const page=await fixture(t);await page.evaluate(()=>{const field=document.createElement('input');field.id='dynamic';field.value='';document.getElementById('workspace').append(field);const listen=el=>el.addEventListener('input',()=>{const replacement=el.cloneNode();replacement.value=el.value;listen(replacement);el.replaceWith(replacement);});listen(field);});
  await page.locator('#dynamic').click();await key(page,'a');await key(page,'b');await key(page,'c');assert.equal(await page.locator('#dynamic').inputValue(),'abc');
  await action(page,'done');assert.equal(await page.evaluate(()=>seen.filter(e=>e[0]==='dynamic'&&e[1]==='change').length),1);
});

test('Next commits before moving to the next field even when change rebuilds the row',async t=>{
  const page=await fixture(t);await page.evaluate(()=>name=document.getElementById('name'));
  await page.locator('#name').evaluate(el=>el.addEventListener('change',()=>{const other=document.getElementById('other');other.replaceWith(other.cloneNode());}));
  await page.locator('#name').click();await key(page,'x');await action(page,'next');
  assert.equal(await page.evaluate(()=>WFTouchKeyboard.activeField.id),'other');await action(page,'select');await key(page,'z');await action(page,'done');
  assert.equal(await page.locator('#name').inputValue(),'draftx');assert.equal(await page.locator('#other').inputValue(),'z');
});

test('multiline return, hardware editing on touch, password masking and maxlength use the same editor',async t=>{
  const page=await fixture(t,{html:'<textarea id="notes">first</textarea><input id="password" type="password" maxlength="4" value="">'});await page.locator('#notes').click();await action(page,'enter');await page.locator('#wfTouchKeyboardEditor').press('a');
  assert.equal(await page.locator('#notes').inputValue(),'first\na');await action(page,'done');await page.locator('#password').click();
  assert.equal(await page.locator('#wfTouchKeyboardEditor').getAttribute('type'),'password');await paste(page,'abc😀');assert.equal(await page.locator('#password').inputValue(),'abc','maxlength never leaves half a surrogate');
  await key(page,'x');assert.equal(await page.locator('#password').inputValue(),'abcx');await key(page,'y');assert.equal(await page.locator('#password').inputValue(),'abcx');
  await action(page,'done');assert.equal(await page.locator('#wfTouchKeyboardEditor').inputValue(),'');assert.equal(await page.locator('#password').inputValue(),'abcx');
});

test('search registration runs the original action after commit and parent navigation dismisses safely',async t=>{
  const page=await fixture(t,{html:'<input id="lookup" type="search"><button id="noop" type="button">Outside</button>'});
  await page.evaluate(()=>{window.calls=[];WFTouchKeyboard.register('lookup',{action:'search',onOpen(){calls.push('open');},onSubmit(field){calls.push('search:'+field.value);},onClose(detail){calls.push('close:'+detail.reason);}});});
  await page.locator('#lookup').click();await key(page,'q');await action(page,'done');assert.deepEqual(await page.evaluate(()=>calls),['open','close:submit','search:q']);
  await page.locator('#name').click();await key(page,'x');await page.evaluate(()=>document.getElementById('workspace').hidden=true);await page.waitForTimeout(30);
  assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);assert.equal(await page.locator('#name').inputValue(),'draftx');assert.equal(await page.evaluate(()=>seen.filter(e=>e[0]==='name'&&e[1]==='change').length),1);
});

test('cancelled beforeinput and existing input normalizers are respected',async t=>{
  const page=await fixture(t);await page.locator('#name').evaluate(el=>{el.value='';el.addEventListener('beforeinput',event=>{if(event.data==='x')event.preventDefault();});el.addEventListener('input',()=>{el.value=el.value.toUpperCase();});});
  await page.locator('#name').click();await key(page,'x');assert.equal(await page.locator('#name').inputValue(),'');await key(page,'a');assert.equal(await page.locator('#name').inputValue(),'A');assert.equal(await page.locator('#wfTouchKeyboardEditor').inputValue(),'A');
  await page.locator('#wfTouchKeyboardEditor').press('Escape');assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
});

test('account login accepts native touch typing while keeping the saved Mark keyboard for the unlocked app',async t=>{
  for(const reuse of [false,true])await t.test(reuse?'Mark keyboard used before locking':'saved Mark keyboard has never been opened',async t=>{
    const page=await fixture(t,{localAccounts:true,lang:reuse?'ar':'en',html:'<div id="stab-language"></div>'});
    await preference(page,'#stab-language','wow');
    if(reuse)await page.setViewportSize({width:667,height:320});
    await page.addStyleTag({path:path.join(root,'accounts-access.css')});
    for(const file of ['accounts-policy.js','accounts-data-policy.js','accounts-core.js','accounts-local-provider.js','accounts-access.js']){
      await page.addScriptTag({path:path.join(root,file)});
    }
    const username='ضğqéй',password='keyboardtest';
    await page.evaluate(async({username,password})=>{
      await WFAccountAccess.ready;
      await WFAccountAccess.service.bootstrapOwner({name:'Keyboard Test',username,password});
      await WFAccountAccess.service.signOut();
    },{username,password});
    const pad=page.locator('#wfTouchKeyboard');
    if(reuse){
      await page.locator('#name').tap();
      await pad.locator('[data-action="done"]').tap();
    }
    await page.evaluate(()=>{window.loginReady=WFAccountAccess.beforeInit();});
    const user=page.locator('#wfAccountLoginUsername'),secret=page.locator('#wfAccountLoginPassword');
    const submit=page.locator('#wfAccountLoginForm [type="submit"]');
    await user.waitFor();
    const background=page.locator('#workspace');
    assert.equal(await background.evaluate(el=>el.inert),true);
    assert.equal(await background.isVisible(),false);
    for(const [field,value]of [[user,username],[secret,password]]){
      await field.tap();
      assert.equal(await field.evaluate(el=>el===document.activeElement&&!el.readOnly&&el.inputMode!=='none'),true);
      await page.keyboard.insertText(value);
      assert.equal(await field.inputValue(),value);
      assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
    }
    assert.equal(await secret.getAttribute('type'),'password');
    assert.equal(await secret.getAttribute('autocomplete'),'current-password');
    assert.equal(await page.locator('#wfTouchKeyboardEditor').evaluateAll(fields=>fields.every(el=>el.value==='')),true);
    assert.equal(await background.evaluate(el=>el.inert),true);
    await submit.tap();
    await page.evaluate(()=>window.loginReady);
    assert.equal(await page.evaluate(()=>WFAccountAccess.actor().username),username);
    assert.equal(await background.evaluate(el=>el.inert),false);
    assert.equal(await page.evaluate(()=>localStorage.getItem('wf_touch_keyboard_mode')),'wow');
    await page.locator('#name').tap();
    await chooseKeys(page,'en');await pad.locator('[data-key="x"]').tap();
    await pad.locator('[data-action="done"]').tap();
    assert.equal(await page.locator('#name').inputValue(),'draftx');
  });
});

test('phone login defaults to editable native fields and the device preference survives reload',async t=>{
  const page=await fixture(t,{localAccounts:true,html:'<div id="stab-language"></div>'});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addStyleTag({path:path.join(root,'accounts-access.css')});
  for(const file of ['accounts-policy.js','accounts-data-policy.js','accounts-core.js','accounts-local-provider.js','accounts-access.js'])
    await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(async()=>{
    await WFAccountAccess.ready;
    await WFAccountAccess.service.bootstrapOwner({name:'Test',username:'owner',password:'passwordtest'});
    await WFAccountAccess.service.signOut();
    window.loginReady=WFAccountAccess.beforeInit();
  });
  const choice=page.locator('#stab-language .wf-tk-choice');
  assert.equal(await choice.getAttribute('data-mode'),'device');
  const user=page.locator('#wfAccountLoginUsername'),password=page.locator('#wfAccountLoginPassword');
  await user.waitFor();
  assert.equal(await page.locator('.wf-account-login .wf-tk-choice-button:visible').count(),0);
  for(const [field,value] of [[user,'owner'],[password,'passwordtest']]){
    await field.tap();assert.equal(await field.evaluate(el=>el===document.activeElement&&!el.readOnly&&el.inputMode!=='none'),true);
    await field.pressSequentially(value);assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
  }
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  await page.evaluate(()=>loginReady);
  assert.equal(await page.evaluate(()=>WFAccountAccess.actor().username),'owner');
  await preference(page,'#stab-language','wow');
  await page.locator('#wfKeyboardPreferences').waitFor({state:'detached'});
  assert.equal(await choice.getAttribute('data-mode'),'wow');
  await page.locator('#name').tap();await action(page,'done');
  await preference(page,'#stab-language','device');
  const field=page.locator('#name');await field.tap();await field.fill('edited');assert.equal(await field.inputValue(),'edited');
  assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
  await page.reload();await page.setContent('<div id="stab-language"></div>');
  await page.addScriptTag({path:path.join(root,'touch-keyboard.js')});
  await page.setViewportSize({width:1100,height:800});
  assert.equal(await page.locator('.wf-tk-choice').getAttribute('data-mode'),'device');
});

test('Mark keyboard preferences are a localized app dialog and an explicit desktop choice enables typing',async t=>{
  const page=await fixture(t,{touch:false,html:'<div id="stab-language"></div>'});
  assert.equal(await page.locator('.wf-tk-choice select').count(),0);
  assert.equal(await page.locator('.wf-tk-choice').getAttribute('data-mode'),'device');
  const trigger=page.locator('.wf-tk-choice-button');
  for(const [lang,label]of [['ar','لوحة مارك'],['tr','Mark klavyesi'],['en','Mark keyboard'],['fr','Clavier Mark'],['ru','Клавиатура Марка']]){
    await page.evaluate(lang=>document.documentElement.lang=lang,lang);
    await trigger.click();
    const dialog=page.locator('#wfKeyboardPreferences');
    assert.equal(await dialog.isVisible(),true);
    assert.equal(await dialog.locator('h2').innerText(),label);
    assert.equal(await dialog.getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    await dialog.press('Escape');
    assert.equal(await trigger.evaluate(node=>node===document.activeElement),true);
    assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
  }
  await page.evaluate(()=>document.documentElement.lang='en');
  await preference(page,'#stab-language','wow');
  await page.locator('#name').click();await key(page,'x');await action(page,'close');
  assert.equal(await page.locator('#name').inputValue(),'draftx');
  assert.equal(await page.locator('#wfTouchKeyboardEditor').inputValue(),'');
  await preference(page,'#stab-language','device');
  await page.locator('#name').fill('hardware again');
  assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
});

test('keyboard preferences fit a narrow screen, support keyboard navigation and never reopen on dismissal',async t=>{
  const page=await fixture(t,{touch:false,html:'<div id="stab-language"></div>'});
  await page.setViewportSize({width:320,height:568});
  await page.locator('.wf-tk-choice-button').click();
  const dialog=page.locator('#wfKeyboardPreferences');
  const box=await dialog.boundingBox();assert(box.x>=0&&box.x+box.width<=321);
  assert.equal(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth),true);
  await page.mouse.click(box.x+3,box.y+3);assert.equal(await dialog.isVisible(),true,'padding is inside the app dialog');
  await dialog.locator('[data-keyboard-mode="device"]').focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await dialog.locator('[data-keyboard-mode="wow"]').evaluate(node=>node===document.activeElement),true);
  await page.keyboard.press('Enter');
  assert.equal(await dialog.count(),0);
  assert.equal(await page.locator('.wf-tk-choice').getAttribute('data-mode'),'wow');
  assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
  await page.locator('.wf-tk-choice-button').click();
  await page.locator('#wfKeyboardPreferences [data-action="show-keyboard"]').click();
  assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),1);
  await action(page,'close');await page.waitForTimeout(30);
  assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
});

test('the login dock fits every key and the language and editing controls of its assigned track',async t=>{
  const page=await fixture(t,{html:'<div id="stab-language"></div><div id="wfAccountLock"><form><input id="dockName"><input id="dockNumber" type="number"><button id="sign">Sign in</button></form></div>'});
  await preference(page,'#stab-language','wow');
  await page.addStyleTag({content:`
    #wfAccountLock{position:fixed;inset:0;display:grid;grid-template-rows:minmax(0,1fr) 210px;grid-template-areas:'form' 'keyboard';background:white}
    #wfAccountLock>form{align-self:start}#wfAccountLock>form input{max-width:85px}
    @media(orientation:landscape){#wfAccountLock{grid-template-columns:minmax(0,1fr) 55%;grid-template-rows:minmax(0,1fr);grid-template-areas:'form keyboard'}}
    @media(min-width:750px) and (orientation:portrait){#wfAccountLock{grid-template-rows:minmax(0,1fr) 330px}}`});
  const pad=page.locator('#wfTouchKeyboard');
  async function check(selector,stage){
    const failures=await pad.evaluate((node,filter)=>{
      const viewport=window.visualViewport,outer=node.getBoundingClientRect();
      const result=[];
      for(const el of [node,...node.querySelectorAll('.wf-tk-body,.wf-tk-keys')])
        if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)result.push('scroll '+(el.id||el.className));
      for(const el of node.querySelectorAll(filter)){
        const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
        const center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        if(r.x<outer.x-1||r.y<outer.y-1||r.right>outer.right+1||r.bottom>outer.bottom+1||
           r.x<-.5||r.right>viewport.width+1||r.y<-.5||r.bottom>viewport.height+1||!el.contains(center))
          result.push(el.dataset.key||el.dataset.action||el.dataset.language||el.id);
      }
      return result;
    },selector);
    assert.deepEqual(failures,[],stage);
  }
  for(const [width,height] of [[320,568],[568,320],[390,844],[667,320],[768,1024],[1024,768],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>WFTouchKeyboard.open(document.getElementById('dockName')));
    assert.equal(await pad.evaluate(n=>n.parentElement.id==='wfAccountLock'&&!n.matches(':modal')),true,'same-screen dock');
    assert.equal(await page.locator('#wfAccountLock').getAttribute('data-wf-keyboard-open'),'true');
    for(const [language,keyCount] of [['ar',59],['tr',49],['en',43],['fr',56],['ru',50]]){
      await action(page,'language');
      assert.equal(await pad.locator('[data-language]:visible').count(),5);
      await check('[data-language],.wf-tk-editor','language chooser '+width);
      await pad.locator('[data-language="'+language+'"]').click();
      assert.equal(await pad.locator('[data-language]:visible').count(),0);
      assert.equal(await pad.locator('.wf-tk-row button:visible').count(),keyCount);
      await check('button,.wf-tk-editor',language+' '+width);
      await action(page,'tools');await check('button,.wf-tk-editor','tools '+language+' '+width);
      await action(page,'tools');
    }
    await action(page,'symbols');assert.equal(await pad.locator('.wf-tk-row button:visible').count(),55);
    await check('button,.wf-tk-editor','symbols '+width);
    await action(page,'next');assert.equal(await pad.locator('.wf-tk-row button:visible').count(),15);
    await check('button,.wf-tk-editor','number '+width);await action(page,'done');
  }
});

test('direct form submission from a dock clears the password mirror before the existing handler runs once',async t=>{
  const page=await fixture(t,{html:'<div id="wfAccountLock"><form id="signForm"><input id="actualPassword" type="password"><button id="actualSubmit">Sign in</button></form></div>'});
  await page.evaluate(()=>{
    window.events=[];window.submits=[];
    window.addEventListener('wf-touch-keyboard-visibility',e=>events.push(e.detail));
    document.getElementById('signForm').addEventListener('submit',e=>{
      e.preventDefault();submits.push([actualPassword.value,wfTouchKeyboardEditor.value,WFTouchKeyboard.isOpen]);
      actualPassword.value='';
    });
  });
  await page.locator('#actualPassword').click();await key(page,'x');
  assert.equal(await page.locator('#wfTouchKeyboard').evaluate(n=>n.matches(':modal')),false);
  await page.locator('#actualSubmit').click({timeout:1000});
  assert.deepEqual(await page.evaluate(()=>submits),[['x','',false]]);
  assert.deepEqual(await page.evaluate(()=>events),[{open:true,ownerId:'wfAccountLock'},{open:false,ownerId:'wfAccountLock'}]);
  assert.equal(await page.locator('#wfAccountLock').getAttribute('data-wf-keyboard-open'),null);
  await page.locator('#name').click();
  assert.equal(await page.locator('#wfTouchKeyboard').evaluate(n=>n.matches(':modal')),true);
});

test('the language button is reachable from the editor and arrow selection preserves the draft',async t=>{
  const page=await fixture(t);
  await page.locator('#name').click();
  const editor=page.locator('#wfTouchKeyboardEditor'),toggle=page.locator('#wfTouchKeyboard [data-action=language]');
  await editor.press('Tab');
  assert.equal(await toggle.evaluate(n=>n===document.activeElement),true);
  await toggle.press('Enter');await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.language),'tr');
  await page.keyboard.press('Enter');assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.equal(await editor.evaluate(n=>n===document.activeElement),true);
  await key(page,'ğ');assert.equal(await page.locator('#name').inputValue(), 'draftğ');
  await action(page,'language');await page.keyboard.press('Escape');
  assert.equal(await toggle.evaluate(n=>n===document.activeElement),true);
  await page.keyboard.press('Escape');assert.equal(await page.locator('#wfTouchKeyboard[open]').count(),0);
});

test('concealing a source password while docked also re-masks the live editor',async t=>{
  const page=await fixture(t,{html:'<div id="wfAccountLock"><form><input id="visiblePassword" autocomplete="current-password"><button id="mask" type="button" onclick="visiblePassword.type=\'password\'">Hide</button></form></div>'});
  await page.locator('#visiblePassword').click();await key(page,'x');
  await page.locator('#mask').click();
  await page.waitForFunction(()=>document.querySelector('#wfTouchKeyboardEditor').type==='password');
  assert.equal(await page.locator('#visiblePassword').inputValue(),'x');
  await action(page,'done');assert.equal(await page.locator('#wfTouchKeyboardEditor').inputValue(),'');
});
