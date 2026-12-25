/* Restore only the same server-verified account on this device. Local accounts remain independent. */
(function(root,factory){
  'use strict';
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else {root.WFCloudClient=api;root.WFCloud=api.getClient();}
})(typeof window==='object'?window:globalThis,function(root){
  'use strict';
  const OLD_OWNER_KEY='wf_wow_cloud_owner_v1',OWNER_KEY='wf_wow_cloud_linked_owner_v2',REMOTE_OWNER_KEY='wf_wow_cloud_remote_owner_v1',IDLE_MS=30*60*1000,SESSION_MS=8*60*60*1000,OWNER_RETENTION_MS=30*24*60*60*1000;
  const copy=value=>value==null?value:JSON.parse(JSON.stringify(value));
  const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
  const roles=new Set(['owner','manager','sales','carpentry','assembly','warehouse','customer','custom']);
  // Legacy identities and version 1 offline grants predate the app catalog.
  // They cannot confer access to a newly registered app.
  const bundledApps=['mark','chat','showroom','accounting'],businessApps=['mark','showroom','accounting'];
  const validApp=id=>typeof id==='string'&&id!=='platform'&&/^[a-z][a-z0-9-]{0,39}$/.test(id);
  const permits=(policy,id)=>validApp(id)&&(policy.allowedApps??bundledApps).includes(id)&&!policy.restrictedApps?.includes(id);
  const sections=new Map([['chat','chat'],['gallery','showroom'],['orders','showroom'],['myorders','showroom'],
    ['finance','accounting'],['payroll','accounting'],['metals','accounting'],['manufacturing','accounting'],['costs','accounting'],['materials','accounting'],['purchasing','accounting'],
    ['assistant','mark'],['server','mark']]);
  function actionApps(action,payload){
    if(action.startsWith('books.'))return payload?.manageOnly===true?['management','accounting']:['accounting'];
    if(action.startsWith('workerPiecework.'))return [payload?.app];
    if(action==='guide.owner')return ['management'];
    if(action==='workerRewards.guide')return ['chat'];
    if(['accounts.purgeEmployee','chat.status.settings','chat.status.configure','chat.status.restrict'].includes(action))return ['management'];
    if(action.startsWith('app.')){
      const id=action.length<=80&&/^app\.([a-z][a-z0-9-]{0,39})\.[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)*$/.exec(action)?.[1];
      return [id];
    }
    if(action==='permissions.assert')return [sections.get(payload?.permission?.split?.('.')[0])].filter(Boolean);
    if(/^chat\.call\.(end|leave|decline)$/.test(action))return [];
    if(/^chat\.production\./.test(action)||action==='chat.send'&&Object.hasOwn(payload||{},'productionRef'))return ['chat','accounting'];
    if(/^(chat\.|assistant\.bot)/.test(action))return ['chat'];
    if(/^(gallery|orderSms|subscription\.orderMail)\./.test(action))return ['showroom'];
    if(/^(cad|finance|payroll|metals|workflow)\./.test(action))return ['accounting'];
    if(/^(operations|assistant)\./.test(action))return ['mark'];
    if(action==='offline.memberGrant'&&payload?.scopeVersion===2)return ['@files'];
    if(/^offline\.(ownerGrant|memberGrant)$/.test(action))return bundledApps;
    if(action.startsWith('files.'))return ['@files'];
    if(/^(sync|media|offline|communications|statement|invoice)\./.test(action))return ['@business'];
    return [];
  }
  function failure(code,status=0,details){const error=new Error(code);error.code=code;error.status=status;if(Array.isArray(details?.conflicts))error.conflicts=copy(details.conflicts);
    if(code==='DEVICE_APPROVAL_PENDING'&&/^[A-F0-9]{6}$/.test(details?.matchCode||''))error.matchCode=details.matchCode;
    return error;}
  function ownerRequest(search){try{return new URLSearchParams(search||'').get('wf-cloud')==='owner';}catch(_){return false;}}
  function remoteRequest(search){try{return ['employee','owner'].includes(new URLSearchParams(search||'').get('wf-cloud'));}catch(_){return false;}}
  const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  function browserStore(scope){
    let activeKey=null,tag=null,durable=false,lastToken=null;
    const keyFor=value=>'wf_wow_linked_owner_v3:'+JSON.stringify([value.endpoint,value.localOwnerId,value.localVersion]);
    const tab=()=>root.sessionStorage;
    const parse=raw=>raw?JSON.parse(raw):null;
    function read(){
      try{tab()?.removeItem(OLD_OWNER_KEY);}catch{}
      const owner=scope();if(!owner)return null;
      const key=keyFor(owner);let saved;
      try{saved=parse(root.localStorage?.getItem(key));}
      catch(error){if(durable)throw error;}
      if(saved){
        if(!uuid(saved.continuationId)||root.localStorage.getItem(key+':retired:'+saved.continuationId)||durable&&(key!==activeKey||saved.continuationId!==tag))return null;
        if(!durable)lastToken=saved.refreshToken;
        activeKey=key;tag=saved.continuationId;durable=true;return saved;
      }
      if(durable)return null;
      return parse(tab()?.getItem(OWNER_KEY));
    }
    function write(value){
      const key=keyFor(value);
      if(durable){
        const current=read();if(!current||current.continuationId!==tag)throw Error('LINK_RETIRED');
        if(current.refreshToken!==lastToken&&value.refreshToken===lastToken)value={...value,refreshToken:current.refreshToken};
      }
      try{
        const storage=root.localStorage;if(!storage)throw Error('LOCAL_STORAGE');
        const id=tag||root.crypto.randomUUID();
        storage.setItem(key,JSON.stringify({...value,continuationId:id}));
        activeKey=key;tag=id;durable=true;lastToken=value.refreshToken;
      }catch(error){
        if(durable||!tab())throw error;
        tab().setItem(OWNER_KEY,JSON.stringify(value));return;
      }
      try{tab()?.removeItem(OWNER_KEY);tab()?.removeItem(OLD_OWNER_KEY);}catch{}
      return value.refreshToken;
    }
    function clear(){
      if(durable)try{
        const current=parse(root.localStorage?.getItem(activeKey));
        if(current?.continuationId===tag)root.localStorage.removeItem(activeKey);
      }catch{try{root.localStorage?.setItem(activeKey+':retired:'+tag,'1');}catch{}}finally{activeKey=null;tag=null;durable=false;}
      tab()?.removeItem(OWNER_KEY);tab()?.removeItem(OLD_OWNER_KEY);
    }
    return {read,write,clear,key:()=>activeKey,current:()=>!durable||!!read()};
  }
  // One durable non-exportable Web Crypto key per app WebView profile. Neither
  // the app release nor the service-worker cache version is part of this name.
  // Only auth.refresh unwraps a credential; signed grants remain independent.
  const protectedPrefix='wow-sealed-v1:';
  const protectedToken=value=>typeof value==='string'&&value.startsWith(protectedPrefix);
  const tokenFits=(value,max)=>typeof value==='string'&&value.length>0&&
    value.length<=(protectedToken(value)?protectedPrefix.length+4*Math.ceil((max+28)/3):max);
  const storageBusy=()=>Object.assign(failure('SESSION_STORAGE_UNAVAILABLE',503),{local:true});
  function credentialProtection(){
    let pending;
    const subtle=root.crypto.subtle;
    function accessKey(candidate){
      return new Promise((resolve,reject)=>{
        let database,transaction,key,ended=false;
        const timer=setTimeout(()=>finish(false),4500);
        function finish(ok){
          if(ended)return;
          ended=true;clearTimeout(timer);
          if(!ok)try{transaction?.abort();}catch{}
          database?.close();
          if(ok)resolve(key);else reject(storageBusy());
        }
        try{
          const open=root.indexedDB.open('wow-device-session-v1',1);
          open.onblocked=open.onerror=()=>finish(false);
          open.onupgradeneeded=()=>{
            if(ended){open.transaction.abort();return;}
            open.result.createObjectStore('keys');
          };
          open.onsuccess=()=>{
            database=open.result;if(ended){database.close();return;}
            database.onversionchange=()=>database.close();
            try{
              transaction=database.transaction('keys',candidate?'readwrite':'readonly');
              transaction.onabort=()=>finish(false);
              transaction.oncomplete=()=>finish(true);
              const keys=transaction.objectStore('keys'),read=keys.get('refresh');
              read.onsuccess=()=>{
                key=read.result;
                // A concurrent first login may have committed its key first.
                if(key===undefined&&candidate){key=candidate;keys.add(candidate,'refresh');}
              };
            }catch{finish(false);}
          };
        }catch{finish(false);}
      });
    }
    async function prepare(installation,endpoint,mustExist){
      try{
        if(!pending){
          pending=(async()=>{
            const existing=await accessKey();
            if(existing)return existing;
            if(mustExist)throw storageBusy();
            const fresh=await subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
            return accessKey(fresh);
          })().catch(error=>{pending=null;throw error;});
        }
        const key=await pending;
        if(!key||key.extractable!==false||key.algorithm?.name!=='AES-GCM'||key.algorithm.length!==256)throw storageBusy();
        const encoder=new TextEncoder();
        const additionalData=encoder.encode(JSON.stringify(['wow-session-v1',endpoint,installation]));
        const params=iv=>({name:'AES-GCM',iv,additionalData,tagLength:128});
        return {
          async protect(token){
            try{
              const bytes=encoder.encode(token);
              if(!bytes.length||bytes.length>8192)throw storageBusy();
              const iv=root.crypto.getRandomValues(new Uint8Array(12));
              const data=new Uint8Array(await subtle.encrypt(params(iv),key,bytes));
              return protectedPrefix+root.btoa(String.fromCharCode(...iv,...data));
            }catch{throw storageBusy();}
          },
          async reveal(value){
            try{
              if(!tokenFits(value,8192))throw storageBusy();
              const bytes=Uint8Array.from(root.atob(value.slice(protectedPrefix.length)),c=>c.charCodeAt(0));
              if(bytes.length<=28)throw storageBusy();
              return new TextDecoder('utf-8',{fatal:true}).decode(await subtle.decrypt(params(bytes.subarray(0,12)),key,bytes.subarray(12)));
            }catch{throw storageBusy();}
          }
        };
      }catch{throw storageBusy();}
    }
    return {prepare};
  }


  const nativeClient=Symbol('nativeClient');
  function create(options={},instance){
    // The first head script keeps the fragment out of DOM properties and storage.
    // Consuming its lexical closure here also prevents a second client from replaying it.
    let activation=null;try{if(typeof wfTakeOwnerActivation==='function')activation=wfTakeOwnerActivation();}catch(_){activation={invalid:true};}
    const config=options.config||root.WOW_CLOUD_CONFIG||{};
    const fetcher=options.fetch||root.fetch?.bind(root),now=options.now||Date.now,store=options.sessionStore||browserStore(()=>mode==='local'&&localChecked&&localScope?.ownerId?{endpoint:config.endpoint,localOwnerId:localScope.ownerId,localVersion:localScope.version}:null);
    const configured=config.enabled===true&&typeof config.endpoint==='string'&&/^https:\/\//.test(config.endpoint)&&typeof config.publishableKey==='string'&&!!config.publishableKey;
    let workspaceHint=config.workspaceId||'';try{workspaceHint=new URLSearchParams(root.location?.search||'').get('workspace')||workspaceHint;}catch(_){}
    let durableUsable=true,remoteStoreUsable=true,remoteContinuation=null,remoteSource=null,recovering=null;
    let deviceProtection;
    let retryMemberRead=false,pendingMemberWrite=null,pendingOwnerWrite=null;
    // A legacy rotation replaces a compact token with an authenticated envelope.
    // Check the extra storage budget before sending a potentially one-use token.
    // Never copy a credential into this temporary, non-sensitive probe.
    function checkUpgradeSpace(token,source='local'){
      if(instance!==nativeClient||!root.isSecureContext||protectedToken(token))return;
      try{
        const store=source==='session'?root.sessionStorage:root.localStorage;
        const probe='wf_wow_session_probe:'+root.crypto.randomUUID();
        const length=new TextEncoder().encode(token).length;
        const extra=protectedPrefix.length+4*Math.ceil((length+28)/3)-token.length;
        store.setItem(probe,'0'.repeat(extra+128));
        store.removeItem(probe);
      }catch{throw storageBusy();}
    }
    const explicitOwner=options.mode!=='local'&&ownerRequest(root.location?.search);
    let ordinaryEntry=!options.mode;try{ordinaryEntry=ordinaryEntry&&!new URLSearchParams(root.location?.search||'').has('wf-cloud');}catch(_){ordinaryEntry=false;}
    // Older browsers can serialize rotating refresh tokens with a transactional IDB lease.
    // No credential is stored here. A closed tab releases its claim by the timeout.
    async function rotationTurn(key,run,expected){
      const locks=root.navigator?.locks;if(typeof locks?.request==='function')return locks.request(key,run);
      let database;try{database=root.indexedDB;}catch{throw failure('SESSION_STORAGE_UNAVAILABLE',503);}
      if(!database)return run();
      const id=root.crypto.randomUUID();
      const db=await new Promise((resolve,reject)=>{
        let open;try{open=database.open('wf_session_rotation_v1',1);}catch{reject(failure('SESSION_STORAGE_UNAVAILABLE',503));return;}
        open.onupgradeneeded=()=>open.result.createObjectStore('claims');
        open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(failure('SESSION_STORAGE_UNAVAILABLE',503));
      });
      function claim(release){
        return new Promise((resolve,reject)=>{
          const tx=db.transaction('claims','readwrite'),claims=tx.objectStore('claims'),get=claims.get(key);let held=false;
          get.onsuccess=()=>{
            const prior=get.result,at=Date.now();
            if(release){if(prior?.id===id)claims.delete(key);}
            else if(!prior||prior.until<=at||prior.until>at+45000){claims.put({id,until:at+45000},key);held=true;}
          };
          tx.oncomplete=()=>resolve(held);tx.onabort=()=>reject(failure('SESSION_STORAGE_UNAVAILABLE',503));
        });
      }
      let acquired=false;
      try{
        while(!acquired){checkGeneration(expected);acquired=await claim(false);if(!acquired)await new Promise(resolve=>setTimeout(resolve,120));}
        checkGeneration(expected);return await run();
      }finally{if(acquired)await claim(true).catch(()=>{});db.close();}
    }
    function ownerEnvelope(value,legacy=false){
      if(!value||value.mode!=='owner'||value.endpoint!==config.endpoint||!uuid(config.workspaceId)||value.workspaceId!==config.workspaceId||
        value.workspaceId!==workspaceHint||!uuid(value.userId)||!Number.isSafeInteger(value.cloudVersion)||value.cloudVersion<1||
        !tokenFits(value.refreshToken,8192))return false;
      if(legacy&&value.version===1)return true;
      // The legacy retention dates describe the last verification. Only a fresh provider
      // check or an unexpired signed grant can authorize a reopened device.
      return value.version===2&&uuid(value.continuationId)&&Number.isSafeInteger(value.verifiedAt)&&value.verifiedAt>=0&&value.verifiedAt<=now()+30000&&
        Number.isSafeInteger(value.expiresAt)&&value.expiresAt>value.verifiedAt&&value.expiresAt-value.verifiedAt<=OWNER_RETENTION_MS;
    }
    const remoteStorage=source=>source==='local'?root.localStorage:root.sessionStorage;
    function ownerRetirementKey(value){
      if(!value||value.mode!=='owner'||!uuid(value.userId)||!uuid(value.workspaceId)||
        !(uuid(value.continuationId)||value.version===1&&!value.continuationId))return null;
      return REMOTE_OWNER_KEY+':retired:'+JSON.stringify([value.endpoint,value.workspaceId,value.userId,value.cloudVersion,value.continuationId||'legacy']);
    }
    function ownerIsRetired(value,source){
      const key=ownerRetirementKey(value);if(!key)return false;
      // The credential's own cancellation state must be readable before restore.
      if(remoteStorage(source)?.getItem(key)!=null)return true;
      try{return remoteStorage(source==='local'?'session':'local')?.getItem(key)!=null;}catch(_){return false;}
    }
    function retireRemoteOwner(value){
      const key=ownerRetirementKey(value);if(!key)return;
      // A scoped marker never overwrites a newer explicit login when the current
      // credential cannot be read. No credential is copied into this marker.
      for(const source of ['local','session'])try{remoteStorage(source)?.setItem(key,'1');}catch(_){}
    }
    function readOwner(){
      let unavailable=false;
      for(const source of ['local','session'])try{
        const storage=remoteStorage(source),raw=storage?.getItem(REMOTE_OWNER_KEY);if(!raw)continue;
        let value;try{value=JSON.parse(raw);}catch(_){}
        if(ownerEnvelope(value,source==='session'&&explicitOwner)){
          let retired;try{retired=ownerIsRetired(value,source);}catch(_){return {unavailable:true};}
          if(!retired)return {value,source};
        }
        storage.removeItem(REMOTE_OWNER_KEY);
      }catch(_){unavailable=true;}
      return unavailable?{unavailable:true}:null;
    }
    const siblingApps=['chat','accounting','showroom'];
    const nativePage=()=>instance===nativeClient&&configured&&root===root.top&&
      root.location?.origin===config.productionOrigin&&root.location.protocol==='https:';
    const nativeTarget=()=>{
      if(!nativePage()||root.WFAndroidEdition)return null;
      const app=/^\/(chat|accounting|showroom)(?:\/index\.html|\/)?$/.exec(root.location.pathname)?.[1];
      const ua=root.navigator?.userAgent||'';
      if(app==='chat')return root.WFMarkChatApp===true&&!root.WFBusinessApp&&/\bWowChatAndroid\/1\b/.test(ua)?app:null;
      return app&&root.WFBusinessApp===app&&!root.WFMarkChatApp&&/\bAndroidBusiness\/1\b/.test(ua)?app:null;
    };
    const guideSurface=()=>root.WFAndroidEdition?.management===true||!!(target&&target===nativeTarget()&&
      root.WFAccountAccess?.appAllowed?.(target)===true&&root.WFAccountAccess?.appAllowed?.('management')===true);
    const target=nativeTarget(),manualOnly='wf_wow_manual_login_v1:'+JSON.stringify([config.endpoint,target]);
    // WebView may use its default HTTP User-Agent even though the document
    // has the app's configured marker. Bind the hint to the trusted top frame.
    function teamSurface(action,payload){
      const ua=root.navigator?.userAgent||'';
      const markers=ua.match(/\b(?:WowManagementAndroid|WowFullAndroid|WowChatAndroid|AndroidBusiness)\//g)||[];
      if(markers.length!==1)return null;
      if(action==='team.issue'){
        return nativePage()&&root.WFAndroidEdition?.management===true&&!root.WFMarkChatApp&&!root.WFBusinessApp&&
          /\bWowManagementAndroid\/1\b/.test(ua)?'management':null;
      }
      return target&&target===payload.app&&nativeTarget()===target?target:null;
    }
    // The three signed Android apps may identify one phone. Their access and
    // refresh tokens, local stores and passwords never travel through this port.
    let pendingPhone;
    function readEmployeePhone(){
      if(!target||nativeTarget()!==target||!root.WowEmployeePhone?.postMessage)return Promise.resolve('');
      if(pendingPhone)return pendingPhone;
      const bridge=root.WowEmployeePhone;
      const job=new Promise(resolve=>{
        let timer,settled=false;
        const done=(value='')=>{
          if(settled)return;
          settled=true;clearTimeout(timer);
          try{if(bridge.onmessage===reply)bridge.onmessage=null;}catch{}
          resolve(value);
        };
        const reply=event=>done(root.WowEmployeePhone===bridge&&nativeTarget()===target&&typeof event?.data==='string'&&
          /^[0-9a-f]{64}$/.test(event.data)?event.data:'');
        try{timer=setTimeout(done,3000);bridge.onmessage=reply;bridge.postMessage('phone');}
        catch{done();}
      });
      pendingPhone=job.finally(()=>{pendingPhone=null;});
      return pendingPhone;
    }
    function requireManualLogin(value='1'){
      if(target)try{root.localStorage.setItem(manualOnly,value);}catch{}
    }
    // Read before automatic recovery removes expired or malformed continuations.
    function freshInstallation(teamOnly=false){
      try{
        const local=root.localStorage,tab=root.sessionStorage;
        if(!teamOnly&&local.getItem(manualOnly)!==null)return false;
        if([REMOTE_OWNER_KEY,OWNER_KEY,OLD_OWNER_KEY,'wf_local_account_session_v2'].some(key=>local.getItem(key)!==null)||
          [REMOTE_OWNER_KEY,OWNER_KEY,OLD_OWNER_KEY,'wf_owner_session_v1','wf.ownerActivation.handoff.v1'].some(key=>tab.getItem(key)!==null))return false;
        for(let i=0;i<local.length;i++){
          const key=local.key(i);
          if(key.startsWith('wf_wow_member_v1:')||!teamOnly&&(key.startsWith('wf_wow_employee_home_v1:')||key.startsWith(REMOTE_OWNER_KEY+':retired:')))return false;
        }
        return true;
      }catch{return false;}
    }
    const freshTarget=target&&ordinaryEntry&&!activation&&freshInstallation();
    const teamTarget=freshTarget||target&&ordinaryEntry&&!activation&&freshInstallation(true);
    const savedOwner=configured&&(explicitOwner||ordinaryEntry)?readOwner():null;
    let ownerReadPending=!!savedOwner?.unavailable&&(explicitOwner||root.WFAndroidEdition?.management===true);
    const automaticOwner=ordinaryEntry&&(!!savedOwner?.value||ownerReadPending);
    const memberHome='wf_wow_employee_home_v1:'+config.endpoint;
    let automaticMember=false;
    const entryQuery=new URLSearchParams(root.location?.search||'');
    const genericMember=!options.mode&&entryQuery.getAll('wf-cloud').length===1&&entryQuery.get('wf-cloud')==='employee';
    // A public sign-in QR can reuse the device's last company. Explicit workspace links always win.
    if(configured&&(ordinaryEntry||genericMember)&&!automaticOwner&&!entryQuery.has('workspace')){
      try{const last=root.localStorage?.getItem(memberHome);if(uuid(last)){workspaceHint=last;automaticMember=true;}}catch{}
    }
    // The Android launcher opens the ordinary site so verified owner and employee continuations still restore.
    // The chat launcher uses the same sign-in and continuation store on a fresh phone.
    const chatLaunch=ordinaryEntry&&configured&&root.location?.origin===config.productionOrigin&&
      ['/chat','/chat/','/chat/index.html'].includes(root.location?.pathname);
    const launchId=/^\/([a-z][a-z0-9-]{0,39})(?:\/index\.html|\/)?$/.exec(root.location?.pathname)?.[1];
    const businessLaunch=ordinaryEntry&&configured&&root.location?.origin===config.productionOrigin&&launchId&&
      (launchId==='showroom'||launchId==='accounting'||launchId===root.WFBusinessApp);
    const nativeLaunch=ordinaryEntry&&configured&&root.location?.pathname==='/'&&
      root.location.origin===config.productionOrigin&&/\bMarkRobotAndroid\/\d/.test(root.navigator?.userAgent||'');
    const mode=options.mode==='remote'||!options.mode&&(remoteRequest(root.location?.search)||automaticOwner||automaticMember||nativeLaunch||businessLaunch||chatLaunch)?'remote':'local';
    const ownerEntry=mode==='remote'&&(explicitOwner||automaticOwner);
    if(ownerEntry&&savedOwner?.value){remoteContinuation=savedOwner.value;remoteSource=savedOwner.source;}
    const keyForMember=workspace=>'wf_wow_member_v1:'+JSON.stringify([config.endpoint,workspace]);
    let memberKey=keyForMember(workspaceHint);
    let employeeEntry=mode==='remote'&&!ownerEntry&&uuid(workspaceHint);
    let memberTag=null,memberRecovery=null,resumedDevice=false,recoveryReceipt=null;
    const copyPolicy=root.WFAccountPolicy;
    const accountingOffline=root.WFBusinessApp==='accounting'&&!root.WFMarkChatApp&&!root.WFAndroidEdition?.management&&
      /^\/accounting(?:\/index\.html|\/)?$/.test(root.location?.pathname||'');
    const copies=mode==='remote'&&root.WFOfflineOwnerGrant?.remoteCopies&&root.WFModuleStore&&copyPolicy&&
      /^[A-Za-z0-9_-]{43}$/.test(config.offlineGrantPin||'')&&root.location?.origin?.startsWith('https://')?
      root.WFOfflineOwnerGrant.remoteCopies({store:root.WFModuleStore.create({now}),now,config:{endpoint:config.endpoint,
        origin:root.location.origin,pin:config.offlineGrantPin,permissionKeys:copyPolicy.permissionKeys,accountingOffline}}):null;
    let enrolledCopy=null,savedAccess=null,enrolling=null,nextEnrollment=0,savedTimer=null;
    function rememberedScope(){
      const row=ownerEntry?currentRemoteOwner():memberTag?readMember():null;
      if(!row||(!ownerEntry&&row.tag!==memberTag))return null;
      const continuationId=ownerEntry?row.continuationId:row.tag;
      if(!uuid(continuationId))return null;
      // A local hint only narrows acceptance. Access itself comes from the
      // device-bound, signed grant and must match the remembered scope exactly.
      return {workspace:workspaceHint,user:row.userId,role:ownerEntry?'owner':row.role,serverEpoch:row.cloudVersion,continuationId,
        bookAccess:ownerEntry?undefined:row.bookAccess};
    }
    function discardCopies(scope){
      if(savedTimer!==null)clearTimeout(savedTimer);
      savedTimer=null;savedAccess=null;enrolledCopy=null;enrolling=null;nextEnrollment=0;
      if(scope)copies?.retire(scope).catch(()=>{});
    }
    function lockSavedCopy(reason){
      // An expired offline authorization locks its data until renewed; it does not retire the same identity’s pending work.
      discardCopies(null);generation++;lastVerifiedAt=0;lastError=reason;connection='offline';emit();
    }
    // Only a positive server list can enable a partially scoped cold start.
    const scopeOf=s=>bundledApps.filter(id=>permits(s,id));
    const isolatedAccount=()=>['second','none'].includes(identity.currentAccount?.bookAccess);
    const copyBlocked=()=>{
      const a=identity.currentAccount;
      if(isolatedAccount())return a.bookAccess!=='second'||a.role!=='custom'||a.permissions.length!==0||
        identity.allowedApps?.length!==1||!permits(identity,'accounting');
      return !scopeOf(identity).length||(!identity.allowedApps&&scopeOf(identity).length!==bundledApps.length);
    };
    function guardCopy(expected,d,live){
      checkGeneration(expected);
      const latest=rememberedScope();
      if(!latest||latest.continuationId!==d.continuationId||latest.user!==d.user||latest.workspace!==d.workspace||
        latest.role!==d.role||latest.serverEpoch!==d.serverEpoch||latest.bookAccess!==d.bookAccess||!!session!==live||
        live&&(copyBlocked()||d.bookAccess!==identity.currentAccount?.bookAccess||d.scope!==JSON.stringify(scopeOf(identity))||identity.currentAccount?.id!==d.user||workspaceId!==d.workspace||identity.currentAccount?.sessionVersion!==d.serverEpoch))
        throw Object.assign(failure('SESSION_REVOKED',401),{local:true});
    }
    function armSavedExpiry(){
      clearTimeout(savedTimer);savedTimer=null;
      const end=savedAccess?.claims.exp;
      if(end==null)return;
      savedTimer=setTimeout(()=>{expire();if(savedAccess)armSavedExpiry();},Math.max(1,Math.min(2147483647,end*1000-now())));
      savedTimer?.unref?.();
    }
    async function restoreCopies(expected){
      const d=rememberedScope();if(!d||!copies)return;
      const guard=()=>guardCopy(expected,d,false);
      try{
        const result=await copies.read(d,guard);guard();
        if(!result){if(savedAccess)lockSavedCopy('ACCESS_DENIED');return;}
        savedAccess={...result,scope:d};lastVerifiedAt=result.claims.iat*1000;
        armSavedExpiry();emit();
      }catch(_){if(savedAccess&&expected===generation)lockSavedCopy('ACCESS_DENIED');}
    }
    async function recoveryFailed(error,expected){
      if(expected!==generation)return snapshot();
      if(!temporary(error))return invalidateSession(error.code);
      connection=error.code==='NETWORK'?'offline':'error';lastError=error.code;
      if(unavailable(error))await restoreCopies(expected);
      else if(error.code!=='SESSION_STORAGE_UNAVAILABLE')discardCopies(null);
      return emit();
    }
    function enrollCopies(){
      if(!copies||!session||copyBlocked()||enrolling||now()<nextEnrollment)return enrolling;
      const d=rememberedScope(),a=identity.currentAccount;
      if(!d||!a||a.role==='customer')return;
      d.scope=JSON.stringify(scopeOf(identity));
      // Legacy snapshots without a positive application list keep the timed policy.
      d.timedOnly=!identity.allowedApps?.includes('accounting');
      const expected=generation,guard=()=>guardCopy(expected,d,true);
      const task=copies.enroll(d,a,lastVerifiedAt,(payload,guard)=>request('offline.memberGrant',payload,{assertAuthorized:guard}),guard)
        .then(exp=>{guard();enrolledCopy={tag:d.continuationId,exp};nextEnrollment=Math.max(now()+60000,exp-(d.role==='owner'?4*3600000:5*60000));})
        .catch(error=>{
          if(expected!==generation)return;
          if(!error?.local&&[401,403].includes(error?.status))discardCopies(d);
          nextEnrollment=now()+60000;
        })
        .finally(()=>{if(enrolling===task)enrolling=null;});
      enrolling=task;return task;
    }
    function canRememberMember(){try{return employeeEntry&&!!root.localStorage&&!!root.crypto?.randomUUID;}catch{return false;}}
    const leaseExpired=(started,active)=>now()<started||now()<active||now()-started>=SESSION_MS||now()-active>=IDLE_MS;
    // null is a definite absence or retirement. An unreadable logout fence
    // must neither grant access nor be mistaken for a confirmed revocation.
    function readMember(required=false){
      try{
        const raw=root.localStorage.getItem(memberKey);if(!raw)return null;
        let row;try{row=JSON.parse(raw);}catch{return null;}
        if(uuid(row?.tag)&&root.localStorage.getItem(memberKey+':retired:'+row.tag))return null;
        if(row?.kind==='member'&&uuid(row.tag)&&uuid(row.userId)&&roles.has(row.role)&&
          Number.isSafeInteger(row.cloudVersion)&&row.cloudVersion>0&&tokenFits(row.refreshToken,4096)&&
          Number.isSafeInteger(row.started)&&row.started>=0&&row.started<=row.active&&Number.isSafeInteger(row.active))return row;
        root.localStorage.removeItem(memberKey);
      }catch{
        if(required)throw storageBusy();
        return undefined;
      }
      return null;
    }
    function clearMember(){
      const tag=memberTag;memberTag=null;retryMemberRead=false;pendingMemberWrite=null;
      if(!tag)return;
      try{
        const raw=root.localStorage.getItem(memberKey);
        if(raw&&JSON.parse(raw).tag===tag)root.localStorage.removeItem(memberKey);
      }
      catch{try{root.localStorage.setItem(memberKey+':retired:'+tag,'1');}catch{}}
    }
    function reconcileMember(){
      if(!memberTag)return;
      const saved=readMember();
      if(saved===undefined)return;
      const a=session?identity.currentAccount:savedAccess?.account;
      if(saved?.tag!==memberTag||a&&(saved.userId!==a.id||saved.role!==a.role||saved.cloudVersion!==a.sessionVersion)){
        invalidateSession('SESSION_REVOKED');return;
      }
      if(session)lastActiveAt=Math.max(lastActiveAt,saved.active);
    }
    function retirePreviousEntry(){
      try{
        const previous=root.localStorage?.getItem(memberHome);
        if(!uuid(previous)||employeeEntry&&previous===workspaceHint)return;
        const key='wf_wow_member_v1:'+JSON.stringify([config.endpoint,previous]);
        root.localStorage.removeItem(key);root.localStorage.removeItem(memberHome);
      }catch{}
    }
    function saveMemberLogin(){
      if(!session||!canRememberMember()||workspaceId!==workspaceHint)return;
      retirePreviousEntry();
      const account=identity.currentAccount,tag=root.crypto.randomUUID();
      try{
        root.localStorage.setItem(memberKey,JSON.stringify({kind:'member',tag,userId:account.id,role:account.role,cloudVersion:account.sessionVersion,bookAccess:account.bookAccess,
          refreshToken:session.refresh_token,started:signedAt,active:lastActiveAt}));
        memberTag=tag;root.localStorage.setItem(memberHome,workspaceHint);
      }catch{}
    }
    // Only real acknowledged activity moves the idle clock; reopening never issues session.touch.
    function saveMemberActivity(){
      if(!memberTag)return;
      try{const row=readMember();if(row?.tag===memberTag&&row.active<lastActiveAt)root.localStorage.setItem(memberKey,JSON.stringify({...row,active:lastActiveAt}));}catch{}
    }
    function retryMemberPersistence(){
      const pending=pendingMemberWrite;
      if(!pending)return;
      if(pending.generation!==generation||pending.row.tag!==memberTag){pendingMemberWrite=null;return;}
      const current=readMember(true);
      if(!current||current.tag!==memberTag||current.userId!==pending.row.userId||
        current.cloudVersion!==pending.row.cloudVersion||current.role!==pending.row.role||
        current.refreshToken!==pending.before){
        pendingMemberWrite=null;
        return;
      }
      // Save only the encrypted result of the completed rotation. Never undo a
      // newer activity time, changed entitlement or a different tab's logout.
      const value={...current,refreshToken:pending.row.refreshToken,
        started:Math.max(current.started,pending.row.started),active:Math.max(current.active,pending.row.active)};
      try{root.localStorage.setItem(memberKey,JSON.stringify(value));}
      catch{throw storageBusy();}
      pendingMemberWrite=null;
    }
    async function rotateMember(expected,renewLease=false){
      const run=async()=>{
        checkGeneration(expected);
        retryMemberPersistence();
        let row=readMember(true);if(!memberTag||row?.tag!==memberTag)throw failure('AUTH_REQUIRED',401);
        checkUpgradeSpace(row.refreshToken);
        let result;
        try{result=await transport('auth.refresh',{refreshToken:row.refreshToken});}
        catch(error){
          checkGeneration(expected);const newer=readMember();
          if(!terminalAuth(error)||newer?.tag!==row.tag||newer.refreshToken===row.refreshToken)throw error;
          row=newer;result=await transport('auth.refresh',{refreshToken:row.refreshToken});
        }
        checkGeneration(expected);
        const latest=readMember(true),account=safeIdentity(result.identity).currentAccount,next=result.session;
        if(!latest||latest.tag!==row.tag||result.workspaceId!==workspaceHint||account.id!==row.userId||account.role!==row.role||
          account.sessionVersion!==row.cloudVersion)
          throw failure('SESSION_REVOKED',401);
        // Validate the whole response before replacing the last usable credential.
        if(!tokenFits(next?.refresh_token,4096)||typeof next.access_token!=='string'||!next.access_token||!Number.isFinite(next.expires_at))
          throw failure('INVALID_RESPONSE',502);
        // A live provider renewal may start a fresh authorization window. Local timestamps
        // only schedule that verification and cannot prolong a signed offline grant.
        const renewed=renewLease||leaseExpired(latest.started,latest.active);
        const active=renewed?now():Math.max(latest.active,session?lastActiveAt:0);
        const saved={...latest,started:renewed?active:latest.started,active,bookAccess:account.bookAccess,
          refreshToken:latest.refreshToken===row.refreshToken?next.refresh_token:latest.refreshToken};
        try{root.localStorage.setItem(memberKey,JSON.stringify(saved));}
        catch{
          // Storage can still fill while the provider rotates the credential.
          // Keep only a live verified session and retry the local write on resume.
          if(!protectedToken(saved.refreshToken))throw storageBusy();
          pendingMemberWrite={generation:expected,before:latest.refreshToken,row:saved};
        }
        const pending=pendingActivity;
        const value=adopt({...result,session:{...next,refresh_token:saved.refreshToken}},expected,{authentication:true,memberClock:saved});
        pendingActivity=pending;return value;
      };
      return rotationTurn(memberKey,run,expected);
    }
    function recoverMember(){
      if(memberRecovery||session)return memberRecovery||Promise.resolve(snapshot());
      if(!canRememberMember())return Promise.resolve(snapshot());
      const row=readMember();retryMemberRead=row===undefined;
      if(retryMemberRead)return recoveryFailed(storageBusy(),generation);
      if(!row)return Promise.resolve(snapshot());
      memberTag=row.tag;
      const expected=generation;
      const verify=async()=>{
        if(root.navigator?.onLine===false)throw failure('NETWORK');
        await rotateMember(expected);
      };
      const task=verify().then(()=>{checkGeneration(expected);resumedDevice=true;return emit();}).catch(error=>recoveryFailed(error,expected)).finally(()=>{if(memberRecovery===task)memberRecovery=null;});
      memberRecovery=task;return task;
    }
    const empty=()=>freeze({configured:true,revision:0,currentAccount:null,accounts:[],audit:[]});
    let identity=empty(),session=null,workspaceId='',link=null,generation=0,connection=configured?'idle':'unconfigured',lastError='',refreshing=null;
    let signedAt=0,lastActiveAt=0,pendingActivity=false,lastVerifiedAt=0,storeUsable=true,linkedRecovering=null;
    const listeners=new Set();
    const localSnapshot=options.getLocalSnapshot||(()=>root.WFAccountAccess?.service?.getSnapshot?.());
    let localChecked=typeof options.getLocalSnapshot==='function',localScope=null,localAvailable;
    const localReady=new Promise(resolve=>{localAvailable=resolve;if(localChecked||mode==='remote')resolve();});
    function principal(){
      let state;try{state=localSnapshot();}catch(_){return null;}
      if(state?.configured===false)return {key:'local-unconfigured',ownerId:null,version:0};
      const a=state?.currentAccount;
      if(state?.configured!==true||a?.role!=='owner'||a.status!=='active'||typeof a.id!=='string'||!a.id||
        !Number.isSafeInteger(a.sessionVersion)||a.sessionVersion<1||a.expiresAt&&!(Date.parse(a.expiresAt)>now()))return null;
      return {key:JSON.stringify([a.id,a.sessionVersion]),ownerId:a.id,version:a.sessionVersion};
    }
    function retireOwner(previous){
      if(!previous?.ownerId)return;
      try{
        const slot='wf_offline_owner_retirement_v1:'+JSON.stringify([config.endpoint,previous.ownerId,previous.version]);
        // A missing marker also locks previously issued grants if a replacement write hits a quota.
        root.localStorage?.removeItem(slot);root.localStorage?.setItem(slot,root.crypto.randomUUID());
      }catch(_){}
      try{if(root.dispatchEvent&&root.CustomEvent)root.dispatchEvent(new root.CustomEvent('wf-cloud-local-owner-retired',{
        detail:{endpoint:config.endpoint,localOwner:previous.ownerId,localEpoch:previous.version}}));}catch(_){}
    }
    function dropLocal(previous){
      retireOwner(previous);link=null;workspaceId='';refreshing=null;return invalidateSession('LOCAL_OWNER_CHANGED');
    }
    function reconcileLocal(){
      if(mode!=='local'||!localChecked)return;
      const next=principal(),previous=localScope;localScope=next;
      if(previous&&previous.key!==next?.key)dropLocal(previous);
      else if(session&&store.current){try{if(!store.current()){link=null;invalidateSession('SESSION_REVOKED');}}catch{} }
    }
    function localIdentityChanged(){
      if(mode!=='local')return;
      const initial=!localChecked;
      localChecked=true;reconcileLocal();localAvailable();
      if(initial&&!localScope)clearStored();
    }
    function lockLocalAccess(){
      if(mode!=='local')return;
      const previous=localScope;localScope=null;localChecked=false;localAvailable();
      dropLocal(previous);
    }
    if(localChecked&&mode==='local')localScope=principal();
    function clearStored(){try{store.clear();}catch(_){storeUsable=false;}}
    function readLinkedOwner(){
      if(mode!=='local'||!configured||!storeUsable)return null;
      reconcileLocal();
      if(!localChecked||!localScope?.ownerId){clearStored();return null;}
      let saved;try{saved=store.read();}catch(_){storeUsable=false;clearStored();return null;}
      if(!saved)return null;
      if(saved.version!==2||saved.mode!=='local'||saved.endpoint!==config.endpoint||saved.localOwnerId!==localScope.ownerId||
        saved.localVersion!==localScope.version||!Number.isSafeInteger(saved.cloudVersion)||saved.cloudVersion<1||typeof saved.userId!=='string'||!saved.userId||
        typeof saved.refreshToken!=='string'||!saved.refreshToken||typeof saved.workspaceId!=='string'||!saved.workspaceId){clearStored();return null;}
      return saved;
    }
    function clearRemoteStored(all=false){
      pendingOwnerWrite=null;ownerReadPending=false;
      const previous=remoteContinuation;remoteContinuation=null;remoteSource=null;recovering=null;
      for(const kind of ['local','session']){
       let retiring=previous;
       try{
        if(!all&&!previous)continue;
        const storage=remoteStorage(kind);let raw;
        try{raw=storage?.getItem(REMOTE_OWNER_KEY);}catch(error){if(!all)throw error;}
        // A stale tab may end its own session, never erase a newer explicit sign-in.
        // Retire matching copies in both stores: a failed promotion cleanup may
        // have left a tab fallback beside the durable copy, including offline.
        if(raw){let current;try{current=JSON.parse(raw);}catch(_){}
          if(!all){const sameContinuation=previous.continuationId?(current?.continuationId===previous.continuationId||current?.version===1&&!current.continuationId):
              !current?.continuationId&&current?.refreshToken===previous.refreshToken;
            if(current?.mode!=='owner'||current.userId!==previous.userId||current.workspaceId!==previous.workspaceId||current.endpoint!==previous.endpoint||
              current.cloudVersion!==previous.cloudVersion||!sameContinuation)continue;}
          retiring=current||previous;
        }
        storage?.removeItem(REMOTE_OWNER_KEY);
       }catch(_){
        retireRemoteOwner(previous);if(retiring!==previous)retireRemoteOwner(retiring);
        if(kind==='local')durableUsable=false;else remoteStoreUsable=false;
       }
      }
    }
    function currentRemoteOwner(){
      if(!remoteContinuation||!remoteSource)return null;
      let raw,value,retired;
      try{raw=remoteStorage(remoteSource).getItem(REMOTE_OWNER_KEY);retired=ownerIsRetired(remoteContinuation,remoteSource);}
      catch(_){
        // Storage loss may keep an already verified session in memory. It must
        // never restore a not-yet-verified owner whose logout fence is unreadable.
        // Keep the original fence so a later successful read still sees logout.
        if(session)return null;
        throw storageBusy();
      }
      try{value=raw?JSON.parse(raw):null;}catch(_){throw failure('AUTH_REQUIRED',401);}
      if(retired||!ownerEnvelope(value,remoteSource==='session')||value.userId!==remoteContinuation.userId||value.cloudVersion!==remoteContinuation.cloudVersion||
        (remoteContinuation.continuationId?value.continuationId!==remoteContinuation.continuationId:value.refreshToken!==remoteContinuation.refreshToken))throw failure('AUTH_REQUIRED',401);
      return value;
    }
    function reconcileRemote(){
      if(ownerEntry&&remoteContinuation)try{currentRemoteOwner();}
      catch(error){if(error.code!=='SESSION_STORAGE_UNAVAILABLE')invalidateSession(error.code);}
    }
    function snapshot(){
      expire();
      const saved=session?null:savedAccess,account=identity.currentAccount||saved?.account;
      const view=saved?{configured:true,revision:0,currentAccount:account,accounts:[account],audit:[],allowedApps:saved.claims.v===3?['accounting']:saved.claims.allowedApps||bundledApps}:identity;
      // Recheck the session on every read. The normalized online identity is
      // detached and deeply frozen on adoption, so permission checks need not
      // clone the entire directory and audit trail. Offline grants stay private.
      return freeze({...(saved?copy(view):view),configured:true,mode,authenticated:!!(session&&account),resumedDevice:!!saved||!!(session&&resumedDevice),
        workspaceId:saved?.claims.workspace||workspaceId||link?.workspaceId||workspaceHint||null,userId:account?.id||link?.userId||null,
        sessionVersion:account?.sessionVersion||null,authGeneration:saved?'saved-'+generation+'-'+saved.seal:generation,...(saved?{offlineVerified:true,offlineAccounting:saved.claims.v===3,offlineExpiresAt:saved.claims.exp===null?null:saved.claims.exp*1000,grantSeal:saved.seal}:{}),role:account?.role||null,status:account?.status||'signed-out',
        connection:saved?'offline':connection,lastError,lastVerifiedAt,linkedOwner:mode==='local'&&!!link});
    }
    function emit(){const state=snapshot();for(const listener of listeners){try{listener(state);}catch(_){}}
      try{if(root.dispatchEvent&&root.CustomEvent)root.dispatchEvent(new root.CustomEvent('wf-cloud-session-change',{detail:state}));}catch(_){}return state;}
    function invalidateSession(reason='AUTH_REQUIRED'){
      requireManualLogin();
      let prior=savedAccess?.scope;
      if(!prior)try{prior=rememberedScope();}catch{}
      discardCopies(prior);clearMember();resumedDevice=false;recoveryReceipt=null;generation++;refreshing=null;linkedRecovering=null;session=null;identity=empty();pendingActivity=false;lastVerifiedAt=0;lastError=String(reason);connection=configured?'signed-out':'unconfigured';clearStored();if(mode==='remote')clearRemoteStored();return emit();
    }
    function expire(){reconcileLocal();reconcileRemote();reconcileMember();
      if(savedAccess){
        const t=now();
        if(savedAccess.claims.exp!==null&&t>=savedAccess.claims.exp*1000||t<savedAccess.lastSeen-1000){
          lockSavedCopy('OFFLINE_GRANT_EXPIRED');return;
        }
        savedAccess.lastSeen=Math.max(t,savedAccess.lastSeen);
      }
      if(session&&identity.currentAccount?.expiresAt&&Date.parse(identity.currentAccount.expiresAt)<=now()){invalidateSession('ACCOUNT_UNAVAILABLE');return;}
      if(session&&identity.currentAccount?.role!=='owner'&&leaseExpired(signedAt,lastActiveAt)){
        if(!memberTag){invalidateSession('SESSION_EXPIRED');return;}
        generation++;session=null;identity=empty();refreshing=null;lastVerifiedAt=0;connection='checking';
        const expected=generation;Promise.resolve().then(()=>{if(expected===generation&&!session&&memberTag)return recoverMember();}).catch(()=>{});
      }}
    function checkGeneration(expected){reconcileLocal();reconcileRemote();reconcileMember();if(expected!==generation||mode==='local'&&(!localChecked||!localScope))throw failure('AUTH_REQUIRED',401);}
    function safeIdentity(value){
      const account=value?.currentAccount;
      if(account&&account.status!==undefined&&account.status!=='active')throw failure('ACCOUNT_UNAVAILABLE',403);
      if(!value||!account||typeof account.id!=='string'||!account.id||!roles.has(account.role)||account.status!=='active'||
        !Array.isArray(account.permissions)||!account.permissions.every(key=>typeof key==='string')||
        !Number.isSafeInteger(account.sessionVersion)||account.sessionVersion<1||!Array.isArray(value.accounts)||!Array.isArray(value.audit))throw failure('INVALID_RESPONSE',502);
      if(account.bookAccess!==undefined&&!['first','second','both','none'].includes(account.bookAccess))throw failure('SESSION_REVOKED',401);
      if(account.expiresAt!=null&&(!Number.isFinite(Date.parse(account.expiresAt))||Date.parse(account.expiresAt)<=now()))throw failure('ACCOUNT_UNAVAILABLE',403);
      for(const key of ['restrictedApps','allowedApps']){
        const list=value[key];
        if(list===undefined?identity[key]!==undefined:!Array.isArray(list)||!list.every(validApp))throw failure('SESSION_REVOKED',401);
      }
      const result=copy(value);result.configured=true;
      if(result.currentAccount.bookAccess==='first')delete result.currentAccount.bookAccess;
      delete result.currentAccount.offlineApps;
      const apps=scopeOf(result);
      if(result.allowedApps&&apps.length&&apps.length<bundledApps.length)result.currentAccount.offlineApps=apps;
      if(account.role!=='owner'){
        result.accounts=result.accounts.filter(row=>row.id===account.id);
        result.audit=result.audit.filter(row=>row.actorId===account.id||(!row.targetType||row.targetType==='account')&&row.targetId===account.id);
      }
      return result;
    }
    function rememberOwner(){
      // Employee entry never inherits or creates an owner continuation.
      if(mode!=='local'){
        if(!ownerEntry)return;
        if(!session||identity.currentAccount?.role!=='owner'){clearRemoteStored();return;}
        const latest=currentRemoteOwner();
        if(remoteContinuation&&!latest)return;
        // Without Web Locks, another tab can finish a rotation first. Keep its
        // newer shared credential instead of overwriting it with our late reply.
        if(latest&&latest.refreshToken!==remoteContinuation.refreshToken){pendingOwnerWrite=null;remoteContinuation=latest;session.refresh_token=latest.refreshToken;return;}
        let value;
        try{value={version:2,mode:'owner',endpoint:config.endpoint,workspaceId,userId:identity.currentAccount.id,
          cloudVersion:identity.currentAccount.sessionVersion,refreshToken:session.refresh_token,
          continuationId:remoteContinuation?.continuationId||root.crypto.randomUUID(),verifiedAt:lastVerifiedAt,expiresAt:lastVerifiedAt+OWNER_RETENTION_MS};}
        catch(_){return;}
        for(const source of ['local','session'])try{
          // An existing durable owner must keep its shared logout fence even
          // when a refresh cannot persist. First-time owners may use tab storage.
          if(source==='session'&&remoteSource==='local'&&remoteContinuation)return;
          if(source==='local'?!durableUsable:!remoteStoreUsable)continue;
          const storage=remoteStorage(source);if(!storage)throw Error('OWNER_STORAGE');
          storage.setItem(REMOTE_OWNER_KEY,JSON.stringify(value));
          pendingOwnerWrite=null;remoteContinuation=value;remoteSource=source;
          if(source==='local')try{root.sessionStorage?.removeItem(REMOTE_OWNER_KEY);}catch(_){}
          return;
        }catch(_){
          if(remoteSource===source&&remoteContinuation&&protectedToken(value.refreshToken)){
            pendingOwnerWrite={generation,source};return;
          }
          if(source==='local')durableUsable=false;else remoteStoreUsable=false;
        }
        // A failed write cannot detach a previously verified logout fence.
        // First-time owners without any usable store remain memory-only.
        return;
      }
      if(!localChecked||!localScope?.ownerId||!storeUsable||!session||identity.currentAccount?.role!=='owner'){clearStored();return;}
      try{const persisted=store.write({version:2,mode:'local',endpoint:config.endpoint,workspaceId,userId:identity.currentAccount.id,
        cloudVersion:identity.currentAccount.sessionVersion,localOwnerId:localScope.ownerId,localVersion:localScope.version,refreshToken:session.refresh_token});if(typeof persisted==='string')session.refresh_token=persisted;}
      catch(_){clearStored();storeUsable=false;}
    }
    function adopt(result,expected,{authentication=false,allowEpochChange=false,restoreOwner=false,memberClock=null}={}){
      checkGeneration(expected);
      const next=safeIdentity(result.identity);
      if(typeof result.workspaceId!=='string'||!result.workspaceId)throw failure('INVALID_RESPONSE',502);
      if(ownerEntry&&(!uuid(config.workspaceId)||result.workspaceId!==config.workspaceId||result.workspaceId!==workspaceHint||next.currentAccount.role!=='owner'))throw failure('AUTH_REQUIRED',401);
      if(restoreOwner&&((restoreOwner.mode==='owner'?!ownerEntry:mode!=='local')||next.currentAccount.role!=='owner'||next.currentAccount.id!==restoreOwner.userId||
        next.currentAccount.sessionVersion!==restoreOwner.cloudVersion||result.workspaceId!==restoreOwner.workspaceId))throw failure('AUTH_REQUIRED',401);
      if(mode==='local'&&next.currentAccount.role!=='owner')throw failure('REMOTE_MODE_REQUIRED',403);
      const previous=identity.currentAccount;
      if(previous&&(workspaceId!==result.workspaceId||previous.id!==next.currentAccount.id||previous.role!==next.currentAccount.role||
        (allowEpochChange?next.currentAccount.sessionVersion<previous.sessionVersion:next.currentAccount.sessionVersion!==previous.sessionVersion)))
        throw failure('SESSION_REVOKED',401);
      // The company control revision covers account and application changes.
      // A delayed refresh may rotate a token but cannot restore older grants.
      if(previous&&Number.isSafeInteger(identity.revision)&&!Number.isSafeInteger(next.revision))throw failure('SESSION_REVOKED',401);
      const stale=previous&&next.revision<identity.revision;
      if(authentication){
        const value=result.session;
        if(!value||typeof value.access_token!=='string'||!value.access_token||typeof value.refresh_token!=='string'||!value.refresh_token||!Number.isFinite(value.expires_at))throw failure('INVALID_RESPONSE',502);
        session={access_token:value.access_token,refresh_token:value.refresh_token,expires_at:value.expires_at};
        signedAt=memberClock?.started??now();lastActiveAt=memberClock?.active??signedAt;pendingActivity=false;
      }
      const changedBooks=!stale&&next.currentAccount.bookAccess!==(savedAccess?.account||previous)?.bookAccess;
      const changedScope=changedBooks||!stale&&JSON.stringify(scopeOf(next))!==JSON.stringify(scopeOf(savedAccess?.claims||identity));
      if(savedAccess||changedScope)discardCopies(null);
      if(!stale){identity=freeze(next);lastVerifiedAt=now();}
      // Hiding a company may change "both" to first-only without rotating the
      // session. Reject the prior signed scope before attempting to renew it.
      if(changedBooks&&memberTag){
        const row=readMember(),account=next.currentAccount;
        if(row?.tag===memberTag&&row.userId===account.id&&row.bookAccess!==account.bookAccess){
          try{root.localStorage.setItem(memberKey,JSON.stringify({...row,bookAccess:account.bookAccess}));}
          catch{discardCopies(rememberedScope());}
        }
      }
      workspaceId=result.workspaceId;connection='online';lastError='';
      if(mode==='local'&&next.currentAccount.role==='owner')link={workspaceId,userId:next.currentAccount.id};
      rememberOwner();
      if(copies&&copyBlocked())discardCopies(rememberedScope());
      return emit();
    }
    function terminalAuth(error){return error?.status===401||['DEVICE_ALREADY_BOUND','DEVICE_BLOCKED','AUTH_REQUIRED','SESSION_REVOKED','SESSION_EXPIRED','ACCOUNT_UNAVAILABLE','ACCOUNT_REVOKED','ACCOUNT_SUSPENDED','ACCOUNT_DELETED'].includes(error?.code);}
    function temporary(error){return error?.status!==403&&!terminalAuth(error)&&(error?.code==='NETWORK'||[408,425,429].includes(error?.status)||error?.status>=500);}
    function unavailable(error){return ['NETWORK','SERVICE_UNAVAILABLE','RATE_LIMITED'].includes(error.code)||
      error.code==='CLOUD_ERROR'&&([408,425,429].includes(error.status)||error.status>=500);}
    const requestCancelled=()=>Object.assign(Error('REQUEST_CANCELLED'),{code:'REQUEST_CANCELLED',local:true});
    async function transport(action,payload={},token,{quiet=false,signal,checkPairing}={}){
      if(!configured||typeof fetcher!=='function')throw failure('CLOUD_UNCONFIGURED');
      const sentGeneration=generation;
      if(root.navigator?.onLine===false){
        if(!quiet&&connection!=='offline'){connection='offline';lastError='NETWORK';emit();}
        throw failure('NETWORK');
      }
      const installation=options.installation||root.WFInstallation;
      let protection;
      const sealed=action==='auth.refresh'&&protectedToken(payload.refreshToken);
      const issuesSession=['auth.signIn','auth.enrollOwner','auth.refresh','auth.activateOwner','auth.devicePair','team.redeem'].includes(action);
      if(!installation&&(sealed||issuesSession&&instance===nativeClient&&root.isSecureContext))throw storageBusy();
      if(checkPairing&&!installation)throw failure('DEVICE_PROOF_REQUIRED',403);
      if(issuesSession&&installation){
        const shared=target&&!payload.founderOnly&&['auth.signIn','auth.refresh','team.redeem'].includes(action);
        const needsPhone=shared&&action==='team.redeem'&&typeof root.WowEmployeePhone?.postMessage==='function';
        let proof,employeePhone;
        try{[proof,employeePhone]=await Promise.all([installation.proof(),shared?readEmployeePhone():'']);}
        catch{throw storageBusy();}
        // Local IndexedDB can be temporarily blocked on cold start or upgrade.
        // A missing local proof is not an explicit rejection from the server.
        if(!proof&&action==='auth.refresh')throw storageBusy();
        // Do not spend a one-time grant when the upgraded native phone store is busy.
        if(needsPhone&&(!employeePhone||employeePhone===proof))throw failure('DEVICE_PROOF_REQUIRED',503);
        if(employeePhone&&employeePhone!==proof)payload={...payload,employeePhone};
        if(checkPairing){
          if(typeof proof!=='string'||!/^[a-f0-9]{64}$/.test(proof))throw failure('DEVICE_PROOF_REQUIRED',403);
          checkPairing();
        }
        if(!proof)throw failure('DEVICE_PROOF_REQUIRED',403);
        if(sealed||instance===nativeClient&&root.isSecureContext){
          try{if(!root.crypto?.subtle||!root.indexedDB)throw storageBusy();}catch{throw storageBusy();}
          deviceProtection??=credentialProtection();
          protection=await deviceProtection.prepare(proof,config.endpoint,sealed);
          if(sealed)payload={...payload,refreshToken:await protection.reveal(payload.refreshToken)};
        }
        checkGeneration(sentGeneration);payload={...payload,installationProof:proof};
      }
      const headers={'Content-Type':'application/json',apikey:config.publishableKey};if(token)headers.Authorization='Bearer '+token;
      if(action==='team.issue'||action==='team.redeem'){
        const surface=teamSurface(action,payload);
        if(!surface)throw Object.assign(failure(action==='team.issue'?'MANAGEMENT_APP_REQUIRED':'ACCESS_DENIED',403),{local:true});
        headers['X-Wow-Team-App']=surface;
      }
      if(signal?.aborted)throw requestCancelled();
      const controller=typeof root.AbortController==='function'?new root.AbortController():null;
      const abort=()=>controller?.abort(signal.reason);
      signal?.addEventListener('abort',abort,{once:true});

      const status=action==='workerRewards.guide'||/^chat\.status\.(list|media|post|view|viewers|delete|feedback|settings|configure|restrict)$/.test(action);
      const publishing=action==='chat.status.post';
      const timeout=controller?setTimeout(()=>controller.abort(),action==='chat.parts.put'?150000:publishing?90000:action==='guide.owner'&&payload.voice?24000:15000):null;
      let response,body;
      try{
        const subscriptions=['subscription.apply','subscription.reply','subscription.request','subscription.status','subscription.members.list','subscription.members.set','subscription.orderMail.get','subscription.orderMail.set'].includes(action);
        const recovery=action==='app.accounting.catchup'||action==='app.showroom.catchup';
        const team=action==='team.issue'||action==='team.redeem';
        const robot=action==='guide.owner';
        const endpoint=robot?config.endpoint.replace(/\/wow-cloud\/?$/,'/mark-admin-guide'):team?config.endpoint.replace(/\/wow-cloud\/?$/,'/wow-team-entry'):status?config.endpoint.replace(/\/wow-cloud\/?$/,'/wow-chat-status'):recovery?config.endpoint.replace(/\/wow-cloud\/?$/,'/wow-business-catchup'):subscriptions?config.endpoint.replace(/\/wow-cloud\/?$/,'/mark-subscriptions'):config.endpoint;
        if((team||robot||action==='workerRewards.guide')&&endpoint===config.endpoint)throw failure('CLOUD_UNCONFIGURED');
        let content;
        if(publishing){
          delete headers['Content-Type'];
          content=new FormData();
          for(const k of ['requestId','caption','category'])content.append(k,payload[k]||'');
          content.append('file',payload.file,'status');
        }else content=JSON.stringify({...payload,action});
        response=await fetcher(endpoint,{...(robot||status||subscriptions||recovery||team||action.startsWith('recovery.')||action.startsWith('auth.recovery')||action==='accounts.purgeEmployee'||action==='auth.devicePair'||action==='device.issuePairing'?{redirect:'error'}:{}),method:'POST',headers,body:content,signal:controller?.signal,credentials:'omit',cache:'no-store'});
        try{body=await response.json();}catch(error){
          if(action==='auth.refresh'&&(response.status===401||response.status===403)){
            // A non-protocol gateway response cannot confirm that the device session was revoked.
            throw failure('SERVICE_UNAVAILABLE',503);
          }
          if(response.status===401||response.status===403)throw failure(response.status===401?'AUTH_REQUIRED':'ACCESS_DENIED',response.status);
          if(error?.name!=='SyntaxError'||controller?.signal.aborted)throw error;
          // Proxies may send an HTML outage page before a refresh reaches the identity service.
          if(!response.ok&&([408,425,429].includes(response.status)||response.status>=500&&response.status<600))
            body={ok:false,error:{code:response.status===429?'RATE_LIMITED':'SERVICE_UNAVAILABLE'}};
          else if(!response.ok||action==='auth.refresh')throw failure('INVALID_RESPONSE',response.ok?502:response.status);
          else throw error;
        }
      }catch(error){
        if(signal?.aborted)throw requestCancelled();
        if(['INVALID_RESPONSE','SERVICE_UNAVAILABLE'].includes(error?.code)||error?.status===401||error?.status===403)throw error;
        if(!quiet&&sentGeneration===generation){connection='offline';lastError='NETWORK';emit();}
        throw failure('NETWORK');
      }finally{if(timeout)clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
      if(!response.ok||body?.ok!==true){
        const error=failure(body?.error?.code||'CLOUD_ERROR',response.status||500,body?.error);
        if(!quiet&&sentGeneration===generation&&temporary(error)){connection='error';lastError=error.code;emit();}
        throw error;
      }
      // Upgrade legacy plaintext only after verified rotation. Keep the envelope
      // opaque in all existing persistence paths, including concurrent refreshes.
      if(protection&&body.session?.refresh_token){
        const raw=body.session.refresh_token;
        if(typeof raw!=='string'||raw.length>(ownerEntry||mode==='local'?8192:4096))throw failure('INVALID_RESPONSE',502);
        body.session.refresh_token=await protection.protect(raw);
      }
      if(!quiet&&sentGeneration===generation){connection='online';lastError='';}return body;
    }
    async function discardReturnedSession(result){
      const token=result?.session?.access_token;
      if(typeof token==='string'&&token)try{await transport('auth.signOut',{},token,{quiet:true});}catch(_){}
    }
    async function refreshToken(token,expected,restoreOwner=false){
      const result=await transport('auth.refresh',{refreshToken:token});
      try{
        checkGeneration(expected);
        if(restoreOwner?.mode==='local'){
          // A retry must not recreate a credential removed or replaced while
          // the server was verifying it. The binding hint alone grants nothing.
          const current=readLinkedOwner();
          const sameBinding=!!restoreOwner.continuationId&&current?.continuationId===restoreOwner.continuationId;
          if(!current||(!sameBinding&&current.refreshToken!==restoreOwner.refreshToken)||current.userId!==restoreOwner.userId||
            current.workspaceId!==restoreOwner.workspaceId||current.cloudVersion!==restoreOwner.cloudVersion)throw failure('AUTH_REQUIRED',401);
          if(sameBinding&&current.refreshToken!==token&&result.session)result.session.refresh_token=current.refreshToken;
        }
        const previous=identity.currentAccount,next=result.identity?.currentAccount;
        if(previous&&(previous.id!==next?.id||previous.role!==next?.role||previous.sessionVersion!==next?.sessionVersion))throw failure('SESSION_REVOKED',401);
        const oldSignedAt=signedAt,oldActiveAt=lastActiveAt,oldPending=pendingActivity;
        // Refreshing a token is not employee activity and does not reset its lifetime.
        const value=adopt(result,expected,{authentication:true,restoreOwner});
        if(!restoreOwner){signedAt=oldSignedAt;lastActiveAt=oldActiveAt;pendingActivity=oldPending;}
        return value;
      }
      catch(error){if(restoreOwner?.mode==='owner'||restoreOwner?.mode==='local')await discardReturnedSession(result);throw error;}
    }
    function ownerRefresh(expected,restore=false){
      const run=async()=>{
        checkGeneration(expected);
        let saved=currentRemoteOwner();
        if(restore&&!saved)throw failure('AUTH_REQUIRED',401);
        // A failed durable write can leave the shared logout fence behind the
        // newer verified token in memory. A changed shared token still wins.
        const sharedAdvanced=saved&&saved.refreshToken!==remoteContinuation?.refreshToken;
        const token=restore||sharedAdvanced?saved?.refreshToken:session?.refresh_token||saved?.refreshToken;
        if(saved)remoteContinuation=saved;
        if(saved&&token)checkUpgradeSpace(token,remoteSource);
        try{return await refreshToken(token,expected,restore?saved:false);}
        catch(error){
          // Providers rotate refresh tokens. A concurrent tab without Web Locks
          // may already have persisted the current token; retry that token once.
          checkGeneration(expected);const newer=currentRemoteOwner();
          if(!terminalAuth(error)||!newer||newer.refreshToken===token||newer.refreshToken===saved?.refreshToken)throw error;
          remoteContinuation=newer;return refreshToken(newer.refreshToken,expected,restore?newer:false);
        }
      };
      const locks=root.navigator?.locks;
      return remoteSource==='local'&&typeof locks?.request==='function'?
        locks.request('wf-owner-refresh:'+config.endpoint+':'+config.workspaceId,{mode:'exclusive'},run):run();
    }
    function recoverOwner(){
      if(recovering)return recovering;
      if(ownerReadPending){
        const saved=readOwner();
        if(saved?.unavailable)return recoveryFailed(storageBusy(),generation);
        ownerReadPending=false;
        if(saved){remoteContinuation=saved.value;remoteSource=saved.source;}
      }
      if(!ownerEntry||session||!remoteContinuation)return Promise.resolve(snapshot());
      const expected=generation;if(!savedAccess){connection='checking';emit();}
      const verify=root.navigator?.onLine===false?Promise.reject(failure('NETWORK')):ownerRefresh(expected,true);
      const task=verify.catch(error=>recoveryFailed(error,expected)).finally(()=>{if(recovering===task)recovering=null;});
      recovering=task;return task;
    }
    function linkedRefresh(expected){
      const run=async()=>{
        checkGeneration(expected);
        const row=readLinkedOwner();if(!row)throw failure('AUTH_REQUIRED',401);
        if(row.continuationId)checkUpgradeSpace(row.refreshToken);
        try{return await refreshToken(row.refreshToken,expected,row);}
        catch(error){
          checkGeneration(expected);const newer=readLinkedOwner();
          if(!terminalAuth(error)||!newer||!row.continuationId||newer.continuationId!==row.continuationId||newer.refreshToken===row.refreshToken)throw error;
          return refreshToken(newer.refreshToken,expected,newer);
        }
      };
      const key=store.key?.();return key?rotationTurn(key,run,expected):run();
    }
    function recoverLinkedOwner(){
      if(linkedRecovering)return linkedRecovering;
      if(mode!=='local'||session)return Promise.resolve(snapshot());
      const saved=readLinkedOwner();if(!saved)return Promise.resolve(snapshot());
      const expected=generation;
      if(root.navigator?.onLine===false){
        link={workspaceId:saved.workspaceId,userId:saved.userId};connection='offline';lastError='NETWORK';return Promise.resolve(emit());
      }
      connection='checking';emit();
      const task=linkedRefresh(expected).catch(error=>{
        if(expected===generation){
          if(temporary(error)){
            // Keep only a remembered binding until live identity verification
            // succeeds; no cached account is installed during an outage.
            link={workspaceId:saved.workspaceId,userId:saved.userId};
            connection=error.code==='NETWORK'?'offline':'error';lastError=error.code||'CLOUD_ERROR';emit();
          }else invalidateSession(error.code);
        }
        return snapshot();
      }).finally(()=>{if(linkedRecovering===task)linkedRecovering=null;});
      linkedRecovering=task;return task;
    }
    function refreshLive(expected,renewLease=false){
      if(refreshing)return refreshing;
      const rotation=ownerEntry?ownerRefresh(expected):memberTag?rotateMember(expected,renewLease):mode==='local'&&store.key?.()?linkedRefresh(expected):refreshToken(session.refresh_token,expected);
      const task=rotation.catch(error=>{if(expected===generation&&terminalAuth(error))invalidateSession(error.code);throw error;})
        .finally(()=>{if(refreshing===task)refreshing=null;});refreshing=task;return task;
    }
    async function ensureAccess(){
      expire();if(!session&&memberTag&&!savedAccess)await recoverMember();
      if(savedAccess||!session&&memberTag&&['offline','error'].includes(connection))throw failure(lastError||'NETWORK',connection==='error'?503:0);
      if(!session||!identity.currentAccount)throw failure('AUTH_REQUIRED',401);
      if(session.expires_at*1000-now()>30000)return;
      await refreshLive(generation);expire();if(!session)throw failure('AUTH_REQUIRED',401);
    }
    // In-memory credentials for short-lived, private Supabase Realtime channels.
    // Caller must hold a live verified session with the feature permissions. Never
    // write access tokens to a URL, log, IndexedDB, or exported files.
    async function realtimeCredentials(feature='chat'){
      await ready;expire();const expected=generation;await ensureAccess();checkGeneration(expected);
      const account=identity.currentAccount;
      const permitted=feature==='chat'?can('chat.view')&&can('chat.edit'):
        feature==='smart-studio'&&config.smartStudioEnabled===true&&can('manufacturing.view')&&can('assistant.view');
      if(!account||!permitted||!/^https:\/\//.test(config.projectUrl||''))
        throw failure('ACCESS_DENIED',403);
      return Object.freeze({projectUrl:config.projectUrl,publishableKey:config.publishableKey,
        accessToken:session.access_token,userId:account.id,workspaceId,sessionVersion:account.sessionVersion});
    }
    async function request(action,payload={},options={}){
      await ready;
      const assertNotCancelled=()=>{if(options.signal?.aborted)throw requestCancelled();};
      assertNotCancelled();
      expire();const expected=generation;
      if(action==='guide.owner'&&(options.authenticated===false||identity?.currentAccount?.role!=='owner'||!uuid(workspaceId)||!guideSurface()))throw failure('ACCESS_DENIED',403);
      if(action==='accounts.purgeEmployee'&&options.purge!==purgeIntent)throw failure('CONFIRMATION_REQUIRED',403);
      if(action==='team.redeem'||action==='team.issue'&&(options.authenticated===false||!uuid(payload?.accountId)||Object.keys(payload).length!==1))
        throw failure('ACCESS_DENIED',403);
      if(options.authenticated===false){
        if(action.startsWith('app.'))throw Object.assign(failure('AUTH_REQUIRED',401),{local:true});
        return transport(action,payload,null,{quiet:action==='subscription.reply',signal:options.signal});
      }
      await ensureAccess();checkGeneration(expected);
      const apps=actionApps(action,payload),platform=action.startsWith('platform.');
      // The local owner can lock or switch accounts while an access token refreshes.
      // Module callers supply their live local and cloud authorization guard.
      async function authorize(){
        assertNotCancelled();
        await options.assertAuthorized?.();
        assertNotCancelled();
        checkGeneration(expected);
        if(action==='guide.owner'&&(!guideSurface()||!session||identity?.currentAccount?.role!=='owner'||identity.currentAccount.status!=='active'||!uuid(workspaceId)||expected===signingOutGeneration))throw failure('ACCESS_DENIED',403);
        if(action==='team.issue'&&(!session||identity.currentAccount?.role!=='owner'||identity.currentAccount.status!=='active'||
          identity.currentAccount.id===payload.accountId||expected===signingOutGeneration||!uuid(workspaceId)))
          throw Object.assign(failure('ACCESS_DENIED',403),{local:true});
        if(!platform&&payload?.workspaceId!=null&&payload.workspaceId!==workspaceId)
          throw Object.assign(failure('ACCESS_DENIED',403),{local:true});
        if(action.startsWith('app.')&&Object.hasOwn(payload||{},'appId')&&payload.appId!==apps[0])
          throw Object.assign(failure('APP_ACCESS_DENIED',403),{local:true});
        const isolatedGrant=action==='offline.memberGrant'&&identity.currentAccount?.bookAccess==='second'&&!copyBlocked()&&
          payload?.scopeVersion===2&&payload.bookAccess==='second'&&Array.isArray(payload.apps)&&payload.apps.length===1&&payload.apps[0]==='accounting';
        if(isolatedAccount()&&!isolatedGrant&&!action.startsWith('books.')&&!['session.snapshot','session.touch','auth.signOut','recovery.status','recovery.send','recovery.confirm'].includes(action))
          throw Object.assign(failure(action.endsWith('.catchup')?'RECOVERY_DENIED':'ACCESS_DENIED',403),{local:true});
        const allowed=app=>permits(identity,app);
        if(!apps.every(id=>id==='@business'?businessApps.some(allowed):id==='@files'?bundledApps.some(allowed):allowed(id)))
          throw Object.assign(failure('APP_ACCESS_DENIED',403),{local:true});
      }
      await authorize();
      const firstToken=session.access_token;
      // The server keeps a single pairing per owner. Protect a manual QR and
      // any in-flight exchange, including across a Management process restart.
      const pairing=action==='device.issuePairing'&&identity.currentAccount?.role==='owner'&&
        identity.currentAccount.id===payload?.accountId&&/\bWowManagementAndroid\/1\b/.test(root.navigator?.userAgent||'');
      const automatic=options.ownerHandoff===true;
      const holdKey='wf_owner_pairing_deadline_v1';
      function reservePairing(){
        try{
          const until=Number(root.localStorage.getItem(holdKey)),remaining=Math.abs(until)-now();
          if(remaining>0&&remaining<=125000&&(automatic||until<0))throw Error('busy');
          // A negative deadline denotes an automatic exchange. An explicit
          // manual QR may replace another manual QR, just as before.
          root.localStorage.setItem(holdKey,String(automatic?-(now()+10300):now()+120000));
        }catch{throw Object.assign(failure('PAIRING_BUSY',409),{local:true});}
      }
      const send=async token=>{
        if(pairing)reservePairing();
        const result=await transport(action,action==='guide.owner'?{...payload,workspaceId}:payload,token,{signal:options.signal,quiet:action==='guide.owner'||action==='app.accounting.catchup'||action==='app.showroom.catchup'});checkGeneration(expected);await authorize();
        if(!platform&&result.workspaceId!=null&&result.workspaceId!==workspaceId)throw failure('SESSION_REVOKED',401);
        if(automatic&&action==='session.snapshot'){
          if(!uuid(result.workspaceId)||result.workspaceId!==workspaceId)throw failure('INVALID_RESPONSE',502);
          safeIdentity(result.identity);
        }
        if(pairing)try{root.localStorage.setItem(holdKey,String(automatic?-(now()+10300):now()+120000));}catch{}
        if(action==='team.issue'){
          const {tokenHash,companyName,apps}=result;
          if(result.workspaceId!==workspaceId||!hexProof(tokenHash)||typeof companyName!=='string'||
            !Array.isArray(apps)||!apps.length||!apps.every(app=>siblingApps.includes(app))||new Set(apps).size!==apps.length)
            throw failure('INVALID_RESPONSE',502);
          return {ok:true,tokenHash,workspaceId,companyName,apps};
        }
        return result;
      };
      try{
        try{return await send(firstToken);}catch(error){
          assertNotCancelled();
          // Only replay the existing member flow or a session check that the
          // server stopped before performing any work. Never replay another write.
          const sessionCheck=action==='session.snapshot'||action==='session.touch';
          if(action==='accounts.purgeEmployee'||error?.local||error?.code!=='SESSION_EXPIRED'||!(memberTag||sessionCheck))throw error;
          checkGeneration(expected);
          if(session.access_token===firstToken)await refreshLive(expected,true);
          checkGeneration(expected);await authorize();
          return await send(session.access_token);
        }
      }
      catch(error){
        if(expected===generation&&!error?.local){
          if(terminalAuth(error))invalidateSession(error.code);
          else{
            if(error.code==='APP_ACCESS_DENIED'){
              // An explicit server rejection supersedes an earlier snapshot.
              // Never infer which app was refused for a multi-app operation.
              if(apps.length===1&&validApp(apps[0])){
                identity=freeze(identity.allowedApps
                  ?{...identity,allowedApps:identity.allowedApps.filter(id=>id!==apps[0])}
                  :{...identity,restrictedApps:[...new Set([...(identity.restrictedApps||[]),apps[0]])]});
              }
              if(copies&&apps.some(id=>!validApp(id)||bundledApps.includes(id)))discardCopies(rememberedScope());
            }
            lastError=error.code||'CLOUD_ERROR';emit();
          }
        }
        throw error;
      }
    }
    async function authenticate(action,input){
      await ready;expire();checkGeneration(generation);invalidateSession('');const expected=generation;connection='checking';emit();
      try{
        const result=await transport(action,input);checkGeneration(expected);
        if(input.workspaceId&&result.workspaceId!==input.workspaceId){
          await discardReturnedSession(result);throw failure('AUTH_REQUIRED',401);
        }
        if(result.pendingApproval===true&&(action==='auth.enrollOwner'||action==='auth.signIn'&&input.approvalToken&&result.workspaceId===input.workspaceId)){
          invalidateSession('');return {pendingApproval:true,workspaceId:result.workspaceId};
        }
        recoveryReceipt=['auth.signIn','auth.enrollOwner'].includes(action)&&typeof result.recoveryReceipt==='string'?result.recoveryReceipt:null;
        return adopt(result,expected,{authentication:true});
      }
      catch(error){if(expected===generation){invalidateSession(error.code);if(error.code==='NETWORK'){connection='offline';emit();}}throw error;}
    }
    // The native provider authenticates the caller's package and signer. No
    // password, Management session or URL is passed to the sibling WebView.
    let issuing=false,signingOutGeneration=-1;
    // A fresh installation can arrive before Android grants focus or before the
    // network is ready. Only retry discovery. A redeemed ticket is never replayed.
    let pairingBusy=false,readingTeam=false,teamPending=false,ownerClaimed=false,initialPairingError=null,manualEntry=false,ownerResumeCount=0,lastDiscovery=-Infinity;
    const pairingState=()=>!pairingBusy&&!teamPending&&!ownerClaimed&&canDiscover(false,true)&&
      root.document.documentElement.dataset.wfAccountState==='locked';
    const notifyPairing=phase=>{
      try{root.dispatchEvent?.(new root.CustomEvent('wow-pairing-state',{detail:phase}));}catch{}
    };
    const hexProof=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
    function pairingProof(value,teamOnly=false){
      if(value?.team===true&&hexProof(value.tokenHash)&&hexProof(value.phone)&&Object.keys(value).length===3)
        return {team:true,tokenHash:value.tokenHash,phone:value.phone};
      if(teamOnly)return null;
      if(!uuid(value?.workspaceId)||!uuid(value?.userId)||!hexProof(value.tokenHash)||Object.keys(value).length!==3)return null;
      return {tokenHash:value.tokenHash,workspaceId:value.workspaceId,userId:value.userId};
    }
    function ownerScope(view,app){
      return view.currentAccount?.role==='owner'&&view.currentAccount.status==='active'&&
        view.currentAccount.enabled!==false&&view.currentAccount.disabled!==true&&Number.isSafeInteger(view.revision)&&
        view.revision>=0&&Array.isArray(view.allowedApps)&&permits(view,'management')&&permits(view,app);
    }
    async function issueSiblingPairing(app){
      if(issuing||!siblingApps.includes(app))return null;
      issuing=true;
      let timer;
      try{
        const expected=generation,userId=identity.currentAccount?.id,workspace=workspaceId,controller=new root.AbortController();
        const assertAuthorized=()=>{
          expire();checkGeneration(expected);
          if(!nativePage()||mode!=='remote'||!/^(?:\/|\/index\.html)$/.test(root.location.pathname)||
            root.WFAndroidEdition?.management!==true||!/\bMarkRobotAndroid\/\d/.test(root.navigator.userAgent)||
            !/\bWowManagementAndroid\/1\b/.test(root.navigator.userAgent)||root.navigator.onLine===false||
            root.document.documentElement.dataset.wfAccountState!=='ready'||root.WFAccountAccess?.isRevalidating?.()!==false||
            root.WFAccountAccess?.service!==root.WFCloud||root.WFAccountAccess?.appAllowed?.('management')!==true||
            !session||expected===signingOutGeneration||connection!=='online'||!uuid(workspace)||!uuid(userId)||
            workspace!==workspaceId||userId!==identity.currentAccount?.id||!ownerScope(identity,app))
            throw failure('ACCESS_DENIED',403);
        };
        assertAuthorized();
        timer=setTimeout(()=>controller.abort(),11000);
        const guard={assertAuthorized,signal:controller.signal,ownerHandoff:true};
        const current=await request('session.snapshot',{},guard);
        assertAuthorized();
        // adopt() deliberately ignores older snapshots. Such a response is
        // insufficient for issuing a new credential, even if the old grants allow it.
        if(!Number.isSafeInteger(current.identity?.revision)||current.identity.revision<identity.revision)return null;
        adopt(current,expected);
        assertAuthorized();
        const result=await request('device.issuePairing',{accountId:userId},guard);
        assertAuthorized();
        if(typeof result.url!=='string'||result.url.length>1024)return null;
        const url=new URL(result.url),encoded=/^#wf-device-pair=([A-Za-z0-9_-]+)$/.exec(url.hash)?.[1];
        if(url.origin!==config.productionOrigin||url.username||url.password||url.pathname!=='/'||
          url.search!=='?wf-cloud=employee&workspace='+workspace||!encoded)return null;
        const proof=pairingProof(JSON.parse(root.atob(encoded.replace(/-/g,'+').replace(/_/g,'/'))));
        return proof?.userId===userId&&proof.workspaceId===workspace?proof:null;
      }catch{return null;}
      finally{clearTimeout(timer);issuing=false;}
    }
    function teamScope(view){
      const account=view.currentAccount;
      // Match the standalone entry routes in accounts-access. A company grant
      // by itself cannot create an employee session with no usable routes.
      const routes={chat:['chat'],showroom:['companies','products','invoices','gallery','cart','select-client-type'],
        accounting:['finance','cashboxes','manufacturing','product-costs','reports','workflows','purchase-planner','payroll','metals','material-library','cost-analysis','server-admin']};
      return uuid(account.id)&&!['owner','customer'].includes(account.role)&&Array.isArray(view.allowedApps)&&permits(view,target)&&
        (target==='accounting'&&['second','both'].includes(account.bookAccess)||!['none','second'].includes(account.bookAccess)&&routes[target].some(route=>copyPolicy?.canRoute?.(account,route)===true));
    }
    function emptyLogin(teamOnly=false){
      const element=id=>root.document.getElementById?.('wfAccount'+id);
      const lock=element('Lock'),form=element('LoginForm'),user=element('LoginUsername'),password=element('LoginPassword');
      if(!teamOnly&&(form?.closest?.('.wf-login-card')?.hidden||form?.closest?.('[data-options="true"]')||
        root.document.querySelector?.('dialog[open]')))return false;
      return lock&&!lock.hidden&&lock.dataset.unavailable!=='true'&&form&&!form.hidden&&form.getAttribute('aria-busy')!=='true'&&
        user?.value===''&&password?.value===''&&!user.readOnly&&!password.readOnly;
    }
    function canDiscover(teamOnly=false,fromLink=false){
      const state=root.document?.documentElement?.dataset.wfAccountState;
      return (teamOnly?teamTarget:freshTarget)&&target===nativeTarget()&&!root.location.search&&!root.location.hash&&
        root.document?.visibilityState==='visible'&&(state==='checking'||fromLink&&state==='locked'&&emptyLogin(teamOnly))&&
        root.navigator.onLine!==false&&typeof root.WowOwnerLogin?.postMessage==='function'&&
        typeof root.WFInstallation?.proof==='function'&&typeof root.crypto?.randomUUID==='function'&&
        !session&&!memberTag&&!savedAccess&&!ownerEntry&&connection!=='checking'&&
        (teamOnly||!automaticMember&&!lastError&&generation===0)&&freshInstallation(teamOnly);
    }
    async function discoverLogin(teamOnly=false,fromLink=false){
      let result,timer,finish,controller,stopped=false,redeemingOwner=false;
      const bridge=root.WowOwnerLogin,expected=generation;
      const stop=()=>{stopped=true;finish?.(null);controller?.abort();};
      // Do not collect or persist field values. Even typing then clearing a
      // password while we wait transfers control to manual sign-in.
      const input=event=>{
        if(event.target?.id==='wfAccountLoginUsername'||event.target?.id==='wfAccountLoginPassword')stop();
      };
      const checkPairing=()=>{
        if(stopped||redeemingOwner&&teamPending||generation!==expected||bridge!==root.WowOwnerLogin||!canDiscover(teamOnly,fromLink))throw requestCancelled();
      };
      try{
        root.addEventListener?.('pagehide',stop);
        root.document.addEventListener?.('input',input,true);
        root.document.addEventListener?.('visibilitychange',stop);
        const proof=await new Promise(resolve=>{
          finish=resolve;
          timer=setTimeout(stop,12500);
          bridge.onmessage=event=>{
            try{resolve(typeof event.data==='string'&&event.data.length<=512?pairingProof(JSON.parse(event.data),teamOnly):null);}
            catch{resolve(null);}
          };
          bridge.postMessage(teamOnly?'team':'discover');
        });
        clearTimeout(timer);bridge.onmessage=null;
        if(!proof)return snapshot();
        redeemingOwner=!proof.team;
        checkPairing();
        controller=new root.AbortController();
        timer=setTimeout(()=>{
          // Unlike a voluntary cancellation, a stalled exchange needs a visible
          // recovery path. Never retry a proof whose consumption is unknown.
          if(!stopped&&generation===expected&&!teamPending&&!session)
            initialPairingError=redeemingOwner?'retrySignIn':'checkTeam';
          stop();
        },10000);
        ownerClaimed=true;
        const payload=proof.team?{app:target,tokenHash:proof.tokenHash,phone:proof.phone}:proof;
        // The installation store can stall independently of fetch. Release
        // the login form on timeout even if that store is not yet available.
        const exchange=transport(proof.team?'team.redeem':'auth.devicePair',payload,undefined,
          {quiet:true,signal:controller.signal,checkPairing});
        const cancelled=new Promise(resolve=>{finish=resolve;});
        result=await Promise.race([exchange,cancelled]);
        if(!result&&stopped){
          exchange.then(discardReturnedSession,()=>{});
          return snapshot();
        }
        checkPairing();
        const next=safeIdentity(result.identity);
        const allowed=proof.team?uuid(result.workspaceId)&&teamScope(next):
          result.workspaceId===proof.workspaceId&&next.currentAccount.id===proof.userId&&ownerScope(next,target);
        if(!allowed||!(result.session?.expires_at*1000>now()))throw failure('ACCESS_DENIED',403);
        // The verified company may differ from the public default. Retarget the
        // continuation only after the server verifies this installation.
        resumedDevice=true;
        adopt(result,expected,{authentication:true});
        workspaceHint=result.workspaceId;memberKey=keyForMember(workspaceHint);employeeEntry=true;
        saveMemberLogin();
      }catch(error){
        if(!stopped&&generation===expected&&ownerClaimed&&!teamPending&&!session)
          initialPairingError=redeemingOwner?'retrySignIn':'checkTeam';
        if(generation===expected&&(result||error?.status===403||error?.status===401))requireManualLogin();
        if(result)void discardReturnedSession(result);
        if(!session)resumedDevice=false;
      }finally{
        clearTimeout(timer);
        try{bridge.onmessage=null;}catch{}
        root.removeEventListener?.('pagehide',stop);
        root.document.removeEventListener?.('input',input,true);
        root.document.removeEventListener?.('visibilitychange',stop);
      }
      return snapshot();
    }
    async function activateOwner(proof){
      invalidateSession('');const expected=generation;connection='checking';emit();let result;
      try{
        const paired=proof?.paired===true;
        if((paired?!employeeEntry:!ownerEntry)||proof?.invalid||(!paired&&!uuid(config.workspaceId))||!uuid(proof?.workspaceId)||!uuid(proof?.userId)||
          (!paired&&proof.workspaceId!==config.workspaceId)||proof.workspaceId!==workspaceHint||
          typeof proof.tokenHash!=='string'||!/^[A-Za-z0-9_-]{32,512}$/.test(proof.tokenHash))throw failure('OWNER_ACTIVATION_FAILED');
        const expectedWorkspace=proof.workspaceId,expectedUser=proof.userId;
        const pending=transport(paired?'auth.devicePair':'auth.activateOwner',{tokenHash:proof.tokenHash,workspaceId:expectedWorkspace,userId:expectedUser},undefined,{quiet:true});
        proof=null;result=await pending;checkGeneration(expected);
        const account=result?.identity?.currentAccount;
        if(result.workspaceId!==expectedWorkspace||account?.id!==expectedUser||(!paired&&account.role!=='owner')||account.status!=='active')throw failure('OWNER_ACTIVATION_FAILED');
        const state=adopt(result,expected,{authentication:true});
        if(paired&&canRememberMember()){clearRemoteStored(true);saveMemberLogin();}else if(ownerEntry)retirePreviousEntry();
        return state;
      }catch(_){
        await discardReturnedSession(result);
        if(expected===generation)invalidateSession('OWNER_ACTIVATION_FAILED');
        return snapshot();
      }finally{proof=null;result=null;}
    }
    let approvedOwnerId=null;
    function takeEnrolledSession(){
      const key='wf.ownerActivation.handoff.v1';
      try{
        const raw=root.sessionStorage?.getItem(key);
        if(!raw)return null;
        root.sessionStorage.removeItem(key);
        const row=JSON.parse(raw);
        if(employeeEntry&&row.workspaceId===workspaceHint&&uuid(row.userId)&&Number.isSafeInteger(row.createdAt)&&
          row.createdAt<=now()&&now()-row.createdAt<=120000&&typeof row.refreshToken==='string'&&row.refreshToken.length>0&&row.refreshToken.length<=4096)return row;
      }catch{}
      return null;
    }
    async function resumeEnrolledOwner(row){
      const expected=generation;let result;
      try{
        result=await transport('auth.refresh',{refreshToken:row.refreshToken},undefined,{quiet:true});
        const account=result?.identity?.currentAccount;
        if(result.workspaceId!==workspaceHint||account?.id!==row.userId||account.role!=='owner')throw failure('OWNER_ACTIVATION_FAILED');
        const state=adopt(result,expected,{authentication:true});approvedOwnerId=account.id;clearRemoteStored(true);saveMemberLogin();return state;
      }catch{
        await discardReturnedSession(result);
        if(expected===generation)invalidateSession('OWNER_ACTIVATION_FAILED');
        return snapshot();
      }
    }
    function takeApprovalNotice(){
      const id=approvedOwnerId;approvedOwnerId=null;
      return !!id&&snapshot().currentAccount?.id===id;
    }
    async function signIn({username,password,workspaceId:requestedWorkspace,rememberDevice=true,approvalToken}={}){
      const state=await authenticate('auth.signIn',{workspaceId:requestedWorkspace||workspaceHint||link?.workspaceId||undefined,username,password,...(approvalToken?{approvalToken}:{})});
      if(state.authGeneration===generation&&state.authenticated)retirePreviousEntry();
      if(state.authGeneration===generation&&state.authenticated&&employeeEntry){
        // Explicit switching to a different account also cancels the old device continuation.
        clearRemoteStored(true);
        if(canRememberMember()){const old=readMember();if(old){memberTag=old.tag;clearMember();}}
        if(rememberDevice===true)saveMemberLogin();
        else try{if(root.localStorage?.getItem(memberHome)===workspaceHint)root.localStorage.removeItem(memberHome);}catch{}
      }
      if(state.authenticated)await enrollCopies();
      return state.authenticated?snapshot():state;
    }
    async function enrollOwner(input={}){if(typeof input.setupToken!=='string'||!input.setupToken.trim())throw failure('SETUP_PROOF_REQUIRED');return authenticate('auth.enrollOwner',{setupToken:input.setupToken.trim(),name:input.name,username:input.username,password:input.password});}
    async function customerAuth(action,input={}){
      await ready;if(mode!=='remote')throw failure('REMOTE_MODE_REQUIRED',403);
      if(session)throw failure('CUSTOMER_AUTH_SIGNOUT_REQUIRED',409);
      const expected=generation,result=await transport(action,{...input,workspaceId:workspaceHint||workspaceId||undefined});
      checkGeneration(expected);return result;
    }
    async function signOut(){
      signingOutGeneration=generation;
      const token=session?.access_token,expected=generation;
      if(token&&typeof root.WFPush?.beforeSignOut==='function'){
        let timer;
        try{
          await Promise.race([root.WFPush.beforeSignOut(),new Promise(resolve=>{timer=setTimeout(resolve,4000);})]);
        }catch(_){/* Offline cleanup must still lock this device. */}
        finally{clearTimeout(timer);}
      }
      if(expected===generation){if(mode==='local')retireOwner(localScope);invalidateSession('');requireManualLogin('signed-out');}
      if(token)await transport('auth.signOut',{},token,{quiet:true});
      return snapshot();
    }
    // Focus, pageshow and sync can ask for the same snapshot during startup.
    // Only join reads queued for the same identity before authorization sends
    // the request. Once sent, a fresh permission check must get a fresh reply.
    let queuedCheck=null;
    async function refresh(){
      await ready;expire();if(!session)return ownerEntry?recoverOwner():mode==='local'?recoverLinkedOwner():recoverMember();
      const expected=generation,touched=pendingActivity;
      if(!touched&&queuedCheck&&queuedCheck.generation===expected&&queuedCheck.session===session&&
        queuedCheck.identity===identity&&queuedCheck.workspaceId===workspaceId&&expected!==signingOutGeneration)return queuedCheck.promise;
      pendingActivity=false;
      const ticket=touched?null:{generation:expected,session,identity,workspaceId};
      queuedCheck=ticket;
      const release=()=>{if(queuedCheck===ticket)queuedCheck=null;};
      const task=checkIdentity();
      if(ticket)ticket.promise=task;
      return task;
      async function checkIdentity(){
        try{
          const result=await request(touched?'session.touch':'session.snapshot',{},{assertAuthorized:release});
          const value=adopt(result,expected);
          if(touched)saveMemberActivity();
          unconfirmedGeneration=-1;enrollCopies();return value;
        }catch(error){
          if(expected===generation){if(touched)pendingActivity=true;if(terminalAuth(error))invalidateSession(error.code);}
          throw error;
        }finally{release();}
      }
    }
    const purgeIntent=Symbol('purgeEmployee');
    let purging=false,unconfirmedGeneration=-1;
    async function purgeEmployee(accountId,confirmUsername,expectedRevision){
      const expected=generation;
      function checkTarget(){
        checkGeneration(expected);
        const account=identity.currentAccount,target=identity.accounts?.find(row=>row.id===accountId);
        if(!session||expected===signingOutGeneration||account?.role!=='owner'||account.status!=='active'||
          !uuid(accountId)||accountId===account.id||!['manager','sales','carpentry','assembly','warehouse','custom'].includes(target?.role))
          throw failure('ACCESS_DENIED',403);
        if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision!==identity.revision)
          throw failure('IDENTITY_CONFLICT',409);
        if(!confirmUsername||typeof confirmUsername!=='string'||target.username!==confirmUsername)
          throw failure('CONFIRMATION_REQUIRED',403);
      }
      const verified=state=>state?.currentAccount?.role==='owner'&&Number.isSafeInteger(state.revision)&&state.revision>expectedRevision&&
        Array.isArray(state.accounts)&&state.accounts.some(row=>row?.id===state.currentAccount.id&&row.role==='owner')&&
        state.accounts.every(row=>row?.id&&row.id!==accountId);
      if(purging)throw failure('CONFLICT',409);
      checkTarget();
      if(unconfirmedGeneration===expected)throw failure('EMPLOYEE_PURGE_UNCONFIRMED',503);
      purging=true;
      try{
        let dispatched=false;
        const result=await request('accounts.purgeEmployee',{accountId,confirmed:true,confirmUsername,expectedRevision},
          {purge:purgeIntent,assertAuthorized:()=>{
            if(expected===signingOutGeneration)throw failure('AUTH_REQUIRED',401);
            if(!dispatched){checkTarget();dispatched=true;}
          }});
        if(!verified(result.identity))throw failure('EMPLOYEE_PURGE_UNCONFIRMED',503);
        const state=adopt(result,expected);
        if(!verified(state))throw failure('EMPLOYEE_PURGE_UNCONFIRMED',503);
        return state;
      }catch(error){
        if(expected!==generation||error.code==='EMPLOYEE_AUTH_UNAVAILABLE'||!temporary(error))throw error;
        // The receipt may have been lost after commit. Only read back the owner
        // identity. Never reissue the deletion or infer success from a local copy.
        unconfirmedGeneration=expected;
        let state;
        try{state=await refresh();}catch{throw failure('EMPLOYEE_PURGE_UNCONFIRMED',503);}
        checkGeneration(expected);
        if(state.authenticated&&verified(state))return state;
        throw failure('EMPLOYEE_PURGE_UNCONFIRMED',503);
      }finally{purging=false;}
    }
    async function command(action,payload={},allowEpochChange=false){
      const expected=generation;
      try{return adopt(await request(action,payload),expected,{allowEpochChange});}
      catch(error){if(expected===generation&&terminalAuth(error))invalidateSession(error.code);throw error;}
    }
    function touch(){expire();if(!session)return false;lastActiveAt=now();pendingActivity=true;return true;}
    function appAllowed(app){expire();return session&&identity.currentAccount?permits(identity,app):!!savedAccess&&(savedAccess.claims.v===3?app==='accounting':bundledApps.includes(app))&&permits(savedAccess.claims,app);}
    function can(key){
      expire();const account=identity.currentAccount;if(!session||!account||typeof key!=='string')return false;
      const app=sections.get(key.split('.')[0]);if(app&&!permits(identity,app))return false;
      return root.WFAccountPolicy?.can?root.WFAccountPolicy.can(account,key):account.permissions.includes(key);
    }
    function cacheName(){
      if(mode==='local')return 'WowFurnitureDB';
      expire();const account=identity.currentAccount||savedAccess?.account,tenant=workspaceId||savedAccess?.claims.workspace;
      if(!account||!tenant||(!session&&!savedAccess))throw failure('AUTH_REQUIRED',401);
      if(['second','none'].includes(account.bookAccess))throw failure('ACCESS_DENIED',403);
      // Partial access starts with an isolated projection. Keep pending drafts
      // in the previous scope and never open it using a narrower grant.
      const partition=account.offlineApps?'_v2_'+account.offlineApps.join('-'):'';
      return 'WowFurnitureRemoteDB_v1_'+encodeURIComponent(tenant)+'_'+encodeURIComponent(account.id)+partition;
    }
    function canResumeAfterReload(){
      const state=snapshot(),reachable=root.navigator?.onLine!==false&&state.connection==='online';
      // Never auto-reload while the only current rotating token is in memory.
      if(pendingMemberWrite||pendingOwnerWrite||retryMemberRead||state.lastError==='SESSION_STORAGE_UNAVAILABLE')return false;
      if(mode==='local'){
        const local=localSnapshot();
        if(local?.currentAccount&&root.WFAccountAccess?.service?.canResumeAfterReload?.()!==true)return false;
        if(!state.authenticated)return true;
        const remembered=readLinkedOwner();
        return reachable?!!remembered&&remembered.userId===state.userId&&remembered.workspaceId===state.workspaceId&&
          remembered.cloudVersion===state.sessionVersion:root.WFModules?.canResumeSavedOwner?.()===true;
      }
      if(!state.currentAccount)return true;
      try{
        const d=rememberedScope();
        return !!d&&d.user===state.userId&&d.workspace===state.workspaceId&&d.role===state.role&&d.serverEpoch===state.sessionVersion&&
          (reachable||!!savedAccess||enrolledCopy?.tag===d.continuationId&&now()<enrolledCopy.exp);
      }catch{return false;}
    }
    function entryUrl(base=root.location?.href||'https://galeri.wowfurniture.com.tr/'){
      const scope=workspaceId||link?.workspaceId||workspaceHint;if(!scope)throw failure('WORKSPACE_REQUIRED');
      const url=new URL(base);url.search='';url.username='';url.password='';url.searchParams.set('wf-cloud','employee');url.searchParams.set('workspace',scope);url.hash='dashboard';return url.href;
    }
    const ready=(async()=>{
      // Employee links can inherit an opener's sessionStorage. Clear the local-link copy before any auth or storage read.
      if(mode==='remote'){
        clearStored();
        if(activation){const proof=activation;activation=null;return activateOwner(proof);}
        if(!ownerEntry){
          // An opener may clone tab storage; this entry never uses its owner fallback.
          // The independent durable owner is retired only after an explicit account switch.
          try{root.sessionStorage?.removeItem(REMOTE_OWNER_KEY);}catch{}
          const handoff=takeEnrolledSession();
          if(configured&&handoff)return resumeEnrolledOwner(handoff);
          if(canDiscover()){lastDiscovery=now();return discoverLogin();}
          if(!freshTarget&&canDiscover(true)&&root.localStorage.getItem(manualOnly)==='signed-out')return discoverLogin(true);
          return configured?recoverMember():snapshot();
        }
        if(!configured)return snapshot();
        return recoverOwner();
      }
      activation=null;
      if(!configured)return snapshot();
      await localReady;reconcileLocal();
      return recoverLinkedOwner();
    })();
    ready.then(()=>{if(session)enrollCopies();}).catch(()=>{});
    // The native bridge has one reply slot. A confirmed team QR takes priority
    // over a fresh-owner lookup, including when it arrives while offline.
    async function pairOnDevice(explicit=false){
      await ready;
      if(pairingBusy||session||!teamTarget)return false;
      const team=teamPending;
      if(team?!canDiscover(true,true):!pairingState())return false;
      if(!team&&!explicit){
        if(manualEntry||ownerResumeCount>=2||now()-lastDiscovery<11000)return false;
        ownerResumeCount++;lastDiscovery=now();
      }
      readingTeam=team;
      if(team)teamPending=false;
      initialPairingError=null;
      pairingBusy=true;
      notifyPairing('checking');
      try{
        await discoverLogin(team,true);
        if(session)enrollCopies();
        return !!session;
      }finally{
        pairingBusy=readingTeam=false;
        notifyPairing(session?'ready':teamPending?'idle':team?'teamFailed':
          initialPairingError||(explicit&&!ownerClaimed?'ownerFailed':'idle'));
        if(teamPending&&!session)void pairOnDevice().catch(()=>{});
      }
    }
    if(teamTarget){
      const manualInput=event=>{
        if(!session&&['wfAccountLoginUsername','wfAccountLoginPassword'].includes(event.target?.id))manualEntry=true;
      };
      root.document?.addEventListener?.('input',manualInput,true);
      root.addEventListener?.('wow-team-link',()=>{
        if(readingTeam||session)return;
        // A confirmed staff invitation cannot fall back to an owner grant,
        // even if its proof expired or the native reply is empty.
        ownerClaimed=true;
        teamPending=true;
        return pairOnDevice().catch(()=>false);
      });
      const resumePairing=()=>{
        if(root.document?.visibilityState==='visible'&&root.navigator?.onLine!==false)
          void pairOnDevice().catch(()=>{});
      };
      if(!freshTarget){
        for(const key of ['focus','pageshow','online'])root.addEventListener?.(key,resumePairing);
        root.document?.addEventListener?.('visibilitychange',resumePairing);
      }
    }
    // An online event can arrive while a pageshow/focus restore is still
    // waiting on the previous connection. Keep one wake-up through that
    // attempt and its follow-up. Always re-read the current logout fence and
    // rotating token through the normal recovery path.
    let queuedOnline=null;
    function resumeRemote(event,pending,recover){
      if(!pending||event?.type!=='online')return recover();
      if(queuedOnline)return pending;
      const expected=generation;
      const task=pending.then(()=>{
        if(expected!==generation||session||lastError!=='NETWORK'||connection!=='offline'||
           root.navigator?.onLine===false||root.document?.visibilityState==='hidden')return;
        expire();
        if(expected!==generation||expected===signingOutGeneration||session||
           !(ownerEntry?remoteContinuation:memberTag))return;
        return recover();
      }).finally(()=>{if(queuedOnline===task)queuedOnline=null;});
      queuedOnline=task;return task;
    }
    if(ownerEntry){
      const resume=event=>{if(root.navigator?.onLine===false||root.document?.visibilityState==='hidden')return;
        return ready.then(()=>{
          expire();
          if(!session&&(remoteContinuation||ownerReadPending))return resumeRemote(event,recovering,recoverOwner);
          if(session&&pendingOwnerWrite?.generation===generation&&pendingOwnerWrite.source===remoteSource)rememberOwner();
        }).catch(()=>{});};
      for(const type of ['online','focus','pageshow'])root.addEventListener?.(type,resume);
      root.document?.addEventListener?.('visibilitychange',resume);
      root.addEventListener?.('storage',event=>{
        if(event.key===REMOTE_OWNER_KEY||event.key===null||event.key===ownerRetirementKey(remoteContinuation))reconcileRemote();
      });
    }else if(employeeEntry||freshTarget){
      root.addEventListener?.('storage',event=>{if(event.key===memberKey||event.key===null)reconcileMember();});
      const resume=event=>{if(root.navigator?.onLine===false||root.document?.visibilityState==='hidden')return;
        return ready.then(()=>{
          expire();
          if(session&&pendingMemberWrite)retryMemberPersistence();
          if(!session&&(memberTag||retryMemberRead))return resumeRemote(event,memberRecovery,recoverMember);
          if(!session&&freshTarget)return pairOnDevice();
        }).catch(()=>{});};
      for(const type of ['online','focus','pageshow'])root.addEventListener?.(type,resume);
      root.document?.addEventListener?.('visibilitychange',resume);
    }else if(mode==='local'){
      root.addEventListener?.('storage',event=>{if(store.key?.()&&(event.key===store.key()||event.key===null))reconcileLocal();});
      const resume=()=>{if(root.navigator?.onLine===false||root.document?.visibilityState==='hidden')return;
        return ready.then(()=>{expire();if(!session)return recoverLinkedOwner();}).catch(()=>{});};
      for(const type of ['online','focus','pageshow'])root.addEventListener?.(type,resume);
      root.document?.addEventListener?.('visibilitychange',resume);
    }
    return Object.freeze({ready,request,takeApprovalNotice,realtimeCredentials,issueSiblingPairing,
      canPairOnDevice:pairingState,pairOnDevice:()=>pairOnDevice(true),
      pairingNotice:()=>!session&&initialPairingError,getSnapshot:snapshot,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
      canRememberMember,canResumeAfterReload,isConfigured:()=>configured,isRemote:()=>mode==='remote',isRemoteMode:()=>mode==='remote',isLinkedOwner:()=>mode==='local'&&!!link,
      recheckSavedAccess(){enrolledCopy=null;nextEnrollment=0;if(savedAccess)restoreCopies(generation).catch(()=>{});},
      localIdentityChanged,lockLocalAccess,invalidateSession,cacheName,entryUrl,can,appAllowed,touch,refresh,signIn,signOut,enrollOwner,bootstrapOwner:enrollOwner,
      recoveryStatus:()=>request('recovery.status',{loginReceipt:recoveryReceipt}),
      recoverySend:input=>request('recovery.send',{...input,loginReceipt:recoveryReceipt}),
      recoveryConfirm:input=>request('recovery.confirm',input),
      recoveryStart:input=>customerAuth('auth.recoveryStart',input),
      recoveryCode:input=>customerAuth('auth.recoveryCode',input),
      recoveryFinish:input=>customerAuth('auth.recoveryFinish',input),
      customerAuthOptions:()=>customerAuth('auth.customerOptions'),
      customerRegister:input=>customerAuth('auth.customerRegister',input),
      customerRecover:input=>customerAuth('auth.customerRecover',input),
      customerVerify:input=>customerAuth('auth.customerVerify',input),
      purgeEmployee,
      createAccount:payload=>command('accounts.create',{payload}),
      updateAccount:(accountId,payload)=>command('accounts.update',{accountId,payload,expectedRevision:identity.revision}),
      setStatus:(accountId,status,reason='')=>command('accounts.status',{accountId,status,reason,expectedRevision:identity.revision}),
      restoreAccount:accountId=>command('accounts.restore',{accountId,expectedRevision:identity.revision}),
      setPassword:(accountId,password)=>command('accounts.setPassword',{accountId,password}),
      changePassword:(currentPassword,newPassword)=>command('accounts.changePassword',{currentPassword,newPassword},true),
      devices:accountId=>request('accounts.devices',{accountId,offset:0}),
      issueTeamPairing:accountId=>request('team.issue',{accountId}),
      deviceStatus:(accountId,blocked,expectedBoundAt)=>request('accounts.deviceStatus',{accountId,blocked,expectedBoundAt,confirmed:true}),
      releaseDevice:(accountId,expectedBoundAt)=>request('accounts.releaseDevice',{accountId,expectedBoundAt,confirmed:true}),
      revokeSessions:accountId=>command('accounts.revokeSessions',{accountId}),
      assertPermission:permission=>request('permissions.assert',{permission}).then(()=>true),
      recordActivity:payload=>command('activity.record',{payload}),
      getConfig:()=>freeze({enabled:configured,projectRef:config.projectRef||'',dashboardUrl:config.dashboardUrl||'',endpoint:config.endpoint||''})});
  }
  let singleton;
  const getClient=()=>singleton||(singleton=create({},nativeClient));
  return Object.freeze({create,getClient,isRemoteMode:()=>getClient().isRemoteMode()});
});
