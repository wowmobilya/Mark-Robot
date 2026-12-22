'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {prepare}=require('./fixtures/chat-reentry.cjs');
const engine=require('playwright')[process.env.BROWSER_ENGINE||'chromium'];
const script=file=>({path:path.resolve(__dirname,'..',file)});

async function launch(t){
  const browser=await engine.launch(engine.name()==='chromium'?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  return browser;
}

test('WOW CHAT restores the original verified conversation after rapid lifecycle events, without reopening it or losing drafts',async t=>{
  const browser=await launch(t);
  for(const [width,height,lang] of [[360,740,'ar'],[834,1112,'en'],[1366,768,'ar']]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,reducedMotion:lang==='ar'?'reduce':'no-preference'});
    page.setDefaultTimeout(6500);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(lang=>{
      window.WFMarkChatApp=true;
      document.addEventListener('DOMContentLoaded',()=>{
        const html=document.documentElement;html.lang=lang;html.dataset.wfAccountState='ready';html.dataset.wfChatApp='';
      });
    },lang);
    await prepare(page,{lang,employee:true});
    await page.evaluate(()=>{
      const can=WFAccountAccess.can;
      window.checking=false;window.navigations=[];
      Object.assign(WFAccountAccess,{actor:()=>person,hasAccounts:()=>true,isRevalidating:()=>checking,
        can:key=>!checking&&can(key),canRoute:id=>id==='chat'&&WFAccountAccess.can('chat.view')});
      const show=showPage;
      window.showPage=(...args)=>{navigations.push(args);return show(...args);};
    });
    await page.addScriptTag(script('chat/app.js'));
    const field=page.locator('.wf-chat-composer textarea');
    const draft=lang==='ar'?'رسالة لم تُرسل بعد':'Unsent draft';
    if(width<1000)await field.tap();else await field.focus();
    await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-feed [data-timeline-key]').length>=64);
    await field.fill(draft);
    assert.equal(await field.inputValue(),draft,'Initial draft was not entered at '+width+'px');
    await page.evaluate(()=>{
      window.original=document.querySelector('.wf-chat');
      window.originalDraft=original.querySelector('.wf-chat-composer textarea');
      window.restore=()=>{for(let i=0;i<10;i++)WOWChatResume.repair();};
      restore();
    });
    assert.deepEqual(await page.evaluate(()=>navigations),[]);
    await page.evaluate(()=>{
      const feed=original.querySelector('.wf-chat-feed');feed.scrollTop=365;
      window.reading=feed.scrollTop;
      dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
      checking=true;
      dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
      restore();
    });
    assert.equal(await field.count(),0);
    assert.equal(await page.locator('#page-chat .wf-module-notice[aria-busy]').isVisible(),true);
    await page.evaluate(()=>{checking=false;dispatchEvent(new Event('wf-account-access-change'));restore();});
    await field.waitFor();
    const [before,after]=await page.evaluate(()=>[reading,original.querySelector('.wf-chat-feed').scrollTop]);
    assert(before>0&&Math.abs(before-after)<3,'Reading position at '+width+'px went from '+before+' to '+after);
    assert.equal(await field.inputValue(),draft);
    assert.equal(await field.evaluate(node=>node===originalDraft),true);
    await page.evaluate(()=>{
      document.querySelector('#page-chat').classList.remove('active');
      document.querySelector('#page-dashboard').classList.add('active');
      checking=true;restore();
    });
    assert.deepEqual(await page.evaluate(()=>navigations),[]);
    await page.evaluate(()=>{checking=false;dispatchEvent(new Event('wf-account-access-change'));restore();});
    assert.deepEqual(await page.evaluate(()=>navigations),[['chat',false]]);
    await page.evaluate(()=>{original.remove();restore();});
    await field.waitFor();
    assert.equal(await field.evaluate(node=>node===originalDraft),true);
    assert.equal(await field.inputValue(),draft);
    assert.equal(await page.evaluate(()=>confirmCalls),0);
    assert.equal(await page.evaluate(()=>requestLog.filter(row=>row.action==='chat.init').length),1);
    await page.evaluate(()=>{
      dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
      allowed=false;dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
      dispatchEvent(new Event('wf-account-access-change'));restore();
    });
    assert.equal(await page.locator('#wf-mark-chat-access').isVisible(),true);
    assert.equal(await field.count(),0);
    assert.equal(await page.evaluate(()=>WOWChatResume.repair()),false);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

test('a permission check racing the chat mount cannot leave a permanently loading page or reopen a locked account',async t=>{
  const browser=await launch(t),page=await browser.newPage();
  await page.setContent('<html lang="en" data-wf-account-state="ready"><body><main id="page-chat" class="page active"><div></div></main></body></html>');
  await page.evaluate(()=>{
    window.WFMarkChatApp=true;window.count=0;window.checking=false;
    const person={id:'test',status:'active',role:'owner'};
    window.WFAccountAccess={can:()=>!checking,canRoute:()=>!checking,actor:()=>person,isRevalidating:()=>checking,
      service:{getSnapshot:()=>({configured:true,currentAccount:person})}};
    window.WFCloud={getSnapshot:()=>({mode:'remote',workspaceId:'demo',userId:'test',currentAccount:person,authenticated:true})};
    window.WFAccountPolicy={can:()=>true,permissionForRoute:()=>'chat.view'};
    window.WFOperations={register:()=>({page:document.querySelector('main'),body:document.querySelector('main div')}),locale:()=>'en',icon:()=>''};
    window.showPage=()=>{throw Error('unexpected navigation');};
  });
  await page.addScriptTag(script('chat/app.js'));
  await page.addScriptTag(script('modules/platform/registry.js'));
  await page.evaluate(()=>{WFModules.register({id:'chat',permission:'chat.view',async mount({container}){
    count++;
    const view=document.createElement('section');view.className='wf-chat';view.textContent='test';container.append(view);
    if(count===1){checking=true;await Promise.resolve();}
    return {dispose:()=>view.remove()};
  }});});
  await page.locator('.wf-module-notice').waitFor({timeout:2500});
  await page.evaluate(()=>{checking=false;dispatchEvent(new Event('wf-account-access-change'));});
  await page.locator('.wf-chat').waitFor({timeout:2500});
  assert.equal(await page.evaluate(()=>count),2);
  await page.evaluate(()=>{
    document.documentElement.dataset.wfAccountState='locked';
    document.querySelector('main').classList.remove('active');
  });
  assert.equal(await page.evaluate(()=>WOWChatResume.repair()),false);
});

test('a failed WOW CHAT launch recovers once in place after reconnect and keeps manual retry available',async t=>{
  const browser=await launch(t);
  for(const retryFails of [false,true]){
    const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,locale:'ar',serviceWorkers:'block'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{get:()=>!!window.connected});});
    page.setDefaultTimeout(5500);
    const entry='https://wow-entry.test/chat/?open=fixture#join';
    let attempts=0,documentLoads=0,release;
    const wait=new Promise(resolve=>{release=resolve;});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!=='https://wow-entry.test')return route.abort();
      if(url.pathname==='/chat/'){
        documentLoads++;
        return route.fulfill({path:path.resolve(__dirname,'../chat/index.html'),contentType:'text/html'});
      }
      if(url.pathname!=='/index.html')return route.abort();
      attempts++;
      if(attempts===1)return route.abort('internetdisconnected');
      if(attempts===2){
        await wait;
        if(retryFails)return route.fulfill({status:503,body:'unavailable'});
      }
      return route.fulfill({contentType:'text/html',body:'<html><body id="wf-owner-activation-bootstrap">Ready</body></html>'});
    });
    await page.goto(entry);
    const retry=page.locator('#retry');
    await retry.waitFor();
    assert.equal(await page.locator('main img').isVisible(),false,'no broken image on a cold offline start');
    assert.equal(attempts,1);
    assert.equal(await page.locator('.entry-art svg').isVisible(),true);
    assert.match(await page.locator('#state').textContent(),/عودة الإنترنت/);
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await retry.isVisible(),true,'no background read while still offline');
    const signal=()=>page.evaluate(()=>{
      window.connected=true;
      window.dispatchEvent(new Event('online'));
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('online'));
      document.querySelector('#retry')?.click();
    });
    const started=page.waitForRequest('https://wow-entry.test/index.html');
    await signal();await started;
    assert.equal(await retry.isVisible(),false);
    release();
    if(retryFails){
      await retry.waitFor();
      await page.evaluate(()=>{window.dispatchEvent(new Event('online'));document.dispatchEvent(new Event('visibilitychange'));});
      assert.equal(await retry.isVisible(),true,'no automatic retry loop');
      await retry.tap();
    }
    await page.getByText('Ready',{exact:true}).waitFor();
    await signal();
    assert.equal(documentLoads,1);
    assert.equal(attempts,retryFails?3:2);
    assert.equal(page.url(),entry);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

test('a reconnect during a stalled first launch waits for that read to fail before retrying',async t=>{
  const page=await (await launch(t)).newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  let attempts=0,release;
  const wait=new Promise(resolve=>{release=resolve;});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/chat/')return route.fulfill({path:path.resolve(__dirname,'../chat/index.html')});
    if(url.pathname!=='/index.html')return route.abort();
    if(++attempts===1){await wait;return route.abort('connectionreset');}
    return route.fulfill({contentType:'text/html',body:'<html><body id="wf-owner-activation-bootstrap">Recovered</body></html>'});
  });
  await page.goto('https://wow-entry.test/chat/');
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  });
  assert.equal(attempts,1);
  release();
  await page.getByText('Recovered',{exact:true}).waitFor();
  assert.equal(attempts,2);
});

test('an interrupted shell read that never settles is retired promptly after reconnect, without overlapping reads',async t=>{
  const page=await (await launch(t)).newPage({serviceWorkers:'block'});
  await page.addInitScript(()=>{
    window.reads=[];
    const realFetch=window.fetch.bind(window);
    window.fetch=(url,options)=>{
      if(url!=='/index.html')return realFetch(url,options);
      const row={referrer:options.referrerPolicy};
      window.reads.push(row);
      if(reads.length===1)return new Promise((_,reject)=>{
        options.signal.addEventListener('abort',()=>{row.aborted=true;reject(Error('aborted'));});
      });
      if(!reads[0].aborted)throw Error('overlap');
      return Promise.resolve(new Response('<html><body id="wf-owner-activation-bootstrap">Recovered</body></html>',
        {headers:{'Content-Type':'text/html'}}));
    };
  });
  await page.route('**/*',route=>new URL(route.request().url()).pathname==='/chat/'?
    route.fulfill({path:path.resolve(__dirname,'../chat/index.html')}):route.abort());
  await page.goto('https://wow-entry.test/chat/?open=fixture#join');
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('offline'));
    for(let i=0;i<8;i++)window.dispatchEvent(new Event('online'));
  });
  await page.getByText('Recovered',{exact:true}).waitFor({timeout:4500});
  assert.deepEqual(await page.evaluate(()=>window.reads),[{referrer:'no-referrer',aborted:true},{referrer:'no-referrer'}]);
});

test('chat reconciles a restored permission on foreground and keeps a focused sign-out button stable on unchanged denials',async t=>{
  const page=await (await launch(t)).newPage();
  await page.setContent('<html lang="en" data-wf-account-state="ready"><body><main id="page-chat"></main></body></html>');
  await page.evaluate(()=>{
    window.WFMarkChatApp=true;window.allowed=false;window.navigation=0;
    window.WFAccountAccess={canRoute:()=>allowed,actor:()=>({id:'owner'}),hasAccounts:()=>true};
    window.showPage=()=>{navigation++;document.querySelector('main').classList.add('active');};
  });
  await page.addScriptTag(script('chat/app.js'));
  const note=page.locator('#wf-mark-chat-access');
  await note.locator('button').focus();
  const stable=await page.evaluate(()=>{
    const original=document.activeElement;
    for(let i=0;i<5;i++)dispatchEvent(new Event('wf-account-access-change'));
    return original.isConnected&&original===document.activeElement;
  });
  assert.equal(stable,true);
  await page.evaluate(()=>{allowed=true;dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
  assert.equal(await note.count(),0);
  assert.equal(await page.evaluate(()=>navigation),1);
  await page.evaluate(()=>{allowed=false;document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await note.isVisible(),true);
  assert.equal(await page.evaluate(()=>navigation),1);
});

// Freeze just the composer debounce. Even a task already taken off the timer
// queue must not write after a decision or a subsequent edit.
async function conflictingDraft(t,{mine='Here',other='There',lang='en',width=390,mentions=[],beforeOpen=null}={}){
  const browser=await launch(t);
  const page=await browser.newPage({viewport:{width,height:760},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(6500);
  await page.addInitScript(()=>{
    window.WFMarkChatApp=true;
    document.addEventListener('DOMContentLoaded',()=>document.documentElement.dataset.wfChatApp='');
  });
  await prepare(page,{lang,employee:true,beforeOpen});
  const field=page.locator('.wf-chat-composer textarea:enabled');
  await page.locator('[data-msg="64"]').waitFor();
  await field.waitFor();
  await page.evaluate(()=>{
    const later=window.setTimeout.bind(window);
    window.edits=[];
    window.setTimeout=(fn,ms,...args)=>{
      if(ms!==550)return later(fn,ms,...args);
      edits.push(()=>fn(...args));
      return later(()=>{},60000);
    };
  });
  await field.fill(mine);
  assert.equal(await field.inputValue(),mine);
  await page.evaluate(({other,mentions})=>{
    if(!edits.length)throw Error('Missing pending save');
    Object.assign(prefs,{draft:other,draftRevision:'2',draftMentions:mentions});
    window.clockOffset+=90000;
    dispatchEvent(new Event('online'));
  },{other,mentions});
  const panel=page.locator('.wf-chat-draft-info');
  await panel.locator('button').first().waitFor();
  return {page,field,panel};
}
async function drainDebounce(page){
  await page.evaluate(async()=>{
    for(const run of edits.splice(0))await run();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
}
const writes=page=>page.evaluate(()=>requestLog.filter(r=>r.action==='chat.draft').map(r=>r.payload));

test('device refresh between a server conflict and a tap cannot replace the verified merge target',async t=>{
  const {page,field,panel}=await conflictingDraft(t,{beforeOpen:()=>{
    const mount=WFChat.mount;
    WFChat.mount=args=>mount({...args,api:{...args.api,request:async(...params)=>{
      const result=await args.api.request(...params);
      return params[0]==='chat.feed'&&window.devicePreview?{...result,_sync:{source:'device',stale:false}}:result;
    }}});
  }});
  await page.evaluate(()=>{
    window.devicePreview=true;
    Object.assign(prefs,{draft:'Cached preview must not be accepted',draftRevision:'2'});
    window.messageCount=65;window.clockOffset+=90000;
    dispatchEvent(new Event('online'));
  });
  await page.locator('[data-msg="65"]').waitFor();
  await panel.locator('.wf-chat-combine').tap();
  assert.equal(await field.inputValue(),'Here\n\nThere');
  await drainDebounce(page);
  await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.draft'));
  assert.deepEqual((await writes(page)).map(r=>[r.text,r.draftRevision]),[['Here\n\nThere','2']]);
});

test('accepting a newer draft cannot replay discarded text or erase it with an old clear',async t=>{
  const {page,field,panel}=await conflictingDraft(t);
  await field.fill('');
  await panel.getByRole('button',{name:'Use newer draft',exact:true}).tap();
  assert.equal(await field.inputValue(),'There');
  await drainDebounce(page);
  assert.deepEqual(await writes(page),[]);
  assert.equal(await page.evaluate(()=>prefs.draft),'There');
  await field.fill('A new edit');
  await drainDebounce(page);
  assert.deepEqual((await writes(page)).map(r=>[r.text,r.draftRevision]),[['A new edit','2']]);
});

test('keeping my draft submits one save even when earlier callbacks run',async t=>{
  const {page,field,panel}=await conflictingDraft(t);
  await field.fill('Latest text');
  await panel.getByRole('button',{name:'Keep my draft',exact:true}).tap();
  await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.draft'));
  await drainDebounce(page);
  assert.deepEqual((await writes(page)).map(r=>[r.text,r.draftRevision]),[['Latest text','2']]);
});

test('combine keeps text and selected mentions, remains editable and never posts a message',async t=>{
  const member={id:'00000000-0000-4000-8000-000000000003',username:'samir'};
  const {page,field,panel}=await conflictingDraft(t,{lang:'ar',width:320,mine:'مسودتي',other:'للورشة @samir',mentions:[member]});
  const combine=panel.getByRole('button',{name:'دمج المسودتين',exact:true});
  await combine.waitFor();
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('button')].every(b=>b.offsetHeight>=44)));
  await combine.tap();
  const text='مسودتي\n\nللورشة @samir';
  assert.equal(await field.inputValue(),text);
  await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.draft'));
  await drainDebounce(page);
  const saved=await writes(page);
  assert.equal(saved.length,1);
  assert.deepEqual([saved[0].draftRevision,saved[0].text,saved[0].mentionTargets],['2',text,[member]]);
  assert.equal(await page.evaluate(()=>requestLog.some(r=>r.action==='chat.send')),false);
  assert.equal(await field.isEditable(),true);
});

test('combine follows current text and never silently truncates a draft',async t=>{
  const {field,panel}=await conflictingDraft(t);
  const combine=panel.getByRole('button',{name:'Combine drafts',exact:true});
  await combine.waitFor();
  for(const text of ['There',' ','x'.repeat(7994)]){
    await field.fill(text);
    assert.equal(await combine.isVisible(),false);
    assert.equal(await field.inputValue(),text);
  }
  await field.fill('Ready');
  assert.equal(await combine.isVisible(),true);
});

test('a stalled decorative asset cannot block a validated chat shell',async t=>{
  const page=await (await launch(t)).newPage({serviceWorkers:'block'});
  let release;
  const blocked=new Promise(resolve=>{release=resolve;});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/chat/')return route.fulfill({path:path.resolve(__dirname,'../chat/index.html')});
    if(url.pathname==='/index.html')return route.fulfill({contentType:'text/html',body:'<html><body id="wf-owner-activation-bootstrap">Ready now</body></html>'});
    await blocked;await route.abort().catch(()=>{});
  });
  try{
    await page.goto('https://wow-entry.test/chat/',{waitUntil:'commit'});
    await page.getByText('Ready now',{exact:true}).waitFor({timeout:3500});
  }finally{release();}
});

test('a delayed empty feed from before a confirmed write cannot erase a resumed draft',async t=>{
  const browser=await launch(t);
  const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  await prepare(page,{lang:'ar',employee:true,beforeOpen:()=>{
    const send=WFCloud.request.bind(WFCloud);
    let delayed=null;
    WFCloud.request=async(action,data)=>{
      const answer=await send(action,data);
      if(action==='chat.feed'){
        if(!delayed)delayed=structuredClone(answer);
        else if(window.useOlderFeed){
          return {...delayed,messages:[...delayed.messages,{...delayed.messages.at(-1),id:'65',text:'Delayed snapshot'}]};
        }
      }
      return answer;
    };
  }});
  const field=page.locator('.wf-chat-composer textarea');
  await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-feed [data-timeline-key]').length>=64);
  const draft='نص محفوظ قبل عودة الشاشة';
  await field.fill(draft);
  await page.waitForFunction(text=>prefs.draft===text,draft);
  await page.evaluate(()=>{
    window.useOlderFeed=true;
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    dispatchEvent(new Event('online'));
  });
  await page.locator('.wf-chat-feed [data-msg="65"]').waitFor();
  assert.equal(await field.inputValue(),draft);
  assert.equal(await page.evaluate(()=>prefs.draftRevision),'2');
});
