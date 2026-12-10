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
    return decodeGeometry(JSON.parse(new TextDecoder().decode(bytes)));
  }
  function decodeGeometry(parts){
    if(parts?.v===2&&parts.wardrobe?.format==='mark-wardrobe-design')return {wardrobe:parts.wardrobe};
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
  async function mountStudio(frame,spec,measurement,query){
    const mesh=orbitMesh(spec,spec.cadBases);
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
    const {mountRoomStudio}=await import('./room-studio.mjs?v=556');
    await mountRoomStudio({frame,mesh,geometry:sceneParts(mesh),query,wardrobeFile:spec.wardrobeFile,spreadFile:spec.spreadFile});
  }
  if(typeof module!=='undefined' && module.exports){module.exports={sceneParts,usdz,handoff,readHandoff};return;}
  window.MarkRoomViewer={urlFor:spec=>handoff(spec,location.href)};
  function designForRoom(){
    const spec=model();
    return window.MarkSofaProject?.catalogModel?.(spec)??spec;
  }
  const standalone=document.getElementById('ar-orbit');
  const bar=standalone || document.querySelector('#planPane .orbitbar .buttons');
  if(!bar)return;
  if(!standalone && window===window.top && location.hostname==='markrobot.wowfurniture.com.tr'){
    const tools=document.createElement('script');tools.src='/modules/files/device-tools.js?v=398';document.head.append(tools);
  }
  const button=document.createElement('button'),status=document.createElement('span');
  button.type='button';button.dataset.roomStart='';
  status.setAttribute('role','status');
  if(!standalone)bar.append(button,status);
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
        const {openAssemblyVideo}=await import('../../cad-assembly-video.mjs?v=524');
        const spec=designForRoom(),mesh=orbitMesh(spec,spec.cadBases),names=new Map(spec.parts.map(p=>[p.id,p.name||p.label||p.id]));
        const originalScope=designerFilingScope(),title=spec.name||spec.parameters?.name||'Mark Designer';
        openAssemblyVideo({lang:lang(),title,guard:()=>movie.isConnected&&designerFilingScope()===originalScope,save:async(blob,filename)=>{const link=document.createElement('a');link.download=filename;await downloadLink(link,title,blob,originalScope);},parts:mesh.parts.map(p=>({id:p.id,name:names.get(p.id)})),
          makePainter:canvas=>{
            const image=document.createElement('canvas');image.width=canvas.width;image.height=canvas.height;
            const draw=orbitSoftware(image),ctx=canvas.getContext('2d'),aspect=image.width/image.height;
            return visible=>{
              draw({...mesh,parts:mesh.parts.filter((_,i)=>visible.has(i))},{basis:orbitBasis(-.9,.47),scale:[.88/aspect,.88],explode:0},null);
              ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0);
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

    if(!['dimensions','export'].some(feature=>allowed.has(feature))){
      document.querySelector('.room-controls').hidden=true;
      document.documentElement.setAttribute('data-room-simple','');
    }
  }
  async function loadSalonExample(key){
    const names={facing:'صفّان متقابلان',line:'صف واحد',cornerLeft:'زاوية يسار',cornerRight:'زاوية يمين',horseshoe:'جلسة حول ثلاث جهات'};
    if(!Object.hasOwn(names,key))throw Error('Invalid salon layout');
    const [,geometry,decor]=await Promise.all([import('../../cad-core.js?v=524'),import('../../cad-room-ar.mjs?v=426'),import('./salon-layout.mjs')]);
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
      if(received.wardrobe){
        const {restoreRoomWardrobe}=await import('../../modules/cad/bedroom-room-ar.mjs?v=573');
        const {geometry,file,spreadFile}=await restoreRoomWardrobe(received.wardrobe);
        received={...decodeGeometry(geometry),wardrobeFile:file,spreadFile};
      }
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
      await mountStudio(document.getElementById('ar-orbit'),received,document.getElementById('ar-measurements'),viewQuery);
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
  if(standalone){void openStandalone();return;}
  function roomButtonLabel(){
    return ({ar:'معاينة في غرفتي',en:'View in my room',tr:'Odamda göster',fr:'Voir dans ma pièce',ru:'Посмотреть в комнате'})[document.documentElement.lang.split('-')[0]]||'View in my room';
  }
  function labelButton(){button.textContent=roomButtonLabel();}
  labelButton();
  new MutationObserver(labelButton).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  button.onclick=async()=>{
    if(button.disabled)return;
    button.disabled=true;status.textContent='';
    try{
      const scope=typeof designerFilingScope==='function'?designerFilingScope():null;
      const allowed=()=>button.isConnected&&(scope===null||designerFilingScope()===scope);
      const spec=designForRoom(),mesh=orbitMesh(spec,spec.cadBases);
      const [{makeRoomMeshGlb},{openCadModelStudio}]=await Promise.all([import('./room-mesh-glb.mjs'),import('../../cad-model-studio.mjs?v=524')]);
      if(!allowed())return;
      const data=makeRoomMeshGlb(sceneParts(mesh),mesh.parts.map(p=>p.id));
      openCadModelStudio({trigger:button,url:new URL('./model-preview.html',location.href),title:roomButtonLabel(),closeLabel:({ar:'إغلاق',tr:'Kapat',fr:'Fermer',ru:'Закрыть'})[document.documentElement.lang]||'Close',
        file:new File([data],'Mark-Designer.glb',{type:'model/gltf-binary'}),allowed});
    }catch{status.textContent='تعذّر فتح مجسّم التصميم. أعد المحاولة.';}
    finally{button.disabled=false;}
  };
})();
