'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
test('update card and reopen control fit phone and desktop in both directions',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
  for(const width of [320,360,768,1440])for(const dir of ['rtl','ltr']){
    const page=await browser.newPage({viewport:{width,height:720},reducedMotion:'reduce'});
    await page.setContent(`<html dir="${dir}"><body><aside id="wfAppUpdate" data-state="ready"><div class="wf-app-update-avatar" aria-hidden="true"><img alt=""></div><div class="wf-app-update-copy"><strong>تحديث جديد متاح</strong><p>يمكنك التحديث عندما تنتهي من عملك الحالي.</p></div><div class="wf-app-update-actions"><button class="wf-app-update-refresh">تحديث الآن</button><button class="wf-app-update-later">لاحقاً</button></div></aside><button id="wfAppUpdateReopen">التحديث متاح</button></body></html>`);
    await page.addStyleTag({path:path.join(__dirname,'..','app-updates.css')});
    for(const selector of ['#wfAppUpdate','#wfAppUpdateReopen']){
      const box=await page.locator(selector).evaluate(el=>{const b=el.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,overflow:el.scrollWidth-el.clientWidth};});
      if(selector==='#wfAppUpdate')assert.ok(box.bottom>=704,'update sheet anchors to bottom edge');
      assert.ok(box.left>=-1&&box.right<=width+1&&box.top>=-1&&box.bottom<=721&&box.overflow<=1,`${selector} ${width} ${dir}: ${JSON.stringify(box)}`);
    }
    assert.equal(await page.locator('.wf-app-update-avatar').evaluate(el=>getComputedStyle(el,'::before').animationName),'none');
    if(width===320){
      await page.addStyleTag({content:'#wfAppUpdate :is(strong,p,button){font-size:24px !important}'});
      const fit=await page.locator('#wfAppUpdate').evaluate(el=>{const b=el.getBoundingClientRect();return {right:b.right,bottom:b.bottom,overflow:el.scrollWidth-el.clientWidth};});
      assert.ok(fit.right<=width+1&&fit.bottom<=721&&fit.overflow<=1,JSON.stringify(fit));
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
