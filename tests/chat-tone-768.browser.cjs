'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {prepare,screenshot,webKit}=require('./fixtures/chat-reentry.cjs');
const engine=webKit?webkit:chromium;
const key='wf.chat.tone.v1';
const tones={cad:'#4e5f6f',teal:'#0b756e',management:'#975f4b',ocean:'#427b94',cobalt:'#285a9d',forest:'#32634c'};
const captions={ar:'إعدادات الدردشة',en:'Chat settings',tr:'Mark Sohbet ayarları',fr:'Réglages du chat',ru:'Настройки чата'};
const entry='[data-setting=wow-tone]';
const choice=id=>'.wow-tone-options input[value="'+id+'"]';
function contrast(a,b){
  function luminance(color){
    const [r,g,blue]=color.map(n=>n/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*blue;
  }
  const x=luminance(a),y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
const standalone=()=>{
  window.WFMarkChatApp=true;document.documentElement.dataset.wfChatApp='';
  localStorage.setItem('wf.accounting.tone.v1','cad');
  localStorage.setItem('wf.showroom.tone.v1','ocean');
};
async function settings(page,lang){
  const header=page.locator('.wf-chat-head');
  await header.locator('.wf-chat-more-tools>summary').tap();
  await header.getByRole('button',{name:captions[lang],exact:true}).tap();
  await page.locator('.wf-chat-settings-page').waitFor();
}
async function snapshot(page){
  return page.evaluate(async()=>{
    const style=selector=>getComputedStyle(document.querySelector(selector));
    // Let existing color transitions finish before sampling rendered colors.
    for(const selector of ['.wf-chat-primary-action','.wf-chat-line.own .wf-chat-bubble']){
      const node=document.querySelector(selector);
      await Promise.allSettled(node.getAnimations().filter(a=>a.transitionProperty).map(a=>a.finished));
    }
    const ctx=document.createElement('canvas').getContext('2d');
    const rgb=value=>{
      ctx.fillStyle=value;ctx.fillRect(0,0,1,1);
      return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);
    };
    const bubble=style('.wf-chat-line.own .wf-chat-bubble'),primary=style('.wf-chat-primary-action');
    const call=document.createElement('div');
    call.className='wf-call-incoming wf-calling-panel';
    call.innerHTML='<button class="wf-calling-button wf-calling-accept"><span class="wf-call-control-icon"></span></button><button class="wf-calling-button wf-calling-danger"><span class="wf-call-control-icon"></span></button>';
    document.body.append(call);
    const colors=Array.from(call.querySelectorAll('span'),span=>getComputedStyle(span).backgroundColor);
    call.remove();
    return {bubble:[bubble.color,bubble.backgroundColor].map(rgb),primary:[primary.color,primary.backgroundColor].map(rgb),
      fill:style('html').getPropertyValue('--wow-primary').trim(),colors};
  });
}
for(const [lang,width] of [['ar',360],['en',1024],['tr',390],['fr',1366],['ru',320]]){
  test(engine.name()+' chat color, local reset and scoped actions '+lang+' '+width,async t=>{
    const browser=await engine.launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:800},hasTouch:true,isMobile:width<500,
      reducedMotion:lang==='ar'?'reduce':'no-preference'});
    page.setDefaultTimeout(7000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.abort());
    await prepare(page,{lang,beforeOpen:standalone});
    await page.locator('[data-msg="64"]').waitFor({state:'attached'});
    const first=await snapshot(page);
    assert.equal(first.fill,tones.management);
    assert.deepEqual(first.primary[1],[151,95,75]);
    assert.ok(contrast(...first.primary)>=4.5);
    assert.ok(contrast(...first.bubble)>=4.5);
    assert.equal(first.colors[0],'rgb(151, 95, 75)');
    assert.notEqual(first.colors[1],first.colors[0]);
    await settings(page,lang);
    await page.locator(entry).tap();
    const group=page.locator('.wow-tone-options');
    assert.equal(await group.getByRole('radio').count(),7);
    assert.equal(await page.locator(choice('default')).isChecked(),true);
    assert.ok(await group.evaluate(el=>Array.from(el.children).every(item=>{
      const r=item.getBoundingClientRect();
      return r.width>=44&&r.height>=44&&r.x>=0&&r.right<=innerWidth&&item.scrollWidth<=item.clientWidth+1;
    })));
    if(lang==='ar'||lang==='en'){
      for(const [id,fill] of Object.entries(tones)){
        await page.locator(choice(id)).tap();
        await page.waitForFunction(id=>document.documentElement.dataset.wowChatTone===id,id);
        const current=await snapshot(page);
        assert.equal(current.fill,fill);
        if(id==='management')assert.deepEqual(current.bubble[1],first.bubble[1]);
        else assert.notDeepEqual(current.bubble[1],first.bubble[1]);
        assert.deepEqual(current.primary[1],fill.slice(1).match(/../g).map(hex=>parseInt(hex,16)));
        assert.deepEqual(current.colors,first.colors);
        assert.ok(contrast(...current.primary)>=4.5,JSON.stringify(current.primary));
        assert.ok(contrast(...current.bubble)>=4.5,JSON.stringify(current.bubble));
        assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),id);
      }
    }
    const selected=lang==='ar'?'management':'cobalt';
    await page.locator(choice(selected)).tap();
    await page.waitForFunction(id=>document.documentElement.dataset.wowChatTone===id,selected);
    await screenshot(page,'tone-'+engine.name()+'-'+lang);
    await page.locator('.wf-chat-settings-back').tap();
    assert.equal(await page.locator(entry).evaluate(n=>n===document.activeElement),true);
    await page.locator('.wf-chat-settings-back').tap();
    await screenshot(page,'thread-'+engine.name()+'-'+lang);
    if(lang==='ar'){
      await page.context().setOffline(true);
      await page.reload();
      await prepare(page,{lang,initial:false,hold:true,beforeOpen:standalone});
      await page.locator('[data-msg="64"]').waitFor({state:'attached'});
      assert.equal(await page.evaluate(()=>navigator.onLine),false);
      assert.equal((await snapshot(page)).fill,tones[selected]);
    }
    await settings(page,lang);await page.locator(entry).tap();
    assert.equal(await page.locator(choice(selected)).isChecked(),true);
    await page.locator(choice('default')).tap();
    assert.deepEqual(await snapshot(page),first);
    assert.deepEqual(await page.evaluate(key=>[localStorage.getItem(key),localStorage.getItem('wf.accounting.tone.v1'),
      localStorage.getItem('wf.showroom.tone.v1')],key),[null,'cad','ocean']);
    if(lang==='en'){
      await page.locator(choice('default')).focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator(choice('cad')).isChecked(),true);
      await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError');};});
      await page.locator(choice('forest')).tap();
      assert.equal(await page.locator('.wow-tone-status').textContent(),'Applies until you leave this session');
      assert.equal((await snapshot(page)).fill,tones.forest);
    }
    assert.deepEqual(errors,[]);
  });
}
