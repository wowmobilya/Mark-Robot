'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');
const fs=require('node:fs');
const out=process.env.ACCOUNTING_PREVIEW;
async function openAccounting(t,engine){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:780},hasTouch:true,locale:'ar',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);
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
  await page.evaluate(()=>WFAccountAccess.service.bootstrapOwner({name:'Demo',username:'demo_account',password:'Local-Owner-Test-659'}));
  await page.locator('#wfHomeQuickTools').waitFor();
  await page.evaluate(()=>{
    setLang('ar');
    S.companies=[{id:'c',name:'شركة الأثاث الخشبي',type:'external'}];
    S.products=[{id:'p',name:'طاولة خشبية',type:'coffee_table',barcode:'606',priceA:100}];
    S.invoices=[{id:'inv',companyId:'c',companyName:S.companies[0].name,companyType:'external',invNo:'REF1',grandTotal:20,items:[]}];
  });
  await page.evaluate(()=>document.fonts.ready);
  const problems=[];
  async function audit(name){
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    if(out&&/-(dashboard|products|resources|ledger|slips|employee|resume|filters|followup|catalogue)$/.test(name)){
      fs.mkdirSync(out,{recursive:true});
      await page.screenshot({path:path.join(out,engine.name()+'-'+name+'.png')});
      if(name.endsWith('resources'))await page.locator('.page.active .wf-fin-row-actions').first().screenshot({path:path.join(out,engine.name()+'-'+name+'-actions.png')});
    }
    const report=await page.evaluate(()=>{
      const issues=[];
      const clip=/hidden|clip/;
      for(const control of document.querySelectorAll('button,a,[role=button],.btn,.mk-today,.wf-fin-summary>span')){
        const rect=control.getBoundingClientRect();
        if(rect.width<8||rect.height<8||getComputedStyle(control).visibility!=='visible')continue;
        const walker=document.createTreeWalker(control,NodeFilter.SHOW_TEXT);
        let node;
        while(node=walker.nextNode()){
          const label=node.textContent.trim();
          if(!label||!/[ء-ي]/.test(label))continue;
          const range=new Range();range.selectNodeContents(node);
          const lines=[...range.getClientRects()].filter(r=>r.width>1);
          if(!lines.length)continue;
          const el=node.parentElement;
          if(el.getBoundingClientRect().width<3)continue;
          const split=[...node.textContent.matchAll(/[ء-ي]{2,}/g)].some(m=>{
            range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length);
            return new Set([...range.getClientRects()].map(r=>Math.round(r.top))).size>1;
          });
          let clipped=false;
          for(let parent=el;parent;parent=parent.parentElement){
            const css=getComputedStyle(parent);
            if(clip.test(css.overflowX)&&parent.scrollWidth>parent.clientWidth+2||clip.test(css.overflowY)&&parent.scrollHeight>parent.clientHeight+2)clipped=true;
            if(parent===control)break;
          }
          if(split||clipped)issues.push([label,el.className,control.id||control.className,split?'split':'clip',Math.round(rect.width)]);
        }
      }
      return issues;
    });
    problems.push(...report.map(row=>[name,...row]));
  }
  const resize=async([width,height,scale])=>{
    await page.setViewportSize({width,height});
    await page.evaluate(scale=>{
      document.documentElement.style.setProperty('font-size',scale+'%','important');
      document.documentElement.dataset.theme=scale>100?'dark':'light';
    },scale);
  };
  return {page,problems,errors,resize,audit};
}

for(const engine of [chromium,webkit])test(engine.name()+' resume products and purchasing follow-up on an Arabic phone',async t=>{
  const {page,problems,errors,resize,audit}=await openAccounting(t,engine);
  await page.evaluate(()=>{
    S.products[0].priceA=0;
    window.dispatchEvent(new Event('wf-account-access-change'));
    showPage('products');
  });
  const listing=page.locator('#page-products.active');
  await listing.locator('.pr-card-new').first().waitFor();
  await page.evaluate(()=>showPage('dashboard'));
  const resume=page.locator('#mkWork [data-mk-next=products]');
  await resume.waitFor();
  assert.match(await resume.innerText(),/متابعة/);
  assert.equal(await resume.locator('bdi').innerText(),'المنتجات');
  for(const size of [[320,780,100],[360,800,125]]){
    await resize(size);
    await resume.scrollIntoViewIfNeeded();
    await audit(size[0]+'-resume');
  }
  await resize([320,780,100]);
  await resume.tap();
  await listing.waitFor();
  await listing.locator('.pr-card-new').first().waitFor();
  await audit('320-catalogue');
  await listing.locator('.wow-filter-toggle').tap();
  await listing.locator('.wow-filters.is-expanded').waitFor();
  await audit('320-filters');
  await listing.locator('#prStatsBar .co-stat-pill').nth(1).tap();
  await page.evaluate(()=>showPage('purchase-followup'));
  await page.locator('#page-purchase-followup.active').waitFor();
  await audit('320-followup');
  assert.deepEqual(errors,[]);
  assert.deepEqual(problems,[]);
});

for(const engine of [chromium,webkit])test(engine.name()+' Arabic accounting labels remain whole',async t=>{
  const {page,problems,errors,resize,audit}=await openAccounting(t,engine);
  const sizes=[[320,780,100],[360,800,125],[820,1180,125],[1366,768,100]];
  for(const size of sizes){
    await resize(size);
    for(const route of ['dashboard','products','companies','invoices','payment-management','invoice-archive','exchange','settings']){
      await page.evaluate(id=>showPage(id),route);
      await page.locator('#page-'+route+'.active').waitFor();
      await audit(size[0]+'-'+route);
    }
  }
  // Use the actual shell, CSS cascade and workspace, with a read-only fixture
  // replacing the authenticated transport for these layout checks.
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await WFFinanceEntry.loadCore();
    window.WFFinanceEntry={provide(mount){window.stageFinance=mount;}};
    const rows={
      boxes:[{id:'main:USD',currency:'USD',system:true,balance:'10'},{id:'fund',name:'عهدة المعمل',currency:'USD',balance:'20'}],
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
  for(const size of sizes){
    await resize(size);
    for(const [route,tab] of [['finance','ledger'],['payroll','slips'],['finance','resources'],['finance','boxes'],['finance','statement']]){
      await page.evaluate(args=>displayDesk(args),[route,tab]);
      await page.locator('.page.active .wf-fin').scrollIntoViewIfNeeded();
      await audit(size[0]+'-'+tab);
      if(tab==='resources'&&size[0]<500){
        const actions=page.locator('.page.active .wf-fin-row-actions').first();
        const buttons=actions.locator('button');
        assert.equal(await buttons.count(),4);
        assert.ok(await buttons.evaluateAll(items=>items.every(item=>{
          const r=item.getBoundingClientRect();
          return r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1;
        })));
        if(size[0]===320)await buttons.first().tap();else await buttons.first().press('Enter');
        await page.locator('.wf-fin-dialog[open]').waitFor();
        await audit(size[0]+'-employee');
        await page.keyboard.press('Escape');
        await page.locator('.wf-fin-dialog[open]').waitFor({state:'hidden'});
      }
    }
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(problems,[]);
});
