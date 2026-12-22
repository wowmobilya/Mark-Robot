'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const screenshot=async(p,name)=>{
  if(process.env.CHAT_SCREENSHOT_DIR)await p.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'dock-'+engine.name()+'-'+name+'.png')});
};
const tabs=['rooms','status','calls','rewards','more'];
const panels={
  rooms:'.wf-chat-side .wf-chat-rooms',
  status:'#wow-chat-status[open][data-mode="list"] .ws-body',
  calls:'.wf-call-directory-page .wf-directory-scroll',
  rewards:'#wfWorkerRewards[open][data-tab-home="true"] .wr-content',
  more:'.wf-chat-settings-page[data-settings-view="home"] .wf-chat-settings-content'
};

async function launch(t,locale,policy={enabled:true,canView:true,rewards:true}){
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const pack=buildBusinessStartup(root,true),base=4+pack.readUInt32BE();
  const files=JSON.parse(pack.subarray(4,base));
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:locale==='ar'?360:320,height:740},isMobile:true,
    hasTouch:true,locale,serviceWorkers:'block',reducedMotion:locale==='ar'?'no-preference':'reduce',
    userAgent:'Mozilla/5.0 (Linux; Android 15; wv) MarkRobotAndroid/1.0.25 WowChatAndroid/1 WowLocalChat/1'});
  p.setDefaultTimeout(7000);
  const errors=[],writes=[],requests=[];
  p.on('pageerror',e=>errors.push(e.name+' '+e.message));
  const workspaceId='60000000-0000-4000-8000-000000000068';
  const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'Test',username:'chat_employee',
    status:'active',sessionVersion:1,permissions:['chat.view','chat.edit']};
  const room={id:'00000000-0000-4000-8000-000000000002',kind:locale==='ar'?'team':'group',role:'owner',name:'Test group',unread:0};
  const config=fs.readFileSync(path.join(root,'modules/platform/cloud/wow-cloud-config.js'),'utf8');
  const local='window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,projectUrl:origin,
    endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})+';';
  await p.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.hostname==='untrusted.invalid')errors.push('untrusted image request');
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/storage/v1/object/sign/mark-robot-private/fixture.png')
      return route.fulfill({contentType:'image/png',path:path.join(root,'assets/wow-mail-avatar.png')});
    if(req.method()==='POST'){
      const {action}=req.postDataJSON();
      const ok=data=>route.fulfill({json:{ok:true,...data}});
      if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))
        return ok({workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[]},
          session:{access_token:'fixture',refresh_token:'fixture-refresh',expires_at:Date.now()/1000+3600}});
      if(action==='chat.init')return ok({me:{...actor,avatar:'fixture-avatar'}});
      if(action==='chat.people')return ok({people:[]});
      if(action==='chat.asset'){
        requests.push(req.postDataJSON());
        return ok({url:origin+'/storage/v1/object/sign/mark-robot-private/fixture.png',mime:'image/png',
          expiresAt:new Date(Date.now()+60000).toISOString()});
      }
      if(action==='chat.rooms')return ok({rooms:[room]});
      if(action==='chat.members')return ok({members:[actor]});
      if(action==='chat.call.history')return ok({history:[{id:'prior',roomId:room.id,kind:'audio',status:'missed',
        callerId:actor.id,createdAt:new Date().toISOString()}]});
      if(action==='workerRewards.notice')return ok({enabled:policy.rewards,canManage:false,latest:null});
      if(action==='workerRewards.board')return ok({workspaceId,enabled:true,canManage:false,canAward:false,
        rows:[{accountId:actor.id,name:'Test',points:12,rank:1},{accountId:'00000000-0000-4000-8000-000000000007',
          name:'Other Worker',rank:2,points:0,avatar:'https://untrusted.invalid/private.jpg'}],selfId:actor.id});
      if(action==='workerRewards.detail'){
        requests.push(req.postDataJSON());
        return ok({accountId:actor.id,name:'Test',points:12,cyclePoints:12,earnedUsd:100,paidUsd:0,promotions:0,history:[]});
      }
      if(action==='chat.status.list'&&url.pathname==='/wow-chat-status'&&req.headers().authorization==='Bearer fixture')
        return ok({items:[],enabled:policy.enabled,canView:policy.canView,canPost:policy.canView&&policy.post!==false,hours:24});
      if(['chat.send','chat.call.start','chat.call.accept','chat.status.post','workerRewards.award'].includes(action))writes.push(action);
      return ok({});
    }
    const key=url.pathname==='/chat/'?'/index.html':url.pathname+url.search;
    if(!Object.hasOwn(files,key)||req.method()!=='GET')return route.abort();
    const [contentType,pos,size]=files[key];
    const bytes=pack.subarray(base+pos,base+pos+size);
    await route.fulfill({contentType,body:key==='/index.html'?bytes.toString().replace(config,local):bytes});
  });
  await p.addInitScript(lang=>{
    localStorage.setItem('wf_lang',lang);
    window.WowChatUpdatesPort={postMessage(){}};
  },locale);
  await p.goto(origin+'/chat/');
  await p.fill('#wfAccountLoginUsername',actor.username);
  await p.fill('#wfAccountLoginPassword','Fixture-only-password');
  await p.locator('#wfAccountLoginForm [type=submit]').tap();
  await p.locator('#page-chat.active .wf-chat-room').first().waitFor();
  await p.locator('#wowSetupCard .wow-setup-dismiss').tap();
  await p.locator('.wf-chat-dock [data-tab=rewards]').first().waitFor();
  await p.evaluate(()=>{window.originalChat=document.querySelector('#page-chat .wf-chat');});
  return {p,errors,writes,requests,actor};
}

// Verify hit testing, not just CSS visibility: modal top layers can leave a
// perfectly visible but inert dock beneath them.
async function inspect(p,id,expected=tabs){
  await p.locator(panels[id]).first().waitFor({state:'visible',timeout:1900});
  const stats=await p.evaluate(()=>{
    const result=[];
    for(const b of document.querySelectorAll('.wf-chat-dock button[data-tab]')){
      const r=b.getBoundingClientRect();
      if(!r.width||!r.height)continue;
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      if(!b.contains(hit))continue;
      const label=b.querySelector('span'),icon=b.querySelector('svg').getBoundingClientRect();
      const box=label.getBoundingClientRect(),line=parseFloat(getComputedStyle(label).lineHeight);
      const range=document.createRange();
      range.selectNodeContents(label);
      const text=range.getBoundingClientRect();
      result.push({tab:b.dataset.tab,current:b.getAttribute('aria-current'),x:r.x,
        iconY:icon.top+icon.height/2,labelY:box.top+box.height/2,
        singleLine:box.height<=line+1&&label.scrollWidth<=label.clientWidth+1&&
          text.left>=r.left-1&&text.right<=r.right+1&&box.bottom<=r.bottom+1,
        fit:r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1&&r.top>0&&r.bottom<=innerHeight+1,
        named:!!(b.textContent.trim()||b.getAttribute('aria-label')),disabled:b.disabled});
    }
    return result;
  });
  assert.deepEqual(stats.map(row=>row.tab),expected,id+' must leave the allowed destinations tappable');
  assert.deepEqual(stats.filter(row=>row.current==='page').map(row=>row.tab),[id]);
  assert.ok(stats.every(row=>row.fit&&row.named&&!row.disabled),id+' touch target size and accessible names');
  for(const row of stats){
    assert.ok(row.singleLine,id+' clips or wraps '+row.tab+' at '+p.viewportSize().width);
    assert.ok(Math.abs(row.iconY-stats[0].iconY)<1.5&&Math.abs(row.labelY-stats[0].labelY)<1.5,
      id+' shifts '+row.tab+' off the common baseline');
  }
  return stats;
}
async function touch(p,id){
  const point=await p.evaluate(id=>{
    for(const b of document.querySelectorAll('.wf-chat-dock button[data-tab="'+id+'"]')){
      const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      if(r.width&&b.contains(document.elementFromPoint(x,y)))return {x,y};
    }
    return null;
  },id);
  assert.ok(point,'blocked dock button '+id);
  await p.touchscreen.tap(point.x,point.y);
}
async function swipe(cdp,sign,vertical=false){
  const x=sign>0?76:252,y=385;
  const send=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  await send('touchStart',{x,y});
  for(let i=1;i<=6;i++)await send('touchMove',{x:x+(vertical?0:sign*25*i),y:y-(vertical?16*i:0)});
  await send('touchEnd');
}
async function wake(p){
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
  });
}

for(const locale of ['ar','en'])test(engine.name()+' WOW Chat dock '+locale+' keeps all five root panes interactive on repeated touch and warm resume',async t=>{
  const {p,errors,writes,requests,actor}=await launch(t,locale);
  const rtl=locale==='ar';
  const initial=await inspect(p,'rooms');
  assert.equal(await p.locator('html').getAttribute('data-wow-pattern'),'soft');
  assert.equal(initial[0].x>initial[4].x,rtl);
  for(const tab of ['status','calls','rewards','more','rooms','rewards','status','more','calls','rooms']){
    await touch(p,tab);
    await inspect(p,tab);
  }
  // No locator auto-wait or animation delays between touches. Last intent wins.
  for(const tab of ['calls','calls','status','rewards','more','status','rooms'])await touch(p,tab);
  await inspect(p,'rooms');
  await touch(p,'status');await inspect(p,'status');
  await wake(p);
  await inspect(p,'status');
  await touch(p,'rewards');await inspect(p,'rewards');
  const rewards=p.locator('#wfWorkerRewards');
  const standings=rewards.locator('[data-reward-section=standings]'),mine=rewards.locator('[data-reward-section=mine]');
  await rewards.locator('.wr-row.wr-self .wr-avatar img:not([hidden])').waitFor();
  assert.equal(await standings.getAttribute('aria-pressed'),'true');
  assert.equal(await mine.textContent(),rtl?'ملفي':'My profile');
  assert.equal(await rewards.locator('.wr-row:not(.wr-self) .wr-avatar').textContent(),'OW');
  assert.equal(await rewards.locator('button.wr-row:not(.wr-self)').count(),0);
  await screenshot(p,locale+'-standings');
  await mine.tap();await inspect(p,'rewards');
  await rewards.locator('.wr-mine [role=progressbar]').first().waitFor();
  assert.equal(await rewards.locator('.wr-mine [role=progressbar]').count(),1);
  await rewards.locator('.wr-profile .wr-avatar img:not([hidden])').waitFor();
  assert.equal(await mine.getAttribute('aria-pressed'),'true');
  assert.ok(await rewards.locator('.wr-content').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert.equal(await rewards.locator('[data-reward-action=teamIdea]').count(),locale==='ar'?1:0);
  await screenshot(p,locale+'-mine');
  await standings.tap();
  await rewards.locator('[data-reward-account]').first().tap();
  await rewards.locator('.wr-profile .wr-avatar img:not([hidden])').waitFor();
  assert.equal(await rewards.getAttribute('data-tab-home'),null);
  assert.equal(await mine.isVisible(),false);
  await rewards.locator('[data-reward-action=back]').tap();
  await mine.tap();await inspect(p,'rewards');
  for(const action of ['chat.asset','workerRewards.detail']){
    const records=requests.filter(r=>r.action===action);
    assert.ok(records.length>0);
    for(const r of records){
      if(action==='chat.asset')assert.equal(r.purpose,'profile');
      assert.equal(action==='chat.asset'?r.targetId:r.accountId,actor.id,action+' must use the authorized account');
    }
  }
  await touch(p,'rooms');await inspect(p,'rooms');
  if(engine===chromium){
    const cdp=await p.context().newCDPSession(p),next=rtl?1:-1;
    // Switching between two embedded panes must not focus a hidden opener.
    const home=p.locator('.wf-chat-dock:visible [data-tab=rooms]');
    await home.focus();
    await swipe(cdp,next);await inspect(p,'status');
    await swipe(cdp,next);await inspect(p,'calls');
    await p.keyboard.press('Escape');await inspect(p,'rooms');
    assert.ok(await home.evaluate(node=>node.isConnected&&node===document.activeElement));
    await swipe(cdp,next,true);await inspect(p,'rooms');
    await swipe(cdp,-next);await inspect(p,'rooms');
    for(const tab of tabs.slice(1)){await swipe(cdp,next);await inspect(p,tab);}
    await swipe(cdp,next);await inspect(p,'more');
    for(const tab of [...tabs].reverse().slice(1)){await swipe(cdp,-next);await inspect(p,tab);}
  }
  assert.ok(await p.evaluate(()=>originalChat.isConnected),'warm return retains the authorized view');
  await touch(p,'more');await inspect(p,'more');
  await p.locator('[data-setting="wow-pattern"]').tap();
  const options=p.locator('.wow-paper-options');
  assert.equal(await options.locator('[aria-pressed=true]').getAttribute('value'),'Soft');
  await options.locator('[value=Bold]').tap();
  await p.waitForFunction(()=>Object.keys(localStorage).some(k=>/^wow_paper_[0-9a-f]{64}$/.test(k)&&localStorage.getItem(k)==='Bold'));
  await wake(p);
  assert.equal(await p.locator('html').getAttribute('data-wow-pattern'),'bold');
  if(locale==='ar'){
    await touch(p,'rewards');await inspect(p,'rewards');await mine.tap();
    await rewards.locator('[data-reward-action=teamIdea]').tap();
    await p.locator('.wf-chat-back:visible').first().waitFor();
    assert.equal(await rewards.count(),0);
    assert.equal(await p.evaluate(()=>document.activeElement.matches('input,textarea')),false);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
});

async function mockPeople(p){
  await p.route('**/wow-cloud',route=>{
    const req=route.request();
    if(req.method()!=='POST'||req.postDataJSON().action!=='chat.people')return route.fallback();
    const people=Array.from({length:20},(_,i)=>({id:'00000000-0000-4000-8000-0000000000'+(i+30),
      name:'Person '+i,username:'person'+i,status:'active'}));
    return route.fulfill({json:{ok:true,people}});
  });
}
test(engine.name()+' WOW Chat tablet dock stays accessible in both orientations',async t=>{
  const {p,errors,writes}=await launch(t,'ar');
  await mockPeople(p);
  for(const [width,height] of [[1138,541],[777,1164],[1164,777],[800,1280],[1280,800],[1366,854]]){
    await p.setViewportSize({width,height});
    await p.locator('.wf-chat[data-compact-chat] .wf-chat-dock').waitFor();
    assert.equal(await p.locator('.wf-chat-main').isVisible(),false);
    if(width===1138 && height===541){
      const list=p.locator('.wf-chat-rooms');
      await list.locator('.wf-chat-room[data-room-id]').last().waitFor();
      const roomFits=await list.evaluate(el=>{
        const row=el.querySelector('.wf-chat-room[data-room-id]').getBoundingClientRect();
        const dock=document.querySelector('.wf-chat-dock').getBoundingClientRect();
        const box=el.getBoundingClientRect();
        return box.height>=row.height && row.top>=box.top-1 && row.bottom<=dock.top+1;
      });
      assert(roomFits,'a complete chat row fits above the dock on short landscape tablets');
    }
    const dialog=p.locator('#page-chat dialog.wf-collab-dialog[open]');
    for(let i=0;i<2;i++){
      await p.locator('.wf-chat-inbox-heading button.wf-chat-icon:visible').first().tap();
      await dialog.locator('.wf-chat-person').last().waitFor();
      await dialog.evaluate(node=>Promise.all(node.getAnimations().map(a=>a.finished)));
      const rect=await dialog.boundingBox();
      assert(rect.width>=width-2&&rect.height>=height-2,JSON.stringify(rect));
      await dialog.locator('header button').first().tap();
      await dialog.waitFor({state:'hidden'});
      await inspect(p,'rooms');
    }
    for(const id of [...tabs.slice(1),'rooms']){
      await touch(p,id);
      await inspect(p,id);
      const box=await p.locator('.wf-chat-dock:visible').boundingBox();
      assert(box.width>=width-40 && box.y+box.height<=height-11);
    }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
});
test(engine.name()+' Arabic Calls stays on one line across phone widths and rotation',async t=>{
  const {p,errors,writes}=await launch(t,'ar');
  await p.evaluate(()=>document.fonts.ready);
  for(const width of [320,346,360,390,412,430,568]){
    await p.setViewportSize({width,height:width===568?320:810});
    await touch(p,'calls');
    await inspect(p,'calls');
    const calls=p.locator('.wf-chat-dock:visible [data-tab=calls] span');
    assert.equal(await calls.innerText(),'المكالمات');
    await touch(p,'rooms');
    await inspect(p,'rooms');
  }
  await p.setViewportSize({width:360,height:740});
  await p.evaluate(()=>document.documentElement.style.setProperty('font-size','125%','important'));
  for(const id of tabs.slice(1)){await touch(p,id);await inspect(p,id);}
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
});

test(engine.name()+' owner policy removes hidden panes on wake and restores access in place',async t=>{
  const policy={enabled:false,canView:true,rewards:true};
  const {p,errors,writes}=await launch(t,'ar',policy);
  const status=p.locator('.wf-chat-dock [data-tab=status]');
  const update=async patch=>{
    Object.assign(policy,patch);
    await p.evaluate(()=>{const now=Date.now();Date.now=()=>now+65000+performance.now();});
    await wake(p);
  };
  await status.waitFor({state:'detached'});
  assert.equal(await p.locator('.wf-chat-status-entry').count(),0);
  await inspect(p,'rooms',['rooms','calls','rewards','more']);
  await update({enabled:true});
  await status.waitFor();
  await touch(p,'status');await inspect(p,'status');
  const add=p.locator('#wow-chat-status [data-action=add]');
  await add.waitFor();await update({post:false});await add.waitFor({state:'detached'});
  await inspect(p,'status');
  await update({canView:false,rewards:false});
  await p.locator('#wow-chat-status,.wf-chat-dock [data-tab=status],.wf-chat-dock [data-tab=rewards]').first().waitFor({state:'detached'});
  assert.equal(await p.locator('.wf-chat-sections').count(),0);
  await inspect(p,'rooms',['rooms','calls','more']);
  await screenshot(p,'hidden');
  await touch(p,'calls');await inspect(p,'calls',['rooms','calls','more']);
  await update({canView:true,rewards:true});
  await status.waitFor();await p.locator('.wf-chat-dock [data-tab=rewards]').waitFor();
  await inspect(p,'calls');
  assert.ok(await p.evaluate(()=>window.originalChat===document.querySelector('#page-chat .wf-chat')));
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
});

test(engine.name()+' WOW Chat keeps the close button visible on short phones',async t=>{
  const {p,errors,writes}=await launch(t,'ar');
  await mockPeople(p);
  await p.setViewportSize({width:568,height:320});
  const open=p.locator('.wf-chat-inbox-heading button.wf-chat-icon:visible').first();
  assert.ok((await open.boundingBox()).height>=44);
  await open.tap();
  const d=p.locator('#page-chat dialog.wf-collab-dialog[open]');
  await d.locator('.wf-chat-person').last().waitFor();
  const pos=await d.evaluate(node=>{
    const title=node.querySelector('header'),list=node.querySelector('.wf-chat-people');
    const before=title.getBoundingClientRect().top;
    list.scrollTop=list.scrollHeight;node.scrollTop=node.scrollHeight;
    return {scrolled:list.scrollTop>0,shift:title.getBoundingClientRect().top-before};
  });
  assert.ok(pos.scrolled&&Math.abs(pos.shift)<1);
  await d.locator('header button').first().tap();
  await d.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
});
