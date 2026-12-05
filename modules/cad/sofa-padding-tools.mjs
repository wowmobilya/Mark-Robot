const label=s=>s.split('|');
const field=(id,title,unit,value)=>[id,label(title),unit,value];
const a=field('a','الطول|Length|Uzunluk|Longueur|Длина','mm',600);
const b=field('b','العرض|Width|Genişlik|Largeur|Ширина','mm',500);
const h=field('h','السماكة|Thickness|Kalınlık|Épaisseur|Толщина','mm',100);
const h2=field('h2','السماكة الثانية|Second thickness|İkinci kalınlık|Seconde épaisseur|Вторая толщина','mm',60);
const d=field('d','الكثافة|Density|Yoğunluk|Densité|Плотность','kg/m³',35);
const d2=field('d2','الكثافة الثانية|Second density|İkinci yoğunluk|Seconde densité|Вторая плотность','kg/m³',25);
const n=field('n','عدد الوحدات|Unit count|Adet|Quantité|Количество','pcs',6);
const roll=field('roll','طول اللفة|Roll length|Rulo boyu|Longueur du rouleau|Длина рулона','mm',20000);
const g=field('g','وزن المتر المربع|Area weight|Gramaj|Grammage|Поверхностная плотность','g/m²',200);
const strap=field('s','عرض الشريط|Strap width|Şerit eni|Largeur de sangle|Ширина ленты','mm',50);
const gap=field('gap','الفراغ بين شريطين|Gap between straps|Şerit aralığı|Écart entre sangles|Зазор между лентами','mm',40);
const stretch=field('stretch','الاستطالة المقاسة|Measured elongation|Ölçülen uzama|Allongement mesuré|Измеренное удлинение','%',8);
const tail=field('tail','طرف التثبيت الواحد|Fixing tail at each end|Uç sabitleme payı|Retour de fixation par bout|Припуск на каждый конец','mm',40);
const strips=(span,s,gap)=>Math.floor((span+gap)/(s+gap));
function gridLength(v){
  const across=strips(v.a,v.s,v.gap),along=strips(v.b,v.s,v.gap);
  if(across<1||along<1)return NaN;
  const cut=span=>span/(1+v.stretch/100)+2*v.tail;
  return (across*cut(v.b)+along*cut(v.a))/1000;
}
const tool=(id,title,inputs,unit,solve)=>({id:'padding-'+id,title:label(title),inputs,unit,calculate(v){
  if(inputs.some(([k,,u])=>!Number.isFinite(v?.[k])||v[k]<0||(!v[k]&&!['stretch','tail','gap'].includes(k))||(u==='pcs'&&!Number.isSafeInteger(v[k]))))return NaN;
  const value=solve(v);return Number.isFinite(value)&&value>=0?value:NaN;
}});
export const paddingTools=[
 tool('block','حجم الإسفنج المستطيل|Block foam volume|Blok sünger hacmi|Volume du bloc de mousse|Объём блока поролона',[a,b,h],'L',v=>v.a*v.b*v.h/1e6),
 tool('wedge','حجم إسفنج إسفيني|Foam wedge volume|Kama sünger hacmi|Volume de mousse en coin|Объём клиновидной подушки',[a,b,h,h2],'L',v=>v.a*v.b*(v.h+v.h2)/2e6),
 tool('oval','حجم وسادة بيضاوية|Oval cushion volume|Oval minder hacmi|Volume du coussin ovale|Объём овальной подушки',[a,b,h],'L',v=>Math.PI*v.a*v.b*v.h/4e6),
 tool('mass','وزن قلب الإسفنج|Foam core mass|Sünger kütlesi|Masse du noyau en mousse|Масса поролоновой основы',[a,b,h,d],'kg',v=>v.a*v.b*v.h*v.d/1e9),
 tool('stack','سماكة طبقتين قبل الضغط|Uncompressed two-layer thickness|İki katın serbest kalınlığı|Épaisseur libre de deux couches|Толщина двух слоёв до сжатия',[h,h2],'mm',v=>v.h+v.h2),
 tool('compression','نسبة انضغاط العينة|Measured sample compression|Numune sıkışma oranı|Compression mesurée|Измеренное сжатие',[h,field('loaded','السماكة تحت الحمل|Loaded thickness|Yük altında kalınlık|Épaisseur sous charge|Толщина под нагрузкой','mm',70)],'%',v=>v.loaded<=v.h?100*(1-v.loaded/v.h):NaN),
 tool('density','كثافة الطبقتين لنفس المساحة|Two-layer density, equal area|Eş alanlı iki katın yoğunluğu|Densité de deux couches de même surface|Плотность двух слоёв равной площади',[h,h2,d,d2],'kg/m³',v=>(v.h*v.d+v.h2*v.d2)/(v.h+v.h2)),
 tool('roll','عدد أطوال من اللفة دون فاقد|Full cuts per roll, no waste|Fire hariç rulo kesim adedi|Coupes entières par rouleau hors perte|Целые отрезы из рулона без потерь',[roll,a],'pcs',v=>Math.floor(v.roll/v.a)),
 tool('sheets','ألواح الإسفنج للدفعة|Foam sheets for batch|Parti için sünger levha|Plaques pour le lot|Листы для партии',[n,field('yield','قطع صالحة من اللوح|Usable pieces per sheet|Levha başına sağlam parça|Pièces utiles par plaque|Годные детали с листа','pcs',4)],'pcs',v=>Math.ceil(v.n/v.yield)),
 tool('batting','وزن وشاح الحشوة المسطح|Flat batting mass|Düz elyaf ağırlığı|Masse de la ouate à plat|Масса настила ватина',[a,b,g],'g',v=>v.a*v.b*v.g/1e6),
 tool('wrap','مساحة لف الحشوة حول الأوجه الأربعة|Four-face batting wrap area|Dört yüz elyaf sarım alanı|Surface de ouate pour quatre faces|Площадь обёртки четырёх граней',[a,b,h],'m²',v=>2*(v.a+v.h)*v.b/1e6),
 tool('strips','أشرطة في الفتحة الصافية|Straps in clear opening|Net açıklıkta şerit sayısı|Sangles dans la baie utile|Ленты в чистом проёме',[b,strap,gap],'pcs',v=>strips(v.b,v.s,v.gap)),
 tool('webcut','طول قص الشريط المشدود|Relaxed strap cut length|Gerdirilecek şerit kesimi|Longueur de coupe de sangle au repos|Длина ленты до натяжения',[a,stretch,tail],'mm',v=>v.a/(1+v.stretch/100)+2*v.tail),
 tool('grid','إجمالي أشرطة الشبكة المتعامدة|Cross-webbing cut total|Çapraz kolon toplamı|Longueur de sangles croisées|Общий метраж сетки лент',[a,b,strap,gap,stretch,tail],'m',gridLength),
 tool('clips','عدد مشابك النوابض|Spring clip count|Yay klipsi adedi|Nombre de clips de ressort|Число креплений пружин',[n,field('ends','مشابك لكل نابض|Clips per spring|Yay başına klips|Clips par ressort|Креплений на пружину','pcs',2)],'pcs',v=>v.n*v.ends),
 tool('shipping','حجم الشحن بالأبعاد المغلفة|Packed shipping volume|Paketli sevkiyat hacmi|Volume du colis emballé|Объём упакованного груза',[a,b,h],'m³',v=>v.a*v.b*v.h/1e9),
 tool('cycle','وقت إنتاج الدفعة المتتابع|Sequential batch time|Ardışık parti süresi|Durée séquentielle du lot|Время последовательной обработки партии',[n,field('minutes','زمن الوحدة المقاس|Measured cycle time|Ölçülen çevrim süresi|Temps unitaire mesuré|Измеренное время на единицу','min',18)],'min',v=>v.n*v.minutes),
 tool('scrap','فاقد وزن الإسفنج بعد القص|Foam cutting mass loss|Kesim sonrası sünger firesi|Perte de masse après découpe|Потери массы при раскрое',[field('before','وزن الخام|Stock mass|Ham ağırlık|Masse brute|Исходная масса','kg',10),field('after','وزن القطع الصافية|Net parts mass|Net parça ağırlığı|Masse nette des pièces|Масса готовых деталей','kg',8)],'%',v=>v.after<=v.before?100*(v.before-v.after)/v.before:NaN)
];
