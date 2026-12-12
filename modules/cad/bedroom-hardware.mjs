import {rearSeamScrew,rearSeamSchedule} from './bedroom-rear-seam.mjs?v=592';
import {hingeObstacles,hingeStationOffsets,insetDrawerAtJamb} from './bedroom-hinge-clearance.mjs?v=589';
import {wardrobeJoinery,joinsEdgeBore} from './bedroom-joinery.mjs?v=592';
import {usableJambDepth} from './bedroom-rebate.mjs?v=592';
import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';
import {ayderShelfPin,mesanShelfPin,symShelfPin,shelfPinStations} from './bedroom-shelf-pin.mjs?v=591';
const hinge='blum-clip-110-inserta',runner='blum-230m4500';
export const frameHinge='blum-clip-95-frame';
export const frameHingeSources=['https://publications.blum.com/2024/catalogue/tr/100/','https://publications.blum.com/2024/catalogue/tr/101/','https://www.blum.org.uk/pdf/HI71B960A-spec.pdf'];
export const glazedStileMm=19;
export const screwHinge='blum-clip-110-screw';
const screwProfiles=['71B3550','71B3650'],bossScrew='609.1500';
// Blum: 45 mm fixing centres, 9.5 mm toward the centre of the leaf.
// These are installed fastener envelopes; the timber-specific pilots are a manual operation.
export function hingeBossScrews(cup,doorWidth){
  if(cup.role!=='hinge-cup'||!screwProfiles.includes(cup.hardware))return [];
  return [-22.5,22.5].map(dy=>({...cup,x:cup.x+(cup.x<doorWidth/2?9.5:-9.5),y:cup.y+dy,
    diameter:3.5,depth:15,hardware:bossScrew,role:'hinge-boss-screw'}));
}
const screwHingeSources=[
  'https://www.blum.org.uk/pdf/HI71B3550-spec.pdf',
  'https://www.wurthmachinery.com/skin/common_files/files/specs/B71B365_Datasheet.pdf',
  'https://publications.blum.com/2026/catalogue/en/138/'
];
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
import {sideRunners} from './bedroom-runner-catalog.mjs?v=585';
export const sametRunners=sideRunners;
const sametById=new Map(sametRunners.map(profile=>[profile.id,profile]));
export const findSametRunner=id=>sametById.get(id);
import {findSmartSlide,planSmartSlide} from './bedroom-concealed-runner.mjs?v=592';
export function validWardrobeSelection(value){
  if(value===undefined)return true;
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  if(Object.keys(value).some(key=>!['hinge','runner','runnerPilotDepth','shelfSupport'].includes(key)))return false;
  return [undefined,'none',hinge,screwHinge,frameHinge].includes(value.hinge)&&([undefined,'none',runner].includes(value.runner)||sametById.has(value.runner)||Boolean(findSmartSlide(value.runner)))&&
    [undefined,'none',mesanShelfPin.id,ayderShelfPin.id,symShelfPin.id].includes(value.shelfSupport)&&
    (value.runnerPilotDepth===undefined||Number.isFinite(value.runnerPilotDepth));
}
export function fitsWardrobeRunner(bodyDepth){
  // Inset drawer face, 18 mm, with the box front 4 mm farther back.
  return bodyDepth-22>=453;
}
export function wardrobeHingeCount(door){
  // The framed estimate conservatively treats the aluminium section as solid and includes 4 mm glass.
  const kg=door.finish==='smoked-glass'?
    (door.width-2*glazedStileMm)*(door.height-2*glazedStileMm)*4*2500/1e9+
      2*(door.width+door.height)*glazedStileMm*door.thickness*2700/1e9+.5:
    door.width*door.height*door.thickness*800/1e9+.5;
  if(door.width>600.000001||door.thickness!==18)return 0;
  const threshold=[[750,6,2],[1500,12,3],[2100,17,4],[2500,22,5]];
  return threshold.find(([height,weight])=>door.height<=height&&kg<=weight)?.[2]??0;
}
const mm=n=>Math.round(n*1000)/1000;
export function buildWardrobeHardware(spec,parts){
  const byId=new Map(parts.map(part=>[part.id,part]));
  const joinery=wardrobeJoinery(spec,parts);
  const {operations,edgeOperations,issues}=joinery,manualFasteners=[],runnerMounts=[],frameMounts=[],hingeReviews=[];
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
    const smart=findSmartSlide(bay.hardware?.runner);
    if(!sametRunner&&!smart&&bay.hardware?.runner!==runner)continue;
    if(smart){
      smart.sources.forEach(s=>sources.add(s));manual.add('smartSlideTemplate');
    }else if(sametRunner){
      sametRunner.sources.forEach(s=>sources.add(s));manual.add('sametRunnerTemplate');
    }else{
      runnerSources.forEach(s=>sources.add(s));manual.add('runnerMemberFix');manual.add('runnerPilotDepth');
    }
    const n=i+1,left=byId.get('upright-'+n),right=byId.get('upright-'+(n+1));
    if(!bay.drawers){problem('noDrawer',n,left.id);continue;}
    const hiddenDrawers=Array.from({length:bay.drawers},(_,d)=>byId.get('bay-'+n+'-drawer-'+(d+1)+'-front')).some(p=>!p?.previewExternalDrawer);
    if(bay.doors&&hiddenDrawers){problem('runnerDoor',n,left.id);continue;}
    if(smart){
      planSmartSlide({runner:smart,drawerCount:bay.drawers,n,left,right,byId,item,mounts:runnerMounts,issues});continue;
    }
    if(sametRunner){
      const front=Math.max(left.pose.origin[1],right.pose.origin[1]);
      const rear=Math.min(left.pose.origin[1]+usableJambDepth(left),right.pose.origin[1]+usableJambDepth(right));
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
    if(!fitsWardrobeRunner(Math.min(usableJambDepth(left),usableJambDepth(right)))){problem('runnerDepth',n,left.id);continue;}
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
    const adaptive=bay.hardware?.hinge===frameHinge;
    const automatic=bay.fittingModes?.hinge==='auto'||bay.hardware?.hinge===undefined;
    const drawerFronts=Array.from({length:bay.drawers},(_,d)=>byId.get(prefix+'drawer-'+(d+1)+'-front'));
    function drawerBlocks(leaf){
      const right=leaf===1||bay.doors===1&&bay.hingeSide==='right';
      return insetDrawerAtJamb(drawerFronts,byId.get('upright-'+(right?n+1:n)),right?'bottom':'top');
    }
    const review=(door,code)=>hingeReviews.push({partId:door.id,bay:n,code});
    if(automatic||adaptive){
      for(let leaf=0;leaf<bay.doors;leaf++){
        const door=byId.get(prefix+'door-'+(leaf+1));
        if(!door)continue;
        const reason=bay.doorMotion==='bifold'?'foldingKit':door.fabrication===false&&door.finish!=='smoked-glass'?
          (door.finish==='mirror'?'mirrorDoor':'metalDoor'):drawerBlocks(leaf)?'hingeDrawer':!wardrobeHingeCount(door)?'hingeSize':null;
        if(reason)review(door,reason);
      }
    }
    if(bay.doorMotion==='bifold'){
      manual.add('foldingKit');
      if([hinge,screwHinge,frameHinge].includes(bay.hardware?.hinge))problem('foldingKit',n,prefix+'door-1');
      continue;
    }
    const screwOn=bay.hardware?.hinge===screwHinge;
    if(!screwOn&&!adaptive&&bay.hardware?.hinge!==hinge)continue;
    if(screwOn){screwHingeSources.forEach(s=>sources.add(s));manual.add('hingeScrewTemplate');}
    hingeSources.forEach(s=>sources.add(s));manual.add('hingeWeight');
    if(!bay.doors){problem('noDoor',n,'upright-'+n);continue;}
    for(let leaf=0;leaf<bay.doors;leaf++){
      const right=leaf===1||(bay.doors===1&&bay.hingeSide==='right');
      const door=byId.get(prefix+'door-'+(leaf+1)),side=byId.get('upright-'+(right?n+1:n));
      if(drawerBlocks(leaf)){if(!automatic&&!adaptive)problem('hingeDrawer',n,door.id);continue;}
      const frame=adaptive&&door.finish==='smoked-glass';
      if(door.fabrication===false&&!frame){if(!adaptive)problem(door.finish==='mirror'?'mirrorDoor':'metalDoor',n,door.id);continue;}
      const count=wardrobeHingeCount(door);
      if(!count){if(!adaptive)problem('hingeSize',n,door.id);continue;}
      const outer=right?n===spec.bays.length:i===0;
      if(frame){frameHingeSources.forEach(s=>sources.add(s));manual.add('framePreparation');}
      const profile=frame?(outer?'71B950A':'71B960A'):screwOn?screwProfiles[outer?0:1]:(outer?'71B3590':'71B3690');
      // Blum 0 mm plate gives overlay = drilling distance + 11 / + 1.5 respectively.
      const cup=frame?glazedStileMm/2:17.5+(outer?5:6.5),edgeX=offset=>right?door.width-offset:offset,face=right?'bottom':'top';
      const priorHoles=operations.length,priorFasteners=manualFasteners.length,priorMounts=frameMounts.length;
      const blocked=hingeObstacles(parts,side,face,prefix);
      let complete=true;
      for(let h=0;h<count;h++){
        const nominal=100+(door.height-200)*h/(count-1);
        // Workshop hinge heights can move to clear shelves and through-divider fixings.
        let placed=false;
        for(const shift of hingeStationOffsets(count,door.height)){
          const y=mm(nominal+shift),worldZ=door.pose.origin[2]+y;
          if(y<60||y>door.height-60||blocked(worldZ))continue;
          const mid=worldZ-side.pose.origin[2];
          const seat=put(door,'bottom',edgeX(cup),y,35,13,profile,'hinge-cup');
          const bossScrews=hingeBossScrews(seat,door.width);
          const holes=[...(frame?[]:[seat]),
            ...(screwOn||frame?[]:[-22.5,22.5].map(delta=>put(door,'bottom',edgeX(cup+9.5),y+delta,8,13,profile,'hinge-inserta'))),
            ...[-16,16].map(delta=>put(side,face,37,mid+delta,5,11.5,'174H7100E','hinge-plate'))];
          if(holes.some(conflict)||bossScrews.some(conflict))continue;
          manualFasteners.push(...bossScrews);operations.push(...holes);
          if(frame)frameMounts.push({partId:door.id,face:'bottom',x:seat.x,y:seat.y,hardware:profile,role:'frame-hinge'});
          placed=true;break;
        }
        if(!placed){
          operations.length=priorHoles;manualFasteners.length=priorFasteners;frameMounts.length=priorMounts;
          if(automatic||adaptive)review(door,'drillConflict');
          else problem('drillConflict',n,side.id);
          complete=false;break;
        }
      }
      if(complete){item(profile,count);item('174H7100E',count);if(screwOn)item(bossScrew,2*count);}
    }
  }
  for(const [i,bay] of spec.bays.entries()){
    const pin=[mesanShelfPin,ayderShelfPin,symShelfPin].find(p=>p.id===bay.hardware?.shelfSupport);
    const n=i+1,left=byId.get('upright-'+n),right=byId.get('upright-'+(n+1));
    const shelves=parts.filter(part=>part.id.startsWith('bay-'+n+'-shelf-'));
    for(const shelf of shelves){
      if(shelf.shelfRole==='review'){manual.add('shelfJointReview');continue;}
      if(shelf.shelfRole==='fixed'){manual.add('shelfPinFixed');continue;}
      if(!pin)continue;
      if(bridgedLoft(spec.bays,i)&&shelf===shelves.at(-1)){manual.add('shelfPinBridge');continue;}
      if(![shelf,left,right].every(p=>p?.type==='panel')){problem('shelfPinFit',n,shelf.id);continue;}
      const bores=shelfPinStations(shelf,left,right,put,conflict,pin);
      if(!bores){problem('shelfPinFit',n,shelf.id);continue;}
      const mounts=bores.map(op=>({...op,shelfPartId:shelf.id}));
      if(pin!==mesanShelfPin){
        manualFasteners.push(...mounts);
        sources.add(pin.retailer);manual.add(pin===symShelfPin?'symShelfPinTemplate':'ayderShelfPinTemplate');
      }else{operations.push(...mounts);manual.add('shelfPinSetup');}
      item(pin.code,mounts.length);sources.add(pin.source);
    }
  }
  // Reference locations never enter drilling, item quantities or purchased fittings.
  // Keep an unresolved drawer sweep or overweight door in the workshop review.
  if(!issues.length)for(const review of hingeReviews){
    const door=byId.get(review.partId),n=review.bay,bay=spec.bays[n-1];
    const right=door.id.endsWith('door-2')||bay.doors===1&&bay.hingeSide==='right';
    const frame=door.finish==='smoked-glass';
    if(bay.doorMotion==='bifold'||door.fabrication===false&&!frame)continue;
    const outer=right?n===spec.bays.length:n===1,side=byId.get('upright-'+(right?n+1:n));
    const face=right?'bottom':'top',blocked=hingeObstacles(parts,side,face,'bay-'+n+'-');
    const drawer=review.code==='hingeDrawer';
    const family=frame?(outer?'71B950A':'71B960A'):drawer?(outer?'71B7550':'71B7650'):(outer?'71B3590':'71B3690');
    if(drawer&&!frame)sources.add('https://publications.blum.com/2024/catalogue/tr/84/');
    const inset=frame?glazedStileMm/2:17.5+(outer?5:6.5),count=wardrobeHingeCount(door)||Math.max(2,Math.min(5,Math.ceil(door.height/520)));
    const stations=[];
    // A bank of inset drawers can consume more than one nominal hinge interval.
    // Space the preview over the unobstructed jamb instead of losing the end
    // hinge or clustering two plates beside the same drawer. This does not
    // approve the drawer sweep or change workshop drilling.
    let first=100,last=door.height-100;
    if(drawer){
      const origin=door.pose.origin[2];
      while(first<last&&blocked(origin+first))first+=8;
      while(last>first&&blocked(origin+last))last-=8;
    }
    const shifts=hingeStationOffsets(count,door.height,true);
    for(let h=0;h<count;h++){
      const nominal=first+(last-first)*h/(count-1);
      for(const shift of shifts){
        const y=mm(nominal+shift),worldZ=door.pose.origin[2]+y,plateY=mm(worldZ-side.pose.origin[2]);
        if(y<60||y>door.height-60||blocked(worldZ)||stations.some(s=>Math.abs(s.y-y)<90))continue;
        const reserve=[-16,16].map(dy=>put(side,face,37,plateY+dy,5,11.5,'174H7100E','reference'));
        const x=right?door.width-inset:inset;
        if(!frame){
          reserve.push(put(door,'bottom',x,y,35,13,family,'reference'));
          const bossX=x+(right?-9.5:9.5);
          for(const dy of [-22.5,22.5])reserve.push(put(door,'bottom',bossX,y+dy,drawer?3.5:8,drawer?15:13,family,'reference'));
        }
        if(reserve.some(conflict))continue;
        manualFasteners.push(...reserve);
        stations.push({x:right?door.width-inset:inset,y,plateY});
        break;
      }
    }
    if(stations.length){
      review.reference={profile:family,frame,face,plateX:37,stations};
    }
  }
  const rear=rearSeamSchedule(spec,parts,[...operations,...manualFasteners],edgeOperations);
  issues.push(...rear.issues);
  if(rear.mounts.length){
    item(rearSeamScrew.code,rear.mounts.length);sources.add(rearSeamScrew.source);sources.add(rearSeamScrew.drawing);manual.add('rearSeamScrewSetup');
  }
  return {rearSeamMounts:issues.length?[]:rear.mounts,frameMounts:issues.length?[]:frameMounts,hingeReviews,operations:issues.length?[]:operations,edgeOperations:issues.length?[]:edgeOperations,joints:issues.length?[]:joinery.joints,
    manualFasteners:issues.length?[]:manualFasteners.filter(m=>m.role==='shelf-pin').map(({depth,diameter,...mount})=>
      mount.hardware===symShelfPin.code?mount:{...mount,diameter}),
    runnerMounts:issues.length?[]:runnerMounts,
    items:issues.length?[]:Array.from(counts,([code,quantity])=>({code,quantity})),
    issues,sources:[...sources],manual:[...manual]};
}
