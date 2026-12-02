"use strict";
(() => {
  const endpoint="https://sldthbnigivpsqixccah.supabase.co/functions/v1/mark-designer-advisor";
  const copy={
    ar:["استشارة الموديل","فحص الموديل وجلب المصادر","عدد القطع","قطع تتجاوز اللوح عند 0° و90°","زوايا داخلية تستدعي مراجعة الفريزة","اللوح (مم)","قطر الفريزة (مم)","أبحاث من دوريات محكّمة","إصدارات برامج CAD","تعذّر الاتصال بالمصدر.","لم تتوفر أبحاث مطابقة.","جارٍ البحث…","الترتيب","راجع الأبعاد والخلوص والتثبيت قبل التشغيل.","المصدر غير متاح","مراجع الموضوع"],
    en:["Model consultation","Inspect model and find sources","Parts","Parts exceeding stock at 0° and 90°","Inside corners requiring cutter review","Stock (mm)","Cutter diameter (mm)","Research from peer-reviewed journals","CAD software releases","Source connection unavailable.","No matching research found.","Searching…","Ranking","Review dimensions, clearance and fixturing before machining.","Source unavailable","Topic references"],
    tr:["Model danışmanı","Modeli incele ve kaynakları getir","Parça sayısı","0° ve 90° yönlerinde levhaya sığmayanlar","Freze için incelenecek iç köşeler","Levha (mm)","Freze çapı (mm)","Hakemli dergilerdeki araştırmalar","CAD yazılım sürümleri","Kaynağa bağlanılamadı.","Eşleşen araştırma yok.","Aranıyor…","Sıralama","İşlemeden önce ölçüleri, boşlukları ve bağlamayı kontrol edin.","Kaynak kullanılamıyor","Konu kaynakları"],
    fr:["Conseil sur le modèle","Examiner le modèle et chercher des sources","Pièces","Hors panneau à 0° et 90°","Angles rentrants à vérifier pour la fraise","Panneau (mm)","Diamètre de fraise (mm)","Recherches de revues à comité de lecture","Versions des logiciels de CAO","Source inaccessible.","Aucune étude correspondante.","Recherche…","Classement","Vérifiez les dimensions, les jeux et le bridage avant usinage.","Source indisponible","Références du sujet"],
    ru:["Консультация по модели","Проверить модель и найти источники","Детали","Не помещаются на листе при 0° и 90°","Внутренние углы для проверки фрезы","Лист (мм)","Диаметр фрезы (мм)","Работы из рецензируемых журналов","Версии программ САПР","Источник недоступен.","Подходящих публикаций нет.","Поиск…","Ранжирование","Перед обработкой проверьте размеры, зазоры и крепление.","Источник недоступен","Источники по теме"]
  };
  const topicLabels={ar:["توزيع القص","تلبيس القشرة","ثني الطبقات","تصميم الأثاث","تشطيب الأسطح"],en:["Cutting and nesting","Veneering","Laminated bending","Furniture CAD","Finishes"],fr:["Découpe et imbrication","Placage","Cintrage","CAO de mobilier","Finitions"],tr:["Kesim yerleşimi","Kaplama","Büküm","Mobilya CAD","Yüzey işlemleri"],ru:["Раскрой","Шпонирование","Гнутьё","САПР мебели","Отделка"]};
  const topics=["nesting","veneering","bending","furniture-cad","finishes"],cache=new Map();
  const lang=()=>{const l=globalThis.DesignerLanguage?.current?.();return copy[l]?l:"ar";};
  const el=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value||""});
  function choose(m){
    if(m.parts.some(p=>p.bend))return "bending";
    if(m.parameters?.family==="nested_tables")return "nesting";
    if(/veneer|قشر[ةه]|placage|kaplama|шпон/iu.test(m.material||""))return "veneering";
    return m.parts.some(p=>p.finish)?"finishes":"furniture-cad";
  }
  async function fetchReport(topic){
    const cached=cache.get(topic);if(cached&&Date.now()<cached.expires)return cached.data;
    const key=globalThis.MarkAdvisorPublicKey;
    if(typeof key!=="string"||!key)throw Error("advisor key unavailable");
    const response=await fetch(endpoint+"?"+new URLSearchParams({topic}),{headers:{apikey:key,Authorization:"Bearer "+key},credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error("advisor unavailable");const data=await response.json();
    if(data.topic!==topic||!Array.isArray(data.research?.items)||!Array.isArray(data.software?.items))throw Error("invalid report");
    cache.set(topic,{data,expires:Date.now()+(data.research.status==="unavailable"||data.software.status!=="ok"?60000:3600000)});return data;
  }
  function mount(){
    const host=document.getElementById("filesPanel")||document.getElementById("modelPanel");if(!host||document.getElementById("markAdvisor"))return;
    const box=el("details"),summary=el("summary"),action=el("button"),local=el("div"),references=el("div"),status=el("p");
    box.id="markAdvisor";box.className="studio-fold";action.id="advisorInspect";action.type="button";action.className="secondary";
    status.setAttribute("role","status");box.append(summary,action,local,status,references);host.append(box);
    let revision=0;
    function labels(){const t=copy[lang()];summary.textContent=t[0];action.textContent=t[1];}
    function link(text,raw,domain){
      const a=el("a",text);
      try{const u=new URL(raw);if(u.protocol!=="https:"||u.hostname!==domain)return el("span",text);a.href=u.href;}catch{return el("span",text);}
      a.target="_blank";a.rel="noopener noreferrer";return a;
    }
    function current(){
      const m=model(),r=MarkDesignerCNC.analyze(m),t=copy[lang()],s=r.settings;
      const stats=[[t[2],r.parts.length],[t[5],s.stock_width_mm+" × "+s.stock_height_mm],[t[6],s.cutter_diameter_mm],[t[3],r.parts.filter(p=>p.fit_orientation_deg===null).length],[t[4],r.parts.reduce((n,p)=>n+p.sharp_internal_corners.length+p.sampled_internal_arcs.filter(a=>a.below_cutter_radius).length,0)]];
      const list=el("ul");for(const [k,v] of stats)list.append(el("li",k+" · "+v));
      local.replaceChildren(list,el("small",t[13]));return choose(m);
    }
    function clear(){revision++;status.textContent="";references.replaceChildren();local.replaceChildren();action.disabled=false;if(box.open){try{current();}catch(e){status.textContent=e.message;}}}
    async function inspect(){
      const version=++revision,t=copy[lang()];references.replaceChildren();
      try{
        const topic=current();status.textContent=t[11];action.disabled=true;
        const data=await fetchReport(topic);if(version!==revision)return;
        status.textContent=t[15]+" · "+topicLabels[lang()][topics.indexOf(topic)];
        references.append(el("h4",t[7]));
        const research=data.research;
        if(research.status!=="ok")references.append(el("p",research.status==="no_matches"?t[10]:t[9]));
        else{
          const ul=el("ul");for(const r of research.items.slice(0,3)){const li=el("li");li.append(link(r.title,r.url,"doi.org"),el("small"," · "+[r.journal,r.publisher,r.year,r.doi].filter(Boolean).join(" · ")));ul.append(li);}
          references.append(ul,el("small",t[12]+" · "+(research.rankedBy==="gte-small"?"gte-small":"Crossref")));
        }
        references.append(el("h4",t[8]));const ul=el("ul");for(const r of data.software.items.slice(0,2)){const li=el("li");
          li.append(link(r.name+" · "+(r.status==="ok"?r.version:t[14]),r.url,"github.com"));
          if(r.status==="ok"&&typeof r.published_at==="string")li.append(el("small"," · "+r.published_at.slice(0,10)));ul.append(li);}
        references.append(ul);
      }catch{if(version===revision)status.textContent=t[9];}finally{if(version===revision)action.disabled=false;}
    }
    action.onclick=inspect;box.addEventListener("toggle",()=>{labels();if(box.open){try{current();}catch(e){status.textContent=e.message;}}});
    document.addEventListener("designer-model-updated",clear);document.addEventListener("designer-language-change",()=>{labels();clear();});labels();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
