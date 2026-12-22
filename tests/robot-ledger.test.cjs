'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const vm=require('node:vm');
const policy=require('../accounts-policy.js');
const dataPolicy=require('../accounts-data-policy.js');
const costCore=require('../product-cost-core.js');
const statements=require('../account-statement-core.js');
const {prepareBatch,projectChange}=require('../supabase/functions/wow-cloud/core.mjs');
const {validateGalleryAction}=require('../supabase/functions/wow-cloud/modules/gallery.mjs');
const {validateFinanceAction}=require('../supabase/functions/wow-cloud/modules/finance.mjs');
const code=fs.readFileSync(require.resolve('../management/robot-ledger.js'),'utf8');
const base='https://tenant.test';
const url=base+'/storage/v1/object/sign/mark-robot-private/fake.jpg?token=fixture';
const lines=[{name:'طاولة',qty:'2',price:'20.15'}];
const sale={kind:'sale',recipient:'أحمد',currency:'USD',items:lines};
const purchase={kind:'purchase',recipient:'خالد',currency:'USD',items:lines,box:'المعرض',text:'طلب ٣'};
const receipt={kind:'receipt',recipient:'أحمد',currency:'USD',amount:'12.30',box:'المعرض'};
const payment={...receipt,kind:'payment',recipient:'خالد'};
const transfer={kind:'transfer',currency:'USD',amount:'2',box:'المعرض',toBox:'المصنع'};
const statement={kind:'statement',recipient:'أحمد'};
function fixture() {
  const owner={id:randomUUID(),role:'owner',status:'active',sessionVersion:1,permissions:policy.presets('owner')};
  const snap={currentAccount:owner,workspaceId:randomUUID(),authenticated:true,allowedApps:['showroom','accounting']};
  const box={id:randomUUID(),name:'صندوق المعرض',currency:'USD',active:true};
  const other={...box,id:randomUUID(),name:'الصندوق المصنع'};
  const vendor={id:randomUUID(),kind:'vendor',name:'خالد',active:true};
  const co={id:78,name:'أحمد',type:'internal_retail',city:'Van'};
  const model={id:'17',name:'طاولة',image:'wfmedia:abc',cbm:0.12,packets:3,priceA:200,costing:{unitCostUSD:11,currency:'USD'}};
  const record=(store,value)=>({store,id:value.id,value,revision:1,deleted:false});
  const data={boxes:[box,other],resources:[vendor],customers:[co],
    statement:[{day:'2026-01-01',description:'قبض',inflow:'12.30',outflow:'0',currency:'USD',balance:'12.30'}],
    invoices:[{companyId:co.id,currency:'USD',remaining:'40.30',status:'pending'}]};
  const rows=[record('companies',co),record('products',model),record('settings',{id:'usdTry',value:40,eur:0.90})];
  const book={owner:true,first:true,firstName:'WOW',second:true,company:{name:'Other',id:randomUUID()}};
  const root={navigator:{onLine:true},WFCostCore:costCore,WOW_CLOUD_CONFIG:{projectUrl:base}};
  vm.runInNewContext(code,{window:root,URL,AbortController,setTimeout,clearTimeout});
  const ledger=root.WOWRobotLedger;
  const calls=[],posts=[],accepted=new Map();
  const state={book,snap,owner,box,other,vendor,co,model,data,rows,root,calls,posts,ledger,photo:url};
  const client={
    getSnapshot:()=>snap,can:key=>policy.can(owner,key),
    async request(action,body,options){
      options.assertAuthorized();
      // Traverse JSON boundary exactly as the Edge handler does.
      const b=JSON.parse(JSON.stringify(body));
      calls.push({action,b});
      if(action==='session.snapshot')return {workspaceId:snap.workspaceId,identity:state.live||snap};
      if(action==='books.read')return book;
      if(action==='sync.inspect')return {ok:true,changes:b.records.map(k=>
        rows.find(r=>r.store===k.store && r.id===k.id) || {...k,revision:0,deleted:true})};
      if(action.startsWith('gallery.')) {
        validateGalleryAction(action,b);
        return action==='gallery.image'?{url:state.photo}:{items:[{productId:model.id,name:model.name,hasImage:true}],hasMore:false};
      }
      if(action==='finance.list') {
        validateFinanceAction(action,b);
        const all=data[b.tab],limit=state.page || b.limit;
        return {items:all.slice(b.offset,b.offset+limit),more:b.offset+limit<all.length};
      }
      let result;
      options.assertAuthorized();
      if(action==='sync.push') {
        const context={workspaceId:snap.workspaceId,account:owner};
        const batch=prepareBatch({context,operations:b.operations,records:rows,products:rows.filter(r=>r.store==='products'),policy,dataPolicy,costCore});
        const changes=batch.operations.map(op=>projectChange(owner,{...op,revision:op.baseRevision+1},{dataPolicy}));
        rows.push(...changes);
        posts.push(b);
        result={ok:true,batchId:b.batchId,changes};
      } else {
        const payload=validateFinanceAction(action,b);
        if(state.noFunds) throw Object.assign(new Error('rejected'),{code:'INVALID_INSUFFICIENT_BALANCE'});
        if(accepted.has(b.commandId))assert.deepEqual(payload,accepted.get(b.commandId));
        else { posts.push(payload); accepted.set(b.commandId,payload); }
        result={id:b.commandId,received:b.amount};
      }
      if(state.disconnect)throw new Error('lost response');
      return state.bad || result;
    }
  };
  const ctx={client,ownerId:owner.id,workspaceId:snap.workspaceId,language:'ar',assertLive:()=>!state.paused};
  return Object.assign(state,{client,ctx,prepare:d=>ledger.prepare(d,ctx),execute:(review,id=randomUUID())=>ledger.execute(review,ctx,id)});
}
const error=code=>e=>e.code===code;
test('credit sale is a new invoice accepted by actual sync validator, with honest balance and no mutation during review',async()=>{
  const f=fixture(),review=await f.prepare(sale),id=randomUUID();
  assert.equal(review.items[0].image,url);
  assert.equal(review.total,'40.30 USD');
  assert.equal(review.bookId,f.ctx.workspaceId);
  assert.equal((await f.ledger.companyContext(f.client)).companyName,'WOW');
  assert.equal(f.posts.length,0);
  assert.throws(()=>{ review.items[0].qty=300; });
  await assert.rejects(f.execute({...review},id),error('STALE'));
  const r=await f.execute(review,id);
  assert.equal(r.id,id);
  const [op]=f.posts[0].operations;
  assert.equal(f.posts[0].operations.length,1);
  assert.equal(op.store,'invoices');
  assert.equal(op.baseRevision,0);
  const inv=op.value;
  assert.equal(inv.companyId,78);assert.equal(inv.regDate,review.day);
  assert.equal(inv.companyType,'internal_retail');
  assert.equal(inv.invNo,'SR-'+id);assert.equal(inv.payMethod,'deferred');
  assert.equal(inv.totalPaidUSD,0);assert.equal(inv.grandTotal,40.30);
  assert.equal(inv.items[0].costSnapshot.unitCostUSD,11);
  assert.equal(inv.totalPackets,6);assert.equal(inv.items[0].image,'wfmedia:abc');
  assert.equal(JSON.stringify(inv).includes('tenant.test'),false);
  assert.equal(statements.financialIndex({companies:[f.co],invoices:[inv],payments:[]}).get('78').remaining,40.30);
  assert.equal((await f.execute(review,id)).id,id);
  await assert.rejects(f.execute(review),error('STALE'));
  assert.equal(f.posts.length,1);
});
test('vendor invoice atomically posts lines, amount, party, reference and note to expense journal',async()=>{
  const f=fixture(),r=await f.prepare(purchase),id=randomUUID();
  assert.match(r.rows.at(-1)[1],/مدفوعة/);
  assert.equal(f.posts.length,0);
  await f.execute(r,id);
  const [p]=f.posts;
  assert.equal(p.kind,'expense');
  assert.equal(p.amount,'40.30');assert.equal(p.currency,'USD');
  assert.equal(p.box,f.box.id);assert.deepEqual(p.party,{id:f.vendor.id,type:'vendor'});
  assert.equal(p.reference,'PI-'+id);
  assert.match(p.note,/طاولة × 2 @ 20.15 USD\nطلب ٣/);
});
test('cash receipt, disbursement and single two-leg transfer respect IDs, directions and typed recipients',async()=>{
  const f=fixture();
  for (const d of [receipt,payment,transfer]) await f.execute(await f.prepare(d));
  const [r,p,t]=f.posts;
  assert.equal(r.kind,'income');assert.equal(p.kind,'expense');
  assert.deepEqual(r.party,{id:f.co.id,type:'customer'});
  assert.deepEqual(p.party,{id:f.vendor.id,type:'vendor'});
  assert.equal(t.fromBox,f.box.id);assert.equal(t.toBox,f.other.id);assert.equal(t.amount,'2.00');
  assert.equal(f.calls.filter(c=>c.action==='finance.transfer').length,1);
});
test('statement reads only after confirmation and distinguishes open invoices from independent cash movements',async()=>{
  const f=fixture();
  const review=await f.prepare(statement);
  assert.ok(!f.calls.some(({b})=>['statement','invoices'].includes(b.tab)));
  const r=await f.execute(review);
  assert.ok(r.rows.some(row=>row[1]==='40.30 USD'));
  assert.ok(r.rows.some(row=>row[1]==='12.30 USD'));
  assert.deepEqual(f.calls.find(c=>c.b.tab==='statement').b.party,{type:'customer',id:f.co.id});
  f.data.invoices[0].status='review';
  assert.ok((await f.execute(await f.prepare(statement))).rows.some(row=>row[1]==='تحتاج مراجعة'));
  const f2=fixture();
  f2.data.statement=[];
  await f2.execute(await f2.prepare({...statement,recipient:'خالد'}));
  assert.ok(!f2.calls.some(c=>c.b.tab==='invoices'));
  assert.equal(f.posts.length+f2.posts.length,0);
});
test('typed currency conversion uses the reviewed rate; changes invalidate review',async()=>{
  const f=fixture(),d={...sale,currency:'TRY'};
  const review=await f.prepare(d);
  f.rows[2].value.value=20;
  await assert.rejects(f.execute(review),error('STALE'));
  await f.execute(await f.prepare(d));
  assert.equal(f.posts[0].operations[0].value.grandTotal,2.02);
  f.rows[2].deleted=true;
  await assert.rejects(f.prepare(d),error('FX'));
});
test('missing, duplicated, changed and invalid accounts, products, boxes and amount never post',async()=>{
  const f=fixture();
  for (const bad of [{amount:'0'},{amount:'10.123'},{amount:'1e9'},{amount:'-1'},{currency:''},{box:'البنك'},{currency:'TRY'}]) {
    await assert.rejects(f.prepare({...receipt,...bad}));
  }
  await assert.rejects(f.prepare({...sale,items:[{...lines[0],qty:'2.25'}]}));
  await assert.rejects(f.prepare({...transfer,toBox:'المعرض'}),error('BOX'));
  await assert.rejects(f.prepare({...sale,items:[{...lines[0],name:'منتج مفقود'}]}),error('PRODUCT'));
  const r=await f.prepare(receipt);
  f.co.id=83;
  await assert.rejects(f.execute(r),error('STALE'));
  f.page=1;f.data.customers.push({id:444,name:'احمد'});
  await assert.rejects(f.prepare(receipt),e=>e.code==='PARTY' && e.field==='recipient' && !e.choices.length);
  await assert.rejects(f.prepare({...payment,box:'مصنع'}),e=>e.field==='box' && e.choices.includes('الصندوق المصنع'));
  assert.equal(f.posts.length,0);
});
test('re-check owner, active account, app scope, foreground, approved book and company before every post',async()=>{
  for (const change of [f=>f.snap.workspaceId=randomUUID(),f=>f.owner.role='employee',f=>f.snap.authenticated=false,f=>f.snap.authGeneration=2,
    f=>f.ctx.book='second',f=>f.live={...f.snap,currentAccount:{...f.owner,status:'disabled'}},f=>f.book.firstName='Demo',
    f=>f.snap.restrictedApps=['accounting'],f=>f.paused=true,f=>f.root.navigator.onLine=false]){
    const f=fixture(),r=await f.prepare(receipt);
    change(f);
    await assert.rejects(f.execute(r));
    assert.equal(f.posts.length,0);
  }
});
test('all writes reconcile with the same UUID on fresh review after losing the response',async()=>{
  for (const d of [sale,purchase,receipt,payment,transfer]){
    const f=fixture(),r=await f.prepare(d),id=randomUUID();
    f.disconnect=true;
    await assert.rejects(f.execute(r,id),error('UNCERTAIN'));
    f.disconnect=false;
    const next=await f.prepare(d);
    assert.equal(next.intentKey,r.intentKey);
    assert.equal((await f.execute(next,id)).id,id);
    assert.equal(f.posts.length,1);
  }
});
test('untrusted pictures are discarded and malformed acknowledgements never claim success',async()=>{
  const f=fixture(); f.photo='https://unrelated.test/fake.jpg';
  const r=await f.prepare(sale);
  assert.equal(r.items[0].image,'');
  f.bad={ok:true,queued:true};
  await assert.rejects(f.execute(r),error('UNCERTAIN'));
  f.bad={id:randomUUID()};
  await assert.rejects(f.execute(await f.prepare(receipt)),error('UNCERTAIN'));
  f.noFunds=true;
  await assert.rejects(f.execute(await f.prepare(payment)),error('FUNDS'));
});

test('a reviewed bank disbursement keeps the account kind and a changed kind needs a new review',async()=>{
  const f=fixture();
  f.box.accountKind='bank';
  const r=await f.prepare(payment);
  await f.execute(r);
  assert.equal(f.posts[0].method,'bank');
  f.box.accountKind='custody';
  const next=await f.prepare(payment);
  f.box.accountKind='cash';
  await assert.rejects(f.execute(next),error('STALE'));
});
test('a duplicate confirmation cannot send again, and an unrelated recorded UUID is never overwritten',async()=>{
  const f=fixture(),r=await f.prepare(sale),id=randomUUID();
  const first=f.execute(r,id);
  await assert.rejects(f.execute(r,id),error('UNCERTAIN'));
  await first;
  const diff=await f.prepare({...sale,items:[{...lines[0],price:'12'}]});
  await assert.rejects(f.execute(diff,id),error('STALE'));
  assert.equal(f.posts.length,1);
});
test('Arabic dictation crosses the parser boundary to confirmed postings',async()=>{
  const f=fixture();
  const w={WFAndroidEdition:{management:true}};
  for (const name of ['robot-drafts','robot-speech']) {
    vm.runInNewContext(fs.readFileSync(require.resolve('../management/'+name+'.js'),'utf8'),{window:w});
  }
  for (const text of [
    'يا واو ربوت جهّزلي فاتورة بيع لأحمد فيها طاولتين بسعر ٧٥ دولار.',
    'فاتورة شراء من المورد خالد فيها ٣ طاولة بسعر ٥٠ دولار من صندوق المعرض',
    'حوّل ٥٠ دولار من صندوق المعرض إلى صندوق المصنع'
  ]) {
    const draft=w.WOWRobotSpeech.parse(text);
    assert.ok(draft,text);
    await f.execute(await f.prepare(draft));
  }
  assert.equal(f.posts[0].operations[0].value.grandTotal,150);
  assert.equal(f.posts[1].amount,'150.00');
  assert.equal(f.posts[2].amount,'50.00');
});

test('secondary company view blocks prepare and a switch after approval blocks transport',async()=>{
  const f=fixture(),dataset={wfBooks:'second'};
  f.root.document={documentElement:{dataset}};
  await assert.rejects(f.prepare(receipt),error('BOOK'));
  assert.equal(f.calls.length,0);
  delete dataset.wfBooks;
  const review=await f.prepare(receipt);
  const request=f.client.request;
  f.client.request=async(action,...args)=>{
    if (action==='finance.transaction')dataset.wfBooks='second';
    return request(action,...args);
  };
  await assert.rejects(f.execute(review));
  assert.equal(f.posts.length,0);
});

test('multi-line foreign sales preserve source amounts and editor totals after JSON round trips',async()=>{
  for(const [currency,rate,prices,expected] of [
    ['TRY',42,['100.01','302.56'],9.59], // exactly 9.585 USD
    ['TRY',42,['100.01','302.55'],9.58],
    ['TRY',42,['100.01','302.57'],9.59],
    ['EUR',0.96,['0.01','0.11'],0.13],
    ['TRY',42,['99999999.91','302.56'],2380959.58]
  ]) {
    const f=fixture();
    f.rows[2].value[currency==='EUR'?'eur':'value']=rate;
    const review=await f.prepare({...sale,currency,items:prices.map(price=>({...lines[0],qty:'1',price}))});
    await f.execute(review);
    const inv=JSON.parse(JSON.stringify(f.posts[0].operations[0].value));
    assert.equal(inv.grandTotal,expected);
    assert.equal(statements.invoiceTotals(inv.items,inv.discountUSD,inv.kdvEnabled,inv.kdvRate).grandUSD,expected);
    assert.equal(statements.financialIndex({companies:[f.co],invoices:[inv],payments:[]}).get('78').remaining,expected);
    inv.items.forEach((line,i)=>{
      assert.equal(line['total'+currency],Number(prices[i]));
      assert.equal((line.totalUSD*rate).toFixed(2),prices[i]);
    });
  }
});
test('explicitly malformed optional fields cannot silently become an unfiltered or altered request',async()=>{
  const f=fixture();
  for(const bad of [{currency:undefined},{currency:1},{day:undefined},{items:null},{text:null},{box:0},{toBox:false}]) {
    await assert.rejects(f.prepare({...statement,...bad}),error('INVALID'));
  }
  f.box.accountKind=null;
  await assert.rejects(f.prepare(payment),error('BOX'));
  assert.equal(f.posts.length,0);
});


test('Explicit supplier and customer labels never cross ledgers on a matching name',async()=>{
 const f=fixture();
 await assert.rejects(f.prepare({...statement,partyType:'vendor'}));
 await assert.rejects(f.prepare({...payment,partyType:'customer'}));
 await assert.rejects(f.prepare({...receipt,partyType:'unknown'}),error('INVALID'));
 f.vendor.name='أحمد';
 await assert.rejects(f.prepare(statement));
 const r=await f.prepare({...receipt,partyType:'customer'});
 assert.equal(r.recipient,'أحمد');assert.equal(f.posts.length,0);
});
