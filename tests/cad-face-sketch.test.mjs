import {test} from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildFaces, faceContainsSegment, pickFace, projectSketch} from '../cad-face-sketch.mjs';

const panel={id:'test',name:'Panel',type:'panel',width:100,height:60,x:0,y:0,material:'',quantity:1};
const vertices=core.partVertices(panel);

test('picking the center of each visible panel face recovers its local sketch coordinates',()=>{
  for(const pitch of [-1.2,-.55,0,.55,1.2])for(const yaw of [-2.6,-1,.3,1.7]){
    const camera={pitch,yaw}, faces=buildFaces(vertices,18,camera);
    for(const face of faces){
      const local=[.37,.61], p=projectSketch(face.id,local,vertices,18,camera), hit=pickFace(faces,p);
      assert.equal(hit?.face,face.id);
      hit.uv.forEach((value,i)=>assert.ok(Math.abs(value-local[i])<1e-8));
    }
    assert.equal(pickFace(faces,[5000,5000]),null);
  }
});

test('sketch cannot span empty space in a concave surface',()=>{
  const outline=[[0,0],[10,0],[10,10],[7,10],[7,3],[3,3],[3,10],[0,10]];
  const face=buildFaces(outline,3,{yaw:.6,pitch:.5}).find(f=>f.id==='top');
  assert.equal(faceContainsSegment(face,[.1,.8],[.9,.8]),false);
  assert.equal(faceContainsSegment(face,[.1,.2],[.9,.2]),true);
  assert.equal(faceContainsSegment(face,[.1,.2],[.1,.8]),true);
});

test('project round trip retains face sketches on the parent and rejects invalid points and surfaces',()=>{
  const p=core.emptyProject('CAD');
  const sketch={face:'side:1',points:[[0,.2],[.4,.8],[1,.4]]};
  p.parts.push({...panel,faceSketches:[sketch]});
  assert.deepEqual(core.parseProject(core.exportProject(p)).parts[0].faceSketches,[sketch]);
  for(const s of [{...sketch,face:'side:4'},{...sketch,points:[[0,0],[1,Infinity]]},{...sketch,points:[[0,0]]}])
    assert.throws(()=>core.validatePart({...panel,faceSketches:[s]}));
});

test('GLB carries a side sketch in metre-scale 3D coordinates',async()=>{
  const {makeMaterialGlb}=await import('../cad-glb.mjs');
  const sketch={face:'side:1',points:[[0,0],[1,1]]};
  const bytes=makeMaterialGlb(vertices,18,'stone',undefined,[sketch]),view=new DataView(bytes.buffer);
  const jsonLength=view.getUint32(12,true),json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonLength)));
  const stroke=json.meshes[0].primitives[1];
  assert.equal(stroke.mode,3);
  const accessor=json.accessors[stroke.attributes.POSITION],range=json.bufferViews[accessor.bufferView];
  const actual=new Float32Array(bytes.buffer,28+jsonLength+range.byteOffset,6);
  assert.deepEqual([...actual].map(v=>Math.round(v*1000)||0),[100,0,0,100,18,-60]);
});

test('stored sketch geometry obeys concave outlines, circle bounds, actual rounded edges and global budgets',()=>{
  const outline={...panel,...core.makeOutline([[0,0],[10,0],[10,10],[7,10],[7,3],[3,3],[3,10],[0,10]])};
  const validate=(p,face,points)=>core.validatePart({...p,faceSketches:[{face,points}]});
  assert.throws(()=>validate(outline,'top',[[.1,.8],[.9,.8]]));
  assert.throws(()=>validate({...panel,type:'circle',diameter:10},'top',[[0,0],[.5,.5]]));
  assert.throws(()=>validate({...panel,type:'rounded',width:20,height:20,radius:10},'side:8',[[0,0],[1,1]]));
  assert.throws(()=>validate(panel,'top',[[.3,.4],[.3,.4]]));
  const stroke={face:'top',points:Array.from({length:128},(_,i)=>[i/127,.5])};
  const project=core.emptyProject('CAD');
  project.parts=[{...panel,faceSketches:Array(64).fill(stroke)},{...panel,id:'next',faceSketches:[stroke]}];
  assert.throws(()=>core.validateProject(project),/tooLarge/);
});
