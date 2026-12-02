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
      vertices.push(...xyz,...normal,coords[0]+seed*19,coords[1]+seed*13,edge?0.65:1);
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
    precision mediump float;
    varying vec3 grain,n;
    uniform vec3 color;
    void main(){
      vec2 uv=grain.xy*.012;
      float wave=sin(uv.x*.58+sin(uv.x*.18))*.65+sin(uv.x*1.35+uv.y*.24)*.12;
      float lines=sin(uv.y*6.+wave*5.)*.55+sin(uv.y*11.3+wave*8.6)*.25;
      float soft=sin(uv.y*2.3+wave)*.7;
      float fiber=sin(uv.y*48.+wave*11.+sin(uv.x*1.2));
      float textureFactor=1.+grain.z*(lines*.031+soft*.044+fiber*.011);
      float light=.73+.32*max(dot(normalize(n),normalize(vec3(-.42,-.56,.82))),0.)+.09*n.z;
      gl_FragColor=vec4(color*textureFactor*light,1.);
    }`);
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
  const un=Object.fromEntries(["center","delta","right","up","eye","scale","radius","color"].map(k=>[k,gl.getUniformLocation(program,k)]));
  const at=["aPos","aNormal","aGrain"].map(k=>gl.getAttribLocation(program,k));at.forEach(a=>gl.enableVertexAttribArray(a));
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
  let buffer=null,previous=null;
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
    gl.uniform3fv(un.color,color);
    for(const p of mesh.parts){gl.uniform3fv(un.delta,p.offset.map(v=>v*explode));gl.drawArrays(gl.TRIANGLES,p.start,p.vertices.length/9);}
  };
}
function orbitSoftware(canvas){
  const ctx=canvas.getContext("2d",{alpha:true});if(!ctx)throw Error("تعذّر تشغيل المنظور ثلاثي الأبعاد.");
  const grainLut=Array.from({length:1024},(_,i)=>Math.sin(i*Math.PI/512));
  let pixels,depth;
  return function draw(mesh,camera,color){
    const width=canvas.width,height=canvas.height;
    if(!pixels||width!==pixels.width||height!==pixels.height){pixels=ctx.createImageData(width,height);depth=new Float32Array(width*height);}
    pixels.data.fill(0);depth.fill(-Infinity);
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
        const shade=.73+.32*Math.max(0,(-.42*v[i+3]-.56*v[i+4]+.82*v[i+5])/1.077)+.09*v[i+5];
        const r=color[0]*shade*255,g=color[1]*shade*255,bl=color[2]*shade*255;
        for(let y=y0;y<=y1;y++){
          const py=y+.5-a[1];let u=((x0+.5-a[0])*acy-py*acx)/area, vv=(abx*py-aby*(x0+.5-a[0]))/area;
          for(let x=x0;x<=x1;x++,u+=acy/area,vv-=aby/area){
            if(u<-.00001||vv<-.00001||u+vv>1.00001)continue;
            const idx=y*width+x,z=a[2]+u*(b[2]-a[2])+vv*(c[2]-a[2]);
            if(z<depth[idx])continue;
            depth[idx]=z;
            const gx=a[3]+u*(b[3]-a[3])+vv*(c[3]-a[3]),gy=a[4]+u*(b[4]-a[4])+vv*(c[4]-a[4]);
            const warp=grainLut[Math.floor(gx*.75)&1023]*47;
            const tone=1+v[i+8]*(.037*grainLut[Math.floor(gy*12+warp)&1023]+.04*grainLut[Math.floor(gy*4.6+warp*.65)&1023]);
            const k=idx*4;bytes[k]=r*tone;bytes[k+1]=g*tone;bytes[k+2]=bl*tone;bytes[k+3]=255;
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
  ctx.save();ctx.globalAlpha=.16;ctx.filter="blur("+Math.max(1,Math.min(w,h)*.011)+"px)";ctx.drawImage(mask,0,0);
  ctx.globalAlpha=.05;ctx.filter="blur("+Math.max(1,Math.min(w,h)*.003)+"px)";ctx.drawImage(mask,0,0);ctx.restore();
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
      mesh=orbitMesh(spec);color=finishColor(spec.material||spec.parameters?.material);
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




