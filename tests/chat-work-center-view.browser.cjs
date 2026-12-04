'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');

async function mount(t,{viewport,lang='en',dark=false,reducedMotion='no-preference',available=true}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport,reducedMotion});
  await page.route('https://work-center.test/**',route=>route.request().url().endsWith('/assets/mark-face.svg')?
    route.fulfill({path:path.join(root,'assets/mark-face.svg')}):route.fulfill({contentType:'text/html',body:`<!doctype html><html${dark?' data-theme="dark"':''} lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><body><section id="page-chat"><div id="host"></div></section></body></html>`}));
  await page.goto('https://work-center.test/');
  for(const file of ['mark-night.css','ui-identity.css','modules/chat/styles.css','modules/chat/settings.css','modules/chat/work-center.css']){
    await page.addStyleTag({path:path.join(root,file)});
  }
  for(const file of ['modules/chat/settings.js','modules/chat/work-center-view.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(({lang,available})=>{
    const view=WFChatWorkCenterView;
    const groups=['review','sales','production','delivery','team','quality'];
    const actions=groups.flatMap(group=>Array.from({length:4},(_,index)=>{
      const names=[`${view.text(group,'ar')} ${index+1}`,`${view.text(group,'en')} ${index+1}`];
      return {id:group+'-'+index,group,icon:'folder',label:[...names,names[1],names[1],names[1]]};
    }));
    window.requests=[];window.sources=[];window.copied=[];
    window.reads=0;window.invalidations=0;window.holdAnalysis=false;window.rejectAnalysis=null;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>copied.push(value)}});
    window.settings=WFChatSettings.create({
      host:document.getElementById('host'),title:()=>view.text('title',lang),back:()=>'Close',
      renderHome:host=>view.render(host,{
        lang:()=>lang,actions,roomName:'Project Sample',
        load:async()=>{
          reads++;
          return {aiAvailable:available,validUntil:Date.now()+60000,evidence:Array.from({length:13},(_,i)=>({ref:`E${i}`,text:`Excerpt ${i+1} <script>raw</script>`}))};
        },
        invalidate:()=>invalidations++,
        prepare:()=>({notes:[{text:'1. Verify the agreed details.',refs:[]}]}),
        analyze:async input=>{
          requests.push(input);
          if(holdAnalysis)await new Promise((_,reject)=>{window.rejectAnalysis=code=>reject(Object.assign(Error(code),{code}));});
          return {notes:[{text:'Draft <img src=x> ready.',refs:[input.selectedRefs.at(-1),'outside-scope']}]};
        },
        openSource:ref=>sources.push(ref)
      })
    });
    settings.open();
  },{lang,available});
  return page;
}

test('work tools filter and open in the compact Arabic layout when AI is unavailable',async t=>{
  const page=await mount(t,{viewport:{width:320,height:650},lang:'ar',dark:true,available:false});
  const section=page.locator('.wf-chat-work-center');
  assert.equal(await section.locator('[data-work-action]:visible').count(),24);
  assert.equal(await section.evaluate(element=>element.scrollWidth<=element.clientWidth&&getComputedStyle(element).direction==='rtl'),true);
  const search=section.getByRole('searchbox',{name:'ابحث عن أداة'});
  await search.fill('التّصنيع');
  assert.equal(await section.locator('[data-work-action]:visible').count(),4);
  await section.locator('[data-work-action=production-0]').click();
  await section.getByText('التحليل بالذكاء الاصطناعي غير متاح', {exact:false}).waitFor();
  assert.equal(await search.isVisible(),false);
  assert.equal(await section.getByRole('button',{name:'حلّل المحدد'}).isVisible(),false);
  await section.getByRole('button',{name:'جهّز قائمة عمل'}).click();
  await section.getByText('1. Verify the agreed details.').waitFor();
  await section.getByRole('button',{name:'نسخ النص'}).click();
  assert.deepEqual(await page.evaluate(()=>copied),['1. Verify the agreed details.']);
  await section.getByRole('button',{name:'العودة إلى الأدوات'}).click();
  assert.equal(await search.inputValue(),'التّصنيع');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.workAction),'production-0');
  await section.getByRole('combobox',{name:'مجال العمل'}).selectOption('sales');
  assert.equal(await section.getByText('لا توجد أدوات مطابقة للبحث.').isVisible(),true);
  assert.equal(await page.evaluate(()=>requests.length),0);
});

test('desktop analysis asks for explicit evidence and renders only authorized plain-text sources',async t=>{
  const page=await mount(t,{viewport:{width:1300,height:850},reducedMotion:'reduce'});
  const section=page.locator('.wf-chat-work-center');
  await section.locator('[data-work-action=review-0]').click();
  await section.getByText('Selecting Analyze excerpts sends the checked excerpts to OpenAI for analysis.').waitFor();
  const boxes=section.getByRole('checkbox');
  const analyze=section.getByRole('button',{name:'Analyze excerpts'});
  assert.equal(await section.getByRole('searchbox').isVisible(),true);
  assert.equal(await section.locator('input:checked').count(),0);
  assert.equal(await analyze.isEnabled(),false);
  await boxes.nth(0).check();await boxes.nth(2).check();
  await analyze.click();
  await section.getByText('Draft <img src=x> ready.').waitFor();
  assert.equal(await section.locator('.wf-chat-work-output img, .wf-chat-work-excerpts script').count(),0);
  assert.equal(await section.getByRole('heading',{name:'Mark’s draft for review'}).evaluate(node=>getComputedStyle(node).animationName),'none');
  assert.deepEqual(await page.evaluate(()=>requests),[{actionId:'review-0',selectedRefs:['E0','E2']}]);
  assert.equal(await section.getByRole('button',{name:/Source/}).count(),1);
  await section.getByRole('button',{name:'Source 3'}).click();
  assert.deepEqual(await page.evaluate(()=>sources),['E2']);

  await boxes.nth(2).uncheck();
  assert.equal(await section.getByText('Draft <img src=x> ready.').count(),0);
  for(let index=1;index<12;index++)await boxes.nth(index).check();
  assert.equal(await boxes.nth(12).isEnabled(),false);
  await analyze.click();
  await section.getByText('Draft <img src=x> ready.').waitFor();
  await page.evaluate(()=>{
    Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
  });
  assert.equal(await section.getByText('Draft <img src=x> ready.').count(),0);
  assert.equal(await boxes.count(),0);
  await section.getByRole('button',{name:'Reload excerpts'}).click();
  await boxes.first().waitFor();
  assert.equal(await section.locator('input:checked').count(),0);
  assert.equal(await page.evaluate(()=>reads),2);
});

test('tablet layout clears AI data when its authorization window expires',async t=>{
  const page=await mount(t,{viewport:{width:820,height:1180}});
  await page.clock.install();
  const section=page.locator('.wf-chat-work-center');
  await section.locator('[data-work-action=team-0]').click();
  await section.getByRole('checkbox').first().check();
  await section.getByRole('button',{name:'Analyze excerpts'}).click();
  await section.getByText('Draft <img src=x> ready.').waitFor();
  assert.equal(await section.evaluate(element=>element.scrollWidth<=element.clientWidth),true);
  await page.clock.fastForward(60001);
  assert.equal(await section.getByText('Draft <img src=x> ready.').count(),0);
  assert.equal(await section.getByRole('checkbox').count(),0);
  assert.equal(await section.getByRole('button',{name:'Reload excerpts'}).isVisible(),true);
  await section.getByRole('button',{name:'Prepare a checklist'}).click();
  await section.getByText('1. Verify the agreed details.').waitFor();
});

test('a server rejection immediately drops stale or unauthorized excerpts',async t=>{
  const page=await mount(t,{viewport:{width:1100,height:850}});
  const section=page.locator('.wf-chat-work-center');
  const inputs=section.getByRole('checkbox');
  const send=section.getByRole('button',{name:'Analyze excerpts'});
  const reload=section.getByRole('button',{name:'Reload excerpts'});
  await page.evaluate(()=>{holdAnalysis=true;});
  await section.locator('[data-work-action=team-0]').click();
  await inputs.first().check();await send.click();
  await page.waitForFunction(()=>typeof rejectAnalysis==='function');
  await section.locator('[data-work-action=team-1]').click();
  await page.evaluate(()=>{rejectAnalysis('AI_EVIDENCE_CHANGED');rejectAnalysis=null;});
  await reload.waitFor();
  assert.equal(await inputs.count(),0);
  assert.equal(await page.evaluate(()=>invalidations),1);

  await reload.click();await inputs.first().waitFor();
  assert.equal(await section.locator('input:checked').count(),0);
  await inputs.first().check();await send.click();
  await page.waitForFunction(()=>typeof rejectAnalysis==='function');
  await page.evaluate(()=>rejectAnalysis('ACCESS_DENIED'));
  await section.getByText('Analysis of excerpts from this conversation is no longer available to this account.').waitFor();
  assert.equal(await inputs.count(),0);
  assert.equal(await reload.count(),0);
  assert.equal(await page.evaluate(()=>invalidations),2);
  await section.getByRole('button',{name:'Prepare a checklist'}).click();
  await section.getByText('1. Verify the agreed details.').waitFor();
});
