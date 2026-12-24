'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {summary}=require('../modules/business-apps/ledger.js');
const end='2027-01-02';
function sample(){
  const issue=(id,regDate,grandTotal)=>({id,companyId:'a',regDate,invNo:id,currency:'USD',grandTotal});
  const pay=(id,date,amountUSD)=>({id,companyId:'a',invoiceId:'old',date,amountUSD,currency:'USD'});
  const payment=pay('pay','2026-12-27',57.81);
  return {
    companies:[{id:'a',name:'A'}],
    invoices:[{...issue('old','2026-12-26',230),payments:[payment]},issue('first','2026-12-27',123.45),
      issue('second','2026-12-27',0.55),issue('credit','2026-12-30',-50),issue('end',end,945.84),
      {...issue('void',end,5),status:'cancelled'},issue('later','2027-01-03',10)],
    payments:[payment,pay('refund','2026-12-27',-23),pay('p2',end,62.08),pay('future','2027-01-03',99)]
  };
}
test('Chart agrees with independently closed daily postings over year end',()=>{
  const data=sample();
  const result=summary(data,end,true,true);
  assert.equal(result.review,false);
  assert.deepEqual(result.week.map(x=>x.sales),[12400,0,0,-5000,0,0,94584]);
  assert.deepEqual(result.week.map(x=>x.received),[5781,0,0,0,0,0,6208]);
  for(const row of result.week){
    const day=new Date(row.time).toISOString().slice(0,10);
    const snapshot=summary(data,day,true);
    assert.equal(row.sales,Math.round(snapshot.sales*100));
    assert.equal(row.received,Math.round(snapshot.received*100));
    assert.ok(!('week' in snapshot));
  }
});
test('No payment series without payment access. Unreconciled books hide the chart.',()=>{
  const data=sample();
  assert.ok(summary(data,end,false,true).week.every(row=>!('received' in row)));
  data.invoices[0].companyId='unknown';
  const invalid=summary(data,end,true,true);
  assert.equal(invalid.review,true);
  assert.ok(!('week' in invalid));
});
