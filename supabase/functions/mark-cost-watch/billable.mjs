// Cloudflare v1 /billable-usage without query parameters returns the current
// cycle. This is account-level Realtime spend, never TURN-only cost or an invoice.
// https://developers.cloudflare.com/api/billing/usage/methods/get-v1/
const day=86400000;
const gb=/^(?:GBs?|Gigabytes?)$/i;
// Cloudflare has used Calls, Realtime and Real-Time on different surfaces.
// Require an unambiguous bandwidth product, not a substring such as RealtimeKit.
const normalize=label=>label.toLowerCase().replace(/\breal[ -]?time\b/g,'realtime')
  .replace(/[^a-z0-9]+/g,' ').trim();
const media=/\b(?:realtime|calls|sfu|turn)\b/;
const allowed=/^(?:cloudflare|cf|calls|realtime|sfu|turn|and|bandwidth|in|gbs?|gigabytes?|usage|egress|outbound|data|transfer|traffic|per|of|for|relay|server|services?|communications?|media|delivery|connectivity|network|developer|platform|products?|other|rtc|webrtc)$/;
export function bandwidth(family,name){
  if(!text(family)||!text(name))return false;
  const product=normalize(name),category=normalize(family);
  if(!category||!media.test(category+' '+product)||!product.split(' ').includes('bandwidth'))return false;
  if(!media.test(category)&&!(/\b(?:realtime|sfu|turn)\b/.test(product)))return false;
  // The Calls catalogue also carries both Realtime and Real-Time GBs
  // in the bandwidth SKU, with a variable plan qualifier. Metering still
  // requires an account-wide, GB-priced, single-subscription USD row below.
  if(/\bcalls\b/.test(category)&&/\brealtime\b/i.test(name)&&/\breal-time\b/i.test(name)&&
    /\bgbs?\b/.test(product)&&!/\b(?:kit|stream|recording|storage|cdn|workers|r2|minutes|ingress|credit|discount|correction|test)\b/.test(product+' '+category)&&
    !/realtimekit/.test(product+' '+category))return true;
  return (category+' '+product).split(' ').every(t=>allowed.test(t));
}
const empty=value=>value===null||(Array.isArray(value)&&value.length===0);
const text=value=>typeof value==='string'&&value.length>0&&value.length<=256&&value.trim()===value;

function instant(value){
  // Reject local timestamps and impossible calendar dates normalized by Date.parse.
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|\+00:00)$/.test(value))return NaN;
  const time=Date.parse(value);
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value.slice(0,10)?time:NaN;
}

export function realtimeSpend(reply,account,now,explain){
  if(reply?.state==='denied')return {state:'denied'};
  if(reply?.state!=='current'||typeof account!=='string'||!/^[a-f0-9]{32}$/i.test(account)||
    !(now instanceof Date)||!Number.isFinite(now.getTime()))return {state:'unavailable'};
  const data=reply.data,partial={state:'partial'};
  if(data?.success!==true||!empty(data.errors)||!empty(data.messages)||!Array.isArray(data.result)||
    data.result_info!=null||data.result.length>5000)return partial;

  const reject=reason=>{explain?.(reason);return partial;};
  const snapshots=[];
  let period,subscription,metric,productFamily;
  for(const row of data.result){
    if(typeof row?.BillingAccountId!=='string'||row.BillingAccountId.toLowerCase()!==account.toLowerCase()||
      !text(row.ServiceName))return partial;
    const family=row.ServiceFamilyName,name=row.ServiceName;
    if(family!=null&&!text(family))return partial;
    // Ignore unrelated products including RealtimeKit minutes. Unknown Realtime
    // names fail closed in case the product catalogue changes under this alpha API.
    if(!/\b(?:real[ -]?time|turn|sfu)\b/i.test((family??'')+' '+name))continue;
    if(!bandwidth(family,name)||row.ChargeCategory!=='Usage'||row.ChargeClass!==null||
      row.BillingCurrency!=='USD'||!text(row.SubscriptionId)||row.ZoneId!=null||
      !text(row.PricingUnit)||!gb.test(row.PricingUnit)||!text(row.ConsumedUnit)||!gb.test(row.ConsumedUnit))return reject('usage_product');

    const cycle=instant(row.BillingPeriodStart),start=instant(row.ChargePeriodStart),
      end=instant(row.ChargePeriodEnd),amount=row.CumulatedContractedCost;
    // BillingPeriodEnd isn't supplied. Never infer a renewal date. A daily bucket
    // can end at the upcoming UTC midnight but cannot start in the future.
    if(!(cycle>now.getTime()-31*day&&cycle<=start&&start<=now.getTime()&&start<end&&
      end<=(Math.floor(now.getTime()/day)+1)*day)||!Number.isFinite(amount)||amount<0||amount>999999999.99)return reject('balance_range');
    // A positive daily charge is incompatible with a zero running balance.
    // Reject contradictions instead of substituting that day's cost for the total.
    for(const cost of [row.ContractedCost,row.BilledCost]){
      if(cost!==undefined&&(!Number.isFinite(cost)||cost<0||cost>amount))return reject('cost_conflict');
    }
    if(snapshots.length&&(period!==cycle||subscription!==row.SubscriptionId||metric!==name||productFamily!==family))return reject('multiple_products');
    period=cycle;
    subscription=row.SubscriptionId;
    metric=name;productFamily=family;
    snapshots.push({start,end,amount});
  }
  if(!snapshots.length)return {state:'no_samples'};
  // Each value is cumulative. Never add daily snapshots or select between
  // conflicting subscriptions, overlapping windows or decreasing totals.
  snapshots.sort((a,b)=>a.start-b.start);
  for(let i=1;i<snapshots.length;i++){
    const prev=snapshots[i-1],cur=snapshots[i];
    if(prev.end>cur.start||prev.amount>cur.amount)return reject('overlapping_usage');
  }
  return {state:'current',period:new Date(period).toISOString().slice(0,10),amount:snapshots.at(-1).amount};
}
