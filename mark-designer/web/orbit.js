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
function orbitMesh(spec){
  if(!Array.isArray(spec.parts)||!spec.parts.length||spec.parts.length>256)throw Error("راجع عدد قطع الموديل.");
  const total=spec.parts.reduce((s,p)=>s+(p.outline?.length||0),0);
  if(total>40000)throw Error("المحيط التفصيلي أكبر من حد المعاينة على الجهاز.");
  const parts=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of spec.parts){
    const axes={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]}[p.plane],o=p.origin,t=p.thickness;
    if(!axes||!Array.isArray(o)||o.length!==3||!o.every(Number.isFinite)||!Number.isFinite(t)||t<=0)throw Error("راجع اتجاه القطعة وموقعها وسماكتها.");
    const {poly,tri,grainAlongV}=meshPolygon(p.outline),vertices=[];
    const vec=(u,v,z)=>{const r=[0,0,0];r[axes[0]]=u;r[axes[1]]=v;r[axes[2]]=z;return r;};
    const localLo=[Infinity,Infinity,Infinity],localHi=[-Infinity,-Infinity,-Infinity];
    for(const [u,v] of poly){
      for(const z of [0,t]){
        vec(u,v,z).forEach((coord,j)=>{const a=coord+o[j];localLo[j]=Math.min(localLo[j],a);localHi[j]=Math.max(localHi[j],a);lo[j]=Math.min(lo[j],a);hi[j]=Math.max(hi[j],a);});
      }
    }
    const seed=[...String(p.id)].reduce((v,ch)=>(v*31+ch.codePointAt(0))>>>0,17)%77;
    function vertex(i,z,normal,edge){
      const [u,v]=poly[i],xyz=vec(u,v,z).map((a,j)=>a+o[j]);
      const coords=grainAlongV?[v,u]:[u,v];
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
      const normal=vec(dv/d,-du/d,0);
      for(const [q,z] of [[i,0],[j,0],[j,t],[i,0],[j,t],[i,t]])vertex(q,z,normal,true);
    }
    const rings=[0,t].map(z=>poly.map(([u,v])=>vec(u,v,z).map((v,i)=>v+o[i])));
    parts.push({vertices:new Float32Array(vertices),rings,center:localLo.map((v,i)=>(v+localHi[i])/2),half:localHi.map((v,i)=>(v-localLo[i])/2)});
  }
  const center=lo.map((v,i)=>(v+hi[i])/2),radius=Math.max(1,Math.hypot(...hi.map((v,i)=>(v-lo[i])/2)));
  for(const p of parts)p.offset=p.center.map((v,i)=>(v-center[i])*.9);
  return {parts,center,radius,floor:lo[2]};
}
function finishColor(material){
  const s=String(material||"").toLowerCase();
  if(/أبيض|ابيض|white|ترافنت|كريم|cream/.test(s))return [.89,.85,.75];
  if(/أسود|اسود|black|فحمي/.test(s))return [.25,.24,.24];
  if(/رمادي|رصاصي|gr[ae]y/.test(s))return [.52,.53,.53];
  if(/بلوط|oak/.test(s))return [.76,.58,.40];
  if(/جوز|walnut|ceviz/.test(s))return [.53,.33,.20];
  return [.66,.47,.32];
}
function orbitBasis(yaw,pitch){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  return {right:[-sy,cy,0],up:[-cy*sp,-sy*sp,cp],eye:[cy*cp,sy*cp,sp]};
}
// Seamless material samples are shared by WebGL and the offline CPU rasterizer.
const orbitTextures=new Map();
function orbitFinish(material){
  const name=String(material||"").toLowerCase();
  if(/ترافرتين|ترافرتن|ترافيرتين|travert|رخام|marble|mermer/.test(name))return {kind:"stone",color:[.83,.78,.68],period:[740,560]};
  if(/كريم|cream|أبيض|ابيض|white|عاجي|ivory|أسود|اسود|black|رمادي|gr[ae]y/.test(name))return {kind:"lacquer",color:finishColor(name),period:[430,430]};
  if(/جوز|walnut|ceviz/.test(name))return {kind:"wood",color:[.47,.334,.254],period:[980,380]};
  return {kind:"wood",color:finishColor(name),period:[950,380]};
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
    if(kind==="wood"){
      const bent=y+.10*(noise(x,y,3,3)-.5)+.025*(noise(x,y,7,5)-.5);
      tone=.29*(noise(x,bent,3,17)-.5)+.23*(noise(x,bent,9,91)-.5)+.07*(noise(x,bent,22,119)-.5);
    }else if(kind==="stone"){
      const bend=y+.17*(noise(x,y,5,4)-.5);
      const bedding=noise(x,bend,9,26), pore=noise(x,bend,69,103);
      tone=.30*(noise(x,y,8,9)-.5)+.18*(bedding-.5)-.62*Math.max(0,pore-.68);
    }else tone=.025*(random[index]-.5);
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
    uniform vec2 period;
    uniform sampler2D surface;
    void main(){
      vec3 normal=normalize(n),key=normalize(vec3(-.42,-.56,.82));
      float grainTone=texture2D(surface,fract(grain.xy/period)).r-.502;
      float light=.77+.26*max(dot(normal,key),0.)+.075*normal.z;
      float sheen=.032*pow(max(dot(normal,normalize(viewEye+key)),0.),9.);
      gl_FragColor=vec4(color*(1.+grainTone*.32*grain.z)*light+sheen,1.);
    }`);
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
  const un=Object.fromEntries(["center","delta","right","up","eye","viewEye","scale","radius","color","period","surface"].map(k=>[k,gl.getUniformLocation(program,k)]));
  const at=["aPos","aNormal","aGrain"].map(k=>gl.getAttribLocation(program,k));at.forEach(a=>gl.enableVertexAttribArray(a));
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  let buffer=null,previous=null,lastFinish;
  return function draw(mesh,camera,color){
    if(previous!==mesh){
      if(buffer)gl.deleteBuffer(buffer);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      const count=mesh.parts.reduce((n,p)=>n+p.vertices.length,0);
      gl.bufferData(gl.ARRAY_BUFFER,count*4,gl.STATIC_DRAW);let offset=0;
      for(const part of mesh.parts){gl.bufferSubData(gl.ARRAY_BUFFER,offset*4,part.vertices);part.start=offset/9;offset+=part.vertices.length;}
      at.forEach((a,i)=>gl.vertexAttribPointer(a,3,gl.FLOAT,false,36,i*12));previous=mesh;
    }
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const {basis,scale,explode}=camera;
    gl.uniform3fv(un.center,mesh.center);gl.uniform1f(un.radius,mesh.radius);gl.uniform2fv(un.scale,scale);
    for(const k of ["right","up","eye"])gl.uniform3fv(un[k],basis[k]);
    if(lastFinish!==color.kind){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,orbitTexture(color.kind));gl.generateMipmap(gl.TEXTURE_2D);lastFinish=color.kind;
    }
    gl.uniform3fv(un.viewEye,basis.eye);gl.uniform1i(un.surface,0);gl.uniform2fv(un.period,color.period);gl.uniform3fv(un.color,color.color);
    for(const p of mesh.parts){gl.uniform3fv(un.delta,p.offset.map(v=>v*explode));gl.drawArrays(gl.TRIANGLES,p.start,p.vertices.length/9);}
  };
}
function orbitSoftware(canvas){
  const ctx=canvas.getContext("2d",{alpha:true});if(!ctx)throw Error("تعذّر تشغيل المنظور ثلاثي الأبعاد.");

  let pixels,depth;
  return function draw(mesh,camera,color){
    const width=canvas.width,height=canvas.height;
    if(!pixels||width!==pixels.width||height!==pixels.height){pixels=ctx.createImageData(width,height);depth=new Float32Array(width*height);}
    pixels.data.fill(0);depth.fill(-Infinity);
    const texture=orbitTexture(color.kind),kx=256/color.period[0],ky=256/color.period[1];
    const key=[-.42,-.56,.82].map(v=>v/Math.hypot(.42,.56,.82));
    const half=camera.basis.eye.map((v,i)=>v+key[i]),halfLength=Math.hypot(...half)||1;
    const {basis,scale,explode}=camera,bytes=pixels.data,sx=scale[0]*width/(2*mesh.radius),sy=scale[1]*height/(2*mesh.radius);
    for(const part of mesh.parts){
      const shift=part.offset.map((v,i)=>v*explode-mesh.center[i]),v=part.vertices;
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
            const k=idx*4;bytes[k]=r*tone+shine;bytes[k+1]=g*tone+shine;bytes[k+2]=bl*tone+shine;bytes[k+3]=255;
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
  let canvas=$("orbit"),draw,software=false,mesh=null,color,frame=0,lastCamera=null;
  try{draw=orbitGPU(canvas);}catch{draw=null;}
  if(!draw){
    // A canvas which already owns a failed WebGL context needs a fresh 2D surface.
    const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;draw=orbitSoftware(canvas);software=true;
  }
    if(!software){
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();$("renderState").textContent="يُعاد تشغيل المنظور ثلاثي الأبعاد…";});
    canvas.addEventListener("webglcontextrestored",()=>{draw=orbitGPU(canvas);$("renderState").textContent="";queue();});
  }
  let yaw=-.95,pitch=.40,zoom=1,explode=0;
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
      orbitShadowCanvas(shadow,mesh,lastCamera);draw(mesh,lastCamera,color);
    });
  }
  function setZoom(value){zoom=Math.max(.25,Math.min(4,value));queue();}
  function rotate(dx,dy){yaw-=dx;pitch=Math.max(-Math.PI/2+.012,Math.min(Math.PI/2-.012,pitch+dy));queue();}
  const gap=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  canvas.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    const last=pointers.get(e.pointerId);if(!last)return;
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
        clear(){mesh=null;lastCamera=null;canvas.hidden=true;$("orbitShadow").hidden=true;},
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
        canvas.width=w;canvas.height=h;draw(mesh,lastCamera,color);
        const shadow=document.createElement("canvas");shadow.width=w;shadow.height=h;orbitShadowCanvas(shadow,mesh,lastCamera);context.drawImage(shadow,0,0);context.drawImage(canvas,0,0,w,h);
      }finally{
        canvas.width=previousW;canvas.height=previousH;queue();
      }
      return new Promise((resolve,reject)=>output.toBlob(blob=>blob?resolve(blob):reject(Error("تعذّر إخراج صورة المنظور.")),"image/png"));
    },
    show(spec){
      mesh=orbitMesh(spec);color=orbitFinish(spec.material||spec.parameters?.material);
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




