'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
for(const engine of [chromium,webkit])test(engine.name()+' keeps long notices readable, actions visible and the original control focused',async t=>{
  const b=await engine.launch();t.after(()=>b.close());
  const p=await b.newPage({hasTouch:true,viewport:{width:320,height:540},reducedMotion:'reduce'});
  await p.setContent('<!doctype html><html lang="ar" dir="rtl"><body><button id="trigger">فتح</button></body></html>');
  await p.addStyleTag({path:path.resolve(__dirname,'../wow-dialog.css')});
  await p.addScriptTag({path:path.resolve(__dirname,'../wow-dialog.js')});
  for(const [width,height,lang,scale] of [[320,540,'ar',1.5],[360,640,'ru',1.7],[620,290,'tr',1],[820,1000,'fr',1.25],[1340,810,'en',1]]){
    await p.setViewportSize({width,height});
    await p.evaluate(({lang,scale})=>{
      const root=document.documentElement;
      root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';root.style.fontSize=scale+'rem';
      document.querySelector('#trigger').focus();
      window.answer=WFDialog.confirm((lang==='ar'?'تأكيد اختيار الملف المرفق الطويل ':'Please review the following document ').repeat(60));
    },{lang,scale});
    const cancel=p.locator('.wf-app-dialog-actions .btn-s');
    const check=await p.evaluate(()=>{
      const dialog=document.querySelector('dialog'),description=dialog.querySelector('p');
      const rects=[...dialog.querySelectorAll('button')].map(b=>b.getBoundingClientRect().toJSON());
      return {fits:dialog.scrollWidth<=dialog.clientWidth+1,scrolls:description.scrollHeight>description.clientHeight,
        first:document.activeElement===dialog.querySelector('.btn-s'),rects};
    });
    assert.ok(check.fits&&check.first&&check.scrolls,JSON.stringify(check));
    for(const r of check.rects)assert(r.width>=44&&r.height>=44&&r.left>=0&&r.right<=width+1&&r.top>=0&&r.bottom<=height,JSON.stringify(r));
    await cancel.tap();
    assert.deepEqual(await p.evaluate(async()=>[await answer,document.activeElement.id]),[false,'trigger']);
  }
});
