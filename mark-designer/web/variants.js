"use strict";
(() => {
  const lang = () => ["ar","en","tr","fr","ru"].indexOf(window.DesignerLanguage?.current?.());
  const strings = {
    heading:["اقتراح موديلات أثاث","Furniture design ideas","Mobilya tasarım önerileri","Propositions de mobilier","Варианты мебели"],
    family:["نوع الأثاث","Furniture family","Mobilya türü","Famille de meubles","Тип мебели"],
    count:["عدد الموديلات","Number of designs","Tasarım sayısı","Nombre de modèles","Число вариантов"],
    generate:["ولّد المقترحات","Generate designs","Tasarım oluştur","Générer les modèles","Создать варианты"],
    reference:["صورة القطعة المرجعية","Reference photo","Referans fotoğrafı","Photo de référence","Фото образца"],
    brief:["تعديلات أو مقاسات مطلوبة (اختياري)","Requested changes or dimensions (optional)","Değişiklik veya ölçüler (isteğe bağlı)","Modifications ou dimensions (facultatif)","Изменения или размеры (необязательно)"],
    analyze:["حلّل الصورة","Analyze photo","Fotoğrafı incele","Analyser la photo","Анализировать фото"],
    processing:["عند التوليد تُحلّل الصورة على الجهاز أو في خادم الورشة المحلي. لاختيار التصميم يدوياً، غيّر النوع أو المحيط.","Generate analyzes the photo on this device or the local workshop server. Change the family or outline to design manually.","Oluştur, fotoğrafı cihazda veya yerel atölye sunucusunda inceler. Elle tasarlamak için türü veya dış hattı değiştirin.","La génération analyse la photo sur l’appareil ou le serveur local de l’atelier. Changez le type ou le contour pour travailler manuellement.","При создании фото анализируется на устройстве или локальном сервере мастерской. Для ручного выбора измените тип или контур."],
    remove:["إزالة الصورة","Remove photo","Fotoğrafı kaldır","Retirer la photo","Убрать фото"],
    reading:["جارٍ تحليل الصورة…","Analyzing photo…","Fotoğraf inceleniyor…","Analyse de la photo…","Анализ фото…"],
    manual:["حدّد نوع الأثاث وشكله من الصورة لتوليد المقترحات يدوياً.","Choose the furniture family and outline from the photo to generate designs manually.","Elle tasarlamak için fotoğrafa göre tür ve dış hattı seçin.","Choisissez le type et le contour d’après la photo pour générer les variantes manuellement.","Выберите тип и контур мебели по фото, чтобы создать варианты вручную."],
    outline:["محيط القطعة","Outline","Dış hat","Contour","Контур"],
    unknown:["حسب القالب","Use template outline","Şablon dış hattı","Contour du modèle","Контур шаблона"],
    rectangular:["مستطيل","Rectangular","Dikdörtgen","Rectangulaire","Прямоугольный"],
    rounded:["زوايا مستديرة","Rounded corners","Yuvarlatılmış köşeler","Angles arrondis","Закруглённые углы"],
    oval:["بيضاوي","Oval","Oval","Ovale","Овальный"],
    round:["دائري","Round","Yuvarlak","Rond","Круглый"],
    inferred:["تحليل النموذج المحلي","Local model analysis","Yerel model analizi","Analyse du modèle local","Анализ локальной моделью"],
    classifier:["تصنيف الصورة على الجهاز","On-device photo classification","Cihazda fotoğraf sınıflandırması","Classification sur l’appareil","Классификация на устройстве"],
    unavailable:["تعذّر تحليل الصورة آلياً.","Automatic photo analysis is unavailable.","Otomatik fotoğraf analizi kullanılamıyor.","L’analyse automatique de la photo est indisponible.","Автоматический анализ фото недоступен."],
    timeout:["استغرق التحليل وقتاً طويلاً. يمكنك المحاولة مجدداً.","Analysis timed out. You can try again.","Analiz zaman aşımına uğradı. Yeniden deneyebilirsiniz.","Le délai d’analyse est dépassé. Réessayez.","Время анализа истекло. Попробуйте снова."],
    unreadable:["تعذّرت قراءة الصورة. جرّب صورة أصغر أو أوضح.","The image could not be read. Try a smaller or clearer photo.","Görüntü okunamadı. Daha küçük veya net bir fotoğraf deneyin.","Image illisible. Essayez une photo plus petite ou plus nette.","Не удалось прочитать фото. Выберите меньшее или более чёткое фото."],
    storage:["تعذّر حفظ مسودة المقترحات على هذا الجهاز.","The design ideas draft could not be saved on this device.","Tasarım taslağı bu cihaza kaydedilemedi.","Le brouillon n’a pas pu être enregistré sur cet appareil.","Не удалось сохранить черновик на этом устройстве."],
    invalidPhoto:["اختر صورة JPEG أو PNG أو WebP بحد أقصى ٢٠ ميغابايت.","Choose a JPEG, PNG or WebP image up to 20 MB.","En fazla 20 MB JPEG, PNG veya WebP seçin.","Choisissez une image JPEG, PNG ou WebP de 20 Mo maximum.","Выберите JPEG, PNG или WebP до 20 МБ."],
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
  function bounds(part){return [0,1].map(i=>Math.max(...part.outline.map(pt=>pt[i])));}
  async function sampleReferenceColor(file){
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();
      const scale=Math.min(1,96/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const edges=new Map(),center=new Map();
      function add(map,r,g,b){
        const key=(r>>5)*64+(g>>5)*8+(b>>5);
        let bin=map.get(key);if(!bin){bin={count:0,r:0,g:0,b:0};map.set(key,bin);}
        bin.count++;bin.r+=r;bin.g+=g;bin.b+=b;
      }
      let edgeCount=0;
      for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
        const k=4*(y*canvas.width+x);if(pixels[k+3]<160)continue;
        const u=(x+.5)/canvas.width,v=(y+.5)/canvas.height;
        const edge=Math.min(u,v,1-u,1-v)<.12;
        if(edge)edgeCount++;
        add(edge?edges:center,pixels[k],pixels[k+1],pixels[k+2]);
      }
      const rank=map=>Array.from(map.values()).sort((a,b)=>b.count-a.count);
      const rim=rank(edges)[0],ranked=rank(center);
      const rgb=bin=>[bin.r,bin.g,bin.b].map(value=>Math.round(value/bin.count));
      let winner=ranked[0]||rim;
      if(!winner)return null;
      if(rim&&rim.count>=edgeCount*.5&&ranked.length){
        const background=rgb(rim),minSamples=Math.max(2,ranked[0].count*.1);
        const foreground=ranked.find(bin=>bin.count>=minSamples&&
          Math.hypot(...rgb(bin).map((component,k)=>component-background[k]))>50);
        if(foreground)winner=foreground;
      }
      return "#"+rgb(winner).map(value=>value.toString(16).padStart(2,"0")).join("");
    }catch{return null;}finally{URL.revokeObjectURL(url);}
  }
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
        if(style===2)part.outline=window.outline(w,h,"rounded_rectangle");
        if(style===3)part.outline=[[cut,0],[w,0],[w,h-cut],[w-cut,h],[0,h],[0,cut]];
      }
    }
    // Keep the shelf inside its original bay, with both support faces in contact.
    if(["cabinet","nightstand","wardrobe"].includes(family))for(const part of parts.filter(s=>/Shelf|shelf/.test(s.id))){
      part.origin[2]=p.thickness+(p.height-3*p.thickness)*(.35+.12*level+.025*style);
    }
  }
  function addReferenceParts(parts,p,features,i){
    // An intermediate shelf spans the clear space between adjacent vertical supports.
    if(features.has("shelves")&&["table","coffee_table","side_table","console","tv_console"].includes(p.family)){
      const supports=parts.filter(part=>part.plane==="yz").sort((a,b)=>a.origin[0]-b.origin[0]);
      for(let k=1;k<supports.length;k++){
        const a=supports[k-1],b=supports[k],x=a.origin[0]+a.thickness;
        const front=Math.max(a.origin[1],b.origin[1]);
        const back=Math.min(a.origin[1]+bounds(a)[0],b.origin[1]+bounds(b)[0]);
        const w=b.origin[0]-x,d=back-front;
        if(w>2*p.thickness&&d>2*p.thickness)parts.push({id:"Open-shelf-"+k,plane:"xy",
          origin:[x,front,p.height*(.42+.035*(i%4))],outline:rect(w,d),thickness:p.thickness});
      }
    }
    if(p.family==="sofa_frame"&&features.has("cushions")){
      const deck=parts.find(part=>part.id==="Seat-deck"),[w,d]=bounds(deck);
      const count=features.has("multiple_seats")?Math.max(2,Math.min(4,Math.round(w/650))):1;
      const gap=Math.min(8,w*.008),width=(w-gap*(count+1))/count;
      const height=Math.min(p.height*.11,p.depth*.12);
      for(let k=0;k<count;k++){
        parts.push({id:"Seat-cushion-"+(k+1),plane:"xy",material:"upholstery",finish:"upholstery",
          origin:[deck.origin[0]+gap+(width+gap)*k,deck.origin[1]+gap,deck.origin[2]+deck.thickness],
          outline:window.outline(width,d-2*gap,"rounded_rectangle"),thickness:height});
      }
    }
  }
  function build(family,i,parsed,analysis){
    const current=parameters(),sizes=furnitureTemplateSize(family);
    const [w,d,h]=current.family===family?[current.width,current.depth,current.height]:sizes;
    const dims=parsed.dimensions_mm||{},p={...current,family,width:w,depth:d,height:h,...dims};
    p.thickness=dims.thickness||current.thickness;p.count=current.count||3;
    const table=["table","coffee_table","side_table","nested_tables"].includes(family);
    const reference=analysis?.source==="manual"||analysis?.view==="recognizable"||analysis?.view==="partial"?analysis:null;
    const shapeMap={rectangular:"rectangular",round:"round",oval:"oval",rounded:"rounded_rectangle"};
    const brief=text(parsed.instructions||"");
    const rounded=/حواف (?:مستديرة|مدورة)|زوايا (?:مستديرة|مدورة)|rounded (?:corners|rectangle)|coins arrondis|yuvarlatılmış|закругл/.test(brief);
    const requestedShape=rounded?"rounded_rectangle":parsed.shape;
    let hintedShape=shapeMap[reference?.shape];
    if(hintedShape==="round"&&dims.width&&dims.depth&&dims.width!==dims.depth)hintedShape="oval";
    p.shape=table?(requestedShape||hintedShape||"rectangular"):"rectangular";
    if(p.shape==="round" && dims.width && !dims.depth)p.depth=p.width;
    if(p.shape==="round" && !dims.width)p.width=p.depth;
    p.material=parsed.material||(family==="armchair_frame"?armchairStockMaterial():current.material);
    if(parsed.joint)p.joint=parsed.joint;
    else if(parsed.assembly.length>1&&parsed.joint===null)p.joint=current.joint;
    else if(parsed.assembly.includes("Minifix"))p.joint="minifix";
    else if(parsed.assembly.includes("براغي"))p.joint="screws";
    else if(parsed.assembly.includes("Dowel"))p.joint="dowels";
    const familyLabel=Array.from($("family").options).find(o=>o.value===family)?.textContent||families[family];
    p.name=familyLabel+" · "+String(i+1).padStart(2,"0");
    const styles=[
      ["industrial",/صناعي|industrial|industriel|endüstriyel|лофт/],
      ["traditional",/تقليدي|كلاسيك|traditional|classi(?:c|que)|geleneksel|классич/],
      ["rustic",/ريفي|rustic|rustique|rustik|деревен/],
      ["modern",/حديث|عصري|مودرن|modern|современ/]
    ];
    const style=styles.find(([,pattern])=>pattern.test(brief))?.[0]||reference?.style;
    const offset={modern:0,industrial:1,traditional:2,rustic:3}[style]||0;
    const profileIndex=4*Math.floor(i/4)+(i+offset)%4;
    const parts=geometry(p);customize(parts,family,profileIndex,p,requestedShape||hintedShape);
    const features=new Set(Array.isArray(reference?.features)?reference.features:[]);
    for(const [feature,requested,excluded] of [
      ["shelves",/(?:رفوف|ارفف|مع رف|shel(?:f|ves)|étagère|tabl[ae]tt|rafli|raflı|полк)/,/(?:بدون|دون|بلا|من دون)\s+(?:ارفف|رف)|(?:no|without|sans)\s+(?:a\s+)?(?:shel|étag)|rafsız|без пол/],
      ["cushions",/وساد|مخد|cushion|coussin|minder|подуш/,/(?:بدون|دون|بلا)\s+(?:وساد|مخد)|(?:no|without|sans)\s+(?:cushion|coussin)|mindersiz|без подуш/],
    ]){
      if(excluded.test(brief))features.delete(feature);else if(requested.test(brief))features.add(feature);
    }
    addReferenceParts(parts,p,features,i);
    const photoColor=analysis?.referenceColor;
    if(/^#[0-9a-f]{6}$/i.test(photoColor||"")){
      const cushions=parts.filter(part=>part.finish==="upholstery");
      // A sampled finish is an editable appearance; keep the entered stock material.
      const painted=cushions.length?cushions:parts.filter(part=>!parsed.material&&
        /^(Top|Headboard|Footboard|Armrest|Front-|Door-|Back-frame|Arm-|Side-)/.test(part.id));
      for(const part of painted){part.finish||="mdf";part.finishColor=photoColor;}
    }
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
  const reference=el("input"),brief=el("textarea"),preview=el("img"),analyze=el("button"),remove=el("button");
  const photoStatus=el("p"),outline=el("select"),photoActions=el("div"),photoFields=el("div");
  reference.type="file";reference.accept="image/jpeg,image/png,image/webp";reference.id="variantReference";
  brief.id="variantBrief";brief.rows=2;brief.maxLength=1800;preview.alt="";preview.hidden=true;
  analyze.id="analyzeVariantReference";analyze.type=remove.type="button";analyze.disabled=true;remove.hidden=true;
  photoActions.className="variant-reference-actions";photoFields.className="variant-reference-fields";
  photoStatus.id="variantPhotoStatus";photoStatus.setAttribute("role","status");
  photoActions.append(tag(analyze,"analyze"),tag(remove,"remove"));
  for(const key of ["unknown","rectangular","rounded","oval","round"]){
    const option=el("option");option.value=key;outline.append(tag(option,key));
  }
  const shapeField=field("outline",outline);shapeField.hidden=true;
  photoFields.append(field("reference",reference),preview,photoActions,photoStatus,shapeField,field("brief",brief));
  grid.id="variantResults";grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px";
  status.setAttribute("role","status");fold.append(photoFields,fields,tag(make,"generate"),status,grid,tag(undo,"undo"));host.append(fold);
  const localize=()=>{for(const [n,k] of labels)n.textContent=tr(k);const value=family.value||$("family").value;family.replaceChildren(...Array.from($("family").options,o=>new Option(o.textContent,o.value)));family.value=value;};
  localize();document.addEventListener("designer-language-change",localize);
  let file=null,previewReader=null,reading=null,signalVersion=0,report=null,photoNotice="",database,manualSelection=false;
  const scope=()=>window.DesignerLearning?.scope?.()||(window.parent===window?"standalone:"+location.pathname:null);
  let draftScope=scope();
  function drafts(){
    if(!database)database=new Promise((resolve,reject)=>{
      const req=indexedDB.open("mark-designer-variant-drafts",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("drafts");
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    return database;
  }
  let editVersion=0,saveTimer,writes=Promise.resolve();
  function save(includePhoto=false){
    ++editVersion;clearTimeout(saveTimer);
    const key=draftScope;
    if(!key||key!==scope())return;
    const draft={text:brief.value,report,outline:outline.value,family:family.value,count:count.value,notice:photoNotice,manualSelection};
    const attachment=file;
    const failed=()=>{if(key===scope())status.textContent=tr("storage");};
    writes=writes.then(async()=>{
      const db=await drafts();
      const savedFile=includePhoto&&attachment?{bytes:await attachment.arrayBuffer(),type:attachment.type,name:attachment.name}:null;
      if(key!==scope())return;
      const tx=db.transaction("drafts","readwrite"),store=tx.objectStore("drafts");
      const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);});
      store.put(draft,key);
      if(includePhoto){if(savedFile)store.put(savedFile,[key,"image"]);else store.delete([key,"image"]);}
      await done;
    }).catch(failed);
  }
  function edited(){++editVersion;clearTimeout(saveTimer);saveTimer=setTimeout(save,250);}
  function setPhoto(next){
    ++signalVersion;reading?.abort();reading=null;report=null;photoNotice="";file=next;manualSelection=false;
    previewReader?.abort();previewReader=null;preview.removeAttribute("src");
    if(file){
      const reader=previewReader=new FileReader();
      reader.onload=()=>{if(previewReader===reader&&file===next)preview.src=reader.result;};
      reader.readAsDataURL(file);
    }
    preview.hidden=!file;remove.hidden=!file;analyze.disabled=!file;
    shapeField.hidden=!file;outline.value="unknown";photoStatus.textContent="";make.disabled=false;
  }
  function showReport(){
    const familyLabel=Array.from(family.options).find(o=>o.value===report?.family)?.textContent||"";
    const results=report?[tr(report.source==="ollama_local"?"inferred":"classifier"),
      report.model,report.family==="unknown"?"":familyLabel,...(report.features||[])].filter(Boolean):[];
    if(photoNotice)results.push(tr(photoNotice));
    if(file){
      if(!report&&!photoNotice&&!manualSelection)results.push(tr("processing"));
      else if(!report||report.family==="unknown"||report.view==="unclear")results.push(tr("manual"));
    }
    photoStatus.textContent=results.join(" · ");
  }
  async function restore(){
    const key=draftScope,version=editVersion;if(!key)return;
    try{
      const db=await drafts(),tx=db.transaction("drafts"),store=tx.objectStore("drafts");
      const req=store.get(key),image=store.get([key,"image"]);
      tx.oncomplete=()=>{
        if(version!==editVersion||key!==draftScope||key!==scope()||!req.result)return;
        const d=req.result,saved=image.result;
        setPhoto(saved?.bytes instanceof ArrayBuffer?new File([saved.bytes],saved.name||"reference.jpg",{type:saved.type}):null);
        brief.value=d.text||"";if(d.family&&Array.from(family.options).some(o=>o.value===d.family))family.value=d.family;
        if(d.count)count.value=d.count;
        report=d.report||null;outline.value=d.outline||"unknown";photoNotice=d.notice||"";manualSelection=!!d.manualSelection;showReport();
      };
    }catch{}
  }
  restore();
  for(const control of [brief,count,family,outline])control.addEventListener("input",edited);
  for(const control of [family,outline])control.addEventListener("change",()=>{
    if(!file)return;
    manualSelection=true;
    if(reading){++signalVersion;reading.abort();reading=null;analyze.disabled=make.disabled=false;}
    showReport();save();
  });
  document.addEventListener("designer-language-change",showReport);
  document.addEventListener("designer-scope-change",()=>{
    const next=scope();if(next===draftScope)return;
    ++editVersion;++active;clearTimeout(saveTimer);draftScope=next;setPhoto(null);reference.value="";brief.value="";
    family.value=$("family").value;count.value="6";previous=null;undo.hidden=true;grid.replaceChildren();status.textContent="";restore();
  });
  window.addEventListener("pagehide",()=>{if(saveTimer)save();});
  reference.onchange=()=>{
    const selected=reference.files[0];if(!selected)return;
    if(!["image/jpeg","image/png","image/webp"].includes(selected.type)||!selected.size||selected.size>20*1024*1024){
      reference.value="";photoStatus.textContent=tr("invalidPhoto");return;
    }
    ++active;setPhoto(selected);grid.replaceChildren();status.textContent="";showReport();save(true);
  };
  remove.onclick=()=>{++active;reference.value="";setPhoto(null);grid.replaceChildren();status.textContent="";save(true);};
  async function analyzePhoto(){
    if(!file||reading)return;
    const version=++signalVersion,owner=scope(),controller=new AbortController();reading=controller;
    const current=()=>version===signalVersion&&scope()===owner&&!controller.signal.aborted;
    const data=new FormData();data.append("image",file,file.name||"reference.jpg");
    analyze.disabled=make.disabled=true;photoStatus.textContent=tr("reading");
    try{
      let response;
      if(!window.MarkDesignerStatic?.active){
        try{response=await api("photo-vision",{method:"POST",body:data,signal:controller.signal});}
        catch(error){if(!window.MarkDesignerStatic?.active)throw error;}
      }
      if(!response)response=await api("analyze",{method:"POST",body:data,signal:controller.signal});
      const result=(await response.json()).analysis;if(!current())return;
      if(!result||!["ollama_local","local_ai","local_clip"].includes(result.source))throw Error("unavailable");
      report=result;photoNotice="";
      if(result.view!=="unclear"&&Array.from(family.options).some(o=>o.value===result.family))family.value=result.family;
      if(Array.from(outline.options).some(o=>o.value===result.shape))outline.value=result.shape;
    }catch(error){if(!current())return;report=null;photoNotice=error.status===504?"timeout":[400,413,422].includes(error.status)?"unreadable":"unavailable";}
    finally{if(current()){reading=null;analyze.disabled=make.disabled=false;showReport();save();}}
  }
  analyze.onclick=analyzePhoto;
  function card(spec){
    const wrap=el("article"),name=el("strong"),size=el("small"),actions=el("div"),preview=el("button"),apply=el("button"),image=el("div");
    name.textContent=spec.name;image.innerHTML=DesignerOfflineTools.svg(spec);image.firstElementChild.style.cssText="width:100%;height:102px;display:block";
    const p=spec.parameters;size.textContent=[p.width,p.depth,p.height].join(" × ")+" "+tr("mm");
    preview.type=apply.type="button";preview.className=apply.className="secondary";preview.textContent=tr("preview");apply.textContent=tr("apply");
    actions.className="buttons";actions.append(preview,apply);
    if(window.MarkRoomViewer?.urlFor){
      const link=el("a");
      const names=["عرض في غرفتي","View in my room","Odamda göster","Voir dans ma pièce","Посмотреть в комнате"];
      link.textContent=names[Math.max(0,lang())];link.className="secondary variant-room-link";
      link.target="_blank";link.rel="noopener noreferrer";
      try{link.href=window.MarkRoomViewer.urlFor(spec);actions.append(link);}
      catch{/* The editor can still open a model too large for a portable viewer link. */}
    }
wrap.style.cssText="min-width:0;border:1px solid var(--mark-border);padding:8px;border-radius:10px;display:grid;gap:5px";
    preview.onclick=()=>{if(window.MarkGallery)window.MarkGallery.preview(spec);else{const svg=image.firstElementChild;svg.style.height=svg.style.height==="220px"?"102px":"220px";}};
    apply.onclick=async()=>{if(busy)return;busy=true;apply.disabled=true;try{
      const saved=await window.MarkDesignerProjects?.captureCurrent?.();if(!saved)throw Error(tr("backup"));
      await MarkDesignerProjects.openModel(spec);previous=saved;undo.hidden=false;status.textContent=tr("opened");
    }catch(e){status.textContent=e.message;}finally{busy=false;apply.disabled=false;}};
    wrap.append(image,name,size,actions);return wrap;
  }
  undo.onclick=async()=>{if(busy||!previous)return;busy=true;try{await MarkDesignerProjects.restoreSnapshot(previous);previous=null;undo.hidden=true;status.textContent="";}catch(e){status.textContent=e.message;}finally{busy=false;}};
  async function generate(parsed,referenceAnalysis){
    const token=++active,n=count.valueAsNumber,f=family.value;grid.replaceChildren();
    if(!Number.isInteger(n)||n<2||n>12){status.textContent=tr("error");return;}
    try{
      if(referenceAnalysis&&file){
        const referenceColor=await sampleReferenceColor(file);
        if(token!==active)return;
        referenceAnalysis={...referenceAnalysis,referenceColor};
      }
      const cards=[];for(let i=0;i<n;i++){
        status.textContent=tr("loading")+" "+(i+1)+" / "+n;
        await new Promise(resolve=>setTimeout(resolve,0));if(token!==active)return;
        cards.push(card(build(f,i,parsed,referenceAnalysis)));
      }grid.replaceChildren(...cards);status.textContent=n+" · "+tr("concept");
    }catch(e){if(token===active)status.textContent=e.message;}
  }
  make.onclick=async()=>{
    if(file&&!manualSelection&&!report&&!photoNotice){
      const selected=file,owner=scope(),version=signalVersion+1;
      await analyzePhoto();
      if(file!==selected||owner!==scope()||version!==signalVersion)return;
    }
    const input=brief.value.trim()||$("brief").value;
    const req=request(input);if(brief.value.trim()&&req.family)family.value=req.family;
    const referenceAnalysis=file?{source:"manual",view:"unclear",features:[],style:"unknown",...report,
      family:family.value,shape:outline.value==="unknown"?report?.shape||"unknown":outline.value}:undefined;
    save();generate({...req.parsed,instructions:input},referenceAnalysis);
  };
  document.addEventListener("click",e=>{
    if(e.target.closest?.("#applyBrief")!==$("applyBrief"))return;
    const req=request($("brief").value);if(!req.capture)return;
    e.preventDefault();e.stopImmediatePropagation();fold.open=true;
    family.value=req.family||$("family").value;count.value=String(req.count);generate(req.parsed);
  },true);
  window.MarkDesignerVariants={parse:request,build};
})();
