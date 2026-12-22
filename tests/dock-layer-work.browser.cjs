'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
for(const engine of [chromium,webkit])test(engine.name()+' reconciles nested covers without whole-page queries',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:360,height:740},hasTouch:true});
  await p.setContent('<html dir="rtl"><body><div id="bottomNav"></div><main></main><dialog id="initial" open></dialog></body></html>');
  await p.evaluate(()=>{document.querySelector('main').innerHTML='<span>row</span>'.repeat(5000);});
  await p.addScriptTag({path:path.join(__dirname,'../bottomnav-fit.js')});
  const {scans,states}=await p.evaluate(async()=>{
    const root=document.documentElement,states=[];
    const main=document.querySelector('main');
    let scans=0;
    for(const obj of [document,document.body])for(const k of ['querySelector','querySelectorAll']){
      const query=obj[k];obj[k]=function(...args){scans++;return query.apply(this,args);};
    }
    const snap=async()=>{await Promise.resolve();states.push(['layer','home','modal'].map(k=>+root.hasAttribute(k==='home'?'data-wf-home-covered':'data-wf-dock-'+k)).join(''));};
    await snap();
    document.getElementById('initial').remove();
    await snap();
    const section=document.createElement('section');
    section.innerHTML='<aside><div class="modal-ov open"></div><dialog></dialog></aside>';
    main.append(section);
    const layer=section.querySelector('div'),dialog=section.querySelector('dialog');
    await snap();
    layer.className='';
    await snap();
    dialog.showModal();
    await snap();
    dialog.id='wfSettingsDialog';
    await snap();
    dialog.close();
    layer.className='delete-modal-ov open';
    const app=document.createElement('div');app.id='wfAppUpdate';section.append(app);
    await snap();
    layer.setAttribute('aria-hidden','true');app.hidden=true;
    await snap();
    layer.removeAttribute('aria-hidden');app.hidden=false;
    await snap();
    const moved=document.createElement('div');
    moved.append(section);document.body.append(moved);
    await snap();
    moved.remove();
    await snap();
    for(let i=0;i<12;i++){
      dialog.id='ordinary';main.append(dialog);dialog.showModal();await Promise.resolve();
      dialog.close();dialog.remove();await Promise.resolve();
    }
    await snap();
    return {scans,states};
  });
  t.diagnostic('Document and body scans after initial setup on 5000 rows: '+scans);
  assert.deepEqual(states,['010','000','100','000','011','010','110','000','110','110','000','000']);
  assert.equal(scans,0);
});
