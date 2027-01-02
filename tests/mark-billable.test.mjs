import test from 'node:test';
import assert from 'node:assert/strict';
import {realtimeSpend} from '../supabase/functions/mark-cost-watch/billable.mjs';

const account='a'.repeat(32),now=new Date('2027-01-02T11:00:00Z');
const row={
  BillingAccountId:account,BillingCurrency:'USD',BillingPeriodStart:'2026-12-16T00:00:00Z',
  ServiceFamilyName:'Realtime',ServiceName:'Realtime - Bandwidth in Real-Time GBs',
  ChargeCategory:'Usage',ChargeClass:null,SubscriptionId:'example123',ZoneId:null,
  ChargePeriodStart:'2027-01-01T00:00:00Z',ChargePeriodEnd:'2027-01-02T00:00:00Z',
  PricingUnit:'Gigabytes',ConsumedUnit:'GB',CumulatedContractedCost:2.25,
  ContractedCost:0.75,BilledCost:0.75,ConsumedQuantity:15
};
const reply=(result,overrides={})=>({state:'current',data:{success:true,errors:[],messages:null,result,...overrides}});
const spend=(...rows)=>realtimeSpend(reply(rows),account,now);
const partial={state:'partial'};
const unrelated={...row,ServiceName:'Workers Standard',ServiceFamilyName:'Workers',PricingUnit:'Count',CumulatedContractedCost:400};
const earlier={...row,ChargePeriodStart:'2026-12-31T00:00:00Z',ChargePeriodEnd:row.ChargePeriodStart,CumulatedContractedCost:1.5};

test('v1 current cycle reads latest provider total, including across calendar months',()=>{
  const expected={state:'current',period:'2026-12-16',amount:2.25};
  assert.deepEqual(spend(row,unrelated,earlier),expected);
  assert.deepEqual(spend(earlier,row),expected);
  assert.deepEqual(spend({...row,ChargePeriodStart:row.ChargePeriodEnd,ChargePeriodEnd:'2027-01-03T00:00:00Z'}),expected);
});

test('only an explicit zero yields zero. Empty, unrelated or traffic-only results cannot',()=>{
  assert.deepEqual(spend({...row,CumulatedContractedCost:0,ContractedCost:0,BilledCost:0}),{state:'current',period:'2026-12-16',amount:0});
  assert.deepEqual(spend(),{state:'no_samples'});
  assert.deepEqual(spend(unrelated),{state:'no_samples'});
  assert.deepEqual(spend({...row,ServiceFamilyName:'RealtimeKit',ServiceName:'RealtimeKit Minutes'}),{state:'no_samples'});
  assert.deepEqual(spend({sum:{egressBytes:5000}}),partial);
  assert.deepEqual(spend({...row,CumulatedContractedCost:undefined}),partial);
  assert.deepEqual(spend({...row,CumulatedContractedCost:0}),partial);
  assert.deepEqual(spend({...row,BilledCost:3}),partial);
});

test('provider status and error details stay sanitized',()=>{
  for(const state of ['denied','unavailable']){
    assert.deepEqual(realtimeSpend({...reply([row]),state},account,now),{state});
  }
  for(const bad of [{success:false},{errors:[{message:'private'}]},{messages:[{message:'missing data'}]},
    {result_info:{total_pages:2}},{result:null},{result:[null]},{result:{data:[row]}}]){
    assert.deepEqual(realtimeSpend(reply([row],bad),account,now),partial);
  }
  assert.deepEqual(realtimeSpend(reply([row]),'bad',now),{state:'unavailable'});
  assert.deepEqual(realtimeSpend(reply([row]),account,new Date(NaN)),{state:'unavailable'});
});

test('mismatched or ambiguous account, service, subscription, dates and amounts fail closed',()=>{
  for(const [key,values] of Object.entries({
    BillingAccountId:['b'.repeat(32),null],BillingCurrency:['EUR',null],ChargeClass:['Correction'],
    ChargeCategory:['Credit'],ZoneId:['zone'],SubscriptionId:[null,'','other'],PricingUnit:['Minutes',['GB']],
    ConsumedUnit:['Count',null],ServiceName:['RealtimeKit Minutes','Bandwidth','Realtime - Unrecognized'],
    ServiceFamilyName:[null,'Stream'],CumulatedContractedCost:[Infinity,NaN,-1,null,'2.25',0.5],
    BillingPeriodStart:['2026-12-15T00:00:00Z','2026-11-31T00:00:00Z','2027-01-03T00:00:00Z'],
    ChargePeriodStart:['2026-12-31T23:59:00Z','2027-01-02T13:00:00Z','2027-01-01'],
    ChargePeriodEnd:['2027-01-04T00:00:00Z','2027-01-01T00:00:00Z','2027-01-01T25:00:00Z']
  })){
    for(const value of values)assert.deepEqual(spend(earlier,{...row,[key]:value}),partial,key);
  }
  assert.deepEqual(spend({...row,BillingPeriodStart:'2026-10-01T00:00:00Z'}),partial);
  assert.deepEqual(spend({...row,ChargePeriodStart:'2026-12-01T00:00:00Z'}),partial);
  assert.deepEqual(spend(row,{...unrelated,BillingAccountId:'c'.repeat(32)}),partial);
  assert.deepEqual(spend(row,row),partial);
});

test('accepts explicit Realtime bandwidth SKU variants without mixing products or unrelated traffic',()=>{
 for(const [family,name] of [['Calls','Bandwidth in Real-Time GBs'],['Cloudflare Realtime','Realtime SFU & TURN Bandwidth'],
   ['Real-Time','Total storage and bandwidth'],['Developer Platform','Realtime Bandwidth (GB)'],['Stream','Real-Time Bandwidth'],
   ['RealtimeKit','Realtime Bandwidth'],['Realtime','Worker Bandwidth'],['CDN','Edge Bandwidth']]){
   const result=spend({...row,ServiceFamilyName:family,ServiceName:name});
   const approved=['Calls','Cloudflare Realtime','Developer Platform'].includes(family);
   if(approved)assert.equal(result.amount,2.25,name);else assert.equal(result.amount,undefined,name);
 }
});

test('Calls billing qualifier still requires the named Realtime bandwidth meter with GB units',()=>{
 const sku={...row,ServiceFamilyName:'Calls',ServiceName:'Realtime - Bandwidth in Real-Time GBs (Pay As You Go)'};
 assert.equal(spend(sku).amount,2.25);
 for(const suffix of [' Stream',' Recording',' Storage',' RealtimeKit',' Minutes',' Credit',' Workers'])
   assert.equal(spend({...sku,ServiceName:sku.ServiceName+suffix}).amount,undefined);
 assert.equal(spend({...sku,PricingUnit:'Count'}).amount,undefined);
});
