"use strict";

function meshPolygon(points){
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  if(!Array.isArray(points)||points.length<3||points.length>513)throw Error("راجع عدد نقاط محيط القطعة.");
  let poly=points.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error("راجع إحداثيات المحيط.");return p;});
  if(poly[0][0]===poly.at(-1)[0]&&poly[0][1]===poly.at(-1)[1])poly.pop();
  if(poly.length<3)throw Error("محيط القطعة غير مكتمل.");
  let maxX=-Infinity,minX=Infinity,maxY=-Infinity,minY=Infinity;
  for(const [x,y] of poly){maxX=Math.max(maxX,x);minX=Math.min(minX,x);maxY=Math.max(maxY,y);minY=Math.min(minY,y);}
  const eps=Math.max(maxX-minX,maxY-minY,1)**2*1e-12;
  poly=poly.filter((p,i,all)=>Math.abs(cross(all[(i+all.length-1)%all.length],p,all[(i+1)%all.length]))>eps);
  if(poly.length<3)throw Error("المحيط يحتاج إلى مساحة مغلقة.");
  if(poly.reduce((sum,p,i)=>sum+p[0]*poly[(i+1)%poly.length][1]-poly[(i+1)%poly.length][0]*p[1],0)<0)poly.reverse();
  const indices=poly.map((_,i)=>i),tri=[];
  while(indices.length>3){
    let found=false;
    for(let k=0;k<indices.length;k++){
      const ai=indices[(k+indices.length-1)%indices.length],bi=indices[k],ci=indices[(k+1)%indices.length];
      const a=poly[ai],b=poly[bi],c=poly[ci];
      if(cross(a,b,c)<=eps)continue;
      if(indices.some(j=>j!==ai&&j!==bi&&j!==ci&&cross(a,b,poly[j])>=-eps&&cross(b,c,poly[j])>=-eps&&cross(c,a,poly[j])>=-eps))continue;
      tri.push([ai,bi,ci]);indices.splice(k,1);found=true;break;
    }
    if(!found)throw Error("راجع محيط القطعة وتأكد من عدم تقاطع حوافه.");
  }
  tri.push([...indices]);return {poly,tri,grainAlongV:maxY-minY>maxX-minX};
}
// Principal axes of the filled outline, independent of its sampling density.
function orbitGrainAxis(poly,transverse){
  const ox=poly[0][0],oy=poly[0][1];
  let area=0,sx=0,sy=0,xx=0,yy=0,xy=0;
  for(let i=0;i<poly.length;i++){
    const next=poly[(i+1)%poly.length],x=poly[i][0]-ox,y=poly[i][1]-oy,u=next[0]-ox,v=next[1]-oy;
    const cross=x*v-y*u;area+=cross;sx+=(x+u)*cross;sy+=(y+v)*cross;
    xx+=(x*x+x*u+u*u)*cross;yy+=(y*y+y*v+v*v)*cross;
    xy+=(2*x*y+x*v+u*y+2*u*v)*cross;
  }
  const cx=sx/(3*area),cy=sy/(3*area);
  const diff=(xx-yy)/(6*area)-cx*cx+cy*cy,twice=xy/(6*area)-2*cx*cy;
  const angle=(Math.hypot(diff,twice)<1e-8?0:.5*Math.atan2(twice,diff))+(transverse?Math.PI/2:0);
  return [Math.cos(angle),Math.sin(angle)];
}
// Each bore becomes a dark disc on the face it enters, at its real position and diameter.
// Discs stay separate from the panel mesh, so shadows, fitting and measuring see the board alone.
function orbitBores(bores,part,vec,lift){
  const out=[],t=part.thickness,o=part.origin,steps=20;
  const disc=(center,normal,radius)=>{
    const seed=Math.abs(normal[2])<.9?[0,0,1]:[1,0,0],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const across=cross(seed,normal),size=Math.hypot(...across),x=across.map(v=>v/size),y=cross(normal,x),n=vec(...normal);
    const at=angle=>vec(...center.map((v,i)=>v+normal[i]*lift+radius*(x[i]*Math.cos(angle)+y[i]*Math.sin(angle)))).map((v,i)=>v+o[i]);
    const hub=vec(...center.map((v,i)=>v+normal[i]*lift)).map((v,i)=>v+o[i]);
    for(let i=0;i<steps;i++)for(const p of [hub,at(i*2*Math.PI/steps),at((i+1)*2*Math.PI/steps)])out.push(...p,...n,0,0,0);
  };
  for(const b of bores){
    if(![b.u,b.v,b.w,b.diameter].every(Number.isFinite)||b.diameter<=0||!Array.isArray(b.axis)||!b.axis.every(Number.isFinite))continue;
    const top=[0,0,1],bottom=[0,0,-1],radius=b.diameter/2;
    if(b.face==="top"||b.face==="bottom"){
      disc([b.u,b.v,b.face==="top"?t:0],b.face==="top"?top:bottom,radius);
      if(b.through)disc([b.u,b.v,b.face==="top"?0:t],b.face==="top"?bottom:top,radius);
    }else{
      const length=Math.hypot(...b.axis);if(length>1e-9)disc([b.u,b.v,b.w],b.axis.map(v=>-v/length),radius);
    }
  }
  return new Float32Array(out);
}
// A mitred board reaches the outer corner on its long face and stops one thickness short on the other.
function orbitMitred(miters,thickness){
  const {finished,longFace}=miters[0],rect=(u,v)=>[[u[0],v[0]],[u[1],v[0]],[u[1],v[1]],[u[0],v[1]]];
  if(!finished||![...finished.u,...finished.v].every(Number.isFinite))return null;
  const inner=[[...finished.u],[...finished.v]];
  for(const {edge:[a,b]} of miters){
    const k=Math.abs(a[0]-b[0])<1e-6?0:1,range=[finished.u,finished.v][k],side=Math.abs(a[k]-range[0])<Math.abs(a[k]-range[1])?0:1;
    inner[k][side]+=side?-thickness:thickness;
  }
  const long=rect(finished.u,finished.v),short=rect(...inner);
  return longFace==="top"?[short,long]:[long,short];
}
const orbitBoreFinish={kind:"mdf",color:[.12,.10,.09],period:[430,430]};
const orbitPickColor=[.12,.62,.80];
function orbitPartFinish(mesh,part,fallback){
  const finish=part.finish||fallback;
  return mesh.selected&&mesh.selected===part.id?{kind:"mdf",period:[430,430],color:finish.color.map((v,i)=>v*.25+orbitPickColor[i]*.75)}:finish;
}
function orbitMesh(spec,cadBases){
  if(!Array.isArray(spec.parts)||!spec.parts.length||spec.parts.length>256)throw Error("راجع عدد قطع الموديل.");
  const total=spec.parts.reduce((s,p)=>s+(p.outline?.length||0),0);
  if(total>40000)throw Error("المحيط التفصيلي أكبر من حد المعاينة على الجهاز.");
  const bores=new Map();
  for(const b of Array.isArray(spec.joinery?.bores)?spec.joinery.bores:[]){if(!bores.has(b.part))bores.set(b.part,[]);bores.get(b.part).push(b);}
  const parts=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of spec.parts){
    const axes={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]}[p.plane],o=p.origin,t=p.thickness;
    if(!axes||!Array.isArray(o)||o.length!==3||!o.every(Number.isFinite)||!Number.isFinite(t)||t<=0)throw Error("راجع اتجاه القطعة وموقعها وسماكتها.");
    const cuts=(Array.isArray(spec.joinery?.miters)?spec.joinery.miters:[]).filter(m=>m.part===p.id),mitred=cuts.length?orbitMitred(cuts,t):null;
    const {poly,tri}=meshPolygon(mitred?mitred[0]:p.outline),vertices=[],levels=mitred||[poly,poly];
    // A split veneer around the inset is laid from one sheet across both faces.
    const sheet=p.plane==="xy"&&/-Walnut-(End|Field)$/.test(p.id);
    const axis=sheet?(p.grain==="transverse"?[0,1]:[1,0]):orbitGrainAxis(poly,p.grain==="transverse");
    const basis=cadBases?.[parts.length];
    if(basis&&(!Array.isArray(basis)||basis.length!==3||!basis.every(row=>Array.isArray(row)&&row.length===3&&row.every(Number.isFinite))))throw Error("Invalid CAD orientation");
    const vec=(u,v,z)=>{
      if(basis)return [0,1,2].map(i=>basis[0][i]*u+basis[1][i]*v+basis[2][i]*z);
      const r=[0,0,0];r[axes[0]]=u;r[axes[1]]=v;r[axes[2]]=z;return r;
    };
    const localLo=[Infinity,Infinity,Infinity],localHi=[-Infinity,-Infinity,-Infinity];
    for(const [level,z] of [[0,0],[1,t]]){
      for(const [u,v] of levels[level]){
        vec(u,v,z).forEach((coord,j)=>{const a=coord+o[j];localLo[j]=Math.min(localLo[j],a);localHi[j]=Math.max(localHi[j],a);lo[j]=Math.min(lo[j],a);hi[j]=Math.max(hi[j],a);});
      }
    }
    const seed=sheet?0:[...String(p.id)].reduce((v,ch)=>(v*31+ch.codePointAt(0))>>>0,17)%77;
    function vertex(i,z,normal,edge){
      const [u,v]=levels[z===0?0:1][i],xyz=vec(u,v,z).map((a,j)=>a+o[j]);
      const gu=sheet?u+o[0]:u,gv=sheet?v+o[1]:v;
      const coords=[gu*axis[0]+gv*axis[1],gv*axis[0]-gu*axis[1]];
      vertices.push(...xyz,...normal,coords[0]+seed*19,coords[1]+seed*13+(edge?z:0),edge?0.65:1);
    }
    for(const triangle of tri){
      for(const z of [0,t]){
        const n=vec(0,0,z===0?-1:1);
        for(const i of triangle)vertex(i,z,n,false);
      }
    }
    for(let i=0;i<poly.length;i++){
      const j=(i+1)%poly.length,du=poly[j][0]-poly[i][0],dv=poly[j][1]-poly[i][1],d=Math.hypot(du,dv);
      if(!d)continue;
      const flare=mitred?((levels[1][i][0]-poly[i][0])*dv-(levels[1][i][1]-poly[i][1])*du)/(d*t):0,slope=Math.hypot(1,flare);
      const normal=vec(dv/d/slope,-du/d/slope,-flare/slope);
      for(const [q,z] of [[i,0],[j,0],[j,t],[i,0],[j,t],[i,t]])vertex(q,z,normal,true);
    }
    const rings=[0,t].map((z,level)=>levels[level].map(([u,v])=>vec(u,v,z).map((v,i)=>v+o[i])));
    parts.push({id:p.id,axes,finish:orbitFinish(p.finish||p.material||spec.material||spec.parameters?.material,p.finishColor),vertices:new Float32Array(vertices),holes:orbitBores(bores.get(p.id)||[],p,vec,.3),rings,center:localLo.map((v,i)=>(v+localHi[i])/2),half:localHi.map((v,i)=>(v-localLo[i])/2)});
  }
  const center=lo.map((v,i)=>(v+hi[i])/2),radius=Math.max(1,Math.hypot(...hi.map((v,i)=>(v-lo[i])/2)));
  for(const p of parts)p.offset=p.center.map((v,i)=>(v-center[i])*.9);
  return {parts,center,radius,floor:lo[2],dimensionsMm:hi.map((value,axis)=>value-lo[axis])};
}
function finishColor(material,plain=[.66,.47,.32]){
  const s=String(material||"").toLowerCase();
  if(/أبيض|ابيض|white|ترافنت|كريم|cream/.test(s))return [.89,.85,.75];
  if(/أسود|اسود|black|فحمي/.test(s))return [.25,.24,.24];
  if(/رمادي|رصاصي|gr[ae]y/.test(s))return [.52,.53,.53];
  if(/بلوط|oak/.test(s))return [.76,.58,.40];
  if(/جوز|walnut|ceviz/.test(s))return [.53,.33,.20];
  return plain;
}
function orbitBasis(yaw,pitch){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  return {right:[-sy,cy,0],up:[-cy*sp,-sy*sp,cp],eye:[cy*cp,sy*cp,sp]};
}
// Seamless material samples are shared by WebGL and the offline CPU rasterizer.
const orbitTextures=new Map();
function orbitFinish(material,colorHex){
  const name=String(material||"").toLowerCase().replaceAll("-","_");
  const wood=(kind,color,period)=>({kind,color,period});
  const tinted=/^#[0-9a-f]{6}$/i.test(colorHex)?[1,3,5].map(i=>parseInt(colorHex.slice(i,i+2),16)/255):null;
  const stock={
    beech:["beech",[.77,.57,.43],[650,310]],ash:["ash",[.78,.69,.54],[770,330]],
    maple:["maple",[.86,.75,.58],[590,270]],smoked_oak:["smoked_oak",[.35,.265,.19],[790,330]],
    linen:["linen",[.80,.74,.63],[82,78]],boucle:["boucle",[.82,.79,.71],[115,115]],
    chenille:["chenille",[.65,.48,.40],[85,66]],velvet:["velvet",[.36,.48,.43],[70,90]],
    twill:["twill",[.44,.49,.51],[92,92]],microfiber:["microfiber",[.62,.54,.47],[58,58]]
  };
  const preset=Object.hasOwn(stock,name)&&stock[name];
  if(preset)return wood(preset[0],tinted||preset[1],preset[2]);
  if(name==="upholstery")return wood("upholstery",tinted||[.49,.63,.63],[74,74]);
  if(name==="foam")return wood("foam",tinted||[.85,.86,.65],[85,85]);
  if(/burgundy|rosso|bordeaux|عنابي/.test(name)||(/marble/.test(name)&&tinted&&tinted[0]>1.32*tinted[1]))return wood("burgundy_marble",tinted||[.42,.12,.15],[810,620]);
  if(/travert|تراف|تراڤ/.test(name))return wood("travertine",[.82,.76,.65],[700,430]);
  if(/marble|mermer|رخام/.test(name))return wood("marble",[.88,.89,.88],[760,700]);
  if(/turkish_walnut|turkish walnut|türk.*ceviz|جوز.*تركي/.test(name))return wood("turkish_walnut",tinted||[.54,.36,.22],[890,340]);
  if(/plywood|kontrplak|contreplaqu|фанер|كونتر|ابلكاش|رقائقي/.test(name))return wood("birch_plywood",tinted||[.83,.72,.53],[650,300]);
  if(/oak|بلوط|meşe/.test(name))return wood("oak",tinted||[.72,.55,.36],[800,330]);
  if(/walnut|جوز|ceviz|noyer|орех/.test(name))return wood("american_walnut",tinted||[.45,.30,.21],[980,390]);
  const hex=/^#[0-9a-f]{6}$/i;
  if(hex.test(name)||/mdf|yonga|suntalam|melamin|paint|lacquer|دهان|أبيض|كريمي|أسود|رصاصي|cream|white|ivory|black|gr[ae]y/.test(name)){
    const value=hex.test(colorHex)?colorHex:name;
    const color=hex.test(value)?[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255):
      (name==="paint"?[.78,.76,.71]:finishColor(name,/mdf|yonga|suntalam|melamin/.test(name)?[.78,.76,.71]:undefined));
    return wood("mdf",color,[430,430]);
  }
  return wood("american_walnut",finishColor(name),[980,390]);
}
function orbitTexture(kind){
  if(orbitTextures.has(kind))return orbitTextures.get(kind);
  const size=256,data=new Uint8Array(size*size),random=new Float32Array(size*size);
  let seed=124967;
  for(let i=0;i<random.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;random[i]=seed/4294967296;}
  function noise(x,y,nx,ny){
    x*=nx;y*=ny;const ix=Math.floor(x),iy=Math.floor(y);
    const u=x-ix,v=y-iy,s=u*u*(3-2*u),t=v*v*(3-2*v);
    const read=(a,b)=>random[((a%nx+nx)%nx)*256+(b%ny+ny)%ny];
    const a=read(ix,iy),b=read(ix+1,iy),c=read(ix,iy+1),d=read(ix+1,iy+1);
    return (a+(b-a)*s)*(1-t)+(c+(d-c)*s)*t;
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size,y=j/size,index=j*size+i;
    let tone;
    if(kind==="american_walnut"){
      const bent=y+.17*(noise(x,y,3,3)-.5)+.022*Math.sin(2*Math.PI*x);
      tone=.44*(noise(x,bent,3,28)-.5)+.22*(noise(x,bent,7,98)-.5);
    }else if(kind==="turkish_walnut"){
      const curl=y+.20*(noise(x,y,4,3)-.5)+.035*Math.sin(4*Math.PI*x);
      const ribbon=Math.cos(2*Math.PI*(12*curl+.7*noise(x,y,3,5)));
      tone=.21*ribbon+.23*(noise(x,curl,8,61)-.5);
    }else if(kind==="birch_plywood"){
      const bend=y+.055*(noise(x,y,4,4)-.5);
      tone=.24*(noise(x,bend,3,34)-.5)+.13*(noise(x,bend,10,80)-.5);
    }else if(kind==="beech"){
      const ray=Math.max(0,noise(x,y,44,11)-.68);
      tone=.19*(noise(x,y,4,56)-.5)-.59*ray+.11*(noise(x,y,16,73)-.5);
    }else if(kind==="maple"){
      const curl=y+.037*Math.sin(4*Math.PI*x)+.028*(noise(x,y,3,5)-.5);
      tone=.14*(noise(x,curl,4,34)-.5)+.10*(noise(x,curl,6,78)-.5);
    }else if(kind==="ash"){
      const ring=y+.085*(noise(x,y,3,4)-.5);
      tone=.32*(noise(x,ring,3,26)-.5)-.78*Math.max(0,noise(x,ring,13,72)-.59);
    }else if(kind==="smoked_oak"){
      const ray=y+.059*(noise(x,y,3,6)-.5);
      tone=.39*(noise(x,ray,4,43)-.5)-.83*Math.max(0,noise(x,ray,20,82)-.60)+.13*(noise(x,y,46,12)-.5);
    }else if(kind==="oak"){
      const bent=y+.047*(noise(x,y,3,5)-.5);
      const pores=Math.max(0,noise(x,bent,22,88)-.56);
      tone=.36*(noise(x,bent,3,35)-.5)-.95*pores+.17*(noise(x,y,49,13)-.5);
    }else if(kind==="burgundy_marble"){
      const warp=.32*noise(x,y,3,4)+.11*noise(x,y,9,7)+.023*noise(x,y,31,27);
      const vein=Math.abs(Math.sin(2*Math.PI*(x+y+warp)));
      const second=Math.abs(Math.sin(2*Math.PI*(x-2*y+warp*.78)));
      tone=-.19+.12*(noise(x,y,6,8)-.5)+.59*Math.exp(-16*vein)+.21*Math.exp(-28*second);
    }else if(kind==="marble"){
      const curl=.29*noise(x,y,4,4)+.085*noise(x,y,13,9);
      const vein=Math.abs(Math.sin(2*Math.PI*(x+y+curl)));
      tone=.11*(noise(x,y,6,6)-.5)-.47*Math.exp(-13*vein)-.12*Math.exp(-4*vein);
    }else if(kind==="travertine"){
      const bend=y+.068*(noise(x,y,5,4)-.5);
      tone=.48*(noise(x,bend,4,28)-.5)+.12*(noise(x,y,8,9)-.5)-.99*Math.max(0,noise(x,bend,59,95)-.66);
    }else if(kind==="boucle"){
      tone=.55*(noise(x,y,42,44)-.5)+.24*Math.sin(2*Math.PI*(27*x+2*noise(x,y,15,16)))*Math.cos(2*Math.PI*26*y);
    }else if(kind==="twill"){
      tone=.19*Math.cos(2*Math.PI*27*(x+y))+.29*(random[index]-.5);
    }else if(kind==="chenille"){
      tone=.17*Math.cos(2*Math.PI*24*y)+.3*(noise(x,y,54,25)-.5);
    }else if(kind==="velvet"||kind==="microfiber"){
      tone=(kind==="velvet"?.26:.12)*(noise(x,y,8,17)-.5)+.23*(random[index]-.5);
    }else if(kind==="upholstery"||kind==="linen"){
      const weave=Math.sin(2*Math.PI*32*x)*Math.cos(2*Math.PI*32*y);
      tone=.31*weave+.34*(random[index]-.5)+.16*(noise(x,y,11,9)-.5);
    }else if(kind==="foam")tone=.55*(random[index]-.5)+.08*(noise(x,y,33,29)-.5);
    else tone=.015*(random[index]-.5);
    data[index]=Math.max(0,Math.min(255,Math.round(128+255*tone)));
  }
  orbitTextures.set(kind,data);return data;
}
const orbitDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function orbitGPU(canvas){
  const gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false});
  if(!gl)return null;
  const shader=(type,source)=>{
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vs=shader(gl.VERTEX_SHADER,`
    attribute vec3 aPos,aNormal,aGrain;
    uniform vec3 center,delta,right,up,eye;
    uniform vec2 scale;
    uniform float radius;
    varying vec3 grain,n;
    void main(){vec3 p=(aPos+delta-center)/radius;
      gl_Position=vec4(dot(p,right)*scale.x,dot(p,up)*scale.y,-dot(p,eye)*.22,1.);
      n=aNormal;grain=aGrain;}`);
  const fs=shader(gl.FRAGMENT_SHADER,`
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 grain,n;
    uniform vec3 color,viewEye;
    uniform float burgundy;
    uniform vec2 period;
    uniform sampler2D surface;
    void main(){
      vec3 normal=normalize(n),key=normalize(vec3(-.42,-.56,.82));
      float grainTone=texture2D(surface,fract(grain.xy/period)).r-.502;
      float light=.77+.26*max(dot(normal,key),0.)+.075*normal.z;
      float sheen=.032*pow(max(dot(normal,normalize(viewEye+key)),0.),9.);
      vec3 body=color*(1.+grainTone*.32*grain.z);
      body=mix(body,vec3(.96,.82,.76),burgundy*smoothstep(-.025,.35,grainTone)*.92);
      gl_FragColor=vec4(body*light+sheen,1.);
    }`);
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
  const un=Object.fromEntries(["center","delta","right","up","eye","viewEye","scale","radius","color","period","surface","burgundy"].map(k=>[k,gl.getUniformLocation(program,k)]));
  const at=["aPos","aNormal","aGrain"].map(k=>gl.getAttribLocation(program,k));at.forEach(a=>gl.enableVertexAttribArray(a));
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
  const textures=new Map();
  let buffer=null,previous=null,lastFinish;
  function bindFinish(kind){
    if(lastFinish===kind)return;
    let texture=textures.get(kind);
    if(texture)gl.bindTexture(gl.TEXTURE_2D,texture);
    else{
      texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,orbitTexture(kind));
      gl.generateMipmap(gl.TEXTURE_2D);textures.set(kind,texture);
    }
    lastFinish=kind;
  }
  return function draw(mesh,camera,color){
    if(previous!==mesh){
      if(buffer)gl.deleteBuffer(buffer);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      const count=mesh.parts.reduce((n,p)=>n+p.vertices.length+(p.holes?.length||0),0);
      gl.bufferData(gl.ARRAY_BUFFER,count*4,gl.STATIC_DRAW);let offset=0;
      for(const part of mesh.parts){gl.bufferSubData(gl.ARRAY_BUFFER,offset*4,part.vertices);part.start=offset/9;offset+=part.vertices.length;
        if(part.holes?.length){gl.bufferSubData(gl.ARRAY_BUFFER,offset*4,part.holes);part.holeStart=offset/9;offset+=part.holes.length;}}
      at.forEach((a,i)=>gl.vertexAttribPointer(a,3,gl.FLOAT,false,36,i*12));previous=mesh;
    }
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const {basis,scale,explode}=camera;
    gl.uniform3fv(un.center,camera.center||mesh.center);gl.uniform1f(un.radius,mesh.radius);gl.uniform2fv(un.scale,scale);
    for(const k of ["right","up","eye"])gl.uniform3fv(un[k],basis[k]);
    gl.uniform3fv(un.viewEye,basis.eye);gl.uniform1i(un.surface,0);
    for(const p of mesh.parts)for(const bored of p.holes?.length?[false,true]:[false]){
      const f=bored?orbitBoreFinish:orbitPartFinish(mesh,p,color);
      bindFinish(f.kind);
      gl.uniform1f(un.burgundy,f.kind==="burgundy_marble"?1:0);gl.uniform2fv(un.period,f.period);gl.uniform3fv(un.color,f.color);
      gl.uniform3fv(un.delta,p.offset.map(v=>v*explode));gl.drawArrays(gl.TRIANGLES,bored?p.holeStart:p.start,(bored?p.holes:p.vertices).length/9);
    }
  };
}
function orbitSoftware(canvas){
  const ctx=canvas.getContext("2d",{alpha:true});if(!ctx)throw Error("تعذّر تشغيل المنظور ثلاثي الأبعاد.");

  let pixels,depth;
  return function draw(mesh,camera,defaultColor){
    const width=canvas.width,height=canvas.height;
    if(!pixels||width!==pixels.width||height!==pixels.height){pixels=ctx.createImageData(width,height);depth=new Float32Array(width*height);}
    pixels.data.fill(0);depth.fill(-Infinity);
    const key=[-.42,-.56,.82].map(v=>v/Math.hypot(.42,.56,.82));
    const half=camera.basis.eye.map((v,i)=>v+key[i]),halfLength=Math.hypot(...half)||1;
    const {basis,scale,explode}=camera,bytes=pixels.data,sx=scale[0]*width/(2*mesh.radius),sy=scale[1]*height/(2*mesh.radius);
    for(const part of mesh.parts)for(const bored of part.holes?.length?[false,true]:[false]){
      const color=bored?orbitBoreFinish:orbitPartFinish(mesh,part,defaultColor),texture=orbitTexture(color.kind),kx=256/color.period[0],ky=256/color.period[1];
      const shift=part.offset.map((v,i)=>v*explode-(camera.center||mesh.center)[i]),v=bored?part.holes:part.vertices;
      for(let i=0;i<v.length;i+=27){
        const pts=[];
        for(let j=i;j<i+27;j+=9){
          const p=[v[j]+shift[0],v[j+1]+shift[1],v[j+2]+shift[2]];
          pts.push([width/2+orbitDot(p,basis.right)*sx,height/2-orbitDot(p,basis.up)*sy,orbitDot(p,basis.eye),v[j+6],v[j+7]]);
        }
        const [a,b,c]=pts,abx=b[0]-a[0],aby=b[1]-a[1],acx=c[0]-a[0],acy=c[1]-a[1],area=abx*acy-aby*acx;
        if(Math.abs(area)<0.01)continue;
        const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0])));
        const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
        const shade=.77+.26*Math.max(0,key[0]*v[i+3]+key[1]*v[i+4]+key[2]*v[i+5])+.075*v[i+5];
        const shine=.032*255*Math.pow(Math.max(0,(half[0]*v[i+3]+half[1]*v[i+4]+half[2]*v[i+5])/halfLength),9);
        const [r,g,bl]=color.color.map(channel=>channel*shade*255);
        for(let y=y0;y<=y1;y++){
          const py=y+.5-a[1];let u=((x0+.5-a[0])*acy-py*acx)/area, vv=(abx*py-aby*(x0+.5-a[0]))/area;
          for(let x=x0;x<=x1;x++,u+=acy/area,vv-=aby/area){
            if(u<-.00001||vv<-.00001||u+vv>1.00001)continue;
            const idx=y*width+x,z=a[2]+u*(b[2]-a[2])+vv*(c[2]-a[2]);
            if(z<depth[idx])continue;
            depth[idx]=z;
            const gx=a[3]+u*(b[3]-a[3])+vv*(c[3]-a[3]),gy=a[4]+u*(b[4]-a[4])+vv*(c[4]-a[4]);
            const uTex=gx*kx-.5,vTex=gy*ky-.5,tx=Math.floor(uTex),ty=Math.floor(vTex),fx=uTex-tx,fy=vTex-ty;
            const l=tx&255,rgt=(tx+1)&255,top=(ty&255)*256,btm=((ty+1)&255)*256;
            const sample=((1-fx)*texture[top+l]+fx*texture[top+rgt])*(1-fy)+((1-fx)*texture[btm+l]+fx*texture[btm+rgt])*fy;
            const tone=1+v[i+8]*(sample-128)*(.32/255);
            const k=idx*4;
            let vein=color.kind==="burgundy_marble"?Math.min(1,Math.max(0,(sample/255-.477)/.375)):0;vein=vein*vein*(3-2*vein)*.92;
            bytes[k]=r*tone*(1-vein)+244*shade*vein+shine;bytes[k+1]=g*tone*(1-vein)+209*shade*vein+shine;bytes[k+2]=bl*tone*(1-vein)+194*shade*vein+shine;bytes[k+3]=255;
          }
        }
      }
    }
    ctx.putImageData(pixels,0,0);
  };
}
function orbitShadowCanvas(target,mesh,camera){
  const ctx=target.getContext("2d"),w=target.width,h=target.height;
  ctx.clearRect(0,0,w,h);
  // Hide the ground when the camera looks up through it.
  if(camera.basis.eye[2]<.025)return;
  const {basis,scale,explode}=camera,sx=scale[0]*w/(2*mesh.radius),sy=scale[1]*h/(2*mesh.radius);
  const mask=orbitShadowCanvas.mask??=document.createElement("canvas");
  if(mask.width!==w||mask.height!==h){mask.width=w;mask.height=h;}
  const pen=mask.getContext("2d");pen.clearRect(0,0,w,h);pen.fillStyle="#453a2a";
  const polygon=pts=>{pen.beginPath();pen.moveTo(...pts[0]);for(const p of pts.slice(1))pen.lineTo(...p);pen.closePath();pen.fill();};
  for(const part of mesh.parts){
    const offset=part.offset.map(v=>v*explode);
    const ring=part.rings.map(points=>points.map(([x,y,z])=>{
      const lift=z+offset[2]-mesh.floor;
      const pos=[x+offset[0]+lift*.19-mesh.center[0],y+offset[1]+lift*.12-mesh.center[1],mesh.floor-mesh.center[2]];
      return [w/2+orbitDot(pos,basis.right)*sx,h/2-orbitDot(pos,basis.up)*sy];
    }));
    polygon(ring[0]);polygon(ring[1]);
    for(let i=0;i<ring[0].length;i++){
      const j=(i+1)%ring[0].length;
      polygon([ring[0][i],ring[0][j],ring[1][j],ring[1][i]]);
    }
  }
  ctx.save();
  const blur=Math.max(1,Math.min(w,h)*.025);
  if("filter" in ctx){ctx.globalAlpha=.19;ctx.filter="blur("+blur+"px)";ctx.drawImage(mask,0,0);ctx.filter="none";}
  else{
    const coarse=orbitShadowCanvas.coarse??=document.createElement("canvas");
    coarse.width=Math.max(4,Math.ceil(w/blur));coarse.height=Math.max(4,Math.ceil(h/blur));
    const c=coarse.getContext("2d");c.drawImage(mask,0,0,coarse.width,coarse.height);
    ctx.globalAlpha=.19;ctx.drawImage(coarse,0,0,w,h);
  }
  // Contact shadows stay close to the floor footprint of each touching panel.
  ctx.fillStyle="#514333";ctx.globalAlpha=.16;
  for(const part of mesh.parts){
    const shift=part.offset.map(v=>v*explode),floor=mesh.floor;
    const bottom=part.rings.flat().filter(p=>Math.abs(p[2]+shift[2]-floor)<.01);
    if(bottom.length<3)continue;
    const points=bottom.map(p=>{const pos=p.map((v,i)=>v+shift[i]-mesh.center[i]);return [w/2+orbitDot(pos,basis.right)*sx,h/2-orbitDot(pos,basis.up)*sy];});
    const cx=points.reduce((s,p)=>s+p[0],0)/points.length,cy=points.reduce((s,p)=>s+p[1],0)/points.length;
    // Vertical panel edges form rectangles; a horizontal panel already has its ordered floor ring.
    if(bottom.length!==part.rings[0].length || bottom[0]!==part.rings[0][0] || bottom.at(-1)!==part.rings[0].at(-1))points.sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx));
    ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();
    ctx.shadowColor="#4d4032";ctx.shadowBlur=blur*.4;ctx.fill();
  }
  ctx.restore();
}
function initOrbit(){
  let canvas=$("orbit"),draw,software=false,mesh=null,color,frame=0,lastCamera=null,displayedScene=null;
  try{draw=orbitGPU(canvas);}catch{draw=null;}
  if(!draw){
    // A canvas which already owns a failed WebGL context needs a fresh 2D surface.
    const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;draw=orbitSoftware(canvas);software=true;
  }
    if(!software){
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();$("renderState").textContent="يُعاد تشغيل المنظور ثلاثي الأبعاد…";});
    canvas.addEventListener("webglcontextrestored",()=>{draw=orbitGPU(canvas);$("renderState").textContent="";queue();});
  }
  window.MarkOrbitMeasureScene=()=>canvas.hidden?null:displayedScene;
  let yaw=-.95,pitch=.40,zoom=1,explode=0,selected=null;
  const pointers=new Map();
  function queue(){
    if(frame||!mesh||$("planPane").hidden)return;
    frame=requestAnimationFrame(()=>{
      frame=0;if(!mesh||$("planPane").hidden)return;
      const box=canvas.getBoundingClientRect(),density=software?Math.min(1.2,750/Math.max(box.width,box.height)):Math.min(2,devicePixelRatio||1);
      const w=Math.max(1,Math.round(box.width*density)),h=Math.max(1,Math.round(box.height*density));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      const aspect=w/h, basis=orbitBasis(yaw,pitch);
      // Fit each model to its assembled starting view and keep scale stable during rotation.
      const fit=mesh.fit||{width:1.8,height:1.4};
            let needX=0,needY=0;
      for(const part of mesh.parts){
        const center=part.center.map((v,i)=>v+part.offset[i]*explode-mesh.center[i]);
        const extent=axis=>Math.abs(orbitDot(center,axis))+part.half.reduce((sum,value,i)=>sum+value*Math.abs(axis[i]),0);
        needX=Math.max(needX,extent(basis.right)/mesh.radius);
        needY=Math.max(needY,extent(basis.up)/mesh.radius);
      }
      const size=Math.min(1.78*aspect/fit.width,1.78/fit.height,.92*aspect/Math.max(.001,needX),.92/Math.max(.001,needY))*zoom;
            lastCamera={basis,scale:[size/aspect,size],explode};
      const shadow=$("orbitShadow");
      const screenScale=Math.min(1,590/Math.max(w,h)),sw=Math.max(1,Math.round(w*screenScale)),sh=Math.max(1,Math.round(h*screenScale));
      if(shadow.width!==sw||shadow.height!==sh){shadow.width=sw;shadow.height=sh;}
      orbitShadowCanvas(shadow,mesh,lastCamera);draw(mesh,lastCamera,color);displayedScene={canvas,mesh,camera:lastCamera};window.MarkDesignerMeasure?.frame(displayedScene);
    });
  }
  function setZoom(value){zoom=Math.max(.25,Math.min(4,value));queue();}
  function rotate(dx,dy){yaw-=dx;pitch=Math.max(-Math.PI/2+.012,Math.min(Math.PI/2-.012,pitch+dy));queue();}
  const gap=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  canvas.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    const last=pointers.get(e.pointerId);if(!last)return;
    if(pointers.size===1&&window.MarkDesignerMeasure?.deferDrag(e))return;
    const before=pointers.size===2?gap():0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(before>0){setZoom(zoom*gap()/before);return;}
    if(pointers.size===1)rotate((e.clientX-last.x)*.009,(e.clientY-last.y)*.009);
  };
  function release(e){pointers.delete(e.pointerId);}
  canvas.onpointerup=release;canvas.onpointercancel=release;canvas.onlostpointercapture=release;
  canvas.addEventListener("wheel",e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0013));},{passive:false});
  canvas.onkeydown=e=>{
    const actions={ArrowLeft:()=>rotate(-.12,0),ArrowRight:()=>rotate(.12,0),ArrowUp:()=>rotate(0,.12),ArrowDown:()=>rotate(0,-.12),"+":()=>setZoom(zoom*1.2),"-":()=>setZoom(zoom/1.2),Home:reset};
    if(actions[e.key]){e.preventDefault();actions[e.key]();}
  };
  function reset(){yaw=-.95;pitch=.40;zoom=1;explode=0;$("explode").value=0;queue();}
  $("zoomIn").onclick=()=>setZoom(zoom*1.2);$("zoomOut").onclick=()=>setZoom(zoom/1.2);$("orbitReset").onclick=reset;
  $("explode").oninput=()=>{explode=$("explode").valueAsNumber/100;queue();};
  new ResizeObserver(queue).observe(canvas);
  return {
        clear(){displayedScene=null;window.MarkDesignerMeasure?.frame(null);mesh=null;lastCamera=null;canvas.hidden=true;$("orbitShadow").hidden=true;},
    async capture(){
      if(!mesh||!lastCamera)throw Error("افتح المنظور أولاً.");
      const previousW=canvas.width,previousH=canvas.height,k=1600/Math.max(previousW,previousH);
      const output=document.createElement("canvas");
      output.width=Math.round(previousW*k);output.height=Math.round(previousH*k);
      const context=output.getContext("2d"),w=output.width,h=output.height;
      const gradient=context.createRadialGradient(w*.5,h*.78,2,w*.5,h*.78,Math.max(w,h)*.76);
      gradient.addColorStop(0,"#d4cfc4");gradient.addColorStop(.31,"#e9e7df");gradient.addColorStop(1,"#f3f3ee");
      context.fillStyle=gradient;context.fillRect(0,0,w,h);
      try{
        mesh.selected=null;canvas.width=w;canvas.height=h;draw(mesh,lastCamera,color);
        const shadow=document.createElement("canvas");shadow.width=w;shadow.height=h;orbitShadowCanvas(shadow,mesh,lastCamera);context.drawImage(shadow,0,0);context.drawImage(canvas,0,0,w,h);
      }finally{
        mesh.selected=selected;canvas.width=previousW;canvas.height=previousH;queue();
      }
      return new Promise((resolve,reject)=>output.toBlob(blob=>blob?resolve(blob):reject(Error("تعذّر إخراج صورة المنظور.")),"image/png"));
    },
    select(id){selected=id||null;if(mesh)mesh.selected=selected;queue();},
    show(spec){
      mesh=orbitMesh(spec);mesh.selected=selected;color=orbitFinish(spec.material||spec.parameters?.material);
      const b=orbitBasis(-.95,.40),limits=[Infinity,-Infinity,Infinity,-Infinity];
      for(const part of mesh.parts){
        const v=part.vertices;
        for(let i=0;i<v.length;i+=9){
          const p=[v[i]-mesh.center[0],v[i+1]-mesh.center[1],v[i+2]-mesh.center[2]];
          const x=orbitDot(p,b.right)/mesh.radius,y=orbitDot(p,b.up)/mesh.radius;
          limits[0]=Math.min(limits[0],x);limits[1]=Math.max(limits[1],x);limits[2]=Math.min(limits[2],y);limits[3]=Math.max(limits[3],y);
        }
      }
      mesh.fit={width:Math.max(.05,2*Math.max(-limits[0],limits[1])),height:Math.max(.05,2*Math.max(-limits[2],limits[3]))};
      canvas.hidden=false;$("orbitShadow").hidden=false;queue();
    }
  };
}




