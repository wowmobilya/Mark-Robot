export const rearMelamineThickness=4.5;
export const rearRebateSource='https://megep.meb.gov.tr/mte_program_modul/moduller_pdf/Ta%C3%A7%2C%20Arkal%C4%B1k%2C%20Baza%2C%20Ayak%20Haz%C4%B1rlama.pdf#page=19';
export function defaultRearRebate(stockMm=18){
  return {type:'melamine-rebate-4.5',recessMm:5,overlapMm:stockMm/2};
}
export function canUseRearRebate(spec){return !!spec&&!spec.atticRoof&&!spec.endAngle;}
export function validRearRebate(spec,config){
  // The shallowest supported 280 mm cabinet uses 6 mm of its envelope for
  // the original back. Keep that same minimum usable depth for its fittings.
  return canUseRearRebate(spec)&&config?.type==='melamine-rebate-4.5'&&
    Number.isFinite(config.recessMm)&&config.recessMm>=rearMelamineThickness&&
    spec.depth-config.recessMm>=274&&Number.isFinite(config.overlapMm)&&config.overlapMm>0&&config.overlapMm<18;
}
export function usableJambDepth(part){return part.width-(part.rearRebate?.recessMm??0);}
