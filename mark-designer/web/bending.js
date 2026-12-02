"use strict";
(() => {
  const labels={
    ar:["واجهة منحنية بطبقات","نصف القطر الداخلي (مم)","زاوية الثني (°)","عدد الطبقات","سماكة الطبقة (مم)","امتداد اللوح (مم)","مستوى القوس","أصل مركز القوس (مم)","إضافة الطبقات","إزالة آخر مجموعة","أطوال محور منتصف الطبقات التقريبية (مم)","ألواح منحنية مستقلة","راجع القيم وحدود الموديل.","يبدأ القوس من المحور الأول الموجب للمستوى ويتّجه نحو المحور الثاني. ملف DXF يمثل مقطع الطبقة بعد الثني. أطوال الفرد هندسية تقديرية."],
    en:["Curved laminated front","Inner radius (mm)","Bend angle (°)","Layer count","Layer thickness (mm)","Panel span (mm)","Arc plane","Arc-centre origin (mm)","Add layers","Remove last group","Estimated layer centreline lengths (mm)","Separate bent panels","Check the values and model limits.","The arc starts along the first positive plane axis and turns toward the second. The DXF shows the bent section. Developed lengths are geometric estimates."],
    tr:["Kavisli lamine ön panel","İç yarıçap (mm)","Bükme açısı (°)","Katman sayısı","Katman kalınlığı (mm)","Panel boyu (mm)","Yay düzlemi","Yay merkezi (mm)","Katmanları ekle","Son grubu kaldır","Tahmini katman orta eksen uzunlukları (mm)","Bağımsız kavisli paneller","Değerleri ve model sınırlarını kontrol edin.","Yay düzlemin ilk pozitif ekseninden ikinci eksene döner. DXF bükülmüş kesiti gösterir. Açınım uzunlukları geometrik tahmindir."],
    fr:["Façade cintrée lamellée","Rayon intérieur (mm)","Angle (°)","Nombre de plis","Épaisseur du pli (mm)","Portée du panneau (mm)","Plan de l’arc","Centre de l’arc (mm)","Ajouter les plis","Retirer le dernier groupe","Longueurs estimées à mi-épaisseur (mm)","Panneaux cintrés distincts","Vérifiez les valeurs et les limites du modèle.","L’arc part du premier axe positif du plan vers le second. Le DXF représente la section cintrée. Les longueurs développées sont des estimations géométriques."],
    ru:["Гнутоклееный фасад","Внутренний радиус (мм)","Угол изгиба (°)","Количество слоёв","Толщина слоя (мм)","Длина панели (мм)","Плоскость дуги","Центр дуги (мм)","Добавить слои","Удалить последнюю группу","Расчётные длины средних линий (мм)","Отдельные гнутые панели","Проверьте значения и ограничения модели.","Дуга идёт от первой положительной оси плоскости ко второй. DXF показывает сечение после изгиба. Длины развёртки рассчитаны геометрически."]
  };
  const axes={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]};
  const text=()=>labels[window.DesignerLanguage?.current()]||labels.ar;
  const error=()=>{throw Error(text()[12]);};
  function build({radius,angle,layers,gauge,span,plane,origin},existing=[]){
    if(![radius,angle,layers,gauge,span].every(Number.isFinite)||radius<1||radius>50000||angle<.1||angle>359||!Number.isInteger(layers)||layers<1||layers>32||gauge<.1||gauge>100||span<1||span>100000||!Object.hasOwn(axes,plane)||!Array.isArray(origin)||origin.length!==3||origin.some(x=>!Number.isFinite(x)||Math.abs(x)>900000)||existing.length+layers>256)error();
    const theta=angle*Math.PI/180,outer=radius+layers*gauge;
    // One shared angular grid eliminates gaps between adjacent concentric layers.
    const tolerance=Math.min(.2,gauge/8),steps=Math.max(2,Math.ceil(theta/(2*Math.acos(1-tolerance/outer))));
    const points=2*(steps+1);
    if(points>512||points*layers+existing.reduce((n,p)=>n+p.outline.length,0)>16000)error();
    const ids=new Set(existing.map(p=>p.id));let group=1;
    while(Array.from({length:layers},(_,i)=>ids.has("Bend-"+group+"-L"+(i+1))).some(Boolean))group++;
    const arcs=Array.from({length:layers+1},(_,i)=>Array.from({length:steps+1},(_,k)=>{
      const t=theta*k/steps,r=radius+i*gauge;
      return [r*Math.cos(t),r*Math.sin(t)];
    }));
    return Array.from({length:layers},(_,i)=>({
      id:"Bend-"+group+"-L"+(i+1),plane,origin:[...origin],thickness:span,
      outline:[...arcs[i+1],...arcs[i].slice().reverse()].map(pt=>[...pt]),
      bend:{layer:i+1,layers,innerRadiusMm:radius+i*gauge,angleDeg:angle,layerThicknessMm:gauge,spanMm:span,chordToleranceMm:tolerance,centrelineMm:(radius+(i+.5)*gauge)*theta}
    }));
  }
  const panel=document.getElementById("hardwarePanel");
  if(!panel)return;
  const el=tag=>document.createElement(tag),box=el("details"),title=el("summary"),grid=el("div"),note=el("p"),coords=el("fieldset"),legend=el("legend"),actions=el("div"),status=el("p");
  box.id="bendingPanel";grid.className="pair";actions.className="buttons";status.setAttribute("role","status");coords.append(legend);
  const fields={},local=[];
  function bind(node,i){local.push([node,i]);node.textContent=text()[i];}
  function field(key,i,initial,min,max,step="any",parent=grid){
    const label=el("label"),caption=el("span"),input=el("input");if(typeof i==="number")bind(caption,i);else caption.textContent=i;
    input.type="number";Object.assign(input,{value:initial,min,max,step});input.id="bend-"+key;fields[key]=input;label.append(caption,input);parent.append(label);
  }
  bind(title,0);bind(note,13);bind(legend,7);
  field("radius",1,150,1,50000);field("angle",2,90,.1,359);field("layers",3,5,1,32,1);field("gauge",4,2,.1,100);field("span",5,190,1,100000);
  const place=el("label"),caption=el("span"),plane=el("select");plane.id="bend-plane";bind(caption,6);
  for(const id of Object.keys(axes))plane.add(new Option(id.toUpperCase(),id));place.append(caption,plane);grid.append(place);
  for(const id of ["X","Y","Z"])field(id,id,0,-900000,900000,"any",coords);
  const add=el("button"),undo=el("button");for(const b of [add,undo]){b.type="button";b.className="secondary";}bind(add,8);bind(undo,9);undo.disabled=true;
  actions.append(add,undo);box.append(title,note,grid,coords,actions,status);panel.append(box);
  const read=()=>({radius:fields.radius.valueAsNumber,angle:fields.angle.valueAsNumber,layers:fields.layers.valueAsNumber,gauge:fields.gauge.valueAsNumber,span:fields.span.valueAsNumber,plane:plane.value,origin:["X","Y","Z"].map(id=>fields[id].valueAsNumber)});
  let previous=null;
  function apply(parts,id){customParts=parts;userEditedModel=true;updateGeometry(true);listPieces(parts,id);document.getElementById("review").checked=false;tab(true);document.dispatchEvent(new Event("designer-model-updated"));}
  function insert(values){
    const actual=model().parts,added=build(values,actual),all=[...actual,...added];
    DesignerOfflineTools.validate({...model(),parts:all});
    apply(all,added[0].id);previous=new Map(added.map(p=>[p.id,JSON.stringify(p)]));undo.disabled=false;
    status.textContent=text()[11]+" · "+added.length+" | "+text()[10]+" · "+added.map(p=>p.bend.centrelineMm.toFixed(2)).join(" / ");
    return added;
  }
  add.onclick=()=>{try{insert(read());}catch(e){status.textContent=e.message;}};
  undo.onclick=()=>{try{
    const parts=model().parts;if(!previous||!Array.from(previous).every(([id,json])=>JSON.stringify(parts.find(p=>p.id===id))===json))error();
    const kept=parts.filter(p=>!previous.has(p.id));if(!kept.length)error();apply(kept,kept[0].id);previous=null;undo.disabled=true;status.textContent="";
  }catch(e){status.textContent=e.message;}};
  box.addEventListener("toggle",()=>{for(const [node,i] of local)node.textContent=text()[i];});
  window.MarkDesignerBending={build,insert};
})();
