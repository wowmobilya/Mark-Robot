importScripts('./vendor/mediapipe-interactive/package/vision_bundle.js');
const {FilesetResolver, InteractiveSegmenter} = Vision;

let segmenter,sourceImage;
self.onmessage = async ({data}) => {
  try {
    const {outlineFromMask} = await import('./cad-photo-contour.mjs');
    if(!segmenter){
      sourceImage=data.image;
      const vision = await FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe-interactive/package/wasm/', self.location.href).href);
      segmenter = await InteractiveSegmenter.createFromOptions(vision, {
        baseOptions: {modelAssetPath: new URL('./vendor/mediapipe-interactive/interactive_segmentation.task', self.location.href).href, delegate: 'CPU'}
      });
      segmenter.setImage(sourceImage);
    }
    const seeds=data.auto?[[0.5,0.5],[0.35,0.5],[0.65,0.5],[0.5,0.35],[0.5,0.65]]:[[data.x,data.y]];
    let best=null;
    const searchStarted=performance.now();
    for(const [x,y] of seeds){
      if(best && performance.now()-searchStarted>=1800)break;
      const result=segmenter.segment([{brushMode:1,point:[{x,y}],isCompleted:true}]);
      const width=result.width,height=result.height;
      const values=result.getAsFloat32Array();
      const mask=new Uint8Array(values.length);
      let area=0,edge=0;
      for(let i=0;i<values.length;i++){
        if(!(values[i]>=0.5))continue;
        mask[i]=1;area++;
        if(i<width||i>=width*(height-1)||i%width===0||i%width===width-1)edge++;
      }
      result.close();
      const boundary=outlineFromMask(mask,width,height,Math.floor(x*width),Math.floor(y*height));
      if(boundary.length<3)continue;
      if(!data.auto){best={boundary,width,height,mask,hasInteriorRings:!!boundary.hasInteriorRings};break;}
      const fraction=area/(width*height);
      if(fraction<0.02||fraction>0.9)continue;
      const score=1-Math.abs(fraction-0.32)-2*edge/(2*(width+height))-Math.hypot(x-0.5,y-0.5)*0.1;
      if(!best||score>best.score)best={boundary,width,height,score,mask,hasInteriorRings:!!boundary.hasInteriorRings};
      if(score>=0.9)break;
    }
    if(!best)throw new Error('No outline');
    if(typeof OffscreenCanvas==='undefined'){
      self.postMessage(best,[best.mask.buffer]);
      return;
    }
    let isolated;
    try{
      const canvas=new OffscreenCanvas(best.width,best.height);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(sourceImage,0,0,best.width,best.height);
      const pixels=ctx.getImageData(0,0,best.width,best.height);
      for(let i=0;i<best.mask.length;i++)if(!best.mask[i])pixels.data[i*4+3]=0;
      ctx.putImageData(pixels,0,0);
      isolated=canvas.transferToImageBitmap();
    }catch{self.postMessage(best,[best.mask.buffer]);return;}
    self.postMessage({...best,isolated},[best.mask.buffer,isolated]);
  } catch (error) {
    self.postMessage({error: String(error)});
  }
};
