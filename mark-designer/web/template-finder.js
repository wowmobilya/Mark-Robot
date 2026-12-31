"use strict";
(() => {
  const rail=document.querySelector(".studio-rail");
  if(!rail)return;
  const languages=["ar","en","tr","fr","ru"];
  const copy={
    title:["قوالب الأثاث","Furniture templates","Mobilya şablonları","Gabarits de mobilier","Шаблоны мебели"],
    search:["ابحث عن قالب","Search templates","Şablon ara","Rechercher un gabarit","Найти шаблон"],
    category:["نوع الأثاث","Furniture type","Mobilya türü","Type de meuble","Тип мебели"],
    all:["كل الأنواع","All types","Tüm türler","Tous les types","Все типы"],
    tables:["الطاولات","Tables","Masalar","Tables","Столы"],
    storage:["أثاث التخزين","Storage","Depolama","Rangements","Хранение"],
    seating:["أثاث الجلوس","Seating","Oturma elemanları","Sièges","Мебель для сидения"],
    beds:["الأسرّة","Beds","Karyolalar","Lits","Кровати"],
    close:["إغلاق","Close","Kapat","Fermer","Закрыть"],
    back:["العودة إلى القوالب","All templates","Tüm şablonlar","Tous les gabarits","Все шаблоны"],
    width:["العرض","Width","Genişlik","Largeur","Ширина"],
    depth:["العمق","Depth","Derinlik","Profondeur","Глубина"],
    height:["الارتفاع","Height","Yükseklik","Hauteur","Высота"],
    invalid:["راجع المقاسات. لا تسمح هذه الأبعاد ببناء قطع القالب.","Check the dimensions. The template parts cannot be built at this size.","Ölçüleri kontrol edin. Şablon parçaları bu ölçülerde oluşturulamıyor.","Vérifiez les dimensions. Les pièces ne peuvent pas être générées à cette taille.","Проверьте размеры. Детали шаблона нельзя построить с такими размерами."],
    sofaHint:["هيكل خشبي بسطح مقعد ومسند ظهر وذراعين. راجع المقاس الخارجي قبل التنجيد.","Wooden frame with a seat deck, back and arms. Check its overall size before upholstery.","Oturak, sırt ve kollardan oluşan ahşap iskelet. Döşemeden önce dış ölçüleri kontrol edin.","Ossature en bois avec assise, dossier et accoudoirs. Vérifiez les dimensions hors tout avant le garnissage.","Деревянный каркас с основанием сиденья, спинкой и подлокотниками. Проверьте габариты перед обивкой."],
    dimension:["العرض × العمق × الارتفاع (مم)","Width × depth × height (mm)","Genişlik × derinlik × yükseklik (mm)","Largeur × profondeur × hauteur (mm)","Ширина × глубина × высота (мм)"],
    parts:["عدد القطع","Parts","Parça sayısı","Pièces","Детали"],
    apply:["فتح القالب للتعديل","Use this template","Şablonu düzenle","Ouvrir ce gabarit","Открыть шаблон"],
    restore:["استرجاع التصميم السابق","Restore previous design","Önceki tasarımı geri getir","Restaurer le modèle précédent","Вернуть предыдущий проект"],
    empty:["لم نجد قالبًا. جرّب اسمًا آخر أو غيّر النوع.","No matching templates. Try another name or type.","Eşleşen şablon yok. Başka bir ad veya tür deneyin.","Aucun gabarit trouvé. Essayez un autre nom ou type.","Шаблон не найден. Попробуйте другое название или тип."],
    failed:["تعذّر فتح القالب. راجع بيانات التصميم الحالي وأعد المحاولة.","Could not switch designs. Check the current draft and try again.","Tasarım değiştirilemedi. Geçerli taslağı kontrol edip tekrar deneyin.","Changement impossible. Vérifiez le modèle actuel et réessayez.","Не удалось сменить проект. Проверьте текущий эскиз и повторите."]
  };
  const groups={
    tables:["table","coffee_table","side_table","nested_tables","console"],
    storage:["cabinet","tv_console","nightstand","dresser","wardrobe"],
    seating:["sofa_frame","armchair_frame"],
    beds:["bed"]
  };
  const t=key=>copy[key][Math.max(0,languages.indexOf(DesignerLanguage.current()))];
  const el=(tag,id)=>{const node=document.createElement(tag);if(id)node.id=id;return node;};
  function button(id,style="secondary"){const b=el("button",id);b.type="button";b.className=style;return b;}
  const opener=button("openFurnitureTemplates","studio-template-launch"),dialog=el("dialog","furnitureTemplates");
  opener.setAttribute("aria-haspopup","dialog");opener.setAttribute("aria-controls",dialog.id);
  rail.querySelector(".studio-tools").after(opener);
  const head=el("div"),title=el("h2","templateTitle"),close=button("templateClose");
  title.tabIndex=-1;head.className="template-head";head.append(title,close);
  dialog.setAttribute("aria-labelledby",title.id);
  const layout=el("div"),browse=el("div"),filters=el("div"),search=el("input","templateSearch"),category=el("select","templateCategory");
  layout.className="template-layout";browse.className="template-browse";filters.className="template-filters";
  search.type="search";search.autocomplete="off";search.maxLength=80;
  filters.append(search,category);
  const grid=el("div","templateResults"),empty=el("p");empty.setAttribute("role","status");grid.className="template-grid";
  browse.append(filters,grid,empty);
  const detail=el("section","templateDetail"),back=button("templateList"),name=el("h3","templateName"),drawing=el("div"),partCount=el("div"),apply=button("templateApply","primary");
  detail.setAttribute("aria-labelledby",name.id);back.className="secondary template-list-back";drawing.className="template-drawing";
  const sizeLabel=el("legend"),sizeFields=el("div"),hint=el("p"),dimensionError=el("p","templateDimensionError");
  const axes=["width","depth","height"],drafts=new Map();
  const sizeInputs=Object.fromEntries(axes.map(axis=>{
    const label=el("label"),caption=el("span"),input=el("input","template-"+axis);
    input.type="number";input.min="1";input.max="100000";input.step="any";input.required=true;input.inputMode="decimal";
    input.setAttribute("aria-describedby",dimensionError.id);
    label.append(caption,input);sizeFields.append(label);
    return [axis,{input,caption}];
  }));
  const dimension=el("fieldset");
  sizeFields.className="template-dimensions";dimension.append(sizeLabel,sizeFields);
  dimensionError.setAttribute("role","status");dimensionError.className="template-dimension-error";
  hint.className=partCount.className="template-fact";detail.append(back,name,drawing,hint,dimension,dimensionError,partCount,apply);
  const footer=el("div"),restore=button("templateRestore"),status=el("p");
  footer.className="template-footer";restore.hidden=true;status.setAttribute("role","status");
  layout.append(browse,detail);footer.append(status,restore);dialog.append(head,layout,footer);document.body.append(dialog);
  const mobile=matchMedia("(max-width:680px)"),session=crypto.randomUUID();
  let entries=[],selected="",showDetail=false,depth=0,closing=false,busy=false,previous=null,owner=null,visit=0;
  const normalize=value=>String(value).normalize("NFKD").toLowerCase().replace(/\p{M}|ـ/gu,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/ı/g,"i");
  function familyLabel(id){return Array.from($("family").options).find(o=>o.value===id)?.textContent||families[id];}
  function build(id,group,dimensions=furnitureTemplateSize(id)){
    const [width,depth,height]=dimensions;
    const label=familyLabel(id),material=id==="armchair_frame"?armchairStockMaterial():$("material").value;
    const p={name:label,family:id,width,depth,height,thickness:18,shape:id==="coffee_table"?"oval":"rectangular",count:3,material,
      joint:["screws","minifix","insert_m6","dowels","miter45"].includes($("joint").value)?$("joint").value:"screws"};
    const spec={name:label,parameters:p,material,parts:geometry(p),assembly:instructions(p).split("\n"),hardware:[],cnc:MarkDesignerCNC.settings()};
    DesignerOfflineTools.validate(spec);
    const image=el("div");image.innerHTML=DesignerOfflineTools.svg(spec);
    image.firstElementChild.setAttribute("aria-hidden","true");
    return {id,group,label,spec,image:image.firstElementChild,terms:normalize([label,families[id],id.replaceAll("_"," "),t(group)].join(" "))};
  }
  function localized(){
    opener.textContent=title.textContent=t("title");close.textContent=t("close");back.textContent=t("back");restore.textContent=t("restore");apply.textContent=t("apply");
    sizeLabel.textContent=t("dimension");for(const axis of axes)sizeInputs[axis].caption.textContent=t(axis);search.placeholder=t("search");search.setAttribute("aria-label",t("search"));category.setAttribute("aria-label",t("category"));
    const value=category.value||"all";category.replaceChildren(...["all",...Object.keys(groups)].map(key=>new Option(t(key),key)));category.value=value;
    if(dialog.open)refresh();
  }
  function paint(){
    const query=search.value.trim(),text=normalize(query),alias=normalize(DesignerLanguage.normalize(query));
    const filtered=entries.filter(row=>(category.value==="all"||category.value===row.group)&&(!text||[text,alias].some(term=>row.terms.includes(term))));
    const picked=filtered.find(row=>row.id===selected)||filtered[0];
    selected=picked?.id||"";grid.replaceChildren();
    for(const row of filtered){
      const card=button(null,"template-card"),label=el("span");card.dataset.templateFamily=row.id;card.setAttribute("aria-pressed",String(row===picked));label.textContent=row.label;
      const size=el("bdi");size.className="template-card-size";size.dir="ltr";size.textContent=axes.map(axis=>row.spec.parameters[axis]).join(" × ");
      card.append(row.image.cloneNode(true),label,size);card.onclick=()=>choose(row.id);grid.append(card);
    }
    empty.hidden=!!picked;empty.textContent=picked?"":t("empty");detail.hidden=!picked;
    dialog.classList.toggle("show-template-detail",!!picked&&showDetail);
    if(!picked)return;
    name.textContent=picked.label;
    hint.hidden=picked.id!=="sofa_frame";hint.textContent=hint.hidden?"":t("sofaHint");
    const values=drafts.get(picked.id)||axes.map(axis=>picked.spec.parameters[axis]);
    for(const [index,axis] of axes.entries())sizeInputs[axis].input.value=values[index];
    preview(picked);
  }
  function preview(row){
    const inputs=axes.map(axis=>sizeInputs[axis].input);
    try{
      if(inputs.some(input=>!input.validity.valid))throw Error();
      const dimensions=inputs.map(input=>input.valueAsNumber);
      const unchanged=axes.every((axis,i)=>dimensions[i]===row.spec.parameters[axis]);
      const next=unchanged?row:build(row.id,row.group,dimensions);
      drawing.replaceChildren(next.image.cloneNode(true));drawing.hidden=false;
      partCount.textContent=t("parts")+" · "+next.spec.parts.length;
      dimensionError.textContent="";apply.disabled=busy;
      for(const input of inputs)input.removeAttribute("aria-invalid");
      return next.spec;
    }catch{
      drawing.hidden=true;partCount.textContent="";dimensionError.textContent=t("invalid");apply.disabled=true;
      for(const input of inputs)input.setAttribute("aria-invalid","true");
      return null;
    }
  }
  for(const {input} of Object.values(sizeInputs)){
    input.addEventListener("input",()=>{
      const row=entries.find(entry=>entry.id===selected);
      if(!row)return;
      drafts.set(selected,axes.map(axis=>sizeInputs[axis].input.value));
      preview(row);
    });
  }
  function refresh(){
    entries=Object.entries(groups).flatMap(([group,ids])=>ids.map(id=>build(id,group)));
    paint();
  }
  function writeHistory(level,replace=false){
    try{history[replace?"replaceState":"pushState"]({...history.state,designerTemplates:{session,level,id:selected}},"",location.href);depth=level;}catch{}
  }
  function choose(id){
    const wasDetail=showDetail;selected=id;showDetail=true;paint();
    if(mobile.matches){
      if(depth)writeHistory(2,wasDetail&&depth===2);
      back.focus();
    }else grid.querySelector('[data-template-family="'+id+'"]')?.focus({preventScroll:true});
  }
  function open(fromHistory=false){
    if(closing)return;
    if(!dialog.open){
      visit++;drafts.clear();owner=DesignerLearning.scope();search.value="";category.value="all";selected=$("family").value;showDetail=false;
      dialog.showModal();status.textContent="";refresh();title.focus({preventScroll:true});
    }
    if(!fromHistory&&!depth)writeHistory(1);
  }
  function closeDialog(){
    if(dialog.open)dialog.close();
    opener.focus({preventScroll:true});
  }
  function exit(){
    closeDialog();
    if(depth){closing=true;history.go(-depth);}else showDetail=false;
  }
  function toList(){
    if(depth===2){history.back();return;}
    showDetail=false;paint();grid.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  window.addEventListener("popstate",event=>{
    const route=event.state?.designerTemplates;
    if(route?.session!==session&&!dialog.open&&!closing)return;
    event.stopImmediatePropagation();closing=false;
    if(route?.session!==session){depth=0;closeDialog();return;}
    open(true);depth=route.level;showDetail=depth===2;selected=route.id;paint();
    if(showDetail)back.focus({preventScroll:true});else grid.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  },true);
  opener.onclick=()=>open();close.onclick=exit;back.onclick=toList;
  dialog.addEventListener("cancel",event=>{event.preventDefault();if(mobile.matches&&showDetail)toList();else exit();});
  for(const input of [search,category])input.addEventListener("input",()=>{showDetail=false;paint();});
  search.addEventListener("keydown",event=>{
    if(event.key==="Enter"&&selected){event.preventDefault();choose(selected);if(!mobile.matches)apply.focus();}
  });
  async function switchModel(restorePrevious){
    if(busy||!dialog.open||owner!==DesignerLearning.scope())return;
    const row=entries.find(entry=>entry.id===selected),checkpoint=previous;
    if(restorePrevious?!checkpoint:!row)return;
    const spec=restorePrevious?null:preview(row);
    if(!restorePrevious&&!spec)return;
    const serial=visit,currentView=()=>dialog.open&&serial===visit&&owner===DesignerLearning.scope()&&(restorePrevious||selected===row.id);
    busy=true;apply.disabled=restore.disabled=true;status.textContent="";
    for(const {input} of Object.values(sizeInputs))input.disabled=true;
    try{
      const current=await MarkDesignerProjects.captureCurrent();
      if(!currentView())return;
      if(restorePrevious)await MarkDesignerProjects.restoreSnapshot(checkpoint,currentView);
      else await MarkDesignerProjects.openModel(spec,{parametric:true});
      if(owner!==DesignerLearning.scope())return;
      previous=current;restore.hidden=false;exit();
    }catch{status.textContent=t("failed");}
    finally{
      busy=false;restore.disabled=false;
      for(const {input} of Object.values(sizeInputs))input.disabled=false;
      const active=entries.find(entry=>entry.id===selected);
      if(dialog.open&&active)preview(active);
    }
  }
  apply.onclick=()=>switchModel(false);restore.onclick=()=>switchModel(true);
  document.addEventListener("designer-scope-change",()=>{previous=null;restore.hidden=true;if(dialog.open)exit();});
  document.addEventListener("designer-language-change",localized);localized();
})();
