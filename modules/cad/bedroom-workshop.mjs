import {zipSync,strToU8} from '../../vendor/fflate/0.8.4/browser.mjs';
import {buildWardrobeHardware} from './bedroom-hardware.mjs?v=536';
import {serializeWardrobeDesign} from './bedroom-design-file.mjs?v=536';

export function workshopZip(core,parts,spec,name){
  const project=core.exportProject({...core.emptyProject(name),parts});
  const rows=[['id','name','material','finish','width_mm','height_mm','thickness_mm','quantity','sheet_cut']];
  for(const p of parts){
    const {width,height}=core.size(p);
    rows.push([p.id,p.name,p.material,p.finish,width,height,p.thickness,p.quantity,p.fabrication!==false]);
  }
  const csv=rows.map(row=>row.map(cell=>'"'+String(cell??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const files={
    'Wardrobe.markcad.json':strToU8(project),
    'Wardrobe.markwardrobe.json':strToU8(serializeWardrobeDesign(spec)),
    'Parts.csv':strToU8('\uFEFF'+csv)
  };
  const purchased=parts.filter(part=>part.finish==='brushed-aluminium').map(part=>({
    partId:part.id,item:'aluminium-front',quantity:part.quantity,
    nominalWidthMm:part.width,nominalHeightMm:part.height,sheetCut:false
  }));
  if(spec.led)purchased.push({item:'warm-led-strip',quantity:1,location:'under-top-front',
    installation:'Confirm strip length, power supply, wiring and mounting with the supplier.'});
  if(purchased.length)files['Purchased-accessories.json']=strToU8(JSON.stringify(purchased,null,2));
  const plan=buildWardrobeHardware(spec,parts);
  if(plan.issues.length)throw Error('badGeometry');
  if(plan.items.length){
    files['Blum-hardware.json']=strToU8(JSON.stringify({units:'mm',items:plan.items,sources:plan.sources,
      operations:plan.operations,manual:plan.manual},null,2));
  }
  return zipSync(files);
}
