import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';

export const rearMelamineThickness=4.5;
export const exteriorBackSeamGapMm=1;
export const rearRebateSource='https://megep.meb.gov.tr/mte_program_modul/moduller_pdf/Ta%C3%A7%2C%20Arkal%C4%B1k%2C%20Baza%2C%20Ayak%20Haz%C4%B1rlama.pdf#page=19';
export const rearGrooveSource=rearRebateSource.replace('#page=19','#page=20');
export function wardrobeBackThickness(spec){
  return spec.backThicknessMm??(spec.backPanel?rearMelamineThickness:6);
}
export function defaultRearGroove(thicknessMm=rearMelamineThickness){
  return {type:'melamine-groove-4.5',grooveWidthMm:thicknessMm+.5,grooveDepthMm:10,rearLandMm:10};
}
export function backShoulder(config){
  return config?.type==='melamine-groove-4.5'?config.rearLandMm+config.grooveWidthMm:config?.recessMm;
}
export function defaultRearRebate(stockMm=18,thicknessMm=rearMelamineThickness){
  return {type:'melamine-rebate-4.5',recessMm:thicknessMm+.5,overlapMm:stockMm===18?10:stockMm/2,splitMode:'auto'};
}
// Only new catalogue/studio designs inherit this shop detail. The absence of
// backPanel in an existing saved design is its original surface-mounted back.
export function startWithFittedBack(spec){
  if(!spec.back||spec.backPanel)return spec;
  const thickness=spec.backThicknessMm??rearMelamineThickness;
  const backPanel=defaultRearRebate(18,thickness);
  return {...spec,backThicknessMm:thickness,...(validBackMachining(spec,backPanel)?{backPanel}:{})};
}
// Changing stock preserves the selected face inset or running clearance and
// leaves the cutter penetration and rear land on their original datums.
export function resizeBackThickness(spec,thicknessMm){
  if(![4.5,8].includes(thicknessMm))throw new RangeError('backThickness');
  const updated={...spec,backThicknessMm:thicknessMm},profile=spec.backPanel;
  if(profile){
    const field=profile.type==='melamine-groove-4.5'?'grooveWidthMm':'recessMm';
    updated.backPanel={...profile,[field]:profile[field]+thicknessMm-wardrobeBackThickness(spec)};
    if(!validBackMachining(updated,updated.backPanel))throw new RangeError('backRebate');
  }
  return updated;
}
// Every change of sheet must land on a continuous, full-height rear edge.
// A shortened shared-loft divider cannot support a full-height vertical seam.
export function backSegmentation(spec){
  const {bays,width,backPanel}=spec,stock=18,rim=stock-backPanel.overlapMm;
  const space=width-stock*(bays.length+1),weights=bays.reduce((sum,bay)=>sum+(bay.weight??1),0);
  const boundaries=[{bay:0,x:rim}];
  let left=0;
  for(let i=0;i<bays.length-1;i++){
    left+=stock+space*(bays[i].weight??1)/weights;
    if(!bridgedLoft(bays,i))boundaries.push({bay:i+1,x:left+stock/2});
  }
  boundaries.push({bay:bays.length,x:width-rim});
  const availableCount=boundaries.length-1;
  const requestedCount=backPanel.splitMode==='auto'?availableCount:backPanel.splitMode==='manual'?backPanel.segmentCount:1;
  const count=Math.min(requestedCount,availableCount),last=boundaries.at(-1);
  let chosen=boundaries;
  if(count===1)chosen=[boundaries[0],last];
  else if(count<availableCount){
    const ideal=(last.x-boundaries[0].x)/count;
    let best=Infinity;
    // At most five internal uprights. Compare every feasible support set so
    // a heavy first bay does not force an unnecessarily narrow last blank.
    for(let mask=0;mask<2**(availableCount-1);mask++){
      const stations=boundaries.filter((_,i)=>i===0||i===availableCount||Boolean(mask&(1<<(i-1))));
      if(stations.length!==count+1)continue;
      const cost=stations.slice(1).reduce((sum,b,i)=>sum+(b.x-stations[i].x-ideal)**2,0);
      if(cost<best){best=cost;chosen=stations;}
    }
  }
  // Boundaries are upright centrelines. Set each meeting edge back by half
  // the joint clearance, keeping both exterior seats full width.
  const halfGap=exteriorBackSeamGapMm/2;
  const segments=chosen.slice(1).map((b,i)=>({index:i+1,count,firstBay:chosen[i].bay+1,lastBay:b.bay,
    leftMm:chosen[i].x+(i>0?halfGap:0),rightMm:b.x-(i<count-1?halfGap:0),
    leftSupportId:'upright-'+(chosen[i].bay+1),rightSupportId:'upright-'+(b.bay+1)}));
  return {availableCount,requestedCount,segments};
}
export function canUseRearRebate(spec){return !!spec&&!spec.atticRoof&&!spec.endAngle;}
export function validRearRebate(spec,config){
  // The shallowest supported 280 mm cabinet uses 6 mm of its envelope for
  // the original back. Keep that same minimum usable depth for its fittings.
  return canUseRearRebate(spec)&&config?.type==='melamine-rebate-4.5'&&
    (config.splitMode===undefined||['auto','manual','single'].includes(config.splitMode))&&
    (config.splitMode==='manual'?(Number.isInteger(config.segmentCount)&&config.segmentCount>=1&&config.segmentCount<=6):config.segmentCount===undefined)&&
    Number.isFinite(config.recessMm)&&config.recessMm>=(spec.backThicknessMm??rearMelamineThickness)&&
    spec.depth-config.recessMm>=274&&Number.isFinite(config.overlapMm)&&config.overlapMm>0&&config.overlapMm<18;
}
export function validBackMachining(spec,config){
  if(config?.type!=='melamine-groove-4.5')return validRearRebate(spec,config);
  const {grooveWidthMm,grooveDepthMm,rearLandMm}=config;
  return canUseRearRebate(spec)&&config.splitMode===undefined&&config.segmentCount===undefined&&[grooveWidthMm,grooveDepthMm,rearLandMm].every(Number.isFinite)&&
    grooveWidthMm>=(spec.backThicknessMm??rearMelamineThickness)&&(spec.backThicknessMm!==8||grooveWidthMm<=9)&&
    grooveDepthMm>0&&grooveDepthMm<18&&rearLandMm>0&&
    spec.depth-backShoulder(config)>=274;
}
export function partBackShoulder(part){return part.rearGroove?part.rearGroove.grooveWidthMm+part.rearGroove.rearLandMm:part.rearRebate?.recessMm??0;}
export function usableJambDepth(part){return part.width-partBackShoulder(part);}
