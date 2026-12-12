import {finishes} from '../../cad-materials.mjs?v=591';

const name=part=>'Mark room / '+part;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const tint=(base,light)=>base.map((channel,i)=>channel*light[i]);
const dark=[0,0,0];

// Keep figured timber fronts against quiet stone. Where a mixed front is
// passed as an area-weighted colour, use its warm chroma as the grain cue.
export function adaptiveFloorMap(finish){
  const profile=finishes[finish];
  if(profile)return profile.solid?'parquet':'marble';
  if(/^#[0-9a-f]{6}$/i.test(finish)){
    const r=parseInt(finish.slice(1,3),16),b=parseInt(finish.slice(5),16);
    return r-b>34?'marble':'parquet';
  }
  return 'marble';
}

// Room coatings are neutral mineral finishes. Borrow a small amount of the
// actual panel hue, with a brighter surround for darker lacquer and walnut.
// glTF material factors and the model-viewer facade both use linear RGB.
function finishLighting(finish){
  const color=/^#[0-9a-f]{6}$/i.test(finish)?finish:finishes[finish]?.color;
  const hex=(color||finishes['matte-greige'].color).slice(1);
  const rgb=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  const linear=rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
  const darkness=1-Math.min(1,Math.sqrt(luminance));
  const warmth=Math.max(0,Math.min(1,.42+(rgb[0]-rgb[2])*1.65));
  // Two finishes with equal brightness can still need different surrounds.
  // Work in sRGB for the undertone, then mix the finishes in linear light.
  const green=Math.max(-1,Math.min(1,(rgb[1]-(rgb[0]+rgb[2])/2)*3));
  return {darkness,warmth,green};
}

export function smartRoomLightProfile(finish){
  const {darkness}=finishLighting(finish);
  return {dayExposure:.93+.18*darkness,nightExposure:.72+.20*darkness,
    dayShadow:1.12-.18*darkness,nightShadow:.96-.25*darkness};
}

function paintColor(hex,automatic){
  if(typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex))return automatic;
  return [1,3,5].map(i=>{
    const c=parseInt(hex.slice(i,i+2),16)/255;
    return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
  });
}

export function smartRoomAppearance(finish,period='day',bounds,colors=null){
  const {darkness,warmth,green}=finishLighting(finish);
  const night=period==='night';
  // Let pale doors read against deeper plaster and give dark timber a lighter surround.
  // Warm veneers pick a quiet mineral ground; cool lacquer picks warmer limestone tones.
  const plaster=mix(mix([.46,.40,.34],[.41,.42,.42],warmth),
    mix([.94,.84,.73],[.90,.87,.82],warmth),darkness);
  const tile=mix(mix([.43,.34,.27],[.32,.34,.35],warmth),
    mix([.84,.74,.62],[.75,.72,.67],warmth),darkness);
  const tone=night?mix([.29,.26,.25],[.46,.41,.35],darkness):[1,1,1];
  // Larger elevations and a return wall occupy more of the daylight opening.
  // Select lighter mineral finishes so the architectural surround still reads.
  const runLength=bounds?.footprints.reduce((sum,b,i)=>sum+(i===0?b.maxX-b.minX:b.maxZ-b.minZ),0)??0;
  const enclosure=bounds?Math.min(1,runLength*bounds.cabinet.height/12):0;
  // Carry the panel's undertone into the stone and bounce a complementary
  // mineral tint off the ceiling. Override each surface independently.
  const mineral=green>=0?[.83,.70,.60]:[.66,.74,.76];
  const wallColor=paintColor(colors?.wall,mix(mix(plaster,mineral,.18*Math.abs(green)),[.93,.92,.89],.14*enclosure));
  // Base tint is deterministic for the same colour in a catalogue and
  // its custom swatch. The selected scan supplies the material's albedo.
  const floorColor=paintColor(colors?.floor,mix(mix(tile,mineral,.23*Math.abs(green)),[.73,.71,.68],.11*enclosure));
  const ceilingBase=mix([.91,.82,.70],[.79,.82,.85],warmth);
  const ceilingColor=paintColor(colors?.ceiling,
    mix(mix(ceilingBase,[.98,.96,.91],.38*darkness),wallColor,.22+.10*enclosure));
  const trim=mix(floorColor,wallColor,.35);
  // A horizontal stone surface receives broad ceiling bounce. Keep the stone
  // veins and contact shadow visible while preserving the selected paint hue.
  const floorLight=night?mix([.77,.71,.65],[.89,.83,.76],darkness):[1,1,1];
  const coating=(color,glow=dark)=>({color:tint(color,tone),glow});
  return {
    [name('Lime plaster')]:coating(wallColor,night?[.56,.25,.085]:[.045,.036,.026]),
    // Stable material slot for saved paint, the live viewer and 4K exports.
    [name('Honed marble')]:{color:tint(floorColor,floorLight),glow:dark},
    [name('Tray ceiling')]:coating(ceilingColor,night?[.65,.34,.14]:[.07,.058,.041]),
    [name('Brushed reveal')]:coating(mix([.16,.135,.11],trim,.18)),
    [name('Recessed track')]:coating([.037,.034,.03]),
    [name('Daylight screen')]:night?
      {color:[.019,.034,.068],glow:[.016,.041,.10]}:
      {color:[.91,.88,.81],glow:[.48,.47,.44]},
    [name('Cove diffuser')]:{color:[.93,.79,.57],glow:night?[.98,.56,.24]:[.46,.31,.16]},
    [name('Reflector lens')]:{color:[.98,.88,.70],glow:night?[1,.78,.48]:[.54,.46,.34]}
  };
}

function intervalCuts(values,lo,hi){
  return [...new Set([lo,hi,...values.filter(n=>n>lo&&n<hi)])].sort((a,b)=>a-b);
}

// Flush-painted entrance in the rear wall's coordinate system. The reveal,
// recessed leaf, split casing and hardware all share existing room batches.
// Keep even the stepped round spindle single-sided for cutaway orbits.
function addEntryDoor({door,direction,plaster,trim,track,panel,face}){
  const {minX:l,maxX:r,z,height:h,handleX:x,handleY:y}=door;
  const layer=(mat,depth,lo,hi,bottom,top,shade)=>panel(mat,'z',z-depth,lo,hi,bottom,top,-1,shade);
  layer(track,0,l-.056,r+.056,0,h+.056,()=>.44);
  layer(trim,.006,l,r,.011,h,(u,v)=>.69+.19*v/h+.07*(u-l));
  // Fine, asymmetric vertical inlay on the latch side.
  const accent=x-direction*.065;
  layer(track,.008,accent-.0015,accent+.0015,.011,h);
  layer(plaster,.009,accent+.0015,accent+.005,.011,h,()=>.68);
  for(const edge of [l-.05,r+.005]){
    layer(plaster,.021,edge,edge+.045,0,h+.005,u=>.68+.25*(u-edge)/.045);
  }
  layer(plaster,.021,l-.05,r+.05,h+.005,h+.05,(_u,v)=>.67+.27*(v-h)/.05);
  const hinge=direction<0?l:r;
  for(const center of [.23,h/2,h-.23]){
    layer(trim,.014,hinge-.004,hinge+.004,center-.04,center+.04,()=>.8);
  }
  const disc=(mat,depth,radius,shade)=>{
    const points=[],uv=[],shades=[];
    for(let i=0;i<16;i++){
      const a=-i*Math.PI/8,u=radius*Math.cos(a),v=radius*Math.sin(a);
      points.push([x+u,y+v,z-depth]);uv.push([u,v]);shades.push(shade+.15*v/radius);
    }
    face(mat,points,[0,0,-1],uv,shades);
  };
  disc(track,.009,.029,.6);
  disc(trim,.012,.026,.88);
  for(let i=0;i<8;i++)disc(track,.014+i*.005,.011,.8);
  const end=x+.126*direction,lo=Math.min(x,end)-.008,hi=Math.max(x,end)+.008;
  layer(track,.05,lo,hi,y-.011,y+.011);
  layer(trim,.06,lo+.002,hi-.002,y-.009,y+.009,(_u,v)=>.65+.35*(v-y)/.009);
}

// Downlights are shared with the visual ceiling trim. Mount both to the
// architecture, outside the cabinet's inverse-Z manufacturing coordinate frame.
export function addAdaptiveRoomLights(model,roomRoot,fixtures,height){
  const ext='KHR_lights_punctual';
  model.extensionsUsed=[...new Set([...(model.extensionsUsed||[]),ext])];
  model.extensions??={};
  model.extensions[ext]??={lights:[]};
  // Closely spaced targets in an L share illumination from both ceiling spots.
  const [first,second]=fixtures;
  const spread=first&&second&&first.alongX!==second.alongX?
    Math.min(1,Math.hypot(first.aim[0]-second.aim[0],first.aim[2]-second.aim[2])/2):1;
  const light=model.extensions[ext].lights.push({
    name:'Recessed ceiling light',type:'spot',color:[1,.78,.55],intensity:7+8*spread,range:5.2,
    spot:{innerConeAngle:.25+.16*spread,outerConeAngle:.98-.14*spread}
  })-1;
  const root=model.nodes[roomRoot];
  root.children??=[];
  for(const {x,z,aim} of fixtures){
    // Rotate the glTF light's local -Z onto the vector to the displayed facade.
    const dx=aim[0]-x,dy=aim[1]-(height-.031),dz=aim[2]-z;
    const distance=Math.hypot(dx,dy,dz),norm=Math.hypot(dy,dx,distance-dz);
    root.children.push(model.nodes.push({name:'Recessed ceiling light',translation:[x,height-.031,z],
      rotation:[dy/norm,-dx/norm,0,(distance-dz)/norm],extensions:{[ext]:{light}},extras:{previewOnly:true,roomPreset:'adaptive'}})-1);
  }
}

// Preview-only architectural shell with single-sided, inward-facing walls.
// No interior props are introduced. The side opening and coves are real
// recesses, so the window and ceiling lines have parallax in orbit and walk.
export function addAdaptiveRoom({bounds,surface,panel,face,lightWash,interactive=false,finish,period,colors}){
  const {left,right,front,back,height,cabinet,corner}=bounds;
  bounds.floorMaterial=adaptiveFloorMap(finish);
  const timber=bounds.floorMaterial==='parquet';
  const appearance=smartRoomAppearance(finish,period,bounds,colors);
  const material=(key,roughness,map)=>{
    const {color,glow}=appearance[name(key)];
    return surface(key,color,roughness,map,glow);
  };
  const plaster=material('Lime plaster',.92,'wall'),floor=material('Honed marble',timber?.82:.86,'floor');
  const ceiling=material('Tray ceiling',.93),trim=material('Brushed reveal',.54);
  const track=material('Recessed track',.73),glass=material('Daylight screen',.82);
  const cove=material('Cove diffuser',.68),lens=material('Reflector lens',.44);
  // Indirect illumination from the perimeter slot reaches the upper plaster.
  // It ramps independently of the room's exposure during a day/night transition.
  const inset=.33,gap=.095,innerL=left+inset,innerR=right-inset,innerF=front+inset,innerB=back-inset;
  const lip=height-.12;
  const {minX,maxX,minZ,maxZ,height:caseHeight}=cabinet;
  // Keep the feature wall clear of both runs and any occupied return corner.
  // The reveal and fluted insets share the existing eight material batches.
  const wings=[];
  if(minX-left>.68)wings.push({start:minX-.22,sign:-1});
  if(right-maxX>.68)wings.push({start:maxX+.22,sign:1});
  const wallZ=back+.008;
  const daylight=corner&&bounds.returnSide==='right'?-1:1;
  // Place the doorway in the first clear 1120 mm wall module beyond the
  // battens. On an L the return occupies one end of the rear wall.
  const direction=corner?daylight:-1;
  const doorX=(direction<0?minX:maxX)+direction*1.16;
  const door=bounds.entryDoor={minX:doorX-.45,maxX:doorX+.45,z:back,height:2.13,
    handleX:doorX-direction*.38,handleY:1.025};
  lightWash(plaster,(x,y,z)=>{
    let wash=(y-lip+1.05)/1.05;
    if(z===wallZ)for(const {start,sign} of wings){
      const distance=(start-x)*sign;
      if(distance>=0&&distance<.2)wash=Math.max(wash,.84*(1-distance/.2)*Math.min(1,y/.30));
    }
    return wash;
  });
  lightWash(ceiling,(x,_y,z)=>{
    const edgeDistance=Math.min(x-innerL,innerR-x,z-innerF,innerB-z);
    return 1-Math.abs(edgeDistance)/.54;
  });
  lightWash(glass,(_x,y)=>(y-.095)/(height-.365));

  const across=(v,lo,hi)=>Math.max(lo-v,0,v-hi);
  const contact=r=>Math.exp(-r*10);
  const footprints=bounds.footprints;
  const cuts=(lo,hi)=>[lo-.65,lo-.21,lo-.055,lo,hi,hi+.055,hi+.21,hi+.65];
  const washCuts=wings.flatMap(({start,sign})=>[-.2,-.085,0,.015,.38,.42].map(d=>start+d*sign));
  const xs=intervalCuts([...washCuts,door.minX-.08,door.maxX+.08,...footprints.flatMap(b=>cuts(b.minX,b.maxX))],left,right);
  // Carry the slab under the small mounting clearance behind the case. Ending
  // at the carcass left an open, bright line where wall and floor should meet.
  // Extend floor and side returns behind the one-sided wall for outside
  // inspection. This apron never changes room bounds, walking or cabinet size.
  const apronZ=wallZ+bounds.radius*.80;
  const zs=intervalCuts([wallZ,...footprints.flatMap(b=>cuts(b.minZ,b.maxZ))],front,apronZ);
  const heightCuts=intervalCuts([.10,.30,caseHeight,caseHeight+.09,caseHeight+.30,lip-1.05,lip-.42,lip],0,height);
  // Shade the floor and wall in world coordinates, baked once with the room.
  // A broad penumbra falls away from the glazed wall, behind the contact edge.
  const sideLight=x=>Math.min(1,Math.max(0,.5+daylight*x/(right-left)));
  function floorShade(x,y,z){
    let closest=Infinity,penumbra=Infinity;
    for(const b of footprints){
      const dz=across(z,b.minZ,b.maxZ);
      closest=Math.min(closest,Math.hypot(across(x,b.minX,b.maxX),dz));
      penumbra=Math.min(penumbra,Math.hypot(across(x+daylight*.16,b.minX,b.maxX),dz));
    }
    return Math.max(.16,.84+.16*sideLight(x)-.44*contact(closest)-.19*Math.exp(-penumbra*3.8)-.13*contact(Math.abs(wallZ-z)));
  }
  const rearShade=(x,y)=>.82+.18*sideLight(x)-.39*contact(Math.hypot(across(x,minX,maxX),Math.max(0,y-caseHeight)))-.15*contact(y);
  for(let i=1;i<xs.length;i++){
    for(let j=1;j<zs.length;j++)panel(floor,'y',0,xs[i-1],xs[i],zs[j-1],zs[j],1,floorShade);
    for(let j=1;j<heightCuts.length;j++)panel(plaster,'z',wallZ,xs[i-1],xs[i],heightCuts[j-1],heightCuts[j],-1,rearShade);
  }
  // All long reveals face into the room. A side return remained visible as
  // a free-standing bar after orbiting behind the culled wall. Layer the
  // bevel, highlight and shadow at separate depths with the wall's winding.
  for(const {start,sign} of wings){
    const at=d=>start+sign*d;
    const strip=(mat,z,a,b,shade)=>panel(mat,'z',z,Math.min(at(a),at(b)),Math.max(at(a),at(b)),.068,lip,-1,shade);
    strip(trim,back,0,.38,()=>.63);
    strip(cove,back-.003,.004,.016);
    // Carry the same light line round the soffit into the perimeter recess.
    const run=(mat,y,a,b)=>panel(mat,'y',y,Math.min(at(a),at(b)),Math.max(at(a),at(b)),innerB,back-.003,-1);
    run(trim,lip-.001,-.008,.028);
    run(cove,lip-.002,.004,.016);
    for(let i=0;i<9;i++){
      const a=.024+i*.039,b=a+.031;
      strip(trim,back-.009,a-.002,b+.002,()=>.54);
      strip(trim,back-.018,a,b,()=>.79);
      strip(trim,back-.023,a+.002,b-.002,(x,y)=>.74+.16*(x-at(a))*sign/.031+.10*y/lip);
    }
  }
  // Flush wall panels and a shadow-line skirting keep a human-scale joint
  // visible near the product, even in the tightly framed phone view.
  for(const [a,b,step] of [[minX-.60,left,-1.12],[maxX+.60,right,1.12]]){
    for(let x=a;step>0?x<b:x>b;x+=step){
      panel(trim,'z',back+.005,x-.002,x+.002,.068,height-.12,-1,()=>.78);
    }
  }
  for(const [a,b] of [[left,minX],[maxX,right]])if(b>a){
    for(const [x0,x1] of [[a,Math.min(b,door.minX-.05)],[Math.max(a,door.maxX+.05),b]]){
      if(x1>x0)panel(trim,'z',back+.005,x0,x1,.048,.054,-1,()=>.68);
    }
  }
  addEntryDoor({door,direction,plaster,trim,track,panel,face});
  // Fine joints on physical 1200 × 900 mm stone slabs. The parquet scan
  // includes the board edges, so never draw a tile grid over timber.
  if(interactive||!timber){
    // A mask lets the live editor change flooring without rebuilding the room.
    const joints=interactive?surface('Stone joints',[.19,.16,.13],.8):trim;
    for(let x=left+1.2;x<right-.003;x+=1.2)panel(joints,'y',.0015,x,x+.0023,front,apronZ,1,()=>.7);
    for(let z=front+.9;z<apronZ-.003;z+=.9)panel(joints,'y',.0015,left,right,z,z+.0023,1,()=>.7);
  }

  // On a right-hand return the window belongs on the free left wall.
  const windowOnLeft=daylight<0;
  const side=windowOnLeft?left:right,sign=windowOnLeft?1:-1;
  const other=windowOnLeft?right:left;
  const openNear=Math.max(front+.42,back-Math.min((back-front)*.68,4.8));
  const openFar=back-.32,sill=.095,head=height-.27;
  panel(plaster,'x',other,front,apronZ,0,height,-sign);
  panel(plaster,'z',front,left,right,0,height,1);
  panel(plaster,'x',side,front,openNear,0,height,sign);
  panel(plaster,'x',side,openFar,apronZ,0,height,sign);
  panel(plaster,'x',side,openNear,openFar,0,sill,sign);
  panel(plaster,'x',side,openNear,openFar,head,height,sign);
  const frameX=side+.004*sign,paneX=side-.085*sign;
  // Continue the screen behind the window opening. The wall masks its
  // edges in perspective; no perpendicular jamb can occlude a side view.
  panel(glass,'x',paneX,front,apronZ,0,height,sign,(_,y)=>.75+.25*y/height);
  for(const y of [sill,head])panel(trim,'x',frameX,openNear,openFar,y-.014,y+.014,sign);
  const spans=Math.ceil((openFar-openNear)/1.04);
  for(let i=0;i<=spans;i++){
    const z=openNear+(openFar-openNear)*i/spans;
    panel(trim,'x',frameX,z-.012,z+.012,sill,head,sign);
  }

  // Lowered perimeter with a 95 mm shadow gap and an independently
  // emissive inner reveal around the raised central ceiling panel.
  panel(ceiling,'y',height,left,right,front,wallZ,-1);
  for(const [xa,xb,za,zb] of [[left,innerL,front,wallZ],[innerR,right,front,wallZ],[innerL,innerR,front,innerF],[innerL,innerR,innerB,wallZ]]){
    panel(ceiling,'y',lip,xa,xb,za,zb,-1);
  }
  for(const [x,n] of [[innerL,1],[innerR,-1]]){
    panel(trim,'x',x,innerF,innerB,lip,lip+.031,n);
    panel(cove,'x',x-n*.012,innerF,innerB,lip+.031,lip+.053,n);
  }
  for(const [z,n] of [[innerF,1],[innerB,-1]]){
    panel(trim,'z',z,innerL,innerR,lip,lip+.031,n);
    panel(cove,'z',z-n*.012,innerL,innerR,lip+.031,lip+.053,n);
  }
  const trayX=intervalCuts([innerL+.54,innerR-.54],innerL+gap,innerR-gap);
  const trayZ=intervalCuts([innerF+.54,innerB-.54],innerF+gap,innerB-gap);
  for(let i=1;i<trayX.length;i++)for(let j=1;j<trayZ.length;j++){
    panel(ceiling,'y',height-.023,trayX[i-1],trayX[i],trayZ[j-1],trayZ[j],-1);
  }

  // Linear recessed luminaires run parallel to each front. Pair a diffuse blade
  // with three anti-glare lenses per fixture, sharing the existing material batches.
  const [main,wing]=footprints;
  const centerX=(main.minX+main.maxX)/2,mainWidth=main.maxX-main.minX;
  const setback=Math.min(.85,Math.max(.48,height*.23));
  const frontLight=(x,length)=>({x,z:main.minZ-setback,length,alongX:true,
    aim:[x,caseHeight*.61,main.minZ]});
  const fixtures=wing?[frontLight(centerX,mainWidth*.66)]:[
    frontLight(centerX-mainWidth*.25,mainWidth*.38),frontLight(centerX+mainWidth*.25,mainWidth*.38)
  ];
  if(wing){
    const z=(wing.minZ+wing.maxZ)/2;
    const sideFace=bounds.returnSide==='right'?wing.minX:wing.maxX;
    fixtures.push({x:sideFace+(bounds.returnSide==='right'?-setback:setback),z,
      length:(wing.maxZ-wing.minZ)*.66,alongX:false,aim:[sideFace,caseHeight*.61,z]});
  }
  for(const {x,z,length,alongX} of fixtures){
    const half=Math.min(.82,length/2),y=height-.026;
    const bar=(mat,offset,start,end,width)=>{
      if(alongX)panel(mat,'y',y-offset,x+start,x+end,z-width,z+width,-1);
      else panel(mat,'y',y-offset,x-width,x+width,z+start,z+end,-1);
    };
    bar(track,0,-half,half,.035);
    bar(cove,.001,-half*.86,-half*.12,.012);
    const radius=Math.min(.019,half*.10);
    for(const position of [.20,.47,.74]){
      const cx=x+(alongX?position*half:0),cz=z+(alongX?0:position*half);
      const points=[],uv=[];
      for(let n=0;n<12;n++){
        const a=n*Math.PI/6,px=cx+radius*Math.cos(a),pz=cz+radius*Math.sin(a);
        points.push([px,y-.001,pz]);uv.push([px,pz]);
      }
      face(lens,points,[0,-1,0],uv);
    }
  }
  return fixtures;
}
