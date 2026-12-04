// OpenCV 4.10.0, Apache-2.0. The checked-in WASM bundle is shared with CAD tracing.
importScripts('../../vendor/opencv-4.10/opencv.js');
const ready=new Promise((resolve,reject)=>cv.then(()=>resolve(true),reject));
const unclear='لم تظهر حدود العنصر بوضوح. حدّده أو المس وسطه ثم أعد العزل.';

function cropRegion(width,height,input){
  const pad=Math.max(2,Math.round(Math.min(width,height)*.045));
  if(!input)return {x:pad,y:pad,width:width-2*pad,height:height-2*pad};
  if(![input.x,input.y,input.width,input.height].every(Number.isFinite))throw Error(unclear);
  const x=Math.max(1,Math.round(input.x)),y=Math.max(1,Math.round(input.y));
  const right=Math.min(width-1,Math.round(input.x+input.width));
  const bottom=Math.min(height-1,Math.round(input.y+input.height));
  if(right-x<5||bottom-y<5)throw Error(unclear);
  return {x,y,width:right-x,height:bottom-y};
}
function foregroundComponent(api,mask,point,width,height){
  let labels,stats,centers;
  try{
    labels=new api.Mat();stats=new api.Mat();centers=new api.Mat();
    const components=api.connectedComponentsWithStats(mask,labels,stats,centers,8,api.CV_32S);
    const ids=labels.data32S,rows=stats.data32S,centroids=centers.data64F;
    const seed=point?ids[point.y*width+point.x]:0;
    let chosen=seed,high=0;
    if(!chosen)for(let i=1;i<components;i++){
      const dx=centroids[2*i]/width-.5,dy=centroids[2*i+1]/height-.5;
      const score=rows[i*5+4]/(1+2*(dx*dx+dy*dy));
      if(score>high){high=score;chosen=i;}
    }
    if(!chosen)throw Error(unclear);
    const [x,y,w,h,area]=rows.subarray(chosen*5,chosen*5+5);
    if(area<Math.max(20,width*height*.003))throw Error(unclear);
    const result=new Uint8Array(width*height);
    for(let i=0;i<ids.length;i++)if(ids[i]===chosen)result[i]=255;
    return {mask:result,bounds:{x,y,width:w,height:h},area};
  }finally{labels?.delete();stats?.delete();centers?.delete();}
}
self.onmessage=async({data})=>{
  const {width,height,pixels,point,rect}=data;
  let rgba,rgb,mask,background,foreground;
  try{
    if(!Number.isInteger(width)||!Number.isInteger(height)||Math.min(width,height)<24||Math.max(width,height)>512||
       !(pixels instanceof ArrayBuffer)||pixels.byteLength!==width*height*4)throw Error(unclear);
    await ready;
    const region=cropRegion(width,height,rect);
    const seed=point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?{x:Math.round(point.x),y:Math.round(point.y)}:null;
    if(seed&&(seed.x<region.x||seed.y<region.y||seed.x>=region.x+region.width||seed.y>=region.y+region.height))throw Error(unclear);
    const colors=new Uint8Array(pixels);
    rgba=cv.matFromArray(height,width,cv.CV_8UC4,colors);rgb=new cv.Mat();
    cv.cvtColor(rgba,rgb,cv.COLOR_RGBA2RGB);
    mask=new cv.Mat(height,width,cv.CV_8UC1,new cv.Scalar(cv.GC_BGD));
    background=new cv.Mat();foreground=new cv.Mat();
    const values=mask.data,rad=Math.max(1,Math.round(Math.min(width,height)*.015));
    for(let y=region.y;y<region.y+region.height;y++)for(let x=region.x;x<region.x+region.width;x++){
      const i=y*width+x;
      if(colors[i*4+3]<16)continue;
      values[i]=seed&&(x-seed.x)**2+(y-seed.y)**2<=rad**2?cv.GC_FGD:cv.GC_PR_FGD;
    }
    cv.grabCut(rgb,mask,new cv.Rect(region.x,region.y,region.width,region.height),background,foreground,3,cv.GC_INIT_WITH_MASK);
    // Reacquire after the WASM allocator has run; heap growth may detach an older view.
    const output=mask.data;
    for(let i=0;i<output.length;i++)output[i]=(output[i]&1)?255:0;
    const result=foregroundComponent(cv,mask,seed,width,height);
    const coverage=result.area/(region.width*region.height);
    if(coverage>.98)throw Error(unclear);
    // Heuristic mask quality, not a calibrated probability. A flush crop or tiny
    // selected patch warrants operator review before volume reconstruction.
    const bounds=result.bounds;
    const edges=Number(bounds.x===region.x)+Number(bounds.y===region.y)+
      Number(bounds.x+bounds.width===region.x+region.width)+Number(bounds.y+bounds.height===region.y+region.height);
    const confidence=Math.max(0,Math.min(1,.94-.09*edges-(coverage<.055?.23:0)));
    self.postMessage({width,height,bounds,confidence,method:'grabcut',mask:result.mask.buffer},[result.mask.buffer]);
  }catch(error){self.postMessage({error:error instanceof Error?error.message:unclear});}
  finally{rgba?.delete();rgb?.delete();mask?.delete();background?.delete();foreground?.delete();}
};
