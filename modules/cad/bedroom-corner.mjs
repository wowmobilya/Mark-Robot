import {matchingGridLayout} from './bedroom-module-library.mjs?v=555';
import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';
import {backSegmentation} from './bedroom-rebate.mjs?v=592';
import {buildWardrobe,wardrobeLimits,wardrobePlinth} from './bedroom-wardrobe.mjs?v=592';
import {buildWardrobeHardware} from './bedroom-hardware.mjs?v=592';

export const cornerClearance = 65; // inside return reveals, mm
const labels = {
  en:['Return','Corner','Front filler','Return filler','Front cap','Return cap','Front plinth return','Side plinth return'],
  ar:['الجناح الجانبي','الزاوية','حشوة الواجهة','حشوة الجناح','غطاء الواجهة','غطاء الجناح','وصلة الكاصة الأمامية','وصلة الكاصة الجانبية'],
  tr:['Dönüş','Köşe','Ön dolgu','Yan dolgu','Ön üst kapama','Yan üst kapama','Ön baza dönüşü','Yan baza dönüşü'],
  fr:['Retour','Angle','Fileur avant','Fileur de retour','Dessus avant','Dessus du retour','Retour de socle avant','Retour de socle latéral'],
  ru:['Боковое крыло','Угол','Передняя планка','Боковая планка','Передняя крышка','Боковая крышка','Стык переднего цоколя','Стык бокового цоколя']
};
export function defaultReturnWing() {
  return {width:1000,bays:[{weight:1,shelves:3,drawers:0,doors:1,rail:false},
    {weight:1,shelves:1,drawers:0,doors:1,rail:true}]};
}
function invalid(code) {
  throw Object.assign(new RangeError(code),{code});
}
export function returnSpec(spec) {
  if (spec?.returnWing===undefined) return null;
  const {returnWing,...shared}=spec;
  if (!returnWing || typeof returnWing!=='object' || Array.isArray(returnWing) || returnWing.endAngle!==undefined || returnWing.atticRoof!==undefined ||
      !Number.isFinite(returnWing.width) || returnWing.width<wardrobeLimits.width[0] || returnWing.width>wardrobeLimits.width[1] ||
      !Array.isArray(returnWing.bays) || returnWing.bays.length<1 || returnWing.bays.length>wardrobeLimits.bays[1]) invalid('size');
  return {...shared,width:returnWing.width,bays:returnWing.bays};
}
function checkPartCount(count) {
  // Node consumers can use the wardrobe design module without loading the browser's CAD singleton.
  const limit=globalThis.WFCadCore?.limits.parts??256;
  if(count>limit)invalid('partLimit');
}
export function validateConfiguredPartCount(spec, suppliedCount) {
  if(suppliedCount!==undefined)checkPartCount(suppliedCount);
  const wing=returnSpec(spec);
  let count=wing?(spec.baseStyle==='recessed'?6:4):0; // fillers, caps and optional plinth extensions
  for(const run of wing?[spec,wing]:[spec]){
    if(!Array.isArray(run?.bays)||run.bays.length<1||run.bays.length>wardrobeLimits.bays[1])invalid('size');
    count+=3+Number(run.back===true)+run.bays.length+(run.baseStyle==='recessed'?run.bays.length+3:0); // base, top, optional back and n+1 uprights
    for(const [index,bay] of run.bays.entries()){
      if(!bay||!['shelves','drawers','doors'].every(k=>Number.isInteger(bay[k])&&bay[k]>=0&&bay[k]<=wardrobeLimits[k][1])||
        typeof bay.rail!=='boolean')invalid('size');
      const layout=matchingGridLayout(bay);
      if(run.atticRoof)count+=2;
      count+=bay.shelves+6*bay.drawers+bay.doors+(layout?.rails??Number(bay.rail))+(layout?.dividers??0);
      if(bridgedLoft(run.bays,index))count--;
    }
    if(run.back&&run.backPanel?.type==='melamine-rebate-4.5'&&run.backPanel.splitMode)count+=backSegmentation(run).segments.length-1;
  }
  checkPartCount(count);
  return count;
}
export function encodeWingPart(id) { return 'wing-' + id; }
export function decodeWingPart(id) { return id.startsWith('wing-') ? id.slice(5) : null; }

export function placeReturnParts(parts,spec,lang='en') {
  const originX=spec.width+cornerClearance, originY=-cornerClearance;
  const name=(labels[lang]||labels.en)[0];
  return parts.map(part=>{
    const {origin:[x,y,z],rotation:[rx,ry,rz]}=part.pose;
    return {...part,id:encodeWingPart(part.id),name:name+' · '+part.name,
      furnitureUnit:{id:'wardrobe-return',name},
      wardrobeRun:'return',wardrobeLocalId:part.id,wardrobeLocalPose:part.pose,
      wardrobeRunOrigin:[originX,originY,0],wardrobeRunAngle:-90,
      pose:{origin:[originX+y,originY-x,z],rotation:[rx,ry,rz-90]}};
  });
}

// Two front strips and their top closures enclose the inaccessible outside corner.
// They are fitted trim, separately cut; the cabinet drilling rules do not apply to them.
function cornerTrim(spec,template,lang) {
  const {width:w,depth:d,height:h}=spec, gap=cornerClearance,t=18;
  const lift=spec.baseStyle==='recessed'?wardrobePlinth.height:0;
  const names=labels[lang]||labels.en;
  function panel(id,i,width,height,origin,rotation) {
    return {type:'panel',id:'corner-'+id,name:names[i],furnitureUnit:{id:'wardrobe-corner',name:names[1]},
      thickness:t,finish:template.finish,quantity:1,material:template.material,width,height,
      x:0,y:0,pose:{origin,rotation}};
  }
  const trim=[
    panel('front-filler',2,gap,h-t-lift,[w,t,lift],[90,0,0]),
    panel('return-filler',3,gap,h-t-lift,[w+gap,-gap,lift],[90,0,90]),
    panel('front-cap',4,gap,d,[w,0,h-t],[0,0,0]),
    panel('return-cap',5,d,d+gap,[w+gap,-gap,h-t],[0,0,0])
  ];
  if(lift){
    const {frontSetback:front,sideSetback:side}=wardrobePlinth;
    // The fascia extensions butt together inside the actual L and touch both run rails.
    trim.push(panel('plinth-front',6,gap+front+t+side,lift,[w-side,front+t,0],[90,0,0]),
      panel('plinth-return',7,gap+side+front,lift,[w+gap+front,-gap-side,0],[90,0,90]));
  }
  return trim;
}
export function buildConfiguredWardrobe(spec,lang='en') {
  return buildConfiguredWardrobeRuns(spec,lang).parts;
}
export function buildConfiguredWardrobeRuns(spec,lang='en'){
  validateConfiguredPartCount(spec);
  const main=buildWardrobe(spec,lang);
  const wing=spec.returnWing===undefined?[]:buildWardrobe(returnSpec(spec),lang);
  const parts=spec.returnWing===undefined?main:assembleConfiguredWardrobe(spec,lang,main,wing);
  return {localParts:{main,return:wing},parts};
}
export function assembleConfiguredWardrobe(spec,lang,primary,returnLocal){
  validateConfiguredPartCount(spec);
  if(spec.returnWing===undefined)return primary;
  const returned=placeReturnParts(returnLocal,spec,lang);
  const extra=[...returned,...cornerTrim(spec,primary[0],lang)];
  checkPartCount(primary.length+extra.length);
  let sheetX=Math.max(...primary.map(p=>p.x+(p.width??p.diameter)))+35;
  for(const part of extra) {
    part.x=sheetX; sheetX+=(part.width??part.diameter)+35;
  }
  return [...primary,...extra];
}

function unplaceReturn(part,spec) {
  const id=decodeWingPart(part.id);
  const [x,y,z]=part.pose.origin,[rx,ry,rz]=part.pose.rotation;
  return {...part,id,pose:{origin:[-cornerClearance-y,x-spec.width-cornerClearance,z],rotation:[rx,ry,rz+90]}};
}
export function buildConfiguredHardware(spec,parts) {
  if(spec.returnWing===undefined) return buildWardrobeHardware(spec,parts);
  const mainParts=parts.filter(p=>decodeWingPart(p.id)===null&&!p.id.startsWith('corner-'));
  const returned=parts.filter(p=>decodeWingPart(p.id)!==null).map(p=>unplaceReturn(p,spec));
  const main=buildWardrobeHardware(spec,mainParts);
  const wing=buildWardrobeHardware(returnSpec(spec),returned);
  const qualify=op=>({...op,partId:encodeWingPart(op.partId),run:'return',
    ...(op.shelfPartId?{shelfPartId:encodeWingPart(op.shelfPartId)}:{})});
  const issues=[...main.issues,...wing.issues.map(qualify)];
  const wingJoints=wing.joints.map(({station,cam,receiver,passage})=>({
    run:'return',station,cam:qualify(cam),receiver:qualify(receiver),passage:qualify(passage)
  }));
  const counts=new Map();
  for (const {code,quantity} of [...main.items,...wing.items]) counts.set(code,(counts.get(code)||0)+quantity);
  return {issues,rearSeamMounts:issues.length?[]:[...main.rearSeamMounts,...wing.rearSeamMounts.map(mount=>({...qualify(mount),
    supportId:encodeWingPart(mount.supportId),adjacentPartId:encodeWingPart(mount.adjacentPartId)}))],frameMounts:issues.length?[]:[...main.frameMounts,...wing.frameMounts.map(qualify)],
    manualFasteners:issues.length?[]:[...main.manualFasteners,...wing.manualFasteners.map(qualify)],
    hingeReviews:[...main.hingeReviews,...wing.hingeReviews.map(qualify)],operations:issues.length?[]:[...main.operations,...wing.operations.map(qualify)],
    edgeOperations:issues.length?[]:[...main.edgeOperations,...wing.edgeOperations.map(qualify)],
    joints:issues.length?[]:[...main.joints,...wingJoints],
    runnerMounts:issues.length?[]:[...main.runnerMounts,...wing.runnerMounts.map(mount=>({...qualify(mount),
      leftPanel:encodeWingPart(mount.leftPanel),rightPanel:encodeWingPart(mount.rightPanel)}))],
    items:issues.length?[]:Array.from(counts,([code,quantity])=>({code,quantity})),
    sources:[...new Set([...main.sources,...wing.sources])],manual:[...new Set([...main.manual,...wing.manual])]};
}
export function locateWardrobeBay(spec,worldX,worldY,partId) {
  if (partId?.startsWith('corner-'))return null;
  const match=typeof partId==='string'&&/^(wing-)?bay-(\d+)-/.exec(partId);
  if(match){
    const run=match[1]?'return':'main',index=Number(match[2])-1;
    if((match[1]?spec.returnWing:spec)?.bays[index])return {run,index};
  }
  const returnWing=spec.returnWing, margin=1;
  let run='main', current=spec, x=worldX;
  if(![worldX,worldY].every(Number.isFinite))return null;
  if (returnWing&&worldY<= -cornerClearance+margin&&worldX>=spec.width+cornerClearance-margin&&worldX<=spec.width+cornerClearance+spec.depth+margin) {
    current=returnWing;run='return';x=-cornerClearance-worldY;
  } else if (worldY< -margin||worldY>spec.depth+margin) return null;
  if (!Number.isFinite(x)||x< -margin||x>current.width+margin) return null;
  const gauge=18, clear=current.width-(current.bays.length+1)*gauge;
  const total=current.bays.reduce((sum,bay)=>sum+(bay.weight??1),0);
  let stop=gauge/2;
  for(const [index,bay] of current.bays.entries()){
    stop+=gauge+clear*(bay.weight??1)/total;
    if(x<=stop||index===current.bays.length-1)return {run,index};
  }
  return null;
}
