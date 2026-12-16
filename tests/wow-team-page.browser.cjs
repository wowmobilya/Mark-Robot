'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),base='https://markrobot.wowfurniture.com.tr',pageUrl=base+'/wow/team/';
const token='c0ffee00'.repeat(8);
const apps=[
  ['chat','wowchat',28,'/wow-chat-updates/current.json','/wow-chat-updates/releases/wow-chat-28.apk'],
  ['accounting','markaccounting',41,'/business-updates/accounting.json','/business-updates/releases/mark-accounting-41.apk'],
  ['showroom','markshowroom',38,'/business-updates/showroom.json','/business-updates/releases/mark-showroom-38.apk']
];
const links=JSON.parse(fs.readFileSync(path.join(root,'.well-known/assetlinks.json'),'utf8'));
const pkg=id=>'tr.com.wowfurniture.'+id;
test('the three Android handoff packages have matching HTTPS app links and one signing identity',()=>{
  const certs=apps.map(([,id])=>{
    const row=links.find(link=>link.target.package_name===pkg(id));
    assert.equal(row.target.namespace,'android_app');
    assert.ok(row.relation.includes('delegate_permission/common.handle_all_urls'));
    assert.ok(row.target.sha256_cert_fingerprints.length);
    return row.target.sha256_cert_fingerprints;
  });
  for(const cert of certs)assert.deepEqual(cert,certs[0]);
});
for(const [engine,width,locale] of [[chromium,320,'ar'],[webkit,810,'en'],[chromium,1280,'tr']]){
  const mobile=width<1000;
  test('private team invitation '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:{width,height:800},
      ...(mobile?{userAgent:'Mozilla/5.0 (Linux; Android 15) Chrome/130 Mobile'}:{}),locale,serviceWorkers:'block',
      colorScheme:locale==='ar'?'dark':'light',reducedMotion:locale==='en'?'reduce':'no-preference'});
    page.setDefaultTimeout(9000);
    const errors=[],leaks=[],requests=[];
    let broken=false;
    page.on('pageerror',e=>errors.push(e.name));
    page.on('console',msg=>{if(msg.text().includes(token))leaks.push('console');});
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url()),key=url.pathname;
      if(req.headers().referer&&req.headers().referer!==pageUrl+'team.css')leaks.push('referrer on '+key);
      if(JSON.stringify([req.url(),req.headers(),req.postData()]).includes(token))leaks.push('network on '+key);
      if(req.method()!=='GET'||url.origin!==base||url.search&&!(key==='/wow/team/'&&url.search==='?app=chat')){
        errors.push('unexpected network');return route.abort();
      }
      requests.push(key);
      const row=apps.find(a=>a[3]===key);
      if(row){
        const [,id,versionCode,,url]=row;
        const json={packageName:pkg(id),versionCode,versionName:'1.0.30',sha256:'a'.repeat(64),...(id==='wowchat'?{}:{url})};
        if(broken){
          if(id==='wowchat')json.versionCode--;
          else if(id==='markaccounting')json.url='https://invalid.example/app.apk';
          else json.packageName=pkg('other');
        }
        return route.fulfill({json});
      }
      if(key==='/wow/team/team.js'){
        // Replace only the external Android hand-off. No real device is invoked.
        const js=fs.readFileSync(path.join(root,key),'utf8');
        const stub='window.handoff=target.replace(/#[a-f0-9]{64}#Intent;/,"#TEST#Intent;");window.exact=target.includes("#"+"c0ffee00".repeat(8)+"#Intent;")';
        return route.fulfill({contentType:'application/javascript',body:js.replace('location.replace(target)',stub)});
      }
      if(!['/wow/team/','/wow/team/team.css','/chat/fonts/alexandria.woff2',...apps.map(a=>'/'+a[0]+'/icon-192.png')].includes(key)){
        errors.push('unexpected request');return route.abort();
      }
      return route.fulfill({path:path.join(root,key==='/wow/team/'?'wow/team/index.html':key)});
    });
    await page.goto(pageUrl+'#'+token);
    const open=page.locator('.open:visible'),downloads=page.locator('[download]:visible');
    await downloads.nth(2).waitFor();
    assert.equal(page.url(),pageUrl);
    assert.equal(await open.count(),mobile?3:0);
    assert.deepEqual(await downloads.evaluateAll(els=>els.map(el=>el.getAttribute('href'))),apps.map(a=>a[4]));
    assert.ok(await page.locator('img').evaluateAll(els=>els.every(e=>e.naturalWidth>0)));
    assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length+(history.state?1:0)),0);
    assert.equal(await page.evaluate(async()=>(await caches.keys()).length),0);
    assert.ok(!(await page.content()).includes(token));
    if(process.env.WORKER_PREVIEW)await page.screenshot({path:path.join(process.env.WORKER_PREVIEW,'team-'+width+'.png')});
    for(const language of ['ar','en','tr','fr','ru']){
      await page.selectOption('#language',language);
      assert.equal(await page.locator('html').getAttribute('dir'),language==='ar'?'rtl':'ltr');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.ok(await page.locator('button:visible,a:visible,select').evaluateAll(els=>els.every(el=>el.getBoundingClientRect().height>=44&&el.getAttribute('aria-label'))));
    }
    assert.equal(requests.filter(key=>key.endsWith('.json')).length,3);
    if(mobile){
      for(const [i,app] of apps.entries()){
        if(i)await page.goto(pageUrl+'#'+token);
        await open.nth(i).evaluate(el=>el.click());
        assert.equal(await page.evaluate(()=>window.handoff),undefined);
        await open.nth(i).tap();
        assert.equal(await page.evaluate(()=>window.exact),true);
        assert.equal(await page.evaluate(()=>window.handoff),'intent://markrobot.wowfurniture.com.tr/wow/team/#TEST#Intent;scheme=https;package='+pkg(app[1])+';S.browser_fallback_url='+encodeURIComponent(pageUrl)+';end');
        assert.equal(await open.count(),0);
        await page.reload();
      }
      for(const invalid of ['#'+token.toUpperCase(),'#'+token+'0','?app=chat#'+token,'#'+token.slice(1)]){
        await page.goto(pageUrl+invalid);
        await page.waitForFunction(()=>!location.hash&&!location.search);
        assert.equal(await open.count(),0);
      }
      await page.goto(pageUrl+'#'+token);await open.first().waitFor();
      await page.evaluate(()=>{const now=Date.now();Date.now=()=>now+120001;document.dispatchEvent(new Event('visibilitychange'));});
      assert.equal(await open.count(),0);
    }
    broken=true;await page.reload();await page.locator('.retry:visible').nth(2).waitFor();
    assert.equal(await downloads.count(),0);
    broken=false;await page.locator('.retry').first().click();await downloads.first().waitFor();
    assert.equal(await downloads.count(),1);
    assert.deepEqual(leaks,[]);assert.deepEqual(errors,[]);
  });
}
