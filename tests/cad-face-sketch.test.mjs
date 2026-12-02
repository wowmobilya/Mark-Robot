import {test} from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildFaces, faceContainsSegment, pickFace, projectSketch, compileFaceMesh, projectScene, projectOnFace} from '../cad-face-sketch.mjs';

const panel={id:'test',name:'Panel',type:'panel',width:100,height:60,x:0,y:0,material:'',quantity:1};
const vertices=core.partVertices(panel);

test('outline constraints persist, propagate to adjacent edges and reject conflicting edits',()=>{
  const outline={...panel,...core.makeOutline([[0,0],[100,0],[100,60],[0,60]])};
  const vertical=core.editSketchEdge(outline,1,{axis:'vertical'});
  const resized=core.editSketchEdge(vertical,0,{axis:'horizontal',length:120});
  assert.deepEqual(resized.points,[[0,0],[120,0],[120,60],[0,60]]);
  const project={...core.emptyProject('Sketcher'),parts:[resized]};
  assert.deepEqual(core.parseProject(core.exportProject(project)),project);
  assert.throws(()=>core.validatePart({...resized,points:outline.points}),/sketchConflict/);
  assert.throws(()=>core.editSketchCorner(resized,1,{point:[110,0]}),/sketchConflict/);
  assert.throws(()=>core.validatePart({...outline,edgeConstraints:[{edge:9,axis:'horizontal'}]}),/badGeometry/);
  const unlocked=core.editSketchEdge(resized,0,{});
  assert.deepEqual(unlocked.edgeConstraints,[{edge:1,axis:'vertical'}]);
});

test('moving or chamfering a corner keeps untouched world vertices and protects side attachments',()=>{
  const moved=core.editSketchCorner(panel,0,{point:[-10,-5]});
  assert.deepEqual(moved.points.map(p=>[p[0]+moved.x,p[1]+moved.y]),[[-10,-5],[100,0],[100,60],[0,60]]);
  assert.deepEqual(core.editSketchCorner(panel,0,{chamfer:10}).points,[[0,10],[10,0],[100,0],[100,60],[0,60]]);
  assert.throws(()=>core.editSketchCorner({...panel,faceColors:{'side:0':'#aaaaaa'}},0,{chamfer:5}),/cornerSketched/);
  assert.throws(()=>core.editSketchCorner(panel,2,{chamfer:60}),/badGeometry/);
});

test('face precision uses local millimetres on an inclined non-square part',async()=>{
  const {faceSketchScale}=await import('../cad-face-sketch.mjs');
  const faces=compileFaceMesh(vertices,18,{origin:[60,70,80],rotation:[0,25,15]})({yaw:.4,pitch:.7});
  assert.deepEqual(faceSketchScale(faces.find(f=>f.id==='top')),[100,60]);
  const side=faces.find(f=>f.id.startsWith('side:'));
  assert.equal(faceSketchScale(side)[1],18);
});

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


test('project scenes retain part placement and pick the foremost piece at coincident faces',()=>{
  const camera={yaw:.35,pitch:.7};
  const makePiece=(x,depth)=>({project:compileFaceMesh(vertices.map(([u,v])=>[u+x,v]),depth)});
  const lower=makePiece(0,10),upper=makePiece(0,18),separate=makePiece(330,12);
  const faces=projectScene([upper,separate,lower],camera);
  assert.equal(new Set(faces.map(face=>face.piece)).size,3);
  for(const piece of [upper,separate]){
    const top=faces.find(face=>face.piece===piece&&face.id==='top');
    const hit=pickFace(faces,projectOnFace(top,[.5,.5]));
    assert.equal(hit.piece,piece);
    assert.equal(hit.face,'top');
  }
});

test('GLB exports painted cap and original side numbers for either winding',async()=>{
  const {makeMaterialGlb}=await import('../cad-glb.mjs');
  for(const points of [[[0,0],[100,0],[100,60],[0,60]],[[100,0],[0,0],[0,60],[100,60]]]){
    const bytes=makeMaterialGlb(points,18,'oak',undefined,[],{top:'#bb2200','side:0':'#3344ff'});
    const length=new DataView(bytes.buffer).getUint32(12,true);
    const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
    const primitive=hex=>doc.meshes[0].primitives.find(p=>doc.materials[p.material].name===hex);
    function values(accessor,type){
      const a=doc.accessors[accessor],v=doc.bufferViews[a.bufferView];
      return new type(bytes.buffer,28+length+v.byteOffset,v.byteLength/type.BYTES_PER_ELEMENT);
    }
    for(const [hex,axis,value] of [['#bb2200',1,18],['#3344ff',2,0]]){
      const part=primitive(hex),coords=values(part.attributes.POSITION,Float32Array);
      const indices=values(part.indices,Uint32Array);assert.equal(indices.length,6);
      assert.ok([...indices].every(i=>Math.abs(coords[i*3+axis]*1000-value)<.0001));
    }
  }
});
