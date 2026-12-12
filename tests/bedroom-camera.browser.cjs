'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');

test('mobile wardrobe orbit and zoom steps accumulate during camera damping and yield to native gestures',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({...devices['iPhone 13'],reducedMotion:'no-preference'});
  const root=path.resolve(__dirname,'..'),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><div id="stage" style="position:relative;width:370px;height:385px"></div><script src="cad-core.js"></script>'});
    const file=path.resolve(root,name);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  const results=await page.evaluate(async()=>{
    const {mountRealisticWardrobe}=await import('/modules/cad/bedroom-realistic.mjs');
    const {defaultWardrobe,buildWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
    const spec={...defaultWardrobe(),width:750,height:1500,depth:600,interiorFinish:'matte-ivory',exteriorFinish:'matte-greige',
      bays:[{shelves:2,drawers:0,doors:1,rail:false}]};
    const renderer=mountRealisticWardrobe(stage,WFCadCore),out=[];
    const settle=async v=>{
      await v.updateComplete;v.jumpCameraToGoal();await v.updateComplete;await new Promise(requestAnimationFrame);
      const {theta,phi,radius}=v.getCameraOrbit();return {theta,phi,radius};
    };
    for(const room of [true,false]){
      await renderer.update(buildWardrobe(spec),{room,studio:false,preset:'linen'});
      const v=stage.querySelector('model-viewer[data-state=ready]');
      const start=await settle(v);
      for(let i=0;i<4;i++){
        renderer.turnCamera(22.5);if(i%2)renderer.zoom(1.2);
        await new Promise(requestAnimationFrame);
      }
      const burst=await settle(v);
      for(let i=0;i<25;i++)renderer.zoom(1.2);
      const limit=await settle(v);renderer.zoom(1/1.2);
      const reverse=await settle(v);
      for(let i=0;i<25;i++)renderer.zoom(1/1.2);
      const far=await settle(v);renderer.zoom(1.2);
      const closer=await settle(v);
      renderer.fit();const fit=await settle(v);
      renderer.turnCamera(-22.5);const beforeGesture=await settle(v);
      const track=(initialValue,value)=>({initialValue,keyframes:[{frames:1,value}]});
      const stopped=new Promise(resolve=>v.addEventListener('interact-stopped',()=>resolve(),{once:true}));
      v.interact(200,{x:track(.25,.55),y:track(.5,.5)});await stopped;
      const gesture=await settle(v);renderer.zoom(1.2);const next=await settle(v);
      // Force the geometry swap to win the race against camera interpolation.
      v.interpolationDecay=60000;await v.updateComplete;
      renderer.turnCamera(22.5);renderer.zoom(1.2);
      spec.bays[0].shelves++;
      await renderer.update(buildWardrobe(spec),undefined,{settle:0});
      const updated=stage.querySelector('model-viewer[data-state=ready]');
      if(updated===v)throw Error('Shelf edit did not replace the scene');
      const swapped=await settle(updated);
      out.push({room,start,burst,limit,reverse,far,closer,fit,beforeGesture,gesture,next,swapped});
    }
    renderer.destroy();return out;
  });
  assert.deepEqual(errors,[]);
  const diff=(a,b)=>Math.atan2(Math.sin(a.theta-b.theta),Math.cos(a.theta-b.theta));
  for(const r of results){
    const {start,burst,limit,reverse,far,closer,fit,beforeGesture,gesture,next,swapped}=r;
    const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,JSON.stringify(r));
    close(diff(burst,start),Math.PI/2);close(burst.radius,start.radius/1.44);
    close(reverse.radius,limit.radius*1.2);
    close(closer.radius,far.radius/1.2);
    close(diff(fit,start),0);close(fit.radius,start.radius);
    close(diff(beforeGesture,fit),-Math.PI/8);
    assert.ok(Math.abs(diff(gesture,beforeGesture))>.01,JSON.stringify(r));
    close(diff(next,gesture),0);close(next.radius,gesture.radius/1.2);
    close(diff(swapped,next),Math.PI/8);close(swapped.radius,next.radius/1.2);
  }
});
