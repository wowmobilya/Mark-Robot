import {zipSync,strToU8} from '../../vendor/fflate/0.8.4/browser.mjs';
import {minifix} from './bedroom-joinery.mjs?v=538';
import {buildConfiguredHardware,cornerClearance,validateConfiguredPartCount} from './bedroom-corner.mjs?v=544';
export {wardrobeFilename} from './bedroom-design-file.mjs?v=544';
import {serializeWardrobeDesign} from './bedroom-design-file.mjs?v=544';

export function workshopZip(core,parts,spec,name){
  validateConfiguredPartCount(spec,parts.length);
  const project=core.exportProject({...core.emptyProject(name),parts});
  const rows=[['id','name','material','finish','width_mm','height_mm','thickness_mm','quantity','sheet_cut']];
  for(const p of parts){
    const {width,height}=core.size(p);
    rows.push([p.id,p.name,p.material,p.finish,width,height,p.thickness,p.quantity,p.fabrication!==false]);
  }
  const csv=rows.map(row=>row.map(cell=>'"'+String(cell??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const files={
    'Wardrobe.markcad.json':strToU8(project),
    'Wardrobe.markwardrobe.json':strToU8(serializeWardrobeDesign(spec,name)),
    'Parts.csv':strToU8('\uFEFF'+csv)
  };
  if(spec.returnWing){
    files['Corner-assembly.json']=strToU8(JSON.stringify({units:'mm',axes:{x:'primary width',y:'primary front to back',z:'up'},
      primary:{width:spec.width,origin:[0,0,0]},returnWing:{width:spec.returnWing.width,partPrefix:'wing-',
        origin:[spec.width+cornerClearance,-cornerClearance,0],rotationAboutZDegrees:-90},
      insideCornerFillerWidth:cornerClearance,externalWallLengths:{primary:spec.width+cornerClearance+spec.depth,
        return:spec.depth+cornerClearance+spec.returnWing.width},
      installation:'Shop-fit the two front fillers and top caps at the blind corner. Confirm wall angles, fit, fixing and support on site. Operate adjacent corner leaves separately; verify swing and handle clearances with the selected hardware.',
      installationAr:'تضبط حشوتا الزاوية وغطاءاها وتثبيتهما بعد قياس الحائط. تُفتح الضلف المتقابلة عند الزاوية بالتتابع ويُراجع خلوص المقابض والمفصلات قبل التصنيع.'
    },null,2));
  }
  const purchased=parts.filter(part=>['brushed-aluminium','mirror'].includes(part.finish)).map(part=>({
    partId:part.id,item:part.finish==='mirror'?'mirrored-door-assembly':'aluminium-front',quantity:part.quantity,
    nominalWidthMm:part.width,nominalHeightMm:part.height,sheetCut:false
  }));
  for(const [run,assembly] of [['main',spec],['return',spec.returnWing]]){
    if(!assembly)continue;
    const top=parts.find(part=>part.id===(run==='main'?'top':'wing-top'));
    const locations=new Map();
    for(const {key,bay,length} of top?.previewLedFixtures??[]){
      if(!locations.has(key))locations.set(key,[]);
      locations.get(key).push({bay:bay+1,nominalLengthMm:Math.round(length)});
    }
    for(const [key,strips] of locations)purchased.push({item:'warm-led-strip',quantity:1,run,
      bays:strips.map(strip=>strip.bay),location:key==='top'?'under-top-front':key,stripCount:strips.length,strips,
      installation:'Size the strip kit for the selected bays. Confirm wiring and drivers with the supplier.'});
    assembly.bays.forEach((bay,i)=>{
      if(bay.doorMotion==='bifold')purchased.push({item:'bi-fold-track-and-hinge-kit',quantity:1,run,bay:i+1,
        installation:'Match the kit to the pair width and weight. Use the kit manufacturer drilling and installation template.'});
    });
  }
  if(purchased.length)files['Purchased-accessories.json']=strToU8(JSON.stringify(purchased,null,2));
  const plan=buildConfiguredHardware(spec,parts);
  if(plan.issues.length)throw Error('badGeometry');
  const minifixItem=code=>code===minifix.housing||code===minifix.bolt;
  const blumItems=plan.items.filter(it=>!minifixItem(it.code));
  if(blumItems.length){
    files['Blum-hardware.json']=strToU8(JSON.stringify({units:'mm',items:blumItems,sources:plan.sources.filter(url=>!minifix.sources.includes(url)),
      operations:plan.operations.filter(op=>!minifixItem(op.hardware)),manual:plan.manual.filter(key=>!key.startsWith('minifix'))},null,2));
  }
  if(plan.edgeOperations.length){
    const lookup=new Map(parts.map(part=>[part.id,part]));
    const edges=plan.edgeOperations.map(op=>{
      const part=lookup.get(op.partId),fromTop=op.edge==='yMax';
      return [part.id,part.quantity,op.edge,op.x,fromTop?part.height:0,op.z,0,fromTop?-1:1,0,op.diameter,op.depth,op.hardware,op.role];
    });
    const rows=[['part_id','quantity','entry_edge','local_x_mm','local_y_mm','local_z_mm','local_axis_x','local_axis_y','local_axis_z','diameter_mm','depth_mm','bolt_code','operation'],...edges];
    files['Minifix-edge-bores.csv']=strToU8('\uFEFF'+rows.map(row=>row.join(',')).join('\r\n'));
    files['Hafele-Minifix.json']=strToU8(JSON.stringify({units:'mm',items:plan.items.filter(it=>minifixItem(it.code)),
      sources:minifix.sources,faceOperations:plan.operations.filter(op=>minifixItem(op.hardware)),edgeOperations:plan.edgeOperations,
      housing:{diameterMm:15,nominalDepthMm:13.5,depthToleranceMm:[0,.5],edgeBoreCenterFromFaceMm:9},
      bolt:{edgeToPocketCenterMm:34,shaftBoreDiameterMm:7,pilotDiameterMm:5,threadLengthMm:8,shopPilotDepthMm:spec.joineryPilotDepth},
      placement:{boardThicknessMm:18,stationDistanceFromFrontAndRearMm:80}},null,2));
    files['Minifix-setup.txt']=strToU8([
      'Häfele Minifix 15 · 262.26.034 + S100 262.28.020 · mm',
      'اجمع الهيكل قبل تركيب الأدراج. اختر خامة مناسبة للبرغي وأكد عمق ثقب التثبيت بتجربة على قصاصة من نفس اللوح.',
      'حفر الحافة عملية مستقلة بعد قص القطعة. ملف Minifix-edge-bores.csv يبيّن نقطة الدخول والمحور في إحداثيات القطعة نفسها. لا تُسقط ثقب الحافة على الوجه المسطّح.',
      'على القائم يبدأ X عند الحافة الأمامية ويتجه إلى الخلف، ويبدأ Y عند طرف القاعدة ويتجه إلى السقف. يبدأ Z عند الوجه المحلي السفلي، والثقب في منتصف السماكة عند Z = 9 مم.',
      'Shop layout: two stations per upright end, 80 mm from front and rear. Verify substrate, design loads and actual hardware on a stock sample. No structural load rating is assigned.',
      'Cut the panel outline and identify its local front, base and top ends. Machine each edge entry ONCE after sheet cutting, independently of the top/bottom face DXFs. A horizontal boring unit or appropriate edge jig is required.',
      'On an upright, panel X runs front to rear and panel Y runs base to top. Z is measured from the local bottom broad face. yMin is the lower end (drill +Y), yMax the upper end (drill -Y).',
      'Cam centre and Ø7 passage intersect intentionally. Stop the edge operation at the Ø15 pocket centre (B34). Orient the housing opening toward the bolt. Assemble carcass before fitting drawers.',
      'The 80 mm station layout is a project choice. Manufacturer data specifies Ø5 for the bolt pilot. Its depth is supplied by the workshop for this stock: '+spec.joineryPilotDepth+' mm.'
    ].join('\r\n'));
  }
  const accessories=[...purchased.map(p=>[p.item,p.partId||'',p.quantity,p.nominalWidthMm||'',p.nominalHeightMm||'']),
    ...plan.items.map(p=>[p.code,'',p.quantity,'','']),
    ...parts.filter(p=>p.id.endsWith('-rail')).map(p=>['hanging-rail',p.id,p.quantity,p.thickness,''])];
  if(accessories.length){
    const list=[['item','part_id','quantity','width_or_length_mm','height_mm'],...accessories];
    files['Shopping-list.csv']=strToU8('\uFEFF'+list.map(row=>row.join(',')).join('\r\n'));
  }
  return zipSync(files);
}
