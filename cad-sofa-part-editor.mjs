const words={
  tools:['تشكيل القطعة','Shape this part','Parçayı biçimlendir','Façonner la pièce','Форма детали'],
  profile:['شكل المحيط','Edge profile','Kenar profili','Profil du contour','Профиль контура'],
  original:['شكل الكتالوج','Catalog profile','Katalog profili','Profil du catalogue','По каталогу'],
  rounded:['زوايا دائرية','Round corners','Yuvarlak köşeler','Angles arrondis','Скругление углов'],
  chamfer:['زوايا مشطوفة','Chamfer corners','Pahlı köşeler','Angles chanfreinés','Скос углов'],
  notch:['تعشيقة على الحافة','Edge notch','Kenar çentiği','Encoche sur chant','Краевой вырез'],
  radius:['نصف القطر','Corner radius','Köşe yarıçapı','Rayon des angles','Радиус углов'],
  cut:['مقدار الشطف','Chamfer size','Pah ölçüsü','Taille du chanfrein','Величина фаски'],
  cutDepth:['عمق التعشيقة','Notch depth','Çentik derinliği','Profondeur d’encoche','Глубина выреза'],
  cutWidth:['عرض التعشيقة','Notch width','Çentik genişliği','Largeur d’encoche','Ширина выреза'],
  offset:['بعد التعشيقة عن اليسار','Notch from left edge','Çentiğin soldan mesafesi','Distance du bord gauche','Отступ от левого края'],
  mirror:['عكس اليمين واليسار','Mirror left and right','Sağ ve solu aynala','Symétrie gauche-droite','Отразить по горизонтали'],
  quantity:['عدد القطع','Quantity','Adet','Quantité','Количество'],
  grade:['مواصفة الخامة','Material specification','Malzeme tanımı','Spécification matière','Спецификация материала'],
  finish:['خامة العرض','Surface material','Yüzey malzemesi','Matériau de surface','Материал поверхности'],
  keep:['حسب القطعة','As drawn','Çizime göre','Selon la pièce','Как в чертеже'],
  oak:['بلوط','Oak','Meşe','Chêne','Дуб'],
  walnut:['جوز','Walnut','Ceviz','Noyer','Орех'],
  plywood:['خشب معاكس','Plywood','Kontrplak','Contreplaqué','Фанера'],
  foam:['إسفنج','Foam','Sünger','Mousse','Поролон'],
  taper:['تضييق الطرف','End taper','Uç daralması','Retrait aux extrémités','Сужение края'],
  waist:['عرض الخصر','Waist width','Bel genişliği','Largeur à la taille','Ширина перешейка'],
  rake:['ميل الطرف','End rise','Uç yüksekliği','Hauteur du biais','Подъём края'],
  crown:['ارتفاع القوس','Crown rise','Kavis yüksekliği','Flèche de la courbe','Подъём дуги'],
  rocker:['ارتفاع قوس الزلاجة','Runner rise','Kızak kavsi','Flèche du patin','Подъём полоза'],
  tip:['إزاحة الرأس','Apex offset','Tepe sapması','Décalage du sommet','Смещение вершины'],
  fullness:['امتلاء المنحنى','Curve fullness','Eğri dolgunluğu','Galbe du contour','Полнота контура']
};
const languages=['ar','en','tr','fr','ru'];
const setting=(label,initial,min,max,step=1)=>({label,initial,min,max,step});
const tuning={
  wing:setting('waist',50,22,77),dog:setting('waist',60,20,90),
  wedge:setting('rake',30,2,85),taper:setting('taper',30,1,46),trap:setting('taper',10,1,45),
  triangle:setting('tip',0,0,90),crown:setting('crown',20,2,70),arch:setting('crown',30,3,80),
  saddle:setting('crown',30,4,70),rocker:setting('rocker',100,60,130),ellipse:setting('fullness',2,1.2,5,.1)
};
const edgeProfiles=['original','rounded','chamfer','notch'];
const finishes=['keep','plywood','oak','walnut','foam'];
function label(key,lang){
  return words[key][Math.max(0,languages.indexOf(lang))];
}
function options(entry){
  const small=Math.min(entry.width,entry.height),tune=tuning[entry.profile];
  return {profile:'original',amount:Math.max(1,Math.round(small*.1)),cutWidth:Math.max(2,Math.round(entry.width*.16)),
    offset:Math.max(1,Math.round(entry.width*.15)),shape:tune?.initial??0,mirror:false,quantity:1,finish:'keep',grade:''};
}
function finite(value,min,max){
  if(value===''||value===null||!Number.isFinite(Number(value))||Number(value)<min||Number(value)>max)throw Error('badGeometry');
  return Number(value);
}
// Bend only the corresponding profile vertices; anchoring the bounds keeps the entered overall dimensions.
function adjustPoint(profile,[x,y],index,w,h,value){
  const v=value/100;
  switch(profile){
    case 'wing': return [index===5?w*(v+.1):index===6?w*v:x,y];
    case 'dog': return [[3,4].includes(index)?w*(1+v)/2:[9,10].includes(index)?w*(1-v)/2:x,y];
    case 'triangle': return [index===0?w*v:x,y];
    case 'taper': return [index===2?w*(1-v):index===3?w*v:x,y];
    case 'trap': return [index===0?w*v:index===1?w*(1-v):x,y];
    case 'wedge': return [x,index===1?h*v:y];
    case 'arch': case 'crown': case 'saddle':
      return [x,y>=h?h:y*value/tuning[profile].initial];
    case 'rocker': return [x,y===h?h:y===0?0:h*Math.pow(y/h,1/v)];
    case 'ellipse': {
      const u=x*2/w-1,vv=y*2/h-1,curve=n=>Math.sign(n)*Math.pow(Math.abs(n),2/value);
      return [(1+curve(u))*w/2,(1+curve(vv))*h/2];
    }
    default:return [x,y];
  }
}
export function configureSofaPart(core,entry,source,changes={},lang='en'){
  if(!['seating','upholstery'].includes(entry.group))throw Error('badGeometry');
  const v={...options(entry),...changes},w=core.size(source).width,h=core.size(source).height;
  if(!finishes.includes(v.finish)||typeof v.grade!=='string'||typeof v.mirror!=='boolean')throw Error('badGeometry');
  const stock={...source,quantity:finite(v.quantity,1,9999),material:v.grade.trim()||(v.finish==='keep'?source.material:label(v.finish,lang))};
  if(v.finish!=='keep')stock.finish=v.finish;
  const customEdge=entry.profile==='rect'||entry.profile==='clip';
  if(!edgeProfiles.includes(v.profile)||(!customEdge&&v.profile!=='original'))throw Error('badGeometry');
  let points;
  if(v.profile==='rounded'){
    return core.validatePart({...stock,type:'rounded',width:w,height:h,radius:finite(v.amount,.001,Math.min(w,h)/2)});
  }
  if(v.profile==='chamfer'){
    const c=finite(v.amount,.001,Math.min(w,h)/2);
    if(2*c>=Math.min(w,h))throw Error('badGeometry');
    points=[[c,0],[w-c,0],[w,c],[w,h-c],[w-c,h],[c,h],[0,h-c],[0,c]];
  }else if(v.profile==='notch'){
    const d=finite(v.amount,.001,h),a=finite(v.offset,.001,w),b=a+finite(v.cutWidth,.001,w);
    if(d>=h||b>=w)throw Error('badGeometry');
    points=[[0,0],[a,0],[a,d],[b,d],[b,0],[w,0],[w,h],[0,h]];
  }else if(tuning[entry.profile]){
    const tune=tuning[entry.profile],value=finite(v.shape,tune.min,tune.max);
    if(value!==tune.initial)points=core.partVertices(stock).map((p,i)=>adjustPoint(entry.profile,p,i,w,h,value));
  }
  if(v.mirror){
    points=(points||core.partVertices(stock)).map(([x,y])=>[w-x,y]).reverse();
  }
  return core.validatePart(points?{...stock,...core.makeOutline(points)}:stock);
}

export function mountSofaPartEditor({host,entry,lang,core,onChange,draft}){
  const defaults=options(entry),state={...defaults,...draft};
  const details=document.createElement('details'),summary=document.createElement('summary'),fields=document.createElement('div');
  details.className='cad-appearance';details.dataset.sofaPartEditor='';summary.textContent=label('tools',lang);
  fields.className='cad-sheet-settings';details.append(summary,fields);host.replaceChildren(details);
  function field(key,text,type,choices){
    const wrapper=document.createElement('label'),caption=document.createElement('span');
    wrapper.className='cad-field';caption.textContent=text;
    const input=document.createElement(choices?'select':'input');input.dataset.sofaParam=key;
    if(choices)for(const id of choices)input.add(new Option(label(id,lang),id));
    else input.type=type;
    if(type==='checkbox')input.checked=state[key];else input.value=state[key];
    input.addEventListener(choices||type==='checkbox'?'change':'input',()=>{
      state[key]=type==='checkbox'?input.checked:input.value;
      if(key==='profile')updateEdge();onChange();
    });
    wrapper.append(caption,input);fields.append(wrapper);return {wrapper,caption,input};
  }
  function number(key,caption,min,max,step){
    const f=field(key,caption,'number');f.input.min=min;f.input.max=max;f.input.step=step;f.input.required=true;return f;
  }
  let amount,span,offset;
  function updateEdge(){
    if(!amount)return;
    const mode=state.profile;
    amount.wrapper.hidden=mode==='original';
    amount.caption.textContent=label(mode==='rounded'?'radius':mode==='chamfer'?'cut':'cutDepth',lang)+' (mm)';
    span.wrapper.hidden=offset.wrapper.hidden=mode!=='notch';
  }
  if(['rect','clip'].includes(entry.profile)){
    field('profile',label('profile',lang),'select',edgeProfiles);
    amount=number('amount','',.001,100000,'any');
    span=number('cutWidth',label('cutWidth',lang)+' (mm)',.001,100000,'any');
    offset=number('offset',label('offset',lang)+' (mm)',.001,100000,'any');
    updateEdge();
  }
  if(tuning[entry.profile]){
    const t=tuning[entry.profile];
    number('shape',label(t.label,lang)+(entry.profile==='ellipse'?'':' (%)'),t.min,t.max,t.step);
  }
  field('mirror',label('mirror',lang),'checkbox');
  number('quantity',label('quantity',lang),1,9999,1);
  field('finish',label('finish',lang),'select',finishes);
  field('grade',label('grade',lang),'text').input.maxLength=160;
  return {
    apply:base=>configureSofaPart(core,entry,base,state,lang),
    snapshot:()=>({...state}),
    dirty:()=>Object.keys(defaults).some(k=>String(state[k])!==String(defaults[k]))
  };
}
