const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {browser,fixture,workspace}=require('./device-tools-fixture.cjs');
const other='88888888-8888-4888-8888-888888888888';

test('the real entrypoint withholds the stock manifest on every employee launch before deferred scripts run',async t=>{
  const b=await browser(t),page=await b.newPage();
  const html=readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  const headEnd=html.indexOf('</head>');
  assert.notEqual(headEnd,-1);
  const headOnly=html.slice(0,headEnd)+'</head><body></body></html>';
  await page.route('**/*',route=>route.request().isNavigationRequest()
    ?route.fulfill({contentType:'text/html',body:headOnly})
    :route.abort());
  for(const query of ['?wf-cloud=employee','?wf-cloud=owner&wf-cloud=employee&workspace='+workspace,'?wf-cloud=employee&workspace='+workspace,'']){
    await page.goto('https://device-tools.test/'+query);
    const manifests=await page.locator('link[rel~="manifest"]').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
    assert.equal(manifests.length,query?0:1,query||'ordinary launch');
    if(!query)assert.match(manifests[0],/^manifest\.json\?v=\d+$/);
  }
});

test('ambiguous company routes never offer a fallback or select the first company for installation',async t=>{
  const b=await browser(t);
  const admin='/platform/?setup='+workspace,employee='/?wf-cloud=employee&workspace='+workspace;
  for(const url of [admin+'&setup='+other,admin+'&workspace='+other,admin+'#wf-device-pair=invalid',admin+'#invite=wrong',
    employee+'&workspace='+other,employee+'&wf-cloud=owner',employee.replace('=employee','=owner&wf-cloud=employee'),
    employee+'&setup='+other,employee+'&join=1&reviewJoin='+other,employee+'&reviewJoin=bad','/?wf-cloud=employee']){
    const page=await fixture(b,{url});
    assert.equal(await page.evaluate(()=>!!window.WFCompanyInstall),false,url);
    assert.equal(await page.locator('link[rel~="manifest"]').count(),0,url);
    assert.equal(await page.locator('[data-wf-install-guide]').isVisible(),false,url);
    await page.close();
  }
  for(const url of [admin,admin+'#invite='+'a'.repeat(64),employee,employee+'&join=1',employee+'&wf-accounts=cloud&reviewJoin='+other+'#settings']){
    const page=await fixture(b,{url});
    assert.equal(await page.evaluate(()=>new URL(WFCompanyInstall.entry).searchParams.get('workspace')),workspace);
    assert(await page.locator('[data-wf-install-guide]').isVisible(),url);await page.close();
  }
});
