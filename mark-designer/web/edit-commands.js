"use strict";
(() => {
  const axes={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]}, dims=["width","depth","height"];
  const words={
    width:"width|largeur|genişli(?:k|ğini|ği)|genisli(?:k|gini|gi)|ширин[ауы]?|عرض(?:ه|ها)?",
    depth:"depth|profondeur|derinli(?:k|ğini|ği)|глубин[ауы]?|عمق(?:ه|ها)?",
    height:"height|hauteur|yüksekli(?:k|ğini|ği)|yuksekli(?:k|gini|gi)|высот[ауы]?|ارتفاع(?:ه|ها)?",
    length:"length|longueur|uzunlu(?:k|ğunu|ğu)|длин[ауы]?|طول(?:ه|ها)?",
    thickness:"thickness|épaisseur|epaisseur|kalınlı(?:k|ğını|ğı)|kalinli(?:k|gini|gi)|толщин[ауы]?|سماك[ةهت]|سمك(?:ه|ها)?",
    x:"x",y:"y",z:"z"
  };
  const unit="millim[eè]t(?:er|re)s?|centim[eè]t(?:er|re)s?|millimetre|santimetre|milimetre|metres?|meters?|mètres?|mm|cm|м(?:м|етра?|етров)?|см|ملليمتر|مليمتر|سنتيمتر|سانتي|متر|مم|سم|م|m";
  const verbs=/(?:عد[ّل]+|تعديل|غير|غيّر|اجعل|خلي|حرّ?ك|حرك|انقل|كبّر|كبر|صغّر|صغر|زيد|زود|نقص|قلل|ارفع|نزّل|change|edit|resize|set|move|increase|reduce|decrease|modify|modifier|modifie|passe|r[eé]gle|d[eé]place|augmente|r[eé]duis|değiştir|degistir|ayarla|olsun|yap|artır|azalt|taşı|измен[иь]|установи|задай|сдвинь|увеличь|уменьши)/iu;
  const deltas=/(?:زيادة|زيد|زود|نقص|قلل|increase|decrease|reduce|augment|réduis|artır|azalt|увелич|уменьш)/iu;
  const minus=/(?:نقص|قلل|decrease|reduce|réduis|azalt|уменьш)/iu;
  const aliases=[
    [/سطح|plateau|tabletop|tabla|столешниц/u,/^top(?:-|$)/i],
    [/قاعدة|base|taban|основан/u,/^base(?:-|$)/i],
    [/رف|shelf|étagère|raf|полк/u,/shelf/i],
    [/رجل|جانب|side panel|panneau latéral|yan panel|боков/u,/^side-/i],
    [/باب|door|porte|kap[ıi]|двер/u,/^door-/i],
    [/لوح الراس|headboard|tête de lit|başlık|изголов/u,/^headboard$/i]
  ];
  const splitNumber=s=>String(s).replace(/[٠-٩]/g,x=>"٠١٢٣٤٥٦٧٨٩".indexOf(x)).replace(/[۰-۹]/g,x=>"۰۱۲۳۴۵۶۷۸۹".indexOf(x)).replace(/٫|(?<=\d),(?=\d)/g,".").replace(/ـ|[\u064B-\u0652]/g,"").replace(/[أإآ]/g,"ا").toLowerCase();
  function factor(unitText){
    if(!unitText)return 1;
    if(/^(см|سم|سانتي|سنتيمتر|cm|centi|santi)/u.test(unitText))return 10;
    if(/^(m|м|م|متر|metres?|meters?|mètres?|метра?|метров)$/u.test(unitText))return 1000;
    return 1;
  }
  function requested(text){
    const found={};
    const axesText=Object.entries(words).map(([key,val])=>[key,new RegExp("(?<![a-zа-я])(?:"+val+")(?![a-zа-я])","giu")]);
    const occurrences=axesText.flatMap(([key,rx])=>Array.from(text.matchAll(rx),m=>({key,start:m.index,end:m.index+m[0].length}))).sort((a,b)=>a.start-b.start);
    for(const [i,o] of occurrences.entries()){
      const region=text.slice(o.end,occurrences[i+1]?.start);
      const match=new RegExp("([+-]?\\d+(?:\\.\\d+)?)\\s*("+unit+")?(?![a-zа-я])","iu").exec(region);
      if(match && /[+-]?\d/.test(region.slice(match.index+match[0].length)))throw Error("يوجد أكثر من رقم للبُعد نفسه. اذكر القيمة المطلوبة فقط.");
      if(!match)throw Error("اذكر قيمة واضحة لكل بُعد مع وحدته. مثال: عرض 60 سم.");
      if(o.key in found)throw Error("ظهر البُعد نفسه مرتين. اكتب قيمة واحدة لكل بُعد.");
      found[o.key]=Number(match[1])*factor(match[2]);
    }
    return found;
  }
  function resolvePart(text,parts){
    const normalized=v=>splitNumber(v).replace(/[ _-]+/g," ");
    const input=" "+normalized(text)+" ";
    const exact=parts.filter(p=>{
      const id=normalized(p.id).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
      return new RegExp("(?<![\\p{L}\\d])"+id+"(?![\\p{L}\\d])","u").test(input);
    });
    const longest=exact.filter(p=>!exact.some(q=>p!==q&&normalized(q.id).startsWith(normalized(p.id)+" ")));
    if(longest.length===1)return longest[0];if(longest.length>1)throw Error("اختر قطعة واحدة لكل أمر.");
    let candidates=aliases.flatMap(([token,match])=>token.test(text)?parts.filter(p=>match.test(p.id)):[]);
    candidates=[...new Set(candidates)];
    if(/يسار|left|gauche|sol|лев/u.test(text))candidates=candidates.filter(p=>/-l(?:-|$)/i.test(p.id));
    if(/يمين|right|droit|sağ|прав/u.test(text))candidates=candidates.filter(p=>/-r(?:-|$)/i.test(p.id));
    if(candidates.length===1)return candidates[0];
    if(candidates.length>1)throw Error("أيّ قطعة تقصد؟ اكتب معرّفها: "+candidates.map(p=>p.id).slice(0,12).join("، "));
    if(aliases.some(([token])=>token.test(text)) || /قطعة|القطعه|قطعه|piece|pièce|parça|деталь|panel|قطعة|باب|رجل|رف|سطح|جانب/u.test(text))throw Error("اكتب معرّف القطعة كما يظهر في قائمة القطع.");
    return null;
  }
  function scaled(parts,target){
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
    for(const p of parts){
      const a=axes[p.plane], bounds=pieceBounds(p);
      for(let i=0;i<3;i++){
        const k=a[i], [lo,hi]=i<2?bounds[i]:[0,p.thickness];
        low[k]=Math.min(low[k],p.origin[k]+lo);high[k]=Math.max(high[k],p.origin[k]+hi);
      }
    }
    for(const p of parts){
      const a=axes[p.plane];
      for(let i=0;i<3;i++){
        const k=a[i], val=target[dims[k]];
        if(val===undefined)continue;
        const span=high[k]-low[k], offset=p.origin[k]-low[k];
        if(i===2){
          if(val<p.thickness || (span===p.thickness && val!==span))throw Error("البُعد المطلوب يتعارض مع سماكة اللوح. عدّل القطعة مباشرة.");
          p.origin[k]=low[k]+(span===p.thickness?offset:offset*(val-p.thickness)/(span-p.thickness));
        }else{
          p.origin[k]=low[k]+offset*val/span;
          for(const pt of p.outline)pt[i]*=val/span;
        }
      }
    }
    return parts;
  }
  const fingerprint=()=>JSON.stringify(model());
  let undo=null;
  const finishes=[
    ["american_walnut",/جوز\s*(?:امريك[يى]|امريكان[يى])|american walnut|noyer am[ée]ricain|amerikan ceviz\w*|американск[\p{L}]*\s+орех/iu],
    ["turkish_walnut",/جوز\s*ترك[يى]|turkish walnut|noyer turc|türk ceviz\w*|турецк[\p{L}]*\s+орех/iu],
    ["oak",/بلوط|سنديان|\boak\b|ch[eê]ne|meşe|дуб/iu],
    ["smoked_oak",/(?:بلوط|سنديان)\s*مدخن|smoked[ -]oak|ch[eê]ne fum[ée]|füme meşe|копч[её]н[\p{L}]* дуб/iu],
    ["beech",/زان|\bbeech\b|h[êe]tre|kay[ıi]n|(?<!\p{L})бук(?!\p{L})/iu],
    ["ash",/دردار|\bash\b|fr[êe]ne|dişbudak|ясень/iu],
    ["maple",/قيقب|\bmaple\b|[ée]rable|akçaağaç|кл[её]н/iu],
    ["birch_plywood",/بتولا|birch[ _-]plywood|contreplaqu[ée] de bouleau|huş kontrplak|бер[её]зов[\p{L}]* фанер/iu],
    ["linen",/كتان|\blinen\b|\blin\b|\bketen\b|(?<!\p{L})л[её]н(?!\p{L})/iu],
    ["boucle",/بوكل(?:يه|ي)|boucl[ée]|bukle|букле/iu],
    ["chenille",/شانيل|شنيل|chenille|şönil|шенилл/iu],
    ["velvet",/مخمل|قطيف[ةه]|velvet|velours|kadife|бархат/iu],
    ["twill",/مبردي|\btwill\b|serg[ée]|\bdimi\b|саржа/iu],
    ["microfiber",/مايكروفايبر|ميكروفايبر|microfib(?:er|re)|mikrofiber|микрофибра/iu],
    ["travertine",/تراف[رتن]+(?:ي?[نت])?|ترافر?تين|travertin[e]?|traverten|травертин/iu],
    ["marble",/رخام|مرمر|marble|marbre|mermer|мрамор/iu],
    ["mdf",/\bmdf\b|ام دي اف|мдф/iu]
  ];
  const woodFinishes=new Set(["american_walnut","turkish_walnut","oak","smoked_oak","beech","ash","maple","birch_plywood"]);
  const fabricFinishes=new Set(["linen","boucle","chenille","velvet","twill","microfiber"]);
  const grains=[
    ["longitudinal",/طولي[ةه]?|طولاني[ةه]?|مع الطول|longitudinal(?:ly|e)?|lengthwise|boyuna|продол[\p{L}]*|вдоль/iu],
    ["transverse",/عرضي[ةه]?|بالعرض|transvers(?:e|al|ale)?|crosswise|across the grain|enine|попер[\p{L}]*/iu]
  ];
  const finishRoles=[
    {plural:/وسائد|مخدات|cushions|coussins|minderler|подушки/u,any:/وساد[ةه]|مخد[ةه]|cushion|coussin|minder|подушк/u,id:/(?:^|-)cushion(?:-|$)/i},
    {plural:/الاسطح|السطوح|tabletops|tops\b|plateaux|tablalar|столешницы/u,any:/سطح|top\b|tabletop|plateau|tabla|столешниц/u,id:/^top(?:-|$)/i},
    {plural:/ارجل|قوائم|legs\b|pieds\b|ayaklar|ножки|ножек/u,any:/رجل|قائم|leg\b|pied\b|ayak|ножк/u,id:/^(?:leg|side-[lr])(?:-|$)/i,legs:true},
    {plural:/الرفوف|ارفف|shelves|étagères|raflar|полки/u,any:/رف|shel(?:f|ves)|étagère|raf|полк/u,id:/shelf/i},
    {plural:/الابواب|doors|portes|kapılar|двери/u,any:/باب|door|porte|kap[ıi]|двер/u,id:/^door(?:-|$)/i},
    {plural:/القواعد|bases|tabanlar|основания/u,any:/قاعدة|قاعده|base|taban|основан/u,id:/^base(?:-|$)/i},
    {plural:/الجوانب|sides|panneaux latéraux|yanlar|боковины/u,any:/جانب|side|latéral|yan panel|боков/u,id:/^side-/i}
  ];
  const fullScope=/(?:كل القطع|جميع القطع|الموديل كله|كامل الموديل|الموديل كامل|للموديل|الموديل|النموذج|all (?:parts|pieces)|whole model|entire model|tout le mod[eè]le|toutes les pi[eè]ces|tüm (?:parçalar|model)|bütün model|все детали|всю модель)/iu;
  const newDesign=/(?:صمم|انش[ئىي]|ارسم|generate|create|design (?:a|an) |concevoir|créer|oluştur|tasarla|создай|спроектируй)/iu;
  const solidStone=/(?:حجر طبيعي|رخام طبيعي|رخام مصمت|ترافرتين طبيعي|solid (?:stone|marble|travertine)|natural (?:stone|marble)|pierre naturelle|marbre massif|doğal taş|натуральн[\p{L}]*\s+(?:кам|мрам))/iu;
  const normId=s=>splitNumber(s).replace(/[ _-]+/g," ");
  function namedParts(clause,parts){
    const escaped=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    const hits=parts.filter(p=>new RegExp("(?<![\\p{L}\\d])"+escaped(normId(p.id))+"(?![\\p{L}\\d])","u").test(normId(clause)));
    return hits.filter(p=>!hits.some(q=>q!==p&&normId(q.id).startsWith(normId(p.id)+" ")));
  }
  function target(clause,m){
    let rows=namedParts(clause,m.parts);
    if(rows.length===1)return rows;if(rows.length>1)throw Error("اكتب لكل قطعة جملة مستقلة أو حدّد مجموعة مثل «الأرجل».");
    if(fullScope.test(clause))return m.parts;
    for(const r of finishRoles){
      if(!r.any.test(clause)&&!r.plural.test(clause))continue;
      rows=m.parts.filter(p=>r.id.test(p.id));
      if(r.legs && !["table","nested_tables","coffee_table","side_table"].includes(m.parameters?.family))rows=rows.filter(p=>/^leg/i.test(p.id));
      if(/يسار|left|gauche|sol\b|лев/u.test(clause))rows=rows.filter(p=>/-l(?:-|$)/i.test(p.id));
      if(/يمين|right|droit|sağ|прав/u.test(clause))rows=rows.filter(p=>/-r(?:-|$)/i.test(p.id));
      if(rows.length===1 || rows.length&&r.plural.test(clause))return rows;
      if(rows.length)throw Error("أيّ قطعة تقصد؟ "+rows.map(p=>p.id).slice(0,12).join("، "));
      throw Error("لم أجد قطعًا بهذا الاسم في الموديل الحالي.");
    }
    throw Error("حدّد اسم القطعة أو معرّفها أو اكتب «كل القطع».");
  }
  function finishesEdit(text){
    if(newDesign.test(text))return null;
    const hasFinish=finishes.some(([,rx])=>rx.test(text)),hasGrain=grains.some(([,rx])=>rx.test(text)),hasColor=/#[0-9a-f]{6}\b/i.test(text);
    if(!hasFinish&&!hasGrain&&!hasColor)return null;
    if(!hasGrain&&!hasColor&&/^(?:modifier matériau|set (?:model )?material|غير خامة الموديل|تغيير خامة الموديل)\b/iu.test(text))return null;
    const m=model(),scopeSeen=fullScope.test(text)||namedParts(text,m.parts).length||finishRoles.some(r=>r.any.test(text)||r.plural.test(text));
    if(!scopeSeen){if(!verbs.test(text))return null;throw Error("حدّد القطعة المطلوبة أو اكتب «كل القطع».");}
    if(!verbs.test(text)&&/اريد|بدي|i want|je veux|istiyorum|хочу/u.test(text)&&!fullScope.test(text))return null;
    if(solidStone.test(text))throw Error("الحجر الطبيعي المصمت يحتاج سماكةً ووزنًا وتثبيتًا خاصًا. اكتب «ديكور رخامي» إذا كنت تقصد تشطيب لوح.");
    // Split only where a new target follows. Arabic conjunctions attach directly to the following word.
    const clauses=text.split(/\s*(?:[;؛،]|\s+و\s*(?=ال(?:ارجل|قوائم|سطح|اسطح|جوانب|ابواب|رفوف|قاعد)|(?:top|leg|side)[- ])|\s+(?:and|et|ve|и)\s+(?=(?:the |les? |la )?(?:tops?|tabletop|legs?|side|plateau|pieds?|ayak|tabla|ножк|столешниц)))\s*/iu).filter(Boolean);
    const copy=structuredClone(m.parts),changed=new Set(),kinds=new Set();
    for(const clause of clauses){
      const targets=target(clause,m);
      const specificOak=finishes.find(([key])=>key==="smoked_oak")[1].exec(clause);
      let f=finishes.filter(([key,rx])=>rx.test(key==="oak"&&specificOak?clause.replace(specificOak[0],""):clause));
      if(f.length===2&&f.some(([key])=>key==="mdf")&&/ديكور|قشر[ةه]|كسو[ةه]|veneer|laminat|placage|kaplama|шпон|декор/iu.test(clause)){
        if(!/mdf|ام دي اف|мдф/iu.test(m.material))throw Error("ذُكر لوح MDF مع طبقة تغطية. اضبط خامة الموديل أولاً، ثم طبّق التشطيب.");
        f=f.filter(([key])=>key!=="mdf");
      }
      const g=grains.filter(([,rx])=>rx.test(clause));
      const colors=clause.match(/#[0-9a-f]{6}\b/gi)||[];
      if(clause.replace(/#[0-9a-f]{6}\b/gi,"").includes("#"))throw Error("اكتب اللون بست خانات مثل #604737.");
      if(f.length>1||g.length>1||colors.length>1)throw Error("حدّد تشطيبًا ولونًا واتجاه عروق واحدًا لكل مجموعة.");
      if(!f.length&&!g.length&&!colors.length)throw Error("لم أتعرف على التشطيب المطلوب لهذه القطعة.");
      let geom=clause.replace(/#[0-9a-f]{6}\b/gi,"");
      for(const [,rx] of grains)geom=geom.replace(rx,"");
      for(const p of targets)geom=geom.split(splitNumber(p.id)).join("");
      const measures=requested(geom);
      for(const source of targets){
        const p=copy.find(v=>v.id===source.id),finish=f[0]?.[0]??p.finish;
        if(colors.length&&finish!=="mdf"&&!woodFinishes.has(finish)&&!fabricFinishes.has(finish))throw Error("حدّد قماشًا أو خشبًا أو MDF مطليًا لتطبيق اللون.");
        if(g.length&&(fabricFinishes.has(finish)||["travertine","marble"].includes(finish)))throw Error("حدّد اتجاه عروق الخشب لقطعة بتشطيب خشبي.");
        if(f.length){
          if(finish!==p.finish)delete p.finishColor;
          p.finish=finish;kinds.add(finish);
          if(!woodFinishes.has(finish))delete p.grain;
        }
        if(g.length)p.grain=g[0][0];
        if(colors.length)p.finishColor=colors[0].toLowerCase();
        const a=axes[p.plane],bounds=pieceBounds(p);
        for(const [key,mm] of Object.entries(measures)){
          if(["x","y","z"].includes(key)){p.origin["xyz".indexOf(key)]=mm;continue;}
          if(!(mm>0))throw Error("أدخل أبعادًا موجبة للقطعة.");
          const i=key==="length"?0:key==="thickness"?2:a.indexOf(dims.indexOf(key));
          if(i===2&&key!=="thickness")throw Error("هذا الاتجاه يمثّل سماكة اللوح. اذكر السماكة صراحةً.");
          if(i===2)p.thickness=mm;else for(const pt of p.outline)pt[i]=bounds[i][0]+(pt[i]-bounds[i][0])*mm/(bounds[i][1]-bounds[i][0]);
        }
        changed.add(p.id);
      }
    }
    const saved={fields:{},parts:structuredClone(customParts),steps:$("steps").value};
    customParts=copy;updateGeometry(true);$("steps").value=saved.steps;$("review").checked=false;userEditedModel=true;
    undo={...saved,after:fingerprint()};document.dispatchEvent(new Event("designer-model-updated"));
    let message="حُدّث تشطيب "+changed.size+" من القطع. ";
    if(kinds.has("travertine")||kinds.has("marble"))message+="السطح ديكور حجري على خامة اللوح المحددة؛ راجع عينة التغطية قبل التصنيع. ";
    if(kinds.has("mdf"))message+="حدّد مواصفة لوح MDF والدهان مع الورشة. ";
    return message+"يمكنك التراجع عن التعديل.";
  }

  function apply(raw){
    const text=splitNumber(raw);
    if(/^(?:تراجع|الغ التعديل|undo|annuler|geri al|отмени)[\s.!؟]*$/u.test(text)){
      if(!undo || fingerprint()!==undo.after)throw Error("لا يوجد تعديل أخير قابل للتراجع في هذه النسخة.");
      for(const [k,v] of Object.entries(undo.fields))$(k).value=v;
      customParts=undo.parts;const steps=undo.steps;updateGeometry(true);$("steps").value=steps;$("review").checked=false;undo=null;document.dispatchEvent(new Event("designer-model-updated"));return "تراجعت عن آخر تعديل.";
    }
    const finishResult=finishesEdit(text);if(finishResult!==null)return finishResult;
    if(!verbs.test(text))return null;
    const m=model(),part=resolvePart(text,m.parts);
    // Remove the identifier before scanning dimension values, since e.g. Top-2 contains a number.
    let command=part?text.replace(new RegExp(part.id.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/-/g,"[ _-]"),"ig")," "):text;
    const mat=/(?:الخامة|الخامه|خامة|خامه|المادة|الماده|material|matériau|malzeme|материал)(?:\s+(?:to|into|en|на|إلى|الى|الي))?\s*[:=]?\s+(.+)$/iu.exec(command);
    const changes=requested(mat?command.slice(0,mat.index):command);
    if(mat&&part)throw Error("الخامة في هذا الموديل تُحدّد للموديل كاملًا. حدّد تعديل بُعد للقطعة أو خامة للموديل.");
    if(mat&&(mat[1].trim().length>120||/\d+\s*(?:cm|mm|سم|مم)/u.test(mat[1])))throw Error("اكتب تعديل الخامة في أمر مستقل.");
    if(!Object.keys(changes).length&&!mat)throw Error("حدّد التعديل: عرض أو عمق أو ارتفاع أو سماكة، أو موقع القطعة X/Y/Z، أو خامة الموديل.");
    const fields=Object.fromEntries([...dims,"thickness","material"].map(k=>[k,$(k).value]));
    const previous={fields,parts:structuredClone(customParts),steps:$("steps").value},params=parameters(),copy=structuredClone(m.parts);
    const relative=(deltas.test(command)||/\bby\b|بمقدار|\bde\s+[+-]?\d/u.test(command)||(/сдвинь/u.test(command)&&/на\s+[+-]?\d/u.test(command)))&&!/(?:\bto\b|الى|الي|إلى|حتى|jusqu)/u.test(command);
    const value=(v,current)=>relative?current+(minus.test(command)?-v:v):v;
    let proposed=customParts;
    if(part){
      const p=copy.find(i=>i.id===part.id),a=axes[p.plane],bounds=pieceBounds(p);
      for(const [key,v] of Object.entries(changes)){
        if(["x","y","z"].includes(key)){const k="xyz".indexOf(key);p.origin[k]=value(v,p.origin[k]);continue;}
        const k=key==="length"?0:key==="thickness"?2:a.indexOf(dims.indexOf(key));
        if(k===2&&key!=="thickness")throw Error("لهذه القطعة يتوافق هذا الاتجاه مع سماكة اللوح. اطلب تعديل السماكة صراحةً.");
        const extent=k===2?p.thickness:bounds[k][1]-bounds[k][0],newValue=value(v,extent);
        if(!(newValue>0))throw Error("أبعاد القطعة يجب أن تكون موجبة.");
        if(k===2)p.thickness=newValue;
        else for(const pt of p.outline)pt[k]=bounds[k][0]+(pt[k]-bounds[k][0])*newValue/extent;
      }
      proposed=copy;
    }else{
      for(let [k,n] of Object.entries(changes)){
        if(k==="length")k="width";
        if(![...dims,"thickness"].includes(k))throw Error("لتغيير الموقع اذكر معرّف القطعة.");
        const newValue=value(n,params[k]);if(!(newValue>0))throw Error("أدخل بُعدًا موجبًا.");
        params[k]=newValue;
      }
      if(customParts&&"thickness" in changes)throw Error("للموديل قطع مخصّصة. حدّد القطعة المراد تعديل سماكتها.");
      if(Object.keys(changes).length){
        if(customParts){const target={};for(const k of dims)if(k in changes||(k==="width"&&"length" in changes))target[k]=params[k];proposed=scaled(copy,target);}
        else geometry(params);
      }
    }
    if(!part)for(const k of [...dims,"thickness"])$(k).value=params[k];
    if(mat){const value=mat[1].trim();const matchedRaw=raw.trim().slice(-value.length);$("material").value=splitNumber(matchedRaw)===value?matchedRaw:value;globalThis.DesignerLearning?.protect("material");}
    customParts=proposed;updateGeometry(true);$("steps").value=previous.steps;
    if(part)listPieces(proposed,part.id);
    userEditedModel=true;$("review").checked=false;undo={...previous,after:fingerprint()};
    return "طُبّق التعديل على "+(part?.id||m.name)+". يمكنك كتابة «تراجع» لإلغاء هذا التعديل.";
  }
  globalThis.MarkDesignerEdit={apply};
  document.addEventListener("DOMContentLoaded",()=>{
    $("applyBrief").addEventListener("click",event=>{
      const text=$("brief").value.trim();
      try{
        const result=apply(text);if(result===null)return;
        event.preventDefault();event.stopImmediatePropagation();$("briefStatus").textContent=result;
      }catch(error){event.preventDefault();event.stopImmediatePropagation();$("briefStatus").textContent=error.message;}
    },true);
  });
})();
