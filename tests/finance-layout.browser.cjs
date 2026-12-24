'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const {tools}=require('./fixtures/payroll-actions.cjs');
const base=path.resolve(__dirname,'..');

for(const engine of [chromium,webkit])test(engine.name()+' accounting controls remain reachable across screen sizes',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:440},hasTouch:true,locale:'ar',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://desk.test')return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.goto('https://desk.test/accounting/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  // Use the actual shell, CSS cascade and workspace, with a read-only fixture
  // replacing the authenticated transport for these layout checks.
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await WFFinanceEntry.loadCore();
    window.WFFinanceEntry={provide(mount){window.stageFinance=mount;}};
    const rows={
      boxes:[{id:'main:USD',currency:'USD',system:true},{id:'fund',name:'عهدة المعمل',currency:'USD'}],
      resources:[{id:'worker',name:'آية',kind:'employee',model:'piece',currency:'USD',rate:'2',box:'main:USD'},
        {id:'vendor',name:'مورد الأخشاب',kind:'vendor'},{id:'rent',name:'إيجار',kind:'category',direction:'expense'}],
      ledger:[{day:'2026-12-12',kind:'expense',box:'main:USD',description:'خشب',reference:'AB'.repeat(32),scope:'finance',amount:'1200',currency:'USD'}],
      slips:[{employee:'worker',name:'آية',period:'2026-12',currency:'USD',model:'piece',eligible:true,base:'0',additions:'120',
        advances:'20',deductions:'0',net:'100',paidAmount:'0',remaining:'100'}]
    };
    const api={can:()=>true,getSession:()=>({role:'owner'}),request:async(action,params)=>{
      if(!action.endsWith('.list'))throw Error('Unexpected write');
      return {items:rows[params.tab]||[]};
    }};
    window.displayDesk=async([route,tab])=>{
      window.handle?.dispose();
      document.querySelectorAll('.page.active').forEach(el=>el.classList.remove('active'));
      const area=document.getElementById('page-'+route);
      area.classList.add('active');
      window.handle=await stageFinance({api,container:area.querySelector('.wf-ops-body'),lang:'ar',route,params:{tab}});
    };
  });
  await page.addScriptTag({path:path.join(base,'modules/finance/workspace.js')});
  const dialog=page.locator('.wf-fin-dialog');
  for(const [width,height,theme] of [[320,440,'light'],[390,844,'dark'],[820,1180,'dark'],[1366,768,'light']]){
    await page.setViewportSize({width,height});
    await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    for(const [route,tab,actions] of [['finance','ledger',['purchase','operating','custody']],['payroll','slips',['piece','advance']]]){
      await page.evaluate(args=>displayDesk(args),[route,tab]);
      if(tab==='slips'){
        const menu=page.locator('[data-fin-tools]'),row=page.locator('[data-fin-actions]');
        assert.equal(await menu.getAttribute('aria-expanded'),'false');
        assert.equal(await row.getAttribute('aria-expanded'),'false');
        assert.equal(await page.locator('[data-fin-option]:visible').count(),0);
        const box=await page.locator('.wf-fin-row-actions input').boundingBox();
        assert(box.width>=44&&box.width<=46&&box.height>=44);
        await tools(page);
        assert.equal(await row.getAttribute('aria-expanded'),'false');
        await row.tap();
        assert.equal(await page.locator('.wf-fin-row-actions [data-pay-action]:visible').count(),2);
        assert.equal(await menu.getAttribute('aria-expanded'),'true');
        await row.tap();
        assert.equal(await page.locator('.wf-fin-row-actions [data-pay-action]:visible').count(),0);
        if(theme==='dark')assert(await page.locator('.wf-fin-summary strong').first().evaluate(e=>getComputedStyle(e).color===getComputedStyle(e).getPropertyValue('--wow-text').trim()||getComputedStyle(e).color===getComputedStyle(e.closest('.wf-fin').querySelector('.wf-fin-quick button')).color));
      }
      for(const action of actions){
        if(route==='payroll')await tools(page);
        const opener=page.locator('[data-finance-action="'+action+'"]');
        const box=await opener.boundingBox();
        assert(box.height>=44&&box.x>=0&&box.x+box.width<=width+1,action);
        await opener.tap();
        await dialog.waitFor();
        assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.dir==='rtl'),action);
        if(action==='purchase'){
          const controls=await dialog.evaluate(el=>{
            const grid=el.querySelector('.wf-fin-grid');
            const submit=el.querySelector('[type=submit]'),cancel=el.querySelector('.wf-form-cancel');
            const top=submit.getBoundingClientRect().top;
            grid.scrollTop=grid.scrollHeight;
            const ok=[submit,cancel].every(b=>{
              const r=b.getBoundingClientRect();
              return r.height>=44&&r.bottom<=innerHeight+1&&r.top>=grid.getBoundingClientRect().bottom-1&&
                b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            });
            const stable=Math.abs(submit.getBoundingClientRect().top-top)<1;
            grid.scrollTop=0;
            return {ok,stable};
          });
          assert.deepEqual(controls,{ok:true,stable:true});
          if(process.env.WOW_SAVE_SHOTS&&engine===chromium)
            await page.screenshot({path:path.join(process.env.WOW_SAVE_SHOTS,'save-'+width+'.png'),animations:'disabled'});
        }
        if(action==='purchase'&&width===320){
          await dialog.locator('[type=submit]').focus();
          for(let i=0;i<10;i++){
            await page.keyboard.press('Shift+Tab');
            await page.waitForFunction(()=>{
              const el=document.activeElement,r=el.getBoundingClientRect();
              return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            });
          }
        }
        if(action==='purchase')await dialog.locator('.wf-form-cancel').tap();
        else await page.keyboard.press('Escape');
        await dialog.waitFor({state:'hidden'});
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
  }
  assert.deepEqual(errors,[]);
});
