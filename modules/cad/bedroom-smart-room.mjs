import {finishes} from '../../cad-materials.mjs?v=551';

const name=part=>'Mark room / '+part;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const tint=(base,light)=>base.map((channel,i)=>channel*light[i]);
const dark=[0,0,0];

// Room coatings are neutral mineral finishes. Borrow a small amount of the
// actual panel hue, with a brighter surround for darker lacquer and walnut.
// glTF material factors and the model-viewer facade both use linear RGB.
export function smartRoomAppearance(finish,period='day'){
  const hex=(finishes[finish]?.color||finishes['matte-greige'].color).slice(1);
  const linear=[0,2,4].map(i=>{
    const srgb=parseInt(hex.slice(i,i+2),16)/255;
    return srgb<=.04045?srgb/12.92:((srgb+.055)/1.055)**2.4;
  });
  const luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
  const contrast=1-Math.sqrt(luminance);
  // Transfer chroma independently of brightness. A dark carcass therefore
  // gets a brighter backdrop even when the paint takes on its undertone.
  const undertone=(base,weight)=>base.map((c,i)=>Math.min(1,Math.max(0,c+(linear[i]-luminance)*weight)));
  const plaster=undertone(mix([.53,.50,.47],[.94,.89,.81],contrast),.22);
  const tile=undertone(mix([.46,.43,.40],[.72,.68,.61],contrast),.15);
  const night=period==='night';
  const tone=night?[.52,.44,.36]:[1,1,1];
  const coating=(color,glow=dark)=>({color:tint(color,tone),glow});
  return {
    [name('Lime plaster')]:coating(plaster),
    [name('Honed porcelain')]:coating(tile),
    [name('Tray ceiling')]:coating([.85,.82,.77]),
    [name('Brushed reveal')]:coating(mix([.20,.16,.12],linear,.12)),
    [name('Recessed track')]:coating([.037,.034,.03]),
    [name('Daylight screen')]:night?
      {color:[.07,.095,.135],glow:[.01,.017,.03]}:
      {color:[.91,.88,.81],glow:[.48,.47,.44]},
    [name('Cove diffuser')]:{color:[.93,.79,.57],glow:night?[.98,.56,.24]:[.46,.31,.16]},
    [name('Reflector lens')]:{color:[.98,.88,.70],glow:night?[1,.78,.48]:[.54,.46,.34]}
  };
}

function intervalCuts(values,lo,hi){
  return [...new Set([lo,hi,...values.filter(n=>n>lo&&n<hi)])].sort((a,b)=>a-b);
}

// Downlights are shared with the visual ceiling trim. Mount both to the
// architecture, outside the cabinet's inverse-Z manufacturing coordinate frame.
export function addAdaptiveRoomLights(model,roomRoot,centers,height){
  const ext='KHR_lights_punctual';
  model.extensionsUsed=[...new Set([...(model.extensionsUsed||[]),ext])];
  model.extensions??={};
  model.extensions[ext]??={lights:[]};
  const light=model.extensions[ext].lights.push({
    name:'Recessed ceiling light',type:'spot',color:[1,.78,.55],intensity:15,range:5.2,
    spot:{innerConeAngle:.41,outerConeAngle:.84}
  })-1;
  const root=model.nodes[roomRoot];
  root.children??=[];
  for(const [x,z] of centers){
    root.children.push(model.nodes.push({name:'Recessed ceiling light',translation:[x,height-.031,z],
      rotation:[-Math.SQRT1_2,0,0,Math.SQRT1_2],extensions:{[ext]:{light}},extras:{previewOnly:true,roomPreset:'adaptive'}})-1);
  }
}

// Preview-only architectural shell with single-sided, inward-facing walls.
// No interior props are introduced. The side opening and coves are real
// recesses, so the window and ceiling lines have parallax in orbit and walk.
export function addAdaptiveRoom({bounds,surface,panel,face,finish,period}){
  const {left,right,front,back,height,cabinet,corner}=bounds;
  const appearance=smartRoomAppearance(finish,period);
  const material=(key,roughness,map)=>{
    const {color,glow}=appearance[name(key)];
    return surface(key,color,roughness,map,glow);
  };
  const plaster=material('Lime plaster',.92,'wall'),floor=material('Honed porcelain',.68,'floor');
  const ceiling=material('Tray ceiling',.93),trim=material('Brushed reveal',.54);
  const track=material('Recessed track',.73),glass=material('Daylight screen',.82);
  const cove=material('Cove diffuser',.68),lens=material('Reflector lens',.44);
  const {minX,maxX,minZ,maxZ,height:caseHeight}=cabinet;

  const across=(v,lo,hi)=>Math.max(lo-v,0,v-hi);
  const contact=r=>Math.exp(-r*10);
  const xs=intervalCuts([minX-.65,minX-.21,minX-.055,minX,maxX,maxX+.055,maxX+.21,maxX+.65],left,right);
  const zs=intervalCuts([minZ-.65,minZ-.21,minZ-.055,minZ,maxZ],front,back);
  const heightCuts=intervalCuts([.10,.30,caseHeight,caseHeight+.09,caseHeight+.30,height-.16],0,height);
  const floorShade=(x,y,z)=>.98-.33*contact(Math.hypot(across(x,minX,maxX),across(z,minZ,maxZ)));
  const rearShade=(x,y)=>.97-.21*contact(Math.hypot(across(x,minX,maxX),Math.max(0,y-caseHeight)))-.06*contact(y);
  for(let i=1;i<xs.length;i++){
    for(let j=1;j<zs.length;j++)panel(floor,'y',0,xs[i-1],xs[i],zs[j-1],zs[j],1,floorShade);
    for(let j=1;j<heightCuts.length;j++)panel(plaster,'z',back+.008,xs[i-1],xs[i],heightCuts[j-1],heightCuts[j],-1,rearShade);
  }
  // Flush wall panels and a shadow-line skirting keep a human-scale joint
  // visible near the product, even in the tightly framed phone view.
  for(const [a,b,step] of [[minX-.36,left,-1.12],[maxX+.36,right,1.12]]){
    for(let x=a;step>0?x<b:x>b;x+=step){
      panel(trim,'z',back+.005,x-.002,x+.002,.068,height-.12,-1,()=>.78);
    }
  }
  for(const [a,b] of [[left,minX],[maxX,right]])if(b>a){
    panel(trim,'z',back+.005,a,b,.048,.054,-1,()=>.68);
  }
  // Fine joints on physical 1200 × 900 mm porcelain slabs.
  for(let x=left+1.2;x<right-.003;x+=1.2)panel(trim,'y',.0007,x,x+.0023,front,back,1);
  for(let z=front+.9;z<back-.003;z+=.9)panel(trim,'y',.0007,left,right,z,z+.0023,1);

  // On a right-hand return the window belongs on the free left wall.
  const side=corner?left:right,sign=corner?1:-1;
  const other=corner?right:left;
  const openNear=Math.max(front+.42,back-Math.min((back-front)*.68,4.8));
  const openFar=back-.32,sill=.095,head=height-.27;
  panel(plaster,'x',other,front,back,0,height,-sign);
  panel(plaster,'z',front,left,right,0,height,1);
  panel(plaster,'x',side,front,openNear,0,height,sign);
  panel(plaster,'x',side,openFar,back,0,height,sign);
  panel(plaster,'x',side,openNear,openFar,0,sill,sign);
  panel(plaster,'x',side,openNear,openFar,head,height,sign);
  const frameX=side+.004*sign,paneX=side-.085*sign;
  const x0=Math.min(paneX,frameX),x1=Math.max(paneX,frameX);
  panel(trim,'y',sill,x0,x1,openNear,openFar,1);
  panel(trim,'y',head,x0,x1,openNear,openFar,-1);
  panel(trim,'z',openNear,x0,x1,sill,head,1);panel(trim,'z',openFar,x0,x1,sill,head,-1);
  panel(glass,'x',paneX,openNear,openFar,sill,head,sign,(_,y)=>.75+.25*(y-sill)/(head-sill));
  const spans=Math.ceil((openFar-openNear)/1.04);
  for(let i=0;i<=spans;i++){
    const z=openNear+(openFar-openNear)*i/spans;
    panel(trim,'x',frameX,z-.012,z+.012,sill,head,sign);
  }

  // Lowered perimeter with a 95 mm shadow gap and an independently
  // emissive inner reveal around the raised central ceiling panel.
  const inset=.33,gap=.095,innerL=left+inset,innerR=right-inset,innerF=front+inset,innerB=back-inset;
  const lip=height-.12;
  panel(ceiling,'y',height,left,right,front,back,-1);
  for(const [xa,xb,za,zb] of [[left,innerL,front,back],[innerR,right,front,back],[innerL,innerR,front,innerF],[innerL,innerR,innerB,back]]){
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
  panel(ceiling,'y',height-.023,innerL+gap,innerR-gap,innerF+gap,innerB-gap,-1);

  // Flush magnetic tracks and grouped recessed lenses. An inward-facing disc
  // disappears from cameras above the cutaway ceiling just like the ceiling.
  const litCenters=[];
  const frontOfCase=Math.max(innerF+.28,minZ-.58);
  const span=Math.max(.28,Math.min((maxX-minX)*.39,(innerR-innerL)*.23));
  const middle=(minX+maxX)/2;
  for(const x of [middle-span,middle+span]){
    const z=frontOfCase,y=height-.026;
    panel(track,'y',y,x-.040,x+.040,z-.29,z+.29,-1);
    for(let i=-2;i<=2;i++){
      const cz=z+i*.096,points=[],uv=[];
      for(let n=0;n<12;n++){
        const a=n*Math.PI/6,px=x+.023*Math.cos(a),pz=cz+.023*Math.sin(a);
        points.push([px,y-.001,pz]);uv.push([px,pz]);
      }
      face(lens,points,[0,-1,0],uv);
    }
    litCenters.push([x,z]);
  }
  return litCenters;
}
