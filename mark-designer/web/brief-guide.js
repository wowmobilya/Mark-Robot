"use strict";
(() => {
  const brief = document.getElementById("brief");
  if (!brief) return;
  const copy = {
    ar: ["ساعدني بكتابة الوصف","نوع القطعة","اختر قطعة","كنب","كنبة","برجير","طاولات","طاولة وسط","طاولة جانبية","طاولات متداخلة","أثاث آخر","تلفزيون","خزانة","سرير","عرض","عمق","ارتفاع","سم","أضف إلى الوصف","راجع النوع أو المقاسات الموجودة في الوصف أولاً.","اكتمل الحد المسموح للوصف."],
    en: ["Help me write it","Piece type","Choose a piece","Seating","Sofa","Armchair","Tables","Coffee table","Side table","Nested tables","Other furniture","TV console","Cabinet","Bed","Width","Depth","Height","cm","Add to brief","Review the existing piece type or dimensions in the brief first.","The brief is at its character limit."],
    tr: ["Yazmama yardım et","Parça türü","Parça seçin","Oturma grubu","Kanepe","Berjer","Sehpalar","Orta sehpa","Yan sehpa","Zigon sehpa","Diğer mobilyalar","TV ünitesi","Dolap","Yatak","Genişlik","Derinlik","Yükseklik","cm","Açıklamaya ekle","Önce açıklamadaki parça türünü veya ölçüleri kontrol edin.","Açıklama karakter sınırına ulaştı."],
    fr: ["M’aider à le décrire","Type de meuble","Choisir un meuble","Sièges","Canapé","Fauteuil","Tables","Table basse","Table d’appoint","Tables gigognes","Autres meubles","Meuble TV","Bibliothèque","Lit","Largeur","Profondeur","Hauteur","cm","Ajouter à la description","Vérifiez le meuble ou les dimensions déjà indiqués.","La description a atteint sa longueur maximale."],
    ru: ["Помочь с описанием","Тип мебели","Выберите предмет","Мягкая мебель","Диван","Кресло","Столы","Журнальный стол","Приставной столик","Набор столиков","Другая мебель","Тумба под ТВ","Стеллаж","Кровать","Ширина","Глубина","Высота","см","Добавить в описание","Проверьте тип мебели и размеры, уже указанные в описании.","Достигнут предел длины описания."]
  };
  function node(tag, parent) {
    const value = document.createElement(tag);
    parent.append(value);
    return value;
  }
  const guide = document.createElement("details");
  guide.className = "designer-brief-guide";
  (document.getElementById("briefStatus") || brief).after(guide);
  const summary = node("summary", guide);
  const body = node("div", guide);
  const familyLabel = node("label", body);
  const familyText = node("span", familyLabel);
  const selector = node("select", familyLabel);
  selector.id = "briefPiece";
  selector.setAttribute("form","designerBriefGuide");
  const dimensions = node("div",body);
  dimensions.className = "brief-guide-sizes";
  const keys = ["width","depth","height"];
  const fields = keys.map(key => {
    const label = node("label", dimensions);
    const caption = node("span", label);
    const input = node("input", label);
    Object.assign(input,{type:"number",min:"0.1",max:"5000",step:"any",inputMode:"decimal"});
    input.id = "briefSize-" + key;
    input.setAttribute("form","designerBriefGuide");
    return {caption,input};
  });
  const insert = node("button",body);
  insert.type = "button";
  insert.className = "secondary";
  const notice = node("p",body);
  notice.setAttribute("role","status");
  let labels, lastBlock = "";
  const groups = [[3,[[4,"sofa_frame"],[5,"armchair_frame"]]],[6,[[7,"coffee_table"],[8,"side_table"],[9,"nested_tables"]]],[10,[[11,"tv_console"],[12,"cabinet"],[13,"bed"]]]];
  const morePieces = {
    ar:["طاولة","كونسول","كومود","تسريحة","خزانة ملابس"],
    en:["Table","Console","Nightstand","Dresser","Wardrobe"],
    tr:["Masa","Konsol","Komodin","Şifonyer","Gardırop"],
    fr:["Table","Console","Table de chevet","Commode","Armoire"],
    ru:["Стол","Консоль","Тумбочка","Комод","Шкаф"]
  };
  function refresh(){
    const locale = window.DesignerLanguage?.current() || "ar";
    labels = copy[locale] || copy.ar;
    summary.textContent = labels[0];
    familyText.textContent = labels[1];
    const selected = selector.value;
    selector.replaceChildren(new Option(labels[2],""));
    for(const [index,items] of groups){
      const group = node("optgroup",selector);
      group.label = labels[index];
      for(const [name,key] of items) group.append(new Option(labels[name],key));
      const names = morePieces[locale] || morePieces.ar;
      if(index===6) group.append(new Option(names[0],"table"));
      if(index===10) ["console","nightstand","dresser","wardrobe"].forEach((key,i)=>group.append(new Option(names[i+1],key)));
    }
    selector.value = selected;
    fields.forEach(({caption},i) => {caption.textContent = labels[i+14]+" ("+labels[17]+")";});
    insert.textContent = labels[18];
  }
  function add(){
    for(const {input} of fields) if(!input.reportValidity()) return;
    const orig = brief.value;
    const editable = lastBlock && orig.endsWith(lastBlock) ? orig.slice(0,-lastBlock.length) : orig;
    const parsed = window.DesignerOfflineTools?.brief(window.DesignerLanguage.normalize(editable));
    const chunks = [];
    if(selector.value && parsed?.family && selector.value !== parsed.family) {notice.textContent=labels[19];return;}
    if(selector.value && !parsed?.family) chunks.push(selector.selectedOptions[0].textContent);
    for(const [i,{input}] of fields.entries()){
      if(input.value === "") continue;
      const existing = parsed?.dimensions_mm?.[keys[i]];
      if(existing !== undefined && Math.abs(existing-input.valueAsNumber*10)>0.00001){notice.textContent=labels[19];return;}
      if(existing === undefined) chunks.push(labels[14+i]+" "+input.value+" "+labels[17]);
    }
    if(!chunks.length){brief.focus();return;}
    const block = (editable.trim() ? "\n" : "") + chunks.join(" · ");
    if(editable.length+block.length>brief.maxLength){notice.textContent=labels[20];return;}
    brief.value = editable + block;
    lastBlock = block;
    brief.dispatchEvent(new Event("input",{bubbles:true}));
    notice.textContent = "";
    guide.open = false;
    brief.focus();
    brief.setSelectionRange(brief.value.length,brief.value.length);
  }
  insert.addEventListener("click",add);
  body.addEventListener("keydown",e=>{
    if(e.key==="Enter" && e.target instanceof HTMLInputElement && !e.isComposing){e.preventDefault();add();}
  });
  document.addEventListener("designer-scope-change",()=>{
    guide.open=false;selector.value="";fields.forEach(({input})=>{input.value="";});lastBlock="";notice.textContent="";
  });
  document.addEventListener("designer-language-change",refresh);
  refresh();
})();
