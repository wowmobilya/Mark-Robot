const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium}=require('playwright'),dir=path.resolve(__dirname,'../mark-designer/web');
test('tracked AR places real-sized mesh, moves rotates at fixed scale resets and permits retry after denial',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await page.route('https://room.test/**',async route=>{
   const name=new URL(route.request().url()).pathname.slice(1);
   if(!name)return route.fulfill({contentType:'text/html',body:'<html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="planPane"><section class="orbitbar"><div class="buttons"></div></section></div><script>window.model=()=>({parts:[{id:"seat",plane:"xy",origin:[0,0,0],outline:[[0,0],[1500,0],[1500,600],[0,600]],thickness:100,finish:"upholstery"}]})</script><script src="/orbit.js"></script><script src="/room-ar.js"></script>'});
   return route.fulfill({contentType:'text/javascript',path:path.join(dir,name)});
 });
 await page.addInitScript(()=>{
   const base=[1,0,0,0,0,1,0,0,0,0,1,0,0,.4,-2,1];window.drawPose=null;window.hitX=0;
   const proto=WebGLRenderingContext.prototype,locations=new WeakMap(),loc=proto.getUniformLocation,uniform=proto.uniformMatrix4fv;
   proto.getUniformLocation=function(p,k){const found=loc.call(this,p,k);if(found)locations.set(found,k);return found;};
   proto.uniformMatrix4fv=function(location,transpose,value){if(locations.get(location)==='pose')window.drawPose=[...value];return uniform.call(this,location,transpose,value);};
   proto.makeXRCompatible=async()=>{};
   window.XRWebGLLayer=class{getViewport(){return {x:0,y:0,width:256,height:256};}get framebuffer(){return null;}};
   let denied=true;
   Object.defineProperty(navigator,'xr',{value:{isSessionSupported:async()=>true,requestSession:async(mode,options)=>{
     window.anchorRequested=options.optionalFeatures.includes('anchors');
     if(denied){denied=false;throw new DOMException('Denied','NotAllowedError');}
     window.anchorX=0;window.anchorDeletes=0;window.anchorCreates=0;
     window.floorSpace=new EventTarget();window.up=1;window.hitHeight=.04;
     function pose(x){return {transform:{matrix:[...base.slice(0,12),x,.04,-2,1]}};}
     const session=new EventTarget();Object.assign(session,{
       domOverlayState:{type:'screen'},requestReferenceSpace:async type=>type==='local-floor'?window.floorSpace:{},
       requestHitTestSource:async()=>({cancel(){}}),updateRenderState(){},
       end:async()=>session.dispatchEvent(new Event('end')),
       requestAnimationFrame(cb){
         window.drawFrame=(time=0)=>cb(time,{
           getViewerPose:()=>({emulatedPosition:window.emulated,views:[{projectionMatrix:base,transform:{inverse:{matrix:base}}}]}),
           getHitTestResults:()=>[{
             getPose:()=>{
               const p=pose(window.hitX);p.transform.matrix[5]=window.up;
               p.transform.matrix[13]=window.hitHeight;return p;
             },
             createAnchor:window.noAnchors?undefined:async()=>{
               window.anchorCreates++;return {anchorSpace:{},delete(){window.anchorDeletes++;}};
             }
           }],
           getPose:()=>window.anchorLost?null:pose(window.anchorX)
         });
       }
     });
     window.fakeSession=session;return session;
   }}});
 });
 await page.goto('https://room.test/');
 const start=page.locator('#planPane .buttons >button').first();await start.tap();await page.waitForFunction(()=>!document.querySelector('#planPane button').disabled);
 await start.tap();await page.waitForFunction(()=>typeof drawFrame==='function');
 const frame=()=>page.evaluate(()=>{drawFrame();return drawPose;});
 const original=await frame();assert.equal(original[0],1);assert.equal(original[14],-2);
 const overlay=page.locator('[data-tracked-ar]'),guidance=overlay.getByRole('status').last();
 assert.match(await guidance.innerText(),/Hold the phone steady/);
 await page.evaluate(()=>{
   for(const [upAxis,elevation,simulated] of [[0,.04,false],[1,.9,false],[1,.04,true]]){
     up=upAxis;hitHeight=elevation;emulated=simulated;drawPose=null;drawFrame(300);
     if(drawPose)throw Error('Invalid floor was drawn');
   }
   emulated=false;drawFrame(500);drawFrame(1500);
   if(anchorCreates)throw Error('A tracking gap was counted as stable floor time');
   floorSpace.dispatchEvent(new Event('reset'));
   for(let time=1600;time<=1750;time+=50)drawFrame(time);
 });
 assert.match(await guidance.innerText(),/Tap the floor/);
 await page.evaluate(()=>{
   for(let time=1800;time<=2500;time+=50)drawFrame(time);
   hitX=.3;drawFrame(2600);
 });
 assert.deepEqual(await frame(),original);
 assert.match(await guidance.innerText(),/Design placed/);
 await overlay.locator('summary').tap();
 for(const k of ['x+','z+','yaw+'])await overlay.locator('[data-ar-control="'+k+'"]').tap();
 const changed=await frame();assert.ok(Math.abs(changed[12]-.1)<1e-4);assert.ok(Math.abs(changed[14]+1.9)<1e-4);assert.ok(changed[2]<-.2);assert.ok(Math.abs(changed[5]-1)<1e-5);
 await overlay.locator('[data-ar-control=reset]').tap();assert.deepEqual(await frame(),original);
 assert.equal(await page.evaluate(()=>anchorRequested),true);
 await page.evaluate(()=>{anchorX=.15;hitX=1;});
 assert.ok(Math.abs((await frame())[12]-.15)<1e-4);
 assert.equal(await page.evaluate(()=>{anchorLost=true;drawPose=null;drawFrame();return drawPose;}),null);
 assert.match(await guidance.innerText(),/Tracking lost/);
 await page.evaluate(()=>{anchorLost=false;drawFrame(2700);drawFrame(2760);fakeSession.dispatchEvent(new Event('select'));drawFrame(2820);});
 assert.equal(await page.evaluate(()=>anchorDeletes),1);
 const measured=await page.evaluate(()=>{
   hitX=1.045;anchorX=hitX;fakeSession.dispatchEvent(new Event('select'));drawFrame(2870);
   return drawPose[12];
 });
 assert.ok(measured>1&&measured<1.045);
 assert.ok(Math.abs(await page.evaluate(()=>{drawFrame(2920);return drawPose[12];})-measured)<1e-5,
   'locking the raw floor hit must not move the filtered design');
 await page.evaluate(()=>{anchorX=NaN;drawPose=null;drawFrame(2970);});
 assert.equal(await page.evaluate(()=>drawPose),null);
 assert.match(await guidance.innerText(),/Tracking lost/);
 if(process.env.AR_SCREENSHOT)await page.screenshot({path:process.env.AR_SCREENSHOT});
 await overlay.locator('[data-ar-control=end]').tap();assert.equal(await overlay.count(),0);assert.equal(await start.isEnabled(),true);
 assert.equal(await page.evaluate(()=>anchorDeletes),3);
 await page.evaluate(()=>{window.noAnchors=true;window.drawFrame=null;hitX=0;});
 await start.tap();await page.waitForFunction(()=>typeof drawFrame==='function');
 const resetUnanchored=await page.evaluate(()=>{
   for(let t=0;t<=900;t+=50)drawFrame(t);
   hitX=1;drawFrame(1000);const beforeReset=drawPose[12];
   floorSpace.dispatchEvent(new Event('reset'));drawFrame(1050);
   return [beforeReset,drawPose[12]];
 });
 assert.deepEqual(resetUnanchored,[0,1]);
 await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
 await overlay.waitFor({state:'detached'});
 assert.equal(await start.isEnabled(),true);
 assert.equal(await page.evaluate(()=>{drawPose=null;drawFrame(3000);return drawPose;}),null);
});
