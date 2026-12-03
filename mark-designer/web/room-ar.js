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
  function renderer(gl,parts) {
    const shaders=[];
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,
      'attribute vec3 position,normal,uvGrain;uniform mat4 projection,view,pose;varying float light;varying vec3 grain;void main(){gl_Position=projection*view*pose*vec4(position,1.);grain=uvGrain;light=.67+.33*max(0.,dot(normalize(mat3(pose)*normal),normalize(vec3(.3,1.,.5))));}'],
      [gl.FRAGMENT_SHADER,'precision mediump float;varying float light;varying vec3 grain;uniform sampler2D surface;uniform vec2 period;uniform vec3 color;void main(){float tone=texture2D(surface,fract(grain.xy/period)).r-.502;gl_FragColor=vec4(color*(1.+tone*.32*grain.z)*light,1.);}']]){
      const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);shaders.push(shader);gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
    const p=gl.getAttribLocation(program,'position'),n=gl.getAttribLocation(program,'normal');
    const uniforms=Object.fromEntries(['projection','view','pose','color','period','surface'].map(k=>[k,gl.getUniformLocation(program,k)]));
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
      return {buffer,grainBuffer,color,finish,count:vertices.length/6};
    });
    return {
      draw(view,pose){gl.uniformMatrix4fv(uniforms.projection,false,view.projectionMatrix);gl.uniformMatrix4fv(uniforms.view,false,view.transform.inverse.matrix);gl.uniformMatrix4fv(uniforms.pose,false,pose);
        for(const part of buffers){gl.bindBuffer(gl.ARRAY_BUFFER,part.buffer);gl.vertexAttribPointer(p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(n,3,gl.FLOAT,false,24,12);gl.bindBuffer(gl.ARRAY_BUFFER,part.grainBuffer);gl.vertexAttribPointer(grainAttr,3,gl.FLOAT,false,12,0);gl.bindTexture(gl.TEXTURE_2D,textures.get(part.finish.kind));gl.uniform2fv(uniforms.period,part.finish.period);gl.uniform3fv(uniforms.color,part.color);gl.drawArrays(gl.TRIANGLES,0,part.count);}},
      close(){buffers.forEach(b=>{gl.deleteBuffer(b.buffer);gl.deleteBuffer(b.grainBuffer);});textures.forEach(tex=>gl.deleteTexture(tex));shaders.forEach(s=>gl.deleteShader(s));gl.deleteProgram(program);}
    };
  }
  function adjustedPose(base,{yaw,scale,x,z}){
    const m=new Float32Array(base),c=Math.cos(yaw),s=Math.sin(yaw);
    for(let i=0;i<4;i++){
      m[i]=(base[i]*c-base[8+i]*s)*scale;
      m[4+i]=base[4+i]*scale;
      m[8+i]=(base[i]*s+base[8+i]*c)*scale;
      m[12+i]=base[12+i]+base[i]*x+base[8+i]*z;
    }
    return m;
  }
  async function webXR(parts,button,status) {
    const lang=document.documentElement.lang.split('-')[0];
    const dict={ar:['تتبّع أرضية الغرفة','المس الأرض لوضع الموديل أو نقله','دوران','الحجم','استعادة القياس الحقيقي','إنهاء','أفقي','عمق'],
      en:['Tracked floor placement','Tap the floor to place or move','Rotation','Scale','Reset to actual size','End','Horizontal','Depth'],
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
    const scanHints={ar:'حرّك الهاتف ببطء فوق مساحة خالية من الأرض.',en:'Move the phone slowly over a clear floor area.',tr:'Telefonu boş zemin üzerinde yavaşça hareket ettirin.',fr:'Déplacez lentement le téléphone au-dessus du sol dégagé.',ru:'Медленно перемещайте телефон над свободным полом.'};
    const hint=document.createElement('span'),scanHint=scanHints[lang]||scanHints.en;
    hint.textContent=scanHint;panel.append(hint);
    let session,drawing,hit,previous,placed,gl,anchor;
    let placementVersion=0,placeRequested=false;
    function releaseAnchor(){
      placementVersion++;
      anchor?.delete();
      anchor=undefined;
    }
    function place(result){
      releaseAnchor();
      placed=previous;
      transform.x=transform.z=0;
      const version=placementVersion;
      if(result.createAnchor){
        result.createAnchor().then(next=>{
          if(version===placementVersion)anchor=next;
          else next.delete();
        }).catch(()=>{}); // Keep the measured floor pose on devices without anchors.
      }
    }
    function upright(matrix){
      const yaw=Math.atan2(matrix[8],matrix[10]),c=Math.cos(yaw),s=Math.sin(yaw);
      return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,matrix[12],matrix[13],matrix[14],1]);
    }
    for(const [key,label,step] of [['x',words[6],.1],['z',words[7],.1],['yaw',words[2],Math.PI/12]]){
      for(const direction of [-1,1])control(label+(direction<0?' −':' +'),key+(direction<0?'-':'+'),()=>{
        transform[key]+=direction*step;
      });
    }
    control(words[4],'reset',()=>Object.assign(transform,{yaw:0,scale:1,x:0,z:0}));control(words[5],'end',()=>session?.end());
    overlay.append(panel);overlay.addEventListener('beforexrselect',e=>{if(panel.contains(e.target))e.preventDefault();});update();
    overlay.style.visibility="hidden";document.body.append(overlay);
    const cleanup=()=>{releaseAnchor();hit?.cancel();drawing?.close();gl?.getExtension('WEBGL_lose_context')?.loseContext();overlay.remove();button.disabled=false;status.textContent='';};
    try{
      session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test'],optionalFeatures:['dom-overlay','local-floor','anchors'],domOverlay:{root:overlay}});
      session.addEventListener('end',cleanup,{once:true});if(session.domOverlayState)overlay.style.visibility="visible";
      gl=document.createElement('canvas').getContext('webgl',{alpha:true,xrCompatible:true});
      if(!gl)throw Error('WebGL unavailable');await gl.makeXRCompatible();
      const layer=new XRWebGLLayer(session,gl);session.updateRenderState({baseLayer:layer});
      const floor=await session.requestReferenceSpace('local-floor').catch(()=>null);
      const reference=floor||await session.requestReferenceSpace('local');
      let stableAt=0,stablePoint=null;
      hit=await session.requestHitTestSource({space:await session.requestReferenceSpace('viewer')});
      drawing=renderer(gl,parts);
      session.addEventListener('select',()=>{placeRequested=true;});
      function renderFrame(time,frame){
        session.requestAnimationFrame(renderFrame);
        const camera=frame.getViewerPose(reference);
        previous=undefined;
        let candidate;
        for(const result of camera?frame.getHitTestResults(hit):[]){
          const pose=result.getPose(reference);
          const matrix=pose?.transform.matrix;
          if(!matrix||matrix[5]<.94||(floor&&Math.abs(matrix[13])>.22))continue;
          previous=upright(matrix);
          candidate=result;
          break;
        }
        if(placeRequested && candidate)place(candidate);
        placeRequested=false;
        if(floor&&!placed){
          if(!previous)stablePoint=null;
          else if(!stablePoint||Math.hypot(previous[12]-stablePoint[12],previous[13]-stablePoint[13],previous[14]-stablePoint[14])>.07){
            stablePoint=previous;stableAt=time;
          }else if(time-stableAt>=850)place(candidate);
        }
        const trackedPose=anchor?frame.getPose(anchor.anchorSpace,reference):null;
        const modelPose=anchor?(trackedPose&&upright(trackedPose.transform.matrix)):(placed||previous);
        const guidance=placed&&modelPose?'':previous&&!placed?words[1]:scanHint;
        if(hint.textContent!==guidance)hint.textContent=guidance;
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        if(camera && modelPose)for(const view of camera.views){
          const vp=layer.getViewport(view);gl.viewport(vp.x,vp.y,vp.width,vp.height);drawing.draw(view,adjustedPose(modelPose,transform));
        }
      }
      session.requestAnimationFrame(renderFrame);
    }catch(error){if(session)await session.end();else cleanup();throw error;}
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
  // A cutaway room uses the same millimetre coordinate system as the furniture.
  function furnishedRoom(furniture,style,horizontal,depth){
    const [width,span,height]=furniture.dimensionsMm;
    const w=Math.max(4800,width+1600),d=Math.max(3800,span+1400),h=Math.max(2700,height+400);
    const x=furniture.center[0]-w/2-horizontal*(w-width-180)/2;
    const y=furniture.center[1]-d/2-depth*(d-span-180)/2,z=furniture.floor;
    const light=style==='linen',parts=[];
    function box(id,a,b,c,dx,dy,dz,finish,finishColor){
      parts.push({id,plane:'xy',origin:[x+a,y+b,z+c],outline:[[0,0],[dx,0],[dx,dy],[0,dy]],thickness:dz,finish,finishColor});
    }
    box('Floor',0,0,-35,w,d,35,light?'oak':'walnut');
    box('Back',0,d,0,w,50,h,'paint',light?'#e9dfcd':'#636963');
    box('Side',-45,0,0,45,d,h,'paint',light?'#c8c2af':'#484e4c');
    box('Rug',w*.12,d*.12,-1,w*.76,d*.70,2,'upholstery',light?'#c6b398':'#9d9387');
    for(let i=0;i<12;i++)box('Slat'+i,w*.04+i*66,d-30,0,35,30,h,light?'oak':'walnut');
    const windowX=w*.57,windowWidth=w*.34,windowZ=h*.32,windowHeight=h*.54;
    box('WindowFrame',windowX,d-47,windowZ,windowWidth,44,windowHeight,'walnut');
    box('WindowGlass',windowX+36,d-52,windowZ+36,windowWidth-72,10,windowHeight-72,'paint',light?'#c5dbe3':'#8eb1c4');
    box('WindowMullion',windowX+windowWidth/2-16,d-61,windowZ,32,16,windowHeight,'walnut');
    box('WindowRail',windowX,d-62,windowZ+windowHeight*.38,windowWidth,15,34,'walnut');
    box('WindowSill',windowX-20,d-103,windowZ-22,windowWidth+40,105,30,'oak');
    box('Baseboard',0,d-18,0,w,18,90,'paint',light?'#f5eee4':'#333c36');
    box('Console',w*.72,d-480,730,w*.22,410,55,light?'oak':'walnut');
    for(const fraction of [.73,.92]){
      for(const offset of [95,440])box('ConsoleLeg'+fraction+'-'+offset,w*fraction,d-offset,0,42,42,730,'walnut');
    }
    box('ArtFrame',w*.28,d-55,h*.42,w*.21,40,h*.38,'walnut');
    box('ArtCanvas',w*.28+32,d-60,h*.42+32,w*.21-64,12,h*.38-64,'paint',light?'#ad7055':'#c6b788');
    const room=orbitMesh({parts});
    return {...room,parts:[...room.parts.map(part=>({...part,offset:[0,0,0]})),...furniture.parts]};
  }
  function orbitPreview(canvas,spec,measurement){
    const mesh=orbitMesh(spec,spec.cadBases),draw=orbitGPU(canvas)||orbitSoftware(canvas);
    if(measurement && mesh.parts.length){
      const format=new Intl.NumberFormat('ar',{maximumFractionDigits:2});
      measurement.textContent=mesh.dimensionsMm.map((mm,i)=>['العرض','العمق','الارتفاع'][i]+' '+format.format(mm/10)+' سم').join(' · ');
    }
    let photoShift=[0,0],photo=null,explode=0;
    let scene=mesh,yaw=-.9,pitch=.47,drag=null,queued=false,zoom=1;
    if(measurement){
      const style=document.getElementById('room-style'),panel=document.getElementById('room-position');
      const photoChoice=document.getElementById('room-photo-choice');
      const photoImage=document.getElementById('room-photo');
      const credit=document.getElementById('room-photo-credit');
      const photoSources=['Living_room_(Unsplash).jpg','Furnished_living_room._(Unsplash).jpg','Living_Room.jpg','Livingroom.jpg','Modern_living_room_with_stylish_furniture_and_a_view_of_the_outdoors_in_a_cozy_apartment_setting.jpg','Living_room_area.jpg','Modern_Living_Room.jpg'];
      const photoCredits=['Jarosław Ceborski · CC0','Stephen Di Donato · CC0','Tim Collins · CC BY-SA 3.0','IFERREIRO · CC BY-SA 3.0','Shixart1985 · CC BY 2.0','Adele Berenstein · CC BY 2.0','Fatma005 · CC BY-SA 4.0'];
      const floorAnchors=[.18,.23,.2,.22,.19,.21,.2];
      if(style && panel){
        const x=document.getElementById('room-x'),y=document.getElementById('room-y');
        const updateRoom=()=>{
          const selectedPhoto=Number(photoChoice?.value)||0;
          const sceneLabel=document.getElementById('scene-current');
          if(sceneLabel){
            sceneLabel.textContent=selectedPhoto?photoChoice.selectedOptions[0].textContent:style.selectedOptions[0].textContent;
            for(const option of document.querySelectorAll('[data-room-style]')){
              option.setAttribute('aria-pressed',String(!selectedPhoto&&option.dataset.roomStyle===style.value));
            }
          }
          if(photoImage&&credit){
            photoImage.hidden=!selectedPhoto;credit.hidden=!selectedPhoto;
            if(selectedPhoto){
              const src='./examples/room-photo-'+selectedPhoto+'.jpg';
              if(photoImage.getAttribute('src')!==src)photoImage.setAttribute('src',src);
              const source=document.getElementById('room-photo-source');
              source.href='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(photoSources[selectedPhoto-1]);
              source.textContent=photoCredits[selectedPhoto-1];
            }
            photo=selectedPhoto?photoImage:null;
          }
          photoShift=selectedPhoto?[.24*x.valueAsNumber/100,floorAnchors[selectedPhoto-1]+.2*y.valueAsNumber/100]:[0,0];
          canvas.style.translate=selectedPhoto?(photoShift[0]*100)+'% '+(photoShift[1]*100)+'%':'';
          panel.hidden=document.documentElement.hasAttribute('data-room-fixed-scene')||(!selectedPhoto&&style.value==='none');
          scene=panel.hidden||selectedPhoto?mesh:furnishedRoom(mesh,style.value,x.valueAsNumber/100,y.valueAsNumber/100);
          if(selectedPhoto)document.getElementById('room-size').textContent='حرّك القطعة يمينًا ويسارًا أو أعلى وأسفل فوق الصورة.';
          else if(!panel.hidden){
            const [w,d]=mesh.dimensionsMm;
            document.getElementById('room-size').textContent='مساحة العرض '+(Math.max(4800,w+1600)/1000).toFixed(2)+' × '+(Math.max(3800,d+1400)/1000).toFixed(2)+' م';
          }
          schedule();
        };
        style.onchange=()=>{if(photoChoice)photoChoice.value='';updateRoom();};
        if(photoChoice)photoChoice.onchange=()=>updateRoom();
        x.oninput=y.oninput=updateRoom;
        const explodeControl=document.getElementById('room-explode');
        const setExploded=active=>{
          explode=active ? .55 : 0;
          if(explodeControl)explodeControl.setAttribute('aria-pressed',String(active));
          schedule();
        };
        if(explodeControl)explodeControl.onclick=()=>setExploded(!explode);
        const saved=new URLSearchParams(location.search||history.state?.markRoomView||'');
        if(['linen','loft'].includes(saved.get('scene')))style.value=saved.get('scene');
        if(/^[1-7]$/.test(saved.get('photo')||'')&&photoChoice)photoChoice.value=saved.get('photo');
        for(const [input,key] of [[x,'x'],[y,'y']]){
          if(saved.has(key))input.value=String(Math.max(-100,Math.min(100,Number(saved.get(key))||0)));
        }
        setExploded(saved.get('explode')==='1');updateRoom();
        const angleControl=document.getElementById('room-view-angle');
        const angles={orbit:[-.9,.47],top:[-Math.PI/2,Math.PI/2],bottom:[-Math.PI/2,-Math.PI/2],front:[-Math.PI/2,0],side:[0,0]};
        function setAngle(value){
          const angle=angles[value]||angles.orbit;
          [yaw,pitch]=angle;
          if(angleControl)angleControl.value=Object.hasOwn(angles,value)?value:'orbit';
          schedule();
        }
        if(angleControl){angleControl.onchange=()=>setAngle(angleControl.value);setAngle(saved.get('view'));}
        const changeZoom=factor=>{zoom=Math.max(.65,Math.min(2.4,zoom*factor));schedule();};
        document.getElementById('room-zoom-in').onclick=()=>changeZoom(1.2);
        document.getElementById('room-zoom-out').onclick=()=>changeZoom(1/1.2);
        document.getElementById('room-reset').onclick=()=>{zoom=1;setAngle('orbit');angleControl?.dispatchEvent(new Event('change',{bubbles:true}));};
      }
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
          if(photo?.complete&&photo.naturalWidth){
            const fit=Math.max(1920/photo.naturalWidth,1080/photo.naturalHeight);
            const w=photo.naturalWidth*fit,h=photo.naturalHeight*fit;
            context.drawImage(photo,(1920-w)/2,(1080-h)/2,w,h);
          }
          context.drawImage(render,photoShift[0]*1920,photoShift[1]*1080);
          if(photo?.complete&&photo.naturalWidth){
            const credit=document.getElementById('room-photo-source');
            context.fillStyle='#10201ddd';context.fillRect(0,1034,1920,46);
            context.fillStyle='#fff';context.font='20px system-ui';context.fillText(credit.textContent+' · Wikimedia Commons · photo composite',24,1064);
          }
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
        scale=(photo ? .56 : .9)*zoom*scene.radius*Math.min(aspect/Math.max(1,horizontal),1/Math.max(1,vertical));
      }
      if(explode)scale*=.73;
      return {basis,scale:[scale/aspect,scale],explode};
    }
    function schedule(){if(!queued){queued=true;requestAnimationFrame(paint);}}
    canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,e.pointerId];canvas.setPointerCapture(e.pointerId);};
    canvas.onpointermove=e=>{if(!drag||drag[2]!==e.pointerId)return;
      const angleControl=measurement&&document.getElementById('room-view-angle');
      if(angleControl&&angleControl.value!=='orbit')angleControl.value='orbit';
      yaw+=(e.clientX-drag[0])*.011;pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.clientY-drag[1])*.009));drag=[e.clientX,e.clientY,e.pointerId];schedule();};
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onkeydown=e=>{const delta={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];if(delta){e.preventDefault();yaw+=delta[0];pitch=Math.max(-1.4,Math.min(1.4,pitch+delta[1]));schedule();}};
    const observer=new ResizeObserver(schedule);observer.observe(canvas);paint();
    return {rotate(delta){yaw+=delta;schedule();},reset(){yaw=-.9;pitch=.47;schedule();},close(){observer.disconnect();canvas.onpointerdown=canvas.onpointermove=canvas.onkeydown=null;}};
  }
  if(typeof module!=='undefined' && module.exports){module.exports={sceneParts,usdz,handoff,readHandoff,adjustedPose};return;}
  const standalone=document.getElementById('ar-launcher');
  const bar=standalone || document.querySelector('#planPane .orbitbar .buttons');
  if(!bar)return;
  if(!standalone && window===window.top && location.hostname==='markrobot.wowfurniture.com.tr'){
    const tools=document.createElement('script');tools.src='/modules/files/device-tools.js?v=398';document.head.append(tools);
  }
  const button=document.createElement('button'),status=document.createElement('span');
  button.type='button';button.textContent='عرض في غرفتي';button.title='اعرض الموديل بالحجم الحقيقي على أرضية الغرفة';
  status.setAttribute('role','status');bar.append(button,status);
  const manual=document.createElement('button');
  manual.type='button';manual.textContent='معاينة تقريبية بالكاميرا';
  manual.onclick=()=>{
    if(button.disabled)return;
    try{button.disabled=true;cameraView(standalone?received:model());}
    catch(error){button.disabled=false;status.textContent=error.message;}
  };
  let received;
  if(!standalone){
    const lang=()=>document.documentElement.lang.split('-')[0]||'ar';
    const movie=document.createElement('button');movie.type='button';movie.dataset.action='assembly-video';
    const titles={ar:'فيديو التجميع',en:'Assembly video',tr:'Montaj videosu',fr:'Vidéo de montage',ru:'Видео сборки'};
    const update=()=>{movie.textContent=titles[lang()]||titles.en;};update();
    new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});bar.append(movie);
    movie.onclick=async()=>{
      try{
        const {openAssemblyVideo}=await import('../../cad-assembly-video.mjs?v=425');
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


  function cameraView(spec){
    const dialog=document.createElement('dialog');dialog.dataset.roomCamera='';dialog.dir='rtl';
    dialog.setAttribute('aria-labelledby','camera-view-heading');
    dialog.innerHTML=`
      <header class="room-camera-head"><h2 id="camera-view-heading">معاينة تقريبية للغرفة</h2></header>
      <div class="room-camera-stage" tabindex="0" aria-label="موضع القطعة، اسحب أو استخدم مفاتيح الأسهم لتحريكها">
        <video muted autoplay playsinline></video><canvas aria-hidden="true"></canvas>
      </div>
      <div class="room-camera-footer">
        <details class="room-camera-drawer">
          <summary><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h10m4 0h4M3 17h3m4 0h11"/><circle cx="15" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>أدوات العرض</summary>
          <div class="room-camera-tools" role="group" aria-label="تعديل موضع القطعة"></div>
          <p class="room-camera-help">اسحب القطعة لتحريكها، وبإصبعين غيّر حجمها أو دوّرها.</p>
        </details>
        <div class="room-camera-status"><p role="status"></p></div>
      </div>`;
    const stage=dialog.querySelector('.room-camera-stage'),video=stage.querySelector('video'),canvas=stage.querySelector('canvas');
    video.muted=true;
    const controls=dialog.querySelector('.room-camera-tools'),note=dialog.querySelector('[role=status]');
    const paths={
      close:'M6 6l12 12M18 6 6 18',reset:'M4 11a8 8 0 1 1 1.7 6M4 5v6h6',
      right:'M4 11a8 8 0 0 1 14-5l2 2M20 3v5h-5',left:'M20 11A8 8 0 0 0 6 6L4 8M4 3v5h5',
      plus:'M5 12h14M12 5v14',minus:'M5 12h14',camera:'M3 8h4l2-3h6l2 3h4v12H3zM15 13a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
    };
    function control(label,icon,action,parent=controls){
      const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);
      b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[icon]}"/></svg>`;
      if(parent===controls||icon==='camera')b.append(document.createTextNode(label));
      b.onclick=action;parent.append(b);return b;
    }
    let stream,closed=false,request=0,view,scale=1,x=50,y=50;
    const fingers=new Map();
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    function place(dx,dy){
      x=clamp(x+dx,0,100);y=clamp(y+dy,0,100);
      canvas.style.left=x+'%';canvas.style.top=y+'%';
    }
    function resize(factor){
      scale=clamp(scale*factor,.25,2.4);
      canvas.style.width=canvas.style.height=76*scale+'%';
    }
    function reset(){x=y=50;scale=1;place(0,0);resize(1);view?.reset();}
    function pose(){
      const [a,b]=fingers.values();
      if(!b)return a;
      const dx=b.x-a.x,dy=b.y-a.y;
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(dx,dy),angle:Math.atan2(dy,dx)};
    }
    stage.onpointerdown=e=>{
      if(e.button!==0||fingers.size>=2)return;
      stage.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    };
    stage.onpointermove=e=>{
      if(!fingers.has(e.pointerId))return;
      const before=pose();fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});const after=pose();
      const bounds=stage.getBoundingClientRect();
      place((after.x-before.x)/bounds.width*100,(after.y-before.y)/bounds.height*100);
      if(before.distance>2&&after.distance>2){
        resize(after.distance/before.distance);view.rotate(after.angle-before.angle);
      }
    };
    const release=e=>fingers.delete(e.pointerId);
    stage.onpointerup=release;stage.onpointercancel=release;stage.onlostpointercapture=release;
    stage.onkeydown=e=>{
      const offset={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]}[e.key];
      if(offset){e.preventDefault();place(...offset);}
    };
    function stop(){request++;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;}
    async function start(){
      stop();const token=request;retry.disabled=true;note.textContent='جارٍ فتح كاميرا الجهاز…';
      try{
        if(!navigator.mediaDevices?.getUserMedia)throw Error('unsupported');
        const next=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
        if(closed||token!==request){next.getTracks().forEach(t=>t.stop());return;}
        stream=next;video.srcObject=next;await video.play();if(!closed&&token===request){note.textContent='';retry.hidden=true;}
      }catch(error){
        if(closed||token!==request)return;
        stop();note.textContent=error.name==='NotAllowedError'?'لم يُسمح باستخدام الكاميرا. فعّل إذن الكاميرا لمارك روبوت ثم أعد المحاولة.':'تعذّر تشغيل الكاميرا. يمكنك معاينة الموديل وتحريكه أو إعادة المحاولة.';
      }finally{retry.disabled=false;}
    }
    const retry=control('إعادة فتح الكاميرا','camera',start,note.parentElement);
    control('إغلاق الكاميرا','close',()=>dialog.close(),dialog.querySelector('header'));
    control('تدوير يمين','right',()=>view.rotate(.2));control('تدوير يسار','left',()=>view.rotate(-.2));
    control('تكبير','plus',()=>resize(1.18));control('تصغير','minus',()=>resize(1/1.18));control('إعادة الضبط','reset',reset);
    document.body.append(dialog);dialog.showModal();reset();
    let outerToolbar;
    try{outerToolbar=window.frameElement?.previousElementSibling?.closest('.cad-room-toolbar');}catch{}
    if(outerToolbar)outerToolbar.hidden=true;
    const hidden=()=>{if(document.hidden&&dialog.open)dialog.close();};
    const close=()=>{if(closed)return;closed=true;if(outerToolbar)outerToolbar.hidden=false;stop();view?.close();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',close);dialog.remove();button.disabled=false;};
    dialog.addEventListener('close',close,{once:true});document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',close,{once:true});
    try{view=orbitPreview(canvas,spec);start();}catch(error){dialog.close();throw error;}
  }
  function setupShare(url){
    const get=id=>document.getElementById(id);
    const field=get('room-share-link');
    if(!field)return;
    const status=get('room-share-status'),target=get('room-qr'),share=get('room-share');
    const include=get('room-share-view');
    function refreshLink(){
      const shareUrl=new URL(url);
      const selected=[...document.querySelectorAll('[data-share-option]:checked')].map(input=>input.dataset.shareOption);
      shareUrl.searchParams.set('guest','1');
      if(selected.length)shareUrl.searchParams.set('show',selected.join(','));
      if(include?.checked){
        const style=get('room-style')?.value,photo=get('room-photo-choice')?.value;
        if(photo)shareUrl.searchParams.set('photo',photo);
        else if(style&&style!=='none')shareUrl.searchParams.set('scene',style);
        if(get('room-explode')?.getAttribute('aria-pressed')==='true')shareUrl.searchParams.set('explode','1');
        const view=get('room-view-angle')?.value;
        if(view&&view!=='orbit')shareUrl.searchParams.set('view',view);
        for(const key of ['x','y']){
          const amount=get('room-'+key)?.value;
          if(amount&&amount!=='0')shareUrl.searchParams.set(key,amount);
        }
      }
      if(field.value!==shareUrl.href){
        field.value=shareUrl.href;target.replaceChildren();get('room-show-qr').textContent='عرض رمز QR';status.textContent='';
      }
      return shareUrl.href;
    }
    refreshLink();
    get('room-recipient-options')?.addEventListener('change',refreshLink);
    document.addEventListener('change',event=>{if(event.target?.matches('#room-style,#room-photo-choice,#room-x,#room-y,#room-view-angle'))refreshLink();});
    get('room-explode')?.addEventListener('click',()=>queueMicrotask(refreshLink));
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
          script.src='../../vendor/zxing-browser.min.js?v=26';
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
      dimensions:['dimensions-title','ar-measurements'],
      parts:['room-part-label','room-part-choice'],
      explode:['room-explode'],
      scenes:['scene-picker','room-photo-label','room-photo-choice','room-position'],
      ar:['room-ar-guide','ar-launcher'],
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
    if(!['dimensions','scenes','ar','export'].some(feature=>allowed.has(feature))){
      document.querySelector('.room-controls').hidden=true;
      document.documentElement.setAttribute('data-room-simple','');
    }
    if(!allowed.has('scenes'))document.documentElement.setAttribute('data-room-fixed-scene','');
  }
  if(standalone){
    const styles=document.getElementById('room-style'),picker=document.getElementById('scene-picker');
    if(styles&&picker){
      const controls=picker.querySelectorAll('[data-room-style]');
      for(const control of controls)control.onclick=()=>{
        styles.value=control.dataset.roomStyle;
        styles.dispatchEvent(new Event('change'));
        const face=document.querySelector('.studio-face');
        if(face){face.removeAttribute('data-reacting');requestAnimationFrame(()=>requestAnimationFrame(()=>face.setAttribute('data-reacting','')));}
        picker.open=false;
        picker.querySelector('summary').focus();
      };
    }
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
      const modelHash=location.hash||history.state?.markRoomModel||'';
      received=readHandoff(modelHash);
      const shared=new URL(location.pathname,location.origin);shared.hash=modelHash;
      const viewQuery=location.search||history.state?.markRoomView||'';
      if(new URLSearchParams(viewQuery).get('guest')==='1')configureRecipientView(viewQuery);
      else setupShare(shared.href);
      history.replaceState({markRoomModel:modelHash,markRoomView:location.search||history.state?.markRoomView||''},'',location.pathname);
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
      if(!document.createElement('a').relList.supports?.('ar')){
        const showManualAction=()=>{
          button.textContent='معاينة تقريبية بالكاميرا';
          button.title='عرض تقريبي بالكاميرا دون تتبّع الأرضية';
          status.textContent='معاينة يدوية تقريبية. المقاسات المعروضة مأخوذة من التصميم.';
        };
        Promise.resolve(navigator.xr?.isSessionSupported?.('immersive-ar')).then(available=>{
          if(!available)showManualAction();
        }).catch(showManualAction);
      }
    }catch{
      document.documentElement.setAttribute('data-room-empty','');
      const empty=document.getElementById('room-empty');
      if(empty)empty.hidden=false;
      const demo=document.getElementById('room-demo');
      if(demo)demo.onclick=()=>{location.hash=new URL(handoff({parts:[
        {plane:'xy',origin:[0,0,380],outline:[[0,0],[1600,0],[1600,500],[0,500]],thickness:50,finish:'oak'},
        ...[[65,55],[1460,55],[65,370],[1460,370]].map(([x,y])=>({plane:'xy',origin:[x,y,0],outline:[[0,0],[75,0],[75,75],[0,75]],thickness:380,finish:'oak'}))
      ]},location.href)).hash;location.reload();};
      button.disabled=true;
    }
  }
  button.onclick=async()=>{
    button.disabled=true;
    try{
      const spec=standalone?received:model();
      const link=document.createElement('a');
      if(link.relList.supports?.('ar')&&!window.MarkDeviceFiles){
        const url=URL.createObjectURL(usdz(sceneParts(orbitMesh(spec,spec.cadBases))));link.rel='ar';link.href=url+'#allowsContentScaling=0';link.append(document.createElement('img'));document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),600000);button.disabled=false;return;
      }
      if(navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar').catch(()=>false)){
        status.textContent='وجّه الكاميرا نحو سطح أفقي ثم المسه لوضع الموديل.';
        try{await webXR(sceneParts(orbitMesh(spec,spec.cadBases)),button,status);return;}
        catch(error){
          if(error.name==='NotAllowedError')throw error;
          if(!manual.isConnected)bar.append(manual);
          throw Error('تعذّر بدء تتبّع الأرضية. افتح الصفحة في متصفح يدعم الواقع المعزز ثم أعد المحاولة.');
        }
      }
      cameraView(spec);status.textContent='';
    }catch(error){button.disabled=false;status.textContent=error.name==='NotAllowedError'?'اسمح بالكاميرا والواقع المعزز ثم أعد المحاولة.':error.message;}
  };
})();
