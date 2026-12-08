// The bedside, headboard and wardrobe share the rear wall. Keep the aisle
// between the product and the bed clear throughout the guided walk.
function suiteLeft({left,cabinet}){
  return Math.max(left,cabinet.minX-3.12);
}
export function suiteObstacle(bounds){
  const {left,front,back,cabinet}=bounds;
  if(![left,front,back,cabinet?.minX].every(Number.isFinite))return null;
  const start=suiteLeft(bounds);
  const box={minX:start+.045,maxX:start+2.28,minZ:back-2.53,maxZ:back-.13};
  return box.maxX<=cabinet.minX-.65&&box.minZ>=front+.65?box:null;
}

const palettes={
  linen:{fabric:[.63,.51,.40],quilt:[.91,.84,.72],accent:[.36,.27,.21],rug:[.54,.45,.36]},
  walnut:{fabric:[.53,.38,.27],quilt:[.85,.76,.65],accent:[.31,.24,.20],rug:[.48,.38,.31]},
  travertine:{fabric:[.76,.69,.59],quilt:[.96,.90,.80],accent:[.59,.39,.29],rug:[.68,.58,.46]},
  sage:{fabric:[.55,.56,.44],quilt:[.90,.86,.76],accent:[.36,.42,.32],rug:[.57,.54,.43]},
  loft:{fabric:[.43,.40,.39],quilt:[.85,.83,.78],accent:[.33,.36,.37],rug:[.45,.43,.40]}
};
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l);};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const signedPower=(n,p)=>Math.sign(n)*Math.abs(n)**p;
const tau=2*Math.PI;

// Sample a small smooth patch into the room's existing material batch. The
// supplied normal is optional; cloth and curved furniture use the derivatives
// of their actual surface, including its folds, for lighting.
function patch(mat,nu,nv,at,normal,shade){
  const start=mat.positions.length/3,step=.0004;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const u=i/nu,v=j/nv,p=at(u,v);
    const n=normal?normal(u,v):unit(cross(sub(at(u+step,v),at(u-step,v)),sub(at(u,v+step),at(u,v-step))));
    mat.positions.push(...p);mat.normals.push(...n);mat.uv.push(u,v);
    const c=shade?.(u,v)??1;mat.colors.push(c,c,c);
  }
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    const a=start+j*(nu+1)+i,b=a+1,c=b+nu+1,d=a+nu+1;
    mat.indices.push(a,b,c,a,c,d);
  }
}

// Four samples across each curved bevel and one broad flat centre. All six
// patches share analytic bevel normals, so upholstery corners shade smoothly.
function upholstered(mat,center,dimensions,radius){
  const h=dimensions.map(n=>n/2),r=Math.min(radius,...h.map(n=>n*.98));
  const cuts=h.map(n=>[-n,-n+r*.34,-n+r*.68,-n+r,n-r,n-r*.68,n-r*.34,n]);
  const sample=(axis,t)=>{
    const x=clamp(t*7,0,7),i=Math.min(6,Math.floor(x));return cuts[axis][i]+(cuts[axis][i+1]-cuts[axis][i])*(x-i);
  };
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
    const a=(axis+1)%3,b=(axis+2)%3;
    function point(u,v){
      const p=[0,0,0];p[axis]=sign*h[axis];p[a]=sample(a,sign>0?u:1-u);p[b]=sample(b,v);
      const inner=p.map((n,k)=>clamp(n,r-h[k],h[k]-r)),n=unit(sub(p,inner));
      return {p:inner.map((v,k)=>center[k]+v+r*n[k]),n};
    }
    patch(mat,7,7,(u,v)=>point(u,v).p,(u,v)=>point(u,v).n);
  }
}

function pillow(mat,x,y,z,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw),tilt=.33,ct=Math.cos(tilt),st=Math.sin(tilt);
  const at=(u,v)=>{
    const a=u*tau,b=(v-.5)*Math.PI,ring=signedPower(Math.cos(b),.55);
    const dx=.348*ring*signedPower(Math.cos(a),.49),dy=.105*signedPower(Math.sin(b),.72);
    const dz=.216*ring*signedPower(Math.sin(a),.49),depth=dz*ct+dy*st;
    return [x+dx*c+depth*s,y+dy*ct-dz*st,z+depth*c-dx*s];
  };
  // v then u yields the outward normal of this Y-up parametrization. Smooth
  // polar normals are measured just off the endcaps to avoid zero-area tangents.
  patch(mat,12,34,(v,u)=>at(u,v),(v,u)=>{
    const k=clamp(v,.001,.999);
    return unit(cross(sub(at(u,k+.0004),at(u,k-.0004)),sub(at(u+.0004,k),at(u-.0004,k))));
  });
}

function lampProfile(mat,x,z,profile){
  for(let i=0;i<profile.length-1;i++){
    const [r0,y0]=profile[i],[r1,y1]=profile[i+1];
    patch(mat,1,28,(v,u)=>{
      const a=tau*u,r=r0+(r1-r0)*v;return [x+r*Math.cos(a),y0+(y1-y0)*v,z+r*Math.sin(a)];
    },(_,u)=>unit([(y1-y0)*Math.cos(tau*u),r0-r1,(y1-y0)*Math.sin(tau*u)]));
  }
}

// Accepts addBedroomRoom's existing surface/face/panel callbacks and bounds.
// Geometry is generated once per assembled room and grouped by material. It
// has no texture requests, component animation, or per-frame work.
export function addSuiteFurniture({surface,panel,bounds,preset='linen'}){
  const footprint=suiteObstacle(bounds);if(!footprint)return null;
  const left=suiteLeft(bounds),p=palettes[preset]||palettes.linen,x=left+1.40,head=.31;
  const upholstery=surface('Suite upholstery',p.fabric,.93),mattress=surface('Suite mattress',[.86,.81,.73],.94);
  const quilt=surface('Suite duvet',p.quilt,.93),pillows=surface('Suite pillows',[.94,.89,.80],.95);
  const runner=surface('Suite folded throw',p.accent,.95),rug=surface('Suite woven rug',p.rug,.99);
  const wood=surface('Suite bedside timber',[.43,.32,.23],.68),bronze=surface('Suite bronze',[.31,.24,.17],.43);
  const shade=surface('Suite lamp shade',[.89,.78,.64],.82,null,[.045,.029,.013]);
  const rightRug=x+1.16,leftRug=x-1.10,nearRug=head+.21,farRug=head+2.52;
  panel(rug,'y',.008,leftRug,rightRug,nearRug,farRug,1);
  // Flat-weave bands are actual, shallow textile details; the rug remains flat
  // for camera navigation. The varied bands are confined to the two ends.
  for(const edge of [nearRug,farRug-.094])for(const offset of [.009,.018,.043,.067,.075]){
    panel(rug,'y',.009,leftRug+.01,rightRug-.01,edge+offset,edge+offset+.004,1,()=>.71);
  }
  upholstered(wood,[x,.09,head+1.14],[1.47,.18,1.90],.025);
  upholstered(upholstery,[x,.235,head+1.13],[1.70,.26,2.05],.075);
  upholstered(mattress,[x,.41,head+1.14],[1.60,.21,2.00],.068);
  upholstered(upholstery,[x,.63,head-.075],[1.74,1.12,.17],.082);
  for(let i=0;i<4;i++)upholstered(upholstery,[x+(i-1.5)*.418,.68,head+.006],[.421,1.005,.111],.054);
  pillow(pillows,x-.361,.588,head+.37,-.055);pillow(pillows,x+.361,.588,head+.375,.048);

  // Fold density and drape depth grow towards the foot. The blanket goes over
  // the mattress and down both edges; the throw follows the same cloth surface.
  function cloth(u,v){
    const t=u*2-1,side=Math.max(0,(Math.abs(t)-.81)/.19),foot=Math.max(0,(v-.9)/.1);
    const fold=.014*Math.sin(t*13+v*6)+.007*Math.cos(v*17-t*4)+.005*Math.sin(t*21+v*15);
    const dx=.78*t+.045*Math.sign(t)*side;
    const drop=.196*(1-(1-Math.min(1,side*side))*(1-Math.min(1,foot*foot)));
    return [x+dx,.552+fold-drop,head+.58+v*1.59+.018*Math.sin(7*t+.8)*(1-v)];
  }
  patch(quilt,23,36,(v,u)=>cloth(u,v));
  patch(quilt,6,36,(v,u)=>{
    const a=cloth(u,v*.092);a[1]+=.014+.020*Math.sin(Math.PI*v);a[2]-=.008;return a;
  });
  patch(runner,11,36,(v,u)=>{
    const a=cloth(u,.669+v*.196+.012*Math.sin(u*6));a[1]+=.016+.003*Math.sin(u*52+v*13);
    return a;
  });
  const nightX=left+.27,nightZ=head+.32;
  lampProfile(wood,nightX,nightZ,[[.148,.014],[.148,.42],[.199,.437],[.207,.456],[.199,.474],[.0001,.474]]);
  lampProfile(bronze,nightX,nightZ,[[.069,.474],[.081,.485],[.082,.5],[.044,.547],[.022,.62],[.013,.68],[.013,.762]]);
  lampProfile(shade,nightX,nightZ,[[.157,.745],[.167,.752],[.115,.923],[.11,.927],[.0001,.927]]);
  // Textile profiles use positive depth from the headboard. Mount them on
  // the back wall with matching face winding and world-space normals.
  for(const batch of [upholstery,mattress,quilt,pillows,runner,rug,wood,bronze,shade]){
    for(let i=2;i<batch.positions.length;i+=3){
      batch.positions[i]=bounds.back-batch.positions[i];
      batch.normals[i]*=-1;
    }
    for(let i=0;i<batch.indices.length;i+=3){
      [batch.indices[i+1],batch.indices[i+2]]=[batch.indices[i+2],batch.indices[i+1]];
    }
  }
  return footprint;
}
