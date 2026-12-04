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
      const grain=new Float32Array(src.length/3);
      for(let i=0,j=0;i<src.length;i+=9,j+=3)grain.set(src.subarray(i+6,i+9),j);
      return {vertices,color:part.finish.color,finish:part.finish,grain};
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
  const daylight={direction:[.26,.91,.33],direct:[.7,.7,.7],ambient:[.48,.48,.48]};
  function roomLighting(session){
    let probe;
    if(session.requestLightProbe){
      try{session.requestLightProbe().then(result=>{probe=result;}).catch(()=>{});}catch{}
    }
    const light={direction:new Float32Array(3),direct:new Float32Array(3),ambient:new Float32Array(3)};
    function irradiance(target,red,green,blue,factor,minimum,limit){
      const values=[red,green,blue];
      if(!values.every(n=>Number.isFinite(n)&&n>=0))return false;
      const peak=Math.max(...values)*factor;
      const gain=limit/(limit+peak);
      for(let i=0;i<3;i++)target[i]=minimum+values[i]*factor*gain;
      return true;
    }
    return (frame,reference)=>{
      if(!probe||!frame.getLightEstimate)return daylight;
      try{
        const estimate=frame.getLightEstimate(probe);
        if(!estimate)return daylight;
        const sh=estimate.sphericalHarmonicsCoefficients;
        // The first spherical harmonic is the rotation-independent ambient term.
        if(!sh||!irradiance(light.ambient,sh[0],sh[1],sh[2],.282095,.08,1.3))return daylight;
        const source=estimate.primaryLightDirection,intensity=estimate.primaryLightIntensity;
        const basis=frame.getPose(probe.probeSpace,reference)?.transform.matrix;
        if(!basis||!source||!intensity||!irradiance(light.direct,intensity.x,intensity.y,intensity.z,1,0,1.7)){
          light.direct.fill(0);light.direction.set(daylight.direction);return light;
        }
        for(let i=0;i<3;i++)light.direction[i]=basis[i]*source.x+basis[4+i]*source.y+basis[8+i]*source.z;
        const length=Math.hypot(...light.direction);
        if(!Number.isFinite(length)||length<.001){light.direct.fill(0);light.direction.set(daylight.direction);}
        else for(let i=0;i<3;i++)light.direction[i]/=length;
        return light;
      }catch{return daylight;}
    };
  }
  function renderer(gl,parts) {
    const shaders=[];
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,
      `attribute vec3 position,normal,uvGrain;
       uniform mat4 projection,view,pose; uniform vec3 lightDirection;
       varying vec3 grain,eyeNormal,toEye,toLight;
       void main(){
         vec4 eye=view*pose*vec4(position,1.);
         gl_Position=projection*eye; grain=uvGrain; toEye=-eye.xyz;
         eyeNormal=mat3(view)*mat3(pose)*normal; toLight=mat3(view)*lightDirection;
       }`],
      [gl.FRAGMENT_SHADER,`precision mediump float;
       varying vec3 grain,eyeNormal,toEye,toLight; uniform sampler2D surface;
       uniform vec2 period,gloss; uniform vec3 color,directLight,ambientLight;
       void main(){
         vec3 n=normalize(eyeNormal), l=normalize(toLight), v=normalize(toEye);
         vec3 halfVector=l+v; vec3 h=halfVector/max(.001,length(halfVector));
         float diffuse=max(0.,dot(n,l));
         float highlight=pow(max(0.,dot(n,h)),gloss.x)*gloss.y*diffuse;
         float tone=texture2D(surface,grain.xy/period).r-.502;
         vec3 albedo=pow(color,vec3(2.2))*(1.+tone*.45*grain.z);
         vec3 linear=albedo*(ambientLight+directLight*diffuse)+directLight*highlight;
         gl_FragColor=vec4(pow(clamp(linear,0.,1.),vec3(1./2.2)),1.);
       }`]]){
      const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);shaders.push(shader);gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
    const p=gl.getAttribLocation(program,'position'),n=gl.getAttribLocation(program,'normal');
    const uniforms=Object.fromEntries(['projection','view','pose','color','period','surface','lightDirection','ambientLight','directLight','gloss'].map(k=>[k,gl.getUniformLocation(program,k)]));
    gl.enableVertexAttribArray(p);gl.enableVertexAttribArray(n);
    const grainAttr=gl.getAttribLocation(program,'uvGrain'),textures=new Map();
    gl.enableVertexAttribArray(grainAttr);gl.uniform1i(uniforms.surface,0);
    const buffers=parts.map(({vertices,color,finish,grain})=>{
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      const grainBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,grainBuffer);gl.bufferData(gl.ARRAY_BUFFER,grain,gl.STATIC_DRAW);
      if(!textures.has(finish.kind)){
        const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,orbitTexture(finish.kind));
        gl.generateMipmap(gl.TEXTURE_2D);textures.set(finish.kind,texture);
      }
      const gloss=finish.kind.includes('marble')?[76,.18]:['upholstery','linen','boucle','twill','microfiber','chenille','velvet'].includes(finish.kind)?[7,finish.kind==='velvet'?.035:.017]:finish.kind==='foam'?[4,.004]:[26,.045];
      return {buffer,grainBuffer,color,finish,gloss,count:vertices.length/6};
    });
    return {
      draw(view,pose,lighting=daylight){gl.uniformMatrix4fv(uniforms.projection,false,view.projectionMatrix);gl.uniformMatrix4fv(uniforms.view,false,view.transform.inverse.matrix);gl.uniformMatrix4fv(uniforms.pose,false,pose);
        gl.uniform3fv(uniforms.lightDirection,lighting.direction);gl.uniform3fv(uniforms.ambientLight,lighting.ambient);gl.uniform3fv(uniforms.directLight,lighting.direct);
        for(const part of buffers){gl.bindBuffer(gl.ARRAY_BUFFER,part.buffer);gl.vertexAttribPointer(p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(n,3,gl.FLOAT,false,24,12);gl.bindBuffer(gl.ARRAY_BUFFER,part.grainBuffer);gl.vertexAttribPointer(grainAttr,3,gl.FLOAT,false,12,0);gl.bindTexture(gl.TEXTURE_2D,textures.get(part.finish.kind));gl.uniform2fv(uniforms.period,part.finish.period);gl.uniform2fv(uniforms.gloss,part.gloss);gl.uniform3fv(uniforms.color,part.color);gl.drawArrays(gl.TRIANGLES,0,part.count);}},
      close(){buffers.forEach(b=>{gl.deleteBuffer(b.buffer);gl.deleteBuffer(b.grainBuffer);});textures.forEach(tex=>gl.deleteTexture(tex));shaders.forEach(s=>gl.deleteShader(s));gl.deleteProgram(program);}
    };
  }
  function adjustedPose(base,{yaw,x,z}){
    const m=new Float32Array(base),c=Math.cos(yaw),s=Math.sin(yaw);
    for(let i=0;i<4;i++){
      m[i]=base[i]*c-base[8+i]*s;
      m[4+i]=base[4+i];
      m[8+i]=base[i]*s+base[8+i]*c;
      m[12+i]=base[12+i]+base[i]*x+base[8+i]*z;
    }
    return m;
  }
  async function webXR(spec,button,status) {
    const lang=document.documentElement.lang.split('-')[0];
    const dict={ar:['تتبّع أرضية الغرفة','المس الأرض لوضع الموديل أو نقله','دوران','الحجم','استعادة القياس الحقيقي','رجوع للمعاينة','أفقي','عمق'],
      en:['Tracked floor placement','Tap the floor to place or move','Rotation','Scale','Reset to actual size','Back to preview','Horizontal','Depth'],
      tr:['Zemin takibi','Yerleştirmek veya taşımak için zemine dokunun','Dönüş','Ölçek','Gerçek boyuta sıfırla','Bitir','Yatay','Derinlik'],
      fr:['Placement avec suivi du sol','Touchez le sol pour placer ou déplacer','Rotation','Échelle','Rétablir la taille réelle','Terminer','Horizontal','Profondeur'],
      ru:['Размещение с отслеживанием пола','Коснитесь пола для размещения или перемещения','Поворот','Масштаб','Сбросить до исходного размера','Завершить','Горизонталь','Глубина']};
    const words=dict[lang]||dict.en,overlay=document.createElement('div'),panel=document.createElement('div');
    overlay.dataset.trackedAr='';overlay.style.cssText='position:fixed;inset:0;z-index:2147483000;pointer-events:none;display:flex;align-items:flex-end;justify-content:center';
    panel.style.cssText='pointer-events:auto;box-sizing:border-box;max-width:100%;max-height:55dvh;overflow:auto;background:#16372eee;color:white;padding:8px 12px;border-radius:12px;font:14px system-ui;display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap';
    const text=document.createElement('output');text.setAttribute('aria-live','polite');panel.append(text);
    const transform={yaw:0,scale:1,x:0,z:0};
    function update(){text.textContent=words[0]+' · '+Math.round(transform.scale*100)+'% · '+Math.round(transform.yaw*180/Math.PI)+'°';}
    const adjustment=document.createElement('details'),summary=document.createElement('summary'),tools=document.createElement('div');
    summary.textContent=words[2]+' / '+words[6];summary.style.cssText='cursor:pointer;padding:10px';
    tools.style.cssText='display:flex;gap:4px;flex-wrap:wrap;justify-content:center';
    adjustment.append(summary,tools);panel.append(adjustment);
    function control(label,tag,fn){
      const el=document.createElement('button');el.type='button';el.textContent=label;el.dataset.arControl=tag;
      el.style.cssText='min-height:44px;min-width:44px;margin:0;padding:4px 7px;border:1px solid #a8c6b6;border-radius:6px;background:#244a40;color:white;font:inherit';
      el.onclick=()=>{fn();update();};(tag==='end'?panel:tools).append(el);
    }
    const floorGuidance={
      ar:{scan:'وجّه الهاتف إلى مساحة خالية من الأرض وحرّكه ببطء.',steady:'ثبّت الهاتف فوق الموضع الذي اخترته.',placed:'التصميم في مكانه. المس موضعًا ثابتًا لنقله.',recover:'فُقد التتبّع. وجّه الهاتف نحو موضع التصميم السابق.'},
      en:{scan:'Aim at a clear floor area and move the phone slowly.',steady:'Hold the phone steady over this spot.',placed:'Design placed. Tap another steady spot to move it.',recover:'Tracking lost. Point the phone back at the previous position.'},
      tr:{scan:'Telefonu zemindeki boş bir alana yöneltip yavaşça hareket ettirin.',steady:'Telefonu seçtiğiniz nokta üzerinde sabit tutun.',placed:'Tasarım yerleştirildi. Taşımak için başka bir sabit noktaya dokunun.',recover:'Takip kayboldu. Telefonu önceki konuma yöneltin.'},
      fr:{scan:'Visez un sol dégagé et déplacez lentement le téléphone.',steady:'Maintenez le téléphone immobile au-dessus de ce point.',placed:'Modèle placé. Touchez un autre point stable pour le déplacer.',recover:'Suivi perdu. Orientez le téléphone vers la position précédente.'},
      ru:{scan:'Направьте телефон на свободный участок пола и медленно перемещайте его.',steady:'Удерживайте телефон над выбранной точкой.',placed:'Модель размещена. Для перемещения коснитесь другой устойчивой точки.',recover:'Отслеживание потеряно. Направьте телефон на предыдущее место.'}
    };
    const hints=floorGuidance[lang]||floorGuidance.en,hint=document.createElement('span');
    hint.setAttribute('role','status');hint.textContent=hints.scan;panel.append(hint);
    let session,drawing,hit,previous,placed,gl,anchor;
    let placementVersion=0,requestedPoint=null,anchorYawOffset=0,anchorOffset;
    function releaseAnchor(){
      placementVersion++;
      anchor?.delete();
      anchor=undefined;
    }
    function place(result,hitMatrix){
      releaseAnchor();
      placed=previous;
      const hitYaw=Math.atan2(hitMatrix[8],hitMatrix[10]);
      anchorYawOffset=Math.atan2(placed[8],placed[10])-hitYaw;
      // The filtered floor pose can differ from the raw hit used to create
      // the anchor. Keep that offset in its local heading as tracking refines.
      const dx=placed[12]-hitMatrix[12],dz=placed[14]-hitMatrix[14],c=Math.cos(hitYaw),s=Math.sin(hitYaw);
      anchorOffset={x:c*dx-s*dz,y:placed[13]-hitMatrix[13],z:s*dx+c*dz};
      transform.x=transform.z=0;
      const version=placementVersion;
      if(result.createAnchor){
        result.createAnchor().then(next=>{
          if(version===placementVersion)anchor=next;
          else next.delete();
        }).catch(()=>{}); // Keep the measured floor pose on devices without anchors.
      }
    }
    function upright(matrix,yaw=Math.atan2(matrix[8],matrix[10])){
      const c=Math.cos(yaw),s=Math.sin(yaw);
      return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,matrix[12],matrix[13],matrix[14],1]);
    }
    for(const [key,label,step] of [['x',words[6],.1],['z',words[7],.1],['yaw',words[2],Math.PI/12]]){
      for(const direction of [-1,1])control(label+(direction<0?' −':' +'),key+(direction<0?'-':'+'),()=>{
        transform[key]+=direction*step;
      });
    }
    control(words[4],'reset',()=>Object.assign(transform,{yaw:0,scale:1,x:0,z:0}));control(words[5],'end',()=>leave(true));
    overlay.append(panel);overlay.addEventListener('beforexrselect',e=>{if(panel.contains(e.target))e.preventDefault();});update();
    overlay.style.visibility="hidden";document.body.append(overlay);
    let ended=false,leaving=false,restoreFocus=false,frameId,endTimer;
    function leave(focus=false){
      if(leaving||ended)return;
      leaving=true;restoreFocus=focus;
      if(frameId!==undefined)session?.cancelAnimationFrame?.(frameId);
      if(!session)return;
      endTimer=setTimeout(cleanup,1200);
      session.end().then(cleanup,cleanup);
    }
    const leavePage=()=>leave();
    const onBack=event=>{
      if(event.key==='Escape'&&!event.defaultPrevented){
        event.preventDefault();
        leave(true);
      }
    };
    function cleanup(){
      if(ended)return;
      ended=true;
      clearTimeout(endTimer);
      window.removeEventListener('pagehide',leavePage);
      window.removeEventListener('wf-room-close',leavePage);
      document.removeEventListener('keydown',onBack);
      if(frameId!==undefined)session?.cancelAnimationFrame?.(frameId);
      try{releaseAnchor();}catch{}
      try{hit?.cancel();}catch{}
      try{drawing?.close();}catch{}
      try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}
      overlay.remove();button.disabled=false;button.setAttribute('aria-disabled','false');status.textContent='';
      if(restoreFocus&&!document.hidden)button.focus({preventScroll:true});
    }
    window.addEventListener('pagehide',leavePage);
    window.addEventListener('wf-room-close',leavePage);
    document.addEventListener('keydown',onBack);
    try{
      session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test'],optionalFeatures:['dom-overlay','local-floor','anchors','light-estimation'],domOverlay:{root:overlay}});
      if(leaving){session.end().then(cleanup,cleanup);return;}
      const roomLight=roomLighting(session);
      session.addEventListener('end',cleanup,{once:true});if(session.domOverlayState)overlay.style.visibility="visible";
      gl=document.createElement('canvas').getContext('webgl',{alpha:true,xrCompatible:true});
      if(!gl)throw Error('WebGL unavailable');await gl.makeXRCompatible();
      if(ended||leaving)return;
      const layer=new XRWebGLLayer(session,gl);session.updateRenderState({baseLayer:layer});
      const floor=await session.requestReferenceSpace('local-floor').catch(()=>null);
      const reference=floor||await session.requestReferenceSpace('local');
      let stableAt=0,lastHitTime=-Infinity,stablePoint=null,firstPoint=null,sampleCount=0;
      reference.addEventListener?.('reset',()=>{
        stablePoint=null;previous=null;requestedPoint=null;
        // A raw pose belongs to the old coordinate system. An anchor is resolved afresh each frame.
        if(!anchor){releaseAnchor();placed=null;}
      });
      const viewerSpace=await session.requestReferenceSpace('viewer');
      if(ended||leaving)return;
      const source=await session.requestHitTestSource({space:viewerSpace});
      if(ended||leaving){source.cancel();return;}
      hit=source;
      drawing=renderer(gl,sceneParts(orbitMesh(spec,spec.cadBases)));
      // An input event may arrive between frames. Bind the tap to the surface
      // the user saw so a new hit after a tracking gap cannot consume it.
      session.addEventListener('select',()=>{requestedPoint=stablePoint;});
      function renderFrame(time,frame){
        if(ended||leaving)return;
        frameId=session.requestAnimationFrame(renderFrame);
        const viewer=frame.getViewerPose(reference),camera=viewer&&!viewer.emulatedPosition?viewer:null;
        previous=undefined;
        let candidate,hitMatrix;
        for(const result of camera?frame.getHitTestResults(hit):[]){
          const pose=result.getPose(reference);
          const matrix=pose?.transform.matrix;
          if(!matrix||pose.emulatedPosition||!matrix.every(Number.isFinite)||matrix[5]<.96||(floor&&Math.abs(matrix[13])>.22))continue;
          // Surface tangents can change heading between hits on the same floor.
          // Keep the first heading while filtering centimetre-scale translation noise.
          if(!stablePoint||time<lastHitTime||time-lastHitTime>250||
              Math.hypot(matrix[12]-firstPoint[0],matrix[13]-firstPoint[1],matrix[14]-firstPoint[2])>.07){
            stableAt=time;sampleCount=1;stablePoint=upright(matrix);
            firstPoint=matrix.slice(12,15);
          }else{
            sampleCount++;
            const weight=1/Math.min(sampleCount,6);
            for(const axis of [12,13,14])stablePoint[axis]+=(matrix[axis]-stablePoint[axis])*weight;
          }
          lastHitTime=time;previous=new Float32Array(stablePoint);
          candidate=result;hitMatrix=matrix;
          break;
        }
        if(!candidate)stablePoint=null;
        const ready=!!candidate&&sampleCount>=3&&time-stableAt>=100;
        if(ready&&(requestedPoint===stablePoint||(floor&&!placed&&time-stableAt>=850)))place(candidate,hitMatrix);
        requestedPoint=null;
        const trackedPose=anchor?frame.getPose(anchor.anchorSpace,reference):null;
        const tracked=trackedPose&&!trackedPose.emulatedPosition&&trackedPose.transform.matrix;
        let modelPose=placed||previous;
        if(anchor){
          modelPose=null;
          if(tracked&&tracked.every(Number.isFinite)){
            const yaw=Math.atan2(tracked[8],tracked[10]),c=Math.cos(yaw),s=Math.sin(yaw);
            modelPose=upright(tracked,yaw+anchorYawOffset);
            modelPose[12]+=c*anchorOffset.x+s*anchorOffset.z;
            modelPose[13]+=anchorOffset.y;
            modelPose[14]+=c*anchorOffset.z-s*anchorOffset.x;
          }
        }
        let guidance=hints.scan;
        if(placed)guidance=camera&&modelPose?hints.placed:hints.recover;
        else if(ready)guidance=words[1];
        else if(candidate)guidance=hints.steady;
        if(hint.textContent!==guidance)hint.textContent=guidance;
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        const light=camera&&modelPose?roomLight(frame,reference):null;
        if(camera && modelPose)for(const view of camera.views){
          const vp=layer.getViewport(view);gl.viewport(vp.x,vp.y,vp.width,vp.height);drawing.draw(view,adjustedPose(modelPose,transform),light);
        }
      }
      frameId=session.requestAnimationFrame(renderFrame);
    }catch(error){if(session)leave();else cleanup();throw error;}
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
  function orbitPreview(canvas,spec,measurement){
    const mesh=orbitMesh(spec,spec.cadBases),draw=orbitGPU(canvas)||orbitSoftware(canvas);
    if(measurement && mesh.parts.length){
      const format=new Intl.NumberFormat('ar',{maximumFractionDigits:2});
      measurement.textContent=mesh.dimensionsMm.map((mm,i)=>['العرض','العمق','الارتفاع'][i]+' '+format.format(mm/10)+' سم').join(' · ');
      const form=document.getElementById('room-fit-fields');
      if(form&&window.MarkRoomFit&&!form.closest('details').hidden){
        const answer=document.getElementById('room-fit-answer');
        form.oninput=()=>{answer.textContent='';};
        form.onsubmit=event=>{
          event.preventDefault();
          const width=MarkRoomFit.parseNumber(form.elements.width.value)*10;
          const depth=MarkRoomFit.parseNumber(form.elements.depth.value)*10;
          try{
            const [w,d]=mesh.dimensionsMm;
            const fit=MarkRoomFit.centered({width:w,depth:d,boxes:[]},{width,depth,rotation:0,clearance:0},true);
            answer.textContent=fit.fits
              ?(fit.rotation?'دوّر التصميم ربع دورة. ':'يناسب التصميم اتجاهه الحالي. ')+'عند التوسيط، أصغر فراغ حوله '+format.format(Math.max(0,fit.minimum)/10)+' سم.'
              :'يتجاوز التصميم المساحة المدخلة في كلا الاتجاهين.';
          }catch{answer.textContent='أدخل عرض المساحة وعمقها بالسنتيمتر، بين ٠٫١ و١٠٬٠٠٠.';}
        };
      }
    }
    let explode=0;
    const scene=mesh;
    let yaw=-.9,pitch=.47,queued=false,zoom=1,panX=0,panY=0;
    const pointers=new Map();
    const boundedZoom=value=>Math.max(.65,Math.min(3.5,value));
    if(measurement){
        const explodeControl=document.getElementById('room-explode');
        const amountLabel=document.getElementById('room-explode-value');
        const assemble=document.getElementById('room-reassemble');
        const percentFormat=new Intl.NumberFormat('ar',{style:'percent'});
        const setExploded=value=>{
          const percent=Math.max(0,Math.min(100,Math.round(Number(value))||0));
          explode=.55*percent/100;
          if(explodeControl){
            explodeControl.value=String(percent);
            explodeControl.setAttribute('aria-valuetext',percentFormat.format(percent/100));
          }
          if(amountLabel)amountLabel.textContent=percentFormat.format(percent/100);
          if(assemble)assemble.disabled=percent===0;
          schedule();
        };
        if(explodeControl)explodeControl.oninput=()=>setExploded(explodeControl.value);
        if(assemble)assemble.onclick=()=>{
          setExploded(0);
          explodeControl?.focus({preventScroll:true});
          explodeControl?.dispatchEvent(new Event('input',{bubbles:true}));
        };
        const saved=new URLSearchParams(location.search||history.state?.markRoomView||'');
        setExploded(saved.get('explodePct')??(saved.get('explode')==='1'?100:0));
        const angleControl=document.getElementById('room-view-angle');
        const angles={orbit:[-.9,.47],top:[-Math.PI/2,Math.PI/2],bottom:[-Math.PI/2,-Math.PI/2],front:[-Math.PI/2,0],side:[0,0]};
        function setAngle(value){
          const angle=angles[value]||angles.orbit;
          [yaw,pitch]=angle;
          if(angleControl)angleControl.value=Object.hasOwn(angles,value)?value:'orbit';
          schedule();
        }
        if(angleControl){angleControl.onchange=()=>setAngle(angleControl.value);setAngle(saved.get('view'));}
        const changeZoom=factor=>{zoom=boundedZoom(zoom*factor);schedule();};
        document.getElementById('room-zoom-in').onclick=()=>changeZoom(1.2);
        document.getElementById('room-zoom-out').onclick=()=>changeZoom(1/1.2);
        document.getElementById('room-reset').onclick=()=>{zoom=1;panX=panY=0;setAngle('orbit');angleControl?.dispatchEvent(new Event('change',{bubbles:true}));};
    }
    if(measurement){
      const control=document.getElementById('room-export');
      if(control)control.onclick=()=>{
        const status=document.getElementById('room-export-status');
        control.disabled=true;
        status.hidden=false;
        status.textContent='جارٍ إعداد الصورة…';
        const render=document.createElement('canvas');
        render.width=1920;render.height=1080;
        const output=document.createElement('canvas');
        output.width=render.width;output.height=render.height;
        const context=output.getContext('2d');
        try{
          const drawExport=orbitGPU(render)||orbitSoftware(render);
          drawExport(scene,cameraFor(render.width,render.height),null);
          const light=context.createLinearGradient(0,0,1920,1080);
          light.addColorStop(0,'#eeeae1');light.addColorStop(1,'#9aaea0');
          context.fillStyle=light;context.fillRect(0,0,1920,1080);
          context.drawImage(render,0,0);
          output.toBlob(blob=>{
            control.disabled=false;
            if(!blob){status.textContent='تعذّر حفظ الصورة.';return;}
            const url=URL.createObjectURL(blob),link=document.createElement('a');
            link.href=url;link.download='mark-cad-preview.png';link.click();
            setTimeout(()=>URL.revokeObjectURL(url),5000);
            status.textContent='صورة المشهد جاهزة بعد التنزيل.';
          },'image/png');
        }catch{
          control.disabled=false;status.textContent='تعذّر إعداد الصورة على هذا الجهاز.';
        }
      };
    }
    function paint(){
      queued=false;
      const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight));
      if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
      draw(scene,cameraFor(w,h),null);
    }
    function cameraFor(w,h){
      const aspect=w/h,basis=orbitBasis(yaw,pitch);
      let scale=Math.min(.92,.92*aspect);
      if(measurement){
        const bounds=axis=>scene.dimensionsMm.reduce((sum,mm,i)=>sum+Math.abs(axis[i])*mm/2,0);
        const horizontal=bounds(basis.right),vertical=bounds(basis.up);
        scale=.9*zoom*scene.radius*Math.min(aspect/Math.max(1,horizontal),1/Math.max(1,vertical));
      }
      scale*=1-.27*explode/.55;
      const center=scene.center.map((v,i)=>v-scene.radius*(panX*aspect*basis.right[i]+panY*basis.up[i])/scale);
      return {basis,center,scale:[scale/aspect,scale],explode};
    }
    function schedule(){if(!queued){queued=true;requestAnimationFrame(paint);}}
    canvas.onpointerdown=e=>{
      if(e.button!==0||pointers.size>=2)return;
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      const from=pointers.get(e.pointerId);
      if(!from)return;
      const dx=e.clientX-from[0],dy=e.clientY-from[1];
      if(pointers.size===2){
        const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)[1];
        const before=Math.hypot(from[0]-other[0],from[1]-other[1]);
        const after=Math.hypot(e.clientX-other[0],e.clientY-other[1]);
        if(before>3&&after>3)zoom=boundedZoom(zoom*after/before);
        panX=Math.max(-.88,Math.min(.88,panX+dx/canvas.clientWidth));
        panY=Math.max(-.88,Math.min(.88,panY-dy/canvas.clientHeight));
      }else{
        const angleControl=measurement&&document.getElementById('room-view-angle');
        if(angleControl)angleControl.value='orbit';
        yaw+=dx*.011;pitch=Math.max(-1.4,Math.min(1.4,pitch+dy*.009));
      }
      pointers.set(e.pointerId,[e.clientX,e.clientY]);schedule();
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
    canvas.onkeydown=e=>{const delta={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];if(delta){e.preventDefault();yaw+=delta[0];pitch=Math.max(-1.4,Math.min(1.4,pitch+delta[1]));schedule();}};
    const observer=new ResizeObserver(schedule);observer.observe(canvas);paint();
    return {rotate(delta){yaw+=delta;schedule();},reset(){yaw=-.9;pitch=.47;zoom=1;panX=panY=0;schedule();},close(){observer.disconnect();pointers.clear();canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=canvas.onkeydown=null;}};
  }
  if(typeof module!=='undefined' && module.exports){module.exports={sceneParts,usdz,handoff,readHandoff,adjustedPose,renderer,roomLighting};return;}
  window.MarkRoomViewer={urlFor:spec=>handoff(spec,location.href)};
  function designForRoom(){
    const spec=model();
    return window.MarkSofaProject?.catalogModel?.(spec)??spec;
  }
  const standalone=document.getElementById('ar-launcher');
  const bar=standalone || document.querySelector('#planPane .orbitbar .buttons');
  if(!bar)return;
  if(!standalone && window===window.top && location.hostname==='markrobot.wowfurniture.com.tr'){
    const tools=document.createElement('script');tools.src='/modules/files/device-tools.js?v=398';document.head.append(tools);
  }
  const quickLook=document.createElement('a').relList.supports?.('ar')===true;
  const button=document.createElement(quickLook?'a':'button'),status=document.createElement('span');
  const label=document.createElement('span');button.dataset.roomStart='';
  if(quickLook){
    button.rel='ar';button.href='#';
    const image=document.createElement('img');image.alt='';image.width=1;image.height=1;
    image.src='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    button.append(image);
  }else{
    button.type='button';
    button.append(label);
  }
  status.setAttribute('role','status');bar.append(button,status);
  let received;
  if(!standalone){
    const salonLink=document.getElementById('designer-salon-kit');
    if(salonLink&&['/','/index.html'].includes(location.pathname))salonLink.href='https://markrobot.wowfurniture.com.tr/mark-designer/web/room-ar.html?salon=facing&set=221';
    const lang=()=>document.documentElement.lang.split('-')[0]||'ar';
    const movie=document.createElement('button');movie.type='button';movie.dataset.action='assembly-video';
    const titles={ar:'فيديو التجميع',en:'Assembly video',tr:'Montaj videosu',fr:'Vidéo de montage',ru:'Видео сборки'};
    const update=()=>{movie.textContent=titles[lang()]||titles.en;};update();
    new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});bar.append(movie);
    movie.onclick=async()=>{
      try{
        const {openAssemblyVideo}=await import('../../cad-assembly-video.mjs?v=426');
        const spec=designForRoom(),mesh=orbitMesh(spec,spec.cadBases),names=new Map(spec.parts.map(p=>[p.id,p.name||p.label||p.id]));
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


  function setupShare(url){
    const get=id=>document.getElementById(id);
    const field=get('room-share-link');
    if(!field)return;
    const status=get('room-share-status'),target=get('room-qr'),share=get('room-share');
    const include=get('room-share-view');
    function refreshLink(){
      const currentUrl=new URL(url);
      const isWorkshop=['localhost','127.0.0.1','[::1]'].includes(currentUrl.hostname);
      // A phone scanning the workshop QR cannot reach the computer through its loopback address.
      const shareUrl=isWorkshop?new URL('/mark-designer/web/room-ar.html','https://markrobot.wowfurniture.com.tr'):currentUrl;
      if(isWorkshop)shareUrl.hash=currentUrl.hash;
      const selected=[...document.querySelectorAll('[data-share-option]:checked')].map(input=>input.dataset.shareOption);
      shareUrl.searchParams.set('guest','1');
      if(selected.length)shareUrl.searchParams.set('show',selected.join(','));
      if(include?.checked){
        const percent=Number(get('room-explode')?.value);
        if(percent>0)shareUrl.searchParams.set('explodePct',String(percent));
        const view=get('room-view-angle')?.value;
        if(view&&view!=='orbit')shareUrl.searchParams.set('view',view);
      }
      if(field.value!==shareUrl.href){
        field.value=shareUrl.href;target.replaceChildren();get('room-show-qr').textContent='عرض رمز QR';status.textContent='';
      }
      return shareUrl.href;
    }
    refreshLink();
    get('room-recipient-options')?.addEventListener('change',refreshLink);
    document.addEventListener('change',event=>{if(event.target?.matches('#room-view-angle'))refreshLink();});
    get('room-explode')?.addEventListener('input',refreshLink);
    get('room-copy').onclick=async()=>{
      try{await navigator.clipboard.writeText(refreshLink());status.textContent='تم نسخ الرابط.';}
      catch{field.focus();field.select();status.textContent='انسخ الرابط المحدد.';}
    };
    if(navigator.share){
      share.hidden=false;
      share.onclick=()=>navigator.share({title:'معاينة قطعة من مارك كاد',url:refreshLink()}).catch(error=>{
        if(error.name!=='AbortError')status.textContent='يمكنك نسخ الرابط وإرساله.';
      });
    }
    get('room-show-qr').onclick=async event=>{
      const control=event.currentTarget;
      const link=refreshLink();
      if(target.firstChild){target.replaceChildren();control.textContent='عرض رمز QR';return;}
      if(link.length>1800){status.textContent='الرابط طويل على رمز QR. يمكنك نسخه أو إرساله.';return;}
      control.disabled=true;
      try{
        if(!window.ZXingBrowser)await new Promise((resolve,reject)=>{
          const script=document.createElement('script');
          script.src='./vendor/zxing-browser.min.js?v=26';
          script.onload=resolve;script.onerror=reject;document.head.append(script);
        });
        if(field.value!==link)return;
        const svg=new window.ZXingBrowser.BrowserQRCodeSvgWriter().write(link,420,420);
        svg.setAttribute('role','img');svg.setAttribute('aria-label','رمز QR لمعاينة القطعة');
        target.replaceChildren(svg);control.textContent='إخفاء رمز QR';status.textContent='';
      }catch{status.textContent='تعذّر إنشاء رمز QR. يمكنك نسخ الرابط.';}
      finally{control.disabled=false;}
    };
  }
  function configureRecipientView(query){
    const params=new URLSearchParams(query);
    if(params.get('guest')!=='1')return;
    document.documentElement.setAttribute('data-room-guest','');
    const allowed=new Set((params.get('show')||'').split(','));
    const groups={
      dimensions:['dimensions-title','ar-measurements','room-fit-check'],
      parts:['room-part-label','room-part-choice'],
      explode:['room-explode-controls'],
      ar:['room-ar-entry'],
      export:['room-export']
    };
    function hide(id){
      const element=document.getElementById(id);
      if(element)element.hidden=true;
    }
    for(const [feature,ids] of Object.entries(groups))if(!allowed.has(feature))ids.forEach(hide);
    if(!allowed.has('dimensions')&&!allowed.has('parts'))hide('room-dimensions');
    if(!allowed.has('dimensions')){
      hide('room-dimensions-value');
      if(allowed.has('parts')){
        document.getElementById('room-dimensions').textContent='مخططات القطع';
        document.getElementById('room-dimensions-label').textContent='مخططات القطع';
        document.querySelector('#room-part-choice option').textContent='اختر قطعة';
      }
    }
    hide('room-share-panel');hide('room-share-shortcut');
    if(!allowed.has('ar'))document.querySelector('.room-action').hidden=true;
    if(!['dimensions','export'].some(feature=>allowed.has(feature))){
      document.querySelector('.room-controls').hidden=true;
      document.documentElement.setAttribute('data-room-simple','');
    }
  }
  async function loadSalonExample(key){
    const names={facing:'صفّان متقابلان',line:'صف واحد',cornerLeft:'زاوية يسار',cornerRight:'زاوية يمين',horseshoe:'جلسة حول ثلاث جهات'};
    if(!Object.hasOwn(names,key))throw Error('Invalid salon layout');
    const [,geometry,decor]=await Promise.all([import('../../cad-core.js?v=497'),import('../../cad-room-ar.mjs?v=426'),import('./salon-layout.mjs')]);
    const params=new URLSearchParams(location.search),core=window.WFCadCore;
    const presets=core.sofaSetPresets;
    const preset=params.get('set')||'3321';
    if(!presets.includes(preset))throw Error('Unknown set');
    const units=[...preset].map((seats,index)=>({
      name:(seats==='1'?'برجير ':'كنبة ')+(index+1),width:seats==='1'?880:600*Number(seats)+300,depth:880,backCushionHeight:420
    }));
    const parts=core.template('sofaSet',text=>text,{preset,units,layout:key,gap:600});
    const chooser=document.getElementById('room-salon-layout');
    for(const [value,name] of Object.entries(names))chooser.append(new Option(name,value));
    chooser.value=key;chooser.parentElement.hidden=false;
    const sets=document.getElementById('room-salon-set'),form=document.getElementById('room-accessories-form');
    for(const value of presets)sets.add(new Option(value==='1'?'برجير مفرد':[...value].join(' + '),value));
    sets.value=preset;sets.parentElement.hidden=false;
    const selected=params.getAll('piece').filter(k=>Object.hasOwn(decor.accessoryNames,k));
    for(const [value,name] of Object.entries(decor.accessoryNames)){
      const label=document.createElement('label'),input=document.createElement('input');
      input.type='checkbox';input.name='piece';input.value=value;input.checked=selected.includes(value);
      label.append(input,name);form.firstElementChild.append(label);
    }
    const guest=params.get('guest')==='1';
    document.getElementById('room-accessories').hidden=guest;
    sets.parentElement.hidden=chooser.parentElement.hidden=guest;
    function change(){
      const next=new URLSearchParams({salon:chooser.value});
      if(sets.value!=='3321')next.set('set',sets.value);
      for(const piece of new FormData(form).getAll('piece'))next.append('piece',piece);
      location.search=next.toString();
    }
    sets.onchange=chooser.onchange=change;form.onsubmit=event=>{event.preventDefault();change();};
    return new URL(geometry.roomUrl(decor.furnishSalon(parts,core,selected),core,new URL('../../',location.href))).hash;
  }
  async function openStandalone(){
    const expand=document.getElementById('room-expand');
    if(expand){
      const setExpanded=active=>{
        document.documentElement.toggleAttribute('data-immersive',active);
        expand.setAttribute('aria-pressed',String(active));
        document.getElementById('room-expand-label').textContent=active?'إنهاء ملء الشاشة':'ملء الشاشة';
      };
      const stage=expand.closest('figure');
      expand.onclick=()=>{
        if(expand.getAttribute('aria-pressed')==='true'){
          setExpanded(false);
          if(document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{});
          return;
        }
        setExpanded(true);
        stage.requestFullscreen?.().then(()=>{
          if(expand.getAttribute('aria-pressed')!=='true'&&document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{});
        }).catch(()=>{});
      };
      document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)setExpanded(false);});
      document.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&expand.getAttribute('aria-pressed')==='true'){event.preventDefault();expand.click();}
      });
    }
    try{
      const salon=new URLSearchParams(location.search).get('salon');
      const modelHash=location.hash||(salon?await loadSalonExample(salon):history.state?.markRoomModel||'');
      received=readHandoff(modelHash);
      const shared=new URL(location.pathname,location.origin);shared.hash=modelHash;
      const viewQuery=location.search||history.state?.markRoomView||'';
      if(new URLSearchParams(viewQuery).get('guest')==='1')configureRecipientView(viewQuery);
      else setupShare(shared.href);
      history.replaceState({markRoomModel:modelHash,markRoomView:location.search||history.state?.markRoomView||''},'',location.pathname+(salon?location.search:''));
      const dimensionsButton=document.getElementById('room-dimensions');
      const partChoice=document.getElementById('room-part-choice');
      if(partChoice){
        received.parts.forEach((part,index)=>{
          const option=document.createElement('option');
          option.value=String(index);option.textContent='القطعة '+(index+1);partChoice.append(option);
        });
        partChoice.onchange=()=>{
          const plan=document.getElementById('room-part-plan'),size=document.getElementById('room-part-size');
          const part=partChoice.value===''?null:received.parts[Number(partChoice.value)];
          plan.hidden=size.hidden=!part;
          if(!part)return;
          const xs=part.outline.map(point=>point[0]),ys=part.outline.map(point=>point[1]);
          const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
          const pad=Math.max(w,h)*.07;
          plan.setAttribute('viewBox',[x-pad,y-pad,w+2*pad,h+2*pad].join(' '));
          plan.querySelector('polygon').setAttribute('points',part.outline.map(point=>point.join(',')).join(' '));
          const format=new Intl.NumberFormat('ar',{maximumFractionDigits:2,useGrouping:false});
          size.textContent=[w,h,part.thickness].map((mm,i)=>['العرض','العمق','السماكة'][i]+' '+format.format(mm)+' مم').join(' · ');
        };
      }
      if(dimensionsButton)dimensionsButton.onclick=()=>{
        document.getElementById('room-dimensions-value').textContent=document.getElementById('ar-measurements').textContent;
        document.getElementById('room-dimensions-dialog').showModal();
      };
      const shareShortcut=document.getElementById('room-share-shortcut');
      if(shareShortcut)shareShortcut.onclick=async()=>{
        if(document.getElementById('room-expand').getAttribute('aria-pressed')==='true')document.getElementById('room-expand').click();
        const panel=document.getElementById('room-share-panel');
        panel.open=true;panel.querySelector('summary').focus();
        panel.scrollIntoView({block:'center'});
        if(!document.getElementById('room-qr').firstChild)document.getElementById('room-show-qr').click();
      };
      const canvas=document.getElementById('ar-orbit');if(canvas)orbitPreview(canvas,received,document.getElementById('ar-measurements'));
    }catch{
      document.documentElement.setAttribute('data-room-empty','');
      const empty=document.getElementById('room-empty');
      if(empty)empty.hidden=false;
      const sample=document.getElementById('room-salon-example');
      if(sample&&location.pathname==='/room-ar.html')sample.href='https://markrobot.wowfurniture.com.tr/mark-designer/web/room-ar.html?salon=facing';
      const demo=document.getElementById('room-demo');
      if(demo)demo.onclick=()=>{location.hash=new URL(handoff({parts:[
        {plane:'xy',origin:[0,0,380],outline:[[0,0],[1600,0],[1600,500],[0,500]],thickness:50,finish:'oak'},
        ...[[65,55],[1460,55],[65,370],[1460,370]].map(([x,y])=>({plane:'xy',origin:[x,y,0],outline:[[0,0],[75,0],[75,75],[0,75]],thickness:380,finish:'oak'}))
      ]},location.href)).hash;location.reload();};
      button.disabled=true;
    }
  }
  if(standalone)openStandalone().then(updateAvailability);
  const arCopy={
    ar:['عرض في غرفتي','افتح الرابط على هاتف يدعم تتبّع الأسطح في المتصفح أو AR Quick Look. يمكنك تدوير المجسّم هنا.','وجّه الكاميرا نحو الأرض ثم المس موضع القطعة.','افتح أذونات الموقع بجوار العنوان، واسمح بالكاميرا والواقع المعزز، ثم أعد المحاولة.','تعذّر بدء تتبّع الأرضية. جرّب متصفحًا يدعم الواقع المعزز.'],
    en:['View in my room','Open this model on a phone with browser surface tracking or AR Quick Look. You can rotate the model here.','Point at the floor and tap to place the model.','Open site permissions beside the address bar, allow camera and augmented reality access, then try again.','Floor tracking could not start. Try an AR-capable browser.'],
    tr:['Odamda göster','Modeli yüzey izleme veya AR Quick Look destekli bir telefonda açın. Modeli burada döndürebilirsiniz.','Kamerayı zemine çevirip yerleştirmek için dokunun.','Kamera ve artırılmış gerçeklik izinlerini verip yeniden deneyin.','Zemin takibi başlatılamadı. AR destekli bir tarayıcı deneyin.'],
    fr:['Voir dans ma pièce','Ouvrez le modèle sur un téléphone compatible avec le suivi de surface ou AR Quick Look. Vous pouvez le faire pivoter ici.','Visez le sol et touchez-le pour placer le modèle.','Autorisez la caméra et la réalité augmentée, puis réessayez.','Le suivi du sol a échoué. Essayez un navigateur compatible.'],
    ru:['Посмотреть в комнате','Откройте модель на телефоне с отслеживанием поверхностей или AR Quick Look. Здесь её можно вращать.','Наведите камеру на пол и коснитесь места установки.','Разрешите доступ к камере и дополненной реальности и повторите попытку.','Не удалось начать отслеживание пола. Попробуйте браузер с поддержкой AR.']
  };
  const words=()=>arCopy[document.documentElement.lang.split('-')[0]]||arCopy.en;
  const recoveryCopy={
    ar:['افتح الموديل في المتصفح','تثبيت أو تحديث خدمات Google Play للواقع المعزز','افتح رابط الموديل عبر HTTPS لتفعيل تتبّع الغرفة.','افتح الموديل في نافذة المتصفح للسماح بتتبّع الغرفة.'],
    en:['Open model in browser','Install or update Google Play Services for AR','Open the model using HTTPS to enable room tracking.','Open the model in a browser tab to allow room tracking.'],
    tr:['Modeli tarayıcıda aç','AR için Google Play Hizmetlerini yükle veya güncelle','Oda takibi için modeli HTTPS üzerinden açın.','Oda takibi için modeli bir tarayıcı sekmesinde açın.'],
    fr:['Ouvrir dans le navigateur','Installer ou mettre à jour les services Google Play pour la RA','Ouvrez le modèle via HTTPS pour activer le suivi.','Ouvrez le modèle dans un onglet du navigateur pour autoriser le suivi.'],
    ru:['Открыть модель в браузере','Установить или обновить Сервисы Google Play для AR','Откройте модель через HTTPS для отслеживания комнаты.','Откройте модель в отдельной вкладке для отслеживания комнаты.']
  };
  const recovery=()=>recoveryCopy[document.documentElement.lang.split('-')[0]]||recoveryCopy.en;
  const framed=window!==window.top,android=/Android/i.test(navigator.userAgent);
  const nativeBridge=!framed&&location.origin==='https://markrobot.wowfurniture.com.tr'&&typeof window.MarkDeviceFiles?.postMessage==='function';
  const browserFirst=nativeBridge||android&&framed;
  const browserLink=document.createElement('a'),servicesLink=document.createElement('a');
  for(const link of [browserLink,servicesLink]){
    link.target='_blank';link.rel='noopener noreferrer';link.hidden=true;bar.append(link);
  }
  servicesLink.href='https://play.google.com/store/apps/details?id=com.google.ar.core';
  function browserURL(){
    if(!standalone)return handoff(designForRoom(),location.href);
    const url=new URL(location.pathname,location.origin);
    if(!nativeBridge)url.search=location.search||history.state?.markRoomView||'';
    url.hash=location.hash||history.state?.markRoomModel||'';
    return url.href;
  }
  browserLink.onclick=event=>{
    try{
      const url=browserURL();browserLink.href=url;
      if(event.isTrusted&&window.WFOpenRoomInBrowser?.(url)){event.preventDefault();return;}
      if(nativeBridge&&event.isTrusted){event.preventDefault();window.MarkDeviceFiles.postMessage(JSON.stringify({action:'roomAR',url}));}
    }catch(error){event.preventDefault();status.textContent=error.message;}
  };
  let available=quickLook,checked=quickLook,reason='',probe=0;
  function updateAvailability(){
    label.textContent=words()[0];button.title=words()[0];button.setAttribute('aria-label',words()[0]);
    button.disabled=!available||!!standalone&&!received||!!document.querySelector('[data-tracked-ar]');
    button.setAttribute('aria-disabled',String(button.disabled));
    browserLink.textContent=recovery()[0];servicesLink.textContent=recovery()[1];
    browserLink.hidden=(!framed&&!nativeBridge)||!!standalone&&!received;
    if(!browserLink.hidden){
      try{browserLink.href=browserURL();}catch{browserLink.removeAttribute('href');}
    }
    const sendToBrowser=(browserFirst||checked&&!available)&&!browserLink.hidden;
    button.hidden=sendToBrowser;
    browserLink.classList.toggle('room-browser-primary',sendToBrowser);
    const guide=document.getElementById('room-ar-guide');
    if(guide)guide.hidden=!available||sendToBrowser;
    servicesLink.hidden=!android||!checked||available||reason==='insecure'||framed||nativeBridge;
    if(sendToBrowser)status.textContent=recovery()[3];
    else if(!available&&checked)status.textContent=reason==='insecure'?recovery()[2]:reason==='policy'?recovery()[3]:words()[1];
    else if(available&&!document.querySelector('[data-tracked-ar]'))status.textContent='';
  }
  async function checkSupport(){
    const generation=++probe;
    const policy=document.permissionsPolicy||document.featurePolicy;
    const denied=policy?.features?.().includes('xr-spatial-tracking')&&!policy.allowsFeature('xr-spatial-tracking');
    reason=!window.isSecureContext?'insecure':denied?'policy':'';
    let supported=false;
    try{supported=quickLook||(!reason&&await navigator.xr?.isSessionSupported('immersive-ar')===true);}catch{}
    if(generation===probe){available=supported;checked=true;updateAvailability();}
  }
  updateAvailability();checkSupport();
  window.addEventListener('pageshow',checkSupport);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkSupport();});
  navigator.xr?.addEventListener?.('devicechange',checkSupport);
  new MutationObserver(updateAvailability).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  let quickLookURL;
  function releaseQuickLook(){
    if(quickLookURL)URL.revokeObjectURL(quickLookURL);
    quickLookURL=undefined;
  }
  window.addEventListener('pagehide',releaseQuickLook);
  button.onclick=async event=>{
    if(button.disabled){event.preventDefault();return;}
    try{
      const spec=standalone?received:designForRoom();
      if(quickLook){
        if(!standalone)releaseQuickLook();
        quickLookURL??=URL.createObjectURL(usdz(sceneParts(orbitMesh(spec,spec.cadBases))));
        button.href=quickLookURL+'#allowsContentScaling=0';return;
      }
      button.disabled=true;status.textContent=words()[2];
      await webXR(spec,button,status);
    }catch(error){
      event.preventDefault();button.disabled=false;
      status.textContent=error.name==='SecurityError'&&framed?recovery()[3]:['NotAllowedError','SecurityError'].includes(error.name)?words()[3]:words()[4];
      if(android&&error.name==='NotSupportedError')servicesLink.hidden=false;
    }
  };
})();
