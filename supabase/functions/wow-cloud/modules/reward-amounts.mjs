// Mirrors wow_rewards.claim_money_v2. No salary currency or exchange rate
// participates in redemption. PostgreSQL remains authoritative at settlement.
const tiers=new Map([
  [100,{USD:50,TRY:2000}],
  [150,{USD:100,TRY:5000}],
  [250,{USD:200,TRY:10000}]
]);
const tryAmounts=new Set([...tiers.values()].map(tier=>tier.TRY));
export const validRewardPoints=points=>points===0||tiers.has(points);
export const validTryPayment=amount=>tryAmounts.has(amount);

export function validClaimAmount(points,currency,amount){
  if(!Number.isSafeInteger(amount)||amount<=0)return false;
  // Before exclusive tiers, accumulated USD entitlements were paid in hundreds.
  if(points===0)return currency==='USD'&&amount%100===0;
  return (currency==='USD'||currency==='TRY')&&tiers.get(points)?.[currency]===amount;
}
