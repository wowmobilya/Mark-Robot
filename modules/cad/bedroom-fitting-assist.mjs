import {buildConfiguredWardrobe,buildConfiguredHardware} from './bedroom-corner.mjs?v=573';
import {sametRunners} from './bedroom-hardware.mjs?v=573';
import {mesanShelfPin} from './bedroom-shelf-pin.mjs?v=573';

const unset=value=>!value||value==='none';

export function planWardrobeFittings(spec,{side,index,lang,parts}) {
  const isReturn=side==='return',run=isReturn?spec.returnWing:spec;
  const bay=run?.bays[index];
  if(!bay)return null;
  const before=buildConfiguredHardware(spec,parts);
  if(before.issues.length)return {blocked:before.issues[0]};

  const changes=[],unavailable=[];
  let current={spec,parts,plan:before};
  const check=(key,options)=>{
    let issue;
    for(const option of options){
      const value=option.id;
      const candidate=key==='joinery'?{...current.spec,joinery:value}:withBay(current.spec,side,index,key,value);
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
  if(unset(spec.joinery))check('joinery',[{id:'zikon-808',name:'WOW Zikon 808 / 810'}]);
  if(bay.doors&&unset(bay.hardware?.hinge))check('hinge',[{id:'blum-clip-110-inserta',name:'Blum CLIP top BLUMOTION 110° INSERTA'}]);
  if(bay.drawers&&unset(bay.hardware?.runner)){
    check('runner',sametRunners.filter(runner=>runner.minDepth<=spec.depth).reverse());
  }
  if((bay.shelves||bay.moduleLayout)&&unset(bay.hardware?.shelfSupport)&&!(current.spec.joinery==='zikon-808'&&spec.joineryShelves)){
    if(spec.endAngle||['front','back'].includes(spec.atticRoof?.lowSide))unavailable.push({key:'shelfSupport',issue:{code:'shelfPinShape'}});
    else check('shelfSupport',[{id:mesanShelfPin.id,name:'Mesan · '+mesanShelfPin.code+' · Ø5 mm'}]);
  }
  const additions=current.plan.items.flatMap(item=>{
    const quantity=item.quantity-(before.items.find(previous=>previous.code===item.code)?.quantity??0);
    return quantity>0?[{code:item.code,quantity}]:[];
  });
  return {...current,changes,unavailable,additions};
}

function withBay(spec,side,index,key,value) {
  const run=side==='return'?spec.returnWing:spec;
  const bays=run.bays.map((bay,i)=>index===i?{...bay,hardware:{...bay.hardware,[key]:value}}:bay);
  return side==='return'?{...spec,returnWing:{...run,bays}}:{...spec,bays};
}
