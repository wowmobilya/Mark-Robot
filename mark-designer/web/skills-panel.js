"use strict";
/* Workshop skills: habits learned from designs the owner approves, plus rules read from earlier models and from cited manufacturers. */
window.MarkSkills=(()=>{
  const L=window.MarkSkillLearner,prefix="mark-designer.skills.v1.";
  const copy={
    ar:{title:"مهارات الورشة",approve:"اعتمد هذا الموديل ليتعلّم منه مارك",again:"حدّث ما تعلّمه من هذا الموديل",done:"تعلّم مارك من هذا الموديل.",cannot:"أكمل مقاسات الموديل أولاً.",
      learned:"تعلّمها من موديلاتك المعتمدة",none:"اعتمد موديلين متشابهين ليصبح ما يتكرر بينهما مهارة.",from:"من",hint:"اقتراح من موديل واحد",use:"استعمل",edit:"تعديل",remove:"حذف",save:"حفظ",cancel:"إلغاء",edited:"عدّلتها أنت",
      seed:"قواعد من رسم موديلاتك السابقة",seedNote:"للرجوع إليها. لا تغيّر الموديل تلقائياً.",sourced:"قواعد من المصانع والمورّدين",sourcedNote:"المصدر موجود مع كل قاعدة. راجعه قبل الشغل.",source:"المصدر",restore:"أعد المهارات المحذوفة",full:"تعذّر الحفظ على هذا الجهاز.",
      kind:{material:"الخامة",thickness:"السماكة",joinery:"طريقة التجميع",width:"العرض",depth:"العمق",height:"الارتفاع"}},
    en:{title:"Workshop skills",approve:"Approve this model so Mark learns from it",again:"Update what was learned from this model",done:"Mark learned from this model.",cannot:"Complete the model dimensions first.",
      learned:"Learned from your approved models",none:"Approve two similar models and what they share becomes a skill.",from:"From",hint:"Suggestion from one model",use:"Use",edit:"Edit",remove:"Delete",save:"Save",cancel:"Cancel",edited:"Edited by you",
      seed:"Rules from your earlier model drawings",seedNote:"For reference. They do not change a model by themselves.",sourced:"Rules from manufacturers and suppliers",sourcedNote:"Each rule links to its source. Check it before production.",source:"Source",restore:"Restore deleted skills",full:"Could not save on this device.",
      kind:{material:"Material",thickness:"Thickness",joinery:"Joinery",width:"Width",depth:"Depth",height:"Height"}},
    tr:{title:"Atölye becerileri",approve:"Mark'ın öğrenmesi için bu modeli onayla",again:"Bu modelden öğrenileni güncelle",done:"Mark bu modelden öğrendi.",cannot:"Önce model ölçülerini tamamlayın.",
      learned:"Onayladığınız modellerden öğrenilenler",none:"Benzer iki model onaylayın; ortak olanlar beceriye dönüşür.",from:"Kaynak",hint:"Tek modelden öneri",use:"Kullan",edit:"Düzenle",remove:"Sil",save:"Kaydet",cancel:"İptal",edited:"Siz düzenlediniz",
      seed:"Önceki model çizimlerinizden kurallar",seedNote:"Bilgi içindir. Modeli kendiliğinden değiştirmez.",sourced:"Üretici ve tedarikçi kuralları",sourcedNote:"Her kuralın kaynağı yanındadır. Üretimden önce kontrol edin.",source:"Kaynak",restore:"Silinen becerileri geri getir",full:"Bu cihaza kaydedilemedi.",
      kind:{material:"Malzeme",thickness:"Kalınlık",joinery:"Birleştirme",width:"Genişlik",depth:"Derinlik",height:"Yükseklik"}},
    fr:{title:"Savoir-faire de l’atelier",approve:"Valider ce modèle pour que Mark en apprenne",again:"Mettre à jour ce que Mark a appris de ce modèle",done:"Mark a appris de ce modèle.",cannot:"Complétez d’abord les dimensions.",
      learned:"Appris de vos modèles validés",none:"Validez deux modèles proches : ce qu’ils partagent devient un savoir-faire.",from:"De",hint:"Suggestion d’un seul modèle",use:"Utiliser",edit:"Modifier",remove:"Supprimer",save:"Enregistrer",cancel:"Annuler",edited:"Modifié par vous",
      seed:"Règles tirées de vos anciens modèles",seedNote:"À titre de référence. Elles ne modifient pas le modèle.",sourced:"Règles des fabricants et fournisseurs",sourcedNote:"Chaque règle renvoie à sa source. Vérifiez-la avant la production.",source:"Source",restore:"Restaurer les éléments supprimés",full:"Enregistrement impossible sur cet appareil.",
      kind:{material:"Matériau",thickness:"Épaisseur",joinery:"Assemblage",width:"Largeur",depth:"Profondeur",height:"Hauteur"}},
    ru:{title:"Навыки мастерской",approve:"Одобрить модель, чтобы Марк на ней учился",again:"Обновить выученное из этой модели",done:"Марк выучил эту модель.",cannot:"Сначала укажите размеры модели.",
      learned:"Выучено из одобренных моделей",none:"Одобрите две похожие модели: общее станет навыком.",from:"Из",hint:"Подсказка из одной модели",use:"Применить",edit:"Изменить",remove:"Удалить",save:"Сохранить",cancel:"Отмена",edited:"Изменено вами",
      seed:"Правила из ваших прежних чертежей",seedNote:"Для справки. Сами модель не меняют.",sourced:"Правила производителей и поставщиков",sourcedNote:"У каждого правила есть источник. Проверьте его перед работой.",source:"Источник",restore:"Вернуть удалённые навыки",full:"Не удалось сохранить на устройстве.",
      kind:{material:"Материал",thickness:"Толщина",joinery:"Соединение",width:"Ширина",depth:"Глубина",height:"Высота"}}
  };
  const fields={material:"material",joinery:"joint",thickness:"thickness",width:"width",depth:"depth",height:"height"};
  const byId=id=>document.getElementById(id),lang=()=>{const l=window.DesignerLanguage?.current?.();return copy[l]?l:"ar";};
  const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!=null)node.textContent=text;return node;};
  const button=(text,run,className="secondary")=>{const b=el("button",className,text);b.type="button";b.onclick=run;return b;};
  const scope=()=>window.DesignerLearning?.scope?.()||null;
  let seeds=null,editing=null,message="";
  function read(){try{const s=scope();return s?JSON.parse(localStorage.getItem(prefix+encodeURIComponent(s))):null;}catch{return null;}}
  function write(state){
    const s=scope();if(!s)return false;
    try{localStorage.setItem(prefix+encodeURIComponent(s),JSON.stringify(state));return true;}catch{message=copy[lang()].full;return false;}
  }
  // The same family and size is one model, so approving it again replaces its vote.
  const identity=spec=>[spec.parameters.family,spec.parameters.width,spec.parameters.depth,spec.parameters.height].join("-");
  function currentSpec(){try{const spec=model();return spec?.parts?.length&&spec.parameters?.family?spec:null;}catch{return null;}}
  function suggest(family){
    const found=L.suggest(read(),family);
    return Object.fromEntries(Object.entries(found).filter(([kind])=>kind==="material"||kind==="joinery").map(([kind,x])=>[fields[kind],x.value]));
  }
  const box=el("details","skills-panel"),summary=el("summary"),body=el("div");box.id="workshopSkills";box.append(summary,body);
  const shown=x=>x.kind==="joinery"?[...byId("joint").options].find(o=>o.value===x.value)?.textContent||x.value:typeof x.value==="number"?x.value+" mm":x.value;
  function change(next){message="";write(next);editing=null;render();}
  function put(x){
    const field=byId(fields[x.kind]);if(!field)return;
    if(field.tagName==="SELECT"&&![...field.options].some(o=>o.value===x.value))return;
    field.value=x.value;field.dispatchEvent(new Event("input",{bubbles:true}));
  }
  function row(x,c){
    const item=el("li","skill-row"),name=el("b","",c.kind[x.kind]),value=el("bdi","",shown(x)),tools=el("div","skill-tools");
    item.dataset.skill=x.key;
    if(editing===x.key){
      let input;
      if(x.kind==="joinery"){input=el("select");for(const o of byId("joint").options)if(o.value&&o.value!=="unspecified")input.append(new Option(o.textContent,o.value));}
      else{input=el("input");input.type=typeof x.value==="number"?"number":"text";if(input.type==="number"){input.min="1";input.step="any";}else input.maxLength=80;input.required=true;}
      input.value=x.value;input.setAttribute("aria-label",c.kind[x.kind]);
      item.append(name,input,tools);
      tools.append(button(c.save,()=>{if(!input.reportValidity())return;change(L.edit(read(),x.key,input.type==="number"?input.valueAsNumber:input.value));}),button(c.cancel,()=>{editing=null;render();}));
      return item;
    }
    const note=el("small","",x.edited?c.edited:(x.ready?"":c.hint+". ")+c.from+": "+x.learned_from.map(m=>m.title).join("، "));
    item.append(name,value,note,tools);
    tools.append(button(c.use,()=>put(x)),button(c.edit,()=>{editing=x.key;render();}),button(c.remove,()=>change(L.remove(read(),x.key))));
    return item;
  }
  function render(){
    if(!L||!byId("family"))return;
    const c=copy[lang()],s=scope();box.hidden=!s;if(!s)return;
    const state=read(),family=byId("family").value,spec=currentSpec(),known=!!(spec&&state?.models?.[identity(spec)]);
    summary.textContent=c.title;body.replaceChildren();
    body.append(button(known?c.again:c.approve,()=>{
      const now=currentSpec();if(!now){message=c.cannot;render();return;}
      const p=now.parameters,label=(byId("family").selectedOptions[0]?.textContent||p.family)+" "+[p.width,p.depth,p.height].join("×");
      message=c.done;write(L.approve(read(),{id:identity(now),title:label,spec:now,approved:true,time:Date.now()}));render();
    },"primary skill-approve"));
    const live=el("p","part-hint",message);live.setAttribute("role","status");body.append(live);
    const mine=L.skills(state).filter(x=>x.scope===family);
    body.append(el("h4","",c.learned));
    if(mine.length){const list=el("ul","skill-list");list.append(...mine.map(x=>row(x,c)));body.append(list);}else body.append(el("p","part-hint",c.none));
    if(Object.keys(state?.removed||{}).length)body.append(button(c.restore,()=>{let next=read();for(const key of Object.keys(next.removed))next=L.restore(next,key);change(next);}));
    if(seeds&&!state?.removed?.["seed|all"]){
      const ar=lang()==="ar",rows=seeds.skills.filter(x=>!state?.removed?.["seed|"+x.id]);
      const group=(key,title,hint,items)=>{
        if(!items.length)return;
        const fold=el("details","skill-seeds"),list=el("ul","skill-list");
        for(const x of items){
          const item=el("li","skill-row"),tools=el("div","skill-tools"),text=el("span","",ar?x.title_ar:x.title_en),src=el("small");
          src.append(c.from+": ");x.learned_from.forEach((m,i)=>{if(i)src.append("، ");src.append(el("bdi","",seeds.models[m]));});
          if(ar&&x.why_ar)src.append(" · "+x.why_ar);
          if(/^https:\/\//.test(x.source_url||"")){const link=el("a","skill-source",c.source);link.href=x.source_url;link.target="_blank";link.rel="noopener noreferrer";src.append(" · ",link);}
          tools.append(button(c.remove,()=>{box.dataset[key]="open";change(L.remove(read(),"seed|"+x.id));}));item.append(text,src,tools);list.append(item);
        }
        fold.open=box.dataset[key]==="open";fold.ontoggle=()=>{box.dataset[key]=fold.open?"open":"";};
        fold.append(el("summary","",title+" ("+items.length+")"),el("p","part-hint",hint),list);body.append(fold);
      };
      group("seeds",c.seed,c.seedNote,rows.filter(x=>x.status!=="sourced"));
      group("sourced",c.sourced,c.sourcedNote,rows.filter(x=>x.status==="sourced"));
    }
  }
  function mount(){
    const after=byId("learnedPreferences");if(after)after.after(box);else byId("modelPanel")?.append(box);
    const refresh=()=>{if(!editing)render();};
    byId("design").addEventListener("input",e=>{if(!box.contains(e.target)&&["family","width","depth","height"].includes(e.target.id)){message="";refresh();}});
    for(const name of ["designer-language-change","designer-scope-change"]){document.addEventListener(name,refresh);window.addEventListener(name,refresh);}
    render();
    fetch("./workshop-skills.json").then(r=>r.ok?r.json():null).then(d=>{if(d?.schema===1&&Array.isArray(d.skills)){seeds=d;refresh();}}).catch(()=>{});
  }
  document.addEventListener("DOMContentLoaded",mount);
  return Object.freeze({suggest,render});
})();
