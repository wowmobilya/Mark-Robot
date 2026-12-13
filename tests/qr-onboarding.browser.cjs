const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {randomUUID,randomBytes}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {classify,companyLink}=require('../owner-invite');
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
  const virtualCamera=process.platform==='win32' && browser.browserType()===webkit &&
    await page.evaluate(()=>typeof HTMLCanvasElement.prototype.captureStream!=='function' && typeof MediaStream==='undefined');
  if(virtualCamera)t.diagnostic('Windows WebKit uses virtual camera tracks for scanner lifecycle tests.');
  page.on('request',req=>requests.push(req.url()+' '+(req.postData()||'')));
  page.on('console',event=>logs.push(event.text()));
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'}));
  async function mount(type='owner',lang='en',url=base){
    await page.goto(url);
    for(const file of ['owner-invite.js','company-join.js'])await page.addScriptTag({path:path.join(__dirname,'..',file)});
    await page.evaluate(({type,lang,base,workspace,virtualCamera})=>{
      // Keep camera mocks on a stable object. WebKit can collect the native
      // MediaDevices wrapper and discard a method assigned directly to it.
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{}});
      // Playwright's Windows WebKit port has no captureStream or MediaStream.
      // Keep the same late-delivery and track disposal assertions on that port.
      if(virtualCamera){
        class VirtualCameraStream {
          constructor(tracks){this.tracks=tracks;}
          getTracks(){return this.tracks.slice();}
          getVideoTracks(){return this.getTracks().filter(track=>track.kind==='video');}
        }
        window.MediaStream=VirtualCameraStream;
        HTMLCanvasElement.prototype.captureStream=()=>new VirtualCameraStream([
          {kind:'video',readyState:'live',stop(){this.readyState='ended';}}
        ]);
        Object.defineProperty(HTMLVideoElement.prototype,'srcObject',{writable:true,value:null});
      }
      const container=document.querySelector('main');
      window.signedIn=false;
      window.WFCloudClient={getClient:()=>({getSnapshot:()=>({authenticated:window.signedIn})})};
      if(type==='company')window.scanner=WFCompanyJoin.mountApplicant({container,base,lang});
      else window.scanner=WFOwnerInvite.mount(container,base,lang,{type,...(type==='review'?{workspace,isAvailable:()=>true,onAccept:()=>{window.reviewed=true;}}:{})});
      document.querySelector('details').open=true;
    },{type,lang,base:new URL("./",url).href,workspace,virtualCamera});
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
test('camera denial and timeout leave paste available and cancelled acquisition releases the late track',async t=>{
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
  const scan=page.getByRole('button',{name:'Scan the QR code with camera'});
  await page.requestGC();
  await scan.click();
  assert.equal(await page.evaluate(()=>typeof window.acquired),'function','the permission request is pending before its deadline');
  await page.clock.fastForward(46000);
  assert.match(await page.getByRole('status').innerText(),/timed out/);
  await page.evaluate(()=>{
    window.lateTrack=document.createElement('canvas').captureStream().getVideoTracks()[0];
    acquired(new MediaStream([lateTrack]));
  });
  assert.equal(await page.evaluate(()=>lateTrack.readyState),'ended');
  assert.equal(page.url(),base);
});

test('both stopping and disposing the scanner reject a late result from their own in-flight detector',async t=>{
  // The preceding test advances the permission timeout. A fresh page uses the real
  // browser clock for media acquisition and does not poll a virtual animation frame.
  const {page,mount}=await fixture(t);await mount();
  await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=16;
    const surface=canvas.getContext('2d');
    window.cameraAttempts=[];
    navigator.mediaDevices.getUserMedia=async()=>{
      const stream=canvas.captureStream(5);
      const track=stream.getVideoTracks()[0];if(!track)throw Error('Fixture canvas has no video track');
      surface.fillRect(0,0,16,16);
      cameraAttempts.push({stream,track,resolve:null,delivered:false});return stream;
    };
    HTMLMediaElement.prototype.play=async()=>{};
    Object.defineProperty(window,'BarcodeDetector',{configurable:true,value:class{
      detect(video){
        const attempt=cameraAttempts.find(candidate=>candidate.stream===video.srcObject);
        if(!attempt)throw Error('Unexpected detector stream');
        return new Promise(resolve=>{attempt.resolve=async value=>{
          resolve([{rawValue:value}]);await Promise.resolve();attempt.delivered=true;
        };});
      }
    }});
  });
  const scan=page.getByRole('button',{name:'Scan the QR code with camera'});
  for(const [index,action] of ['stop','dispose'].entries()){
    await scan.click();
    // Each cancellation must interrupt the new scan, even if an older resolver exists.
    try{await page.waitForFunction(i=>typeof cameraAttempts[i]?.resolve==='function',index,{polling:50,timeout:8000});}
    catch(error){
      const state=await page.evaluate(()=>({hidden:document.hidden,open:document.querySelector('details')?.open,
        status:document.querySelector('[role=status]')?.textContent,tracks:cameraAttempts.map(a=>a.track.readyState)}));
      throw Error('Camera fixture did not reach detection on '+action+' '+JSON.stringify(state),{cause:error});
    }
    if(action==='stop')await page.getByRole('button',{name:'Stop camera'}).click();
    else await page.evaluate(()=>scanner.dispose());
    assert.equal(await page.evaluate(i=>cameraAttempts[i].track.readyState,index),'ended');
    await page.evaluate(async({index,value})=>{await cameraAttempts[index].resolve(value);},{index,value:links.owner});
    assert.equal(await page.evaluate(i=>cameraAttempts[i].delivered,index),true);
    assert.equal(page.url(),base);
  }
  assert.equal(await page.locator('details').count(),0);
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

test('only the two official HTTPS hosts can exchange known login and invitation QR links',()=>{
  const mark='https://markrobot.wowfurniture.com.tr/',galeri='https://galeri.wowfurniture.com.tr/';
  for(const [source,destination] of [[mark,galeri],[galeri,mark]]){
    const login=source+'?wf-cloud=employee';
    assert.deepEqual(classify(login,destination),{type:'login',workspace:null,url:destination+'?wf-cloud=employee'});
    assert.equal(classify(source+'index.html?workspace='+workspace+'&wf-cloud=employee',destination)?.url,
      destination+'?wf-cloud=employee&workspace='+workspace);
    for(const type of ['owner','device','company','review']){
      const suffix=links[type].slice(base.length);
      assert.deepEqual(classify(source+suffix,destination),{type,workspace,url:destination+suffix});
    }
    for(const value of [login+'&next=https://evil.test',login+'&wf-cloud=employee',
      login+'#wf-device-pair='+encoded,login.replace('https:','http:'),
      login.replace('wowfurniture.com.tr','wowfurniture.com.tr.evil.test'),login.replace('://','://user@'),
      login.replace('/?','/other?')]){
      assert.equal(classify(value,destination),null,value);
    }
  }
  assert.equal(classify(mark+'?wf-cloud=employee',base),null);
});

test('decoded generic login QR opens directly, invalid codes give feedback, and company invites ask first',async t=>{
  const {page,mount}=await fixture(t);
  const mark='https://markrobot.wowfurniture.com.tr/', galeri='https://galeri.wowfurniture.com.tr/';
  const login=mark+'?wf-cloud=employee';
  await mount('device','en',mark);
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=16;
      canvas.getContext('2d').fillRect(0,0,16,16);
      const stream=canvas.captureStream(5);window.lastTrack=stream.getVideoTracks()[0];return stream;
    };
    HTMLMediaElement.prototype.play=async()=>{};
    Object.defineProperty(window,'BarcodeDetector',{configurable:true,value:class{
      async detect(){return [{rawValue:window.scanValue}];}
    }});
  });
  const scan=page.getByRole('button',{name:'Scan the QR code with camera'}),status=page.getByRole('status');
  await page.evaluate(()=>{window.scanValue='https://example.test/?wf-cloud=employee';});
  await scan.click();
  await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('Check the link'));
  assert.equal(await status.evaluate(node=>document.activeElement===node),true);
  assert.equal(await page.evaluate(()=>lastTrack.readyState),'ended');
  await page.evaluate(value=>{window.scanValue=value;},companyLink(galeri,workspace));
  await scan.click();
  const open=page.getByRole('button',{name:'Open employee join request'});
  await open.waitFor();
  assert.equal(await open.evaluate(node=>document.activeElement===node),true);
  assert.equal(await page.evaluate(()=>lastTrack.readyState),'ended');
  assert.equal(page.url(),mark);

  await page.evaluate(value=>{window.scanValue='\n '+value+' ';},galeri+'?wf-cloud=employee');
  await scan.click();
  await page.waitForURL(login);
});
