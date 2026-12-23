/* Runs only in the call-effects worker. All frames and masks stay on this device. */
let modelBlob,segmenter,canvas,ctx,maskCanvas,maskCtx,mask,layer,layerCtx;
const scenes=['oasis','library','loft','coast'];
// One worker handles one fixed-size track. Retain at most four cropped frames
// (6.25 MiB of RGBA at 640x640), never four full-resolution originals.
const decodedScenes=new Map();
async function decodeScene(name,w,h){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
 let source;
 try{
  const url=new URL('../../assets/call-backgrounds/'+name+'.webp',self.location.href);
  const response=await fetch(url,{signal:controller.signal});
  if(!response.ok)throw Error('BACKGROUND_UNAVAILABLE');
  source=await createImageBitmap(await response.blob());
  const surface=new OffscreenCanvas(w,h),g=surface.getContext('2d',{alpha:false});
  const scale=Math.max(w/source.width,h/source.height),width=source.width*scale,height=source.height*scale;
  g.imageSmoothingQuality='high';
  g.drawImage(source,(w-width)/2,(h-height)/2,width,height);
  return surface.transferToImageBitmap();
 }finally{source?.close();clearTimeout(timeout);}
}
function sceneFor(name,w,h){
 if(name==='off'||name==='blur')return null;
 if(!scenes.includes(name))throw Error('BACKGROUND_UNAVAILABLE');
 if(!decodedScenes.has(name)){
  const task=decodeScene(name,w,h).then(image=>{
   self.postMessage({cached:name});
   return image;
  }).catch(error=>{decodedScenes.delete(name);throw error;});
  decodedScenes.set(name,task);
 }
 return decodedScenes.get(name);
}
async function warmScenes(first,w,h){
 // Decode serially, sharing any in-flight request with an explicit selection.
 for(const name of [first,...scenes.filter(item=>item!==first)]){
  try{await sceneFor(name,w,h);}catch{/* A selection can retry a failed preload. */}
 }
}
const vendor=new URL('../../vendor/mediapipe-call-1/',self.location.href);
async function initialize({snapshot,model,parallel}){
 const {FilesetResolver,ImageSegmenter}=await import(new URL('vision_bundle.mjs',vendor));
 const wasm=await FilesetResolver.forVisionTasks(new URL('wasm',vendor).href);
 const options={baseOptions:{modelAssetPath:new URL('selfie_multiclass_256x256.tflite',vendor).href},runningMode:'VIDEO',outputCategoryMask:true,outputConfidenceMasks:false};
 if(snapshot){
  options.baseOptions={modelAssetBuffer:new Uint8Array(await model.arrayBuffer())};
  segmenter=await ImageSegmenter.createFromOptions(wasm,options);return;
 }
 // Software WebGL can take longer than CPU inference by an order of magnitude.
 // Keep this capability check local and share the GPU context with MediaPipe.
 try{
  const surface=new OffscreenCanvas(2,2);
  const gl=surface.getContext('webgl2',{failIfMajorPerformanceCaveat:true});
  const info=gl?.getExtension('WEBGL_debug_renderer_info');
  if(gl&&!(info&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))){
   segmenter=await ImageSegmenter.createFromOptions(wasm,{...options,canvas:surface,baseOptions:{...options.baseOptions,delegate:'GPU'}});
   return;
  }
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
 }catch{/* Fall through if accelerated segmentation is unavailable. */}
 // Keep a single immutable blob until optional parallel CPU workers are ready.
 // Sharing Blob references avoids repeated downloads or copying via the UI.
 if(parallel){
  const response=await fetch(options.baseOptions.modelAssetPath);
  if(!response.ok)throw Error('MODEL_UNAVAILABLE');
  modelBlob=await response.blob();
  options.baseOptions={modelAssetBuffer:new Uint8Array(await modelBlob.arrayBuffer())};
 }
 segmenter=await ImageSegmenter.createFromOptions(wasm,options);
 return true;
}
function render(frame,categories,{background,skin},scene){
 const w=frame.width,h=frame.height,mw=categories.width,mh=categories.height,data=categories.getAsUint8Array();
 if(!canvas||canvas.width!==w||canvas.height!==h){
  canvas=new OffscreenCanvas(w,h);ctx=canvas.getContext('2d',{alpha:false});
  layer=new OffscreenCanvas(w,h);layerCtx=layer.getContext('2d');
 }
 if(!maskCanvas||maskCanvas.width!==mw||maskCanvas.height!==mh){maskCanvas=new OffscreenCanvas(mw,mh);maskCtx=maskCanvas.getContext('2d');mask=maskCtx.createImageData(mw,mh);}
 function composite(predicate,paint,opacity=1){
  for(let i=0;i<data.length;i++)mask.data[i*4+3]=predicate(data[i])?255:0;
  maskCtx.putImageData(mask,0,0);layerCtx.clearRect(0,0,w,h);layerCtx.save();paint(layerCtx);layerCtx.restore();
  layerCtx.globalCompositeOperation='destination-in';layerCtx.drawImage(maskCanvas,0,0,w,h);layerCtx.globalCompositeOperation='source-over';
  ctx.globalAlpha=opacity;ctx.drawImage(layer,0,0);ctx.globalAlpha=1;
 }
 ctx.drawImage(frame,0,0);
 if(background==='blur')composite(category=>category===0,c=>{c.filter='blur(13px)';c.drawImage(frame,-8,-8,w+16,h+16);});
 if(scene)composite(category=>category===0,c=>c.drawImage(scene,0,0));
 if(skin>0)composite(category=>category===3,c=>{c.filter='blur('+Math.max(1,w/210)+'px)';c.drawImage(frame,0,0);},.5*skin/100);
 return canvas.transferToImageBitmap();
}
self.onmessage=async({data})=>{
 if(data.type==='prepare'){
  const {background,width,height,revision}=data;
  try{await sceneFor(background,width,height);self.postMessage({prepared:true,revision});}
  catch{self.postMessage({prepared:false,revision});}
  return;
 }
 if(data.type==='snapshot'){
  // Clone the cropped bitmaps only. No extra source-image requests.
  try{
   const snapshot=await Promise.all(scenes.map(async name=>[name,await decodedScenes.get(name)]));
   if(modelBlob&&snapshot.every(([,image])=>image))self.postMessage({snapshot,model:modelBlob});
  }catch{/* Additional CPU lanes are optional. */}
  finally{modelBlob=null;}
  return;
 }
 if(data.type==='init'){
  if(data.snapshot)for(const [name,image] of data.snapshot)decodedScenes.set(name,Promise.resolve(image));
  else warmScenes(data.background,data.width,data.height);
  try{const cpu=await initialize(data);self.postMessage({ready:true,cpu});}
  catch(_){self.postMessage({error:'MODEL_UNAVAILABLE'});}
  return;
 }
 const {frame,time,settings,revision}=data;if(!frame)return;
 try{
  let scene;
  try{scene=await sceneFor(settings.background,frame.width,frame.height);}
  catch{self.postMessage({error:'BACKGROUND_UNAVAILABLE',revision});return;}
  segmenter.segmentForVideo(frame,time,result=>{
   if(!result.categoryMask)throw Error('Missing category mask');
   const image=render(frame,result.categoryMask,settings,scene);self.postMessage({image,revision,time},[image]);
  });
 }catch(_){self.postMessage({error:'FRAME_UNAVAILABLE'});}finally{frame.close();}
};
