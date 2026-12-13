'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start}=require('./fixtures/admin-smart.cjs');

for(const [engine,width] of [[chromium,320],[webkit,390],[chromium,1280]]){
  test('touch sign-out, cancellation, interrupted sign-in and fresh login '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:760},hasTouch:true,isMobile:width<600,serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    let signIns=0,signOuts=0,releaseLogout;
    const lateReply=new Promise(resolve=>{releaseLogout=resolve;});
    await start(page,'ar',async (body,route)=>{
      if(body.action==='auth.signOut'){
        signOuts++;await lateReply;
        await route.fulfill({status:503,json:{ok:false}});
        return true;
      }
      if(body.action==='auth.signIn'){
        signIns++;
        if(signIns===2){await route.abort('failed');return true;}
        if(signIns===3)await new Promise(resolve=>setTimeout(resolve,160));
      }
      return false;
    });
    const dialog=page.locator('.platform-signout-dialog:modal');
    async function ask(){
      await page.locator('#platformMenuButton').tap();
      await page.locator('.platform-drawer-signout').tap();
      await dialog.waitFor();
      assert.equal(await dialog.locator('.wow-mascot img').count(),1);
      assert.equal(await dialog.locator('.wf-app-dialog-actions .btn-p').getAttribute('value'),'confirm');
      assert.equal(await dialog.locator('button[value=cancel]').evaluate(b=>document.activeElement===b),true);
      assert.equal(await dialog.evaluate(node=>!!node.closest('[inert]')),false);
      for(const b of await dialog.locator('button').all())assert.ok((await b.boundingBox()).height>=44);
    }
    await ask();
    await dialog.locator('button[value=cancel]').tap();
    await dialog.waitFor({state:'detached'});
    assert.equal(signOuts,0);
    await ask();
    await dialog.locator('button[value=confirm]').tap();
    const form=page.locator('.platform-login'),send=form.locator('button[type=submit]'),password=form.locator('input[autocomplete=current-password]');
    await form.waitFor();
    assert.equal(await page.locator('#platform-page-home').count(),0);
    assert.equal(await page.evaluate(()=>location.hash),'');
    await form.locator('input[autocomplete=username]').fill('test.user');
    await password.fill('fixture');
    await form.locator('.platform-password button').tap();
    await send.tap();
    await page.waitForFunction(()=>!!document.querySelector('#status').textContent);
    assert.equal(await password.getAttribute('type'),'password');
    assert.equal(await password.inputValue(),'');
    assert.equal(await send.isEnabled(),true);
    await password.fill('fixture');
    await send.tap();
    await form.evaluate(node=>node.requestSubmit());
    await page.locator('#platform-page-home').waitFor();
    const reply=page.waitForResponse(r=>r.status()===503&&r.request().postDataJSON()?.action==='auth.signOut');
    releaseLogout();await reply;
    await page.waitForFunction(()=>!!document.querySelector('.wf-founder-check'));
    assert.equal(signOuts,1);assert.equal(signIns,3);
    assert.equal(await page.locator('#status').textContent(),'');
    await page.locator('#platformMenuButton').tap();
    await page.locator('#platformSideDrawer [data-section="settings"]').tap();
    await page.locator('.platform-signout-settings').tap();
    await dialog.locator('button[value=cancel]').tap();
    await dialog.waitFor({state:'detached'});
    assert.equal(signOuts,1);
    assert.deepEqual(errors,[]);
  });
}
