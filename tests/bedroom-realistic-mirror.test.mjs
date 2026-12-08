import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {defaultWardrobe,buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';

test('silvered door has a reflecting front, angled bevel, tinted edge and matte rear on the original hinge',()=>{
  const s={...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:'matte-greige'};
  const parts=buildWardrobe(s).map(p=>p.id==='bay-1-door-1'?{...p,finish:'mirror',fabrication:false}:p);
  const before=JSON.stringify(parts),bytes=makeRealisticWardrobeGlb(parts,core,new Map(),true);
  const n=new DataView(bytes.buffer).getUint32(12,true),g=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n))),bin=bytes.subarray(28+n);
  const vecs=id=>{const a=g.accessors[id],v=g.bufferViews[a.bufferView];return new Float32Array(bin.buffer,bin.byteOffset+v.byteOffset,a.count*3);};
  const mesh=g.meshes[parts.findIndex(p=>p.id==='bay-1-door-1')],byName=name=>mesh.primitives.find(p=>g.materials[p.material].name===name);
  const front=byName('mirror'),rear=byName('Mirror backing'),edge=byName('Polished glass edge');
  assert.ok(front&&rear&&edge);
  const metal=g.materials[front.material].pbrMetallicRoughness;
  assert.equal(metal.metallicFactor,.98);assert.equal(metal.roughnessFactor,.08);
  assert.equal(g.materials[front.material].emissiveFactor,undefined);
  assert.ok(g.materials[rear.material].pbrMetallicRoughness.roughnessFactor>.6);
  const normals=vecs(front.attributes.NORMAL);
  assert.equal(normals.length,5*4*3);
  const frontN=normals.slice(0,3);
  for(let i=12;i<normals.length;i+=12){
    const alignment=frontN.reduce((sum,v,j)=>sum+v*normals[i+j],0);
    assert.ok(Math.abs(alignment-Math.SQRT1_2)<.001);
  }
  assert.equal(g.accessors[edge.indices].count,24);
  const depth=primitive=>{const p=vecs(primitive.attributes.POSITION),values=[];for(let i=0;i<p.length;i+=3)values.push(frontN.reduce((a,b,j)=>a+b*p[i+j],0));return [Math.min(...values),Math.max(...values)];};
  const mirrorDepth=depth(front),carrier=depth(rear);
  assert.ok(Math.abs(mirrorDepth[1]-carrier[1]-.004)<.00001);
  assert.ok(Math.abs(mirrorDepth[1]-carrier[0]-.018)<.00001);
  const hinge=g.animations.find(c=>c.name==='mark-hinge-1'),node=g.nodes[hinge.channels[0].target.node];
  assert.ok(g.meshes[g.nodes[node.children[0]].mesh]===mesh);
  assert.ok(mesh.primitives.some(p=>p.extras?.accessory==='display-pull'));
  assert.equal(JSON.stringify(parts),before);
});
