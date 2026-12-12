import test from 'node:test';
import assert from 'node:assert/strict';
import {configureVideoCamera,watchVideoRender} from '../modules/cad/bedroom-video.mjs';

function fixture(){
  const pending=new Map(),controller=new AbortController();
  let now=0;
  const watchdog=watchVideoRender(controller,{
    setTimeout(fn,ms){const id=Symbol();pending.set(id,{fn,at:now+ms});return id;},
    clearTimeout(id){pending.delete(id);}
  });
  return {...watchdog,controller,pending,advance(ms){
    now+=ms;for(const {fn,at} of pending.values())if(at<=now)fn();
  }};
}

test('slow 4K capture continues past three minutes while frames advance and cleans up on success',()=>{
  const w=fixture();
  w.advance(150000);w.progress(1);
  for(let i=2;i<=96;i++){w.advance(3000);w.progress(i);}
  assert.equal(w.controller.signal.aborted,false);
  assert.equal(w.pending.size,2);
  w.dispose();w.advance(1000000);w.progress(97);
  assert.equal(w.pending.size,0);
  assert.equal(w.controller.signal.aborted,false);
});

test('idle or stalled renders stop even if the same frame is reported repeatedly',()=>{
  const scene=fixture();scene.advance(180000);
  const render=fixture();render.progress(2);render.advance(89000);
  render.progress(2);render.progress(1);render.advance(1000);
  for(const w of [scene,render]){
    assert.equal(w.controller.signal.reason.message,'VIDEO_TIMEOUT');
    assert.equal(w.pending.size,0);
  }
});

test('a long export has a hard limit and manual cancellation always wins',()=>{
  const w=fixture();
  for(let i=1;i<10;i++){w.advance(60000);w.progress(i);}
  assert.equal(w.controller.signal.aborted,false);
  w.advance(60000);assert.equal(w.controller.signal.reason.message,'VIDEO_TIMEOUT');
  const cancelled=fixture();cancelled.controller.abort();cancelled.progress(1);
  assert.equal(cancelled.pending.size,0);
  assert.equal(cancelled.controller.signal.reason.name,'AbortError');
});

// Check the lens independently by projecting the envelope on every frame.
function roomFixture(corner=false){
  const main={minX:-.9,maxX:.9,minZ:-.94,maxZ:.29};
  const wing={minX:-.9,maxX:.2,minZ:-1.3,maxZ:.25};
  const suite={minX:-4,maxX:4,minZ:-4,maxZ:.3};
  const runs=corner?[main,wing]:[main];
  const bounds={cabinet:{...main,minZ:-.29,height:2.2},radius:4.45,corner,height:2.9,
    returnSide:'right',obstacles:[...runs,suite]};
  const model={getCameraOrbit:()=>({radius:.65,theta:.7,phi:.85}),getIdealAspect:()=>2.2,
    jumpCameraToGoal(){this.jumped=true;}};
  return {model,bounds,runs,parts:corner?[{wardrobeRun:'return'}]:[]};
}

test('video presets frame open leaves, both runs and handles throughout the sweep without fitting the room',()=>{
  for(const corner of [true,false])for(const angle of ['front','three'])for(const orbit of [true,false]){
    const scene=roomFixture(corner),{model,bounds,runs}=scene;
    const setup={...scene,angle,orbit};
    const {theta,phi,radius}=configureVideoCamera(model,{...setup,width:800,height:450});
    const preview=[model.cameraTarget,model.fieldOfView,model.cameraOrbit];
    configureVideoCamera(model,{...setup,width:3840,height:2160});
    assert.deepEqual([model.cameraTarget,model.fieldOfView,model.cameraOrbit],preview);
    const fov=parseFloat(model.fieldOfView),aspect=16/9;
    const tangent=Math.tan(fov*Math.PI/360)*Math.max(1,model.getIdealAspect()/aspect);
    const [cx,cy,cz]=model.cameraTarget.split(' ').map(parseFloat);
    let largest=0;
    for(let i=0;i<192;i++){
      const yaw=theta+(orbit?i*.16/192:0);
      const sn=Math.sin(yaw),cs=Math.cos(yaw),high=Math.cos(phi),flat=Math.sin(phi);
      const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
      for(const r of runs)for(const x of [r.minX,r.maxX])for(const y of [0,bounds.cabinet.height])for(const z of [r.minZ,r.maxZ]){
        const offset=[x-cx,y-cy,z-cz];
        const depth=radius-dot(offset,[flat*sn,high,flat*cs]);
        assert.ok(depth>0);
        const u=dot(offset,[cs,0,-sn])/(depth*tangent*aspect);
        const v=dot(offset,[-sn*high,flat,-cs*high])/(depth*tangent);
        largest=Math.max(largest,Math.abs(u),Math.abs(v));
      }
    }
    assert.ok(largest>.86&&largest<.91,'cabinet coverage '+largest);
  }
});

test('the manual video angle retains the chosen close-up and target',()=>{
  const s=roomFixture(),current={theta:1.23,phi:1.4,radius:.68,fov:24,target:[.11,.6,-.3]};
  const camera=configureVideoCamera(s.model,{...s,angle:'current',current,width:3840,height:2160});
  assert.deepEqual(camera,{theta:1.23,phi:1.4,radius:.68});
  assert.equal(s.model.cameraTarget,'0.11m 0.6m -0.3m');
  assert.ok(s.model.jumped);
});
