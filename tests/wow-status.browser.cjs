const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

async function setup(t){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 t.after(()=>browser.close());
 const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
 page.setDefaultTimeout(4000);
 await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html data-wf-chat-app><body style="font-family:system-ui"><button id="launch">Status</button></body></html>'}));
 await page.goto('https://wow.test/');
 for(const file of ['chat/access.css','modules/chat/styles.css','modules/chat/status.css'])await page.addStyleTag({path:path.resolve(__dirname,'..',file)});
 await page.addScriptTag({path:path.resolve(__dirname,'../modules/chat/status.js')});
 await page.evaluate(()=>{
  const image=crypto.randomUUID(),video=crypto.randomUUID(),own=crypto.randomUUID();
  const base={createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+60000).toISOString(),kind:'image',name:'Layla',category:'work'};
  window.rows=[
   {...base,id:image,caption:'تجهيز الدفعة الجديدة',name:'ليلى أحمد'},
   {...base,id:video,caption:'تعديل المقاسات',category:'issue',kind:'video',name:'أحمد محمود'},
   {...base,id:own,mine:true,canManage:true,category:'done',name:'مالك الشركة',caption:'اكتمل التسليم'},
   {...base,id:crypto.randomUUID(),name:'Expired',expiresAt:new Date(0).toISOString()}
  ];
  window.WOW_CLOUD_CONFIG={projectUrl:'https://media.test'};
  window.requests=[];window.authorized=true;window.canPost=true;window.hours=48;
  window.request=async(action,data)=>{
   requests.push({action,...data});
   if(action==='list')return {items:structuredClone(rows),hours,...window.permissions};
   if(action==='media'){
    if(window.defer)return new Promise(resolve=>window.finish=resolve);
    const isVideo=data.id===video;
    return {url:'https://media.test/storage/v1/object/sign/wow-chat-status/status/'+data.id+(isVideo?'.webm':'.png')+'?token=fixture',mime:isVideo?'video/webm':'image/png'};
   }
   if(action==='viewers')return {seen:[{name:'Sara',viewedAt:base.createdAt}],unseen:[{name:'<img src=x>'}]};
   if(action==='post'){if(window.fail)throw Error();return {id:own};}
   return {ok:true};
  };
  window.scope='company-1/account-1/session-1';window.online=true;
  window.show=(language='ar')=>WOWChatStatus.open({language,request,canPost:()=>canPost,current:()=>authorized,scope:()=>scope,online:()=>online});
  launch.focus();show();
 });
 await page.route('https://media.test/**',route=>route.fulfill({contentType:'image/png',path:path.resolve(__dirname,'../chat/icon-192.png')}));
 return page;
}
async function shot(page,name){
 if(process.env.STATUS_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.STATUS_SCREENSHOTS_DIR,'status-'+name+'.png')});
}
async function feedbackPage(t){
 const page=await setup(t);
 await page.evaluate(()=>{
  const base=request;
  rows[0].reaction=null;rows[0].comment='';rows[2].reaction=null;rows[2].comment='';
  rows.splice(1,1); // adjacent colleague and own photos in server order
  window.request=async(action,data,options)=>{
   if(action==='media')window.mediaSignal=options?.signal;
   if(action==='feedback'){
    requests.push({action,...data});
    if(window.fail)throw Error('failed');
    if(window.hold)await new Promise(resolve=>window.finishSave=resolve);
    const row=rows.find(row=>row.id===data.id);
    row.reaction=data.reaction;row.comment=data.comment;
    return {ok:true,reaction:row.reaction,comment:row.comment};
   }
   if(action==='viewers')return {seen:[{name:'Sara',viewedAt:rows[0].createdAt,reaction:'dislike',comment:'<img src=x> تجربة'}],unseen:[{name:'Alex',comment:'hidden'}]};
   if(action==='view'&&window.holdView)await new Promise(resolve=>window.finishView=resolve);
   return base(action,data);
  };
  show('en');
 });
 return page;
}
test('only confirmed views enable feedback, reactions preserve unsent text and comments preserve reactions',async t=>{
 const page=await feedbackPage(t);
 const action=key=>page.locator('[data-action='+key+']');
 await page.evaluate(()=>window.holdView=true);
 await page.locator('[data-group=fresh]').first().tap();
 await page.waitForFunction(()=>window.finishView);
 assert(await action('like').isDisabled());
 await page.evaluate(()=>finishView());
 const field=page.locator('textarea');
 const sendIcon=await action('submit').locator('svg').elementHandle();
 await field.fill('  draft text  ');
 assert(await sendIcon.evaluate(icon=>icon.isConnected));
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.locator('h2').innerText(),'ليلى أحمد');
 await action('like').tap();
 assert.deepEqual(await page.evaluate(()=>requests.at(-1)),{action:'feedback',id:await page.evaluate(()=>rows[0].id),reaction:'like',comment:''});
 assert.equal(await field.inputValue(),'  draft text  ');
 assert.equal(await action('like').getAttribute('aria-pressed'),'true');
 await field.press('Enter');
 assert.equal(await field.inputValue(),'draft text');
 await action('dislike').tap();
 assert.equal(await action('like').getAttribute('aria-pressed'),'false');
 assert.equal(await action('dislike').getAttribute('aria-pressed'),'true');
 await action('dislike').tap();
 assert.equal(await action('dislike').getAttribute('aria-pressed'),'false');
 assert.deepEqual(await page.evaluate(()=>requests.filter(r=>r.action==='feedback').map(r=>[r.reaction,r.comment])),
  [['like',''],['like','draft text'],['dislike','draft text'],[null,'draft text']]);
 await field.fill('👍'.repeat(501));
 assert(await action('submit').isDisabled());
 await field.fill('👍'.repeat(500));await action('submit').tap();
 assert.equal(await page.evaluate(()=>rows[0].comment),'👍'.repeat(500));
 await field.fill('');await page.getByRole('button',{name:'Delete comment'}).tap();
 assert.equal(await page.evaluate(()=>rows[0].comment),'');
 assert.equal(await page.evaluate(()=>sessionStorage.length+localStorage.length),0);
});
test('feedback errors retain the draft, prevent duplicate sends, and never change the next status',async t=>{
 const page=await feedbackPage(t);
 await page.evaluate(()=>window.fail=true);
 await page.locator('[data-group=fresh]').first().tap();
 const field=page.locator('textarea'),send=page.locator('[data-action=submit]');
 await field.fill('check');await send.tap();
 await page.getByText(/Request failed/).waitFor();
 assert.equal(await field.inputValue(),'check');
 await page.evaluate(()=>{window.fail=false;window.hold=true;});
 await send.tap();assert(await send.isDisabled());
 await send.evaluate(button=>button.click());
 await page.locator('[data-action=next]').tap();
 await page.evaluate(()=>finishSave());
 assert.equal(await page.locator('textarea').count(),0);
 assert.equal(await page.locator('.ws-message').textContent(),'');
 assert.equal(await page.evaluate(()=>requests.filter(r=>r.action==='feedback').length),2);
 await page.locator('[data-action=viewers]').tap();
 assert.equal(await page.locator('.ws-vote').innerText(),'Dislike');
 assert.equal(await page.locator('.ws-comment').innerText(),'<img src=x> تجربة');
 assert.equal(await page.locator('li img').count(),0);
 assert.equal(await page.getByText('hidden').count(),0);
});
test('feedback obeys management, chat and legacy restrictions without automatic writes',async t=>{
 const page=await feedbackPage(t);
 for(const mode of ['read-only','management','legacy','allowed']){
  await page.evaluate(mode=>{
   window.canPost=mode!=='read-only';window.permissions={canPost:mode!=='management'};
   if(mode==='legacy'){delete rows[0].comment;delete rows[0].reaction;}else rows[0].reaction=null;
   show('en');
  },mode);
  await page.locator('.ws-row').filter({hasText:'ليلى أحمد'}).tap();
  await page.waitForFunction(()=>document.querySelector('.ws-stage img')?.naturalWidth);
  assert.equal(await page.locator('.ws-feedback').isVisible(),mode==='allowed');
 }
 await page.evaluate(()=>{window.canPost=false;WOWChatStatus.sync();});
 assert.equal(await page.locator('.ws-feedback').isVisible(),false);
 await page.locator('[data-action=like]').evaluate(b=>b.click());
 assert.equal(await page.evaluate(()=>requests.some(r=>r.action==='feedback')),false);
});
test('media navigation cancels obsolete requests and releases browser sources with no loading message',async t=>{
 const page=await feedbackPage(t);
 await page.evaluate(()=>window.defer=true);
 await page.locator('[data-group=fresh]').first().tap();
 assert.equal(await page.getByText(/Loading/).count(),0);
 await page.evaluate(()=>{window.first=mediaSignal;window.defer=false;});
 await page.locator('.ws-stage').tap({position:{x:340,y:90}});
 await page.waitForFunction(()=>document.querySelector('.ws-stage img')?.naturalWidth);
 await page.evaluate(()=>{
  window.original=document.querySelector('.ws-stage img');
  finish({url:'https://media.test/storage/v1/object/sign/wow-chat-status/status/old.png?token=fixture',mime:'image/png'});
 });
 assert(await page.evaluate(()=>first.aborted&&original.isConnected&&!mediaSignal.aborted));
 await page.keyboard.press('Escape');
 assert(await page.evaluate(()=>mediaSignal.aborted&&!original.hasAttribute('src')&&!requests.some(r=>r.action==='view')));
});
test('image playback pauses while a comment is being edited and motion can be switched off',async t=>{
 const page=await feedbackPage(t);
 await page.clock.install();
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('[data-group=fresh]').first().tap();
 await page.locator('[data-action=like]:enabled').tap();
 const animation=()=>page.locator('[data-action=like] svg').evaluate(node=>getComputedStyle(node).animationName);
 assert.equal(await animation(),'ws-vote');
 await page.locator('textarea').fill('test');
 await page.clock.runFor(7400);
 assert.equal(await page.locator('textarea').inputValue(),'test');
 await page.evaluate(()=>document.documentElement.dataset.wfMotion='reduced');
 assert.equal(await animation(),'none');
});
test('feedback controls fit touch, landscape, keyboard and RTL and honor reduced motion',async t=>{
 const page=await feedbackPage(t);
 for(const [width,height,lang] of [[320,568,'fr'],[667,320,'ru'],[390,844,'ar'],[820,1180,'tr'],[1366,768,'en']]){
  await page.setViewportSize({width,height});
  await page.evaluate(l=>{document.documentElement.dataset.theme=l==='ru'?'dark':'light';show(l);},lang);
  await page.locator('.ws-row').filter({hasText:'ليلى أحمد'}).tap();
  await page.locator('[data-action=like]:enabled').waitFor();
  await page.locator('textarea').fill('test');
  await page.locator('[data-action=like]').tap();
  assert(await page.evaluate(()=>{
   const controls=[...document.querySelectorAll('.ws-feedback button,.ws-feedback textarea')];
   return controls.length===4&&controls.every(node=>{
    const rect=node.getBoundingClientRect();
    return rect.width>=44&&rect.height>=44&&rect.left>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight;
   })&&document.querySelector('.ws-body').scrollWidth<=document.querySelector('.ws-body').clientWidth&&
    getComputedStyle(document.querySelector('[data-action=like] svg')).animationName==='none';
  }),lang);
  await shot(page,'feedback-'+lang);
 }
});
test('status metadata is ready on the first tap and a pending warm-up is shared',async t=>{
 const page=await setup(t);
 const first=await page.evaluate(async()=>{
  WOWChatStatus.reset();requests.length=0;
  window.prime=()=>WOWChatStatus.warm({scope:()=>scope,online:()=>online,current:()=>authorized,request});
  await prime();await prime();
  const count=document.querySelectorAll('dialog,img,video').length;
  online=false;show('tr');
  return {count,requests,rows:document.querySelectorAll('.ws-row').length,loading:document.body.innerText.includes('Yükleniyor')};
 });
 assert.deepEqual(first,{count:0,requests:[{action:'list'}],rows:3,loading:false});
 const opened=await page.evaluate(()=>{
  WOWChatStatus.reset();requests.length=0;online=true;
  window.request=action=>{requests.push(action);return new Promise(resolve=>window.finishList=resolve);};
  prime();prime();show('tr');show('tr');
  const dialog=document.querySelector('dialog');
  return {requests,visible:dialog.open,spinner:!!dialog.querySelector('progress'),title:dialog.querySelector('h2').textContent};
 });
 assert.deepEqual(opened,{requests:['list'],visible:true,spinner:false,title:'Şirket durumları'});
 await page.evaluate(()=>finishList({items:rows}));
 await page.locator('.ws-row').first().waitFor();
 assert.deepEqual(await page.evaluate(()=>requests),['list']);
});
test('status warm-up cannot prime a reset, switched, disabled, unauthorised or offline session',async t=>{
 const page=await setup(t);
 const results=await page.evaluate(async()=>{
  WOWChatStatus.reset();
  const prime=()=>WOWChatStatus.warm({scope:()=>scope,online:()=>online,current:()=>authorized,request});
  requests.length=0;authorized=false;await prime();authorized=true;online=false;await prime();online=true;
  const skipped=requests.length;
  const counts=[];
  for(const mode of ['reset','switch','disabled','blocked','revoked']){
   window.request=()=>new Promise(resolve=>window.finishList=resolve);
   const wait=prime(),before=scope;
   if(mode==='reset')WOWChatStatus.reset();
   if(mode==='switch')scope+=':other';
   if(mode==='revoked')authorized=false;
   finishList({items:rows,enabled:mode!=='disabled',canView:mode!=='blocked'});await wait;
   authorized=true;scope=before;online=false;show('en');
   counts.push(document.querySelectorAll('.ws-row').length);
   WOWChatStatus.reset();online=true;
  }
  return {skipped,counts,stored:localStorage.length+sessionStorage.length};
 });
 assert.deepEqual(results,{skipped:0,counts:[0,0,0,0,0],stored:0});
});
test('opening is synchronous, refresh is silent and offline rows never issue media requests',async t=>{
 const page=await setup(t);
 const cached=await page.evaluate(()=>{
  const before=requests.length;
  window.request=(action,data)=>{requests.push({action,...data});return new Promise(resolve=>window.resolveList=resolve);};
  show('en');
  const dialog=document.querySelector('dialog');
  return {visible:dialog.open,rows:dialog.querySelectorAll('.ws-row').length,waiting:!!dialog.querySelector('progress'),
   loading:dialog.textContent.includes('Loading'),refresh:requests.slice(before).map(r=>r.action)};
 });
 assert.deepEqual(cached,{visible:true,rows:3,waiting:false,loading:false,refresh:['list']});
 await page.evaluate(()=>{rows[0].caption='New caption';resolveList({items:rows});});
 await page.getByText('New caption').waitFor();
 const offline=await page.evaluate(()=>{
  WOWChatStatus.close();online=false;requests.length=0;show('en');
  const dialog=document.querySelector('dialog');
  for(const row of dialog.querySelectorAll('.ws-row'))row.click();
  return {rows:dialog.querySelectorAll('.ws-row:disabled').length,post:!!dialog.querySelector('[data-action=add]'),
   caption:dialog.textContent.includes('New caption'),actions:requests.length,media:!!dialog.querySelector('img,video,progress')};
 });
 assert.deepEqual(offline,{rows:3,post:false,caption:true,actions:0,media:false});
 await page.locator('[data-action=work]').tap();
 assert.equal(await page.locator('.ws-row').count(),1);
 await page.evaluate(()=>{online=true;WOWChatStatus.sync();resolveList({canView:false,items:rows});});
 await page.getByText('Updates are currently unavailable for your account').waitFor();
 assert.equal(await page.locator('.ws-row').count(),0);
 await page.evaluate(()=>{online=false;show('en');});
 await page.getByText('Connect to view team updates and share a status').waitFor();
 assert.equal(await page.locator('.ws-row').count(),0);
 assert.equal(await page.evaluate(()=>requests.some(r=>r.action!=='list')),false);
});
test('cold entry, session changes, reset and cache TTL never expose earlier content',async t=>{
 const page=await setup(t);
 await page.evaluate(()=>{
  scope='company-2/account-2/session-2';
  window.request=()=>new Promise(resolve=>window.resolveList=resolve);show('en');
 });
 await page.getByText('Photos and videos from your team').waitFor();
 assert.equal(await page.locator('progress,.ws-row,[data-action=add]').count(),0);
 await page.evaluate(()=>{resolveList({items:rows});});
 await page.locator('.ws-row').first().waitFor();
 await page.evaluate(()=>{online=false;scope='company-2/account-2/session-3';WOWChatStatus.sync();});
 assert.equal(await page.locator('dialog').count(),0);
 await page.evaluate(()=>show('en'));
 assert.equal(await page.locator('.ws-row').count(),0);
 await page.evaluate(()=>{online=true;show('en');resolveList({items:rows});});
 await page.locator('.ws-row').first().waitFor();
 await page.evaluate(()=>{WOWChatStatus.reset();online=false;show('en');});
 assert.equal(await page.locator('.ws-row').count(),0);
 await page.evaluate(()=>{
  online=true;show('en');
  resolveList({items:rows.map(r=>({...r,expiresAt:new Date(Date.now()+3600000).toISOString()}))});
 });
 await page.locator('.ws-row').first().waitFor();
 await page.evaluate(()=>{const now=Date.now();Date.now=()=>now+61000;online=false;show('en');});
 assert.equal(await page.locator('.ws-row').count(),0);
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
});
test('a denial returned after closing invalidates the same session even while offline',async t=>{
 const page=await setup(t);
 await page.evaluate(()=>{
  window.request=()=>new Promise((_,reject)=>window.deny=reject);
  show('en');WOWChatStatus.close();online=false;show('en');
 });
 assert.equal(await page.locator('.ws-row').count(),3);
 await page.evaluate(()=>deny(Object.assign(Error(),{code:'SESSION_REVOKED'})));
 await page.getByText('Updates are currently unavailable for your account').waitFor();
 assert.equal(await page.locator('.ws-row').count(),0);
 await page.evaluate(()=>show('en'));
 assert.equal(await page.locator('.ws-row').count(),0);
});
test('revoked list cancels an in-flight viewer and LTR swipe honors pointer cancellation',async t=>{
 const page=await setup(t);
 await page.evaluate(()=>{
  const original=request;
  window.request=(action,data)=>action==='list'?new Promise(resolve=>window.resolveList=resolve):original(action,data);
  window.defer=true;show('en');
 });
 await page.locator('[data-group=fresh]').first().tap();
 await page.evaluate(()=>{resolveList({enabled:false,items:rows});});
 await page.getByText('Management has paused company updates').waitFor();
 await page.evaluate(()=>finish({url:'https://media.test/storage/v1/object/sign/wow-chat-status/status/old.png?token=fixture',mime:'image/png'}));
 assert.equal(await page.locator('img,video,.ws-row').count(),0);
 assert.equal(await page.evaluate(()=>requests.some(r=>r.action==='view')),false);
 await page.evaluate(()=>{window.defer=false;show('en');resolveList({items:rows});});
 await page.locator('[data-group=fresh]').first().tap();
 await page.waitForFunction(()=>document.querySelector('.ws-stage img')?.naturalWidth);
 await page.mouse.move(300,200);await page.mouse.down();await page.mouse.move(100,200);
 await page.locator('.ws-stage').dispatchEvent('pointercancel',{pointerId:1,clientX:100,clientY:200,isPrimary:true});
 await page.mouse.up();
 assert.equal(await page.locator('h2').textContent(),'ليلى أحمد');
 await page.mouse.move(300,220);await page.mouse.down();await page.mouse.move(110,220);await page.mouse.up();
 assert.equal(await page.locator('h2').textContent(),'أحمد محمود');
});
test('company statuses are lazy, scoped, accessible and responsive in all five languages',async t=>{
 const page=await setup(t);
 const actions=()=>page.evaluate(()=>requests.map(r=>r.action));
 assert.deepEqual(await actions(),['list']);
 assert.equal(await page.locator('.ws-row').count(),3);
 assert.match(await page.locator('.ws-ttl').textContent(),/48|٤٨/);
 await shot(page,'list');
 await page.locator('.ws-row[data-group=fresh]').first().tap();
 await page.waitForFunction(()=>requests.some(r=>r.action==='view'));
 assert.deepEqual(await actions(),['list','media','view']);
 assert.equal(await page.locator('[data-action=viewers],[data-action=remove]').count(),0);
 await shot(page,'viewer');
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('[data-group=viewed]').count(),1);
 await page.locator('[data-group=own]').tap();
 await page.locator('[data-action=viewers]').tap();
 assert.equal(await page.locator('ul').count(),2);
 assert.equal(await page.locator('li bdi').last().innerText(),'<img src=x>');
 assert.equal(await page.locator('li img').count(),0);
 await page.keyboard.press('Escape');
 await page.locator('[data-action=remove]').tap();
 assert.equal((await actions()).includes('delete'),false);
 await page.locator('[data-action=cancel]').tap();
 await page.locator('[data-action=remove]').tap();
 await page.locator('[data-action=remove]').tap();
 assert.equal((await actions()).filter(k=>k==='delete').length,1);
 assert.equal(await page.locator('[data-group=own]').count(),0);
 for(const [language,width,height] of [['ru',320,568],['fr',844,390],['tr',820,1180],['en',1366,768],['ar',390,844]]){
  await page.setViewportSize({width,height});
  await page.evaluate(language=>{WOWChatStatus.close();window.canPost=false;show(language);},language);
  assert.equal(await page.locator('[data-action=add]').count(),0);
  assert.equal(await page.locator('dialog').getAttribute('dir'),language==='ar'?'rtl':'ltr');
  assert(await page.locator('.ws-body').evaluate(node=>node.scrollWidth<=node.clientWidth));
  await page.locator('[data-group=own]').tap();
  assert(await page.locator('.ws-nav').evaluate(node=>node.scrollWidth<=node.clientWidth));
 }
 await page.evaluate(()=>WOWChatStatus.close());
 assert.equal(await page.evaluate(()=>document.activeElement.id),'launch');
});
test('post validates media, retries with one request id and guards stale media results',async t=>{
 const page=await setup(t);
 await page.locator('[data-action=add]').tap();
 const input=page.locator('input[data-source=gallery]');
 await input.setInputFiles({name:'text.txt',mimeType:'text/plain',buffer:Buffer.from('text')});
 const send=page.locator('[data-action=send]');
 assert(await send.isDisabled());
 await input.setInputFiles(path.resolve(__dirname,'../chat/icon-192.png'));
 await page.locator('[data-action=issue]').tap();
 await page.locator('textarea').fill('مقاسات غير صحيحة');
 await shot(page,'compose');
 await page.evaluate(()=>window.fail=true);
 await send.tap();
 await page.evaluate(()=>window.fail=false);
 await send.tap();
 assert(await page.evaluate(()=>{
  const posts=requests.filter(r=>r.action==='post');
  return posts.length===2&&posts[0].requestId===posts[1].requestId&&posts[0].category==='issue'&&posts[0].file instanceof File;
 }));
 await page.evaluate(()=>window.defer=true);
 await page.locator('[data-group=fresh]').first().tap();
 await page.evaluate(()=>{authorized=false;finish({url:'https://media.test/storage/v1/object/sign/wow-chat-status/status/test.png',mime:'image/png'});});
 assert.equal(await page.locator('dialog').count(),0);
 assert.equal(await page.evaluate(()=>requests.some(r=>r.action==='view')),false);
});
test('touch drag tracks only the media, honors motion preferences, reverses and flicks',async t=>{
 const page=await feedbackPage(t);
 await page.addScriptTag({path:path.resolve(__dirname,'../vendor/motion-15.0.2/dom-mini.js')});
 await page.addScriptTag({path:path.resolve(__dirname,'../ui-navigation-motion.js')});
 await page.locator('[data-group=fresh]').first().tap();
 await page.waitForFunction(()=>document.querySelector('.ws-stage img')?.naturalWidth);
 const touch=await page.context().newCDPSession(page);
 const point=(type,x,timestamp)=>touch.send('Input.dispatchTouchEvent',{type,timestamp,touchPoints:x==null?[]:[{x,y:220}]});
 const media=page.locator('.ws-stage img');
 const origin=(await media.boundingBox()).x;
 const nav=await page.locator('.ws-nav').boundingBox();
 for(const preference of ['reduce','app','normal']){
  await page.emulateMedia({reducedMotion:preference==='reduce'?'reduce':'no-preference'});
  await page.evaluate(pref=>document.documentElement.dataset.wfMotion=pref==='app'?'reduced':'normal',preference);
  await point('touchStart',300);await point('touchMove',210);
  const dx=(await media.boundingBox()).x-origin;
  if(preference==='normal')assert(dx<-40,'image must follow the finger before release');
  else assert.equal(dx,0);
  assert.deepEqual(await page.locator('.ws-nav').boundingBox(),nav);
  assert.equal(await page.evaluate(()=>requests.filter(r=>r.action==='media').length),1);
  if(preference==='normal'){await point('touchMove',300);await point('touchEnd');}
  else await point('touchCancel');
  assert.equal(await page.locator('h2').textContent(),'ليلى أحمد');
 }
 await page.mouse.move(300,220);await page.mouse.down();
 await page.mouse.move(295,260);await page.mouse.move(150,260);await page.mouse.up();
 assert.equal(await page.locator('h2').textContent(),'ليلى أحمد','vertical intent stays locked');
 await page.mouse.move(300,220);await page.mouse.down();await page.mouse.move(195,220);
 await page.locator('.ws-stage').dispatchEvent('pointercancel',{pointerId:1,isPrimary:true});
 await page.mouse.up();
 await page.waitForFunction(()=>document.querySelector('.ws-stage img').getBoundingClientRect().x===document.querySelector('.ws-stage').getBoundingClientRect().x);
 assert.equal(await page.locator('h2').textContent(),'ليلى أحمد');
 // Identical travel with controlled event times distinguishes a flick from a slow drag.
 const start=Date.now()/1000;
 await point('touchStart',300,start);await point('touchMove',260,start+.18);await point('touchEnd',null,start+.24);
 assert.equal(await page.locator('h2').textContent(),'ليلى أحمد');
 await point('touchStart',300,start+.3);await point('touchMove',260,start+.33);await point('touchEnd',null,start+.34);
 assert.equal(await page.locator('h2').textContent(),'مالك الشركة');
});
test('first video resumes after a blocked swipe or tap and respects manual pause and native controls',async t=>{
 const page=await setup(t);
 await page.route('https://media.test/**',r=>r.fulfill({contentType:'video/webm',path:path.resolve(__dirname,'fixtures/one-second-pattern.webm')}));
 await page.evaluate(()=>{rows.shift();show('en');});
 await page.locator('[data-action=video]').tap();
 const media=page.locator('video[src]');
 await media.evaluate(video=>{video.loop=true;return video.play();});
 const paused=()=>media.evaluate(video=>video.paused);
 const stage=page.locator('.ws-stage');
 await stage.tap({position:{x:40,y:120}});
 assert.equal(await paused(),false);
 await page.mouse.move(90,200);await page.mouse.down();
 assert.equal(await paused(),true);
 await page.mouse.move(260,200);await page.mouse.up();
 assert.equal(await paused(),false);
 await media.evaluate(video=>video.pause());
 await stage.tap({position:{x:40,y:120}});
 assert.equal(await paused(),true);
 const box=await stage.boundingBox();
 await page.mouse.move(70,box.y+box.height-25);await page.mouse.down();
 assert.equal(await stage.evaluate(node=>node.hasPointerCapture(1)),false);
 await page.mouse.up();
 assert.equal(await page.locator('h2').textContent(),'أحمد محمود');
});
test('video is not counted until playback starts',async t=>{
 const page=await setup(t);
 await page.route('https://media.test/**',r=>r.fulfill({contentType:'video/webm',path:path.resolve(__dirname,'fixtures/one-second-pattern.webm')}));
 await page.locator('[data-action=video]').tap();
 await page.locator('video[src]').waitFor();
 assert.equal(await page.evaluate(()=>requests.some(r=>r.action==='view')),false);
 await page.locator('video').evaluate(video=>video.play());
 await page.waitForFunction(()=>requests.some(r=>r.action==='view'));
 await page.evaluate(()=>WOWChatStatus.close());
 assert.equal(await page.locator('video').count(),0);
});
test('management limits override editor permissions and the configured duration is used',async t=>{
 const page=await setup(t);
 for(const permissions of [{enabled:false},{canView:false},{staffPost:false},{canPost:false},{}]){
  await page.evaluate(settings=>{window.permissions=settings;hours=168;show('en');},permissions);
  const blocked=permissions.enabled===false||permissions.canView===false;
  assert.equal(await page.locator('[data-action=add]').count(),Object.keys(permissions).length?0:1);
  assert.equal(await page.locator('.ws-row').count(),blocked?0:3);
  if(!blocked)assert.match(await page.locator('.ws-ttl').textContent(),/168 hours/);
 }
});
test('RTL image tap and swipe, pause on hold, then advance without unrelated media prefetch',async t=>{
 const page=await setup(t);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>{
  rows[1].kind='image';
  const original=request;window.request=async(...args)=>{
   const result=await original(...args);if(args[0]==='media')result.mime='image/png';return result;
  };
  show();
 });
 await page.locator('[data-group=fresh]').first().tap();
 const stage=page.locator('.ws-stage');
 await stage.tap({position:{x:35,y:160}});
 assert.equal(await page.locator('h2').textContent(),'أحمد محمود');
 await page.mouse.move(300,220);await page.mouse.down();await page.mouse.move(160,220);await page.mouse.up();
 assert.equal(await page.locator('h2').textContent(),'ليلى أحمد');
 await page.waitForFunction(()=>document.querySelector('.ws-stage img')?.naturalWidth);
 await page.mouse.down();
 const progress=()=>page.locator('.ws-position i').evaluate(node=>node.style.transform);
 const frozen=await progress();
 await page.waitForTimeout(400);
 assert.equal(await progress(),frozen);
 await page.mouse.up();
 await page.waitForFunction(()=>document.querySelector('h2')?.textContent==='أحمد محمود',null,{timeout:11000});
});
test('the open status closes at its own expiry and clears its media',async t=>{
 const page=await setup(t);
 await page.clock.install();
 await page.evaluate(()=>{
  rows[0].expiresAt=new Date(Date.now()+10000).toISOString();show('en');
 });
 await page.locator('[data-group=fresh]').first().tap();
 await page.locator('.ws-stage img').waitFor();
 await page.clock.fastForward(10001);
 await page.getByText('Status expired').waitFor();
 assert.equal(await page.locator('.ws-stage img').count(),0);
 assert.equal(await page.locator('.ws-row').count(),2);
});
test('catch up plays only fresh items in the selected category, in queue order',async t=>{
 const page=await setup(t);
 await page.evaluate(()=>{
  rows.push({...rows[0],id:crypto.randomUUID(),seen:true,name:'Already seen'});
  rows.push({...rows[0],id:crypto.randomUUID(),name:'Second update'});
  show('en');
 });
 const filters=page.locator('.ws-filters');
 assert.deepEqual(await filters.locator('svg').evaluateAll(nodes=>nodes.map(node=>node.dataset.symbol)),['all','work','issue','done']);
 assert.equal(await page.locator('.ws-ring [data-symbol=video]').count(),1);
 assert.equal(await page.locator('.ws-ring [data-symbol=image]').count(),4);
 await filters.locator('[data-action=done]').tap();
 assert.equal(await page.locator('[data-action=catchUp]').count(),0);
 await filters.locator('[data-action=work]').tap();
 assert.equal(await page.locator('.ws-row').count(),3);
 assert.equal(await page.locator('[data-action=catchUp] [data-symbol=catchUp]').count(),1);
 await page.locator('[data-action=catchUp]').tap();
 await page.waitForFunction(()=>requests.filter(r=>r.action==='view').length===1);
 assert.equal(await page.locator('.ws-counter').textContent(),'1 / 2');
 await page.locator('[data-action=next]').tap();
 await page.waitForFunction(()=>requests.filter(r=>r.action==='view').length===2);
 assert.equal(await page.locator('h2').textContent(),'Second update');
 assert(await page.locator('[data-action=next]').isDisabled());
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('[data-action=catchUp]').count(),0);
 assert(await page.evaluate(()=>requests.filter(r=>r.action==='media').map(r=>r.id).join()===rows[0].id+','+rows.at(-1).id));
});
test('gallery, photo and recording are separate single file choices with reversible previews',async t=>{
 const page=await setup(t);
 const action=key=>page.locator('[data-action='+key+']');
 for(const [width,height,lang] of [[390,844,'ar'],[320,568,'fr'],[667,320,'ru'],[820,1180,'tr'],[1366,768,'en']]){
  await page.setViewportSize({width,height});
  await page.evaluate(l=>{document.documentElement.dataset.theme=l==='ru'?'dark':'light';show(l);},lang);
  await action('add').tap();
  assert(await page.locator('.ws-body').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
  const sources=page.locator('.ws-sources button');
  assert.equal(await sources.count(),3);
  assert(await sources.evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44&&n.getBoundingClientRect().width>=44&&n.scrollWidth<=n.clientWidth+1&&n.querySelector('svg[data-symbol]'))));
  assert.equal(await page.locator('.ws-choices button svg').count(),5);
  await shot(page,'sources-'+lang);
 }
 const choose=async(key,accept,capture,fixture)=>{
  const [dialog]=await Promise.all([page.waitForEvent('filechooser'),action(key).tap()]);
  assert.equal(dialog.isMultiple(),false);
  assert.equal(await dialog.element().getAttribute('accept'),accept);
  assert.equal(await dialog.element().getAttribute('capture'),capture);
  await dialog.setFiles(fixture);
 };
 const picture=path.resolve(__dirname,'../chat/icon-192.png');
 const video=path.resolve(__dirname,'fixtures/one-second-pattern.webm');
 await choose('snap','image/*','environment',picture);
 await page.waitForFunction(()=>document.querySelector('.ws-preview img')?.naturalWidth>0);
 await page.locator('textarea').fill('Draft caption');
 await action('issue').tap();
 await action('change').tap();
 await choose('record','video/*','environment',video);
 await page.waitForFunction(()=>document.querySelector('.ws-preview video')?.readyState>=1);
 assert.equal(await page.locator('.ws-preview img').count(),0);
 await action('clear').tap();
 assert.equal(await page.locator('.ws-preview video').count(),0);
 assert(await action('send').isDisabled());
 assert.equal(await page.locator('textarea').inputValue(),'Draft caption');
 assert.equal(await action('issue').getAttribute('aria-pressed'),'true');
 await choose('gallery','image/jpeg,image/png,image/webp,video/mp4,video/webm',null,picture);
 await action('change').tap();
 await choose('record','video/*','environment',[]);
 assert.equal(await page.locator('.ws-preview img').count(),1);
 await action('clear').tap();
 await page.locator('input[data-source=gallery]').setInputFiles({name:'broken.jpg',mimeType:'image/jpeg',buffer:Buffer.from('bad')});
 await page.getByText('Unable to display media').waitFor();
 assert(await action('send').isDisabled());
 await page.locator('.ws-body').evaluate(async node=>{
  const dataTransfer=new DataTransfer();
  const png=await new Promise(resolve=>document.createElement('canvas').toBlob(resolve));
  dataTransfer.items.add(new File([png],'picture.png',{type:'image/png'}));
  node.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}));
 });
 await page.waitForFunction(()=>document.querySelector('.ws-preview img')?.naturalWidth>0);
 assert(await action('send').isEnabled());
 assert.equal(await page.evaluate(()=>requests.some(r=>r.action==='post')),false);
});
