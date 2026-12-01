const PREFIX='mark-cad-pack-2-';
const MARKER='cad-photo-pack-ready.json';
const files=[
  ['cad-photo-worker.js','9a4bf2a695bd399868770d65abee88299a47612843ffbe34ff8867bafca3eab5'],
  ['cad-photo-contour.mjs','f83dfd77eaceeadeb86906622c4fc59d723ede454a5c2354741503ddb8853c88'],
  ['cad-photo-extrusion.mjs','ae142b3726e32c9d2e349b102ca773d07d939f8b9192fb639a0101c5a52e78b6'],
  ['vendor/mediapipe-interactive/package/vision_bundle.js','9c2d4373d0f50dfcc91b07b6a884a74c42e163e067757b40fcf24b0edf800f3d'],
  ['vendor/mediapipe-interactive/package/wasm/vision_wasm_internal.js','2aa5fd3fdd3d8208cd7587df0bb19fb6925c4ea16a76dd025aedc1f64d6a6309'],
  ['vendor/mediapipe-interactive/package/wasm/vision_wasm_internal.wasm','225bc06c0f51a9cf31fea0e9e0b0243e9e01fb5ef332cc1a7fa6656dbdfdaabf'],
  ['vendor/mediapipe-interactive/package/wasm/vision_wasm_module_internal.js','d29996249490361715c769c6a49b43ad47e6ac9a28a8e8bce8d02b238e897851'],
  ['vendor/mediapipe-interactive/package/wasm/vision_wasm_module_internal.wasm','a269e84b12aefc93c9d6a4d62b01f41e5434a9fa941533bb8e75b1e3d1669e46'],
  ['vendor/mediapipe-interactive/interactive_segmentation.task','38431bc66b883404e8397f74c3579404315b9b52b04a46c6346fe906a7309b03']
];
const asset=path=>new URL(path,import.meta.url).href;
const marker=asset(MARKER);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');

export async function isCameraPackReady(){
  if(!('caches' in globalThis)||!navigator.serviceWorker?.controller)return false;
  for(const name of await caches.keys()){
    if(!name.startsWith(PREFIX))continue;
    const cache=await caches.open(name);
    if(!(await cache.match(marker)))continue;
    let complete=true;
    for(const [path] of files)if(!(await cache.match(asset(path)))){complete=false;break;}
    if(complete)return true;
  }
  return false;
}

export async function installCameraPack(onProgress=()=>{}){
  if(!('caches' in globalThis)||!crypto.subtle||!navigator.serviceWorker?.controller)throw Error('offlineUnavailable');
  if(await isCameraPackReady())return;
  const name=PREFIX+crypto.randomUUID(),cache=await caches.open(name);
  try{
    for(let i=0;i<files.length;i++){
      const [path,expected]=files[i],url=asset(path);
      const response=await fetch(url,{cache:'no-store',credentials:'same-origin'});
      if(!response.ok||await digest(await response.clone().arrayBuffer())!==expected)throw Error('packVerificationFailed');
      await cache.put(url,response);
      onProgress(i+1,files.length);
    }
    await cache.put(marker,new Response(JSON.stringify({version:2}),{headers:{'Content-Type':'application/json'}}));
  }catch(error){await caches.delete(name);throw error;}
}
