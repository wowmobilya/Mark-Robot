'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
test('model files survive restart, stay scoped, avoid duplicate downloads and render actual video and two-page PDF inside the app',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
 const context=await browser.newContext();const page=await context.newPage();
 await page.route('https://mark.test/**',async route=>{
   const file=new URL(route.request().url()).pathname.slice(1);
   if(!file)return route.fulfill({contentType:'text/html',body:'<html lang="en"><body><section id="modelAttachmentCard"><h3></h3><div data-actions></div><div data-list></div><p role="status"></p></section><div id="readActions"></div><script src="/modules/files/model-attachments.js"></script></body></html>'});
   if(file.startsWith('modules/')||file.startsWith('vendor/pdfjs/'))return route.fulfill({path:path.join(root,file),contentType:/\.m?js$/.test(file)?'application/javascript':undefined});
   await route.abort();
 });
 await page.addInitScript(()=>{
   window.user='a';window.allowed=true;window.messages=[];
   window.WFAccountAccess={can:()=>allowed,service:{getSnapshot:()=>({currentAccount:{id:user}})}};
   window.MarkModelFiles={postMessage(value){const p=JSON.parse(value);window.messages.push({action:p.action,name:p.name,length:p.bytes?.length,offset:p.offset});
     if(p.action==='begin')window.transfer=0;
     if(p.action==='chunk'){if(p.offset!==window.transfer)throw Error('offset');window.transfer+=atob(p.bytes).length;}
     const result=p.action==='chunk'?{ok:true,offset:window.transfer}:{ok:true,path:'Download/Mark Robot/Models/808/'+p.name};
     setTimeout(()=>this.onmessage({data:JSON.stringify({requestId:p.requestId,...result})}));
   }};
 });
 await page.goto('https://mark.test/');
 const upload=page.locator('#modelAttachmentCard input');
 await upload.setInputFiles([path.join(__dirname,'fixtures/two-page-shapes.pdf'),path.join(__dirname,'fixtures/one-second-pattern.webm')]);
 assert.equal(await page.locator('[data-list] p').count(),2);
 assert.equal(await page.evaluate(()=>MarkModelAttachments.commit({name:'808',id:'p808'},MarkModelAttachments.prepare(null))),'');
 assert.equal(await page.evaluate(()=>messages.length),2);
 await page.evaluate(()=>MarkModelAttachments.commit({name:'808',id:'p808'},MarkModelAttachments.prepare(null)));
 assert.equal(await page.evaluate(()=>messages.length),2);
 await page.reload();await page.evaluate(()=>MarkModelAttachments.mountProduct(document.querySelector('#readActions'),{name:'808',id:'p808'}));
 await page.locator('#readActions button').click();
 await page.getByRole('button',{name:'two-page-shapes.pdf'}).click();await page.getByText('1 / 2',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Next'}).click();await page.getByText('2 / 2',{exact:true}).waitFor();
 await page.locator('dialog[open]').last().getByRole('button',{name:'Close'}).click();
 await page.getByRole('button',{name:'one-second-pattern.webm'}).click();
 await page.locator('dialog video').evaluate(async v=>{await v.play();if(!v.videoWidth)throw Error('No decoded frame');});
 await page.locator('dialog[open]').last().getByRole('button',{name:'Close'}).click();
 await page.locator('dialog[open]').last().getByRole('button',{name:'Close'}).click();
 await page.evaluate(()=>{window.user='b';});await page.locator('#readActions button').click();
 await page.getByText('No files for this model on this device').waitFor();
 await page.evaluate(()=>{window.allowed=false;});const denied=await page.evaluate(async()=>{try{await MarkModelAttachments.file('808',new File(['x'],'item'));}catch(e){return e.code;}});
 assert.equal(denied,'ACCESS_DENIED');
 await page.evaluate(()=>{window.allowed=true;window.user='a';return MarkModelAttachments.file('808',new File([new Uint8Array(18*1024*1024+3)],'video.mp4',{type:'video/mp4'}));});
 const chunk=await page.evaluate(()=>({types:messages.map(p=>p.action),total:transfer,max:Math.max(...messages.filter(x=>x.action==='chunk').map(x=>x.length))}));
 assert.equal(chunk.types[0],'begin');assert.equal(chunk.types.at(-1),'finish');assert.equal(chunk.total,18*1024*1024+3);assert(chunk.max<=512*1024);
});
