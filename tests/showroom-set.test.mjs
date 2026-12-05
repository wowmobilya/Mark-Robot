import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {furnishRoom} from '../mark-designer/web/showroom-geometry.mjs';
import {matchingFamily} from '../mark-designer/web/showroom-set.mjs';

const read=bytes=>JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
const ranges=(doc,root)=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const visit=(i,ancestors)=>{
    const n=doc.nodes[i],chain=[n,...ancestors];
    for(const child of n.children||[])visit(child,chain);
    for(const p of doc.meshes[n.mesh]?.primitives||[]){
      const a=doc.accessors[p.attributes.POSITION];
      for(const x of [a.min[0],a.max[0]])for(const y of [a.min[1],a.max[1]])for(const z of [a.min[2],a.max[2]]){
        let px=x,py=y,pz=z;
        for(const item of chain){
          const s=item.scale||[1,1,1],rot=item.rotation||[0,0,0,1],off=item.translation||[0,0,0];
          const theta=2*Math.atan2(rot[1],rot[3]),xx=s[0]*px,zz=s[2]*pz;
          px=xx*Math.cos(theta)+zz*Math.sin(theta)+off[0];pz=zz*Math.cos(theta)-xx*Math.sin(theta)+off[2];py=py*s[1]+off[1];
        }
        [px,py,pz].forEach((v,k)=>{min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);});
      }
    }
  };
  for(const i of root)visit(i,[]);
  return {min,max};
};
for(const [family,file] of [
  ['linen','mark-designer/web/examples/linen-sofa.glb'],
  ['arc','workshop-models/MUATAZ-ARC-01/preview/muataz-arc-01.glb'],
  ['arc','workshop-models/MUATAZ-ARC-01/production/preview/muataz-arc-01-w2600.glb']
])test('matching seating stays separate, preserves source parts and sizes the room for '+file,async()=>{
  const bytes=fs.readFileSync(new URL('../'+file,import.meta.url)),input=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),doc=read(bytes);
  assert.equal(matchingFamily(doc),family);
  const original=ranges(doc,doc.scenes[0].nodes);
  const bounds={},center={};
  ['x','y','z'].forEach((key,k)=>{bounds[key]=original.max[k]-original.min[k];center[key]=(original.max[k]+original.min[k])/2;});
  for(const selection of ['','chair','triple','both']){
    const layout={selection},result=read(Buffer.from(await furnishRoom(input,'studio',bounds,center,{floor:{}},layout).arrayBuffer()));
    assert.deepEqual(result.nodes.slice(0,doc.nodes.length),doc.nodes);
    assert.deepEqual(result.meshes.slice(0,doc.meshes.length),doc.meshes);
    const extras=result.scenes[0].nodes.filter(i=>result.nodes[i].name.startsWith('Matching '));
    assert.equal(extras.length,selection==='both'?2:selection?1:0);
    for(const index of extras){
      const n=result.nodes[index],isChair=n.name==='Matching armchair',sub=[];
      function walk(id){const node=result.nodes[id];sub.push(node);for(const child of node.children||[])walk(child);}
      walk(index);
      assert.equal(sub.filter(k=>k.mesh!=null&&(family==='arc'?['U02','U03'].includes(k.name):/^Loose seat cushion(?:\.001)?$/.test(k.name))).length,isChair?1:3);
      const space=ranges(result,[index]);
      const separation=isChair?space.min[0]-original.max[0]:original.min[0]-space.max[0];
      assert.ok(separation>=.649,JSON.stringify({separation,file,selection}));
      assert.ok(Math.abs(space.min[1]-original.min[1])<.001);
      assert.ok(Math.abs(space.max[1]-original.max[1])<.001);
      assert.ok(space.min[2]>=layout.frame.center.z-layout.frame.bounds.z/2-.001);
      assert.ok(space.max[2]<=layout.frame.center.z+layout.frame.bounds.z/2+.001);
      const arms=family==='arc'?sub.filter(v=>v.name==='U01'):sub.filter(v=>/^Curved arm(?:\.001)?$/.test(v.name));
      assert.equal(arms.length,family==='arc'?1:2);
      if(family==='linen')for(const arm of arms)assert.equal(arm.mesh,doc.nodes.find(n=>n.name===arm.name).mesh);
    }
  }
});
test('unrelated imports and incomplete construction stages do not receive companions',()=>{
  for(const file of ['flutter/smart_studio/assets/console.glb','workshop-models/MUATAZ-ARC-01/preview/muataz-arc-01-project.glb'])
    assert.equal(matchingFamily(read(fs.readFileSync(new URL('../'+file,import.meta.url)))), '');
});
