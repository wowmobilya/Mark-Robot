import * as ort from './runtime/ort.wasm.min.mjs';
const side=320,count=side*side,modelSize=4574861;
const digest='309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8';
const url=new URL('./models/u2netp/u2netp.onnx?sha256='+digest,import.meta.url).href;
async function verified(response){
  if(!response?.ok||!response.body)throw Error('Missing model');
  const reader=response.body.getReader(),buffer=new Uint8Array(modelSize);
  let length=0;
  try{
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      if(length+value.length>modelSize){await reader.cancel();throw Error('Invalid model size');}
      buffer.set(value,length);length+=value.length;
    }
  }finally{reader.releaseLock();}
  if(length!==modelSize)throw Error('Incomplete model');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),n=>n.toString(16).padStart(2,'0')).join('');
  if(hash!==digest)throw Error('Invalid model');
  return buffer;
}
async function weights(){
  let cache;
  try{
    cache=await caches.open('mark-u2netp-'+digest);
    const hit=await cache.match(url);
    if(hit){try{return await verified(hit);}catch{await cache.delete(url);}}
  }catch{/* Private browsing may restrict storage. */}
  const bytes=await verified(await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'}));
  try{await cache?.put(url,new Response(bytes));}catch{/* Inference also works when storage is full. */}
  return bytes;
}
// RemBG/U²-NetP uses a square 320 px input and ImageNet channel normalization.
async function infer({pixels,width,height}){
  const rgba=new Uint8Array(pixels),channels=new Float32Array(count*3);
  let peak=1;
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const sx=Math.max(0,(x+.5)*width/side-.5),sy=Math.max(0,(y+.5)*height/side-.5);
    const x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(x0+1,width-1),y1=Math.min(y0+1,height-1);
    const fx=sx-x0,fy=sy-y0;
    for(let c=0;c<3;c++){
      const top=rgba[4*(y0*width+x0)+c]*(1-fx)+rgba[4*(y0*width+x1)+c]*fx;
      const bottom=rgba[4*(y1*width+x0)+c]*(1-fx)+rgba[4*(y1*width+x1)+c]*fx;
      const value=top*(1-fy)+bottom*fy;channels[c*count+y*side+x]=value;peak=Math.max(peak,value);
    }
  }
  const means=[.485,.456,.406],std=[.229,.224,.225];
  for(let c=0;c<3;c++)for(let p=c*count;p<(c+1)*count;p++)channels[p]=(channels[p]/peak-means[c])/std[c];
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('./runtime/',import.meta.url).href;
  const session=await ort.InferenceSession.create(await weights(),{executionProviders:['wasm']});
  let input,result;
  try{
    input=new ort.Tensor('float32',channels,[1,3,side,side]);
    result=await session.run({[session.inputNames[0]]:input},[session.outputNames[0]]);
    const values=result[session.outputNames[0]].data;
    let min=Infinity,max=-Infinity;
    for(const v of values){min=Math.min(min,v);max=Math.max(max,v);}
    if(!Number.isFinite(max-min)||max-min<.05)throw Error('Uncertain foreground');
    const mask=new Uint8Array(width*height),threshold=(min+max)/2;
    let area=0;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const source=Math.floor((y+.5)*side/height)*side+Math.floor((x+.5)*side/width);
      if(values[source]>threshold){mask[y*width+x]=1;area++;}
    }
    if(area<25||area>=mask.length*.985)throw Error('Uncertain silhouette');
    return mask;
  }finally{
    input?.dispose();for(const t of Object.values(result||{}))t.dispose();await session.release();
  }
}
self.onmessage=async({data})=>{
  try{const mask=await infer(data);self.postMessage({mask:mask.buffer},[mask.buffer]);}
  catch{self.postMessage({error:true});}
};
