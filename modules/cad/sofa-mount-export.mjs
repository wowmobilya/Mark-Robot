import {buildSofa} from './sofa-design.mjs?v=614';
import {mountSpecs} from './sofa-mounts.mjs?v=614';

// Rebuild the saved design instead of trusting the current cards. Translations
// vary by locale, and the order of parts can change when the user edits a set.
function verifySnapshot(core,design,model){
  const {parts}=buildSofa(core,key=>key,design);
  const actual=new Map(model.map(p=>[p.id,p]));
  function geometry(p){
    const {name,material,furnitureUnit,...part}=p;
    return JSON.stringify([furnitureUnit?.id,part]);
  }
  if(parts.length!==model.length||parts.some(p=>!actual.has(p.id)||
    geometry(core.validatePart(p))!==geometry(actual.get(p.id))))throw Error('invalidProject');
}

const mm=n=>Number(n.toFixed(6));

// A superposed assembly view, never part of the cut profiles or sheet nesting.
// Work in the deck's own axes, keeping the +Y rear direction even on returns.
function reviewDxf(deck,plates,mark){
  const layers=[['0',7],['REF_DECK',8],['REF_MOUNT',4],['REF_APERTURE_NO_DRILL',1],['REF_AXES',3]];
  const pairs=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',
    0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',5,'2',330,'0',100,'AcDbSymbolTable',70,layers.length];
  let handle=256;
  const next=()=>(handle++).toString(16).toUpperCase();
  for(const [layer,color] of layers)pairs.push(0,'LAYER',5,next(),330,'2',100,'AcDbSymbolTableRecord',
    100,'AcDbLayerTableRecord',2,layer,70,0,62,color,6,'CONTINUOUS');
  pairs.push(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
  function entity(kind,layer,type,...values){
    pairs.push(0,kind,5,next(),100,'AcDbEntity',8,layer,100,type,...values);
  }
  function polyline(layer,points){
    entity('LWPOLYLINE',layer,'AcDbPolyline',90,points.length,70,1);
    for(const [x,y] of points)pairs.push(10,mm(x),20,mm(y));
  }
  function circle(layer,x,y,r){
    entity('CIRCLE',layer,'AcDbCircle',10,mm(x),20,mm(y),30,0,40,r);
  }
  polyline('REF_DECK',deck.points);
  const {origin:[ox,oy],rotation:[,,angle]}=deck.pose;
  const a=Math.round(Math.cos(angle*Math.PI/180)),b=Math.round(Math.sin(angle*Math.PI/180));
  for(const plate of plates){
    const [px,py]=plate.pose.origin;
    const x0=a*(px-ox)+b*(py-oy),y0=a*(py-oy)-b*(px-ox);
    const {width:w,height:h,diameter:d}=plate;
    if(plate.type==='circle')circle('REF_MOUNT',x0+d/2,y0+d/2,d/2);
    else polyline('REF_MOUNT',[[x0,y0],[x0+w,y0],[x0+w,y0+h],[x0,y0+h]]);
    for(const [index,hole] of plate.holes.entries()){
      const x=x0+hole.x,y=y0+hole.y,r=hole.diameter/2;
      circle('REF_APERTURE_NO_DRILL',x,y,r);
      for(const [dx,dy] of [[r+1,0],[0,r+1]])entity('LINE','REF_AXES','AcDbLine',
        10,mm(x-dx),20,mm(y-dy),30,0,11,mm(x+dx),21,mm(y+dy),31,0);
      mark(plate.id,index+1,mm(x),mm(y),mm(ox+a*x-b*y),mm(oy+b*x+a*y),hole.diameter);
    }
  }
  pairs.push(0,'ENDSEC',0,'EOF');
  return pairs.join('\r\n')+'\r\n';
}

export function writeMountReview({core,design,model,manifest,put,csv,instructions}){
  if(!design?.mounts)throw Error('invalidProject');
  verifySnapshot(core,design,model);
  const rows=[['unit','deck','product_code','product','height_mm','unit_leg_qty','plate','aperture','deck_x_mm',
    'deck_y_mm','world_x_mm','world_y_mm','deck_yaw_deg','fitting_diameter_mm','wood_pilot_mm','wood_depth_mm','source']];
  const path='review/mounts.csv',items=[];
  for(const [key,{code,height}] of Object.entries(design.mounts)){
    const unit='unit-'+key,deck=model.find(p=>p.id===unit+'-core-seatDeck-0');
    const plates=model.filter(p=>p.id.startsWith(unit+'-hardware-emaks-plate-'));
    if(!deck||!plates.length)throw Error('invalidProject');
    const {name,source}=mountSpecs[code],angle=deck.pose.rotation[2];
    const drawing='review/'+unit+'-'+code+'.dxf';
    put(drawing,reviewDxf(deck,plates,(plate,index,x,y,wx,wy,diameter)=>{
      rows.push([unit,deck.id,code,name,height,plates.length,plate,index,x,y,wx,wy,angle,diameter,'','',source]);
    }));
    items.push({unit,deck:deck.id,code,name,height,source,quantity:plates.length,drawing,origin:deck.pose.origin,yaw:angle});
    if(!manifest.sources.includes(source))manifest.sources.push(source);
  }
  if(!items.length)return;
  manifest.mounts={path,items,reviewRequired:true,woodDrilling:null,axes:'Deck bounding box front left, +X right, +Y rear, viewed from above'};
  put(path,csv(rows));
  instructions.push(
    'review/ · راجع مواضع الأرجل والأحمال على عينة. المرجع من أعلى، من الزاوية الأمامية اليسرى لمستطيل اللوح، X يميناً وY للخلف. الأقطار تخص فتحات العُدّة فقط. قطر وعمق حفر الخشب غير محددين.',
    'review/ · Yerleşimi ve yükü numunede doğrulayın. Üstten görünüşte başlangıç tabla sınır kutusunun sol ön köşesidir. X sağa, Y arkaya gider. Çaplar yalnızca ayak bağlantısına aittir. Ahşap delik çapı ve derinliği belirtilmemiştir.',
    'review/ · Verify leg placement and load on a sample. Top view from deck bounding box front left, X right and Y rear. Fitting apertures only. No wood pilot diameter or depth specified. Do not machine from these drawings.'
  );
}
