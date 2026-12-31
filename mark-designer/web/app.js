"use strict";
const $ = id => document.getElementById(id);
const families = {table:"طاولة",nested_tables:"طاولات متداخلة",console:"كونسول",cabinet:"خزانة مفتوحة"};
Object.assign(families,Object.fromEntries(Object.entries(specialFurniture).map(([id,config])=>[id,config.label])));
const shapes = {rectangular:"مستطيل",rounded_rectangle:"مستطيل مدوّر",oval:"بيضاوي",round:"دائري"};
const joints = {minifix:"مينيفكس وأوتاد",insert_m6:"لبوس M6 وبرغي فك وتركيب",screws:"براغي",dowels:"أوتاد وغراء",miter45:"وصلة ٤٥ درجة",unspecified:"طريقة الربط غير محددة"};
const geometryFields = ["family","shape","width","depth","height","thickness","count"];
let sourceImage, photoUrl, analysis, customParts, examples = [], photoRequest = 0, selectionVersion = 0, renderTimer;
let draftSteps = "", exportPending = false, userEditedModel = false;
const option = (value, text) => new Option(text,value);
for (const [id, choices] of [["family",families],["shape",shapes],["joint",joints]]) {
  $(id).replaceChildren(...Object.entries(choices).map(([k,v])=>option(k,v)));
}
for(const [id,val] of Object.entries({width:1200,depth:600,height:450,thickness:18,name:"طاولة وسط",shape:"rounded_rectangle"})) $(id).value=val;
function armchairStockMaterial(){
  return $("material").value==="MDF"&&!DesignerLearning.protectedField("material") ? armchairWords("wood") : $("material").value;
}
function parameters(){
  const p=Object.fromEntries(["family","shape","name","material","joint","width","depth","height","thickness","count"].map(k=>[k,$(k).type==="number"?$(k).valueAsNumber:$(k).value]));
  if(p.family==="sofa_frame" && window.MarkSofaProject){
    const curve=MarkSofaProject.activeCurve(), support=MarkSofaProject.activeSupport();
    if(curve)p.sofaCurve=curve;
    if(support!=="board")p.seatSupport=support;
  }
  return p;
}
const rect=(w,d)=>[[0,0],[w,0],[w,d],[0,d]];
function outline(w,d,shape){
  if(shape==="rectangular") return rect(w,d);
  const poly=[];
  if(shape==="oval"||shape==="round"){
    for(let i=0;i<64;i++){const a=i*Math.PI/32;poly.push([w*(1+Math.cos(a))/2,d*(1+Math.sin(a))/2]);}
  }else{
    const r=Math.min(w,d)*0.12;
    for(const [x,y,start] of [[w-r,r,-90],[w-r,d-r,0],[r,d-r,90],[r,r,180]]){
      for(let i=0;i<=8;i++){const a=(start+i*90/8)*Math.PI/180;poly.push([x+r*Math.cos(a),y+r*Math.sin(a)]);}
    }
  }
  return poly.map(pt=>pt.map(n=>Number(n.toFixed(4))));
}
function geometry(p){
  let {width:w,depth:d,height:h,thickness:t}=p;
  if(![w,d,h,t].every(v=>Number.isFinite(v)&&v>0)) throw Error("أدخل مقاسات موجبة لكل الأبعاد.");
  if(p.family==="photo_panel")return [];
  if(p.family==="sofa_frame" && (p.sofaCurve||p.seatSupport)){
    const wood=p.sofaCurve?MarkSofaProject.curvedFrame(p):makeCaseParts(p.family,w,d,h,t);
    return MarkSofaProject.supportFrame(wood,p);
  }
  if(p.shape==="round"&&w!==d) throw Error("للسطح الدائري، أدخل القطر نفسه في العرض والعمق.");
  if(specialFurniture[p.family]&&!specialFurniture[p.family].table)return makeCaseParts(p.family,w,d,h,t);
  const n=p.family==="nested_tables"?p.count:1;
  if(!Number.isInteger(n)||n<(p.family==="nested_tables"?2:1)||n>6)throw Error("اختر عدد طاولات بين 2 و6.");
  const result=[];
  const add=(id,plane,origin,outline)=>result.push({id,plane,origin,outline,thickness:t});
  const curved=["round","oval"].includes(p.shape);
  const flatBox=["cabinet","console"].includes(p.family);
  let x=0,y=0;
  for(let k=1;k<=n;k++){
    if(Math.min(w,d,h)<=4*t) throw Error("المقاسات الحالية لا تكفي لتركيب الألواح. راجع السماكة أو عدد الطاولات.");
    add("Top-"+k,"xy",[x,y,h-t],outline(w,d,p.shape));
    const inset=flatBox?0:curved?w*.15:w*.07;
    const sideDepth=flatBox?d:curved?d*.55:d*.70;
    const sideY=y+(d-sideDepth)/2;
    const bottom=flatBox?t:0;
    for(const [side,offset] of [["L",inset],["R",w-inset-t]])add("Side-"+side+"-"+k,"yz",[x+offset,sideY,bottom],rect(sideDepth,h-t-bottom));
    if(flatBox){
      add("Base-"+k,"xy",[x,y,0],rect(w,d));
      if(p.family==="cabinet")add("Shelf-"+k,"xy",[x+t,y,h/2-t/2],rect(w-2*t,d));
    }
    const gap=16;
    const nextW=w-2*(inset+t+gap);
    const nextD=p.shape==="round"?nextW:d-2*gap;
    x+=(w-nextW)/2;y+=(d-nextD)/2;
    w=nextW;d=nextD;h-=t+gap;
  }
  return result;
}
function instructions(p){
  if(p.family==="photo_panel")return "";
  if(p.family==="armchair_frame")return armchairWords("steps");
  const steps=specialFurniture[p.family]?.steps|| (p.family==="nested_tables"?["جمّع جانبي كل طاولة مع سطحها حسب رقم القطعة.","أدخل الصغيرة ثم الوسطى من الجهة المفتوحة وتحقق من الخلوص."]:p.family==="cabinet"?["ثبّت الجانبين فوق القاعدة ثم ركّب الرف بينهما.","ثبّت السطح العلوي وافحص تعامد الجانبين."]:p.family==="console"?["ثبّت الجانبين فوق القاعدة ثم ركّب السطح العلوي.","افحص استواء القاعدة وتعامد الجانبين."]:["ثبّت اللوحين الجانبيين أسفل السطح حسب مواضعهما في المنظور.","افحص استواء الطاولة بعد التجميع."]);
  const tr=window.translateDesignerCopy||(value=>value);
  return [...steps.map(tr),tr("نظام الربط")+": "+tr(joints[p.joint])+". "+tr("حدّد مواضع ثقوب الوصلات من قالب الإكسسوار قبل التشغيل.")].join("\n");
}
// Joinery always comes from the current geometry. A saved plan is never reused.
let joineryFailure="";
function planJoinery(spec){
  joineryFailure="";
  const engine=globalThis.MarkJoineryEngine,joint=spec.parameters.joint;
  if(typeof engine?.plan!=="function"||!spec.parts?.length)return null;
  try{
    const board=window.MarkJoineryPanel?.board(),system=["minifix","insert_m6","screws","dowels","miter45"].includes(joint)?joint:"unspecified";
    const plan=engine.plan(spec,{system,...(board?{board}:{})});
    if(board?.density_kg_m3>0&&board.density_source&&plan.weight)plan.weight.density_source=board.density_source;
    return plan;
  }catch(error){joineryFailure=error?.message||"joinery";return null;}
}
function model(){
  const p=parameters(),photoMeasurement=window.MarkPhotoMeasure?.snapshot();
  if(!p.name.trim()) throw Error("أدخل اسم الموديل.");
  const spec={...(window.MarkCollectionLayout?.metadata(p,customParts)||{}),...(photoMeasurement?{photoMeasurement}:{}),name:p.name.trim(),inspiration:window.designerInspirationCredit||null,cnc:MarkDesignerCNC.settings(),parts:customParts||geometry(p),assembly:$("steps").value.split(/\n+/).map(s=>s.trim()).filter(Boolean),material:p.material,parameters:p,hardware:selectedHardware()};
  if(window.MarkJoineryGuide) spec.joineryGuide=window.MarkJoineryGuide.build(spec,window.DesignerLanguage?.current?.()||"ar");
  if(p.family==="sofa_frame" && window.MarkSofaProject){
    const sheet=MarkSofaProject.measurements();
    if(sheet)spec.sofaMeasurements=sheet;
    spec.sofaBuildUp=MarkSofaProject.buildUp(p);
  }
  const joinery=planJoinery(spec);
  if(joinery)spec.joinery=joinery;
  return spec;
}
function geometryWarnings(parts){
  const box=$("geometryWarnings"),inspect=window.inspectDesignerAssembly;
  if(typeof inspect!=="function"){box.hidden=true;return;}
  try{
    const {overlaps,truncated}=inspect(parts);
    const pairs=overlaps.slice(0,8).map(([a,b])=>a+" ↔ "+b);
    box.textContent=(pairs.length?"راجع تداخل الألواح قبل التصدير. قد يكون التداخل مقصوداً لوصلة تعشيق.\n"+pairs.join("، "):"")+
      (truncated||overlaps.length>8?"\nعُرض جزء من نتيجة الفحص.":"");
    box.hidden=!box.textContent.trim();
  }catch{box.hidden=true;}
}
let templateBaseline=null;
function reconcileParts(before,edited,after){
  const oldById=new Map(before.map(part=>[part.id,part])),newById=new Map(after.map(part=>[part.id,part]));
  const used=new Set(),merged=[];
  for(const part of edited){
    const old=oldById.get(part.id),next=newById.get(part.id);
    used.add(part.id);
    if(!old){merged.push(part);continue;}
    if(!next)continue;
    const result={...next,...part};
    // A manually reoriented board uses its own local coordinate system.
    if(part.plane===old.plane){
      result.plane=next.plane;
      if(JSON.stringify(part.outline)===JSON.stringify(old.outline))result.outline=next.outline;
    }
    result.origin=next.origin.map((n,i)=>n+(part.origin[i]-old.origin[i]));
    if(part.thickness===old.thickness)result.thickness=next.thickness;
    merged.push(result);
  }
  for(const part of after)if(!oldById.has(part.id)&&!used.has(part.id))merged.push(part);
  return merged;
}
function updateGeometry(keep=false,merge=false){
  const p=parameters(), box=["cabinet","console"].includes(p.family)||(specialFurniture[p.family]&&!specialFurniture[p.family].table);
  if(box) $("shape").value="rectangular";
  $("shape").disabled=box;$("countWrap").hidden=p.family!=="nested_tables";
  if(!keep&&!merge){window.MarkCollectionLayout?.clear();customParts=null;templateBaseline=null;}
  if(!draftSteps||$("steps").value===draftSteps){draftSteps=instructions(parameters());$("steps").value=draftSteps;}
  try{
    const generated=geometry(parameters());
    if(merge&&customParts&&templateBaseline?.family===p.family)customParts=reconcileParts(templateBaseline.parts,customParts,generated);
    templateBaseline={family:p.family,parts:generated};
    const ps=customParts||generated;$("parts").value=JSON.stringify(ps,null,2);traceList(ps);listPieces(ps);geometryWarnings(ps);
  }catch(err){traceList([]);listPieces([]);geometryWarnings([]);$("parts").value="";$("status").textContent=err.message;}
  queueRender();
}
async function api(path, init){
  const response=window.MarkDesignerStatic?await window.MarkDesignerStatic.request(path,init):await fetch("api/"+path,init);
  if(!response.ok){
    let message;try{message=(await response.json()).error;}catch{}
    const error=Error(typeof message==="string"?message:"تعذر الاتصال بخدمة مارك ديزاينر. تحقّق من الإنترنت ثم أعد المحاولة.");error.status=response.status;throw error;
  }
  return response;
}
const jsonPost=obj=>({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(obj)});
let standaloneFilingLoader;
function filingHost() {
  try {
    if (window.parent !== window && window.parent.location.origin === location.origin) return window.parent;
  } catch {}
  return window;
}
async function designerFilingGateway(host) {
  if (host.MarkModelAttachments || host !== window || location.hostname !== "markrobot.wowfurniture.com.tr") return host.MarkModelAttachments;
  if (!standaloneFilingLoader) {
    standaloneFilingLoader = new Promise((resolve,reject) => {
      const script = document.createElement("script");
      script.src = "/modules/files/model-attachments.js?v=397";
      script.onload = resolve;
      script.onerror = () => { script.remove(); standaloneFilingLoader = undefined; reject(Error("تعذّر تحميل مجلدات الموديلات. أعد المحاولة.")); };
      document.head.append(script);
    });
  }
  await standaloneFilingLoader;
  if (!host.MarkModelAttachments) throw Error("تعذّر فتح ملفات الموديل.");
  return host.MarkModelAttachments;
}
function designerFilingScope() {
  const host = filingHost(), account = host.WFCloud?.getSnapshot?.();
  return JSON.stringify([window.DesignerLearning?.scope?.(),account?.workspaceId,account?.userId,account?.sessionVersion,account?.authGeneration]);
}
async function downloadLink(link, modelName, blob, originalScope = designerFilingScope()) {
  const host = filingHost(), href = link.href, filename = link.download;
  const assertScope = () => {
    if (designerFilingScope() !== originalScope) throw Error("تغيّر الحساب أثناء تجهيز الملف.");
  };
  const gateway = await designerFilingGateway(host);
  assertScope();
  if (modelName && gateway?.file) {
    if (!blob) {
      const url = new URL(href,location.href);
      if (!["http:","https:","blob:"].includes(url.protocol) || url.origin !== location.origin) throw Error("رابط ملف الموديل غير صالح.");
      const response = await fetch(url);
      if (!response.ok) throw Error("تعذّر تنزيل ملف الموديل.");
      blob = await response.blob();
    }
    assertScope();
    const file = new host.File([blob],filename,{type:blob.type || "application/octet-stream"});
    const receipt = await gateway.file(modelName,file);
    assertScope();
    if (receipt?.external) {
      const status = document.getElementById("jobNotice");
      if (status) status.textContent = receipt.path;
      return;
    }
  }
  const fallback = document.createElement("a");
  const fallbackUrl = blob ? URL.createObjectURL(blob) : href;
  fallback.href = fallbackUrl;
  fallback.download = filename;
  document.body.append(fallback);fallback.click();fallback.remove();
  if (blob) setTimeout(()=>URL.revokeObjectURL(fallbackUrl),30000);
}
function tab(plan){
  window.MarkGallery?.leave();
  $("photoPane").hidden=plan;$("planPane").hidden=!plan;
  $("photoTab").setAttribute("aria-pressed",String(!plan));$("planTab").setAttribute("aria-pressed",String(plan));
  if(plan)queueRender();
}
let orbit;
function queueRender(){
  clearTimeout(renderTimer);
  if(!$("planPane").hidden)$("renderState").textContent="";
  renderTimer=setTimeout(()=>{
    const drawing=!$("planPane").hidden;
    try{
      const spec=model();
      if(drawing){orbit??=initOrbit();orbit.show(spec);}
      window.MarkJoineryPanel?.show(spec,joineryFailure);
    }catch(e){
      window.MarkJoineryPanel?.show(null);
      if(drawing){orbit?.clear();$("renderState").textContent=e.message;}
    }
  },85);
}
$("savePng").onclick=async()=>{
  $("savePng").disabled=true;
  try{
    if(!orbit)throw Error("افتح المنظور أولاً.");
    const modelName=model().name,scope=designerFilingScope();
    const blob=await orbit.capture(),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download=(modelName||"Mark Designer")+".png";setTimeout(()=>URL.revokeObjectURL(url),30000);await downloadLink(a,modelName,blob,scope);
  }catch(e){$("renderState").textContent=e.message;}finally{$("savePng").disabled=false;}
};
$("saveView").onclick=async()=>{
  $("saveView").disabled=true;
  try{
    const spec=model(),scope=designerFilingScope(),blob=await(await api("render",jsonPost(spec))).blob();
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(spec.name||"Mark Designer")+".svg";setTimeout(()=>URL.revokeObjectURL(url),30000);
    await downloadLink(a,spec.name,blob,scope);
  }catch(e){$("renderState").textContent=e.message;}finally{$("saveView").disabled=false;}
};
$("photoTab").onclick=()=>tab(false);$("planTab").onclick=()=>tab(true);
$("design").addEventListener("input",e=>{
  const id=e.target.id;if(["review","brief","file","examples","explode"].includes(id))return;
  $("review").checked=false;$("status").textContent="";
  if([...geometryFields,"name","joint","material","steps","parts","pieceW","pieceD","pieceT","pieceX","pieceY","pieceZ"].includes(id))userEditedModel=true;
  if(["material","joint"].includes(id))DesignerLearning.protect(id);
  if(id==="family"){
    // A default name follows the piece; a name the owner typed stays.
    const typed=$("name").value.trim(),labels=[...$("family").options].map(o=>o.textContent.trim());
    if(!typed||typed==="طاولة وسط"||labels.includes(typed)||Object.values(families).includes(typed))$("name").value=$("family").selectedOptions[0]?.textContent.trim()||typed;
    DesignerLearning.apply();
    if($("family").value==="armchair_frame")$("material").value=armchairStockMaterial();
  }
  if(id==="family"&&specialFurniture[$("family").value]){const [w,d,h]=specialFurniture[$("family").value].size;$("width").value=w;$("depth").value=d;$("height").value=h;}
  if(geometryFields.includes(id)||id==="joint") updateGeometry(id==="joint",id!=="family");
  else if(id==="material")queueRender();
});
$("applyParts").onclick=()=>{
  try{
    const parts=JSON.parse($("parts").value);
    if(!Array.isArray(parts)||!parts.length)throw Error("أدخل قائمة قطع صالحة.");
    customParts=parts;$("parts").value=JSON.stringify(parts,null,2);traceList(parts);listPieces(parts);geometryWarnings(parts);$("review").checked=false;tab(true);$("status").textContent="طُبقت تعديلات القطع على الموديل.";
  }catch(e){$("status").textContent=e.message;}
};
const photoReferenceCopy={
  ar:["ارسم القطعة من هذه الصورة","صورة مطابقة","صورة مشابهة","مرجع الشركة","كتالوج مارك","فتح الموديل المرجعي","لم نجد موديلًا موثّقًا يطابق الصورة.","طقم الجوز المتداخل بالترصيع","كونسول الجوز بالترصيع","طاولة وسط جوز","فئة الأثاث المحتملة","من نفس فئة الأثاث","اختر فئة لعرض موديلات الكتالوج","سيستبدل هذا المرجع الموديل المفتوح. متابعة؟"],
  en:["Draw the part from this photo","Identical image","Similar image","Saved reference","Mark catalogue","Open reference model","No verified model matched this photo.","Inlaid walnut nesting tables","Inlaid walnut media console","Walnut coffee table","Possible furniture category","Same furniture category","Choose a catalogue category","Replace the open model with this reference?"],
  tr:["Parçayı bu fotoğraftan çiz","Aynı görsel","Benzer görsel","Kayıtlı referans","Mark kataloğu","Referans modelini aç","Bu fotoğrafla eşleşen doğrulanmış model bulunamadı.","Kakmalı ceviz zigon sehpa","Kakmalı ceviz TV ünitesi","Ceviz orta sehpa","Olası mobilya türü","Aynı mobilya türü","Katalog türünü seçin","Açık model bu referansla değiştirilsin mi?"],
  fr:["Tracer la pièce depuis cette photo","Image identique","Image similaire","Référence enregistrée","Catalogue Mark","Ouvrir le modèle de référence","Aucun modèle vérifié ne correspond à cette photo.","Tables gigognes en noyer incrusté","Meuble TV en noyer incrusté","Table basse en noyer","Catégorie de mobilier possible","Même catégorie de mobilier","Choisir une catégorie du catalogue","Remplacer le modèle ouvert par cette référence ?"],
  ru:["Обвести деталь по фото","Идентичное изображение","Похожее изображение","Сохранённый образец","Каталог Mark","Открыть модель образца","Для этого фото не найдено подтверждённой модели.","Вложенные столики из ореха с инкрустацией","ТВ-тумба из ореха с инкрустацией","Журнальный стол из ореха","Возможная категория мебели","Та же категория мебели","Выбрать категорию каталога","Заменить открытую модель этим образцом?"]
};
const photoCatalogue={
  "collection-trio":{label:7,family:"nested_tables",image:"collection-trio.png"},
  "collection-media":{label:8,family:"tv_console",image:"collection-media.png"},
  "studio-table":{label:9,family:"coffee_table",image:"studio-table.png"}
};
const chairPhotoCopy={
  ar:["هيكل كرسي مفرد","فتح هيكل قابل للتعديل","أبعاد القالب الابتدائية (عرض × عمق × ارتفاع)","أدخل قياسات الكرسي الفعلية وراجع التفاصيل الداخلية قبل التصنيع.","استكشف الموديلات حسب الفئة","اختر الفئة يدويًا إن كنت تعرفها."],
  en:["Armchair frame","Open editable frame","Starting template dimensions (width × depth × height)","Enter the chair’s measured dimensions and verify its internal construction before fabrication.","Explore models by category","Choose the category manually if you know it."],
  tr:["Berjer iskeleti","Düzenlenebilir iskeleti aç","Şablonun başlangıç ölçüleri (genişlik × derinlik × yükseklik)","Üretimden önce koltuğun gerçek ölçülerini girin ve iç yapısını doğrulayın.","Modelleri türe göre incele","Türü biliyorsanız elle seçin."],
  fr:["Ossature de fauteuil","Ouvrir une ossature modifiable","Dimensions initiales du gabarit (largeur × profondeur × hauteur)","Saisissez les dimensions mesurées du fauteuil et vérifiez sa structure intérieure avant fabrication.","Explorer les modèles par catégorie","Si vous connaissez la catégorie, sélectionnez-la."],
  ru:["Каркас кресла","Открыть редактируемый каркас","Исходные размеры шаблона (ширина × глубина × высота)","Перед изготовлением введите фактические размеры кресла и проверьте его внутреннюю конструкцию.","Модели по категориям","Если категория известна, выберите её вручную."]
};
const replacePhotoTemplate={
  ar:"هل تريد استبدال الموديل الحالي بقالب هيكل الكرسي؟",en:"Replace the current model with the armchair frame template?",
  tr:"Geçerli modeli berjer iskeleti şablonuyla değiştirmek istiyor musunuz?",fr:"Remplacer le modèle actuel par le gabarit d’ossature de fauteuil ?",
  ru:"Заменить текущую модель шаблоном каркаса кресла?"
};
const photoFeatureIds=["armrests","seat","backrest","seat_webbing","exposed_frame","cushions","multiple_seats","tabletop","shelves","drawers","doors","bed_platform"];
const photoReviewCopy={
  ar:["قراءة الصورة بالنموذج المحلي","التفاصيل الظاهرة لا تكفي لتحديد الموديل كاملًا.","مسندا ذراع","مقعد","مسند ظهر","أشرطة مقعد","هيكل مكشوف","وسائد","أكثر من مكان للجلوس","سطح طاولة","رفوف","أدراج","أبواب","منصة سرير"],
  en:["Local visual review","These details are insufficient to identify the whole model.","armrests","seat","backrest","seat webbing","exposed frame","cushions","multiple seats","tabletop","shelves","drawers","doors","bed platform"],
  tr:["Yerel görsel inceleme","Bu ayrıntılar modelin tümünü tanımlamaya yetmiyor.","kolçaklar","oturak","sırtlık","oturak kolonları","açık iskelet","minderler","birden fazla oturma yeri","masa tablası","raflar","çekmeceler","kapaklar","yatak platformu"],
  fr:["Analyse visuelle locale","Ces détails ne suffisent pas à identifier le modèle entier.","accoudoirs","assise","dossier","sangles d’assise","structure apparente","coussins","plusieurs places","plateau de table","étagères","tiroirs","portes","plateforme de lit"],
  ru:["Локальный анализ фото","Этих деталей недостаточно, чтобы определить модель целиком.","подлокотники","сиденье","спинка","ремни сиденья","открытый каркас","подушки","несколько мест","столешница","полки","ящики","дверцы","основание кровати"]
};
function showPhotoReferences(data,active){
  if(!active())return;
  const copy=photoReferenceCopy[window.DesignerLanguage?.current?.()]||photoReferenceCopy.ar;
  const chair=chairPhotoCopy[window.DesignerLanguage?.current?.()]||chairPhotoCopy.ar;
  const host=$("matches"),chosen=host.querySelector("select")?.value;host.replaceChildren();
  const button=(label,action)=>{const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent=label;b.onclick=action;return b;};
  const draw=button(copy[0],()=>{if(active())window.MarkPhotoMeasure?.drawPhoto();});draw.id="drawUploadedPart";host.append(draw);
  const matches=[...(data.catalogue||[]),...(data.reference_matches||[]).filter(m=>typeof m.id==="string"&&m.label&&m.similarity>0)]
    .sort((a,b)=>b.similarity-a.similarity);
  const local=data.visual_review?.source==="local_qwen"&&!matches.some(item=>item.similarity===1)?data.visual_review:null;
  const reviewCopy=photoReviewCopy[window.DesignerLanguage?.current?.()]||photoReviewCopy.ar;
  const features=Array.isArray(local?.features)?local.features.filter(id=>photoFeatureIds.includes(id)).map(id=>reviewCopy[2+photoFeatureIds.indexOf(id)]):[];
  const candidate=data.source==="local_ai"&&data.score>=.5?data.family:local?.family;
  const family=Object.hasOwn(families,candidate)?candidate:"";
  function familyName(key){return key==="armchair_frame"?chair[0]:Array.from($("family").options).find(o=>o.value===key)?.textContent||key;}
  $("analysis").textContent=[matches.length?"":copy[6],local&&features.length?reviewCopy[0]+" · "+features.join(window.DesignerLanguage.current()==="ar"?"، ":", "):"",
    local&&!family?reviewCopy[1]:"",family?copy[10]+" · "+familyName(family):!matches.length?chair[5]:""].filter(Boolean).join("\n");
  function card(ref,category=false){
    const catalog=ref.kind==="catalogue",row=photoCatalogue[ref.id],wrap=document.createElement("article"),caption=document.createElement("strong"),source=document.createElement("small");
    wrap.className="photo-reference-card";wrap.dataset.photoReference=ref.id;
    if(catalog){const img=document.createElement("img");img.src="./examples/"+ref.image;img.alt=copy[row.label];img.loading="lazy";wrap.append(img);}
    caption.textContent=catalog?copy[row.label]:ref.label;
    source.textContent=(catalog?copy[4]:copy[3])+" · "+(category?copy[11]:copy[ref.similarity===1?1:2]);
    const open=button(copy[5],async()=>{
      if(!active()||((userEditedModel||customParts)&&!window.confirm(copy[13])))return;
      open.disabled=true;
      try{
        if(catalog)await MarkDesignerProjects.openCatalogue(ref.id,active);
        else{
          await loadExamples();if(!active())return;
          const index=examples.findIndex(e=>e.id===ref.id);if(index<0)throw Error(copy[6]);
          $("examples").value=String(index);$("examples").dispatchEvent(new Event("change"));
        }
        if(active())document.dispatchEvent(new Event("designer-photo-applied"));
      }catch(e){if(active())$("analysis").textContent=e.message;}finally{open.disabled=false;}
    });
    wrap.append(caption,source,open);return wrap;
  }
  host.append(...matches.map(ref=>card(ref)));
  const select=document.createElement("select"),group=document.createElement("label"),related=document.createElement("div");
  group.textContent=chair[4];select.setAttribute("aria-label",chair[4]);select.add(new Option("—",""));related.className="buttons";
  for(const row of Object.values(photoCatalogue))select.add(new Option(familyName(row.family),row.family));
  select.add(new Option(chair[0],"armchair_frame"));
  select.add(new Option(familyName("sofa_frame"),"sofa_frame"));
  function byFamily(){
    related.replaceChildren();
    if(select.value==="armchair_frame"){
      const row=document.createElement("article"),name=document.createElement("strong"),note=document.createElement("small"),size=document.createElement("bdi");
      const [width,depth,height]=specialFurniture.armchair_frame.size;
      row.className="photo-reference-card";row.dataset.photoTemplate="armchair_frame";name.textContent=chair[0];
      size.dir="ltr";size.textContent=[width,depth,height].join(" × ")+" mm";
      note.append(chair[2]+" ",size,". "+chair[3]);
      const open=button(chair[1],async()=>{
        const changed=userEditedModel||customParts||selectedHardware().length;
        if(!active()||(changed&&!window.confirm(replacePhotoTemplate[window.DesignerLanguage.current()])))return;
        open.disabled=true;
        try{
          const p={...parameters(),family:"armchair_frame",material:armchairStockMaterial(),name:chair[0],width,depth,height,thickness:18,shape:"rectangular",count:2};
          const spec={name:p.name,material:p.material,parameters:p,parts:geometry(p),assembly:instructions(p).split("\n"),hardware:[],cnc:MarkDesignerCNC.settings()};
          await MarkDesignerProjects.openPhotoTemplate(spec,active);
          if(active())document.dispatchEvent(new Event("designer-photo-applied"));
        }catch(e){if(active())$("analysis").textContent=e.message;}finally{open.disabled=false;}
      });
      row.append(name,note,open);related.append(row);
    }
    if(select.value==="sofa_frame"&&window.MarkSofaProject){
      const label={ar:"ابدأ مشروع كنبة من هذه الصورة",en:"Start a sofa project from this photo",tr:"Bu fotoğraftan kanepe projesi başlat",fr:"Créer un projet de canapé à partir de cette photo",ru:"Начать проект дивана по фото"};
      related.append(button(label[DesignerLanguage.current()]||label.ar,()=>MarkSofaProject.fromPhoto(active)));
    }
    for(const [id,row] of Object.entries(photoCatalogue))if(row.family===select.value&&!matches.some(m=>m.kind==="catalogue"&&m.id===id))
      related.append(card({kind:"catalogue",id,image:row.image},true));
  }
  select.value=chosen??family;select.onchange=byFamily;byFamily();group.append(select);host.append(group,related);
}
let refreshPhotoSuggestions=null;
document.addEventListener("designer-language-change",()=>refreshPhotoSuggestions?.());
document.addEventListener("designer-scope-change",()=>{
  if(!refreshPhotoSuggestions)return;
  refreshPhotoSuggestions=null;++photoRequest;analysis=null;$("matches").replaceChildren();$("analysis").textContent="";
});
async function analyze(){
  if(!sourceImage)return;
  const file=sourceImage,generation=++photoRequest,account=window.DesignerLearning?.scope?.();
  const active=()=>generation===photoRequest&&sourceImage===file&&window.DesignerLearning?.scope?.()===account;
  const data=new FormData();data.append("image",file);
  const activity=activityStart("photo","مارك يقرأ صورة الموديل.");
  $("matches").replaceChildren();$("analysis").textContent="مارك يقرأ الصورة…";$("retry").hidden=true;
  try{
    const payload=await(await api("analyze",{method:"POST",body:data})).json();
    if(!active())return;
    const result=payload.analysis||{};
    const signature=window.MarkDesignerStatic.active?result.fingerprint:await MarkDesignerStatic.photoSignature(file);
    if(!active())return;
    analysis={...result,catalogue:MarkDesignerStatic.catalogueMatches(signature||"")};
    refreshPhotoSuggestions=()=>showPhotoReferences(analysis,active);
    refreshPhotoSuggestions();activityEnd(activity,"اكتملت قراءة الصورة. راجع المراجع والمقاسات.");
  }catch(e){if(active()){showPhotoReferences({},active);activityEnd(activity,e.message,true);$("analysis").textContent=e.message;$("retry").hidden=false;}}
}
let traceSelection;
document.addEventListener('designer-scope-change',()=>traceSelection?.abort());
async function selectImage(file){
  window.designerInspirationCredit=null;
  if(!file)return;
  traceSelection?.abort();
  const version=++selectionVersion,account=window.DesignerLearning?.scope?.();
  let extracted=false;
  if(!file.type.startsWith('image/')){
    const controller=traceSelection=new AbortController();
    try{
      const {traceMedia,selectTraceImage}=await import('./trace-source.mjs?v=405');
      if(controller.signal.aborted||version!==selectionVersion)return;
      if(traceMedia(file)){file=await selectTraceImage(file,{lang:window.DesignerLanguage?.current?.(),signal:controller.signal});extracted=true;}
      if(!file||controller.signal.aborted||version!==selectionVersion||window.DesignerLearning?.scope?.()!==account)return;
    }catch{if(!controller.signal.aborted)$("analysis").textContent="تعذّر فتح الملف";return;}
    finally{if(traceSelection===controller)traceSelection=null;}
  }
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)){
    if(!file.type.startsWith("image/")){$("analysis").textContent="اختر صورة من جهازك.";return;}
    const url=URL.createObjectURL(file);
    try{
      const image=new Image();image.src=url;await image.decode();
      const scale=Math.min(1,3200/Math.max(image.naturalWidth,image.naturalHeight));
      const cv=document.createElement("canvas");cv.width=Math.max(1,Math.round(image.naturalWidth*scale));cv.height=Math.max(1,Math.round(image.naturalHeight*scale));
      cv.getContext("2d").drawImage(image,0,0,cv.width,cv.height);
      const jpg=await new Promise(resolve=>cv.toBlob(resolve,"image/jpeg",.93));
      if(!jpg)throw Error();file=new File([jpg],file.name.replace(/\.[^.]+$/,"")+".jpg",{type:"image/jpeg"});
    }catch{$("analysis").textContent="تعذّرت قراءة صيغة الصورة. اختر صورة JPG أو PNG أو WEBP.";return;}
    finally{URL.revokeObjectURL(url);}
  }
  if(version!==selectionVersion)return;
  resetTrace();sourceImage=file;analysis=null;refreshPhotoSuggestions=null;$("review").checked=false;
  if(photoUrl)URL.revokeObjectURL(photoUrl);
  photoUrl=URL.createObjectURL(file);$("photo").src=photoUrl;$("photo").hidden=false;
  $("drop").classList.add("has-photo");$("filename").textContent=file.name;tab(false);
  if(extracted){
    ++photoRequest;$("analysis").textContent="";$("retry").hidden=true;
    refreshPhotoSuggestions=()=>showPhotoReferences({},()=>version===selectionVersion&&sourceImage===file&&window.DesignerLearning?.scope?.()===account);
    refreshPhotoSuggestions();
  }else analyze();
}
for(const input of ["file","cameraFile"])$(input).onchange=e=>{const file=e.target.files[0];e.target.value="";selectImage(file);};$("retry").onclick=analyze;
$("drop").ondragover=e=>{e.preventDefault();$("drop").classList.add("drag");};
$("drop").ondragleave=()=>$("drop").classList.remove("drag");
$("drop").ondrop=e=>{e.preventDefault();$("drop").classList.remove("drag");selectImage(e.dataTransfer.files[0]);};
let activeBrief=null,briefSerial=0;
const briefNotes=(first,notes)=>[first,...(notes||[])].map(line=>window.translateDesignerCopy?.(line)||line).join(" ");
document.addEventListener("click",event=>{
  if(activeBrief&&!activeBrief.shared&&event.target.closest?.("#applyBrief")){event.preventDefault();event.stopImmediatePropagation();activeBrief.cancel();}
},true);
$("applyBrief").onclick=async()=>{
  if(activeBrief){activeBrief.cancel();return;}
  const fromDictation=$("applyBrief").dataset.voicePreview==="true";
  const text=$("brief").value.trim();if(!text){$("briefStatus").textContent="اكتب اسم القطعة ومقاسها في المربع، أو اختر قالباً جاهزاً.";return;}
  if(window.MarkSofaProject?.suggestSet(text)){
    $("modelTool").click();$("briefStatus").textContent="افتح رابط عرض الطقم في مشروع الكنبة لمراجعة ترتيبه.";return;
  }
  const normalized=DesignerLanguage.normalize(text);
  const localBrief=window.DesignerOfflineTools?.brief(normalized);
  if(localBrief&&!localBrief.family&&!localBrief.material&&!localBrief.shape&&!localBrief.assembly.length&&!Object.keys(localBrief.dimensions_mm).length){
    const replies={ar:"أساعدك بتصميم الأثاث وتصنيعه وتجميعه. اكتب اسم القطعة ومقاسها، مثلاً طاولة بعرض ١٢٠ سم.",en:"I help with furniture design, fabrication and assembly. Enter a furniture piece and its dimensions, for example a table 120 cm wide.",tr:"Mobilya tasarımı, imalatı ve montajında yardımcı olabilirim. Bir mobilya ve ölçülerini yazın.",fr:"Je vous aide à concevoir, fabriquer et assembler des meubles. Indiquez un meuble et ses dimensions.",ru:"Я помогаю с проектированием, изготовлением и сборкой мебели. Укажите предмет и размеры."};
    $("briefStatus").textContent=replies[DesignerLanguage.current()]||replies.en;return;
  }
  const activity=activityStart("brief","مارك يراجع وصف الموديل.");
  const controller=new AbortController(),button=$("applyBrief"),status=$("briefStatus");
  const serial=++briefSerial,reference=selectionVersion,scope=window.DesignerLearning?.scope?.(),draftVersion=()=>reference===selectionVersion&&scope===window.DesignerLearning?.scope?.();
  const baselineParts=customParts,baselineFields=geometryFields.map(k=>$(k).value).join("|");
  const idle=button.textContent,copy={
    ar:["إلغاء تحليل الوصف","أُلغي تحليل الوصف.","جارٍ تحليل الوصف…"],en:["Cancel brief analysis","Brief analysis cancelled.","Analysing the brief…"],
    tr:["Analizi iptal et","Analiz iptal edildi.","Açıklama analiz ediliyor…"],fr:["Annuler l’analyse","Analyse annulée.","Analyse de la description…"],
    ru:["Отменить анализ","Анализ отменён.","Анализ описания…"]
  }[window.DesignerLanguage?.current()]||["إلغاء تحليل الوصف","أُلغي تحليل الوصف.","جارٍ تحليل الوصف…"];
  const active={cancel(){controller.abort();if(activeBrief!==active)return;activeBrief=null;if(!active.shared)button.textContent=idle;activityEnd(activity,copy[1]);status.textContent=copy[1];active.shared?.cancelled(copy[1]);}};
  active.shared=window.MarkRun?.start(button,{label:"brief",confirmCancel:true,onCancel:()=>active.cancel()});
  if(window.MarkRun&&!active.shared)return;
  activeBrief=active;if(!active.shared)button.textContent=copy[0];status.textContent=copy[2];active.shared?.started();
  try{
    const p=await(await api("brief",{...jsonPost({text:normalized}),signal:controller.signal})).json();
    if(controller.signal.aborted||activeBrief!==active)return;
      if(!draftVersion()||baselineParts!==customParts||geometryFields.map(k=>$(k).value).join("|")!==baselineFields||$("brief").value.trim()!==text){active.cancel();return;}
    if(p.family==="sofa_frame" && window.MarkSofaProject && /هلال|منحن|قوس|crescent|curved|arc sofa/i.test(text)){
      const message=MarkSofaProject.propose(text,p);
      $("modelTool").click();$("briefStatus").textContent=message;activityEnd(activity,message);active.shared?.end(message);return;
    }
            if(!p.family && !p.material && !p.shape && !(p.assembly||[]).length && !Object.keys(p.dimensions_mm||{}).length){
        const message="حدّد نوع الأثاث أو القطعة المطلوبة وأبعادها مع وحدة القياس، أو أضف صورة مرجعية.";
        $("briefStatus").textContent=message;activityEnd(activity,message);active.shared?.end(message);return;
      }
    if(p.family==="armchair_frame"||(!p.family&&$("family").value==="armchair_frame")){
      const current=parameters(),defaults=specialFurniture.armchair_frame.size,changing=current.family!=="armchair_frame",dims=p.dimensions_mm||{};
      armchairFrame(...["width","depth","height"].map((key,i)=>dims[key]??(changing?defaults[i]:current[key])),dims.thickness??current.thickness);
    }
    if(p.family==="armchair_frame"&&$("family").value!==p.family){
      const size=specialFurniture[p.family].size;
      if(!p.material)$("material").value=armchairStockMaterial();
      ["width","depth","height"].forEach((key,i)=>{$(key).value=size[i];});
      const priorName=$("name").value;
      if(!priorName.trim()||priorName==="طاولة وسط"||Object.values(families).includes(priorName)){
        $("name").value=$("family").querySelector('option[value="armchair_frame"]').textContent;
      }
    }
    for(const [k,v] of Object.entries(p.dimensions_mm||{}))if(["width","height","depth","thickness"].includes(k)&&Number(v)>0)$(k).value=v;
    if(families[p.family]&&$("family").value!==p.family){
      // A name nobody typed follows the described piece; a customer name stays.
      const typed=$("name").value.trim(),labels=[...$("family").options].map(o=>o.textContent.trim());
      $("family").value=p.family;
      if(!typed||typed==="طاولة وسط"||labels.includes(typed)||Object.values(families).includes(typed))$("name").value=$("family").selectedOptions[0]?.textContent.trim()||typed;
    }
    if(shapes[p.shape])$("shape").value=p.shape;
    if(p.material){DesignerLearning.protect("material");$("material").value=p.material;}
    const connectors=Array.isArray(p.assembly)?p.assembly.join(" "):String(p.assembly||"");
    // joint is null when the brief names two systems; the note then asks for a choice.
    if(p.joint!==undefined){if(Object.hasOwn(joints,p.joint||"")){DesignerLearning.protect("joint");$("joint").value=p.joint;}}
    else if(/minifix|مينيفكس/i.test(connectors)){DesignerLearning.protect("joint");$("joint").value="minifix";}
    else if(/screw|براغي/i.test(connectors)){DesignerLearning.protect("joint");$("joint").value="screws";}
    else if(/dowel|وتد|أوتاد/i.test(connectors)){DesignerLearning.protect("joint");$("joint").value="dowels";}
    if(families[p.family])DesignerLearning.apply();
    if(p.family==="nested_tables"&&Number.isInteger(p.quantity))$("count").value=p.quantity;
    updateGeometry();userEditedModel=true;$("review").checked=false;
    $("briefStatus").textContent=briefNotes("الموديل جاهز. راجع المقاسات في الخطوة 2 تحت.",p.notes);
    tab(true);document.dispatchEvent(new Event("designer-model-updated"));
    activityEnd(activity,"جهزت معاينة الموديل من وصفك.");
    active.shared?.end();activeBrief=null;if(!active.shared)button.textContent=idle;
    if(!fromDictation&&["width","depth","height"].every(k=>Number(p.dimensions_mm?.[k])>0)){
      const draft=model();
      draft.design_status="concept";draft.name=(families[p.family]||draft.name)+" — مسودة تصميم";
      draft.assembly=[...draft.assembly,"هذه مسودة من الوصف. تحقّق من سماكات الألواح والوصلات ومواضع الثقوب قبل التشغيل."];
      await queueExport(draft);
      if(serial!==briefSerial||!draftVersion())return;
      $("briefStatus").textContent=briefNotes("الموديل جاهز ومعه مسودة ملفات. راجع المقاسات في الخطوة 2، ثم افتح الملفات.",p.notes);
    }
  }catch(e){if(serial===briefSerial&&!controller.signal.aborted){activityEnd(activity,e.message,true);status.textContent=e.message;active.shared?.fail(e.message);}}finally{if(activeBrief===active){activeBrief=null;if(!active.shared)button.textContent=idle;}}
};
function initArabicDictation(){
  const Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition;
  const button=$("dictate"),field=$("brief"),submit=$("applyBrief"),status=$("briefStatus");
  button.hidden=false;button.setAttribute("aria-pressed","false");
  const idleLabel=button.textContent;
  if(!Recognizer){button.onclick=()=>{status.textContent="الإملاء غير متاح في هذا المتصفح. اكتب وصفك، أو استخدم ميكروفون لوحة المفاتيح.";field.focus();};return;}
  const handsFree=document.createElement("input"),choice=document.createElement("label");
  handsFree.type="checkbox";handsFree.id="voiceBuildPreview";choice.className="check";
  choice.append(handsFree,document.createTextNode("أنشئ المعاينة عند إيقاف الإملاء"));button.parentElement.after(choice);
  const errors={"not-allowed":"لم يُسمح باستخدام الميكروفون. يمكنك تعديل الإذن من المتصفح أو كتابة الوصف.","service-not-allowed":"خدمة الإملاء غير متاحة لهذا الموقع. يمكنك كتابة الوصف.","audio-capture":"تعذّر الوصول إلى الميكروفون. افحص توصيله وإذنه.","no-speech":"لم يُلتقط كلام واضح. حاول مجددًا أو اكتب الوصف.","network":"انقطع اتصال خدمة الإملاء. يمكنك المحاولة مجددًا أو كتابة الوصف.","language-not-supported":"خدمة الإملاء في هذا المتصفح لا تدعم العربية. استخدم ميكروفون لوحة المفاتيح أو اكتب الوصف."};
  let active=null;
  button.onclick=()=>{
    if(active){button.disabled=true;button.textContent="جارٍ الإنهاء…";try{active.markUserStopped=true;active.stop();}catch{active.abort();}return;}
    if(submit.disabled)return;
    let rec;
    try{rec=new Recognizer();}catch{status.textContent="تعذّر بدء الإملاء. يمكنك كتابة الوصف.";return;}
    const base=field.value.trimEnd(), limit=field.maxLength>0?field.maxLength:4000;
    const actor=window.DesignerLearning?.scope?.(),version=selectionVersion,fields=geometryFields.map(k=>$(k).value).join("|");
    let finals="",draft="",issue="",clipped=false;
    const combine=t=>[base,t].filter(Boolean).join(" ");
    function finish(){
      if(active!==rec)return;
      active=null;field.value=combine(finals).slice(0,limit);field.readOnly=false;
      button.disabled=false;button.textContent=idleLabel;button.setAttribute("aria-pressed","false");submit.disabled=false;
      status.textContent=issue||(clipped?"وصل الوصف إلى الحد الأقصى. راجع النص قبل إنشاء الموديل.":finals?"راجع النص وصحّح المقاسات والوحدات، ثم اضغط «"+submit.textContent+"».":"لم يُلتقط كلام مؤكّد. حاول مجددًا أو اكتب الوصف.");
      if(handsFree.checked&&rec.markUserStopped&&finals&&!issue&&!clipped&&
         actor===window.DesignerLearning?.scope?.()&&version===selectionVersion&&fields===geometryFields.map(k=>$(k).value).join("|")){
        submit.dataset.voicePreview="true";
        try{submit.click();}finally{delete submit.dataset.voicePreview;}
      }
    }
    active=rec;rec.lang=DesignerLanguage.voice();rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
    rec.onstart=()=>{if(active===rec)status.textContent="أستمع الآن. اذكر نوع الموديل والمقاسات مع وحداتها، ثم اضغط إيقاف.";};
    rec.onresult=e=>{
      if(active!==rec)return;
      const completed=[],preview=[];
      for(let i=0;i<e.results.length;i++){const r=e.results[i],words=(r[0]?.transcript||"").trim();if(words){preview.push(words);if(r.isFinal)completed.push(words);}}
      finals=completed.join(" ");draft=combine(preview.join(" "));clipped=draft.length>limit;field.value=draft.slice(0,limit);
    };
    rec.onerror=e=>{if(active!==rec)return;issue=errors[e.error]||"توقّف الإملاء. يمكنك مراجعة النص وإكماله بالكتابة.";finish();};
    rec.onend=finish;button.textContent="إيقاف الإملاء";button.setAttribute("aria-pressed","true");field.readOnly=true;submit.disabled=true;
    status.textContent="بانتظار إذن الميكروفون…";
    try{rec.start();}catch{issue="تعذّر بدء الإملاء. تحقق من إذن الميكروفون أو اكتب وصفك.";finish();}
  };
  window.addEventListener("pagehide",()=>{if(active)active.abort();});
}
initArabicDictation();
async function loadExamples(){
  try{
    examples=(await(await api("examples")).json()).examples||[];
    $("examples").replaceChildren(option("","اختر مرجعاً محفوظاً"),...examples.map((item,i)=>option(String(i),item.label||item.model.name)));
  }catch(e){$("examples").replaceChildren(option("","تعذّر تحميل المراجع"));}
}
$("examples").onchange=()=>{
  if($("examples").value==="")return;
  const m=examples[Number($("examples").value)].model;
  window.MarkCollectionLayout?.restore(m);
  for(const key of ["material","joint"])if(m.parameters?.[key])DesignerLearning.protect(key);
  for(const [k,v] of Object.entries(m.parameters||{}))if([...geometryFields,"joint","material","name"].includes(k))$(k).value=v;
  userEditedModel=true;restoreHardware(m.hardware);$("name").value=m.name;customParts=m.parts;updateGeometry(true);$("steps").value=(m.assembly||[]).join("\n");$("review").checked=false;tab(true);
};
async function finish(learn){
  if(exportPending||!$("design").reportValidity())return;
  if(!$("review").checked){$("review").focus();$("status").textContent="راجع الأبعاد والتجميع، ثم حدّد مربع المراجعة.";return;}
  exportPending=true;$("learn").disabled=true;$("export").disabled=learn;
  try{
    const m=model();
    if(pieceDirty)throw Error("اضغط تعديل القطعة لتثبيت أبعادها أولاً.");
    if($("parts").value.trim()!==JSON.stringify(m.parts,null,2))throw Error("طبّق تعديلات القطع أولاً.");
    if(learn){
      await api("learn",jsonPost({model:m,label:m.name,approved:true,fingerprint:analysis?.fingerprint||""}));
      await loadExamples();$("status").textContent="حُفظ الموديل ضمن المراجع المعتمدة.";
    }else{
      const durable=await queueExport(m);$("status").textContent=durable?"سُجّل طلب تجهيز الموديل ضمن أعمالي الأخيرة.":"بدأ تنزيل حزمة الموديل.";
    }
  }catch(e){$("status").textContent=e.message;}finally{exportPending=false;$("learn").disabled=false;syncExportButton();}
}
$("design").onsubmit=e=>{e.preventDefault();finish(false);};$("learn").onclick=()=>finish(true);
async function showAiInstall(){
  const ai=window.MarkDesignerLocalAI;
  if(!ai||!window.MarkDesignerStatic?.active)return;
  $("localAiSetup").hidden=false;
  try{
    if(await ai.hasModel()){$("installLocalAi").hidden=true;$("localAiStatus").textContent="تحليل الصور على الجهاز جاهز.";}
  }catch{}
}
$("installLocalAi").onclick=async()=>{
  const button=$("installLocalAi"),status=$("localAiStatus"),ai=window.MarkDesignerLocalAI;button.disabled=true;
  try{
    status.textContent="جارٍ تنزيل نموذج تحليل الصور…";
    if(!await ai.install(percent=>{if(Number.isFinite(percent))status.textContent="تنزيل نموذج تحليل الصور "+Math.round(percent)+"%";}))throw Error();
    button.hidden=true;status.textContent="تحليل الصور جاهز على هذا الجهاز.";if(sourceImage)await analyze();
  }catch{status.textContent="تعذّر تثبيت النموذج. يمكنك متابعة التصميم وإعادة المحاولة.";}
  finally{button.disabled=false;}
};
window.addEventListener("mark-designer-static",showAiInstall);
const bookletButton=document.createElement('button');
bookletButton.type='button';bookletButton.className='secondary';bookletButton.id='modelBooklet';
const bookletLabels={ar:'كتيّب تعليمات الموديل',en:'Model instruction booklet',tr:'Model talimat kitapçığı',fr:'Livret du modèle',ru:'Инструкция к модели'};
function refreshBookletLabel(){bookletButton.textContent=bookletLabels[window.DesignerLanguage?.current?.()]||bookletLabels.en;}
refreshBookletLabel();
$('learn').after(bookletButton);
new MutationObserver(refreshBookletLabel).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
bookletButton.onclick=async()=>{
  try{
    const spec=model(),lang=window.DesignerLanguage?.current?.()||'ar';
    const {openBooklet}=await import('../../modules/cad/model-booklet.mjs?v=405');
    openBooklet({model:spec,lang});
  }catch(error){$('jobNotice').textContent=error.message;}
};
initJobs();piecesInit();traceInit();updateGeometry();loadExamples();hardwareInit();loadHardware();


















