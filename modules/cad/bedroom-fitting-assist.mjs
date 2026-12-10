import {buildConfiguredWardrobe,buildConfiguredHardware} from './bedroom-corner.mjs?v=573';
import {sametRunners,wardrobeHingeCount} from './bedroom-hardware.mjs?v=584';
import {mesanShelfPin} from './bedroom-shelf-pin.mjs?v=573';
import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';

const unset=value=>!value||value==='none';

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

// Use the actual rail mounting faces. Corner geometry carries the original local poses.
function automaticBayChoices(run,index,lookup){
  const bay=run.bays[index],n=index+1,prefix='bay-'+n+'-';
  const doorLeaves=Array.from({length:bay.doors},(_,i)=>lookup(prefix+'door-'+(i+1)));
  const drawers=Array.from({length:bay.drawers},(_,i)=>prefix+'drawer-'+(i+1)+'-');
  const hidden=drawers.some(id=>!lookup(id+'front')?.previewExternalDrawer);
  const hinge=doorLeaves.length&&!hidden&&bay.doorMotion!=='bifold'&&
    doorLeaves.every(door=>door&&door.fabrication!==false&&wardrobeHingeCount(door)>0);
  let runner;
  if(drawers.length&&!(bay.doors&&hidden)){
    const y=part=>(part.wardrobeLocalPose??part.pose).origin[1];
    const sides=[lookup('upright-'+n),lookup('upright-'+(n+1))];
    const front=Math.max(...sides.map(y)),rear=Math.min(...sides.map(part=>y(part)+part.width));
    const available=Math.min(...drawers.map(id=>rear-(lookup(id+'front').previewExternalDrawer?front:Math.max(front,y(lookup(id+'bottom'))))));
    runner=sametRunners.findLast(profile=>profile.minDepth<=available+.001)?.id;
  }
  const shelves=bay.shelves>Number(bridgedLoft(run.bays,index)||bridgedLoft(run.bays,index-1));
  return {hinge:hinge?'blum-clip-110-inserta':undefined,runner,shelfSupport:shelves?mesanShelfPin.id:undefined};
}

export function resolveWardrobeFittings(spec,lang='en'){
  const parts=buildConfiguredWardrobe(spec,lang),byId=new Map(parts.map(p=>[p.id,p]));
  const automatic=[];
  if(wardrobeFittingMode(spec,{key:'joinery'})==='auto')automatic.push({key:'joinery',value:'zikon-808'});
  const stockShelves=!(spec.endAngle||['front','back'].includes(spec.atticRoof?.lowSide));
  const fixedShelves=spec.joineryShelves&&(automatic.length||spec.joinery==='zikon-808');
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
  if(!automatic.length)return spec;
  function hardware(candidate){
    const fixedShelfFit=spec.joineryShelves&&(candidate.joinery==='zikon-808')!==(spec.joinery==='zikon-808');
    const resized=fixedShelfFit||automatic.some(loc=>loc.key==='runner'&&fittingValue(fittingOwner(candidate,loc),'runner')!==fittingValue(fittingOwner(spec,loc),'runner'));
    return buildConfiguredHardware(candidate,resized?buildConfiguredWardrobe(candidate,lang):parts);
  }
  // Validate all selected products in a single workshop pass for the common case.
  const candidate=automatic.reduce((state,loc)=>fittingSelection(state,loc,loc.value),spec);
  if(!hardware(candidate).issues.length)return candidate;
  // An unusual roof, shaped board or neighbouring fixing may invalidate one fitting.
  // Reintroduce candidates individually, keeping the original manual selections and diagnostics.
  let accepted=automatic.reduce((state,loc)=>fittingSelection(state,loc,undefined),spec);
  const issueKey=issue=>JSON.stringify([issue.code,issue.partId,issue.bay]);
  const baseline=new Set(hardware(accepted).issues.map(issueKey));
  for(const loc of automatic){
    if(!loc.value)continue;
    const next=fittingSelection(accepted,loc,loc.value);
    if(hardware(next).issues.every(issue=>baseline.has(issueKey(issue))))accepted=next;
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
        if(!plan.items.some(item=>item.quantity>(current.plan.items.find(previous=>previous.code===item.code)?.quantity??0)))continue;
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
  if(eligible('joinery'))check('joinery',[{id:'zikon-808',name:'WOW Zikon 808 / 810'}]);
  if(bay.doors&&eligible('hinge'))check('hinge',[{id:'blum-clip-110-inserta',name:'Blum CLIP top BLUMOTION 110° INSERTA'}]);
  if(bay.drawers&&eligible('runner')){
    check('runner',sametRunners.filter(runner=>runner.minDepth<=spec.depth).reverse());
  }
  if((bay.shelves||bay.moduleLayout)&&eligible('shelfSupport')&&!(current.spec.joinery==='zikon-808'&&spec.joineryShelves)){
    if(spec.endAngle||['front','back'].includes(spec.atticRoof?.lowSide))unavailable.push({key:'shelfSupport',issue:{code:'shelfPinShape'}});
    else check('shelfSupport',[{id:mesanShelfPin.id,name:'Mesan · '+mesanShelfPin.code+' · Ø5 mm'}]);
  }
  const additions=current.plan.items.flatMap(item=>{
    const quantity=item.quantity-(before.items.find(previous=>previous.code===item.code)?.quantity??0);
    return quantity>0?[{code:item.code,quantity}]:[];
  });
  return {...current,changes,unavailable,additions};
}
