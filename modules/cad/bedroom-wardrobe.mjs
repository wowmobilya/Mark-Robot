import {staraxLift,staraxLiftFit} from './bedroom-starax-lift.mjs?v=585';
import {validBackMachining,backSegmentation,backShoulder,wardrobeBackThickness} from './bedroom-rebate.mjs?v=592';
import {hafeleRailSocket,ovalRail} from './bedroom-rail-socket.mjs?v=587';
import {wardrobeLedProfiles,ledProfileAt} from './bedroom-led-profiles.mjs?v=585';
import {validAttic,atticProfile,fitAtticCarcass,addAtticCleats} from './bedroom-attic.mjs?v=592';
import {supplierFinishes} from './bedroom-suppliers.mjs?v=555';
import {wardrobeBackDecors} from './bedroom-back-decors.mjs?v=591';
import {validEndAngle,shapeWardrobeEnd,endSetback} from './bedroom-end-angle.mjs?v=538';
import {gridLayoutById,matchingGridLayout,resolveWardrobeStations} from './bedroom-module-library.mjs?v=555';
import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';
import {validJoinerySpec} from './bedroom-joinery.mjs?v=592';
import {findSmartSlide} from './bedroom-concealed-runner.mjs?v=595';
import {buildWardrobeHardware,validWardrobeSelection,fitsWardrobeRunner,findSametRunner} from './bedroom-hardware.mjs?v=595';
/* Native Mark CAD solids, in millimetres. X spans the front, +Y points
   towards the back panel and +Z points up. Dimensions are the outside envelope. */
export const wardrobeLimits = Object.freeze({
  width:[250,4800], height:[600,3000], depth:[280,1000],
  bays:[1,6], shelves:[0,8], drawers:[0,6], doors:[0,2], weight:[0.5,2]
});
export const wardrobeFinishes = Object.freeze(['plywood','oak','turkish-walnut','american-walnut','smoked-walnut','matte-greige','matte-ivory','matte-graphite','matte-sage','matte-rose',...Object.keys(supplierFinishes)]);
export const defaultWardrobeBackFinish='melamine-white';
export const wardrobeBackFinishes=Object.freeze([defaultWardrobeBackFinish,...Object.keys(wardrobeBackDecors),...wardrobeFinishes]);

export const wardrobePlinth={height:65,frontSetback:35,sideSetback:9};

export function defaultWardrobe() {
  return {width:1800,height:2200,depth:600,back:true,backFinish:defaultWardrobeBackFinish,interiorFinish:'plywood',exteriorFinish:'matte-greige',
    bays:[
      {weight:1,shelves:1,drawers:0,doors:1,rail:true},
      {weight:1,shelves:3,drawers:2,doors:1,rail:false},
      {weight:1,shelves:1,drawers:0,doors:1,rail:true}
    ]};
}

const names={
  'raw-mdf':['Raw MDF','MDF خام','Ham MDF','MDF brut','Необлицованный МДФ'],
  'melamine-white':['Neutral white','أبيض محايد','Nötr beyaz','Blanc neutre','Нейтральный белый'],
  wardrobe:['Wardrobe','خزانة ملابس','Gardırop','Armoire','Шкаф'],
  bay:['Bay','خانة','Bölme','Module','Секция'],
  top:['Top','سقف','Üst tabla','Dessus','Верх'],
  base:['Base','قاعدة','Taban','Socle','Дно'],
  plinth:['Recessed plinth','الكاصة الراجعة','Geri çekilmiş baza','Socle en retrait','Утопленный цоколь'],
  bearer:['Plinth support','دعامة الكاصة','Baza desteği','Appui du socle','Опора цоколя'],
  back:['Back panel','لوح خلفي','Arkalık','Panneau arrière','Задняя стенка'],
  side:['Side panel','جانب الخزانة','Yan panel','Joue','Боковина'],
  divider:['Divider','فاصل','Dikme','Séparation','Перегородка'],
  shelf:['Shelf','رف','Raf','Tablette','Полка'],
  rail:['Hanging rail','قضيب تعليق','Askı borusu','Tringle','Штанга'],
  door:['Door','باب','Kapak','Porte','Дверь'],
  drawer:['Drawer','درج','Çekmece','Tiroir','Ящик'],
  front:['Drawer front','واجهة الدرج','Çekmece cephesi','Façade','Фасад'],
  boxFront:['Inner front','مقدمة الصندوق','Ön kayıt','Avant du coffre','Передняя стенка'],
  boxBack:['Box back','خلفية الصندوق','Arka kayıt','Arrière du coffre','Задняя стенка ящика'],
  boxSide:['Box side','جانب الصندوق','Çekmece yanı','Côté du coffre','Боковина ящика'],
  bottom:['Drawer bottom','قاع الدرج','Çekmece tabanı','Fond du tiroir','Дно ящика'],
  plywood:['Plywood','خشب رقائقي','Kontrplak','Contreplaqué','Фанера'],
  oak:['Oak','بلوط','Meşe','Chêne','Дуб'],
  'turkish-walnut':['Turkish walnut','جوز تركي','Türk cevizi','Noyer de Turquie','Турецкий орех'],
  'smoked-walnut':['Smoked walnut','جوز مدخّن','Füme ceviz','Noyer fumé','Дымчатый орех'],
  'american-walnut':['American walnut','جوز أمريكي','Amerikan cevizi','Noyer américain','Американский орех'],
    'matte-greige':["Warm greige", "غريج دافئ", "Sıcak grej", "Grège chaud", "Тёплый серо-бежевый"],
    'matte-ivory':["Ivory", "عاجي", "Fildişi", "Ivoire", "Слоновая кость"],
    'matte-graphite':["Graphite", "غرافيت", "Grafit", "Graphite", "Графит"],
    'matte-rose':["Dusty rose", "وردي مطفي", "Pudra", "Rose poudré", "Пыльная роза"],
    'matte-sage':["Sage", "أخضر مريمي", "Adaçayı", "Sauge", "Шалфей"],
    'smoked-glass':['Aluminium and smoked glass door','ضلفة ألمنيوم وزجاج دخاني','Alüminyum çerçeveli füme cam kapak','Vantail aluminium et verre fumé','Дверца с алюминиевой рамой и дымчатым стеклом'],
    'brushed-aluminium':["Aluminium front (purchased)", "واجهة ألمنيوم جاهزة", "Hazır alüminyum kapak", "Façade aluminium achetée", "Покупной алюминиевый фасад"],
  mirror:['Mirrored door assembly','ضلفة مرآة جاهزة','Aynalı kapak','Porte miroir équipée','Зеркальная дверца в сборе'],
  metal:['Aluminium','ألمنيوم','Alüminyum','Aluminium','Алюминий']
};
function invalid(code) {
  const error=new RangeError(code);
  error.code=code;
  throw error;
}
function inRange(key,value,integer=false) {
  const [min,max]=wardrobeLimits[key];
  return Number.isFinite(value)&&value>=min&&value<=max&&(!integer||Number.isInteger(value));
}

const lightingPosition=/^(?:top|left|right|shelf-[1-8])$/;
export const wardrobeLedTemperatures=Object.freeze([3000,4000,5000]);

export function wardrobeLightMounts(parts,bay){
  const top=parts.find(p=>p.id==='top'),left=parts.find(p=>p.id==='upright-'+(bay+1)),right=parts.find(p=>p.id==='upright-'+(bay+2));
  if(!top||!left||!right)return [];
  const start=left.pose.origin[0]+left.thickness+9,end=right.pose.origin[0]-9;
  // A loft shelf can span two bays while its panel ID belongs to only one.
  const shelves=parts.filter(part=>{
    if(!/^bay-\d+-shelf-\d+$/.test(part.id))return false;
    const [x]=part.pose.origin;
    return x<end&&x+part.width>start;
  }).sort((a,b)=>a.pose.origin[2]-b.pose.origin[2]);
  const prefix='bay-'+(bay+1)+'-';
  const dividers=parts.filter(p=>p.id.startsWith(prefix+'cubby-divider-'));
  const cleats=top.pose.rotation[0]?parts.filter(p=>p.id.startsWith(prefix+'roof-cleat-')):[];
  const horizontal=(panel,key)=>{
    const [x,y,z]=panel.pose.origin;
    const a=Math.max(start,x+8),b=Math.min(end,x+panel.width-8);
    // Put the whole strip behind the deepest part of a sloping front.
    const front=panel.points?Math.max(panel.points[0][1],panel.points[1][1]):0;
    const mount={key,host:panel.id,center:[(a+b)/2,y+front+35,z-2],axis:[1,0,0],normal:[0,0,-1],length:b-a,
      beam:[0,.362,-.932],reach:key==='top'?1.08:.56};
    // Leave 1 mm each side of a divider or depthwise roof cleat. One
    // selectable shelf can require several physical LED channels.
    for(const support of panel===top?cleats:dividers){
      const [sx,,sz]=support.pose.origin;
      if(panel!==top&&Math.abs(sz+support.height-z)>.001)continue;
      mount.spans=(mount.spans??[[a,b]]).flatMap(([lo,hi])=>[
        [lo,Math.min(hi,sx-1)],[Math.max(lo,sx+support.thickness+1),hi]
      ]).filter(([lo,hi])=>hi-lo>=40);
    }
    if(mount.spans)mount.length=mount.spans.reduce((sum,[lo,hi])=>sum+hi-lo,0);
    return mount;
  };
  const side=(key,panel,sign)=>{
    const [x,y,z]=panel.pose.origin;
    const available=top.pose.rotation[0]&&panel.type==='outline'?panel.points[3][1]+(panel.points[2][1]-panel.points[3][1])*36/panel.width:panel.height;
    const mid=z+available*.58,length=Math.min(900,available*.54),end=mid+length/2;
    const bankTop=parts.filter(p=>p.id.startsWith('bay-'+(bay+1)+'-drawer-')&&/-\d+-front$/.test(p.id))
      .reduce((highest,p)=>Math.max(highest,p.pose.origin[2]+p.height),z);
    let start=Math.max(mid-length/2,bankTop+2);
    const spans=[];
    for(const shelf of shelves){
      const shelfZ=shelf.pose.origin[2];
      if(shelfZ-1>end)break;
      if(shelfZ-1-start>=40)spans.push([start,shelfZ-1]);
      start=Math.max(start,shelfZ+shelf.thickness+1);
    }
    if(end-start>=40)spans.push([start,end]);
    return {key,host:panel.id,center:[x+(sign>0?panel.thickness+2:-2),y+36,mid],axis:[0,0,1],normal:[sign,0,0],spans,
      length:spans.reduce((sum,[low,high])=>sum+high-low,0),beam:[.87*sign,.35,-.34],reach:.7};
  };
  const overhead=horizontal(top,'top');
  if(top.pose.rotation[0]){
    const angle=top.pose.rotation[0]*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const [,y,z]=top.pose.origin;
    overhead.center=[(start+end)/2,y+45*c+2*s,z+45*s-2*c];
    overhead.axis=[1,0,0];overhead.normal=[0,s,-c];overhead.beam=[0,.362*c+.932*s,.362*s-.932*c];
  }
  if(top.pose.rotation[1]){
    const angle=-top.pose.rotation[1]*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const mx=(start+end)/2;
    overhead.center=[mx+s*2,top.pose.origin[1]+45,top.pose.origin[2]+(mx-top.pose.origin[0])*s/c-2*c];
    overhead.axis=[c,0,s];overhead.normal=[s,0,-c];overhead.length=(end-start)/c;
    overhead.beam=[s*.932,.362,-c*.932];
  }
  return [overhead,side('left',left,1),side('right',right,-1),
    ...shelves.map((panel,index)=>horizontal(panel,'shelf-'+(index+1)))].filter(item=>item.length>=40);
}

// Seat a pull-down lift only in a single clear hanging opening. The 10 mm
// front setback is from the manufacturer's A-2 installation drawing.
export function wardrobeLiftSite(spec,index){
  const bay=spec.bays[index],gauge=18;
  if(!bay||bay.doors||spec.endAngle||spec.atticRoof||bridgedLoft(spec.bays,index)||bridgedLoft(spec.bays,index-1))return {ok:false,reason:'layout'};
  const availableWidth=spec.width-(spec.bays.length+1)*gauge;
  const width=availableWidth*(bay.weight??1)/spec.bays.reduce((sum,b)=>sum+(b.weight??1),0);
  const faceY=spec.bays.some(b=>b.doors||gridLayoutById(b.moduleLayout)?.external)?20:0;
  const depth=spec.depth-faceY-(spec.back?(backShoulder(spec.backPanel)??wardrobeBackThickness(spec)):0);
  const bodyHeight=spec.height-(spec.baseStyle==='recessed'?wardrobePlinth.height:0);
  let stations;
  try{stations=resolveWardrobeStations({...bay,rail:true},bodyHeight,gauge);}catch{return {ok:false,reason:'layout'};}
  const {rails,shelves,drawers,dividers=[]}=stations;
  if(rails.length!==1||dividers.length)return {ok:false,reason:'layout'};
  const ceiling=Math.min(bodyHeight-gauge,...shelves.filter(z=>z>rails[0]));
  const floor=Math.max(gauge,...shelves.filter(z=>z<rails[0]).map(z=>z+gauge),...drawers.map(d=>d.z+d.pitch));
  const height=ceiling-floor;
  const hangerClearance=25;
  const sideLight=(bay.led??spec.led)&&bay.ledMounts?.some(key=>key==='left'||key==='right');
  const fit=sideLight?{ok:false,reason:'side-light'}:staraxLiftFit({width,depth,height:height-hangerClearance});
  return {...fit,width,depth,height,front:faceY+10,bottom:ceiling-hangerClearance-staraxLift.height};
}

export function buildWardrobe(spec,lang='en') {
  if(!spec||(spec.boardStock!==undefined&&!['mdf','raw-mdf','particleboard'].includes(spec.boardStock))||!validEndAngle(spec)||!validAttic(spec)||!validJoinerySpec(spec)||!['width','depth','height'].every(key=>inRange(key,spec[key]))||
    (spec.baseStyle!==undefined&&!['straight','recessed'].includes(spec.baseStyle))||(spec.led!==undefined&&typeof spec.led!=='boolean')||typeof spec.back!=='boolean'||!Array.isArray(spec.bays)||!inRange('bays',spec.bays.length,true)||
    ![spec.interiorFinish,spec.exteriorFinish].every(f=>wardrobeFinishes.includes(f)))invalid('size');
  if(spec.backPanel!==undefined&&(!spec.back||!validBackMachining(spec,spec.backPanel)))invalid('backRebate');
  if(spec.backFinish!==undefined&&!wardrobeBackFinishes.includes(spec.backFinish))invalid('backFinish');
  if(spec.backThicknessMm!==undefined&&![4.5,8].includes(spec.backThicknessMm))invalid('backThickness');
  if(spec.shelfConstruction!==undefined&&spec.shelfConstruction!=='auto')invalid('size');
  for(const bay of spec.bays){
    if(!bay||(bay.railSocket!==undefined&&bay.railSocket!==hafeleRailSocket.id)||(bay.railAccessory!==undefined&&bay.railAccessory!==staraxLift.id)||(bay.shelfConstruction!==undefined&&!['auto','fixed','movable'].includes(bay.shelfConstruction))||(bay.moduleLayout!==undefined&&!matchingGridLayout(bay))||(bay.led!==undefined&&typeof bay.led!=='boolean')||
      (bay.ledTemperature!==undefined&&!wardrobeLedTemperatures.includes(bay.ledTemperature))||
      (bay.ledProfile!==undefined&&bay.ledProfile!=='auto'&&!Object.hasOwn(wardrobeLedProfiles,bay.ledProfile))||
      (bay.ledMounts!==undefined&&(!Array.isArray(bay.ledMounts)||bay.ledMounts.length>11||new Set(bay.ledMounts).size!==bay.ledMounts.length||
        !bay.ledMounts.every(key=>typeof key==='string'&&lightingPosition.test(key))))||!['shelves','drawers','doors'].every(key=>inRange(key,bay[key],true))||
      (bay.frontDetail!==undefined&&!['plain','ribbed'].includes(bay.frontDetail))||
      (bay.doorMotion!==undefined&&(bay.doorMotion!=='bifold'||bay.doors!==2))||
      (bay.hingeSide!==undefined&&!['left','right'].includes(bay.hingeSide))||
      (bay.leafMaterials!==undefined&&(!Array.isArray(bay.leafMaterials)||bay.leafMaterials.length>2||!bay.leafMaterials.every(k=>['aluminium','smoked-glass','mirror','wood'].includes(k))))||
      typeof bay.rail!=='boolean'||!validWardrobeSelection(bay.hardware)||!inRange('weight',bay.weight===undefined?1:bay.weight))invalid('size');
  }

  const {width,depth,bays,back,interiorFinish,exteriorFinish,backFinish=defaultWardrobeBackFinish}=spec;
  const recessed=spec.baseStyle==='recessed',lift=recessed?wardrobePlinth.height:0,height=spec.height-lift;
  const language=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const label=key=>wardrobeBackDecors[key]?.label??supplierFinishes[key]?.label??names[key][language];
  const unit={id:'wardrobe',name:label('wardrobe')};
  const parts=[];
  let cutX=0;
  function add(id,name,shape,material,origin,rotation,finish){
    let stockLabel=label(material);
    if(finish && wardrobeFinishes.includes(finish) && spec.boardStock){
      if(spec.boardStock==='raw-mdf'){finish='raw-mdf';stockLabel=label('raw-mdf');}
      else{
        const substrate=spec.boardStock==='mdf'?'MDF':['Particleboard','لوح حبيبي','Yonga levha','Aggloméré','ДСП'][language];
        stockLabel=substrate+' · '+stockLabel;
      }
    }
    parts.push({id,name,...shape,quantity:1,x:cutX,y:0,material:stockLabel,pose:{origin,rotation},
      furnitureUnit:unit,...(finish?{finish}:{fabrication:false})});
    cutX+=(shape.width??shape.diameter)+35;
  }
  function panel(id,name,width,height,thickness,origin,rotation,finish){
    add(id,name,{type:'panel',width,height,thickness},finish,origin,rotation,finish);
  }
  function backSheet(id,name,w,h,t,origin){
    // Backing is separate sheet stock, including when the carcass is raw MDF.
    panel(id,name,w,h,t,origin,across,backFinish);
    const sheet=parts.at(-1);
    sheet.finish=backFinish;
    const stock=wardrobeBackDecors[backFinish]
      ?['Painted back panel','لوح ظهر مطلي','Boyalı arkalık','Dos peint','Окрашенная задняя стенка']
      :['Melamine-faced back panel','ظهر مكسو بالميلامين','Melamin kaplı arkalık','Dos mélaminé','Меламиновая задняя стенка'];
    sheet.material=stock[language]+' · '+label(backFinish);
    return sheet;
  }

  const flat=[0,0,0],across=[90,0,0],upright=[90,0,90];
  const gauge=18,backGauge=wardrobeBackThickness(spec),reveal=2;
  // Doors and carcass share an overall depth datum, including in a mixed open/closed design.
  const faceY=bays.some(b=>b.doors>0||gridLayoutById(b.moduleLayout)?.external)?gauge+reveal:0;
  const rebate=spec.backPanel,seat=rebate?.grooveDepthMm??rebate?.overlapMm??0,rearExtension=backShoulder(rebate)??0;
  const bodyDepth=depth-faceY-(back?(backShoulder(rebate)??backGauge):0);
  const attic=atticProfile(spec,gauge,lift,faceY,bodyDepth),insideHeight=height-2*gauge;
  panel('base',label('base'),width,bodyDepth+rearExtension,gauge,[0,faceY,0],flat,exteriorFinish);
  panel('top',label('top'),width,bodyDepth+rearExtension,gauge,[0,faceY,height-gauge],flat,exteriorFinish);
  const top=parts.at(-1);
  if(rebate){
    const rim=gauge-seat;
    const segmented=rebate.type==='melamine-rebate-4.5'&&rebate.splitMode!==undefined;
    const blanks=segmented?backSegmentation(spec).segments:[{leftMm:rim,rightMm:width-rim,count:1}];
    for(const blank of blanks){
      const suffix=blank.count>1?String(blank.index):'';
      const sheet=backSheet(suffix?'back-'+suffix:'back',label('back')+(suffix?' '+suffix:''),blank.rightMm-blank.leftMm,height-2*rim,backGauge,
        [blank.leftMm,depth-rearExtension+backGauge,rim]);
      if(segmented)sheet.backSegment=blank;
    }
  }else if(back)backSheet('back',label('back'),width,height,backGauge,[0,depth,0]);

  const weightSum=bays.reduce((sum,b)=>sum+(b.weight??1),0);
  const space=width-(bays.length+1)*gauge;
  let edge=0;
  for(const [index,bay] of bays.entries()){
    const clear=space*(bay.weight??1)/weightSum;
    if(clear<160-1e-7)invalid('bayWidth'); // normalised proportions may round an exact 160 down by a few ulps
    const first=index===0,last=index===bays.length-1;
    const x=edge+gauge,bayId='bay-'+(index+1)+'-',bayName=label('bay')+' '+(index+1)+' · ';
    const {shelves,rails,drawers,dividers=[],externalTop}=resolveWardrobeStations(bay,attic?attic.clear(x,x+clear)+gauge:height,gauge);
    const underLoft=bridgedLoft(bays,index-1),acrossLoft=bridgedLoft(bays,index);
    panel('upright-'+(index+1),label(first?'side':'divider')+' '+(index+1),underLoft?bodyDepth-12:bodyDepth+(first?rearExtension:0),underLoft?shelves.at(-1)-gauge:insideHeight,gauge,
      [edge,faceY+(underLoft?10:0),gauge],upright,first?exteriorFinish:interiorFinish);
    addAtticCleats(attic,{start:x,width:clear,bodyDepth,faceY,gauge},(i,w,h,origin)=>{
      const cleat=['Roof cleat','دعامة السقف المائل','Eğimli çatı kaydı','Traverse de pente','Опора ската'][language];
      panel(bayId+'roof-cleat-'+(i+1),bayName+cleat+' '+(i+1),w,h,gauge,origin,across,interiorFinish);
      return parts.at(-1);
    });
    const leafStart=first?reveal:edge+gauge/2+reveal/2;
    const leafEnd=last?width-reveal:x+clear+gauge/2-reveal/2;
    const policy=bay.shelfConstruction??spec.shelfConstruction;
    const centre=(attic?attic.clear(x,x+clear)+gauge:height)/2;
    // Layout preference only. Load, backing and wall anchoring need workshop verification.
    const brace=policy==='auto'&&(centre>=750||!back)?shelves.reduce((best,z)=>
      best===undefined||Math.abs(z-centre)<Math.abs(best-centre)?z:best,undefined):undefined;
    for(const [i,z] of shelves.entries()){
      const loft=i===shelves.length-1;
      if(underLoft&&loft)continue;
      const extension=acrossLoft&&loft?gauge+space*(bays[index+1].weight??1)/weightSum:0;
      const carriesDivider=dividers.some(divider=>Math.abs(divider.z-(z+gauge))<.01||Math.abs(divider.z+divider.height-z)<.01);
      const structural=policy&&(Boolean(extension)||carriesDivider||z===brace||policy==='fixed');
      const fixed=!attic&&spec.joinery==='zikon-808'&&(spec.joineryShelves||structural);
      const gap=fixed||structural?0:1;
      panel(bayId+'shelf-'+(i+1),bayName+label('shelf')+' '+(i+1),clear-2*gap+extension,bodyDepth-12,gauge,
        [x+gap,faceY+10,z],flat,interiorFinish);
      const shelf=parts.at(-1);
      shelf.shelfRole=fixed?'fixed':structural?'review':'movable';
      if(policy)shelf.shelfReason=extension?'bridge':carriesDivider?'divider':z===brace?'brace':fixed||structural?'chosen':'removable';
    }
    if(bay.rail&&bay.railAccessory===staraxLift.id){
      const site=wardrobeLiftSite(spec,index);
      if(site.ok)add(bayId+'starax-lift',bayName+'STARAX S-6014',{type:'panel',width:clear,height:staraxLift.depth,thickness:staraxLift.height},
        'metal',[x,site.front,site.bottom],flat);
    }else for(const [i,z] of rails.entries()){
      const pinned=bay.railSocket===hafeleRailSocket.id&&gauge>=hafeleRailSocket.minPanel;
      const endInset=(pinned?hafeleRailSocket.plate:ovalRail.plate)+ovalRail.endClearance;
      add(bayId+(i===0?'rail':'upper-rail'),bayName+label('rail'),{type:'rounded',radius:ovalRail.width/2,
        width:ovalRail.width,height:ovalRail.height,thickness:clear-2*endInset,...(pinned?{railSocket:hafeleRailSocket.id}:{})},
        'metal',[x+endInset,faceY+bodyDepth/2-ovalRail.width/2,z-ovalRail.height/2],upright);
    }
    for(const [i,divider] of dividers.entries()){
      panel(bayId+'cubby-divider-'+(i+1),bayName+label('divider')+' '+(i+1),bodyDepth-12,divider.height,gauge,
        [x+(clear-gauge)/2,faceY+10,divider.z],upright,interiorFinish);
    }

    for(const [i,{z,pitch,external}] of drawers.entries()){
      const id=bayId+'drawer-'+(i+1)+'-',name=bayName+label('drawer')+' '+(i+1)+' · ';
      const canFitSideRunner=!bay.doors||drawers.every(d=>d.external);
      const blum=bay.hardware?.runner==='blum-230m4500'&&canFitSideRunner&&fitsWardrobeRunner(bodyDepth);
      const standardBoxY=external?gauge:faceY+gauge+4;
      // A bridging loft shortens its shared supporting upright by 12 mm
      // while bringing its front datum back by 10 mm.
      const railFront=faceY+(underLoft||acrossLoft?10:0),railRear=faceY+bodyDepth-(underLoft||acrossLoft?2:0);
      // Overlay fronts place the box at the cabinet rail datum. For inset
      // fronts both members start at the recessed box datum.
      const sametBoxY=external?railFront:standardBoxY;
      const sametRunner=findSametRunner(bay.hardware?.runner);
      const samet=sametRunner&&canFitSideRunner&&railRear-Math.max(railFront,sametBoxY)+.001>=sametRunner.minDepth;
      const smartRunner=findSmartSlide(bay.hardware?.runner);
      const smart=smartRunner&&canFitSideRunner&&railRear-Math.max(railFront,sametBoxY)+.001>=smartRunner.minDepth;
      const boxY=samet||smart?sametBoxY:standardBoxY;
      const sideGauge=smart?smartRunner.sideThickness:blum?16:samet?sametRunner.sideThickness:12;
      const runGap=smart?smartRunner.sideClearance:blum?12.5:samet?sametRunner.sideClearance:13,baseGauge=smart?12:blum?16:6;
      const sideHeight=smart?pitch-50:bay.moduleLayout?Math.max(48,pitch-12-baseGauge-20):115;
      const boxX=x+runGap,boxWidth=clear-2*runGap;
      const boxLength=smart?smartRunner.drawerDepth:blum?450:samet?sametRunner.length:bodyDepth-gauge-24,sideZ=smart?z+30:z+12+baseGauge;
      const faceBase=external&&i===0?0:z;
      panel(id+'front',name+label('front'),external?leafEnd-leafStart:clear-4,z+pitch-faceBase-4,gauge,
        [external?leafStart:x+2,boxY,faceBase+2],across,exteriorFinish);
      if(external)parts.at(-1).previewExternalDrawer=true;
      const bottomZ=smart?sideZ+smartRunner.bottomRecess:z+12;
      panel(id+'bottom',name+label('bottom'),smart?boxWidth-2*sideGauge:boxWidth,smart?boxLength-2*sideGauge:boxLength,baseGauge,
        [boxX+(smart?sideGauge:0),boxY+(smart?sideGauge:0),bottomZ],flat,interiorFinish);
      if(samet||smart)parts.at(-1).previewDrawerTravel=smart?boxLength:sametRunner.travel;
      for(const [n,pos] of [boxX,boxX+boxWidth-sideGauge].entries()){
        panel(id+'side-'+(n+1),name+label('boxSide')+' '+(n+1),boxLength,sideHeight,sideGauge,
          [pos,boxY,sideZ],upright,interiorFinish);
      }
      const endZ=smart?bottomZ:sideZ,endHeight=sideHeight-(endZ-sideZ);
      panel(id+'box-front',name+label('boxFront'),boxWidth-2*sideGauge,endHeight,sideGauge,
        [boxX+sideGauge,boxY+sideGauge,endZ],across,interiorFinish);
      panel(id+'back',name+label('boxBack'),boxWidth-2*sideGauge,endHeight,sideGauge,
        [boxX+sideGauge,boxY+boxLength,endZ],across,interiorFinish);
    }

    // Leaves overlap half the shared upright, so adjacent bays can be operated independently.
    if(bay.doors){
      const left=leafStart,right=leafEnd;
      const leaf=(right-left-(bay.doors-1)*reveal)/bay.doors;
      for(let i=0;i<bay.doors;i++){
        const surface=bay.leafMaterials?.[i]||'wood';
        const doorTop=attic?.depthwise?attic.front:attic?Math.min(attic.surface(left),attic.surface(right),height):height;
        panel(bayId+'door-'+(i+1),bayName+label('door')+' '+(i+1),leaf,doorTop-externalTop-2*reveal,gauge,
          [left+i*(leaf+reveal),gauge,externalTop+reveal],across,surface==='aluminium'?'brushed-aluminium':surface==='wood'?exteriorFinish:surface);
        if(bay.frontDetail){
          parts.at(-1).frontDetail=surface==='wood'?bay.frontDetail:'plain';
          parts.at(-1).pullStyle='long-brass';
        }
        if(bay.doorMotion)parts.at(-1).doorMotion=bay.doorMotion;
        if(bay.doors===1&&bay.hingeSide==='right')parts.at(-1).hingeSide='right';
        if(surface!=='wood')parts.at(-1).fabrication=false;
      }
    }
    edge=x+clear;
  }
  panel('upright-'+(bays.length+1),label('side')+' '+(bays.length+1),bodyDepth+rearExtension,insideHeight,gauge,
    [width-gauge,faceY,gauge],upright,exteriorFinish);
  if(rebate){
    const hosts=[['base','yMax','top'],['top','yMax','bottom'],['upright-1','xMax','top'],['upright-'+(bays.length+1),'xMax','bottom']];
    for(const [id,edge,face] of hosts){
      const part=parts.find(p=>p.id===id);
      if(rebate.type==='melamine-groove-4.5')part.rearGroove={edge,face,grooveWidthMm:rebate.grooveWidthMm,grooveDepthMm:seat,rearLandMm:rebate.rearLandMm};
      else part.rearRebate={edge,face,recessMm:rearExtension,overlapMm:seat,
        ...(edge==='yMax'?{startInsetMm:gauge-seat,endInsetMm:gauge-seat}:{})};
    }
  }
  shapeWardrobeEnd(parts,spec);
  fitAtticCarcass(parts,spec,attic,gauge);
  if(recessed){
    // Keep the overall height constant. Joinery and light fixtures use the finished poses.
    for(const part of parts)part.pose.origin[2]+=lift;
    const front=Math.max(faceY+10,wardrobePlinth.frontSetback);
    const side=wardrobePlinth.sideSetback,backEdge=depth-(spec.backThicknessMm??6)-side;
    const slope=spec.endAngle?(spec.endAngle==='left'?1:-1)*endSetback(spec)/width:0;
    const span=Math.hypot(1,slope),at=x=>Math.max(0,-slope*width)+slope*x+(front+gauge)*span;
    // Keep the front face a perpendicular 35 mm behind the diagonal. Both
    // square-cut ends remain inside the side setback across the panel thickness.
    const shift=gauge*slope/span,start=side-Math.min(0,shift),end=width-side-Math.max(0,shift);
    panel('plinth-front',label('plinth'),(end-start)*span,lift,gauge,[start,at(start),0],[90,0,Math.atan(slope)*180/Math.PI],exteriorFinish);
    // The faces visible from the side share one finish, including the exposed
    // ends of the front and rear rails. Only the hidden intermediate ribs differ.
    panel('plinth-back',label('bearer'),width-side*2,lift,gauge,[side,backEdge,0],across,exteriorFinish);
    const supports=parts.filter(part=>/^upright-\d+$/.test(part.id));
    for(const [i,p] of supports.entries()){
      const x=Math.min(width-side-gauge,Math.max(side,p.pose.origin[0]));
      const seat=Math.max(at(x),at(x+gauge));
      const outside=i===0||i===supports.length-1;
      panel('plinth-support-'+(i+1),label('bearer')+' '+(i+1),backEdge-gauge-seat,lift,gauge,
        [x,seat,0],upright,outside?exteriorFinish:interiorFinish);
    }
  }
  const fixtures=bays.flatMap((bay,index)=>{
    if(!(bay.led??spec.led))return [];
    const available=wardrobeLightMounts(parts,index),wanted=bay.ledMounts??['top'];
    const selected=available.filter(item=>wanted.includes(item.key));
    return (selected.length?selected:available.slice(0,1)).flatMap(({spans,...item})=>{
      const f={...item,bay:index,temperature:bay.ledTemperature??3000,profile:ledProfileAt(bay.ledProfile,item.key)};
      if(!spans)return [f];
      const axis=f.axis[0]===1?0:2;
      return spans.map(([low,high])=>{
        const center=f.center.slice();
        center[axis]=(low+high)/2;
        return {...f,length:high-low,center};
      });
    });
  });
  if(fixtures.length){
    top.previewLedFixtures=fixtures;
    for(const f of fixtures){
      const host=parts.find(part=>part.id===f.host);
      (host.previewMountedLights??=[]).push(f);
      host.previewLightMountPose=host.pose;
    }
  }
  if(spec.joinery==='zikon-808'||spec.joinery==='minifix-15'||bays.some(bay=>bay.hardware)||parts.some(p=>p.backSegment?.count>1)){
    const lookup=new Map(parts.map(part=>[part.id,part]));
    const plan=buildWardrobeHardware(spec,parts);
    for(const {partId,...mount} of plan.manualFasteners)(lookup.get(partId).previewShelfMounts??=[]).push(mount);
    for(const {partId,...mount} of plan.rearSeamMounts)(lookup.get(partId).previewRearSeamMounts??=[]).push(mount);
    for(const {partId,...mount} of plan.frameMounts)(lookup.get(partId).previewFrameMounts??=[]).push(mount);
    for(const {partId,...op} of plan.edgeOperations){
      const part=lookup.get(partId);
      (part.edgeDrilling??=[]).push(op);
    }
    for(const {partId,...op} of plan.operations){
      const part=lookup.get(partId);
      (part.drilling??=[]).push(op);
    }
  }
  if(attic){
    // Blanks are dimensioned after roof fitting. Space the editable flat pattern using those final sizes.
    cutX=0;
    for(const part of parts){part.x=cutX;cutX+=(part.width??part.diameter)+35;}
  }
  return parts;
}
