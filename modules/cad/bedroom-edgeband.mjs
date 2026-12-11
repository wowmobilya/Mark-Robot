import {wardrobeFinishes} from './bedroom-wardrobe.mjs?v=589';

// Segment numbers are the local outline edges used by CAD side:0, side:1, etc.
// The wardrobe builder orders rectangular and tapered panel outlines alike.
function exposedSegments(id,returnRun,spec){
  const front=[0,'front'],rear=[2,'rear'],left=[3,'left end'],right=[1,'right end'];
  if(id==='top'&&spec.atticRoof)return [front,...(spec.back?[]:[rear])];
  if(id==='base'||id==='top'){
    const ends=spec.returnWing?[returnRun?right:left]:[left,right];
    return [front,...ends,...(spec.back?[]:[rear])];
  }
  if(/^bay-\d+-shelf-\d+$/.test(id))return spec.back?[front]:[front,rear];
  if(/^upright-\d+$|^bay-\d+-cubby-divider-\d+$/.test(id)){
    const jambTop=spec.atticRoof&&(id==='upright-1'||id==='upright-'+(spec.bays.length+1));
    return [[3,'front'],...(jambTop?[[2,'top']]:[]),...(spec.back?[]:[[1,'rear']])];
  }
  if(/^bay-\d+-roof-cleat-\d+$/.test(id))return [[0,'lower edge']];
  if(/^bay-\d+-(?:door-\d+|drawer-\d+-front)$/.test(id)){
    return [[0,'bottom'],right,[2,'top'],left];
  }
  if(/^bay-\d+-drawer-\d+-(?:side-\d+|box-front|back)$/.test(id))return [[2,'top rim']];
  if(id==='plinth-front')return spec.returnWing?[returnRun?right:left]:[left,right];
  if(id==='corner-front-cap')return [front];
  if(id==='corner-front-filler')return [left];
  if(id==='corner-return-filler')return [left];
  return [];
}

export function wardrobeEdgeBands(core,parts,spec){
  const edges=[];
  for(const part of parts){
    if(part.fabrication===false||part.finish==='raw-mdf'||!wardrobeFinishes.includes(part.finish))continue;
    const returnRun=part.id.startsWith('wing-');
    const id=returnRun?part.id.slice(5):part.id;
    const segments=exposedSegments(id,returnRun,spec);
    if(!segments.length)continue;
    const points=core.partVertices(part);
    for(const [index,side] of segments){
      const [x,y]=points[index],[nextX,nextY]=points[(index+1)%points.length];
      const length=Math.hypot(nextX-x,nextY-y);
      edges.push({id:part.id,index,side,x,y,nextX,nextY,finish:part.finish,
        thickness:part.thickness,quantity:part.quantity??1,length});
    }
  }
  return edges;
}

export function wardrobeEdgeBandCsv(core,parts,spec){
  const edges=wardrobeEdgeBands(core,parts,spec),groups=new Map();
  const rows=[['record','part_id','edge','cad_face','from_x_mm','from_y_mm','to_x_mm','to_y_mm','finish',
    'panel_thickness_mm','quantity','single_length_mm','net_m']];
  const mm=value=>Number(value.toFixed(3));
  for(const e of edges){
    const length=e.length*e.quantity,key=JSON.stringify([e.finish,e.thickness]);
    groups.set(key,(groups.get(key)??0)+length);
    rows.push(['edge',e.id,e.side,'side:'+e.index,mm(e.x),mm(e.y),mm(e.nextX),mm(e.nextY),
      e.finish,e.thickness,e.quantity,mm(e.length),(length/1000).toFixed(5)]);
  }
  for(const [key,length] of groups){
    const [finish,thickness]=JSON.parse(key);
    rows.push(['subtotal','','','','','','','',finish,thickness,'','',(length/1000).toFixed(5)]);
  }
  return rows.map(row=>row.map(cell=>'"'+String(cell).replaceAll('"','""')+'"').join(',')).join('\r\n');
}

export const wardrobeEdgeBandNotes=[
  'Kenar bandı / تلبيس الحواف / Edge banding',
  'Metraj, modeldeki bitmiş panel kenarlarından alınmıştır. Fire, makine baş-son payı ve bant kalınlığı için kesim telafisi eklenmemiştir. Kenar kodu, dekor, bant eni ve kalınlığı atölye tarafından seçilir.',
  'الأطوال الصافية محسوبة من حواف القطع في النموذج. يختار المشغل عرض الشريط وسماكته واللون المطابق، ويضيف بدل التشغيل والهدر وتعويض القص حسب الماكينة.',
  'Per-edge rows give local CAD endpoints and net lengths. Subtotals group by decor and panel thickness. Confirm exposed end panels at installation. Raw MDF, factory hardware, glazing, back sheets, concealed supports and internal joints are excluded.',
  'The dimensions are finished nominal dimensions. Select stock overwidth, actual decor match, adhesive, trim allowance and core cutting compensation with the shop. No tape thickness or product SKU is assumed.',
  'Supplier reference for Turkish PVC and ABS edge band options: https://www.romabant.com/kenar-bantlari'
].join('\r\n');
