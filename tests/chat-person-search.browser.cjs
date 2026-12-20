'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {prepare}=require('./fixtures/chat-reentry.cjs');

for(const engine of [chromium,webkit])test(engine.name()+' chat contact lookup invalidates stale actions before debounce and retries the right page',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true,
    serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.route('**/*',r=>r.abort());
  await prepare(page,{lang:'ar',beforeOpen:()=>{
    window.WFMarkChatApp=true;
    const mount=WFChat.mount;
    window.queries=[];
    window.chosen=[];
    WFChat.mount=ctx=>mount({...ctx,api:{...ctx.api,async request(action,payload,options){
      if(action==='chat.direct'){chosen.push(payload.targetId);return {roomId:room.id};}
      if(action!=='chat.people')return ctx.api.request(action,payload,options);
      // Simulate slow cached responses that cannot be interrupted.
      return new Promise((resolve,reject)=>queries.push({
        query:payload.query,offset:payload.offset,
        send:(name,count=1)=>resolve({people:Array.from({length:count},(_,i)=>({
          id:crypto.randomUUID(),name:name+' '+i,username:'test'+i
        }))}),
        fail:()=>reject(Object.assign(Error('OFFLINE_NOT_CACHED'),{code:'OFFLINE_NOT_CACHED'}))
      }));
    }}});
  }});
  const query=async(index,text,offset=0)=>{
    await page.waitForFunction(i=>queries.length>i,index);
    assert.deepEqual(await page.evaluate(i=>[queries[i].query,queries[i].offset],index),[text,offset]);
  };
  await page.locator('.wf-chat-back').first().tap();
  await page.getByRole('button',{name:'محادثة خاصة',exact:true}).first().tap();
  const field=page.getByRole('searchbox',{name:'ابحث عن شخص'});
  const people=page.locator('dialog[open] .wf-chat-people');
  const rows=people.locator('.wf-chat-person');
  const paging=page.locator('dialog[open] .wf-chat-people + .wf-chat-chips button');
  await query(0,'');
  await page.evaluate(()=>queries[0].send('أحمد',100));
  await paging.first().waitFor();
  assert.equal(await rows.count(),100);
  await paging.first().tap();
  await query(1,'',100);
  assert.equal(await rows.count(),0);
  assert.equal(await paging.count(),0);
  await field.fill('ليلى');
  await page.evaluate(()=>queries[1].send('أحمد'));
  await query(2,'ليلى');
  assert.equal(await rows.count(),0);
  assert.equal(await paging.count(),0);
  assert.equal(await people.getAttribute('aria-busy'),'true');
  await page.evaluate(()=>queries[2].send('ليلى'));
  await rows.first().waitFor();
  await field.fill('هبة');
  assert.equal(await rows.count(),0,'old contact must disappear as soon as the query changes');
  await query(3,'هبة');
  await page.evaluate(()=>queries[3].fail());
  const retry=people.locator(':scope > button');
  await retry.waitFor();
  assert.equal(await rows.count(),0);
  assert.equal(await paging.count(),0);
  await retry.tap();
  await query(4,'هبة');
  await page.evaluate(()=>queries[4].send('هبة',100));
  await paging.first().waitFor();
  await paging.first().tap();
  await query(5,'هبة',100);
  await page.evaluate(()=>queries[5].fail());
  await retry.waitFor();await retry.tap();
  await query(6,'هبة',100);
  await page.evaluate(()=>queries[6].send('هبة'));
  await rows.first().waitFor();
  assert.equal(await rows.count(),1);
  assert.match(await rows.first().innerText(),/هبة/);
  assert.deepEqual(await page.evaluate(()=>chosen),[]);
  assert.deepEqual(errors,[]);
});
