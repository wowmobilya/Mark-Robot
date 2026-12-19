'use strict';
// Actual Android startup packs, account recovery, IndexedDB and worker screens.
// All remote responses, including the signing key and receipts, are local fixtures.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),path=require('node:path');
const {createHash,webcrypto,randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {permissionKeys}=require('../accounts-policy.js');
const promptsSeen=require('./fixtures/seen-shell-prompts.cjs');
const origin='https://markrobot.wowfurniture.com.tr',endpoint=origin+'/fixture';
const root=path.resolve(__dirname,'..');

async function apk(chat){
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const lazy=new Map(),pack=buildBusinessStartup(root,chat,lazy);
  const start=4+pack.readUInt32BE(0),index=JSON.parse(pack.subarray(4,start));
  return key=>{
    if(!Object.hasOwn(index,key))return null;
    const [contentType,offset,length]=index[key];
    return {contentType,body:typeof offset==='string'?lazy.get(offset):pack.subarray(start+offset,start+offset+length)};
  };
}

async function company(app){
  const {createOfflineGrantActions}=await import('../supabase/functions/wow-cloud/modules/offline-grant.mjs');
  const {createFinanceActions}=await import('../supabase/functions/wow-cloud/modules/finance.mjs');
  const keys=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const signingKey=await webcrypto.subtle.exportKey('jwk',keys.privateKey);
  const {crv,kty,x,y}=signingKey;
  const offlineGrantPin=createHash('sha256').update(JSON.stringify({crv,kty,x,y})).digest('base64url');
  const account={id:randomUUID(),name:'عامل التجربة',username:'fixture_ok',role:'custom',status:'active',sessionVersion:1,
    permissions:app==='chat'?['chat.view']:['customers.view','products.view','invoices.view','reports.view']};
  const actor={userId:account.id,sessionId:randomUUID()},workspaceId=randomUUID();
  const identity={currentAccount:account,accounts:[account],audit:[],revision:1,allowedApps:[app],
    restrictedApps:['mark','accounting','chat','showroom'].filter(id=>id!==app)};
  const snapshot={workspaceId,identity};
  const issue=createOfflineGrantActions({rpc:async()=>snapshot,offlineSessionTimes:async()=>({started_at:new Date(),last_active_at:new Date()}),
    origins:[origin],endpoint,permissionKeys,signingKey,now:Date.now})['offline.memberGrant'];
  const leaderId=randomUUID(),scopeVersion=randomUUID(),employeeId=randomUUID(),team=app==='accounting';
  const paint=app==='chat',model={id:18,name:'كنبة بودروم',barcode:'AB-18',productVersion:randomUUID(),materials:['دولغو']};
  const profile={enabled:true,version:randomUUID(),captureDay:new Date().toISOString().slice(0,10),offlineVersion:randomUUID(),
    rate:'14.25',currency:'TRY',items:[],selfPiecework:paint?'paint':'cnc',productsAvailable:paint,productRequired:paint,
    fields:{model:paint?'required':'hidden',photo:paint,materials:paint?'required':'hidden',note:'optional',extra:[]},...(team?{teamLeaderId:leaderId,teamSize:2}:{})};
  const member={id:employeeId,name:'عضو تجريبي',active:true,model:'piece',rate:'2.50',openingModel:'piece',openingRate:'2.50',
    balance:'0.00',paid:'0.00',earned:'0.00',lastCommandId:randomUUID()};
  let version=randomUUID(),production='0.00';
  const movements=[],receipts=new Map(),attempts=[],errors=[];
  const actions=createFinanceActions({moduleRpc(name,action,data){
    assert.equal(name,'wow_finance_service');assert.equal(data.userId,actor.userId);assert.equal(data.app,app);
    if(action==='workerPiecework.summary')return profile;
    if(action==='workerPiecework.products'){
      assert(paint);return {items:[{id:model.id,name:model.name,barcode:model.barcode}],more:false};
    }
    if(action==='workerPiecework.product'){
      assert(paint);assert.equal(data.productId,model.id);
      return {...model,image:'data:image/webp;base64,'+readFileSync(path.join(root,'assets/cad-home/sofas/bodrum.webp'),'base64')};
    }
    if(action==='workerPiecework.team'){
      assert(team);
      if(data.employeeId)assert.equal(data.employeeId,employeeId);
      return {leaderId,leaderName:account.name,scopeVersion,version,currency:'TRY',period:data.period,readOnly:false,
        production,members:[member],items:data.employeeId?movements:[],offlineItems:data.employeeId?null:movements};
    }
    const id=data.commandId;
    attempts.push(id);
    if(receipts.has(id)){
      assert.deepEqual(data,receipts.get(id).data);
      return receipts.get(id).reply;
    }
    let reply;
    if(action==='workerPiecework.record'){
      assert([profile.version,profile.offlineVersion].includes(data.version));
      const value=(data.quantity*14.25).toFixed(2);
      reply={id,day:data.day,quantity:String(data.quantity),unit:profile.rate,value,currency:profile.currency,note:data.note,
        selfPiecework:profile.selfPiecework,...(team?{teamLeaderId:leaderId}:{})};
      if(paint){
        assert.equal(data.productId,model.id);assert.equal(data.productVersion,model.productVersion);
        assert.deepEqual(data.materialsUsed,[{name:model.materials[0],kgPerPiece:'0.25'}]);
        Object.assign(reply,{productId:model.id,productName:model.name,productVersion:model.productVersion,
          materials:model.materials,materialsUsed:data.materialsUsed.map(m=>({...m,totalKg:String(data.quantity*0.25)}))});
      }
      profile.items.unshift(reply);production=(Number(production)+Number(value)).toFixed(2);
    }else{
      assert(team);assert.equal(action,'workerPiecework.teamRecord');assert.equal(data.employeeId,employeeId);
      assert.equal(data.version,version);assert(['earn','payment'].includes(data.kind));
      const earning=data.kind==='earn',amount=earning?(data.quantity*Number(member.rate)).toFixed(2):data.amount;
      movements.unshift({id,kind:data.kind,employeeId,day:data.day,amount,note:data.note,voided:false,
        ...(earning?{model:member.model,rate:member.rate,quantity:data.quantity}:{})});
      const field=earning?'earned':'paid';
      member[field]=(Number(member[field])+Number(amount)).toFixed(2);
      member.balance=(Number(member.earned)-Number(member.paid)).toFixed(2);
      member.lastCommandId=id;reply={id};
    }
    version=randomUUID();
    receipts.set(id,{data,reply});return reply;
  }});
  const lost=new Set();
  const f={profile,attempts,movements,errors,grants:0,online:true,
    config:{enabled:true,productionOrigin:origin,endpoint,workspaceId,offlineGrantPin,publishableKey:'fixture'},
    async serve(route){
      if(!f.online)return route.abort('internetdisconnected');
      const req=route.request(),body=req.postDataJSON(),{action}=body;
      const ok=data=>route.fulfill({json:{ok:true,...data}});
      if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))
        return ok({...snapshot,session:{access_token:'qa-access',refresh_token:'qa-refresh',expires_at:Math.floor(Date.now()/1000)+3600}});
      if(action==='offline.memberGrant'){
        const grant=await issue({actor,body,request:new Request(endpoint,{headers:{origin}})});
        f.grants++;return ok(grant);
      }
      if(action==='sync.pull')return ok({workspaceId,changes:[],cursor:0,hasMore:false});
      if(action==='subscription.status')return ok({subscription:{plan:'Fixture',active:true,hasAccess:true},requests:[]});
      if(action.startsWith('workerPiecework.')){
        try{
          assert.equal(req.headers().authorization,'Bearer qa-access');
          const result=await actions[action]({body,actor});
          // Lose the first acknowledgement per write path after commit.
          if(['workerPiecework.record','workerPiecework.teamRecord'].includes(action)&&!lost.has(action)){
            lost.add(action);return route.abort('connectionreset');
          }
          return ok(result);
        }catch(e){errors.push(e.message);return route.fulfill({status:422,json:{ok:false,error:{code:'INVALID_FINANCE_INPUT'}}});}
      }
      if(action.startsWith('payroll.'))errors.push(action);
      return ok({enabled:false,registrationEnabled:false,recoveryEnabled:false,rooms:[],me:account,members:[],items:[],messages:[],contacts:[],more:false});
    }};
  return f;
}

async function openWork(page,app){
  if(app==='chat'){
    await page.locator('.wf-chat-dock [data-tab=more]').tap();
    await page.locator('[data-setting=piecework]').tap();
  }else{
    const link=page.locator('#wfSidebarPiecework');
    await link.waitFor({state:'attached'});
    await page.locator('.page.active .wf-section-menu:visible,#desktopSidebarToggle:visible,#hamburger:visible').first().tap();
    if(!await link.isVisible())await page.locator('.wf-nav-settings .wf-group-toggle').tap();
    await link.tap();
  }
  const box=page.locator('#wfPiecework');
  await box.locator('input[name=quantity]').waitFor();
  return box;
}

async function openMember(page,box){
  await box.locator('.tl-entry').tap();
  const ledger=page.locator('#wfTeamLedger');
  await ledger.locator('.tl-member').tap();
  await ledger.locator('[data-action=payment]').waitFor();
  return ledger;
}

for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom'],[chromium,'chat']]){
  test(app+' signed employee work survives cold starts and syncs without reopening the section on '+engine.name(),{timeout:100000},async t=>{
    const f=await company(app),get=await apk(app==='chat');
    const config=readFileSync(path.join(root,'modules/platform/cloud/wow-cloud-config.js'),'utf8');
    const html=get('/index.html').body.toString();assert(html.includes(config));
    const gate=html.replace(config,()=>'window.WOW_CLOUD_CONFIG='+JSON.stringify(f.config)+';');
    const b=await engine.launch();t.after(()=>b.close());
    const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:800},serviceWorkers:'block',
      locale:'ar',timezoneId:'Europe/Istanbul',reducedMotion:'reduce'});
    ctx.setDefaultTimeout(14000);
    ctx.on('page',page=>page.on('pageerror',e=>f.errors.push(e.message)));
    const base='/'+app+'/';
    await ctx.route('**/*',async r=>{
      const req=r.request(),u=new URL(req.url());
      if(u.origin!==origin)return r.abort();
      if(u.href===endpoint)return f.serve(r);
      if(u.pathname===base)return r.fulfill({contentType:'text/html',body:gate});
      const file=req.method()==='GET'&&get(u.pathname+u.search);
      return file?r.fulfill(file):r.abort('internetdisconnected');
    });
    const visit=async online=>{
      const page=await ctx.newPage();
      await promptsSeen(page);
      await page.goto(origin+base,{waitUntil:'domcontentloaded'});
      if(online){
        await page.locator('#wfAccountLoginUsername').fill('fixture_ok');
        await page.locator('#wfAccountLoginPassword').fill('fixture-only');
        await page.locator('#wfAccountLoginForm [type=submit]').tap();
      }
      await page.locator('html[data-wf-account-state=ready]:not(.wf-booting)').waitFor();
      assert.deepEqual(await page.evaluate(()=>[navigator.onLine,!!WFCloud.getSnapshot().offlineVerified,
        WFAccountAccess.can('payroll.view'),WFCloud.getSnapshot().allowedApps]),[online,!online,false,[app]]);
      return page;
    };
    const first=await visit(true),warm=await openWork(first,app);
    if(app==='accounting')await openMember(first,warm);
    if(app==='chat'){
      await warm.locator('.pw-prepare button').tap();
      await warm.locator('.pw-prepare [role=status]').filter({hasText:/1/}).waitFor();
    }
    assert.equal(f.grants,1);
    await first.close();
    f.online=false;await ctx.setOffline(true);
    const cold=await visit(false),box=await openWork(cold,app);
    const pending=box.locator('.pw-local .pw-device[data-state=pending]');
    for(const n of [3,4]){
      if(app==='chat'){
        await box.locator('.pw-choose').tap();
        const picker=cold.locator('#wfPieceworkPicker');
        await picker.locator('input[type=search]').fill('AB-18');
        await picker.locator('.pw-option').tap();
        await box.locator('.pw-model img').evaluate(image=>image.decode());
        await box.locator('.pw-suggest button').first().tap();
        await box.locator('[name=kg0]').fill('٠٫٢٥');
      }
      await box.locator('[name=quantity]').fill(String(n));await box.locator('textarea').fill('دفعة إنتاج '+n);
      await box.locator('button[type=submit]').tap();
      await pending.nth(n-3).waitFor({state:'attached'});
    }
    if(app==='accounting'){
      const ledger=await openMember(cold,box);
      await ledger.locator('[data-action=earn]').tap();
      await ledger.locator('[name=quantity]').fill('4');
      await ledger.locator('button[type=submit]').tap();
      await ledger.locator('li[data-kind=earn] .tl-tag').waitFor();
      await ledger.locator('[data-action=payment]').tap();
      await ledger.locator('[name=amount]').fill('7.11');
      await ledger.locator('button[type=submit]').tap();
      await ledger.locator('li[data-kind=payment] .tl-tag').waitFor();
    }
    await cold.close();
    const offline=await visit(false),restored=await openWork(offline,app);
    await restored.locator('.pw-device[data-state=pending]').nth(1).waitFor({state:'attached'});
    if(app==='accounting'){
      const ledger=await openMember(offline,restored);
      await ledger.locator('li[data-kind=payment] .tl-tag').waitFor();
      await ledger.locator('li[data-kind=earn] .tl-tag').waitFor();
      assert.match(await ledger.locator('li[data-kind=payment]').textContent(),/7\.11/);
      assert.match(await ledger.locator('.tl-detail [data-value=remaining]').textContent(),/2\.89/);
    }
    assert.deepEqual(f.attempts,[]);
    await offline.close();
    const reconnect=await visit(false);
    f.online=true;
    await ctx.setOffline(false);
    // Do not enter the workspace or call a sync API until all writes arrive.
    await reconnect.waitForFunction(()=>WFCloud.getSnapshot().authenticated);
    const deadline=Date.now()+25000;
    while(!f.errors.length&&Date.now()<deadline&&(f.profile.items.length<2||app==='accounting'&&f.movements.length<2))
      await reconnect.waitForTimeout(150);
    assert.deepEqual(f.errors,[]);
    assert.deepEqual(f.profile.items.map(i=>[i.quantity,i.note]).reverse(),[['3','دفعة إنتاج 3'],['4','دفعة إنتاج 4']]);
    assert.deepEqual(f.movements.map(i=>[i.kind,i.amount]),app==='accounting'?[['payment','7.11'],['earn','10.00']]:[]);
    const synced=await openWork(reconnect,app);
    await synced.locator('li').nth(1).waitFor();
    await synced.locator('.pw-device').first().waitFor({state:'detached'});
    if(app==='accounting'){
      const ledger=await openMember(reconnect,synced);
      await ledger.locator('li[data-kind=payment]').waitFor();
      await ledger.locator('li[data-kind=payment] .tl-tag').waitFor({state:'detached'});
      assert.equal(await ledger.locator('li').count(),2);
      assert.match(await ledger.locator('.tl-detail [data-value=remaining]').textContent(),/2\.89/);
    }
    assert.equal(new Set(f.attempts).size,app==='accounting'?4:2);
    assert.equal(f.attempts.length,new Set(f.attempts).size,'a visible receipt should prevent a duplicate POST');
    assert.deepEqual(f.errors,[]);
  });
}
