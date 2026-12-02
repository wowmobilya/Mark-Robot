"use strict";
(() => {
  const base="https://www.ikea.com/";
  const guides={
    pax:"ca/en/files/pdf/8d/2a/8d2a3af1/pax-and-komplement-buying-guide-en-fy26-l1.pdf#page=3",
    besta:"gb/en/files/pdf/1b/5a/1b5a7c7b/besta_buying_guide_feb_22.pdf#page=8",
    malm:"mx/en/files/pdf/8b/25/8b25490f/malm_buying_guide_a4_noto.pdf#page=4"
  };
  const references=[];
  function add(family,name,w,d,h,source,note="",contextOnly=false){
    references.push({family,name,width:w,depth:d,height:h,source:new URL(source,base).href,note,contextOnly});
  }
  add("bed","MALM",1760,2090,1000,"at/en/p/malm-bed-frame-high-white-stained-oak-veneer-40263103/","الارتفاع عند لوح الرأس. مرتبة المنتج 1600 × 2000 مم. افحص مسند المرتبة والخلوص الداخلي في تصميمك.");
  for(const width of [500,750,1000])for(const depth of [350,580])for(const height of [2010,2360])
    add("wardrobe","PAX",width,depth,height,guides.pax,"مقاس اسمي للهيكل. راجع الأبعاد الفعلية مع الباب وخلوص التركيب عند الجدار والسقف.");
  for(const height of [380,640])add("tv_console","BESTÅ",1800,400,height,guides.besta,"أبعاد هيكل وحدة التلفزيون في دليل BESTÅ.");
  add("coffee_table","LACK",900,550,450,"gb/en/p/lack-coffee-table-white-90449905/");
  add("side_table","LACK",550,550,450,"sa/en/p/lack-side-table-white-30449908/");
  for(const width of [730,1050])add("table","MICKE · مكتب",width,500,750,"in/en/files/pdf/c3/07/c307a741/micke.pdf#page=2");
  add("cabinet","BILLY · مكتبة",800,280,2020,"sa/en/p/billy-bookcase-white-20522046/");
  add("dresser","MALM · ثلاثة أدراج",800,480,780,guides.malm);
  add("nightstand","MALM · كومودينو بدرجين",400,480,550,guides.malm,"يُستخدم المقاس الخارجي فقط؛ تجميع الكومودينو حسب الموديل المختار في البرنامج.");

  add("console","HEMNES",1570,400,740,"https://www.ikea.com.tr/en/product/hemnes-white-varnish-157x40x74-cm-console-00251814");
  add("sofa_frame","KLIPPAN · كنبة منجّدة بمقعدين",1800,880,660,"au/en/files/pdf/7b/62/7b620924/klippan_buying-guide_fy24.pdf#page=2","قياسات الكنبة بعد التنجيد. للمقارنة مع مساحة الغرفة فقط. يتطلب الهيكل قياسات مستقلة لطبقات الإسفنج والقماش.",true);
  add("nested_tables","VITTSJÖ · طقم طاولتين",900,500,500,"kw/en/p/vittsjoe-nest-of-tables-set-of-2-light-beige-glass-90604350/","أبعاد الطقم المنشورة: أقصى طول 900، عرض 500 وارتفاع 500 مم. راجع أبعاد كل طاولة وخلوص التداخل مستقلةً.",true);

  function refresh(){
    const host=document.getElementById("sizeReferences");
    if(!host)return;
    const family=$("family").value, limit=$("sizeLimit"),select=$("sizePick"), button=$("sizeApply"),link=$("sizeSource"),note=$("sizeNote");
    const max=limit.value===""&&!limit.validity.badInput?Infinity:limit.valueAsNumber;
    const matches=references.filter(r=>r.family===family && r.width<=max && max>0);
    const prior=select.value;
    select.replaceChildren(...matches.map(r=>new Option(r.name+" · "+[r.width,r.depth,r.height].join(" × ")+" مم",String(references.indexOf(r)))));
    if([...select.options].some(o=>o.value===prior))select.value=prior;
    const update=()=>{
      const ref=matches.find(r=>references.indexOf(r)===Number(select.value));
      button.disabled=!ref || ref.contextOnly;select.disabled=!ref;link.hidden=!ref;
      if(ref){link.href=ref.source;note.textContent=ref.note;}
      else{link.removeAttribute("href");note.textContent=references.some(r=>r.family===family)?"لا يوجد مقاس مرجعي يناسب العرض المدخل.":"لا يوجد مرجع منشور لهذه الفئة في القائمة الحالية.";}
    };
    select.onchange=update;update();
    button.onclick=()=>{
      const id=select.value,ref=references[Number(id)];
      if(!id || !ref || ref.contextOnly || ref.family!==$("family").value || (limit.value!==""&&!(ref.width<=limit.valueAsNumber))||limit.validity.badInput){refresh();return;}
      const proposed={...parameters(),width:ref.width,depth:ref.depth,height:ref.height};
      try{geometry(proposed);}catch(error){note.textContent=error.message;return;}
      for(const k of ["width","depth","height"])$(k).value=ref[k];
      $("width").dispatchEvent(new Event("input",{bubbles:true}));
      updateGeometry();userEditedModel=true;$("review").checked=false;
      note.textContent="طُبّقت الأبعاد الخارجية على هندسة الموديل. "+ref.note;
    };
  }
  document.addEventListener("DOMContentLoaded",()=>{
    $("sizeLimit").addEventListener("input",refresh);
    $("family").addEventListener("input",refresh);$("family").addEventListener("change",refresh);
    $("sizeReferences").addEventListener("toggle",refresh);refresh();
  });
})();
