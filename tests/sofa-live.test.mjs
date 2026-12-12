import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildSofa,startSofa} from '../modules/cad/sofa-design.mjs';
import {buildSofaScene} from '../modules/cad/sofa-live.mjs';
import {sculptMesh} from '../modules/cad/sofa-sculpt.mjs';

function fixture(id){
  const design=startSofa(id);
  return {...buildSofa(core,key=>key,design),design};
}
function decode(glb){
  const view=new DataView(glb.buffer,glb.byteOffset),size=view.getUint32(12,true);
  assert.equal(view.getUint32(0,true),0x46546c67);
  assert.equal(view.getUint32(8,true),glb.length);
  const model=JSON.parse(new TextDecoder().decode(glb.subarray(20,size+20)));
  assert.equal(model.buffers[0].byteLength,glb.length-size-28);
  return model;
}

test('preview skins retain the original IDs, pose envelope, upholstery colours and unit footprints',()=>{
  for(const id of ['city','curved','left','duo']){
    const {parts,units,design}=fixture(id),before=JSON.stringify(parts);
    const raw=buildSofaScene(core,parts,{raw:true,frameOnly:false});
    const scene=buildSofaScene(core,parts,design),model=decode(scene.glb);
    assert.equal(JSON.stringify(parts),before);
    assert.deepEqual(scene.ids,parts.map(p=>p.id));
    assert.equal(model.nodes[0].scale[0],-1);
    assert.deepEqual(scene.bounds.cabinet,raw.bounds.cabinet);
    assert.equal(scene.bounds.footprints.length,units.length);
    assert.ok(model.materials.some(m=>m.name==='Mark room / Honed marble'));
    for(const [i,p] of parts.entries()){
      const primitive=model.meshes[i].primitives[0];
      const surface=scene.surfaces[primitive.material];
      assert.equal(surface.id,p.id);
      if(!p.faceColors?.top)continue;
      const rgb=surface.color.map(v=>Math.round((v<=.0031308?12.92*v:1.055*(v**(1/2.4))-.055)*255));
      assert.equal('#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join(''),p.faceColors.top);
      const attrs=primitive.attributes;
      const position=model.accessors[attrs.POSITION];
      assert.ok(position.min.every(Number.isFinite)&&position.max.every(Number.isFinite));
      assert.ok(position.count>256);
      for(const key of ['NORMAL','TEXCOORD_0','COLOR_0'])assert.equal(model.accessors[attrs[key]].count,position.count);
    }
  }
});

test('frame view uncovers the wooden supports and does not hide workshop subsets or exploded parts',()=>{
  const {parts}=fixture('city');
  const frame=buildSofaScene(core,parts,{raw:true,room:false});
  assert.ok(frame.ids.some(id=>id.includes('sofaFrameBraces')));
  assert.ok(!frame.ids.some(id=>/Pad|Deck|pillow|SofaArm/.test(id)));
  assert.ok(decode(frame.glb).materials.some(m=>m.name==='Mark studio / Floor'));
  const workshop=buildSofaScene(core,parts,{raw:true,frameOnly:false});
  assert.deepEqual(workshop.ids,parts.map(p=>p.id));
  const exploded=buildSofaScene(core,parts,{explode:true});
  assert.deepEqual(exploded.ids,workshop.ids);
  assert.ok(exploded.bounds.cabinet.height>workshop.bounds.cabinet.height);
  const deck=parts.filter(p=>p.id.includes('seatDeck'));
  assert.deepEqual(buildSofaScene(core,deck,{raw:true}).ids,deck.map(p=>p.id));
});

test('continuous seats, swept arms and hollow metal end bands match the shared contour meshes',()=>{
  for(const id of ['pera','venezia','bodrum','capri','sedir','riviera']){
    const {parts,design}=fixture(id);
    const scene=buildSofaScene(core,parts,design),glb=decode(scene.glb);
    assert.deepEqual(scene.ids,parts.filter(p=>!p.id.includes('-core-')).map(p=>p.id));
    const frame=buildSofaScene(core,parts,{raw:true});
    assert.ok(frame.ids.some(key=>key.includes('-core-seatDeck-')));
    assert.ok(!frame.ids.some(key=>key.includes('-skin-')));
    for(const part of parts.filter(p=>p.id.includes('-skin-'))){
      const shape=sculptMesh(part),mesh=glb.meshes[scene.ids.indexOf(part.id)];
      assert.equal(mesh.primitives.length,1);
      const [primitive]=mesh.primitives,position=glb.accessors[primitive.attributes.POSITION];
      assert.equal(position.count,shape.positions.length/3);
      assert.equal(shape.normals.length,shape.positions.length);
      assert.equal(shape.uv.length,position.count*2);
      assert.ok(shape.uv.every(Number.isFinite)&&shape.positions.every(Number.isFinite));
      assert.ok(shape.indices.every(k=>Number.isInteger(k)&&k>=0&&k<position.count));
      assert.equal(glb.accessors[primitive.indices].count,shape.indices.length);
      for(let k=0;k<shape.normals.length;k+=3){
        const length=Math.hypot(shape.normals[k],shape.normals[k+1],shape.normals[k+2]);
        assert.ok(Math.abs(length-1)<1e-6);
      }
      if(part.id.includes('-skin-ring')){
        const metal=glb.materials[primitive.material].pbrMetallicRoughness;
        assert.ok(metal.metallicFactor>.8);
        const centre=core.size(part).width/2;
        // No metal face covers the centre of the upholstered tip.
        for(let k=0;k<shape.positions.length;k+=3){
          assert.ok(Math.hypot(shape.positions[k]-centre,shape.positions[k+2]-part.thickness/2)>centre*.7);
        }
      }
    }
  }
});
