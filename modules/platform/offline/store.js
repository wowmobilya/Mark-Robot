/* One bounded IndexedDB for private module projections and the durable command outbox.
   Transactions read compact indexes. Large command payloads and blobs have separate stores. */
(function(root, factory) {
  'use strict';
  const api = factory(root);
  root.WFModuleStore = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'object' ? window : globalThis, function(root) {
  'use strict';
  const MiB = 1024 * 1024;
  const limits = Object.freeze({cacheBytes:256*MiB, queueBytes:32*MiB, pageBytes:4*MiB, blobBytes:8*MiB,
    commandBytes:12*MiB, cacheEntries:1024, queueEntries:160, receipts:100, receiptBytes:48*1024, receiptAge:7*86400000});
  const failure = (code,status=0) => Object.assign(Error(code), {code,status,local:true});
  const key = (...parts) => JSON.stringify(parts);
  const request = req => new Promise((resolve,reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  function storageError(err) {
    if (err?.code && typeof err.code === 'string') return err;
    return failure(err?.name === 'QuotaExceededError' ? 'DEVICE_STORAGE_FULL' : 'DEVICE_STORAGE_UNAVAILABLE');
  }
  function create(options={}) {
    let factory;
    try {factory=options.indexedDB || root.indexedDB;} catch (_) {}
    const now = options.now || Date.now;
    const uuid = options.uuid || (() => root.crypto.randomUUID());
    const max = {...limits,...options.limits};
    const crypto = Object.hasOwn(options,'crypto') ? options.crypto : root.crypto;
    const encoder = new TextEncoder(), decoder = new TextDecoder('utf-8',{fatal:true});
    let keys;
    const opaqueId = async (purpose,value) => {
      const digest = await crypto.subtle.sign('HMAC',keys.index,encoder.encode(key(purpose,value)));
      return 'v3.'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    };
    const aad = (purpose,row,id) => encoder.encode(key('WOW private modules v3',purpose,row.owner,row.seal,id));

    // Only the defined payload formats contain a Blob, at the top-level blob property.
    // Keep binary uploads binary. An authenticated header preserves the content type.
    async function sealValue(purpose,row,id,value) {
      const blob = value?.blob instanceof Blob ? value.blob : null;
      const data = blob ? {...value,blob:null} : value;
      const header = encoder.encode(JSON.stringify({data,type:blob?blob.type:null}));
      const length = new Uint8Array(4);
      new DataView(length.buffer).setUint32(0,header.length);
      const bytes = await new Blob(blob?[length,header,blob]:[length,header]).arrayBuffer();
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ciphertext = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(purpose,row,id)},keys.encryption,bytes);
      return {iv,ciphertext};
    }
    async function openValue(purpose,row,id,value) {
      try {
        const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:value.iv,additionalData:aad(purpose,row,id)},keys.encryption,value.ciphertext);
        const length = new DataView(bytes).getUint32(0);
        if (length>bytes.byteLength-4) throw Error();
        const {data,type} = JSON.parse(decoder.decode(new Uint8Array(bytes,4,length)));
        if (type!==null) data.blob=new Blob([new Uint8Array(bytes,4+length)],{type});
        return data;
      } catch (_) {throw failure('DEVICE_STORAGE_UNAVAILABLE');}
    }
    // Migration commits one record and its index together. A quota failure leaves that
    // record intact; a restarted/competing tab skips records another tab has committed.
    async function prepare(db) {
      if (!crypto?.subtle) throw failure('DEVICE_STORAGE_UNAVAILABLE');
      const keyTx=(mode,fn)=>transaction(db,['cryptoKeys'],mode,s=>fn(s.cryptoKeys));
      keys=await transaction(db,['cryptoKeys','cache','jobs','composers'],'readonly',async s=>{
        const existing=await request(s.cryptoKeys.get('device'));
        if(existing)return existing;
        // A replacement would hide cached projections and strand pending commands.
        // Inspect their indexes before generating either key. Payloads stay untouched.
        const ids=await request(s.cache.getAllKeys());
        if(ids.some(id=>String(id).startsWith('v3.')))throw failure('DEVICE_STORAGE_UNAVAILABLE');
        const jobs=await request(s.jobs.getAll());
        if(jobs.some(row=>row.sealed)||await request(s.composers.count()))throw failure('DEVICE_STORAGE_UNAVAILABLE');
        return null;
      });
      if (!keys) {
        const [encryption,index] = await Promise.all([
          crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),
          crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign'])
        ]);
        await keyTx('readwrite',async s=>{
          if (!await request(s.get('device'))) s.add({id:'device',encryption,index,complete:false});
        });
        // Test the actual persistent structured clone before writing any protected data.
        keys=await keyTx('readonly',s=>request(s.get('device')));
      }
      if (keys?.encryption?.extractable!==false||keys?.index?.extractable!==false) throw failure('DEVICE_STORAGE_UNAVAILABLE');
      if (keys.complete) return;
      const fetchKeys=name=>transaction(db,[name],'readonly',s=>request(s[name].getAllKeys()));
      for (const legacyId of await fetchKeys('cache')) {
        if (String(legacyId).startsWith('v3.')) continue;
        const {row,content}=await transaction(db,['cache','content'],'readonly',async s=>({
          row:await request(s.cache.get(legacyId)),content:await request(s.content.get(legacyId))
        }));
        if (!row) continue;
        const id=await opaqueId('cache',legacyId);
        const value=content?await sealValue('cache',row,id,content.value):null;
        await transaction(db,['cache','content'],'readwrite',async s=>{
          if (!await request(s.cache.get(legacyId))) return;
          if (content) {s.cache.put({...row,id});s.content.put({id,value});}
          dropCache(s,row);
        });
      }
      for (const id of await fetchKeys('jobs')) {
        const {row,payload}=await transaction(db,['jobs','payload'],'readonly',async s=>({
          row:await request(s.jobs.get(id)),payload:await request(s.payload.get(id))
        }));
        if (!row||row.sealed) continue;
        const next={...row,sealed:true,fingerprint:await opaqueId('fingerprint',row.fingerprint)};
        if (row.fileName) next.fileName=await sealValue('filename',row,id,row.fileName);
        if (row.result!=null) next.result=await sealValue('receipt',row,id,row.result);
        const value=payload?await sealValue('command',row,id,payload.value):null;
        await transaction(db,['jobs','payload'],'readwrite',async s=>{
          const live=await request(s.jobs.get(id));
          if (!live||live.sealed) return;
          s.jobs.put(next);if (payload) s.payload.put({id,value});
        });
      }
      await keyTx('readwrite',s=>s.put({...keys,complete:true}));
    }
    let opened;
    function open() {
      if (opened) return opened;
      opened = new Promise((resolve,reject) => {
        if (!factory) throw failure('DEVICE_STORAGE_UNAVAILABLE');
        let blocked=false;
        const req = factory.open(options.name || 'MarkRobotPrivateModules_v1',4);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('cryptoKeys')) db.createObjectStore('cryptoKeys',{keyPath:'id'});
          if (!db.objectStoreNames.contains('grantState')) db.createObjectStore('grantState',{keyPath:'id'});
          if (!db.objectStoreNames.contains('composers')) db.createObjectStore('composers',{keyPath:'id'}).createIndex('owner','owner');
          if (db.objectStoreNames.contains('bindings')) return;
          db.createObjectStore('bindings',{keyPath:'owner'});
          for (const name of ['cache','content','jobs','payload']) {
            const store = db.createObjectStore(name,{keyPath:'id'});
            if (name === 'cache' || name === 'jobs') store.createIndex('owner','owner');
            if (name === 'jobs') store.createIndex('intent','intent',{unique:true});
          }
        };
        req.onerror = () => reject(storageError(req.error));
        req.onblocked = () => {blocked=true;reject(failure('DEVICE_STORAGE_BLOCKED'));};
        req.onsuccess = () => {
          const db = req.result;
          if(blocked){db.close();return;}
          db.onversionchange = () => { db.close(); opened = null; };
          prepare(db).then(()=>resolve(db),error=>{db.close();reject(error);});
        };
      }).catch(error => { opened = null; throw storageError(error); });
      return opened;
    }
    // Only IndexedDB requests are awaited inside a transaction. Crypto and network I/O finish outside it.
    async function tx(names,mode,run,guard=()=>{}) {
      return transaction(await open(),['bindings',...names],mode,run,guard);
    }
    async function transaction(db,names,mode,run,guard=()=>{}) {
      guard();
      const stores = [...new Set(names)];
      let transaction;
      try { transaction = db.transaction(stores,mode,mode === 'readwrite' ? {durability:'strict'} : {}); }
      catch (error) {
        if (error.name !== 'TypeError' && !(error instanceof TypeError)) throw storageError(error);
        transaction = db.transaction(stores,mode);
      }
      let value,cause;
      const done = new Promise((resolve,reject) => {
        transaction.oncomplete = () => resolve(value);
        transaction.onabort = () => reject(cause || storageError(transaction.error));
        transaction.onerror = () => {};
      });
      const s = Object.fromEntries(stores.map(name => [name,transaction.objectStore(name)]));
      try { value = await run(s); guard(); }
      catch (error) { cause = storageError(error); try { transaction.abort(); } catch (_) {} }
      return done;
    }
    async function scoped(b,names,mode,run,guard) {
      return tx(names,mode,async s => {
        const live = await request(s.bindings.get(b.owner));
        if (!live || live.seal !== b.seal || live.scope !== b.scope || live.frozen) throw failure('SCOPE_CHANGED',401);
        guard?.();
        return run(s,live);
      },guard);
    }
    const owned = (store,owner) => request(store.index('owner').getAll(owner));
    // A compound key cannot collide with a string principal. Update this
    // estimate in the same transaction as the chunks. Rebuild on eviction
    // or invalidation, not on every 4 MiB write in an open download.
    const chatUsageKey=['large-chat-cache-bytes'];
    function dropCache(s,row) {
      if(row.sentStage)deleteParts(s,row,row.sentStage);
      if(row.largeChatPart&&!s.usageInvalidated){
        s.bindings.delete(chatUsageKey);s.usageInvalidated=true;
      }
      s.cache.delete(row.id);s.content.delete(row.id);
    }
    function dropJob(s,row) { deleteParts(s,row,row.chatStage);s.jobs.delete(row.id); s.payload.delete(row.id); }
    async function quarantine(s,live,reason) {
      const owner=live.owner;
      removeStages(s,live,()=>true);
      for (const row of await owned(s.cache,owner)) dropCache(s,row);
      for (const row of await owned(s.composers,owner)) s.composers.delete(row.id);
      for (const row of await owned(s.jobs,owner)) {
        if (row.status === 'posted') dropJob(s,row);
        else if (row.status !== 'quarantined') s.jobs.put({...row,status:'quarantined',lease:null,errorCode:reason});
      }
    }
    const privateStores = ['cache','content','jobs','payload','grantState','composers'];
    async function bind(identity,guard) {
      return tx(privateStores,'readwrite',async s => {
        const old = await request(s.bindings.get(identity.owner));
        if(old)removeStages(s,old,staleStage);
        if (identity.offlineVerified) {
          if (!old || old.frozen || old.seal!==identity.grantSeal || old.scope!==identity.scope || !old.grantSlot) throw failure('ACCESS_REVALIDATION_REQUIRED',403);
          return {owner:old.owner,scope:old.scope,seal:old.seal};
        }
        if (old && (identity.cloudVersion < old.cloudVersion || identity.localVersion < old.localVersion)) throw failure('SCOPE_CHANGED',401);
        if (old?.frozen && identity.cloudVersion===old.cloudVersion && identity.verifiedAt <= old.frozenAt) throw failure('ACCESS_REVALIDATION_REQUIRED',403);
        if (old && old.scope !== identity.scope && old.cloudVersion === identity.cloudVersion &&
            old.localVersion === identity.localVersion && identity.verifiedAt <= old.verifiedAt) throw failure('ACCESS_REVALIDATION_REQUIRED',403);
        if (old && !old.frozen && old.scope === identity.scope) {
          if (old.verifiedAt < identity.verifiedAt) s.bindings.put({...old,verifiedAt:identity.verifiedAt});
          return {owner:old.owner,scope:old.scope,seal:old.seal};
        }
        if (old) {await quarantine(s,old,'ACCESS_CHANGED');await removeGrant(s,old);}
        const next = {owner:identity.owner,scope:identity.scope,seal:uuid(),cloudVersion:identity.cloudVersion,
          localVersion:identity.localVersion,verifiedAt:identity.verifiedAt,seq:old?.seq||0,versions:{},frozen:false};
        s.bindings.put(next);
        return {owner:next.owner,scope:next.scope,seal:next.seal};
      },guard);
    }
    function revoke(b,reason) {
      return tx(privateStores,'readwrite',async s => {
        const live = await request(s.bindings.get(b.owner));
        if (!live || live.seal !== b.seal) return;
        await quarantine(s,live,reason);await removeGrant(s,live);
        s.bindings.put({...live,seal:uuid(),frozen:true,frozenAt:Math.max(now(),live.verifiedAt)});
      });
    }
    async function removeGrant(s,binding) {
      if (!binding.grantSlot) return;
      const row=await request(s.grantState.get(binding.grantSlot));
      if (row?.seal===binding.seal) s.grantState.delete(binding.grantSlot);
      delete binding.grantSlot;
    }
    function device(candidate,guard) {
      return tx(['grantState'],candidate?'readwrite':'readonly',async s=>{
        const old=await request(s.grantState.get('local-device-v1'));
        if (old||!candidate) return old||null;
        const row={id:'local-device-v1',...candidate};s.grantState.add(row);return row;
      },guard);
    }
    function saveGrant(b,slot,envelope,guard) {
      return scoped(b,['grantState'],'readwrite',async(s,live)=>{
        await removeGrant(s,live);
        s.grantState.put({id:slot,owner:b.owner,scope:b.scope,seal:b.seal,envelope,lastSeen:now()});
        live.grantSlot=slot;s.bindings.put(live);
      },guard);
    }
    function savedGrant(slot,guard) {
      return tx(['grantState'],'readwrite',async s=>{
        const row=await request(s.grantState.get(slot));if (!row) return null;
        const b=await request(s.bindings.get(row.owner));
        if (!b || b.frozen || b.seal!==row.seal || b.scope!==row.scope || b.grantSlot!==slot || now()<row.lastSeen-1000) return null;
        if(now()-row.lastSeen>=1000)s.grantState.put({...row,lastSeen:now()});
        return row;
      },guard);
    }
    async function revokeSlot(slot,reason,guard) {
      return tx(privateStores,'readwrite',async s=>{
        const row=await request(s.grantState.get(slot));if (!row) return false;
        const b=await request(s.bindings.get(row.owner));
        if (!b || b.seal!==row.seal) return false;
        await quarantine(s,b,reason);await removeGrant(s,b);
        s.bindings.put({...b,seal:uuid(),frozen:true,frozenAt:Math.max(now(),b.verifiedAt)});
        return true;
      },guard);
    }
    const roomDraft=row=>row.status==='pending'||(row.chatStage&&['failed','conflict'].includes(row.status));
    async function currentPage(s,live,source,chatRoom) {
      const page=await request(s.cache.get(source.id));
      return page?.seal===live.seal && page.owner===live.owner && page.kind==='page' &&
        (!chatRoom || (page.action==='chat.feed' && page.roomId===chatRoom)) &&
        page.version===(live.versions[page.family]||0) && (page.contentStamp||page.stamp)===source.contentStamp;
    }
    // Sent files reuse their sealed parts. A keyed binding authenticates the
    // destination (account + room + message + asset) and the original stage.
    const sentProof=(b,id,roomId,stage)=>opaqueId('sent-stage',key(b.owner,b.seal,id,roomId,stage.id,stage.count,stage.bytes));
    function partRef(logicalId) {
      if(typeof logicalId!=='string'||!logicalId.includes(',"part",'))return null;
      try {
        const [base,kind,index]=JSON.parse(logicalId);
        if(kind==='part'&&Number.isSafeInteger(index)&&index>=0&&logicalId===key(base,kind,index))return {base,index};
      }catch(_){}
      return null;
    }
    async function read(b,logicalId,family,guard,source) {
      await open();const id=await opaqueId('cache',logicalId);
      const ref=family==='chat'&&partRef(logicalId);
      const sentId=ref&&await opaqueId('sent-chat',ref.base);
      const stores=ref?['cache','content','payload']:['cache','content'];
      const item=await scoped(b,stores,'readwrite',async (s,live) => {
        const version=live.versions[family]||0;
        let row=await request(s.cache.get(id));
        if(!row&&ref)row=await request(s.cache.get(sentId));
        // A missing part may itself be the result of revocation during a download.
        if ((row?.largeChatPart&&!source)||(source&&!await currentPage(s,live,source,row?.largeChatPart&&row.roomId)))
          return {version,sourceChanged:true};
        if (row?.seal !== b.seal) return {version};
        const stage=row.sentStage;
        if(stage&&(!source||!row.largeChatPart||row.id!==sentId||ref.index>=stage.count))return {version};
        const part=stage&&partKey(b,stage.id,ref.index);
        const value=await request(part?s.payload.get(part):s.content.get(id));
        if (!value) return {version};
        if (now() - row.touched > 30000) s.cache.put({...row,touched:now()});
        return {version,row,value:value.value,part};
      },guard);
      if (!item.row) return item;
      const {row,part}=item;
      if(part&&row.proof!==await sentProof(b,sentId,row.roomId,row.sentStage))throw failure('DEVICE_STORAGE_UNAVAILABLE');
      const value=part?await openValue('chat-part',b,key(row.roomId,part),item.value):await openValue('cache',b,id,item.value);
      // Decryption yields. Recheck that no other tab revoked this row meanwhile.
      return scoped(b,['cache'],'readonly',async(s,live)=>{
        const current=await request(s.cache.get(row.id));
        const version=live.versions[family]||0;
        if(source&&!await currentPage(s,live,source,current?.largeChatPart&&current.roomId))
          return {version,sourceChanged:true};
        return current?.stamp===item.row.stamp ? {version,row:current,value} : {version};
      },guard);
    }
    function cacheBytes(rows,largeChatPart) {
      return rows.reduce((sum,row)=>sum+(!!row.largeChatPart===largeChatPart?row.bytes:0),0);
    }
    async function reserveChatBytes(s,record,old,budget) {
      const change=record.bytes-(old?.bytes||0);
      let total=(await request(s.bindings.get(chatUsageKey)))?.bytes+change;
      if(!Number.isSafeInteger(total)||total<record.bytes||total>budget){
        const chunks=(await request(s.cache.getAll())).filter(row=>row.largeChatPart&&row.id!==record.id);
        total=record.bytes+cacheBytes(chunks,true);
        if(total>budget){
          chunks.sort((a,b)=>a.touched-b.touched);
          for(const row of chunks){
            if(total<=budget)break;
            dropCache(s,row);total-=row.bytes;
          }
        }
      }
      s.bindings.put({owner:chatUsageKey,bytes:total});
    }
    // Eviction sees only size/time metadata for the entire origin. Queued payloads are never candidates.
    async function writeCache(b,record,value,{budget,version,previous,rooms,changedRooms,unchanged,source,onStored,preview},guard) {
      await open();
      const id=await opaqueId('cache',record.id);
      const large=record.largeChatPart===true;
      if(large&&(!source||!record.roomId||record.family!=='chat'||record.kind!=='blob'||rooms||changedRooms?.length||
          !Number.isSafeInteger(record.bytes)||record.bytes<value?.blob?.size))return 'omitted';
      record={...record,id};
      // Keep encryption overhead in the eviction budget, while sizing a media file by its actual contents.
      const withinLimit=record.kind==='blob'?value?.blob instanceof Blob&&value.blob.size<=max.blobBytes:record.bytes<=max.pageBytes;
      const fits=value&&record.bytes<=budget&&withinLimit;
      const reuse=unchanged&&record.kind==='page'&&previous;
      const sealed=fits&&!reuse?await sealValue('cache',b,id,value):null;
      let committed;
      const stores=large?['cache','content']:['cache','content','jobs','composers'];
      if(rooms||large)stores.push('payload');
      const status=await scoped(b,stores,'readwrite',async (s,live) => {
        if ((live.versions[record.family]||0) !== version) return 'changed';
        if (source&&!await currentPage(s,live,source,large&&record.roomId)) return 'changed';
        const old = await request(s.cache.get(record.id));
        if ((old?.stamp||null) !== (previous||null)) return 'raced';
        if (old&&!!old.largeChatPart!==large)return 'raced';
        if(large){
          if(!fits)return 'omitted';
          await reserveChatBytes(s,record,old,budget);
          s.content.put({id:record.id,value:sealed});
          committed={...record,owner:b.owner,seal:b.seal,version,stamp:uuid(),touched:now()};
          s.cache.put(committed);
          return 'stored';
        }
        let rows = await request(s.cache.getAll());
        if (rooms) {
          removeStages(s,live,stage=>!rooms.has(stage.roomId));
          const removed = rows.filter(row => row.owner===b.owner && row.roomId && !rooms.has(row.roomId));
          for (const row of removed) dropCache(s,row);
          const removedIds=new Set(removed.map(row=>row.id));
          rows = rows.filter(row => !removedIds.has(row.id));
          const roster=JSON.stringify([...rooms].sort());
          let revoked=!!removed.length || live.roomRoster!==roster;
          if (live.roomRoster!==roster) {
            for (const row of await owned(s.composers,b.owner)) if (!rooms.has(row.roomId)) s.composers.delete(row.id);
          }
          live.roomRoster=roster;
          for (const row of await owned(s.jobs,b.owner)) {
            if (roomDraft(row) && row.rooms?.some(id => !rooms.has(id))) {
              s.jobs.put({...row,status:'quarantined',lease:null,errorCode:'ROOM_ACCESS_CHANGED'}); revoked = true;
            }
          }
          if (revoked) { live.versions.chat = version+1; s.bindings.put(live); }
        }
        if (changedRooms?.length) {
          const affected=new Set(changedRooms);
          rows=rows.filter(row=>{
            if (row.id===record.id||row.owner!==b.owner||row.family!=='chat') return true;
            if (row.action!=='chat.rooms'&&!(row.action==='chat.feed'&&affected.has(row.roomId))) return true;
            dropCache(s,row);return false;
          });
          // In-flight responses based on the old version must revalidate too.
          live.versions.chat=(live.versions.chat||0)+1;s.bindings.put(live);
        }
        // A confirmed roster change or a correction in one conversation only
        // retires its affected pages above. Carry forward still-current feeds
        // from other rooms. Never promote pages invalidated by an earlier write.
        if(record.family==='chat'&&(live.versions.chat||0)!==version){
          for(const row of rows){
            if(row.id!==record.id&&row.owner===b.owner&&row.seal===b.seal&&row.action==='chat.feed'&&
              row.roomId&&row.version===version)s.cache.put({...row,version:live.versions.chat});
          }
        }
        if (!fits) {
          if (old) dropCache(s,old);
          return 'omitted';
        }
        // Ordinary page/preview limits never evict explicitly opened large
        // chat files. Membership and message invalidation still cover both.
        const others = rows.filter(row => !row.largeChatPart&&row.id!==record.id);
        let used = record.bytes + others.reduce((n,row) => n+row.bytes,0), count=others.length+1;
        if (used>budget||count>max.cacheEntries) {
          // Optional photos and previews must not evict offline pages, including
          // the catalog that authorizes the photo.
          const victims=source||preview?others.filter(row=>row.kind==='blob'):others;
          victims.sort((a,c)=>a.touched-c.touched);
          let end=0;
          while (used>budget||count>max.cacheEntries) {
            if (end===victims.length) return 'omitted';
            used-=victims[end++].bytes;count--;
          }
          for (let i=0;i<end;i++) dropCache(s,victims[i]);
        }
        if (!reuse) s.content.put({id:record.id,value:sealed});
        committed={...record,owner:b.owner,seal:b.seal,version:live.versions[record.family]||0,stamp:uuid(),touched:now()};
        if (reuse) committed.contentStamp=old.contentStamp||old.stamp;
        s.cache.put(committed);
        return 'stored';
      },guard);
      if (committed) onStored?.(committed);
      return status;
    }
    async function mirrorKey(b,guard){
      await open();await assert(b,guard);
      const id=await opaqueId('mirror',key(b.owner,b.seal));await assert(b,guard);return id;
    }
    // A local folder copy contains only already-encrypted, currently authorized
    // projections. Its index is sealed too; no CryptoKey, grant or command is exported.
    async function mirrorSnapshot(b,allowed,guard){
      const id=await mirrorKey(b,guard);
      const captured=await scoped(b,['cache','content'],'readonly',async(s,live)=>{
        const records=[];
        for(const row of await owned(s.cache,b.owner)){
          if(row.seal!==b.seal||row.kind!=='page'||row.version!==(live.versions[row.family]||0)||!allowed(row))continue;
          const content=await request(s.content.get(row.id));
          if(content?.value?.iv&&content.value.ciphertext)records.push({row,value:content.value});
        }
        return {versions:JSON.stringify(live.versions),records};
      },guard);
      const check=()=>scoped(b,['cache'],'readonly',async(s,live)=>{
        if(JSON.stringify(live.versions)!==captured.versions)throw failure('PROJECTION_CHANGED');
        for(const {row} of captured.records){
          if(!allowed(row)||(await request(s.cache.get(row.id)))?.stamp!==row.stamp)throw failure('PROJECTION_CHANGED');
        }
      },guard);
      let offset=0;const parts=[],entries=[];
      for(const record of captured.records){
        const {row}=record;let value=record.value;
        if(row.action==='chat.feed'){
          const page=await openValue('cache',b,row.id,value);
          const draftFields=Object.keys(page.prefs||{}).filter(name=>name.startsWith('draft'));
          if(draftFields.length){
            for(const field of draftFields)delete page.prefs[field];
            delete page._deltaState;
            value=await sealValue('cache',b,row.id,page);
          }
        }
        const bytes=value.ciphertext.byteLength;
        entries.push({...row,iv:Array.from(value.iv),offset,bytes});parts.push(value.ciphertext);offset+=bytes;
      }
      const sealed=await sealValue('mirror',b,id,{format:'MarkRobot-local-copy-v1',createdAt:now(),entries,blob:new Blob(parts,{type:'application/octet-stream'})});
      await check();
      return {fileName:'saved-'+id+'.mrc',blob:new Blob(['MRC1',sealed.iv,sealed.ciphertext],{type:'application/octet-stream'}),count:entries.length,assertCurrent:check};
    }
    function evict(b,guard) {
      return scoped(b,['cache','content','payload'],'readwrite',async s => {
        // Reclaim only this principal's clean data after a real browser quota error.
        for (const row of await owned(s.cache,b.owner)) dropCache(s,row);
      },guard);
    }
    async function invalidate(s,live,family,options={}) {
      live.versions[family] = (live.versions[family]||0)+1;
      s.bindings.put(live);
      if (options.blobIds?.length || options.purgeFamily || options.actions?.length) {
        const ids = new Set(options.blobIds||[]);
        for (const row of await owned(s.cache,live.owner)) {
          if (((options.purgeFamily||options.actions?.includes(row.action)) && row.kind==='page' && row.family===family) || (row.kind==='blob' && ids.has(row.fileId))) dropCache(s,row);
        }
      }
    }
    function dirty(b,family,details,guard) {
      return scoped(b,['cache','content','payload'],'readwrite',(s,live)=>invalidate(s,live,family,details),guard);
    }
    async function removeRoom(b,roomId,guard) {
      // Prepare a redacted inbox outside the transaction so other rooms remain available offline.
      const snapshots=await scoped(b,['cache','content'],'readonly',async s=>{
        const inboxes=(await owned(s.cache,b.owner)).filter(row=>row.action==='chat.rooms');
        return Promise.all(inboxes.map(async row=>({row,content:await request(s.content.get(row.id))})));
      },guard);
      const inboxes=new Map();
      for(const {row,content} of snapshots){
        if(!content)continue;
        try{
          const page=await openValue('cache',b,row.id,content.value);
          if(!Array.isArray(page.rooms))continue;
          page.rooms=page.rooms.filter(r=>r.id!==roomId);delete page._deltaState;
          inboxes.set(row.stamp,{value:await sealValue('cache',b,row.id,page),bytes:encoder.encode(JSON.stringify(page)).byteLength});
        }catch(_){/* Drop an unreadable inbox during revocation. */}
      }
      const id=await composerId(b,roomId);
      await scoped(b,['cache','content','jobs','composers','payload'],'readwrite',async(s,live)=>{
        removeStages(s,live,stage=>stage.roomId===roomId);
        const previous=live.versions.chat||0,version=previous+1;
        live.roomRoster=JSON.stringify(JSON.parse(live.roomRoster||'[]').filter(id=>id!==roomId));
        live.versions.chat=version;s.bindings.put(live);s.composers.delete(id);
        for(const row of await owned(s.cache,b.owner)){
          if(row.family!=='chat')continue;
          if(row.roomId===roomId){dropCache(s,row);continue;}
          const next=row.version===previous?version:row.version;
          if(row.action==='chat.rooms'){
            const inbox=inboxes.get(row.stamp);
            if(!inbox){dropCache(s,row);continue;} // A different tab replaced this inbox while encryption ran.
            s.content.put({id:row.id,value:inbox.value});s.cache.put({...row,bytes:inbox.bytes,version:next,stamp:uuid()});
          }else if(next!==row.version)s.cache.put({...row,version:next});
        }
        for(const row of await owned(s.jobs,b.owner)){
          if(roomDraft(row)&&row.rooms?.includes(roomId))s.jobs.put({...row,status:'quarantined',lease:null,errorCode:'ROOM_ACCESS_CHANGED'});
        }
      },guard);
    }
    function checkRoom(live,roomId) {
      if (!live.roomRoster || !JSON.parse(live.roomRoster).includes(roomId)) throw failure('ROOM_ACCESS_CHANGED',403);
    }
    const composerId=(b,roomId)=>opaqueId('composer',key(b.owner,roomId));
    async function composer(b,roomId,guard) {
      await open();const id=await composerId(b,roomId);
      const read=()=>scoped(b,['composers'],'readonly',(s,live)=>{
        checkRoom(live,roomId);return request(s.composers.get(id));
      },guard);
      for(let attempt=0;attempt<3;attempt++){
        const row=await read();if(!row)return null;
        const value=await openValue('composer',b,key(id,row.stamp),row.value);
        if((await read())?.stamp===row.stamp)return {stamp:row.stamp,value};
      }
      throw failure('COMPOSER_CHANGED',409);
    }
    async function sealComposer(b,roomId,stamp,value) {
      const id=await composerId(b,roomId);
      return {id,roomId,owner:b.owner,stamp,value:await sealValue('composer',b,key(id,stamp),value)};
    }
    async function replaceComposer(s,live,row,previous) {
      checkRoom(live,row.roomId);
      const prior=await request(s.composers.get(row.id));
      if((prior?.stamp??null)!==previous)return false;
      s.composers.put(row);return true;
    }
    async function putComposer(b,roomId,previous,stamp,value,guard) {
      await open();const row=await sealComposer(b,roomId,stamp,value);
      return scoped(b,['composers'],'readwrite',(s,live)=>replaceComposer(s,live,row,previous),guard);
    }
    // Use compound keys in the existing payload store. Scalar job keys and
    // previously queued v4 commands retain their exact format. Only a compact
    // staging record is visible during a save, never an incomplete outbox job.
    const partBytes=4*MiB, stageLifetime=60*60*1000;
    const partKey=(b,id,index)=>['chat-part',b.owner,b.seal,id,index];
    function deleteParts(s,b,stage) {
      if(!stage)return;
      const range=options.IDBKeyRange||root.IDBKeyRange;
      if(range)s.payload.delete(range.bound(partKey(b,stage.id,0),partKey(b,stage.id,Number.MAX_SAFE_INTEGER)));
      else for(let i=0;i<stage.count;i++)s.payload.delete(partKey(b,stage.id,i));
    }
    function removeStages(s,live,match) {
      if(!live.chatStages)return;
      const remaining=live.chatStages.filter(stage=>{
        if(!match(stage))return true;
        deleteParts(s,live,stage);return false;
      });
      if(remaining.length===live.chatStages.length)return;
      if(remaining.length)live.chatStages=remaining;
      else delete live.chatStages;
      s.bindings.put(live);
    }
    function dropChatStage(b,id,guard) {
      return scoped(b,['payload'],'readwrite',(s,live)=>removeStages(s,live,stage=>stage.id===id),guard);
    }
    const staleStage=stage=>stage.updatedAt<=now()-stageLifetime;
    // Fingerprints on disk are keyed. Never write the original digest outside
    // the sealed command. The server hashes the same ordered raw part digests.
    const proof=(b,roomId,transfer)=>opaqueId('chat-stage',key(b.owner,b.seal,roomId,transfer.id,transfer.bytes,transfer.digest));
    async function stageChatFile(b,roomId,file,guard,onProgress) {
      if(!(file instanceof Blob)||!Number.isSafeInteger(file.size)||file.size<=8*MiB||!roomId)throw failure('INVALID_MEDIA',422);
      const id=uuid(),bytes=file.size,count=Math.ceil(bytes/partBytes);
      await scoped(b,['payload'],'readwrite',(s,live)=>{
        if(live.roomRoster)checkRoom(live,roomId);
        removeStages(s,live,staleStage);
        const stages=live.chatStages||[];
        if(stages.length>=max.queueEntries)throw failure('DEVICE_QUEUE_FULL');
        stages.push({id,roomId,count:0,updatedAt:now()});
        live.chatStages=stages;s.bindings.put(live);
      },guard);
      try {
        const hashes=new Uint8Array(count*32);
        let transfer;
        for(let index=0;index<count;index++){
          guard?.();
          const offset=index*partBytes,end=Math.min(bytes,offset+partBytes);
          const data=await file.slice(offset,end).arrayBuffer();
          if(data.byteLength!==end-offset)throw failure('DEVICE_DRAFT_DAMAGED');
          const part=partKey(b,id,index);
          const [hash,value]=await Promise.all([
            crypto.subtle.digest('SHA-256',data),
            sealValue('chat-part',b,key(roomId,part),{blob:new Blob([data])})
          ]);
          hashes.set(new Uint8Array(hash),index*32);
          let stamp;
          if(index===count-1){
            const digest=await crypto.subtle.digest('SHA-256',hashes);
            transfer={id,bytes,digest:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')};
            stamp=await proof(b,roomId,transfer);
          }
          await scoped(b,['payload'],'readwrite',(s,live)=>{
            if(live.roomRoster)checkRoom(live,roomId);
            const stage=live.chatStages?.find(item=>item.id===id);
            if(!stage||stage.count!==index)throw failure('DRAFT_UNAVAILABLE');
            s.payload.add({id:part,value});
            stage.count++;stage.updatedAt=now();
            if(stamp)stage.proof=stamp;
            s.bindings.put(live);
          },guard);
          onProgress?.(end,bytes);
        }
        guard?.();
        return transfer;
      }catch(error){
        // A cancelled view cannot supply its old guard. Its seal still has to
        // match, and admitted parts are no longer on this staging list.
        await dropChatStage(b,id).catch(()=>{});
        throw storageError(error);
      }
    }
    function adoptStage(live,draft,fields,transfer,stamp) {
      const stage=live.chatStages?.find(item=>item.id===transfer.id);
      if(!stage||stage.proof!==stamp||stage.count!==Math.ceil(transfer.bytes/partBytes)||
          draft.action!=='chat.sendFile'||draft.family!=='chat'||fields.roomId!==stage.roomId||
          draft.rooms?.length!==1||draft.rooms[0]!==stage.roomId)throw failure('DRAFT_UNAVAILABLE');
      live.chatStages.splice(live.chatStages.indexOf(stage),1);
      if(!live.chatStages.length)delete live.chatStages;
      return {id:stage.id,count:stage.count,bytes:transfer.bytes};
    }
    async function readPart(b,claim,index,leaseMs,guard,recovery) {
      const roomId=claim.rooms?.[0],stage=claim.chatStage;
      if(!stage||!Number.isSafeInteger(index)||index<0||index>=stage.count)throw failure('DEVICE_DRAFT_DAMAGED');
      const part=partKey(b,stage.id,index);
      const check=async(s,live)=>{
        if(live.roomRoster)checkRoom(live,roomId);
        const row=await request(s.jobs.get(claim.id));
        if(!row||row.owner!==b.owner||row.seal!==b.seal||row.action!=='chat.sendFile'||
            row.rooms?.[0]!==roomId||row.chatStage?.id!==stage.id||row.chatStage.bytes!==stage.bytes)
          throw failure('DRAFT_UNAVAILABLE');
        if(recovery){
          if(!['failed','conflict'].includes(row.status))throw failure('DRAFT_UNAVAILABLE');
        }else if(row.status!=='pending'||!row.lease||row.lease.token!==claim.lease?.token||row.lease.until<=now()){
          throw failure('LEASE_LOST',503);
        }
        return row;
      };
      const value=await scoped(b,['jobs','payload'],recovery?'readonly':'readwrite',async(s,live)=>{
        const row=await check(s,live);
        if(!recovery){
          row.lease.until=now()+leaseMs;
          s.jobs.put(row);
        }
        return (await request(s.payload.get(part)))?.value;
      },guard);
      if(!value)throw failure('DEVICE_DRAFT_DAMAGED');
      const {blob}=await openValue('chat-part',b,key(roomId,part),value);
      if(blob?.size!==Math.min(partBytes,stage.bytes-index*partBytes))throw failure('DEVICE_DRAFT_DAMAGED');
      await scoped(b,['jobs'],'readonly',check,guard);
      return blob;
    }
    function readChatPart(b,claim,index,leaseMs,guard) {
      return readPart(b,claim,index,leaseMs,guard,false);
    }
    // Only an explicit recovery request may reassemble a failed attachment.
    // Listing pending messages and reading their captions stay metadata-only.
    async function draftChatBlob(b,id,guard) {
      const {row,payload}=await draft(b,id,guard);
      if(!row.chatStage||row.seal!==b.seal||!['failed','conflict'].includes(row.status)||
         payload.transfer?.id!==row.chatStage.id||payload.transfer.bytes!==row.chatStage.bytes)
        throw failure('DRAFT_UNAVAILABLE');
      const parts=[];
      for(let i=0;i<row.chatStage.count;i++)parts.push(await readPart(b,row,i,0,guard,true));
      return new Blob(parts,{type:payload.fields.mime});
    }
    async function enqueue(b,draft,payload,budget,guard,consume) {
      await open();
      const id=uuid(),transfer=payload.transfer;
      const identity=transfer?key(draft.fingerprint,transfer.bytes,transfer.digest):draft.fingerprint;
      const [protectedPayload,fingerprint,fileName,marker,stamp]=await Promise.all([
        sealValue('command',b,id,payload),opaqueId('fingerprint',identity),
        draft.fileName?sealValue('filename',b,id,draft.fileName):null,
        consume?sealComposer(b,payload.fields.roomId,draft.commandKey,{kind:'sent',revision:payload.fields.draftRevision??null}):null,
        transfer?proof(b,payload.fields.roomId,transfer):null
      ]);
      draft={...draft,fingerprint,fileName};
      const stored=await scoped(b,marker?['jobs','payload','composers']:['jobs','payload'],'readwrite',async (s,live) => {
        if(draft.family==='chat'&&live.roomRoster)for(const roomId of draft.rooms||[])checkRoom(live,roomId);
        const intent = key(b.owner,draft.commandKey), prior = await request(s.jobs.index('intent').get(intent));
        if (prior) {
          if (prior.fingerprint!==draft.fingerprint || prior.action!==draft.action) throw failure('IDEMPOTENCY_MISMATCH',409);
          if (prior.seal!==b.seal || prior.status==='quarantined') throw failure('DRAFT_REVIEW_REQUIRED',409);
          return prior;
        }
        const rows = await request(s.jobs.getAll());
        const pending = rows.filter(row => row.status!=='posted');
        if (pending.length >= max.queueEntries || draft.bytes>max.commandBytes ||
            pending.reduce((n,row) => n+row.bytes,draft.bytes)>budget) throw failure('DEVICE_QUEUE_FULL');
        const receipts = rows.filter(row => row.status==='posted').sort((a,c) => c.finishedAt-a.finishedAt);
        for (const [i,row] of receipts.entries()) if (i>=max.receipts-1 || now()-row.finishedAt>max.receiptAge) dropJob(s,row);
        const row = {...draft,id,sealed:true,owner:b.owner,scope:b.scope,seal:b.seal,intent,
          ordinal:++live.seq,createdAt:now(),attempts:0,nextAt:0,lease:null,status:'pending'};
        if(transfer)row.chatStage=adoptStage(live,draft,payload.fields,transfer,stamp);
        if(marker) await replaceComposer(s,live,marker,consume.previous);
        s.bindings.put(live); s.jobs.add(row); s.payload.add({id:row.id,value:protectedPayload});
        return row;
      },guard);
      return restoreJob(stored,b,guard);
    }
    async function restoreJob(row,b,guard,withReceipt=true) {
      if (!row||(!row.fileName&&(!withReceipt||row.result==null))) return row;
      const fileName=row.fileName?await openValue('filename',row,row.id,row.fileName):null;
      const result=withReceipt&&row.result!=null?await openValue('receipt',row,row.id,row.result):undefined;
      await assert(b,guard);
      return {...row,fileName,result};
    }
    async function list(b,guard) {
      const rows=await scoped(b,['jobs'],'readonly',s=>owned(s.jobs,b.owner),guard);
      return Promise.all(rows.map(row=>restoreJob(row,b,guard,false)));
    }
    async function job(b,id,guard) {
      const row=await scoped(b,['jobs'],'readonly',async s=>{
        const row=await request(s.jobs.get(id));
        return row?.owner===b.owner ? row : null;
      },guard);
      return restoreJob(row,b,guard);
    }
    async function draft(b,id,guard) {
      const item=await scoped(b,['jobs','payload'],'readonly',async s=>{
        const row=await request(s.jobs.get(id));
        if (!row || row.owner!==b.owner || row.status==='posted') throw failure('DRAFT_UNAVAILABLE');
        return {row,payload:(await request(s.payload.get(id)))?.value};
      },guard);
      item.payload=await openValue('command',item.row,item.row.id,item.payload);
      await assert(b,guard);return item;
    }
    function discard(b,id,guard) {
      return scoped(b,['jobs','payload'],'readwrite',async s=>{
        const row=await request(s.jobs.get(id));
        if (!row || row.owner!==b.owner || !['quarantined','conflict','failed'].includes(row.status)) throw failure('DRAFT_UNAVAILABLE');
        dropJob(s,row);
      },guard);
    }
    async function claim(b,leaseMs,guard,textOnly=false) {
      const item=await scoped(b,['jobs','payload'],'readwrite',async s=>{
        const pending=(await owned(s.jobs,b.owner)).filter(item=>item.seal===b.seal && item.status==='pending')
          .sort((a,c)=>a.ordinal-c.ordinal);
        let row=pending[0];
        // Only independent text can pass a multipart attachment. All ordinary
        // commands, file dependencies and the text lane itself retain FIFO.
        if(textOnly){
          if(!row?.chatStage)return {};
          row=pending.find(r=>r.action==='chat.send'&&r.origin==='chat.view'&&r.plainText===true&&!r.poll);
        }
        if (!row) return {};
        const due=Math.max(row.nextAt,row.lease?.until||0);
        if (due>now()) return {due};
        const lease={token:uuid(),until:now()+leaseMs};
        const value=await request(s.payload.get(row.id));
        if (!value) throw failure('DEVICE_DRAFT_DAMAGED');
        s.jobs.put({...row,lease});
        return {row:{...row,lease},payload:value.value};
      },guard);
      if (item.row) {
        item.payload=await openValue('command',item.row,item.row.id,item.payload);
        if(item.payload.transfer?.id!==item.row.chatStage?.id||item.payload.transfer?.bytes!==item.row.chatStage?.bytes)
          throw failure('DEVICE_DRAFT_DAMAGED');
        await assert(b,guard);
      }
      return item;
    }
    async function sentManifest(b,claim,outcome,target) {
      const stage=claim.chatStage,receipt=outcome.result;
      if(!target||!stage||claim.action!=='chat.sendFile'||outcome.status!=='posted'||!receipt?.id||
          receipt.expiresAt||receipt.deleted||receipt.queued||!Number.isSafeInteger(target.budget))return null;
      const roomId=claim.rooms[0],bytes=stage.bytes+stage.count*512;
      if(bytes>target.budget||stage.count!==Math.ceil(stage.bytes/partBytes))return null;
      const asset=JSON.parse(target.id)?.[4];
      if(typeof asset!=='string'||!asset||target.id!==key(b.owner,'chat-media',roomId,String(receipt.id),asset)||
          (receipt.keepAssetId&&receipt.keepAssetId!==asset)||(receipt.asset?.id&&receipt.asset.id!==asset))return null;
      const id=await opaqueId('sent-chat',target.id);
      return {id,roomId,kind:'blob',family:'chat',owner:b.owner,seal:b.seal,largeChatPart:true,
        sentStage:stage,proof:await sentProof(b,id,roomId,stage),bytes,stamp:uuid(),touched:now(),cachedAt:now()};
    }
    async function settle(b,claim,outcome,guard,target) {
      const manifest=target&&await sentManifest(b,claim,outcome,target).catch(()=>null);
      if (outcome.result!=null) outcome={...outcome,result:await sealValue('receipt',b,claim.id,outcome.result)};
      const commit=keep=>scoped(b,['jobs','payload','cache','content'],'readwrite',async (s,live)=>{
        const row=await request(s.jobs.get(claim.id));
        if (row?.status!=='pending'||row.owner!==b.owner||row.seal!==b.seal||row.lease?.token!==claim.lease.token) return null;
        const next={...row,...outcome,attempts:row.attempts+1,lease:null};
        if (outcome.status==='posted') {
          // Hand ownership of the ciphertext to one cache index entry in
          // the receipt transaction. No copying, and no per-part write loop.
          if(keep&&row.rooms?.[0]===manifest.roomId&&row.chatStage?.id===manifest.sentStage.id&&
              row.chatStage.count===manifest.sentStage.count&&row.chatStage.bytes===manifest.sentStage.bytes&&
              !await request(s.cache.get(manifest.id))){
            if(live.roomRoster)checkRoom(live,manifest.roomId);
            await reserveChatBytes(s,manifest,null,target.budget);
            s.cache.add(manifest);
          }else deleteParts(s,row,row.chatStage);
          delete next.chatStage;
          s.payload.delete(row.id);
          next.bytes=0; next.finishedAt=now();
          const receipts=(await request(s.jobs.getAll())).filter(r=>r.status==='posted').sort((a,c)=>c.finishedAt-a.finishedAt);
          for (const [i,prior] of receipts.entries()) if(i>=max.receipts-1 || now()-prior.finishedAt>max.receiptAge) dropJob(s,prior);
          await invalidate(s,live,row.family);
        }
        s.jobs.put(next);
        return next;
      },guard);
      let updated;
      try{updated=await commit(!!manifest);}
      catch(error){
        // Cache admission is optional. An aborted write leaves the pending
        // command intact and the receipt can retire it without any cache copy.
        if(!manifest||!['DEVICE_STORAGE_FULL','DEVICE_STORAGE_UNAVAILABLE'].includes(error.code))throw error;
        updated=await commit(false);
      }
      return restoreJob(updated,b,guard);
    }
    const assert=(b,guard)=>scoped(b,[],'readonly',()=>true,guard);
    const version=(b,family,guard)=>scoped(b,[],'readonly',(_,live)=>live.versions[family]||0,guard);
    const cacheUsage=(largeChatPart=false)=>tx(['cache'],'readonly',async s=>cacheBytes(await request(s.cache.getAll()),largeChatPart));
    return Object.freeze({open,bind,revoke,device,saveGrant,savedGrant,revokeSlot,assert,version,read,writeCache,cacheUsage,mirrorKey,mirrorSnapshot,evict,dirty,removeRoom,composer,putComposer,enqueue,list,job,draft,discard,claim,settle,
      stageChatFile,dropChatStage,readChatPart,draftChatBlob,limits:max});
  }
  return Object.freeze({create,limits,key,failure});
});
