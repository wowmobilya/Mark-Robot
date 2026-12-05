import test from 'node:test';
import assert from 'node:assert/strict';
import {measureBoreFit} from '../cad-sofa-joint-fit.mjs';
import {buildMaterialMesh} from '../cad-glb.mjs';
import {makeCadAssemblyGlb} from '../cad-assembly-glb.mjs';
import core from '../cad-core.js';

const part=(id,origin,rotation=[0,0,0])=>({id,x:0,y:0,thickness:20,pose:{origin,rotation}});
const hole=(face,x=20,y=30,diameter=8)=>({face,x,y,diameter});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('mating check resolves signed gap, off-axis error, diameter and opposed normals in the assembled frame',()=>{
  const a=part('a',[35,-18,42],[0,90,90]),p=hole('top');
  const b=part('b',[35,2,42],[0,90,90]),q=hole('bottom');
  const good=measureBoreFit(a,p,b,q);assert.equal(good.status,'aligned');
  approx(good.gap,0);approx(good.offset,0);approx(good.angle,0);assert.deepEqual(good.a.local,[20,30,20]);
  assert.equal(measureBoreFit(a,p,b,hole('top')).status,'angle');
  const shifted=measureBoreFit(a,p,part('b',[34,2,42],[0,90,90]),q);
  assert.equal(shifted.status,'offset');approx(shifted.offset,1);
  for(const delta of [-2,2]){
    const result=measureBoreFit(a,p,part('b',[35,2+delta,42],[0,90,90]),q);
    assert.equal(result.status,'gap');approx(result.gap,delta);
  }
  assert.equal(measureBoreFit(a,p,b,hole('bottom',20,30,12)).status,'diameter');
  assert.equal(measureBoreFit(a,p,b,hole('bottom',20.3,30)).status,'aligned');
  assert.equal(measureBoreFit(a,p,b,hole('bottom',20.3,30),{tolerance:.1}).status,'offset');
  assert.throws(()=>measureBoreFit(a,p,a,p));
});

test('GLB caps have open bore apertures and inner walls at their native centres and diameter',async()=>{
  const holes=[{x:20,y:30,diameter:8,kind:'dowel'},{x:76,y:42,diameter:12,kind:'bolt'}];
  const outline=[[0,0],[100,0],[100,65],[65,65],[65,90],[0,90]];
  const colors={top:'#765438',bottom:'#d2aa91','side:0':'#573124'};
  const {gltf,chunks}=buildMaterialMesh(outline,18,'oak',null,[],colors,[],undefined,holes);
  const pos=gltf.meshes[0].primitives[0].attributes.POSITION;
  function read(id){
    const a=gltf.accessors[id],bytes=chunks[a.bufferView].bytes;
    return a.componentType===5126?new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4):new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
  }
  const positions=read(pos),triangles=gltf.meshes[0].primitives.flatMap(p=>Array.from(read(p.indices)));
  function xyz(i){return [positions[3*i]*1000,-positions[3*i+2]*1000,positions[3*i+1]*1000];}
  const area2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  let topArea=0,sideCounts=[0,0];
  for(let i=0;i<triangles.length;i+=3){
    const [a,b,c]=triangles.slice(i,i+3).map(xyz);
    if([a,b,c].every(p=>Math.abs(p[2]-18)<1e-5)){
      topArea+=Math.abs(area2(a,b,c))/2;
      for(const h of holes){
        const center=[h.x,h.y],s=[area2(a,b,center),area2(b,c,center),area2(c,a,center)];
        assert.ok(!s.every(x=>x>=0)&&!s.every(x=>x<=0),'Bore centre is capped');
      }
    }else if(Math.min(a[2],b[2],c[2])<1&&Math.max(a[2],b[2],c[2])>17){
      holes.forEach((h,n)=>{if([a,b,c].every(p=>Math.abs(Math.hypot(p[0]-h.x,p[1]-h.y)-h.diameter/2)<.001))sideCounts[n]++;});
    }
  }
  const aperture=holes.reduce((sum,h)=>sum+24*(h.diameter/2)**2*Math.sin(2*Math.PI/48),0);
  assert.ok(Math.abs(topArea-(100*65+65*25-aperture))<.01);assert.deepEqual(sideCounts,[96,96]);
  const board={...core.validatePart({id:'bored',name:'Board',material:'Oak',type:'panel',width:100,height:90,x:0,y:0,thickness:18,quantity:1}),holes};
  const bytes=makeCadAssemblyGlb([board],core);
  const d=new DataView(bytes.buffer),doc=JSON.parse(new TextDecoder().decode(bytes.slice(20,20+d.getUint32(12,true))));
  assert.ok(doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION].count>500);
});
