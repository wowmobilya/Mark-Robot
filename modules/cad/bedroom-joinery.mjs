import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';
import {usableJambDepth} from './bedroom-rebate.mjs?v=591';
/* Panel-local coordinates in millimetres. X points from front to rear on an
   upright, Y from base to top, Z through the board from its bottom face. */
export const minifix={
  housing:'262.26.034',bolt:'262.28.020',pilotDiameter:3,sources:[
    'https://files.hafele.co.uk/catalogfiles/www/14CFC294.pdf',
    'https://files.hafele.co.uk/catalogfiles/www/14CFC299.pdf'
  ]
};
// Shared 808 / 810 fittings. Keep the original persisted profile ID and
// cabinet datums; the table's separate leg screw is not part of this joint.
export const zikon808={
  housing:'ZIKON-808-CAM',bolt:'ZIKON-808-STUD',insert:'ZIKON-808-INSERT',cap:'ZIKON-808-CAP',
  sources:['WOW Zikon 808 / 810 R14 hardware STEP and shared BOM (owner reference)',
    'https://www.samet.com.tr/uploads/katalog/files/15571333332762.pdf#page=152',
    'https://moparsa.com/wp-content/uploads/2025/05/tanitim-katalogu-2025.pdf#page=4',
    'https://meslek.meb.gov.tr/upload/dersmateryali/pdf/MIT2024MUI1216.pdf#page=125',
    'https://www.mesan.com.tr/Products/Detail?culture=tr&id=266'],
  cover:{diameter:18,thickness:.5},
  sleeve:{
    partNumber:3,sourcePart:'S_REAR_2_TOP_INSERT',material:'plastic',
    modelDiameter:7.8,length:10,seatDiameter:8,
    marketComparison:{sku:'SYM.DUBEL.810',barcode:'8699463511639',diameter:8,length:10,
      compatibility:'unverified',url:'https://www.starwoodyapimarket.com/sym-plastik-dubel-minifix-plastik-8x10-yerli'}
  },
  offset:28.272,axisFromCamFace:6.372,edgeDepth:30.472
};
export function edgeBoreFrame(op,part){
  if(op.edge==='xMin')return {entry:[0,op.y,op.z],axis:[1,0,0]};
  if(op.edge==='xMax')return {entry:[part.width,op.y,op.z],axis:[-1,0,0]};
  if(op.edge==='yMin')return {entry:[op.x,0,op.z],axis:[0,1,0]};
  return {entry:[op.x,part.height,op.z],axis:[0,-1,0]};
}
export function validJoinerySpec(spec){
  return [undefined,'none','minifix-15','zikon-808'].includes(spec.joinery)&&
    (spec.joineryShelves===undefined||typeof spec.joineryShelves==='boolean')&&
    (spec.joineryPilotDepth===undefined||Number.isFinite(spec.joineryPilotDepth));
}
const mm=n=>Math.round(n*1000)/1000;
export function joinsEdgeBore(op,hole,stock){
  if(op.partId!==hole.partId)return false;
  const radius=op.diameter/2,edgeRadius=hole.diameter/2;
  const lowZ=op.face==='bottom'?0:stock.thickness-op.depth,highZ=op.face==='bottom'?op.depth:stock.thickness;
  if(hole.z+edgeRadius<lowZ||hole.z-edgeRadius>highZ)return false;
  const {entry:[x,y],axis:[dx,dy]}=edgeBoreFrame(hole,stock);
  const travel=Math.max(0,Math.min(hole.depth,(op.x-x)*dx+(op.y-y)*dy));
  return Math.hypot(op.x-x-dx*travel,op.y-y-dy*travel)<radius+edgeRadius+.001;
}
export function wardrobeJoinery(spec,parts){
  const plan={operations:[],edgeOperations:[],joints:[],items:[],issues:[],manual:[],sources:[]};
  const zikon=spec.joinery==='zikon-808',profile=zikon?zikon808:minifix;
  if(!zikon&&spec.joinery!=='minifix-15')return plan;
  const offset=zikon?zikon808.offset:34,axis=zikon?zikon808.axisFromCamFace:9;
  const diameter=zikon?zikon808.sleeve.seatDiameter:minifix.pilotDiameter,edgeDiameter=zikon?8:7,edgeDepth=zikon?zikon808.edgeDepth:34;
  plan.sources=profile.sources;plan.manual=zikon?['minifixEdge','minifixLayout']:['minifixEdge','minifixPilot','minifixLayout'];
  const byId=new Map(parts.map(part=>[part.id,part])),base=byId.get('base'),top=byId.get('top');
  const pilot=zikon?zikon808.sleeve.length:spec.joineryPilotDepth;
  if(!(Number.isFinite(pilot)&&pilot>=8&&pilot<=16)){
    plan.issues.push({code:'joineryPilotDepth',partId:'base',bay:1});return plan;
  }
  const stock=part=>part?.type==='panel'&&part.fabrication!==false&&part.thickness===18;
  const issue=(id,bay)=>plan.issues.push({code:'joineryStock',partId:id,bay});
  const orientation=(part,rotation)=>part?.pose?.rotation?.every((v,i)=>v===rotation[i])&&part.pose.rotation.length===3;
  const attic=spec.atticRoof;
  function atticJambFits(part){
    if(!part||part.fabrication===false||part.thickness!==18||part.pose?.origin?.length!==3||base.pose?.origin?.length!==3||
       ![...part.pose.origin,...base.pose.origin,base.width,base.height,part.width,part.height].every(Number.isFinite))return false;
    const [x,y,z]=part.pose.origin.map((v,i)=>v-base.pose.origin[i]);
    if(Math.abs(z-base.thickness)>.001||x<-.001||x+part.thickness>base.width+.001||
       y<-.001||y+part.width>base.height+.001)return false;
    if(['left','right'].includes(attic.lowSide))return stock(part);
    if(!['back','front'].includes(attic.lowSide)||part.type!=='outline'||part.points?.length!==4||
       !part.points.every(point=>Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)))return false;
    const [a,b,c,d]=part.points;
    // Both the Ø15 cup and the full stud passage lie in this unbroken strip.
    return a[0]===0&&a[1]===0&&b[0]===part.width&&b[1]===0&&c[0]===part.width&&d[0]===0&&
      Math.max(c[1],d[1])===part.height&&Math.min(c[1],d[1])>Math.max(offset+7.5,edgeDepth);
  }
  function addJoint(cam,receiver,passage,station){
    plan.operations.push(cam,receiver);
    plan.edgeOperations.push(passage);
    plan.joints.push({run:'main',cam,receiver,passage,station});
  }
  if(attic){
    plan.manual.push('atticTopJointReview');
    if(!zikon||spec.endAngle||spec.returnWing||spec.bays.some((_,i)=>bridgedLoft(spec.bays,i))){
      issue('top',1);return plan;
    }
  }
  if(!stock(base)||!orientation(base,[0,0,0])||(!attic&&(!stock(top)||!orientation(top,[0,0,0])))){issue('base',1);return plan;}
  for(let i=0;i<=spec.bays.length;i++){
    const part=byId.get('upright-'+(i+1)),bay=Math.max(1,i);
    if(!orientation(part,[90,0,90])||!(attic?atticJambFits(part):stock(part))||part.width<=175||part.height<=83){issue('upright-'+(i+1),bay);continue;}
    // The inside faces conceal cams in the two outer sides. A shared upright
    // is machined once, from the bay on its +local Z side.
    const camFace=i===spec.bays.length?'bottom':'top',z=camFace==='bottom'?axis:part.thickness-axis;
    const stations=[[base,'yMin',offset,'top']];
    if(!attic){
      const upperMate=bridgedLoft(spec.bays,i-1)?byId.get('bay-'+i+'-shelf-'+spec.bays[i-1].shelves):top;
      if(!stock(upperMate)){issue(part.id,bay);continue;}
      stations.push([upperMate,'yMax',part.height-offset,'bottom']);
    }
    for(const x of [80,usableJambDepth(part)-80]){
      for(const [mate,edge,camY,face] of stations){
        const mateX=part.pose.origin[0]+z-mate.pose.origin[0],mateY=part.pose.origin[1]+x-mate.pose.origin[1];
        const entryWorldZ=part.pose.origin[2]+(edge==='yMax'?part.height:0);
        const mateWorldZ=mate.pose.origin[2]+(face==='top'?mate.thickness:0);
        if(Math.abs(entryWorldZ-mateWorldZ)>.001||mateX<=diameter/2||mateX>=mate.width-diameter/2||mateY<=diameter/2||mateY>=mate.height-diameter/2){
          issue(part.id,bay);continue;
        }
        // The edge passage intentionally opens into this joint's cam pocket.
        addJoint(
          {partId:part.id,face:camFace,x:mm(x),y:mm(camY),diameter:15,depth:13.5,hardware:profile.housing,role:'minifix-cam'},
          {partId:mate.id,face,x:mm(mateX),y:mm(mateY),diameter,depth:pilot,hardware:zikon?profile.insert:profile.bolt,role:zikon?'minifix-insert':'minifix-pilot'},
          {partId:part.id,edge,x:mm(x),z,diameter:edgeDiameter,depth:edgeDepth,hardware:profile.bolt,role:'minifix-bolt-passage'},
          x<part.width/2?'front':'rear');
      }
    }
  }
  const fixedShelves=parts.filter(part=>part.shelfRole==='fixed');
  if(zikon&&!attic&&fixedShelves.length){
    const uprights=parts.filter(part=>/^upright-\d+$/.test(part.id));
    for(const shelf of fixedShelves){
      const [sx,sy,sz]=shelf.pose.origin,bay=Number(shelf.id.split('-')[1]);
      if(!stock(shelf)||!orientation(shelf,[0,0,0])){issue(shelf.id,bay);continue;}
      for(const left of [true,false]){
        const edge=left?'xMin':'xMax',wx=sx+(left?0:shelf.width);
        const mate=uprights.find(p=>Math.abs(p.pose.origin[0]+(left?p.thickness:0)-wx)<.001&&
          p.pose.origin[2]<=sz&&sz+shelf.thickness<=p.pose.origin[2]+p.height+.001);
        if(!mate){issue(shelf.id,bay);continue;}
        // Stagger opposed inserts in a shared partition. Two 10 mm sockets at
        // identical coordinates would meet through the 18 mm board.
        const inset=left?64:96;
        for(const y of [inset,shelf.height-inset]){
          const cam={partId:shelf.id,face:'bottom',x:mm(left?offset:shelf.width-offset),y:mm(y),
            diameter:15,depth:13.5,hardware:profile.housing,role:'minifix-cam'};
          const insert={partId:mate.id,face:left?'top':'bottom',x:mm(sy+y-mate.pose.origin[1]),y:mm(sz+axis-mate.pose.origin[2]),
            diameter,depth:pilot,hardware:profile.insert,role:'minifix-insert'};
          addJoint(cam,insert,{partId:shelf.id,edge,y:mm(y),z:axis,diameter:edgeDiameter,
            depth:edgeDepth,hardware:profile.bolt,role:'minifix-bolt-passage'},y<shelf.height/2?'front':'rear');
        }
      }
    }
    // A bridge shelf may itself receive an upright. Verify all additional bores
    // against both broad faces, through-bores and the cross-bore envelopes.
    const seenByPart=new Map();
    const edgesByPart=new Map();
    for(const edge of plan.edgeOperations){
      if(!edgesByPart.has(edge.partId))edgesByPart.set(edge.partId,[]);
      edgesByPart.get(edge.partId).push(edge);
    }
    for(const op of plan.operations){
      const p=byId.get(op.partId),r=op.diameter/2;
      if(!seenByPart.has(p.id))seenByPart.set(p.id,[]);
      const seen=seenByPart.get(p.id);
      if(op.x<=r||op.x+r>=p.width||op.y<=r||op.y+r>=p.height||
         seen.some(other=>(other.face===op.face||other.depth+op.depth>=p.thickness)&&Math.hypot(other.x-op.x,other.y-op.y)<(other.diameter+op.diameter)/2)||
         (op.role!=='minifix-cam'&&(edgesByPart.get(p.id)||[]).some(hole=>joinsEdgeBore(op,hole,p)))){
        plan.issues.push({code:'drillConflict',partId:p.id,bay:1});break;
      }
      seen.push(op);
    }
  }
  // Other existing through-bores may not share one of the cam or bolt envelopes.
  for(const op of plan.operations){
    const stock=byId.get(op.partId);
    if(stock.holes?.some(h=>Math.hypot(h.x-op.x,h.y-op.y)<(h.diameter+op.diameter)/2+.001)){
      plan.issues.push({code:'drillConflict',partId:op.partId,bay:1});
    }
  }
  for(const edge of plan.edgeOperations){
    const stock=byId.get(edge.partId);
    if(stock.holes?.some(h=>joinsEdgeBore({...h,partId:stock.id,face:'bottom',depth:stock.thickness},edge,stock))){
      plan.issues.push({code:'drillConflict',partId:stock.id,bay:1});
    }
  }
  if(plan.issues.length){plan.operations=[];plan.edgeOperations=[];plan.joints=[];return plan;}
  plan.items=(zikon?[profile.housing,profile.bolt,profile.insert,profile.cap]:[profile.housing,profile.bolt]).map(code=>({code,quantity:plan.edgeOperations.length}));
  return plan;
}
