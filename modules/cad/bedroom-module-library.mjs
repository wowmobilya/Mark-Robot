import {straightLayoutById,straightStations} from './bedroom-straight-layouts.mjs?v=538';
// Ordered from the base upwards. Each model has a separate overhead compartment.
const open='open', hang='hang', drawer='drawer', deep='external-deep', shallow='external';
const isDrawer=type=>type===drawer||type===deep||type===shallow;
const isExternal=type=>type===deep||type===shallow;
const rows=(n,type)=>Array(n).fill(type);
const grid=[
  ['long-hang',[hang],['Long hanging','تعليق طويل','Uzun askı','Penderie longue','Длинная штанга']],
  ['double-hang',[hang,hang],['Double hanging','تعليق بطابقين','Çift askı','Double penderie','Два яруса вешалок']],
  ['hang-shoe',[open,hang],['Rail · shoe shelf','تعليق ورف أحذية','Askı · ayakkabı rafı','Penderie · chaussures','Штанга и обувь']],
  ['hang-two',[drawer,drawer,hang],['Rail · 2 drawers','تعليق ودرجان','Askı · 2 çekmece','Penderie · 2 tiroirs','Штанга и 2 ящика']],
  ['hang-cubbies',[open,open,hang],['Rail · 2 cubbies','تعليق وخانتان','Askı · 2 göz','Penderie · 2 niches','Штанга и 2 ниши']],
  ['hang-raised',[open,drawer,drawer,hang],['Rail · raised drawers','تعليق وأدراج مرتفعة','Askı · yüksek çekmece','Penderie · tiroirs surélevés','Штанга и поднятые ящики']],
  ['hang-four',[...rows(4,drawer),hang],['Rail · 4 drawers','تعليق و٤ أدراج','Askı · 4 çekmece','Penderie · 4 tiroirs','Штанга и 4 ящика']],
  ['four-shelves',rows(5,open),['4 shelves · loft','٤ رفوف وخانة علوية','4 raf · üst göz','4 tablettes · surmeuble','4 полки с антресолью']],
  ['five-shelves',rows(6,open),['5 shelves · loft','٥ رفوف وخانة علوية','5 raf · üst göz','5 tablettes · surmeuble','5 полок с антресолью']],
  ['shelves-raised',[open,drawer,drawer,...rows(3,open)],['Shelves · raised drawers','رفوف وأدراج مرتفعة','Raf · yüksek çekmece','Étagères · tiroirs surélevés','Полки и поднятые ящики']],
  ['shelves-four',[...rows(4,drawer),...rows(3,open)],['Shelves · 4 drawers','رفوف و٤ أدراج','Raf · 4 çekmece','Étagères · 4 tiroirs','Полки и 4 ящика']],
  ['shelves-six',[...rows(6,drawer),open,open],['Shelves · 6 drawers','رفوف و٦ أدراج','Raf · 6 çekmece','Étagères · 6 tiroirs','Полки и 6 ящиков']],
  ['outer-hang',[deep,shallow,hang],['Rail · 2 outer drawers','تعليق ودرجان خارجيان','Askı · 2 dış çekmece','Penderie · 2 tiroirs extérieurs','Штанга и 2 наружных ящика']],
  ['outer-hang-one',[deep,shallow,drawer,hang],['Rail · 2 outer + 1 inner','تعليق و٢ خارجي + ١ داخلي','Askı · 2 dış + 1 iç','Penderie · 2 ext. + 1 int.','Штанга · 2 наруж. + 1 внутр.']],
  ['outer-shelves-one',[deep,shallow,drawer,...rows(3,open)],['Shelves · 2 outer + 1 inner','رفوف و٢ خارجي + ١ داخلي','Raf · 2 dış + 1 iç','Étagères · 2 ext. + 1 int.','Полки · 2 наруж. + 1 внутр.']],
  ['outer-shelves-three',[deep,shallow,...rows(3,drawer),open,open],['Shelves · 2 outer + 3 inner','رفوف و٢ خارجي + ٣ داخلية','Raf · 2 dış + 3 iç','Étagères · 2 ext. + 3 int.','Полки · 2 наруж. + 3 внутр.']]
];
// Each row is a physical compartment. Half-width cubbies receive an 18 mm
// vertical divider; shoe and boot spaces have different designed clearances.
const split='split',shoe='shoe',boot='boot';
const studioLayouts=[
  ['valet-drawer',[drawer,hang],['Valet drawer','تعليق ودرج يومي','Askı ve günlük çekmece','Penderie et tiroir','Штанга с ящиком']],
  ['shirt-drawers',[drawer,drawer,drawer,hang],['Shirts and three drawers','قمصان وثلاثة أدراج','Gömlek ve üç çekmece','Chemises et trois tiroirs','Рубашки и три ящика']],
  ['split-shoe-rail',[split,hang],['Rail over twin cubbies','تعليق فوق خانتين','Askı ve iki alt göz','Penderie sur deux niches','Штанга над двумя нишами']],
  ['bag-loft-rail',[hang,split],['Rail with bag cubbies','تعليق وخانتان للحقائب','Askı ve çanta gözleri','Penderie et niches à sacs','Штанга и ниши для сумок']],
  ['fold-over-rail',[hang,open,open],['Folded storage above rail','رفوف مطويات فوق التعليق','Askı üstü katlama rafları','Tablettes sur penderie','Полки над штангой']],
  ['twin-rail-shoes',[shoe,hang,hang],['Two rails and shoes','تعليق مزدوج ورف أحذية','Çift askı ve ayakkabı rafı','Double penderie et chaussures','Две штанги и обувная полка']],
  ['twin-rail-drawer',[drawer,hang,hang],['Two rails and a drawer','تعليق مزدوج ودرج','Çift askı ve çekmece','Double penderie et tiroir','Две штанги и ящик']],
  ['boot-gallery',[boot,boot,shoe,shoe,shoe],['Boot and shoe shelves','رفوف للأحذية الطويلة والقصيرة','Çizme ve ayakkabı rafları','Étagères à bottes et chaussures','Полки для сапог и туфель']],
  ['shoe-library',[boot,...rows(6,shoe)],['Seven shoe levels','سبعة مستويات للأحذية','Yedi katlı ayakkabılık','Sept niveaux à chaussures','Семь уровней для обуви']],
  ['bag-gallery',[open,split,split,split],['Bag compartments','خانات الحقائب','Çanta bölmeleri','Niches à sacs','Отделения для сумок']],
  ['linen-stack',[boot,open,open,open,split],['Linen and bedding','بياضات وأغطية','Nevresim ve yorgan','Linge et couvertures','Бельё и одеяла']],
  ['travel-locker',[boot,boot,split,open],['Luggage and bags','حقائب سفر وخانات','Bavul ve çanta rafları','Bagages et sacs','Чемоданы и сумки']],
  ['display-drawer',[drawer,open,split,open],['Display niches and drawer','خانات عرض ودرج','Sergi gözleri ve çekmece','Niches et tiroir','Открытые ниши и ящик']],
  ['accessory-bank',[...rows(5,drawer),split,open],['Five accessory drawers','خمسة أدراج للإكسسوارات','Beş aksesuar çekmecesi','Cinq tiroirs à accessoires','Пять ящиков для аксессуаров']],
  ['divided-linen',[drawer,drawer,split,split,open],['Divided linen storage','بياضات بخانات وأدراج','Bölmeli çamaşır düzeni','Casiers et tiroirs à linge','Ячейки и ящики для белья']],
  ['external-valet',[deep,hang],['Rail and outer drawer','تعليق ودرج خارجي عميق','Askı ve derin dış çekmece','Penderie et tiroir extérieur','Штанга и наружный ящик']],
  ['external-twin-rail',[shallow,hang,hang],['Two rails over outer drawer','تعليق مزدوج فوق درج خارجي','Dış çekmece üstü çift askı','Double penderie sur tiroir extérieur','Две штанги над наружным ящиком']],
  ['external-linen',[deep,deep,open,open,open],['Linen over two deep drawers','بياضات فوق درجين عميقين','İki derin çekmece ve raflar','Linge sur deux tiroirs profonds','Полки над двумя глубокими ящиками']],
  ['external-shoes',[shallow,boot,shoe,shoe,shoe],['Shoes and outer drawer','رفوف أحذية ودرج خارجي','Ayakkabılık ve dış çekmece','Chaussures et tiroir extérieur','Обувные полки и наружный ящик']],
  ['external-bags',[deep,shallow,split,split,boot],['Bag cubbies and outer drawers','خانات حقائب وأدراج خارجية','Çanta gözleri ve dış çekmeceler','Casiers à sacs et tiroirs extérieurs','Ячейки для сумок и наружные ящики']]
];
function boardAbove(stack,i){return i===stack.length-1||!(isDrawer(stack[i])&&isDrawer(stack[i+1]));}
export const gridModuleLayouts=Object.freeze([...grid,...studioLayouts].map(([slug,stack,names],i)=>Object.freeze({
  id:'grid-'+slug,stack:Object.freeze(stack),names:Object.freeze(names),
  shelves:stack.filter((_,i)=>boardAbove(stack,i)).length,
  drawers:stack.filter(isDrawer).length,rails:stack.filter(t=>t===hang).length,
  rail:stack.includes(hang),external:stack.some(isExternal),dividers:stack.filter(t=>t===split).length,
  studio:i>=grid.length,
  category:stack.includes(hang)?(stack.some(isDrawer)?'mixed':'hanging'):(stack.some(isDrawer)?'drawers':'shelves')
})));
// The Riwaq starts use the rack and shelf stations of the 2360 mm reference.
const riwaqLayouts=[
  {id:'riwaq-hang',shelves:1,drawers:0,rail:true},
  {id:'riwaq-store',shelves:4,drawers:2,rail:false}
];
const index=new Map([...gridModuleLayouts,...riwaqLayouts].map(p=>[p.id,p]));
export const gridLayoutById=id=>index.get(id)||straightLayoutById.get(id);
export function matchingGridLayout(bay){
  const layout=gridLayoutById(bay?.moduleLayout);
  return layout&&['shelves','drawers','rail'].every(key=>layout[key]===bay[key])?layout:null;
}
function invalidHeight(){throw Object.assign(new RangeError('bayHeight'),{code:'bayHeight'});}

function gridPitches(stack,available,rails){
  const weights=stack.map(t=>t===drawer?.5:t===deep?.9:t===shallow?.65:1);
  if(rails===1)weights[stack.indexOf(hang)]=Math.max(1,6-weights.reduce((a,b)=>a+b,0));
  const total=weights.reduce((a,b)=>a+b,0);
  return weights.map(w=>available*w/total);
}

// Keep drawer travel practical as the unit gets taller. Flexible compartments
// share the remaining clear height according to their intended contents.
function studioPitches(stack,available){
  const profiles={
    [hang]:[560,4],[shoe]:[105,.45],[boot]:[285,1.6],[open]:[125,1.1],[split]:[160,1.2],
    [drawer]:[120,0],[shallow]:[130,0],[deep]:[205,0]
  };
  const heights=stack.map(t=>profiles[t][0]),extra=available-heights.reduce((a,b)=>a+b,0);
  if(extra<0)invalidHeight();
  const total=stack.reduce((sum,t)=>sum+profiles[t][1],0);
  return heights.map((h,i)=>h+extra*profiles[stack[i]][1]/total);
}

// World heights in millimetres, including the base, shared by the modeller and UI diagrams.
export function resolveWardrobeStations(bay,height,gauge=18){
  const inside=height-2*gauge,shelves=[],rails=[],drawers=[];
  let externalTop=0;
  if(bay.moduleLayout===undefined){
    const pitch=160,drawerZone=pitch*bay.drawers,railZone=bay.rail?520:0;
    const gap=(inside-drawerZone-railZone-bay.shelves*gauge)/(bay.shelves+1);
    if(gap<45)invalidHeight();
    for(let i=0;i<bay.shelves;i++)shelves.push(gauge+drawerZone+railZone+gap+i*(gap+gauge));
    if(bay.rail)rails.push((shelves[0]??height-gauge)-65);
    for(let i=0;i<bay.drawers;i++)drawers.push({z:gauge+i*pitch,pitch,external:false});
    return {shelves,rails,drawers,externalTop};
  }
  const preset=matchingGridLayout(bay);
  if(!preset)throw Object.assign(new RangeError('size'),{code:'size'});
  if(riwaqLayouts.includes(preset)){
    const scale=(height-2*gauge)/(2295-2*18),z=mm=>gauge+(mm-65-18)*scale;
    const shelves=(bay.rail?[1950]:[700,1120,1540,1950]).map(z);
    const rails=bay.rail?[z(1820)]:[],pitch=216*scale;
    if((bay.rail&&rails[0]-gauge<520)||(!bay.rail&&pitch<95))invalidHeight();
    const drawers=Array.from({length:bay.drawers},(_,i)=>({z:z(116)+i*pitch,pitch,external:false}));
    return {shelves,rails,drawers,externalTop};
  }
  if(preset.recipe)return straightStations(preset,height,gauge);
  const loft=Math.min(300,inside*.125),stack=preset.stack;
  const available=inside-loft-gauge*preset.shelves;
  const pitches=preset.studio?studioPitches(stack,available):gridPitches(stack,available,preset.rails);
  const dividers=[];
  let z=gauge;
  for(let i=0;i<stack.length;i++){
    const type=stack[i],pitch=pitches[i];
    if(pitch<(type===hang?520:isDrawer(type)?95:70))invalidHeight();
    if(type===hang)rails.push(z+pitch-65);
    if(type===split)dividers.push({z,height:pitch});
    if(isDrawer(type)){
      drawers.push({z,pitch,external:isExternal(type)});
      if(isExternal(type))externalTop=z+pitch;
    }
    z+=pitch;
    if(boardAbove(stack,i)){shelves.push(z);z+=gauge;}
  }
  return {shelves,rails,drawers,externalTop,dividers};
}
