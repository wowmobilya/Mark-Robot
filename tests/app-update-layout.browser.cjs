'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('a real replacement worker waits for standalone chat approval after the inbox and session are settled',async t=>{
  const fs=require('node:fs'),http=require('node:http'),{webkit}=require('playwright');
  const updater=fs.readFileSync(path.join(__dirname,'../app-updates.js'));
  let latest=1;
  const workerFetches=[];
  const server=http.createServer((request,response)=>{
    const url=new URL(request.url,'http://localhost/');
    if(url.pathname==='/app-updates.js'){
      response.writeHead(200,{'Content-Type':'text/javascript'});return response.end(updater);
    }
    if(url.pathname==='/sw.js'){
      workerFetches.push(latest);
      response.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
      return response.end(`const release=${latest};self.addEventListener('install',event=>event.waitUntil((async()=>{
          const cache=await caches.open('test-shell-'+release);
          await cache.add('/shell?release='+release);
          await self.skipWaiting();
        })()));
        self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
        self.addEventListener('fetch',event=>{if(event.request.mode==='navigate')event.respondWith(caches.open('test-shell-'+release).then(cache=>cache.match('/shell?release='+release)));});`);
    }
    const release=Number(url.searchParams.get('release'))||1;
    response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    response.end(`<!doctype html><html lang="ar" dir="rtl"><head><base href="/"><meta name="viewport" content="width=device-width,initial-scale=1">
      <script>window.WFMarkChatApp=true;window.sessionReady=false;window.sendInFlight=true;
        sessionStorage.setItem('bootCount',Number(sessionStorage.getItem('bootCount')||0)+1);
        window.WFCloud={canResumeAfterReload:()=>window.sessionReady};
        window.WFModules={canAutoUpdateChatInbox:()=>document.getElementById('page-chat').dataset.screen==='rooms'&&!window.sendInFlight};
      </script><script src="app-updates.js" data-release="${release}" defer></script></head>
      <body><section class="page active" id="page-chat" data-screen="room"><textarea aria-label="مسودة"></textarea></section></body></html>`);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url=`http://127.0.0.1:${server.address().port}/chat/`;
  for(const engine of [chromium,webkit]){
    latest=1;workerFetches.length=0;
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    try{
      const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
      page.setDefaultTimeout(8000);
      await page.goto(url);
      await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated'&&window.WFAppUpdates);
      assert.equal(await page.evaluate(()=>WFAppUpdates.status().available),false,'the first worker does not reload the page');
      await page.getByRole('textbox',{name:'مسودة'}).fill('Keep the current draft');
      latest=2;
      assert.equal(await page.evaluate(()=>WFAppUpdates.check()),true);
      await page.waitForFunction(()=>WFAppUpdates.status().available,null,{timeout:20000}).catch(async error=>{
        const details=await page.evaluate(async()=>{
          const reg=await navigator.serviceWorker.getRegistration();
          return [WFAppUpdates.status(),reg?.installing?.state,reg?.waiting?.state,reg?.active?.state];
        });
        throw Error(`${engine.name()} did not expose the replacement worker (${workerFetches.join(', ')}). ${JSON.stringify(details)}`,{cause:error});
      });
      assert.equal(await page.locator('#wfAppUpdate').isVisible(),false);
      assert.equal(await page.getByRole('textbox',{name:'مسودة'}).inputValue(),'Keep the current draft');
      assert.equal(await page.evaluate(()=>WFAppUpdates.refresh()),false);
      await page.evaluate(()=>{
        document.querySelector('textarea').blur();
        document.getElementById('page-chat').dataset.screen='rooms';
        window.sessionReady=true;
      });
      assert.equal(await page.evaluate(()=>WFAppUpdates.status().canReload),false,'an unresolved send still holds the inbox');
      await page.evaluate(()=>{window.sendInFlight=false;});
      await page.evaluate(()=>document.documentElement.dataset.wfChatApp='');
      await page.addStyleTag({path:path.join(__dirname,'../modules/chat/styles.css')});
      await page.addStyleTag({path:path.join(__dirname,'../app-updates.css')});
      const card=page.locator('#wfAppUpdate');
      await card.waitFor({state:'visible'});
      assert.equal(await page.evaluate(()=>WFAppUpdates.status().canAutoReload),false);
      assert.equal(await card.locator('.wf-app-update-refresh').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(62, 124, 149)');
      await card.getByText('لاحقًا').click();
      assert.equal(await card.isVisible(),false);
      await page.evaluate(()=>WFAppUpdates.reveal());
      await card.getByText('تحديث الآن').click();
      await page.waitForFunction(()=>window.WFAppUpdates?.release==='2',null,{timeout:10000});
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('bootCount')),'2');
    }finally{await browser.close();}
  }
});

test('one centered update card fits phone, landscape and desktop in both directions',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
  for(const [width,height] of [[320,568],[360,720],[844,390],[768,1024],[1440,900]])for(const dir of ['rtl','ltr']){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    await page.setContent(`<html dir="${dir}"><body><aside id="wfAppUpdate" data-state="ready"><div class="wf-app-update-avatar" aria-hidden="true"><img alt=""></div><div class="wf-app-update-copy"><strong>تحديث جديد متاح</strong><p>يمكنك التحديث عندما تنتهي من عملك الحالي.</p></div><div class="wf-app-update-actions"><button class="wf-app-update-refresh">تحديث الآن</button><button class="wf-app-update-later">لاحقاً</button></div></aside></body></html>`);
    await page.addStyleTag({path:path.join(__dirname,'..','app-updates.css')});
    const card=page.locator('#wfAppUpdate');
    const box=await card.evaluate(el=>{const b=el.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,overflow:el.scrollWidth-el.clientWidth};});
    assert.ok(Math.abs(box.top+box.bottom-height)<2&&Math.abs(box.left+box.right-width)<2,JSON.stringify(box));
    assert.ok(box.left>=-1&&box.right<=width+1&&box.top>=-1&&box.bottom<=height+1&&box.overflow<=1,`${width} ${dir}: ${JSON.stringify(box)}`);
    assert.equal(await card.evaluate(el=>getComputedStyle(el).animationName),'none');
    if(width===320){
      await page.addStyleTag({content:'#wfAppUpdate :is(strong,p,button){font-size:24px !important}'});
      const fit=await page.locator('#wfAppUpdate').evaluate(el=>{const b=el.getBoundingClientRect();return {right:b.right,bottom:b.bottom,overflow:el.scrollWidth-el.clientWidth};});
      assert.ok(fit.right<=width+1&&fit.bottom<=height+1&&fit.overflow<=1,JSON.stringify(fit));
    }
    await page.close();
  }
});
test('the same offline Mark face renders distinct static update expressions',async t=>{
  const {webkit}=require('playwright');
  const base='https://mark.test/assets/';
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    try{
      const page=await browser.newPage({reducedMotion:'reduce',colorScheme:'dark'});
      await page.route('https://mark.test/**',route=>route.request().url().startsWith(base)
        ?route.fulfill({path:path.join(__dirname,'..','assets',new URL(route.request().url()).pathname.split('/').pop()),contentType:'image/svg+xml'})
        :route.fulfill({body:'<html></html>',contentType:'text/html'}));
      await page.goto('https://mark.test/');
      const frames=[];
      for(const fragment of ['','installing','ready','blocked']){
        const frame=await page.evaluate(async source=>{
          const img=new Image();img.src=source;await img.decode();
          const canvas=document.createElementNS('http://www.w3.org/1999/xhtml','canvas');canvas.width=canvas.height=96;
          canvas.getContext('2d').drawImage(img,0,0,96,96);
          return canvas.toDataURL();
        },base+(fragment?'mark-update-'+fragment:'mark-face')+'.svg');
        frames.push(frame);
      }
      assert.equal(new Set(frames).size,4,engine.name());
    }finally{await browser.close();}
  }
});
