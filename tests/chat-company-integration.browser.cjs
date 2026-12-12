'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {launch,prepare}=require('./fixtures/chat-reentry.cjs');

async function openChat(t,{lang='en',viewport={width:1280,height:850},business=false}={}){
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport});
  page.setDefaultTimeout(8000);
  await page.addInitScript(business=>Object.defineProperty(window,'WFAccountAccess',{configurable:true,set(value){
    // Grant the fixture employee AI before the registry captures the account scope.
    person.permissions.push('assistant.view');
    if(business)person.permissions.push('invoices.view','finance.view');
    Object.defineProperty(window,'WFAccountAccess',{value,configurable:true,writable:true});
  }}),business);
  await prepare(page,{lang,employee:true});
  await page.locator('[data-msg="64"]').waitFor();
  for(const file of ['modules/assistant/core.js','modules/chat/work-center.js','modules/chat/work-center-view.js','modules/chat/cloud-bot-view.js']){
    await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  }
  if(business){
    for(const file of ['modules/chat/delivery.js','modules/finance/core.js','modules/chat/company-operations-view.js']){
      await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
    }
    await page.addStyleTag({path:path.resolve(__dirname,'../modules/chat/company-operations.css')});
  }
  await page.addStyleTag({path:path.resolve(__dirname,'../modules/chat/work-center.css')});
  await page.evaluate(business=>{
    window.companyAi={enabled:true,financeGranted:true,requests:[],financeRequests:[],aborts:[],held:new Set(),waiting:new Map(),checking:false};
    const fixture=companyAi,can=WFAccountAccess.can,base=WFCloud.request;
    if(business)window.WFOperations={...(window.WFOperations||{}),state:()=>({invoices:[{id:15,invNo:'M-150',deliveryDate:'2099-12-01'}]})};
    WFAccountAccess.can=permission=>can(permission)&&(permission!=='assistant.view'||fixture.enabled)&&(permission!=='finance.view'||fixture.financeGranted);
    WFAccountAccess.isRevalidating=()=>fixture.checking;
    WFAccountAccess.whenRevalidated=()=>fixture.verification||Promise.resolve();
    WFCloud.request=async(action,payload,options)=>{
      if(action==='finance.list'){
        await options?.assertAuthorized?.();
        fixture.financeRequests.push(payload);
        const month=payload.from.slice(0,7);
        return {items:[{currency:'TRY',month,inflow:'60000.00',outflow:'1020.25'},{currency:'EUR',month,inflow:'10.00',outflow:'2.10'}],more:false};
      }
      if(!action.startsWith('assistant.'))return base(action,payload);
      await options?.assertAuthorized?.();
      fixture.requests.push({action,payload,signal:!!options?.signal,guard:typeof options?.assertAuthorized==='function'});
      if(fixture.held.has(action))await new Promise((resolve,reject)=>{
        fixture.waiting.set(action,resolve);
        options?.signal?.addEventListener('abort',()=>{
          fixture.aborts.push(action);reject(Object.assign(Error('REQUEST_CANCELLED'),{code:'REQUEST_CANCELLED'}));
        },{once:true});
      });
      await options?.assertAuthorized?.();
      switch(action){
        case 'assistant.status':return {provider:{configured:true},sources:{chat:true}};
        case 'assistant.inspect':return {fingerprint:'fixture-room-preview',rows:[
          {ref:'S1',source:'chat',record:'64',text:'Measurements confirmed: 240 cm.'},
          {ref:'S2',source:'chat',record:'63',text:'Do not send this unselected excerpt.'}
        ]};
        case 'assistant.generate':return {answer:{notes:[{summary:'Review the confirmed measurements.',refs:['S1','S2']}]},fingerprint:'fixture-room-preview'};
        case 'assistant.botStatus':return {provider:{configured:true,webSearchConfigured:true,transcriptionConfigured:false}};
        case 'assistant.botReply':return {answer:{text:'Start with the most important task.',webSearched:false,references:[]}};
        default:throw Error('Unexpected fixture action: '+action);
      }
    };
    WFModules.open('chat',{roomId:room.id});
  },business);
  await page.locator('[data-msg="64"]').waitFor();
  return page;
}

async function openFromThread(page,name){
  const head=page.locator('.wf-chat-head');
  await head.locator('.wf-chat-more-tools > summary').click();
  await head.getByRole('button',{name,exact:true}).click();
}

test('work center in the authenticated chat routes only checked excerpts and returns to their message',async t=>{
  const page=await openChat(t);
  await openFromThread(page,'Work Follow-up Center');
  const section=page.locator('.wf-chat-work-center');
  assert(await section.locator('[data-work-action]').count()>20);
  await section.getByRole('button',{name:'Measurement review',exact:true}).click();
  const analyze=section.getByRole('button',{name:'Analyze excerpts',exact:true});
  await section.getByText('Measurements confirmed: 240 cm.').waitFor();
  assert.equal(await analyze.isEnabled(),false);
  await section.getByRole('checkbox',{name:'Measurements confirmed: 240 cm.'}).check();
  await analyze.click();
  await section.getByText('Review the confirmed measurements.').waitFor();
  const {requests,roomId}=await page.evaluate(()=>({requests:companyAi.requests,roomId:room.id}));
  assert.deepEqual(requests.map(item=>item.action),['assistant.status','assistant.inspect','assistant.generate']);
  assert(requests.every(item=>item.signal&&item.guard));
  assert.equal(requests[1].payload.roomId,roomId);
  assert.deepEqual(requests[2].payload.refs,['S1']);
  assert.equal(requests[2].payload.roomId,roomId);
  assert.doesNotMatch(JSON.stringify(requests[2].payload),/Measurements confirmed|unselected excerpt/);
  assert.equal(await section.getByRole('button',{name:/^Source/}).count(),1);
  await section.getByRole('button',{name:'Source 1'}).click();
  await section.waitFor({state:'detached'});
  await page.locator('[data-msg="64"][data-notice-target=true]').waitFor();
  assert.equal(await page.evaluate(()=>requestLog.some(({action})=>action==='chat.send')),false);

  await openFromThread(page,'Work Follow-up Center');
  await section.getByRole('button',{name:'Measurement review',exact:true}).click();
  await section.getByText('Measurements confirmed: 240 cm.').waitFor();
  await page.evaluate(()=>{companyAi.enabled=false;dispatchEvent(new Event('wf-account-access-change'));});
  await section.getByText('Measurements confirmed: 240 cm.').waitFor({state:'detached',timeout:5000});
  assert.equal(await page.locator('[data-msg="64"]').count(),1,'losing only the AI grant leaves chat available');
});

test('daily assistant is separately guarded and cancels only its own requests in the Arabic phone chat',async t=>{
  const page=await openChat(t,{lang:'ar',viewport:{width:390,height:844}});
  assert.equal(await page.evaluate(()=>WFModules.canAutoUpdateChatInbox()),false,'a visible conversation blocks automatic reload');
  await page.evaluate(()=>companyAi.held.add('assistant.botStatus'));
  await openFromThread(page,'مارك الشخصي');
  const dialog=page.getByRole('dialog',{name:'مارك الشخصي'});
  await dialog.waitFor();
  await page.waitForFunction(()=>companyAi.waiting.has('assistant.botStatus'));
  await dialog.getByRole('button',{name:'إغلاق المساعد'}).click();
  await page.waitForFunction(()=>companyAi.aborts.includes('assistant.botStatus'),null,{timeout:5000});
  await page.evaluate(()=>companyAi.held.delete('assistant.botStatus'));
  await openFromThread(page,'مارك الشخصي');
  const prompt=dialog.getByRole('textbox',{name:'سؤالك'}),submit=dialog.getByRole('button',{name:'اسأل مارك'});
  assert.equal(await dialog.getAttribute('dir'),'rtl');
  const options=dialog.locator('.wf-chat-cloud-settings-button');
  await options.click();
  await dialog.getByRole('checkbox',{name:'ابحث على الإنترنت لهذا السؤال'}).waitFor();
  await options.click();
  await prompt.fill('كيف أنظم يومي؟');
  await page.evaluate(()=>companyAi.held.add('assistant.botReply'));
  await submit.click();
  await page.waitForFunction(()=>companyAi.waiting.has('assistant.botReply'));
  await dialog.getByRole('button',{name:'إيقاف الطلب'}).click();
  await page.waitForFunction(()=>companyAi.aborts.includes('assistant.botReply'),null,{timeout:5000});
  assert.equal(await prompt.inputValue(),'كيف أنظم يومي؟');
  await page.evaluate(()=>companyAi.waiting.delete('assistant.botReply'));
  await submit.click();
  await page.waitForFunction(()=>companyAi.waiting.has('assistant.botReply'));
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    companyAi.held.delete('assistant.botReply');
    companyAi.waiting.get('assistant.botReply')();
  });
  await page.waitForFunction(()=>document.querySelector('.wf-chat-cloud-form textarea')?.value==='');
  assert.equal(await dialog.getByText('Start with the most important task.').count(),0);
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await dialog.getByText('Start with the most important task.').waitFor();
  const requests=await page.evaluate(()=>companyAi.requests);
  assert(requests.every(item=>item.signal&&item.guard));
  const replies=requests.filter(item=>item.action==='assistant.botReply');
  assert.deepEqual(replies[0].payload,replies[1].payload,'retry keeps the same idempotent request');
  assert.deepEqual(Object.keys(replies[1].payload).sort(),['history','lang','message','requestId','webSearch']);
  assert.deepEqual(replies[1].payload.history,[]);
  assert.equal(replies[1].payload.webSearch,false);
  assert.equal(await page.evaluate(()=>requestLog.some(({action})=>action==='chat.send')),false);
  await prompt.fill('كيف أتابع الخطة؟');
  await page.evaluate(()=>{companyAi.waiting.delete('assistant.botReply');companyAi.held.add('assistant.botReply');});
  await submit.click();
  await page.waitForFunction(()=>companyAi.waiting.has('assistant.botReply'));
  await page.evaluate(()=>{
    companyAi.checking=true;
    companyAi.verification=new Promise(resolve=>{companyAi.verified=resolve;});
    window.dispatchEvent(new Event('wf-cloud-session-change'));
    companyAi.waiting.get('assistant.botReply')();
  });
  assert.equal(await dialog.isVisible(),true);
  assert.equal(await dialog.getByText('Start with the most important task.').count(),1);
  await page.evaluate(()=>{
    companyAi.checking=false;companyAi.verified();
    window.dispatchEvent(new Event('wf-account-access-change'));
  });
  await dialog.getByText('Start with the most important task.').nth(1).waitFor();
  await page.evaluate(()=>{companyAi.enabled=false;dispatchEvent(new Event('wf-account-access-change'));});
  await dialog.waitFor({state:'detached'});
  await page.locator('[data-msg="64"]').waitFor();
  await page.locator('.wf-chat-back').click();
  await page.waitForFunction(()=>WFModules.canAutoUpdateChatInbox());
  await page.locator('.wf-chat-inbox-options > summary').click();
  assert.equal(await page.evaluate(()=>WFModules.canAutoUpdateChatInbox()),false,'an open inbox menu blocks automatic reload');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>WFModules.canAutoUpdateChatInbox());
});

test('the company operations panel reads authorized orders and exact finance totals through Chat',async t=>{
  const page=await openChat(t,{viewport:{width:390,height:844},business:true});
  await openFromThread(page,'Company operations');
  const panel=page.getByRole('region',{name:'Company operations'});
  await panel.getByText('M-150',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>companyAi.financeRequests.length),0);
  await panel.getByRole('button',{name:'Accounting',exact:true}).click();
  await panel.locator('[data-currency="TRY"]').getByText('58,979.75',{exact:true}).waitFor();
  await panel.locator('[data-currency="EUR"]').getByText('7.9',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>companyAi.financeRequests.map(p=>[p.tab,p.limit,p.offset])),[['reports',200,0]]);
  await page.evaluate(()=>{companyAi.financeGranted=false;dispatchEvent(new Event('wf-account-access-change'));});
  await panel.getByText('M-150',{exact:true}).waitFor();
  assert.equal(await panel.locator('[data-currency]').count(),0);
  assert.equal(await panel.getByRole('button',{name:'Accounting',exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>companyAi.requests.length),0,'company figures never enter the personal assistant');
});

test('guided chat handoff carries selected sources, waits for consent and only appends a draft',async t=>{
  const page=await openChat(t,{viewport:{width:390,height:844}});
  const draft=page.locator('.wf-chat-composer textarea').first();
  await draft.fill('My own text');
  await openFromThread(page,'Work Follow-up Center');
  const center=page.locator('.wf-chat-work-center');
  await center.locator('[data-work-start]').click();
  await center.getByRole('checkbox',{name:'Measurements confirmed: 240 cm.'}).check();
  const analyze=center.locator('.wf-chat-work-footer .wf-chat-work-primary');
  await analyze.click();
  await center.locator('[data-work-next=measurements]').click();
  assert.equal(await center.locator('input:checked').count(),1);
  const calls=()=>page.evaluate(()=>companyAi.requests.filter(r=>r.action==='assistant.generate').map(r=>r.payload.refs));
  assert.deepEqual(await calls(),[['S1']]);
  await analyze.click();
  await center.getByRole('button',{name:'Add to chat draft'}).click();
  assert.deepEqual(await calls(),[['S1'],['S1']]);
  assert.equal(await draft.inputValue(),'My own text\nReview the confirmed measurements.');
  assert.equal(await page.evaluate(()=>requestLog.some(({action})=>action==='chat.send')),false);
  await page.locator('.wf-chat-back').first().click();
  await page.getByRole('button',{name:'Priority',exact:true}).click();
  await page.locator('.wf-chat-room-label').getByText('Draft',{exact:true}).first().waitFor();
});
