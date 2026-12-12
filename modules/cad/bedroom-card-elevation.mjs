import {buildWardrobe} from './bedroom-wardrobe.mjs?v=595';
import {returnSpec} from './bedroom-corner.mjs?v=595';
import {drawWardrobeElevation,formatWardrobeMeasure} from './bedroom-viewport.mjs?v=591';

const walls={
  en:['First wall','Return wall'],ar:['الجدار الأول','الجدار الثاني'],tr:['İlk duvar','İkinci duvar'],
  fr:['Premier mur','Mur de retour'],ru:['Первая стена','Вторая стена']
};

const depthEnds={
  en:['Front','Back'],ar:['أمام','خلف'],tr:['Ön','Arka'],
  fr:['Avant','Arrière'],ru:['Фасад','Задняя сторона']
};
const profileTitles={
  en:['Front roof profile','Side roof profile'],
  ar:['مقطع الميل من الأمام','مقطع الميل من الجانب'],
  tr:['Önden eğim kesiti','Yandan eğim kesiti'],
  fr:['Pente en vue de face','Pente en vue de côté'],
  ru:['Скос спереди','Скос сбоку']
};

function appendRoofProfile(sheet,create,spec,lang,offset){
  const {lowSide,lowHeight}=spec.atticRoof;
  const fromSide=lowSide==='back'||lowSide==='front',span=fromSide?spec.depth:spec.width;
  const scale=Math.min(234/span,95/spec.height);
  const left=200-span*scale/2,right=400-left,base=offset+127;
  const lowAtStart=lowSide==='left'||lowSide==='front';
  const h1=lowAtStart?lowHeight:spec.height;
  const h2=lowAtStart?spec.height:lowHeight;
  const top1=base-h1*scale,top2=base-h2*scale;
  const cm=value=>formatWardrobeMeasure(value,'cm',lang);
  function element(tag,attrs,value){
    const node=create(tag);
    for(const [key,val] of Object.entries(attrs))node.setAttribute(key,String(val));
    if(value!==undefined)node.textContent=value;
    sheet.append(node);
  }
  function label(x,y,value,anchor='middle',size=12){
    element('text',{x,y,'text-anchor':anchor,'font-size':size,fill:'#243741'},value);
  }
  label(200,offset+19,(profileTitles[lang]||profileTitles.en)[Number(fromSide)],'middle',14);
  element('path',{d:`M ${left} ${base} V ${top1} L ${right} ${top2} V ${base} Z`,fill:'#ece4da',stroke:'#75695d','stroke-width':1.5});
  element('path',{d:`M ${left} ${top1} L ${right} ${top2}`,fill:'none',stroke:'#40798a','stroke-width':3});
  label(left-8,(base+top1)/2,cm(h1),'end');
  label(right+8,(base+top2)/2,cm(h2),'start');
  if(fromSide){
    const ends=depthEnds[lang]||depthEnds.en;
    label(left-5,base+16,ends[0],'end',10);
    label(right+5,base+16,ends[1],'start',10);
  }
  label(200,base+16,cm(span));
}

// Serialize the same board geometry and clear dimensions as the editor into a
// scalable, read-only picture. Corner wardrobes show both straight elevations.
export function cardElevationImage(spec,core,lang){
  const ns='http://www.w3.org/2000/svg',create=tag=>document.createElementNS(ns,tag);
  const sheet=create('svg'),wing=returnSpec(spec),runs=wing?[spec,wing]:[spec],row=wing?365:340;
  const bodyHeight=row*runs.length,height=bodyHeight+(spec.atticRoof?154:0);
  sheet.setAttribute('viewBox','0 0 400 '+height);sheet.setAttribute('width','1600');sheet.setAttribute('height',String(height*4));
  sheet.setAttribute('color','#243741');sheet.setAttribute('font-family','Arial, sans-serif');
  for(const [i,run] of runs.entries()){
    const parts=buildWardrobe(run,lang),front=parts.filter(p=>!/^bay-\d+-door-/.test(p.id));
    const drawing=create('svg');
    drawWardrobeElevation(drawing,front,core,{width:run.width,height:run.height,dimensions:true,unit:'cm',lang,measurementParts:parts});
    drawing.setAttribute('x','0');drawing.setAttribute('y',String(row*i+(wing?25:0)));
    drawing.setAttribute('width','400');drawing.setAttribute('height','340');sheet.append(drawing);
    if(wing){
      const title=create('text');title.setAttribute('x','200');title.setAttribute('y',String(row*i+18));title.setAttribute('text-anchor','middle');
      title.setAttribute('font-size','13');title.setAttribute('fill','#243741');title.textContent=(walls[lang]||walls.en)[i];sheet.append(title);
    }
  }
  if(spec.atticRoof)appendRoofProfile(sheet,create,spec,lang,bodyHeight);
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(sheet));
}
