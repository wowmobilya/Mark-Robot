const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
function variant(animated){
  const original=fs.readFileSync(path.join(root,'mark-designer/web/examples/linen-sofa.glb'));
  const jsonLength=original.readUInt32LE(12),gltf=JSON.parse(original.toString('utf8',20,20+jsonLength));
  const payload=original.subarray(28+jsonLength),tail=Buffer.alloc(animated?32:0);
  if(animated){
    const view=gltf.bufferViews.length;gltf.bufferViews.push({buffer:0,byteOffset:payload.length,byteLength:32});
    tail.writeFloatLE(1,4);
    const times=gltf.accessors.length;
    gltf.accessors.push({bufferView:view,componentType:5126,count:2,type:'SCALAR',min:[0],max:[1]},
      {bufferView:view,byteOffset:8,componentType:5126,count:2,type:'VEC3',min:[0,0,0],max:[0,0,0]});
    gltf.animations=[{name:'Original motion',samplers:[{input:times,output:times+1}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}];
  }else gltf.scenes[gltf.scene||0].nodes=gltf.scenes[gltf.scene||0].nodes.slice(0,1);
  gltf.buffers[0].byteLength=payload.length+tail.length;
  const json=Buffer.from(JSON.stringify(gltf)),pad=Buffer.alloc((4-json.length%4)%4,0x20),header=Buffer.from(original.subarray(0,20)),bin=Buffer.alloc(8);
  header.writeUInt32LE(28+json.length+pad.length+payload.length+tail.length,8);header.writeUInt32LE(json.length+pad.length,12);
  bin.writeUInt32LE(payload.length+tail.length,0);bin.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,json,pad,bin,payload,tail]);
}
test('adjustable separation draws real parts, retains assembled exports and lets touch gestures manipulate the model',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.route('https://mark.test/**',route=>{
    const file=path.resolve(root,'.'+new URL(route.request().url()).pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.mjs':'text/javascript','.webp':'image/webp'};
    return route.fulfill({path:file,contentType:mime[path.extname(file)]});
  });
  const base='https://mark.test/mark-designer/web/model-preview.html';
  await page.goto(base+'?example=arc01&lang=en');
  const panel=page.locator('#explode-view'),slider=page.locator('#explode-range'),viewer=page.locator('#stage model-viewer:not([inert])');
  await panel.waitFor({timeout:35000});
  const partCount=await panel.locator('small').textContent();assert.match(partCount,/19/);
  const pane=page.locator('#studio-tool-pane');
  const shelf=async()=>({model:await viewer.boundingBox(),tools:await pane.boundingBox(),scroll:await pane.evaluate(el=>el.scrollTop)});
  const top=await shelf();assert.ok(top.model.height>180&&top.model.y+top.model.height<=top.tools.y);
  await pane.evaluate(el=>el.scrollTop=el.scrollHeight);
  const bottom=await shelf();assert.ok(bottom.scroll>100);assert.deepEqual(bottom.model,top.model);
  await page.locator('#display-tools summary').click();assert.ok(await page.locator('#light').isHidden());
  await page.locator('#display-tools summary').click();await page.selectOption('#light','day');assert.deepEqual((await shelf()).model,top.model);
  await page.setViewportSize({width:1024,height:768});const tablet=await shelf();
  assert.ok(tablet.model.width>tablet.tools.width&&tablet.model.height>450&&Math.abs(tablet.model.y-tablet.tools.y)<4);
  await page.setViewportSize({width:390,height:844});
  async function capture(){
    return viewer.evaluate(async view=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const blob=await view.toBlob({mimeType:'image/png'});
      const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
      const file=await view.exportScene({binary:true,onlyVisible:true}),buf=await file.arrayBuffer();
      const length=new DataView(buf).getUint32(12,true);
      const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,length)));
      return {hash:[...bytes],nodes:gltf.nodes.map(({name,mesh,translation,rotation,scale,matrix})=>({name,mesh,translation,rotation,scale,matrix}))};
    });
  }
  await panel.locator('summary').click();
  const snapshot=await capture();
  await slider.fill('40');const half=await capture();await slider.fill('100');const full=await capture();
  assert.notDeepEqual(half.hash,snapshot.hash);assert.notDeepEqual(full.hash,half.hash);
  assert.deepEqual(full.nodes,snapshot.nodes);assert.deepEqual(half.nodes,snapshot.nodes);
  await slider.fill('0');assert.deepEqual((await capture()).hash,snapshot.hash);
  if(engine===chromium){
    await viewer.scrollIntoViewIfNeeded();const box=await viewer.boundingBox(),x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
    const cdp=await page.context().newCDPSession(page),state=()=>viewer.evaluate(el=>[el.getCameraOrbit().theta,el.getCameraOrbit().radius,window.scrollY]);
    const initial=await state();
    async function send(type,touchPoints){await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});}
    await send('touchStart',[{x,y,id:1}]);for(let n=1;n<=5;n++)await send('touchMove',[{x:x-10*n,y:y-8*n,id:1}]);await send('touchEnd',[]);
    await page.waitForFunction(theta=>Math.abs(document.querySelector('#stage model-viewer').getCameraOrbit().theta-theta)>.02,initial[0]);
    const rotated=await state();assert.equal(rotated[2],initial[2]);
    await send('touchStart',[{x:x-24,y,id:1},{x:x+24,y,id:2}]);
    for(let n=1;n<=5;n++)await send('touchMove',[{x:x-24-8*n,y,id:1},{x:x+24+8*n,y,id:2}]);await send('touchEnd',[]);
    await page.waitForFunction(radius=>Math.abs(document.querySelector('#stage model-viewer').getCameraOrbit().radius-radius)>.02,rotated[1]);
    assert.equal((await state())[2],rotated[2]);await cdp.detach();
  }
  await slider.fill('80');
  await page.locator('#scene-options > summary').click();await page.selectOption('#showroom','gallery');
  await page.locator('#showroom-stage model-viewer').waitFor({timeout:35000});await panel.waitFor({state:'hidden'});assert.equal(await slider.inputValue(),'0');
  await page.locator('#showroom-close').click();await panel.waitFor();
  await page.goto(base+'?example=linen');await panel.waitFor({timeout:35000});assert.ok(await panel.locator('small').textContent());
  for(const animated of [false,true]){
    const name=animated?'animated.glb':'single-part.glb';
    await page.locator('#file').setInputFiles({name,mimeType:'model/gltf-binary',buffer:variant(animated)});
    await page.waitForFunction(expected=>document.querySelector('#filename').textContent===expected,name);
    assert.equal(await panel.isHidden(),true,name);
  }
  await page.goto(base+'?example=linen&guest=1');await page.locator('#tools:visible').waitFor();assert.equal(await panel.isHidden(),true);
});
