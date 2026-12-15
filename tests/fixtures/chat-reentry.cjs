'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'../..'),webKit=process.env.BROWSER_ENGINE==='webkit';
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const styles=[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi)]
  .map(m=>m[1]||(!m[2]?.includes(':')&&fs.existsSync(path.join(root,m[2].split('?')[0]))?fs.readFileSync(path.join(root,m[2].split('?')[0]),'utf8'):'')).join('\n');
const scripts=['accounts-policy.js','modules/platform/delta.js','modules/platform/offline/store.js','modules/platform/offline/device-folder.js','modules/platform/offline/transport.js','modules/platform/offline/status.js','modules/files/core.js','modules/chat/core.js','modules/chat/settings.js','modules/chat/production.js','modules/platform/push/wow-device-feedback.js','modules/platform/registry.js','modules/chat/native-adapter.js','modules/chat/workspace.js'];
const launch=()=> (webKit?webkit:chromium).launch(webKit?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium'});
const screenshot=async(page,name)=>{if(process.env.CHAT_SCREENSHOT_DIR){fs.mkdirSync(process.env.CHAT_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,name+'.png')});}};
async function prepare(page,{lang='en',hold=false,initial=true,media=false,folder=false,production=false,employee=false,offset=0,native=false,samples=null,beforeOpen=null}={}){
  const origin=native?'https://markrobot.wowfurniture.com.tr':'https://reentry.test';
  await page.route(origin+'/**',async route=>{
    const asset=new URL(route.request().url()).pathname;
    if(samples&&(asset==='/modules/chat/private-pdf.js'||asset.startsWith('/vendor/pdfjs/'))&&fs.existsSync(path.join(root,asset)))
      return route.fulfill({path:path.join(root,asset),contentType:asset.endsWith('.mjs')||asset.endsWith('.js')?'application/javascript':'application/octet-stream'});
    if(asset.startsWith('/assets/')&&fs.existsSync(path.join(root,asset)))return route.fulfill({body:fs.readFileSync(path.join(root,asset)),contentType:'image/svg+xml'});
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body><nav class="navbar">WOW</nav><nav id="wf-nav-main"></nav><main id="mainContent" class="main"><section id="page-dashboard" class="page active">Dashboard</section></main><nav id="bottomNav">App navigation</nav></body></html>'});
  });
  if(initial)await page.goto(origin+'/');
  await page.addStyleTag({content:styles});
  await page.evaluate(({lang,hold,media,folder,production,employee,offset,samples})=>{
    document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.documentElement.dataset.theme=lang==='ar'?'dark':'light';
    Object.defineProperty(window,'showDirectoryPicker',{configurable:true,value:undefined});
    if(folder){window.folderChoices=[];window.showDirectoryPicker=options=>{folderChoices.push({options,trusted:navigator.userActivation.isActive});return navigator.storage.getDirectory();};}
    const actualNow=Date.now;window.clockOffset=offset;Date.now=()=>actualNow()+clockOffset;
    window.requestLog=[];window.waiters=[];window.networkHeld=hold;window.confirmCalls=0;window.confirm=()=>{confirmCalls++;return true;};
    window.allowed=true;window.messageCount=64;window.prefs={wallpaper:'plain',markWallpaper:'auto',draft:'',draftRevision:'1',readId:'64',disappearing:'off'};
    window.person={id:'00000000-0000-4000-8000-000000000001',name:'Sam Registered Name',username:'sam',role:'owner',status:'active',sessionVersion:1};
    window.scope={authenticated:true,mode:'local',workspaceId:'00000000-0000-4000-8000-000000000009',userId:person.id,currentAccount:person,sessionVersion:1,authGeneration:1,lastVerifiedAt:Date.now()};
    if(employee){Object.assign(person,{role:'custom',permissions:['chat.view','chat.edit']});scope.mode='remote';}
    window.room={id:'00000000-0000-4000-8000-000000000002',kind:'group',name:'Saved Workshop',role:'owner',unread:0,last:{id:'64',text:'Latest confirmed message',at:new Date().toISOString()}};
    if(production)Object.assign(room,{productionAllowed:true,groupType:'manufacturing'});
    window.unlockNetwork=()=>{networkHeld=false;for(const resolve of waiters.splice(0))resolve();};
    window.WOW_CLOUD_CONFIG={projectUrl:'https://private.test'};
    window.WFCloud={getSnapshot:()=>scope,getConfig:()=>({endpoint:'https://private.test/functions/v1/wow-cloud'}),subscribe:()=>()=>{},refresh:async()=>scope,
      async request(action,payload={}){
        requestLog.push({action,payload:structuredClone(payload)});
        if(networkHeld)await new Promise(resolve=>waiters.push(resolve));
        if(window.handoffServer&&['chat.send','chat.draft','chat.feed'].includes(action)){
          const result=await window.handoffServer(action,payload);
          if(action!=='chat.feed')return result;
          return {messages:[{id:'64',roomId:room.id,authorId:person.id,author:person.name,text:'Confirmed room',createdAt:'2026-01-01T00:00:00Z'},...result.messages],prefs:{...prefs,...result.prefs},readByPeer:'64'};
        }
        if(action==='chat.members'&&window.testDenyMembers)throw Object.assign(Error('ACCESS_DENIED'),{status:403,code:'ACCESS_DENIED'});
        if(action==='chat.init')return {me:person};
        if(action==='chat.rooms'){if(window.roomsFailure)throw Object.assign(Error('NETWORK'),{code:'NETWORK'});return {rooms:window.fixtureRooms||[room]};}
        if(production&&action==='chat.production.orders')return {orders:[{number:'W-17',ref:{invoiceId:7,ticketId:'fixture-order'}}],more:false};
        if(production&&action==='chat.production.order')return {available:true,number:'W-17',scope:'order',lines:[{id:'bench',model:'Bench',qty:2,status:'pending'}]};
        if(action==='chat.members')return {members:window.fixtureMembers||[person]};
        if(action==='chat.react'){window.testReactions={...(window.testReactions||{}),[payload.messageId]:payload.emoji};return {ok:true};}
        if(action==='chat.send'&&window.testReceipt)return {id:'65'};
        if(action==='chat.feed')return {messages:Array.from({length:messageCount},(_,i)=>({id:String(i+1),roomId:room.id,authorId:i%2?person.id:room.id,author:i%2?person.name:'Ada',text:'Private cached message '+(i+1),createdAt:new Date(1700000000000+i*60000).toISOString(),
          ...(samples&&i>=messageCount-samples.length?{text:'',asset:samples[i-messageCount+samples.length]}:{}),
          ...(window.testNativeMedia&&i>=62?{text:'',asset:{id:'file-'+i,kind:i===62?'audio':'pdf',name:i===62?'voice-note.ogg':'brief.pdf',bytes:1000}}:{}),
          ...(window.testReceipt&&i%2?{receipt:window.testReceipt}:{}),...(window.testReactions?.[i+1]?{reactions:{[window.testReactions[i+1]]:1},myReaction:window.testReactions[i+1]}:{}),
          ...(media&&i===messageCount-1?{text:'Photo caption',asset:{id:'photo-1',kind:'image',name:'workshop-photo.png',bytes:2000,mime:'image/png'}}:{})})),prefs:{...prefs},readByPeer:'64'};
        if(action==='chat.draft'){
          // A successful write advances the revision, even if an older feed is still in flight.
          if(Object.hasOwn(payload,'draftRevision')&&String(payload.draftRevision)!==prefs.draftRevision)return {saved:false};
          prefs.draft=payload.text;
          prefs.draftMentions=structuredClone(payload.mentionTargets||[]);
          prefs.draftRevision=String(BigInt(prefs.draftRevision)+1n);
          return {saved:true,draftRevision:prefs.draftRevision};
        }
        if(action==='chat.prefs'){Object.assign(prefs,payload);return {ok:true};}
        if(action==='chat.profile'){person={...person,name:payload.name,status:payload.status};return {me:person};}
        if(samples&&action==='chat.asset'&&payload.messageId){
          const asset=samples[Number(payload.messageId)-messageCount+samples.length-1];
          if(asset)return {url:'https://private.test/storage/v1/object/sign/mark-robot-private/'+asset.id+'?token=fixture',mime:asset.mime,digest:asset.digest,expiresAt:new Date(Date.now()+60000).toISOString()};
        }
        if(action==='chat.asset')return {url:'https://private.test/storage/v1/object/sign/mark-robot-private/photo.png?token=fixture',mime:'image/png',expiresAt:new Date(Date.now()+60000).toISOString()};
        return {ok:true};
      }};
    window.WFAccountAccess={can:permission=>allowed&&(!employee||person.permissions.includes(permission)),service:{getSnapshot:()=>({configured:true,currentAccount:person})},syncControls(){}};
    window.WFOperations={locale:()=>lang,icon:()=>'',notify(){},register(definition){
      const page=document.createElement('section');page.id='page-'+definition.id;page.className='page wf-ops-page';
      page.innerHTML='<header class="wf-heading-row"><button class="sct-back-btn">Back</button><h1>Chat</h1></header><div class="wf-ops-body"></div>';
      page.querySelector('button').onclick=()=>showPage('dashboard');document.querySelector('main').append(page);
      return {page,body:page.querySelector('.wf-ops-body')};
    }};
    window.showPage=id=>{for(const page of document.querySelectorAll('.page'))page.classList.toggle('active',page.id==='page-'+id);};
  },{lang,hold,media,folder,production,employee,offset,samples});
  if(samples){await page.addScriptTag({url:origin+'/modules/chat/private-pdf.js'});await page.addScriptTag({path:path.join(root,'modules/chat/voice-notes.js')});}
  for(const script of scripts)await page.addScriptTag({path:path.join(root,script)});
  if(beforeOpen)await page.evaluate(beforeOpen);
  await page.evaluate(()=>WFModules.open('chat',{roomId:room.id}));
}
module.exports={prepare,launch,webKit,screenshot};
