import {insetDrawerAtJamb} from './bedroom-hinge-clearance.mjs?v=589';
import {usableJambDepth} from './bedroom-rebate.mjs?v=592';
import {buildConfiguredWardrobe,buildConfiguredWardrobeRuns,buildConfiguredHardware} from './bedroom-corner.mjs?v=593';
import {defaultRunners as sametRunners} from './bedroom-runner-catalog.mjs?v=585';
import {frameHinge,wardrobeHingeCount} from './bedroom-hardware.mjs?v=593';
import {mesanShelfPin} from './bedroom-shelf-pin.mjs?v=591';
import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';

const unset=value=>!value||value==='none';
// The roof/end builders only support their own joint geometry on these shapes.
const acceptsCarcassJoinery=spec=>!spec.endAngle;

const bayKeys=['hinge','runner','shelfSupport'];
const fittingOwner=(spec,{side,index=0,key})=>key==='joinery'?spec:(side==='return'?spec.returnWing:spec)?.bays?.[index];
const fittingValue=(owner,key)=>key==='joinery'?owner.joinery:owner.hardware?.[key];

export function wardrobeFittingMode(spec,location){
  const owner=fittingOwner(spec,location),key=location.key;
  if(!owner||!(key==='joinery'||bayKeys.includes(key)))throw new RangeError('fittingGroup');
  return owner.fittingModes?.[key]??(fittingValue(owner,key)===undefined?'auto':'manual');
}

function replaceOwner(spec,{side,index=0,key},owner){
  if(key==='joinery')return owner;
  const run=side==='return'?spec.returnWing:spec;
  const bays=run.bays.slice();
  bays[index]=owner;
  return side==='return'?{...spec,returnWing:{...run,bays}}:{...spec,bays};
}

export function setWardrobeFittingMode(spec,location,mode){
  if(mode!=='auto'&&mode!=='manual')throw new RangeError('fittingMode');
  const owner=fittingOwner(spec,location),{key}=location;
  if(!owner||!(key==='joinery'||bayKeys.includes(key)))throw new RangeError('fittingGroup');
  if(owner.fittingModes?.[key]===mode)return spec;
  return replaceOwner(spec,location,{...owner,fittingModes:{...owner.fittingModes,[key]:mode}});
}

function fittingSelection(spec,location,value,mode='auto'){
  const owner=fittingOwner(spec,location),{key}=location,prior=fittingValue(owner,key);
  if(prior===value||(!value&&unset(prior)))return spec;
  const fitted={...owner,fittingModes:{...owner.fittingModes,[key]:mode}};
  if(key==='joinery')fitted.joinery=value??'none';
  else fitted.hardware={...owner.hardware,[key]:value??'none'};
  return replaceOwner(spec,location,fitted);
}

export function availableRunnerDepth(bay,index,lookup){
  if(!bay?.drawers)return 0;
  const sides=[lookup('upright-'+(index+1)),lookup('upright-'+(index+2))];
  if(sides.some(side=>!side))return 0;
  const y=part=>(part.wardrobeLocalPose??part.pose).origin[1];
  const front=Math.max(...sides.map(y)),rear=Math.min(...sides.map(side=>y(side)+usableJambDepth(side)));
  let depth=Infinity;
  for(let d=1;d<=bay.drawers;d++){
    const prefix='bay-'+(index+1)+'-drawer-'+d+'-',face=lookup(prefix+'front'),side=lookup(prefix+'side-1');
    if(!face||!side||(bay.doors&&!face.previewExternalDrawer))return 0;
    depth=Math.min(depth,rear-(face.previewExternalDrawer?front:Math.max(front,y(side))));
  }
  return Math.max(0,depth);
}
// Use the actual rail mounting faces. Corner geometry carries the original local poses.
function automaticBayChoices(run,index,lookup){
  const bay=run.bays[index],n=index+1,prefix='bay-'+n+'-';
  const doorLeaves=Array.from({length:bay.doors},(_,i)=>lookup(prefix+'door-'+(i+1)));
  const drawers=Array.from({length:bay.drawers},(_,i)=>prefix+'drawer-'+(i+1)+'-');
  const hidden=drawers.some(id=>!lookup(id+'front')?.previewExternalDrawer);
  const hinge=bay.doorMotion!=='bifold'&&doorLeaves.some((door,leaf)=>{
    if(!door||(door.fabrication===false&&door.finish!=='smoked-glass')||!wardrobeHingeCount(door))return false;
    const right=leaf===1||bay.doors===1&&bay.hingeSide==='right';
    return !insetDrawerAtJamb(drawers.map(id=>lookup(id+'front')),lookup('upright-'+(right?n+1:n)),right?'bottom':'top');
  });
  const byLeaf=doorLeaves.some(door=>door?.fabrication===false||door&&!wardrobeHingeCount(door));
  let runner;
  if(drawers.length&&!(bay.doors&&hidden)){
    const available=availableRunnerDepth(bay,index,lookup);
    runner=sametRunners.findLast(profile=>profile.minDepth<=available+.001)?.id;
  }
  const shelves=Array.from({length:bay.shelves},(_,i)=>lookup(prefix+'shelf-'+(i+1)))
    .some((shelf,i)=>shelf?.shelfRole==='movable'&&!(bridgedLoft(run.bays,index)&&i===bay.shelves-1));
  return {hinge:hinge?(byLeaf?frameHinge:'blum-clip-110-inserta'):undefined,runner,shelfSupport:shelves?mesanShelfPin.id:undefined};
}

export function resolveWardrobeFittings(spec,lang='en',onValidatedAssembly){
  const autoJoinery=wardrobeFittingMode(spec,{key:'joinery'})==='auto';
  const canJoin=acceptsCarcassJoinery(spec);
  if(autoJoinery&&!canJoin)spec=fittingSelection(spec,{key:'joinery'},undefined);
  const assembly=buildConfiguredWardrobeRuns(spec,lang);
  const {parts}=assembly,byId=new Map(parts.map(p=>[p.id,p]));
  const automatic=[];
  if(autoJoinery&&canJoin)automatic.push({key:'joinery',value:'zikon-808'});
  const stockShelves=!(spec.endAngle||['front','back'].includes(spec.atticRoof?.lowSide));
  const fixedShelves=spec.joineryShelves&&!spec.atticRoof&&canJoin&&(autoJoinery||spec.joinery==='zikon-808');
  for(const [side,run] of [['main',spec],['return',spec.returnWing]]){
    if(!run)continue;
    const lookup=id=>byId.get(side==='return'?'wing-'+id:id);
    for(const [index] of run.bays.entries()){
      const choices=automaticBayChoices(run,index,lookup);
      if(!stockShelves||fixedShelves)choices.shelfSupport=undefined;
      for(const key of bayKeys){
        const location={side,index,key};
        if(wardrobeFittingMode(spec,location)==='auto')automatic.push({...location,value:choices[key]});
      }
    }
  }
  if(!automatic.length){
    onValidatedAssembly?.({...assembly,hardware:buildConfiguredHardware(spec,parts)});
    return spec;
  }
  function evaluate(candidate){
    const fixedShelfFit=(spec.joineryShelves||spec.shelfConstruction||parts.some(p=>p.shelfRole==='review'||p.shelfRole==='fixed'))&&(candidate.joinery==='zikon-808')!==(spec.joinery==='zikon-808');
    const resized=fixedShelfFit||automatic.some(loc=>loc.key==='runner'&&fittingValue(fittingOwner(candidate,loc),'runner')!==fittingValue(fittingOwner(spec,loc),'runner'));
    const geometry=resized?buildConfiguredWardrobeRuns(candidate,lang):assembly;
    return {geometry,geometrySpec:resized?candidate:spec,hardware:buildConfiguredHardware(candidate,geometry.parts)};
  }
  // Validate all selected products in a single workshop pass for the common case.
  const candidate=automatic.reduce((state,loc)=>fittingSelection(state,loc,loc.value),spec);
  const checked=evaluate(candidate);
  if(!checked.hardware.issues.length){
    // Panel drilling can change even when stock dimensions match. Reuse only a
    // geometry built from precisely the spec that passed the hardware check.
    if(checked.geometrySpec===candidate)onValidatedAssembly?.({...checked.geometry,hardware:checked.hardware});
    return candidate;
  }
  // An unusual roof, shaped board or neighbouring fixing may invalidate one fitting.
  // Reintroduce candidates individually, keeping the original manual selections and diagnostics.
  let accepted=automatic.reduce((state,loc)=>fittingSelection(state,loc,undefined),spec);
  const issueKey=issue=>JSON.stringify([issue.code,issue.partId,issue.bay]);
  const baseline=new Set(evaluate(accepted).hardware.issues.map(issueKey));
  for(const loc of automatic){
    if(!loc.value)continue;
    const next=fittingSelection(accepted,loc,loc.value);
    if(evaluate(next).hardware.issues.every(issue=>baseline.has(issueKey(issue))))accepted=next;
  }
  return automatic.every(loc=>fittingValue(fittingOwner(accepted,loc),loc.key)===fittingValue(fittingOwner(spec,loc),loc.key))?spec:accepted;
}

export function planWardrobeFittings(spec,{side,index,lang,parts}) {
  const isReturn=side==='return',run=isReturn?spec.returnWing:spec;
  const bay=run?.bays[index];
  if(!bay)return null;
  const before=buildConfiguredHardware(spec,parts);
  if(before.issues.length)return {blocked:before.issues[0]};

  const changes=[],unavailable=[];
  let current={spec,parts,plan:before};
  const eligible=key=>unset(key==='joinery'?spec.joinery:bay.hardware?.[key]);
  const check=(key,options)=>{
    let issue;
    for(const option of options){
      const value=option.id;
      const location={side,index,key};
      const candidate=fittingSelection(current.spec,location,value,wardrobeFittingMode(spec,location));
      try{
        const geometry=key==='runner'||key==='joinery'?buildConfiguredWardrobe(candidate,lang):current.parts;
        const plan=buildConfiguredHardware(candidate,geometry);
        if(plan.issues.length){issue??=plan.issues[0];continue;}
        if(!plan.items.some(item=>item.quantity>(current.plan.items.find(previous=>previous.code===item.code)?.quantity??0))){
          if(key==='hinge')issue??=plan.hingeReviews.find(r=>r.bay===index+1&&(r.run==='return')===isReturn);
          continue;
        }
        changes.push({key,value,caption:option.name});
        current={spec:candidate,parts:geometry,plan};
        return;
      }catch(error){
        if(!(error instanceof RangeError))throw error;
        issue??={code:error.code};
      }
    }
    unavailable.push({key,issue});
  };
  if(eligible('joinery')&&acceptsCarcassJoinery(spec))check('joinery',[{id:'zikon-808',name:'WOW Zikon 808 / 810'}]);
  if(bay.doors&&eligible('hinge'))check('hinge',bay.leafMaterials?.some(m=>m!=='wood')?[{id:frameHinge,name:'Blum CLIP top · 95° / 110°'}]:[{id:'blum-clip-110-inserta',name:'Blum CLIP top BLUMOTION 110° INSERTA'}]);
  if(bay.drawers&&eligible('runner')){
    check('runner',sametRunners.filter(runner=>runner.minDepth<=spec.depth).reverse());
  }
  const shelfPrefix=(isReturn?'wing-':'')+'bay-'+(index+1)+'-shelf-';
  if(eligible('shelfSupport')&&current.parts.some(p=>p.shelfRole==='movable'&&p.id.startsWith(shelfPrefix))){
    if(spec.endAngle||['front','back'].includes(spec.atticRoof?.lowSide))unavailable.push({key:'shelfSupport',issue:{code:'shelfPinShape'}});
    else check('shelfSupport',[{id:mesanShelfPin.id,name:'Mesan · '+mesanShelfPin.code+' · Ø5 mm'}]);
  }
  const additions=current.plan.items.flatMap(item=>{
    const quantity=item.quantity-(before.items.find(previous=>previous.code===item.code)?.quantity??0);
    return quantity>0?[{code:item.code,quantity}]:[];
  });
  return {...current,changes,unavailable,additions};
}
