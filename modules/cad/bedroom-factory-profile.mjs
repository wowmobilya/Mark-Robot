// Private browser preferences. Persistent storage is namespaced by verified endpoint,
// workspace and account. Unbound documents and disabled storage use page memory only.
export const factoryStationIds=Object.freeze(['stock','saw','edge','router','drill','assembly','quality','pack']);
const documents=new WeakMap(),limit=40,portableLimit=16384;
const clone=value=>JSON.parse(JSON.stringify(value));
const check=(valid,code='factoryProfile')=>{if(!valid)throw new RangeError(code);};
const clean=(value,max)=>{
  check(typeof value==='string'&&value.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069<>]/u.test(value));
  return value.trim();
};
// In this line every part enters through intake. The three finishing stations may
// trade places to suit the shop's process and datum, before fit-up and dispatch.
export function validFactoryStationOrder(stations){
  if(!Array.isArray(stations)||stations.length!==factoryStationIds.length)return false;
  const ids=stations.map(s=>s?.id??s);
  return ids[0]==='stock'&&ids[1]==='saw'&&ids[5]==='assembly'&&ids[6]==='quality'&&ids[7]==='pack'
    &&['router','drill','edge'].every(id=>ids.slice(2,5).includes(id));
}
function validate(input){
  check(input&&typeof input==='object'&&/^[a-zA-Z0-9_-]{1,80}$/.test(input.id)&&typeof input.id==='string');
  const name=clean(input.name,80);
  check(name.length>0&&Array.isArray(input.stations)&&input.stations.length===factoryStationIds.length);
  const seen=new Set();
  const stations=input.stations.map(s=>{
    check(s&&factoryStationIds.includes(s.id)&&!seen.has(s.id)&&['in-house','external'].includes(s.mode));
    seen.add(s.id);
    return {id:s.id,machine:clean(s.machine,120),mode:s.mode};
  });
  check(validFactoryStationOrder(stations),'factoryStationOrder');
  return {id:input.id,name,stations};
}
export function exportFactoryProfile(profile){
  return JSON.stringify({format:'mark-robot.factory-profile',version:1,profile:validate(profile)},null,2);
}
export function importFactoryProfile(raw){
  check(typeof raw==='string'&&raw.length<=portableLimit);
  const value=JSON.parse(raw);
  check(value?.format==='mark-robot.factory-profile'&&value.version===1);
  return validate(value.profile);
}
function fresh(id,name){
  return validate({id,name,stations:factoryStationIds.map(s=>({id:s,machine:'',mode:'in-house'}))});
}
function identity(doc){
  const root=doc.defaultView;
  let temporary='unbound';
  try{
    const s=root?.WFModules?.getSession?.(),a=s?.currentAccount;
    temporary=JSON.stringify([s?.workspaceId,s?.userId,a?.id,s?.authGeneration,s?.sessionVersion,root?.WFAccountAccess?.service?.getSnapshot?.()?.currentAccount?.id]);
    if(!(s?.authenticated||s?.offlineVerified)||!a||s.userId!==a.id||!s.workspaceId||!s.userId||
       !root.WFModules.can('manufacturing.view')||(a.status&&a.status!=='active')||
       (a.expiresAt&&!(Date.parse(a.expiresAt)>Date.now())))return {temporary};
    const endpoint=new URL(root.WFCloud.getConfig().endpoint);
    if(!['https:','http:'].includes(endpoint.protocol)||endpoint.username||endpoint.password)return {temporary};
    const owner=[endpoint.origin+endpoint.pathname.replace(/\/+$/,''),s.workspaceId,s.userId];
    return {key:'wf.cad.factory-profiles.v1:'+JSON.stringify(owner),temporary};
  }catch{return {temporary};}
}
function readState(raw){
  check(typeof raw==='string'&&raw.length<=limit*portableLimit);
  const value=JSON.parse(raw);
  check(value?.version===1&&Array.isArray(value.profiles)&&value.profiles.length>=1&&value.profiles.length<=limit);
  const profiles=value.profiles.map(validate),ids=new Set(profiles.map(p=>p.id));
  check(ids.size===profiles.length&&ids.has(value.active));
  return {version:1,profiles,active:value.active};
}
export function factoryProfileStore(doc){
  check(doc&&typeof doc==='object');
  const owner=identity(doc),binding=JSON.stringify([owner.key,owner.temporary]);
  let cache=documents.get(doc);
  if(!cache||cache.binding!==binding){
    cache={binding,value:null,volatile:false};
    documents.set(doc,cache);
  }
  function current(){
    const now=identity(doc);
    check(documents.get(doc)===cache&&now.key===owner.key&&now.temporary===owner.temporary,'factorySessionChanged');
  }
  function get(){
    current();
    if(owner.key&&!cache.volatile){
      try{
        const raw=doc.defaultView.localStorage.getItem(owner.key);
        cache.value=raw===null?null:readState(raw);
      }catch{cache.volatile=true;}
    }
    if(!cache.value)cache.value={version:1,active:'factory-default',profiles:[fresh('factory-default','Factory 1')]};
    return clone(cache.value);
  }
  function put(value){
    current();
    if(owner.key&&!cache.volatile){
      try{doc.defaultView.localStorage.setItem(owner.key,JSON.stringify(value));}catch{cache.volatile=true;}
    }
    cache.value=value;
  }
  function save(profile){
    const p=validate(profile),s=get(),index=s.profiles.findIndex(v=>v.id===p.id);
    if(index>=0)s.profiles[index]=p;
    else{check(s.profiles.length<limit,'factoryLimit');s.profiles.push(p);}
    s.active=p.id;put(s);return clone(p);
  }
  return {
    list:()=>get().profiles,
    getActive:()=>{const s=get();return s.profiles.find(p=>p.id===s.active);},
    save,
    select(id){const s=get(),p=s.profiles.find(v=>v.id===id);check(p,'factoryUnknown');s.active=id;put(s);return clone(p);},
    create(name){
      const crypto=doc.defaultView?.crypto??globalThis.crypto;
      const id=crypto?.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      return save(fresh(id,name));
    },
    delete(id){
      const s=get();check(s.profiles.length>1&&s.profiles.some(p=>p.id===id),'factoryDelete');
      s.profiles=s.profiles.filter(p=>p.id!==id);if(s.active===id)s.active=s.profiles[0].id;
      put(s);return clone(s.profiles.find(p=>p.id===s.active));
    }
  };
}
