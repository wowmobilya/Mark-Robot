import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {smartRoomAppearance,smartRoomLightProfile} from '../modules/cad/bedroom-smart-room.mjs';

function scene(finish,period,width=1800,corner=false){
  const spec={...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:finish,width};
  if(corner)spec.returnWing=defaultReturnWing();
  const room={preset:'adaptive',period,maps:{}};
  const bytes=makeRealisticWardrobeGlb(buildConfiguredWardrobe(spec),core,new Map(),true,room);
  const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
  const bin=bytes.subarray(28+length);
  return {model,bin,room};
}

test('empty adaptive room geometry and light sources are outside fabrication and use inward-facing, single-sided surfaces',()=>{
  for(const width of [1200,3600]){
    const {model,bin,room}=scene('matte-greige','day',width);
    const roomId=model.nodes.findIndex(node=>node.extras?.roomPreset==='adaptive'&&node.mesh!==undefined);
    assert.ok(roomId>=0&&model.scenes[0].nodes.includes(roomId));
    assert.ok(!model.nodes[0].children.includes(roomId));
    const root=model.nodes[roomId];
    assert.equal(room.bounds.obstacles.length,1);
    assert.equal(root.children.length,2);
    const ext='KHR_lights_punctual';
    for(const i of root.children){
      const node=model.nodes[i],light=model.extensions[ext].lights[node.extensions[ext].light];
      assert.equal(node.extras.previewOnly,true);
      assert.ok(light.type==='spot'&&light.range>room.bounds.height&&light.intensity>0);
    }
    const batch=model.meshes[root.mesh].primitives;
    assert.equal(batch.length,8);
    const read=id=>{
      const a=model.accessors[id],v=model.bufferViews[a.bufferView];
      const Type=a.componentType===5126?Float32Array:Uint16Array;
      return new Type(bin.buffer,bin.byteOffset+v.byteOffset+(a.byteOffset||0),v.byteLength/Type.BYTES_PER_ELEMENT);
    };
    for(const p of batch){
      const mat=model.materials[p.material];
      assert.ok(Object.hasOwn(smartRoomAppearance('matte-greige'),mat.name));
      assert.ok(!mat.doubleSided);
      const xyz=read(p.attributes.POSITION),normals=read(p.attributes.NORMAL),tri=read(p.indices);
      for(let i=0;i<tri.length;i+=3){
        const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3;
        const u=[0,1,2].map(j=>xyz[b+j]-xyz[a+j]),v=[0,1,2].map(j=>xyz[c+j]-xyz[a+j]);
        const orientation=(u[1]*v[2]-u[2]*v[1])*normals[a]+(u[2]*v[0]-u[0]*v[2])*normals[a+1]+(u[0]*v[1]-u[1]*v[0])*normals[a+2];
        assert.ok(orientation>0,mat.name+' has an inverted or degenerate face');
      }
    }
    const byName=name=>batch.find(p=>model.materials[p.material].name==='Mark room / '+name);
    const floor=model.accessors[byName('Honed marble').attributes.POSITION];
    assert.equal(floor.min[1],0);
    assert.equal(floor.max[1],0);
    assert.ok(model.accessors[byName('Tray ceiling').attributes.POSITION].min[1]>room.bounds.cabinet.height);
  }
});

test('the corner wardrobe places glazing on the free return wall and reserves both cabinet footprints',()=>{
  const {model,room}=scene('matte-ivory','day',1800,true);
  assert.ok(room.bounds.corner);
  assert.equal(room.bounds.obstacles.length,2);
  const architecture=model.meshes.find(mesh=>mesh.extras?.roomPreset==='adaptive');
  const screen=architecture.primitives.find(p=>model.materials[p.material].name==='Mark room / Daylight screen');
  const points=model.accessors[screen.attributes.POSITION];
  assert.ok(points.max[0]<room.bounds.cabinet.minX);
  assert.equal(points.min[0],points.max[0]);
});

test('adaptive room coatings follow the selected outer finish and preserve a distinct day and night window',()=>{
  for(const [finish,period] of [['matte-greige','day'],['matte-graphite','day'],['matte-sage','night']]){
    const {model}=scene(finish,period);
    const samples=smartRoomAppearance(finish,period);
    for(const [name,{color,glow}] of Object.entries(samples)){
      const mat=model.materials.find(m=>m.name===name);
      assert.deepEqual(mat.pbrMetallicRoughness.baseColorFactor,[...color,1]);
      assert.deepEqual(mat.emissiveFactor,glow);
    }
  }
  const wall='Mark room / Lime plaster',screen='Mark room / Daylight screen',diffuser='Mark room / Cove diffuser';
  const day=smartRoomAppearance('matte-graphite'),night=smartRoomAppearance('matte-graphite','night');
  assert.notDeepEqual(day[wall],smartRoomAppearance('matte-sage')[wall]);
  assert.ok(day[screen].glow[0]>night[screen].glow[0]);
  assert.ok(night[diffuser].glow[0]>day[diffuser].glow[0]);
});

test('night exposure lifts dark finishes and the corner has a ceiling light in front of each run',()=>{
  const dark=smartRoomLightProfile('matte-graphite'),pale=smartRoomLightProfile('matte-ivory');
  assert.ok(dark.nightExposure>pale.nightExposure && pale.dayExposure>pale.nightExposure);
  assert.ok(dark.nightShadow<pale.nightShadow);
  const {model,room}=scene('matte-graphite','night',1800,true);
  const [main,wing]=room.bounds.footprints;
  const [first,second]=model.nodes.filter(n=>n.extensions?.KHR_lights_punctual);
  assert.ok(first.translation[2]<main.minZ);
  assert.ok(second.translation[0]<wing.minX && second.translation[2]>wing.minZ && second.translation[2]<wing.maxZ);
});
