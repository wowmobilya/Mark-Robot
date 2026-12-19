'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const fs=require('node:fs/promises');
const base=path.resolve(process.env.TEAM_LEDGER_ASSETS||path.join(__dirname,'..'));
const dir=process.env.TEAM_LEDGER_SCREENSHOTS_DIR;
async function snap(page,name){
  if(!dir)return;
  await fs.mkdir(dir,{recursive:true});
  await page.screenshot({path:path.join(dir,name+'.png')});
}
async function layout(box){
  const overflow=await box.evaluate(el=>[el,...el.querySelectorAll('button,input,section,.tl-line,.tl-body,.tl-identity,.tl-metric,.tl-balance,h2,header,li')]
    .filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1).map(n=>[n.className,n.scrollWidth,n.clientWidth]));
  assert.deepEqual(overflow,[]);
}
async function mount(browser,{owner=false,lang='ar',width=320,worker=false,dark=false}={}){
  const page=await browser.newPage({viewport:{width,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce',
    timezoneId:'Europe/Istanbul',serviceWorkers:'block'});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin==='https://ledger.invalid'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:
      '<html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" data-theme="'+(dark?'dark':'light')+'" data-wf-account-state="ready" '+
      (worker?'data-wf-chat-app="true" data-wow-chat-tone="forest"':'data-mark-app="accounting"')+'>'+
      '<meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<body style="font-family:system-ui"><main id="mainContent"><section class="page active"><button id="entry">Team</button></section></main></body></html>'});
    errors.push('external request');return route.abort();
  });
  await page.goto('https://ledger.invalid/');
  await page.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
  for(const name of ['ui-identity.css','modules/chat/styles.css','modules/finance/piecework-worker.css','modules/finance/team-ledger.css'])
    await page.addStyleTag({path:path.join(base,name)});
  for(const name of ['core','team-ledger','piecework-worker'])await page.addScriptTag({path:path.join(base,'modules/finance/'+name+'.js')});
  await page.evaluate(async ({owner,lang,worker})=>{
    const uid=()=>crypto.randomUUID();
    const make=(name,active=true)=>({id:uid(),name,active,model:null,rate:null,openingModel:null,openingRate:null,earned:'0',paid:'0',balance:'0'});
    const a=make('مُحَمَّد جميل'),b=make('ريم <b>تجربة</b>'),c=make('M'.repeat(100),false);
    const f=window.f={a,b,c,active:true,events:[],queries:[],writes:[],commands:new Set(),stop:new AbortController(),
      data:{leaderId:uid(),leaderName:'معتز ح',period:'2026-12',currency:'TRY',readOnly:owner,version:uid(),
        production:'10000.00',members:[a,b,c],items:[]}};
    const options={readOnly:owner,lang,origin:document.querySelector('#entry'),isCurrent:()=>f.active,signal:f.stop.signal,sessionScope:{},
      ...(owner?{leaderId:f.data.leaderId}:{}),
      async request(action,params,opts){
        if(!opts.authenticated||!opts.signal)throw Error('invalid request');
        opts.assertAuthorized();
        if(worker&&params.app!=='chat')throw Error('incorrect app');
        f.events.push(action);
        if(action==='workerPiecework.summary')return {enabled:true,selfPiecework:'paint',version:f.data.version,rate:'1.00',currency:'TRY',
          items:[],productsAvailable:false,productRequired:false,fields:{model:'auto',photo:true,materials:'hidden',note:'optional',extra:[]},
          ...(f.revoked?{}:{teamLeaderId:f.data.leaderId,teamSize:4})};
        if(action==='workerPiecework.team'){
          f.queries.push(params);
          if(owner?params.leaderId!==f.data.leaderId:'leaderId' in params)throw Error('invalid leader');
          const answer=structuredClone({...f.data,period:params.period,
            items:f.data.items.filter(i=>i.day.startsWith(params.period)&&i.employeeId===params.employeeId)});
          if(f.slowRead){
            await new Promise(res=>f.resolveRead=res);f.cancelled=opts.signal.aborted;
            try{opts.assertAuthorized();}catch{f.guarded=true;}
          }
          if(f.mode==='read-error')throw Error('offline');
          if(f.mode==='wrong-leader')answer.leaderId=uid();
          return answer;
        }
        if(action!=='workerPiecework.teamRecord'||owner)throw Error('unexpected write');
        f.writes.push(params);
        if(f.mode==='wait'){
          await new Promise(res=>f.resolveWrite=res);f.cancelled=opts.signal.aborted;
          try{opts.assertAuthorized();}catch{f.guarded=true;}
        }
        if(f.commands.has(params.commandId))return {id:params.commandId};
        if(f.mode==='lost')throw Error('connection lost');
        if(f.mode==='deny')throw Object.assign(Error(),{code:'ACCESS_DENIED'});
        if(f.mode==='conflict'||params.version!==f.data.version)throw Object.assign(Error(),{code:'CONFLICT'});
        const {employeeId,kind,commandId,day,model,rate,amount,quantity,targetId,note}=params;
        const m=f.data.members.find(m=>m.id===employeeId);
        if(!m.active)throw Error('inactive');
        if(kind==='rate')Object.assign(m,{model,rate});
        const value=kind==='earn'?String(Number(m.rate)*quantity):amount||'0.00';
        const item={id:commandId,employeeId,kind,model:kind==='earn'?m.model:model,rate:kind==='earn'?m.rate:rate,
          amount:value,quantity,day,note,voided:false};
        if(kind==='void'){
          const target=f.data.items.find(r=>r.id===targetId);target.voided=true;
          item.amount=target.amount;item.targetId=targetId;
        }
        f.data.items.unshift(item);f.commands.add(commandId);f.data.version=uid();
        const rows=f.data.items.filter(r=>r.employeeId===m.id&&!r.voided);
        const sum=kinds=>String(rows.filter(r=>kinds.includes(r.kind)).reduce((total,row)=>total+Number(row.amount),0));
        m.earned=sum(['earn']);m.paid=sum(['payment','advance']);m.balance=String(Number(m.earned)-Number(m.paid));
        if(f.mode==='committed')throw Error('lost receipt');
        return {id:commandId};
      }};
    f.open=()=>WFTeamLedger.open(options);
    document.querySelector('#entry').onclick=f.open;
    if(worker){
      const client={request:options.request};
      window.WFAccountAccess={appAllowed:()=>true,isRevalidating:()=>false};
      WFPieceworkWorker.connect({session:()=>({client,key:'fixture',workspaceId:'fixture',actor:{role:'staff',status:'active',name:'سعيد'}}),lang:()=>lang,surface:'chat'});
    }else f.open();
  },{owner,lang,worker});
  if(worker){
    await page.waitForFunction(()=>!!WFPieceworkWorker.chatItem());
    await page.evaluate(()=>WFPieceworkWorker.chatItem().onSelect());
    await page.locator('#wfPiecework .tl-entry').tap();
  }
  const box=page.locator('#wfTeamLedger'),members=box.locator('.tl-member');
  await members.first().waitFor();
  const action=name=>box.locator('[data-action='+name+']');
  return {page,box,members,action,errors,form:box.locator('form'),save:box.locator('form [type=submit]'),
    rows:box.locator('li'),status:box.locator('.tl-status'),back:box.locator('.tl-back')};
}
for(const engine of [chromium,webkit])test(engine.name()+' team accounts',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  await t.test('leader production entry, wages, overpayment and cancellation with the original app and period',async()=>{
    const {page,box,form,save,members,action,rows,errors,back}=await mount(browser,{worker:true});
    const name=engine.name()+'-leader';
    assert.equal(await box.evaluate(el=>el.tagName),'SECTION');
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.equal(await box.locator('.tl-guide').textContent(),'');
    await box.locator('.tl-help').tap();assert.match(await box.locator('.tl-guide').textContent(),/صندوق الشركة/);
    await page.keyboard.press('Escape');assert.ok(await box.locator('.tl-guide').isHidden());
    await layout(box);await snap(page,name);
    const search=box.locator('input[type=search]');await search.fill('محمد');
    assert.equal(await members.filter({visible:true}).count(),1);
    await members.first().tap();await action('rate').tap();
    await form.locator('[name=rate]').fill('99999999999.99');assert.ok(await save.isDisabled());
    await form.locator('[name=rate]').fill('٢٠٠٠٫٥٠');
    await form.locator('[name=day]').fill('2026-11-30');assert.ok(await save.isDisabled());
    await form.locator('[name=day]').fill('2026-12-20');assert.ok(await save.isDisabled());
    await form.locator('[name=day]').fill('2026-12-01');
    await save.evaluate(b=>{b.click();b.click();});await rows.waitFor();
    assert.equal(await page.evaluate(()=>f.writes.length),1);
    await action('earn').tap();
    assert.equal(await save.textContent(),'سجّل راتب الشهر');
    await save.tap();await rows.nth(1).waitFor();
    await action('earn').tap();assert.ok(await save.isDisabled());await back.tap();
    await action('payment').tap();await form.locator('[name=amount]').fill('200');
    await save.tap();await rows.nth(2).waitFor();
    await action('advance').tap();await form.locator('[name=amount]').fill('1900.50');
    await save.tap();await rows.nth(3).waitFor();
    assert.match(await box.locator('.tl-card [data-value=remaining]').textContent(),/زيادة المدفوع100 TRY/);
    await box.locator('.tl-body').evaluate(el=>el.scrollTop=0);await layout(box);await snap(page,name+'-detail');
    await rows.first().locator('.tl-void').tap();assert.equal(await save.textContent(),'تأكيد الإلغاء');
    assert.equal(await page.evaluate(()=>f.writes.length),4);
    await form.locator('.tl-cancel').tap();await rows.first().locator('.tl-void').tap();
    await save.tap();await rows.nth(4).waitFor();
    assert.equal(await rows.locator('.tl-tag').count(),1);
    const writes=await page.evaluate(()=>f.writes);
    assert.equal(writes[0].rate,'2000.50');assert.equal(writes[0].model,'monthly');
    assert.equal(writes[1].quantity,1);assert.equal(writes[4].targetId,writes[3].commandId);
    assert.ok(writes.every(w=>w.app==='chat'&&!('leaderId'in w)&&!('cashbox'in w)&&w.period==='2026-12'));
    await page.evaluate(()=>history.back());await search.waitFor();assert.equal(await search.inputValue(),'محمد');
    assert.match(await box.locator('[data-value=netWages]').textContent(),/7,999.5 TRY/);
    assert.match(await box.locator('[data-value=netPayments]').textContent(),/9,800 TRY/);
    await page.keyboard.press('Escape');await box.waitFor({state:'detached'});
    await page.locator('#wfPiecework .tl-entry:focus').waitFor();
    await page.locator('#wfPiecework .tl-entry').tap();await members.first().waitFor();
    await page.evaluate(()=>{f.revoked=true;dispatchEvent(new Event('online'));});
    await page.locator('#wfPiecework .tl-entry').waitFor({state:'detached'});
    await box.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('rate effective dates, monthly and daily uniqueness, quantity, receipt recovery and stale writes',async()=>{
    const {page,box,form,save,members,action,rows,status,errors,back}=await mount(browser,{width:1120,lang:'en'});
    await page.evaluate(()=>Object.assign(f.a,{model:'daily',rate:'15',openingModel:'daily',openingRate:'15'}));
    await members.first().tap();await action('rate').tap();
    await form.locator('[data-model=piece]').tap();await form.locator('[name=rate]').fill('12,35');
    await save.tap();await rows.waitFor();
    await action('earn').tap();
    await form.locator('[name=quantity]').fill('2.25');assert.ok(await save.isDisabled());
    await form.locator('[name=quantity]').fill('٣');assert.equal(await form.locator('output').textContent(),'37.05 TRY');
    await layout(box);await snap(page,engine.name()+'-desktop');
    await page.evaluate(()=>f.mode='lost');await save.tap();await box.locator('[data-state=unknown]').waitFor();
    await page.evaluate(()=>{f.mode='committed';f.data.version=f.writes[1].version;});
    await box.locator('.tl-card .tl-primary').tap();await rows.nth(1).waitFor();
    const commands=await page.evaluate(()=>f.writes);assert.deepEqual(commands[1],commands[2]);assert.equal(commands[2].quantity,3);
    await page.evaluate(()=>f.mode='normal');await action('earn').tap();
    await form.locator('[name=day]').fill('2026-12-10');assert.equal(await save.textContent(),'Post selected day’s pay');
    assert.equal(await form.locator('output').textContent(),'15 TRY');await back.tap();
    await action('rate').tap();await form.locator('[data-model=daily]').tap();await form.locator('[name=rate]').fill('4');
    await save.tap();await rows.nth(2).waitFor();await action('earn').tap();await save.tap();await rows.nth(3).waitFor();
    await action('earn').tap();assert.ok(await save.isDisabled());
    await form.locator('[name=day]').fill('2026-12-11');assert.ok(await save.isEnabled());
    await page.evaluate(()=>f.mode='conflict');await save.tap();await box.locator('[data-state=conflict]').waitFor();
    await action('payment').tap();await form.locator('[name=amount]').fill('12');
    await page.evaluate(()=>f.mode='wait');await save.tap();await page.waitForFunction(()=>!!f.resolveWrite);
    await page.evaluate(()=>{f.active=false;dispatchEvent(new Event('wf-cloud-session-change'));f.resolveWrite();});
    await box.waitFor({state:'detached'});await page.waitForFunction(()=>f.cancelled&&f.guarded);
    assert.equal(await status.count(),0);assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('owner history is read only across months, inactive members, stale response, abort and access checks',async()=>{
    const {page,box,members,errors,back}=await mount(browser,{width:360,owner:true,dark:true});
    await page.evaluate(()=>document.documentElement.style.fontSize='21px');
    await box.locator('.tl-prev').tap();await members.first().waitFor();
    assert.equal(await page.evaluate(()=>f.queries.at(-1).period),'2026-11');
    await box.locator('.tl-next').tap();await members.first().waitFor();assert.ok(await box.locator('.tl-next').isDisabled());
    await layout(box);await snap(page,engine.name()+'-owner');
    assert.equal(await members.locator('b').count(),0);
    await members.first().tap();await box.locator('.tl-detail').waitFor();
    assert.equal(await box.locator('[data-action],.tl-void,form').count(),0);
    await back.tap();await members.last().tap();await box.locator('.tl-detail').waitFor();
    assert.match(await box.locator('.tl-detail .tl-tag').textContent(),/غير نشط/);await layout(box);
    await back.tap();await page.evaluate(()=>f.slowRead=true);await members.first().tap();await page.waitForFunction(()=>!!f.resolveRead);
    await page.evaluate(()=>{f.stop.abort();f.resolveRead();});await page.waitForFunction(()=>f.cancelled&&f.guarded);
    assert.equal(await box.count(),0);assert.equal(await page.evaluate(()=>f.writes.length),0);
    assert.ok(await page.evaluate(()=>f.queries.every(q=>q.leaderId===f.data.leaderId)));
    assert.deepEqual(errors,[]);await page.close();
  });
  for(const lang of ['fr','tr','ru'])await t.test(lang+' inactive, month reload and fail closed',async()=>{
    const {page,box,members,errors}=await mount(browser,{width:320,lang});
    await layout(box);await members.last().tap();await box.locator('.tl-detail').waitFor();
    assert.equal(await box.locator('[data-action],.tl-void,form').count(),0);await layout(box);
    await page.evaluate(()=>f.mode='read-error');await box.locator('.tl-prev').tap();await box.locator('[data-state=failed]').waitFor();
    await page.evaluate(()=>f.mode='wrong-leader');await box.locator('.tl-retry').tap();await box.locator('[data-state=failed]').waitFor();
    assert.equal(await members.count(),0);assert.deepEqual(errors,[]);await page.close();
  });
});

for(const engine of [chromium,webkit])test(engine.name()+' team payment preview and full balance shortcut',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const {page,box,members,action,errors,form,save,rows,back}=await mount(browser,{worker:true});
  await page.evaluate(()=>{
    Object.assign(f.a,{earned:'99.50',paid:'20.11',balance:'79.3900'});
    for(const [kind,amount] of [['payment','20.11'],['earn','99.50']]){
      f.data.items.push({id:crypto.randomUUID(),employeeId:f.a.id,kind,day:'2026-12-10',amount,note:'',voided:false});
    }
  });
  const full=form.locator('.tl-settle'),amount=form.locator('[name=amount]'),preview=form.locator('.tl-projection');
  await members.first().tap();await action('payment').tap();
  assert.equal(await full.textContent(),'كامل المتبقي');assert.ok(await preview.isHidden());
  await amount.fill('١٠٫٠٩');assert.match(await preview.textContent(),/المتبقي بعد الدفعة69.3 TRY/);
  await amount.fill('79.40');assert.match(await preview.textContent(),/سيتجاوز.*0\.01 TRY/);
  assert.ok(await save.isEnabled());await layout(box);
  await amount.fill('79.411');assert.ok(await preview.isHidden());assert.ok(await save.isDisabled());
  await full.tap();assert.equal(await amount.inputValue(),'79.39');
  assert.equal(await preview.textContent(),'المتبقي بعد الدفعة0 TRY');
  assert.equal(await page.evaluate(()=>f.writes.length),0);
  await save.tap();await rows.nth(2).waitFor();
  await action('payment').tap();assert.equal(await full.count(),0);await back.tap();
  await action('advance').tap();assert.equal(await full.count(),0);
  await amount.fill('۰٫۰۱');assert.match(await preview.textContent(),/سيتجاوز.*0\.01 TRY/);
  await amount.fill('۰٫۲۵');
  assert.ok(await save.isEnabled());await save.tap();await rows.nth(3).waitFor();
  assert.deepEqual(await page.evaluate(()=>f.writes.map(w=>[w.kind,w.amount,'cashbox' in w])),
    [['payment','79.39',false],['advance','0.25',false]]);
  await action('payment').tap();assert.equal(await full.count(),0);
  await amount.fill('1');assert.match(await preview.textContent(),/سيتجاوز.*1\.25 TRY/);
  await back.tap();await back.tap();
  await page.evaluate(()=>Object.assign(f.b,{earned:'10000000000',balance:'10000000000'}));
  await members.nth(1).tap();await action('payment').tap();assert.equal(await full.count(),0);
  await amount.fill('9999999999.99');assert.match(await preview.textContent(),/الدفعة0\.01 TRY/);
  await layout(box);assert.deepEqual(errors,[]);await page.close();
});


for(const engine of [chromium,webkit])test(engine.name()+' team coverage, roster filters, calendar and local shortcuts',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const {page,box,members,action,form,back,errors}=await mount(browser,{width:340});
  await page.evaluate(()=>{
    Object.assign(f.a,{earned:'200.00',paid:'100.00',balance:'100.00',model:'piece',rate:'5.00'});
    Object.assign(f.b,{earned:'0.00',paid:'100.00',balance:'-100.00'});
  });
  await box.locator('.tl-refresh').tap();
  const progress=box.getByRole('progressbar');await progress.waitFor();
  assert.equal(await progress.getAttribute('aria-valuenow'),'50');
  await layout(box);
  const localCalls=await page.evaluate(()=>f.queries.length);
  for(const id of ['extraPaid','unset','outstanding']){
    await box.locator('[data-filter='+id+']').tap();
    assert.equal(await members.count(),1);
    assert.equal(await box.locator('[data-filter='+id+']').getAttribute('aria-pressed'),'true');
  }
  assert.equal(await page.evaluate(()=>f.queries.length),localCalls);
  await members.first().tap();await action('rate').tap();
  const day=form.locator('[name=day]');await form.locator('[data-day="2026-12-18"]').tap();
  assert.equal(await day.inputValue(),'2026-12-18');await layout(box);
  await back.tap();await back.tap();
  const pick=box.locator('input[type=month]');
  if(await pick.count()){
    await pick.evaluate(input=>{input.value='2025-12';input.dispatchEvent(new Event('change'));});
    await box.locator('.tl-current').waitFor();await layout(box);
    assert.equal(await page.evaluate(()=>f.queries.at(-1).period),'2025-12');
    await box.locator('.tl-current').tap();await members.first().waitFor();
    assert.equal(await page.evaluate(()=>f.queries.at(-1).period),'2026-12');
  }
  await box.locator('[data-filter=allWorkers]').tap();
  await page.evaluate(()=>{for(let i=0;i<1500;i++)f.data.members.push({...f.a,id:crypto.randomUUID(),name:'Worker '+i});});
  await box.locator('.tl-refresh').tap();await box.locator('.tl-roster .tl-more').waitFor();
  assert.equal(await members.count(),30);await box.locator('.tl-roster .tl-more').tap();
  assert.equal(await members.count(),60);
  await box.locator('input[type=search]').fill('Worker 1499');
  assert.equal(await members.count(),1);assert.match(await members.first().textContent(),/1499/);
  assert.equal(await page.evaluate(()=>f.writes.length),0);assert.deepEqual(errors,[]);
});
