'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID:uuid}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const {chromium,firefox}=require('playwright');
const read=file=>readFile(path.resolve(__dirname,'../supabase',file),'utf8');
const origin='https://contact.test';

// Test the real two-way transport and the production SQL + Edge validators.
// Only replace authentication, the database connection, TURN and media hardware.
async function fixture(t,engine){
  const {createProviderTestDatabase}=await import('../supabase/testing/provider-fixtures.mjs');
  const {createFounderContactActions}=await import('../supabase/functions/wow-cloud/modules/founder-contact.mjs');
  const db=await createProviderTestDatabase();
  const workspaceId=uuid(),events=[],errors=[];
  let browser;
  t.after(async()=>{await browser?.close();await db.close();});
  for(const file of JSON.parse(await read('release.json')).migrations.slice(1)){
    if(file==='modules/founder-contact.sql')break;
    await db.exec(await read(file));
  }
  await db.exec(await read('modules/founder-contact.sql'));
  await db.query("insert into public.wow_workspaces(id,name) values($1,'Test company')",[workspaceId]);
  const actors={};
  for(const role of ['founder','owner']){
    const userId=uuid(),sessionId=uuid(),email=userId+'@fixture.invalid';
    actors[role]={userId,sessionId};
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[userId,email]);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    if(role==='founder')await db.query('insert into public.wow_platform_owners(user_id) values($1)',[userId]);
    else{
      await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,$3,'fixtureowner','Test Owner','owner')",[userId,workspaceId,email]);
      await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
      await db.query("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'management',true,'{}',1,now())",[workspaceId]);
    }
  }
  const actions=createFounderContactActions({
    founderContactRpc:async(actor,action,data)=>(await db.query(
      'select public.wow_founder_contact($1,$2,$3,$4) as result',
      [actor.userId,actor.sessionId,action,JSON.stringify(data)])).rows[0].result
  });
  browser=engine===firefox?await firefox.launch({firefoxUserPrefs:{
    'media.navigator.streams.fake':true,'media.autoplay.default':0,'media.peerconnection.ice.loopback':true
  }}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:[
    '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-networking','--mute-audio'
  ]});
  async function open(role){
    const founder=role==='founder',lang=founder?'en':'ar';
    const page=await browser.newPage({serviceWorkers:'block',hasTouch:true,locale:lang,
      viewport:founder?{width:1280,height:850}:{width:360,height:740},
      colorScheme:founder?'light':'dark',reducedMotion:founder?'no-preference':'reduce'});
    page.setDefaultTimeout(9000);
    page.on('pageerror',e=>errors.push(e.name));
    await page.route('**/*',route=>route.request().url()===origin+'/'?
      route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><html lang="'+lang+'"><meta name="color-scheme" content="dark light"><body><button id="thread">Contact</button></body></html>'}):route.abort());
    await page.exposeFunction('localRequest',async(name,payload)=>{
      const action=(founder?'platform.':'')+name;
      try{
        const result=await actions[action]({actor:actors[role],body:{action,...payload}});
        if(name==='founder.call.ice')result.iceServers=[];
        events.push({role,name,status:result.call?.status});
        return result;
      }catch(error){
        const safe=String(error.code||'error').replace(/[^A-Z0-9_]/g,'');
        errors.push(name+' '+safe);
        throw Error(safe);
      }
    });
    await page.goto(origin);
    for(const name of ['calls','messages']){
      const base=path.resolve(__dirname,'../modules/founder-contact',name);
      await page.addStyleTag({path:base+'.css'});
      await page.addScriptTag({path:base+'.js'});
    }
    await page.evaluate(({role,lang,workspaceId,synthesize})=>{
      const founder=role==='founder';
      const Peer=window.RTCPeerConnection;
      window.peers=[];window.captures=[];
      window.RTCPeerConnection=class extends Peer {
        constructor(config){
          if(config.iceServers?.length)throw Error('unexpected external relay');
          super(config);peers.push(this);
        }
      };
      const devices=navigator.mediaDevices;
      // Firefox receives only a canvas and a Web Audio oscillator. No device
      // permission is granted, so even unsupported platforms cannot use hardware.
      const capture=synthesize?async constraints=>{
        const audio=new AudioContext(),source=audio.createOscillator(),output=audio.createMediaStreamDestination();
        source.connect(output);source.start();await audio.resume();
        const stream=output.stream;
        let frame;
        if(constraints.video){
          const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
          canvas.width=320;canvas.height=180;
          let index=0;
          frame=setInterval(()=>{ctx.fillStyle='hsl('+(index++)+',80%,50%)';ctx.fillRect(0,0,320,180);},70);
          stream.addTrack(canvas.captureStream(15).getVideoTracks()[0]);
        }
        const done=setInterval(()=>{if(!stream.active){clearInterval(frame);clearInterval(done);audio.close();}},250);
        return stream;
      }:devices.getUserMedia.bind(devices);
      devices.getUserMedia=async constraints=>{
        const stream=await capture(constraints);
        captures.push(stream);
        return stream;
      };
      window.ui=window.WFFounderMessages.mount({request:window.localRequest,scope:()=>role,lang,founder});
      document.querySelector('#thread').onclick=()=>ui.open(founder?workspaceId:undefined);
    },{role,lang,workspaceId,synthesize:engine===firefox});
    return page;
  }
  return {owner:await open('owner'),founder:await open('founder'),db,events,errors};
}

async function waitForEvent(events,role,name,after=0){
  for(let tries=0;tries<160;tries++){
    if(events.slice(after).some(e=>e.role===role&&e.name==='founder.call.'+name))return;
    await new Promise(r=>setTimeout(r,75));
  }
  assert.fail('No '+role+' '+name+' event: '+JSON.stringify(events.slice(after)));
}

async function knock(f,source,kind){
  const target=source==='owner'?'founder':'owner',caller=f[source],callee=f[target];
  const before=f.events.length;
  const captured=await callee.evaluate(()=>captures.length);
  await caller.locator('#thread').tap();
  await caller.locator('.wfm-'+kind).tap();
  await waitForEvent(f.events,source,'start',before);
  await callee.evaluate(()=>ui.refresh());
  await callee.locator('dialog.wfc-surface[data-phase=incoming]').waitFor();
  assert.equal(await callee.locator('.wfc-name').innerText(),source==='owner'?'Test Owner':'Mark Admin');
  assert.equal(await callee.evaluate(()=>captures.length),captured,'an incoming call cannot start capture');
  assert.ok(!f.events.slice(before).some(e=>e.role===target&&e.name==='founder.call.ice'));
  return {caller,callee,target,before};
}
async function released(f){
  for(const p of [f.founder,f.owner]){
    await p.evaluate(()=>ui.refresh());
    await p.locator('dialog.wfc-surface').waitFor({state:'detached'});
    assert.ok(await p.evaluate(()=>captures.every(s=>s.getTracks().every(t=>t.readyState==='ended'))
      &&peers.every(pc=>pc.connectionState==='closed')));
  }
  assert.deepEqual(f.errors,[]);
}
async function connected(page,kind){
  await page.locator('dialog.wfc-surface[data-phase=active]').waitFor();
  const media=kind==='video'?['audio','video']:['audio'];
  assert.deepEqual(await page.evaluate(()=>captures.at(-1).getTracks().map(t=>t.kind).sort()),media);
  await page.waitForFunction(async media=>{
    const pc=peers.at(-1);
    const stats=[...(await pc.getStats()).values()];
    return media.every(kind=>stats.some(s=>s.type==='inbound-rtp'&&s.kind===kind&&s.bytesReceived>0&&
        (kind!=='video'||s.framesDecoded>0))&&stats.some(s=>s.type==='outbound-rtp'&&s.kind===kind&&s.bytesSent>0));
  },media,{polling:200});
  if(kind==='video')await page.waitForFunction(()=>document.querySelector('video.wfc-remote').videoWidth>0);
  const actions=await page.locator('.wfc-row button:visible').evaluateAll(buttons=>buttons.map(button=>{
    const r=button.getBoundingClientRect();
    return r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1;
  }));
  assert.ok(actions.length>=3&&actions.every(Boolean),'all visible controls fit');
}
async function join(f,source,kind){
  const {caller,callee,target,before}=await knock(f,source,kind);
  await callee.locator('.wfc-phone').tap();
  await waitForEvent(f.events,target,'accept',before);
  await caller.evaluate(()=>ui.refresh());
  await Promise.all([connected(caller,kind),connected(callee,kind)]);
  for(const page of [caller,callee]){
    await page.locator('.wfc-mic').tap();
    assert.equal(await page.evaluate(()=>captures.at(-1).getAudioTracks()[0].enabled),false);
    await page.locator('.wfc-mic').tap();
    if(kind==='video'){
      await page.locator('.wfc-camera').tap();
      assert.equal(await page.evaluate(()=>captures.at(-1).getVideoTracks()[0].enabled),false);
      await page.locator('.wfc-camera').tap();
    }
    await page.locator('.wfc-down').tap();
    await page.locator('.wfc-back').tap();
    assert.ok(await page.locator('dialog.wfc-surface[open]').isVisible());
  }
  if(kind==='video'){
    await Promise.all(['founder','owner'].map(role=>waitForEvent(f.events,role,'heartbeat',before)));
    assert.equal(await f.founder.locator('.wfc-screen').isVisible(),false);
  }
  await callee.locator('.wfc-end').tap();
  await waitForEvent(f.events,target,'hangup',before);
  await released(f);
}

for(const engine of process.env.WOW_FOUNDER_FIREFOX==='1'?[firefox]:[chromium])
test(engine.name()+': real ICE/DTLS and two-way synthetic media with owner/founder sessions, consent and teardown',{timeout:90000},async t=>{
  const f=await fixture(t,engine);
  for(const page of [f.owner,f.founder])assert.equal(await page.evaluate(()=>captures.length),0);
  try{
    await join(f,'owner','audio');
    await join(f,'founder','video');
    await join(f,'founder','audio');
    await join(f,'owner','video');
    for(const [role,kind] of [['owner','video'],['founder','audio']]){
      const {callee,target,before}=await knock(f,role,kind);
      await callee.locator('.wfc-end').tap();
      await waitForEvent(f.events,target,'reject',before);
      await released(f);
    }
    const result=(await f.db.query('select status,offer is null and answer is null as cleared from wow_founder_contact.calls order by created_at')).rows;
    assert.deepEqual(result.map(x=>x.status),['ended','ended','ended','ended','rejected','rejected']);
    assert.ok(result.every(x=>x.cleared));
  }catch(error){
    t.diagnostic(JSON.stringify({errors:f.errors,events:f.events}));
    throw error;
  }
});
