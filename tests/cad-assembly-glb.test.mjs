import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {makeCadAssemblyGlb} from '../cad-assembly-glb.mjs';
import {buildMaterialMesh} from '../cad-glb.mjs';
import {buildCurvedSuite,curvedSuiteDefaults,recommendCurvedRoomFit} from '../cad-curved-suite.mjs';
import {partPose,rigidTransform} from '../cad-face-sketch.mjs';

test('room GLB places concave, painted and layered parts at the same measured poses',()=>{
  const parts=[
    {id:'rail',name:'Rail',type:'outline',points:[[0,0],[900,0],[900,40],[840,40],[840,100],[0,100]],
      thickness:33,pose:{origin:[205,94,430],rotation:[12,60,70]},finish:'turkish-walnut',
      faceColors:{top:'#80c9c4'},faceSketches:[{face:'top',points:[[.1,.1],[.7,.3]]}]},
    {id:'deck',name:'Seat',type:'panel',width:1000,height:620,thickness:18,x:-190,y:-41,
      foamLayers:[{material:'HR-35',shape:'part',thickness:130}]}
  ];
  const file=makeCadAssemblyGlb(parts,core),view=new DataView(file.buffer);
  const length=view.getUint32(12,true),data=JSON.parse(new TextDecoder().decode(file.subarray(20,20+length)));
  assert.equal(view.getUint32(8,true),file.length);
  const node=data.nodes.find(n=>n.name==='Rail'),mesh=data.meshes[node.mesh];
  assert.deepEqual(data.nodes[data.scenes[0].nodes[0]].scale,[1,1,-1]);
  assert.ok(mesh.primitives.some(p=>p.mode===3));
  assert.ok(mesh.primitives.some(p=>data.materials[p.material].name==='#80c9c4'));
  assert.ok(data.nodes.some(n=>n.name==='HR-35'));

  const expected=[];
  for(const part of parts){
    const pose=rigidTransform(partPose(part)),top=part.thickness+(part.foamLayers?.[0].thickness||0);
    for(const [x,y] of core.partVertices(part))for(const z of [0,top]){
      const point=pose.point([x,y,z]);expected.push([point[0],point[2],point[1]].map(n=>n/1000));
    }
  }
  const minimum=[0,1,2].map(i=>Math.min(...expected.map(p=>p[i]))),maximum=[0,1,2].map(i=>Math.max(...expected.map(p=>p[i])));
  const origin=[(minimum[0]+maximum[0])/2,minimum[1],(minimum[2]+maximum[2])/2];
  const emitted=[];
  for(const mesh of data.meshes)for(const primitive of mesh.primitives){
    const accessor=data.accessors[primitive.attributes.POSITION],buffer=data.bufferViews[accessor.bufferView];
    const points=new Float32Array(file.buffer,28+length+buffer.byteOffset,accessor.count*3);
    for(let i=0;i<points.length;i+=3)emitted.push([points[i],points[i+1],-points[i+2]]);
  }
  assert.equal(Math.min(...emitted.map(p=>p[1])),0);
  for(const p of expected)assert.ok(emitted.some(q=>q.every((value,i)=>Math.abs(value+origin[i]-p[i])<1e-6)));
});

test('Madar seating and fitted suite GLBs preserve every face group and its own triangle indices',()=>{
  const fitted=recommendCurvedRoomFit(curvedSuiteDefaults,{width:6500,depth:5200,clearance:450});
  for(const settings of [{...curvedSuiteDefaults,scope:'three'},fitted.settings]){
    const {parts}=buildCurvedSuite(core,k=>k,settings);
    const file=makeCadAssemblyGlb(parts,core),jsonLength=new DataView(file.buffer).getUint32(12,true);
    const document=JSON.parse(new TextDecoder().decode(file.subarray(20,20+jsonLength)));
    assert.equal(document.nodes[0].children.length,parts.length);
    const bin=28+jsonLength;
    let accessorOffset=0;
    for(const [i,part] of parts.entries()){
      const node=document.nodes[document.nodes[0].children[i]],mesh=document.meshes[node.mesh];
      assert.equal(node.name,part.name);
      const material=part.finish||(part.fabrication===false?'upholstery':'oak');
      const {gltf,chunks}=buildMaterialMesh(core.partVertices(part),part.thickness,material,null,part.faceSketches,part.faceColors);
      const source=gltf.meshes[0].primitives;
      assert.equal(mesh.primitives.length,source.length);
      for(const [j,primitive] of mesh.primitives.entries()){
        const original=source[j];
        for(const [kind,local] of Object.entries(original.attributes))assert.equal(primitive.attributes[kind],local+accessorOffset);
        assert.equal(document.materials[primitive.material].name,gltf.materials[original.material].name);
        assert.equal(primitive.indices,original.indices+accessorOffset);
        const index=document.accessors[primitive.indices],view=document.bufferViews[index.bufferView];
        const values=new Uint32Array(file.buffer,bin+view.byteOffset,index.count);
        const reference=chunks[gltf.accessors[original.indices].bufferView].bytes;
        assert.deepEqual(values,new Uint32Array(reference.buffer,reference.byteOffset,reference.byteLength/4));
        const pos=document.accessors[primitive.attributes.POSITION];
        assert(values.every(vertex=>vertex<pos.count));assert(pos.min.every(Number.isFinite)&&pos.max.every(Number.isFinite));
      }
      accessorOffset+=gltf.accessors.length;
    }
  }
});
