import {outlineFromMask} from './cad-photo-contour.mjs';

let visionScript;
function loadVision(){
  if(window.Vision)return Promise.resolve(window.Vision);
  if(!visionScript){
    visionScript=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('./vendor/mediapipe-interactive/package/vision_bundle.js',import.meta.url).href;
      script.onload=()=>window.Vision?resolve(window.Vision):reject(Error('Vision unavailable'));
      script.onerror=()=>reject(Error('Vision unavailable'));
      document.head.append(script);
    }).catch(error=>{visionScript=null;throw error;});
  }
  return visionScript;
}
const yieldToPage=()=>new Promise(resolve=>setTimeout(resolve,0));

// Compatibility path for engines that cannot create a canvas inside a worker.
// Each synchronous inference is separated by a yield to keep controls responsive.
export async function detectPhotoOnMain(image,{auto,x,y,checkCancelled=()=>{}}){
  let segmenter;
  try{
    const {FilesetResolver,InteractiveSegmenter}=await loadVision();
    checkCancelled();
    const vision=await FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe-interactive/package/wasm/',import.meta.url).href);
    segmenter=await InteractiveSegmenter.createFromOptions(vision,{
      baseOptions:{modelAssetPath:new URL('./vendor/mediapipe-interactive/interactive_segmentation.task',import.meta.url).href,delegate:'CPU'},
      canvas:document.createElement('canvas')
    });
    checkCancelled();segmenter.setImage(image);
    const seeds=auto?[[0.5,0.5],[0.35,0.5],[0.65,0.5],[0.5,0.35],[0.5,0.65]]:[[x,y]];
    let best=null;
    const searchStarted=performance.now();
    for(const [sx,sy] of seeds){
      if(best && performance.now()-searchStarted>=1800)break;
      await yieldToPage();checkCancelled();
      const result=segmenter.segment([{brushMode:1,point:[{x:sx,y:sy}],isCompleted:true}]);
      const width=result.width,height=result.height;
      const values=result.getAsFloat32Array();
      const mask=new Uint8Array(values.length);
      let area=0,edge=0;
      for(let i=0;i<values.length;i++){
        if(!(values[i]>=0.5))continue;
        mask[i]=1;area++;
        if(i<width||i>=width*(height-1)||i%width===0||i%width===width-1)edge++;
      }result.close();
      const boundary=outlineFromMask(mask,width,height,Math.floor(sx*width),Math.floor(sy*height));
      if(boundary.length<3)continue;
      if(!auto){best={boundary,width,height,mask,hasInteriorRings:!!boundary.hasInteriorRings};break;}
      const fraction=area/(width*height);
      if(fraction<0.02||fraction>0.9)continue;
      const score=1-Math.abs(fraction-0.32)-2*edge/(2*(width+height))-Math.hypot(sx-0.5,sy-0.5)*0.1;
      if(!best||score>best.score)best={boundary,width,height,mask,score,hasInteriorRings:!!boundary.hasInteriorRings};
      if(score>=0.9)break;
    }
    if(!best)throw Error('No outline');
    await yieldToPage();checkCancelled();
    const canvas=document.createElement('canvas');canvas.width=best.width;canvas.height=best.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0,best.width,best.height);
    const pixels=ctx.getImageData(0,0,best.width,best.height);
    for(let i=0;i<best.mask.length;i++)if(!best.mask[i])pixels.data[i*4+3]=0;
    ctx.putImageData(pixels,0,0);
    const isolated=await createImageBitmap(canvas);
    try{checkCancelled();}catch(error){isolated.close();throw error;}
    return {...best,isolated};
  }finally{segmenter?.close();}
}
