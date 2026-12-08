import {zipSync,strToU8} from '../../vendor/fflate/0.8.4/browser.mjs';
import {sheetDxf,sheetDrills} from '../../cad-sheet-layout.mjs?v=536';

function csv(cells){
  return cells.map(row=>row.map(v=>{
    const value=typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:String(v??'');
    return '"'+value.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
}
export function drillSheetPack(sheet,width,height,core,index){
  const drills=sheetDrills(sheet,width);
  if(!drills.length)throw Error('badGeometry');
  const file='sheet-'+index;
  const rows=[['piece','part_id','part_name','set','copy','hardware','role','face','panel_x_mm','panel_y_mm','setup_x_mm','setup_y_mm','diameter_mm','depth_mm']];
  for(const op of drills)rows.push([op.piece,op.partId,op.name,op.set,op.copy,op.hardware,op.role,op.face,op.x,op.y,op.setupX,op.setupY,op.diameter,op.depth]);
  const back=drills.some(op=>op.face==='bottom');
  const files={
    [file+'-front.dxf']:strToU8(sheetDxf(sheet,width,height,core,'top')),
    'drilling.csv':strToU8('\uFEFF'+csv(rows)),
    'setup.txt':strToU8([
      'Mark CAD · Blum · '+file,'Sheet (mm): '+width+' x '+height+'; thickness '+sheet.thickness+' mm.',
      'DRAWING UNITS: millimetres. DXF circles mark bore centre and diameter. Depth is measured into the material from the named face. Assign blind drilling in CAM; the circles do not encode a machine toolpath.',
      'TOP setup: panel local +Z face up, origin lower-left. STOCK_REFERENCE and PIECE_REFERENCE are positioning guides. CUT_PROFILES is the final through-cut layer.',
      back?'BOTTOM setup: before cutting profiles flip the WHOLE intact sheet left-to-right about its vertical centre line; Xback = sheet width - Xfront, Y unchanged. Register the sheet using the same stock edges. The back file is already mirrored. Drill its BLUM_BOTTOM layers; return the sheet to TOP for final cuts.':'Single-face drilling. No back setup required.',
      'BLUM_TOP_D…_Z… and BLUM_BOTTOM_D…_Z…: D = cutting diameter, Z = positive blind depth. Confirm fixture registration and CAM tooling against a test piece.',
      'الحفر الأعمى بالمليمتر من سطح الوجه المحدد. D قطر الثقب وZ عمقه. حدّد عمليات الحفر في CAM. حدود STOCK_REFERENCE وPIECE_REFERENCE للمحاذاة.',
      back?'اقلب اللوح كاملًا يمينًا ويسارًا قبل قص القطع. ملف الظهر معكوس مسبقًا حول عرض اللوح. بعد حفر الوجهين أعد اللوح لوضعه الأمامي ثم قص المحيط.':'جميع الثقوب في الوجه الأمامي.',
    ].join('\r\n'))
  };
  if(back)files[file+'-back.dxf']=strToU8(sheetDxf(sheet,width,height,core,'bottom'));
  return zipSync(files);
}
