"use strict";
(() => {
  const familyTopics={armchair_frame:"armchair",sofa_frame:"sofa",table:"table",coffee_table:"coffee table",
    side_table:"side table",nested_tables:"nesting tables",console:"console table",cabinet:"cabinet",tv_console:"cabinet",
    nightstand:"side table",wardrobe:"wardrobe",dresser:"chest of drawers",bed:"bed"};
  const names={
    armchair:["كرسي بذراعين","Armchair","Berjer","Fauteuil","Кресло"],sofa:["كنبة","Sofa","Kanepe","Canapé","Диван"],
    table:["طاولة","Table","Masa","Table","Стол"],"coffee table":["طاولة وسط","Coffee table","Orta sehpa","Table basse","Журнальный столик"],
    "side table":["طاولة جانبية","Side table","Yan sehpa","Table d’appoint","Приставной столик"],
    "nesting tables":["طاولات متداخلة","Nesting tables","Zigon sehpa","Tables gigognes","Вложенные столики"],
    "console table":["طاولة كونسول","Console table","Konsol masa","Table console","Консольный стол"],
    cabinet:["خزانة","Cabinet","Dolap","Meuble de rangement","Шкаф"],"chest of drawers":["خزانة أدراج","Chest of drawers","Şifonyer","Commode","Комод"],
    wardrobe:["خزانة ملابس","Wardrobe","Gardırop","Armoire","Платяной шкаф"],bed:["سرير","Bed","Yatak","Lit","Кровать"]
  };
  const labels={
    ar:["كتالوج متحف فيكتوريا وألبرت","البحث عن قطع أثاث موثّقة","فئة البحث في المتحف","جارٍ البحث في المتحف…","تعذّر الاتصال بالكتالوج. أعد المحاولة.","لم نجد سجلات أثاث بهذه الفئة تتضمن الأبعاد والخامة.","الأبعاد كما نشرها المتحف","الخامة","الصانع","التاريخ","رقم الاقتناء","سجل المتحف","تاريخ الاسترجاع"],
    en:["Victoria and Albert Museum catalog","Find documented furniture","Museum search category","Searching the museum catalog…","Could not reach the catalog. Try again.","No furniture records with dimensions and material matched this category.","Dimensions as cataloged","Material","Maker","Date","Accession number","Museum record","Retrieved"],
    tr:["Victoria ve Albert Müzesi kataloğu","Belgelenmiş mobilyaları bul","Müze arama kategorisi","Müze kataloğu aranıyor…","Kataloğa erişilemedi. Tekrar deneyin.","Bu kategoride ölçüleri ve malzemesi belgelenmiş bir mobilya bulunamadı.","Katalogdaki ölçüler","Malzeme","Tasarımcı / üretici","Tarih","Envanter numarası","Müze kaydı","Erişim tarihi"],
    fr:["Catalogue du Victoria and Albert Museum","Trouver des meubles documentés","Catégorie recherchée au musée","Recherche dans le catalogue…","Catalogue inaccessible. Réessayez.","Aucun meuble assorti de dimensions et de matériau ne correspond à cette catégorie.","Dimensions du catalogue","Matériau","Créateur","Date","Numéro d’inventaire","Notice du musée","Consulté le"],
    ru:["Каталог Музея Виктории и Альберта","Найти предметы мебели","Категория музейного поиска","Идёт поиск в каталоге…","Не удалось связаться с каталогом. Повторите попытку.","В этой категории не найдено мебели с указанными размерами и материалом.","Размеры по данным музея","Материал","Автор","Дата","Инвентарный номер","Музейная запись","Дата обращения"]
  };
  const api="https://api.vam.ac.uk/v2";
  const cache=new Map(),ttl=15*60*1000;
  const text=value=>typeof value==="string"&&value.length<=2200?value.trim():"";
  const isFamily=(value,topic)=>text(value).toLowerCase()===topic;
  async function lookup(topic,signal){
    const options={credentials:"omit",referrerPolicy:"no-referrer",signal,redirect:"error"};
    async function read(path){
      const response=await fetch(api+path,options);
      if(!response.ok)throw Error("Museum unavailable");
      return response.json();
    }
    const list=await read("/objects/search?q_object_name="+encodeURIComponent(topic)+"&page_size=3");
    if(!Array.isArray(list.records))throw Error("Invalid museum response");
    const ids=[...new Set(list.records.slice(0,3).filter(row=>row&&isFamily(row.objectType,topic)&&/^O[0-9]{1,12}$/.test(row.systemNumber)).map(row=>row.systemNumber))];
    const responses=await Promise.allSettled(ids.map(async id=>{
      const {record:r}=await read("/museumobject/"+id);
      if(!r||r.systemNumber!==id||!isFamily(r.objectType,topic)||!text(r.accessionNumber))return null;
      const lengths=(Array.isArray(r.dimensions)?r.dimensions:[]).slice(0,24).filter(d=>d&&text(d.dimension)&&text(d.unit)&&/[0-9]/.test(text(d.value)));
      const dimensions=lengths.map(d=>[d.dimension,d.qualifier,d.value,d.unit,d.part,d.note].map(text).filter(Boolean).join(" ")).join("\n");
      const medium=text(r.materialsAndTechniques)||(Array.isArray(r.materials)?r.materials:[]).map(m=>text(m?.text)).filter(Boolean).join(", ");
      if(!dimensions||!medium)return null;
      const makers=[...(r.artistMakerPerson||[]),...(r.artistMakerOrganisations||[])].map(m=>text(m?.name?.text)).filter(Boolean);
      return {id,title:text(r.titles?.[0]?.title)||r.objectType,dimensions,medium,accession:r.accessionNumber,artist:makers.join(", "),date:text(r.productionDates?.[0]?.date?.text)};
    }));
    const rows=responses.filter(r=>r.status==="fulfilled"&&r.value).map(r=>r.value);
    if(!rows.length&&responses.some(r=>r.status==="rejected"))throw Error("Museum record unavailable");
    return rows;
  }
  function createPanel({library, topic, language, scope, insert, signal, onReference}){
    const cad=scope!=="designer";
    const el=(tag,text="")=>Object.assign(document.createElement(tag),{textContent:text});
    const panel=el("section"),heading=el("h4"),topicLabel=el("p"),button=el("button"),status=el("p"),results=el("div");
    panel.id=cad?scope+"-catalogue":"catalogueLookup";panel.className="catalogue-lookup";button.id=cad?scope+"-search":"searchMuseumCatalog";button.type="button";button.className="secondary";
    heading.id=cad?scope+"-title":"museumLookupTitle";panel.setAttribute("aria-labelledby",heading.id);results.id=cad?scope+"-records":"museumRecords";
    button.setAttribute("aria-controls",results.id);status.setAttribute("role","status");status.setAttribute("aria-live","polite");
    panel.append(heading,topicLabel,button,status,results);insert(panel);

    let current="",work=null,result=null,state="";
    function paint(){
      const lang=language(),l=labels[lang]||labels.ar,i=["ar","en","tr","fr","ru"].indexOf(lang);
      const key=topic();panel.hidden=!key;heading.textContent=l[0];button.textContent=l[1];button.disabled=state==="busy";
      topicLabel.textContent=key?l[2]+" · "+names[key][Math.max(0,i)]:"";
      status.textContent=state==="busy"?l[3]:state==="error"?l[4]:result&&!result.rows.length?l[5]:"";results.replaceChildren();
      if(!result||!key)return;
      for(const row of result.rows){
        const card=el("article"),name=el("h5",row.title),info=el("dl");name.lang="en";
        for(const [label,value] of [[l[6],row.dimensions],[l[7],row.medium],[l[8],row.artist],[l[9],row.date],[l[10],row.accession]]){
          if(!value)continue;
          const data=el("dd",value);data.lang="en";data.dir="auto";info.append(el("dt",label),data);
        }
        const link=el("a",l[11]+" #"+row.id);link.href="https://collections.vam.ac.uk/item/"+row.id+"/";
        link.target="_blank";link.rel="noopener noreferrer";card.append(name,info,link);
        if(onReference){
          const add=el("button",["أرفق المرجع بكتيّب التجميع","Attach to assembly booklet","Montaj kitapçığına ekle","Joindre au livret de montage","Добавить в сборочную карту"][Math.max(0,i)]);
          add.type="button";add.onclick=()=>{onReference({id:row.id,title:row.title,accession:row.accession,url:link.href,at:result.at});add.disabled=true;};card.append(add);
        }
        results.append(card);
      }
      if(result.rows.length)results.append(el("small",l[12]+" · "+new Intl.DateTimeFormat(lang,{dateStyle:"medium",timeStyle:"short"}).format(result.at)));
    }
    function reset(force=false){
      const key=topic();if(!force&&key===current)return;
      current=key;work?.abort();work=null;state="";result=null;
      if(cad)result=cache.get(key)||readSnapshot(key);paint();
    }
    button.onclick=async()=>{
      reset();const key=topic();if(!key||work)return;
      const saved=cache.get(key);if(!cad&&saved&&Date.now()-saved.at<ttl){result=saved;paint();return;}
      const controller=new AbortController();work=controller;state="busy";result=null;paint();
      const timer=setTimeout(()=>controller.abort(),9000);
      try{
        const rows=await lookup(key,controller.signal);
        if(work!==controller||key!==topic())return;
        result={rows,at:Date.now()};cache.set(key,result);state="";
        if(cad&&rows.length)try{localStorage.setItem("mark.public-furniture-reference."+key,JSON.stringify(result));}catch{}
      }catch{if(work===controller){state="error";if(cad)result=cache.get(key)||readSnapshot(key);}}
      finally{clearTimeout(timer);if(work===controller){work=null;paint();}}
    };
    library.addEventListener("toggle",()=>{if(!library.open&&work)reset(true);else reset();},{signal});
    signal?.addEventListener("abort",()=>{const pending=work;work=null;pending?.abort();panel.remove();},{once:true});
    reset(true);return {reset,paint};
  }
  function readSnapshot(key){
    try{
      const value=JSON.parse(localStorage.getItem("mark.public-furniture-reference."+key));
      if(!value||!Number.isFinite(value.at)||value.at<0||value.at>Date.now()||!Array.isArray(value.rows)||value.rows.length>3)return null;
      if(!value.rows.every(row=>row&&/^O[0-9]{1,12}$/.test(row.id)&&["title","accession","dimensions","medium"].every(k=>text(row[k]))))return null;
      return value;
    }catch{return null;}
  }
  window.WFFurnitureCatalogue=Object.freeze({mountSeating({library,chair,language,scope,signal,onReference}){
    return createPanel({library,topic:()=>chair?"armchair":"sofa",language:()=>language,scope,insert:node=>library.append(node),signal,onReference});
  }});
  function mount(){
    const library=document.getElementById("workshopIdeas");if(!library||document.getElementById("catalogueLookup"))return;
    const field=document.getElementById("family");
    const {reset,paint}=createPanel({library,topic:()=>familyTopics[field.value]||"",language:()=>window.DesignerLanguage.current(),scope:"designer",insert:node=>library.querySelector("a").after(node)});
    field.addEventListener("input",()=>reset());field.addEventListener("change",()=>reset());
    document.addEventListener("designer-model-updated",()=>reset());document.addEventListener("designer-language-change",paint);
    document.addEventListener("designer-scope-change",()=>reset(true));

  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
