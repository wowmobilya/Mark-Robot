"use strict";
(() => {
  const num="[+-]?\\d+(?:[.,]\\d+)?", whitespace="\\s*[:=]?\\s*";
  const lengths="millim[eè]tr(?:e|es)|millimeters?|milimetre|миллиметр[а-я]*|مي?ل[لي]*متر|ملم|مم|mm|мм|centim[eè]tr(?:e|es)|centimeters?|santimetre|сантиметр[а-я]*|سنتيمتر|سانتي|سم|cm|см|m[eè]tres?|meters?|metre|метр[а-я]*|متر|м|m|م";
  const angleUnit="degrees?|deg|degr[eé]s?|derece|градус[а-я]*|درج[ةه]|°";
  const items={
    innerRadius:{name:"نصف القطر الداخلي",key:"نصف (?:ال)?قطر(?: ال)?\\s*داخلي|نصف قطر داخلي|نصف القطر من الداخل|inner radius|inside radius|rayon int[eé]rieur|iç yarıçap[ıi]?|внутренн[а-я]* радиус|радиус внутренн[а-я]*",units:lengths},
    angleDeg:{name:"زاوية الثني بالدرجات",key:"زاوي[ةه](?: الثني)?|bend angle|angle(?: de cintrage)?|açı(?:sı)?|угол(?: изгиба)?",units:angleUnit},
    axialLength:{name:"طول القطعة على محور الثني",key:"(?:ال)?طول(?: المحور(?:ي)?| القطع[ةه])?|axial length|panel length|length|longueur(?: axiale)?|(?:eksenel )?uzunlu(?:k|ğu)|(?:осевая )?длина",units:lengths},
    layers:{name:"عدد الطبقات",key:"(?:عدد )?(?:ال)?طبقات|(?:number of )?(?:plies|layers)|(?:nombre de )?(?:plis|couches)|katman(?: sayısı)?|kat|(?:количество )?сло(?:и|й|я|ев|ёв)",units:""},
    plyThickness:{name:"سماكة كل طبقة",key:"سماك[ةه](?: كل| ال)?\\s*طبق[ةه]|سمك(?: كل| ال)?\\s*طبق[ةه]|(?:ply|layer) thickness|thickness (?:of |per |of each )?(?:each )?(?:ply|layer)|[ée]paisseur (?:par |de chaque |de )?(?:pli|couche)|katman kalınlığı|kat kalınlığı|толщина (?:каждого )?слоя",units:lengths}
  };
  const bendTerm=/بومب[ةها]|ثني(?: خشب| اسطواني| طبقات)?|قوس اسطواني|تقويس|cylindrical bend|bend(?:ing)?\b|laminat(?:ed bend|ion)\b|circular arc|cintrag[ei]|arc cylindrique|lamell[eé].?coll[eé]|büküm|bükme|laminasyon|изгиб|гнуть[её]|гнуто.?кле/u;
  const incompatible=/مركب|مزدوج|شقوق|شقوق تفريز|كيرف|نصف قطر متغير|طول القوس|double bend|compound|variable radius|kerfs?|arc length|double courbure|longueur d.arc|entailles|çift eğri|kertme|yay uzunluğu|двойн[а-я]* изгиб|переменн[а-я]* радиус|пропил|длина дуги/iu;
  const normalized=s=>s.toLowerCase().replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/[۰-۹]/g,c=>"۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/٫/g,".").replace(/[\u064b-\u0652ـ]/g,"").replace(/[أإآ]/g,"ا").trim();
  function unitScale(u){
    if(/^(?:cm|см|سم|سانتي|سنتيمتر|centi|santi|сантиметр)/u.test(u))return 10;
    if(/^(?:m[eè]tres?|meters?|metre|метр[а-я]*|متر|м|m|م)$/u.test(u))return 1000;
    return 1;
  }
  function parse(raw){
    const text=normalized(raw);
    if(!bendTerm.test(text))return null;
    if(incompatible.test(text))throw Error("محرّر الثني يدعم قوسًا أسطوانيًا بنصف قطر ثابت. حدّد كل قوس مستقلًا. يحتاج حساب الشقوق أو طول القوس وحده إلى مراجعة منفصلة.");
    const result={},missing=[];
    for(const [field,rule] of Object.entries(items)){
      const tail=rule.units?"\\s*("+rule.units+")(?![\\p{L}])":"";
      // Match a labelled quantity, or a quantity followed by its label (e.g. 5 plies).
      const fieldText=field==="layers"?text.replace(new RegExp(items.plyThickness.key,"giu")," | "):text;
      let regex=new RegExp("(?:"+rule.key+")"+whitespace+"("+num+")"+tail,"giu");
      let matches=[...fieldText.matchAll(regex)];
      if(!matches.length){
        regex=new RegExp("(?<![\\d.,])("+num+")"+tail+"\\s*(?:"+rule.key+")(?![\\p{L}])","giu");
        matches=[...fieldText.matchAll(regex)];
      }
      if(!matches.length){missing.push(rule.name);continue;}
      let values=matches.map(m=>Number(m[1].replace(",","."))*(rule.units===lengths?unitScale(m[2]):1));
      if(new Set(values).size>1)throw Error("ورد أكثر من قياس لـ "+rule.name+". حدّد قيمة واحدة للقوس.");
      const v=values[0];
      if(!Number.isFinite(v)||v<=0||(field==="layers"&&(!Number.isInteger(v)||v>32))||(field==="angleDeg"&&(v<.1||v>359))||(field==="innerRadius"&&(v<1||v>50000))||(field==="plyThickness"&&(v<.1||v>100))||(field==="axialLength"&&v<1)||v>100000)throw Error("راجع قيمة "+rule.name+"؛ يجب أن تكون موجبة وضمن مجال المحرّر.");
      result[field]=v;
    }
    if(missing.length)throw Error("أكمل بيانات القوس: "+missing.join("، ")+". اذكر وحدة كل بُعد (مم أو سم أو م) والزاوية بالدرجات.");
    return result;
  }
  function apply(raw){
    const draft=parse(raw);if(!draft)return null;
    const box=document.getElementById("bendingPanel");
    if(!box||typeof globalThis.MarkDesignerBending?.build!=="function")throw Error("تعذّر فتح محرّر الثني لهذه النسخة.");
    const control=k=>document.getElementById("bend-"+k);
    const values={radius:draft.innerRadius,angle:draft.angleDeg,layers:draft.layers,gauge:draft.plyThickness,span:draft.axialLength};
    globalThis.MarkDesignerBending.build({...values,plane:control("plane").value,origin:["X","Y","Z"].map(k=>control(k).valueAsNumber)},model().parts);
    for(const [key,value] of Object.entries(values))control(key).value=value;
    for(let parent=box;parent;parent=parent.parentElement)if(parent.tagName==="DETAILS")parent.open=true;
    box.scrollIntoView({block:"center",behavior:"smooth"});
    return "أُدخلت قياسات القوس في محرّر الثني. راجع المعاينة ثم أضف القطعة إلى الموديل.";
  }
  globalThis.MarkDesignerBendCommands={parse,apply};
  document.addEventListener("click",event=>{
    if(!event.target?.closest?.("#applyBrief"))return;
    try{
      const note=apply(document.getElementById("brief").value);if(note===null)return;
      event.preventDefault();event.stopImmediatePropagation();document.getElementById("briefStatus").textContent=note;
    }catch(error){event.preventDefault();event.stopImmediatePropagation();document.getElementById("briefStatus").textContent=error.message;}
  },true);
})();
