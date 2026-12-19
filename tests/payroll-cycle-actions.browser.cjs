'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const C=require('../modules/finance/core.js');
const payrollTool=(page,key)=>page.locator('#page-payroll .wf-fin-actions').getByRole('button',{
  name:key==='printPDF'?'طباعة أو حفظ PDF':C.t('ar',key),exact:true
});

async function loadPayroll(page,{advanceFixture=false,holdFixture=false}={}){
  // Real shell, CSS and workspace. Every request stays inside the fixture.
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://desk.test')return route.abort();
    if(url.protocol==='blob:')return route.continue();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({
      contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'
    });
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    return route.fulfill({path:file}).catch(()=>route.fulfill({status:404,body:''}));
  });
  await seen(page);
  await page.goto('https://desk.test/accounting/');
  await page.locator('#mkWork').waitFor({timeout:25000});
  await page.locator('#wfStartupCover').waitFor({state:'hidden',timeout:25000});
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00Z'));
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await WFFinanceEntry.loadCore();
    window.WFFinanceEntry={provide(mount){window.mountPayroll=mount;}};
  });
  await page.addScriptTag({path:path.join(root,'modules/finance/workspace.js')});
  return page.evaluate(async ({advanceFixture,holdFixture})=>{
    const employees=[
      ['نور علي','USD','125.75','25.50','100.25'],
      ['نور سعد','TRY','650','610.25','39.75'],
      ['نور أحمد','USD','99.99','99.99','0'],
      ['نور عادل','TRY','812','0','812',{eligible:false}],
      ['زيد منصور','USD','333.33','0','333.33'],
      ['نور إياد','TRY','62','62','0',{paid:true}],
      ['نور محمد','USD','4.75','0','4.75'],
    ];
    if(advanceFixture||holdFixture){
      // A first payment freezes an otherwise payable slip. Exercise genuinely
      // open USD/TRY cycles separately from partial and closed payments.
      employees[0]=['نور علي','USD','100.25','0','100.25',{base:'107.75',advances:'7.50'}];
      employees[1]=['نور سعد','TRY','39.75','0','39.75'];
      employees[4]=['زيد منصور','USD','333.33','10.00','323.33',{frozen:true}];
      employees[6]=['نور محمد','USD','4.75','1.00','3.75'];
    }
    const boxes=['USD','TRY'].map(currency=>({id:'main:'+currency,currency,system:true,balance:'5000'}));
    const resources=employees.map(([name,currency],i)=>({
      id:'00000000-0000-4000-8000-00000000000'+(i+1),kind:'employee',name,currency,
      box:'main:'+currency,model:'monthly',rate:'50',cycleDay:10,status:'active'
    }));
    if(holdFixture){
      const held={heldTotal:'47.90',heldVersion:'00000000-0000-4000-8000-000000000099',heldThrough:'2027-01-02'};
      Object.assign(resources[4],held,{active:false,status:'terminated'});
      employees[4]=['زيد منصور','USD','333.33','313.33','0',{...held,held:'20',frozen:true,eligible:false}];
    }
    const slips=({employee,period})=>{
      const {from,to}=WFFinanceCore.payCycle(period,10);
      return employees.map(([name,currency,net,paidAmount,remaining,extra],i)=>({
        employee:resources[i].id,name,currency,period,cycleDay:10,cycleFrom:from,cycleTo:to,
        model:'monthly',eligible:true,paid:false,base:net,additions:'0',advances:'0',
        deductions:'0',net,paidAmount,remaining,breakdown:{},
        ...(holdFixture?{held:'0',heldTotal:'0',released:'0'}:{}),...extra
      })).filter(row=>!employee||row.employee===employee);
    };
    window.reads=[];window.writes=[];window.denied='';window.photoReads=[];
    const files=new Map();
    const api={getSession:()=>({role:'owner'}),can:key=>key!==window.denied,request:async(action,data)=>{
      if(action.endsWith('.list')){
        reads.push({...data});
        return {items:data.tab==='slips'?slips(data):({resources,boxes}[data.tab]||[]),currencyCodes:['USD','TRY']};
      }
      if(action==='finance.attachment'){
        photoReads.push(data);
        return {file:files.get(data.id)};
      }
      writes.push({action,data});
      if(advanceFixture&&action==='payroll.attendance'){
        await new Promise(resolve=>{window.releaseAdvance=resolve;});
      }
      if(action==='finance.attach'){
        files.set(data.commandId,data.file);
        return {id:data.commandId};
      }
      if(action==='payroll.employee'){
        const employee=resources.find(e=>e.id===data.id);
        if(employee)employee.avatar=data.profile.avatar;
      }
      return {posted:true};
    }};
    // Match showPage's section layout without routing through a live account.
    document.documentElement.classList.add('wf-section-mode');
    document.querySelectorAll('.page.active').forEach(el=>el.classList.remove('active'));
    const area=document.querySelector('#page-payroll');
    area.classList.add('active');
    await mountPayroll({api,container:area.querySelector('.wf-ops-body'),lang:'ar',route:'payroll',params:{tab:'slips'}});
    return resources.map(e=>e.id);
  },{advanceFixture,holdFixture});
}

for(const engine of [chromium,webkit])test(engine.name()+' Arabic payroll cycles, local filters and scoped batch payments',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  for(const width of [360,1366]){
    const page=await browser.newPage({viewport:{width,height:width===360?740:768},hasTouch:width===360,
      locale:'ar',timezoneId:'Europe/Istanbul',serviceWorkers:'block',reducedMotion:'reduce'});
    page.setDefaultTimeout(6000);
    const act=control=>width===360?control.tap():control.click();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const ids=await loadPayroll(page);
    const cycle=page.locator('.wf-fin-cycle');
    const selected=page.locator('[data-pay-batch="selected"]');
    const all=page.locator('[data-pay-batch="all"]');
    const search=page.locator('.wf-fin-pay-search input[type="search"]');
    const due=page.locator('[data-due-only]');
    const rows=page.locator('.wf-fin-body tbody tr:visible');
    const checks=rows.locator('.wf-fin-row-actions input[type=checkbox]');
    const first=rows.filter({hasText:'نور علي'}).locator('input[type=checkbox]');
    const names=()=>rows.locator('td:first-child').evaluateAll(cells=>cells.map(c=>(c.querySelector('.wf-staff-link bdi')||c).textContent));
    const step=n=>cycle.locator('[data-cycle-step="'+n+'"]');
    const filter=page.locator('.wf-fin-filter select[name=employee]');
    const dialog=page.locator('.wf-fin-dialog');
    const read=()=>page.evaluate(()=>reads.filter(r=>r.tab==='slips').at(-1));
    async function applyEmployee(id){
      if(!await filter.isVisible())await act(page.locator('.wf-fin-filter summary'));
      await filter.selectOption(id);
      await act(page.locator('.wf-fin-filter [type=submit]'));
      await page.waitForFunction(value=>(reads.filter(r=>r.tab==='slips').at(-1)?.employee||'')===value,id);
      await rows.first().waitFor();
    }
    async function assertCycle(period,from,to){
      await cycle.getByText(new RegExp(from+'.*'+to)).first().waitFor();
      assert.equal((await read()).period,period);
    }
    await assertCycle('2026-12','2026-12-10','2027-01-09');
    assert.equal(await rows.count(),7);
    assert.equal(await checks.count(),4,'no checkbox for settled, zero remainder or ineligible slips');
    assert.ok(await selected.isDisabled());
    assert.ok(await all.isEnabled());
    for(const control of [step(-1),step(1),due,selected,all,search]){
      const box=await control.boundingBox();
      assert.ok(box&&box.width>=44&&box.height>=44&&box.x>=-1&&box.x+box.width<=width+1,
        width+'px control '+control+' '+JSON.stringify(box));
    }
    assert.ok(await cycle.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&getComputedStyle(el).direction==='rtl'));
    const callsBefore=await page.evaluate(()=>reads.length);
    await first.check();
    assert.ok(await selected.isEnabled());
    await search.fill('نُور');
    assert.ok(await selected.isDisabled());
    assert.equal(await rows.count(),6);
    assert.equal(await checks.count(),3);
    await first.check();
    await act(due);
    assert.equal(await due.getAttribute('aria-pressed'),'true');
    assert.ok(await selected.isDisabled());
    assert.equal(await checks.count(),3);
    assert.deepEqual(await names(),['نور علي','نور سعد','نور محمد']);
    const amounts=async locator=>(await locator.allTextContents()).map(s=>s.trim().replace(/\s+/g,' '));
    const summary=await amounts(page.locator('.wf-fin-summary strong'));
    assert.ok(summary.includes('105 USD')&&summary.includes('39.75 TRY'),summary.join(', '));
    await first.check();
    await rows.filter({hasText:'نور سعد'}).locator('input[type=checkbox]').check();
    assert.deepEqual((await amounts(page.locator('.wf-fin-checked bdi'))).sort(),['100.25 USD','39.75 TRY']);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const sticky=page.locator('#page-payroll .sct-sticky-header').first();
    await rows.last().scrollIntoViewIfNeeded();
    assert.ok(await sticky.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return getComputedStyle(el).position==='sticky'&&r.height>=44&&r.top>=-1&&r.bottom<=innerHeight+1;
    }),'payroll header remains in view');
    await cycle.evaluate(e=>e.scrollIntoView({block:'end'}));
    if(process.env.WOW_PAYROLL_SHOTS)await page.screenshot({
      path:path.join(process.env.WOW_PAYROLL_SHOTS,engine.name()+'-payroll-'+width+'.png')
    });
    const dialogWorkers=()=>dialog.locator('select[name^=box_]').evaluateAll(fields=>fields.map(f=>f.name.slice(4)));
    await act(selected);
    await dialog.waitFor();
    assert.deepEqual(await dialogWorkers(),[ids[0],ids[1]]);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    const hide=payrollTool(page,'hideAmounts');
    assert.ok(await hide.locator(width>700?'.wf-fin-tool-long':'.wf-fin-tool-label').isVisible());
    assert.ok(await hide.locator(width>700?'.wf-fin-tool-label':'.wf-fin-tool-long').isHidden());
    await act(hide);
    assert.doesNotMatch(await page.locator('.wf-fin-checked').innerText(),/USD|TRY|100\.25|39\.75/);
    assert.equal(await page.locator('.wf-fin-summary strong').count(),0);
    assert.doesNotMatch(await page.locator('.wf-fin-body').innerText(),/100\.25|39\.75/);
    await act(payrollTool(page,'showAmounts'));
    await act(due);
    assert.equal(await due.getAttribute('aria-pressed'),'false');
    assert.ok(await selected.isDisabled());
    assert.equal(await page.locator('.wf-fin-checked bdi').count(),0);
    await search.fill('زيد');
    assert.deepEqual(await names(),['زيد منصور']);
    assert.match(await page.locator('.wf-fin-summary').innerText(),/333\.33 USD/);
    assert.doesNotMatch(await page.locator('.wf-fin-summary').innerText(),/TRY/);
    await search.fill('غير موجود');
    assert.equal(await rows.count(),0);
    assert.ok(await all.isDisabled());
    await search.fill('نور');
    assert.ok(await all.isEnabled());
    assert.equal(await page.evaluate(()=>reads.length),callsBefore,'no remote requests during local filtering');
    await act(all);
    await dialog.waitFor();
    assert.deepEqual(await dialogWorkers(),[ids[0],ids[1],ids[6]]);
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    await act(dialog.locator('[type=submit]'));
    await dialog.waitFor({state:'hidden'});
    const writes=await page.evaluate(()=>window.writes);
    assert.equal(writes.length,1);
    assert.equal(writes[0].action,'payroll.pay');
    assert.equal(writes[0].data.period,'2026-12');
    const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
    assert.doesNotThrow(()=>validateFinanceAction(writes[0].action,writes[0].data));
    assert.deepEqual(writes[0].data.employees.map(r=>[r.employee,r.expected,r.box,r.cycleDay]),[
      [ids[0],'100.25','main:USD',10],[ids[1],'39.75','main:TRY',10],[ids[6],'4.75','main:USD',10],
    ]);
    await search.fill('');
    await applyEmployee(ids[0]);
    await first.check();
    await act(step(1));
    await assertCycle('2027-01','2027-01-10','2027-02-09');
    assert.ok(await selected.isDisabled());
    assert.equal((await read()).employee,ids[0]);
    assert.equal(await filter.inputValue(),ids[0]);
    await act(step(-1));
    await assertCycle('2026-12','2026-12-10','2027-01-09');
    assert.equal((await read()).employee,ids[0]);
    assert.equal(await filter.inputValue(),ids[0]);
    assert.deepEqual(await names(),['نور علي']);
    assert.equal(await page.evaluate(()=>writes.length),1);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

for(const engine of [chromium,webkit])test(engine.name()+' RTL payroll selection remains visible and keyboard accessible on a narrow phone',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:740},isMobile:true,hasTouch:true,
    locale:'ar',timezoneId:'Europe/Istanbul',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await loadPayroll(page);
  const desk=page.locator('#page-payroll .wf-fin[data-finance-desk]');
  const rows=desk.locator('.wf-fin-body tbody tr:visible');
  const row=rows.filter({hasText:'نور علي'});
  const check=row.locator('.wf-fin-row-actions > input.wf-fin-pay-check[type=checkbox]');
  const mark=row.locator('td[data-wage-state=due] > .wf-fin-selection-mark');
  const selected=desk.locator('[data-pay-batch=selected]');
  const tool=key=>payrollTool(page,key);
  const center=control=>control.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  async function state(checked){
    assert.equal(await check.isChecked(),checked);
    // Check visual feedback once the browser has painted the native state.
    // A tick has two painted edges while the empty box has a full outline.
    await page.waitForFunction(({el,checked})=>{
      const css=getComputedStyle(el,'::before');
      return css.content!=='none'&&parseFloat(css.width)>0&&parseFloat(css.height)>0&&parseFloat(css.borderBottomWidth)>0&&
        (checked?parseFloat(css.borderTopWidth)===0&&css.transform!=='none':parseFloat(css.borderTopWidth)>0&&css.transform==='none');
    },{el:await check.elementHandle(),checked},{timeout:700});
    assert.equal(await row.getAttribute('data-pay-selected'),String(checked));
    assert.equal(await row.evaluate(el=>el.classList.contains('is-pay-selected')),checked);
    assert.equal(await selected.isEnabled(),checked);
    assert.equal(await mark.isVisible(),checked);
    assert.equal(await rows.locator('.wf-fin-selection-mark:visible').count(),Number(checked));
    if(checked){
      assert.match(await mark.innerText(),/[ء-ي]/);
      assert.ok(await mark.locator('svg[aria-hidden=true]').isVisible());
      assert.equal(await desk.locator('.wf-fin-checked bdi').count(),1);
    }else assert.equal(await desk.locator('.wf-fin-checked bdi').count(),0);
  }
  async function target(control,width){
    const box=await control.boundingBox();
    assert.ok(box&&box.width>=44&&box.height>=44&&box.x>=-1&&box.x+box.width<=width+1,
      width+'px touch target '+control+' '+JSON.stringify(box));
  }
  for(const [width,theme] of [[320,'dark'],[360,'light']]){
    await page.setViewportSize({width,height:740});
    await page.evaluate(mode=>{document.documentElement.dataset.theme=mode;},theme);
    const shot=async state=>{
      if(process.env.WOW_PAYROLL_SHOTS)await page.screenshot({animations:'disabled',
        path:path.join(process.env.WOW_PAYROLL_SHOTS,[engine.name(),'salary',width,theme,state].join('-')+'.png')});
    };
    assert.equal(await desk.evaluate(el=>getComputedStyle(el).direction),'rtl');
    assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
    await state(false);
    assert.match(await check.getAttribute('aria-label'),/نور علي/);
    const style=()=>row.evaluate(el=>getComputedStyle(el).backgroundColor);
    const clear=await style();
    await center(desk.locator('.wf-fin-actions'));
    await shot('tools');
    for(const key of ['refresh','hideAmounts','printPDF','csv']){
      const button=tool(key);
      await target(button,width);
      assert.equal(await button.getAttribute('data-pay-tool'),key);
      assert.ok(await button.locator('.wf-fin-tool-long').isHidden());
      assert.match(await button.getAttribute('aria-label'),/[ء-ي]/);
      assert.equal(await button.getAttribute('aria-label'),await button.getAttribute('title'));
      const caption=button.locator('.wf-fin-tool-label');
      assert.ok(await caption.isVisible(),key+' caption');
      assert.match(await caption.innerText(),/[ء-ي]/);
      assert.ok(await caption.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=11&&el.scrollWidth<=el.clientWidth+1));
      assert.ok(await button.locator('svg[aria-hidden=true]').isVisible(),key+' icon');
    }
    for(const button of [selected,desk.locator('[data-pay-batch=all]'),row.locator('[data-pay-action=slip]'),row.locator('[data-pay-action=pay]')]){
      await target(button,width);
      assert.ok(await button.locator('svg[aria-hidden=true]').isVisible(),String(button));
    }
    for(const wage of ['due','paid','none']){
      const label=rows.locator('td[data-wage-state='+wage+'] > .wf-fin-wage-label').first();
      assert.match(await label.innerText(),/[ء-ي]/);
      assert.ok(await label.locator('svg[aria-hidden=true]').isVisible());
    }
    await target(check,width);
    await center(row);
    await shot('unchecked');
    await check.focus();
    await page.keyboard.press('Space');
    await state(true);
    assert.notEqual(await style(),clear,'selected card needs a distinct surface');
    assert.ok(await check.evaluate(el=>{
      const css=getComputedStyle(el);
      return document.activeElement===el&&el.matches(':focus-visible')&&css.outlineStyle!=='none'&&parseFloat(css.outlineWidth)>=2;
    }),'Space preserves visible keyboard focus');
    await center(row);
    await shot('checked');
    await page.keyboard.press('Space');
    await state(false);
    assert.ok(await check.evaluate(el=>document.activeElement===el));
    await check.tap();
    await state(true);
    await tool('hideAmounts').tap();
    await tool('showAmounts').waitFor();
    assert.equal(await check.isChecked(),true);
    assert.ok(await mark.isVisible());
    assert.equal(await desk.locator('.wf-fin-checked bdi').count(),0);
    await tool('showAmounts').tap();
    await state(true);
    assert.equal(await rows.locator('input:checked').count(),1);
    assert.ok(await row.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));
    await check.tap();
    await state(false);
    assert.equal(await page.evaluate(()=>writes.length),0);
  }
  assert.deepEqual(errors,[]);
});

for(const engine of [chromium,webkit])test(engine.name()+' salary advance from a card uses the employee cycle and one matching cashbox',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,isMobile:true,
    locale:'ar',timezoneId:'Europe/Istanbul',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const ids=await loadPayroll(page,{advanceFixture:true});
  const rows=page.locator('#page-payroll .wf-fin-body tbody tr:visible');
  const advance=name=>rows.filter({hasText:name}).locator('[data-pay-action=advance]');
  const dialog=page.locator('.wf-fin-dialog:visible');
  const preview=dialog.locator('[data-advance-preview]');
  const field=name=>dialog.locator('[name='+name+']');
  const amount=field('amount'),day=field('day'),box=field('box'),submit=dialog.locator('[type=submit]');
  const capture=async label=>{
    if(process.env.WOW_PAYROLL_SHOTS)await page.screenshot({animations:'disabled',
      path:path.join(process.env.WOW_PAYROLL_SHOTS,engine.name()+'-advance-'+label+'.png')});
  };
  async function open(name,currency){
    const button=advance(name);
    await button.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const bounds=await button.boundingBox();
    assert.ok(bounds&&bounds.width>=44&&bounds.height>=44&&bounds.x>=-1&&bounds.x+bounds.width<=page.viewportSize().width+1);
    assert.ok(await button.locator('svg[aria-hidden=true]').isVisible());
    await button.tap();
    await page.locator('[data-pay-advance]:visible').waitFor();
    assert.match(await dialog.innerText(),new RegExp(name));
    assert.equal(await dialog.locator('select[name=employee]:enabled').count(),0);
    assert.equal(await day.inputValue(),'2027-01-05');
    assert.equal(await day.getAttribute('min'),'2026-12-10');
    assert.ok(await day.getAttribute('max')<='2027-01-09'&&await day.getAttribute('max')>='2027-01-05');
    assert.equal(await amount.getAttribute('inputmode'),'decimal');
    assert.deepEqual(await box.locator('option:enabled').evaluateAll(opts=>opts.map(o=>o.value).filter(Boolean)),['main:'+currency]);
    await box.selectOption('main:'+currency);
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&getComputedStyle(el).direction==='rtl'));
  }
  async function cancel(){
    await dialog.locator('header button').tap();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>writes.length),0);
  }
  for(const name of ['نور عادل','زيد منصور','نور إياد','نور محمد']){
    const button=advance(name);
    assert.ok(!await button.isVisible()||await button.isDisabled(),name+' has a locked or ineligible cycle');
  }
  await page.evaluate(()=>document.documentElement.dataset.theme='dark');
  await open('نور سعد','TRY');
  await amount.fill('10.25');
  assert.match(await preview.innerText(),/29[.,]5/);
  assert.match(await preview.innerText(),/TRY/);
  await capture('320-dark-try');
  await cancel();
  await payrollTool(page,'hideAmounts').tap();
  await open('نور علي','USD');
  await amount.fill('12.15');
  assert.match(await preview.innerText(),/•{4}/);
  assert.doesNotMatch(await dialog.innerText(),/100[.,]25|88[.,]1|7[.,]5|19[.,]65|5000|5,000/);
  await capture('320-dark-masked');
  await cancel();
  await payrollTool(page,'showAmounts').tap();
  await page.setViewportSize({width:360,height:740});
  await page.evaluate(()=>document.documentElement.dataset.theme='light');
  await open('نور علي','USD');
  await amount.fill('120.00');
  assert.match(await preview.innerText(),/19[.,]75/);
  await capture('360-light-deficit');
  await amount.fill('١٢٫١٥');
  assert.equal(await amount.inputValue(),'12.15');
  await field('note').fill('سلفة الورشة');
  const text=await preview.innerText();
  assert.match(text,/7[.,]5/);
  assert.match(text,/88[.,]1/);
  assert.match(text,/USD/);
  assert.doesNotMatch(text,/TRY/);
  await capture('360-light-usd');
  await submit.tap();
  await page.waitForFunction(()=>typeof window.releaseAdvance==='function');
  assert.ok(await submit.isDisabled());
  await submit.evaluate(el=>{el.click();el.form.requestSubmit();});
  assert.equal(await page.evaluate(()=>writes.length),1,'second submission is ignored while saving');
  await page.evaluate(()=>window.releaseAdvance());
  await dialog.waitFor({state:'hidden'});
  const writes=await page.evaluate(()=>window.writes);
  assert.deepEqual(writes.map(w=>w.action),['payroll.attendance']);
  const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
  assert.doesNotThrow(()=>validateFinanceAction(writes[0].action,writes[0].data));
  assert.equal(writes[0].data.rows.length,1);
  const entry=writes[0].data.rows[0];
  assert.deepEqual([entry.employee,entry.kind,entry.day,entry.amount,entry.box,entry.note],
    [ids[0],'advance','2027-01-05','12.15','main:USD','سلفة الورشة']);
  assert.deepEqual(errors,[]);
});

for(const engine of [chromium,webkit])test(engine.name()+' salary holds from a card support fixed amounts, manual day rates and confirmed release',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,isMobile:true,
    locale:'ar',timezoneId:'Europe/Istanbul',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const ids=await loadPayroll(page,{holdFixture:true});
  const rows=page.locator('#page-payroll .wf-fin-body tbody tr:visible');
  const row=name=>rows.filter({hasText:name});
  const button=(name,action)=>row(name).locator('[data-pay-action='+action+']');
  const dialog=page.locator('.wf-fin-dialog:visible');
  const form=dialog.locator('form[data-pay-entry]');
  const field=name=>form.locator('[name='+name+']');
  const preview=form.locator('[data-hold-preview]');
  const confirm=field('confirmed'),submit=form.locator('[type=submit]');
  const valid=()=>form.evaluate(el=>el.checkValidity());
  const capture=async label=>{
    if(process.env.WOW_PAYROLL_SHOTS)await page.screenshot({animations:'disabled',
      path:path.join(process.env.WOW_PAYROLL_SHOTS,engine.name()+'-hold-'+label+'.png')});
  };
  async function open(name,mode='hold'){
    const action=button(name,mode);
    await action.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const size=await action.boundingBox();
    assert.ok(size&&size.width>=44&&size.height>=44&&size.x>=-1&&size.x+size.width<=page.viewportSize().width+1);
    assert.ok(await action.locator('svg[aria-hidden=true]').isVisible());
    await action.tap();
    await form.waitFor();
    assert.equal(await form.getAttribute('data-pay-entry'),mode);
    assert.match(await form.innerText(),new RegExp(name));
    assert.ok(await dialog.locator('header button').evaluate(el=>{
      const range=document.createRange();
      range.selectNodeContents(el);
      const lines=new Set([...range.getClientRects()].filter(r=>r.width>0).map(r=>Math.round(r.top)));
      return lines.size===1&&el.scrollWidth<=el.clientWidth+1;
    }),'Arabic close label fits one line');
    assert.equal(await field('day').inputValue(),'2027-01-05');
    assert.equal(await field('day').getAttribute('max'),'2027-01-05');
    assert.equal(await field('day').getAttribute('min'),mode==='hold'?'2026-12-10':'2027-01-02');
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&getComputedStyle(el).direction==='rtl'));
    if(mode==='hold')assert.equal(await field('box').count(),0);
  }
  async function save(action,employee){
    assert.ok(await valid());
    await submit.evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
    assert.ok(await submit.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.height>=44&&r.y>=0&&r.bottom<=innerHeight+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    const count=await page.evaluate(()=>writes.length);
    await submit.tap();
    await dialog.waitFor({state:'hidden'});
    const posted=await page.evaluate(()=>window.writes);
    assert.equal(posted.length,count+1);
    const last=posted.at(-1);
    assert.equal(last.action,action);
    assert.equal(last.data.employee,employee);
    const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
    return validateFinanceAction(last.action,last.data);
  }
  await page.evaluate(()=>document.documentElement.dataset.theme='dark');
  const former='زيد منصور';
  assert.equal(await button(former,'hold').count(),0);
  assert.equal(await button(former,'advance').count(),0);
  assert.equal(await button('نور إياد','hold').count(),0);
  assert.equal(await button('نور علي','releaseHold').count(),0);
  assert.match(await row(former).innerText(),/47[.,]9/);
  await payrollTool(page,'hideAmounts').tap();
  assert.equal(await button(former,'releaseHold').count(),0);
  assert.doesNotMatch(await row(former).innerText(),/47[.,]9/);
  await open('نور علي');
  await field('amount').fill('12.25');
  assert.match(await preview.innerText(),/•{4}/);
  assert.doesNotMatch(await dialog.innerText(),/100[.,]25|88[.,]00/);
  await dialog.locator('header button').tap();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>writes.length),0);
  await payrollTool(page,'showAmounts').tap();
  await row('نور علي').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await capture('320-dark-card');
  await open('نور علي');
  assert.ok(await field('days').isDisabled()&&await field('dailyRate').isDisabled());
  await field('amount').fill('100.26');
  assert.equal(await valid(),false);
  await submit.tap();
  assert.equal(await page.evaluate(()=>writes.length),0);
  assert.ok(await form.locator('[data-hold-preview][data-warning]').isVisible());
  await field('amount').fill('١٢٫٥٠');
  assert.match(await preview.innerText(),/87[.,]75/);
  await capture('320-dark-amount');
  const fixed=await save('payroll.hold',ids[0]);
  assert.deepEqual([fixed.period,fixed.cycleDay,fixed.amount,fixed.expected,fixed.currency],['2026-12',10,'12.50','100.25','USD']);
  assert.equal('days' in fixed||'dailyRate' in fixed||'box' in fixed,false);
  await page.setViewportSize({width:360,height:740});
  await page.evaluate(()=>document.documentElement.dataset.theme='light');
  await open('نور سعد');
  await field('amount').fill('7.25');
  await field('heldMode').selectOption('heldDays');
  assert.ok(await field('amount').isDisabled());
  assert.equal(await field('dailyRate').inputValue(),'');
  await field('days').fill('31.01');
  await field('dailyRate').fill('0.75');
  assert.equal(await valid(),false);
  await field('days').fill('١٫٢٥');
  await field('dailyRate').fill('12,1500');
  assert.match(await preview.innerText(),/15[.,]19/);
  assert.match(await preview.innerText(),/24[.,]56/);
  assert.match(await preview.innerText(),/TRY/);
  await capture('360-light-days');
  await submit.evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
  await capture('360-light-days-total');
  const days=await save('payroll.hold',ids[1]);
  assert.deepEqual([days.days,days.dailyRate,days.amount,days.expected,days.currency],['1.25','12.1500','15.19','39.75','TRY']);
  await button(former,'releaseHold').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await capture('360-light-card');
  await open(former,'releaseHold');
  assert.equal(await field('amount').count(),0);
  assert.match(await form.locator('[data-release-preview]').innerText(),/47[.,]9/);
  assert.deepEqual(await field('box').locator('option:enabled').evaluateAll(opts=>opts.map(o=>o.value).filter(Boolean)),['main:USD']);
  assert.equal(await field('reason').inputValue(),'');
  const consentLabel=await confirm.locator('xpath=..').innerText();
  assert.match(consentLabel,/زيد منصور/);
  assert.match(consentLabel,/47[.,]9/);
  assert.match(consentLabel,/USD/);
  assert.equal(await confirm.isChecked(),false);
  assert.equal(await valid(),false);
  await field('reason').selectOption('resigned');
  assert.equal(await valid(),false);
  await submit.tap();
  assert.equal(await page.evaluate(()=>writes.length),2);
  await confirm.tap();
  assert.ok(await valid());
  await field('reason').selectOption('terminated');
  assert.equal(await confirm.isChecked(),false);
  await confirm.tap();
  await field('day').fill('2027-01-04');
  assert.equal(await confirm.isChecked(),false);
  await field('note').fill('تسوية نهائية');
  assert.equal(await valid(),false);
  await confirm.tap();
  await submit.evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
  await capture('360-light-release');
  const paid=await save('payroll.releaseHold',ids[4]);
  assert.deepEqual([paid.expected,paid.heldVersion,paid.box,paid.reason,paid.confirmed,paid.day,paid.note],
    ['47.90','00000000-0000-4000-8000-000000000099','main:USD','terminated',true,'2027-01-04','تسوية نهائية']);
  assert.deepEqual(await page.evaluate(()=>writes.map(w=>w.action)),['payroll.hold','payroll.hold','payroll.releaseHold']);
  assert.deepEqual(errors,[]);
});

for(const engine of [chromium,webkit])test(engine.name()+' employee profile keeps payroll context and private photo edits',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,locale:'ar',
    timezoneId:'Europe/Istanbul',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const [id]=await loadPayroll(page);
  const link=page.locator('.wf-fin-body .wf-staff-link').filter({hasText:'نور علي'});
  const hero=page.locator('.wf-staff-page');
  const editor=page.locator('.wf-staff-photo-editor');
  const controls=editor.locator('button');
  const edit=hero.locator(':scope > button:not(.wf-staff-link)').last();
  const face=editor.locator('.wf-staff-face img');
  const submit=page.locator('.wf-fin-dialog [type=submit]');
  const remove=controls.filter({hasText:'حذف الصورة'});
  const undo=controls.filter({hasText:'إلغاء التغيير'});
  const search=page.locator('.wf-fin-pay-search input[type="search"]');
  await search.fill('نور');
  await page.locator('[data-due-only]').tap();
  await link.tap();
  await hero.waitFor();
  assert.equal(await hero.locator('h2').textContent(),'نور علي');
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await page.evaluate(()=>reads.filter(r=>r.tab==='slips').at(-1).employee),id);
  const tabs=hero.locator('nav button');
  await tabs.nth(1).tap();
  await page.locator('.wf-fin-day').first().waitFor();
  assert.equal(await page.locator('.wf-fin-day').first().getAttribute('title'),'2026-12-10');
  assert.equal(await page.evaluate(()=>reads.filter(r=>r.tab==='attendance').at(-1).employee),id);
  await tabs.first().tap();
  await page.locator('.wf-fin-body tbody tr').first().waitFor();
  assert.equal(await page.locator('.wf-fin-body tbody tr').count(),1);
  await edit.tap();
  await editor.waitFor();
  // No camera permissions or real hardware. Exercise denial in both engines
  // and an actual video-to-JPEG capture from a synthetic Chromium canvas.
  await page.evaluate(()=>{
    window.cameraCalls=[];
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
      async getUserMedia(options){
        cameraCalls.push(options);
        if(!window.fakeCamera)throw new DOMException('Blocked','NotAllowedError');
        const canvas=document.createElement('canvas');
        canvas.width=320;canvas.height=240;
        const ctx=canvas.getContext('2d');
        const stream=canvas.captureStream(15);
        window.cameraTrack=stream.getVideoTracks()[0];
        const tick=()=>{
          if(stream.getVideoTracks()[0].readyState!=='live')return;
          ctx.fillStyle='#0f5967';ctx.fillRect(0,0,320,240);
          requestAnimationFrame(tick);
        };
        tick();
        return stream;
      }
    }});
  });
  const camera=controls.filter({hasText:'تصوير'});
  const capture=controls.filter({hasText:'التقاط صورة'});
  await camera.tap();
  await editor.locator('output').waitFor();
  assert.match(await editor.locator('output').innerText(),/الكاميرا/);
  const permission=await page.evaluate(()=>cameraCalls[0]);
  assert.equal(permission.audio,false);
  assert.equal(permission.video.facingMode.ideal,'environment');
  if(engine===chromium){
    await page.evaluate(()=>window.fakeCamera=true);
    await camera.tap();
    await editor.locator('video').waitFor();
    if(process.env.WOW_PAYROLL_SHOTS)await page.screenshot({
      path:path.join(process.env.WOW_PAYROLL_SHOTS,'chromium-employee-camera.png')
    });
    await capture.tap();
    await face.waitFor();
    assert.equal(await face.evaluate(async img=>{await img.decode();return img.naturalWidth;}),320);
    assert.equal(await page.evaluate(()=>cameraTrack.readyState),'ended');
    await undo.tap();
    await camera.tap();
    await editor.locator('video').waitFor();
    await editor.locator('video + div button').last().tap();
    assert.equal(await page.evaluate(()=>cameraTrack.readyState),'ended');
    assert.equal(await face.count(),0);
  }
  const data=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=96;canvas.height=72;
    const c=canvas.getContext('2d');c.fillStyle='#037a91';c.fillRect(0,0,96,72);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const select=async()=>{
    const [chooser]=await Promise.all([
      page.waitForEvent('filechooser'),controls.filter({hasText:'المعرض'}).tap()
    ]);
    assert.equal(await chooser.element().getAttribute('name'),'avatar');
    assert.equal(chooser.isMultiple(),false);
    await chooser.setFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
    await face.waitFor();
    assert.equal(await face.evaluate(async img=>{await img.decode();return img.naturalWidth;}),96);
  };
  await select();
  await remove.tap();
  assert.equal(await face.count(),0);
  await undo.tap();
  assert.equal(await face.count(),0,'undo restores the original empty avatar');
  assert.equal(await page.evaluate(()=>writes.length),0);
  await select();
  if(process.env.WOW_PAYROLL_SHOTS)await page.screenshot({
    path:path.join(process.env.WOW_PAYROLL_SHOTS,engine.name()+'-employee-preview.png')
  });
  await page.evaluate(()=>window.denied='payroll.edit');
  await submit.tap();
  assert.equal(await page.evaluate(()=>writes.length),0,'revoked permission prevents even the upload');
  await page.evaluate(()=>window.denied='');
  await submit.tap();
  await editor.waitFor({state:'hidden'});
  const writes=await page.evaluate(()=>window.writes);
  assert.deepEqual(writes.map(w=>w.action),['finance.attach','payroll.employee']);
  assert.equal(writes[0].data.scope,'payroll');
  assert.equal(writes[0].data.file.mime,'image/png');
  assert.equal(writes[1].data.profile.avatar,writes[0].data.commandId);
  assert.equal(writes[1].data.id,id);
  const {validateFinanceAction}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
  for(const w of writes)assert.doesNotThrow(()=>validateFinanceAction(w.action,w.data));
  await hero.locator('.wf-staff-face img').waitFor();
  const reads=await page.evaluate(()=>photoReads);
  assert.ok(reads.length&&reads.every(r=>r.scope==='payroll'&&r.id===writes[0].data.commandId));
  await edit.tap();
  await remove.tap();
  assert.equal(await face.count(),0);
  await undo.tap();
  await face.waitFor();
  await remove.tap();
  await submit.tap();
  await editor.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.writes.at(-1).data.profile.avatar),null);
  assert.equal(await page.evaluate(()=>window.writes.length),3);
  await hero.locator(':scope > button').first().tap();
  await hero.waitFor({state:'hidden'});
  assert.equal(await search.inputValue(),'نور');
  assert.equal(await page.locator('[data-due-only]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.wf-fin-body tbody tr').count(),3);
  assert.deepEqual(errors,[]);
});
