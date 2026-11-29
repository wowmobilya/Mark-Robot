'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const scripts=['accounts-policy.js','operations-workspace.js','modules/platform/registry.js','workflow-core.js',
  'workflow-materials-core.js','workflow-copy.js','workflow-editor.js','workflow-operations-ui.js','workflow-workspace.js',
  'package-label-core.js','manufacturing-core.js','manufacturing.js','modules/gallery/core.js','modules/gallery/exports.js',
  'modules/gallery/workspace.js','mark-help-copy.js','mark-help.js','mark-help-entry.js'];
const galleryId='41f3b1d9-d1e3-410c-a272-3bd3e2ab0979';

async function fixture(t){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  const host='https://entries.invalid';
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.pathname.slice(1);
    if(url.origin!==host)return route.abort();
    if(scripts.includes(file)||file==='assets/mark-face.svg')return route.fulfill({path:path.join(root,file)});
    if(file)return route.abort();
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en" data-wf-account-state="ready"><body><nav id="wf-nav-main"></nav><main id="mainContent"><section class="page active" id="page-dashboard"></section><section class="page" id="page-daily-tasks"></section><section class="page" id="page-material-library"></section></main><div id="fixtureAlert" role="status"></div><section id="fixtureGallery"></section></body></html>'});
  });
  await page.goto(host);
  await page.evaluate(galleryId=>{
    window.S={invoices:[]};window.mode='remote';window.linked=false;window.generation=0;
    window.setAccount=(role,permissions=[])=>{window.person={id:'test-account',role,permissions,sessionVersion:1,status:'active'};generation++;window.dispatchEvent(new Event('wf-account-access-change'));};
    setAccount('owner');
    window.WFAccountAccess={can:key=>WFAccountPolicy.can(person,key),canRoute:id=>WFAccountPolicy.canRoute(person,id),
      allow:key=>WFAccountPolicy.can(person,key),isRemote:()=>mode==='remote',service:{getSnapshot:()=>({configured:true,currentAccount:person})}};
    window.showPage=id=>{if(!WFAccountAccess.canRoute(id))return false;
      for(const n of document.querySelectorAll('.page'))n.classList.toggle('active',n.id==='page-'+id);
      return true;
    };
    window.showToast=msg=>{document.getElementById('fixtureAlert').textContent=msg;};
    window.WFCloud={getSnapshot:()=>({mode,linkedOwner:linked,workspaceId:'test-workspace',authenticated:true,userId:person.id,
      role:person.role,sessionVersion:1,authGeneration:generation,currentAccount:person}),request:async(action,payload,opts)=>{
      opts?.assertAuthorized?.();
      if(action==='workflow.status')return {workspaceId:'test-workspace',canDesign:person.role==='owner',canViewRuns:WFAccountAccess.can('manufacturing.view'),
        canStart:WFAccountAccess.can('manufacturing.edit'),canViewInbox:WFAccountAccess.can('tasks.view'),canViewMaterials:WFAccountAccess.can('materials.view')||WFAccountAccess.can('manufacturing.view')};
      if(action==='workflow.definitions')return {items:['galleryAcceptance','invoiceTicket'].map(trigger=>({id:trigger,title:trigger,revision:1,graph:{...WowWorkflowCore.template('general'),trigger},publishedTrigger:trigger,publishedTitle:trigger,publishedRevision:1}))};
      if(['workflow.runs','workflow.inbox','workflow.recipes','workflow.materials'].includes(action))return {items:[],totals:[],unresolved:[],catalog:[]};
      throw Error(action);
    }};
    window.order={id:galleryId,number:'G-fixture',createdAt:'2026-01-02',items:[],customer:'Test company',status:'manufacturing'};
  },galleryId);
  for(const file of scripts)await page.addScriptTag({url:host+'/'+file});
  return page;
}

test('global Mark help offers the same workflow shortcuts as the signed-in account tabs',async t=>{
  const page=await fixture(t);
  await page.evaluate(()=>{
    const open=WFMarkHelp.open;
    window.WFMarkHelp={...WFMarkHelp,open(options){window.lastActions=options.actions;return open(options);}};
  });
  for(const [role,grants,expected] of [
    ['custom',['tasks.view'],['inbox']],
    ['custom',['manufacturing.view'],['materials']],
    ['custom',['materials.view'],['materials']],
    ['custom',['gallery.view'],[]],
    ['owner',[],['designer','inbox','materials','recipes']]
  ]){
    await page.evaluate(([role,grants])=>setAccount(role,grants),[role,grants]);
    await page.locator('#wfMarkHelpNav').click();
    const actions=await page.evaluate(()=>Object.keys(lastActions).filter(k=>['designer','recipes','materials','inbox'].includes(k)).sort());
    assert.deepEqual(actions,expected);
    if(expected.length){
      await page.locator('.wf-mark-help-close').click();
      await page.evaluate(key=>lastActions[key](),expected[0]);
      const actual=await page.locator('.ww-tabs [aria-current="page"]').getAttribute('data-tab');
      assert.equal(actual,expected[0]==='designer'?'design':expected[0]);
      await page.evaluate(()=>showPage(WFAccountPolicy.safeHome(person)));
    }else await page.locator('.wf-mark-help-close').click();
  }
  // A previously permitted callback must recheck the actor on activation.
  await page.evaluate(()=>{setAccount('custom',['tasks.view']);lastActions.designer();});
  assert.equal(await page.locator('#page-workflows.active').count(),0);
});

test('offline manufacturing and unlinked gallery source buttons explain recovery and reconnect with the exact source',async t=>{
  const page=await fixture(t);
  const selectFlow=async(title)=>{
    const flow=page.locator('#page-workflows .ww-picker').first();await flow.locator('summary').click();
    await flow.getByRole('button',{name:title,exact:true}).click();
  };
  await page.evaluate(()=>{
    const id=' 07 ';
    const invoice={id,invNo:'T-fixture',companyName:'Test',items:[{name:'Panel',qty:2}]};
    S.invoices.push(WFManufacturingCore.merge(invoice,{kind:'create',id,ticketId:'fixture-ticket',at:'2026-01-02T00:00:00Z'}));
    WFManufacturing.open(id);
  });
  const ticket=page.locator('#page-manufacturing').getByRole('button',{name:'Open workflow',exact:true});
  await page.context().setOffline(true);await ticket.click();
  const reason=await page.evaluate(()=>WFFlowCopy.word('unavailable','en'));
  assert.ok(await page.locator('#page-manufacturing').getByText('Reconnect to the internet, then open the workflow again.',{exact:true}).count(),'the ticket must explain its unavailable workflow');
  await page.context().setOffline(false);await ticket.click();await selectFlow('invoiceTicket');
  assert.equal(await page.getByLabel('Source record ID').inputValue(),' 07 ');
  await page.evaluate(()=>{
    showPage('dashboard');mode='local';linked=false;
    WFGallery.mount({route:'gallery-orders',container:document.getElementById('fixtureGallery'),lang:'en',
      api:{getSession:WFCloud.getSnapshot,can:WFModules.can,notify:showToast,
        request:async action=>{if(action!=='gallery.orders')throw Error(action);return {items:[order],hasMore:false};}}});
    document.getElementById('fixtureAlert').textContent='';
  });
  const gallery=page.locator('#fixtureGallery').getByRole('button',{name:'Open workflow',exact:true});await gallery.click();
  assert.ok(await page.locator('#fixtureGallery').getByText(reason,{exact:true}).count(),'the gallery must explain its unavailable workflow');
  await page.evaluate(()=>{linked=true;});await gallery.click();await selectFlow('galleryAcceptance');
  assert.equal(await page.getByLabel('Source record ID').inputValue(),galleryId);
});

test('company CAD handoff waits for workflow authority before changing the active page',async t=>{
  const page=await fixture(t);assert.equal(await page.evaluate(()=>typeof WFFlowWorkspace.prepareRecipeDraft),'function');
  await page.evaluate(()=>{
    const original=WFCloud.request;WFCloud.request=async(action,payload,opts)=>{
      if(action==='workflow.status')await new Promise(resolve=>window.releaseWorkflowAuthority=resolve);
      return original(action,payload,opts);
    };
    window.handoffResult='pending';WFFlowWorkspace.prepareRecipeDraft({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[{id:'part',catalogId:null,label:'CAD panel',quantity:'0.125001',unit:'m²'}]}).then(value=>handoffResult=value);
  });await page.waitForFunction(()=>typeof releaseWorkflowAuthority==='function');
  assert.equal(await page.locator('#page-dashboard.active').count(),1);assert.equal(await page.evaluate(()=>handoffResult),'pending');
  await page.evaluate(()=>releaseWorkflowAuthority());await page.waitForFunction(()=>handoffResult!=='pending');
  assert.equal(await page.evaluate(()=>handoffResult),true);assert.equal(await page.locator('#page-workflows.active').count(),1);
  assert.equal(await page.getByLabel('Quantity',{exact:true}).inputValue(),'0.125001');
});

test('failed authorization or cancelled navigation cannot acknowledge a company CAD handoff',async t=>{
  const page=await fixture(t);assert.equal(await page.evaluate(()=>typeof WFFlowWorkspace.prepareRecipeDraft),'function');
  const result=await page.evaluate(async()=>{
    const recipe={productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[]},request=WFCloud.request;
    WFCloud.request=async()=>{throw Error('OFFLINE');};const failed=await WFFlowWorkspace.prepareRecipeDraft(recipe);
    WFCloud.request=request;const show=window.showPage;window.showPage=id=>id==='workflows'?false:show(id);
    const cancelled=await WFFlowWorkspace.prepareRecipeDraft(recipe);window.showPage=show;
    return {failed,cancelled,shells:document.querySelectorAll('.ww-shell').length,active:document.querySelector('.page.active').id};
  });assert.deepEqual(result,{failed:false,cancelled:false,shells:0,active:'page-dashboard'});
});

test('a synchronous company recipe handoff cannot acknowledge an uninitialized workspace',async t=>{
  const page=await fixture(t);const accepted=await page.evaluate(()=>WFFlowWorkspace.openRecipeDraft({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[]}));
  assert.equal(accepted,false);assert.equal(await page.locator('#page-dashboard.active').count(),1);
});

test('declining a workflow departure restores the active workflow URL and retains the draft',async t=>{
 const page=await fixture(t);await page.evaluate(()=>WFFlowWorkspace.open());await page.getByLabel('Workflow name',{exact:true}).waitFor();
 await page.getByLabel('Workflow name',{exact:true}).fill('Keep this workflow draft');let prompts=0;page.on('dialog',async dialog=>{prompts++;await dialog.dismiss();});
 const result=await page.evaluate(()=>{history.replaceState({page:'dashboard'},'','#dashboard');return showPage('dashboard',null,false);});
 assert.equal(result,false);assert.equal(prompts,1);assert.equal(await page.evaluate(()=>location.hash),'#workflows');assert.equal(await page.locator('#page-workflows.active').count(),1);
 assert.equal(await page.getByLabel('Workflow name',{exact:true}).inputValue(),'Keep this workflow draft');
});
