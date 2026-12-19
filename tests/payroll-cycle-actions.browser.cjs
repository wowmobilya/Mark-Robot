'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');

async function loadPayroll(page){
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
  return page.evaluate(async()=>{
    const employees=[
      ['نور علي','USD','125.75','25.50','100.25'],
      ['نور سعد','TRY','650','610.25','39.75'],
      ['نور أحمد','USD','99.99','99.99','0'],
      ['نور عادل','TRY','812','0','812',{eligible:false}],
      ['زيد منصور','USD','333.33','0','333.33'],
      ['نور إياد','TRY','62','62','0',{paid:true}],
      ['نور محمد','USD','4.75','0','4.75'],
    ];
    const boxes=['USD','TRY'].map(currency=>({id:'main:'+currency,currency,system:true,balance:'5000'}));
    const resources=employees.map(([name,currency],i)=>({
      id:'00000000-0000-4000-8000-00000000000'+(i+1),kind:'employee',name,currency,
      box:'main:'+currency,model:'monthly',rate:'50',cycleDay:10,status:'active'
    }));
    const slips=({employee,period})=>{
      const {from,to}=WFFinanceCore.payCycle(period,10);
      return employees.map(([name,currency,net,paidAmount,remaining,extra],i)=>({
        employee:resources[i].id,name,currency,period,cycleDay:10,cycleFrom:from,cycleTo:to,
        model:'monthly',eligible:true,paid:false,base:net,additions:'0',advances:'0',
        deductions:'0',net,paidAmount,remaining,breakdown:{},...extra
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
  });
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
    await act(page.locator('[data-pay-tool="hideAmounts"]'));
    assert.doesNotMatch(await page.locator('.wf-fin-checked').innerText(),/USD|TRY|100\.25|39\.75/);
    assert.equal(await page.locator('.wf-fin-summary strong').count(),0);
    assert.doesNotMatch(await page.locator('.wf-fin-body').innerText(),/100\.25|39\.75/);
    await act(page.locator('[data-pay-tool="showAmounts"]'));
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
