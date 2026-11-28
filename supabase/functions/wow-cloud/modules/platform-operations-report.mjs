// Project aggregates only. Prometheus samples and credentials never leave the server.
const hostSeries=new Set(['node_memory_MemTotal_bytes','node_memory_MemAvailable_bytes',
  'node_filesystem_size_bytes','node_filesystem_avail_bytes','node_cpu_seconds_total']);
const maxBytes=2*1024*1024;
const dimensions=new Set(['cpu','mode','mountpoint','device','fstype','device_error']);
function readLabels(text){
  const labels=Object.create(null),pattern=/\s*([A-Za-z_]\w*)\s*=\s*"((?:\\.|[^"\\])*)"\s*(?:,|$)/gy;
  while(pattern.lastIndex<text.length){
    const item=pattern.exec(text);
    if(!item||Object.hasOwn(labels,item[1]))return null;
    labels[item[1]]=item[2];
  }
  return labels;
}
function hostIdentity(labels){
  return JSON.stringify(Object.keys(labels).filter(key=>!dimensions.has(key)).sort().map(key=>[key,labels[key]]));
}

export function parseHostResources(text,projectRef){
  const values=new Map(),cpus=new Set(),mounts=new Map();let ambiguousCpu=false,host=null;
  for(const line of text.split('\n')){
    if(!line.startsWith('node_'))continue;
    const match=/^(\w+)\{([^}]*)\}\s+([\d.eE+-]+)(?:\s+\d+)?\s*$/.exec(line);
    if(!match||!hostSeries.has(match[1]))continue;
    const labels=readLabels(match[2]),n=Number(match[3]);
    if(!labels||!Number.isFinite(n)||n<0||labels.service_type!=='db'||labels.supabase_project_ref!==projectRef)continue;
    const identity=hostIdentity(labels);
    if(host!==null&&host!==identity)return null;
    host=identity;
    if(match[1]==='node_cpu_seconds_total'){
      if(labels.mode!=='idle'||!/^\d+$/.test(labels.cpu))continue;
      if(cpus.has(labels.cpu))ambiguousCpu=true;
      cpus.add(labels.cpu);continue;
    }
    if(!Number.isSafeInteger(n))continue;
    let key=match[1];
    if(key.startsWith('node_filesystem_')){
      if(!['/','/data'].includes(labels.mountpoint)||!['ext4','xfs','btrfs'].includes(labels.fstype))continue;
      const volume=JSON.stringify([labels.device||'',labels.fstype]);
      if(!mounts.has(labels.mountpoint))mounts.set(labels.mountpoint,volume);
      else if(mounts.get(labels.mountpoint)!==volume)mounts.set(labels.mountpoint,null);
      key+=' '+labels.mountpoint;
    }
    // Duplicate mount or memory readings could represent a replica. Avoid mixing hosts.
    values.set(key,values.has(key)?null:n);
  }
  const capacity=(totalKey,availableKey)=>{
    const total=values.get(totalKey),available=values.get(availableKey);
    return total>0?{total,available:Number.isSafeInteger(available)&&available<=total?available:null}:null;
  };
  const memory=capacity('node_memory_MemTotal_bytes','node_memory_MemAvailable_bytes');
  let disk=null;
  for(const mount of ['/data','/']){
    if(!mounts.get(mount))continue;
    const space=capacity('node_filesystem_size_bytes '+mount,'node_filesystem_avail_bytes '+mount);
    if(space){disk={...space,mount};break;}
  }
  const logicalCpus=ambiguousCpu?null:cpus.size||null;
  return memory||disk||logicalCpus?{memory,disk,logicalCpus}:null;
}
async function limitedText(response){
  if(!response.ok||!response.body||Number(response.headers.get('content-length'))>maxBytes){await response.body?.cancel();return null;}
  const reader=response.body.getReader(),decoder=new TextDecoder();let total=0,text='';
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      total+=value.byteLength;
      if(total>maxBytes){await reader.cancel();return null;}
      text+=decoder.decode(value,{stream:true});
    }
    return text+decoder.decode();
  }finally{reader.releaseLock();}
}
export function createHostResourceReader({projectUrl,secretKey,fetcher=globalThis.fetch,now=Date.now}){
  // The credential is sent only to this project's documented hosted metrics path.
  const project=/^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/.exec(projectUrl||'');
  let validUntil=0,cached=null,pending=null;
  async function read(){
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3500);
    try{
      const response=await fetcher(new URL('/customer/v1/privileged/metrics',projectUrl),{
        headers:{Authorization:'Basic '+btoa('service_role:'+secretKey),Accept:'text/plain'},
        credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal
      });
      const text=await limitedText(response);
      const resources=text&&parseHostResources(text,project[1]);
      return resources?{...resources,checkedAt:new Date(now()).toISOString()}:null;
    }catch{return null;}
    finally{clearTimeout(timeout);}
  }
  return function readHostResources(){
    if(!project||!secretKey)return Promise.resolve(null);
    if(now()<validUntil)return Promise.resolve(cached);
    if(!pending)pending=read().then(result=>{
      cached=result;validUntil=now()+60000;return result;
    }).finally(()=>{pending=null;});
    return pending;
  };
}
export function createOperationsReportAction({operationsReport,readHostResources}){
  return {'platform.operationsReport':async({actor})=>{
    // The founder/session check in the SQL RPC must complete before any privileged scrape.
    const report=await operationsReport(actor);
    const host=readHostResources?await readHostResources():null;
    return {...report,host};
  }};
}
