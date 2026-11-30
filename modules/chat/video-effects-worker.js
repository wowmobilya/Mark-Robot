/* Runs only in the call-effects worker. All frames and masks stay on this device. */
let segmenter,canvas,ctx,maskCanvas,maskCtx,layer,layerCtx;
const vendor=new URL('../../vendor/mediapipe-call-1/',self.location.href);
async function initialize(){
 const {FilesetResolver,ImageSegmenter}=await import(new URL('vision_bundle.mjs',vendor));
 const wasm=await FilesetResolver.forVisionTasks(new URL('wasm',vendor).href);
 const options={baseOptions:{modelAssetPath:new URL('selfie_multiclass_256x256.tflite',vendor).href},runningMode:'VIDEO',outputCategoryMask:true,outputConfidenceMasks:false};
 try{segmenter=await ImageSegmenter.createFromOptions(wasm,{...options,baseOptions:{...options.baseOptions,delegate:'GPU'}});}
 catch(_){segmenter=await ImageSegmenter.createFromOptions(wasm,options);}
}
function render(frame,categories,{background,skin}){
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
 if(skin>0)composite(category=>category===3,c=>{c.filter='blur('+Math.max(1,w/210)+'px)';c.drawImage(frame,0,0);},.5*skin/100);
 return canvas.transferToImageBitmap();
}
self.onmessage=async({data})=>{
 if(data.type==='init'){try{await initialize();self.postMessage({ready:true});}catch(_){self.postMessage({error:'MODEL_UNAVAILABLE'});}return;}
 const {frame,time,settings}=data;if(!frame)return;
 try{
  segmenter.segmentForVideo(frame,time,result=>{
   if(!result.categoryMask)throw Error('Missing category mask');
   const image=render(frame,result.categoryMask,settings);self.postMessage({image},[image]);
  });
 }catch(_){self.postMessage({error:'FRAME_UNAVAILABLE'});}finally{frame.close();}
};
