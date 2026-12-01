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
    for(const [x,y] of seeds){
      const result=segmenter.segment([{brushMode:1,point:[{x,y}],isCompleted:true}]);
      const width=result.width,height=result.height;
      const mask=Uint8Array.from(result.getAsFloat32Array(),value=>value>=0.5?1:0);
      result.close();
      const boundary=outlineFromMask(mask,width,height,Math.floor(x*width),Math.floor(y*height));
      if(boundary.length<3)continue;
      if(!data.auto){best={boundary,width,height,mask};break;}
      let area=0,edge=0;
      for(let row=0;row<height;row++)for(let col=0;col<width;col++){
        if(!mask[row*width+col])continue;
        area++;
        if(row===0||row===height-1||col===0||col===width-1)edge++;
      }
      const fraction=area/(width*height);
      if(fraction<0.02||fraction>0.9)continue;
      const score=1-Math.abs(fraction-0.32)-2*edge/(2*(width+height))-Math.hypot(x-0.5,y-0.5)*0.1;
      if(!best||score>best.score)best={boundary,width,height,score,mask};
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
