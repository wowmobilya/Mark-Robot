import {defaultWardrobe} from './bedroom-wardrobe.mjs?v=595';
import {startWithFittedBack} from './bedroom-rebate.mjs?v=592';

const dimensions = {height:2200, depth:600};
const bay=(doors,rail=false,fold=false)=>({weight:1,shelves:rail?1:4,drawers:0,doors,rail,...(fold?{doorMotion:'bifold'}:{})});
const angledBay=()=>({...bay(0,true),shelves:2,moduleLayout:'grid-hang-shoe'});
const wing=(width,bays)=>({width,bays});
function atticRun(side,storage){
  const library=storage==='library';
  const bays=library?[
    {...bay(0),shelves:3},{...bay(0),shelves:4},{...bay(0),shelves:5}
  ]:[
    {...bay(0),shelves:2,drawers:2},bay(0,true),bay(1,true)
  ];
  return {width:library?2100:1800,height:library?2200:2300,depth:library?450:610,
    atticRoof:{lowSide:side,lowHeight:library?1200:1450},bays:side==='left'?bays:bays.reverse()};
}
const atticNames={
  library:[
    ['Sloped bookcase · low left','مكتبة مائلة · منخفضة يساراً','Eğimli kitaplık · sol alçak','Bibliothèque en pente · gauche basse','Стеллаж под скатом · низ слева'],
    ['Sloped bookcase · low right','مكتبة مائلة · منخفضة يميناً','Eğimli kitaplık · sağ alçak','Bibliothèque en pente · droite basse','Стеллаж под скатом · низ справа']
  ],
  dressing:[
    ['Hanging & drawers · low left','تعليق وأدراج · منخفضة يساراً','Askı ve çekmece · sol alçak','Penderie et tiroirs · gauche basse','Штанги и ящики · низ слева'],
    ['Hanging & drawers · low right','تعليق وأدراج · منخفضة يميناً','Askı ve çekmece · sağ alçak','Penderie et tiroirs · droite basse','Штанги и ящики · низ справа']
  ]
};

// Editable Mark starting dimensions are in mm. Corner widths measure each independent run.
export const shapeStarts=[
  ['expand-core',['Expand Core','زاوية · Expand Core','Köşe · Expand Core','Angle · Expand Core','Угол · Expand Core'],()=>({width:1000,bays:[bay(1,true),bay(1)],returnWing:wing(1000,[bay(1,true),bay(1)])})],
  ['expand-custom',['Expand Custom','زاوية مخصّصة · Expand Custom','Özel köşe · Expand Custom','Angle sur mesure · Expand Custom','Индивидуальный угол · Expand Custom'],()=>({width:1500,bays:[bay(2,true),bay(1)],returnWing:wing(750,[bay(1)])})],
  ['corner-one',['One-door corner','زاوية بباب واحد','Tek kapılı köşe','Angle à une porte','Угол с одной дверью'],()=>({width:750,bays:[bay(1,true)],returnWing:wing(500,[bay(0)])})],
  ['corner-two',['Two-door corner','زاوية ببابين','İki kapılı köşe','Angle à deux portes','Угол с двумя дверями'],()=>({width:750,bays:[bay(1,true)],returnWing:wing(750,[bay(1)])})],
  ['accordion-150',['Folding wardrobe · 150 cm','أكورديون · ١٥٠ سم','Katlanır · 150 cm','Pliante · 150 cm','Складной шкаф · 150 см'],()=>({width:1500,bays:[{...bay(2,true,true),weight:2},bay(1)]})],
  ['accordion-200',['Folding wardrobe · 200 cm','أكورديون · ٢٠٠ سم','Katlanır · 200 cm','Pliante · 200 cm','Складной шкаф · 200 см'],()=>({width:2000,bays:[bay(2,true,true),bay(2,false,true)]})],
  ['corner-accordion-four',['Four-door folding corner','زاوية أكورديون بأربع ضلف','Dört kapılı katlanır köşe','Angle pliant à quatre portes','Складной угол на четыре дверцы'],()=>({width:1000,bays:[bay(2,true,true)],returnWing:wing(1000,[bay(2,false,true)])})],
  ['angled-left',['Angled left · 50 cm','طرف مائل يسار · ٥٠ سم','Eğimli sol · 50 cm','Biais gauche · 50 cm','Левый скос · 50 см'],()=>({width:500,endAngle:'left',bays:[angledBay()]})],
  ['angled-right',['Angled right · 50 cm','طرف مائل يمين · ٥٠ سم','Eğimli sağ · 50 cm','Biais droit · 50 cm','Правый скос · 50 см'],()=>({width:500,endAngle:'right',bays:[angledBay()]})]
  ,...['left','right'].map((side,i)=>['attic-low-'+side,
    i?['Attic · low right','دوبلكس · الجانب المنخفض يمين','Çatı katı · sağ alçak','Sous-pente · droite basse','Мансарда · низ справа']:
      ['Attic · low left','دوبلكس · الجانب المنخفض يسار','Çatı katı · sol alçak','Sous-pente · gauche basse','Мансарда · низ слева'],
    ()=>({width:1600,atticRoof:{lowSide:side,lowHeight:1350},bays:i?[bay(0,true),bay(0)]:[bay(0),bay(0,true)]})]),
  ...Object.entries(atticNames).flatMap(([storage,names])=>['left','right'].map((side,i)=>
    ['attic-low-'+side+'-'+storage,names[i],()=>atticRun(side,storage)])),
  ['attic-low-back',['Rear roof slope','سقف ينخفض نحو الخلف','Arkaya alçalan tavan','Plafond bas à l’arrière','Скат к задней стенке'],
    ()=>({width:1500,height:2200,depth:650,atticRoof:{lowSide:'back',lowHeight:1850},
      bays:[{...bay(0),shelves:4,drawers:2},bay(2,true)]})],
  ['attic-low-front',['Front roof slope','سقف ينخفض نحو الأمام','Öne alçalan tavan','Plafond bas à l’avant','Скат к фасаду'],
    ()=>({width:1400,height:2200,depth:650,atticRoof:{lowSide:'front',lowHeight:1850},
      bays:[bay(0,true),{...bay(0),shelves:3,drawers:2}]})]
].map(([id,names,make])=>({id,names,create:()=>startWithFittedBack({...defaultWardrobe(),...dimensions,...make()})}));
