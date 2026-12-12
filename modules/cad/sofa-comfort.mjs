import {supplies} from './sofa-supplies.mjs?v=610';
// Product ranges from the maker's ISO 845 / ISO 2439 table. 40% indentation
// force in N is a test result, not a seat load rating or installation setting.
const form='https://www.formsunger.com.tr/tr/teknoloji/kontrol-teknolojisi';
const simi='https://www.simiteks.com/page-sofa-series.html';
const derem='https://deremfix.com/tr/datasheet/60';
const grade=(id,label,density,lo,hi,kind)=>({id,label,density,hardness:[lo,hi],kind,source:form});
export const foamGrades=[
  grade('flex32','Flexi Form 32 Dn',32,145,196,'flex'),
  grade('flex28','Flexi Form 28 Dn',28,136,184,'flex'),
  grade('flex30','Flexi Form 30 Dn',30,149,201,'flex'),
  grade('flex35','Flexi Form 35 Dn',35,153,207,'flex'),
  grade('flex40','Flexi Form 40 Dn',40,162,219,'flex'),
  grade('soft32','Soft Form 32 Dn',32,123,167,'soft'),
  grade('soft35','Soft Form 35 Dn',35,111,150,'soft'),
  grade('high35','High Form 35 Dn',35,123,167,'high'),
  grade('high40','High Form 40 Dn',40,119,161,'high'),
  grade('high50','High Form 50 Dn',50,136,184,'high')
];
// A thin optional comfort layer always replaces the same depth of the seat core.
export const overlays=[
  {id:'none',label:'',kind:'none'},
  grade('visco50','Visco Form 50 Dn',50,51,69,'memory'),
  grade('gel50','Gelcell 50 Dn Visco Jel',50,51,69,'gel'),
  grade('hyper35','Hypersoft 35 Dn Hyper',35,72,98,'hyper')
];
export const bandTypes=[
  {id:'deck',label:'',kind:'deck'},
  // The 60% range is SF-1014…SF-1018, not SF-1004…SF-1008.
  ...[['10','single100'],['20','double70'],['101','single60'],['30','triple50']].flatMap(([prefix,kind])=>
    [40,50,60,70,80].map(width=>{
      const code=prefix+String(width/10);
      return {id:'sf-'+code,label:'Si-Mi SF-'+code,kind,width,source:simi};
    })),
  ...[50,70].map(width=>({id:'drm-'+width,label:'DRM-ELSTK-KLN-5/7',width,source:derem,kind:'elastic'}))
];
const words={
  deck:'قاعدة رقائق خشب|Plywood deck|Kontrplak|Contreplaqué|Фанера',
  flex:'قياسي|Standard|Standart|Standard|Стандарт',
  high:'عالي المرونة|High resilience|Yüksek esneklik|Haute résilience|Высокоэластичный',
  soft:'ناعم|Soft|Yumuşak|Souple|Мягкий',
  none:'بدون طبقة|No topper|Katmansız|Sans couche|Без слоя',
  memory:'ذاكرة|Memory foam|Visco|Mémoire de forme|С памятью',
  gel:'ذاكرة مع جل|Gel memory foam|Visco jel|Visco gel|С гелем',
  hyper:'فائق النعومة|Hypersoft|Hiper yumuşak|Ultra souple|Сверхмягкий',
  single100:'مفرد · 100٪|Single · 100%|Tek · %100|Simple · 100 %|Одинарная · 100%',
  single60:'مفرد · 60٪|Single · 60%|Tek · %60|Simple · 60 %|Одинарная · 60%',
  double70:'مزدوج · 70٪|Double · 70%|Çift · %70|Double · 70 %|Двойная · 70%',
  triple50:'ثلاثي · 50٪|Triple · 50%|Üçlü · %50|Triple · 50 %|Тройная · 50%',
  elastic:'شريط مرن|Elastic band|Elastik kolon|Sangle élastique|Эластичная лента',
  overlay:'طبقة راحة اختيارية · 20 مم ضمن السماكة|Optional top layer · 20 mm included|İsteğe bağlı üst katman · toplamın içinde 20 mm|Couche optionnelle · 20 mm inclus|Верхний слой · 20 мм в общей толщине',
  caution:'النسبة فئة استطالة من الكتالوج. راجع شدّ التركيب مع المورّد.|Elongation class. Confirm installation tension with supplier.|Uzama sınıfı. Montaj gerginliğini üreticiyle doğrulayın.|Allongement catalogue. Confirmer la tension de pose.|Уточните монтажное натяжение у производителя.',
};
export const comfortLabel=(lang,kind)=>words[kind].split('|')[Math.max(0,['ar','en','tr','fr','ru'].indexOf(lang))];
const fields={foam:foamGrades,band:bandTypes,overlay:overlays};
// Resolve the private IDs from release 612 on load without mutating a saved design.
function selectedId(field,id){
  return field==='band'&&typeof id==='string'?id.replace(/^sf-100([4-8])$/,'sf-101$1'):id;
}
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function validateComfort(design,contour){
  if(design.supplies!==undefined){
    if(!contour||!record(design.supplies))throw Error('invalidProject');
    for(const [k,row] of Object.entries(design.supplies)){
      if(!Number.isInteger(+k)||k!==String(+k)||+k<0||+k>=design.units.length||!record(row))throw Error('invalidProject');
      for(const [type,id] of Object.entries(row))if(!supplies.some(s=>s.id===id&&s.type===type))throw Error('invalidProject');
    }
  }
  if(design.comfort===undefined)return;
  if(!contour||!record(design.comfort))throw Error('invalidProject');
  for(const [k,row] of Object.entries(design.comfort)){
    if(!Number.isInteger(+k)||k!==String(+k)||+k<0||+k>=design.units.length||!record(row))throw Error('invalidProject');
    for(const [field,id] of Object.entries(row))if(!Object.hasOwn(fields,field)||!fields[field].some(x=>x.id===selectedId(field,id)))throw Error('invalidProject');
  }
}
export function comfortFor(design,i){
  return Object.fromEntries(Object.entries(fields).map(([key,list])=>[key,list.find(row=>row.id===selectedId(key,design.comfort?.[i]?.[key]))??list[0]]));
}
export function chooseComfort(d,i,key,id){
  if(!Number.isInteger(i)||!d.units[i]||!Object.hasOwn(fields,key)||!fields[key].some(x=>x.id===id))throw Error('invalidProject');
  ((d.comfort??={})[i]??={})[key]=id;
}
export function applyFoam(core,pieces,choice){
  const {foam,overlay}=choice;
  const plus=overlay.id!=='none';
  let offset=Math.max(...pieces.map(p=>p.y+core.size(p).height))+25;
  for(const p of pieces.filter(p=>p.id.includes('-core-seat-foam-'))){
    p.material=foam.label;
    if(!plus)continue;
    const upper=core.validatePart({...p,id:p.id.replace('-seat-foam-','-overlay-'),thickness:20,material:overlay.label,y:offset,
      pose:{...p.pose,origin:p.pose.origin.map((x,i)=>i===2?x+p.thickness-20:x)}});
    p.thickness-=20;
    offset+=core.size(p).height+24;
    pieces.push(upper);
  }
}
export function estimateComfort(design,unit,data){
  let volume=0,top=0,count=0,metres=0;
  const id=data.units[unit].id;
  for(const p of data.parts){
    if(p.furnitureUnit.id!==id)continue;
    if(p.finish==='webbing'&&p.id.includes('-core-band-')){
      count+=p.quantity;metres+=p.height*p.quantity/1000;
    }
    if(!/-core-(seat-foam|overlay)-/.test(p.id))continue;
    let area=0;
    for(let i=0;i<p.points.length;i++){
      const [x,y]=p.points[i],[u,v]=p.points[(i+1)%p.points.length];
      area+=x*v-u*y;
    }
    const litres=Math.abs(area)*p.thickness*p.quantity/2e6;
    if(p.id.includes('-overlay-'))top+=litres;else volume+=litres;
  }
  return {volume,top,count,metres};
}
