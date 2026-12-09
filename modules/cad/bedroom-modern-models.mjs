import {gridLayoutById} from './bedroom-module-library.mjs?v=555';

function section(interior,front,weight=1){
  const layout=gridLayoutById('grid-'+interior);
  const materials=front==='open'?[]:front==='double'?['wood','wood']:[front==='ribbed'?'wood':front];
  return {moduleLayout:layout.id,shelves:layout.shelves,drawers:layout.drawers,rail:layout.rail,
    weight,doors:materials.length,...(materials.length?{leafMaterials:materials}:{}),
    ...(front==='ribbed'?{frontDetail:'ribbed'}:{})};
}

// Dimensions are complete carcass envelopes in millimetres. Each section opens in
// the editor as the same changeable set of shelves, runners, rails and fronts.
const recipes=[
  ['13','valet',['خزانة المدخل اليومية','Entry valet','Giriş vestiyeri','Vestiaire d’entrée','Прихожая с вешалкой'],950,2110,595,[
    section('valet-drawer','wood',1.3),section('boot-gallery','open')]],
  ['14','linen',['خزانة البياضات','Linen cupboard','Çamaşır dolabı','Armoire à linge','Бельевой шкаф'],1250,2130,485,[
    section('divided-linen','ribbed'),section('linen-stack','wood')]],
  ['15','ballet',['خزانة المرآة','Dressing mirror','Aynalı gardırop','Dressing miroir','Шкаф с зеркалом'],1590,2320,620,[
    section('long-hang','wood'),section('shirt-drawers','mirror'),section('bag-gallery','open',.7)]],
  ['16','shoes',['مكتبة الأحذية','Shoe library','Ayakkabı koleksiyonu','Bibliothèque à chaussures','Шкаф для обуви'],1020,2040,405,[
    section('shoe-library','open'),section('external-shoes','smoked-glass')]],
  ['17','travel',['خزانة السفر','Travel locker','Seyahat dolabı','Armoire de voyage','Шкаф путешественника'],1830,2260,640,[
    section('travel-locker','double',1.7),section('external-bags','open'),section('valet-drawer','wood')]],
  ['18','duet',['خزانة لشخصين','Shared dressing','Çift kişilik gardırop','Dressing à deux','Гардероб для двоих'],2280,2440,635,[
    section('twin-rail-drawer','wood',1.2),section('accessory-bank','smoked-glass'),section('twin-rail-shoes','wood',1.2)]],
  ['19','boutique',['خزانة العرض الزجاجية','Glass boutique','Cam vitrin gardırop','Dressing vitrine','Шкаф-витрина'],1660,2280,570,[
    section('bag-gallery','smoked-glass'),section('display-drawer','smoked-glass'),section('external-bags','open')]],
  ['20','weekend',['خزانة نهاية الأسبوع','Weekend wardrobe','Hafta sonu gardırobu','Dressing week-end','Гардероб выходного дня'],1140,2180,580,[
    section('split-shoe-rail','wood',1.25),section('external-linen','open')]],
  ['21','dress',['خزانة الفساتين','Dress wardrobe','Elbise gardırobu','Penderie à robes','Шкаф для платьев'],1880,2510,625,[
    section('long-hang','ribbed'),section('long-hang','smoked-glass',1.25),section('bag-loft-rail','wood')]],
  ['22','loft',['خزانة السقف العالي','High loft wardrobe','Yüksek tavan gardırobu','Dressing grande hauteur','Высокий гардероб'],2470,2720,660,[
    section('fold-over-rail','double',1.8),section('linen-stack','open'),section('twin-rail-shoes','double',1.8)]],
  ['23','alcove',['خزانة التجويف','Alcove wardrobe','Niş gardırobu','Dressing de niche','Шкаф для ниши'],870,2340,560,[
    section('external-valet','wood',1.35),section('four-shelves','open',.75)]],
  ['24','atelier',['خزانة المشغل','Atelier cabinet','Atölye dolabı','Armoire d’atelier','Шкаф мастерской'],2040,2140,520,[
    section('accessory-bank','wood'),section('display-drawer','open',1.2),section('outer-shelves-one','ribbed')]],
  ['25','capsule',['خزانة الملابس الأساسية','Capsule wardrobe','Kapsül gardırop','Dressing capsule','Капсульный гардероб'],1410,2250,610,[
    section('shirt-drawers','smoked-glass',1.15),section('split-shoe-rail','wood'),section('five-shelves','open',.68)]],
  ['26','passage',['خزانة الممر','Hallway storage','Koridor dolabı','Rangement de couloir','Шкаф для коридора'],2180,2070,440,[
    section('boot-gallery','wood'),section('shoe-library','open'),section('external-shoes','wood'),section('bag-gallery','mirror')]],
  ['27','suite',['خزانة الجناح','Suite wardrobe','Süit gardırobu','Dressing de suite','Гардероб для спальни'],2950,2500,670,[
    section('double-hang','double',1.55),section('divided-linen','smoked-glass'),section('bag-loft-rail','smoked-glass'),section('external-twin-rail','double',1.55)]],
  ['28','open-wall',['جدار الملابس المفتوح','Open dressing gallery','Açık giyinme duvarı','Mur de dressing ouvert','Открытая гардеробная стена'],3220,2450,590,[
    section('long-hang','open',1.1),section('display-drawer','open'),section('twin-rail-shoes','open',1.2),section('external-linen','open'),section('bag-gallery','open',.8)]],
  ['29','archive',['خزانة التخزين الموسمي','Seasonal archive','Mevsimlik eşya dolabı','Armoire de saison','Шкаф сезонного хранения'],2520,2590,630,[
    section('travel-locker','double',1.6),section('linen-stack','wood'),section('divided-linen','wood'),section('bag-gallery','open',.8)]],
  ['30','shirts',['خزانة القمصان','Shirt dresser','Gömlek gardırobu','Dressing à chemises','Шкаф для рубашек'],1750,2240,605,[
    section('shirt-drawers','wood'),section('twin-rail-drawer','open'),section('outer-hang-one','ribbed')]],
  ['31','collector',['خزانة المقتنيات','Collector’s cabinet','Koleksiyon dolabı','Vitrine de collection','Витрина коллекционера'],1470,2120,460,[
    section('display-drawer','smoked-glass'),section('accessory-bank','open'),section('bag-gallery','smoked-glass')]],
  ['32','panorama',['خزانة بانوراما','Panorama wardrobe','Panorama gardırop','Dressing panoramique','Панорамный гардероб'],3680,2620,650,[
    section('external-valet','ribbed'),section('bag-gallery','smoked-glass'),section('twin-rail-shoes','double',1.5),section('divided-linen','open'),section('fold-over-rail','ribbed')]]
];

export const modernWardrobes=recipes.map(([number,slug,names,width,height,depth,bays])=>({
  number,id:'modern-'+slug,names,width,height,depth,bays:bays.map((bay,index)=>({
    ...bay,...(bay.doors===1?{hingeSide:index%2?'right':'left'}:{})
  }))
}));
