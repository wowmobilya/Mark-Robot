const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('private reader preserves safe document text, preferences, synchronized selection and cleanup',async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try{
    const page=await browser.newPage({viewport:{width:360,height:740}});
    const foreign=[];
    await page.route('**/*',route=>{
      const {hostname}=new URL(route.request().url());
      if(hostname!=='reader.test'){foreign.push(hostname);return route.abort();}
      return route.fulfill({contentType:'text/html',body:'<main id="preview"></main>'});
    });
    await page.goto('https://reader.test');
    await page.addScriptTag({path:path.resolve(__dirname,'../platform/server-reader.js')});
    await page.addStyleTag({path:path.resolve(__dirname,'../platform/server-reader.css')});
    await page.evaluate(()=>{
      const open=(value,kind='html')=>window.WFPlatformGuideReader.open(document.querySelector('#preview'),{
        filename:'دليل',language:'ar',kind,bytes:new TextEncoder().encode(value)});
      window.openContent=open;
      window.reader=open('<main><p>اختبار <b>الدليل.</b> جملة أخرى.</p><img src="https://outside.invalid/a"><a href="https://outside.invalid">مرجع</a></main>');
    });
    assert.equal(await page.locator('#preview img, #preview a[href]').count(),0);
    assert.deepEqual(foreign,[]);
    const share=page.getByRole('button',{name:'مشاركة التقرير'});
    await page.evaluate(()=>{
      window.shares=[];
      Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files?.length===1});
      Object.defineProperty(navigator,'share',{configurable:true,value:async({files,title,url})=>{
        if(window.cancelShare)throw new DOMException('cancelled','AbortError');
        shares.push({name:files[0].name,title,url,text:await files[0].text()});
      }});
    });
    assert.equal(await page.evaluate(()=>shares.length),0);
    await share.click();await page.waitForFunction(()=>shares.length===1);
    assert.equal(await page.evaluate(()=>shares[0].name===shares[0].title&&!shares[0].url&&shares[0].text.startsWith('<main>')),true);
    await page.evaluate(()=>{window.cancelShare=true;});await share.click();
    assert.equal(await page.getByRole('link',{name:'تنزيل الملف'}).count(),0);
    await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{value:()=>false}));
    await share.click();const fallback=page.getByRole('link',{name:'تنزيل الملف'});
    assert.match(await fallback.getAttribute('href'),/^blob:/);
    assert.equal(await page.locator('.wf-guide-reader').getAttribute('dir'),'rtl');
    const parts=await page.evaluate(()=>window.reader.getNarrationSegments());
    assert.equal(parts[0],'اختبار الدليل.');
    await page.evaluate(()=>window.reader.setActiveSegment(0,{scroll:false}));
    assert.equal(await page.evaluate(()=>CSS.highlights.get('wf-guide-active-sentence').values().next().value.toString()),parts[0]);
    await page.getByRole('button',{name:'تكبير',exact:true}).click();
    await page.getByLabel('الخط',{exact:true}).selectOption('serif');
    await page.getByLabel('تباعد الأسطر',{exact:true}).selectOption('spacious');
    await page.getByRole('button',{name:'وضع التركيز',exact:true}).click();
    assert.equal(await page.getByLabel('تباعد الأسطر',{exact:true}).isVisible(),false);
    assert.equal(await share.isVisible(),true);
    await page.getByRole('button',{name:'وضع التركيز',exact:true}).click();
    await page.evaluate(()=>document.querySelector('.wf-guide-reader-panel').dispatchEvent(new WheelEvent('wheel')));
    assert.equal(await page.getByLabel('اتباع قراءة مارك').isChecked(),false);
    await page.evaluate(()=>{window.reader.close();window.reader=window.openContent('<b>نص حرفي</b>','text');});
    assert.equal(await page.locator('.wf-guide-reader-sheet article').innerText(),'<b>نص حرفي</b>');
    assert.equal(await page.locator('.wf-guide-reader').getAttribute('data-face'),'serif');
    assert.equal(await page.getByLabel('تباعد الأسطر',{exact:true}).inputValue(),'spacious');
    assert.equal(await page.evaluate(()=>document.querySelector('.wf-guide-reader').style.getPropertyValue('--wf-reader-size')),'1.1rem');
    assert.equal(await page.evaluate(()=>CSS.highlights.has('wf-guide-active-sentence')),false);
    await page.getByRole('button',{name:'إغلاق',exact:true}).click();
    assert.equal(await page.locator('.wf-guide-reader').count(),0);
    assert.equal(await page.evaluate(()=>document.querySelector('#preview').WFGuideActiveReader),undefined);
    await page.evaluate(()=>{
      window.reader=window.openContent('<main><h1>أول القسم</h1>'+ '<p>فقرة من التقرير.</p>'.repeat(60)+'<h2>آخر القسم</h2><p>ختام.</p></main>');
    });
    await page.getByLabel('انتقل إلى قسم').selectOption('1');
    assert.equal(await page.getByRole('heading',{name:'آخر القسم'}).evaluate(heading=>heading===document.activeElement),true);
    await page.waitForFunction(()=>document.querySelector('.wf-reader-progress').value===100);
  }finally{await browser.close();}
});
