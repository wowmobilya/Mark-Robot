// Dimensional layout, in millimetres unless explicitly marked. Count outputs are integers.
const langs=text=>text.split('|');
const input=(key,label,unit,value)=>[key,langs(label),unit,value];
const mm=(key,label,value)=>input(key,label,'mm',value);
const count=(key,label,value)=>input(key,label,'pcs',value);
const width=mm('width','العرض الخارجي|Outside width|Dış genişlik|Largeur extérieure|Наружная ширина',2000);
const depth=mm('depth','العمق الخارجي|Outside depth|Dış derinlik|Profondeur extérieure|Наружная глубина',850);
const span=mm('span','الفتحة الصافية|Clear opening|Net açıklık|Ouverture libre|Чистый проём',1600);
const length=mm('length','الطول|Length|Uzunluk|Longueur|Длина',1000);
const kerf=mm('kerf','عرض الشق|Saw kerf|Testere kesim payı|Trait de scie|Ширина пропила',3);
const margin=mm('margin','هامش كل طرف|Margin at each end|Her uçtaki pay|Marge à chaque bout|Отступ с каждого края',35);
const parts=count('parts','عدد القطع|Number of parts|Parça sayısı|Nombre de pièces|Количество деталей',5);
const positive=(...v)=>v.every(n=>Number.isFinite(n)&&n>0);
const pcs=n=>Number.isSafeInteger(n)&&n>0;
const fit=(stock,piece,saw)=>Math.floor((stock+saw)/(piece+saw));
function tool(id,title,inputs,unit,solve){
  return {id:'frame-'+id,title:langs(title),inputs,unit,calculate(v){
    if(inputs.some(([k,,unit])=>!Number.isFinite(v?.[k])||v[k]<0||(unit==='pcs'&&!pcs(v[k]))))return NaN;
    const result=solve(v);return Number.isFinite(result)&&result>=0?result:NaN;
  }};
}
export const frameTools=[
  tool('rail','طول العارضة بين قائمين|Rail between posts|Dikmeler arası kayıt|Traverse entre montants|Перекладина между стойками',[width,mm('post','عرض القائم الواحد|Width of one post|Bir dikmenin eni|Largeur d’un montant|Ширина одной стойки',45)],'mm',
    ({width,post})=>positive(post,width-2*post)?width-2*post:NaN),
  tool('tenon-blank','طول قطعة بلسانين|Rail blank with two tenons|Çift zıvanalı kayıt boyu|Débit avec deux tenons|Длина заготовки с двумя шипами',[span,mm('tenon','طول اللسان الواحد|Length of each tenon|Her zıvananın boyu|Longueur de chaque tenon|Длина каждого шипа',20)],'mm',
    ({span,tenon})=>positive(span,tenon)?span+2*tenon:NaN),
  tool('grooved-panel','عرض لوح داخل مجريين|Panel width in opposite grooves|Karşılıklı kanallarda panel eni|Largeur du panneau rainuré|Ширина панели в двух пазах',[span,mm('groove','عمق المجرى|Groove depth|Kanal derinliği|Profondeur de rainure|Глубина паза',12),mm('play','الخلوص داخل كل مجرى|Clearance in each groove|Her kanalda boşluk|Jeu dans chaque rainure|Зазор в каждом пазу',2)],'mm',
    ({span,groove,play})=>positive(span,groove-play)?span+2*(groove-play):NaN),
  tool('slat-gap','فراغ الشرائح مع هامشين متساويين|Slat gap including both end gaps|Uç boşlukları dahil çıta aralığı|Espacement des lattes et aux rives|Зазор между рейками и по краям',[span,count('slats','عدد الشرائح|Number of slats|Çıta sayısı|Nombre de lattes|Количество реек',9),mm('slat','عرض الشريحة|Slat width|Çıta eni|Largeur de latte|Ширина рейки',80)],'mm',
    ({span,slats,slat})=>positive(slat,span-slats*slat)?(span-slats*slat)/(slats+1):NaN),
  tool('dowel-pitch','خطوة مراكز ثقوب الأوتاد|Dowel centre pitch|Kavela merkez aralığı|Entraxe des tourillons|Шаг центров отверстий под шканты',[length,margin,count('holes','عدد المراكز|Number of centres|Merkez sayısı|Nombre de centres|Количество центров',5)],'mm',
    ({length,margin,holes})=>holes>1&&positive(length-2*margin)?(length-2*margin)/(holes-1):NaN),
  tool('dowel-bore','عمق الثقب لكل نصف وتد|Symmetrical dowel bore depth|Simetrik kavela delik derinliği|Perçage symétrique du tourillon|Глубина симметричного сверления',[mm('dowel','طول الوتد|Dowel length|Kavela boyu|Longueur du tourillon|Длина шканта',40),mm('end','فراغ خلف كل طرف|Relief behind each end|Her uçta dip boşluğu|Jeu au fond de chaque trou|Зазор за каждым концом',2)],'mm',
    ({dowel,end})=>positive(dowel)?dowel/2+end:NaN),
  tool('diagonal','قطر فحص تربيع الإطار|Frame squaring diagonal|Kasa gönye köşegeni|Diagonale de contrôle du cadre|Диагональ для проверки прямоугольности',[width,depth],'mm',
    ({width,depth})=>positive(width,depth)?Math.hypot(width,depth):NaN),
  tool('splay','ميل مسند الظهر عن العمودي|Backrest rake from vertical|Sırtın düşeyden eğimi|Inclinaison du dossier par rapport à la verticale|Наклон спинки от вертикали',[mm('rise','الارتفاع الرأسي|Vertical rise|Düşey yükseklik|Hauteur verticale|Высота по вертикали',440),mm('setback','تراجع الرأس أفقيًا|Horizontal top setback|Üst yatay ofset|Recul horizontal en tête|Горизонтальное смещение верхушки',85)],'°',
    ({rise,setback})=>positive(rise)?Math.atan2(setback,rise)*180/Math.PI:NaN),
  tool('arc-radius','نصف قطر قالب من الوتر والسهم|Former radius from chord and rise|Kiriş ve oktan kalıp yarıçapı|Rayon du gabarit par corde et flèche|Радиус шаблона по хорде и стреле',[mm('chord','الوتر|Chord|Kiriş|Corde|Хорда',1200),mm('rise','سهم القوس الصغير|Minor arc rise|Küçük yay yüksekliği|Flèche du petit arc|Стрела малой дуги',180)],'mm',
    ({chord,rise})=>positive(chord,rise)&&rise<=chord/2?chord**2/(8*rise)+rise/2:NaN),
  tool('arc-length','طول شريط على خط القوس|Strip length along the arc|Yay üzerinde şerit boyu|Longueur du ruban sur l’arc|Длина ленты по дуге',[mm('radius','نصف قطر خط القياس|Radius at measurement line|Ölçü çizgisi yarıçapı|Rayon sur la ligne de mesure|Радиус линии измерения',800),input('angle','زاوية القوس|Central angle|Merkez açısı|Angle au centre|Центральный угол','°',110)],'mm',
    ({radius,angle})=>positive(radius,angle)&&angle<=360?radius*angle*Math.PI/180:NaN),
  tool('polygon-miter','ضبط منشار إطار منتظم من القص القائم|Regular frame mitre off square|Düz kesime göre çokgen gönye açısı|Onglet de cadre régulier par rapport à la coupe droite|Угол пилы для правильного многоугольника',[count('sides','عدد أضلاع الإطار|Number of frame sides|Kasa kenar sayısı|Nombre de côtés|Число сторон',6)],'°',
    ({sides})=>sides>=3?180/sides:NaN),
  tool('taper','زاوية قص رجل متماثلة التضييق|Angle of a symmetric leg taper|Simetrik ayakta konik kesim açısı|Angle du pied à défilement symétrique|Угол симметричного сужения ножки',[length,mm('top','عرض الرأس|Top width|Üst genişlik|Largeur en tête|Ширина верха',65),mm('foot','عرض القدم|Foot width|Alt genişlik|Largeur au pied|Ширина низа',35)],'°',
    ({length,top,foot})=>positive(length,foot)&&top>=foot?Math.atan((top-foot)/(2*length))*180/Math.PI:NaN),
  tool('rail-yield','عدد العوارض من لوح طولي|Rails per stock length|Bir boydan çıkan kayıt|Traverses par longueur brute|Выход перекладин из одной заготовки',[mm('stock','الطول الصافي بعد التشذيب|Usable length after trimming|Düzeltme sonrası net boy|Longueur après dressage|Длина после торцовки',3000),mm('piece','طول العارضة|Rail length|Kayıt boyu|Longueur de traverse|Длина перекладины',580),kerf],'pcs',
    ({stock,piece,kerf})=>positive(stock,piece)&&stock>=piece?fit(stock,piece,kerf):NaN),
  tool('sheet-grid','ألواح مستطيلة من صفيحة بتدوير موحّد|Panels per sheet in a uniform grid|Tek yönde levha panel verimi|Panneaux par feuille en grille uniforme|Раскрой листа единой сеткой',[width,depth,mm('a','طول القطعة|Panel length|Panel boyu|Longueur du panneau|Длина детали',360),mm('b','عرض القطعة|Panel width|Panel eni|Largeur du panneau|Ширина детали',220),kerf],'pcs',
    ({width,depth,a,b,kerf})=>positive(width,depth,a,b)?Math.max(fit(width,a,kerf)*fit(depth,b,kerf),fit(width,b,kerf)*fit(depth,a,kerf))||NaN:NaN),
  tool('linear-use','نسبة الخشب في القطع الصافية|Net part yield from stock|Net parça ahşap verimi|Rendement net des pièces|Доля древесины в готовых деталях',[mm('stock','طول الخام|Stock length|Ham boy|Longueur brute|Длина заготовки',3000),parts,mm('piece','طول القطعة|Part length|Parça boyu|Longueur unitaire|Длина детали',520),kerf],'%',
    ({stock,parts,piece,kerf})=>positive(stock,piece)&&parts*piece+(parts-1)*kerf<=stock?100*parts*piece/stock:NaN),
  tool('lamination','طبقات التلصيق قبل التسوية|Lamination layers before surfacing|Rende öncesi laminasyon katları|Plis de collage avant rabotage|Слои склейки до строгания',[mm('final','السمك النهائي|Finished thickness|Son kalınlık|Épaisseur finie|Чистовая толщина',45),mm('loss','إجمالي سماح التسوية|Total planing allowance|Toplam rende payı|Surépaisseur totale de rabotage|Общий припуск на строгание',3),mm('layer','سمك الطبقة|Lamina thickness|Katman kalınlığı|Épaisseur du pli|Толщина ламели',4)],'pcs',
    ({final,loss,layer})=>positive(final,layer)?Math.ceil((final+loss)/layer):NaN),
  tool('edge-band','شريط لأربعة أضلاع لكل لوح|Edging for four sides per panel|Panel başına dört kenar bandı|Chant sur quatre côtés par panneau|Кромка для четырёх сторон панели',[width,depth,parts,mm('trim','زيادة كل نهاية للشريط|Trim allowance per strip end|Şerit ucunda kesme payı|Marge à chaque bout du chant|Припуск на каждом конце полосы',8)],'m',
    ({width,depth,parts,trim})=>positive(width,depth)?parts*(2*(width+depth)+8*trim)/1000:NaN),
  tool('timber-volume','حجم قطع الخشب المتطابقة|Volume of identical timber blanks|Özdeş ahşap parçaların hacmi|Volume des débits identiques|Объём одинаковых деревянных заготовок',[length,mm('face','عرض المقطع|Section width|Kesit eni|Largeur de section|Ширина сечения',70),mm('thick','سمك المقطع|Section thickness|Kesit kalınlığı|Épaisseur de section|Толщина сечения',35),parts],'m³',
    ({length,face,thick,parts})=>positive(length,face,thick)?length*face*thick*parts/1e9:NaN)
];
