import {staraxLift} from './bedroom-starax-lift.mjs?v=585';
import {wardrobeLiftSite} from './bedroom-wardrobe.mjs?v=592';
import {hafeleRailSocket,ovalRail} from './bedroom-rail-socket.mjs?v=587';
import {wardrobeLedProfiles} from './bedroom-led-profiles.mjs?v=585';
import {returnSpec} from './bedroom-corner.mjs?v=592';
import {ayderShelfPin,symShelfPin} from './bedroom-shelf-pin.mjs?v=591';

export function wardrobeSupply(parts,spec,plan){
  const purchased=parts.filter(part=>['brushed-aluminium','smoked-glass','mirror'].includes(part.finish)).map(part=>({
    partId:part.id,item:part.finish==='mirror'?'mirrored-door-assembly':part.finish==='smoked-glass'?'aluminium-smoked-glass-door-assembly':'aluminium-front',quantity:part.quantity,
    nominalWidthMm:part.width,nominalHeightMm:part.height,sheetCut:false,
    ...(part.finish==='smoked-glass'?{installation:'Order the complete framed glazing assembly to the nominal leaf dimensions. Select profile-compatible hinges from the supplier template.'}:{})
  }));
  const liftsForReview=[];
  for(const [run,assembly] of [['main',spec],['return',spec.returnWing?returnSpec(spec):null]]){
    if(!assembly)continue;
    const top=parts.find(part=>part.id===(run==='main'?'top':'wing-top'));
    const locations=new Map();
    for(const {key,bay,length,profile,temperature=3000} of top?.previewLedFixtures??[]){
      const id=key+'/'+temperature+'/'+profile;
      if(!locations.has(id))locations.set(id,{key,temperature,profile,strips:[]});
      locations.get(id).strips.push({bay:bay+1,nominalLengthMm:Math.round(length)});
    }
    const codes={3000:'warm-led-strip',4000:'neutral-led-strip',5000:'cool-white-led-strip'};
    for(const {key,temperature,profile,strips} of locations.values()){
      const {code,source}=wardrobeLedProfiles[profile],location=key==='top'?'under-top-front':key;
      purchased.push({item:codes[temperature],quantity:1,run,temperatureK:temperature,
        bays:[...new Set(strips.map(strip=>strip.bay))],location,stripCount:strips.length,strips,
        installation:'Size the strip kit for the selected bays. Confirm wiring and drivers with the supplier.'});
      purchased.push({item:'led-aluminium-profile',code,profile,source,quantity:strips.length,run,location,strips,
        installation:'Fit an opal diffuser and end caps. Confirm cut and mounting details with the extrusion supplier.'});
    }
    assembly.bays.forEach((bay,i)=>{
      if(bay.rail&&bay.railAccessory===staraxLift.id){
        const site=wardrobeLiftSite(assembly,i),partId=(run==='return'?'wing-':'')+'bay-'+(i+1)+'-starax-lift';
        if(site.ok&&parts.some(part=>part.id===partId)){
          purchased.push({item:staraxLift.sku,quantity:1,run,bay:i+1,partId,nominalWidthMm:site.width,nominalHeightMm:staraxLift.height,
            sheetCut:false,retailerSku:staraxLift.retailerSku,barcode:staraxLift.barcode,instructions:staraxLift.instructions,
            source:staraxLift.source,retailer:staraxLift.retailer,installation:'Install both side mechanisms with the supplier template. Check forward travel on site.'});
        }else liftsForReview.push({run,bay:i+1,requested:staraxLift.sku,reason:site.reason??'missing-part',ordered:false,
          clearWidthMm:site.width,clearDepthMm:site.depth,clearHeightMm:site.height,instructions:staraxLift.instructions});
      }
      if(bay.doorMotion==='bifold')purchased.push({item:'bi-fold-track-and-hinge-kit',quantity:1,run,bay:i+1,
        installation:'Match the kit to the pair width and weight. Use the kit manufacturer drilling and installation template.'});
    });
  }
  for(const rail of parts.filter(p=>p.id.endsWith('-rail'))){
    purchased.push({item:'hanging-rail',sku:ovalRail.tube,partId:rail.id,quantity:rail.quantity,nominalWidthMm:rail.thickness,
      sectionMm:[ovalRail.width,ovalRail.height],assemblyClearancePerEndMm:ovalRail.endClearance,source:ovalRail.tubeSource});
    if(rail.railSocket===hafeleRailSocket.id){
      purchased.push({item:hafeleRailSocket.socket,partId:rail.id,quantity:2*rail.quantity,source:hafeleRailSocket.source,
        drawing:hafeleRailSocket.drawing,fastening:'pinned',sheetCut:false,
        mounting:'One pinned socket per end. Confirm the locating pin, retaining fastener and bore on the supplied fitting before machining. Trial-fit the tube before final cutting.'},
        {item:'pinned-socket-retaining-screw-to-confirm',partId:rail.id,quantity:2*rail.quantity,
          status:'verify-on-sample',mounting:'One fixing position per socket. Confirm screw type and panel suitability against the actual fitting.'});
    }else{
      purchased.push({item:ovalRail.socket,partId:rail.id,quantity:2*rail.quantity,source:ovalRail.drawing,
        mounting:'Two side-panel sockets per rail. Use two screws per socket at 32 mm centres. Select screw and pilot for panel stock; verify cut allowance on the installed pair.'},
        {item:'rail-socket-fixing-screw',partId:rail.id,quantity:4*rail.quantity});
    }
  }
  for(const pin of [ayderShelfPin,symShelfPin]){
    const row=plan.items.find(it=>it.code===pin.code);
    if(!row)continue;
    purchased.push({item:pin.code,quantity:row.quantity,retailerSku:pin.retailerSku,barcode:pin.barcode,
      source:pin.source,retailer:pin.retailer,sheetCut:false});
  }
  const accessories=[...purchased.map(p=>[p.item,p.partId||'',p.quantity,p.nominalWidthMm||'',p.nominalHeightMm||'']),
    ...plan.items.filter(p=>p.code!==ayderShelfPin.code&&p.code!==symShelfPin.code).map(p=>[p.code,'',p.quantity,'',''])];
  return {purchased,liftsForReview,accessories};
}

// A framed door, lift and hanging tube have a physical CAD part. Their other
// fittings may reference that same part ID as a host, so match the item as well.
const modeledItems=new Set(['mirrored-door-assembly','aluminium-smoked-glass-door-assembly','aluminium-front','hanging-rail',staraxLift.sku]);
export function factorySupplyCards(cards,parts,spec,plan,inventory=wardrobeSupply(parts,spec,plan)){
  const modeled=new Set(cards.filter(c=>!c.cut).map(c=>c.part.id));
  const components=new Map(),catalogued=new Set(),modeledCodes=new Map();
  function add(code,label,qty,w,h){
    const key=JSON.stringify([code,w??null,h??null]);
    let card=components.get(key);
    if(!card){
      const dims=[w,h].filter(Number.isFinite).join('x');
      const id='supply:'+encodeURIComponent(code)+(dims?':'+dims:'');
      card={purchaseOnly:true,cut:false,quantity:0,width:w??0,height:h??0,operations:[],bands:[],mates:[],stage:'interior',
        part:{id,name:label,code,type:'purchased'}};
      components.set(key,card);
    }
    card.quantity+=qty;
  }
  for(const p of inventory.purchased){
    const code=p.code||p.sku||p.item;
    catalogued.add(p.item);catalogued.add(code);
    if(modeled.has(p.partId)&&modeledItems.has(p.item)){
      modeledCodes.set(p.partId,code);continue;
    }
    add(code,code===p.item?p.item:p.item+' · '+code,p.quantity,p.nominalWidthMm,p.nominalHeightMm);
  }
  for(const item of plan.items)if(!catalogued.has(item.code))add(item.code,item.code,item.quantity);
  const modeledCards=cards.map(c=>modeledCodes.has(c.part.id)?{...c,part:{...c.part,code:modeledCodes.get(c.part.id)}}:c);
  return [...modeledCards,...components.values()];
}
