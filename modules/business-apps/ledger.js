/* One pass to partition authorized records. Use the same statement rules as Mark for
   dates, credits, deposits, FX, cancellation and conflicts. No second ledger. */
(function(root, factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('../../account-statement-core.js'));
  else root.WFBusinessLedger=factory(root.WOWStatementCore);
})(globalThis,function(core){
  'use strict';
  const key=id=>String(id??'');
  function summary(state,day=core.today()){
    const buckets=new Map(),seen=new Set(),invoices=[],rows=[];
    let review=false,sales=0,received=0,refunds=0,due=0,credit=0;
    const flag=()=>{review=true;};
    for(const client of state.companies){
      if(!client||!key(client.id)||buckets.has(key(client.id))){flag();continue;}
      buckets.set(key(client.id),{companies:[client],invoices:[],payments:[]});
    }
    for(const inv of state.invoices){
      if(!inv||!key(inv.id)||seen.has(key(inv.id))){flag();continue;}
      seen.add(key(inv.id));invoices.push(inv);
    }
    const collected=core.collectPayments(invoices,state.payments,flag);
    for(const inv of invoices){
      const target=buckets.get(key(inv.companyId));
      if(!target){flag();continue;}
      target.invoices.push({...inv,payments:[]});
      for(const record of collected.groups.get(key(inv.id))||[])target.payments.push(record.raw);
    }
    for(const {raw} of collected.unattached){
      const target=buckets.get(key(raw.companyId??raw.customerId));
      if(!target||key(raw.invoiceId))flag();else target.payments.push(raw);
    }
    for(const [id,bucket] of buckets){
      if(!bucket.invoices.length&&!bucket.payments.length)continue;
      const model=core.build(bucket,id,{to:day});
      const uncertain=model.incomplete||model.estimated;
      if(uncertain)flag();
      due+=core.cents(model.totals.due);credit+=core.cents(model.totals.credit);
      for(const entry of model.entries)if(entry.date===day&&['invoice','creditNote'].includes(entry.kind))sales+=entry.debitCents-entry.creditCents;
      for(const payment of model.payments)if(payment.date===day&&!payment.dateAssumed&&payment.cents!=null){
        if(payment.cents>=0)received+=payment.cents;else refunds-=payment.cents;
      }
      for(const inv of model.invoices){
        if(!inv.issued)continue;
        rows.push({id:inv.raw.id,number:inv.invNo,client:model.client.name||inv.raw.companyName,
          customerId:model.client.id,day:inv.date,delivery:core.day(inv.deliveryDate),pending:!inv.archived&&!inv.delivered&&inv.chargedAsOf>=0,
          balance:inv.balance,total:inv.chargedAsOf,overdue:inv.overdueDays||0,uncertain});
      }
    }
    if(![sales,received,refunds,due,credit].every(Number.isSafeInteger))flag();
    const newest=(a,b)=>(b.day||'').localeCompare(a.day||'')||b.number.localeCompare(a.number,undefined,{numeric:true});
    rows.sort(newest);
    return {day,review,rows,sales:sales/100,received:received/100,refunds:refunds/100,due:due/100,credit:credit/100,
      deliveries:rows.filter(row=>row.pending).sort((a,b)=>(a.delivery||'9999').localeCompare(b.delivery||'9999')||newest(a,b)),
      open:rows.filter(row=>row.balance>0).sort((a,b)=>b.overdue-a.overdue||b.balance-a.balance||newest(a,b))};
  }
  // Mirror the statement engine for imported invoices whose deposit is also a payment.
  function deposit(amount,rows,invoice){
    const value=core.cents(amount??0);
    if(!value||value<0)return value/100;
    let recorded=0;
    for(const p of rows||[]){
      if(p.isDeposit||p.kind==='deposit'||p.type==='deposit')recorded+=core.paymentValue(p,invoice||{}).cents??0;
    }
    return Math.max(0,value-Math.max(recorded,0))/100;
  }
  return {summary,deposit};
});
