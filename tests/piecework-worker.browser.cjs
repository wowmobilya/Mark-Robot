'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const base=path.resolve(process.env.PIECEWORK_ASSETS||path.join(__dirname,'..'));
const screenshots=process.env.PIECEWORK_SCREENSHOTS_DIR;

const sampleImage='data:image/webp;base64,'+require('node:fs').readFileSync(path.join(base,'assets/cad-home/sofas/bodrum.webp'),'base64');
async function mount(browser,app,locale,mode,width=320,config={}){
  const page=await browser.newPage({viewport:{width,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce',
    timezoneId:'Europe/Istanbul',serviceWorkers:'block'});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.protocol==='blob:'&&url.origin==='https://worker.invalid')return route.continue();
    if(url.origin!=='https://worker.invalid')return route.abort();
    if(url.pathname.startsWith('/storage/v1/object/sign/'))return route.fulfill({contentType:'image/webp',body:Buffer.from(sampleImage.split(',')[1],'base64')});
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:
      '<html lang="'+locale+'" dir="'+(locale==='ar'?'rtl':'ltr')+'" data-wf-account-state="ready">'+
      '<meta name="viewport" content="width=device-width,initial-scale=1"><body><div id="sidebar"><div class="wf-nav-settings"></div></div></body></html>'});
    if(['/modules/finance/entry.js','/modules/finance/core.js'].includes(url.pathname))
      return route.fulfill({path:path.join(base,url.pathname),contentType:'text/javascript'});
    return route.abort();
  });
  await page.goto('https://worker.invalid');
  await page.evaluate(({app,mode,config,sampleImage})=>{
    window.WFBusinessApp=app;window.WFMarkChatApp=app==='chat';window.WFModules={register(){}};
    window.WOW_CLOUD_CONFIG={endpoint:'https://worker.invalid/wow-cloud'};
    const actor={id:crypto.randomUUID(),name:'موظف تجريبي',role:'custom',status:'active',sessionVersion:1};
    const f=window.f={reads:0,writes:[],queries:[],details:[],image:sampleImage,productVersion:crypto.randomUUID(),action:'normal',actor,allowed:true,workspaceId:crypto.randomUUID(),
      summary:{enabled:true,selfPiecework:mode,version:crypto.randomUUID(),rate:'12.35',currency:'TRY',items:[],
        productsAvailable:false,productRequired:false,fields:{model:'auto',photo:true,materials:'hidden',note:'optional',extra:[]},...config,
        ...(mode==='custom'?{sectionName:'Finish <b>QA</b> '+('A'.repeat(46)),unitName:'قطعة خاصة'}:{})}};
    f.events=[];
    window.addEventListener('wf-piecework-changed',e=>f.events.push(e.detail));
    f.changed=()=>window.dispatchEvent(new Event('wf-cloud-session-change'));
    f.offline=offline=>{
      Object.defineProperty(navigator,'onLine',{configurable:true,value:!offline});
      window.dispatchEvent(new Event(offline?'offline':'online'));
    };
    window.WFAccountAccess={
      isRemote:()=>true,isRevalidating:()=>false,can:()=>false,appAllowed:id=>id===app&&f.allowed,
      service:{
        getSnapshot:()=>({workspaceId:f.workspaceId,authenticated:true,mode:'remote',currentAccount:f.actor,userId:f.actor.id}),
        async request(action,params,o){
          o.assertAuthorized();
          if(action==='subscription.status')return {subscription:{plan:'Fixture',active:true,hasAccess:true},requests:[]};
          if(params.app!==app||!o.signal||o.authenticated!==true)throw Error('invalid scope');
          if(action==='workerPiecework.summary'){
            f.reads++;if(Object.keys(params).length!==1)throw Error('extra fields');
            if(f.action==='read-error')throw Object.assign(Error(),{code:'NETWORK'});
            return structuredClone(f.summary);
          }
          if(action==='workerPiecework.products'){
            f.queries.push(params);
            const rows=Array.from({length:27},(_,index)=>({id:index===0?'001':index,name:'Model '+index,barcode:'Code-'+index}));
            if(params.search==='slow')await new Promise(resolve=>f.resumeList=resolve);
            const filtered=rows.filter(x=>!params.search||x.name.includes(params.search)||x.barcode===params.search);
            return {items:filtered.slice(params.offset,params.offset+25),more:filtered.length>params.offset+25};
          }
          if(action==='workerPiecework.product'){
            f.details.push(params);
            if(f.slowDetail){
              await new Promise(resolve=>f.resumeProduct=resolve);
              f.cancelled=o.signal.aborted;
            }
            return {id:params.productId,name:'Model '+params.productId,image:f.image,productVersion:f.productVersion,
              materials:['Primer','<img src=x>','A'.repeat(120)]};
          }
          if(action!=='workerPiecework.record')throw Error('unexpected endpoint');
          f.writes.push(params);
          if(f.action==='receipt')return f.receipt;
          if(f.action==='deny')throw Object.assign(Error(),{status:403});
          if(f.action==='conflict'){
            f.summary.version=crypto.randomUUID();f.summary.rate='13';
            throw Object.assign(Error(),{code:'CONFLICT'});
          }
          if(f.action==='wait'){
            await new Promise(resolve=>f.release=resolve);
            f.aborted=o.signal.aborted;
            try{o.assertAuthorized();}catch{f.guard=true;}
          }
          if(f.action==='lost')throw Object.assign(Error(),{code:'NETWORK'});
          const s=f.summary;
          const item={id:params.commandId,day:params.day,quantity:String(params.quantity),unit:s.rate,currency:s.currency,
            note:params.note,value:(Number(s.rate)*params.quantity).toFixed(2),selfPiecework:s.selfPiecework,
            sectionName:s.sectionName,unitName:s.unitName,productName:params.productId==null?null:'Model '+params.productId,
            materialsUsed:params.materialsUsed?.map(m=>({...m,totalKg:(Number(m.kgPerPiece)*params.quantity).toFixed(3)})),
            extraValues:params.extraValues?.map(v=>({...v,type:s.fields.extra.find(x=>x.label===v.label).type}))};
          if(f.action!=='wait')s.items.unshift(item);
          if(f.action==='committed')throw Object.assign(Error(),{code:'NETWORK'});
          return item;
        }
      }
    };
  },{app,mode,config,sampleImage});
  for(const name of ['ui-identity.css','subscription-workspace.css','modules/finance/piecework-worker.css','modules/finance/cnc-reader.css'])
    await page.addStyleTag({path:path.join(base,name)});
  await page.addScriptTag({url:'https://worker.invalid/modules/finance/entry.js'});
  for(const file of ['cnc-dxf','cnc-reader','piecework-worker'])
    await page.addScriptTag({path:path.join(base,'modules/finance/'+file+'.js')});
  assert.equal(await page.evaluate(()=>{
    const body=document.createElement('div');
    WFPieceworkWorker.connect({surface:'management'});
    WFPieceworkWorker.mount(body,new AbortController().signal);
    return body.childElementCount;
  }),0);
  await page.addScriptTag({path:path.join(base,'subscription-workspace.js')});
  await page.waitForFunction(()=>f.reads>0);
  if(app==='chat'){
    await page.waitForFunction(()=>window.WFPieceworkWorker.chatItem()?.id==='piecework');
    await page.evaluate(()=>WFPieceworkWorker.chatItem().onSelect());
  }else if(app==='accounting'){
    await page.evaluate(()=>WFSubscriptionWorkspace.open());
    await page.locator('#wfSubscriptionDialog .wf-sub-identity + .pw-entry').tap();
  }else await page.locator('#wfSidebarPiecework').tap();
  const box=page.locator('#wfPiecework');
  await box.locator('input[name=quantity]').waitFor();
  return {page,errors,box,qty:box.locator('input[name=quantity]'),note:box.locator('textarea'),save:box.locator('button[type=submit]'),
    output:box.locator('output'),rows:box.locator('li'),status:box.locator('.pw-status')};
}
async function snap(page,name){
  if(!screenshots)return;
  await fs.mkdir(screenshots,{recursive:true});
  await page.screenshot({path:path.join(screenshots,name+'.png')});
}
async function layout(box){
  const overflow=await box.evaluate(el=>[el,...el.querySelectorAll('button,label,output,li,.pw-body,.pw-pair,.pw-edit,.pw-stats')].filter(
    n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1).map(n=>[n.className,n.scrollWidth,n.clientWidth]));
  assert.deepEqual(overflow,[]);
  assert.ok(await box.evaluate(el=>el.getBoundingClientRect().height<=innerHeight));
}
for(const engine of [chromium,webkit])test(engine.name()+' personal piecework',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  await t.test('CNC reads the original DXF locally, isolates models, records only actual panels',async()=>{
    const fields={model:'required',photo:true,materials:'hidden',note:'optional',extra:[]};
    const {page,errors,box,qty,save,output}=await mount(browser,'accounting','ar','cnc',360,{fields,productsAvailable:true,productRequired:true});
    const select=async n=>{
      await box.locator('.pw-choose').tap();
      await page.locator('#wfPieceworkPicker').getByText('Model '+n,{exact:true}).tap();
      await box.locator('.pw-model').getByText('Model '+n,{exact:true}).waitFor();
    };
    await select(2);
    const tool=box.locator('.wf-cnc-reader');
    const input=tool.locator('[data-cnc-file]'),svg=tool.locator('[data-cnc-stage]');
    const pairs=[0,'SECTION',2,'HEADER',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES',
      0,'LWPOLYLINE',8,'OUTER',90,4,70,1,10,100,20,30,10,1300,20,30,10,1300,20,830,10,100,20,830,
      0,'CIRCLE',8,'CUT',10,215,20,500,40,30,0,'ENDSEC',0,'EOF'];
    const dxf={name:'model2.dxf',mimeType:'application/octet-stream',buffer:Buffer.from(pairs.join('\n')+'\n')};
    await input.setInputFiles(dxf);await svg.waitFor();
    assert.match(await tool.locator('[data-cnc-dimensions]').textContent(),/1[,. ]?200.*800/);
    assert.equal(await svg.locator('[data-cnc-layer]').count(),2);
    assert.equal(await qty.inputValue(),'');
    const view=await svg.getAttribute('viewBox');
    await tool.locator('[data-cnc-action=in]').tap();
    assert.notEqual(await svg.getAttribute('viewBox'),view);
    await tool.locator('[data-cnc-action=fit]').tap();
    await layout(box);await snap(page,engine.name()+'-cnc-reader');
    const original=await input.elementHandle();
    await page.evaluate(()=>{document.dispatchEvent(new Event('visibilitychange'));});
    await page.waitForTimeout(240);await svg.waitFor();
    assert.equal(await original.evaluate(el=>el===document.querySelector('[data-cnc-file]')),true);
    await tool.locator('[data-cnc-action=remove]').tap();await svg.waitFor({state:'detached'});
    await input.setInputFiles({...dxf,buffer:Buffer.from('wrong format')});
    await tool.locator('[data-cnc-status]').filter({hasText:/\S/}).waitFor();
    assert.equal(await svg.count(),0);
    await input.setInputFiles(dxf);await svg.waitFor();
    await select(3);assert.equal(await svg.count(),0);
    assert.equal(await page.evaluate(()=>f.writes.length),0);
    await input.setInputFiles(dxf);await svg.waitFor();
    await qty.fill('٢');assert.equal(await output.textContent(),'24.7 TRY');
    await save.tap();await box.locator('.pw-by-model').waitFor();
    const writes=await page.evaluate(()=>f.writes);
    assert.equal(writes.length,1);assert.equal(Number(writes[0].quantity),2);
    assert.equal(writes[0].productId,3);assert(!JSON.stringify(writes).includes('.dxf'));
    assert.equal(await svg.count(),0);
    await box.locator('.pw-by-model summary').tap();
    assert.match(await box.locator('.pw-by-model').textContent(),/Model 3/);
    await layout(box);assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('the owner can require a model even with an empty company catalog',async()=>{
    const fields={model:'required',photo:true,materials:'optional',note:'optional',extra:[]};
    const {page,errors,qty,save,box}=await mount(browser,'accounting','ar','cnc',320,{fields,productRequired:true,productsAvailable:false});
    await qty.fill('3');
    assert.ok(await save.isDisabled());
    assert.match(await box.textContent(),/الموديل إلزامي/);
    await layout(box);
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('team leadership, full earnings, historical badges and disabled member',async()=>{
    const leader=crypto.randomUUID();
    const row={id:crypto.randomUUID(),day:'2026-01-03',quantity:'2',unit:'12.35',currency:'TRY',value:'24.70',selfPiecework:'cnc'};
    const {page,box,qty,save,rows,output,errors}=await mount(browser,'accounting','ar','cnc',320,
      {teamLeaderId:leader,teamSize:5,items:[row,{...row,id:crypto.randomUUID(),teamLeaderId:leader}]});
    assert.match(await box.locator('.pw-team').textContent(),/رئيس الفريق.*النشطون بمن فيهم الرئيس 5/);
    assert.equal(await box.evaluate(el=>el.tagName),'SECTION');
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.equal(await box.locator('.pw-payee bdi').textContent(),'موظف تجريبي');
    assert.equal(await box.locator('.pw-guide').textContent(),'');
    await box.locator('.pw-help').tap();
    assert.match(await box.locator('.pw-guide').textContent(),/كاملة/);
    await page.keyboard.press('Escape');
    await box.locator('.pw-guide').waitFor({state:'hidden'});
    await page.evaluate(()=>history.back());
    await page.locator('.pw-entry:focus').waitFor();
    assert.match(await page.locator('.pw-entry .pw-leader').textContent(),/رئيس الفريق.*5/);
    await page.locator('.pw-entry').tap();
    assert.equal(await rows.first().locator('.pw-leader').count(),0);
    assert.equal(await rows.last().locator('.pw-leader').textContent(),'رئيس الفريق');
    assert.equal((await box.innerHTML()).includes(leader),false);
    await qty.fill('3');assert.equal(await output.textContent(),'37.05 TRY');
    await layout(box);await snap(page,engine.name()+'-leader');
    await save.tap();await rows.nth(2).waitFor();
    const command=await page.evaluate(()=>f.writes[0]);
    assert.equal('teamLeaderId' in command||'teamSize' in command,false);
    await page.evaluate(()=>{delete f.summary.teamLeaderId;delete f.summary.teamSize;f.summary.version=crypto.randomUUID();window.dispatchEvent(new Event('online'));});
    await box.locator('.pw-team').waitFor({state:'detached'});
    assert.equal(await page.locator('.pw-entry .pw-leader').count(),0);
    assert.equal(await rows.locator('.pw-leader').count(),1);
    await page.evaluate(()=>{f.summary={enabled:false};window.dispatchEvent(new Event('online'));});
    await box.waitFor({state:'detached'});
    assert.ok(await page.locator('.pw-entry').isHidden());
    assert.equal(await page.locator('#wfSidebarPiecework').count(),0);
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('model type, paging, keyboard, exact per-material weights, required notes, extras and immutable retry',async()=>{
    const fields={model:'required',photo:true,materials:'required',note:'required',extra:[
      {label:'عدد إضافي',type:'number',required:true},{label:'اللون',type:'text',required:false}]};
    const {page,errors,qty,save,box,note,rows,output}=await mount(browser,'chat','ar','paint',320,{fields,productsAvailable:true,productRequired:true});
    await page.evaluate(()=>document.documentElement.style.fontSize='20px');
    await qty.fill('٣');assert.ok(await save.isDisabled());
    await box.locator('.pw-choose').tap();
    const picker=page.locator('#wfPieceworkPicker'),search=picker.locator('input');
    await picker.locator('.pw-option').first().waitFor();
    assert.equal(await picker.locator('.pw-option').count(),25);
    assert.ok(await picker.locator('.pw-option').first().evaluate(el=>el.scrollHeight<=el.clientHeight+1));
    await layout(picker);await snap(page,engine.name()+'-picker');
    await picker.locator('footer button').last().tap();
    await picker.getByText('Model 26',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>f.queries.at(-1).offset),25);
    await search.fill('slow');await page.waitForFunction(()=>!!f.resumeList);
    await search.fill('Code-0');await picker.getByText('Model 0',{exact:true}).waitFor();
    await page.evaluate(()=>f.resumeList());await search.press('ArrowDown');await page.keyboard.press('Enter');
    await box.locator('.pw-photo img').waitFor();
    assert.equal(await page.evaluate(()=>f.details[0].productId),'001');
    assert.equal(await box.locator('.pw-materials img').count(),0);
    assert.equal(await box.locator('[name=material0]').inputValue(),'');
    await box.locator('.pw-suggest button').first().tap();await box.locator('[name=kg0]').fill('٠٫٢٥');
    assert.equal(await box.locator('.pw-mass strong').textContent(),'0.75 كغ');
    await box.locator('.pw-suggest button').nth(2).tap();await box.locator('[name=kg1]').fill('0,001');
    assert.equal(await box.locator('.pw-mass strong').last().textContent(),'0.003 كغ');
    await box.locator('.pw-add').tap();
    await box.locator('[name=material2]').fill(' primer  ');await box.locator('[name=kg2]').fill('1.007');
    await box.getByText('هذه المادة مكرّرة').waitFor();
    await box.locator('[name=material2]').fill('مادة جديدة');
    await box.locator('[name=extra0]').fill('-1');
    await note.fill('أزرق');assert.ok(await save.isDisabled());
    await box.locator('[name=extra0]').fill('٠٫٠٠١');assert.ok(await save.isEnabled());
    await box.locator('[name=kg2]').fill('0.0001');assert.ok(await save.isDisabled());
    await qty.fill('999999');await box.locator('[name=kg2]').fill('999999.999');
    assert.equal(await box.locator('.pw-mass strong').last().textContent(),'999,998,999,000.001 كغ');
    await qty.fill('٣');await box.locator('[name=kg2]').fill('1.007');
    assert.equal(await output.textContent(),'37.05 TRY');await layout(box);
    await snap(page,engine.name()+'-materials');
    await page.evaluate(()=>f.action='lost');
    await save.tap();await box.locator('[data-state=unknown]').waitFor();
    await page.evaluate(()=>{f.action='normal';f.summary.version=crypto.randomUUID();f.summary.rate='7';});
    await save.tap();await box.locator('[data-state=missing]').waitFor();
    assert.equal(await output.textContent(),'37.05 TRY');
    assert.ok(await box.locator('[name=kg0]').evaluate(el=>el.readOnly));
    await save.tap();await rows.waitFor();
    const writes=await page.evaluate(()=>f.writes);
    assert.deepEqual(writes[1],writes[0]);assert.equal(writes[0].productId,'001');
    assert.deepEqual(writes[0].materialsUsed,[{name:'دولغو',kgPerPiece:'0.25'},{name:'Primer',kgPerPiece:'0.001'},{name:'مادة جديدة',kgPerPiece:'1.007'}]);
    assert.deepEqual(writes[0].extraValues,[{label:'عدد إضافي',value:'0.001'}]);
    assert.equal('materials' in writes[0]||'image' in writes[0]||'productName' in writes[0],false);
    await rows.locator('summary').tap();await rows.getByText('مادة جديدة',{exact:true}).waitFor();
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('scan a model once, resolve authorized named and legacy photos, block cross-tenant URLs',async()=>{
    const {page,box,errors}=await mount(browser,'chat','ar','paint',320,{productsAvailable:true,productRequired:true});
    await page.evaluate(()=>{
      window.WFPieceworkScan={open({host,lang,onRead}){
        if(host.id!=='wfPieceworkPicker'||lang!=='ar')throw Error('invalid scan context');
        f.scanned=onRead;
      }};
      f.folder='https://worker.invalid/storage/v1/object/sign/mark-robot-private/';
      f.named='companies/Test_2--'+f.workspaceId+'/';
    });
    await box.locator('.pw-choose').tap();
    const picker=page.locator('#wfPieceworkPicker'),scan=picker.getByRole('button',{name:'مسح الباركود'});
    await picker.locator('.pw-option').first().waitFor();
    await layout(picker);await snap(page,engine.name()+'-scan');
    await scan.tap();
    await page.evaluate(()=>{f.scanned('no-match');f.scanned('Code-0');});
    await picker.getByText('لم يُعثر على موديل مطابق').waitFor();
    assert.equal(await page.evaluate(()=>f.details.length),0);
    await scan.tap();
    await page.evaluate(()=>{f.image=f.folder+f.named+f.workspaceId+'/aa/bb.webp?token=xyz';f.scanned('Code-0');f.scanned('Code-1');});
    await box.locator('.pw-photo img').evaluate(img=>img.decode());
    assert.deepEqual(await page.evaluate(()=>f.details.map(d=>d.productId)),['001']);
    for(const mode of ['legacy','folder','inner','host','bucket']){
      await box.locator('.pw-choose').tap();
      await scan.tap();
      await page.evaluate(mode=>{
        const id=f.workspaceId,other=crypto.randomUUID();
        f.image=f.folder+({
          legacy:id,folder:'companies/Test--'+other+'/'+id,inner:f.named+other,
          host:f.named+id,bucket:f.named+id
        })[mode]+'/aa/bb.webp?token=xyz';
        if(mode==='host')f.image=f.image.replace('worker.invalid','another.invalid');
        if(mode==='bucket')f.image=f.image.replace('mark-robot-private','another-bucket');
        f.scanned('Code-1');
      },mode);
      await picker.waitFor({state:'detached'});
      assert.equal(await box.locator('.pw-photo img').count(),mode==='legacy'?1:0);
    }
    await box.locator('.pw-choose').tap();await scan.tap();
    await page.evaluate(()=>history.back());await picker.waitFor({state:'detached'});
    await page.evaluate(()=>f.scanned('Code-2'));
    assert.equal(await page.evaluate(()=>f.details.length),6);
    await box.locator('.pw-choose').tap();
    const search=picker.locator('input');
    await search.fill('Code-5');await search.press('Enter');
    await picker.waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>f.details.at(-1).productId),5);
    await page.keyboard.press('Escape');await box.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('field visibility, optional materials, cross-account cancellation and photo privacy',async()=>{
    const fields={model:'optional',photo:true,materials:'optional',note:'hidden',extra:[]};
    const {page,errors,qty,save,box,note,rows}=await mount(browser,'accounting','en','custom',360,{fields,productsAvailable:true});
    assert.equal(await note.count(),0);
    await qty.fill('2');assert.ok(await save.isEnabled());await save.tap();await rows.waitFor();
    const write=await page.evaluate(()=>f.writes[0]);
    assert.equal(write.note,'');assert.equal('materialsUsed' in write||'productId' in write,false);
    await page.evaluate(()=>f.image='https://worker.invalid/storage/v1/object/sign/mark-robot-private/'+crypto.randomUUID()+'/test.png');
    await box.locator('.pw-choose').tap();await page.locator('.pw-option').nth(1).tap();
    await box.locator('.pw-model').waitFor();assert.equal(await box.locator('img').count(),0);
    assert.equal(await page.evaluate(()=>f.details.at(-1).productId),1);
    await box.locator('.pw-unselect').tap();
    await page.evaluate(()=>{f.summary.fields.photo=false;f.summary.fields.materials='hidden';f.summary.version=crypto.randomUUID();window.dispatchEvent(new Event('online'));});
    await box.locator('.pw-usage').waitFor({state:'detached'});
    await box.locator('.pw-choose').tap();await page.locator('.pw-option').first().tap();
    await box.locator('.pw-model').waitFor();assert.equal(await box.locator('.pw-photo,.pw-materials').count(),0);
    await page.evaluate(()=>f.slowDetail=true);
    await box.locator('.pw-choose').tap();await page.locator('.pw-option').nth(1).tap();
    await page.waitForFunction(()=>!!f.resumeProduct);
    await page.evaluate(()=>{f.summary={enabled:false};f.actor={...f.actor,id:crypto.randomUUID()};f.changed();f.resumeProduct();});
    await page.waitForFunction(()=>f.cancelled);
    assert.equal(await page.locator('#wfPieceworkPicker,#wfPiecework').count(),0);
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('hidden model and materials do not trigger lookup or serialize private inputs',async()=>{
    const fields={model:'hidden',photo:false,materials:'hidden',note:'hidden',extra:[{label:'N°',type:'number',required:false}]};
    const {page,box,qty,save,rows,errors}=await mount(browser,'showroom','fr','custom',320,{fields});
    assert.equal(await box.locator('.pw-product,.pw-usage,textarea,.pw-photo').count(),0);
    await qty.fill('1');await box.locator('[name=extra0]').fill('001,25');await save.tap();await rows.waitFor();
    const result=await page.evaluate(()=>({queries:f.queries,details:f.details,write:f.writes[0]}));
    assert.deepEqual(result.queries,[]);assert.deepEqual(result.details,[]);
    assert.deepEqual(result.write.extraValues,[{label:'N°',value:'1.25'}]);
    assert.equal(result.write.note,'');
    assert.deepEqual(Object.keys(result.write).sort(),['app','commandId','day','extraValues','note','quantity','version']);
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('changed rate and receipt outside the latest 30 preserve the original command and price',async()=>{
    const {page,errors,qty,save,box,output,rows}=await mount(browser,'chat','en','cnc');
    for(const response of ['receipt','conflict']){
      await qty.fill('4');
      const previous=await output.textContent();
      await page.evaluate(()=>f.action='committed');await save.tap();
      await box.locator('[data-state=unknown]').waitFor();
      await page.evaluate(response=>{
        f.receipt=f.summary.items[0];
        f.summary.items=Array.from({length:30},()=>({...f.receipt,id:crypto.randomUUID()}));
        f.summary.version=crypto.randomUUID();f.summary.rate=response==='receipt'?'25':'27';f.action=response;
      },response);
      await save.tap();await box.locator('[data-state=missing]').waitFor();
      assert.equal(await rows.count(),30);
      assert.equal(await output.textContent(),previous);
      assert.ok(await qty.evaluate(el=>el.readOnly));
      await save.tap();await box.locator('[data-state='+(response==='receipt'?'saved':'changed')+']').waitFor();
      const writes=await page.evaluate(()=>f.writes);
      assert.deepEqual(writes.at(-1),writes.at(-2));
      if(response==='receipt'){
        assert.equal(await qty.inputValue(),'');
        assert.equal(await rows.first().locator('strong').textContent(),previous);
      }else{
        assert.equal(await qty.inputValue(),'4');
        assert.equal(await output.textContent(),'52 TRY');
      }
    }
    assert.ok(await page.evaluate(()=>f.events.length>1&&f.events.every(x=>x===undefined)));
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('refresh with no quantity and no request loop when disabled',async()=>{
    const {page,errors,qty,save,box}=await mount(browser,'showroom','en','cnc');
    await box.locator('.pw-close').tap();
    await page.evaluate(()=>f.action='read-error');
    await page.locator('#wfSidebarPiecework').tap();
    await box.locator('[data-state=error]').waitFor();
    assert.equal(await qty.inputValue(),'');
    const before=await page.evaluate(()=>{f.action='normal';return f.reads;});
    await save.tap();
    await page.waitForFunction(start=>f.reads===start+1,before);
    assert.ok(await save.isDisabled());
    assert.equal(await page.evaluate(()=>f.writes.length),0);
    await page.evaluate(()=>{f.summary={enabled:false};window.dispatchEvent(new Event('online'));});
    await box.waitFor({state:'detached'});
    const after=await page.evaluate(()=>{const reads=f.reads;f.changed();f.changed();return [reads,f.reads];});
    assert.equal(after[0],after[1]);assert.equal(await page.locator('#wfSidebarPiecework').count(),0);
    assert.equal(await page.evaluate(()=>f.events.length),0);
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('account entry, exact value, receipts, network, stale price and duplicate prevention',async()=>{
    const {page,errors,box,qty,save,note,output,rows}=await mount(browser,'accounting','ar','cnc');
    for(const bad of ['0','-1','1.7','1e2','1000000']){await qty.fill(bad);assert.ok(await save.isDisabled());}
    await qty.fill('٣');await note.fill('مطبخ 18 – الطلب <img onerror=boom>');
    assert.equal(await output.textContent(),'37.05 TRY');await layout(box);
    await snap(page,engine.name()+'-ar-cnc');
    await page.evaluate(()=>f.offline(true));assert.ok(await save.isDisabled());
    await page.evaluate(()=>{f.action='committed';f.offline(false);});
    await save.evaluate(button=>{button.click();button.click();});
    await box.locator('[data-state="unknown"]').waitFor();
    assert.equal(await page.evaluate(()=>f.writes.length),1);
    await save.tap();await rows.waitFor();
    assert.equal(await page.evaluate(()=>f.writes.length),1);assert.equal(await qty.inputValue(),'');
    assert.equal(await rows.locator('img').count(),0);
    await qty.fill('۴');await note.fill('طلب 2');await page.evaluate(()=>f.action='lost');
    await save.tap();await box.locator('[data-state="unknown"]').waitFor();
    await box.locator('.pw-close').tap();await page.locator('.pw-entry').tap();
    await box.locator('[data-state="missing"]').waitFor();assert.ok(await qty.evaluate(el=>el.readOnly));
    await page.evaluate(()=>f.action='normal');await save.tap();
    await rows.nth(1).waitFor();
    const writes=await page.evaluate(()=>f.writes);
    assert.equal(writes.length,3);assert.deepEqual(writes[1],writes[2]);
    assert.deepEqual(Object.keys(writes[1]).sort(),['app','commandId','day','note','quantity','version']);
    assert.equal(writes[1].quantity,4);assert.equal(writes[1].app,'accounting');
    assert.equal(await box.locator('.pw-stats strong').textContent(),'86.45 TRY');
    await qty.fill('8');await page.evaluate(()=>f.action='conflict');await save.tap();
    await box.locator('[data-state="changed"]').waitFor();assert.equal(await output.textContent(),'104 TRY');
    assert.equal(await qty.inputValue(),'8');assert.equal(await page.evaluate(()=>f.writes.length),4);
    await page.evaluate(()=>f.action='deny');await save.tap();await box.waitFor({state:'detached'});
    assert.equal(await page.locator('.pw-entry,#wfSidebarPiecework').count(),0);
    assert.deepEqual(errors,[]);await page.close();
  });
  for(const [app,lang,mode,width] of [['chat','tr','paint',360],['showroom','fr','custom',320],['mark','ru','custom',1024],['chat','en','cnc',1366]]){
    await t.test(app+' '+lang+' '+mode+' '+width+'px, account switch',async()=>{
      const {page,box,qty,save,note,rows,errors}=await mount(browser,app,lang,mode,width);
      await qty.fill('999999');await note.fill('B'.repeat(500));await save.tap();await rows.waitFor();
      await layout(box);assert.equal(await box.locator('bdi b').count(),0);
      await snap(page,engine.name()+'-'+lang+'-'+mode);
      await qty.fill('5');await page.evaluate(()=>f.action='wait');await save.tap();
      await page.waitForFunction(()=>!!f.release);
      await page.evaluate(()=>{f.actor={...f.actor,id:crypto.randomUUID()};f.summary={enabled:false};f.changed();f.release();});
      await box.waitFor({state:'detached'});await page.waitForFunction(()=>f.aborted&&f.guard);
      assert.equal(await page.locator('#wfSidebarPiecework').count(),0);
      assert.equal(await page.evaluate(()=>WFPieceworkWorker.chatItem()),null);
      assert.deepEqual(errors,[]);await page.close();
    });
  }
});

// Drive each actual application shell, its login, navigation, cloud client and Edge validator.
// All network calls are intercepted, including calls made by unrelated startup modules.
for(const [engine,app,mode] of [[chromium,'chat','paint'],[webkit,'accounting','cnc'],[chromium,'showroom','custom'],[chromium,'accounting','cnc']]){
  test(engine.name()+' '+app+' signed-in member can reach their work without payroll permissions',{timeout:80000},async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width:320,height:670},isMobile:true,hasTouch:true,
      reducedMotion:'reduce',locale:'ar',timezoneId:'Europe/Istanbul',serviceWorkers:'block'});
    page.setDefaultTimeout(12000);
    const origin='https://markrobot.wowfurniture.com.tr';
    const workspaceId='90000000-0000-4000-8000-000000000082';
    const actor={id:crypto.randomUUID(),name:'عامل تجريبي',username:'fixture_login',role:'sales',status:'active',
      sessionVersion:1,permissions:['chat.view','tasks.view','products.view']};
    const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:['mark',app]};
    const profile={enabled:true,version:crypto.randomUUID(),rate:'14.25',currency:'TRY',items:[],selfPiecework:mode,
      ...(mode==='paint'?{teamLeaderId:crypto.randomUUID(),teamSize:4}:{}),
      productsAvailable:true,productRequired:true,fields:{model:'required',photo:true,materials:mode==='paint'?'required':'hidden',note:'optional',extra:[]},
      ...(mode==='custom'?{sectionName:'تجميع الأبواب',unitName:'باب'}:{})};
    const writes=[],errors=[];
    let releaseSummary;
    const ready=new Promise(resolve=>{releaseSummary=resolve;});
    t.after(releaseSummary);
    const {createFinanceActions}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
    const routes=createFinanceActions({moduleRpc(name,action,data){
      assert.equal(name,'wow_finance_service');assert.equal(data.userId,actor.id);assert.equal(data.app,app);
      if(action==='workerPiecework.summary')return profile;
      if(action==='workerPiecework.products')return {items:[{id:18,name:'كنبة بودروم',barcode:'AB-18'}],more:false};
      if(action==='workerPiecework.product')return {id:18,name:'كنبة بودروم',image:sampleImage,productVersion:crypto.randomUUID(),materials:mode==='paint'?['أساس أبيض']:[]};
      assert.equal(action,'workerPiecework.record');assert.equal(data.version,profile.version);writes.push(data);
      return {id:data.commandId,day:data.day,quantity:String(data.quantity),unit:profile.rate,value:'42.75',
        currency:profile.currency,note:data.note,selfPiecework:mode,sectionName:profile.sectionName,unitName:profile.unitName};
    }});
    page.on('pageerror',error=>errors.push(error.message));
    await require('./fixtures/seen-shell-prompts.cjs')(page);
    await page.addInitScript(()=>{localStorage.setItem('wf_lang','ar');localStorage.setItem('wf_theme','light');});
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.endsWith('/wow-cloud-config.js')){
        const config={enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'};
        return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify(config)});
      }
      if(['/wow-cloud','/mark-subscriptions','/wow-chat-status'].includes(url.pathname)){
        const body=req.postDataJSON(),action=body.action;
        const ok=data=>route.fulfill({json:{ok:true,...data}});
        if(['auth.signIn','session.snapshot','session.touch'].includes(action))
          return ok({workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}});
        if(action==='sync.pull')return ok({workspaceId,changes:[],cursor:0,hasMore:false});
        if(action==='subscription.status')return ok({subscription:{plan:'Fixture',active:true,hasAccess:true},requests:[]});
        if(action.startsWith('workerPiecework.')){
          try{
            if(app==='chat'&&action==='workerPiecework.summary')await ready;
            assert.equal(req.headers().authorization,'Bearer fixture');
            return ok(await routes[action]({body,actor:{userId:actor.id,sessionId:crypto.randomUUID()}}));
          }catch(e){errors.push(e.message);return route.fulfill({status:422,json:{ok:false,error:{code:'INVALID_FINANCE_INPUT'}}});}
        }
        if(action.startsWith('payroll.'))errors.push(action);
        return ok({enabled:false,registrationEnabled:false,recoveryEnabled:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],requests:[],total:0});
      }
      const file=path.resolve(base,'.'+url.pathname.replace(/\/$/,'/index.html'));
      if(req.method()!=='GET'||!file.startsWith(base+path.sep))return route.abort();
      try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
    });
    const name=engine.name()+'-'+app+'-shell';
    try{
      await page.goto(origin+'/'+app+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
      const login=page.locator('#wfAccountLoginUsername');await login.waitFor({timeout:35000});await login.fill('fixture_login');
      await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
      await page.locator('#wfAccountLoginForm [type=submit]').tap();
      await page.locator('html[data-wf-account-state=ready]').waitFor();
      assert.equal(await page.evaluate(()=>WFAccountAccess.can('payroll.view')),false);
      const parkedBefore=await page.locator('#sidebar[inert],.page.active[inert]').evaluateAll(list=>list.map(el=>el.id));
      if(app==='chat'){
        await page.locator('.wf-chat-dock [data-tab=more]').tap();
        await page.locator('[data-setting=subscription]').waitFor();
        assert.equal(await page.locator('[data-setting=piecework]').count(),0);
        releaseSummary();
        await page.locator('[data-setting=piecework]').tap();
      }else{
        await page.locator('#wfSidebarPiecework').waitFor({state:'attached'});
        await page.locator('.page.active .wf-section-menu:visible,#desktopSidebarToggle:visible,#hamburger:visible').first().tap();
        const link=page.locator(app==='accounting'?'#wfSidebarSubscription':'#wfSidebarPiecework');
        if(!await link.isVisible())await page.locator('.wf-nav-settings .wf-group-toggle').tap();
        await link.tap();
        if(app==='accounting'){
          await page.locator('.pw-entry').waitFor();await snap(page,name+'-account');
          await page.locator('.pw-entry').tap();
        }
      }
      const box=page.locator('#wfPiecework');
      await box.locator('.pw-choose').tap();
      await page.locator('#wfPieceworkPicker .pw-option').tap();
      await box.locator('.pw-model').waitFor();
      await box.locator('.pw-model img').evaluate(image=>image.decode());
      await box.locator('.pw-body').evaluate(body=>body.scrollTop=0);
      await snap(page,name+'-model');
      if(app==='chat'){
        for(const [tone,expected] of [['forest','rgb(50, 99, 76)'],['cobalt','rgb(40, 90, 157)']]){
          await page.evaluate(tone=>document.documentElement.dataset.wowChatTone=tone,tone);
          await page.waitForFunction(color=>['.pw-primary','.pw-avatar'].every(selector=>
            getComputedStyle(document.querySelector('#wfPiecework '+selector)).backgroundColor===color),expected);
        }
        assert.equal(await box.locator('.pw-avatar').textContent(),'عت');
        await snap(page,name+'-cobalt');
      }
      if(mode==='paint'){
        await box.locator('.pw-suggest button').first().tap();
        await box.locator('[name=kg0]').fill('٠٫٢٥');
      }
      await box.locator('input[name=quantity]').fill('٣');await box.locator('textarea').fill('طلب تجريبي رقم ١٢');
      await box.locator('h2').focus();await layout(box);await snap(page,name);
      await box.locator('button[type=submit]').tap();await box.locator('li').waitFor();
      assert.equal(writes.length,1);assert.equal(writes[0].quantity,3);assert.deepEqual(errors,[]);
      assert.equal(writes[0].productId,18);
      assert.deepEqual(writes[0].materialsUsed,mode==='paint'?[{name:'دولغو',kgPerPiece:'0.25'}]:undefined);
      await layout(box);await snap(page,name+'-saved');
      assert.equal(await box.evaluate(el=>el.tagName),'SECTION');
      // The Android shell first dispatches a cancelable Escape to the focused control.
      const java=path.resolve(__dirname,'../android/app/src/main/java/tr/com/wowfurniture/markrobot/WorkspaceBack.java');
      const script=require('node:fs').existsSync(java)?(await fs.readFile(java,'utf8')).split('"""')[1].trim():
        "(()=>(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))?'root':'handled')()";
      if(app==='accounting'&&engine===chromium)await page.evaluate(()=>history.back());
      else assert.equal(await page.evaluate(script),'handled');
      await box.waitFor({state:'detached'});
      if(app==='chat')await page.locator('[data-setting=piecework]:focus').waitFor();
      if(app==='accounting')await page.locator('.pw-entry:focus').waitFor();
      assert.deepEqual(await page.locator('#sidebar[inert],.page.active[inert]').evaluateAll(list=>list.map(el=>el.id)),parkedBefore);
      assert.equal(await page.locator('html[data-piecework-section]').count(),0);
      assert.deepEqual(errors,[]);
    }catch(e){
      await snap(page,name+'-error');
      throw Error(e.message+' '+JSON.stringify(errors));
    }
  });
}
