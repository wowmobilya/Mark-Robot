const assert=require('node:assert/strict'),test=require('node:test');
const {summary,deposit}=require('../modules/business-apps/ledger.js');
const day='2026-12-13',client={id:'c',name:'Test'},invoice={id:'i',companyId:'c',invNo:'A14',regDate:day,grandTotal:160,currency:'USD',depositUSD:20,depositDate:day};
const payment={id:'p',invoiceId:'i',companyId:'c',date:day,amountUSD:20,currency:'USD',isDeposit:true};
const run=(inv,rows=[])=>summary({companies:[client],invoices:[inv],payments:rows},day);
test('Deposit in both payment history and invoice is received once',()=>{
  const other={...payment,id:'p2',isDeposit:false,amountUSD:30};
  const data=run({...invoice,payments:[payment,other]},[payment,other]);
  assert.equal(data.due,110);
  assert.equal(data.received,50);
  assert.equal(data.sales,160);
  assert.equal(data.open[0].balance,110);
  assert.equal(data.review,false);
  assert.equal(deposit(20,[payment,other],invoice),0);
  assert.equal(deposit(20,[other],invoice),20);
  assert.equal(deposit(30,[payment,other],invoice),10);
});
test('Credit, refunds and incomplete history remain distinct',()=>{
  const result=run(invoice,[{...payment,isDeposit:false,amountUSD:190},{...payment,id:'refund',isDeposit:false,amountUSD:-10}]);
  assert.equal(result.credit,40);
  assert.equal(result.due,0);
  assert.equal(result.refunds,10);
  assert.equal(result.open.length,0);
  assert.equal(run({...invoice,companyId:'missing'}).review,true);
});
test('Cancelled or draft invoices do not create a delivery or a receivable',()=>{
  for(const status of ['cancelled','draft']){
    const data=run({...invoice,status});
    assert.equal(data.sales,0);assert.equal(data.due,0);assert.deepEqual(data.deliveries,[]);
  }
  assert.equal(run({...invoice,delivered:true}).deliveries.length,0);
});

test('Numeric legacy invoice number with two collections on the same day reconciles',()=>{
  const data=run({...invoice,invNo:45,depositUSD:0},[1,2].map((id,i)=>({id,invoiceId:'i',date:day,amountUSD:[23,5][i]})));
  assert.equal(data.due,132);
  assert.equal(data.received,28);
  assert.equal(data.review,false);
  assert.equal(data.rows[0].number,'45');
});
test('Cancelled imports with mixed case and padded status are excluded from collections',()=>{
  const data=run({...invoice,status:' Cancelled '});
  assert.equal(data.sales,0);
  assert.equal(data.open.length,0);
});
