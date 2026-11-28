const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {randomUUID,randomBytes}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {companyLink}=require('../owner-invite');
const base='https://fixture.test/app/',workspace=randomUUID(),actor=randomUUID(),other=randomUUID();
const secret=randomBytes(32).toString('hex');
const encoded=Buffer.from(JSON.stringify({tokenHash:secret,workspaceId:workspace,userId:actor})).toString('base64url');
const links={
  owner:base+'platform/?setup='+workspace+'#invite='+secret,company:companyLink(base,workspace),
  review:companyLink(base,workspace,randomUUID()),device:base+'?wf-cloud=employee&workspace='+workspace+'#wf-device-pair='+encoded
};
async function fixture(t){
  const browser=process.env.BROWSER_ENGINE==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage(),requests=[],logs=[];
  page.on('request',req=>requests.push(req.url()+' '+(req.postData()||'')));
  page.on('console',event=>logs.push(event.text()));
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'}));
  async function mount(type='owner',lang='en',url=base){
    await page.goto(url);
    for(const file of ['owner-invite.js','company-join.js'])await page.addScriptTag({path:path.join(__dirname,'..',file)});
    await page.evaluate(({type,lang,base,workspace})=>{
      const container=document.querySelector('main');
      window.signedIn=false;
      window.WFCloudClient={getClient:()=>({getSnapshot:()=>({authenticated:window.signedIn})})};
      if(type==='company')window.scanner=WFCompanyJoin.mountApplicant({container,base,lang});
      else window.scanner=WFOwnerInvite.mount(container,base,lang,{type,...(type==='review'?{workspace,isAvailable:()=>true,onAccept:()=>{window.reviewed=true;}}:{})});
      document.querySelector('details').open=true;
    },{type,lang,base,workspace});
    await page.locator('summary').waitFor();
  }
  async function paste(value){
    await page.locator('input[type=url]').fill(value);
    await page.locator('label + button').click();
  }
  return {page,mount,paste,requests,logs};
}
test('all five languages identify each mismatched QR before offering its actual destination',async t=>{
  const {page,mount,paste,requests,logs}=await fixture(t);
  const diagnostics=new Map();
  for(const lang of ['ar','en','tr','fr','ru']){
    await mount('owner',lang);
    for(const type of ['company','device','review','owner']){
      if(type==='owner')await mount('company',lang);
      await paste(links[type]);
      const status=await page.getByRole('status').innerText(),action=await page.locator('.wf-qr-continue').innerText();
      assert(status.length>12);assert(action.length>4);
      assert(!diagnostics.has(status),lang+' / '+type+' has distinct localized guidance');
      diagnostics.set(status,lang);
      assert.equal(page.url(),base);assert.equal(await page.locator('input[type=url]').inputValue(),'');
      assert(!status.includes(secret)&&!status.includes(encoded));
    }
  }
  assert.equal(diagnostics.size,20);
  assert(![...requests,...logs].some(value=>value.includes(secret)||value.includes(encoded)));
});
test('switch requires a click, device use always requires consent, and workspace and session are rechecked',async t=>{
  const {page,mount,paste,requests,logs}=await fixture(t);
  for(const [from,to] of [['owner','company'],['company','owner'],['owner','review'],['device','device']]){
    await mount(from);
    await paste(links[to]);assert.equal(page.url(),base);
    await page.locator('.wf-qr-continue').click();await page.waitForURL(links[to]);
  }
  const bound=new URL(base);bound.searchParams.set('workspace',other);
  for(const type of ['owner','company','device','review']){
    await mount('company','en',bound.href);await paste(links[type]);
    assert.match(await page.getByRole('status').innerText(),/another company/);
    assert.equal(await page.locator('.wf-qr-continue').isVisible(),false);assert.equal(page.url(),bound.href);
  }
  await mount('owner');await paste(links.device);await page.evaluate(()=>{window.signedIn=true;});
  await page.locator('.wf-qr-continue').click();
  assert.match(await page.getByRole('status').innerText(),/sign out/);assert.equal(page.url(),base);
  await mount('review');await paste(links.device);assert.equal(await page.locator('.wf-qr-continue').isVisible(),false);
  assert.equal(page.url(),base);assert.equal(await page.evaluate(()=>window.reviewed),undefined);
  await paste(links.review);assert.equal(await page.evaluate(()=>window.reviewed),true);
  await mount('owner');await paste(links.device);await page.locator('summary').click();await page.locator('summary').click();
  assert.equal(await page.locator('.wf-qr-continue').isVisible(),false);
  for(const value of [links.company.replace('fixture.test','foreign.test'),links.company+'&join=1',links.device.replace('employee','owner')]){
    await paste(value);assert.match(await page.getByRole('status').innerText(),/valid Mark Robot QR/);
    assert.equal(await page.locator('.wf-qr-continue').isVisible(),false);assert.equal(page.url(),base);
  }
  assert(![...requests,...logs].some(value=>value.includes(secret)||value.includes(encoded)));
});
test('camera denial and timeout leave paste available and cancelled acquisition and detection cannot navigate',async t=>{
  const {page,mount,paste}=await fixture(t);
  for(const lang of ['ar','en','tr','fr','ru']){
    await mount('owner',lang);
    await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('fixture','NotAllowedError');};});
    await page.locator('details button').first().click();await page.getByRole('status').waitFor();
    assert((await page.getByRole('status').innerText()).length>15);
    await paste(links.company);assert(await page.locator('.wf-qr-continue').isVisible());assert.equal(page.url(),base);
  }
  await mount();
  await page.clock.install();
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{window.acquired=resolve;});
  });
  const scan=page.getByRole('button',{name:'Scan the QR code with camera'}),stop=page.getByRole('button',{name:'Stop camera'});
  await scan.click();await page.clock.fastForward(46000);
  assert.match(await page.getByRole('status').innerText(),/timed out/);
  await page.evaluate(()=>{
    window.lateTrack=document.createElement('canvas').captureStream().getVideoTracks()[0];
    acquired(new MediaStream([lateTrack]));
  });
  assert.equal(await page.evaluate(()=>lateTrack.readyState),'ended');
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      window.track=document.createElement('canvas').captureStream().getVideoTracks()[0];
      return new MediaStream([track]);
    };
    HTMLMediaElement.prototype.play=async()=>{};
    window.BarcodeDetector=class{detect(){return new Promise(resolve=>{window.finishDetection=resolve;});}};
  });
  await scan.click();await page.waitForFunction(()=>!!window.finishDetection);await stop.click();
  await page.evaluate(value=>finishDetection([{rawValue:value}]),links.owner);
  assert.equal(await page.evaluate(()=>track.readyState),'ended');assert.equal(page.url(),base);
  await scan.click();await page.evaluate(value=>{scanner.dispose();finishDetection([{rawValue:value}]);},links.owner);
  assert.equal(await page.evaluate(()=>track.readyState),'ended');assert.equal(page.url(),base);assert.equal(await page.locator('details').count(),0);
});

test('device sign-in on the same workspace URL restarts the real bootstrap and scrubs the proof before app scripts',async t=>{
  const {page,mount,paste,requests,logs}=await fixture(t);
  const account=links.device.split('#')[0];
  await mount('device','en',account);
  const html=require('node:fs').readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const bootstrap=html.match(/<script id="wf-owner-activation-bootstrap">[\s\S]*?<\/script>/)[0];
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:bootstrap+
    '<script>const proof=wfTakeOwnerActivation();window.checked={paired:proof?.paired,user:proof?.userId,workspace:proof?.workspaceId,hash:location.hash};</script>'}));
  await paste(links.device);
  await page.locator('.wf-qr-continue').click();
  await page.waitForFunction(()=>!!window.checked);
  assert.deepEqual(await page.evaluate(()=>checked),{paired:true,user:actor,workspace,hash:''});
  assert.equal(page.url(),account);
  assert(![...requests,...logs].some(value=>value.includes(secret)||value.includes(encoded)));
});
