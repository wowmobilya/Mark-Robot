const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium,webkit} = require('playwright');

test('Friday sermon uses the full page, official language links and a private local reader',async () => {
  const useWebKit = process.env.BROWSER_ENGINE === 'webkit';
  const browser = await (useWebKit ? webkit : chromium).launch(useWebKit ? {} : {executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({viewport:{width:320,height:700},reducedMotion:'reduce'});
    page.setDefaultTimeout(7500);
    const requests = [];
    page.on('request',request => requests.push(request.url()));
    await page.route('https://reader.test/**',route => route.fulfill({contentType:'text/html',body:`
      <!doctype html><html lang="ar" dir="rtl" data-wf-account-state="ready"><body>
      <nav id="wf-nav-main"></nav><main id="mainContent"><section id="page-dashboard" class="page active">Home</section></main>
      <style>.page:not(.active){display:none}*{box-sizing:border-box}.btn{padding:.45rem .65rem;border:1px solid #8298a6;border-radius:10px}</style>
      </body></html>`}));
    await page.goto('https://reader.test');
    await page.evaluate(() => {
      let actor = 'first';
      window.setActor = value => {
        actor = value;
        window.dispatchEvent(new Event('wf-account-access-change'));
      };
      window.WFAccountAccess = {canRoute:() => actor !== null,actor:() => ({id:actor})};
      window.WFAccountPolicy = {permissionForRoute:id => id === 'friday-sermon' && 'reports.view'};
      window.showPage = id => {
        document.querySelector('.page.active')?.classList.remove('active');
        document.getElementById('page-'+id).classList.add('active');
        history.pushState({page:id},'',`#${id}`);
      };
      window.WFFridaySources = {
        get:country => country === 'TR' ? {kind:'archive',language:'tr',url:'https://dinhizmetleri.diyanet.gov.tr/',name:{ar:'رئاسة الشؤون الدينية',en:'Directorate of Religious Affairs'}} : null,
        link:(country,language) => country === 'TR' ? {url:'https://dinhizmetleri.diyanet.gov.tr/'+ (language === 'en' ? 'translations' : ''),language:language === 'en' ? 'en' : 'tr',translated:language === 'en'} : null
      };
    });
    for (const asset of ['operations-workspace.js','friday-sermon.js']) await page.addScriptTag({path:path.resolve(__dirname,'..',asset)});
    await page.addStyleTag({path:path.resolve(__dirname,'../friday-sermon.css')});
    const fixture = {country:'TR',region:'إسطنبول',date:'2026-12-04'};
    assert.equal(await page.evaluate(context => WFFridaySermon.open({...context,date:'2026-12-03'}),fixture),false);
    assert.equal(await page.evaluate(context => WFFridaySermon.open({...context,country:'TR1'}),fixture),false);
    assert.equal(await page.evaluate(context => WFFridaySermon.open(context),fixture),true);
    assert.equal(await page.locator('#page-friday-sermon').isVisible(),true);
    assert.equal(await page.locator('dialog').count(),0);
    assert.equal(await page.getByRole('heading',{name:'خطبة الجمعة',level:1}).evaluate(node=>document.activeElement===node),true);
    const link = page.getByRole('link',{name:'افتح الأرشيف الرسمي'});
    assert.equal(await link.getAttribute('href'),'https://dinhizmetleri.diyanet.gov.tr/');
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
    const voice = page.getByRole('button',{name:'استمع بصوت مارك'});
    assert.equal(await voice.isDisabled(),true);
    assert.equal(await page.getByText('القراءة بصوت مارك تحتاج تسجيلًا معتمدًا لنص هذه الخطبة.').isVisible(),true);

    await page.getByText('أضف نص الخطبة للقراءة',{exact:true}).click();
    await page.getByLabel('نص الخطبة',{exact:true}).fill('الفقرة الأولى.\n\n<script>window.nope=true</script>');
    await page.getByRole('button',{name:'عرض النص',exact:true}).click();
    assert.equal(await page.locator('.wf-sermon-article p').count(),2);
    assert.equal(await page.locator('.wf-sermon-article script').count(),0);
    assert.equal(await page.getByRole('heading',{name:'النص المضاف محليًا'}).isVisible(),true);
    await page.getByRole('button',{name:'تكبير النص'}).click();
    assert.equal(await page.locator('.wf-sermon-reading').evaluate(node=>node.style.getPropertyValue('--wf-sermon-size')),'1.1rem');
    await page.getByText('خيارات القراءة',{exact:true}).click();
    await page.getByLabel('الخط',{exact:true}).selectOption('serif');
    await page.getByLabel('المظهر',{exact:true}).selectOption('app');
    await page.getByLabel('تباعد الأسطر',{exact:true}).selectOption('wide');
    assert.equal(await page.locator('.wf-sermon-reading').getAttribute('data-font'),'serif');
    assert.equal(await page.locator('.wf-sermon-reading').getAttribute('data-surface'),'app');
    assert.equal(await page.locator('.wf-sermon-reading').getAttribute('data-spacing'),'wide');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.setViewportSize({width:1280,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('الفقرة الأولى')),false);

    for (const [locale,title] of [['en','Friday sermon'],['tr','Cuma hutbesi'],['fr','Sermon du vendredi'],['ru','Пятничная проповедь']]) {
      await page.evaluate(locale=>{document.documentElement.lang=locale;document.documentElement.dir='ltr';},locale);
      await page.getByRole('heading',{name:title,exact:true}).waitFor();
      assert.equal(await page.locator('.wf-sermon-article p').first().textContent(),'الفقرة الأولى.');
      if (locale==='en') assert.match(await page.getByRole('link',{name:'Open the official archive in this language'}).getAttribute('href'),/translations$/);
    }
    await page.getByRole('button',{name:'Назад',exact:true}).click();
    assert.equal(await page.locator('#page-dashboard').isVisible(),true);
    await page.evaluate(context => WFFridaySermon.open({...context,country:'US'}),fixture);
    assert.equal(await page.locator('.wf-sermon-source a').isVisible(),false);
    await page.getByText('Добавить текст проповеди',{exact:true}).click();
    await page.locator('input[type=file]').setInputFiles({name:'sermon.txt',mimeType:'text/plain',buffer:Buffer.from('نص الملف المحلي')});
    await page.getByText('نص الملف المحلي',{exact:true}).waitFor();
    await page.evaluate(()=>setActor('second'));
    assert.equal(await page.locator('.wf-sermon-article').textContent(),'');
    assert.equal(await page.locator('.wf-sermon-empty').isVisible(),true);
    assert.ok(requests.every(url => url.startsWith('https://reader.test')),'no third-party requests are made by the reader');
  } finally {
    await browser.close();
  }
});
