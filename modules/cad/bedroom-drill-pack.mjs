import {edgeBoreFrame} from './bedroom-joinery.mjs?v=592';
import {zipSync,strToU8} from '../../vendor/fflate/0.8.4/browser.mjs';
import {sheetDxf,sheetDrills,sheetRebates,sheetGrooves} from '../../cad-sheet-layout.mjs?v=592';

function csv(cells){
  return cells.map(row=>row.map(v=>{
    const value=typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:String(v??'');
    return '"'+value.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
}
export function drillSheetPack(sheet,width,height,core,index){
  const drills=sheetDrills(sheet,width),rebates=sheetRebates(sheet,width),grooves=sheetGrooves(sheet,width);
  const edgeRows=[['piece','part_id','part_name','set','copy','edge','entry_x_panel_mm','entry_y_panel_mm','entry_z_panel_mm','axis_inward','diameter_mm','depth_mm','hardware','role']];
  sheet.placements.forEach(({part,set,copy},index)=>{
    for(const op of part.edgeDrilling||[]){
      const {entry,axis}=edgeBoreFrame(op,part);
      const direction=axis[0]?(axis[0]>0?'+X':'-X'):(axis[1]>0?'+Y':'-Y');
      edgeRows.push([index+1,part.id,part.name,set,copy,op.edge,...entry,direction,op.diameter,op.depth,op.hardware,op.role]);
    }
  });
  if(!drills.length&&!rebates.length&&!grooves.length&&edgeRows.length===1)throw Error('badGeometry');
  const file='sheet-'+index;
  const rows=[['piece','part_id','part_name','set','copy','hardware','role','face','panel_x_mm','panel_y_mm','setup_x_mm','setup_y_mm','diameter_mm','depth_mm']];
  for(const op of drills)rows.push([op.piece,op.partId,op.name,op.set,op.copy,op.hardware,op.role,op.face,op.x,op.y,op.setupX,op.setupY,op.diameter,op.depth]);
  const back=[...drills,...rebates,...grooves].some(op=>op.face==='bottom');
  const files={
    [file+'-front.dxf']:strToU8(sheetDxf(sheet,width,height,core,'top')),
    'drilling.csv':strToU8('\uFEFF'+csv(rows)),
    'setup.txt':strToU8([
      'Mark CAD · Panel drilling · '+file,'Sheet (mm): '+width+' x '+height+'; thickness '+sheet.thickness+' mm.',
      'DRAWING UNITS: millimetres. DXF circles mark bore centre and diameter. Depth is measured into the material from the named face. Assign blind drilling in CAM; the circles do not encode a machine toolpath.',
      'TOP setup: panel local +Z face up, origin lower-left. STOCK_REFERENCE and PIECE_REFERENCE are positioning guides. CUT_PROFILES is the final through-cut layer.',
      back?'BOTTOM setup: before cutting profiles flip the WHOLE intact sheet left-to-right about its vertical centre line; Xback = sheet width - Xfront, Y unchanged. Register the sheet using the same stock edges. The back file is already mirrored. Drill its BOTTOM machining layers; return the sheet to TOP for final cuts.':'Single-face drilling. No back setup required.',
      'BLUM / MINIFIX / MESAN layers (TOP or BOTTOM): D = cutting diameter, Z = positive blind depth. Confirm fixture registration and CAM tooling against a test piece.',
      ...(grooves.length?['GROOVE: closed band on the indicated face. W is the finished slot width, Z is the blind depth, L is the wood retained from the rear edge to the nearest groove wall. Assign tooling and leads in CAM and mill before contour cuts.']:[]),
      'الحفر الأعمى بالمليمتر من سطح الوجه المحدد. D قطر الثقب وZ عمقه. حدّد عمليات الحفر في CAM. حدود STOCK_REFERENCE وPIECE_REFERENCE للمحاذاة.',
      back?'اقلب اللوح كاملًا يمينًا ويسارًا قبل قص القطع. ملف الظهر معكوس مسبقًا حول عرض اللوح. بعد حفر الوجهين أعد اللوح لوضعه الأمامي ثم قص المحيط.':'جميع الثقوب في الوجه الأمامي.',
    ].join('\r\n'))
  };
  if(back)files[file+'-back.dxf']=strToU8(sheetDxf(sheet,width,height,core,'bottom'));
  if(rebates.length)files['rebate-pockets.csv']=strToU8('\uFEFF'+csv([
    ['part_id','set','copy','face','local_edge','setup_x_min','setup_y_min','setup_x_max','setup_y_max','width_from_rear_mm','cut_depth_from_face_mm','local_start_inset_mm','local_end_inset_mm'],
    ...rebates.map(r=>[r.partId,r.set,r.copy,r.face,r.edge,r.xMin,r.yMin,r.xMax,r.yMax,r.recessMm,r.overlapMm,r.startInsetMm??0,r.endInsetMm??0])
  ]));
  if(grooves.length)files['groove-pockets.csv']=strToU8('\uFEFF'+csv([
    ['part_id','set','copy','face','local_rear_edge','setup_x_min','setup_y_min','setup_x_max','setup_y_max','groove_width_mm','groove_depth_from_face_mm','intact_rear_land_mm'],
    ...grooves.map(r=>[r.partId,r.set,r.copy,r.face,r.edge,r.xMin,r.yMin,r.xMax,r.yMax,r.grooveWidthMm,r.grooveDepthMm,r.rearLandMm])
  ]));
  if(edgeRows.length>1){
    files['edge-drilling.csv']=strToU8('\uFEFF'+csv(edgeRows));
    files['edge-setup.txt']=strToU8('Secondary setup on individual finished-size panels. All coordinates are panel-local millimetres. X from local x=0. Z from the bottom face. Minimum edges drill toward the positive named axis, maximum edges toward its negative direction. Confirm the front, orientation, drill stop and registration on a test panel.\r\nعملية منفصلة على حافة كل قطعة بعد القص. الإحداثيات من مرجع القطعة بالمليمتر. الارتفاع من الوجه السفلي. تحقّق من اتجاه الحافة وحاجز العمق على عينة.');
  }
  return zipSync(files);
}
