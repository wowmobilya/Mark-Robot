// Real loopback HTTP, production business handler/SQL, Chromium IndexedDB.
// Supabase Auth and hosted provider extensions are disposable local fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';
const require=createRequire(import.meta.url);
const policy=require('../accounts-policy.js'),dataPolicy=require('../accounts-data-policy.js'),costCore=require('../product-cost-core.js');
const route='/functions/v1/wow-cloud';
const files=['wow-cloud-client.js','wow-cloud-sync.js'];
const html='<!doctype html><meta charset=utf-8><title>Isolated ledger</title>'+files.map(f=>'<script src="/'+f+'"></script>').join('');
const sw="self.addEventListener('install',e=>e.waitUntil(caches.open('shell').then(c=>c.addAll(['/', '/wow-cloud-client.js','/wow-cloud-sync.js']))));"+
  "self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));"+
  "self.addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.match(e.request).then(r=>r||Response.error()));});";

const root=fileURLToPath(new URL('../',import.meta.url));
const seen=require('./fixtures/seen-shell-prompts.cjs');
const mime={js:'application/javascript',mjs:'application/javascript',json:'application/json',webmanifest:'application/manifest+json',
  css:'text/css',html:'text/html',png:'image/png',jpeg:'image/jpeg',jpg:'image/jpeg',svg:'image/svg+xml',webp:'image/webp',mp3:'audio/mpeg',
  wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',wasm:'application/wasm',ico:'image/x-icon'};
async function serveApp(req,res,origin){
  const url=new URL(req.url,origin);
  const name=decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':'');
  const file=resolve(root,'.'+name),ext=name.split('.').pop();
  if(!file.startsWith(root)||name.includes('/.')||!Object.hasOwn(mime,ext)||req.headers.authorization||req.headers.apikey){
    res.writeHead(403);return res.end();
  }
  let bytes;
  try{
    bytes=name==='/modules/platform/cloud/wow-cloud-config.js'
      ?Buffer.from('window.WOW_CLOUD_CONFIG=Object.freeze({enabled:false});'):await readFile(file);
  }catch{res.writeHead(404);return res.end();}
  res.writeHead(200,{'content-type':mime[ext],'content-length':bytes.length,
    'cache-control':url.searchParams.has('v')?'public,max-age=31536000,immutable':'no-cache'});
  res.end(bytes);
}

async function saveFromUI(page,{expectQueued=true,excludeIds=[]}={}){
  await page.evaluate(()=>{
    selectInvTypeAndContinue('external');
  });
  await page.locator('#page-create-invoice.active').waitFor();
  const draft=await page.evaluate(()=>{
    const customer=document.querySelector('#invCoSel'),currency=document.querySelector('#invCurrency');
    customer.value='buyer-test';customer.dispatchEvent(new Event('change',{bubbles:true}));
    currency.value='USD';currency.dispatchEvent(new Event('change',{bubbles:true}));
    addItemToInv_id('table-test');
    return [customer.value,S.invCurrency,S.invItems.length,S.invItems[0]?.priceUSD];
  });
  assert.deepEqual(draft,['buyer-test','USD',1,275]);
  await page.locator('#page-create-invoice [onclick="saveInvoice()"]').tap();
  await page.locator('#page-invoices.active .inv-card').first().waitFor();
  const result=await page.evaluate(async previousIds=>{
    const rows=await dbGetAll('invoices'),queue=await readStore(WFCloudSync.STORES[0]);
    const invoice=rows.find(row=>!previousIds.includes(row.id));
    return {count:rows.length,queued:queue.length,batch:queue[0]?.batchId,
      invoice:{id:invoice.id,invNo:invoice.invNo,currency:invoice.currency,grandTotal:invoice.grandTotal},
      line:[invoice.items.length,invoice.items[0].qty,invoice.items[0].priceUSD,invoice.items[0].totalUSD]};
  },excludeIds);
  assert.equal(result.count,excludeIds.length+1);
  if(expectQueued){assert.equal(result.queued,1);assert.ok(result.batch);}
  assert.deepEqual(result.line,[1,1,275,275]);
  assert.equal(result.invoice.currency,'USD');assert.equal(result.invoice.grandTotal,275);
  assert.ok(result.invoice.invNo&&result.invoice.id);
  return result;
}

for(const scenario of ['normal','lost','accounting UI','online Accounting UI'])test(
  scenario==='online Accounting UI'?'online Accounting UI save to authoritative SQL':'offline invoice after tab restart · '+scenario,
  {timeout:105000},async t=>{
  const onlineUI=scenario==='online Accounting UI';
  const lostReply=scenario==='lost',fullUI=scenario==='accounting UI'||onlineUI;
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const sql=async(text,...values)=>(await db.query(text,values)).rows;
  const workspaceId=randomUUID(),users=new Map(),sessions=new Map(),requests=[],problems=[];
  await sql("insert into public.wow_workspaces(id,name) values ($1,'Test ledger')",workspaceId);
  for(const role of ['owner','manager']){
    const id=randomUUID(),email=role+'@fixture.invalid';
    await sql('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())',id,email);
    await sql('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$4,$5)',
      id,workspaceId,email,role,policy.presets(role));
    users.set(email,{id,role});
  }
  const auth={
    async signIn(email,pass){
      const user=users.get(email);
      assert.ok(user&&pass==='synthetic-local-'+user.role);
      const sessionId=randomUUID();
      await sql('insert into auth.sessions(id,user_id) values ($1,$2)',sessionId,user.id);
      const token='fixture.'+Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64url')+'.local';
      const session={user:{id:user.id},access_token:token,refresh_token:randomUUID(),expires_at:Math.floor(Date.now()/1000)+3600};
      sessions.set(token,session);return session;
    },
    async getUser(token){return sessions.get(token)?.user;},
    async refresh(value){return [...sessions.values()].find(s=>s.refresh_token===value);}
  };
  const committed=Promise.withResolvers(),drop=Promise.withResolvers();
  let barrier=false;
  let origin,handler,loseNextReply=lostReply,commits=0,replayed=0;
  const rpc=async(action,data)=>{
    try{
      const result=await db.transaction(async tx=>{
        await tx.exec('set local role service_role');
        const {rows}=await tx.query('select public.wow_service($1,$2::jsonb) result',[action,JSON.stringify(data)]);
        return rows[0].result;
      });
      if(action==='sync.commit')commits++;
      if(action==='sync.prepare'&&result.replay)replayed++;
      return result;
    }catch(error){problems.push([action,error.code]);throw error;}
  };
  // Account logos can be committed with the invoice, including on first use.
  const objects=new Map(),links=new Map();
  const storage={
    async put(path,data,type){objects.set(path,{data,type});},
    async sign(path){
      assert.ok(objects.has(path));
      const id='/local-media/'+randomUUID();
      links.set(id,objects.get(path));
      return 'https://fixture.invalid'+id;
    }
  };
  const scripts=new Map(await Promise.all(files.map(async f=>['/'+f,await readFile(new URL('../modules/platform/cloud/'+f,import.meta.url))])));
  const server=createServer(async(req,res)=>{
    try{
      if(!origin||req.headers.host!==new URL(origin).host||!req.url.startsWith('/')){res.writeHead(403);return res.end();}
      if(barrier){res.writeHead(503);return res.end();}
      if(req.method==='GET'&&links.has(req.url)){
        const {type,data}=links.get(req.url);
        res.writeHead(200,{'content-type':type,'cache-control':'no-store'});return res.end(data);
      }
      if(fullUI&&req.method==='GET'&&req.url!=='/peer'&&!scripts.has(req.url))return await serveApp(req,res,origin);
      if(req.method==='GET'&&(scripts.has(req.url)||req.url==='/'||req.url==='/peer'||req.url==='/sw.js')){
        res.setHeader('content-type',(req.url==='/'||req.url==='/peer')?'text/html':'text/javascript');
        res.setHeader('content-security-policy',"default-src 'self'; connect-src 'self'");
        return res.end(scripts.get(req.url)||(req.url==='/sw.js'?sw:html));
      }
      if(req.method!=='POST'||req.url!==route||req.headers.origin!==origin){res.writeHead(404);return res.end();}
      const bytes=[];for await(const chunk of req)bytes.push(chunk);
      const body=Buffer.concat(bytes),{action,batchId}=JSON.parse(body);
      const output=await handler(new Request(origin+route,{method:'POST',headers:req.headers,body}));
      const result=await output.text();
      requests.push({action,status:output.status,batchId});
      if(!output.ok)problems.push([action,JSON.parse(result).error.code]);
      if(action==='sync.push'&&output.ok&&loseNextReply){
        loseNextReply=false;
        res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
        res.write('{"ok":');committed.resolve();await drop.promise;res.end();return;
      }
      res.writeHead(output.status,Object.fromEntries(output.headers));res.end(result);
    }catch(error){problems.push(['http',error.name]);res.destroy();}
  });
  server.on('connect',(_req,socket)=>socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'));
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  origin='http://127.0.0.1:'+server.address().port;
  handler=createHandler({policy,dataPolicy,costCore,auth,rpc,storage,origins:[origin]});
  t.after(()=>{if(problems.length)t.diagnostic(JSON.stringify(problems));});
  // Refuse non-loopback origins, including background traffic from the real app worker.
  const browser=await chromium.launch({args:['--disable-background-networking','--disable-quic',
    '--proxy-server='+origin,'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  t.after(()=>browser.close());
  const primary=await browser.newContext({hasTouch:true,locale:'ar',viewport:{width:800,height:1060},reducedMotion:'reduce'}),peer=await browser.newContext();
  if(fullUI)await seen(primary);
  const open=async(context,role,offline=false)=>{
    const page=await context.newPage();
    const app=fullUI&&role==='owner';
    page.setDefaultTimeout(app?15000:6000);
    if(app&&offline){
      const cdp=await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.clearBrowserCache');
      await context.setOffline(true);
      assert.equal(await page.evaluate(()=>navigator.onLine),false);
    }
    const response=await page.goto(origin+(app?'/accounting/':fullUI?'/peer':'/'),{waitUntil:'domcontentloaded'});
    if(app){
      if(offline){
        assert.equal(response.fromServiceWorker(),true);
        await context.setOffline(true);
      }
      await page.locator('#mkWork').waitFor();
      await page.locator('#wfStartupCover').waitFor({state:'hidden'});
      await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:65000});
      if(offline){
        // A service-worker navigation can reset Chromium's renderer network hint.
        // Keep that hint aligned with the independent server-side HTTP barrier.
        const net=await context.newCDPSession(page);
        await net.send('Network.enable');
        await net.send('Network.overrideNetworkState',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
        page.net=net;
        await page.waitForFunction(()=>!navigator.onLine);
      }
      if(!offline)await page.evaluate(async()=>{
        await wfWriteBatch([
          {store:'companies',value:{id:'buyer-test',name:'Fixture buyer',type:'external'}},
          {store:'products',value:{id:'table-test',name:'Test table',priceA:275,priceB:275,priceC:275,priceUSD:275,type:'coffee_table',cbm:1}}
        ]);
        S.companies=await dbGetAll('companies');S.products=await dbGetAll('products');
      });
    }
    const state=await page.evaluate(async({role,workspaceId,offline,app,fullUI})=>{
      if(!offline&&!fullUI){
        await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
      }
      if(app&&window.WFBusinessApp!=='accounting')throw Error('Wrong app');
      if(!app)window.WFBusinessApp='accounting';
      // The real client requires HTTPS configuration. Route its one logical
      // endpoint to this ephemeral same-origin HTTP server, never to a provider.
      const endpoint='https://fixture.invalid/functions/v1/wow-cloud';
      window.client=WFCloudClient.create({
        mode:role==='owner'?'local':'remote',
        config:{enabled:true,endpoint,workspaceId,publishableKey:'loopback-fixture'},
        getLocalSnapshot:()=>({configured:true,currentAccount:{id:'test-local',role:'owner',status:'active',sessionVersion:1}}),
        fetch:(url,init)=>{
          if(url!==endpoint)throw Error('Unexpected endpoint');
          if(window.onlineSaveTrace){
            const sentAt=performance.now(),body=JSON.parse(init.body);
            window.onlineSaveTrace.requests.push({
              action:body.action,sentAt,batchId:body.batchId,
              ids:(body.operations||[]).map(op=>op.id)
            });
          }
          return fetch('/functions/v1/wow-cloud',init);
        }
      });
      await client.ready;
      if(!offline)await client.signIn({username:role,password:'synthetic-local-'+role,workspaceId,rememberDevice:false});
      window.fixtureDb=app?await initDB():await new Promise((resolve,reject)=>{
        const opening=indexedDB.open(client.cacheName(),1);
        opening.onupgradeneeded=()=>{
          for(const store of WFCloudSync.BUSINESS)opening.result.createObjectStore(store,{keyPath:'id'});
          WFCloudSync.upgrade(opening.result);
        };
        opening.onerror=()=>reject(opening.error);
        opening.onsuccess=()=>resolve(opening.result);
      });
      window.readStore=store=>new Promise((resolve,reject)=>{
        const get=fixtureDb.transaction(store).objectStore(store).getAll();
        get.onsuccess=()=>resolve(get.result);get.onerror=()=>reject(get.error);
      });
      if(app){
        // Bind the shell's real connection and change handler to our isolated tenant.
        window.WFCloudSyncEngine?.stop();
        window.WFCloudSyncEngine=null;
        window.WFCloud=client;
        window.engine=await wfInitializeCloudSync();
        if(!offline)await engine.syncNow();
      }else window.engine=WFCloudSync.create({getDB:async()=>fixtureDb,client,pollMs:120000,fetch:(url,init)=>{
        if(!url.startsWith('https://fixture.invalid/local-media/'))throw Error('Unexpected media path');
        return fetch(new URL(url).pathname,init);
      }});
      const state=app?engine.getSnapshot():await engine.start({initialPull:!offline});
      return {pending:state.pending,connection:state.connection,online:navigator.onLine,linked:state.linked};
    },{role,workspaceId,offline,app,fullUI}).catch(error=>{t.diagnostic(JSON.stringify(problems));throw error;});
    return {page,state};
  };
  let {page:writer}=await open(primary,'owner');
  const {page:reader}=await open(peer,'manager');
  const baseline=commits;
  if(onlineUI){
    await writer.waitForFunction(()=>navigator.onLine&&engine.getSnapshot().pending===0);
    assert.deepEqual(await sql("select revision from wow_records where store='invoices'"),[]);
    async function measureSave(excludeIds){
      await writer.evaluate(()=>{
        const trace=window.onlineSaveTrace={localCommitAt:null,requests:[]};
        const transaction=IDBDatabase.prototype.transaction;
        IDBDatabase.prototype.transaction=function(stores,mode,...options){
          const tx=transaction.call(this,stores,mode,...options);
          if(this===fixtureDb&&mode==='readwrite'&&
             tx.objectStoreNames.contains('invoices')&&tx.objectStoreNames.contains(WFCloudSync.STORES[0])){
            tx.addEventListener('complete',()=>{
              trace.localCommitAt??=performance.now();
            },{once:true});
          }
          return tx;
        };
        trace.restore=()=>{IDBDatabase.prototype.transaction=transaction;};
      });
      const beforeSave=commits;
      const {invoice}=await saveFromUI(writer,{expectQueued:false,excludeIds});
      const badge=writer.locator('#invListContainer .inv-card[data-invoice-id='+JSON.stringify(String(invoice.id))+'] .wf-invoice-sync[data-sync-state=synced]');
      await badge.waitFor();
      assert.match(await badge.textContent(),/تمّت المزامنة|Synced|Eşitlendi|Synchronisée|Синхронизировано/);
      const trace=await writer.evaluate(()=>{
        const {localCommitAt,requests,restore}=window.onlineSaveTrace;
        restore();
        delete window.onlineSaveTrace;
        return {localCommitAt,requests};
      });
      const invoicePushes=trace.requests.filter(row=>row.action==='sync.push'&&row.ids.includes(invoice.id));
      assert.equal(invoicePushes.length,1);
      const push=invoicePushes[0];
      assert.ok(Number.isFinite(trace.localCommitAt)&&push.sentAt>=trace.localCommitAt);
      assert.equal(commits-beforeSave,1);
      assert.equal(replayed,0);
      const databaseRows=await sql("select revision::int,payload->>'invNo' ref,payload->>'currency' currency,payload->'grandTotal' amount from wow_records where store='invoices' and record_id=$1::jsonb",JSON.stringify(invoice.id));
      assert.deepEqual(databaseRows,[{revision:1,ref:invoice.invNo,currency:'USD',amount:275}]);
      assert.deepEqual(await sql('select batch_id from wow_batches where batch_id=$1',push.batchId),[{batch_id:push.batchId}]);
      assert.equal(await writer.evaluate(async()=>(await readStore(WFCloudSync.STORES[0])).length),0);
      await reader.evaluate(()=>engine.syncNow());
      const readback=await reader.evaluate(()=>readStore('invoices'));
      assert.equal(readback.length,excludeIds.length+1);
      assert.equal(readback.find(row=>row.id===invoice.id)?.grandTotal,275);
      t.diagnostic(JSON.stringify({
        scenario:'online Accounting UI save',sample:excludeIds.length?'warm':'first',transport:'loopback HTTP',
        durationFrom:'invoice and outbox IndexedDB transaction complete',
        durationTo:'dispatch of first invoice sync.push in fixture fetch adapter',
        commitToPushMs:Math.round((push.sentAt-trace.localCommitAt)*10)/10,
        requestActionsBeforePush:trace.requests.filter(row=>row.sentAt<=push.sentAt).map(row=>row.action),
        pushes:invoicePushes.length,commits:1,sqlRevision:databaseRows[0].revision,peerInvoiceCount:readback.filter(row=>row.id===invoice.id).length,baseTotalUSD:275
      }));
      return invoice;
    }
    const first=await measureSave([]);
    await measureSave([first.id]);

    // These five operations use the app's production write entrypoint.
    // Their UI forms are intentionally outside the invoice timing sample.
    const priorCommits=commits,priorRequests=requests.length;
    const writes=await writer.evaluate(async invoiceId=>{
      const date=WOWStatementCore.today();
      const entries=[
        {store:'companies',value:{id:'online-customer',name:'Online test buyer',type:'external'}},
        {store:'products',value:{id:'online-product',name:'Online test table',type:'coffee_table',priceUSD:19,priceA:19}},
        {store:'payments',value:{id:'online-payment',invoiceId,companyId:'buyer-test',date,method:'cash',
          currency:'USD',originalCurrency:'USD',amount:25,originalAmount:25,amountUSD:25}},
        {store:'settings',value:{id:'main',companyName:'Online synthetic settings'}},
        {store:'settings',value:{id:'cashbox-entry/online-receipt',type:'receipt',date,
          note:'Online synthetic cashbox',legs:[{currency:'USD',units:500}]}}
      ];
      const committed=await wfWriteBatch(entries);
      return {keys:entries.map(({store,value})=>({store,id:value.id})),
        summary:{applied:committed.length,linked:!!engine.linkedScope(),
          pending:(await readStore(WFCloudSync.STORES[0])).length,sameDatabase:fixtureDb===(await initDB())}};

    },first.id);
    assert.equal(writes.summary.applied,5,JSON.stringify(writes.summary));
    const until=Date.now()+5000;
    while(commits===priorCommits&&Date.now()<until)await new Promise(resolve=>setTimeout(resolve,20));
    assert.equal(commits-priorCommits,1,JSON.stringify(writes.summary));
    await writer.waitForFunction(async()=>(await readStore(WFCloudSync.STORES[0])).length===0);
    const writePushes=requests.slice(priorRequests).filter(row=>row.action==='sync.push');
    assert.equal(writePushes.length,1);
    assert.deepEqual(await sql('select batch_id from wow_batches where batch_id=$1',writePushes[0].batchId),
      [{batch_id:writePushes[0].batchId}]);
    await reader.evaluate(()=>engine.syncNow());
    const expectedVisible={
      'online-customer':{store:'companies',property:'name',value:'Online test buyer'},
      'online-product':{store:'products',property:'name',value:'Online test table'},
      'online-payment':{store:'payments',property:'amountUSD',value:25}
    };
    const coverage=[];
    for(const {store,id} of writes.keys){
      const rows=await sql('select revision::int,payload from wow_records where store=$1 and record_id=$2::jsonb',store,JSON.stringify(id));
      assert.equal(rows.length,1);
      assert.equal(rows[0].payload.id,id);
      assert.ok(rows[0].revision>0);
      if(id==='main')assert.equal(rows[0].payload.companyName,'Online synthetic settings');
      if(id==='cashbox-entry/online-receipt'){
        assert.equal(rows[0].payload.type,'receipt');
        assert.deepEqual(rows[0].payload.legs,[{currency:'USD',units:500}]);
      }
      const expected=expectedVisible[id];
      if(expected){
        assert.equal(rows[0].payload[expected.property],expected.value);
        const seen=await reader.evaluate(async ({store,id})=>
          (await readStore(store)).find(row=>row.id===id),{store,id});
        assert.equal(seen?.[expected.property],expected.value);
      }
      coverage.push({store,id,revision:rows[0].revision,peerReadback:!!expected});
    }
    t.diagnostic(JSON.stringify({
      scenario:'shared Accounting wfWriteBatch',commits:commits-priorCommits,
      operations:coverage
    }));
    assert.deepEqual(problems,[]);
    return;
  }
  // The transport fixtures carry an EUR display selection. grandTotal is the
  // stored USD base amount; the UI case additionally verifies its USD label.
  let invoice={id:randomUUID(),invNo:'TEST-318',currency:'EUR',grandTotal:275,items:[]};
  barrier=fullUI;
  await primary.setOffline(true);
  await writer.waitForFunction(()=>!navigator.onLine);
  const before=requests.length;
  let batch;
  if(fullUI)({batch,invoice}=await saveFromUI(writer));
  else batch=await writer.evaluate(async value=>{
    await new Promise((resolve,reject)=>{
      const tx=fixtureDb.transaction(engine.writeStores(['invoices']),'readwrite');
      tx.onabort=()=>reject(tx.error||Error('abort'));
      tx.oncomplete=()=>{engine.afterCommit();resolve();};
      tx.objectStore('invoices').put(value);
      engine.enqueue(tx,[{store:'invoices',kind:'put',id:value.id,value}]);
    });
    const [queued]=await readStore(WFCloudSync.STORES[0]);
    return queued.batchId;
  },invoice);
  await writer.waitForFunction(()=>engine.getSnapshot().pending===1);
  assert.equal(await writer.evaluate(async id=>(await engine.recordStatuses('invoices',[id])).get(id),invoice.id),'local');
  await writer.close();
  const reopened=await open(primary,'owner',true);
  writer=reopened.page;
  // An unauthenticated local owner is linked but cannot send until verified.
  assert.deepEqual(reopened.state,{pending:1,connection:'auth-required',online:false,linked:true});
  const restored=await writer.evaluate(()=>readStore('invoices'));
  assert.equal(restored.length,1);
  for(const [k,v] of Object.entries(invoice))assert.deepEqual(restored[0][k],v);
  if(fullUI){
    await writer.evaluate(()=>showPage('invoices'));
    await writer.locator('#invListContainer .inv-card').first().waitFor();
    const card=writer.locator('#invListContainer .inv-card');
    assert.equal(await card.count(),1);
    assert.equal(await card.getAttribute('data-invoice-id'),String(invoice.id));
    assert.match(await card.locator('.inv-card-total bdi').innerText(),/\$\s*275\.00/);
  }
  assert.equal(requests.length,before);
  assert.deepEqual(await reader.evaluate(()=>readStore('invoices')),[]);
  assert.deepEqual(await sql("select revision from wow_records where store='invoices'"),[]);
  barrier=false;
  if(writer.net)await writer.net.send('Network.overrideNetworkState',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await primary.setOffline(false);
  await writer.waitForFunction(()=>navigator.onLine);
  await writer.evaluate(async()=>{
    if(!client.getSnapshot().authenticated)await client.refresh();
    if(!client.getSnapshot().authenticated)throw Error('Local owner continuation failed');
  });
  if(lostReply){
    await committed.promise;
    // Hold the response until the durable receipt has been checked, then
    // interrupt only the first browser context and discard the response.
    await primary.setOffline(true);
    await writer.waitForFunction(()=>!navigator.onLine);
    const rows=await sql("select revision::int, payload->>'invNo' as ref from wow_records where store='invoices'");
    assert.deepEqual(rows,[{revision:1,ref:invoice.invNo}]);
    assert.deepEqual(await sql('select batch_id from wow_batches'),[{batch_id:batch}]);
    assert.equal(await writer.evaluate(async()=>(await readStore(WFCloudSync.STORES[0]))[0]?.batchId),batch);
    assert.notEqual(await writer.evaluate(async id=>(await engine.recordStatuses('invoices',[id])).get(id),invoice.id),'synced');
    // Reconcile against the SQL receipt first. Retry only the same durable batch.
    assert.equal(commits,1);assert.equal(replayed,0);
    drop.resolve();
    await writer.evaluate(()=>engine.syncNow());
    assert.equal(await writer.evaluate(async()=>(await readStore(WFCloudSync.STORES[0])).length),1);
    await primary.setOffline(false);
  }
  await writer.waitForFunction(()=>engine.getSnapshot().pending===0);
  const final=await writer.evaluate(()=>engine.getSnapshot().pending);
  assert.equal(final,0);
  assert.equal(await writer.evaluate(async id=>(await engine.recordStatuses('invoices',[id])).get(id),invoice.id),'synced');
  if(fullUI){
    const badge=writer.locator('#invListContainer .wf-invoice-sync[data-sync-state=synced]');
    await badge.waitFor();
    assert.match(await badge.textContent(),/تمّت المزامنة|Synced|Eşitlendi|Synchronisée|Синхронизировано/);
  }
  await reader.evaluate(()=>engine.syncNow());
  const visible=await reader.evaluate(()=>readStore('invoices'));
  assert.equal(visible.length,1);
  for(const [k,v] of Object.entries(invoice))assert.deepEqual(visible[0][k],v);
  assert.equal(commits-baseline,1);assert.equal(replayed,lostReply?1:0);
  assert.deepEqual(requests.slice(before).filter(r=>r.action==='sync.push').map(r=>r.batchId),lostReply?[batch,batch]:[batch]);
  const saved=await writer.evaluate(()=>readStore('invoices'));
  assert.equal(saved.length,1);
  for(const [k,v] of Object.entries(invoice))assert.deepEqual(saved[0][k],v);
  const durable=await sql("select revision::int,payload->>'invNo' as ref,payload->>'currency' as currency,payload->'grandTotal' as amount from wow_records where store='invoices'");
  assert.deepEqual(durable,[{revision:1,ref:invoice.invNo,currency:invoice.currency,amount:invoice.grandTotal}]);
  assert.deepEqual(await sql('select batch_id from wow_batches where batch_id=$1',batch),[{batch_id:batch}]);
  assert.equal(await writer.evaluate(async()=>(await readStore(WFCloudSync.STORES[0])).length),0);
  assert.deepEqual(problems,[]);
  t.diagnostic(JSON.stringify({
    browser:browser.version(),isolatedContexts:browser.contexts().length,
    provider:'local PGlite / wow_service / service_role',transport:'loopback HTTP',
    offlineRestart:!reopened.state.online,pendingAfterRestart:reopened.state.pending,
    pushes:requests.slice(before).filter(r=>r.action==='sync.push').length,commits:commits-baseline,replayed,
    finalPending:final,writerInvoiceCount:saved.length,peerInvoiceCount:visible.length,
    displayCurrency:durable[0].currency,baseTotalUSD:durable[0].amount
  }));
});
