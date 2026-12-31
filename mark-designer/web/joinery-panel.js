"use strict";
/* Board picker and joinery panel. Everything shown here comes from MarkJoineryEngine and turkish-boards.json. */
window.MarkJoineryPanel=(()=>{
  const copy={
    ar:{title:"الوصلات والثقوب",weight:"الوزن",fittings:"قطع الربط",holes:"الثقوب",kg:"كغ",mm:"مم",parts:"القطع",all:"عرض كل القطع",hole:["بلا ثقوب","ثقب","ثقبان","ثقوب"],
      board:"لوح تركي",manual:"إدخال يدوي",thick:"السماكة المتوفرة (مم)",unlisted:"غير مدرجة",source:"المصدر",unconfirmed:"المصدر غير مؤكد بعد",
      density:"الكثافة المنشورة",range:"مجال الكثافة المنشور",own:"كثافة أدخلتها أنت",assumed:"كثافة افتراضية للحساب",ask:"كثافة اللوح إن كنت تعرفها (كغ/م³)",
      system:"طريقة التجميع",change:"تغيير",none:"اختر طريقة التجميع لتُحسب الثقوب.",failed:"تعذّر حساب الوصلات لهذا الشكل. راجع مواضع القطع وسماكاتها.",waiting:"تظهر الوصلات بعد اكتمال مقاسات الموديل.",
      warnings:"ملاحظات قبل الحفر",more:"ملاحظات أخرى",show:"أظهرها في المجسّم",edges:"ثقوب الحواف",pick:"اختر رقم الثقب لتحديده على الرسم.",datum:"القياس من الزاوية المعلّمة، بالملّيمتر.",z:"Z هو البعد عن الوجه المرسوم.",depth:"العمق",through:"نافذ",clean:"لا ثقوب في هذه القطعة.",
      mitre:"حواف مقصوصة بزاوية \u206645°\u2069",finished:"المقاس النهائي مع القص",
      face:{xy:["من الأسفل","من الأعلى"],yz:["من اليسار","من اليمين"],xz:["من الأمام","من الخلف"]},
      hw:{"1080019":"كامة Samet Samfix 15","10800231":"برغي Samet Samfix 34","015.31.880":"برغي 4 × 40","dowel-8x30":"وتد خشب 8 × 30","dowel-6x30":"وتد خشب 6 × 30","dowel-6x20":"وتد خشب 6 × 20"}},
    en:{title:"Joints and holes",weight:"Weight",fittings:"Fittings",holes:"Holes",kg:"kg",mm:"mm",parts:"Parts",all:"Show all parts",hole:["no holes","hole","holes","holes"],
      board:"Turkish board",manual:"Manual entry",thick:"Available thickness (mm)",unlisted:"not listed",source:"Source",unconfirmed:"Source not confirmed yet",
      density:"Published density",range:"Published density range",own:"Density you entered",assumed:"Default density assumed",ask:"Board density, if you know it (kg/m³)",
      system:"Joinery",change:"Change",none:"Choose a joinery method to work out the holes.",failed:"The joints could not be worked out for this shape. Check the part positions and thicknesses.",waiting:"Joints appear once the model dimensions are complete.",
      warnings:"Before drilling",more:"More notes",show:"Show in 3D",edges:"Edge holes",pick:"Choose a hole number to mark it on the drawing.",datum:"Measured from the marked corner, in millimetres.",z:"Z is the distance from the drawn face.",depth:"Depth",through:"Through",clean:"No holes in this part.",
      mitre:"Edges cut at 45°",finished:"Finished size with the cut",
      face:{xy:["From below","From above"],yz:["From the left","From the right"],xz:["From the front","From the back"]},
      hw:{"1080019":"Samet Samfix 15 cam","10800231":"Samet Samfix 34 bolt","015.31.880":"Screw 4 × 40","dowel-8x30":"Wooden dowel 8 × 30","dowel-6x30":"Wooden dowel 6 × 30","dowel-6x20":"Wooden dowel 6 × 20"}},
    tr:{title:"Birleşimler ve delikler",weight:"Ağırlık",fittings:"Bağlantı parçası",holes:"Delik",kg:"kg",mm:"mm",parts:"Parçalar",all:"Tüm parçaları göster",hole:["delik yok","delik","delik","delik"],
      board:"Türk levhası",manual:"Elle giriş",thick:"Mevcut kalınlık (mm)",unlisted:"listede yok",source:"Kaynak",unconfirmed:"Kaynak henüz doğrulanmadı",
      density:"Yayımlanan yoğunluk",range:"Yayımlanan yoğunluk aralığı",own:"Girdiğiniz yoğunluk",assumed:"Varsayılan yoğunluk kullanıldı",ask:"Biliyorsanız levha yoğunluğu (kg/m³)",
      system:"Birleştirme",change:"Değiştir",none:"Deliklerin hesaplanması için birleştirme yöntemini seçin.",failed:"Bu şekil için birleşimler hesaplanamadı. Parça konumlarını ve kalınlıklarını kontrol edin.",waiting:"Model ölçüleri tamamlanınca birleşimler görünür.",
      warnings:"Delmeden önce",more:"Diğer notlar",show:"3B görünümde göster",edges:"Kenar delikleri",pick:"Çizimde işaretlemek için delik numarasını seçin.",datum:"Ölçüler işaretli köşeden, milimetre olarak.",z:"Z, çizilen yüzeye olan mesafedir.",depth:"Derinlik",through:"Boydan boya",clean:"Bu parçada delik yok.",
      mitre:"45° kesilen kenarlar",finished:"Kesimli bitmiş ölçü",
      face:{xy:["Alttan","Üstten"],yz:["Soldan","Sağdan"],xz:["Önden","Arkadan"]},
      hw:{"1080019":"Samet Samfix 15 kilit","10800231":"Samet Samfix 34 mil","015.31.880":"Vida 4 × 40","dowel-8x30":"Ahşap kavela 8 × 30","dowel-6x30":"Ahşap kavela 6 × 30","dowel-6x20":"Ahşap kavela 6 × 20"}},
    fr:{title:"Assemblages et perçages",weight:"Poids",fittings:"Ferrures",holes:"Perçages",kg:"kg",mm:"mm",parts:"Pièces",all:"Afficher toutes les pièces",hole:["sans perçage","perçage","perçages","perçages"],
      board:"Panneau turc",manual:"Saisie manuelle",thick:"Épaisseur disponible (mm)",unlisted:"non répertoriée",source:"Source",unconfirmed:"Source pas encore confirmée",
      density:"Densité publiée",range:"Plage de densité publiée",own:"Densité saisie",assumed:"Densité par défaut supposée",ask:"Densité du panneau, si vous la connaissez (kg/m³)",
      system:"Assemblage",change:"Modifier",none:"Choisissez un assemblage pour calculer les perçages.",failed:"Les assemblages n’ont pas pu être calculés pour cette forme. Vérifiez la position et l’épaisseur des pièces.",waiting:"Les assemblages apparaissent une fois les dimensions complètes.",
      warnings:"Avant de percer",more:"Autres remarques",show:"Afficher en 3D",edges:"Perçages sur chant",pick:"Choisissez un numéro pour repérer le perçage sur le dessin.",datum:"Cotes depuis l’angle repéré, en millimètres.",z:"Z est la distance à la face dessinée.",depth:"Profondeur",through:"Traversant",clean:"Aucun perçage dans cette pièce.",
      mitre:"Chants coupés à 45°",finished:"Cote finie avec la coupe",
      face:{xy:["De dessous","De dessus"],yz:["De gauche","De droite"],xz:["De face","De dos"]},
      hw:{"1080019":"Excentrique Samet Samfix 15","10800231":"Boulon Samet Samfix 34","015.31.880":"Vis 4 × 40","dowel-8x30":"Tourillon bois 8 × 30","dowel-6x30":"Tourillon bois 6 × 30","dowel-6x20":"Tourillon bois 6 × 20"}},
    ru:{title:"Соединения и отверстия",weight:"Вес",fittings:"Крепёж",holes:"Отверстия",kg:"кг",mm:"мм",parts:"Детали",all:"Показать все детали",hole:["без отверстий","отв.","отв.","отв."],
      board:"Турецкая плита",manual:"Ввести вручную",thick:"Доступная толщина (мм)",unlisted:"нет в списке",source:"Источник",unconfirmed:"Источник пока не подтверждён",
      density:"Опубликованная плотность",range:"Опубликованный диапазон плотности",own:"Введённая вами плотность",assumed:"Принята плотность по умолчанию",ask:"Плотность плиты, если известна (кг/м³)",
      system:"Соединение",change:"Изменить",none:"Выберите способ соединения, чтобы рассчитать отверстия.",failed:"Не удалось рассчитать соединения для этой формы. Проверьте положение и толщину деталей.",waiting:"Соединения появятся, когда размеры модели будут заполнены.",
      warnings:"Перед сверлением",more:"Другие замечания",show:"Показать в 3D",edges:"Отверстия в торце",pick:"Выберите номер отверстия, чтобы отметить его на чертеже.",datum:"Размеры от отмеченного угла, в миллиметрах.",z:"Z — расстояние от показанной стороны.",depth:"Глубина",through:"Сквозное",clean:"В этой детали нет отверстий.",
      mitre:"Кромки срезаны под 45°",finished:"Готовый размер со срезом",
      face:{xy:["Снизу","Сверху"],yz:["Слева","Справа"],xz:["Спереди","Сзади"]},
      hw:{"1080019":"Эксцентрик Samet Samfix 15","10800231":"Шток Samet Samfix 34","015.31.880":"Саморез 4 × 40","dowel-8x30":"Шкант 8 × 30","dowel-6x30":"Шкант 6 × 30","dowel-6x20":"Шкант 6 × 20"}}
  };
  // The engine writes Arabic and English. These rows cover Turkish, French and Russian by warning code.
  const notes=Object.fromEntries(`MOVING_PART|Hareketli parça gövdeye sabitlenmez; menteşe veya ray gerekir.|Pièce mobile non fixée au caisson ; prévoir charnières ou coulisses.|Подвижная деталь не крепится к корпусу; нужны петли или направляющие.
SYSTEM_UNSPECIFIED|Birleştirme yöntemi seçilmedi.|Aucun assemblage choisi.|Способ соединения не выбран.
BENT_PART|Bükümlü parça; delikleri burada hesaplanmaz.|Pièce cintrée ; ses perçages ne sont pas calculés ici.|Гнутая деталь; отверстия здесь не рассчитываются.
ACUTE_CORNER|Eğik uç veya kırılabilecek keskin köşe; delinmedi.|Bout incliné ou angle fragile ; non percé.|Скошенный или острый край может сломаться; без отверстий.
PARTIAL_CONTACT|Levha kenarı tüm kalınlığıyla oturmuyor.|Le chant ne porte pas sur toute son épaisseur.|Торец опирается не на всю толщину.
CONTACT_TOO_SHORT|Temas bu bağlantı için çok kısa.|Contact trop court pour cette ferrure.|Контакт слишком короткий для этого крепежа.
CAM_BOARD_TOO_THIN|Minifix kilidi en az 18 mm levha ister.|L’excentrique demande un panneau d’au moins 18 mm.|Эксцентрику нужна плита не тоньше 18 мм.
EDGE_BOARD_TOO_THIN|Levha kenarı bu delik için çok ince.|Chant trop mince pour ce perçage.|Торец слишком тонкий для этого отверстия.
FACE_BOARD_TOO_THIN|Karşı levha çok ince; delik öbür yüze çıkar.|Panneau opposé trop mince ; le perçage déboucherait.|Ответная плита слишком тонкая; отверстие выйдет насквозь.
SCREW_TOO_SHORT|40 mm vida bu levhadan sonra yeterince tutmaz.|La vis de 40 mm ne tient pas assez après ce panneau.|Саморез 40 мм недостаточно держит за этой плитой.
EDGE_DISTANCE|Delik levha kenarına çok yakın.|Perçage trop près d’un bord.|Отверстие слишком близко к краю.
BORE_COLLISION|Diğer deliklerden uzak yer yok.|Aucune position libre d’autres perçages.|Нет места, свободного от других отверстий.
CAM_COVERED|Başka bir parça kilidin yerini kapatıyor.|Une autre pièce couvre l’excentrique.|Другая деталь закрывает место эксцентрика.
SCREW_ACCESS_BLOCKED|Öbür taraftaki parça vidayı engelliyor.|Une pièce de l’autre côté bloque la vis.|Деталь с другой стороны мешает саморезу.
NOT_L_CORNER|Dış kutu köşesi değil; 45° kesilemez.|Pas un angle extérieur ; pas de coupe à 45°.|Не наружный угол короба; срез 45° невозможен.
MITER_NOT_RECTANGULAR|45° kesim yalnızca dikdörtgen levhalar içindir.|Coupe à 45° prévue pour panneaux rectangulaires seulement.|Срез 45° только для прямоугольных плит.
MITER_THICKNESS_MISMATCH|Levha kalınlıkları farklı; 45° birleşmez.|Épaisseurs différentes ; pas de jonction à 45°.|Толщина плит разная; под 45° не сойдутся.
MITER_LENGTH_MISMATCH|Köşede iki kenarın boyu farklı.|Les deux chants n’ont pas la même longueur.|Кромки в углу разной длины.
MITER_FACE_CONFLICT|Kenar veya dış yüz başka bir köşede kullanılıyor.|Chant ou face déjà utilisé par un autre angle.|Кромка или наружная сторона занята другим углом.
NO_CONTACT|Parça başka bir parçaya düz temas etmiyor.|La pièce ne touche aucune autre pièce à plat.|Деталь не прилегает ни к одной другой.
FACE_TO_FACE|Yüz yüze temas; bağlantı planlanmaz.|Contact face contre face ; aucune ferrure prévue.|Контакт плоскостями; крепёж не рассчитан.
EDGE_TO_EDGE|Kenar kenara temas; bağlantı planlanmaz.|Contact chant contre chant ; aucune ferrure prévue.|Контакт торцами; крепёж не рассчитан.
UNJOINED_PART|Bu parça için geçerli birleşim bulunamadı.|Aucun assemblage valable pour cette pièce.|Для детали нет подходящего соединения.
SINGLE_FITTING|Tek bağlantı sığıyor; parça dönebilir.|Une seule ferrure ; la pièce peut pivoter.|Помещается один крепёж; деталь может повернуться.
FITTINGS_REDUCED|Sığmayan bazı konumlar çıkarıldı.|Positions supprimées faute de place.|Часть позиций убрана: не помещаются.
DOWEL_OMITTED|Kılavuz kavela çıkarıldı; kenara veya deliğe çok yakın.|Tourillon de guidage retiré : trop près d’un bord ou perçage.|Направляющий шкант убран: близко к краю или отверстию.
SCREW_COVERED|Vida başını başka parça kapatacak; önce vidalayın.|Une pièce couvrira la vis ; vissez-la avant.|Головку закроет другая деталь; вкрутите заранее.
SCREW_HEAD_VISIBLE|Vida başı çekmece önünde görünür.|La tête de vis sera visible sur la façade.|Головка будет видна на фасаде ящика.
MITER_GLUE_ONLY|Bu kalınlığa kavela sığmaz; köşe yalnızca tutkallı.|Aucun tourillon ne tient ; angle collé seulement.|Шкант не помещается; угол только на клею.
TEST_PIECE_FIRST|Katalog delik toleransı vermiyor; önce numunede deneyin.|Le catalogue ne donne pas de tolérances ; essayez d’abord sur une chute.|В каталоге нет допусков; сначала проверьте на образце.
INSERT_FLANGE|M6 dübelin flanş ölçüsü katalogda yok; yüzeye tam oturduğunu hurda parçada deneyin.|Collerette de l’insert M6 non cotée au catalogue ; essayez sur une chute jusqu’à l’affleurement.|Размер фланца втулки M6 в каталоге не указан; проверьте на обрезке, чтобы она села заподлицо.
HARDWARE_NOT_RELEASED|Bağlantı kaydı delme için onaylı değil; işlemeden önce kontrol edin.|Fiche de ferrure non validée pour le perçage ; vérifiez avant usinage.|Запись о крепеже не утверждена для сверления; проверьте до обработки.
INVALID_PART|Parça verisi geçersiz; hesaba katılmadı.|Géométrie de pièce invalide, ignorée.|Данные детали неверны; она пропущена.
UNKNOWN_SYSTEM|Bilinmeyen birleştirme yöntemi.|Assemblage inconnu.|Неизвестный способ соединения.`.split("\n").map(line=>{const [code,tr,fr,ru]=line.split("|");return [code,{tr,fr,ru}];}));
  for(const [l,bolt,insert] of [["ar","برغي Samet Samfix M6","لبوس زمك M6"],["en","Samet Samfix M6 bolt","Zamak insert M6"],["tr","Samet Samfix M6 mil","Zamak dübel M6"],
    ["fr","Boulon Samet Samfix M6","Insert zamak M6"],["ru","Шток Samet Samfix M6","Втулка из ЦАМ M6"]])Object.assign(copy[l].hw,{"10800211":bolt,"108401":insert});
  const byId=id=>document.getElementById(id),lang=()=>{const l=window.DesignerLanguage?.current?.();return copy[l]?l:"ar";},t=()=>copy[lang()];
  // Sizes keep their order inside Arabic text.
  const isolate=text=>text.replace(/(?:Samet Samfix )?[A-Z]?\d+(?: × \d+)?$/,size=>"\u2066"+size+"\u2069");
  const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!=null)node.textContent=text;return node;};
  const ltr=(text,className)=>{const node=el("bdi",className,text);node.dir="ltr";return node;};
  const action=(text,run,className="secondary")=>{const b=el("button",className,text);b.type="button";b.onclick=run;return b;};
  const n=value=>String(Number(value.toFixed(1))),positive=value=>Number.isFinite(value)&&value>0;
  let boards=[],spec=null,failed=false,signature="",openPart=null,openBore=null,showAll=false,typed=new Map();

  // ---- Turkish boards
  const spanOf=b=>{const s=b?.thickness_range_mm;return Array.isArray(s)&&s.length===2&&s.every(positive)&&s[0]<=s[1]?s:null;};
  const label=b=>b.manufacturer+" · "+b.product;
  function readBoards(data){
    return (Array.isArray(data?.boards)?data.boards:[]).filter(b=>b&&["id","manufacturer","product"].every(k=>typeof b[k]==="string"&&b[k].trim())&&Array.isArray(b.thicknesses_mm))
      .map(b=>({...b,thicknesses_mm:[...new Set(b.thicknesses_mm.filter(positive))].sort((x,y)=>x-y)})).filter(b=>(b.thicknesses_mm.length||spanOf(b))&&label(b).length<=120);
  }
  const current=()=>boards.find(b=>label(b)===byId("material").value.trim())||null;
  function published(b,thickness){
    const band=(Array.isArray(b?.density_by_thickness)?b.density_by_thickness:[]).find(r=>positive(r?.density_kg_m3)&&(r.min===r.max?thickness===r.max:r.min<thickness&&thickness<=r.max));
    return band?.density_kg_m3??(positive(b?.density_kg_m3)?b.density_kg_m3:null);
  }
  const typedKey=()=>byId("material").value.trim()+"|"+byId("thickness").valueAsNumber;
  function density(){
    const b=current(),known=published(b,byId("thickness").valueAsNumber);
    if(known)return {value:known,from:"maker"};
    const own=typed.get(typedKey());return own?{value:own,from:"typed"}:{value:null,from:"assumed"};
  }
  const webLink=value=>{try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)?url.href:null;}catch{return null;}};
  function board(){
    const b=current(),d=density();
    if(!b&&!d.value)return null;
    return {...(b?{id:b.id,manufacturer:b.manufacturer,product:b.product,thickness_mm:byId("thickness").valueAsNumber}:{}),density_kg_m3:d.value,
      density_source:d.from==="maker"?label(b)+": "+(b.density_source_url||b.source_url)+(b.verification==="page"?"":" (source not confirmed on the maker's page)"):d.from==="typed"?"entered by the workshop":null};
  }
  const picker=el("div","board-pick"),pair=el("div","pair"),makerLabel=el("label"),maker=el("select"),thickLabel=el("label"),thick=el("select"),about=el("p","board-about"),askLabel=el("label"),ask=el("input");
  maker.id="boardPick";thick.id="boardThickness";ask.id="boardDensity";ask.type="number";ask.min="100";ask.max="2000";ask.step="any";ask.inputMode="decimal";
  const makerName=el("span"),thickName=el("span"),askName=el("span");makerLabel.append(makerName,maker);thickLabel.append(thickName,thick);askLabel.append(askName,ask);
  pair.append(makerLabel,thickLabel);picker.append(pair,about,askLabel);picker.hidden=true;
  function put(id,value){const field=byId(id);if(field.value===String(value))return;field.value=value;field.dispatchEvent(new Event("input",{bubbles:true}));}
  maker.onchange=()=>{
    const b=boards.find(row=>row.id===maker.value);
    if(!b){const old=current();put("material",{plywood:"Plywood",suntalam:"Suntalam"}[old?.kind]||"MDF");byId("material").closest("details")?.setAttribute("open","");byId("material").focus();sync();return;}
    const now=byId("thickness").valueAsNumber,list=b.thicknesses_mm;
    const span=spanOf(b),next=!list.length?(positive(now)?Math.min(span[1],Math.max(span[0],now)):span[0]):list.includes(now)?now:list.reduce((best,x)=>Math.abs(x-now)<Math.abs(best-now)?x:best,list[0]);
    put("material",label(b));put("thickness",next);sync();
  };
  thick.onchange=()=>{if(thick.value)put("thickness",thick.value);sync();};
  ask.onchange=()=>{
    const value=ask.valueAsNumber;
    if(ask.value===""||!ask.checkValidity()||!positive(value)){typed.delete(typedKey());if(ask.value!=="")ask.reportValidity();}else typed.set(typedKey(),value);
    sync();queueRender();
  };
  function sync(){
    if(!boards.length){picker.hidden=true;return;}
    const c=t(),b=current(),now=byId("thickness").valueAsNumber,d=density();
    picker.hidden=false;makerName.textContent=c.board;thickName.textContent=c.thick;askName.textContent=c.ask;
    const key=lang()+boards.length;
    if(maker.dataset.key!==key){maker.dataset.key=key;maker.replaceChildren(new Option(c.manual,""),...boards.map(row=>new Option(label(row),row.id)));}
    maker.value=b?.id||"";thickLabel.hidden=!b?.thicknesses_mm.length;
    if(b?.thicknesses_mm.length){
      const listed=b.thicknesses_mm.includes(now);
      thick.replaceChildren(...(listed?[]:[new Option((positive(now)?now+" · ":"")+c.unlisted,"")]),...b.thicknesses_mm.map(x=>new Option(String(x),String(x))));
      thick.value=listed?String(now):"";
    }
    about.replaceChildren();
    if(b){
      const range=b.density_range_kg_m3,fact=el("span");
      if(d.from==="maker")fact.append(c.density+" ",ltr(d.value+" kg/m³"));
      else if(Array.isArray(range)&&range.length===2&&range.every(positive))fact.append(c.range+" ",ltr(range.join("–")+" kg/m³"));
      if(fact.childNodes.length)about.append(fact);
      if(!b.thicknesses_mm.length){const span=spanOf(b),row=el("span");row.append(c.thick+" ",ltr(span.join("–")));about.append(row);if(!(now>=span[0]&&now<=span[1]))about.append(el("span","board-unconfirmed",c.unlisted));}
      if(b.verification!=="page")about.append(el("span","board-unconfirmed",c.unconfirmed));
      const href=webLink(b.source_url);
      if(href){const a=el("a","",c.source);a.href=href;a.target="_blank";a.rel="noopener noreferrer";about.append(a);}
    }
    about.hidden=!about.childNodes.length;
    askLabel.hidden=!b||d.from==="maker";if(document.activeElement!==ask)ask.value=typed.get(typedKey())||"";
  }

  // ---- part drawing
  const ns="http://www.w3.org/2000/svg";
  const draw=(name,attrs,text)=>{const node=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text!=null)node.textContent=text;return node;};
  // xz is left-handed: its u-right, v-up drawing is the front, w=0. The other planes are seen from w=thickness.
  const mainFace=plane=>plane==="xz"?"bottom":"top";
  function outlineOf(part,plan){
    const cuts=(plan.miters||[]).filter(m=>m.part===part.id),box=cuts[0]?.finished;
    const outline=box?[[box.u[0],box.v[0]],[box.u[1],box.v[0]],[box.u[1],box.v[1]],[box.u[0],box.v[1]]]:part.outline;
    const us=outline.map(p=>p[0]),vs=outline.map(p=>p[1]);
    return {cuts,outline,u0:Math.min(...us),u1:Math.max(...us),v0:Math.min(...vs),v1:Math.max(...vs)};
  }
  function views(part,plan){
    const shape=outlineOf(part,plan),main=mainFace(part.plane),other=main==="top"?"bottom":"top",all=(plan.bores||[]).filter(b=>b.part===part.id);
    const round=value=>Math.round(value*100)/100;
    const place=face=>b=>({b,x:round(face===main?b.u-shape.u0:shape.u1-b.u),y:round(b.v-shape.v0),z:round(face==="top"?part.thickness-b.w:b.w)});
    const order=(p,q)=>p.x-q.x||p.y-q.y;
    const faceHoles=face=>all.filter(b=>b.face!=="edge"&&(b.face===face||b.through)).map(place(face)).sort(order);
    const edge=face=>all.filter(b=>b.face==="edge").map(place(face)).sort(order);
    let number=0;const names=new Map(),name=row=>{if(!names.has(row.b.id))names.set(row.b.id,++number);return {...row,no:names.get(row.b.id)};};
    const list=[{face:main,holes:faceHoles(main).map(name),edge:edge(main).map(name)}],back=faceHoles(other).map(name);
    if(back.length)list.push({face:other,holes:back,edge:edge(other).map(name),repeat:true});
    return {shape,main,list};
  }
  function sheet(part,shape,main,view,title){
    const w=shape.u1-shape.u0,h=shape.v1-shape.v0,big=Math.max(w,h),flip=view.face!==main,pad=big*.1,font=Math.max(big*.034,Math.min(w,h)*.03);
    const X=u=>flip?shape.u1-u:u-shape.u0,Y=v=>shape.v1-v,path=points=>points.map(([u,v])=>X(u)+","+Y(v)).join(" ");
    const svg=draw("svg",{viewBox:[-pad,-pad*.35,w+pad*1.35,h+pad*1.35].join(" "),class:"part-sheet",role:"img","aria-label":title});
    svg.append(draw("polygon",{points:path(shape.outline),class:"sheet-board"}));
    for(const cut of shape.cuts){
      const [a,b]=cut.edge,k=Math.abs(a[0]-b[0])<1e-6?0:1,mid=k?(shape.v0+shape.v1)/2:(shape.u0+shape.u1)/2,inward=Math.sign(mid-a[k]);
      const move=p=>p.map((value,i)=>i===k?value+inward*part.thickness:value);
      svg.append(draw("polyline",{points:path([move(a),move(b)]),class:cut.longFace===view.face?"sheet-hidden":"sheet-cut"}));
      const at=move([(a[0]+b[0])/2,(a[1]+b[1])/2]).map((value,i)=>i===k?value+inward*font*1.1:value);
      svg.append(draw("text",{x:X(at[0]),y:Y(at[1])+font*.35,"font-size":font,"text-anchor":"middle",class:"sheet-note"},"45°"));
    }
    for(const row of view.edge){
      const {b}=row,[du,dv]=b.axis,length=Math.hypot(du,dv);if(!length)continue;
      const run=[du*b.depth,dv*b.depth],side=[-dv/length*b.diameter/2,du/length*b.diameter/2],end=[b.u+run[0],b.v+run[1]];
      const corners=[[b.u+side[0],b.v+side[1]],[end[0]+side[0],end[1]+side[1]],[end[0]-side[0],end[1]-side[1]],[b.u-side[0],b.v-side[1]]];
      svg.append(draw("polygon",{points:path(corners),class:"sheet-edge","data-bore":b.id}));
    }
    for(const {b} of view.holes)svg.append(draw("circle",{cx:X(b.u),cy:Y(b.v),r:b.diameter/2,class:"sheet-hole"+(b.through?" sheet-through":""),"data-bore":b.id}));
    const mark=[...view.holes,...view.edge].find(row=>row.b.id===openBore);
    if(mark){
      const x=X(mark.b.u),y=Y(mark.b.v),r=Math.max(mark.b.diameter,big*.022);
      svg.append(draw("path",{d:`M${x} 0V${h}M0 ${y}H${w}`,class:"sheet-guide"}),draw("circle",{cx:x,cy:y,r,class:"sheet-mark"}));
    }
    const s=big*.035;svg.append(draw("path",{d:`M0 ${h-s}V${h}H${s}Z`,class:"sheet-datum"}));
    svg.append(draw("text",{x:w/2,y:h+font*1.6,"font-size":font,"text-anchor":"middle",class:"sheet-size"},n(w)),
      draw("text",{x:-font*.8,y:h/2,"font-size":font,"text-anchor":"middle",transform:`rotate(-90 ${-font*.8} ${h/2})`,class:"sheet-size"},n(h)));
    return svg;
  }
  function table(rows,edge){
    const c=t(),grid=el("table","bore-table"),head=el("thead"),line=el("tr"),body=el("tbody");
    for(const title of ["#","X","Y",...(edge?["Z"]:[]),"Ø",c.depth]){const cell=el("th","",title);cell.scope="col";line.append(cell);}
    head.append(line);grid.append(head,body);
    for(const {b,x,y,z,no} of rows){
      const row=el("tr",b.id===openBore?"bore-open":""),first=el("td"),pick=action(String(no),()=>{openBore=openBore===b.id?null:b.id;render();},"bore-pick");
      pick.dataset.keep="bore:"+(edge?"e:":"f:")+b.id;pick.setAttribute("aria-pressed",String(b.id===openBore));first.append(pick);row.append(first);
      for(const value of [n(x),n(y),...(edge?[n(z)]:[]),n(b.diameter),b.through?c.through:n(b.depth)])row.append(el("td","",value));
      body.append(row);
    }
    return grid;
  }
  function detail(part,plan){
    const c=t(),box=el("div","part-detail"),{shape,main,list}=views(part,plan),faces=c.face[part.plane];
    if(shape.cuts.length)box.append(el("p","part-hint",c.mitre+". "+c.finished+":"),ltr(n(shape.u1-shape.u0)+" × "+n(shape.v1-shape.v0)+" × "+n(part.thickness)+" mm","part-finished"));
    for(const view of list){
      const name=faces[view.face==="top"?1:0],figure=el("figure","part-view");
      figure.append(el("figcaption","",name),sheet(part,shape,main,view,part.id+" · "+name));
      if(view.holes.length)figure.append(table(view.holes,false));
      if(!view.repeat&&view.edge.length)figure.append(el("h5","",c.edges),table(view.edge,true));
      box.append(figure);
    }
    const drilled=list.some(v=>v.holes.length||v.edge.length);
    box.append(el("p","part-hint",drilled?[c.datum,list[0].edge.length?c.z:"",c.pick].filter(Boolean).join(" "):c.clean));
    box.append(action(c.show,()=>{
      byId("planTab").click();const slider=byId("explode");
      if(slider.valueAsNumber<45){slider.value=60;slider.dispatchEvent(new Event("input"));}
      document.querySelector(".studio-stage").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches||document.documentElement.dataset.wfMotion==="reduced"?"instant":"smooth"});
    },"secondary part-show"));
    return box;
  }

  // ---- panel
  const panel=el("section","joinery-panel");panel.id="joineryPanel";panel.setAttribute("aria-labelledby","joineryTitle");
  function grouped(plan){
    const l=lang(),groups=new Map(),joints=new Map((plan.joints||[]).map(j=>[j.id,j]));
    for(const w of plan.warnings||[]){
      const text=String((l==="ar"?w.text_ar:w.text_en)||w.code),split=/^(.*?)(?: \(([^()]*)\))?$/s.exec(text)||[text,text];
      if(!groups.has(w.code))groups.set(w.code,{text:notes[w.code]?.[l]||split[1],where:new Set(),general:!w.part&&!w.joint});
      const joint=joints.get(w.joint),place=split[2]&&/[^\d\s/]/.test(split[2])?split[2]:w.part||(joint?joint.edgePart+" / "+joint.facePart:"");
      if(place)groups.get(w.code).where.add(place);
    }
    return [...groups.values()].sort((a,b)=>b.general-a.general);
  }
  function warningList(groups){
    const list=el("ul","joinery-notes");
    for(const g of groups){
      const item=el("li"),where=[...g.where];item.append(el("span","",g.text));
      if(where.length)item.append(ltr(where.slice(0,3).join("   ")+(where.length>3?"   +"+(where.length-3):""),"joinery-where"));
      list.append(item);
    }
    return list;
  }
  function render(){
    const c=t(),focus=panel.contains(document.activeElement)?document.activeElement.dataset.keep:"",moreOpen=!!panel.querySelector(".joinery-more[open]");
    panel.replaceChildren();
    const head=el("div","joinery-head"),title=el("h3","",c.title),joint=byId("joint"),name=joint.selectedOptions[0]?.textContent||"",change=action(c.change,()=>{
      joint.closest("details")?.setAttribute("open","");joint.scrollIntoView({block:"center"});joint.focus({preventScroll:true});
    },"joinery-change");
    title.id="joineryTitle";head.append(title,el("span","joinery-system",name),change);change.setAttribute("aria-label",c.change+" · "+c.system);panel.append(head);
    const plan=spec?.joinery;
    if(!plan){panel.append(el("p","part-hint",failed?c.failed:c.waiting));restore(focus);return;}
    const kg=plan.weight?.total_kg,stats=el("dl","joinery-stats"),fit=(plan.hardware||[]).reduce((sum,h)=>sum+h.quantity,0);
    for(const [value,text,unit] of [[Number.isFinite(kg)?kg.toFixed(kg<10?2:1):"—",c.weight,c.kg],[fit,c.fittings,""],[(plan.bores||[]).length,c.holes,""]]){
      const cell=el("div"),number=el("dd");number.append(ltr(String(value)));if(unit)number.append(" ",el("small","",unit));cell.append(el("dt","",text),number);stats.append(cell);
    }
    panel.append(stats);
    if(positive(plan.weight?.density_kg_m3)){
      const d=density(),basis=el("p","part-hint"),range=current()?.density_range_kg_m3;
      basis.append((d.from==="maker"?c.density:d.from==="typed"?c.own:c.assumed)+" ",ltr(plan.weight.density_kg_m3+" kg/m³"));
      if(d.from==="maker"&&current()?.verification!=="page")basis.append(" · "+c.unconfirmed);
      if(d.from==="assumed"&&Array.isArray(range)&&range.length===2)basis.append(" · "+c.range+" ",ltr(range.join("–")));
      panel.append(basis);
    }
    if(plan.hardware?.length){
      const list=el("ul","joinery-hardware");
      for(const h of plan.hardware){const item=el("li"),sku=/^dowel-/.test(h.sku)?null:ltr(h.sku,"joinery-sku");item.append(el("span","",isolate(c.hw[h.sku]||h.label)));if(sku)item.append(sku);item.append(ltr("× "+h.quantity,"joinery-count"));list.append(item);}
      panel.append(list);
    }
    if(plan.system==="unspecified")panel.append(el("p","part-hint",c.none));
    const warnings=grouped(plan).filter(g=>plan.system!=="unspecified"||!g.general);
    if(warnings.length){
      const box=el("div","joinery-warnings");box.append(el("h4","",c.warnings),warningList(warnings.slice(0,3)));
      if(warnings.length>3){const fold=el("details","joinery-more"),sum=el("summary","",c.more+" ("+(warnings.length-3)+")");sum.dataset.keep="more";fold.open=moreOpen;fold.append(sum,warningList(warnings.slice(3)));box.append(fold);}
      panel.append(box);
    }
    const weights=new Map((plan.weight?.parts||[]).map(p=>[p.part,p.kg])),counts=new Map();
    for(const b of plan.bores||[])counts.set(b.part,(counts.get(b.part)||0)+1);
    const list=el("ul","joinery-parts"),limit=showAll||spec.parts.findIndex(p=>p.id===openPart)>=10?Infinity:10;
    panel.append(el("h4","",c.parts+" ("+spec.parts.length+")"),list);
    for(const part of spec.parts.slice(0,limit)){
      const row=el("li"),open=part.id===openPart,{shape}=views(part,plan),holes=counts.get(part.id)||0,button=action("",()=>choose(open?null:part.id),"part-row"),id=ltr(part.id,"part-name");
      const word=holes===0?c.hole[0]:holes===1?c.hole[1]:holes===2?(lang()==="ar"?c.hole[2]:"2 "+c.hole[2]):holes+" "+(lang()==="ar"&&holes>10?c.hole[1]:c.hole[3]);
      button.dataset.keep="part:"+part.id;button.setAttribute("aria-expanded",String(open));
      const mass=weights.get(part.id);
      button.append(id,ltr([shape.u1-shape.u0,shape.v1-shape.v0,part.thickness].map(n).join(" × "),"part-size"),el("span","part-holes",word));
      if(Number.isFinite(mass)){const kgs=el("span","part-kg");kgs.append(ltr(mass.toFixed(mass<10?2:1))," "+c.kg);button.append(kgs);}
      row.append(button);if(open)row.append(detail(part,plan));list.append(row);
    }
    if(spec.parts.length>limit)panel.append(action(c.all,()=>{showAll=true;render();},"secondary"));
    restore(focus);
  }
  function restore(key){if(key)[...panel.querySelectorAll("[data-keep]")].find(node=>node.dataset.keep===key)?.focus({preventScroll:true});}
  function choose(id){openPart=id;openBore=null;orbit?.select(id);render();}
  function show(next,failure){
    sync();spec=next;failed=!!failure;
    if(openPart&&spec&&!spec.parts.some(p=>p.id===openPart)){openPart=null;openBore=null;orbit?.select(null);}
    const mark=JSON.stringify([lang(),failed,byId("joint").value,byId("material").value,spec?.parts,spec?.joinery]);
    if(mark===signature)return;
    signature=mark;render();
  }
  function mount(){
    const settings=document.querySelector("#modelPanel .settings"),fields=settings?.querySelector(".fields");if(!settings)return;
    fields.append(picker);settings.after(panel);
    const refresh=()=>{maker.dataset.key="";sync();signature="";render();};
    document.addEventListener("designer-language-change",refresh);window.addEventListener("designer-language-change",refresh);
    render();queueRender();
    fetch("./turkish-boards.json").then(r=>r.ok?r.json():null).then(data=>{boards=readBoards(data);sync();if(boards.length)queueRender();}).catch(()=>{});
  }
  queueMicrotask(mount);
  return Object.freeze({board,show});
})();
