/* Worker production and team-ledger adapter. Store before dispatch, never infer
   failure from a missing acknowledgement. Runs only in an authorized app session. */
(function(root){
  'use strict';
  const fail=(code,status=0)=>Object.assign(Error(code),{code,status,local:true});
  const id=value=>JSON.stringify(value),uid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
  const teamKey=q=>id([q.leaderId||'',q.period]);
  const methods=new Set(['summary','products','product','team','teamRecord','record']);
  const terminal=new Set(['CONFLICT','INVALID_PAID_PERIOD','INVALID_FINANCE_INPUT','INVALID_ATTENDANCE',
    'INVALID_CURRENCY','INVALID_ATTENDANCE_REVERSAL','IDEMPOTENCY_MISMATCH','INVALID_EMPLOYEE','PERIOD_LOCKED']);
  const denied=e=>[401,403].includes(e?.status)||['AUTH_REQUIRED','ACCESS_DENIED','SESSION_REVOKED','APP_ACCESS_DENIED'].includes(e?.code);
  const temporary=e=>!denied(e)&&!terminal.has(e?.code)&&
    ([408,425,429].includes(e?.status)||e?.status>=500||e?.status===0&&!e?.local||
      ['NETWORK','OFFLINE','TIMEOUT','FETCH_FAILED','REQUEST_TIMEOUT','SERVICE_UNAVAILABLE'].includes(e?.code)||e instanceof TypeError);
  function checkTeam(q,raw,readOnly){
    if(!raw||raw.readOnly!==readOnly||q.period!==raw.period||!uid(raw.version)||!uid(raw.leaderId)||
       (readOnly&&raw.leaderId!==q.leaderId)||!Array.isArray(raw.members)||!Array.isArray(raw.items)||
       !raw.members.every(m=>uid(m.id))||raw.items.some(r=>r.employeeId!==q.employeeId||!uid(r.id)))
      throw fail('INVALID_RESPONSE');
    return raw;
  }
  function mergeTeam(data,q,raw){
    const key=teamKey(q),{offlineItems,items,...base}=raw;
    const teams=data.teams??={},old=teams[key],details={};
    // A single employee's response also carries new roster totals. Reuse other
    // statements only if the beneficiary and last movement have not changed.
    if(old&&old.base.leaderId===raw.leaderId&&old.base.scopeVersion===raw.scopeVersion){
      const before=new Map(old.base.members.map(m=>[m.id,m]));
      for(const m of raw.members){
        const prior=before.get(m.id);
        if(prior&&old.details[m.id]&&(old.base.version===base.version||
          ('lastCommandId' in m&&m.lastCommandId===prior.lastCommandId)))details[m.id]=old.details[m.id];
      }
    }
    if(Array.isArray(offlineItems)){
      for(const m of raw.members)details[m.id]=[];
      for(const row of offlineItems){
        if(!details[row.employeeId]||!uid(row.id)||!row.day?.startsWith(q.period+'-'))throw fail('INVALID_RESPONSE');
        details[row.employeeId].push(row);
      }
    }
    if(q.employeeId)details[q.employeeId]=items;
    teams[key]={base,details};
  }
  // Re-evaluate the visible employee statement inside every encrypted CAS
  // attempt. Two tabs can submit different UUIDs against the same old balance.
  function checkDraft(month,member,command,preview,prior){
    const {employeeId,period,kind,day}=command;
    const pending=prior.filter(j=>j.command.period===period&&j.state==='pending');
    const last=pending.at(-1)?.command.commandId??member.lastCommandId??null;
    if(Object.hasOwn(preview,'seenCommandId')&&preview.seenCommandId!==last)throw fail('CONFLICT');
    const model=preview.row.model;
    const once=kind==='earn'&&(model==='daily'||model==='monthly');
    if(!once&&kind!=='void')return;
    const rows=new Map((month.details[employeeId]||[]).map(row=>[row.id,row]));
    const voids=new Set();
    for(const job of pending){
      const row=job.preview.row;
      if(row.kind==='void')voids.add(row.targetId);
      else if(!rows.has(row.id))rows.set(row.id,row);
    }
    const valid=row=>row&&!row.voided&&!voids.has(row.id);
    if(kind==='void'){
      const target=rows.get(command.targetId);
      if(!valid(target)||!['earn','advance','payment'].includes(target.kind))throw fail('CONFLICT');
    }else{
      if(!month.details[employeeId])throw fail('OFFLINE_MISSING');
      for(const row of rows.values()){
        if(valid(row)&&row.kind==='earn'&&row.model===model&&(model==='monthly'||row.day===day))throw fail('CONFLICT');
      }
    }
  }
  function localTeam(snapshot,q,cached){
    const month=snapshot.data.teams?.[teamKey(q)];
    if(!month)throw fail('OFFLINE_MISSING');
    const {base,details}=month,items=details[q.employeeId]||[];
    if(q.employeeId&&!base.members.some(m=>m.id===q.employeeId))throw fail('OFFLINE_MISSING');
    const pending=snapshot.queue.filter(j=>j.kind==='teamRecord'&&j.command.period===q.period&&
      j.preview.leaderId===base.leaderId&&!details[j.command.employeeId]?.some(row=>row.id===j.command.commandId));
    const productionPending=snapshot.queue.filter(j=>j.kind==='record'&&j.state==='pending'&&j.command.day.startsWith(q.period+'-')&&j.preview.teamLeaderId===base.leaderId);
    return {...base,items,_offline:{cached,pending,productionPending,partial:!!q.employeeId&&!details[q.employeeId]}};
  }
  function summary(snapshot,cached){
    const raw=snapshot.data.summary;
    if(!raw)throw fail('OFFLINE_MISSING');
    const pending=snapshot.queue.filter(j=>j.kind==='record'&&!raw.items?.some(row=>row.id===j.command.commandId));
    return {...raw,_offline:{cached,pending}};
  }
  const slotOf=(version,key)=>id([version,key]);
  // Never persist an expiring signed media URL. A missing preview must not
  // block material or barcode entry. Only the workspace storage origin is used.
  async function offlineImage(image,endpoint,signal){
    if(!image||/^data:image\/(png|jpeg|webp);base64,/.test(image))return image||null;
    const ctrl=new AbortController(),abort=()=>ctrl.abort();
    const timer=setTimeout(abort,4500);
    signal?.addEventListener('abort',abort,{once:true});
    try{
      const url=new URL(image);
      if(url.origin!==new URL(endpoint).origin||!url.pathname.startsWith('/storage/v1/object/sign/'))return null;
      const response=await root.fetch(url,{signal:ctrl.signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
      const type=response.headers.get('content-type')?.split(';')[0];
      if(!response.ok||!/^image\/(png|jpeg|webp)$/.test(type)||!response.body||+response.headers.get('content-length')>4194304)return null;
      const reader=response.body.getReader(),chunks=[];let n=0;
      for(;;){
        const {done,value}=await reader.read();if(done)break;
        n+=value.length;if(n>4194304){await reader.cancel();return null;}
        chunks.push(value);
      }
      const blob=new Blob(chunks,{type});
      if(n<=524288)return await new Promise(resolve=>{
        const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=()=>resolve(null);f.readAsDataURL(blob);
      });
      const bitmap=await createImageBitmap(blob,{resizeWidth:512,resizeQuality:'high'});
      try{
        if(bitmap.height>2048)return null;
        const canvas=root.document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
        canvas.getContext('2d').drawImage(bitmap,0,0);return canvas.toDataURL('image/jpeg',.82);
      }finally{bitmap.close();}
    }catch{return null;}
    finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  }
  let device;
  function open({app,client,isCurrent,signal,readOnly=false,store,identity}){
    if(!['chat','mark','accounting','showroom'].includes(app)||!client?.getSnapshot||
       !readOnly&&(!root.WFOfflineOwnerGrant?.remoteBinding||!client.getConfig)||!root.WFModuleStore)return;
    const db=store||(device??=root.WFModuleStore.create());
    if(!db.workRead)return;
    const access=root.WFAccountAccess;
    const endpoint=client.getConfig?.().endpoint;
    const identify=()=>{
      const now=client.getSnapshot(),a=now.currentAccount;
      if(!(now.authenticated||now.offlineVerified)||!now.workspaceId||!a||a.status!=='active'||now.userId!==a.id||
         (a.role==='owner')!==readOnly||a.role==='customer'||a.expiresAt&&!(Date.parse(a.expiresAt)>Date.now())||
         now.offlineVerified&&now.offlineExpiresAt&&now.offlineExpiresAt<=Date.now()||
         !access?.appAllowed?.(app))return null;
      if(identity)return identity(now);
      if(now.mode!=='remote'||!endpoint||access.service!==client||!Array.isArray(a.permissions))return null;
      return {...root.WFOfflineOwnerGrant.remoteBinding(endpoint,now.workspaceId,a,now.lastVerifiedAt||0),
        offlineVerified:!!now.offlineVerified,grantSeal:now.grantSeal};
    };
    const initial=identify();
    if(!initial)return;
    function guard(){
      if(signal.aborted||!isCurrent()||identify()?.scope!==initial.scope)throw fail('STALE_CONTEXT',401);
      if(access.isRevalidating?.())throw fail('SESSION_CHECKING');
    }
    function online(){return root.navigator.onLine!==false&&!root.document.hidden&&client.getSnapshot().authenticated===true&&!access.isRevalidating?.();}
    async function storage(fn){
      try{return await fn();}catch(e){
        if(denied(e)||['OFFLINE_MISSING','SESSION_CHECKING','CONFLICT','INVALID_RESPONSE','IDEMPOTENCY_MISMATCH'].includes(e?.code))throw e;
        throw fail('OFFLINE_STORAGE');
      }
    }
    async function current(){
      guard();
      const stamp=identify();
      const b=await db.bind(stamp,guard);
      b.saved=!!stamp.offlineVerified;
      return {b,...await db.workRead(b,app,guard)};
    }
    // Crypto runs outside the IDB transaction. CAS protects both simultaneous
    // tabs and the network-completion versus foreground-save race.
    let writes=Promise.resolve();
    function change(update,product){
      const commit=async()=>{
        for(let attempt=0;attempt<12;attempt++){
          const snap=await current();
          if(update(snap)===false)return snap;
          if(await db.workCommit(snap.b,app,snap.stamp,snap.queue,snap.data,guard,product))return snap;
        }
        throw fail('OFFLINE_STORAGE');
      };
      const next=writes.then(()=>storage(commit));
      writes=next.catch(()=>{});return next;
    }
    async function contact(method,body={},parent){
      const controller=new AbortController(),abort=()=>controller.abort();
      let expired=false;
      const check=()=>{
        guard();if(!online()||parent?.aborted||controller.signal.aborted)throw fail('NETWORK');
      };
      signal.addEventListener('abort',abort,{once:true});parent?.addEventListener('abort',abort,{once:true});
      let timer;
      try{
        check();
        const value=await Promise.race([client.request('workerPiecework.'+method,{...body,app},
          {authenticated:true,signal:controller.signal,assertAuthorized:check}),
          new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;abort();reject(fail('TIMEOUT'));},15000);})]);
        check();return value;
      }catch(e){if(expired)throw fail('TIMEOUT');throw e;}
      finally{clearTimeout(timer);signal.removeEventListener('abort',abort);parent?.removeEventListener('abort',abort);}
    }
    let warmed='';
    function warmMonth(snap){
      const leader=snap.data.summary?.teamLeaderId;
      if(!uid(leader)||!uid(snap.data.summary.offlineVersion)||!online())return;
      const now=new Date(),period=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
      const key=id([leader,period,snap.data.summary.version]);
      if(warmed===key||snap.queue.some(j=>j.kind==='teamRecord'&&j.command.period===period))return;
      warmed=key;
      // Prepare the leader's current roster once per launch, even before opening it.
      read('team',{period},{signal}).catch(()=>{warmed='';});
    }
    async function read(method,q,opts){
      const auth=()=>{guard();opts.assertAuthorized?.();if(opts.signal?.aborted)throw fail('STALE_CONTEXT');};
      auth();
      const snap=await storage(current);
      const version=snap.data.summary?.version;
      const local=async()=>{
        const latest=await storage(current);auth();
        if(method==='summary')return summary(latest,true);
        if(method==='team')return localTeam(latest,q,true);
        const {catalog={},summary:terms}=latest.data;
        if(!terms?.enabled||terms.fields?.model==='hidden'||!terms.productsAvailable)throw fail('OFFLINE_MISSING');
        if(method==='products'){
          const text=(q.search||'').toLowerCase().trim(),start=q.offset||0;
          const rows=Object.values(catalog).filter(p=>p.ready&&[p.name,p.barcode].some(v=>v?.toLowerCase().includes(text)));
          rows.sort((a,b)=>Number(!!text&&b.barcode?.toLowerCase()===text)-Number(!!text&&a.barcode?.toLowerCase()===text)||a.name.localeCompare(b.name));
          return {items:rows.slice(start,start+25),more:rows.length>start+25,_offline:{cached:true}};
        }
        if(!catalog[id(q.productId)]?.ready)throw fail('OFFLINE_MISSING');
        const detail=await storage(()=>db.workProduct(latest.b,app,slotOf(terms.version,q.productId),guard));
        auth();if(!detail)throw fail('OFFLINE_MISSING');
        return {...detail,_offline:{cached:true}};
      };
      // Until the server acknowledges the FIFO prefix, use its last *known*
      // base. A partial online snapshot could already contain the lost receipt.
      if(method==='team'&&snap.data.teams?.[teamKey(q)]&&snap.queue.some(j=>j.kind==='teamRecord'&&j.state==='pending'&&j.command.period===q.period)){
        if(!active&&!timer&&online())wake();return local();
      }
      if(!online()){if(opts.prepare)throw fail('NETWORK');return local();}
      let value;
      try{value=await contact(method,q,opts.signal);auth();}
      catch(e){
        if(denied(e)&&!opts.signal?.aborted&&e.code!=='STALE_CONTEXT'){
          await change(({data})=>{
            if(method==='team')delete data.teams?.[teamKey(q)];
            else {delete data.summary;delete data.teams;delete data.catalog;}
          }).catch(()=>{});
        }
        auth();if(opts.prepare||!temporary(e))throw e;
        return local();
      }
      if(method==='summary'){
        if(!value||typeof value.enabled!=='boolean'||value.enabled&&(!uid(value.version)||!Array.isArray(value.items)))throw fail('INVALID_RESPONSE');
        const out=await change(({data,queue})=>{
          if(!value.enabled||value.version!==data.summary?.version){delete data.teams;delete data.catalog;warmed='';}
          data.summary=value;
          const confirmed=new Set(value.items?.map(i=>i.id));
          for(let i=queue.length-1;i>=0;i--)if(queue[i].kind==='record'&&queue[i].wire&&confirmed.has(queue[i].command.commandId))queue.splice(i,1);
        });
        auth();if(value.enabled){warmMonth(out);if(out.queue.some(j=>j.state==='pending')&&!active&&!timer)wake();}
        return summary(out,false);
      }
      if(method==='team'){
        checkTeam(q,value,readOnly);
        const out=await change(s=>{
          if(s.queue.some(j=>j.kind==='teamRecord'&&j.state==='pending'&&j.command.period===q.period))return false;
          if(s.data.teams?.[teamKey(q)]?.base.version!==snap.data.teams?.[teamKey(q)]?.base.version)return false;
          if(!readOnly&&s.data.summary?.version!==version)throw fail('CONFLICT');
          mergeTeam(s.data,q,value);
        });
        auth();return localTeam(out,q,false);
      }
      const product=method==='product';
      if(!version||product&&(!value||id(value.id)!==id(q.productId)||!uid(value.productVersion))||
        !product&&!Array.isArray(value?.items))throw fail('INVALID_RESPONSE');
      const image=product?await offlineImage(value.image,endpoint,opts.signal):null;
      auth();
      await change(({data})=>{
        if(data.summary?.version!==version)throw fail('CONFLICT');
        const map=data.catalog??={};
        for(const row of product?[value]:value.items){
          const key=id(row.id);
          map[key]={id:row.id,name:row.name,barcode:row.barcode??map[key]?.barcode??'',ready:product||!!map[key]?.ready};
        }
      },product?{slot:slotOf(version,value.id),value:{...value,image}}:null);
      auth();return product?{...value,image:image||value.image}:value;
    }
    const listeners=new Set();
    let active,timer,backoff=0,again=false,channel;
    function notify(publish=true){
      if(signal.aborted)return;
      if(publish)try{channel?.postMessage('updated');}catch{}
      for(const fn of listeners)try{fn();}catch{}
    }
    const find=(snap,commandId)=>snap.queue.find(j=>j.command.commandId===commandId);
    const match=(a,b)=>a.employeeId&&a.employeeId===b.employeeId;
    function checkBasis(job,view){
      const p=job.preview,c=job.command,m=view.members.find(m=>m.id===c.employeeId);
      if(!m?.active||p.leaderId!==view.leaderId||p.currency!==view.currency||p.scopeVersion!==view.scopeVersion||
        ((!uid(p.scopeVersion)||!Object.hasOwn(m,'lastCommandId'))&&c.version!==view.version)||
        (m.lastCommandId??null)!==job.after)throw fail('CONFLICT');
      if(c.kind==='earn'){
        const rate=view.items.find(r=>r.kind==='rate'&&!r.voided&&r.day<=c.day)||
          (view.items.some(r=>r.kind==='rate')?{model:m.openingModel,rate:m.openingRate}:m);
        const money=v=>String(v).replace(/(\.\d*?[1-9])0+$|\.0+$/,'$1');
        if(rate.model!==p.row.model||money(rate.rate)!==money(p.row.rate))throw fail('CONFLICT');
      }
      if(c.kind==='void'&&!view.items.some(r=>r.id===c.targetId&&!r.voided))throw fail('CONFLICT');
    }
    async function post(job){
      const {command:c,kind}=job,cid=c.commandId,team=kind==='teamRecord';
      const query=team?{period:c.period,employeeId:c.employeeId}:null;
      const ledger=async()=>checkTeam(query,await contact('team',query),false);
      // Reconcile the original receipt first. A dropped reply may be older than
      // the worker's last 30 entries; only replay the same persisted envelope.
      let before;
      if(team){
        before=await ledger();
        if(job.wire&&before.items.some(r=>r.id===cid))return {receipt:{id:cid},ledger:before,query};
      }else if(job.wire){
        const fresh=await contact('summary');
        const item=fresh.items?.find(r=>r.id===cid);
        if(item)return {receipt:item};
        if(!fresh.enabled)throw fail('ACCESS_DENIED',403);
      }
      if(!job.wire){
        if(team)checkBasis(job,before);
        const locked=await change(s=>{
          const row=find(s,cid);
          if(!row||row.state!=='pending'||row.wire)return false;
          row.wire={...row.command,version:team?before.version:row.permit||c.version};
        });
        job=find(locked,cid);
      }
      if(!job?.wire||job.state!=='pending')return null;
      const receipt=await contact(kind,job.wire);
      if(receipt?.id!==cid||!team&&(receipt.day!==c.day||Number(receipt.quantity)!==c.quantity||
         typeof receipt.value!=='string'||typeof receipt.unit!=='string'))throw fail('INVALID_RECEIPT');
      if(!team)return {receipt};
      const view=await ledger();
      if(!view.items.some(r=>r.id===cid))throw fail('INVALID_RECEIPT');
      return {receipt,ledger:view,query};
    }
    function wake(delay=120){
      if(readOnly||signal.aborted)return;
      clearTimeout(timer);
      timer=setTimeout(()=>{timer=null;flush().catch(()=>{});},delay);
    }
    async function pump(){
      const receipts=new Map();
      let refreshed=false,pause=false;
      try{
        // Yield between batches even on a fast connection.
        for(let n=0;n<20;n++){
          if(!online())break;
          const snap=await storage(current);
          const job=snap.queue.find(j=>j.state==='pending');
          if(!job){backoff=0;break;}
          const c=job.command,cid=c.commandId;
          try{
            const result=await post(job);
            if(!result)continue;
            await change(s=>{
              const row=find(s,cid);if(!row)return false;
              if(result.ledger){
                if(s.data.summary?.teamLeaderId===result.ledger.leaderId)mergeTeam(s.data,result.query,result.ledger);
              }
              else if(s.data.summary?.enabled){
                const terms=s.data.summary;
                terms.items=[result.receipt,...terms.items.filter(r=>r.id!==cid)].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,30);
              }
              s.queue.splice(s.queue.indexOf(row),1);
            });
            receipts.set(cid,result.receipt);backoff=0;refreshed=true;
          }catch(e){
            if(!terminal.has(e.code)&&!(e.status===400&&!e.local)){
              if(denied(e)){
                // A removed beneficiary must not pin unrelated wages or production.
                // Require a fresh, authorized roster to distinguish a transfer
                // from a revoked session. Never bypass a global denial.
                if(job.kind!=='teamRecord'||e.code!=='ACCESS_DENIED')break;
                const profile=await contact('summary');
                if(!profile.enabled)break;
                if(profile.teamLeaderId===job.preview.leaderId){
                  const q={period:c.period};
                  const roster=checkTeam(q,await contact('team',q),false);
                  if(roster.members.some(m=>m.id===c.employeeId&&m.active)&&
                     roster.scopeVersion===job.preview.scopeVersion)break;
                }
                e=fail('CONFLICT');
              }else {pause=true;break;}
            }
            await change(s=>{
              const row=find(s,cid);if(!row)return false;
              // An unresolved rate or payment invalidates the assumptions of
              // later commands for that worker, never those of other workers.
              for(const j of s.queue.slice(s.queue.indexOf(row))){
                if(j!==row&&!match(c,j.command))continue;
                j.state='review';j.errorCode=j===row?e.code:'CONFLICT';
              }
            });
            refreshed=true;
          }
          if(n===19)again=true;
        }
      }catch(e){pause=!denied(e);}
      finally{
        if(refreshed)notify();
        if(pause&&online())wake(Math.min(60000,1200*2**Math.min(6,backoff++))*(1+Math.random()*.2));
        else if(again&&online())wake();
        again=false;
      }
      return receipts;
    }
    function flush(){
      if(readOnly||signal.aborted||!online())return Promise.resolve(new Map());
      if(active)return active;
      clearTimeout(timer);timer=null;
      // An IDB CAS still elects one immutable wire request on engines without Web Locks.
      const locks=root.navigator.locks;
      const result=locks?.request?locks.request('wow-production:'+app,{signal},pump):pump();
      active=result.catch(()=>{if(!signal.aborted)wake(3000);return new Map();}).finally(()=>{active=null;});
      return active;
    }
    async function write(method,command,opts){
      const team=method==='teamRecord',preview=team?opts.teamPreview:opts.productionPreview;
      const cid=command.commandId;
      if(!uid(cid)||!uid(command.version)||!preview||team&&(!uid(command.employeeId)||preview.row?.id!==cid))throw fail('INVALID_RESPONSE');
      opts.assertAuthorized?.();
      let posted;
      await change(s=>{
        opts.assertAuthorized?.();
        posted=null;
        const prior=find(s,cid);
        if(prior){
          if(id(prior.command)!==id(command))throw fail('IDEMPOTENCY_MISMATCH');
          return false;
        }
        const data=s.data,terms=data.summary;
        if(!terms?.enabled)throw fail('OFFLINE_MISSING');
        const job={command,kind:method,preview,state:'pending',createdAt:Date.now()};
        if(team){
          const month=data.teams?.[teamKey(command)],base=month?.base;
          const member=base?.members.find(m=>m.id===command.employeeId);
          if(!member?.active||base.readOnly||base.leaderId!==preview.leaderId||base.scopeVersion!==preview.scopeVersion||
             terms.teamLeaderId!==base.leaderId||base.currency!==preview.currency)throw fail('CONFLICT');
          const saved=month.details[command.employeeId]?.find(row=>row.id===cid);
          if(saved){
            const amount=v=>String(v).replace(/(\.\d*?[1-9])0+$|\.0+$/,'$1');
            if(saved.kind!==command.kind||saved.day!==command.day||(saved.note||'')!==(command.note||'')||
              command.amount!=null&&amount(saved.amount)!==amount(command.amount)||
              command.kind==='rate'&&(saved.model!==command.model||amount(saved.rate)!==amount(command.rate))||
              command.kind==='earn'&&Number(saved.quantity)!==command.quantity||
              command.kind==='void'&&saved.targetId!==command.targetId)throw fail('IDEMPOTENCY_MISMATCH');
            posted={id:cid};return false;
          }
          const history=s.queue.filter(j=>j.kind==='teamRecord'&&match(j.command,command));
          const previous=history.at(-1);
          if(previous?.state==='review')throw fail('CONFLICT');
          checkDraft(month,member,command,preview,history);
          job.after=previous?.command.commandId??preview.member.lastCommandId??null;
          if(!previous&&base.version!==command.version&&job.after!==(member.lastCommandId??null))throw fail('CONFLICT');
        }else{
          posted=terms.items?.find(r=>r.id===cid);
          if(posted)return false;
          if(terms.version!==command.version)throw fail('CONFLICT');
          if(uid(terms.offlineVersion)&&Math.abs(Date.parse(terms.captureDay)-Date.parse(command.day))<=86400000)
            job.permit=terms.offlineVersion;
        }
        s.queue.push(job);
      });
      if(posted)return posted;
      // Other windows need the new balance even while disconnected. The
      // submitting window already refreshes after its own save resolves.
      try{channel?.postMessage('updated');}catch{}
      if(active)again=true;
      // A queued result means the strict storage transaction completed. A
      // timeout here is only a UI handoff; it never cancels a financial write.
      if(online()){
        let timeout;
        try{
          const done=await Promise.race([flush(),new Promise(resolve=>{timeout=setTimeout(resolve,1500);})]);
          const receipt=done?.get(cid);if(receipt)return receipt;
        }finally{clearTimeout(timeout);}
      }
      return {id:cid,queued:true};
    }
    async function request(action,body,opts={}){
      guard();
      const method=action?.startsWith('workerPiecework.')?action.slice('workerPiecework.'.length):'';
      if(!methods.has(method)||readOnly&&(method!=='team'||!uid(body.leaderId))||
        !readOnly&&Object.hasOwn(body,'leaderId')||body.app&&body.app!==app)throw fail('ACCESS_DENIED',403);
      const {app:ignored,...payload}=body;
      return method==='record'||method==='teamRecord'?write(method,payload,opts):read(method,payload,opts);
    }
    async function discard(cid){
      guard();if(readOnly||!uid(cid))return false;
      let removed=false;
      await change(s=>{
        const j=find(s,cid);removed=false;
        if(!j||j.state!=='review')return false;
        s.queue.splice(s.queue.indexOf(j),1);removed=true;
      });
      if(removed)notify();
      return removed;
    }
    if(!readOnly){
      const resume=()=>{if(!signal.aborted&&online()&&!active&&!timer)wake();};
      const reconnect=()=>{if(!signal.aborted&&online())wake(40);};
      for(const event of ['online','pageshow','focus'])root.addEventListener(event,reconnect,{signal});
      for(const event of ['wf-cloud-session-change','wf-account-access-change'])root.addEventListener(event,resume,{signal});
      root.document.addEventListener('visibilitychange',reconnect,{signal});
      try{
        channel=new BroadcastChannel('wow-work-status-'+app);
        channel.onmessage=()=>{if(!signal.aborted&&isCurrent())notify(false);};
      }catch{}
      signal.addEventListener('abort',()=>{clearTimeout(timer);listeners.clear();channel?.close();},{once:true});
      wake();
    }
    return Object.freeze({request,flush,discard,subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}});
  }
  root.WFProductionSync=Object.freeze({open});
})(window);
