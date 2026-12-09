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
function boardAbove(stack,i){return i===stack.length-1||!(isDrawer(stack[i])&&isDrawer(stack[i+1]));}
export const gridModuleLayouts=Object.freeze(grid.map(([slug,stack,names])=>Object.freeze({
  id:'grid-'+slug,stack:Object.freeze(stack),names:Object.freeze(names),
  shelves:stack.filter((_,i)=>boardAbove(stack,i)).length,
  drawers:stack.filter(isDrawer).length,rails:stack.filter(t=>t===hang).length,
  rail:stack.includes(hang),external:stack.some(isExternal)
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
  const weights=stack.map(t=>t===drawer?.5:t===deep?.9:t===shallow?.65:1);
  if(preset.rails===1)weights[stack.indexOf(hang)]=Math.max(1,6-weights.reduce((a,b)=>a+b,0));
  const weight=weights.reduce((a,b)=>a+b,0);
  let z=gauge;
  for(let i=0;i<stack.length;i++){
    const type=stack[i],pitch=available*weights[i]/weight;
    if(pitch<(type===hang?520:isDrawer(type)?95:70))invalidHeight();
    if(type===hang)rails.push(z+pitch-65);
    if(isDrawer(type)){
      drawers.push({z,pitch,external:isExternal(type)});
      if(isExternal(type))externalTop=z+pitch;
    }
    z+=pitch;
    if(boardAbove(stack,i)){shelves.push(z);z+=gauge;}
  }
  return {shelves,rails,drawers,externalTop};
}
