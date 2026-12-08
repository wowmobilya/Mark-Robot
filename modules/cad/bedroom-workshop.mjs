import {zipSync,strToU8} from '../../vendor/fflate/0.8.4/browser.mjs';
import {serializeWardrobeDesign} from './bedroom-design-file.mjs?v=532';

export function workshopZip(core,parts,spec,name){
  const project=core.exportProject({...core.emptyProject(name),parts});
  const rows=[['id','name','material','finish','width_mm','height_mm','thickness_mm','quantity','sheet_cut']];
  for(const p of parts){
    const {width,height}=core.size(p);
    rows.push([p.id,p.name,p.material,p.finish,width,height,p.thickness,p.quantity,p.fabrication!==false]);
  }
  const csv=rows.map(row=>row.map(cell=>'"'+String(cell??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  return zipSync({
    'Wardrobe.markcad.json':strToU8(project),
    'Wardrobe.markwardrobe.json':strToU8(serializeWardrobeDesign(spec)),
    'Parts.csv':strToU8('\uFEFF'+csv)
  });
}
