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
  window.show=(language='ar')=>WOWChatStatus.open({language,request,canPost:()=>canPost,current:()=>authorized});
  launch.focus();show();
 });
 await page.route('https://media.test/**',route=>route.fulfill({contentType:'image/png',path:path.resolve(__dirname,'../chat/icon-192.png')}));
 return page;
}
async function shot(page,name){
 if(process.env.STATUS_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.STATUS_SCREENSHOTS_DIR,'status-'+name+'.png')});
}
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
 const input=page.locator('input[type=file]');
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
 await page.evaluate(()=>{
  rows[0].expiresAt=new Date(Date.now()+950).toISOString();show('en');
 });
 await page.locator('[data-group=fresh]').first().tap();
 await page.locator('.ws-stage img').waitFor();
 await page.getByText('Status expired').waitFor();
 assert.equal(await page.locator('.ws-stage img').count(),0);
 assert.equal(await page.locator('.ws-row').count(),2);
});
