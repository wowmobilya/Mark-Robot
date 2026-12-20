const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
import {findArcSize} from '../../cad-arc01-sizes.mjs?v=509';
import {explodedView} from './model-explode.mjs?v=523';
import {cameraRoom} from './camera-room.mjs?v=556';
import {modelColors} from './model-colors.mjs?v=524';
import {workshopRendering} from './model-workshop-render.mjs?v=512';
// Validate the GLB manifest before giving the renderer a URL. Private models may only
// reference embedded buffers and images. Decoder executables come from our local bundle.
const get = id => document.getElementById(id);
const stage = get('stage');
const setExplodedModel=explodedView();
const arcQuery = new URLSearchParams(location.search);
const source = arcQuery.get('source');
const linkedRoom=source==='cad'&&arcQuery.get('mode')==='room';
const floorOnly=linkedRoom&&arcQuery.get('placement')==='floor';
const guest=linkedRoom&&arcQuery.get('guest')==='1';
const sharedFeatures=new Set((arcQuery.get('show')||'').split(','));
const permits=feature=>!guest||sharedFeatures.has(feature);
const sender = ['chat','camera','scan','cad'].includes(source) && (window.opener || (window.parent !== window && window.parent));
const vendor = './vendor/model-viewer-4.4.0/';
const number = new Intl.NumberFormat(document.documentElement.lang==='ar'?'ar-SY':document.documentElement.lang, {maximumFractionDigits: 1});
const presets = {
  studio: {environmentImage: 'neutral', exposure: 1, shadowIntensity: .85, shadowSoftness: .9},
  day: {environmentImage: 'legacy', exposure: 1.17, shadowIntensity: 1.2, shadowSoftness: .55},
  evening: {environmentImage: 'neutral', exposure: .78, shadowIntensity: .65, shadowSoftness: 1}
};
const arcSample = arcQuery.get('example') === 'arc01';
const arcWidth = arcQuery.get('width');
const arcSize = findArcSize(Number(arcWidth??2700),Number(arcQuery.get('depth')??1020),Number(arcQuery.get('height')??780));
const arcVariant = arcSize && !arcSize.original;
const arcBase = new URL('../../workshop-models/MUATAZ-ARC-01/',location.href);
const arcAsset = suffix => new URL(arcSize.model+'.'+suffix+'?v='+(arcVariant?'509':'502'),arcBase).href;
const linenSample = new URLSearchParams(location.search).get('example') === 'linen';
const samplePath = linenSample ? './examples/linen-sofa' : './examples/studio-sofa';
let version = 0, current, loading, library, localChoice = false, captureJob;
let photoURL, movieURL;
if(linkedRoom){
  for(const element of [get('pick-file'),get('sample'),document.querySelector('nav.studio-samples')])element.hidden=true;
  get('empty').querySelector('p').textContent=tr('جارٍ استلام تصميم الغرفة…');
}
if(guest){
  get('width').closest('dl').hidden=!permits('dimensions');
  const heading=get('width').closest('dl').previousElementSibling;
  if(heading?.tagName==='H2')heading.hidden=!permits('dimensions');
  get('workshop-render-hint').hidden=true;
  get('photo').hidden=!permits('export');
}
const room = cameraRoom({stage,video:get('room-camera'),tools:get('room-controls'),move:get('room-move'),close:get('room-close'),
  onStatus:text=>{get('ar-hint').textContent=text;get('room-status').textContent=text;},onChange:updateAR});
const workshopModelChanged = guest?()=>{}:workshopRendering(()=>current?.file,blob=>{
  if(photoURL)URL.revokeObjectURL(photoURL);
  photoURL=URL.createObjectURL(blob);
  showStill(photoURL);
  showZoom();
});

const showColors=guest?()=>{}:modelColors(get('model-colors'),file=>openFile(file,false,true,false,current?.projectBound),notice,()=>!loading);
function notice(text) { get('feedback').textContent = text; }
function discard(item) {
  if (!item) return;
  item.arObserver?.disconnect();
  item.element.remove();
  if(!item.arc)URL.revokeObjectURL(item.url);
}
async function engine() {
  library ??= import('./vendor/model-viewer-4.4.0/model-viewer.min.js').then(() => {
    const renderer = customElements.get('model-viewer');
    renderer.dracoDecoderLocation = new URL(vendor + 'draco/', location.href).href;
    renderer.ktx2TranscoderLocation = new URL(vendor + 'basis/', location.href).href;
    renderer.modelCacheSize = 0;
  }).catch(error => { library = null; throw error; });
  return library;
}
const megabyte = 1024 * 1024;
function checkRenderBudget(gltf) {
  const message = tr('تفاصيل المجسّم تتجاوز حدود المعاينة على الجهاز. خفّض دقة المجسّم أو الخامات ثم أعد التصدير.');
  const maxDecoded = 192 * megabyte;
  const componentBytes = {5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
  const components = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
  let decoded = 0;
  for (const accessor of gltf.accessors || []) {
    const length = accessor.count * componentBytes[accessor.componentType] * components[accessor.type];
    if (!Number.isSafeInteger(length) || length <= 0 || (decoded += length) > maxDecoded) throw Error(message);
  }
  let expandedBuffers = 0;
  for (const view of gltf.bufferViews || []) {
    // This is the uncompressed size, including the destination of meshopt decoding.
    if (!Number.isSafeInteger(view.byteLength) || view.byteLength <= 0 ||
        (expandedBuffers += view.byteLength) > maxDecoded) throw Error(message);
    const compression = view.extensions?.EXT_meshopt_compression || view.extensions?.KHR_meshopt_compression;
    if (compression && compression.count * compression.byteStride !== view.byteLength) throw Error(message);
  }
  const nodes = gltf.nodes || [];
  if (nodes.length > 4096 || (gltf.images || []).length > 128) throw Error(message);
  let submittedVertices = 0;
  for (const node of nodes) {
    if (node.mesh === undefined) continue;
    const primitives = gltf.meshes[node.mesh]?.primitives;
    if (!Array.isArray(primitives)) throw Error(message);
    const attributes = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
    const instances = attributes ? gltf.accessors?.[Object.values(attributes)[0]]?.count : 1;
    for (const primitive of primitives) {
      const accessor = gltf.accessors?.[primitive.indices ?? primitive.attributes?.POSITION];
      const count = accessor?.count * instances;
      if (!Number.isSafeInteger(count) || count <= 0 || (submittedVertices += count) > 12000000) throw Error(message);
    }
  }
}

function imageArea(bytes) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = offset => String.fromCharCode(...bytes.subarray(offset,offset+4));
  if (bytes.length < 24) return 0;
  if (data.getUint32(0) === 0x89504e47 && tag(12) === 'IHDR')
    return data.getUint32(16) * data.getUint32(20);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let at=2;
    while (at+8 < bytes.length && bytes[at++] === 0xff) {
      while (bytes[at] === 0xff) at++;
      const marker=bytes[at++];
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker) && at+7<=bytes.length)
        return data.getUint16(at+3)*data.getUint16(at+5);
      if (at+2>bytes.length || marker===0xda || marker===0xd9) break;
      const length=data.getUint16(at); if(length<2)break; at+=length;
    }
  }
  if (tag(0)==='RIFF' && tag(8)==='WEBP' && bytes.length>=30) {
    const kind=tag(12);
    if (kind==='VP8X') {
      const u24=at=>bytes[at]+256*bytes[at+1]+65536*bytes[at+2];
      if (bytes[20]&2) return Infinity; // Animated textures allocate multiple frames.
      return (1+u24(24))*(1+u24(27));
    }
    if (kind==='VP8 ') return (data.getUint16(26,true)&16383)*(data.getUint16(28,true)&16383);
    if (kind==='VP8L') {const bits=data.getUint32(21,true); return (1+(bits&16383))*(1+((bits>>>14)&16383));}
  }
  if (data.getUint32(0)===0xab4b5458 && bytes.length>=80) {
    const levels=data.getUint32(40,true),w=data.getUint32(20,true),h=data.getUint32(24,true);
    if (data.getUint32(28,true)>1 || data.getUint32(32,true)>1 || data.getUint32(36,true)!==1 || levels>32) return Infinity;
    for(let i=0;i<levels;i++) {
      const at=80+i*24+16;
      if(at+8>bytes.length)return 0;
      if(data.getBigUint64(at,true)>BigInt(192*megabyte))return Infinity;
    }
    return w*h;
  }
  if (tag(4)==='ftyp') {
    let maxArea=0;
    function boxes(start,end,depth) {
      for (let at=start;at+8<=end;) {
        const size=data.getUint32(at),kind=tag(at+4);
        if(size<8 || at+size>end)break;
        if(kind==='ispe' && size>=20)maxArea=Math.max(maxArea,data.getUint32(at+12)*data.getUint32(at+16));
        if(depth<5 && ['meta','iprp','ipco'].includes(kind))boxes(at+(kind==='meta'?12:8),at+size,depth+1);
        at+=size;
      }
    }
    boxes(0,bytes.length,0);
    return maxArea;
  }
  return 0;
}

async function checkTextureBudget(file,gltf,binaryHeader,isCurrent) {
  const images=gltf.images||[];
  if(!images.length)return;
  const invalid=tr('تعذّر التحقق من صورة خامة مضمّنة. صدّر الخامات بصيغة PNG أو JPEG.');
  const limit=tr('الخامات أكبر من سعة المعاينة. خفّض دقة الصور ثم أعد تصدير المجسّم.');
  let total=0;
  function embeddedBytes(uri,start,length) {
    const body=uri.indexOf(',')+1,first=4*Math.floor(start/3);
    const last=4*Math.ceil((start+length)/3);
    const decoded=atob(uri.slice(body+first,body+last));
    return Uint8Array.from(decoded,c=>c.charCodeAt(0)).subarray(start%3,start%3+length);
  }
  for(const image of images) {
    if(!isCurrent())return;
    const view=gltf.bufferViews?.[image.bufferView],buffer=gltf.buffers?.[view?.buffer];
    const uri=image.uri||buffer?.uri;
    const start=image.uri?0:view?.byteOffset??0;
    const length=image.uri?Math.floor((uri.length-uri.indexOf(',')-1)*.75):view?.byteLength;
    if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(length)||length<=0)throw Error(invalid);
    if(!uri&&(view.buffer!==0||binaryHeader+8+start+length>file.size))throw Error(invalid);
    const prefix=async max=>{
      const count=Math.min(max,length);
      if(uri)return embeddedBytes(uri,start,count);
      return new Uint8Array(await file.slice(binaryHeader+8+start,binaryHeader+8+start+count).arrayBuffer());
    };
    let area=imageArea(await prefix(32768));
    if(!area && length>32768)area=imageArea(await prefix(megabyte));
    if(!area)throw Error(invalid);
    if(area>16777216 || (total+=area)>50331648)throw Error(limit);
  }
}

async function validate(file,isCurrent) {
  if (!file || file.size < 20 || file.size > 64 * megabyte || !/\.glb$/i.test(file.name))
    throw Error(tr('اختر ملف GLB بحجم يصل إلى 64 ميغابايت.'));
  const header = new DataView(await file.slice(0, 20).arrayBuffer());
  const size = header.getUint32(12, true);
  if (header.getUint32(0,true) !== 0x46546c67 || header.getUint32(4,true) !== 2 ||
      header.getUint32(8,true) !== file.size || header.getUint32(16,true) !== 0x4e4f534a ||
      size === 0 || size > 8 * megabyte || size % 4 || size > file.size - 20)
    throw Error(tr('تعذّرت قراءة بنية الملف. صدّر المجسّم بصيغة GLB 2.0.'));
  let gltf;
  try { gltf = JSON.parse(await file.slice(20,20 + size).text()); }
  catch { throw Error(tr('الملف تالف. أعد تصدير المجسّم.')); }
  if (gltf?.asset?.version !== '2.0' || !Array.isArray(gltf.meshes) || !gltf.meshes.length)
    throw Error(tr('لم يُعثر على مجسّم ثلاثي الأبعاد داخل الملف.'));
  const resources = [...(gltf.buffers || []), ...(gltf.images || [])];
  for (const resource of resources) {
    if (resource.uri !== undefined && (typeof resource.uri !== 'string' ||
      !/^data:(?:image\/(?:png|jpeg|webp|avif|ktx2)|application\/(?:octet-stream|gltf-buffer));base64,/i.test(resource.uri)))
      throw Error(tr('يحتاج هذا الملف إلى موارد منفصلة. ضمّن الصور والخامات عند تصدير GLB.'));
  }
  checkRenderBudget(gltf);
  await checkTextureBudget(file,gltf,20+size,isCurrent);
  return [...(gltf.extensionsUsed || []), ...(gltf.extensionsRequired || [])]
    .some(name => name === 'EXT_meshopt_compression' || name === 'KHR_meshopt_compression');
}

function setLight(element = current?.element) {
  if (!element) return;
  const key = get('light').value;
  Object.assign(element, presets[key]);
  stage.dataset.light = key;
}
function trackedAvailable(item){
  return Boolean(!item.nativeFailed && isSecureContext && item.element.canActivateAR &&
    (item.webXR || document.createElement('a').relList.supports('ar')));
}
function updateAR() {
  if (!current) return;
  if(!permits('ar')){
    get('launch').disabled=true;
    for(const id of ['launch','camera-fallback','ar-hint','placement-options','room-controls','arc-browser'])get(id).hidden=true;
    return;
  }
  const supported = trackedAvailable(current);
  get('launch').disabled = room.active() || !(supported || room.capable());
  get('camera-fallback').hidden = !supported || !room.capable() || room.active();
  if(room.active())return;
  // WebXR supports both wall and floor anchors. Quick Look controls placement natively.
  get('placement-options').hidden = !supported || !current.webXR || current.arc || floorOnly;
  const guidance = current.element.arPlacement === 'wall'
    ? tr('وجّه الكاميرا نحو الجدار لوضع التصميم.')
    : floorOnly?tr('حرّك الهاتف ببطء نحو الأرض، ثم اضغط على موضع الخزانة عند ظهور مؤشر التثبيت.'):tr('وجّه الكاميرا نحو سطح مستوٍ لوضع المجسّم بحجم التصميم.');
  get('ar-hint').textContent = supported ? guidance
    : room.capable() ? tr('يفتح مارك معاينة بالكاميرا مع وضع يدوي على الأجهزة التي لا تدعم تتبع الأسطح.')
      : tr('الكاميرا غير متاحة في هذا المتصفح. يمكنك متابعة العرض ثلاثي الأبعاد.');
}
function clearMedia() {
  get('arc-catalog-renders').hidden=true;
  captureJob?.cancel();
  room.stop();
  if (get('zoom').open) get('zoom').close();
  get('zoom').querySelector('img').removeAttribute('src');
  const movie = get('movie');
  movie.pause(); movie.removeAttribute('src'); movie.load(); movie.hidden = true;
  get('still').removeAttribute('src'); get('still-open').hidden = true;
  get('media').hidden = true;
  if (photoURL) URL.revokeObjectURL(photoURL);
  if (movieURL) URL.revokeObjectURL(movieURL);
  photoURL = movieURL = null;
}
function showStill(url,description=tr('صورة التصميم')) {
  get('still').alt=description;
  get('still').src = url;
  get('still-open').hidden = false; get('media').hidden = false;
}
get('movie').addEventListener('error', () => {
  if (get('movie').hasAttribute('src')) notice(tr('تعذّر تشغيل الفيديو في هذا المتصفح. يمكنك معاينة المجسّم والصورة.'));
});
function showMovie(url) {
  get('movie').src = url; get('movie').hidden = false; get('media').hidden = false;
}
function showSampleMedia() {
  showStill(samplePath + '.jpg');
  showMovie(samplePath + '.mp4');
}
function showZoom() {
  const dialog = get('zoom');
  dialog.querySelector('img').alt=get('still').alt;
  dialog.querySelector('img').src = get('still').src;
  dialog.querySelector('.image-pan').removeAttribute('data-large');
  get('zoom-size').textContent = tr('تكبير'); get('zoom-size').setAttribute('aria-pressed','false');
  if (!dialog.open) dialog.showModal();
}
get('still-open').onclick = showZoom;
get('close-zoom').onclick = () => get('zoom').close();
get('zoom-size').onclick = () => {
  const large = get('zoom').querySelector('.image-pan').toggleAttribute('data-large');
  get('zoom-size').textContent = large ? tr('احتواء الصورة') : tr('تكبير');
  get('zoom-size').setAttribute('aria-pressed', String(large));
};
const productRender=new URL('renders/01_hero_front.png',arcBase).href;
const villaRender=new URL('./showroom-renders/wow-sofa-villa.webp',location.href).href;
const originalCatalog=item=>Boolean(item?.arc&&arcSize?.original&&!item.editedFinish&&!guest);
let catalogRequest=0;
for(const [id,url] of [['arc-product-render',productRender],['arc-villa-render',villaRender]]){
  const button=get(id);
  button.onclick=async()=>{
    const item=current,turn=++catalogRequest;
    if(!originalCatalog(item)||loading)return;
    const image=new Image();image.src=url;
    try{
      await image.decode();
      if(turn!==catalogRequest||current!==item||loading)return;
      showStill(url,button.textContent);showZoom();
    }catch{
      if(turn===catalogRequest&&current===item&&!loading)notice(tr('تعذّر تحميل صورة الكتالوج. أعد المحاولة.'));
    }
  };
}
function modelReady(item) {
  if (loading !== item) return;
  clearMedia();
  discard(current);
  current = item; loading = null;
  showColors(item);
  workshopModelChanged();
  document.querySelector('[data-production-estimate]').hidden=guest;
  document.dispatchEvent(new Event('mark-preview-model-changed'));
  const element = item.element;
  // Device probing may finish after the model's load event. The vendor toggles
  // the public AR slot's wrapper when the capability changes.
  const arWrapper = element.shadowRoot?.querySelector('slot[name="ar-button"]')?.parentElement;
  if (arWrapper) {
    item.arObserver = new MutationObserver(updateAR);
    item.arObserver.observe(arWrapper,{attributes:true,attributeFilter:['class']});
  }
  element.style.opacity = ''; element.removeAttribute('inert');
  get('empty').hidden = true; get('tools').hidden = false;
  setExplodedModel(item);
  const dimensions = element.getDimensions();
  // Keep a low, flat surface legible from above, and show the long side of deep furniture.
  const flat = dimensions.y < .24 * Math.min(dimensions.x,dimensions.z);
  const azimuth = dimensions.z > dimensions.x * 1.3 ? 68 : dimensions.x > dimensions.z * 1.3 ? 22 : 35;
  item.framing = azimuth + 'deg ' + (flat ? 35 : 68) + 'deg auto';
  element.cameraOrbit = item.framing;
  element.jumpCameraToGoal();
  get('placement').value = 'floor';
  if(permits('ar'))navigator.xr?.isSessionSupported('immersive-ar').then(supported => {
    if (current === item) { item.webXR = supported; updateAR(); }
  }).catch(() => {});
  for (const [id,axis] of [['width','x'],['depth','z'],['height','y']])
    get(id).textContent = permits('dimensions')?number.format(dimensions[axis] * 100) + tr(' سم'):'';
  get('filename').textContent = item.name;
  if (item.sample) showSampleMedia();
  get('arc-controls').hidden = !(item.arc||source==='cad');
  get('arc-browser').hidden = !item.arc || !window.MarkDeviceFiles;
  if(item.arc&&arcVariant){
    const external=new URL(get('arc-browser').href);
    for(const key of ['width','depth','height'])external.searchParams.set(key,arcSize[key]);
    get('arc-browser').href=external.href;
  }
  if(originalCatalog(item)){
    get('arc-catalog-renders').hidden=false;
    showStill(productRender,get('arc-product-render').textContent);
  }
  get('record').hidden = guest || !window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream || typeof createImageBitmap !== 'function';
  notice(tr('اسحب لتدوير المجسّم واستخدم إصبعين للتقريب.'));
  updateAR();
}
async function openFile(fileOrPromise, sample = false, editedFinish = false, arc = false, projectBound = false) {
  const turn = ++version;
  ++catalogRequest;
  discard(loading); loading = null;
  notice(tr('جارٍ تجهيز المجسّم…'));
  try {
    const file = await fileOrPromise;
    const meshopt = await validate(file,()=>version===turn);
    if (turn !== version) return;
    await engine();
    if (turn !== version) return;
    if (meshopt) customElements.get('model-viewer').meshoptDecoderLocation = new URL(vendor + 'meshopt/meshopt_decoder.js', location.href).href;
    const element = document.createElement('model-viewer');
    for (const [attribute,value] of Object.entries({
      'camera-controls':'', 'touch-action':'none', 'interaction-prompt':'none', 'loading':'eager',
      'ar':'', 'ar-modes':'webxr quick-look', 'ar-scale':'fixed','ar-placement':'floor',
      'xr-environment':'', 'camera-orbit':'30deg 68deg auto', 'alt':tr('معاينة ') + file.name
    })) element.setAttribute(attribute,value);
    if(!permits('ar'))element.removeAttribute('ar');
    // Provide a single translated AR action in the control panel.
    const arSlot = document.createElement('span'); arSlot.slot = 'ar-button'; element.append(arSlot);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) element.interpolationDecay = 0;
    if(arc){
      element.setAttribute('ar-modes','webxr scene-viewer quick-look');
      element.setAttribute('ios-src',arcAsset('usdz'));
    }
    const url = arc ? arcAsset('glb') : URL.createObjectURL(file);
    const item = {editedFinish,projectBound,element,url,file,sample,arc,name:arc?('wow sofa'+(arcVariant?' · '+arcSize.width+' mm':'')):sample ? (linenSample ? tr('كنبة الكتان · كتالوج ضوء النهار') : tr('كنبة الاستوديو')) : file.name};
    loading = item;
    element.style.opacity = '0'; element.setAttribute('inert','');
    element.addEventListener('load', () => modelReady(item), {once:true});
    element.addEventListener('error', () => {
      if (item !== loading && item !== current) return;
      notice(tr('تعذّر رسم المجسّم. تحقّق من دعم WebGL وخامات الملف ثم أعد فتحه.'));
      if (item === loading) { discard(loading); loading = null; }
      else {
        clearMedia(); setExplodedModel(null);discard(current); current = null;
        showColors(null); document.querySelector('[data-production-estimate]').hidden=true;
        get('tools').hidden = true; get('empty').hidden = false;
        get('filename').textContent = tr('مجسّم ثلاثي الأبعاد');
      }
      if (item.sample && !current) showSampleMedia();
    });
    element.addEventListener('ar-status', event => {
      if (current !== item) return;
      updateAR();
      if (event.detail.status === 'failed'){
        item.nativeFailed=true;updateAR();
        get('ar-hint').textContent=tr('تعذّر تتبع الأسطح. اضغط «عرض في غرفتي» لتجربة معاينة الكاميرا.');
      }
    });
    setLight(element); stage.append(element); element.src = url;
  } catch (error) { if (turn === version) notice(error.message); }
}

function openSample() {
  localChoice = true;
  if (!current) showSampleMedia();
  const file = fetch(samplePath + '.glb').then(async response => {
    if (!response.ok) throw Error(tr('تعذّر فتح نموذج الكنب.'));
    return new File([await response.blob()], samplePath.split('/').pop() + '.glb', {type:'model/gltf-binary'});
  });
  openFile(file, true);
}
function openArc(){
  if(!arcSize){notice(tr('لا توجد معاينة تصنيع لهذه الأبعاد.'));return;}
  localChoice = true;
  const file=fetch(arcAsset('glb')).then(async response=>{
    if(!response.ok)throw Error(tr('تعذّر فتح موديل ARC 01.'));
    return new File([await response.blob()],'MUATAZ-ARC-01.glb',{type:'model/gltf-binary'});
  });
  openFile(file,false,false,true,arcSample);
}
get('sample').onclick = linkedRoom ? null : arcSample ? openArc : openSample;
get('arc-zoom-in').onclick = () => current?.element.zoom(4);
get('arc-zoom-out').onclick = () => current?.element.zoom(-4);
get('pick-file').onclick = () => {if(!linkedRoom)get('file').click();};
get('file').onchange = event => {
  const file = event.target.files[0]; event.target.value = '';
  if (file&&!linkedRoom) { localChoice = true; openFile(file); }
};
get('light').onchange = () => setLight();
get('placement').onchange = () => {
  if (current) current.element.arPlacement = floorOnly?'floor':get('placement').value;
  updateAR();
};
get('frame').onclick = () => {
  const viewer = current?.element; if (!viewer) return;
  viewer.cameraTarget = 'auto auto auto'; viewer.cameraOrbit = current.framing; viewer.fieldOfView = 'auto';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) viewer.jumpCameraToGoal();
};
function openCamera(){
  if(!current||!permits('ar'))return;
  captureJob?.cancel();
  void room.start(current.element);
}
get('camera-fallback').onclick=openCamera;
get('launch').onclick = async () => {
  const item=current;
  if(!item||!permits('ar'))return;
  if(!trackedAvailable(item)){openCamera();return;}
  captureJob?.cancel();
  try { await item.element.activateAR(); }
  catch { if(item===current){item.nativeFailed=true;updateAR();get('ar-hint').textContent=tr('تعذّر تتبع الأسطح. اختر «عرض في غرفتي» لفتح معاينة الكاميرا.');} }
};
get('photo').onclick = async () => {
  const item = current;
  if (!item||!permits('export')) return;
  try {
    const blob = await item.element.toBlob({mimeType:'image/png'});
    if (current !== item || !blob) return;
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = URL.createObjectURL(blob); showStill(photoURL); showZoom();
  } catch { notice(tr('تعذّر التقاط صورة المجسّم.')); }
};
if (sender && location.origin !== 'null') {
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== sender || localChoice) return;
    if (event.data?.type === 'mark-model-preview-file' && event.data.file instanceof File) openFile(event.data.file,false,false,false,source==='cad');
    if (event.data?.type === 'mark-model-preview-error') notice(tr('تعذّر فتح النموذج. حاول مجددًا أو اختر ملفًا من جهازك.'));
  });
  notice(source === 'chat' ? tr('جارٍ فتح مرفق مارك شات…') : source==='cad'?tr('جارٍ فتح مجسّم مارك CAD…'):tr('جارٍ فتح نموذج الكاميرا…'));
  sender.postMessage({type:'mark-model-preview-ready'}, location.origin);
} else if (linkedRoom) notice(tr('افتح معاينة التصميم من رابط الغرفة.'));
else if (arcSample) openArc();
else if (new URLSearchParams(location.search).get('example') === 'sofa' || linenSample) openSample();
window.addEventListener('pagehide', event => {
  captureJob?.cancel();room.stop();
  if (!event.persisted) { version++; clearMedia(); discard(loading); discard(current); current = loading = null; }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    captureJob?.cancel();
    // Invalidate pending camera permission too, so a late stream is stopped before attachment.
    room.stop();
  } else updateAR();
});

get('record').onclick = async () => {
  if(guest)return;
  if (captureJob) { captureJob.cancel(); return; }
  const item = current;
  if (!item) return;
  const viewer = item.element, recorderButton = get('record');
  const rect = viewer.getBoundingClientRect();
  const scale = Math.min(1, 720 / Math.max(rect.width, rect.height, 1));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(rect.width * scale / 2) * 2);
  canvas.height = Math.max(2, Math.round(rect.height * scale / 2) * 2);
  const ctx = canvas.getContext('2d');
  const orbit = viewer.getCameraOrbit();
  const controls = [get('frame'), get('photo'), get('light')];
  let stream, recorder, cancelled = false, error = false;
  const chunks = [];
  const job = {cancel() { cancelled = true; finish(); }};
  function finish() {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    else if (!recorder) for (const track of stream?.getTracks() || []) track.stop();
    if (captureJob !== job) return;
    captureJob = null;
    controls.forEach(control => control.disabled = false);
    viewer.cameraControls = true; viewer.cameraOrbit = orbit.toString(); viewer.jumpCameraToGoal();
    recorderButton.textContent = tr('تصوير دورة');
    if (current === item && cancelled && !error) notice(tr('أُلغي تصوير الدورة.'));
  }
  async function draw(angle) {
    viewer.cameraOrbit = angle + 'rad ' + orbit.phi + 'rad ' + orbit.radius + 'm';
    viewer.jumpCameraToGoal();
    await new Promise(requestAnimationFrame);
    if (cancelled) return;
    const blob = await viewer.toBlob({mimeType:'image/png'});
    if (!blob || cancelled) return;
    const bitmap = await createImageBitmap(blob);
    try {
      if (cancelled) return;
      ctx.fillStyle = '#e7edf4'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      stream?.getVideoTracks()[0]?.requestFrame?.();
    } finally { bitmap.close(); }
  }
  try {
    captureJob = job;
    controls.forEach(control => control.disabled = true);
    viewer.cameraControls = false;
    recorderButton.textContent = tr('إلغاء التصوير');
    notice(tr('جارٍ تصوير دورة حول التصميم…'));
    const type = ['video/webm;codecs=vp8','video/webm;codecs=vp9','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    await draw(orbit.theta);
    if (cancelled) return;
    stream = canvas.captureStream(24);
    recorder = new MediaRecorder(stream, type ? {mimeType:type} : {});
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = () => { error = true; job.cancel(); notice(tr('تعذّر تسجيل الفيديو في هذا المتصفح.')); };
    recorder.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      if (cancelled || current !== item || captureJob && captureJob !== job) return;
      if (chunks.length) {
        if (movieURL) URL.revokeObjectURL(movieURL);
        movieURL = URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType}));
        showMovie(movieURL); notice(tr('الفيديو جاهز للتشغيل أسفل المعاينة.'));
      } else notice(tr('تعذّر إنشاء الفيديو. حاول مرة أخرى.'));
    };
    recorder.start(500);
    stream.getVideoTracks()[0]?.requestFrame?.();
    const start = performance.now();
    let progress = 0;
    while (!cancelled && progress < 1) {
      progress = Math.min(1,(performance.now() - start) / 5400);
      await draw(orbit.theta + progress * Math.PI * 2);
    }
  } catch { cancelled = error = true; notice(tr('تعذّر تصوير الدورة على هذا الجهاز. يمكنك عرض لقطة ثابتة.')); }
  finally { finish(); }
};
