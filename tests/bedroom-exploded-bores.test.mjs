import assert from 'node:assert/strict';
import test from 'node:test';
import {buildDrilledPanel} from '../cad-bore-preview.mjs';
import core from '../cad-core.js';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {makeRealisticWardrobeGlb,wardrobeDoorScene} from '../modules/cad/bedroom-realistic.mjs';

const outline=[[0,0],[120,0],[120,160],[0,160]],thickness=18;
const dot=(a,b)=>a.reduce((sum,n,i)=>sum+n*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const minus=(a,b)=>a.map((n,i)=>n-b[i]);
// Intersect the exported triangles using a ray in CAD millimetres. A flat surface
// covering an opening or an internal face blocking a connected passage fails.
function hit(mesh,o,dir){
  const vertex=id=>[mesh.positions[3*id],-mesh.positions[3*id+2],mesh.positions[3*id+1]].map(n=>n*1000);
  let nearest=Infinity;
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map(vertex),e=minus(b,a),f=minus(c,a);
    const h=cross(dir,f),det=dot(e,h);
    if(Math.abs(det)<1e-8)continue;
    const s=minus(o,a),u=dot(s,h)/det,q=cross(s,e),v=dot(dir,q)/det,t=dot(f,q)/det;
    if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8&&t>1e-8)nearest=Math.min(nearest,t);
  }
  return nearest;
}
const near=(actual,expected,tolerance=1e-5)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' versus '+expected);
test('exploded drilling opens both broad faces and all four edge directions to their actual depth',()=>{
  const cuts=[
    {face:'bottom',x:40,y:38,diameter:15,depth:13.5},
    {face:'top',x:62,y:73,diameter:5,depth:10}
  ];
  const edges=[
    {entry:[0,16,8],axis:[1,0,0],diameter:6,depth:21},
    {entry:[120,141,10],axis:[-1,0,0],diameter:6,depth:28},
    {entry:[25,0,9],axis:[0,1,0],diameter:8,depth:24},
    {entry:[85,160,9],axis:[0,-1,0],diameter:8,depth:30}
  ];
  const mesh=buildDrilledPanel(outline,thickness,[{x:94,y:29,diameter:9}],cuts,edges,[100,100]);
  for(const op of edges){
    const o=op.entry.map((v,i)=>v-op.axis[i]*2);
    near(hit(mesh,o,op.axis),op.depth+2);
    near(hit(mesh,[o[0],o[1],o[2]+op.diameter/2+.3],op.axis),2);
  }
  near(hit(mesh,[40,38,-1],[0,0,1]),14.5);
  near(hit(mesh,[62,73,19],[0,0,-1]),11);
  near(hit(mesh,[65,73,19],[0,0,-1]),1);
  assert.equal(hit(mesh,[94,29,-1],[0,0,1]),Infinity);
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map(id=>mesh.positions.slice(id*3,id*3+3));
    const id=mesh.indices[i],normal=mesh.normals.slice(id*3,id*3+3);
    assert.ok(dot(cross(minus(b,a),minus(c,a)),normal)>=-1e-10,'triangle winding follows the outward normal');
  }
});
test('the stud passage actually opens into its intersecting cam socket',()=>{
  const mesh=buildDrilledPanel(outline,18,[],[{face:'bottom',x:34,y:45,diameter:15,depth:13.5}],
    [{entry:[0,45,9],axis:[1,0,0],diameter:8,depth:34}],[100,100]);
  near(hit(mesh,[-1,45,9],[1,0,0]),42.5);
  near(hit(mesh,[34,45,-1],[0,0,1]),14.5);
});
test('exploded Zikon hardware clears the sockets and the old mounted transform returns',()=>{
  const parts=buildWardrobe({...defaultWardrobe(),exteriorFinish:'matte-ivory',interiorFinish:'matte-ivory',joinery:'zikon-808'});
  function render(exploded,show){
    const bytes=makeRealisticWardrobeGlb(parts.map(p=>({...p,previewHardware:show,previewJoineryCaps:true,previewExplodedBores:exploded})),core,new Map(),true);
    const size=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
    return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)));
  }
  const mounted=render(false,true),split=render(true,true),empty=render(true,false);
  for(const [kind,gap] of [['cam',24],['insert',24],['cap',48],['stud',48]]){
    const items=model=>model.nodes.filter(n=>n.extras?.accessory==='zikon-'+kind);
    assert.ok(items(mounted).length>0);assert.equal(items(mounted).length,items(split).length);assert.equal(items(empty).length,0);
    for(const [i,node] of items(split).entries()){
      const mat=items(mounted)[i].matrix;
      assert.deepEqual(node.matrix.slice(0,12),mat.slice(0,12));
      near(Math.hypot(...node.matrix.slice(12,15).map((n,i)=>n-mat[12+i]))*1000,gap,.001);
    }
  }
  assert.ok(!split.meshes.some(m=>m.primitives.some(p=>p.extras?.accessory==='drill-locations')));
  assert.ok(!split.animations?.length);
  const partIndex=parts.findIndex(p=>p.drilling?.length);
  const vertices=m=>m.accessors[m.meshes[partIndex].primitives[0].attributes.POSITION].count;
  assert.equal(vertices(empty),vertices(split));
  assert.deepEqual(render(false,true),mounted);
});
test('exploded door poses survive a return wing and bifold canonicalization',()=>{
  const source={id:'return-bay-1-door-2',wardrobeLocalId:'bay-1-door-2',wardrobeRun:'return',doorMotion:'bifold',
    wardrobeRunOrigin:[650,0,0],wardrobeClosedPose:{origin:[10,20,30],rotation:[90,0,0]},
    wardrobeLocalPose:{origin:[15,25,35],rotation:[90,0,90]},pose:{origin:[877,-189,89],rotation:[90,0,21]}};
  const marked={...source,previewExplodedBores:true};
  assert.equal(wardrobeDoorScene([marked]).closed[0],marked);
  assert.notDeepEqual(wardrobeDoorScene([source]).closed[0].pose,source.pose);
});
test('both rail hands, hinge cups and shelf supports lift along their mounting normals',()=>{
  for(const face of ['top','bottom']){
    const part={id:'panel',name:'Panel',width:500,height:800,thickness:18,finish:'matte-ivory',
      pose:{origin:[70,33,17],rotation:[90,0,90]},drilling:[
        {face,x:190,y:200,diameter:5,depth:10,role:'shelf-pin'},
        {face,x:50,y:710,diameter:35,depth:13,role:'hinge-cup'}
      ],previewRunnerMembers:[{face,member:'cabinet',height:46,length:350,clearance:13,center:140,start:15}]};
    function primitives(exploded){
      const bytes=makeRealisticWardrobeGlb([{...part,previewHardware:true,previewExplodedBores:exploded}],core,new Map());
      const size=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
      const m=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)));
      return new Map(m.meshes[0].primitives.map(p=>[p.extras?.accessory,m.accessors[p.attributes.POSITION]]));
    }
    const mounted=primitives(false),split=primitives(true),direction=face==='top'?1:-1;
    for(const kind of ['drawer-runners','hinge-cup-seats','mesan-shelf-pins']){
      const before=mounted.get(kind),after=split.get(kind);
      assert.ok(before&&after);assert.equal(before.count,after.count);
      for(const limit of ['min','max']){
        near(after[limit][0]-before[limit][0],direction*.024);
        near(after[limit][1],before[limit][1]);near(after[limit][2],before[limit][2]);
      }
    }
  }
});
