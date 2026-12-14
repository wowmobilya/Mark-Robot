'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const read=file=>fs.readFileSync(path.join(root,file),'utf8'),source=read('index.html');
const scripts=[...source.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/g)].map(m=>m[1]);
const assets=['modules/files/core.js','modules/chat/core.js','mark-product-story.js','modules/chat/production.js',
  'modules/chat/voice-notes.js','modules/chat/location.js','modules/chat/mark-guide.js','modules/chat/workspace.js'];
const styles=[...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi)]
  .map(m=>m[1]||(!m[2]?.includes(':')&&fs.existsSync(path.join(root,m[2].split('?')[0]))?read(m[2].split('?')[0]):'')).join('\n');

test('the released company and founder entries load the shared story and chat capabilities before their consumers',()=>{
  let prior=-1;
  for(const asset of assets){
    const matches=scripts.filter(src=>src.split('?')[0]===asset);assert.equal(matches.length,1,asset);
    const at=scripts.indexOf(matches[0]);assert.ok(at>prior,asset+' dependency order');prior=at;
    assert.ok(read('sw.js').includes("'./"+matches[0]+"'"),asset+' offline version');
  }
  for(const [file,prefix] of [['index.html',''],['platform/index.html','../']]){
    const paths=[...read(file).matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/g)].map(match=>match[1].split('?')[0]);
    const story=paths.indexOf(prefix+'mark-product-story.js'),profile=paths.indexOf(prefix+'developer-profile.js');
    assert.ok(story>=0&&profile>story,file+' loads story before profile');
  }
  const device=scripts.filter(src=>/^modules\/platform\/push\/wow-push-device\.js\?v=\d+$/.test(src));
  assert.equal(device.length,1,'load a single versioned push device client');
  const worker=read('modules/platform/push/wow-push-sw.js');
  assert.equal(/importScripts\(["']\.\/(modules\/platform\/push\/wow-push-device\.js\?v=\d+)["']\)/.exec(worker)?.[1],device[0]);
  assert.ok(read('sw.js').includes("'./"+device[0]+"'"),'page, worker and offline cache must agree');
});

async function fixture(t,width,lang){
  const browser=await engine.launch(engine===webkit?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:width<600?720:850},hasTouch:width<600,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);const rejected=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin==='https://commercial-chat.test'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
    const permitted=['/assets/mark-face.svg','/developer-portrait.jpg','/assets/mark-robot-logo.svg'];
    if(url.origin==='https://commercial-chat.test'&&permitted.includes(url.pathname))return route.fulfill({path:path.join(root,url.pathname)});
    rejected.push(url.href);return route.abort();
  });
  await page.goto('https://commercial-chat.test/');
  await page.setContent('<html class="wf-section-mode" lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="mainContent" class="main"><section id="page-chat" class="page active wf-ops-page wf-module-page"><header class="sct-sticky-header wf-heading-row"><div class="sct-sticky-title wf-centered-heading"><h1>Mark Chat</h1></div></header><div class="wf-module-statusbar"></div><div class="wf-ops-body"></div></section></main></body></html>');
  await page.addStyleTag({content:styles});
  for(const asset of assets)await page.addScriptTag({path:path.join(root,asset)});
  await page.evaluate(lang=>{
    const me={id:'00000000-0000-4000-8000-000000000001',role:'owner',owner:true,name:'Synthetic owner'};
    const room={id:'00000000-0000-4000-8000-000000000002',kind:'group',role:'owner',name:'Assembly team',groupType:'manufacturing',productionAllowed:true,unread:0};
    const session={authenticated:true,userId:me.id,workspaceId:'synthetic-workshop',authGeneration:1,sessionVersion:1,currentAccount:me};
    const prefs={draft:'',draftRevision:'0',readId:'2',wallpaper:'plain',markWallpaper:'day'};
    window.fixture={me,room,session,prefs,can:true,writes:[],captures:[],notes:[],rows:[
      {id:'1',roomId:room.id,authorId:me.id,author:'Assembly',text:'',createdAt:new Date().toISOString(),production:{available:true,number:'W-78',scope:'order',lines:[{model:'Oak desk',qty:2,status:'completed'},{model:'Beech shelf',qty:1,status:'in_progress'}]}},
      {id:'2',roomId:room.id,authorId:'00000000-0000-4000-8000-000000000003',author:'Workshop',text:'Measurements checked',createdAt:new Date().toISOString()}]};
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(ok,fail,options){fixture.captures.push({ok,fail,options});}}});
    fixture.position=()=>fixture.captures.at(-1).ok({timestamp:Date.now(),coords:{latitude:12.345678,longitude:23.456789,accuracy:8}});
    const api={getSession:()=>session,can:()=>fixture.can,notify:(...args)=>fixture.notes.push(args),request:async(action,p={})=>{
      if(action==='chat.init')return {me};
      if(action==='chat.rooms')return {rooms:[structuredClone(room)]};
      if(action==='chat.members')return {members:[]};
      if(action==='chat.feed')return {messages:structuredClone(fixture.rows),prefs:structuredClone(prefs),readByPeer:'1'};
      if(action==='chat.production.order')return {available:true,number:'W-78',scope:'order',lines:[]};
      if(action==='chat.draft'){
        fixture.writes.push([action,p]);
        if(String(p.draftRevision)!==prefs.draftRevision)return {saved:false};
        prefs.draft=p.text;prefs.draftRevision=String(Number(prefs.draftRevision)+1);return {saved:true,draftRevision:prefs.draftRevision};
      }
      if(action==='chat.send'){
        fixture.writes.push([action,p]);const id=String(fixture.rows.length+1);
        fixture.rows.push({id,roomId:room.id,authorId:me.id,author:me.name,text:p.text,requestId:p.requestId,createdAt:new Date().toISOString()});
        if(String(p.draftRevision)===prefs.draftRevision){prefs.draft='';prefs.draftRevision=String(Number(prefs.draftRevision)+1);}
        return {id};
      }
      if(action==='chat.prefs'){Object.assign(prefs,p);return {};}
      return {};
    }};
    fixture.mount=WFChat.mount({api,container:document.querySelector('.wf-ops-body'),lang,params:{roomId:room.id}});
  },lang);
  await page.locator('.wf-production-card').waitFor();
  t.after(()=>assert.deepEqual(errors,[]));
  return {page,rejected};
}

test('the actual chat shell stages location in its existing draft and sends only to the current room on an explicit tap',async t=>{
  for(const [width,lang] of [[320,'ar'],[1120,'en']]){
    const {page,rejected}=await fixture(t,width,lang),draft=page.locator('.wf-chat-composer textarea');
    assert.equal(await page.locator('dialog[open]').count(),0,'a direct room link is not covered by the first-use guide');
    const open=async()=>{
      await page.locator('.wf-chat-attachments>summary').click();
      await page.getByRole('button',{name:lang==='ar'?'موقعي الحالي':'Current location',exact:true}).click();
    };
    await draft.fill('Loading entrance');await open();
    const dialog=page.getByRole('dialog');assert.match(await dialog.innerText(),/Assembly team/);
    assert.equal(await page.evaluate(()=>fixture.captures.length),0);
    await dialog.locator('[data-location-capture]').click();await page.evaluate(()=>fixture.position());
    assert.equal(await page.evaluate(()=>fixture.writes.some(([a])=>a==='chat.send')),false);
    await dialog.locator('[data-location-insert]').click();
    const link='https://www.openstreetmap.org/?mlat=12.345678&mlon=23.456789#map=17/12.345678/23.456789';
    assert.equal(await draft.inputValue(),'Loading entrance\n'+link);
    assert.equal(await page.evaluate(()=>fixture.writes.some(([a])=>a==='chat.send')),false);
    await draft.fill(link);await page.locator('.wf-chat-trailing-tools .wf-collab-primary').click();
    await page.locator('[data-msg="3"] .wf-chat-location-card').waitFor();
    const payload=await page.evaluate(()=>fixture.writes.find(([a])=>a==='chat.send')[1]);
    assert.equal(payload.roomId,'00000000-0000-4000-8000-000000000002');assert.equal(payload.text,link);
    assert.equal(await page.locator('[data-msg="3"] a').count(),1,'one map action, no duplicate raw-link paragraph');
    const layout=await page.locator('.wf-chat-composer').evaluate(e=>{
      const r=e.getBoundingClientRect(),button=e.querySelector('.wf-chat-primary-action'),b=button.getBoundingClientRect();
      return {fits:r.left>=-1&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1,hit:document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')===button};
    });assert.ok(layout.fits&&layout.hit,JSON.stringify(layout));
    assert.equal(rejected.some(url=>/openstreetmap|geocod|maptile/i.test(url)),false,'preview/render sends no location to a map service');
    const shots=path.join(require('node:os').tmpdir(),'mark274-integrated-shots');
    fs.mkdirSync(shots,{recursive:true});
    await page.screenshot({path:path.join(shots,engine.name()+'-'+lang+'-'+width+'.png')});
    await page.evaluate(()=>fixture.mount.dispose());await page.close();
  }
});

test('a full composer and retired account cannot accept a pending location callback',async t=>{
  const {page}=await fixture(t,390,'en'),draft=page.locator('.wf-chat-composer textarea');
  const open=async()=>{await page.locator('.wf-chat-attachments>summary').click();await page.getByRole('button',{name:'Current location',exact:true}).click();};
  await draft.fill('a'.repeat(7999));await open();
  await page.locator('[data-location-capture]').click();await page.evaluate(()=>fixture.position());
  await page.locator('[data-location-insert]').click();
  assert.equal(await page.getByRole('dialog').isVisible(),true);assert.equal((await draft.inputValue()).length,7999);
  await page.keyboard.press('Escape');await draft.fill('Keep this note');await open();
  await page.locator('[data-location-capture]').click();
  await page.evaluate(()=>{fixture.session.authGeneration++;dispatchEvent(new Event('wf-cloud-session-change'));fixture.position();});
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
  assert.equal(await page.evaluate(()=>fixture.writes.some(([a,p])=>a==='chat.send'||a==='chat.draft'&&p.text.includes('openstreetmap'))),false);
  await page.evaluate(()=>fixture.mount.dispose());
});
