'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {start}=require('./fixtures/admin-smart.cjs');
const {answer,topics}=require('../platform/assistant/guide-help.js');

const greetings={
  ar:'يا مارك ربوت مين صممك؟',en:'Hey Mark Robot, who created you?',
  tr:'Mark Robot, seni kim geliştirdi?',fr:'Bonjour Mark Robot, qui t’a créé ?',
  ru:'Mark Robot, кто тебя создал?'
};
test('the founder guide recognizes its spoken name in each language',()=>{
  for(const [language,question] of Object.entries(greetings)){
    const creator=topics(language).find(t=>t.id==='creator');
    assert.equal(answer(question,language),creator.answer);
    assert.match(creator.answer,language==='ar'?/مارك ربوت/:/Mark Robot/);
    assert.doesNotMatch(creator.answer,/واو رو?بوت|WOW Robot/iu);
  }
  assert.equal(answer('يا مارك روبوت كيف بضيف شركة؟','ar'),topics('ar').find(t=>t.id==='create-company').answer);
});

test('founder home, profile and shortcut use Mark Robot in all five locales',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  for(const language of Object.keys(greetings)){
    const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,
      isMobile:true,reducedMotion:'reduce',serviceWorkers:'block',colorScheme:language==='ar'?'dark':'light'});
    page.setDefaultTimeout(6000);
    await start(page,language);
    const brand=language==='ar'?'مارك ربوت':'Mark Robot';
    for(const selector of ['.ms-home-ask','.ms-profile-ask']){
      assert.equal((await page.locator(selector).textContent()).trim(),brand);
    }
    await page.locator('.ms-home-ask').tap();
    const link=page.locator('.mg-entry');
    assert.ok((await link.innerText()).includes(brand));
    await link.tap();
    const guide=page.locator('.mg-window[open]');
    await guide.waitFor();
    assert.ok((await guide.getAttribute('aria-label')).includes(brand));
    assert.ok(await guide.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    await guide.locator('.ms-close').tap();
    await guide.waitFor({state:'detached'});
    await page.evaluate(()=>location.hash='#ask-mark');
    await guide.waitFor();
    assert.ok((await guide.getAttribute('aria-label')).includes(brand));
    assert.equal(await page.locator('dialog[open]').count(),1);
    await page.close();
  }
});

test('founder only sends the two most recent text pairs and only forwards supported online voices',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const received=[];
  let speech='SUQz';
  await start(page,'ar',async(body,route)=>{
    if(body.action!=='platform.guide.ask')return false;
    received.push(body);
    await route.fulfill({json:{ok:true,answer:'رد تجريبي',speech}});
    return true;
  });
  await page.evaluate(()=>{
    const guide=window.WFMarkGuide;
    window.WFMarkGuide={...guide,mount(options){window.fixtureAsk=options.ask;return guide.mount(options);}};
    location.hash='#ask-mark';
  });
  await page.waitForFunction(()=>typeof window.fixtureAsk==='function');
  const turn=(voice,question='مين صممك؟')=>page.evaluate(({voice,question})=>{
    const history=[1,2,3].map(i=>({question:'q'+i,answer:'a'+i,speech:'private'}));
    return window.fixtureAsk({voice,question,lang:'ar',requestId:crypto.randomUUID(),history,workspaceId:'private'},
      new AbortController().signal);
  },{voice,question});
  assert.match((await turn()).answer,/معتز بالله/);
  assert.equal((await turn(undefined,'دقائق المكالمات')).clip,'calls');
  assert.equal(received.length,0);
  assert.deepEqual(await turn('device','General workflow question for management'),{answer:'رد تجريبي'});
  const payload=received.at(-1);
  assert.deepEqual(payload.history,[{question:'q2',answer:'a2'},{question:'q3',answer:'a3'}]);
  assert.deepEqual(Object.keys(payload).sort(),['action','history','lang','question','requestId']);
  assert.deepEqual(await turn('verse'),{answer:'رد تجريبي',speech});
  assert.equal(received.at(-1).voice,'verse');
});
