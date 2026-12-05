// Workshop cutting dimensions are millimetres unless an input states otherwise.
// These are geometric layouts or measured-swatch estimates, before unlisted waste.
// Box-cushion components and repeat directions follow the published Sailrite guides:
// https://www.sailrite.com/how-to-match-fabric-pattern
// https://www.sailrite.com/box-cushion-seamed-corners
const amount=(key,labels,unit,value)=>[key,labels,unit,value];
const mm=(key,labels,value)=>amount(key,labels,'mm',value);
const pcs=(key,labels,value)=>amount(key,labels,'pcs',value);
const roll=mm('roll',['عرض الرول الصافي','Usable roll width','Kullanılabilir top eni','Largeur utile du rouleau','Полезная ширина рулона'],1400);
const cutWidth=mm('cutWidth',['عرض القطعة شامل البدلات','Cut width incl. allowances','Paylar dahil kesim eni','Largeur de coupe avec marges','Ширина кроя с припусками'],620);
const cutLength=mm('cutLength',['طول القطعة شامل البدلات','Cut length incl. allowances','Paylar dahil kesim boyu','Longueur de coupe avec marges','Длина кроя с припусками'],710);
const quantity=pcs('quantity',['عدد القطع','Number of pieces','Parça adedi','Nombre de pièces','Количество деталей'],6);
const seam=mm('seam',['بدل الخياطة لكل حافة','Seam allowance per edge','Kenar başına dikiş payı','Marge de couture par bord','Припуск на один край'],12);
const width=mm('width',['العرض النهائي على خط الخياطة','Finished width at seam','Dikiş hattında bitmiş en','Largeur finie à la couture','Ширина по линии шва'],600);
const depth=mm('depth',['العمق النهائي على خط الخياطة','Finished depth at seam','Dikiş hattında bitmiş derinlik','Profondeur finie à la couture','Глубина по линии шва'],650);
const height=mm('height',['السماكة النهائية عند الحافة','Finished edge thickness','Bitmiş kenar kalınlığı','Épaisseur finie au bord','Готовая толщина у края'],140);
const repeatX=mm('repeatX',['تكرار النقشة عبر عرض الرول','Pattern repeat across roll','En yönünde desen tekrarı','Raccord en largeur','Горизонтальный раппорт'],80);
const repeatY=mm('repeatY',['تكرار النقشة بطول الرول','Pattern repeat along roll','Boy yönünde desen tekrarı','Raccord en longueur','Вертикальный раппорт'],180);
const end=mm('end',['بدل كل طرف','Allowance at each end','Her uç için pay','Marge à chaque extrémité','Припуск с каждого конца'],20);
const target=amount('target',['الطول المطلوب','Required length','Gerekli uzunluk','Longueur requise','Требуемая длина'],'m',4);
const overlap=mm('overlap',['التراكب النهائي','Finished overlap','Bitmiş bindirme','Recouvrement fini','Готовый нахлёст'],100);
const hem=mm('hem',['عرض القماش المستهلك في الثنية','Fabric taken up by hem','Kıvırma için kullanılan pay','Largeur consommée par l’ourlet','Расход ткани на подгиб'],25);
const pitch=mm('pitch',['طول الغرزة المضبوط','Set stitch length','Ayarlanan dikiş boyu','Longueur de point réglée','Установленная длина стежка'],4);

function tool(id,title,inputs,unit,formula){
  return {id,title,inputs,unit,calculate(values){
    for(const [key,,measure] of inputs){
      const n=values?.[key];
      if(!Number.isFinite(n)||n<=0||(measure==='pcs'&&!Number.isSafeInteger(n)))return NaN;
    }
    const result=formula(values);
    return Number.isFinite(result)&&result>=0?result:NaN;
  }};
}
export const textileTools=[
  tool('textile-nap-roll-length',['طول الرول للقطع باتجاه وبر واحد','Roll length for one-way nap','Tek hav yönünde top uzunluğu','Métrage dans le sens du poil','Длина рулона при одном направлении ворса'],[roll,cutWidth,cutLength,quantity],'m',
    v=>Math.ceil(v.quantity/Math.floor(v.roll/v.cutWidth))*v.cutLength/1000),

  tool('textile-repeat-row-loss',['زيادة الطول لمطابقة نقشة الصفوف','Extra length for matching rows','Sıra desen eşleştirme ilavesi','Surplus pour raccorder les rangées','Дополнительная длина на совмещение рядов'],
    [cutLength,repeatY,pcs('rows',['صفوف القص باتجاه واحد','Same-direction cutting rows','Aynı yönde kesim sıraları','Rangées dans le même sens','Ряды кроя в одном направлении'],4)],'mm',
    v=>(v.rows-1)*(Math.ceil(v.cutLength/v.repeatY)*v.repeatY-v.cutLength)),

  tool('textile-repeat-columns',['عدد القطع المتطابقة عرضيًا من بداية نقشة','Matching panels across roll from a motif start','Desen başlangıcından ene sığan eş parçalar','Pièces raccordées en largeur depuis le motif','Детали по ширине от начала раппорта'],[roll,cutWidth,repeatX],'pcs',
    v=>v.cutWidth>v.roll?NaN:1+Math.floor((v.roll-v.cutWidth)/(Math.ceil(v.cutWidth/v.repeatX)*v.repeatX))),

  tool('textile-center-motif',['قص الزائد لتوسيط الزخرفة على قطعة','Leading trim to centre a motif','Motifi ortalamak için kenar kırpması','Chute initiale pour centrer le motif','Обрезка края для центровки узора'],
    [roll,cutWidth,repeatX,mm('first',['من حافة الرول إلى مركز زخرفة مرجعية','Roll edge to a reference motif centre','Top kenarından referans motif merkezine','Du bord au centre du motif repère','От края до центра опорного мотива'],125)],'mm',
    v=>{const trim=((v.first-v.cutWidth/2)%v.repeatX+v.repeatX)%v.repeatX;return v.first>v.roll||trim+v.cutWidth>v.roll?NaN:trim;}),

  tool('textile-shrink-cut-length',['طول القص قبل الانكماش من عينة مغسولة','Cut length before shrinkage from a washed sample','Yıkanmış numuneye göre çekme öncesi boy','Longueur avant retrait mesuré sur échantillon','Длина до усадки по стираному образцу'],
    [cutLength,mm('before',['العينة قبل الغسل','Sample before washing','Yıkama öncesi numune','Échantillon avant lavage','Образец до стирки'],200),mm('after',['العينة بعد الغسل بنفس الاتجاه','Sample after washing in same direction','Yıkamadan sonra aynı yöndeki boy','Après lavage dans le même sens','После стирки в том же направлении'],194)],'mm',
    v=>v.after>v.before?NaN:v.cutLength*v.before/v.after),

  tool('textile-box-cover-area',['مساحة قص غطاء صندوقي من ست قطع','Cut area of a six-panel box cover','Altı parçalı minder kılıfının kesim alanı','Surface de coupe d’une housse à six pièces','Площадь кроя чехла из шести деталей'],[width,depth,height,seam],'m²',
    v=>{const [w,d,h]=[v.width,v.depth,v.height].map(x=>x+2*v.seam);return 2*(w*d+w*h+d*h)/1e6;}),

  tool('textile-envelope-overlap',['طول كل نصف خلفي لغطاء ظرفي متماثل','Length of each equal envelope back panel','Zarf kılıfın eşit arka parçalarının boyu','Longueur de chaque demi-dos de housse portefeuille','Длина каждой равной детали чехла с нахлёстом'],
    [depth,overlap,seam,hem],'mm',v=>v.overlap>=v.depth?NaN:(v.depth+v.overlap)/2+v.seam+v.hem),

  tool('textile-bolster-wrap',['عرض قص غلاف وسادة أسطوانية رفيع القماش','Thin-fabric bolster wrap cut width','İnce kumaş silindir minder sarım eni','Largeur de l’enveloppe de traversin en tissu fin','Ширина тонкого чехла для валика'],
    [mm('diameter',['قطر الوسادة النهائي','Finished bolster diameter','Bitmiş silindir minder çapı','Diamètre fini du traversin','Готовый диаметр валика'],200),seam],'mm',
    v=>Math.PI*v.diameter+2*v.seam),

  tool('textile-rounded-welt',['طول حبل البايبينغ لحواف مستديرة','Cord for rounded rectangular edges','Yuvarlak köşeli kenarlar için fitil kordonu','Cordon pour bords rectangulaires arrondis','Длина канта для скруглённых прямоугольников'],
    [width,depth,mm('radius',['نصف قطر الزاوية عند خط الخياطة','Corner radius at seam','Dikiş hattında köşe yarıçapı','Rayon d’angle à la couture','Радиус угла по линии шва'],60),pcs('loops',['عدد الحواف المغلقة','Number of closed edges','Kapalı çevre adedi','Nombre de tours fermés','Количество замкнутых контуров'],2),mm('tail',['زيادة لوصلة كل حافة','Joining tail per edge','Her çevre için ek payı','Réserve de jonction par tour','Запас на стык каждого контура'],35)],'m',
    v=>2*v.radius>Math.min(v.width,v.depth)?NaN:v.loops*(2*(v.width+v.depth)-8*v.radius+2*Math.PI*v.radius+v.tail)/1000),

  tool('textile-welt-strip-width',['عرض شريط البايبينغ من قياس لفّة فعلية','Welt strip width from a physical wrap test','Fiziksel sarım ölçüsünden fitil şerit eni','Largeur du passepoil par essai d’enroulement','Ширина полосы канта по пробной обтяжке'],
    [mm('wrap',['عرض القماش بين خطّي الخياطة بعد لف الحبل','Fabric between seam marks wrapped around cord','Kordon etrafındaki iki dikiş işareti arası','Tissu entre repères après enroulement du cordon','Ткань между метками шва после обтяжки шнура'],21),seam],'mm',
    v=>v.wrap+2*v.seam),

  tool('textile-spliced-strips',['عدد الأشرطة لتجميع طول متصل','Strips to join for a continuous length','Kesintisiz boy için birleştirilecek şerit sayısı','Nombre de bandes à assembler en continu','Число полос для составной ленты'],
    [target,mm('strip',['طول الشريط قبل الوصل','Strip length before joining','Birleştirme öncesi şerit boyu','Longueur avant assemblage','Длина полосы до стыковки'],1370),mm('loss',['الطول المفقود عند كل وصلة','Length lost per join','Ek başına boy kaybı','Perte par raccord','Потеря длины на один стык'],24)],'pcs',
    v=>v.loss>=v.strip?NaN:Math.max(1,Math.ceil((1000*v.target-v.loss)/(v.strip-v.loss)))),

  tool('textile-zip-chain',['متر سحّاب متصل لدفعة أغطية','Continuous zipper chain for a batch','Kılıf partisi için metre fermuar','Métrage de fermeture pour une série','Длина рулонной молнии на партию'],
    [mm('opening',['فتحة السحّاب الصافية','Clear zipper opening','Net fermuar açıklığı','Ouverture utile du zip','Полезная длина застёжки'],500),end,quantity],'m',
    v=>v.quantity*(v.opening+2*v.end)/1000),

  tool('textile-zip-tabs',['طول كل لسان قماشي بجانب سحّاب متمركز','Cut length of each centred zipper end tab','Ortalanmış fermuar uç parçasının kesim boyu','Longueur des pattes d’un zip centré','Длина каждой концевой вставки у молнии по центру'],
    [width,mm('chain',['طول جزء السحّاب بين خطّي الوصل','Zipper section between join seams','Birleştirme dikişleri arası fermuar boyu','Partie zippée entre coutures','Длина молнии между швами соединения'],480),seam],'mm',
    v=>v.chain>=v.width?NaN:(v.width-v.chain)/2+2*v.seam),

  tool('textile-stitch-count',['عدد الغرز لمسار مفتوح بعدة خطوط','Stitches along repeated open seam lines','Birden çok açık dikiş hattındaki ilmekler','Points sur plusieurs lignes ouvertes','Число стежков на повторных открытых швах'],
    [mm('line',['طول خط الخياطة','Seam line length','Dikiş hattı boyu','Longueur d’une ligne','Длина одного шва'],625),pitch,pcs('passes',['عدد خطوط الخياطة المتساوية','Equal-length seam lines','Eşit boylu dikiş hattı adedi','Nombre de lignes égales','Число равных швов'],2)],'pcs',
    v=>Math.ceil(v.line/v.pitch)*v.passes),

  tool('textile-thread-swatch',['استهلاك الخيطين من عينة خياطة','Top and bobbin thread from a sewn sample','Dikiş numunesinden üst ve masura ipliği','Fil supérieur et de canette selon un essai','Расход верхней и нижней нитей по образцу'],
    [target,mm('sample',['طول خياطة العينة','Length of sample seam','Numune dikiş boyu','Longueur de la couture d’essai','Длина пробного шва'],100),mm('upper',['الخيط العلوي المستهلك في العينة','Top thread used in sample','Numunede harcanan üst iplik','Fil supérieur utilisé sur l’essai','Верхняя нить в образце'],135),mm('lower',['خيط المكوك المستهلك في العينة','Bobbin thread used in sample','Numunede harcanan masura ipliği','Fil de canette utilisé sur l’essai','Нижняя нить в образце'],133)],'m',
    v=>v.target*(v.upper+v.lower)/v.sample),

  tool('textile-seat-cushion-width',['عرض كل وسادة بين الذراعين مع الفواصل','Equal cushion width between arms with gaps','Kolçaklar arasında aralıklı eş minder eni','Largeur égale des coussins entre accoudoirs','Ширина одинаковых подушек между подлокотниками'],
    [mm('bay',['الفتحة الصافية بين الذراعين','Clear span between arms','Kolçaklar arası net açıklık','Largeur libre entre accoudoirs','Расстояние между подлокотниками'],1860),pcs('count',['عدد الوسائد المتجاورة','Adjacent cushions','Yan yana minder adedi','Nombre de coussins côte à côte','Подушки в одном ряду'],3),mm('gap',['الفاصل بين وسادتين','Gap between cushions','İki minder arası boşluk','Jeu entre deux coussins','Зазор между подушками'],8),mm('side',['الفاصل عند كل ذراع','Gap at each arm','Her kolçakta boşluk','Jeu à chaque accoudoir','Зазор у каждого подлокотника'],10)],'mm',
    v=>{const usable=v.bay-2*v.side-(v.count-1)*v.gap;return usable>0?usable/v.count:NaN;}),

  tool('textile-diamond-tufts',['عدد أزرار الشبكة المعينية بصفوف متناوبة','Buttons for alternating diamond tuft rows','Dönüşümlü baklava kapitone sıralarında düğme adedi','Boutons de capitonnage en rangées alternées','Число пуговиц в шахматных рядах стяжки'],
    [pcs('full',['أزرار الصف الأول والأطول','Buttons in first, longer row','İlk uzun sıradaki düğme adedi','Boutons de la première rangée longue','Пуговицы в первом длинном ряду'],6),pcs('rows',['عدد الصفوف المتناوبة','Alternating rows','Dönüşümlü sıra adedi','Rangées alternées','Количество чередующихся рядов'],5)],'pcs',
    v=>v.full<2&&v.rows>1?NaN:Math.ceil(v.rows/2)*v.full+Math.floor(v.rows/2)*(v.full-1)),

  tool('textile-wedge-gusset',['طول الحافة المائلة لجنب وسادة إسفينية','Sloped seam of a wedge cushion side','Kama minder yanının eğimli dikiş boyu','Couture inclinée du côté d’un coussin en coin','Длина наклонного шва боковины клиновидной подушки'],
    [depth,mm('front',['السماكة الأمامية على خط الخياطة','Front thickness at seam','Dikişte ön kalınlık','Épaisseur avant à la couture','Толщина спереди по шву'],90),mm('back',['السماكة الخلفية على خط الخياطة','Rear thickness at seam','Dikişte arka kalınlık','Épaisseur arrière à la couture','Толщина сзади по шву'],150)],'mm',
    v=>Math.hypot(v.depth,v.back-v.front))
];
