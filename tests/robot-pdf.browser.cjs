'use strict';
// Local browser + real action validators. No accounts, signed URLs, storage or sends outside the fixture.
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {createHash,randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const sha256=b=>createHash('sha256').update(b).digest('hex');
const root=path.join(__dirname,'..');
const proofs=process.env.ROBOT_PDF_PROOFS;
const actor={userId:randomUUID(),sessionId:randomUUID()},workspaceId=randomUUID();
const roomId=randomUUID(),requestId=randomUUID(),assetId=randomUUID();
async function verifyAction(body){
  const {createChatActions}=await import('../supabase/functions/wow-cloud/modules/chat.mjs');
  const actual=Buffer.from(body.data,'base64');
  const digest=sha256(actual),key=['chat',workspaceId,actor.userId,assetId,digest].join('/');
  const steps=[];
  let uploaded=false;
  const api=createChatActions({
    async moduleRpc(service,action,data){
      assert.equal(service,'wow_chat_service');
      assert.equal(data.userId,actor.userId);
      assert.equal(data.roomId,roomId);steps.push(action);
      if(action==='reserve'){
        assert.equal(data.requestId,requestId);
        assert.equal(data.digest,digest);assert.equal(data.bytes,actual.length);
        assert.equal(data.name,'Proforma.pdf');assert.equal(data.kind,'pdf');
        return {id:assetId,path:key,ready:uploaded};
      }
      assert.equal(data.assetId,assetId);
      if(action==='finish')return {asset:{id:assetId}};
      assert.equal(action,'send');assert.equal(data.requestId,requestId);assert.equal(data.text,body.text);
      return {id:'419'};
    },
    storage:{async put(name,bytes,mime){
      assert.equal(name,key);assert.equal(mime,'application/pdf');assert.deepEqual(Buffer.from(bytes),actual);
      steps.push('put');uploaded=true;
    }}
  });
  for(let i=0;i<2;i++)assert.equal((await api['chat.sendFile']({actor,body})).id,'419');
  assert.deepEqual(steps,['reserve','put','finish','send','reserve','finish','send']);
  await assert.rejects(api['chat.sendFile']({actor,body:{...body,data:'AAAA'}}));
}
for(const engine of [chromium,webkit])test(engine.name()+' | gallery photos → Arabic pro forma → WOW Chat file action',async t=>{
  const browser=await engine.launch({headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const requests=[],unexpected=[];
  let png,source;
  await page.route('**/*',async route=>{
    const url=route.request().url();
    if(url==='https://quote.test/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local PDF test</title><body></body></html>'});
    if(url.startsWith('blob:https://quote.test/'))return route.continue();
    if(url===source){
      requests.push(url);
      return route.fulfill({contentType:'image/png',headers:{'access-control-allow-origin':'https://quote.test'},body:png});
    }
    unexpected.push(url);return route.abort();
  });
  await page.goto('https://quote.test/');await page.bringToFront();
  for(const name of ['modules/gallery/exports.js','management/robot-pdf.js'])await page.addScriptTag({path:path.join(root,name)});
  const data=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=450;c.height=330;
    const x=c.getContext('2d');x.fillStyle='#edf5fb';x.fillRect(0,0,450,330);
    x.fillStyle='#152d47';x.fillRect(74,110,22,151);x.fillRect(352,110,22,151);
    x.fillStyle='#ba8156';x.fillRect(45,82,360,38);
    return c.toDataURL('image/png').split(',')[1];
  });
  png=Buffer.from(data,'base64');const digest=sha256(png);
  source='https://fixture.supabase.co/storage/v1/object/sign/media/'+workspaceId+'/'+digest+'.png?token=synthetic';
  const {validateGalleryAction}=await import('../supabase/functions/wow-cloud/modules/gallery.mjs');
  const result=await page.evaluate(async({workspaceId,userId,roomId,requestId,digest,source})=>{
    const api=window.WOWRobotPDF;
    const fixture={workspaceId,userId,authGeneration:1,sessionVersion:4,mode:'remote',authenticated:true,
      currentAccount:{role:'owner',status:'active',id:userId,bookAccess:'both'}};
    const rows=[['طاولة قهوة','2','75','150.00 USD'],['مكتبة','1','25','25.00 USD'],['طقم كراسي','4','10','40.00 USD']];
    const quote={who:'شركة الأفق للأثاث',unit:'USD',rows,total:'215.00 USD',note:'التوصيل داخل المدينة فقط.',
      text:'بروفرما\nشركة الأفق للأثاث\n'+rows.map(r=>r.join(' · ')).join('\n')+'\n215.00 USD'};
    const reads=[],sends=[];
    let allowed=true,live=true,reply={id:'419'},mode='';
    const guard=()=>live;
    window.WFAndroidEdition={management:true};
    window.WOW_CLOUD_CONFIG={projectRef:'fixture'};
    window.WFCloud={
      getSnapshot:()=>fixture,can:()=>true,
      async request(action,params,options){
        options.assertAuthorized();reads.push([action,params]);
        if(action==='gallery.snapshot'){
          const items=[rows[0],rows[2],rows[2]].map(([name],productId)=>({productId:productId+1,name,hasImage:true,imageDigest:digest}));
          if(mode==='stale')fixture.authGeneration++;
          return {items,hasMore:mode==='partial'};
        }
        if(action!=='gallery.image'||params.productId!==1)throw Error('UNEXPECTED_READ');
        return {url:mode==='external'?source.replace('fixture.supabase.co','other.test'):source,digest};
      }
    };
    window.WFAccountAccess={service:WFCloud,isRevalidating:()=>false,appAllowed:()=>true};
    const delivery={allowed:()=>allowed,request:async(action,body,check)=>{
      check();if(action!=='chat.sendFile')throw Error(action);sends.push(body);return reply;
    }};
    const photos=await api.photos(quote,guard);
    const file=await api.create({quote,photos,language:'ar',assertLive:guard});
    if(sends.length)throw Error('Sent before confirmation');
    const send=opts=>api.send({file,roomId,requestId,text:quote.text,delivery,assertLive:guard,...opts});
    const reject=async(fn,why)=>{try{await fn();}catch{return;}throw Error('Expected rejection: '+why);};
    await reject(()=>send({text:'wrong'}),'caption');
    await reject(()=>send({roomId:'wrong'}),'room');
    await reject(()=>send({file:new File([file],file.name,{type:file.type})}),'unrecognized file');
    await reject(()=>api.create({quote:{...quote,missing:'price'},assertLive:guard}),'incomplete quote');
    allowed=false;await reject(()=>send(),'revoked chat');allowed=true;
    live=false;await reject(()=>send(),'closed review');live=true;
    fixture.workspaceId='other';
    await reject(()=>send(),'changed tenant');
    await reject(()=>api.create({quote,photos,assertLive:guard}),'stale thumbnails');
    fixture.workspaceId=workspaceId;
    if(sends.length)throw Error('Unexpected write');
    const receipt=await send();
    reply={queued:true,id:'419'};await reject(()=>send(),'queued');
    reply={ok:true};await reject(()=>send(),'unverified response');
    const unchanged=sends.every(body=>JSON.stringify(body)===JSON.stringify(sends[0]));
    document.documentElement.dataset.wfBooks='second';
    const blocked=await api.photos(quote,guard);delete document.documentElement.dataset.wfBooks;
    const firstReads=reads.length;
    for(mode of ['partial','external','stale'])if((await api.photos(quote,guard)).some(Boolean))throw Error(mode);
    mode='';
    const many=await api.create({quote:{...quote,rows:Array(25).fill(rows[1]),total:'625.00 USD'},language:'tr',assertLive:guard});
    const multi=await many.text();
    return {mask:photos.map(p=>/^data:image\/jpeg;base64,/.test(p)),blocked,firstReads,reads,
      receipt,unchanged,body:sends[0],size:file.size,pages:multi.match(/\/Type \/Page /g)?.length};
  },{workspaceId,userId:actor.userId,roomId,requestId,digest,source});
  assert.deepEqual(unexpected,[]);assert.equal(requests.length,1);
  assert.deepEqual(result.mask,[true,false,false]);
  assert.deepEqual(result.blocked,['','','']);assert.equal(result.firstReads,2);
  for(const [action,params] of result.reads)validateGalleryAction(action,params);
  assert.equal(result.receipt.id,'419');assert.equal(result.unchanged,true);assert.ok(result.pages>=3);
  const pdf=Buffer.from(result.body.data,'base64');
  assert.equal(pdf.length,result.size);assert.match(pdf.toString('latin1',0,8),/^%PDF-1.4/);
  assert.equal(pdf.includes('fixture.supabase.co'),false);
  assert.equal(pdf.includes('/Width 1240 /Height 1754'),true);
  await verifyAction(result.body);
  if(proofs){
    fs.mkdirSync(proofs,{recursive:true});
    fs.writeFileSync(path.join(proofs,'proforma-rtl-'+engine.name()+'.pdf'),pdf);
  }
  await page.addScriptTag({path:path.join(root,'management/robot-drafts.js')});
  await page.evaluate(async({roomId})=>{
    const calls=window.actions=[],user={id:crypto.randomUUID(),username:'fixture',name:'أحمد',owner:false};
    const live=()=>true,noop=()=>{};
    const delivery={allowed:live,customers:async()=>[user],request:async(action,body,check)=>{
      check();
      if(action==='chat.people')return {people:[user]};
      if(action==='chat.direct'&&body.targetId===user.id)return {roomId};
      if(action!=='chat.sendFile'||body.roomId!==roomId)throw Error('Unexpected operation');
      calls.push(body);
      if(calls.length===1)throw Error('Receipt lost');
      return {id:'71'};
    }};
    const draft={kind:'proforma',recipient:user.name,currency:'USD',items:[
      {name:'طاولة قهوة',qty:'2',price:'75'},{name:'مكتبة',qty:'1',price:'25'}
    ]};
    const flow=window.flow=WOWRobotDrafts.quoteFlow({
      host:document.body,language:'ar',draft,scope:roomId,delivery,active:live,visible:live,voice:live,
      onEdit:noop,onBusy:noop,onPrompt:noop,onClose:(message,done)=>{if(done)window.success=message;}
    });
    await flow.refresh();
  },{roomId});
  const send=page.locator('[data-quote="send"]');
  await send.waitFor({timeout:3000});
  assert.equal(await page.locator('img.mg-product-photo').count(),1);
  assert.equal(await page.locator('.mg-draft-total').innerText(),'175.00 USD');
  assert.equal(await page.evaluate(()=>window.actions.length),0);
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:5000}),page.locator('[data-quote="savePdf"]').tap()]);
  assert.equal(download.suggestedFilename(),'Proforma.pdf');
  const downloaded=fs.readFileSync(await download.path());
  assert.equal(await page.evaluate(()=>window.actions.length),0);
  await send.tap();
  const retry=page.locator('[data-quote="retry"]');
  await retry.waitFor({timeout:3000});
  assert.equal(await page.evaluate(()=>window.actions.length),1);
  await retry.tap();await send.waitFor({timeout:3000});
  assert.equal(await page.evaluate(()=>window.actions.length),1);
  await page.evaluate(()=>flow.turn('أكّد إرسال البروفرما',flow.ticket()));
  await page.waitForFunction(()=>window.success,undefined,{timeout:3000});
  const final=await page.evaluate(()=>({count:actions.length,same:JSON.stringify(actions[0])===JSON.stringify(actions[1]),
    data:actions[1].data,text:actions[1].text,success:window.success}));
  assert.equal(final.count,2);assert.equal(final.same,true);
  assert.deepEqual(Buffer.from(final.data,'base64'),downloaded);
  assert.match(final.success,/PDF/);assert.match(final.text,/175.00 USD/);
  assert.deepEqual(unexpected,[]);
  assert.equal(requests.length,2);
  await page.evaluate(()=>{window.MarkDeviceFiles={postMessage:value=>{window.saved=JSON.parse(value);}};});
  await page.addScriptTag({path:path.join(root,'modules/files/device-tools.js')});
  await page.evaluate(async()=>{
    const quote={who:'Test',unit:'TRY',rows:[['Table','2','50','100.00 TRY']],total:'100.00 TRY',text:'Test • Table 2 × 50 TRY'};
    const assertLive=()=>true;
    const file=await WOWRobotPDF.create({quote,language:'en',assertLive});
    WOWRobotPDF.download(file,assertLive);
  });
  await page.waitForFunction(()=>window.saved,undefined,{timeout:3000});
  const saved=await page.evaluate(()=>window.saved);
  assert.equal(saved.action,'save');assert.equal(saved.type,'application/pdf');assert.equal(saved.name,'Proforma.pdf');
  assert.equal(Buffer.from(saved.bytes,'base64').toString('ascii',0,8),'%PDF-1.4');
  assert.deepEqual(unexpected,[]);
  t.diagnostic(engine.name()+' '+browser.version()+', '+pdf.length+' bytes, '+result.pages+' pages in pagination fixture');
});
