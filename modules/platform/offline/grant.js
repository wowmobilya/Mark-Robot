/* An offline owner grant opens saved projections only. It is never sent as an API credential. */
(function(root,factory){
  'use strict';
  const lib=factory(root);root.WFOfflineOwnerGrant=lib;
  if(typeof module==='object'&&module.exports)module.exports=lib;
})(typeof window==='object'?window:globalThis,function(root){
  'use strict';
  const alg={name:'ECDSA',namedCurve:'P-256'},sig={name:'ECDSA',hash:'SHA-256'};
  const te=new TextEncoder(),td=new TextDecoder(),word=/^[A-Za-z0-9_-]{43}$/,uid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  function retirement(endpoint,who,storage,initialize=false) {
    if(!storage)return null;
    const key='wf_offline_owner_retirement_v1:'+JSON.stringify([endpoint,who.localOwner,who.localEpoch]);
    try{
      let value=storage.getItem(key);
      if(!value&&initialize){storage.setItem(key,root.crypto.randomUUID());value=storage.getItem(key);}
      return value==='initial'||uid.test(value||'')?value:null;
    }catch(_){return null;}
  }
  const validLocal=id=>typeof id==='string'&&/^account_[a-f0-9]{32}$/.test(id);
  const err=()=>Object.assign(Error('OFFLINE_GRANT_INVALID'),{code:'OFFLINE_GRANT_INVALID',local:true});
  const requireValue=v=>{if(!v)throw err();};
  const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  function decode(s) {
    requireValue(typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s)&&s.length<16384);
    const bytes=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    requireValue(encode(bytes)===s);return bytes;
  }
  function part(jwk) {
    requireValue(jwk?.kty==='EC'&&jwk.crv==='P-256'&&word.test(jwk.x||'')&&word.test(jwk.y||'')&&!('d' in jwk));
    return {crv:'P-256',kty:'EC',x:jwk.x,y:jwk.y};
  }
  const hash=async(crypto,text)=>encode(await crypto.subtle.digest('SHA-256',te.encode(text)));
  const thumb=(crypto,jwk)=>hash(crypto,JSON.stringify(part(jwk)));
  const staffRoles=new Set(['owner','manager','sales','carpentry','assembly','warehouse','custom']);
  // v1 grants describe a single shared projection of these bundled apps.
  const bundledApps=Object.freeze(['mark','chat','showroom','accounting']);
  function restrictedBundle(s){
    for(const list of [s.allowedApps,s.restrictedApps]){
      if(list!==undefined&&(!Array.isArray(list)||!list.every(id=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(id))))return true;
    }
    return bundledApps.some(id=>s.restrictedApps?.includes(id)||s.allowedApps!==undefined&&!s.allowedApps.includes(id));
  }
  async function verify(envelope,cfg,device,expected,crypto=root.crypto,clock=Date.now,accounting=false) {
    requireValue(cfg?.origin?.startsWith('https://')&&cfg.endpoint?.startsWith('https://')&&word.test(cfg.pin||''));
    const key=part(envelope?.publicKey);requireValue(await thumb(crypto,key)===cfg.pin);
    const token=accounting?envelope.accountingGrant:envelope.grant;
    requireValue(typeof token==='string'&&token.length<8192);
    const pieces=token.split('.');requireValue(pieces.length===3);
    const [h,p,s]=pieces,header=JSON.parse(td.decode(decode(h))),bytes=decode(s);
    requireValue(header.alg==='ES256'&&header.typ==='mark-robot-offline+jwt'&&header.kid===cfg.pin&&Object.keys(header).length===3&&bytes.length===64);
    const publicKey=await crypto.subtle.importKey('jwk',key,alg,false,['verify']);
    requireValue(await crypto.subtle.verify(sig,publicKey,bytes,te.encode(h+'.'+p)));
    const c=JSON.parse(td.decode(decode(p))),now=Math.floor(clock()/1000);
    if(accounting){
      requireValue(cfg.accountingOffline===true&&expected.continuationId&&c.v===3&&
        (c.allowedApps===undefined||Array.isArray(c.allowedApps)&&c.allowedApps.includes('accounting'))&&
        (c.exp===null?c.cloudExpiresAt===null:Number.isSafeInteger(c.exp)&&c.exp===Math.floor(Date.parse(c.cloudExpiresAt)/1000)&&c.exp>c.iat&&now<c.exp));
    }else requireValue((c.v===1||c.v===2)&&Number.isSafeInteger(c.exp)&&c.exp>c.iat&&c.exp-c.iat<=86400&&now<c.exp&&
      (!c.cloudExpiresAt||Date.parse(c.cloudExpiresAt)>=c.exp*1000));
    if(expected.continuationId){
      requireValue(c.purpose===(accounting?'accounting-saved-copies':'remote-saved-copies')&&uid.test(expected.continuationId)&&c.continuationId===expected.continuationId&&
        staffRoles.has(c.role)&&c.role===expected.role&&c.sub===expected.user&&c.workspace===expected.workspace&&c.serverEpoch===expected.serverEpoch&&
        Array.isArray(c.permissions)&&c.permissions.every(p=>cfg.permissionKeys.includes(p))&&
        (accounting||c.role==='owner'||c.exp-c.iat<=1800)&&typeof c.name==='string'&&typeof c.username==='string');
    }else requireValue(c.purpose==='module-saved-copies'&&c.role==='owner'&&validLocal(c.localOwner)&&c.localOwner===expected.localOwner&&
      Number.isSafeInteger(c.localEpoch)&&c.localEpoch===expected.localEpoch&&c.localFence===(expected.localFence||'initial'));
    if(c.v===2||accounting&&c.allowedApps!==undefined){
      requireValue(!!expected.continuationId&&Array.isArray(c.allowedApps)&&c.allowedApps.length>0&&
        c.allowedApps.length<bundledApps.length&&JSON.stringify(c.allowedApps)===JSON.stringify(bundledApps.filter(id=>c.allowedApps.includes(id))));
    }else requireValue(c.allowedApps===undefined);
    if(c.bookAccess!==undefined){
      requireValue(!!expected.continuationId&&['second','both'].includes(c.bookAccess));
      if(c.bookAccess==='second')requireValue(c.role==='custom'&&!c.permissions.length&&
        c.allowedApps?.length===1&&c.allowedApps[0]==='accounting');
    }
    if(Object.hasOwn(expected,'bookAccess'))requireValue(c.bookAccess===expected.bookAccess);
    requireValue(c.aud===cfg.origin&&c.iss===cfg.endpoint&&
      uid.test(c.workspace||'')&&uid.test(c.sub||'')&&Number.isSafeInteger(c.serverEpoch)&&c.serverEpoch>0&&
      Number.isSafeInteger(c.iat)&&c.iat<=now+30&&
      (!expected.workspace||expected.workspace===c.workspace)&&(!expected.user||expected.user===c.sub)&&
      (!expected.serverEpoch||expected.serverEpoch===c.serverEpoch));
    const permissionHash=await hash(crypto,JSON.stringify([...new Set(cfg.permissionKeys)].sort()));
    requireValue(c.permissionHash===permissionHash && device?.privateKey?.extractable===false && device.privateKey.type==='private' &&
      c.device===await thumb(crypto,device.publicJwk));
    // Validate possession after every restore. Copying the grant and public device metadata is insufficient.
    const nonce=crypto.getRandomValues(new Uint8Array(32));
    const proof=await crypto.subtle.sign(sig,device.privateKey,nonce);
    const publicDevice=await crypto.subtle.importKey('jwk',part(device.publicJwk),alg,false,['verify']);
    requireValue(await crypto.subtle.verify(sig,publicDevice,proof,nonce));return c;
  }
  async function deviceFor(store,crypto,create,guard) {
    let device=await store.device(null,guard);
    if(!device&&create){
      const pair=await crypto.subtle.generateKey(alg,false,['sign','verify']);guard();
      const publicJwk=part(await crypto.subtle.exportKey('jwk',pair.publicKey));guard();
      device=await store.device({privateKey:pair.privateKey,publicJwk},guard);
    }
    return device;
  }
  async function enrollment(device,cfg,who,crypto,clock) {
    const localFence=who.localFence||'initial',at=Math.floor(clock()/1000),id=await thumb(crypto,device.publicJwk);
    const bytes=te.encode(JSON.stringify(['mark-robot-offline-device-v1',cfg.origin,cfg.endpoint,who.localOwner,who.localEpoch,localFence,id,at]));
    return {...who,localFence,at,deviceJwk:device.publicJwk,deviceProof:encode(await crypto.subtle.sign(sig,device.privateKey,bytes))};
  }
  function remoteBinding(endpoint,workspace,a,verifiedAt,local=a) {
    const owner=JSON.stringify([endpoint,workspace,a.id,'remote',true,local.id]),version=a.sessionVersion;
    const permissions=a.role==='owner'?'*':a.permissions.slice().sort();
    const localPermissions=local.role==='owner'?'*':local.permissions.slice().sort();
    const scope=JSON.stringify([owner,version,a.role,a.expiresAt||'',permissions,local.sessionVersion,local.role,local.expiresAt||'',localPermissions,
      ...(a.offlineApps?[a.offlineApps]:[]),...(a.bookAccess==='second'?['second']:[])]);
    return {remoteBinding:true,owner,scope,cloudVersion:version,localVersion:local.sessionVersion,verifiedAt};
  }
  function remoteCopies({store,config,now=Date.now,crypto=root.crypto}) {
    const slot=d=>'remote:'+JSON.stringify([config.endpoint,config.origin,d.workspace,d.user,d.continuationId]);
    const expiry=c=>c.exp===null?Infinity:c.exp*1000;
    async function read(d,guard) {
      const record=await store.savedGrant(slot(d),guard);
      if(!record)return null;
      const device=await deviceFor(store,crypto,false,guard);
      const accounting=config.accountingOffline===true&&Object.hasOwn(record.envelope,'accountingGrant');
      const claims=await verify(record.envelope,config,device,d,crypto,now,accounting);guard();
      const account={id:claims.sub,role:claims.role,status:'active',permissions:claims.permissions,
        sessionVersion:claims.serverEpoch,expiresAt:claims.cloudExpiresAt,name:claims.name,username:claims.username,
        ...(claims.allowedApps?{offlineApps:claims.allowedApps}:{}),...(claims.bookAccess?{bookAccess:claims.bookAccess}:{})};
      const binding=remoteBinding(config.endpoint,claims.workspace,account,claims.iat*1000);
      requireValue(binding.owner===record.owner&&binding.scope===record.scope);
      return {claims,account,seal:record.seal,lastSeen:Math.max(record.lastSeen,now())};
    }
    async function enroll(d,account,verifiedAt,send,guard) {
      const binding=await store.bind(remoteBinding(config.endpoint,d.workspace,account,verifiedAt),guard);
      const old=await read(d,guard).catch(()=>null);guard();
      const apps=account.offlineApps,accounting=config.accountingOffline===true&&!d.timedOnly&&(!apps||apps.includes('accounting'));
      if(old&&old.claims.bookAccess===account.bookAccess&&(!accounting||old.claims.v===3)&&
        expiry(old.claims)-now()>(d.role==='owner'?4*3600000:5*60000))return expiry(old.claims);
      const device=await deviceFor(store,crypto,true,guard);guard();
      const at=Math.floor(now()/1000),deviceId=await thumb(crypto,device.publicJwk);
      const proof=te.encode(JSON.stringify([accounting?'mark-robot-offline-accounting-v3':apps?'mark-robot-offline-remote-v2':'mark-robot-offline-remote-v1',
        config.origin,config.endpoint,d.workspace,d.user,d.serverEpoch,d.continuationId,deviceId,at,
        ...(accounting?[apps??null,account.bookAccess??null]:apps?[apps]:[])]));
      const body={at,...(apps?{scopeVersion:2,apps}:{}),...(account.bookAccess?{bookAccess:account.bookAccess}:{}),...(accounting?{accountingOffline:true}:{}),
        continuationId:d.continuationId,deviceJwk:device.publicJwk,deviceProof:encode(await crypto.subtle.sign(sig,device.privateKey,proof))};
      guard();const envelope=await send(body,guard);guard();
      const c=await verify(envelope,config,device,d,crypto,now,accounting);guard();
      requireValue(JSON.stringify(c.allowedApps)===JSON.stringify(apps)&&c.bookAccess===account.bookAccess);
      requireValue((account.role==='owner'||JSON.stringify([...account.permissions].sort())===JSON.stringify(c.permissions))&&
        (account.expiresAt||null)===(c.cloudExpiresAt||null));
      if(accounting){
        const timed=await verify(envelope,config,device,d,crypto,now);guard();
        requireValue(JSON.stringify({...timed,v:3,purpose:c.purpose,exp:c.exp})===JSON.stringify(c));
      }
      await store.saveGrant(binding,slot(d),{grant:envelope.grant,publicKey:part(envelope.publicKey),bookAccess:c.bookAccess,
        ...(accounting?{accountingGrant:envelope.accountingGrant}:{})},guard);
      return expiry(c);
    }
    return {read,enroll,retire:d=>store.revokeSlot(slot(d),'REMOTE_ACCESS_CHANGED')};
  }
  function create({store,cloud,local,config,liveIdentity,notify,crypto=root.crypto,now=Date.now,
    online=()=>root.navigator?.onLine!==false,setTimer=setTimeout,clearTimer=clearTimeout,retirementStore=()=>root.localStorage}) {
    let restorable=null,restored=null,lastSlot='',lastKey='',nextTry=0,inflight=null,timer=null,serial=0,highWater=0;
    const terminal=s=>s.connection==='signed-out'||restrictedBundle(s)||
      ['AUTH_REQUIRED','SESSION_REVOKED','ACCESS_DENIED','PERMISSION_DENIED','ACCOUNT_UNAVAILABLE','ACCOUNT_REVOKED','SESSION_EXPIRED'].includes(s.lastError);
    function localOwner(initialize=false) {
      const l=local(),a=l?.currentAccount;
      if(!l?.configured||a?.role!=='owner'||a.status!=='active'||!validLocal(a.id)||!Number.isSafeInteger(a.sessionVersion)||
        a.sessionVersion<1||(a.expiresAt&&!(Date.parse(a.expiresAt)>now())))return null;
      const who={localOwner:a.id,localEpoch:a.sessionVersion};
      let storage;try{storage=retirementStore();}catch(_){return null;}
      const fence=retirement(config().endpoint,who,storage,initialize);
      return fence?{...who,localFence:fence}:null;
    }
    function location(who,cfg) {return 'grant:'+JSON.stringify([cfg.endpoint,cfg.origin,who.localOwner,who.localEpoch]);}
    function enabled(cfg){return cfg.enabled===true&&word.test(cfg.pin||'')&&cfg.origin?.startsWith('https://')&&cfg.endpoint?.startsWith('https://');}
    function clear(){restored=null;if(timer!==null)clearTimer(timer);timer=null;}
    function active() {
      if(!restored)return null;
      const c=restored.claims,s=cloud.getSnapshot(),l=localOwner(),cfg=config(),at=now();
      if(!l||!enabled(cfg)||cfg.pin!==restored.pin||l.localOwner!==c.localOwner||l.localEpoch!==c.localEpoch||l.localFence!==c.localFence||
        s.mode!=='local'||s.authenticated||terminal(s)||cfg.endpoint!==c.iss||cfg.origin!==c.aud||
        at/1000>=c.exp||at/1000<c.iat-30||at<highWater-1000||
        (s.userId&&s.userId!==c.sub)||(s.workspaceId&&s.workspaceId!==c.workspace)||(s.sessionVersion&&s.sessionVersion!==c.serverEpoch))return null;
      highWater=Math.max(highWater,at);
      return {authenticated:false,offlineVerified:true,mode:'local',connection:'offline',workspaceId:c.workspace,userId:c.sub,role:'owner',allowedApps:bundledApps,
        sessionVersion:c.serverEpoch,authGeneration:'offline-'+c.iat+'-'+restored.seal,lastVerifiedAt:c.iat*1000,offlineExpiresAt:c.exp*1000,
        grantSeal:restored.seal,currentAccount:{id:c.sub,role:'owner',status:'active',permissions:[],sessionVersion:c.serverEpoch,expiresAt:c.cloudExpiresAt}};
    }
    async function update() {
      const cfg=config(),s=cloud.getSnapshot(),who=enabled(cfg)?localOwner(s.authenticated&&s.mode==='local'):null,slot=who&&location(who,cfg);
      if(!enabled(cfg)||s.mode!=='local'||!who){
        if(lastSlot && (!who||s.mode!=='local')) {const prior=lastSlot;lastSlot='';clear();serial++;await store.revokeSlot(prior,'LOCAL_ACCESS_CHANGED').catch(()=>{});}
        return;
      }
      if(lastSlot&&lastSlot!==slot){
        const prior=lastSlot;lastSlot=slot;clear();serial++;
        await store.revokeSlot(prior,'LOCAL_SCOPE_CHANGED').catch(()=>{});
        if(localOwner()?.localOwner!==who.localOwner||localOwner()?.localEpoch!==who.localEpoch)return;
      }
      lastSlot=slot;
      if(root.document?.hidden&&!terminal(s))return;
      const id=s.authenticated?liveIdentity(s):null;
      const mode=terminal(s)?'deny':s.authenticated&&id&&s.currentAccount?.role==='owner'?'live':
        !s.authenticated&&(!online()||s.connection==='offline'||s.connection==='error'&&['SERVICE_UNAVAILABLE','RATE_LIMITED'].includes(s.lastError)||restored)?'saved':'idle';
      const k=JSON.stringify([slot,who.localFence,cfg.pin,mode,s.authGeneration,s.workspaceId,s.userId,s.sessionVersion,id?.scope]);
      if(k===lastKey && (inflight||now()<nextTry))return inflight;
      const stamp=++serial;lastKey=k;nextTry=now()+60000;
      const old=restored;
      if(mode!=='saved')clear();
      restorable=null;
      function guard(){
        const l=localOwner(),cur=cloud.getSnapshot(),latest=config();
        if(stamp!==serial||cur.authGeneration!==s.authGeneration||!l||l.localOwner!==who.localOwner||l.localEpoch!==who.localEpoch||l.localFence!==who.localFence||cur.mode!=='local'||
          cur.workspaceId!==s.workspaceId||cur.userId!==s.userId||cur.sessionVersion!==s.sessionVersion||
          cfg.pin!==latest.pin||cfg.endpoint!==latest.endpoint||cfg.origin!==latest.origin||
          (mode==='live'?liveIdentity(cur)?.runtime!==id?.runtime||terminal(cur):mode==='saved'&&(cur.authenticated||terminal(cur))))throw err();
      }
      const task=(async()=>{
        if(mode==='deny'){await store.revokeSlot(slot,s.lastError||'SIGNED_OUT',guard);return;}
        if(mode==='idle')return;
        const b=mode==='live'?await store.bind(id,guard):null;guard();
        const record=await store.savedGrant(slot,guard);
        const device=await deviceFor(store,crypto,mode==='live',guard);guard();
        if(!device)return;
        const expected={...who,user:s.userId,workspace:s.workspaceId,serverEpoch:id?.cloudVersion??s.sessionVersion};
        let claims=null;
        if(record && (!b||record.seal===b.seal)) {
          try{claims=await verify(record.envelope,cfg,device,expected,crypto,now);}catch{}
          guard();
        }
        if(mode==='saved') {
          if(!claims){clear();if(old)notify();return;}
          restorable=claims;restored={claims,seal:record.seal,pin:cfg.pin};highWater=Math.max(record.lastSeen,now());
          if(timer!==null)clearTimer(timer);
          timer=setTimer(()=>{clear();lastKey='';notify();},Math.max(1,claims.exp*1000-now()));
          nextTry=claims.exp*1000;if(!old||old.seal!==record.seal||old.claims.iat!==claims.iat)notify();return;
        }
        if(claims && claims.exp*1000-now()>4*60*60*1000){restorable=claims;nextTry=claims.exp*1000-4*60*60*1000;return;}
        const proof=await enrollment(device,cfg,who,crypto,now);guard();
        const issued=await cloud.request('offline.ownerGrant',proof,{authenticated:true,assertAuthorized:guard});guard();
        const checked=await verify(issued,cfg,device,expected,crypto,now);guard();
        await store.saveGrant(b,slot,{grant:issued.grant,publicKey:part(issued.publicKey)},guard);
        guard();restorable=checked;nextTry=checked.exp*1000-4*60*60*1000;
      })();
      inflight=task;
      try {await task;}catch(error){
        if(!error?.local && [401,403].includes(error?.status)) await store.revokeSlot(slot,'GRANT_ACCESS_DENIED').catch(()=>{});
      }finally{if(inflight===task)inflight=null;}
    }
    function recheck(){restorable=null;const had=!!restored;clear();lastKey='';serial++;if(had)notify();update().catch(()=>{});}
    function retire(details) {
      const cfg=config();if(details?.endpoint!==cfg.endpoint||!validLocal(details.localOwner)||!Number.isSafeInteger(details.localEpoch))return;
      const slot=location(details,cfg);
      if(slot===lastSlot){restorable=null;clear();lastKey='';lastSlot='';serial++;}
      return store.revokeSlot(slot,'LOCAL_OWNER_CHANGED').catch(()=>{});
    }
    function canResumeAfterReload(){
      const c=restorable,l=localOwner(),s=cloud.getSnapshot();
      return !!(c&&l&&s.mode==='local'&&!terminal(s)&&c.localOwner===l.localOwner&&c.localEpoch===l.localEpoch&&c.localFence===l.localFence&&
        (!s.userId||s.userId===c.sub)&&(!s.workspaceId||s.workspaceId===c.workspace)&&(!s.sessionVersion||s.sessionVersion===c.serverEpoch)&&
        now()>=c.iat*1000-30000&&now()<c.exp*1000);
    }
    return Object.freeze({active,update,recheck,retire,canResumeAfterReload});
  }
  return Object.freeze({create,verify,enrollment,deviceFor,retirement,remoteCopies,remoteBinding});
});
