'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');

test('the scale person moves only the face and head, freezes without moving the hands or body, and shares the wardrobe scene',async t=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:650,height:540},reducedMotion:'reduce'});
  const root=path.resolve(__dirname,'..'),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#eeebe5"><div id="stage" style="position:relative;width:640px;height:520px"></div><script src="cad-core.js"></script>'});
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  const result=await page.evaluate(async()=>{
    const {mountRealisticWardrobe}=await import('/modules/cad/bedroom-realistic.mjs');
    const {defaultWardrobe,buildWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
    const {inspectBay}=await import('/modules/cad/bedroom-models.mjs');
    const spec={...defaultWardrobe(),width:750,height:1500,depth:600,interiorFinish:'matte-ivory',exteriorFinish:'matte-greige',
      bays:[{shelves:0,drawers:0,doors:1,rail:false}]};
    const parts=buildWardrobe(spec),renderer=mountRealisticWardrobe(stage,WFCadCore);
    const options={enabled:true,playing:false,side:'left',height:1750};
    await renderer.setPerson(options);await renderer.update(parts);
    const viewer=stage.querySelector('model-viewer[data-state=ready]'),frame=()=>new Promise(r=>requestAnimationFrame(r));
    const settle=async()=>{await frame();await frame();await frame();};
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const clip='mark-person-face';
    const bytes=await (await fetch(viewer.src)).arrayBuffer(),jsonSize=new DataView(bytes).getUint32(12,true);
    const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,jsonSize)));
    const animation=gltf.animations.find(a=>a.name===clip);
    if(!animation)throw Error('Facial animation missing from the production GLB');
    const targets=animation.channels.map(({target,sampler})=>({
      name:gltf.nodes[target.node].name,path:target.path,keys:gltf.accessors[animation.samplers[sampler].input].count}));
    const descendants=new Set();
    function collect(node){
      if(descendants.has(node))return;descendants.add(node);
      for(const child of gltf.nodes[node].children||[])collect(child);
    }
    for(const channel of animation.channels)collect(channel.target.node);
    const affectedNodes=[...descendants].map(i=>gltf.nodes[i].name);
    const duration=Math.max(...animation.samplers.map(s=>gltf.accessors[s.input].max[0]));
    async function front(v){
      v.cameraOrbit='180deg 90deg auto';v.cameraTarget='auto auto auto';v.jumpCameraToGoal();await settle();
    }
    async function humanRegion(v){
      const binary=await (await fetch(v.src)).arrayBuffer(),length=new DataView(binary).getUint32(12,true);
      const scene=JSON.parse(new TextDecoder().decode(new Uint8Array(binary,20,length)));
      const person=scene.nodes.find(n=>n.name==='Mark scale person');
      const actorMaterials=new Set();
      function collectMaterials(node){
        if(node.mesh!==undefined)for(const primitive of scene.meshes[node.mesh].primitives)actorMaterials.add(primitive.material);
        for(const index of node.children||[])collectMaterials(scene.nodes[index]);
      }
      collectMaterials(person);
      const materials=new Set([...actorMaterials].map(index=>v.model.materials[index]));
      const target=v.getCameraTarget(),orbit=v.getCameraOrbit();
      const f=260/Math.tan(v.getFieldOfView()*Math.PI/360);
      const distance=orbit.radius+person.translation[2]-target.z;
      const centreX=320-(person.translation[0]-target.x)*f/distance,points=[];
      for(const h of [.22,.48,.78,1.04,1.22,1.56,1.64,1.69])for(const offset of [-.16,-.08,-.035,0,.035,.08,.16]){
        const x=Math.round(centreX+offset*f/distance),y=Math.round(260-(h-target.y)*f/distance);
        if(!materials.has(v.materialFromPoint(x,y)))continue;
        const pos=v.positionAndNormalFromPoint(x,y)?.position;if(pos)points.push({x,y,pos});
      }
      if(points.length<10)throw Error('Scale person is not visibly present');
      const body=points.filter(p=>p.pos.y<1.3&&p.pos.y>.1),head=points.filter(p=>p.pos.y>1.53);
      if(!body.length||!head.length)throw Error('Feet, torso and facial regions must be in the same camera frame');
      return {
        meanX:points.reduce((s,p)=>s+p.pos.x,0)/points.length,count:points.length,
        headX:head.reduce((s,p)=>s+p.pos.x,0)/head.length,headZ:head.reduce((s,p)=>s+p.pos.z,0)/head.length,
        bodyRect:[Math.max(0,Math.floor(centreX-.42*f/distance)),Math.min(...body.map(p=>p.y)),
          Math.min(640,Math.ceil(centreX+.42*f/distance)),Math.max(...body.map(p=>p.y))+6]
      };
    }
    async function pixels(v,rect){
      const bitmap=await createImageBitmap(await v.toBlob()),ctx=new OffscreenCanvas(640,520).getContext('2d');
      ctx.drawImage(bitmap,0,0,640,520);bitmap.close();
      const [x,y,right,bottom]=rect||[0,0,640,520];return ctx.getImageData(x,y,right-x,bottom-y).data;
    }
    function changed(a,b){
      let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])+Math.abs(a[i+3]-b[i+3])>24)n++;
      return n;
    }
    async function sampleAt(time,rect){
      viewer.appendAnimation(clip,{time,timeScale:0,weight:1});
      await settle();return pixels(viewer,rect);
    }
    await front(viewer);
    const left=await humanRegion(viewer),src=viewer.src;
    const body=await sampleAt(0,left.bodyRect);
    const bodyPixels=changed(body,await sampleAt(duration*.46,left.bodyRect));
    viewer.minCameraOrbit='auto 5deg 0.3m';
    viewer.cameraOrbit='180deg 88deg 1.16m';viewer.cameraTarget=left.headX+'m 1.54m '+left.headZ+'m';
    viewer.fieldOfView='27deg';viewer.jumpCameraToGoal();await settle();
    const neutral=await sampleAt(0);let facePixels=0;
    for(const fraction of [.22,.46,.68,.81]){
      facePixels=Math.max(facePixels,changed(neutral,await sampleAt(duration*fraction)));
    }
    await renderer.setPerson({...options,playing:true});await wait(240);
    const running=await pixels(viewer);await wait(360);
    const playbackPixels=changed(running,await pixels(viewer));
    await renderer.update(inspectBay(parts,0,{doors:true}));await wait(180);
    const together=!viewer.paused&&viewer.dataset.doorMotion==='idle'&&viewer.dataset.personPlaying==='true';
    await renderer.setPerson(options);await wait(110);
    const stopped=await pixels(viewer);await wait(200);
    const frozenPixels=changed(stopped,await pixels(viewer));
    const same=stage.querySelector('model-viewer[data-state=ready]')===viewer&&src===viewer.src;
    window.finishPersonReview=async()=>{
      await renderer.setPerson({...options,side:'right'});const other=stage.querySelector('model-viewer[data-state=ready]');
      other.minCameraOrbit='auto 5deg 24%';other.fieldOfView='30deg';await front(other);const right=await humanRegion(other);
      await renderer.setPerson({...options,enabled:false});
      const hidden=stage.querySelector('model-viewer[data-state=ready]');
      const absent=hidden.dataset.person==='off'&&!hidden.availableAnimations.includes(clip);
      renderer.destroy();return {right,absent};
    };
    return {targets,affectedNodes,duration,bodyPixels,facePixels,playbackPixels,frozenPixels,same,together,left};
  });
  if(process.env.MARK_PERSON_PORTRAIT)await page.locator('#stage').screenshot({path:process.env.MARK_PERSON_PORTRAIT});
  const end=await page.evaluate(()=>finishPersonReview());
  assert.ok(result.targets.length>0);assert.ok(result.targets.every(t=>/head|eye|jaw|brow|lip|mouth|blink/i.test(t.name)&&t.keys>1),JSON.stringify(result.targets));
  assert.ok(result.targets.every(t=>['rotation','weights'].includes(t.path)),JSON.stringify(result.targets));
  assert.ok(result.affectedNodes.every(n=>!/arm|hand|finger|spine|foot|thigh|leg|hip|pelvis|chest|shoulder|neck/i.test(n)),JSON.stringify(result.affectedNodes));
  assert.ok(result.bodyPixels<=5,JSON.stringify(result));
  assert.ok(result.facePixels>40,JSON.stringify(result));
  assert.ok(result.playbackPixels>5,JSON.stringify(result));assert.ok(result.frozenPixels<=5,JSON.stringify(result));
  assert.ok(result.same&&result.together&&end.absent,JSON.stringify(result));
  assert.ok(result.left.meanX>.375&&end.right.meanX<-.375,JSON.stringify({left:result.left,right:end.right}));assert.deepEqual(errors,[]);
  t.diagnostic(JSON.stringify(result));
});
