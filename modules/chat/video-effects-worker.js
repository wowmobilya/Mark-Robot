/* Runs only in the call-effects worker. All frames and masks stay on this device. */
let segmenter,canvas,ctx,maskCanvas,maskCtx,layer,layerCtx;
const scenes={wow:'../../chat/icon-192.png?v=623',room1:'../../assets/galeri-tr/tv-slide.webp',room2:'../../assets/galeri-tr/orta-slide.webp',room3:'../../assets/galeri-tr/inventory-3.webp',room4:'../../assets/galeri-tr/dresuar-slide.webp',room5:'../../assets/call-backgrounds/living.jpg',room6:'../../assets/call-backgrounds/designer.jpg',room7:'../../assets/call-backgrounds/historic.jpg'};
const decodedScenes=new Map();
async function sceneFor(name){
 if(!scenes[name])return null;
 if(!decodedScenes.has(name)){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
  try{
  const response=await fetch(new URL(scenes[name],self.location.href),{signal:controller.signal});
  if(!response.ok)throw Error('BACKGROUND_UNAVAILABLE');
  const image=await createImageBitmap(await response.blob());
  if(decodedScenes.size>=3){
   const oldest=decodedScenes.keys().next().value;decodedScenes.get(oldest).close();decodedScenes.delete(oldest);
  }
  decodedScenes.set(name,image);
  }finally{clearTimeout(timeout);}
 }
 return decodedScenes.get(name);
}
// A flattened local background is reused between frames. Only background
// pixels receive the artwork, so it never draws a sticker over the speaker.
let wowLayer;
function wowScene(icon,w,h){
 if(wowLayer&&wowLayer.width===w&&wowLayer.height===h)return wowLayer;
 const surface=new OffscreenCanvas(w,h),g=surface.getContext('2d',{alpha:false});
 const size=Math.min(w,h),x=w*.18,y=h*.23;
 const light=g.createRadialGradient(x,y,0,x,y,Math.max(w,h)*.94);
 light.addColorStop(0,'#609db4');light.addColorStop(.38,'#26546b');light.addColorStop(1,'#0a192c');
 g.fillStyle=light;g.fillRect(0,0,w,h);
 for(const radius of [.18,.24,.47,.76]){
  g.beginPath();g.arc(x,y,size*radius,0,Math.PI*2);g.strokeStyle='#e2f8ff25';g.lineWidth=Math.max(1,size/440);g.stroke();
 }
 const side=Math.round(size*.28);
 // Watermark only. Paint once, behind the foreground mask, without tinting the participant.
 g.globalAlpha=.24;
 g.drawImage(icon,Math.round(x-side/2),Math.round(y-side/2),side,side);
 wowLayer=surface;
 return surface;
}
const vendor=new URL('../../vendor/mediapipe-call-1/',self.location.href);
async function initialize(){
 const {FilesetResolver,ImageSegmenter}=await import(new URL('vision_bundle.mjs',vendor));
 const wasm=await FilesetResolver.forVisionTasks(new URL('wasm',vendor).href);
 const options={baseOptions:{modelAssetPath:new URL('selfie_multiclass_256x256.tflite',vendor).href},runningMode:'VIDEO',outputCategoryMask:true,outputConfidenceMasks:false};
 try{segmenter=await ImageSegmenter.createFromOptions(wasm,{...options,baseOptions:{...options.baseOptions,delegate:'GPU'}});}
 catch(_){segmenter=await ImageSegmenter.createFromOptions(wasm,options);}
}
function render(frame,categories,{background,skin},scene){
 const w=frame.width,h=frame.height,mw=categories.width,mh=categories.height,data=categories.getAsUint8Array();
 if(!canvas||canvas.width!==w||canvas.height!==h){
  canvas=new OffscreenCanvas(w,h);ctx=canvas.getContext('2d',{alpha:false});
  layer=new OffscreenCanvas(w,h);layerCtx=layer.getContext('2d');
 }
 if(!maskCanvas||maskCanvas.width!==mw||maskCanvas.height!==mh){maskCanvas=new OffscreenCanvas(mw,mh);maskCtx=maskCanvas.getContext('2d');}
 function composite(predicate,paint,opacity=1){
  const mask=maskCtx.createImageData(mw,mh);
  for(let i=0;i<data.length;i++)mask.data[i*4+3]=predicate(data[i])?255:0;
  maskCtx.putImageData(mask,0,0);layerCtx.clearRect(0,0,w,h);layerCtx.save();paint(layerCtx);layerCtx.restore();
  layerCtx.globalCompositeOperation='destination-in';layerCtx.drawImage(maskCanvas,0,0,w,h);layerCtx.globalCompositeOperation='source-over';
  ctx.globalAlpha=opacity;ctx.drawImage(layer,0,0);ctx.globalAlpha=1;
 }
 ctx.drawImage(frame,0,0);
 if(background==='blur')composite(category=>category===0,c=>{c.filter='blur(13px)';c.drawImage(frame,-8,-8,w+16,h+16);});
 if(background==='studio')composite(category=>category===0,c=>{const gradient=c.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#3b5552');gradient.addColorStop(1,'#a6b4a5');c.fillStyle=gradient;c.fillRect(0,0,w,h);});
 if(scene&&background==='wow')scene=wowScene(scene,w,h);
 if(scene)composite(category=>category===0,c=>{
  const scale=Math.max(w/scene.width,h/scene.height),width=scene.width*scale,height=scene.height*scale;
  c.drawImage(scene,(w-width)/2,(h-height)/2,width,height);
 });
 if(skin>0)composite(category=>category===3,c=>{c.filter='blur('+Math.max(1,w/210)+'px)';c.drawImage(frame,0,0);},.5*skin/100);
 return canvas.transferToImageBitmap();
}
self.onmessage=async({data})=>{
 if(data.type==='init'){try{await initialize();self.postMessage({ready:true});}catch(_){self.postMessage({error:'MODEL_UNAVAILABLE'});}return;}
 const {frame,time,settings,revision}=data;if(!frame)return;
 try{
  let scene;
  try{scene=await sceneFor(settings.background);}
  catch{self.postMessage({error:'BACKGROUND_UNAVAILABLE',revision});return;}
  segmenter.segmentForVideo(frame,time,result=>{
   if(!result.categoryMask)throw Error('Missing category mask');
   const image=render(frame,result.categoryMask,settings,scene);self.postMessage({image,revision},[image]);
  });
 }catch(_){self.postMessage({error:'FRAME_UNAVAILABLE'});}finally{frame.close();}
};
