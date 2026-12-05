const rows=[
 ['curly_teddy_natural',.33580,.33090,'تيدي طبيعي','Natural teddy','Doğal teddy','Teddy naturel','Натуральный тедди'],
 ['caban',.27399,.27330,'صوف كابان','Caban wool','Kaban yünü','Laine caban','Пальтовая шерсть'],
 ['polar_fleece',.27329,.27150,'فليس ناعم','Polar fleece','Yumuşak polar','Polaire douce','Мягкий флис'],
 ['bi_stretch',.26456,.26440,'نسيج مطّاطي ناعم','Fine stretch weave','İnce esnek dokuma','Tissé extensible fin','Тонкое эластичное полотно'],
 ['leather_white',.30000,.30000,'جلد أبيض محبّب','White grained leather','Beyaz grenli deri','Cuir blanc grainé','Белая зернистая кожа'],
 ['cotton_jersey',.26360,.26380,'جيرسي قطني','Cotton jersey','Pamuk jarse','Jersey de coton','Хлопковый джерси'],
 ['floral_jacquard',.25295,.38360,'جاكار زهري','Floral jacquard','Çiçekli jakar','Jacquard floral','Цветочный жаккард'],
 ['quatrefoil_jacquard_fabric',.28012,.28380,'جاكار رباعي الفصوص','Quatrefoil jacquard','Dört yapraklı jakar','Jacquard quadrilobé','Жаккард с четырёхлистником'],
 ['gingham_check',.28365,.29680,'مربعات فيشي','Gingham check','Pötikare','Carreaux vichy','Клетка виши'],
 ['curly_teddy_checkered',.56184,.47410,'تيدي مربعات','Checkered teddy','Kareli teddy','Teddy à carreaux','Клетчатый тедди'],
 ['faux_fur_geometric',.30200,.30198,'فرو هندسي','Geometric faux fur','Geometrik suni kürk','Fourrure géométrique','Геометрический искусственный мех'],
 ['poly_wool_herringbone',.27008,.27570,'صوف بنقشة متعرجة','Herringbone wool blend','Balıksırtı yün karışımı','Laine à chevrons','Шерсть в ёлочку'],
 ['ribbed_corduroy',.26640,.26670,'قطيفة مضلّعة','Ribbed corduroy','Fitilli kadife','Velours côtelé','Вельвет в рубчик'],
 ['waffle_pique_cotton',.28079,.27680,'قطن بنسج الوافل','Waffle piqué cotton','Gofre pike pamuk','Coton gaufré','Вафельный хлопок'],
 ['wool_boucle',.31478,.39010,'صوف بوكلية','Bouclé wool','Bukle yün','Laine bouclée','Шерсть букле'],
 ['rough_linen',.27071,.27130,'كتان خشن','Coarse linen','Kaba keten','Lin brut','Грубый лён'],
 ['velour_velvet',.28423,.27350,'مخمل قطيفي','Velour velvet','Yumuşak kadife','Velours ras','Мягкий бархат'],
 ['denim_fabric',.10000,.10000,'دنيم قطني','Cotton denim','Pamuklu denim','Denim de coton','Хлопковый деним'],
 ['knitted_fleece',.26636,.27040,'فليس محبوك','Knitted fleece','Örme polar','Polaire tricotée','Вязаный флис'],
 ['jersey_melange',.29062,.27620,'جيرسي ممزوج','Mélange jersey','Melanj jarse','Jersey chiné','Меланжевый джерси']
];
export const fabrics=rows.map(([id,width,height,ar,en,tr,fr,ru])=>({id,width,height,names:{ar,en,tr,fr,ru}}));
// Archived captures remain addressable by imported projects.
const featured=['curly_teddy_natural','rough_linen','velour_velvet','polar_fleece','caban','leather_white','bi_stretch','cotton_jersey','jersey_melange','knitted_fleece','denim_fabric','waffle_pique_cotton','wool_boucle'];
export const upholsteryCollection=featured.map(id=>fabrics.find(f=>f.id===id));
const hard=/wood|walnut|beech|timber|oak\b|metal|steel|bronze|brass|chrome|alumini?um|plastic|marble|frame|spring|chrome|glass|bois|noyer|chêne|hêtre|acier|métal|laiton|verre|marbre|ahşap|ceviz|meşe|kayın|çelik|demir|mermer|pirinç|дерев|древес|орех|дуб|бук|металл|сталь|мрамор|خشب|معدن|هيكل|جوز|زان|بلوط|حديد|فولاذ|رخام/i;
const cover=/ivory.fabric|woven.cover|upholster|fabric|linen|boucl|velvet|cloth|cotton|leather|wool|weave|تنجيد|قماش/i;
export function fabricTargets(materials){
  return materials.map((m,index)=>({index,name:m.name||'',loaded:m.isActive&&m.isLoaded}))
    .filter(m=>m.loaded&&!hard.test(m.name)).sort((a,b)=>Number(cover.test(b.name))-Number(cover.test(a.name)));
}
