'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

async function open(t,route,width,engine=chromium){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:780},hasTouch:true,locale:'ar',serviceWorkers:'block',
    colorScheme:width===820?'dark':'light',reducedMotion:width===820?'reduce':'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(4500);
  await p.route('**/*',r=>r.request().url()==='https://sales.test/'?r.fulfill({contentType:'text/html',
    body:'<!doctype html><html lang="ar" dir="rtl" data-mark-app="showroom"><style>*{box-sizing:border-box}:root{color-scheme:light dark;--text:CanvasText;--card:Canvas;--brand-primary:#366580}</style><main></main></html>'}):r.abort());
  await p.goto('https://sales.test/');
  const file=name=>path.resolve(__dirname,'../modules/gallery',name);
  await p.addStyleTag({path:file('styles.css')});
  await p.evaluate(()=>{window.WFModules={register:def=>{window[def.id]=def;}};});
  for(const name of ['core','exports','workspace'])await p.addScriptTag({path:file(name+'.js')});
  await p.context().setOffline(true);
  const labels=await p.evaluate(route=>{
    // Keep pictures out of view so pending observers are measurable after a redraw.
    window.watched=new Set();
    window.IntersectionObserver=class {
      observe(node){watched.add(node);}
      unobserve(node){watched.delete(node);}
      disconnect(){watched.clear();}
    };
    const item={productId:1,name:'Desk',collection:'console',currency:'USD',priceMinor:1500,stock:4,published:true,dims:[],hasImage:true};
    const order={id:'test',number:'G-1',version:1,status:'pending',items:[{...item,quantity:1}]};
    window.writes=[];window.reads=0;window.moves=[];
    window.handle=window[route].mount({route,lang:'ar',container:document.querySelector('main'),api:{
      getSession:()=>({authenticated:true,currentAccount:{role:'custom'},workspaceId:'test',userId:'buyer',sessionVersion:1,authGeneration:1}),
      can:()=>true,open:(...args)=>moves.push(args),getConnection:()=>({online:false}),subscribeConnection:fn=>{window.connect=fn;},
      request:async(action,payload)=>{
        if(action==='gallery.orders')return {items:[order],_sync:{source:'device'}};
        if(action==='gallery.snapshot'){
          ++window.reads;
          if(route==='gallery'&&reads===1)return {items:[item],_sync:{source:'device'}};
          return new Promise((ok,fail)=>{
            window.resume=price=>ok({items:[{...item,priceMinor:price}]});
            window.interrupt=()=>fail(Object.assign(Error('NETWORK'),{code:'NETWORK'}));
          });
        }
        if(!['gallery.order.update','gallery.order.place'].includes(action))throw Error(action);
        writes.push(payload);
        return new Promise(ok=>{window.acknowledge=(value={queued:true,queueId:payload.commandId})=>ok(value);});
      }
    }});
    return Object.fromEntries(['add','cart','place','accepted','save','edit','retry'].map(k=>[k,WFGalleryCore.t(k,'ar')]));
  },route);
  return {p,errors,button:k=>p.getByRole('button',{name:labels[k]+(k==='cart'?' (1)':''),exact:true}),
    consent:p.getByRole('checkbox',{name:labels.accepted})};
}

test('offline checkout rejects invalid quantities instead of sending an earlier value',async t=>{
  const {p,errors,button,consent}=await open(t,'gallery',360);
  await button('add').tap();await button('cart').tap();await consent.check();
  const qty=p.getByRole('spinbutton');
  await qty.fill('8');await qty.blur();
  assert.equal(await button('place').isDisabled(),true);
  await qty.fill('2');await consent.tap();
  assert.equal(await consent.isChecked(),true);
  await button('place').evaluate(b=>{for(let i=0;i<8;i++)b.click();});
  await p.waitForFunction(()=>writes.length===1);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('dialog[open]').count(),1);
  await p.evaluate(()=>acknowledge());
  await p.locator('dialog[open]').waitFor({state:'hidden'});
  assert.deepEqual(await p.evaluate(()=>writes.map(w=>w.items[0].quantity)),[2]);
  assert.deepEqual(errors,[]);
});

test('a late reconnect price cannot be submitted using the previous cart approval',async t=>{
  const {p,errors,button,consent}=await open(t,'gallery',820,webkit);
  await button('add').tap();
  await p.evaluate(()=>{document.activeElement.blur();connect({online:true});});
  await p.context().setOffline(false);
  await p.waitForFunction(()=>!!window.resume);
  await button('cart').tap();await consent.check();
  await p.evaluate(()=>resume(2750));
  await button('place').tap();
  await p.waitForFunction(()=>writes.length||!document.querySelector('dialog input[type="checkbox"]').checked);
  assert.equal(await p.evaluate(()=>writes.length),0);
  assert.equal(await button('place').isDisabled(),true);
  await consent.check();await button('place').tap();
  await p.waitForFunction(()=>writes.length===1);
  assert.equal(await p.evaluate(()=>writes[0].items[0].priceMinor),2750);
  await p.evaluate(()=>acknowledge());
  await p.locator('dialog[open]').waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
});

test('order edits remain usable while the optional catalog stalls, fails, retries and reconnects',async t=>{
  const {p,errors,button}=await open(t,'gallery-orders',1280);
  await button('edit').tap();await p.waitForFunction(()=>!!window.interrupt);
  assert.equal(await button('save').count(),1);
  const notes=p.locator('dialog textarea').first();
  await notes.fill('تعليمات التسليم');
  await p.evaluate(()=>interrupt());
  await button('retry').evaluate(b=>{b.click();b.click();});
  assert.equal(await p.evaluate(()=>reads),2);
  await p.context().setOffline(false);
  await p.evaluate(()=>resume(1500));
  await p.locator('dialog select').nth(1).waitFor();
  assert.equal(await notes.inputValue(),'تعليمات التسليم');
  await button('save').evaluate(b=>{for(let i=0;i<8;i++)b.click();});
  await p.waitForFunction(()=>writes.length===1);
  await p.evaluate(()=>acknowledge());
  await p.locator('dialog[open]').waitFor({state:'hidden'});
  assert.deepEqual(await p.evaluate(()=>writes.map(w=>w.customerNote)),['تعليمات التسليم']);
  assert.deepEqual(errors,[]);
});

test('missing confirmation retains the cart and retry ID, valid receipt opens orders without another catalog round trip',async t=>{
  const {p,errors,button,consent}=await open(t,'gallery',390);
  await button('add').tap();await button('cart').tap();await consent.check();
  await button('place').tap();await p.waitForFunction(()=>writes.length===1);
  await p.evaluate(()=>acknowledge({}));
  assert.equal(await p.locator('dialog[open]').count(),1);
  await p.context().setOffline(false);
  await button('place').tap();await p.waitForFunction(()=>writes.length===2);
  assert.equal(await p.evaluate(()=>writes[0].commandId===writes[1].commandId),true);
  await p.evaluate(()=>acknowledge({orderId:'test',number:'G-1'}));
  await p.waitForFunction(()=>moves.length===1);
  assert.deepEqual(await p.evaluate(()=>[moves[0],reads]),[['my-orders',{orderId:'test'}],1]);
  assert.deepEqual(errors,[]);
});

test('rapid filtering and preview dismissal release offscreen image observers',async t=>{
  const {p,errors}=await open(t,'gallery',360);
  await p.getByRole('searchbox').evaluate(input=>{
    for(let n=0;n<25;n++){
      input.value=n%2?'De':'Desk';
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  for(let i=0;i<4;i++){
    await p.locator('.wfg-image-button').tap();
    await p.keyboard.press('Escape');
    await p.locator('dialog').waitFor({state:'detached'});
  }
  assert.deepEqual(await p.evaluate(()=>[watched.size,[...watched].filter(img=>!img.isConnected).length]),[1,0]);
  assert.deepEqual(errors,[]);
});
