import {validJoinerySpec} from './bedroom-joinery.mjs?v=537';
import {buildWardrobeHardware,validWardrobeSelection,fitsWardrobeRunner} from './bedroom-hardware.mjs?v=537';
/* Native Mark CAD solids, in millimetres. X spans the front, +Y points
   towards the back panel and +Z points up. Dimensions are the outside envelope. */
export const wardrobeLimits = Object.freeze({
  width:[350,4800], height:[600,3000], depth:[280,1000],
  bays:[1,6], shelves:[0,8], drawers:[0,4], doors:[0,2], weight:[0.5,2]
});
export const wardrobeFinishes = Object.freeze(['plywood','oak','turkish-walnut','american-walnut','matte-greige','matte-ivory','matte-graphite','matte-sage','matte-rose']);

export function defaultWardrobe() {
  return {width:1800,height:2200,depth:600,back:true,interiorFinish:'plywood',exteriorFinish:'matte-greige',
    bays:[
      {weight:1,shelves:1,drawers:0,doors:1,rail:true},
      {weight:1,shelves:3,drawers:2,doors:1,rail:false},
      {weight:1,shelves:1,drawers:0,doors:1,rail:true}
    ]};
}

const names={
  wardrobe:['Wardrobe','خزانة ملابس','Gardırop','Armoire','Шкаф'],
  bay:['Bay','خانة','Bölme','Module','Секция'],
  top:['Top','سقف','Üst tabla','Dessus','Верх'],
  base:['Base','قاعدة','Taban','Socle','Дно'],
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
  'american-walnut':['American walnut','جوز أمريكي','Amerikan cevizi','Noyer américain','Американский орех'],
    'matte-greige':["Warm greige", "غريج دافئ", "Sıcak grej", "Grège chaud", "Тёплый серо-бежевый"],
    'matte-ivory':["Ivory", "عاجي", "Fildişi", "Ivoire", "Слоновая кость"],
    'matte-graphite':["Graphite", "غرافيت", "Grafit", "Graphite", "Графит"],
    'matte-rose':["Dusty rose", "وردي مطفي", "Pudra", "Rose poudré", "Пыльная роза"],
    'matte-sage':["Sage", "أخضر مريمي", "Adaçayı", "Sauge", "Шалфей"],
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

export function buildWardrobe(spec,lang='en') {
  if(!spec||!validJoinerySpec(spec)||!['width','depth','height'].every(key=>inRange(key,spec[key]))||
    (spec.led!==undefined&&typeof spec.led!=='boolean')||typeof spec.back!=='boolean'||!Array.isArray(spec.bays)||!inRange('bays',spec.bays.length,true)||
    ![spec.interiorFinish,spec.exteriorFinish].every(f=>wardrobeFinishes.includes(f)))invalid('size');
  for(const bay of spec.bays){
    if(!bay||!['shelves','drawers','doors'].every(key=>inRange(key,bay[key],true))||
      (bay.leafMaterials!==undefined&&(!Array.isArray(bay.leafMaterials)||bay.leafMaterials.length>2||!bay.leafMaterials.every(k=>['aluminium','mirror','wood'].includes(k))))||
      typeof bay.rail!=='boolean'||!validWardrobeSelection(bay.hardware)||!inRange('weight',bay.weight===undefined?1:bay.weight))invalid('size');
  }

  const {width,height,depth,bays,back,interiorFinish,exteriorFinish}=spec;
  const language=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const label=key=>names[key][language];
  const unit={id:'wardrobe',name:label('wardrobe')};
  const parts=[];
  let cutX=0;
  function add(id,name,shape,material,origin,rotation,finish){
    parts.push({id,name,...shape,quantity:1,x:cutX,y:0,material:label(material),pose:{origin,rotation},
      furnitureUnit:unit,...(finish?{finish}:{fabrication:false})});
    cutX+=(shape.width??shape.diameter)+35;
  }
  function panel(id,name,width,height,thickness,origin,rotation,finish){
    add(id,name,{type:'panel',width,height,thickness},finish,origin,rotation,finish);
  }

  const flat=[0,0,0],across=[90,0,0],upright=[90,0,90];
  const gauge=18,backGauge=6,reveal=2;
  // Doors and carcass share an overall depth datum, including in a mixed open/closed design.
  const faceY=bays.some(b=>b.doors>0)?gauge+reveal:0;
  const bodyDepth=depth-faceY-(back?backGauge:0);
  const insideHeight=height-2*gauge;
  panel('base',label('base'),width,bodyDepth,gauge,[0,faceY,0],flat,exteriorFinish);
  panel('top',label('top'),width,bodyDepth,gauge,[0,faceY,height-gauge],flat,exteriorFinish);
  if(spec.led)parts.at(-1).previewLed=true;
  if(back)panel('back',label('back'),width,height,backGauge,[0,depth,0],across,interiorFinish);

  const weightSum=bays.reduce((sum,b)=>sum+(b.weight??1),0);
  const space=width-(bays.length+1)*gauge;
  let edge=0;
  for(const [index,bay] of bays.entries()){
    const clear=space*(bay.weight??1)/weightSum;
    if(clear<160)invalid('bayWidth');
    const first=index===0,last=index===bays.length-1;
    panel('upright-'+(index+1),label(first?'side':'divider')+' '+(index+1),bodyDepth,insideHeight,gauge,
      [edge,faceY,gauge],upright,first?exteriorFinish:interiorFinish);
    const x=edge+gauge,bayId='bay-'+(index+1)+'-',bayName=label('bay')+' '+(index+1)+' · ';
    const pitch=160,drawerZone=pitch*bay.drawers,railZone=bay.rail?520:0;
    const shelfClear=(insideHeight-drawerZone-railZone-bay.shelves*gauge)/(bay.shelves+1);
    if(shelfClear<45)invalid('bayHeight');
    // Shelves are above the drawers. Reserve a tall lower opening beneath the first shelf for hanging.
    const firstShelf=gauge+drawerZone+railZone+shelfClear;
    for(let i=0;i<bay.shelves;i++){
      const z=firstShelf+i*(shelfClear+gauge);
      panel(bayId+'shelf-'+(i+1),bayName+label('shelf')+' '+(i+1),clear-2,bodyDepth-12,gauge,
        [x+1,faceY+10,z],flat,interiorFinish);
    }
    if(bay.rail){
      const z=(bay.shelves?firstShelf:height-gauge)-65;
      add(bayId+'rail',bayName+label('rail'),{type:'circle',diameter:25,thickness:clear-2},
        'metal',[x+1,faceY+bodyDepth/2-12.5,z-12.5],upright);
    }

    for(let i=0;i<bay.drawers;i++){
      const id=bayId+'drawer-'+(i+1)+'-',name=bayName+label('drawer')+' '+(i+1)+' · ';
      const blum=bay.hardware?.runner==='blum-230m4500'&&!bay.doors&&fitsWardrobeRunner(bodyDepth);
      const z=gauge+i*pitch,sideGauge=blum?16:12,runGap=blum?12.5:13,baseGauge=blum?16:6,sideHeight=115;
      const boxX=x+runGap,boxWidth=clear-2*runGap,boxY=faceY+gauge+4;
      const boxLength=blum?450:bodyDepth-gauge-24,sideZ=z+12+baseGauge;
      panel(id+'front',name+label('front'),clear-4,pitch-4,gauge,
        [x+2,boxY,z+2],across,exteriorFinish);
      panel(id+'bottom',name+label('bottom'),boxWidth,boxLength,baseGauge,[boxX,boxY,z+12],flat,interiorFinish);
      for(const [n,pos] of [boxX,boxX+boxWidth-sideGauge].entries()){
        panel(id+'side-'+(n+1),name+label('boxSide')+' '+(n+1),boxLength,sideHeight,sideGauge,
          [pos,boxY,sideZ],upright,interiorFinish);
      }
      panel(id+'box-front',name+label('boxFront'),boxWidth-2*sideGauge,sideHeight,sideGauge,
        [boxX+sideGauge,boxY+sideGauge,sideZ],across,interiorFinish);
      panel(id+'back',name+label('boxBack'),boxWidth-2*sideGauge,sideHeight,sideGauge,
        [boxX+sideGauge,boxY+boxLength,sideZ],across,interiorFinish);
    }

    // Leaves overlap half the shared upright, so adjacent bays can be operated independently.
    if(bay.doors){
      const left=first?reveal:edge+gauge/2+reveal/2;
      const right=last?width-reveal:x+clear+gauge/2-reveal/2;
      const leaf=(right-left-(bay.doors-1)*reveal)/bay.doors;
      for(let i=0;i<bay.doors;i++){
        const surface=bay.leafMaterials?.[i]||'wood';
        panel(bayId+'door-'+(i+1),bayName+label('door')+' '+(i+1),leaf,height-2*reveal,gauge,
          [left+i*(leaf+reveal),gauge,reveal],across,surface==='aluminium'?'brushed-aluminium':surface==='mirror'?'mirror':exteriorFinish);
        if(surface!=='wood')parts.at(-1).fabrication=false;
      }
    }
    edge=x+clear;
  }
  panel('upright-'+(bays.length+1),label('side')+' '+(bays.length+1),bodyDepth,insideHeight,gauge,
    [width-gauge,faceY,gauge],upright,exteriorFinish);
  if(spec.joinery==='minifix-15'||bays.some(bay=>bay.hardware)){
    const lookup=new Map(parts.map(part=>[part.id,part]));
    const plan=buildWardrobeHardware(spec,parts);
    for(const {partId,...op} of plan.edgeOperations){
      const part=lookup.get(partId);
      (part.edgeDrilling??=[]).push(op);
    }
    for(const {partId,...op} of plan.operations){
      const part=lookup.get(partId);
      (part.drilling??=[]).push(op);
    }
  }
  return parts;
}
