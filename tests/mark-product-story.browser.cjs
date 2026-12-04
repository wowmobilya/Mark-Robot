const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const story = require('../mark-product-story.js');
const root = path.resolve(__dirname, '..');
const origin = 'https://story-fixture.example';
const read = file => fs.readFileSync(path.join(root,file), 'utf8');
const doc = read('index.html');
const platform = read('platform/index.html');
const dialog = source => source.match(/<dialog\b[^>]*\bid="wfDevDialog"[^>]*>[\s\S]*?<\/dialog>/)[0];
const aboutStart = doc.indexOf('<div id="stab-about"');
const about = doc.slice(aboutStart, doc.indexOf('</section>',aboutStart));
const guide = process.env.MARK_GUIDE_MODULE || path.join(root,'modules/chat/mark-guide.js');
const style = source => [...source.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map(x=>x[0]).join('');
const engines = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
const screenshot = async (page, label) => {
  if (process.env.MARK_STORY_SCREENSHOTS) {
    fs.mkdirSync(process.env.MARK_STORY_SCREENSHOTS, {recursive:true});
    await page.screenshot({path:path.join(process.env.MARK_STORY_SCREENSHOTS, 'mark-story-'+engines.name()+'-'+label+'.png')});
  }
};

async function fixture(t, platformPage = false, locale = 'ar') {
  const browser = await engines.launch({headless:true,...(engines === chromium ? {executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'} : {})});
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:936,height:736}, reducedMotion:'reduce'});
  const failures = [];
  page.on('pageerror', error=>failures.push(error.message));
  t.after(()=>assert.deepEqual(failures,[]));
  const source = platformPage ? platform : doc;
  const styles = platformPage ? ['platform/dashboard.css','ui-identity.css'] : ['ui-identity.css','workspace-surfaces.css','dialog-surfaces.css'];
  const entry = origin + (platformPage ? '/platform/' : '/');
  const html = '<!doctype html><html lang="'+locale+'" dir="'+(locale==='ar'?'rtl':'ltr')+'"><head><meta charset=UTF-8><meta name="viewport" content="width=device-width,initial-scale=1">'
    + style(source) + [...styles, 'developer-profile.css'].map(file=>'<link rel="stylesheet" href="/'+file+'">').join('')
    + '<script src="/mark-product-story.js" defer></script><script src="/developer-profile.js" defer></script></head><body>'
    + (platformPage?'':about) + dialog(source) + '</body></html>';
  const mime = {'.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png'};
  await page.route('**/*', route=>{
    const url = new URL(route.request().url());
    if (url.href===entry) return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    if (url.origin !== origin) return route.abort();
    const file = path.join(root, url.pathname);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
    return route.fulfill({path:file,contentType:mime[path.extname(file)]});
  });
  await page.goto(entry);
  return page;
}

test('actual About markup keeps identity, version and auditor, opens the shared biography and updates every language', async t=>{
  const page = await fixture(t), panel = page.locator('#stab-about'), modal = page.locator('#wfDevDialog');
  await page.evaluate(()=>{document.querySelector('#stab-about').style.display='block';});
  assert.equal(await panel.locator('#about-app-logo').count(),1);
  assert.equal(await panel.locator('[data-wf-ui="Version 2.0.0"]').count(),1);
  assert.equal(await panel.locator('[data-i18n="name_hasan"]').count(),1);
  assert.ok(await panel.locator('.wf-product-story').isVisible());
  await panel.locator('.wf-product-profile-link').click();
  assert.ok(await modal.isVisible());
  assert.equal(await modal.locator('[data-dev-chapter="profile"]').getAttribute('aria-selected'), 'true');
  const fakeName = '<img src=x onerror=alert(1)>';
  await page.evaluate(fake=>{
    window.WFAppIdentity = {current:()=>({name:fake, logo:'javascript:alert(1)'})};
    document.querySelector('#wfDevDialog').close();
    document.querySelector('.wf-product-profile-link').click();
  }, fakeName);
  for (const locale of ['en-GB','tr','fr','ru','ar-SY','zz']) {
    await page.evaluate(l=>{document.documentElement.lang=l; document.documentElement.dir=l.startsWith('ar')?'rtl':'ltr';},locale);
    const data=story.forLanguage(locale);
    assert.equal(await modal.locator('#wfDevName').textContent(),data.name);
    assert.deepEqual(await modal.locator('.wf-dev-summary p').allTextContents(),data.story);
    assert.equal(await panel.locator('.wf-product-story > h3').textContent(),data.heading);
    assert.deepEqual(await panel.locator('.wf-product-features dd').allTextContents(),data.features.map(f=>f.body));
    assert.equal(await panel.locator('img[alt="'+data.name+'"]').getAttribute('src'), origin+'/developer-portrait.jpg');
    assert.equal(await modal.locator('.wf-dev-app-identity bdi').textContent(), fakeName);
    assert.equal(await modal.locator('.wf-dev-app-identity bdi img').count(),0);
    assert.equal(await modal.locator('.wf-dev-app-identity img').getAttribute('src'),origin+'/assets/mark-robot-logo.svg');
    await modal.locator('[data-dev-chapter="features"]').click();
    assert.ok(await modal.locator('.wf-dev-app').isVisible());
    assert.deepEqual(await modal.locator('.wf-dev-app dd').allTextContents(),data.features.map(f=>f.body));
  }
  assert.equal(await modal.locator('.wf-dev-mark').getAttribute('src'),origin+'/assets/mark-face.svg');
  assert.equal(await modal.locator('pre').count(),0);
  await page.evaluate(()=>{delete window.WFAppIdentity;document.documentElement.lang='ar';document.documentElement.dir='rtl';});
  await modal.locator('[data-dev-chapter="profile"]').click();
  await screenshot(page,'profile-wide');
  await page.evaluate(()=>document.querySelector('#wfDevDialog').close());
  await panel.locator('.wf-product-story').scrollIntoViewIfNeeded();
  await screenshot(page,'about');
});

test('portrait and biography are readable in mobile portrait and landscape and on the founder route', async t=>{
  const page=await fixture(t,true,'fr'), modal=page.locator('#wfDevDialog');
  await page.evaluate(()=>document.querySelector('#wfDevDialog').showModal());
  for (const [width,height] of [[390,844],[670,320],[320,568]]) {
    await page.setViewportSize({width,height});
    await modal.locator('[data-dev-chapter="profile"]').click();
    await modal.locator('.wf-dev-body').evaluate(e=>{e.scrollTop=0;});
    const layout=await modal.evaluate(async d=>{
      const scroller=d.querySelector('.wf-dev-body'),photo=d.querySelector('.wf-dev-photo img'),name=d.querySelector('#wfDevName');
      await photo.decode();
      const p=photo.getBoundingClientRect(), n=name.getBoundingClientRect(), close=d.querySelector('button').getBoundingClientRect();
      return {photo:photo.src,width:p.width,visible:p.bottom<=innerHeight&&p.top>=0,nameVisible:n.right<=innerWidth+1&&n.left>=-1&&n.bottom<=innerHeight,close:close.top>=0&&close.right<=innerWidth+1,overflows:scroller.scrollWidth>scroller.clientWidth+1};
    });
    assert.equal(layout.photo,origin+'/developer-portrait.jpg');
    assert.ok(layout.width>=78&&layout.visible&&layout.close&&layout.nameVisible&&!layout.overflows,JSON.stringify(layout));
    await modal.locator('[data-dev-chapter="story"]').click();
    assert.ok(await modal.locator('.wf-dev-summary p').last().isVisible());
    await modal.locator('[data-dev-chapter="features"]').click();
    assert.ok(await modal.locator('.wf-dev-app').isVisible());
    assert.equal(await modal.locator('.wf-dev-body').evaluate(e=>e.scrollTop),0);
    if (width===390 || height===320) await screenshot(page,'profile-'+width);
  }
  await page.evaluate(()=>{
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.style.colorScheme = 'dark';
  });
  await modal.locator('[data-dev-chapter="story"]').click();
  const palette=await modal.evaluate(d=>[getComputedStyle(d.querySelector('.wf-dev-summary')).backgroundColor,getComputedStyle(d.querySelector('.wf-dev-summary p')).color]);
  const luminance = rgb => rgb.match(/\d+(?:\.\d+)?/g).slice(0,3).map(n=>Number(n)/255)
    .map(v=>v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4)
    .reduce((total,v,i)=>total+v*[0.2126,0.7152,0.0722][i],0);
  const [background, foreground] = palette.map(luminance);
  assert.ok(background<0.1 && (foreground+0.05)/(background+0.05)>=4.5,palette.join(' / '));
  await screenshot(page,'profile-dark');
});

test('first visit to the integrated Mark Chat guide displays the shared short biography, real portrait and attribution', async t=>{
  const page = await fixture(t);
  await page.addScriptTag({content:fs.readFileSync(guide,'utf8')});
  const opened=await page.evaluate(()=>{
    const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
    const act=(text,fn,cls)=>{const b=el('button',text,cls);b.onclick=fn;return b;};
    const guide=WFMarkChatGuide.create({lang:()=>'ar',api:{getSession:()=>({authenticated:true,workspaceId:'synthetic-workspace',userId:'synthetic-member'}),can:k=>k==='chat.view'},
      el,act,dialog:()=>{const d=el('dialog'),body=el('div');d.append(body);document.body.append(d);d.showModal();return {d,body};}});
    return guide.maybeOpen();
  });
  assert.equal(opened,true);
  const content=await page.locator('[data-mark-guide="true"]').innerText();
  assert.ok(content.includes(story.forLanguage('ar').shortStory));
  assert.ok(content.includes(story.forLanguage('ar').credit));
  assert.equal(await page.locator('.wf-mark-chat-creator').getAttribute('src'),'/developer-portrait.jpg');
});
