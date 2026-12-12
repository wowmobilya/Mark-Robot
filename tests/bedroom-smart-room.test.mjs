import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {adaptiveFloorMap,smartRoomAppearance,smartRoomLightProfile} from '../modules/cad/bedroom-smart-room.mjs';
import {loadBedroomRoomMaps} from '../modules/cad/bedroom-room.mjs';

function scene(finish,period,width=1800,corner=false,changes={}){
  const spec={...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:finish,width,...changes};
  if(corner)spec.returnWing=defaultReturnWing();
  const room={preset:'adaptive',period,maps:{}};
  const jpeg=Uint8Array.of(255,216,255,217);
  const textures=new Map([['american-walnut',{color:jpeg,normal:jpeg,orm:jpeg}]]);
  const bytes=makeRealisticWardrobeGlb(buildConfiguredWardrobe(spec),core,textures,true,room);
  const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
  const bin=bytes.subarray(28+length);
  return {model,bin,room};
}

test('the selected floor loads only its own maps and keeps the manual tint for both materials',async t=>{
  const reads=[];
  t.mock.method(globalThis,'fetch',async url=>{
    reads.push(url.pathname.split('/').pop());
    return new Response(new Uint8Array([1]));
  });
  const cache=new Map();
  for(const [finish,surface,filename] of [['matte-greige','parquet','room-limed-timber.jpg'],['american-walnut','marble','room-honed-marble.jpg']]){
    const maps=await loadBedroomRoomMaps(undefined,'adaptive',cache,finish);
    assert.equal(maps.floor.length,3);
    assert.equal(reads.length,surface==='parquet'?6:9);
    assert.ok(reads.includes(filename));
    assert.equal(adaptiveFloorMap(finish),surface);
    const {model,room}=scene(finish,'night');
    assert.equal(room.bounds.floorMaterial,surface);
    assert.equal(model.materials.find(m=>m.name==='Mark room / Honed marble').extras.floorMaterial,surface);
    assert.deepEqual(smartRoomAppearance(finish,'day',room.bounds,{floor:'#0000ff'})['Mark room / Honed marble'].color,[0,0,1]);
  }
});

test('room entrance follows the free rear wall and no rib or handle returns block a rear orbit',()=>{
  for(const [corner,changes] of [[false,{}],[true,{}],[false,{atticRoof:{lowSide:'left',lowHeight:1500}}]]){
    const {model,bin,room:{bounds}}=scene('matte-sage','day',1800,corner,changes);
    const door=bounds.entryDoor;
    assert.ok(door.minX>bounds.left+.05&&door.maxX<bounds.right-.05);
    assert.ok(door.maxX<bounds.cabinet.minX-.6||door.minX>bounds.cabinet.maxX+.6);
    assert.ok(door.height<bounds.height&&Math.abs(door.maxX-door.minX-.9)<1e-6);
    const surfaces=model.meshes.find(m=>m.extras?.roomPreset==='adaptive').primitives;
    const read=id=>{
      const a=model.accessors[id],v=model.bufferViews[a.bufferView];
      return new Float32Array(bin.buffer,bin.byteOffset+v.byteOffset,a.count*3);
    };
    let lever=false;
    for(const p of surfaces){
      const xyz=read(p.attributes.POSITION),normals=read(p.attributes.NORMAL);
      for(let i=0;i<xyz.length;i+=3){
        const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
        if(Math.abs(z-bounds.back)>.07||y<.12||y>2.25||x<bounds.left+.1||x>bounds.right-.1)continue;
        assert.equal(normals[i+2],-1);
        if(Math.abs(x-door.handleX)<.15&&Math.abs(y-door.handleY)<.012&&z<door.z-.055)lever=true;
      }
    }
    assert.ok(lever);
  }
});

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

test('adaptive floor closes the rear clearance and the illuminated flutes only use unobstructed walls',()=>{
  for(const corner of [false,true]){
    const {model,bin,room:{bounds}}=scene('matte-ivory','night',1800,corner);
    const surfaces=model.meshes.find(m=>m.extras?.roomPreset==='adaptive').primitives;
    const position=label=>model.accessors[surfaces.find(p=>model.materials[p.material].name==='Mark room / '+label).attributes.POSITION];
    assert.equal(position('Honed marble').max[2],position('Lime plaster').max[2]);
    const attr=position('Cove diffuser'),view=model.bufferViews[attr.bufferView];
    const xyz=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset,attr.count*3);
    const sides=new Set();
    for(let i=0;i<xyz.length;i+=3){
      if(xyz[i+1]>=bounds.cabinet.height)continue;
      const x=xyz[i];
      assert.ok(x>bounds.left&&x<bounds.right);
      assert.ok(x<bounds.cabinet.minX-.2||x>bounds.cabinet.maxX+.2);
      sides.add(x<bounds.cabinet.minX?'left':'right');
    }
    assert.equal(sides.size,corner?1:2);
    if(corner)assert.ok(!sides.has(bounds.returnSide));
  }
});

test('adaptive room coatings follow the selected outer finish and preserve a distinct day and night window',()=>{
  for(const [finish,period] of [['matte-greige','day'],['matte-graphite','day'],['matte-sage','night']]){
    const {model,room}=scene(finish,period);
    const samples=smartRoomAppearance(finish,period,room.bounds);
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

test('ceiling spots aim into each displayed front and larger models select coordinated coatings',()=>{
  assert.deepEqual(smartRoomAppearance('#BECAC5'),smartRoomAppearance('matte-sage'));
  const narrow=scene('matte-sage','day',1200);
  const corner=scene('matte-sage','day',2400,true);
  for(const name of ['Lime plaster','Honed marble']){
    const color=scene=>scene.model.materials.find(m=>m.name==='Mark room / '+name).pbrMetallicRoughness.baseColorFactor;
    assert.notDeepEqual(color(narrow),color(corner));
  }
  const [main,wing]=corner.model.nodes.filter(n=>n.extensions?.KHR_lights_punctual);
  function lightDirection({rotation:[x,y,z,w]}){
    return [-2*(x*z+w*y),-2*(y*z-w*x),2*(x*x+y*y)-1];
  }
  const a=lightDirection(main),b=lightDirection(wing);
  assert.ok(a[1]<0 && a[2]>0 && Math.abs(a[0])<1e-6);
  assert.ok(b[1]<0 && b[0]>0 && Math.abs(b[2])<1e-6);
});

test('close corner luminaires spread their overlapping beams while keeping the straight room calibrated',()=>{
  const light=scene=>scene.model.extensions.KHR_lights_punctual.lights[0];
  const compact=light(scene('matte-ivory','night',1000,true)),wide=light(scene('matte-ivory','night',3200,true));
  const straight=light(scene('matte-ivory','night',1000));
  assert.ok(compact.intensity>0&&compact.intensity<wide.intensity);
  assert.ok(compact.spot.outerConeAngle>wide.spot.outerConeAngle);
  assert.ok(compact.spot.innerConeAngle<wide.spot.innerConeAngle);
  assert.equal(straight.intensity,15);
});

test('automatic stone, plaster, trim and ceiling adapt to panel undertones or accept a pinned ceiling',()=>{
  const ceiling='Mark room / Tray ceiling';
  for(const period of ['night','day']){
    const warm=smartRoomAppearance('#bb8764',period),cool=smartRoomAppearance('#6a92ae',period);
    for(const label of ['Honed marble','Lime plaster','Tray ceiling','Brushed reveal']){
      const key='Mark room / '+label;
      assert.notDeepEqual(warm[key].color,cool[key].color);
      for(const sample of [warm[key],cool[key]])assert.ok(sample.color.every(x=>x>=0&&x<=1));
    }
  }
  const manual=smartRoomAppearance('#bb8764','day',undefined,{ceiling:'#00ff00'});
  assert.deepEqual(manual[ceiling].color,[0,1,0]);
  assert.deepEqual(manual['Mark room / Honed marble'],smartRoomAppearance('#bb8764')['Mark room / Honed marble']);
});
test('manual floor and paint operate independently, follow night illumination and restore automatic colors',()=>{
  const wall='Mark room / Lime plaster',floor='Mark room / Honed marble';
  const palette=colors=>smartRoomAppearance('matte-ivory','day',undefined,colors);
  const auto=palette(),red=palette({wall:'#ff0000'}),green=palette({floor:'#00ff00'});
  assert.deepEqual(red[wall].color,[1,0,0]);
  assert.deepEqual(red[floor],auto[floor]);
  assert.deepEqual(green[floor].color,[0,1,0]);
  assert.deepEqual(green[wall],auto[wall]);
  const night=smartRoomAppearance('matte-ivory','night',undefined,{floor:'#00ff00'});
  assert.ok(night[floor].color[1]>0 && night[floor].color[1]<green[floor].color[1]);
  assert.deepEqual(palette({wall:'auto',floor:null}),auto);
});

test('night cove bounce, ceiling wash and cool skylight share a linear-filtered falloff without extra draws',()=>{
  const {model,bin}=scene('matte-ivory','night');
  const surfaces=model.meshes.find(m=>m.extras?.roomPreset==='adaptive').primitives;
  const masks=new Set();
  for(const label of ['Lime plaster','Tray ceiling','Daylight screen']){
    const primitive=surfaces.find(p=>model.materials[p.material].name==='Mark room / '+label);
    const mat=model.materials[primitive.material],mask=mat.emissiveTexture;
    assert.equal(mask.texCoord,1);masks.add(mask.index);
    const attr=model.accessors[primitive.attributes.TEXCOORD_1],v=model.bufferViews[attr.bufferView];
    const uv=new Float32Array(bin.buffer,bin.byteOffset+v.byteOffset,attr.count*2).filter((_,i)=>i%2===0);
    assert.ok(Math.min(...uv)<.15 && Math.max(...uv)>.80,label);
    assert.ok(label==='Daylight screen'?mat.emissiveFactor[2]>mat.emissiveFactor[0]:
      mat.emissiveFactor[0]>mat.emissiveFactor[2],label);
  }
  assert.equal(masks.size,1);
  const texture=model.textures[[...masks][0]];
  assert.equal(model.images[texture.source].mimeType,'image/png');
  assert.equal(model.samplers[texture.sampler].wrapS,33071);
  assert.equal(surfaces.length,8);
});

test('night floor retains marble detail for pale and dark doors without emitting light',()=>{
  const stone='Mark room / Honed marble';
  for(const finish of ['matte-ivory','smoked-walnut','matte-graphite']){
    const day=smartRoomAppearance(finish,'day')[stone],night=smartRoomAppearance(finish,'night')[stone];
    for(let i=0;i<3;i++)assert.ok(night.color[i]/day.color[i]>=.65 && night.color[i]<day.color[i]);
    assert.deepEqual(night.glow,[0,0,0]);
  }
});
