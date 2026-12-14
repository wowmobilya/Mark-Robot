'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');

const pressFive=button=>button.evaluate(el=>{for(let i=0;i<5;i++)el.click();});
const action=(scope,name)=>scope.getByRole('button',{name,exact:true});

for(const engine of [chromium,webkit])test(engine.name()+' business windows with delayed replies',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  async function check(name,section,run){
    await t.test(name,async t=>{
      const page=await browser.newPage({viewport:{width:360,height:760},hasTouch:true});
      t.after(()=>page.close());
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(6000);
      await page.route('**/*',r=>r.request().url()==='https://views.test/'?r.fulfill({
        contentType:'text/html',body:'<!doctype html><html lang="en"><main></main></html>'
      }):r.abort());
      await page.goto('https://views.test/');
      await page.evaluate(()=>{
        window.WFModules={register:entry=>{window.entry=entry;}};
        window.gate=new Promise(resolve=>{window.release=resolve;});
        window.calls=[];
      });
      const parts=section==='platform'?['offline/status']:['core','workspace'];
      for(const part of parts)await page.addScriptTag({path:path.resolve(__dirname,'../modules',section,part+'.js')});
      await page.evaluate(async section=>{
        const container=document.querySelector('main');
        if(section==='platform'){
          const state={online:false,pending:0,failed:2,conflicts:0,quarantined:0};
          window.rows=['A','B'].map(queueId=>({queueId,action:'files.upload',status:'failed',createdAt:Date.now()}));
          WFModuleStatus.mount(container,{
            getConnection:()=>state,subscribeConnection:listener=>{window.reconnect=()=>{state.online=true;state.failed=0;window.rows=[];listener(state);};},
            requestPersistence:async()=>{calls.push('protect');await gate;return false;},
            listOutbox:async()=>window.rows,
            getDraft:async id=>{calls.push(id);if(id==='A')await gate;return {payload:{id}};}
          },()=>'en');
          return;
        }
        const message={id:'email',status:'queued',channel:'email',attempts:0,version:1,source:{kind:'company',id:'client'},
          subject:'Existing message',body:'Original',createdAt:Date.now(),recipient:{company:'Example'}};
        const api={can:()=>true,getConnection:()=>({online:true}),request:async(action,input)=>{
          calls.push({action,input});
          switch(action){
            case 'files.list':{
              if(input.offset)await gate;
              const files=Array.from({length:60},(_,i)=>({id:String(input.offset+i),name:'File '+(input.offset+i),kind:'document',bytes:10}));
              return {files,count:200,folders:[],used:2000,quota:10000};
            }
            case 'files.delete':case 'communications.cancel':await gate;return {ok:true};
            case 'communications.list':
              if(calls.filter(c=>c.action===action).length>1)await gate;
              return {items:[message],more:false};
            case 'communications.status':case 'communications.reconcile':return {};
            case 'communications.contacts':case 'communications.templates':return {items:[]};
            case 'communications.detail':return {message};
            default:throw Error(action);
          }
        }};
        await entry.mount({container,api,lang:'en',locale:()=>'en'});
      },section);
      await run(page,page.getByRole('dialog'));
      assert.deepEqual(errors,[]);
    });
  }

  await check('rapid confirmation deletes a file once','files',async(page,dialog)=>{
    await page.getByRole('checkbox').first().check();
    await action(page,'Delete').tap();
    await pressFive(action(dialog,'Delete'));
    const requests=await page.evaluate(()=>calls.filter(c=>c.action==='files.delete').map(c=>c.input.ids));
    assert.deepEqual(requests,[['0']]);
    await page.evaluate(()=>release());
    await dialog.waitFor({state:'hidden'});
  });
  await check('rapid Next only advances a single page','files',async page=>{
    await pressFive(action(page,'Next'));
    const offsets=await page.evaluate(()=>calls.filter(c=>c.action==='files.list').map(c=>c.input.offset));
    assert.deepEqual(offsets,[0,60]);
    await page.evaluate(()=>release());
    await page.getByText('File 60',{exact:true}).waitFor();
    await action(page,'Previous').tap();
    await page.getByText('File 0',{exact:true}).waitFor();
  });
  await check('a delayed provider refresh cannot replace a new draft','communications',async(page,dialog)=>{
    await action(page,'Details').tap();
    await action(dialog,'Check provider status').tap();
    await page.waitForFunction(()=>calls.filter(c=>c.action==='communications.list').length===2);
    await action(dialog,'Close').tap();
    await action(page,'New message').tap();
    await dialog.locator('textarea').fill('Unsaved draft');
    await page.evaluate(()=>release());
    assert.equal(await page.evaluate(()=>document.querySelector('dialog[open] textarea')?.value),'Unsaved draft');
  });
  await check('rapid cancellation only issues one command','communications',async(page,dialog)=>{
    await action(page,'Details').tap();
    await pressFive(action(dialog,'Cancel pending send'));
    const commands=await page.evaluate(()=>calls.filter(c=>c.action==='communications.cancel').map(c=>c.input.commandId));
    assert.equal(commands.length,1);
    assert.ok(commands[0]);
    await page.evaluate(()=>release());
    await dialog.waitFor({state:'hidden'});
  });
  await check('storage protection cannot race across two panels','platform',async(page,dialog)=>{
    const trigger=page.locator('.wf-module-sync-trigger'),protect=action(dialog,'Protect pending work on this device');
    await trigger.tap();await protect.tap();
    await page.evaluate(()=>{document.querySelector('dialog').close();document.querySelector('.wf-module-sync-trigger').click();});
    assert.equal(await protect.isDisabled(),true);
    await pressFive(protect);
    assert.deepEqual(await page.evaluate(()=>calls),['protect']);
    await page.evaluate(()=>release());
    await page.waitForFunction(()=>!Array.from(document.querySelectorAll('dialog button')).find(el=>el.textContent.includes('Protect pending'))?.disabled);
    assert.equal(await protect.isVisible(),true);
    assert.doesNotMatch(await dialog.innerText(),/Storage protection was not granted/);
  });
  await check('only the last selected draft can be displayed','platform',async(page,dialog)=>{
    await page.locator('.wf-module-sync-trigger').tap();
    const inspect=action(dialog,'View draft');
    await inspect.first().tap();
    await inspect.last().tap();
    await dialog.locator('pre').waitFor();
    await page.evaluate(()=>release());
    assert.deepEqual(await page.evaluate(()=>calls),['A','B']);
    assert.deepEqual(JSON.parse(await dialog.locator('pre').innerText()),{id:'B'});
  });
  await check('reconnect clears obsolete draft and discard controls','platform',async(page,dialog)=>{
    await page.locator('.wf-module-sync-trigger').tap();
    await action(dialog,'View draft').last().tap();
    await action(dialog,'Discard draft').waitFor();
    await page.evaluate(()=>reconnect());
    await dialog.locator('li').first().waitFor({state:'hidden'});
    assert.equal(await dialog.locator('pre').count(),0);
    assert.equal(await action(dialog,'Discard draft').count(),0);
    assert.equal(await action(dialog,'Download draft').count(),0);
  });
});
