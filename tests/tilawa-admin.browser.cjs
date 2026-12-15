'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit,firefox}=require('playwright');
const {start,layout,origin}=require('./fixtures/admin-smart.cjs');

for(const [engine,lang,width] of [[webkit,'ar',320],[chromium,'ar',390],[firefox,'fr',820],[chromium,'en',1280]]){
  test('Tilawa founder actions and privacy · '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block',hasTouch:true,
      colorScheme:lang==='ar'?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
    p.setDefaultTimeout(8000);
    const errors=[],actions=[],calls=[];
    p.on('pageerror',e=>errors.push(e.message));
    const id='d18f0'+'e'.repeat(27),at=new Date().toISOString();
    const row={id,at,name:'معلّم تجريبي',role:'teacher',state:'pending',blocked:false,seen:at,revision:'11'};
    let news=2,used=false,detailWait=false,release;
    const barrier=new Promise(resolve=>release=resolve);
    await start(p,lang,async (b,r)=>{
      if(b.action!=='platform.tilawaAdmin')return false;
      const req=r.request(),input=b.payload,op=input.op;
      calls.push({url:req.url(),key:req.headers().authorization,keys:Object.keys(b).sort(),op});
      const reply=async data=>{await r.fulfill({json:{ok:true,...data}}).catch(()=>{});return true;};
      const pending=Number(row.state==='pending'&&!row.blocked);
      if(op==='alerts')return reply({pending,new:news,through:'22'});
      if(op==='overview')return reply({accounts:1,students:0,pending,approved:1-pending,blocked:Number(row.blocked),rooms:1,at});
      if(op==='accounts')return reply({items:used||input.filter==='pending'&&!pending?[]:[row],more:false});
      if(op==='device'){
        if(detailWait)await Promise.race([barrier,new Promise(resolve=>setTimeout(resolve,1500))]);
        return reply({status:'ok',ip:'192.0.2.5',device:'Android fixture',seen:at});
      }
      if(op==='rooms')return reply({items:[{id,at,revision:'c'.repeat(32),name:'حلقة تدريب',listed:true,live:false}],more:false});
      if(op==='events')return reply({items:[{event:'pending',id,at}],more:false});
      if(op==='usage')return reply({tilawa:null});
      actions.push(input);
      if(op==='approve')row.state='approved';
      if(op==='block')row.blocked=true;
      if(op==='delete')used=true;
      if(op==='read')news=0;
      return reply({status:'ok'});
    });
    const scope=p.locator('#platform-page-tilawa'),tap=sel=>scope.locator(sel).first().tap();
    const action=k=>tap('[data-tl-action="'+k+'"]'),tab=k=>tap('[data-tl-tab="'+k+'"]');
    const entry=p.locator('.sh-tools-grid a[href="#tilawa"]');
    await entry.locator('.tl-badge').waitFor();
    assert.equal(calls.some(c=>c.op==='accounts'),false);
    await entry.tap();
    await scope.locator('.tl-row').waitFor();await layout(p);
    if(process.env.MARK_TILAWA_PREVIEW)await p.screenshot({path:process.env.MARK_TILAWA_PREVIEW+'/console-'+width+'.png'});
    await action('approve');await action('cancel');assert.deepEqual(actions,[]);
    await action('approve');await action('confirm');await scope.locator('.tl-empty').waitFor();
    assert.deepEqual(actions,[{op:'approve',id,revision:'11'}]);
    await tab('accounts');await action('device');await scope.getByText('192.0.2.5').waitFor();
    await layout(p);await action('device');assert.equal(await p.locator('.tl-private').count(),0);
    await action('delete');await action('confirm');await action('cancel');assert.equal(actions.length,1);
    await action('block');await action('confirm');await scope.locator('[data-tl-action=unblock]').waitFor();
    detailWait=true;await action('device');await tab('rooms');release();
    await action('close');await action('cancel');assert.equal(actions.length,2);
    await layout(p);await tab('events');await scope.locator('.tl-row').waitFor();
    await tap('.tl-bulletin button');await scope.locator('.tl-bulletin button').waitFor({state:'hidden'});
    assert.deepEqual(actions.at(-1),{op:'read',through:'22'});
    await tab('accounts');await action('delete');await action('confirm');await action('final');
    await scope.locator('.tl-empty').waitFor();assert.equal(actions.at(-1).op,'delete');
    assert.ok(calls.every(c=>c.url===origin+'/rest/v1/rpc/tilawa_admin'&&c.key==='Bearer local'&&c.keys.join()==='action,payload'));
    assert.ok(!await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('192.0.2.5')));
    await p.evaluate(()=>{for(const key of ['companies','tilawa','home','tilawa/rooms','home'])location.hash=key;});
    await scope.waitFor({state:'hidden'});assert.equal(await p.locator('.tl-console').count(),0);
    assert.equal(await p.getByText('192.0.2.5').count(),0);
    await p.evaluate(()=>location.hash='tilawa/rooms');await scope.locator('[data-tl-action=close]').waitFor();
    await p.evaluate(()=>{window.WFPlatformLogout();});
    await p.locator('.platform-signout-dialog button[value=confirm]').click();
    await p.locator('.platform-login').waitFor();assert.equal(await scope.count(),0);
    assert.deepEqual(errors,[]);
  });
}

test('a revoked founder loses the private view when PostgREST rejects the session',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(6500);
  let denied=false;
  await start(page,'ar',async(b,r)=>{
    if(b.action!=='platform.tilawaAdmin')return false;
    if(b.payload.op==='alerts'){
      await r.fulfill({json:{ok:true,pending:0,new:0,through:'0'}});return true;
    }
    denied=true;await r.fulfill({status:400,json:{code:'P0001',message:'ACCESS_DENIED'}});return true;
  });
  await page.evaluate(()=>{location.hash='tilawa/accounts';});
  await page.locator('.platform-login').waitFor();
  assert.ok(denied);assert.equal(await page.locator('#platform-page-tilawa').count(),0);
});
