const PREFIX='mark-cad-pack-3-';
const MARKER='cad-photo-pack-ready.json';
const files=[
  ['cad-photo-worker.js','7a9a3e1d57d8228bf7132036bdd07105f723ae0128a4ba77283675725e6c6f65'],
  ['cad-photo-contour.mjs','d6e8027a1cd5d6dfe968e64f46c0c213449de8807d7f851f3c25ebed1a87d614'],
  ['cad-photo-extrusion.mjs','ae142b3726e32c9d2e349b102ca773d07d939f8b9192fb639a0101c5a52e78b6'],
  ['vendor/mediapipe-interactive/package/vision_bundle.js','9c2d4373d0f50dfcc91b07b6a884a74c42e163e067757b40fcf24b0edf800f3d'],
  ['vendor/mediapipe-interactive/package/wasm/vision_wasm_internal.js','2aa5fd3fdd3d8208cd7587df0bb19fb6925c4ea16a76dd025aedc1f64d6a6309'],
  ['vendor/mediapipe-interactive/package/wasm/vision_wasm_internal.wasm','225bc06c0f51a9cf31fea0e9e0b0243e9e01fb5ef332cc1a7fa6656dbdfdaabf'],
  ['vendor/mediapipe-interactive/package/wasm/vision_wasm_module_internal.js','d29996249490361715c769c6a49b43ad47e6ac9a28a8e8bce8d02b238e897851'],
  ['vendor/mediapipe-interactive/package/wasm/vision_wasm_module_internal.wasm','a269e84b12aefc93c9d6a4d62b01f41e5434a9fa941533bb8e75b1e3d1669e46'],
  ['vendor/mediapipe-interactive/interactive_segmentation.task','38431bc66b883404e8397f74c3579404315b9b52b04a46c6346fe906a7309b03'],
  ['cad-vector-worker.js','77a82775366e443319df14d38d2aeaeeb80e0ee7883226bea9749ac262aee74c'],
  ['vendor/opencv-4.10/opencv.js','e9aa95159522347410aba2321a72b19a71764de737b29030a341439ab60ea724']
];
const asset=path=>new URL(path,import.meta.url).href;
const marker=asset(MARKER);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');

const packName=PREFIX+files.map(([,hash])=>hash.slice(0,8)).join('-');
const packCache=name=>/^mark-cad-pack-\d+-/.test(name);
const optInKey='mark-cad-photo-pack-opt-in';
const listeners=new Set();
let pendingInstall;

export async function shouldAutoUpgradeCameraPack(){
  if(navigator.onLine===false||!('caches' in globalThis))return false;
  try{if(globalThis.localStorage?.getItem(optInKey)==='1')return true;}catch{/* Storage can be disabled. */}
  return (await caches.keys()).some(packCache);
}

export async function isCameraPackReady(){
  if(!('caches' in globalThis)||!navigator.serviceWorker?.controller||!(await caches.keys()).includes(packName))return false;
  const cache=await caches.open(packName);
  if(!(await cache.match(marker)))return false;
  for(const [path] of files)if(!(await cache.match(asset(path))))return false;
  return true;
}

async function awaitController(){
  const service=navigator.serviceWorker;
  if(!service||!('caches' in globalThis)||!crypto.subtle)throw Error('offlineUnavailable');
  if(service.controller)return;
  await new Promise((resolve,reject)=>{
    const finish=()=>{
      clearTimeout(timer);service.removeEventListener('controllerchange',changed);
      if(service.controller)resolve();else reject(Error('offlineUnavailable'));
    };
    const changed=()=>{if(service.controller)finish();};
    const timer=setTimeout(finish,45000);
    service.addEventListener('controllerchange',changed);changed();
  });
}

async function verified(response,expected){
  return response?.ok&&await digest(await response.clone().arrayBuffer())===expected;
}

async function installFiles(){
  if(await isCameraPackReady())return;
  const previous=[];
  for(const name of (await caches.keys()).reverse()){
    if(name!==packName&&packCache(name))previous.push(await caches.open(name));
  }
  const cache=await caches.open(packName);
  for(const [index,[path,expected]] of files.entries()){
    const url=asset(path);
    if(!(await cache.match(url))){
      let response;
      for(const old of previous){
        const saved=await old.match(url);
        if(await verified(saved,expected)){response=saved;break;}
      }
      if(!response){
        const source=new URL(url);source.searchParams.set('sha256',expected);
        response=await fetch(source.href,{cache:'no-store',credentials:'same-origin'});
        if(!await verified(response,expected))throw Error('packVerificationFailed');
      }
      await cache.put(url,response);
    }
    for(const notify of listeners)notify(index+1,files.length);
  }
  await cache.put(marker,new Response(JSON.stringify({complete:true}),{headers:{'Content-Type':'application/json'}}));
}

export async function installCameraPack(onProgress){
  try{globalThis.localStorage?.setItem(optInKey,'1');}catch{/* The pack cache also records opt-in. */}
  if(onProgress)listeners.add(onProgress);
  if(!pendingInstall){
    pendingInstall=awaitController().then(()=>navigator.locks?.request
      ?navigator.locks.request(packName,installFiles):installFiles()).finally(()=>{pendingInstall=null;});
  }
  try{await pendingInstall;}finally{if(onProgress)listeners.delete(onProgress);}
}
