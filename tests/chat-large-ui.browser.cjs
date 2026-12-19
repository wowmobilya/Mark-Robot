'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {prepare,webKit,screenshot}=require('./fixtures/chat-reentry.cjs');
const bytes=9*1024*1024;
const sample=(kind,mime,name,size=bytes)=>({id:randomUUID(),name,kind,mime,bytes:size,multipart:true});

async function fixturePage(t,width,lang){
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:true,isMobile:width<500,reducedMotion:lang==='ar'?'reduce':'no-preference'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.route('**/*',route=>route.abort());
  return page;
}

async function setup(t,{width=390,lang='en',samples=[]}={}){
  const page=await fixturePage(t,width,lang);
  await prepare(page,{lang,samples,beforeOpen:()=>{
    window.WFMarkChatApp=true;document.documentElement.dataset.wfChatApp='';
    // Keep the real registry, renderer and composer. Control the transport boundary
    // to test progress, cancellation and delayed acknowledgement independently.
    const mount=WFChat.mount;
    window.transfers=[];window.reads=[];window.aborts=0;window.smallWrites=0;
    window.WOWChatPhoneFiles={save({blob,name,allowed}){window.saved={name,size:blob.size,allowed:allowed()};return true;}};
    WFChat.mount=ctx=>{
      const api={...ctx.api,async request(action,payload,mode){
        if(action!=='chat.sendFile')return ctx.api.request(action,payload,mode);
        const {name,text,requestId,roomId,replyId,mime,largeFile}=payload;
        transfers.push({name,text,mime,replyId,requestId,local:mode.localMediaReceipt,size:largeFile?.size,
          isFile:largeFile instanceof File,encoded:'data' in payload});
        window.report=(phase,loaded,room=roomId)=>dispatchEvent(new CustomEvent('wf-chat-transfer',{
          detail:{requestId,roomId:room,phase,loaded,total:largeFile.size}
        }));
        report('saving',largeFile.size/2);
        await new Promise((resolve,reject)=>{
          window.accept=resolve;window.failSave=()=>reject(Object.assign(Error('DEVICE_STORAGE_FULL'),{code:'DEVICE_STORAGE_FULL'}));
        });
        return {queued:true,queueId:crypto.randomUUID(),requestId};
      },localChatMedia:{...ctx.api.localChatMedia,async put(){smallWrites++;},
        async openLarge(message,query,{signal,onProgress,onNotSaved}){
          reads.push({id:message.id,roomId:query.roomId,offline:!navigator.onLine});
          const {bytes,mime}=message.asset;
          onProgress(bytes/4,bytes);
          await new Promise((resolve,reject)=>{
            window.finish=resolve;
            window.failOpen=code=>reject(Object.assign(Error(code),{code}));
            signal.addEventListener('abort',()=>{aborts++;reject(new DOMException('Cancelled','AbortError'));},{once:true});
          });
          if(window.noCopy)onNotSaved();
          return new Blob([new Uint8Array(bytes)],{type:mime});
        }
      }};
      return mount({...ctx,api});
    };
  }});
  await page.locator('[data-msg="64"]').waitFor();
  return page;
}

test('real browser storage reopens verified parts offline and accepts a second file into the encrypted outbox',async t=>{
  const p=await fixturePage(t,390,'en');
  p.setDefaultTimeout(14000);
  const asset=sample('archive','application/zip','workshop.zip'),requests=[];
  const parts=[4,4,1].map((n,i)=>Buffer.alloc(n*1024*1024,i+1));
  await p.route('https://private.test/storage/**',route=>{
    const index=Number(new URL(route.request().url()).pathname.split('/').pop());requests.push(index);
    return route.fulfill({body:parts[index],contentType:'application/octet-stream',headers:{'access-control-allow-origin':'*'}});
  });
  await p.addInitScript(handles=>{window.handles=handles;},parts.map((part,index)=>({
    id:asset.id,bytes:part.length,digest:createHash('sha256').update(part).digest('hex'),
    url:'https://private.test/storage/v1/object/sign/mark-robot-private/'+index+'?token=fixture'
  })));
  await prepare(p,{samples:[asset],beforeOpen:()=>{
    window.WFMarkChatApp=true;document.documentElement.dataset.wfChatApp='';
    const remote=WFCloud.request;
    WFCloud.request=(action,payload,...rest)=>action==='chat.parts.open'?
      {...handles[payload.index],expiresAt:new Date(Date.now()+60000).toISOString()}:remote(action,payload,...rest);
    window.copies=[];window.sealed=[];
    addEventListener('wf-chat-transfer',({detail})=>{if(detail.phase==='saving')sealed.push(detail.loaded);});
    window.WOWChatPhoneFiles={save({blob}){
      Promise.all([0,4,8].map(async offset=>new Uint8Array(await blob.slice(offset*1048576,offset*1048576+1).arrayBuffer())[0]))
        .then(signature=>copies.push([blob.size,...signature]));
      return true;
    }};
  }});
  const open=async count=>{
    await p.locator('.wf-chat-transfer-file').tap();
    const dialog=p.locator('.wf-chat-transfer-dialog[open]');
    await dialog.locator('.wf-collab-dialog-body>button').first().tap();
    await p.waitForFunction(n=>copies.length===n,count);
    await dialog.locator('header button').tap();
  };
  await open(1);
  await p.context().setOffline(true);
  await p.evaluate(()=>WFModules.open('chat',{roomId:room.id}));
  await open(2);
  assert.deepEqual(requests,[0,1,2]);
  assert.deepEqual(await p.evaluate(()=>copies),[[bytes,1,2,3],[bytes,1,2,3]]);
  const picker=p.locator('.wf-chat-composer input[type=file]');
  await p.locator('.wf-chat-attachments>summary').tap();
  const choosing=p.waitForEvent('filechooser');await p.locator('[data-attachment="document"]').tap();
  const chooser=await choosing;
  assert.equal(await picker.getAttribute('accept'),'');
  await chooser.setFiles({name:'device.bin',mimeType:'application/octet-stream',buffer:Buffer.alloc(bytes,9)});
  await p.locator('.wf-chat-trailing-tools [data-action="send"]').tap();
  await p.waitForFunction(n=>sealed.includes(n),bytes);
  await p.locator('.wf-chat-draft-info').getByText(/device.bin/).waitFor({state:'detached'});
  await p.locator('[data-pending]').getByText('device.bin').waitFor();
  assert.ok(await p.locator('.wf-chat-composer textarea').isEnabled());
  assert.equal(await p.evaluate(()=>requestLog.filter(r=>r.action==='chat.asset'||r.action==='chat.sendFile').length),0);
});

test('RTL touch and keyboard open large files only on demand, cancel, and export offline without a PDF decoder',async t=>{
  const samples=[sample('image','image/jpeg','photo.jpg'),sample('audio','audio/ogg','note.ogg',1024),
    {...sample('video','video/mp4','clip.mp4'),multipart:false},sample('pdf','application/pdf','كتالوج-المعرض-'+'2026-'.repeat(12)+'.pdf')];
  const p=await setup(t,{width:360,lang:'ar',samples});
  const cards=p.locator('.wf-chat-transfer-file'),doc=cards.last();
  assert.equal(await cards.count(),4);
  assert.equal(await p.locator('.wf-chat-inline-media,.wf-voice-toggle').count(),0);
  assert.equal(await p.evaluate(()=>reads.length),0);
  assert.ok(await doc.evaluate(b=>b.offsetHeight>=44&&b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth+1));
  await screenshot(p,'large-rtl');
  await doc.tap();
  const dialog=p.locator('.wf-chat-transfer-dialog[open]');
  await dialog.locator('progress[value="25"]').waitFor();
  await dialog.locator('.wf-chat-transfer-loading button').tap();
  await p.waitForFunction(()=>aborts===1);
  await p.context().setOffline(true);
  await doc.press('Enter');
  await dialog.locator('progress[value="25"]').waitFor();
  await p.evaluate(()=>finish());
  await dialog.locator('.wf-collab-dialog-body>button').first().tap();
  assert.equal(await dialog.locator('iframe,canvas').count(),0);
  assert.deepEqual(await p.evaluate(()=>saved),{name:samples.at(-1).name,size:bytes,allowed:true});
  assert.deepEqual(await p.evaluate(()=>reads.map(v=>[v.id,v.roomId===room.id,v.offline])),[['64',true,false],['64',true,true]]);
  assert.deepEqual(await p.evaluate(()=>[smallWrites,requestLog.filter(r=>r.action==='chat.asset').length]),[0,0]);
});

test('insufficient storage is actionable and an online-only open never promises an offline copy',async t=>{
  const p=await setup(t,{samples:[sample('document','application/octet-stream','workshop.bin')]});
  await p.locator('.wf-chat-transfer-file').tap();
  const dialog=p.locator('.wf-chat-transfer-dialog[open]');
  await dialog.locator('progress').waitFor();
  await p.evaluate(()=>failOpen('DEVICE_STORAGE_FULL'));
  await dialog.getByRole('alert').waitFor();
  assert.match(await dialog.getByRole('alert').innerText(),/Free up space/);
  await dialog.locator('.wf-chat-transfer-loading button').press('Enter');
  await dialog.locator('progress').waitFor();
  await p.evaluate(()=>{window.noCopy=true;finish();});
  await dialog.locator('.wf-chat-online-only').waitFor();
  assert.match(await dialog.locator('.wf-chat-online-only').innerText(),/No offline copy/);
  assert.equal(await p.evaluate(()=>reads.length),2);
});

for(const width of [820,1366])test('file reply stays intact across local failure and retry, then releases the composer during upload at '+width,async t=>{
  const p=await setup(t,{width});
  const draft=p.locator('.wf-chat-composer textarea'),send=p.locator('.wf-chat-trailing-tools [data-action="send"]');
  await p.locator('[data-msg="64"] .wf-chat-menu').press('Enter');
  await p.locator('.wf-chat-menu-actions').getByRole('button',{name:'Reply',exact:true}).click();
  await draft.fill('Workshop caption');
  await p.locator('.wf-chat-composer input[type=file]').evaluate((picker,size)=>{
    const dt=new DataTransfer();dt.items.add(new File([new Uint8Array(size)],'workshop.png',{type:'image/png'}));
    picker.files=dt.files;picker.dispatchEvent(new Event('change'));
  },bytes);
  await p.locator('.wf-chat-draft-info').getByText(/workshop.png/).waitFor();
  assert.equal(await p.locator('.wf-chat-draft-image').count(),0);
  await send.tap();
  const meter=p.locator('[data-pending] .wf-chat-transfer');
  await meter.locator('progress[value="50"]').waitFor();
  await p.evaluate(()=>failSave());
  await meter.waitFor({state:'detached'});
  assert.equal(await draft.inputValue(),'Workshop caption');
  assert.match(await p.locator('.wf-chat-draft-info [role=alert]').innerText(),/Free up space/);
  await send.press('Enter');
  await meter.locator('progress[value="50"]').waitFor();
  const [first,{requestId,...sent}]=await p.evaluate(()=>transfers);
  assert.equal(first.requestId,requestId);
  assert.deepEqual(sent,{name:'workshop.png',text:'Workshop caption',mime:'image/png',replyId:'64',local:true,size:bytes,isFile:true,encoded:false});
  await p.evaluate(()=>accept());
  await meter.waitFor({state:'detached'});
  await p.evaluate(()=>report('sending',1,crypto.randomUUID()));
  assert.equal(await meter.count(),0);
  await p.evaluate(()=>report('sending',3*1024*1024));
  await meter.locator('progress[value="33"]').waitFor();
  assert.ok(await p.locator('.wf-chat-feed').evaluate(el=>el.scrollHeight-el.scrollTop-el.clientHeight<3));
  await draft.fill('Next message');
  await screenshot(p,'large-sending-'+width);
  await p.evaluate(()=>report('done',9*1024*1024));
  await meter.waitFor({state:'detached'});
  assert.equal(await draft.inputValue(),'Next message');
});
