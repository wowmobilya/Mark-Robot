(() => {
  "use strict";
  const copy = {
    ar:["دليل التركيب والفك","مجموعة القطع","ترتيب التجميع","الفك","إكسسوارات الموديل","طباعة الدليل","رسم المورّد","راجع القطع بالترتيب العكسي لمجموعات الموديل. اسند الأجزاء قبل تحرير الوصلات.","حرّر قفل المنفيكس من وضع الربط بحسب رسم القطعة، ثم افصل الجزأين.","اسند القطعة، ثم فكّ البراغي المكشوفة بالمفك المطابق لرأس البرغي.","راجع الوصلات واللاصق قبل الفصل. يحتاج هذا الموديل إلى تعليمات فك معتمدة.","لم تُسجل خطوات تجميع.","لم يُحدد إكسسوار.","مصدر المورّد","قياسات الورشة","الكبيرة","الوسطى","الصغيرة","طاولة","مرجع فني","ملم","ابحث باسم القطعة أو رقمها","مراجع الإكسسوارات"],
    en:["Assembly and disassembly guide","Part group","Assembly order","Disassembly","Model hardware","Print guide","Supplier drawing","Review model groups in reverse order. Support the parts before releasing joints.","Release the cam according to the fitting drawing, then separate the two parts.","Support the part and remove exposed screws with the matching driver.","Check joints and adhesive before separation. An approved removal procedure is needed.","No assembly steps recorded.","No hardware selected.","Supplier source","Workshop measurements","Large","Middle","Small","Table","Technical reference","mm","Search by fitting or SKU","Hardware references"],
    tr:["Montaj ve söküm kılavuzu","Parça grubu","Montaj sırası","Söküm","Model bağlantıları","Kılavuzu yazdır","Üretici çizimi","Model gruplarını ters sırada inceleyin. Bağlantıları açmadan parçaları destekleyin.","Eksantriği üretici çizimine göre açın, ardından parçaları ayırın.","Parçayı destekleyip görünen vidaları uygun uçla sökün.","Ayırmadan önce bağlantıları ve yapıştırıcıyı kontrol edin. Onaylı söküm talimatı gerekir.","Montaj adımı girilmedi.","Bağlantı seçilmedi.","Üretici kaynağı","Atölye ölçüleri","Büyük","Orta","Küçük","Sehpa","Teknik referans","mm","Parça veya ürün kodu ara","Bağlantı referansları"],
    fr:["Guide de montage et démontage","Groupe de pièces","Ordre de montage","Démontage","Quincaillerie du modèle","Imprimer le guide","Dessin du fournisseur","Examinez les groupes dans l’ordre inverse. Soutenez les pièces avant de libérer les assemblages.","Déverrouillez l’excentrique selon le dessin du fabricant, puis séparez les pièces.","Soutenez la pièce et retirez les vis accessibles avec l’embout adapté.","Vérifiez les assemblages et la colle avant séparation. Une procédure de démontage validée est nécessaire.","Aucune étape de montage enregistrée.","Aucune quincaillerie sélectionnée.","Source du fournisseur","Mesures de l’atelier","Grand","Moyen","Petit","Table","Référence technique","mm","Rechercher par pièce ou référence","Références de quincaillerie"],
    ru:["Сборка и разборка","Группа деталей","Порядок сборки","Разборка","Фурнитура модели","Печать инструкции","Чертёж поставщика","Проверьте группы в обратном порядке. Зафиксируйте детали до ослабления соединений.","Разблокируйте эксцентрик по чертежу производителя и разъедините детали.","Поддерживая деталь, выкрутите доступные винты подходящей отвёрткой.","Перед разделением проверьте соединения и клей. Нужна утверждённая инструкция по разборке.","Шаги сборки не заданы.","Фурнитура не выбрана.","Источник поставщика","Размеры мастерской","Большой","Средний","Малый","Стол","Техническая справка","мм","Поиск по детали или артикулу","Справочник фурнитуры"]
  };
  const language = () => window.DesignerLanguage?.current?.() || document.documentElement.lang || "ar";
  let catalogue = [];
  function build(spec,lang=language()) {
    const t=copy[lang]||copy.ar, groups=new Map();
    for (const part of spec.parts||[]) {
      const id=String(part.id), trio=spec.referenceCollection?.kind==="trio" && /^(Large|Middle|Small)-/.exec(id);
      const nested=spec.parameters?.family==="nested_tables" && /^(?:Top|Side-[LR])-(\d+)$/.exec(id);
      const label=String(part.group || (trio?t[15+["Large","Middle","Small"].indexOf(trio[1])]:nested?t[18]+" "+nested[1]:t[1]));
      if (!groups.has(label)) groups.set(label,[]);
      groups.get(label).push(id);
    }
    const assembly=(spec.assembly||[]).filter(s=>typeof s==="string"&&s.trim());
    const explicit=(spec.disassembly||[]).filter(s=>typeof s==="string"&&s.trim());
    const hardware=(spec.hardware||[]).map(h=>{
      const item=catalogue.find(v=>v.reference && v.reference===h.reference && v.manufacturer===h.manufacturer);
      return {...h,...(item?.technical?{technical:item.technical}:{})};
    });
    const joint=spec.parameters?.joint, disassembly=explicit.length?explicit:joint==="unspecified"?[t[7]]:[t[7],t[joint==="minifix"||joint==="insert_m6"?8:joint==="screws"?9:10]];
    return {name:spec.name,language:lang,groups:[...groups].map(([label,partIds])=>({label,partIds})),assembly,disassembly,hardware,notes:[]};
  }
  const el=(tag,value)=>{const node=document.createElement(tag);if(value!==undefined)node.textContent=value;return node;};
  function list(entries,ordered=false){
    const result=el(ordered?"ol":"ul");
    for(const entry of entries)result.append(el("li",entry));
    return result;
  }
  function card(h,t){
    const box=el("section");
    box.className="joinery-fitting";box.append(el("strong",[h.label,h.manufacturer,h.reference].filter(Boolean).join(" · ")));
    const dims=Object.entries(h.measurements_mm||{}).filter(([,n])=>Number.isFinite(n));
    if(dims.length){
      const table=el("dl");for(const [name,value] of dims){
        const range=h.technical?.tolerances_mm?.[name];
        const tolerance=range && Number.isFinite(range.minus) && Number.isFinite(range.plus) ? " (−"+Math.abs(range.minus)+" / +"+range.plus+")":"";
        table.append(el("dt",name.replaceAll("_"," ")),el("dd",value+tolerance+" "+t[20]));
      }
      box.append(table);
    }
    if(h.technical){
      for(const key of ["material","thread","drive","pair_sku"]){if(h.technical[key])box.append(el("span",h.technical[key]));}
      try { const url=new URL(h.technical.source_url);
        if(url.protocol==="https:"){const a=el("a",t[13]+(h.technical.source_page?" · "+h.technical.source_page:""));a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";box.append(a);}
      } catch {}
    }else if(h.approved)box.append(el("small",t[14]));
    return box;
  }
  function normalized(value){return String(value||"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f]/g,"").replace(/[إأآ]/g,"ا")
    .replace(/من[في]?[في]?ك[ي]?س+|مينيفيكس|منفيكس|ميني ?فيكس|eksantrik|excentrique|minifiks|эксцентрик/g,"minifix")
    .replace(/زم[ا]?ك|zamak|zink|zinc|цинк/g,"zinc").replace(/براغي|برغي|برغى|vida|шуруп|винт|\bvis\b/g,"screw");}
  function init(){
    const host=document.getElementById("hardwarePanel");if(!host)return;
    const fold=el("details");fold.className="studio-fold joinery-guide";const summary=el("summary"),body=el("article"),references=el("details"),catalogTitle=el("summary"),query=el("input"),matches=el("div"),print=el("button");
    query.type="search";print.type="button";print.className="secondary";
    references.append(catalogTitle,query,matches);fold.append(summary,body,print,references);host.append(fold);
    function search(){const t=copy[language()]||copy.ar,q=normalized(query.value);matches.replaceChildren(...catalogue.filter(h=>!q||normalized([h.label,h.kind,h.reference,h.technical?.material,h.technical?.sku,...(h.aliases||[])].join(" ")).includes(q)).map(h=>card(h,t)));}
    function render(){
      const l=language(),t=copy[l]||copy.ar;summary.textContent=t[0];print.textContent=t[5];catalogTitle.textContent=t[22];query.placeholder=t[21];query.setAttribute("aria-label",t[21]);
      if (!fold.open)return;
      let m;try{m=build(model(),l);}catch(e){body.textContent=e.message;print.disabled=true;return;}
      print.disabled=false;body.replaceChildren(el("h3",m.name));
      for(const group of m.groups)body.append(el("h4",group.label),list(group.partIds));
      body.append(el("h4",t[2]),list(m.assembly.length?m.assembly:[t[11]],true),el("h4",t[3]),list(m.disassembly,true));
      if(m.groups.length>1)body.append(list(m.groups.slice().reverse().map(g=>g.label+" · "+g.partIds.join(", ")),true));
      body.append(el("h4",t[4]),...(m.hardware.length?m.hardware.map(h=>card(h,t)):[el("p",t[12])]));
      search();
    }
    query.oninput=search;fold.ontoggle=render;
    print.onclick=()=>{render();const page=el("article");page.id="joinery-print";page.dir=document.documentElement.dir;page.append(el("h1",summary.textContent),body.cloneNode(true));document.body.append(page);window.addEventListener("afterprint",()=>page.remove(),{once:true});window.print();};
    document.addEventListener("designer-model-updated",render);
    document.addEventListener("change",e=>{if(!fold.contains(e.target)&&e.target.closest("#design"))render();});
    window.addEventListener("designer-language-change",render);document.addEventListener("designer-language-change",render);
    render();
    fetch("./technical-hardware.json").then(r=>r.ok?r.json():null).then(data=>{if(Array.isArray(data?.items)){catalogue=data.items;render();}}).catch(()=>{});
  }
  window.MarkJoineryGuide=Object.freeze({build});init();
})();
