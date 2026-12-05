'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs/promises');
const path=require('node:path');
const {prepare,launch}=require('./fixtures/chat-reentry.cjs');

test('chat opens an authorized GLB in its bound model frame and drops late requests after access changes',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(10000);
  const data=Buffer.from('glTF private attachment fixture');
  const asset={id:crypto.randomUUID(),kind:'other',mime:'application/octet-stream',name:'Private bench.GLB',bytes:data.length,
    digest:crypto.createHash('sha256').update(data).digest('hex')};
  await page.route('https://private.test/storage/**',route=>route.fulfill({body:data,contentType:asset.mime,headers:{'access-control-allow-origin':'*'}}));
  await prepare(page,{samples:[asset,{...asset,id:crypto.randomUUID(),name:'Other document.zip'}]});
  await page.addStyleTag({path:path.resolve(__dirname,'../modules/chat/styles.css')});
  const viewer='https://reentry.test/mark-designer/web/model-preview.html?source=chat';
  let loads=0;
  await page.route(viewer,route=>{
    loads++;
    return route.fulfill({contentType:'text/html',body:`<script>
      window.receipts=[];
      window.addEventListener('message',async event=>{
        if(event.data?.type==='mark-model-preview-file'){
          const file=event.data.file;
          receipts.push({name:file.name,text:await file.text(),origin:event.origin});
        }
      });
      window.ready=()=>parent.postMessage({type:'mark-model-preview-ready'},location.origin);
    </script>`});
  });
  const open=page.getByRole('button',{name:'Private bench.GLB · View 3D model',exact:true});
  assert.equal(await page.getByRole('button',{name:/Other document.*View 3D model/}).count(),0);
  await open.click();
  const frameHandle=await page.locator('dialog[open] iframe').elementHandle(),frame=await frameHandle.contentFrame();
  await frame.waitForFunction(()=>typeof ready==='function');
  const motion=()=>page.locator('dialog[open]').evaluate(d=>getComputedStyle(d).animationName);
  assert.equal(await motion(),'wf-slide-in-bottom');
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await motion(),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>document.documentElement.dataset.wfMotion='reduced');assert.equal(await motion(),'none');
  assert.equal(frame.url(),viewer);
  assert.match(await frameHandle.getAttribute('allow'),/\bcamera\b/);
  const requests=await page.evaluate(()=>requestLog.filter(row=>row.action==='chat.asset'));
  assert.equal(requests.length,1);assert.equal(requests[0].payload.messageId,'63');
  // A ready signal from the parent must leave the handoff available to the actual viewer.
  await page.evaluate(()=>postMessage({type:'mark-model-preview-ready'},location.origin));
  await frame.evaluate(()=>ready());
  await frame.waitForFunction(()=>receipts.length===1);
  assert.deepEqual(await frame.evaluate(()=>receipts[0]),{name:asset.name,text:data.toString(),origin:'https://reentry.test'});
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await open.click();
  const nextFrame=await (await page.locator('dialog[open] iframe').elementHandle()).contentFrame();
  await nextFrame.waitForFunction(()=>typeof ready==='function');
  await page.evaluate(()=>{window.allowed=false;});
  // Use an ordered same-window barrier to await the message event.
  await page.evaluate(()=>new Promise(resolve=>{
    const frame=document.querySelector('dialog iframe');
    const observe=event=>{if(event.source===frame.contentWindow&&event.data?.type==='mark-model-preview-ready'){
      removeEventListener('message',observe);resolve();
    }};
    addEventListener('message',observe);
    frame.contentWindow.ready();
  }));
  assert.deepEqual(await nextFrame.evaluate(()=>receipts),[]);
  assert.equal(loads,2);
});

test('the model viewer renders a chat attachment without requesting the sample or passing a signed URL',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:900,height:740}});
  const web=path.resolve(__dirname,'../mark-designer/web'),data=await fs.readFile(path.join(web,'examples/studio-sofa.glb'));
  const asset={id:crypto.randomUUID(),kind:'other',mime:'application/octet-stream',name:'Workshop sofa.glb',
    bytes:data.length,digest:crypto.createHash('sha256').update(data).digest('hex')};
  await page.route('https://private.test/storage/**',r=>r.fulfill({body:data,contentType:asset.mime,headers:{'access-control-allow-origin':'*'}}));
  await prepare(page,{samples:[asset]});
  let sampleRequests=0;
  await page.route('https://reentry.test/cad-arc01-sizes.mjs*',r=>r.fulfill({path:path.resolve(web,'../../cad-arc01-sizes.mjs'),contentType:'text/javascript'}));
  await page.route('https://reentry.test/mark-designer/web/**',async route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname.includes('/examples/'))sampleRequests++;
    const file=path.resolve(web,pathname.slice('/mark-designer/web/'.length));
    if(!file.startsWith(web+path.sep))return route.abort();
    try{await fs.access(file);return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
  });
  await page.getByRole('button',{name:'Workshop sofa.glb · View 3D model',exact:true}).click();
  const frame=page.frameLocator('dialog iframe');
  await frame.locator('#tools').waitFor({timeout:30000});
  assert.match(await frame.locator('#filename').textContent(),/Workshop sofa\.glb/);
  assert.match(await frame.locator('model-viewer').evaluate(viewer=>viewer.src),/^blob:/);
  assert.equal(sampleRequests,0);
});
