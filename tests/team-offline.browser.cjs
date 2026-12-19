'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const base=path.resolve(process.env.TEAM_LEDGER_ASSETS||path.join(__dirname,'..'));

// Exercise the ledger through the same offline request/subscribe contract as
// production. Persistence, upload order and server replay are tested separately.
async function mount(browser,{owner=false,lang='ar',width=320}={}){
  const page=await browser.newPage({viewport:{width,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce',
    timezoneId:'Europe/Istanbul',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.route('**/*',r=>r.request().url()==='https://team.invalid/'?r.fulfill({contentType:'text/html',body:
    '<html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" data-theme="'+(owner?'dark':'light')+'">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui">'+
    '<main id="mainContent"><section class="page active"></section></main></body></html>'}):r.abort());
  await page.goto('https://team.invalid/');
  await page.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
  for(const name of ['ui-identity.css','modules/finance/team-ledger.css'])await page.addStyleTag({path:path.join(base,name)});
  for(const name of ['core','team-ledger'])await page.addScriptTag({path:path.join(base,'modules/finance/'+name+'.js')});
  await page.context().setOffline(true);
  await page.evaluate(({lang,owner})=>{
    const uid=()=>crypto.randomUUID();
    const member=name=>({id:uid(),name,active:true,model:'daily',rate:'20.11',openingModel:'daily',openingRate:'20.11',
      earned:'0.00',paid:'0.00',balance:'0.00'});
    const data={leaderId:uid(),leaderName:'عمر',period:'2026-12',currency:'TRY',version:uid(),scopeVersion:uid(),
      production:'8000.00',readOnly:owner,members:[member('مها'),member('زياد')],items:[]};
    const f=window.f={active:true,data,jobs:[],requests:[],listeners:new Set(),discarded:[],fault:null};
    f.notify=()=>{for(const fn of f.listeners)fn();};
    const offline={
      subscribe(fn){f.listeners.add(fn);return ()=>f.listeners.delete(fn);},
      async request(action,command,opts){
        opts.assertAuthorized();f.requests.push({action,command});
        if(action==='workerPiecework.team'){
          if(command.period!==data.period)throw Object.assign(Error(),{code:'OFFLINE_MISSING'});
          if(owner?command.leaderId!==data.leaderId:'leaderId' in command)throw Error('wrong leader');
          return {...data,items:data.items.filter(i=>i.employeeId===command.employeeId),
            _offline:{cached:!navigator.onLine,partial:!!f.partial,pending:f.jobs,productionPending:f.production}};
        }
        if(owner||action!=='workerPiecework.teamRecord'||!opts.teamPreview)throw Error('unexpected write');
        if(f.fault)throw Object.assign(Error(),{code:f.fault});
        f.jobs.push({command,preview:opts.teamPreview,state:'pending'});f.notify();
        return {id:command.commandId,queued:true};
      },
      async discard(id){
        const row=f.jobs.findIndex(j=>j.command.commandId===id&&j.state==='review');
        if(row<0)throw Error('unexpected discard');
        f.jobs.splice(row,1);f.discarded.push(id);f.notify();return true;
      },
      async flush(){f.flushes=(f.flushes||0)+1;}
    };
    const options={lang,readOnly:owner,isCurrent:()=>f.active,offline,leaderId:data.leaderId,
      request(){throw Error('bypassed local store');}};
    f.open=()=>WFTeamLedger.open(options);f.open();
  },{owner,lang});
  const box=page.locator('#wfTeamLedger'),rows=box.locator('li'),members=box.locator('.tl-member'),form=box.locator('form');
  await members.first().waitFor();
  const submit=form.locator('[type=submit]'),field=name=>form.locator('[name='+name+']');
  return {page,box,rows,members,form,submit,field,errors,back:box.locator('.tl-back'),
    action:name=>box.locator('[data-action='+name+']'),remaining:box.locator('.tl-card [data-value=remaining] bdi')};
}
async function layout(box){
  assert.deepEqual(await box.evaluate(el=>[el,...el.querySelectorAll('button,input,section,.tl-line,.tl-body,.tl-status,.tl-identity,.tl-metric,.tl-balance,li')]
    .filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1).map(n=>[n.className,n.scrollWidth,n.clientWidth])),[]);
}

for(const engine of [chromium,webkit])test(engine.name()+' offline team ledger',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  await t.test('local statement, duplicate prevention, full settlement, backdated pricing and reversal',async()=>{
    const {page,box,rows,members,form,submit,field,errors,back,action,remaining}=await mount(browser);
    await members.first().tap();
    await action('rate').tap();await form.locator('[data-model=piece]').tap();await field('rate').fill('١٢٫٣٥');
    await submit.evaluate(b=>{b.click();b.click();});await rows.first().waitFor();
    assert.equal(await page.evaluate(()=>f.jobs.length),1);
    assert.equal(await box.locator('.tl-status').getAttribute('data-state'),'localSave');
    await action('earn').tap();await field('quantity').fill('٣');
    await submit.tap();await rows.nth(1).waitFor();
    assert.equal(await remaining.textContent(),'37.05 TRY');
    await action('payment').tap();await field('amount').fill('10.25');await submit.tap();await rows.nth(2).waitFor();
    assert.equal(await remaining.textContent(),'26.8 TRY');
    await action('advance').tap();await field('amount').fill('0.01');await submit.tap();await rows.nth(3).waitFor();
    assert.equal(await remaining.textContent(),'26.79 TRY');
    await rows.first().locator('.tl-void').tap();await submit.tap();await rows.nth(4).waitFor();
    assert.equal(await remaining.textContent(),'26.8 TRY');
    await action('rate').tap();await field('day').fill('2026-12-12');await form.locator('[data-model=daily]').tap();
    await field('rate').fill('1.99');await submit.tap();await rows.nth(5).waitFor();
    await action('earn').tap();await field('quantity').fill('1');assert.equal(await form.locator('output').textContent(),'12.35 TRY');
    await field('day').fill('2026-12-15');assert.equal(await form.locator('output').textContent(),'1.99 TRY');
    await submit.tap();await rows.nth(6).waitFor();
    await action('earn').tap();await field('day').fill('2026-12-15');assert(await submit.isDisabled());await back.tap();
    await action('payment').tap();await form.locator('.tl-settle').tap();assert.equal(await field('amount').inputValue(),'28.79');
    await submit.tap();await rows.nth(7).waitFor();assert.equal(await remaining.textContent(),'0 TRY');
    await layout(box);await back.tap();await members.first().waitFor();await layout(box);
    await page.evaluate(()=>{
      const command={commandId:crypto.randomUUID(),day:'2026-12-11',quantity:3};
      const preview={rate:'100.11',currency:'TRY',teamLeaderId:f.data.leaderId};
      f.production=[{command,preview},{command,preview}];
      WFTeamLedger.close();f.open();
    });await members.first().waitFor();
    assert.equal(await box.locator('.tl-summary .tl-projection bdi').textContent(),'300.33 TRY');
    assert.match(await members.first().textContent(),/12\.35 TRY/);
    assert.equal(await box.locator('[data-value=netWages] bdi').textContent(),'7,960.96 TRY');
    assert.equal(await box.locator('[data-value=netPayments] bdi').textContent(),'7,960.96 TRY');
    await members.nth(1).tap();await box.locator('.tl-detail').waitFor();
    assert.equal(await rows.count(),0);assert.equal(await remaining.textContent(),'0 TRY');
    const jobs=await page.evaluate(()=>f.jobs);
    assert.equal(jobs.length,8);assert.equal(new Set(jobs.map(x=>x.command.commandId)).size,8);
    assert.equal(jobs[1].preview.row.amount,'37.05');assert.equal(jobs[4].preview.targetKind,'advance');
    assert.equal(jobs[1].preview.member.lastCommandId,jobs[0].command.commandId);
    assert.equal(jobs[4].command.targetId,jobs[3].command.commandId);assert.equal(jobs[6].preview.row.rate,'1.99');
    assert.equal(await page.evaluate(()=>f.data.members[0].paid),'0.00');
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('connection changes and quota errors keep drafts, review is excluded and removal needs confirmation',async()=>{
    const {page,box,members,rows,action,submit,field,errors,remaining}=await mount(browser,{width:360,lang:'en'});
    await box.locator('.tl-prev').tap();await box.locator('[data-state=missing]').waitFor();
    await box.locator('.tl-next').tap();await members.first().tap();await action('payment').tap();
    await field('amount').fill('25.70');
    await page.context().setOffline(false);await page.evaluate(()=>{f.notify();f.fault='OFFLINE_STORAGE';});
    await submit.tap();await box.locator('[data-state=noStorage]').waitFor();assert.equal(await field('amount').inputValue(),'25.70');
    await page.evaluate(()=>f.fault=null);await page.context().setOffline(true);
    await submit.tap();await rows.first().waitFor();assert.equal(await remaining.textContent(),'25.7 TRY');
    await page.evaluate(()=>{f.jobs[0].state='review';f.notify();});
    await box.locator('.tl-reviewCard').waitFor();assert.equal(await remaining.textContent(),'0 TRY');
    assert.equal(await rows.count(),0);await layout(box);
    await box.locator('.tl-discard').tap();assert.deepEqual(await page.evaluate(()=>f.discarded),[]);
    await box.locator('.tl-reviewCard .tl-cancel').tap();await box.locator('.tl-discard').tap();await box.locator('.tl-danger').tap();
    await box.locator('.tl-reviewPanel').waitFor({state:'detached'});assert.equal(await page.evaluate(()=>f.discarded.length),1);
    await page.evaluate(()=>{f.partial=true;f.notify();});await box.locator('.tl-statement .tl-empty').filter({hasText:'Incomplete history'}).waitFor();
    assert.ok(await action('earn').isDisabled());assert.ok(await action('advance').isEnabled());
    await page.evaluate(()=>{f.active=false;dispatchEvent(new Event('wf-cloud-session-change'));});
    assert.equal(await box.count(),0);assert.equal(await page.evaluate(()=>f.listeners.size),0);
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('idempotent projection, duplicate receipt, no partial review, keyboard focus during reconnect',async()=>{
    const {page,box,rows,members,errors,action,submit,field,back,remaining}=await mount(browser,{width:390,lang:'en'});
    await members.first().tap();await action('payment').tap();await field('amount').fill('54.32');await submit.tap();
    await rows.first().waitFor();
    await page.evaluate(()=>{f.jobs.push(structuredClone(f.jobs[0]));f.notify();});
    await box.locator('[data-state=cached]').waitFor();
    assert.equal(await rows.count(),1);assert.equal(await remaining.textContent(),'54.32 TRY');
    await action('advance').tap();await field('amount').fill('2.99');
    await page.evaluate(()=>{
      const {row}=f.jobs[0].preview;
      f.data.items=[row];f.data.version=crypto.randomUUID();
      Object.assign(f.data.members[0],{paid:row.amount,balance:'-'+row.amount});
      f.notify();
    });
    await page.context().setOffline(false);
    await page.waitForFunction(()=>navigator.onLine);
    assert.equal(await field('amount').inputValue(),'2.99');assert(await field('amount').evaluate(n=>document.activeElement===n));
    await back.tap();await rows.first().waitFor();assert.equal(await rows.count(),1);
    assert.equal(await rows.locator('.tl-tag').count(),0);
    assert.equal(await remaining.textContent(),'54.32 TRY');assert.equal(await box.locator('.tl-sync').count(),0);
    await page.evaluate(()=>{f.jobs=[];f.notify();WFTeamLedger.close();});
    assert.equal(await page.evaluate(()=>f.listeners.size),0);assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('owner only sees the cached statement even if a queue is supplied',async()=>{
    const {page,box,members,errors}=await mount(browser,{owner:true,width:860});
    await page.evaluate(()=>{
      const id=crypto.randomUUID(),member=f.data.members[0],command={commandId:id,period:f.data.period,employeeId:member.id};
      const row={id,kind:'payment',day:'2026-12-03',employeeId:member.id,amount:'5.00'};
      f.jobs.push({command,state:'pending',preview:{row,member,currency:f.data.currency,leaderId:f.data.leaderId,scopeVersion:f.data.scopeVersion}});
    });
    await members.first().tap();await box.locator('.tl-detail').waitFor();await layout(box);
    assert.equal(await box.locator('[data-action],.tl-void,.tl-sync,form').count(),0);
    assert.equal(await box.locator('.tl-card [data-value=remaining] bdi').textContent(),'0 TRY');
    assert.equal(await page.evaluate(()=>f.requests.filter(r=>r.action!=='workerPiecework.team').length),0);
    assert.deepEqual(errors,[]);await page.close();
  });
});
