'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');

test('animated palm tracks the actual rotating metal pull for straight and corner leaves',async t=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:640,height:510},reducedMotion:'no-preference'}),repo=path.resolve(__dirname,'..');
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#ebe9e6"><div id="stage" style="position:relative;width:640px;height:510px"></div><script src="/cad-core.js"></script>'});
    const file=path.resolve(repo,name);
    if(!file.startsWith(repo+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  await page.evaluate(async()=>{
    const {mountRealisticWardrobe}=await import('/modules/cad/bedroom-realistic.mjs');
    const {defaultWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
    const {buildConfiguredWardrobe,defaultReturnWing}=await import('/modules/cad/bedroom-corner.mjs');
    const {personDoorClip,personDoorFraction,personDoorDuration}=await import('/modules/cad/bedroom-person-action.mjs');
    const renderer=mountRealisticWardrobe(stage,WFCadCore);
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    window.actionProbe=async(corner,side,leaf,singleRight)=>{
      const spec={...defaultWardrobe(),width:1080,height:2120,depth:610,interiorFinish:'matte-ivory',exteriorFinish:'matte-greige',
        bays:[{doors:2,drawers:0,rail:true,shelves:1}],...(corner?{returnWing:defaultReturnWing()}:{})};
      if(singleRight){spec.width=590;spec.bays[0].doors=1;spec.bays[0].hingeSide='right';}
      await renderer.setRoom(true);
      await renderer.setPerson({enabled:true,playing:false,side,height:1750});
      await renderer.update(buildConfiguredWardrobe(spec));
      const viewer=stage.querySelector('model-viewer[data-state=ready]');
      const bytes=await (await fetch(viewer.src)).arrayBuffer(),size=new DataView(bytes).getUint32(12,true);
      const model=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)));
      const action=model.animations.find(a=>a.name===personDoorClip(leaf));
      if(!action)throw Error('Missing requested action '+leaf+': '+viewer.availableAnimations.join(', '));
      const scene=viewer[Object.getOwnPropertySymbols(viewer).find(k=>k.description==='scene')];
      const hinge=scene.getObjectByName(leaf+'-hinge'),hand=scene.getObjectByName(action.extras.hand);
      const vec=(x=0,y=0,z=0)=>hand.position.clone().set(x,y,z);
      let pull;
      hinge.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position.count===320)pull=o;});
      if(!pull)throw Error('No real pull mesh');
      const gripCentre=vec(),verts=pull.geometry.attributes.position;
      for(let i=144;i<176;i++)gripCentre.add(vec().fromBufferAttribute(verts,i).multiplyScalar(1/32));
      const gripHand=vec(...action.extras.gripFromWrist),skin=[];
      scene.updateMatrixWorld(true);
      scene.traverse(o=>{
        if(!o.isSkinnedMesh)return;
        const bone=o.skeleton.bones.indexOf(hand);if(bone<0)return;
        const indices=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight;
        for(let i=0;i<indices.count;i++)if([0,1,2,3].some(c=>indices.getComponent(i,c)===bone&&weights.getComponent(i,c)>.65)){
          skin.push({mesh:o,index:i});
        }
      });
      function skinPoint({mesh,index}){
        const point=vec().fromBufferAttribute(mesh.geometry.attributes.position,index);
        mesh.applyBoneTransform(index,point);return mesh.localToWorld(point);
      }
      const all=[],actual=[],surfaces=[];
      async function pose(t){
        viewer.appendAnimation(action.name,{time:t,timeScale:0,weight:1});
        viewer.appendAnimation('mark-leaf-'+leaf,{time:personDoorFraction(t),timeScale:0,weight:1});
        await frame();await frame();await frame();scene.updateMatrixWorld(true);
      }
      for(const f of [0,.117,.32,.5,.676,.843,1]){
        const t=action.extras.contactStart+(action.extras.contactEnd-action.extras.contactStart)*f;
        await pose(t);
        const handle=pull.localToWorld(gripCentre.clone()),marker=hand.localToWorld(gripHand.clone());
        all.push(handle.distanceTo(marker)*1000);
        const vertices=skin.map(skinPoint);
        actual.push(Math.min(...vertices.map(p=>handle.distanceTo(p)))*1000);
        // Middle straight section of the real metal pull is a vertical 6-mm radius tube.
        // Measure physical hand vertices against its outside surface, independently of the marker.
        surfaces.push(Math.min(...vertices.filter(p=>Math.abs(p.y-handle.y)<.06)
          .map(p=>Math.abs(Math.hypot(p.x-handle.x,p.z-handle.z)-.006)))*1000);
      }
      const hasLegs=action.channels.some(({target})=>model.nodes[target.node].name==='thigh_R');
      const before=hand.quaternion.clone();
      await pose(personDoorDuration-.00001);
      const endAngle=2*Math.acos(Math.min(1,Math.abs(hand.quaternion.w)));
      const personNode=action.channels.find(c=>c.target.path==='translation').target.node;
      await pose((action.extras.contactStart+action.extras.contactEnd)/2);
      viewer.cameraOrbit='229deg 82deg 3.85m';viewer.cameraTarget='0m .98m -.34m';viewer.jumpCameraToGoal();await frame();await frame();
      return {leaf,side,markerMm:all,skinMm:actual,surfaceMm:surfaces,handVertices:skin.length,hasLegs,endAngle,
        moving:before.angleTo(hand.quaternion),root:model.nodes[personNode].name};
    };
  });
  for(const entry of [[false,'left','bay-1-door-1'],[false,'right','bay-1-door-2'],[true,'left','wing-bay-1-door-1'],[false,'right','bay-1-door-1',true]]){
    const [corner,side]=entry,r=await page.evaluate(args=>actionProbe(...args),entry);
    t.diagnostic(JSON.stringify(r));
    assert.ok(r.handVertices>20);assert.ok(r.markerMm.every(e=>e<4),'palm marker must track the grip centre within four mm: '+r.markerMm);
    assert.ok(r.skinMm.every(e=>e<30),'actual skinned hand surface is next to the physical pull: '+r.skinMm);
    assert.ok(r.surfaceMm.every(e=>e<2),'hand surface should contact the pull within two mm: '+r.surfaceMm);
    assert.ok(r.hasLegs);assert.ok(r.endAngle<.001);assert.equal(r.root,'Mark scale person');
    if(!corner&&side==='left'&&process.env.MARK_PERSON_ACTION_PROOF)await page.locator('#stage').screenshot({path:process.env.MARK_PERSON_ACTION_PROOF});
  }
  assert.deepEqual(errors,[]);
});
