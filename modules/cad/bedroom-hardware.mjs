import {wardrobeJoinery,joinsEdgeBore} from './bedroom-joinery.mjs?v=570';
import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';
import {mesanShelfPin,shelfPinStations} from './bedroom-shelf-pin.mjs?v=573';
const hinge='blum-clip-110-inserta',runner='blum-230m4500';
const hingeSources=[
  'https://d2.blum.com/services/BEC003/clp0001-td-032_td_dok_bau_%24sen_%24aof_%24v4.pdf#page=3',
  'https://d2.blum.com/services/BEC003/concealedhinges_ep_dok_bus_%24sen-us_%24aof_%24v17.pdf',
  'https://shop-ua.blum.com/catalog/clip-montazhni-planky/174h7100edueplv500ni',
  'https://publications.blum.com/2024/catalogue/en/718/'
];
const runnerSources=[
  'https://d2.blum.com/services/BEC003/me193535_fl_dok_bau_%24sen-ca_%24aof_%24v1.pdf#page=2',
  'https://drawerdepot.com/uploaded_pdfs/Standard230M12InchWhite/Blum_standard%20pdf.pdf#page=4',
  'https://publications.blum.com/2024/catalogue/en/426/'
];
const samet46={
  height:46,sideClearance:13,frontSetback:2,sideThickness:18,
  screw:{diameter:3.5,length:16},
  sources:[
    'https://www.samet.com.tr/uploads/products/files/1600952871761e.pdf',
    'https://www.samet.com.tr/uploads/katalog/files/163307485803f2.pdf#page=51'
  ]
};
// Each entry is the matte, galvanised, full-extension 46 mm SKU in SAMET's catalogue.
export const sametRunners=[
  [250,'11661451000'],[300,'11661452000'],[350,'11661453000'],[400,'11661454000'],[450,'11661455000'],
  [500,'11661456000'],[550,'11661457000'],[600,'11661458000'],[650,'11661459000'],[700,'11661460000']
].map(([length,code])=>({...samet46,id:'samet-so-class-46-'+length,code,length,minDepth:length+3,
  name:'SAMET SO CLASS · 46 × '+length+' mm'}));
const sametById=new Map(sametRunners.map(profile=>[profile.id,profile]));
export const findSametRunner=id=>sametById.get(id);
export function validWardrobeSelection(value){
  if(value===undefined)return true;
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  if(Object.keys(value).some(key=>!['hinge','runner','runnerPilotDepth','shelfSupport'].includes(key)))return false;
  return [undefined,'none',hinge].includes(value.hinge)&&([undefined,'none',runner].includes(value.runner)||sametById.has(value.runner))&&
    [undefined,'none',mesanShelfPin.id].includes(value.shelfSupport)&&
    (value.runnerPilotDepth===undefined||Number.isFinite(value.runnerPilotDepth));
}
export function fitsWardrobeRunner(bodyDepth){
  // Inset drawer face, 18 mm, with the box front 4 mm farther back.
  return bodyDepth-22>=453;
}
export function wardrobeHingeCount(door){
  const kg=door.width*door.height*door.thickness*800/1e9+0.5;
  if(door.width>600.000001||door.thickness!==18)return 0;
  const threshold=[[750,6,2],[1500,12,3],[2100,17,4],[2500,22,5]];
  return threshold.find(([height,weight])=>door.height<=height&&kg<=weight)?.[2]??0;
}
const mm=n=>Math.round(n*1000)/1000;
export function buildWardrobeHardware(spec,parts){
  const byId=new Map(parts.map(part=>[part.id,part]));
  const joinery=wardrobeJoinery(spec,parts);
  const {operations,edgeOperations,issues}=joinery,manualFasteners=[],runnerMounts=[];
  const counts=new Map(joinery.items.map(item=>[item.code,item.quantity])),sources=new Set(joinery.sources),manual=new Set(joinery.manual);
  function item(code,quantity){counts.set(code,(counts.get(code)||0)+quantity);}
  function problem(code,bay,partId){issues.push({code,bay,partId});}
  function put(part,face,x,y,diameter,depth,hardware,role){
    return {partId:part.id,face,x:mm(x),y:mm(y),diameter,depth,hardware,role};
  }
  const depthRoof=['back','front'].includes(spec.atticRoof?.lowSide);
  const roofCleats=depthRoof?parts.filter(part=>part.id.includes('-roof-cleat-')):[];
  function blockedRoofFixing(op,part,r){
    if(!depthRoof||!/^upright-\d+$/.test(part.id))return false;
    const [x,y,z]=part.pose.origin;
    const pitch=(part.points[2][1]-part.points[3][1])/part.width;
    const top=part.points[3][1]+pitch*op.x,margin=r*Math.hypot(1,pitch);
    if(op.y+margin>top)return true;
    // A hinge plate or runner cannot mount through the support on that face.
    return roofCleats.some(cleat=>{
      const [cx,cy,cz]=cleat.pose.origin;
      if(Math.abs(op.face==='top'?cx-x-part.thickness:cx+cleat.thickness-x)>.001)return false;
      const position=y+op.x-cy;
      if(position < -r||position>cleat.width+r)return false;
      const bottom=cz+cleat.points[0][1]+position*pitch,high=cz+cleat.points[3][1]+position*pitch;
      const world=z+op.y;
      return world+margin>=bottom&&world-margin<=high;
    });
  }
  function conflict(op){
    const part=byId.get(op.partId),r=op.diameter/2;
    if(op.depth<=0||op.depth>=part.thickness||op.x<r||op.x+r>part.width||
       op.y<r||op.y+r>part.height||blockedRoofFixing(op,part,r))return true;
    // A short shop pilot does not shorten the fastener installed in it.
    const penetration=hole=>hole.role==='runner-system'?Math.max(14.5,hole.depth):hole.depth;
    const collides=other=>other.partId===op.partId&&
      (other.face===op.face||penetration(other)+penetration(op)>=part.thickness)&&
      Math.hypot(other.x-op.x,other.y-op.y)<(other.diameter+op.diameter)/2+0.001;
    return operations.some(collides)||manualFasteners.some(collides)||(part.holes||[]).some(hole=>
      Math.hypot(hole.x-op.x,hole.y-op.y)<=(hole.diameter+op.diameter)/2)||
      edgeOperations.some(edge=>joinsEdgeBore({...op,depth:penetration(op)},edge,part));
  }
  // Fixed Blum runner rows take precedence over the movable vertical hinge positions.
  for(const [i,bay] of spec.bays.entries()){
    const sametRunner=findSametRunner(bay.hardware?.runner);
    if(!sametRunner&&bay.hardware?.runner!==runner)continue;
    if(sametRunner){
      sametRunner.sources.forEach(s=>sources.add(s));manual.add('sametRunnerTemplate');
    }else{
      runnerSources.forEach(s=>sources.add(s));manual.add('runnerMemberFix');manual.add('runnerPilotDepth');
    }
    const n=i+1,left=byId.get('upright-'+n),right=byId.get('upright-'+(n+1));
    if(!bay.drawers){problem('noDrawer',n,left.id);continue;}
    const hiddenDrawers=Array.from({length:bay.drawers},(_,d)=>byId.get('bay-'+n+'-drawer-'+(d+1)+'-front')).some(p=>!p?.previewExternalDrawer);
    if(bay.doors&&hiddenDrawers){problem('runnerDoor',n,left.id);continue;}
    if(sametRunner){
      const front=Math.max(left.pose.origin[1],right.pose.origin[1]);
      const rear=Math.min(left.pose.origin[1]+left.width,right.pose.origin[1]+right.width);
      for(let d=1;d<=bay.drawers;d++){
        const prefix='bay-'+n+'-drawer-'+d+'-';
        const bottom=byId.get(prefix+'bottom');
        const available=bottom?rear-Math.max(front,bottom.pose.origin[1]):0;
        if(!bottom||bottom.height!==sametRunner.length||available+.001<sametRunner.minDepth){
          issues.push({code:'sametRunnerDepth',bay:n,partId:left.id,requiredMm:sametRunner.minDepth,availableMm:mm(available)});break;
        }
        const gapLeft=bottom.pose.origin[0]-(left.pose.origin[0]+left.thickness);
        const gapRight=right.pose.origin[0]-(bottom.pose.origin[0]+bottom.width);
        if([gapLeft,gapRight].some(gap=>Math.abs(gap-sametRunner.sideClearance)>.001)||
            ['side-1','side-2'].some(side=>byId.get(prefix+side)?.thickness!==sametRunner.sideThickness)){
          problem('sametRunnerFit',n,left.id);break;
        }
        item(sametRunner.code,1);
        runnerMounts.push({run:'main',bay:n,drawer:d,partId:bottom.id,leftPanel:left.id,rightPanel:right.id,
          sku:sametRunner.code,clearWidthMm:mm(right.pose.origin[0]-left.pose.origin[0]-left.thickness),
          boxWidthMm:mm(bottom.width),boxDepthMm:bottom.height,availableDepthMm:mm(available)});
      }
      continue;
    }
    if(!fitsWardrobeRunner(left.width)){problem('runnerDepth',n,left.id);continue;}
    const depth=bay.hardware.runnerPilotDepth;
    if(!(Number.isFinite(depth)&&depth>=1&&depth<=16)){problem('runnerPilotDepth',n,left.id);continue;}
    for(let d=1;d<=bay.drawers;d++){
      const bottom=byId.get('bay-'+n+'-drawer-'+d+'-bottom');
      for(const [side,face] of [[left,'top'],[right,'bottom']]){
        const inset=bottom.pose.origin[1]-side.pose.origin[1];
        const row=bottom.pose.origin[2]-side.pose.origin[2]+14.5;
        const holes=[37,165,261,389].map(x=>put(side,face,inset+x,row,5,depth,'230M4500','runner-system'));
        // Reserve the front flange screw's volume, even though its bore is made through the actual rail.
        const flange=put(side,face,inset+13.5,row+13.5,7,15.875,'606N','manual-clearance');
        if(conflict(flange)||holes.some(conflict)){problem('drillConflict',n,side.id);continue;}
        manualFasteners.push(flange);operations.push(...holes);
      }
      item('230M4500',1);item('661.1450.HG',8);item('606N',8);
    }
  }
  for(const [i,bay] of spec.bays.entries()){
    const n=i+1,prefix='bay-'+n+'-';
    if(bay.doorMotion==='bifold'){
      manual.add('foldingKit');
      if(bay.hardware?.hinge===hinge)problem('foldingKit',n,prefix+'door-1');
      continue;
    }
    if(bay.hardware?.hinge!==hinge)continue;
    hingeSources.forEach(s=>sources.add(s));manual.add('hingeWeight');
    if(!bay.doors){problem('noDoor',n,'upright-'+n);continue;}
    const hasInset=Array.from({length:bay.drawers},(_,d)=>byId.get(prefix+'drawer-'+(d+1)+'-front')).some(p=>!p?.previewExternalDrawer);
    if(hasInset){problem('hingeDrawer',n,'upright-'+n);continue;}
    const shelves=parts.filter(part=>part.id.startsWith(prefix+'shelf-'));
    if(bridgedLoft(spec.bays,i-1))shelves.push(byId.get('bay-'+i+'-shelf-'+spec.bays[i-1].shelves));
    for(let leaf=0;leaf<bay.doors;leaf++){
      const right=leaf===1||(bay.doors===1&&bay.hingeSide==='right');
      const door=byId.get(prefix+'door-'+(leaf+1)),side=byId.get('upright-'+(right?n+1:n));
      if(door.fabrication===false){problem(door.finish==='mirror'?'mirrorDoor':'metalDoor',n,door.id);continue;}
      const count=wardrobeHingeCount(door);
      if(!count){problem('hingeSize',n,door.id);continue;}
      const outer=right?n===spec.bays.length:i===0;
      const profile=outer?'71B3590':'71B3690';
      // Blum 0 mm plate gives overlay = drilling distance + 11 / + 1.5 respectively.
      const cup=17.5+(outer?5:6.5),edgeX=offset=>right?door.width-offset:offset,face=right?'bottom':'top';
      for(let h=0;h<count;h++){
        const nominal=100+(door.height-200)*h/(count-1);
        // Workshop hinge heights can move to clear shelves and through-divider fixings.
        let placed=false;
        for(const shift of [0,8,-8,16,-16,24,-24,32,-32,40,-40,48,-48]){
          const y=mm(nominal+shift),worldZ=door.pose.origin[2]+y;
          if(shelves.some(s=>worldZ>=s.pose.origin[2]-30&&worldZ<=s.pose.origin[2]+s.thickness+30))continue;
          const mid=worldZ-side.pose.origin[2];
          const holes=[put(door,'bottom',edgeX(cup),y,35,13,profile,'hinge-cup'),
            ...[-22.5,22.5].map(delta=>put(door,'bottom',edgeX(cup+9.5),y+delta,8,13,profile,'hinge-inserta')),
            ...[-16,16].map(delta=>put(side,face,37,mid+delta,5,11.5,'174H7100E','hinge-plate'))];
          if(holes.some(conflict))continue;
          operations.push(...holes);placed=true;break;
        }
        if(!placed){problem('drillConflict',n,side.id);break;}
        item(profile,1);item('174H7100E',1);
      }
    }
  }
  for(const [i,bay] of spec.bays.entries()){
    if(bay.hardware?.shelfSupport!==mesanShelfPin.id)continue;
    if(spec.joinery==='zikon-808'&&spec.joineryShelves){manual.add('shelfPinFixed');continue;}
    const n=i+1,left=byId.get('upright-'+n),right=byId.get('upright-'+(n+1));
    const shelves=parts.filter(part=>part.id.startsWith('bay-'+n+'-shelf-'));
    for(const shelf of shelves){
      if(bridgedLoft(spec.bays,i)&&shelf===shelves.at(-1)){manual.add('shelfPinBridge');continue;}
      if(![shelf,left,right].every(p=>p?.type==='panel')){problem('shelfPinFit',n,shelf.id);continue;}
      const bores=shelfPinStations(shelf,left,right,put,conflict);
      if(!bores){problem('shelfPinFit',n,shelf.id);continue;}
      operations.push(...bores);
      item(mesanShelfPin.code,bores.length);
      sources.add(mesanShelfPin.source);manual.add('shelfPinSetup');
    }
  }
  return {operations:issues.length?[]:operations,edgeOperations:issues.length?[]:edgeOperations,joints:issues.length?[]:joinery.joints,
    runnerMounts:issues.length?[]:runnerMounts,
    items:issues.length?[]:Array.from(counts,([code,quantity])=>({code,quantity})),
    issues,sources:[...sources],manual:[...manual]};
}
