"use strict";
(() => {
  const lang = () => ["ar","en","tr","fr","ru"].indexOf(window.DesignerLanguage?.current?.());
  const strings = {
    heading:["اقتراح موديلات أثاث","Furniture design ideas","Mobilya tasarım önerileri","Propositions de mobilier","Варианты мебели"],
    family:["نوع الأثاث","Furniture family","Mobilya türü","Famille de meubles","Тип мебели"],
    count:["عدد الموديلات","Number of designs","Tasarım sayısı","Nombre de modèles","Число вариантов"],
    generate:["ولّد المقترحات","Generate designs","Tasarım oluştur","Générer les modèles","Создать варианты"],
    preview:["معاينة","Preview","Önizle","Aperçu","Предпросмотр"],
    apply:["فتح للتحرير","Open for editing","Düzenle","Ouvrir pour modifier","Открыть в редакторе"],
    undo:["استرجاع الموديل السابق","Restore previous model","Önceki modeli geri getir","Restaurer le modèle précédent","Вернуть предыдущую модель"],
    error:["اختر عددًا صحيحًا من ٢ إلى ١٢.","Choose a whole number from 2 to 12.","2 ile 12 arasında tam sayı seçin.","Choisissez un entier de 2 à 12.","Выберите целое число от 2 до 12."],
    concept:["مقترحات أولية • راجع الوصلات والثبات والخلوص قبل التصنيع.","Design concepts • Verify joints, stability and clearance before fabrication.","Tasarım önerileri • Üretim öncesi bağlantı, denge ve boşlukları kontrol edin.","Avant fabrication, vérifiez assemblages, stabilité et jeux.","Перед изготовлением проверьте соединения, устойчивость и зазоры."],
    loading:["جارٍ رسم المقترحات","Drawing designs","Tasarımlar çiziliyor","Création des modèles","Построение вариантов"],
    opened:["فُتح المقترح للتحرير.","Design opened for editing.","Tasarım düzenlemeye açıldı.","Modèle ouvert dans l’éditeur.","Вариант открыт для редактирования."],
    backup:["تعذّر حفظ الموديل الحالي للاسترجاع.","The current model could not be backed up.","Mevcut model yedeklenemedi.","Sauvegarde du modèle actuel impossible.","Не удалось сохранить текущую модель."],
    mm:["مم","mm","mm","mm","мм"]
  };
  const tr = k => strings[k][Math.max(0,lang())];
  const text = value => String(value).normalize("NFC").toLocaleLowerCase().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16))
    .replace(/[أإآ]/g,"ا").replace(/[\u064b-\u065fـ]/g,"").replace(/[’']/g,"'");
  const familyPatterns = [
    ["nested_tables",/تعشيق|متداخل|زيكون|zikon|zigon|nesting|nested|gigognes?|вложенн|матрешк|iç içe/],
    ["tv_console",/تلفزيون|تلفاز|tv\b|télé|телевиз|те?л[еe]тумб|ünite/],
    ["coffee_table",/طاول(?:ات|ة|ه)\s+(?:ال)?وسط|coffee\s+tables?|tables?\s+basses?|orta\s+sehpa|журнальн/],
    ["nightstand",/كومود|طاول(?:ات|ة)\s+(?:ال)?سرير|nightstands?|bedside|chevet|komodin|прикроват/],
    ["side_table",/جانبي|side tables?|end tables?|appoint|yan sehpa|приставн/],
    ["wardrobe",/ملابس|دولاب|دواليب|wardrobes?|armoires?|elbise dolab|gard.ro|платян|шкаф/],
    ["dresser",/ادراج|تسريح|dresser|chest of drawers|commode|şifonyer|комод/],
    ["bed",/سرير|اسر[ةه]|تخت|\bbeds?\b|\blits?\b|yatak|karyola|кроват/],
    ["armchair_frame",/كرسي|برجي|بيرجي|برجر|armchair|lounge chair|fauteuil|bergère|berjer|tekli koltuk|кресло/],
    ["sofa_frame",/كنب|اريك|sofas?|couch|canap|kanepe|koltuk|диван/],
    ["console",/كونسول|consoles?|konsol|консол/],
    ["cabinet",/خزائن|خزان[ةه]|مكتب[ةه]|cabinet|bookcase|biblioth|dolap|kitaplık|стеллаж/],
    ["table",/طاول|tables?|masa|стол/]
  ];
  const numbers = [
    ["اثنين","اثنان","اتنين","two","iki","deux","два","две"],["ثلاث","ثلاثة","three","üç","trois","три"],
    ["اربع","اربعة","four","dört","quatre","четыре"],["خمس","خمسة","five","beş","cinq","пять"],
    ["ست","ستة","six","altı","шесть"],["سبع","سبعة","seven","yedi","sept","семь"],
    ["ثمان","ثماني","ثمانية","eight","sekiz","huit","восемь"],["تسع","تسعة","nine","dokuz","neuf","девять"],
    ["عشر","عشرة","ten","on","dix","десять"],["احد عشر","احدى عشرة","eleven","on bir","onze","одиннадцать"],
    ["اثنا عشر","اثني عشر","twelve","on iki","douze","двенадцать"]
  ];
  const countTerms = "موديل(?:ات|ين)?|نماذج|تصاميم|تصميمات|مقترحات|افكار|خيارات|models?|variants?|designs?|ideas?|options?|modèles?|propositions?|modeller|model|tasarım(?:lar)?|öneri|вариант[а-я]*|модел[а-я]*|дизайн[а-я]*";
  const furnitureTerms = "طاولات|خزائن|كنبات|tables?|beds?|wardrobes?|coffee tables?|side tables?|sehpa|стол[а-я]*";
  const propose = /اقترح|اقتراح|اعطيني|صمم|ولد|انشئ|اعمل|بدي|اريد|suggest|propose|gén[eé]re|crée|generate|give me|create|design|öner|oluştur|üret|предлож|созда/;
  function request(raw) {
    let s = text(raw);
    const normalized = DesignerLanguage.normalize(s);
    const parsed = DesignerOfflineTools.brief(normalized);
    const family = familyPatterns.find(([,pattern])=>pattern.test(s))?.[0] || parsed.family;
    const tokens=numbers.flatMap((words,i)=>words.map(word=>[word,i+2])).sort((a,b)=>b[0].length-a[0].length);
    for(const [word,n] of tokens) s=s.replace(new RegExp("(?<![\\p{L}])"+word+"(?![\\p{L}])","gu"),String(n));
    const noun="(?:"+countTerms+")";
    const count=s.match(new RegExp("(?:^|[^\\p{L}\\d])([0-9]+)\\s*"+noun+"(?![\\p{L}])","u"))?.[1]
      ||s.match(new RegExp(noun+"\\s*(?:عدد(?:ها)?|[:=])\\s*([0-9]+)","u"))?.[1]
      || (family && propose.test(s) && s.match(new RegExp("(?:^|[^\\d])([0-9]+)\\s+(?:"+furnitureTerms+")(?![\\p{L}])","u"))?.[1]);
    return {capture:!!count&&Number(count)!==1,count:count?Number(count):null,family,parsed};
  }
  const boxDefaults={table:[1200,600,450],nested_tables:[850,560,550],cabinet:[850,400,1100],console:[1450,380,780]};
  function bounds(part){return [0,1].map(i=>Math.max(...part.outline.map(pt=>pt[i])));}
  // All four profiles keep full-width feet at the ends and a continuous rail at the opposite edge.
  function relief(w,h,style,level,atTop=false){
    const a=w*(.16+.035*level),b=w-a,r=h*(.12+.07*level),m=w/2;
    const cuts=[
      [[a,0],[a,r],[b,r],[b,0]],
      [[a,0],[m,r],[b,0]],
      [[a,0],...Array.from({length:11},(_,i)=>{const theta=(i+1)*Math.PI/12;return [m-(b-a)/2*Math.cos(theta),r*Math.sin(theta)];}),[b,0]],
      [[a,0],[a+(b-a)*.22,r],[b-(b-a)*.22,r],[b,0]]
    ][style];
    const pts=[[0,0],...cuts,[w,0],[w,h],[0,h]];
    return atTop?pts.map(([x,y])=>[x,h-y]).reverse():pts;
  }
  function customize(parts,family,i,p,explicitShape){
    const style=i%4, level=Math.floor(i/4),box=["cabinet","nightstand","wardrobe","tv_console","console","dresser"].includes(family);
    for(const part of parts){
      const [w,h]=bounds(part),id=part.id;
      if(family==="armchair_frame"&&id.startsWith("Armrest-")){
        const trim=Math.min(w*.32,h*.06)*(.4+i/16);
        // A new nose profile keeps the feet and arm bearing surfaces in place.
        part.outline=[[trim,0],[w-trim,0],[w,trim],[w,h],[0,h],[0,trim]];
      } else if(family==="bed" && /^(Headboard|Footboard)$/.test(id) || family==="sofa_frame" && /^(Back-frame|Arm-)/.test(id)){
        part.outline=relief(w,h,style,level,true);
      } else if(family==="dresser" && /^Front-/.test(id) || family==="wardrobe" && /^Door-/.test(id)){
        part.outline=relief(w,Math.min(h,140),style,level,true).map(([x,y])=>[x,y===0?0:y+h-Math.min(h,140)]);
      } else if(box && part.plane==="yz" && /^(Side-|Divider)/.test(id)){
        // Cut the front edge, retaining full connections at the base and top.
        part.outline=relief(h,w,style,level).map(([z,y])=>[y,z]).reverse();
      } else if(!box && /^Side-/.test(id)){
        part.outline=relief(w,h,style,level);
      }
      if(!box && /^(Top-)/.test(id) && !explicitShape && ["rectangular","rounded_rectangle"].includes(p.shape)){
        const cut=Math.min(w,h)*(.045+.025*level);
        if(style===1)part.outline=[[cut,0],[w-cut,0],[w,cut],[w,h-cut],[w-cut,h],[cut,h],[0,h-cut],[0,cut]];
        if(style===2)part.outline=outline(w,h,"rounded_rectangle");
        if(style===3)part.outline=[[cut,0],[w,0],[w,h-cut],[w-cut,h],[0,h],[0,cut]];
      }
    }
    // Keep the shelf inside its original bay, with both support faces in contact.
    if(["cabinet","nightstand","wardrobe"].includes(family))for(const part of parts.filter(s=>/Shelf|shelf/.test(s.id))){
      part.origin[2]=p.thickness+(p.height-3*p.thickness)*(.35+.12*level+.025*style);
    }
  }
  function build(family,i,parsed){
    const current=parameters(),sizes=specialFurniture[family]?.size || boxDefaults[family];
    const [w,d,h]=current.family===family?[current.width,current.depth,current.height]:sizes;
    const dims=parsed.dimensions_mm||{},p={...current,family,width:w,depth:d,height:h,...dims};
    p.thickness=dims.thickness||current.thickness;p.count=current.count||3;
    const table=["table","coffee_table","side_table","nested_tables"].includes(family);
    p.shape=table?(parsed.shape||"rectangular"):"rectangular";
    if(p.shape==="round" && dims.width && !dims.depth)p.depth=p.width;
    if(p.shape==="round" && !dims.width)p.width=p.depth;
    p.material=parsed.material||(family==="armchair_frame"?armchairStockMaterial():current.material);
    if(parsed.assembly.includes("Minifix"))p.joint="minifix";
    else if(parsed.assembly.includes("براغي"))p.joint="screws";
    else if(parsed.assembly.includes("Dowel"))p.joint="dowels";
    const familyLabel=Array.from($("family").options).find(o=>o.value===family)?.textContent||families[family];
    p.name=familyLabel+" · "+String(i+1).padStart(2,"0");
    const parts=geometry(p);customize(parts,family,i,p,parsed.shape);
    const spec={name:p.name,parameters:p,parts,material:p.material,hardware:[],assembly:instructions(p).split("\n"),cnc:MarkDesignerCNC.settings()};
    DesignerOfflineTools.validate(spec);
    if(inspectDesignerAssembly(parts).overlaps.length)throw Error("تعارض بين قطع المقترح.");
    return spec;
  }
  const host=document.querySelector(".brief");
  if(!host)return;
  const el=tag=>document.createElement(tag),fold=el("details"),summary=el("summary"),fields=el("div"),grid=el("div"),status=el("p");
  const family=el("select"),count=el("input"),make=el("button"),undo=el("button"),labels=[];
  let active=0,previous=null,busy=false;
  const tag=(node,k)=>{labels.push([node,k]);node.textContent=tr(k);return node;};
  function field(k,input){const label=el("label");label.append(tag(el("span"),k),input);return label;}
  fold.id="designerVariants";fold.className="studio-fold";tag(summary,"heading");fold.append(summary);
  count.type="number";count.min="2";count.max="12";count.value="6";count.id="variantCount";family.id="variantFamily";
  make.type=undo.type="button";make.id="generateVariants";undo.id="undoVariant";undo.hidden=true;make.className=undo.className="secondary";
  fields.className="pair";fields.append(field("family",family),field("count",count));
  grid.id="variantResults";grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px";
  status.setAttribute("role","status");fold.append(fields,tag(make,"generate"),status,grid,tag(undo,"undo"));host.append(fold);
  const localize=()=>{for(const [n,k] of labels)n.textContent=tr(k);const value=family.value||$("family").value;family.replaceChildren(...Array.from($("family").options,o=>new Option(o.textContent,o.value)));family.value=value;};
  localize();document.addEventListener("designer-language-change",localize);
  function card(spec){
    const wrap=el("article"),name=el("strong"),size=el("small"),actions=el("div"),preview=el("button"),apply=el("button"),image=el("div");
    name.textContent=spec.name;image.innerHTML=DesignerOfflineTools.svg(spec);image.firstElementChild.style.cssText="width:100%;height:102px;display:block";
    const p=spec.parameters;size.textContent=[p.width,p.depth,p.height].join(" × ")+" "+tr("mm");
    preview.type=apply.type="button";preview.className=apply.className="secondary";preview.textContent=tr("preview");apply.textContent=tr("apply");
    actions.className="buttons";actions.append(preview,apply);wrap.style.cssText="min-width:0;border:1px solid var(--mark-border);padding:8px;border-radius:10px;display:grid;gap:5px";
    preview.onclick=()=>{if(window.MarkGallery)window.MarkGallery.preview(spec);else{const svg=image.firstElementChild;svg.style.height=svg.style.height==="220px"?"102px":"220px";}};
    apply.onclick=async()=>{if(busy)return;busy=true;apply.disabled=true;try{
      const saved=await window.MarkDesignerProjects?.captureCurrent?.();if(!saved)throw Error(tr("backup"));
      await MarkDesignerProjects.openModel(spec);previous=saved;undo.hidden=false;status.textContent=tr("opened");
    }catch(e){status.textContent=e.message;}finally{busy=false;apply.disabled=false;}};
    wrap.append(image,name,size,actions);return wrap;
  }
  undo.onclick=async()=>{if(busy||!previous)return;busy=true;try{await MarkDesignerProjects.restoreSnapshot(previous);previous=null;undo.hidden=true;status.textContent="";}catch(e){status.textContent=e.message;}finally{busy=false;}};
  async function generate(parsed){
    const token=++active,n=count.valueAsNumber,f=family.value;grid.replaceChildren();
    if(!Number.isInteger(n)||n<2||n>12){status.textContent=tr("error");return;}
    try{
      const cards=[];for(let i=0;i<n;i++){
        status.textContent=tr("loading")+" "+(i+1)+" / "+n;
        await new Promise(resolve=>setTimeout(resolve,0));if(token!==active)return;
        cards.push(card(build(f,i,parsed)));
      }grid.replaceChildren(...cards);status.textContent=n+" · "+tr("concept");
    }catch(e){if(token===active)status.textContent=e.message;}
  }
  make.onclick=()=>generate(request($("brief").value).parsed);
  document.addEventListener("click",e=>{
    if(e.target.closest?.("#applyBrief")!==$("applyBrief"))return;
    const req=request($("brief").value);if(!req.capture)return;
    e.preventDefault();e.stopImmediatePropagation();fold.open=true;
    family.value=req.family||$("family").value;count.value=String(req.count);generate(req.parsed);
  },true);
  window.MarkDesignerVariants={parse:request,build};
})();
