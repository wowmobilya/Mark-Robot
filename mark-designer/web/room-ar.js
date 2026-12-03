/* Use the same triangulated parts, poses and finishes as the 3D viewport. */
(function () {
  "use strict";
  function sceneParts(mesh) {
    return mesh.parts.map(part => {
      const src = part.vertices, vertices = new Float32Array(src.length * 6 / 9);
      for (let i = 0, j = 0; i < src.length; i += 9, j += 6) {
        vertices[j] = (src[i] - mesh.center[0]) / 1000;
        vertices[j+1] = (src[i+2] - mesh.floor) / 1000;
        vertices[j+2] = (mesh.center[1] - src[i+1]) / 1000;
        vertices[j+3] = src[i+3];
        vertices[j+4] = src[i+5];
        vertices[j+5] = -src[i+4];
      }
      return {vertices, color:part.finish.color};
    });
  }
  function usdz(parts) {
    const meshes = parts.map(({vertices:v,color},part) => {
      const points = [], counts = [], indices = [];
      for(let i = 0; i < v.length; i += 18) {
        const a = v.subarray(i,i+3), b = v.subarray(i+6,i+9), c = v.subarray(i+12,i+15);
        const ab = b.map((x,k)=>x-a[k]), ac = c.map((x,k)=>x-a[k]);
        const normal = [ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
        const flip = normal.reduce((d,n,k)=>d+n*v[i+3+k],0)<0;
        const idx = points.length;
        points.push(...[a,b,c].map(point=>'('+point.join(',')+')'));
        counts.push(3); indices.push(idx,idx+(flip?2:1),idx+(flip?1:2));
      }
      return 'def Mesh "Part'+part+'" {\npoint3f[] points = ['+points.join(',')+']\nint[] faceVertexCounts = ['+counts.join(',')+']\nint[] faceVertexIndices = ['+indices.join(',')+']\nuniform token subdivisionScheme = "none"\ncolor3f[] primvars:displayColor = [('+color.join(',')+')]\n}';
    });
    const text = '#usda 1.0\n(\ndefaultPrim = "Furniture"\nmetersPerUnit = 1\nupAxis = "Y"\n)\ndef Xform "Furniture" {\n'+meshes.join('\n')+'\n}\n';
    const enc = new TextEncoder(), bytes = enc.encode(text), name = enc.encode('Furniture.usda');
    let crc = 0xffffffff;
    for(const b of bytes){crc ^= b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    crc = (crc^0xffffffff)>>>0;
    // The first uncompressed USD payload must begin at a 64-byte boundary.
    const central = 64+bytes.length, centralLength = 46+name.length;
    const result = new Uint8Array(central+centralLength+22), dv = new DataView(result.buffer);
    const u16 = (i,v)=>dv.setUint16(i,v,true), u32 = (i,v)=>dv.setUint32(i,v,true);
    u32(0,0x04034b50);u16(4,20);u16(12,33);u32(14,crc);u32(18,bytes.length);u32(22,bytes.length);
    u16(26,name.length);u16(28,34-name.length);result.set(name,30);
    u16(30+name.length,0x1986);u16(32+name.length,30-name.length);result.set(bytes,64);
    u32(central,0x02014b50);u16(central+4,20);u16(central+6,20);u16(central+14,33);u32(central+16,crc);
    u32(central+20,bytes.length);u32(central+24,bytes.length);u16(central+28,name.length);result.set(name,central+46);
    const e=central+centralLength;u32(e,0x06054b50);u16(e+8,1);u16(e+10,1);u32(e+12,centralLength);u32(e+16,central);
    return new Blob([result],{type:'model/vnd.usdz+zip'});
  }
  function renderer(gl,parts) {
    const shaders=[];
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,
      'attribute vec3 position,normal;uniform mat4 projection,view,pose;varying float light;void main(){gl_Position=projection*view*pose*vec4(position,1.);light=.48+.52*max(0.,dot(mat3(pose)*normal,normalize(vec3(.3,1.,.5))));}'],
      [gl.FRAGMENT_SHADER,'precision mediump float;varying float light;uniform vec3 color;void main(){gl_FragColor=vec4(color*light,1.);}']]){
      const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);shaders.push(shader);gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
    const p=gl.getAttribLocation(program,'position'),n=gl.getAttribLocation(program,'normal');
    const uniforms=Object.fromEntries(['projection','view','pose','color'].map(k=>[k,gl.getUniformLocation(program,k)]));
    gl.enableVertexAttribArray(p);gl.enableVertexAttribArray(n);
    const buffers=parts.map(({vertices,color})=>{const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);return {buffer,color,count:vertices.length/6};});
    return {
      draw(view,pose){gl.uniformMatrix4fv(uniforms.projection,false,view.projectionMatrix);gl.uniformMatrix4fv(uniforms.view,false,view.transform.inverse.matrix);gl.uniformMatrix4fv(uniforms.pose,false,pose);
        for(const part of buffers){gl.bindBuffer(gl.ARRAY_BUFFER,part.buffer);gl.vertexAttribPointer(p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(n,3,gl.FLOAT,false,24,12);gl.uniform3fv(uniforms.color,part.color);gl.drawArrays(gl.TRIANGLES,0,part.count);}},
      close(){buffers.forEach(b=>gl.deleteBuffer(b.buffer));shaders.forEach(s=>gl.deleteShader(s));gl.deleteProgram(program);}
    };
  }
  async function webXR(parts,button,status) {
    const session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test']});
    let drawing,hit,previous,placed,gl;
    session.addEventListener('end',()=>{hit?.cancel();drawing?.close();gl?.getExtension('WEBGL_lose_context')?.loseContext();button.disabled=false;status.textContent='';},{once:true});
    try{
      gl=document.createElement('canvas').getContext('webgl',{alpha:true,xrCompatible:true});
      if(!gl)throw Error('WebGL غير متاح');await gl.makeXRCompatible();
      const layer=new XRWebGLLayer(session,gl);session.updateRenderState({baseLayer:layer});
      const reference=await session.requestReferenceSpace('local');
      hit=await session.requestHitTestSource({space:await session.requestReferenceSpace('viewer')});
      drawing=renderer(gl,parts);
      session.addEventListener('select',()=>{if(previous)placed=new Float32Array(previous);});
      function renderFrame(time,frame){
        session.requestAnimationFrame(renderFrame);
        const camera=frame.getViewerPose(reference);
        previous=frame.getHitTestResults(hit).map(h=>h.getPose(reference)).find(p=>p && p.transform.matrix[5]>.85)?.transform.matrix;
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        if(camera && (placed || previous))for(const view of camera.views){
          const vp=layer.getViewport(view);gl.viewport(vp.x,vp.y,vp.width,vp.height);drawing.draw(view,placed || previous);
        }
      }
      session.requestAnimationFrame(renderFrame);
    }catch(error){await session.end();throw error;}
  }
  // Transfer outlines and poses only. The URL fragment never reaches the web server.
  function handoff(spec,base) {
    const parts = spec.parts.map(({plane,origin,outline,thickness,finish,material,finishColor,grain},i)=>({
      id:'Part'+i,plane,origin,outline,thickness,finish:finish||material||spec.material,finishColor,grain
    }));
    const bytes = new TextEncoder().encode(JSON.stringify(parts));
    if(bytes.length>47000)throw Error('الموديل أكبر من حد النقل إلى المتصفح. افتح المشروع نفسه في المتصفح.');
    const url=new URL('./room-ar.html',base);url.hash='model='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    return url.href;
  }
  function readHandoff(hash) {
    const encoded=hash.slice(7);
    if(!hash.startsWith('#model=')||encoded.length>64000||!/^[a-zA-Z0-9_-]+$/.test(encoded))throw Error('رابط الموديل غير صالح.');
    const bytes=Uint8Array.from(atob(encoded.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
    const parts=JSON.parse(new TextDecoder().decode(bytes));
    if(parts?.v===1){
      const {items,outlines,bases}=parts;
      const xyz=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
      if(!Array.isArray(items)||!items.length||items.length>256||!Array.isArray(outlines)||!Array.isArray(bases))throw Error('Invalid CAD model');
      const cadBases=[];
      const solids=items.map(([shape,basis,origin,thickness,finish,color],i)=>{
        const axes=bases[basis],outline=outlines[shape];
        if(!Array.isArray(axes)||axes.length!==3||!axes.every(xyz)||!Array.isArray(outline)||!xyz(origin)||
          !Number.isFinite(thickness)||thickness<=0)throw Error('Invalid CAD part');
        cadBases.push(axes);
        return {id:'Cad'+i,plane:'xy',outline,thickness,origin,finish,finishColor:color};
      });
      return {parts:solids,cadBases};
    }
    if(!Array.isArray(parts)||!parts.length||parts.length>256)throw Error('تعذّر قراءة قطع الموديل.');
    return {parts};
  }
  function orbitPreview(canvas,spec){
    const mesh=orbitMesh(spec,spec.cadBases),draw=orbitGPU(canvas)||orbitSoftware(canvas);
    let yaw=-.9,pitch=.47,drag=null,queued=false;
    function paint(){
      queued=false;
      const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight));
      if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
      const aspect=w/h,s=Math.min(.92,.92*aspect);
      draw(mesh,{basis:orbitBasis(yaw,pitch),scale:[s/aspect,s],explode:0},null);
    }
    function schedule(){if(!queued){queued=true;requestAnimationFrame(paint);}}
    canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,e.pointerId];canvas.setPointerCapture(e.pointerId);};
    canvas.onpointermove=e=>{if(!drag||drag[2]!==e.pointerId)return;yaw+=(e.clientX-drag[0])*.011;pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.clientY-drag[1])*.009));drag=[e.clientX,e.clientY,e.pointerId];schedule();};
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onkeydown=e=>{const delta={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];if(delta){e.preventDefault();yaw+=delta[0];pitch=Math.max(-1.4,Math.min(1.4,pitch+delta[1]));schedule();}};
    new ResizeObserver(schedule).observe(canvas);paint();
  }
  if(typeof module!=='undefined' && module.exports){module.exports={sceneParts,usdz,handoff,readHandoff};return;}
  const standalone=document.getElementById('ar-launcher');
  const bar=standalone || document.querySelector('#planPane .orbitbar .buttons');
  if(!bar)return;
  if(!standalone && window===window.top && location.hostname==='markrobot.wowfurniture.com.tr'){
    const tools=document.createElement('script');tools.src='/modules/files/device-tools.js?v=398';document.head.append(tools);
  }
  const button=document.createElement('button'),status=document.createElement('span'),copy=document.createElement('button');
  button.type=copy.type='button';button.textContent='عرض في غرفتي';button.title='اعرض الموديل بالحجم الحقيقي على أرضية الغرفة';
  status.setAttribute('role','status');copy.textContent='نسخ رابط الموديل للمتصفح';copy.hidden=true;bar.append(button,status,copy);
  let transfer,received;
  if(!standalone){
    const lang=()=>document.documentElement.lang.split('-')[0]||'ar';
    const movie=document.createElement('button');movie.type='button';movie.dataset.action='assembly-video';
    const titles={ar:'فيديو التجميع',en:'Assembly video',tr:'Montaj videosu',fr:'Vidéo de montage',ru:'Видео сборки'};
    const update=()=>{movie.textContent=titles[lang()]||titles.en;};update();
    new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});bar.append(movie);
    movie.onclick=async()=>{
      try{
        const {openAssemblyVideo}=await import('../../cad-assembly-video.mjs?v=405');
        const spec=model(),mesh=orbitMesh(spec,spec.cadBases),names=new Map(spec.parts.map(p=>[p.id,p.name||p.label||p.id]));
        const originalScope=designerFilingScope(),title=spec.name||spec.parameters?.name||'Mark Designer';
        openAssemblyVideo({lang:lang(),title,guard:()=>movie.isConnected&&designerFilingScope()===originalScope,save:async(blob,filename)=>{const link=document.createElement('a');link.download=filename;await downloadLink(link,title,blob,originalScope);},parts:mesh.parts.map(p=>({id:p.id,name:names.get(p.id)})),
          makePainter:canvas=>{
            const image=document.createElement('canvas');image.width=canvas.width;image.height=canvas.height;
            const draw=orbitSoftware(image),ctx=canvas.getContext('2d'),aspect=image.width/image.height;
            return visible=>{
              draw({...mesh,parts:mesh.parts.filter((_,i)=>visible.has(i))},{basis:orbitBasis(-.9,.47),scale:[.88/aspect,.88],explode:0},null);
              ctx.fillStyle='#f3f1eb';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0);
            };
          }});
      }catch{status.textContent=({ar:'تعذّر إعداد فيديو التجميع.',en:'Assembly video unavailable.',tr:'Montaj videosu açılamadı.',fr:'Vidéo de montage indisponible.',ru:'Видео сборки недоступно.'})[lang()]||'Assembly video unavailable.';}
    };
  }

  if(standalone){
    try{
      received=readHandoff(location.hash);history.replaceState(null,'',location.pathname);
      const canvas=document.getElementById('ar-orbit');if(canvas)orbitPreview(canvas,received);
      const quick=document.createElement('a').relList.supports?.('ar');
      if(!quick){
        const support=navigator.xr?.isSessionSupported?.('immersive-ar');
        Promise.resolve(support).then(available=>{
          if(!available){button.disabled=true;status.textContent='معاينة ثلاثية الأبعاد. لعرض الطقم بالكاميرا افتح الرابط على هاتف يدعم الواقع المعزز.';}
        }).catch(()=>{});
      }
    }
    catch{status.textContent='افتح عرض الواقع المعزز من داخل موديل في مارك ديزاينر.';button.disabled=true;}
  }
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(transfer);status.textContent='تم النسخ. افتح الرابط في متصفح الهاتف.';}
    catch{window.prompt('انسخ الرابط وافتحه في متصفح الهاتف',transfer);}
  };
  function external(spec){
    if(standalone)throw Error('الجهاز أو المتصفح لا يدعم عرض الواقع المعزز. جرّب Chrome على هاتف يدعم ARCore أو Safari على جهاز يدعم AR.');
    transfer=handoff(spec,location.href);
    copy.hidden=false;status.textContent='افتح رابط الموديل في Chrome على Android أو Safari على iPhone.';
    // The Android host limits this action to the matching first-party AR viewer.
    if(new URL(transfer).origin==='https://markrobot.wowfurniture.com.tr'){
      if(window.parent!==window)window.parent.postMessage({type:'MARK_DESIGNER_ROOM_AR',url:transfer},location.origin);
      else window.MarkDeviceFiles?.postMessage(JSON.stringify({action:'roomAR',url:transfer}));
    }
    button.disabled=false;
  }
  button.onclick=async()=>{
    button.disabled=true;copy.hidden=true;
    try{
      const spec=standalone?received:model();
      const parts=sceneParts(orbitMesh(spec,spec.cadBases));
      const link=document.createElement('a');
      if(link.relList.supports?.('ar')){
        const url=URL.createObjectURL(usdz(parts));link.rel='ar';link.href=url+'#allowsContentScaling=0';link.append(document.createElement('img'));document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),600000);
        button.disabled=false;return;
      }
      if(!navigator.xr){external(spec);return;}
      status.textContent='وجّه الهاتف نحو الأرض، ثم المس لتثبيت الموديل.';
      try{await webXR(parts,button,status);}
      catch(error){if(error.name==='NotSupportedError'&&!standalone){external(spec);return;}throw error;}
    }catch(error){button.disabled=false;status.textContent=error.name==='NotAllowedError'?'اسمح بالكاميرا والواقع المعزز، ثم أعد المحاولة.':error.name==='NotSupportedError'?'عرض الواقع المعزز غير متاح على هذا الجهاز أو المتصفح.':error.message;}
  };
})();
