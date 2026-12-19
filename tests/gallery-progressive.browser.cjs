'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

async function fixture(t,width,engine=chromium){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:850},locale:'ar',hasTouch:true,serviceWorkers:'block',
    colorScheme:width===820?'dark':'light',reducedMotion:width===820?'reduce':'no-preference'});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.route('**/*',route=>route.request().url()==='https://catalog.test/'?route.fulfill({contentType:'text/html',
    body:'<!doctype html><html lang="ar" dir="rtl"><style>*{box-sizing:border-box}:root{color-scheme:light dark;--card:Canvas;--text:CanvasText;--bg:ButtonFace;--border:GrayText;--brand-primary:#246870}</style><main></main></html>'}):route.abort());
  await page.goto('https://catalog.test/');
  const file=name=>path.resolve(__dirname,'../modules/gallery',name);
  await page.addStyleTag({path:file('styles.css')});
  await page.evaluate(()=>{window.WFModules={register(){}};});
  for(const name of ['core','exports','workspace'])await page.addScriptTag({path:file(name+'.js')});
  await page.evaluate(()=>{
    window.records=Array.from({length:202},(_,index)=>({name:'طاولة '+index,productId:index,stock:2,priceMinor:1500,currency:'USD',
      collection:index<100?'console':'chair',published:index!==7,hasImage:false,dims:[]}));
    window.calls=[];window.account='buyer';
    window.mountGallery=(request,localGalleryMedia)=>WFGallery.mount({container:document.querySelector('main'),lang:'ar',route:'gallery',api:{
      can:()=>true,getSession:()=>({authenticated:true,currentAccount:{role:'owner'},userId:window.account,workspaceId:'store',sessionVersion:1,authGeneration:1}),
      open(){},request,localGalleryMedia
    }});
    window.startPaged=()=>{
      window.handle=mountGallery(async(action,{offset,limit})=>{
        if(action!=='gallery.snapshot')throw Error(action);
        calls.push([offset,limit]);
        if(offset===0)await new Promise(resolve=>{window.first=resolve;});
        if(offset===100)await new Promise((resolve,reject)=>{
          window.resume=resolve;window.interrupt=code=>reject(Object.assign(Error(code),{code}));
        });
        return {items:records.slice(offset,offset+limit),hasMore:offset+limit<records.length,_sync:{source:'device'}};
      });
    };
  });
  return page;
}

for(const width of [360,820,1366])test('progressive RTL gallery keeps cart, selection and IME search at '+width+'px',async t=>{
  const p=await fixture(t,width,width===820?webkit:chromium);
  await p.evaluate(()=>startPaged());
  assert.equal(await p.locator('[aria-busy=true] .wfg-skeleton').count(),1);
  await p.evaluate(()=>first());
  const card=p.locator('.wfg-product').first(),search=p.getByRole('searchbox'),count=p.locator('.wfg-catalog-header .wfg-catalog-count');
  await card.waitFor();
  assert.equal(await count.textContent(),'');
  assert.equal(await p.locator('.wfg-status').getAttribute('data-source'),'device');
  assert.equal(await p.getByRole('heading',{name:'طاولة 7',exact:true}).count(),0);
  assert.deepEqual(await p.evaluate(()=>calls),[[0,100],[100,100]]);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await card.evaluate(el=>{window.originalCard=el;});
  await card.getByRole('checkbox').tap();
  const buy=card.locator('.wfg-primary');
  await buy.tap();await buy.tap();
  assert.equal(await buy.isDisabled(),true);
  assert.equal(await p.evaluate(()=>originalCard.isConnected),true);
  assert.equal(await p.locator('.wfg-toolbar .wfg-primary').isDisabled(),true);
  assert.equal(await p.locator('.wfg-toolbar button').filter({hasText:'ZIP'}).isDisabled(),true);
  await search.focus();
  await search.evaluate(input=>{
    window.searchBox=input;
    input.dispatchEvent(new CompositionEvent('compositionstart'));
    input.value='طاولة 201';input.dispatchEvent(new InputEvent('input',{isComposing:true}));
  });
  await p.evaluate(()=>resume());
  await p.waitForFunction(()=>document.querySelector('.wfg-catalog-count').textContent==='201 / 201');
  assert.deepEqual(await p.evaluate(()=>calls),[[0,100],[100,100],[200,100]]);
  assert.ok(await p.evaluate(()=>originalCard.isConnected&&document.activeElement===searchBox));
  await search.evaluate(input=>input.dispatchEvent(new CompositionEvent('compositionend')));
  assert.equal(await count.textContent(),'1 / 201');
  assert.equal(await card.locator('h3').textContent(),'طاولة 201');
  assert.equal(await p.locator('.wfg-toolbar .wfg-primary').isEnabled(),true);
  assert.match(await p.locator('.wfg-toolbar .wfg-primary').textContent(),/\(2\)/);
  await search.fill('طاولة 200');await search.press('Enter');
  assert.equal(await card.locator('h3').textContent(),'طاولة 200');
  await search.fill('');
  assert.equal(await card.getByRole('checkbox').isChecked(),true);
  await p.locator('.wfg-toolbar button').first().tap();
  assert.match(await p.locator('.wfg-toolbar').textContent(),/ZIP \(201\)/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.evaluate(()=>handle.dispose());
});

test('missing offline pages stay partial and a changed session clears staged cards',async t=>{
  const p=await fixture(t,390);
  await p.evaluate(()=>{startPaged();first();});
  await p.waitForFunction(()=>!!window.interrupt);
  await p.evaluate(()=>interrupt('OFFLINE_NOT_CACHED'));
  await p.waitForFunction(()=>document.querySelector('.wfg-status').textContent.includes('بعض المنتجات'));
  assert.equal(await p.locator('.wfg-catalog-header .wfg-catalog-count').textContent(),'');
  assert.equal(await p.locator('.wfg-toolbar .wfg-primary').isDisabled(),true);
  await p.evaluate(()=>{handle.dispose();window.interrupt=null;startPaged();first();});
  await p.waitForFunction(()=>!!window.interrupt);
  await p.evaluate(()=>{window.account='other';resume();});
  await p.locator('.wfg-product').first().waitFor({state:'detached'});
  assert.equal(await p.locator('.wfg-product').count(),0);
});

test('private photo reads are bounded, reusable offline and invalidated by a changed digest',async t=>{
  const p=await fixture(t,1280);
  await p.evaluate(()=>{
    window.saved=new Map();window.network=0;window.peak=0;window.pending=0;
    window.IntersectionObserver=class {
      constructor(cb){this.cb=cb;}
      observe(target){queueMicrotask(()=>this.cb([{target,isIntersecting:true}]));}
      unobserve(){} disconnect(){}
    };
    const url='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const local={async get(ref,digest){return saved.get(ref.productId+digest);},async put(ref,digest,blob){saved.set(ref.productId+digest,blob);return true;}};
    window.openPhotos=(version,offline=false)=>{
      window.handle?.dispose();
      const items=records.slice(0,13).map(p=>({...p,imageDigest:(p.productId===1?version:'a').repeat(64),hasImage:true}));
      window.handle=mountGallery(async(action,ref)=>{
        if(action==='gallery.snapshot')return {items,cached:offline};
        if(action!=='gallery.image')throw Error(action);
        ++network;if(offline)throw Error('No signed URL offline');
        peak=Math.max(peak,++pending);
        await new Promise(resolve=>setTimeout(resolve,30));pending--;
        return {url,digest:items[ref.productId].imageDigest};
      },local);
    };
    openPhotos('a');
  });
  const ready=()=>p.waitForFunction(()=>document.querySelectorAll('.wfg-product img[src^="blob:"]').length===12);
  await ready();
  assert.deepEqual(await p.evaluate(()=>[network,peak,saved.size]),[12,4,12]);
  await p.context().setOffline(true);await p.evaluate(()=>openPhotos('a',true));await ready();
  assert.equal(await p.evaluate(()=>network),12);
  await p.context().setOffline(false);await p.evaluate(()=>openPhotos('b'));await ready();
  assert.deepEqual(await p.evaluate(()=>[network,saved.size]),[13,13]);
  await p.evaluate(()=>handle.dispose());
});

test('real private transport and IndexedDB restore a second-page picture after a fresh offline mount',async t=>{
  const p=await fixture(t,390);
  for(const name of ['delta','offline/store','offline/transport']){
    await p.addScriptTag({path:path.resolve(__dirname,'../modules/platform',name+'.js')});
  }
  const {projectPage}=await import('../supabase/functions/wow-cloud/modules/delta.mjs');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  const digest=require('node:crypto').createHash('sha256').update(png).digest('hex');
  const network=[];
  await p.route('https://catalog.test/photo*',r=>{
    network.push('fetch');return r.fulfill({contentType:'image/png',body:png});
  });
  await p.exposeFunction('remoteGallery',async(action,input,items)=>{
    network.push([action,input.offset??input.productId]);
    if(action==='gallery.image')return {url:'https://catalog.test/photo?token=private',digest};
    return projectPage({items,hasMore:input.offset===0},input);
  });
  await p.evaluate(digest=>{
    window.openStore=()=>{
      const store=WFModuleStore.create(),id={owner:'owner-A/workspace-A/local-A',scope:'epoch-1',runtime:'run-1',cloudVersion:1,localVersion:1,verifiedAt:Date.now()};
      const engine=WFModuleTransport.create({store,channel:null,identity:()=>id,can:()=>true,remote:(action,data,verify)=>{
        verify();
        return remoteGallery(action,data,data.offset===0?records.slice(0,100):[{...records[100],imageDigest:digest,hasImage:true}]);
      }});
      engine.start();
      const view=engine.view('gallery.view'),handle=mountGallery(view.request,view.localGalleryMedia);
      window.stop=()=>{handle.dispose();view.dispose();engine.dispose();};
      window.isStored=async()=>!!await view.localGalleryMedia.get({productId:100},digest);
    };
    openStore();
  },digest);
  const showPicture=async()=>{
    await p.getByRole('searchbox').fill('طاولة 100');
    await p.locator('.wfg-product img[src^="blob:"]').waitFor();
  };
  await showPicture();
  await p.waitForFunction(()=>isStored());
  await p.evaluate(()=>stop());
  await p.context().setOffline(true);
  await p.evaluate(()=>openStore());
  await showPicture();
  assert.equal(await p.locator('.wfg-status').getAttribute('data-source'),'device');
  assert.deepEqual(network,[['gallery.snapshot',0],['gallery.snapshot',100],['gallery.image',100],'fetch']);
  await p.evaluate(()=>stop());
});
