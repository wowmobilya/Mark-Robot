'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

test('CAD photo references stay on site until the operator opens a workshop or generates on loopback',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const source=path.join(__dirname,'../modules/cad/photo-shape-reference.mjs');
  for(const local of [false,true]){
    const origin=local?'http://127.0.0.1:8768':'https://mark.example';
    const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(5000);
    let probes=0,posts=0,width,type;
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      assert.equal(url.origin,origin,'no implicit connection to another origin');
      if(url.pathname==='/reference.mjs')return route.fulfill({path:source,contentType:'text/javascript'});
      if(url.pathname==='/api/photo-shape'&&request.method()==='GET'){
        probes++;return route.fulfill({json:{available:true,engine:'TripoSR'}});
      }
      if(url.pathname==='/api/photo-shape'&&request.method()==='POST'){
        posts++;width=request.headers()['x-mark-width-cm'];type=request.headers()['content-type'];
        return route.fulfill({status:503,contentType:'application/json',body:'{}'});
      }
      return route.fulfill({contentType:'text/html',body:'<dialog><section></section></dialog>'});
    });
    await page.goto(origin+'/');
    await page.evaluate(async()=>{
      const fetchImpl=window.fetch.bind(window);
      window.fetch=async(url,options)=>{
        if(options?.body instanceof Blob) window.pngHeader=Array.from(new Uint8Array(await options.body.slice(0,8).arrayBuffer()));
        return fetchImpl(url,options);
      };
      const {mountPhotoReference}=await import('/reference.mjs');
      const d=document.querySelector('dialog');d.showModal();
      const c=document.createElement('canvas');c.width=c.height=48;
      c.getContext('2d').fillRect(5,5,36,36);
      await mountPhotoReference({host:d.firstChild,dialog:d,lang:'en',active:()=>d.open,
        read:()=>({image:c,masked:false,outline:[[5,5],[40,5],[40,40],[5,40]],width:48,height:48})});
    });
    await page.locator('summary').click();
    if(!local){
      const link=page.getByRole('link');
      assert.equal(await link.getAttribute('href'),'http://127.0.0.1:8768/camera-reconstruction.html#local-photo-shape');
      assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
      assert.equal(probes,0);assert.equal(posts,0);
    }else{
      assert.equal(probes,1);
      await page.getByRole('button',{name:'Generate preview'}).click();
      assert.equal(posts,0);
      await page.getByRole('spinbutton').fill('1800');
      await page.getByRole('button',{name:'Generate preview'}).click();
      await page.getByText('Local preview generation failed.').waitFor();
      assert.deepEqual([posts,width,type],[1,'180','image/png']);
      assert.deepEqual(await page.evaluate(()=>window.pngHeader),[137,80,78,71,13,10,26,10]);
      assert.equal(await page.getByRole('button',{name:'Generate preview'}).isEnabled(),true);
    }
    await page.close();
  }
});
