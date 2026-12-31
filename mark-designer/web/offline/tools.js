"use strict";
(function(root){
  // ---- brief parser. design_tools.py holds the same rules; tests/brief_cases.json runs on both.
  const digits=s=>s.toLowerCase().replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/٫/g,".").replace(/½/g,"1/2").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[\u064b-\u065fـ\u0307]/g,"").replace(/×/g,"x");
  const W="a-zß-öø-ÿğışœа-яё\u0621-\u064a";
  // Start of a word, also after و ب ل ف and the article.
  const B="(?:(?<![0-9"+W+"])|(?<=[^"+W+"][وبلف])|(?<=[^"+W+"]ال)|(?<=[^"+W+"][وبف]ال)|(?<=[^"+W+"]لل))",E="(?!["+W+"])";
  const word=t=>B+"(?:"+t+")"+E,rx=(t,f="")=>new RegExp(t,f);
  const NUM="(?<![0-9.,a-zа-я])[0-9]+(?:[.,][0-9]+)?(?![0-9])";
  const METRE="(?:متر|امتار|metres?|meters?|m|م)"+E,CM="(?:سنتيمترات|سنتيمتر|سنتمتر|سانتيمتر|سانتي|سنتي|سانت|سم|centimet(?:er|re)s?|santim|cm)"+E;
  const MM="(?:ملليمتر|ميليمتر|مليمتر|ميلي|ملي|ملم|مم|millimet(?:er|re)s?|mm)"+E,INCH="(?:انشات|انش|بوصه|inches|inch)"+E;
  const NUMBER_WORDS={"ثلاثه":3,"ثلاث":3,"تلاته":3,"تلات":3,"اربعه":4,"اربع":4,"خمسه":5,"خمس":5,"سته":6,"ست":6,"سبعه":7,"سبع":7,"ثمانيه":8,"تمانيه":8,"ثمان":8,"تمان":8,"تسعه":9,"تسع":9,
    "عشره":10,"عشر":10,"احدعش":11,"حدعش":11,"اطنعش":12,"طنعش":12,"اتنعش":12,"تلتعش":13,"تلطعش":13,"اربعتعش":14,"اربعطعش":14,"خمستعش":15,"خمسطعش":15,"ستعش":16,"سطعش":16,"سبعتعش":17,"سبعطعش":17,"تمنتعش":18,"تمنطعش":18,"تسعتعش":19,"تسعطعش":19,
    "عشرين":20,"عشرون":20,"ثلاثين":30,"ثلاثون":30,"تلاتين":30,"اربعين":40,"اربعون":40,"خمسين":50,"خمسون":50,"ستين":60,"ستون":60,"سبعين":70,"سبعون":70,"ثمانين":80,"ثمانون":80,"تمانين":80,"تسعين":90,"تسعون":90,
    "ميه":100,"مئه":100,"مائه":100,"مايه":100,"ميتين":200,"مئتين":200,"مائتين":200};
  const NW="(?:"+Object.keys(NUMBER_WORDS).sort((a,b)=>b.length-a.length||(a<b?-1:1)).join("|")+")"+E;
  const LABELS=[["width","عرض|width|wide"],["length","طول|length|long"],["depth","عمق|depth|deep"],["height","ارتفاع|علو|height|high|tall"],["thickness","سماكه|سماكت|سمك|تخانه|ثخانه|ثخن|تخن|thickness|thick"],["diameter","قطر|diameter|çapı|çap"]];
  const LABEL=B+"(?:"+LABELS.map(([,t])=>"("+t+")").join("|")+")(?:ها|هم|ه|و|ا)?"+E;
  const ANY_LABEL=B+"(?:"+LABELS.map(([,t])=>t).join("|")+")(?:ها|هم|ه|و|ا)?"+E;
  const PART_END="(?:ها|ه|ات)?"+E,COMPONENT="(?!درجه)(?:رجلين|رجل|رجليه|رجلي|ارجل|رجول|درج|دروج|ادراج|رف|رفوف|فتحه|مسافه|حرف|leg|legs|drawer|drawers|shelf|shelves|ayak|ayaklar|raf|raflar|çekmece)";
  const FILL=/^[\s:=,،;()\-]*(?:(?:و|ب|في|يكون|تكون|بيكون|حوالي|تقريبا|بحدود|شي|is|of|about|and|x)(?=[\s:=⟦0-9]|$)[\s:=,،]*)*[وب]?(?:ال)?$/;
  const SEP="\\s*(?:[x*/]|ضرب|في|ب|علي|by)\\s*";
  const MEAS="(?:⟦([0-9.]+):(m|cm|mm)⟧|("+NUM+")(?!\\s*(?:درج|°|deg|derece|degr|град)))";
  const TALL=["cabinet","wardrobe"];
  const TV="(?:تلفزيون|تلفاز|تليفزيون|تي في|tv)";
  // The first piece named wins; at one place the first row wins.
  const FAMILIES=[
    ["nested_tables","(?:طاول[^\\s]*|طقم طاولات)\\s+(?:ال)?(?:متداخل|تعشيق)|متداخل|تعشيق|زيكون|zikon|zigon|nested|nesting"],
    ["tv_console","(?:طاوله|طربيزه|خزانه|وحده|كونسول|مكتبه|ستاند)\\s+(?:تحت\\s+|تبع\\s+)?(?:ال|لل|ل)?"+TV+"|"+TV+"|tv console"],
    ["nightstand","طاول(?:ه|ات)\\s+(?:جنب\\s+|جانب\\s+)?(?:ال|لل)?(?:سرير|تخت)|كومودين|كومدين|كمدين|كومود|nightstand|bedside"],
    ["coffee_table","طاول(?:ه|ات)\\s+(?:ال)?وسط|طربيزه\\s+(?:ال)?وسط|coffee table"],
    ["side_table","طاول(?:ه|ات)\\s+(?:ال)?(?:جانبي|جنب)|side table"],
    ["wardrobe","خزان(?:ه|ات)\\s+(?:ال)?(?:ملابس|تياب|ثياب|اواعي|غرفه نوم)|دولاب|دواليب|wardrobe"],
    ["dresser","(?:خزانه|وحده)\\s+(?:ب|ال|فيها\\s+)?(?:[0-9]+\\s+|[\u0621-\u064a]+\\s+)?(?:ادراج|دروج)|تسريحه|دريسوار|درسوار|شيفونير|شوفينير|dresser"],
    ["bed","سرير|تخت|bed"],
    ["armchair_frame","كرسي|برجيه|برجير|برجي|بيرجي|برجر|armchair|berjer"],
    ["sofa_frame","كنب|صوفا|اريكه|sofa|couch"],
    ["console","كونسول|console"],
    ["cabinet","خزان(?:ه|ات)|خزاين|خزائن|مكتبه|cabinet|bookcase"],
    ["table","طاول(?:ه|ات)|طربيز|ترابيز|سفره|مكتب(?!ه)|desk|table"]
  ];
  const MATERIALS=[["جوز أمريكي","جوز امريكي"],["جوز","جوز"],["ترافنتين","ترافنتينو|ترافنتين|ترافنت"],["بلوط","بلوط|سنديان"],["زان","زان"],["صنوبر","صنوبر|سويد"],["MDFLAM","mdf ?lam|ام دي اف لام"],["Suntalam","suntalam|سونتالام|سنتالام"],
    ["Sunta","sunta|سونتا|سنتا|شيبورد|chipboard"],["MDF","mdf|ام دي اف"],["كونتربلاك (kontrplak)","كونتربلاك|كونترا بلاك|كونتر|كونترا|ابلكاش|بلايوود|معاكس|kontrplak|plywood"]];
  const JOINT_WORD="(?:وصل|توصيل|تجميع|ربط|قص|شطف|زاوي|زوايا|غوني|جوني|كوني|joint|join|mit(?:er|re)|assembl|coupe|onglet|birle[sş]|kesim|g[oö]nye|соедин|стык|запил|срез)";
  const DEGREE="\\s*(?:درج|°|deg|derece|degr|град)";
  const F45="(?<![0-9.,])45(?![0-9.,:]|\\s*(?:"+CM+"|"+MM+"|"+METRE+"|x))";
  const JOINTS=[
    ["insert_m6",word("لبوس|لبوسه|لبوسات")+"|(?:threaded|nut|m ?6|м ?6|ام 6)[- ]?(?:insert|zamak|dübel|dubel|دوبل|اوتاد)|insert[- ]?(?:nut|m ?6|ام 6|filet)|inserts? filet|انسيرت|(?:دوبل|اوتاد|وتد|لاقط|zamak|metal|زمك|معدن[^\\s]*)[^\\n.،,]{0,10}(?:m ?6|ام 6)|(?:برغي|براغي|bolt|screw|civata|cıvata|vida|boulon|vis|болт|винт)\\s*(?:m ?6|м ?6|ام 6)|(?:m ?6|м ?6)\\s*(?:bolt|screw|civata|cıvata|vida|bağlant|براغي|болт|винт|втулк)|metal dübel|zamak dübel|(?:rampa|gömme|insert)\\s+somun|футорк|резьбов[а-я]*\\s+(?:втулк|вставк)|втулк[а-я]*\\s*[mм] ?6"],
    ["miter45",JOINT_WORD+"[^\\n.،,]{0,24}?"+F45+"|"+F45+"(?:"+DEGREE+"[^\\s]*)?\\s*(?:-\\s*)?(?:"+JOINT_WORD+")|"+word("mit(?:er|re)(?:e?d)?|gönyeli|gönyeburun|gonyeburun|onglet|غونيه|جونيه")+"|на ус(?!["+W+"])"],
    ["minifix","م[ين]{1,4} ?في?ك[يس]?س|minifi[xk]|samfix|كامات|كامه|eksantrik|excentrique|эксцентрик|минификс"],
    ["screws",word("براغي|برغي|مسامير|screws?|vida|vidalı|vis|шуруп[а-я]*|саморез[а-я]*")],
    ["dowels",word("اوتاد|وتد|دوبل|داول|كافيلا|كافيلات|dowels?|kavela|kavelalı|tourillons?|шкант[а-я]*")]
  ];
  const ASSEMBLY={insert_m6:"Insert M6",miter45:"45°",minifix:"Minifix",screws:"براغي",dowels:"Dowel"};
  const show=n=>String(Math.round(n*1e4)/1e4);
  function brief(text){
    const dims={},notes=[],note=t=>{if(!notes.includes(t))notes.push(t);};
    let s=" "+digits(String(text||"")).replace(/\s+/g," ")+" ";
    s=s.replace(/([0-9])٬(?=[0-9]{3})/g,"$1").replace(/([0-9])،(?=[0-9])/g,"$1,").replace(/([0-9]|[cm]m|m|[سم]م|متر)\s*[x*]\s*(?=[0-9])/g,"$1 x ");
    // ---- number words, then one token for every measurement with a unit
    s=s.replace(rx(B+NW+"(?:\\s+و\\s*"+NW+")*","g"),(all,at,whole)=>{
      const list=all.split(/\s+و\s*/).map(w=>NUMBER_WORDS[w.trim()]);
      let total=0,left=1000;
      for(const n of [...list].sort((a,b)=>b-a)){const size=n>=100?100:n>=20?10:1;if(size>=left)return all;left=size;total+=n;}
      const next=rx("^\\s*(?:"+[METRE,CM,MM,INCH].join("|")+")").test(whole.slice(at+all.length)),after=rx("(?:متر|مترين)\\s*و$").test(whole.slice(0,at));
      return total>=10||next||after?show(total):all;
    });
    const mm=(value,unit)=>{
      // 1.250 mm is written with a thousands point; nobody gives a thousandth of a millimetre.
      const v=unit==="mm"&&/[.,][0-9]{3}$/.test(value)?Number(value.replace(/[.,]/,"")):Number(value.replace(",","."))*({m:1000,cm:10,mm:1,inch:25.4})[unit];
      return "⟦"+show(v)+":"+(unit==="inch"?"cm":unit)+"⟧";
    };
    s=s.replace(rx("1\\s*/\\s*2\\s*(?="+METRE+")","g"),"0.5 ");
    s=s.replace(rx(B+"(?:(?:ثلاث|تلات|3)\\s*(?:ارباع|تربع)\\s*(?:ال)?متر|(نصف|نص|ربع)\\s*(?:ال)?متر)"+E,"g"),(all,part)=>"⟦"+(part?part==="ربع"?250:500:750)+":m⟧");
    const PART="(نصف|نص|ربع)"+E,tail="(?:\\s*(?:و|ve|and|et|и)\\s*(?:"+PART+"|("+NUM+")(?:\\s*("+CM+")|\\s*("+MM+")|(?!\\s*(?:"+METRE+"|[0-9])))))|(?:\\s+("+NUM+")\\s*"+CM+")";
    s=s.replace(rx("(?:("+NUM+")\\s*"+METRE+"|(?<!بال)"+B+"(مترين|متر)"+E+")(?:"+tail+")?","g"),(all,n,name,part,more,cm,small,bare,at,whole)=>{
      const base=n?Number(n.replace(",","."))*1000:name==="مترين"?2000:1000,one="⟦"+show(base)+":m⟧";
      if(part)return "⟦"+show(base+(part==="ربع"?250:500))+":m⟧";
      const value=more||bare,joined=!!more;if(!value)return one;
      const add=Number(value.replace(",","."))*(small?1:10),rest=all.slice(all.search(rx("\\s*(?:و|ve|and|et|и)?\\s*"+value.replace(".","\\.")+"(?:\\s*(?:"+CM+"|"+MM+"))?\\s*$")));
      if(add>=1000||(bare&&!n))return one+rest;
      // "width 1 m and 60 cm depth" is two sizes, not 1.6 m.
      const before=rx(ANY_LABEL+"[\\s:=]*$").test(whole.slice(0,at)),after=whole.slice(at+all.length);
      if(joined&&before&&rx("^\\s*"+ANY_LABEL+"(?!\\s*[:=]?\\s*(?:[0-9]|مترين|متر|نص|ربع))").test(after))return one+rest;
      return "⟦"+show(base+add)+":m⟧";
    });
    for(const [unit,t] of [["cm",CM],["mm",MM],["inch",INCH],["m",METRE]])s=s.replace(rx("("+NUM+")\\s*"+t,"g"),(all,n)=>mm(n,unit));

    // ---- what is being built
    const hits=FAMILIES.map(([id,t],i)=>{const m=rx(B+"(?:"+t+")").exec(s);return m?{id,at:m.index,end:m.index+m[0].length,i}:null;}).filter(Boolean).sort((a,b)=>a.at-b.at||a.i-b.i);
    const family=hits[0]?.id||(rx(word("ادراج")).test(s)?"dresser":null);
    const second=hits.find(h=>h.at>=hits[0].end&&h.id!==family&&/(?:مع|و|\+|and|ve|et|и)\s*(?:ال)?$/.test(s.slice(0,h.at)));
    if(second)note("ذكرت أكثر من قطعة. رسمت الأولى فقط، واطلب الثانية بوصف منفصل.");
    if(family==="table"&&rx(B+"(?:مكتب(?!ه)|desk)").test(s))note("رسمت المكتب كطاولة بلا أدراج.");
    const rounded=/(?:حواف|زوايا|اطراف|حافه|حرف|corners?|edges?|köşe[^\s]*)\s+(?:ال)?(?:مدور|مستدير|دائري)|(?:rounded|مدور[^\s]*)\s+(?:corners?|rectangle|köşe)|coins arrondis|yuvarlatılmış|закругл/.test(s);
    const shape=/بيضاوي|بيضوي|oval/.test(s)?"oval":rounded?"rounded_rectangle":rx(word("دائري|دائريه|مدوره|مدور|مستديره|مستدير|round"))
      .test(s)?"round":/مستطيل|rectang|مربع|square|kare(?![a-zçğışöü])/.test(s)?"rectangular":null;
    const square=/مربع|square|kare(?![a-zçğışöü])/.test(s);
    let material=null,first=Infinity;
    for(const [name,t] of MATERIALS){const m=rx(word(t)).exec(s);if(m&&m.index<first){first=m.index;material=name;}}

    // ---- how it is joined
    const denied=s.replace(rx("(?:بدون|بلا|من دون|دون|without|no|sans|без)\\s+(?:اي\\s+)?(?:ال)?(?:براغي|برغي|مسامير|اوتاد|دوبل|لبوس|screws?|dowels?|vis|tourillons|шурупов|vida)"+E,"g")," ");
    let joints=JOINTS.filter(([,t])=>rx(t).test(denied)).map(([id])=>id);
    const main=joints.filter(id=>["insert_m6","miter45","minifix"].includes(id));
    if(joints.includes("insert_m6"))joints=joints.filter(id=>id!=="screws"&&id!=="dowels"||rx(word("اوتاد خشب|kavela|шкант[а-я]*")).test(denied)&&id==="dowels");
    let joint=main.length>1?null:main[0]||joints[0]||null;
    if(main.length>1)note("ذكرت أكثر من طريقة ربط. اختر واحدة من خانة التجميع.");
    else if(!main.length&&rx("(?<![0-9.,])45"+DEGREE).test(s)&&!/ما[يئ]ل|ميل|tilt|slop|eğim|наклон/.test(s))note("هل تقصد وصلة بزاوية 45؟ اكتب: وصلة 45 درجة.");
    if(joint==="insert_m6"&&!/لبوس|insert|دوبل|اوتاد|وتد|لاقط|d[uü]bel|somun|zamak|زمك|انسيرت|втулк|вставк|футорк|threaded/.test(denied))note("برغي M6 يحتاج لبوساً في اللوح، فاخترت وصلة لبوس M6.");
    if(joint==="screws"&&joints.includes("dowels"))note("اخترت البراغي. لوصلة أوتاد وغراء فقط اخترها من خانة التجميع.");
    const assembly=joints.map(id=>ASSEMBLY[id]);

    // ---- which size is which
    const qty=s.match(/([0-9]+)\s*(?:طاولات|قطع|tables)/);
    // The name of the piece is not one of its parts: "chest of drawers, width 90".
    if(hits[0])s=s.slice(0,hits[0].at)+" ".repeat(hits[0].end-hits[0].at)+s.slice(hits[0].end);
    const found={},loose=[],items=[];
    const range=(key,v)=>{
      if(v<=0||v>50000){note("القياس "+show(v)+" مم غير منطقي. راجع الرقم والوحدة.");return false;}
      if(key!=="thickness"&&v>6000)note("القياس "+show(v)+" مم كبير جداً. تأكد من الوحدة.");
      return true;
    };
    const put=(key,v)=>{
      if(key==="diameter"){put("width",v);put("depth",v);return;}
      if(!range(key==="length"?"width":key,v))return;
      if(found[key]!==undefined&&found[key]!==v){note("ورد أكثر من قياس للحقل نفسه. راجع القيمة قبل الاعتماد.");return;}
      found[key]=v;
    };
    const ask=n=>note("حدّد وحدة القياس للعدد "+show(n));
    const measure=(value,unit,bare)=>value!==undefined?{v:Number(value),unit}:{v:Number(bare.replace(",",".")),unit:null};
    // 120 x 60 x 75: a missing unit follows the last one given.
    const chain=[];
    s=s.replace(rx(MEAS+"(?:"+SEP+MEAS+")(?:"+SEP+MEAS+")?(?:"+SEP+MEAS+")?","g"),(...a)=>{
      const g=a.slice(1,13),list=[];
      for(let i=0;i<12;i+=3)if(g[i]!==undefined||g[i+2]!==undefined)list.push(measure(g[i],g[i+1],g[i+2]));
      if(chain.length){note("ورد أكثر من قياس للحقل نفسه. راجع القيمة قبل الاعتماد.");return " | ";}
      const unit=[...list].reverse().find(m=>m.unit)?.unit;
      if(!unit){for(const m of list)ask(m.v);return " | ";}
      if(list.length>3)note("ورد أكثر من ثلاثة قياسات. استعملت أول ثلاثة: عرض وعمق وارتفاع.");
      for(const m of list.slice(0,3)){
        if(m.unit){chain.push(m.v);continue;}
        if(unit==="m"&&m.v>=10){note("اعتبرت "+show(m.v)+" بالسم. صحّح القياس إذا قصدت غير ذلك.");chain.push(m.v*10);}
        else if(unit==="cm"&&m.v<5){note("اعتبرت "+show(m.v)+" بالمتر. صحّح القياس إذا قصدت غير ذلك.");chain.push(m.v*1000);}
        else chain.push(m.v*({m:1000,cm:10,mm:1})[unit]);
      }
      return " | ";
    });
    const scan=rx(LABEL+"|"+MEAS,"g");
    for(let m;(m=scan.exec(s));){
      const label=m.slice(1,1+LABELS.length).findIndex(Boolean),[value,unit,bare]=m.slice(1+LABELS.length);
      const near=s.slice(Math.max(0,m.index-24),m.index),of=label>=0?rx("^\\s*(?:ال)?"+COMPONENT+PART_END).exec(s.slice(scan.lastIndex))?.[0].length||0:0;
      const part=of>0||rx(B+COMPONENT+PART_END+"[\\s:]*(?:و|ب|كل|علي)?\\s*$").test(near);
      items.push({at:m.index,end:scan.lastIndex+of,part,...(label>=0?{key:LABELS[label][0]}:measure(value,unit,bare))});
    }
    const groups=[];
    for(const it of items){
      const last=groups.at(-1),gap=last&&s.slice(last.at(-1).end,it.at);
      if(last&&FILL.test(gap))last.push(it);else groups.push([it]);
    }
    const named=[];
    const sizeFirst=g=>g.forEach((it,i)=>{if(it.key)return;if(g[i+1]?.key)named.push({...it,key:g[i+1].key});else loose.push(it);});
    for(let g of groups){
      const labels=g.filter(i=>i.key).length;
      if(!labels){loose.push(...g);continue;}
      if(!g[0].key&&!g.at(-1).key&&labels<g.length-labels){loose.push(g[0]);g=g.slice(1);}
      if(!g[0].key){sizeFirst(g);continue;}
      let wait=[];
      for(let i=0;i<g.length;i++){
        if(g[i].key){wait.push(g[i]);continue;}
        // "width 1 m and 60 cm depth": from here on the name comes after its size.
        if(!wait.length&&g.at(-1).key){sizeFirst(g.slice(i));break;}
        if(!wait.length)loose.push(g[i]);
        for(const l of wait)named.push({...g[i],key:l.key,part:l.part});
        wait=[];
      }
    }
    const units=new Set([...named,...loose].map(m=>m.unit).filter(Boolean));
    for(const m of named){
      if(!m.unit){
        const same=units.size===1?[...units][0]:null;
        if(same&&(same!=="m"||m.v>=10)&&m.key!=="thickness"){note("اعتبرت "+show(m.v)+(same==="mm"?" بالمم":" بالسم")+". صحّح القياس إذا قصدت غير ذلك.");m.v*=same==="mm"?1:10;}
        else{ask(m.v);continue;}
      }
      if(m.part){note("القياس "+show(m.v)+" مم يخص جزءاً من القطعة. عدّله من محرّر القطع.");continue;}
      put(m.key,m.v);
    }
    const free=[];
    for(const m of loose){
      if(!m.unit)continue;
      if(m.part)note("القياس "+show(m.v)+" مم يخص جزءاً من القطعة. عدّله من محرّر القطع.");
      else if(m.unit==="mm"&&m.v>=3&&m.v<=50){if(found.thickness===undefined)found.thickness=m.v;else if(found.thickness!==m.v)note("ورد أكثر من قياس للحقل نفسه. راجع القيمة قبل الاعتماد.");}
      else free.push(m.v);
    }
    const tall=TALL.includes(family);
    if(chain.length){
      let [w,d,h]=chain;
      if(family==="bed"&&d!==undefined&&w>=1800&&d<1800){[w,d]=[d,w];note("اعتبرت "+show(w)+" مم عرض السرير و"+show(d)+" مم طوله.");}
      if(tall&&d>1000&&(h===undefined||h<=1000)){[d,h]=[h,d];note("اعتبرت "+show(h)+" مم ارتفاع الخزانة لأنه كبير على العمق.");}
      for(const [key,v] of [["width",w],["depth",d],["height",h]])if(v!==undefined)put(key,v);
    }
    // طول is the long horizontal side, except for a bed (its depth) and a wardrobe (often its height).
    if(found.length!==undefined){
      const v=found.length;
      if(family==="bed"){if(found.depth===undefined)found.depth=v;}
      else if(tall&&found.height===undefined){
        if(found.width!==undefined&&found.depth!==undefined){found.height=v;note("اعتبرت الطول "+show(v)+" مم ارتفاع الخزانة.");}
        else note("هل طول الخزانة ارتفاعها أم عرضها؟ اكتب العرض والعمق والارتفاع بأسمائها.");
      }
      else if(found.width!==undefined&&found.depth===undefined&&!chain.length){found.depth=found.width;found.width=v;}
      else if(found.width!==undefined&&found.width!==v)note("ورد أكثر من قياس للحقل نفسه. راجع القيمة قبل الاعتماد.");
      else found.width=v;
      delete found.length;
    }
    if(free.length===1&&family&&!chain.length){
      const v=free[0];
      if((square||shape==="round")&&found.width===undefined&&found.depth===undefined){put("width",v);put("depth",v);}
      else if(tall||found.width!==undefined&&found.depth!==undefined)note("القياس "+show(v)+" مم: هل هو العرض أم العمق أم الارتفاع؟ اكتب اسمه قبله.");
      else if(found.width!==undefined&&found.width<v){found.depth=found.width;delete found.width;put("width",v);note("اعتبرت "+show(v)+" مم طول القطعة و"+show(found.depth)+" مم عمقها.");}
      else if(found.width!==undefined)note("القياس "+show(v)+" مم: هل هو العرض أم العمق أم الارتفاع؟ اكتب اسمه قبله.");
      else{put("width",v);note("اعتبرت "+show(v)+" مم عرض القطعة. صحّحه إذا قصدت غير ذلك.");}
    }else for(const v of free)note("القياس "+show(v)+" مم: هل هو العرض أم العمق أم الارتفاع؟ اكتب اسمه قبله.");
    if((square||shape==="round")&&found.width!==undefined&&found.depth===undefined&&!chain.length)found.depth=found.width;
    for(const key of ["width","depth","height","thickness"])if(found[key]!==undefined)dims[key]=Math.round(found[key]*1e4)/1e4;
    return {dimensions_mm:dims,family,shape,material,assembly,joint,notes,quantity:qty?Number(qty[1]):null};
  }
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const axes={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]};
  function svg(spec){
    const faces=[],mins=[Infinity,Infinity],maxs=[-Infinity,-Infinity];
    for(const p of spec.parts){
      const a=axes[p.plane],rings=[0,p.thickness].map(t=>p.outline.map(([u,v])=>{const world=[...p.origin];[u,v,t].forEach((n,i)=>world[a[i]]+=n);return world;}));
      const surfaces=[rings[0],rings[1],...rings[0].map((v,i)=>{const j=(i+1)%rings[0].length;return [v,rings[0][j],rings[1][j],rings[1][i]];})];
      for(const surface of surfaces){
        const pts=surface.map(([x,y,z])=>[(x+y)*.8660254,(x-y)*.5-z]);
        for(const pt of pts)for(let j=0;j<2;j++){mins[j]=Math.min(mins[j],pt[j]);maxs[j]=Math.max(maxs[j],pt[j]);}
        const depth=surface.reduce((n,[x,y,z])=>n+x-y+z,0)/surface.length;
        const top=surface.every(p=>p[2]===surface[0][2]),front=surface.every(p=>p[1]===surface[0][1]);
        const tint=p.finishColor,shade=top?1:(front?0.72:0.86);
        const color=/^#[0-9a-f]{6}$/i.test(tint||"")?"#"+[1,3,5].map(index=>
          Math.round(parseInt(tint.slice(index,index+2),16)*shade).toString(16).padStart(2,"0")).join(""):
          top?"#bf976d":front?"#8f6345":"#a77b54";
        faces.push({depth,text:'<polygon fill="'+color+'" points="'+pts.map(pt=>pt.map(n=>n.toFixed(2)).join(",")).join(" ")+'"/>'});
      }
    }
    const w=maxs[0]-mins[0],h=maxs[1]-mins[1],pad=Math.max(w,h,1)*.055;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[mins[0]-pad,mins[1]-pad,w+2*pad,h+2*pad].join(" ")+'"><title>'+esc(spec.name)+'</title>'+faces.sort((a,b)=>a.depth-b.depth).map(p=>p.text).join("")+'</svg>';
  }
  function validate(m){
    if(!m||!String(m.name||"").trim()||!Array.isArray(m.parts)||!m.parts.length||m.parts.length>256)throw Error("تحقق من اسم الموديل وعدد قطعه.");
    const ids=new Set();
    for(const p of m.parts){
      if(!p||!p.id||ids.has(p.id)||!axes[p.plane]||!Number.isFinite(p.thickness)||p.thickness<=0||!Array.isArray(p.origin)||p.origin.length!==3||!p.origin.every(Number.isFinite))throw Error("تحقق من أسماء القطع واتجاهاتها وسماكتها.");
      ids.add(p.id);if(!Array.isArray(p.outline)||p.outline.length<3||p.outline.length>512||p.outline.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)))throw Error("تحقق من نقاط حدود القطعة "+p.id);
      if(Object.keys(p).some(k=>["holes","bores","pockets","cutouts","rotation"].includes(k)))throw Error("تحتاج عمليات التفريز الخاصة إلى محرك ورشة يدعمها.");
      const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      const pts=p.outline,area=pts.reduce((n,pt,i)=>{const q=pts[(i+1)%pts.length];return n+pt[0]*q[1]-q[0]*pt[1];},0);
      if(Math.abs(area)<1e-8||new Set(pts.map(pt=>pt.join(","))).size!==pts.length)throw Error("محيط غير صالح في "+p.id);
      for(let i=0;i<pts.length;i++)for(let j=i+2;j<pts.length;j++){
        if(!i&&j===pts.length-1)continue;
        const a=pts[i],b=pts[(i+1)%pts.length],c=pts[j],d=pts[(j+1)%pts.length];
        if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.max(c[k],d[k])<Math.min(a[k],b[k])))continue;
        if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)throw Error("حواف متقاطعة في "+p.id);
      }
    }
    return m;
  }
  root.DesignerOfflineTools={brief,svg,esc,validate};
})(globalThis);
