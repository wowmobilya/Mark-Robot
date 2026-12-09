import {buildWardrobe} from './bedroom-wardrobe.mjs?v=555';
import {returnSpec} from './bedroom-corner.mjs?v=555';
import {drawWardrobeElevation} from './bedroom-viewport.mjs?v=555';

const walls={
  en:['First wall','Return wall'],ar:['الجدار الأول','الجدار الثاني'],tr:['İlk duvar','İkinci duvar'],
  fr:['Premier mur','Mur de retour'],ru:['Первая стена','Вторая стена']
};

// Serialize the same board geometry and clear dimensions as the editor into a
// scalable, read-only picture. Corner wardrobes show both straight elevations.
export function cardElevationImage(spec,core,lang){
  const ns='http://www.w3.org/2000/svg',create=tag=>document.createElementNS(ns,tag);
  const sheet=create('svg'),wing=returnSpec(spec),runs=wing?[spec,wing]:[spec],row=wing?365:340;
  const height=row*runs.length;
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
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(sheet));
}
