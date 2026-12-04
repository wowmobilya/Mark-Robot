// Runs only on the user's extraction request. Camera pixels stay inside this origin.
let worker, active, idle;
const queue=[];
const abortError=()=>new DOMException('أُلغي عزل الخلفية.','AbortError');

function release() {
  clearTimeout(idle);
  worker?.terminate();
  worker=undefined;
}
function settle(job,error,value) {
  job.signal?.removeEventListener('abort',job.abort);
  clearTimeout(job.timer);
  if(error)job.reject(error);else job.resolve(value);
}
function finish(error,value,discardWorker=false) {
  const job=active;
  if(!job)return;
  active=undefined;
  if(discardWorker)release();
  settle(job,error,value);
  next();
}
function next() {
  if(active)return;
  clearTimeout(idle);
  active=queue.shift();
  if(!active){
    if(worker)idle=setTimeout(release,45000);
    return;
  }
  try{
    if(!worker){
      worker=new Worker(new URL('./camera-segmentation-worker.js',import.meta.url));
      worker.onerror=()=>finish(new Error('تعذّر تشغيل مكتبة عزل الخلفية محليًا.'),undefined,true);
      worker.onmessage=({data})=>{
        if(data?.error)finish(new Error(data.error));
        else if(data?.mask instanceof ArrayBuffer)finish(null,{...data,mask:new Uint8Array(data.mask)});
        else finish(new Error('تعذّرت قراءة قناع العنصر.'),undefined,true);
      };
    }
    active.timer=setTimeout(()=>finish(new Error('استغرق العزل وقتًا طويلًا. استخدم صورة أصغر.'),undefined,true),30000);
    const {width,height,rect,point,pixels}=active;
    worker.postMessage({width,height,rect,point,pixels},[pixels]);
  }catch(error){finish(error,undefined,true);}
}

export function closeSegmentation(){
  release();
  if(active)settle(active,abortError());
  active=undefined;
  for(const job of queue.splice(0))settle(job,abortError());
}

export function segmentForeground(imageData,{rect,point,signal}={}){
  const {width,height,data}=imageData||{};
  if(!Number.isInteger(width)||!Number.isInteger(height)||Math.min(width,height)<24||
    Math.max(width,height)>512||!(data instanceof Uint8ClampedArray)||data.length!==width*height*4)
    return Promise.reject(new Error('اختر صورة بين 24 و512 بكسل لكل ضلع لعزل العنصر.'));
  if(signal?.aborted)return Promise.reject(abortError());
  if(queue.length>=12)return Promise.reject(new Error('انتظر اكتمال عزل الصور الحالية.'));
  return new Promise((resolve,reject)=>{
    const job={width,height,rect,point,signal,pixels:data.slice().buffer,resolve,reject};
    job.abort=()=>{
      if(active===job)finish(abortError(),undefined,true);
      else {
        const index=queue.indexOf(job);
        if(index>=0){queue.splice(index,1);settle(job,abortError());}
      }
    };
    queue.push(job);signal?.addEventListener('abort',job.abort,{once:true});next();
  });
}
