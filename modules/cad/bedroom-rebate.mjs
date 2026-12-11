export const rearMelamineThickness=4.5;
export const rearRebateSource='https://megep.meb.gov.tr/mte_program_modul/moduller_pdf/Ta%C3%A7%2C%20Arkal%C4%B1k%2C%20Baza%2C%20Ayak%20Haz%C4%B1rlama.pdf#page=19';
export const rearGrooveSource=rearRebateSource.replace('#page=19','#page=20');
export function defaultRearGroove(){
  return {type:'melamine-groove-4.5',grooveWidthMm:5,grooveDepthMm:10,rearLandMm:10};
}
export function backShoulder(config){
  return config?.type==='melamine-groove-4.5'?config.rearLandMm+config.grooveWidthMm:config?.recessMm;
}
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
export function validBackMachining(spec,config){
  if(config?.type!=='melamine-groove-4.5')return validRearRebate(spec,config);
  const {grooveWidthMm,grooveDepthMm,rearLandMm}=config;
  return canUseRearRebate(spec)&&[grooveWidthMm,grooveDepthMm,rearLandMm].every(Number.isFinite)&&
    grooveWidthMm>=rearMelamineThickness&&grooveDepthMm>0&&grooveDepthMm<18&&rearLandMm>0&&
    spec.depth-backShoulder(config)>=274;
}
export function partBackShoulder(part){return part.rearGroove?part.rearGroove.grooveWidthMm+part.rearGroove.rearLandMm:part.rearRebate?.recessMm??0;}
export function usableJambDepth(part){return part.width-partBackShoulder(part);}
