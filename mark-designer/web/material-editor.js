"use strict";
(()=>{
  const panel=document.getElementById("hardwarePanel");if(!panel)return;
  const labels={
    title:["تشطيبات الأسطح","Surface finishes","Yüzey kaplamaları","Finitions des surfaces","Отделка поверхностей"],
    target:["تطبيق على","Apply to","Uygulama alanı","Appliquer à","Применить к"],
    all:["الموديل بالكامل","Whole model","Tüm model","Tout le modèle","Вся модель"],
    finish:["التشطيب الظاهر","Surface finish","Yüzey kaplaması","Finition visible","Вид отделки"],
    substrate:["اتباع خامة الموديل","Use the model material","Model malzemesini kullan","Utiliser le matériau du modèle","Использовать материал модели"],
    fabric:["قماش التنجيد", "Upholstery fabric", "Döşemelik kumaş", "Tissu d’ameublement", "Обивочная ткань"],
    beech:["زان", "Beech", "Kayın", "Hêtre", "Бук"],
    ash:["دردار", "Ash", "Dişbudak", "Frêne", "Ясень"],
    maple:["قيقب", "Maple", "Akçaağaç", "Érable", "Клён"],
    smoked_oak:["بلوط مدخّن", "Smoked oak", "Füme meşe", "Chêne fumé", "Копчёный дуб"],
    birch_plywood:["كونتر بتولا", "Birch plywood", "Huş kontrplak", "Contreplaqué de bouleau", "Берёзовая фанера"],
    linen:["كتان", "Linen", "Keten", "Lin", "Лён"],
    boucle:["بوكليه", "Bouclé", "Bukle", "Bouclé", "Букле"],
    chenille:["شانيل", "Chenille", "Şönil", "Chenille", "Шенилл"],
    velvet:["مخمل", "Velvet", "Kadife", "Velours", "Бархат"],
    twill:["نسيج مبردي", "Twill", "Dimi", "Sergé", "Саржа"],
    microfiber:["مايكروفايبر", "Microfiber", "Mikrofiber", "Microfibre", "Микрофибра"],
    shade:["درجة اللون", "Color tone", "Renk tonu", "Teinte", "Оттенок"],
    natural:["لون العينة", "Sample color", "Numune rengi", "Couleur de l’échantillon", "Цвет образца"],
    custom:["لون مخصّص", "Custom color", "Özel renk", "Couleur personnalisée", "Свой цвет"],
    wood:["القشرة والخشب","Veneer and wood","Kaplama ve ahşap","Placage et bois","Шпон и дерево"],
    stone:["الحجر","Stone","Taş","Pierre","Камень"],
    paint:["الطلاء","Paint","Boya","Peinture","Краска"],
    american_walnut:["جوز أمريكي","American walnut","Amerikan cevizi","Noyer américain","Американский орех"],
    turkish_walnut:["جوز تركي","Turkish walnut","Türk cevizi","Noyer turc","Турецкий орех"],
    oak:["بلوط","Oak","Meşe","Chêne","Дуб"],marble:["رخام","Marble","Mermer","Marbre","Мрамор"],
    travertine:["ترافرتين","Travertine","Traverten","Travertin","Травертин"],
    mdf:["MDF مطلي","Painted MDF","Boyalı MDF","MDF peint","Окрашенный МДФ"],
    grain:["اتجاه العروق","Grain direction","Damar yönü","Sens du fil","Направление волокон"],
    longitudinal:["بطول القطعة","Along the part","Parça boyunca","Dans la longueur","Вдоль детали"],
    transverse:["بعرض القطعة","Across the part","Parça enine","Dans la largeur","Поперёк детали"],
    color:["لون التشطيب","Finish color","Kaplama rengi","Couleur de finition","Цвет отделки"],
    note:["الخامة الأساسية","Base material","Ana malzeme","Matériau de base","Основной материал"],
    mixed:["تشطيبات متعددة","Multiple finishes","Birden fazla kaplama","Finitions multiples","Разная отделка"],
    savePart:["ثبّت تعديل القطعة أولاً.","Apply the pending part edit first.","Önce parça değişikliğini uygulayın.","Appliquez d’abord la modification de la pièce.","Сначала примените изменения детали."],
    applied:["تم تطبيق التشطيب.","Finish applied.","Kaplama uygulandı.","Finition appliquée.","Отделка применена."],
    apply:["تطبيق التشطيب","Apply finish","Kaplamayı uygula","Appliquer la finition","Применить отделку"]
  };
  const lang=()=>Math.max(0,["ar","en","tr","fr","ru"].indexOf(window.DesignerLanguage?.current?.())),t=k=>labels[k][lang()];
  const el=tag=>document.createElement(tag),fold=el("details"),summary=el("summary"),note=el("p"),status=el("p"),apply=el("button"),controls=el("div"),labelsToSet=[];
  fold.id="materialEditor";apply.id="applySurfaceFinish";apply.type="button";apply.className="secondary";status.setAttribute("role","status");
  controls.style.cssText="display:grid;gap:10px;padding-block:6px";
  function field(key,control){const label=el("label"),name=el("span");labelsToSet.push([name,key]);label.append(name,control);controls.append(label);return label;}
  const target=el("select"),finish=el("select"),grain=el("select"),color=el("input");
  target.id="finishTarget";finish.id="finishChoice";grain.id="finishGrain";color.id="finishColor";color.type="color";color.style.minWidth="72px";
  field("target",target);field("finish",finish);const shade=el("select");shade.id="finishShade";const grainField=field("grain",grain),shadeField=field("shade",shade),colorField=field("color",color);
  controls.append(apply,status);fold.append(summary,note,controls);panel.insertBefore(fold,panel.querySelector(":scope > h2")?.nextSibling||panel.firstChild);
  const woods=["american_walnut","turkish_walnut","oak","smoked_oak","beech","ash","maple","birch_plywood"];
  const fabrics=["linen","boucle","chenille","velvet","twill","microfiber"];
  const samples=[
    ["#ddcdb0",["رملي","Sand","Kum","Sable","Песочный"]],
    ["#946547",["عسلي","Honey","Bal","Miel","Медовый"]],
    ["#604737",["بني داكن","Dark brown","Koyu kahve","Brun foncé","Тёмно-коричневый"]],
    ["#6c7d69",["مريمي","Sage","Adaçayı","Sauge","Шалфейный"]],
    ["#714551",["عنابي","Burgundy","Bordo","Bordeaux","Бордовый"]],
    ["#424a50",["فحمي","Charcoal","Antrasit","Anthracite","Угольный"]]
  ];
  const palette=el("div");palette.id="finishSwatches";palette.setAttribute("role","group");
  palette.style.cssText="flex-wrap:wrap;gap:4px";
  controls.insertBefore(palette,apply);
  for(const [hex] of samples){
    const swatch=el("button"),dot=el("span");
    swatch.type="button";swatch.className="secondary";swatch.dataset.color=hex;
    swatch.style.cssText="min-inline-size:44px;min-block-size:44px;padding:4px;display:grid;place-items:center";
    dot.style.cssText="display:block;inline-size:24px;block-size:24px;border-radius:50%;border:1px solid currentColor;background:"+hex;
    dot.setAttribute("aria-hidden","true");swatch.append(dot);palette.append(swatch);
    swatch.onclick=()=>{shade.value="custom";color.value=hex;showFields();};
  }
  const token=id=>"piece:"+id;
  function opts(){
    finish.replaceChildren(new Option(t("mixed"),"mixed"),new Option(t("substrate"),""));finish.options[0].disabled=true;
    for(const [k,items] of [["wood",woods],["fabric",fabrics],["stone",["marble","travertine"]],["paint",["mdf"]]]){
      const group=el("optgroup");group.label=t(k);for(const key of items)group.append(new Option(t(key),key));finish.append(group);
    }
    shade.replaceChildren(new Option(t("natural"),"natural"),new Option(t("custom"),"custom"));
    grain.replaceChildren(...["longitudinal","transverse"].map(k=>new Option(t(k),k)));
  }
  function showFields(){
    grainField.hidden=!woods.includes(finish.value);shadeField.hidden=grainField.hidden&&!fabrics.includes(finish.value);
    colorField.hidden=finish.value!=="mdf"&&(shadeField.hidden||shade.value!=="custom");apply.disabled=finish.value==="mixed";
    palette.hidden=finish.value!=="mdf"&&shadeField.hidden;palette.style.display=palette.hidden?"none":"flex";
    for(const button of palette.children){
      const selected=!colorField.hidden&&button.dataset.color===color.value;
      button.setAttribute("aria-pressed",String(selected));
      button.style.boxShadow=selected?"inset 0 0 0 2px currentColor":"";
    }
  }
  function selection(){
    let m;try{m=model();}catch{return;}
    const ps=m.parts.filter(p=>!target.value||token(p.id)===target.value);if(!ps.length)return;
    const signature=p=>JSON.stringify([p.finish||"",p.grain||"longitudinal",p.finishColor||""]);
    finish.value=ps.every(p=>signature(p)===signature(ps[0]))?ps[0].finish||"":"mixed";
    grain.value=ps[0].grain==="transverse"?"transverse":"longitudinal";
    shade.value=ps[0].finishColor?"custom":"natural";
    color.value=/^#[\da-f]{6}$/i.test(ps[0].finishColor||"")?ps[0].finishColor:"#e6e8e8";showFields();
  }
  function refresh(){
    summary.textContent=t("title");apply.textContent=t("apply");for(const [label,k] of labelsToSet)label.textContent=t(k);
    palette.setAttribute("aria-label",t("shade"));
    samples.forEach(([hex,names],index)=>{const name=names[lang()]+" ("+hex+")",button=palette.children[index];button.title=name;button.setAttribute("aria-label",name);});
    note.textContent=t("note")+" · "+document.getElementById("material").value;
    let parts;try{parts=model().parts;}catch{return;}
    const selected=target.value;target.replaceChildren(new Option(t("all"),""),...parts.map(p=>new Option(p.id,token(p.id))));
    if(parts.some(p=>token(p.id)===selected))target.value=selected;opts();selection();
  }
  function assign(dst,src){for(const key of ["finish","finishColor","grain"]){if(src[key]!==undefined)dst[key]=src[key];else delete dst[key];}}
  apply.onclick=()=>{
    try{
      if(pieceDirty){$("pieceApply").focus();throw Error(t("savePart"));}
      if(finish.value==="mixed")return;
      const ps=structuredClone(model().parts),next={};
      if(finish.value){next.finish=finish.value;if(woods.includes(finish.value))next.grain=grain.value;if(finish.value==="mdf"||(!shadeField.hidden&&shade.value==="custom"))next.finishColor=color.value.toLowerCase();}
      for(const p of ps)if(!target.value||token(p.id)===target.value)assign(p,next);
      customParts=ps;userEditedModel=true;$("review").checked=false;updateGeometry(true);tab(true);document.dispatchEvent(new Event("designer-model-updated"));status.textContent=t("applied");
    }catch(e){status.textContent=e.message;}
  };
  color.oninput=showFields;shade.onchange=showFields;target.onchange=selection;finish.onchange=showFields;fold.ontoggle=()=>{if(fold.open)refresh();};
  document.addEventListener("designer-model-updated",()=>{if(fold.open)refresh();});
  window.addEventListener("designer-language-change",refresh);document.addEventListener("designer-language-change",refresh);
  refresh();
})();
