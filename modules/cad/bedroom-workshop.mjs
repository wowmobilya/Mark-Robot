import {staraxLift} from './bedroom-starax-lift.mjs?v=585';
import {wardrobeLiftSite} from './bedroom-wardrobe.mjs?v=590';
import {hafeleRailSocket,ovalRail} from './bedroom-rail-socket.mjs?v=587';
import {starwoodSametListing} from './bedroom-runner-catalog.mjs?v=585';
import {wardrobeEdgeBandCsv,wardrobeEdgeBandNotes} from './bedroom-edgeband.mjs?v=590';
import {zipSync,strToU8} from '../../vendor/fflate/0.8.4/browser.mjs';
import {sheetDxf,sheetRebates,sheetGrooves} from '../../cad-sheet-layout.mjs?v=590';
import {rearMelamineThickness,rearRebateSource,rearGrooveSource,backShoulder} from './bedroom-rebate.mjs?v=590';
import {minifix,zikon808,edgeBoreFrame} from './bedroom-joinery.mjs?v=590';
import {smartSlideRunners,smartLocks,smartSlideDrawing} from './bedroom-concealed-runner.mjs?v=590';
import {sametRunners,hingeBossScrews} from './bedroom-hardware.mjs?v=590';
import {returnSpec,buildConfiguredHardware,cornerClearance,validateConfiguredPartCount} from './bedroom-corner.mjs?v=590';
export {wardrobeFilename} from './bedroom-design-file.mjs?v=590';
import {serializeWardrobeDesign} from './bedroom-design-file.mjs?v=590';
import {shopCardCsv,shopCsv,shopInspectionCsv,shopSetupCsv,wardrobeShopPlan} from './bedroom-shop-plan.mjs?v=590';
import {printableWardrobeCutCards} from './bedroom-cut-cards.mjs?v=590';
import {ayderShelfPin,mesanShelfPin} from './bedroom-shelf-pin.mjs?v=586';
import {turkishManualsText} from './bedroom-turkish-manuals.mjs?v=586';
import {wardrobeLedProfiles} from './bedroom-led-profiles.mjs?v=585';
import {wardrobeAssemblyOrder,assemblyOrderText} from './bedroom-assembly-order.mjs?v=590';

export function workshopZip(core,parts,spec,name,lang='en'){
  validateConfiguredPartCount(spec,parts.length);
  const plan=buildConfiguredHardware(spec,parts);
  if(plan.issues.length)throw Error('badGeometry');
  const cards=wardrobeShopPlan(core,parts,spec,plan.joints);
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
    'Edge-banding.csv':strToU8('\uFEFF'+wardrobeEdgeBandCsv(core,parts,spec)),
    'Edge-banding-notes.txt':strToU8(wardrobeEdgeBandNotes),
    'Parts.csv':strToU8('\uFEFF'+csv),
    'Assembly-order.txt':strToU8(assemblyOrderText(wardrobeAssemblyOrder(parts,spec,plan,lang))),
    'Panel-workcards.csv':strToU8(shopCardCsv(cards)),
    'Cut-inspection.csv':strToU8(shopInspectionCsv(core,cards)),
    'Turkish-assembly-manuals.txt':strToU8(turkishManualsText(lang)),
    'Workshop-cards.html':strToU8(printableWardrobeCutCards(cards,core,name,lang))
  };
  if(cards.some(card=>card.operations.length))files['Machining-setups.csv']=strToU8(shopSetupCsv(cards));
  if(spec.backPanel?.type==='melamine-groove-4.5'){
    const config=spec.backPanel,hosts=parts.filter(p=>p.rearGroove);
    const facePockets=hosts.flatMap(part=>sheetGrooves({placements:[{part,x:0,y:0,set:1,copy:1}]},part.width));
    const shoulder=backShoulder(config);
    files['Rear-groove.json']=strToU8(JSON.stringify({units:'mm',profile:config.type,material:'Melamine-faced back sheet',sheetThicknessMm:rearMelamineThickness,
      grooveWidthMm:config.grooveWidthMm,depthIntoFaceMm:config.grooveDepthMm,intactRearLandMm:config.rearLandMm,
      shoulderFromRearMm:shoulder,installedBackSetbackMm:shoulder-rearMelamineThickness,slotClearanceMm:config.grooveWidthMm-rearMelamineThickness,
      remainingStock:hosts.map(p=>({partId:p.id,webMm:p.thickness-config.grooveDepthMm})),
      guideComparison:{referenceHostHalfDepthMm:hosts[0]?.thickness/2,selectedDepthMm:config.grooveDepthMm,
        slotClearanceWithinGuide:config.grooveWidthMm-rearMelamineThickness>=.5&&config.grooveWidthMm-rearMelamineThickness<=1,
        installedRearSpaceWithinGuide:shoulder-rearMelamineThickness>=10&&shoulder-rearMelamineThickness<=12},
      blanks:parts.filter(p=>p.id==='back'||p.id==='wing-back').map(p=>({partId:p.id,widthMm:p.width,heightMm:p.height,thicknessMm:p.thickness})),facePockets,
      assembly:'Fit the base, jambs and interior. Feed the back from above through both side grooves into the base groove before fitting the top. Verify the top groove engages the upper edge. Dry-fit the actual sheet and check installed clearance before cutting the full set.',
      reference:rearGrooveSource,referenceNote:'The Turkish guide describes a groove 0.5–1 mm wider than the sheet, about half the host thickness deep, and 10–12 mm behind the fitted back. Actual machining dimensions are the selected workshop settings.'},null,2));
    files['Rear-groove-setups.csv']=strToU8(shopCsv([
      ['part_id','working_face','local_rear_edge','setup_x_min_mm','setup_y_min_mm','setup_x_max_mm','setup_y_max_mm','groove_width_mm','cut_depth_into_working_face_mm','intact_rear_land_mm'],
      ...facePockets.map(r=>[r.partId,r.face,r.edge,r.xMin,r.yMin,r.xMax,r.yMax,r.grooveWidthMm,r.grooveDepthMm,r.rearLandMm])
    ]));
  }else if(spec.backPanel){
    const backs=parts.filter(p=>p.id==='back'||p.id==='wing-back');
    const facePockets=parts.filter(p=>p.rearRebate).flatMap(part=>sheetRebates({placements:[{part,x:0,y:0,set:1,copy:1}]},part.width));
    files['Rear-rebate.json']=strToU8(JSON.stringify({units:'mm',profile:spec.backPanel.type,
      material:'Melamine-faced back sheet',sheetThicknessMm:rearMelamineThickness,
      shoulderFromRearMm:spec.backPanel.recessMm,seatIntoHostMm:spec.backPanel.overlapMm,
      installedBackSetbackMm:spec.backPanel.recessMm-rearMelamineThickness,
      blanks:backs.map(p=>({partId:p.id,widthMm:p.width,heightMm:p.height,thicknessMm:p.thickness})),facePockets,
      assembly:'Square the case, check both diagonals and dry-fit the back in the open rear seats. Confirm finished-sheet tolerance, retainer type, length, count and substrate on a sample. Retainer pilot holes require the actual fixing.',
      reference:rearRebateSource,
      referenceNote:'The Turkish guide describes half to two thirds of host thickness for the seat, and backing thickness plus 1 mm from the rear. The dimensions above are this design’s editable settings.'},null,2));
    files['Rear-rebate-setups.csv']=strToU8(shopCsv([
      ['part_id','working_face','local_rear_edge','setup_x_min_mm','setup_y_min_mm','setup_x_max_mm','setup_y_max_mm','rear_width_mm','depth_into_working_face_mm'],
      ...facePockets.map(r=>[r.partId,r.face,r.edge,r.xMin,r.yMin,r.xMax,r.yMax,r.recessMm,r.overlapMm])
    ]));
  }
  if(spec.atticRoof){
    const top=parts.find(part=>part.id==='top');
    const depthwise=Boolean(top.pose.rotation[0]);
    files['Attic-assembly.json']=strToU8(JSON.stringify({units:'mm',lowSide:spec.atticRoof.lowSide,
      lowHeight:spec.atticRoof.lowHeight,highHeight:spec.height,slopeAxis:depthwise?'depth':'width',capBlankLength:depthwise?top.height:top.width,capBlankWidth:depthwise?top.width:top.height,
      pitchDegrees:Math.abs(top.pose.rotation[depthwise?0:1]),joint:'Square-ended cap fitted between the outer jambs on paired pitched cleats.',
      setup:'Cut uprights, cleats and backing to their supplied profiles. Measure the ceiling and installation clearance on site. Verify cleat fixing, substrate and anchorage before machining or installation.',
      setupAr:'قصّ الدعامات والظهر حسب المسارات. راجع ميل السقف وفراغ التركيب في الموقع، وحدد تثبيت الدعامات والحائط حسب الخامة قبل التشغيل.'},null,2));
  }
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
  const purchased=parts.filter(part=>['brushed-aluminium','smoked-glass','mirror'].includes(part.finish)).map(part=>({
    partId:part.id,item:part.finish==='mirror'?'mirrored-door-assembly':part.finish==='smoked-glass'?'aluminium-smoked-glass-door-assembly':'aluminium-front',quantity:part.quantity,
    nominalWidthMm:part.width,nominalHeightMm:part.height,sheetCut:false,
    ...(part.finish==='smoked-glass'?{installation:'Order the complete framed glazing assembly to the nominal leaf dimensions. Select profile-compatible hinges from the supplier template.'}:{})
  }));
  const liftsForReview=[];
  for(const [run,assembly] of [['main',spec],['return',spec.returnWing?returnSpec(spec):null]]){
    if(!assembly)continue;
    const top=parts.find(part=>part.id===(run==='main'?'top':'wing-top'));
    const locations=new Map();
    for(const {key,bay,length,profile,temperature=3000} of top?.previewLedFixtures??[]){
      const id=key+'/'+temperature+'/'+profile;
      if(!locations.has(id))locations.set(id,{key,temperature,profile,strips:[]});
      locations.get(id).strips.push({bay:bay+1,nominalLengthMm:Math.round(length)});
    }
    const codes={3000:'warm-led-strip',4000:'neutral-led-strip',5000:'cool-white-led-strip'};
    for(const {key,temperature,profile,strips} of locations.values()){
      const {code,source}=wardrobeLedProfiles[profile],location=key==='top'?'under-top-front':key;
      purchased.push({item:codes[temperature],quantity:1,run,temperatureK:temperature,
        bays:[...new Set(strips.map(strip=>strip.bay))],location,stripCount:strips.length,strips,
        installation:'Size the strip kit for the selected bays. Confirm wiring and drivers with the supplier.'});
      purchased.push({item:'led-aluminium-profile',code,profile,source,quantity:strips.length,run,location,strips,
        installation:'Fit an opal diffuser and end caps. Confirm cut and mounting details with the extrusion supplier.'});
    }
    assembly.bays.forEach((bay,i)=>{
      if(bay.rail&&bay.railAccessory===staraxLift.id){
        const site=wardrobeLiftSite(assembly,i),partId=(run==='return'?'wing-':'')+'bay-'+(i+1)+'-starax-lift';
        if(site.ok&&parts.some(part=>part.id===partId)){
          purchased.push({item:staraxLift.sku,quantity:1,run,bay:i+1,partId,nominalWidthMm:site.width,nominalHeightMm:staraxLift.height,
            sheetCut:false,retailerSku:staraxLift.retailerSku,barcode:staraxLift.barcode,instructions:staraxLift.instructions,
            source:staraxLift.source,retailer:staraxLift.retailer,installation:'Install both side mechanisms with the supplier template. Check forward travel on site.'});
        }else liftsForReview.push({run,bay:i+1,requested:staraxLift.sku,reason:site.reason??'missing-part',ordered:false,
          clearWidthMm:site.width,clearDepthMm:site.depth,clearHeightMm:site.height,instructions:staraxLift.instructions});
      }
      if(bay.doorMotion==='bifold')purchased.push({item:'bi-fold-track-and-hinge-kit',quantity:1,run,bay:i+1,
        installation:'Match the kit to the pair width and weight. Use the kit manufacturer drilling and installation template.'});
    });
  }
  for(const rail of parts.filter(p=>p.id.endsWith('-rail'))){
    purchased.push({item:'hanging-rail',sku:ovalRail.tube,partId:rail.id,quantity:rail.quantity,nominalWidthMm:rail.thickness,
      sectionMm:[ovalRail.width,ovalRail.height],assemblyClearancePerEndMm:ovalRail.endClearance,source:ovalRail.tubeSource});
    if(rail.railSocket===hafeleRailSocket.id){
      purchased.push({item:hafeleRailSocket.socket,partId:rail.id,quantity:2*rail.quantity,source:hafeleRailSocket.source,
        drawing:hafeleRailSocket.drawing,fastening:'pinned',sheetCut:false,
        mounting:'One pinned socket per end. Confirm the locating pin, retaining fastener and bore on the supplied fitting before machining. Trial-fit the tube before final cutting.'},
        {item:'pinned-socket-retaining-screw-to-confirm',partId:rail.id,quantity:2*rail.quantity,
          status:'verify-on-sample',mounting:'One fixing position per socket. Confirm screw type and panel suitability against the actual fitting.'});
    }else{
      purchased.push({item:ovalRail.socket,partId:rail.id,quantity:2*rail.quantity,source:ovalRail.drawing,
        mounting:'Two side-panel sockets per rail. Use two screws per socket at 32 mm centres. Select screw and pilot for panel stock; verify cut allowance on the installed pair.'},
        {item:'rail-socket-fixing-screw',partId:rail.id,quantity:4*rail.quantity});
    }
  }
  const ayderItem=plan.items.find(it=>it.code===ayderShelfPin.code);
  if(ayderItem){
    purchased.push({item:ayderShelfPin.code,quantity:ayderItem.quantity,retailerSku:ayderShelfPin.retailerSku,barcode:ayderShelfPin.barcode,
      source:ayderShelfPin.source,retailer:ayderShelfPin.retailer,sheetCut:false});
    files['AYDER-shelf-pins.json']=strToU8(JSON.stringify({units:'mm',...ayderShelfPin,quantity:ayderItem.quantity,
      shelves:ayderItem.quantity/4,previewMounts:plan.manualFasteners.filter(m=>m.hardware===ayderShelfPin.code),
      installation:'Four supports per adjustable shelf. Preview centres are illustrative. Confirm the shelf seat height, insertion depth and hole location on a sample before boring. No CNC bore is supplied for this peg.'},null,2));
  }
  if(liftsForReview.length)files['STARAX-lift-review.json']=strToU8(JSON.stringify(liftsForReview,null,2));
  if(purchased.length)files['Purchased-accessories.json']=strToU8(JSON.stringify(purchased,null,2));
  if(spec.baseStyle==='recessed'||purchased.some(item=>item.item==='aluminium-smoked-glass-door-assembly')){
    const notes=['Mark CAD · Base and glazed door assembly · mm'];
    if(spec.baseStyle==='recessed')notes.push(
      'الكاصة: جمّع العارضتين الأمامية والخلفية والدعامات تحت القوائم وفق ملف التجميع. راجع اختيار مثبتات القاعدة بحسب اللوح والحمل. ثقوب مينفيكس المخرجة تخص وصلات جسم الخزانة.',
      'Plinth: assemble the rails and the supports below the uprights using the assembly model. Select plinth fasteners for the stock and load. Exported Minifix holes apply to the cabinet carcass.',
      'Adjustable concealed feet and a clip-on fascia are an alternative when the installation needs levelling.',
      'https://www.hettich.com/fileadmin/Media_Center/Catalogue/HBL_Sockelverstellsysteme_en.pdf'
    );
    if(spec.baseStyle==='recessed'&&spec.endAngle)notes.push(
      'الطرف المائل: واجهة الكاصة توازي الحافة الأمامية المائلة. زاوية وضع اللوح في ملف التجميع تحدّد اتجاه التركيب.',
      'Tapered end: the plinth fascia is parallel to the cabinet front. Use its assembly rotation to align the square-ended fascia on site.'
    );
    if(purchased.some(item=>item.item==='aluminium-smoked-glass-door-assembly'))notes.push(
      'الضلفة الزجاجية: مقاسات الحزمة هي المقاسات الخارجية للضلفة. اطلب الإطار والزجاج كتجميعة، وحدّد المفصلات والتثقيب حسب قالب مورّد البروفيل.',
      'Glazed doors: the export gives overall leaf sizes. Order the framed assembly and use the profile supplier’s hinge and drilling template.',
      'https://www.blum.com/aa/en/products/hingesystems/clip-top/programme/'
    );
    files['Base-and-glazed-doors.txt']=strToU8(notes.join('\r\n'));
  }
  if(!spec.back||parts.some(p=>p.shelfRole)&&(spec.shelfConstruction||[...spec.bays,...(spec.returnWing?.bays||[])].some(b=>b.shelfConstruction))){
    const schedule=parts.filter(p=>p.shelfRole).map(p=>{
      const joints=plan.joints.filter(j=>j.cam.partId===p.id);
      return {part:p.id,role:p.shelfRole,reason:p.shelfReason,lengthMm:p.width,depthMm:p.height,thicknessMm:p.thickness,
        jointCount:joints.length,joints,supportBores:plan.operations.filter(op=>op.shelfPartId===p.id)};
    });
    files['Shelf-assembly.json']=strToU8(JSON.stringify({shelves:schedule,
      backPanel:!!spec.back,
      installation:(!spec.back?'Backless cabinet: check lateral bracing and wall fixings on site. ':'')+'Confirm panel stock, load, backing and wall anchoring on site. Shelves marked review require a confirmed fixing template.'},null,2));
  }
  if(plan.frameMounts.length)files['Aluminium-frame-hinge-order.json']=strToU8(JSON.stringify({units:'mm',stileWidth:19,
    supplierMachining:'Use the Blum 95 degree narrow-frame template on a compatible purchased profile. Frame fixing screws included. Verify leaf weight, cross-section, overlay and reveal on the actual assembly.',
    mountHeights:plan.frameMounts.map(m=>({leaf:m.partId,heightAboveLeafBottom:m.y,hinge:m.hardware,fixingCentresMm:44})),
    sources:plan.sources.filter(url=>url.includes('/100/')||url.includes('/101/')||url.includes('71B960A'))},null,2));
  if(plan.hingeReviews.length)files['Door-hinge-review.csv']=strToU8('part_id,reason\r\n'+plan.hingeReviews.map(r=>r.partId+','+r.code).join('\r\n'));
  if(plan.manual.includes('hingeScrewTemplate')){
    const widths=new Map(parts.map(part=>[part.id,part.width]));
    const marks=plan.operations.flatMap(op=>hingeBossScrews(op,widths.get(op.partId)));
    const rows=[['part_id','face','local_x_mm','local_y_mm','screw','method'],
      ...marks.map(mark=>[mark.partId,mark.face,mark.x,mark.y,mark.hardware,'mark through hinge; pilot to suit board'])];
    files['Hinge-cup-screw-template.csv']=strToU8('\uFEFF'+rows.map(row=>row.join(',')).join('\r\n'));
  }
  const cutPanels=cards.filter(card=>card.cut);
  if(cutPanels.length){
    for(const {part,width,height,operations} of cutPanels){
      const sheet={material:part.material,placements:[{part,x:0,y:0,set:1,copy:1}]};
      files['CNC-Panels/'+part.id+'-front.dxf']=strToU8(sheetDxf(sheet,width,height,core,'top'));
      if((part.rearRebate??part.rearGroove)?.face==='bottom'||operations.some(op=>op.setup==='back'))
        files['CNC-Panels/'+part.id+'-back.dxf']=strToU8(sheetDxf(sheet,width,height,core,'bottom'));
    }
    files['CNC-Panels/Setup.txt']=strToU8([
      'Millimetres. Match the DXF filename to the part_id on the card. CUT_PROFILES contains the finished outlines. STOCK_REFERENCE and PIECE_REFERENCE are positioning guides.',
      'Select drilling layers by diameter (D) and blind depth (Z). Back views are already mirrored left to right around the panel width.',
      ...(spec.backPanel?.type==='melamine-groove-4.5'?['GROOVE layers are face pocket boundaries. W is the slot width, Z is penetration into the face, L is intact wood between the rear edge and the groove. Preserve both side walls and register the reverse setup before cutting profiles. Use the selected router and a trial panel in CAM.']:spec.backPanel?['REBATE layers are closed pocket boundaries on their named working face. W is the band width from the rear edge. Z is the depth into that face. Clear the pocket to the open edges, assign the cutter and leads in CAM, and trial-fit the sheet before machining the full job.']:[]),
      'Machining-setups.csv, when present: front/back X and Y match their DXF views, Z starts at the working face and depth goes inward. Edge rows use the original local panel axes with Z measured from the bottom face. Use the inward vector for the separate horizontal setup.',
      'Open Workshop-cards.html in a browser to print or save as PDF. Dimensions are nominal finished sizes. Apply shop-specific kerf, trim and edge band allowances in the matching CAM or saw setup.',
      'Cut-inspection.csv gives finished dimensions, both equal target diagonals for rectangles, and numbered edge lengths for polygon profiles. Confirm tolerances against your shop setup.',
      'طابق كود القطعة مع اسم DXF. استخدم طبقة CUT_PROFILES للمحيط النهائي. الوجه B معكوس بالفعل، وحفر الحواف عملية أفقية مستقلة حسب المحور في جدول التثقيب.',
      'افتح Workshop-cards.html للطباعة أو الحفظ PDF. الأبعاد نهائية، واضبط بدل القص والتشذيب والتلبيس حسب ماكينة الورشة.',
      'ملف Cut-inspection.csv يبيّن مقاس القطرين المتساويين للقطعة المستطيلة، أو أطوال الحواف المرقّمة للقطعة المشكّلة بعد القص.'
    ].join('\r\n'));
  }
  const zikon=spec.joinery==='zikon-808',profile=zikon?zikon808:minifix;
  const minifixItem=code=>[profile.housing,profile.bolt,profile.insert,profile.cap].includes(code);
  const sametCodes=new Set(sametRunners.map(profile=>profile.code));
  const sametItems=plan.items.filter(it=>sametCodes.has(it.code));
  const pinItem=plan.items.find(it=>it.code===mesanShelfPin.code);
  const smartCodes=new Set([...smartSlideRunners.map(p=>p.code),...Object.values(smartLocks)]);
  const smartItems=plan.items.filter(it=>smartCodes.has(it.code));
  if(smartItems.length)files['SAMET-Smart-Slide.json']=strToU8(JSON.stringify({
    units:'mm',model:'SAMET Smart Slide Full Extension Soft Close Lock Fix',
    items:smartItems.map(item=>({...item,retailListing:starwoodSametListing(item.code)})),
    drawers:plan.runnerMounts.filter(m=>m.family==='concealed'),smartLocks,
    profiles:smartSlideRunners.filter(p=>smartItems.some(item=>item.code===p.code)),
    workshop:'Manual setup from the SAMET Lock-Fix sheet, pp. 6 and 10. Mark fastening points using the actual pair and locks. Prepare the rear hooks using the supplier template on the back face. Verify the bottom and drawer-box joints on the selected stock. Runner and lock drilling are not included in panel DXFs.',
    source:smartSlideDrawing
  },null,2));
  const shelfCode=code=>code===mesanShelfPin.code||code===ayderShelfPin.code;
  const blumItems=plan.items.filter(it=>!minifixItem(it.code)&&!sametCodes.has(it.code)&&!smartCodes.has(it.code)&&!shelfCode(it.code));
  if(blumItems.length){
    files['Blum-hardware.json']=strToU8(JSON.stringify({units:'mm',items:blumItems,
      sources:plan.sources.filter(url=>!profile.sources.includes(url)&&!sametRunners[0].sources.includes(url)&&url!==smartSlideDrawing&&
        ![mesanShelfPin.source,ayderShelfPin.source,ayderShelfPin.retailer].includes(url)),
      operations:plan.operations.filter(op=>!minifixItem(op.hardware)&&!shelfCode(op.hardware)),
      manual:plan.manual.filter(key=>!key.startsWith('minifix')&&!key.startsWith('shelfPin')&&key!=='atticTopJointReview'&&key!=='ayderShelfPinTemplate'&&key!=='sametRunnerTemplate'&&key!=='smartSlideTemplate')},null,2));
  }
  if(pinItem)files['MESAN-shelf-pins.json']=strToU8(JSON.stringify({
    units:'mm',...mesanShelfPin,quantity:pinItem.quantity,shelves:pinItem.quantity/4,
    faceOperations:plan.operations.filter(op=>op.hardware===mesanShelfPin.code),
    setup:'One position per modeled removable shelf. Press-fit four pins into the uprights and set the shelf on them. Verify diameter and blind depth on the actual stock and pin sample. The catalogue pin enters 8 mm, and the plan allows 0.2 mm additional bore depth.'
  },null,2));
  if(sametItems.length){
    const profiles=sametItems.map(sametItem=>{
      const sametRunner=sametRunners.find(candidate=>candidate.code===sametItem.code);
      return {
        units:'mm',profile:sametRunner.id,model:sametRunner.name,finish:'matte galvanized',
        purchasedSets:sametItem.quantity,sku:sametItem.code,retailListing:sametRunner.retailListing,nominalLengthMm:sametRunner.length,
        catalogueTravelMm:sametRunner.travel, ratedPairCapacityKg:sametRunner.capacityKg,
        profileHeightMm:sametRunner.height,sideClearancePerSideMm:sametRunner.sideClearance,
        minimumUsableDepthMm:sametRunner.minDepth,frontSetbackMm:sametRunner.frontSetback,
        drawerSideThicknessMm:sametRunner.sideThickness,
        recommendedScrewMm:sametRunner.screw,
        frontDatum:'Align both member setbacks to the drawer-box front plane in the closed assembly. The cabinet datum moves back with an inset box.',
        setup:'Use the physical rail as the drilling and fastening template. Fit and check the actual screws on a stock offcut. Verify clearances to existing bores and opposed fasteners in a shared panel. No runner screw holes are generated in CNC.',
        sources:sametRunner.sources
      };
    });
    const runnerFile=profiles.length===1?profiles[0]:{units:'mm',profiles};
    files['SAMET-runners.json']=strToU8(JSON.stringify(runnerFile,null,2));
  }
  if(sametItems.length||smartItems.length){
    files['SAMET-fitting-dimensions.csv']=strToU8(shopCsv([
      ['run','bay','drawer','box_bottom_id','left_upright','right_upright','sku','opening_width_mm','box_width_mm','box_depth_mm','usable_depth_mm','mounting'],
      ...plan.runnerMounts.map(m=>[m.run,m.bay,m.drawer,m.partId,m.leftPanel,m.rightPanel,m.sku,m.clearWidthMm,m.boxWidthMm,m.boxDepthMm,m.availableDepthMm,m.family==='concealed'?'under-box-lock-fix-template':'rail-template'])
    ]));
  }
  if(plan.edgeOperations.length){
    const lookup=new Map(parts.map(part=>[part.id,part]));
    const edges=plan.edgeOperations.map(op=>{
      const part=lookup.get(op.partId),{entry,axis}=edgeBoreFrame(op,part);
      return [part.id,part.quantity,op.edge,...entry,...axis,op.diameter,op.depth,op.hardware,op.role];
    });
    const rows=[['part_id','quantity','entry_edge','local_x_mm','local_y_mm','local_z_mm','local_axis_x','local_axis_y','local_axis_z','diameter_mm','depth_mm','bolt_code','operation'],...edges];
    files['Minifix-edge-bores.csv']=strToU8('\uFEFF'+rows.map(row=>row.join(',')).join('\r\n'));
    const joints=[['run','station','cam_part','cam_face','cam_x_mm','cam_y_mm','bolt_entry_edge','receiver_part','receiver_face','receiver_x_mm','receiver_y_mm'],
      ...plan.joints.map(({run,station,cam,passage,receiver})=>[
        run,station,cam.partId,cam.face,cam.x,cam.y,passage.edge,receiver.partId,receiver.face,receiver.x,receiver.y
      ])];
    files['Minifix-assembly-map.csv']=strToU8('\uFEFF'+joints.map(row=>row.join(',')).join('\r\n'));
    if(zikon){
      files['Zikon-808.json']=strToU8(JSON.stringify({units:'mm',profile:'zikon-808',sources:profile.sources,
        fittingFamily:'WOW Zikon 808 / 810',insertMaterial:'plastic',cover:{diameterMm:profile.cover.diameter,thicknessMm:profile.cover.thickness},
        items:plan.items.filter(it=>minifixItem(it.code)),faceOperations:plan.operations.filter(op=>minifixItem(op.hardware)),edgeOperations:plan.edgeOperations,
        boardThicknessMm:18,camDiameterMm:15,camDepthMm:13.5,camCenterFromJointMm:profile.offset,axisFromCamFaceMm:profile.axisFromCamFace,
        insertDiameterMm:profile.sleeve.seatDiameter,insertDepthMm:profile.sleeve.length,sleeve:profile.sleeve,
        edgeDiameterMm:8,edgeDepthMm:profile.edgeDepth,
        ...(spec.atticRoof?{jointScope:'upright-bottom-to-base',manual:['atticTopJointReview']}:{}),
        includesFixedShelves:plan.joints.some(j=>/(?:^|-)bay-\d+-shelf-\d+$/.test(j.cam.partId))},null,2));
      files['Minifix-setup.txt']=strToU8([
        'WOW Zikon 808 / 810 · cam, stud, plastic insert and cover · mm',
        'Cabinet adaptation for 18 mm stock. Verify the supplied plastic sleeve fits the Ø8 × 10 seat and retains the matching stud on an offcut of the same stock. Trial assemble before production.',
        'Machine broad faces on the named front/back setup. Use Minifix-edge-bores.csv for secondary individual-edge boring; the local entry coordinates and direction are explicit for each panel.',
        'Sleeve sockets are Ø8 × 10. Covered cam sockets are Ø15 × 13.5; the Ø8 edge passage stops within the cam pocket. Two fittings per joined edge. Opposed shelf inserts are staggered.',
        spec.atticRoof?'Zikon connects only the square lower end of each upright to the horizontal base. The pitched cap and its support cleats require separate fixing details from the workshop.':'The cabinet uses cams at both ends of each upright.',
        'Minifix-assembly-map.csv lists each part pair and front/rear location. Fit the covers after hand-tightening. The 5 x 50 mm screw in the table reference secures its separate 25 mm base.',
        'وصلات زيكون 808 لجسم الخزانة بسماكة 18 مم. تحقق من طقم العدة الفعلي على عينة من اللوح نفسه ثم جرّب التجميع.',
        'تجويف الكامة قطره 15 مم وعمقه 13.5 مم. تحقّق من ثبات الجلبة البلاستيكية المطابقة في تجويف 8 × 10 مم على قصاصة قبل القص. يفتح ثقب الحافة بقطر 8 مم داخل تجويف الكامة. ركّب الغطاء بعد الشد اليدوي.',
        spec.atticRoof?'تربط وصلات زيكون أسفل القوائم بالقاعدة الأفقية فقط. تحدّد الورشة تثبيت السقف المائل ودعاماته قبل التركيب.':'بعد القص استخدم جدول الحواف لضبط نقطة دخول الثقب واتجاهه في كل قطعة. تتزحزح تثبيتات الرفوف المتقابلة على القائم المشترك.'
      ].join('\r\n'));
    }else{
      files['Hafele-Minifix.json']=strToU8(JSON.stringify({units:'mm',items:plan.items.filter(it=>minifixItem(it.code)),
        sources:minifix.sources,faceOperations:plan.operations.filter(op=>minifixItem(op.hardware)),edgeOperations:plan.edgeOperations,
        housing:{diameterMm:15,nominalDepthMm:13.5,depthToleranceMm:[0,.5],edgeBoreCenterFromFaceMm:9},
        bolt:{edgeToPocketCenterMm:34,shaftBoreDiameterMm:7,pilotDiameterMm:minifix.pilotDiameter,threadLengthMm:8,shopPilotDepthMm:spec.joineryPilotDepth},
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
        'The 80 mm station layout is a project choice. S100 262.28.020 uses a Ø3 mm direct pilot. The Ø5 option requires the matching press-fit dowel. Re-export any earlier Ø5 direct plan. Stock-tested pilot depth: '+spec.joineryPilotDepth+' mm.'
      ].join('\r\n'));
    }
  }
  const accessories=[...purchased.map(p=>[p.item,p.partId||'',p.quantity,p.nominalWidthMm||'',p.nominalHeightMm||'']),
    ...plan.items.filter(p=>p.code!==ayderShelfPin.code).map(p=>[p.code,'',p.quantity,'',''])];
  if(accessories.length){
    const list=[['item','part_id','quantity','width_or_length_mm','height_mm'],...accessories];
    files['Shopping-list.csv']=strToU8('\uFEFF'+list.map(row=>row.join(',')).join('\r\n'));
  }
  return zipSync(files);
}
