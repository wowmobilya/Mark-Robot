'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');
async function open(t,engine,app,width,reduce) {
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:true,serviceWorkers:'block',
    reducedMotion:reduce?'reduce':'no-preference',locale:'ar'});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://workspace.test')return route.abort();
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try {await route.fulfill({path:file});} catch {await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.goto('https://workspace.test/'+(app?app+'/':''));
  await p.locator('#mkWork').waitFor();
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.evaluate(()=>document.fonts.ready);
  return {p,errors};
}
async function go(p,name){
  await p.evaluate(id=>showPage(id),name);
  await p.locator('#page-'+name+'.active').waitFor();
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  assert.equal(await p.locator('#bottomNav:visible,#wfContextNav:visible').count(),0,name);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
}
async function snap(p,name){
  if(process.env.MARK_PREVIEW)await p.screenshot({path:path.join(base,'work','desk-'+name+'.png')});
}
for(const [engine,app,width] of [[chromium,'showroom',390],[webkit,'accounting',820]]){
  test(app+' visible commands, clear and restore filtered lists, permission-aware drawer and rapid section changes',async t=>{
    const {p,errors}=await open(t,engine,app,width,app==='accounting');
    await snap(p,app+'-home');
    await go(p,'companies');
    const clients=p.locator('#page-companies');
    await clients.locator('.wow-desk.wow-welcome').waitFor();
    await snap(p,app+'-clients');
    const y=(await p.locator('#coSearch').boundingBox()).y;
    await clients.locator('.csp-ret').tap();
    await clients.locator('.wow-no-match button').waitFor();
    assert.ok(Math.abs((await p.locator('#coSearch').boundingBox()).y-y)<2);
    await clients.locator('.wow-no-match button').tap();
    await clients.locator('.wf-section-menu').tap();
    await p.locator('#sidebar.open,#sidebar:not([aria-hidden=true]) #wfSidebarClose').first().waitFor();
    await p.waitForTimeout(270);
    await snap(p,app+'-menu');
    await p.locator('#wfSidebarClose').tap();
    await clients.locator('.wf-section-menu').waitFor();
    assert.equal(await p.locator('.page.active').getAttribute('id'),'page-companies');
    await clients.locator('.wow-commands [onclick="wfOpenStatement()"]').waitFor();
    await clients.locator('.wow-create').tap();
    await p.locator('#page-select-client-type.active .client-type-step-card').first().tap();
    await p.locator('#page-add-company.active #coSaveBtn').waitFor();
    await p.locator('#coResetBtn').waitFor();
    await p.evaluate(async()=>{
      S.companies=[{id:'1',name:'ألف',type:'external'},{id:'2',name:'باء',type:'internal_wholesale'}];
      S.products=[{id:'9',name:'طاولة 606',barcode:'606',priceA:110,priceB:90,type:'coffee_table'}];
    });
    await go(p,'companies');
    const field=p.locator('#coSearch');
    await field.waitFor();
    assert.equal(await p.locator('#coGrid .co-card').count(),2);
    await clients.locator('.csp-ext').tap();
    await p.waitForFunction(()=>document.querySelector('#coGrid').childElementCount===1);
    async function typeSearch(value){
      if(width<600)return field.fill(value);
      await field.tap();
      const mirror=p.locator('#wfTouchKeyboardEditor:not([hidden])');
      await mirror.waitFor();
      await mirror.evaluate((el,text)=>{
        el.setSelectionRange(0,el.value.length);
        const data=new DataTransfer();data.setData('text/plain',text);
        el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
      },value);
      await p.locator('#wfTouchKeyboard .wf-tk-done').tap();
    }
    await typeSearch('xyz');
    await clients.locator('.wow-no-match button').tap();
    await p.waitForFunction(()=>document.querySelectorAll('#coGrid .co-card').length===2);
    assert.equal(await field.inputValue(),'');
    await typeSearch('ألف');
    await clients.locator('.wow-clear').tap();
    assert.equal(await field.inputValue(),'');
    await go(p,'products');
    await p.locator('#wfProductLabelsOpen').waitFor();
    await p.locator('#prSearch').waitFor();
    await go(p,'invoices');
    await p.locator('#invSearch').waitFor();
    await p.locator('#wfInvoiceArchiveOpen').waitFor();
    await p.evaluate(()=>{
      S.invoices=[{id:'i',companyId:'1',companyName:'ألف',invNo:'A12',companyType:'external',archived:true}];
      useCoInInvoice('1');
    });
    assert.equal(await p.locator('#badge-inv-all').textContent(),'1');
    await p.locator('#invClientFilterBar [onclick="clearInvClientFilter()"]').tap();
    assert.equal(await p.locator('#badge-inv-all').textContent(),'0');
    await p.locator('#page-invoices .wow-create').tap();
    await p.locator('#page-select-invoice-type.active .client-type-step-card').first().tap();
    await p.locator('#page-create-invoice.active').waitFor();
    await snap(p,app+'-invoice');
    await p.evaluate(()=>{for(let i=0;i<4;i++) for(const id of ['companies','products','invoices'])showPage(id);});
    await go(p,'companies');
    await p.locator('#coStatsBar .csp-whl').tap();
    await p.locator('#coStatsBar .csp-whl[aria-pressed=true]').waitFor();
    assert.equal(await p.locator('#coStatsBar [aria-pressed=true]').count(),1);
    assert.deepEqual(errors,[]);
  });
}
test('responsive directory layout stays readable and unclipped at small, tablet and desktop widths',async t=>{
  const {p,errors}=await open(t,chromium,'accounting',320,true);
  for (const [width,lang] of [[320,'ar'],[360,'ru'],[390,'fr'],[768,'tr'],[1024,'en'],[1366,'ar']]){
    await p.setViewportSize({width,height:830});
    await p.evaluate(l=>setLang(l),lang);
    for(const page of ['companies','invoices','products','finance','product-costs','manufacturing','cashboxes']){
      await go(p,page);
      const issues=await p.evaluate(()=>{
        const result=[];
        const root=document.querySelector('.page.active');
        for (const el of root.querySelectorAll('.wow-commands button,.wow-filters .co-stat-pill,.wow-filter-toggle,.wow-search input,.wf-section-menu,.sct-back-btn')){
          let r=el.getBoundingClientRect();
          if(!r.width)continue;
          // A scrollable row can be wider than the screen. Each pill must
          // still fit, and be fully reachable without scrolling the page.
          const row=el.closest('.co-stats-bar');
          if(row){
            const bounds=row.getBoundingClientRect(),start=row.scrollLeft;
            if(row.scrollWidth>row.clientWidth){
              if(getComputedStyle(row).overflowX!=='auto'||!row.parentElement.querySelector('.wow-filter-toggle:not([hidden])'))
                result.push(['missing category disclosure',row.id]);
              row.scrollLeft+=r.left-bounds.left;
              r=el.getBoundingClientRect();
              row.scrollLeft=start;
            }
            if(r.left<bounds.left-1||r.right>bounds.right+1)result.push(['unreachable category',el.innerText]);
          }
          if (r.height<43||r.left<-.5||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+2)
            result.push([el.className,el.innerText,el.scrollWidth,el.clientWidth,Math.round(r.height)]);
        }
        return result;
      });
      assert.deepEqual(issues,[],page+' '+lang+' '+width+' '+JSON.stringify(issues));
      if(width===1366&&page==='companies'||width===320&&page==='finance')await snap(p,'width-'+width);
    }
  }
  assert.deepEqual(errors,[]);
});
for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
  test(app+' drawer closes visibly, reverses, and releases the page while offline',async t=>{
    const {p,errors}=await open(t,engine,app,390,false);
    await go(p,'companies');
    await p.context().setOffline(true);
    const opener=p.locator('#page-companies .wf-section-menu');
    await opener.tap();
    const drawer=p.locator('#sidebar');
    await p.locator('#sidebar.open').waitFor();
    await drawer.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    assert.deepEqual(await p.evaluate(async()=>{
      const panel=document.getElementById('sidebar');
      const update=document.getElementById('wfAppUpdate');
      const wasHidden=update.hidden;
      update.hidden=false;
      const overlaps=update.getClientRects().length>0;
      update.hidden=wasHidden;
      document.getElementById('wfSidebarClose').click();
      await Promise.resolve();
      const style=getComputedStyle(panel);
      const closing=[overlaps,style.visibility,style.pointerEvents,panel.inert];
      document.querySelector('#page-companies .wf-section-menu').click();
      return closing;
    }),[false,'visible','none',true]);
    await p.locator('#sidebar.open').waitFor();
    await p.locator('#wfSidebarClose').tap();
    await drawer.waitFor({state:'hidden'});
    await p.emulateMedia({reducedMotion:'reduce'});
    await opener.tap();
    await p.locator('#sidebar.open').waitFor();
    await p.touchscreen.tap(18,320);
    await drawer.waitFor({state:'hidden'});
    assert.equal(await p.locator('.page.active').getAttribute('id'),'page-companies');
    assert.deepEqual(errors,[]);
  });
}
test('the main installation retains its navigation',async t=>{
  const {p,errors}=await open(t,chromium,'',390,true);
  await p.evaluate(()=>showPage('companies'));
  await p.locator('#page-companies.active .wow-desk.wow-welcome').waitFor();
  assert.equal(await p.locator('#bottomNav:visible,#wowHomeDock:visible').count(),0);
  await p.locator('#page-companies .wf-section-menu').tap();
  await p.locator('#sidebar .mk-quick-links').waitFor();
  assert.deepEqual(errors,[]);
});
for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
  test(app+' handles repeated touches on the final close target before motion ends',async t=>{
    const {p,errors}=await open(t,engine,app,390,false);
    await p.context().setOffline(true);
    await p.locator('#desktopSidebarToggle').tap();
    const close=p.locator('#wfSidebarClose');
    const panel=p.locator('#sidebar');
    await panel.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    const {x,y,width,height}=await close.boundingBox();
    const cx=x+width/2,cy=y+height/2;
    await p.touchscreen.tap(cx,cy);
    await panel.waitFor({state:'hidden'});
    const button=await p.locator('#desktopSidebarToggle').boundingBox();
    for(const mode of ['full','reduced']){
      await p.evaluate(mode=>document.documentElement.dataset.wfMotion=mode,mode);
      for(let i=0;i<6;i++){
        await p.touchscreen.tap(button.x+button.width/2,button.y+button.height/2);
        assert.equal(await p.evaluate(([x,y])=>{
          const el=document.getElementById('wfSidebarClose');
          return el.contains(document.elementFromPoint(x,y))&&!el.closest('[inert]');
        },[cx,cy]),true,'close is tappable immediately');
        await p.touchscreen.tap(cx,cy);
        assert.deepEqual(await p.evaluate(()=>[
          document.querySelector('.page.active')?.id,document.getElementById('sidebar').inert,
          !!document.querySelector('#sideOv.open'),navigator.onLine
        ]),['page-dashboard',true,false,false]);
      }
    }
    // Multiple overlays may overlap. A hidden or removed sheet must not
    // uncover the dock until the last visible layer is gone.
    const dock=p.locator('#wowHomeDock');
    await dock.waitFor();
    await p.evaluate(()=>{
      const host=document.createElement('section');
      host.id='test-stack';
      host.innerHTML='<div class="modal-ov open"></div><div class="deliver-modal-ov open"></div>';
      document.body.append(host);
    });
    await dock.waitFor({state:'hidden'});
    await p.evaluate(()=>document.querySelector('#test-stack .modal-ov').classList.remove('open'));
    assert.equal(await dock.isVisible(),false);
    await p.evaluate(()=>document.querySelector('#test-stack .deliver-modal-ov').setAttribute('aria-hidden','true'));
    await dock.waitFor();
    await p.evaluate(()=>document.querySelector('#test-stack .modal-ov').classList.add('open'));
    await dock.waitFor({state:'hidden'});
    await p.evaluate(()=>document.getElementById('test-stack').remove());
    await dock.waitFor();
    assert.deepEqual(errors,[]);
  });
}

for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
 test(app+' drawer follows a finger, cancels and preserves the current section',async t=>{
  const {p,errors}=await open(t,engine,app,360,false);
  await go(p,'companies');
  const drawer=p.locator('#sidebar');
  const handle=p.locator('#page-companies .wf-section-menu');
  const slide=(loc,dx,dy=0,cancel=false)=>loc.evaluate((el,[dx,dy,cancel])=>{
    const panel=document.getElementById('sidebar');
    const send=(name,x,y)=>{
      const event=new Event('touch'+name,{bubbles:true,cancelable:true});
      const point={identifier:3,clientX:x,clientY:y};
      Object.assign(event,{touches:[point],changedTouches:[point]});
      el.dispatchEvent(event);
    };
    send('start',150,210);
    send('move',150+dx,210+dy);
    const box=panel.getBoundingClientRect();
    const result=[panel.hasAttribute('data-wf-sliding'),Math.round(box.width-new DOMMatrixReadOnly(getComputedStyle(panel).transform).m41),getComputedStyle(panel).visibility];
    send(cancel?'cancel':'end',150+dx,210+dy);
    return result;
  },[dx,dy,cancel]);
  assert.equal((await slide(handle,5,90))[0],false);
  assert.deepEqual(await slide(handle,-96,0,true),[true,96,'visible']);
  await drawer.waitFor({state:'hidden'});
  assert.deepEqual(await slide(handle,128),[true,128,'visible']);
  await p.locator('#sidebar.open').waitFor();
  await drawer.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
  assert.equal((await slide(drawer,40,0,true))[0],true);
  await p.locator('#sidebar.open').waitFor();
  const width=await drawer.evaluate(el=>el.getBoundingClientRect().width);
  assert.deepEqual(await slide(drawer,98),[true,Math.round(width-98),'visible']);
  await drawer.waitFor({state:'hidden'});
  assert.equal(await p.locator('.page.active').getAttribute('id'),'page-companies');
  assert.equal(await p.locator('[data-wf-sliding]').count(),0);
  assert.deepEqual(errors,[]);
 });
}
