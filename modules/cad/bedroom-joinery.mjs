import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';
/* Panel-local coordinates in millimetres. X points from front to rear on an
   upright, Y from base to top, Z through the board from its bottom face. */
export const minifix={
  housing:'262.26.034',bolt:'262.28.020',sources:[
    'https://files.hafele.co.uk/catalogfiles/www/14CFC294.pdf',
    'https://files.hafele.co.uk/catalogfiles/www/14CFC299.pdf'
  ]
};
export function validJoinerySpec(spec){
  return [undefined,'none','minifix-15'].includes(spec.joinery)&&
    (spec.joineryPilotDepth===undefined||Number.isFinite(spec.joineryPilotDepth));
}
const mm=n=>Math.round(n*1000)/1000;
export function joinsEdgeBore(op,hole,stock){
  if(op.partId!==hole.partId)return false;
  const radius=op.diameter/2,edgeRadius=hole.diameter/2;
  const lowZ=op.face==='bottom'?0:stock.thickness-op.depth,highZ=op.face==='bottom'?op.depth:stock.thickness;
  if(hole.z+edgeRadius<lowZ||hole.z-edgeRadius>highZ)return false;
  const lowY=hole.edge==='yMin'?0:stock.height-hole.depth,highY=hole.edge==='yMin'?hole.depth:stock.height;
  const dy=Math.max(0,lowY-op.y,op.y-highY);
  return dy<=radius&&Math.hypot(op.x-hole.x,dy)<radius+edgeRadius+.001;
}
export function wardrobeJoinery(spec,parts){
  const plan={operations:[],edgeOperations:[],items:[],issues:[],manual:[],sources:[]};
  if(spec.joinery!=='minifix-15')return plan;
  plan.sources=minifix.sources;plan.manual=['minifixEdge','minifixPilot','minifixLayout'];
  const byId=new Map(parts.map(part=>[part.id,part])),base=byId.get('base'),top=byId.get('top');
  const pilot=spec.joineryPilotDepth;
  if(!(Number.isFinite(pilot)&&pilot>=8&&pilot<=16)){
    plan.issues.push({code:'joineryPilotDepth',partId:'base',bay:1});return plan;
  }
  const stock=part=>part?.type==='panel'&&part.fabrication!==false&&part.thickness===18;
  const issue=(id,bay)=>plan.issues.push({code:'joineryStock',partId:id,bay});
  const orientation=(part,rotation)=>part?.pose?.rotation?.every((v,i)=>v===rotation[i])&&part.pose.rotation.length===3;
  if(!stock(base)||!stock(top)||![base,top].every(p=>orientation(p,[0,0,0]))){issue('base',1);return plan;}
  for(let i=0;i<=spec.bays.length;i++){
    const part=byId.get('upright-'+(i+1)),bay=Math.max(1,i);
    if(!stock(part)||!orientation(part,[90,0,90])||part.width<=175||part.height<=83){issue('upright-'+(i+1),bay);continue;}
    // The inside faces conceal cams in the two outer sides. A shared upright
    // is machined once, from the bay on its +local Z side.
    const camFace=i===spec.bays.length?'bottom':'top',z=9;
    const upperMate=bridgedLoft(spec.bays,i-1)?byId.get('bay-'+i+'-shelf-'+spec.bays[i-1].shelves):top;
    if(!stock(upperMate)){issue(part.id,bay);continue;}
    for(const x of [80,part.width-80]){
      for(const [mate,edge,camY,face] of [[base,'yMin',34,'top'],[upperMate,'yMax',part.height-34,'bottom']]){
        const mateX=part.pose.origin[0]+z-mate.pose.origin[0],mateY=part.pose.origin[1]+x-mate.pose.origin[1];
        const entryWorldZ=part.pose.origin[2]+(edge==='yMax'?part.height:0);
        const mateWorldZ=mate.pose.origin[2]+(face==='top'?mate.thickness:0);
        if(Math.abs(entryWorldZ-mateWorldZ)>.001||mateX<=2.5||mateX>=mate.width-2.5||mateY<=2.5||mateY>=mate.height-2.5){
          issue(part.id,bay);continue;
        }
        plan.operations.push({partId:part.id,face:camFace,x:mm(x),y:mm(camY),diameter:15,depth:13.5,hardware:minifix.housing,role:'minifix-cam'},
          {partId:mate.id,face,x:mm(mateX),y:mm(mateY),diameter:5,depth:pilot,hardware:minifix.bolt,role:'minifix-pilot'});
        // Stop in the centre of the open cam pocket. The intersecting volumes
        // make a continuous path for the Ø7 head; this is intentionally one joint.
        plan.edgeOperations.push({partId:part.id,edge,x:mm(x),z,diameter:7,depth:34,hardware:minifix.bolt,role:'minifix-bolt-passage'});
      }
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
  if(plan.issues.length){plan.operations=[];plan.edgeOperations=[];return plan;}
  plan.items=[minifix.housing,minifix.bolt].map(code=>({code,quantity:plan.edgeOperations.length}));
  return plan;
}
