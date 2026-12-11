import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {packRoomGlb} from '../mark-designer/web/room-mesh-glb.mjs';
import core from '../cad-core.js';
import {makeCadAssemblyGlb} from '../cad-assembly-glb.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {defaultWardrobe,buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

function maps(keys){
  return new Map(keys.map(key=>[key,Object.fromEntries([['color',''],['orm','-orm'],['normal','-normal']].map(([slot,suffix])=>
    [slot,readFileSync(new URL('../assets/cad-materials/wardrobe/'+key+suffix+'.jpg',import.meta.url))]))]));
}
function unpack(bytes){
  const jsonLength=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(12,true);
  return {model:JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonLength))),bin:bytes.subarray(28+jsonLength)};
}
function data(asset,accessor){
  const a=asset.model.accessors[accessor],v=asset.model.bufferViews[a.bufferView];
  return asset.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);
}
test('hardware preview keeps drill centres at their CNC face and edge coordinates',()=>{
  const spec={...defaultWardrobe(),width:612,baseStyle:'recessed',joinery:'minifix-15',joineryPilotDepth:11,
    bays:[{weight:1,shelves:1,drawers:1,doors:0,rail:false,hardware:{runner:'blum-230m4500',runnerPilotDepth:12}}]};
  const parts=buildWardrobe(spec),upright=parts.findIndex(part=>part.id==='upright-1');
  const panel=parts[upright],assets=maps(['plywood']);
  assert.ok(panel.drilling.some(op=>op.role==='runner-system'));
  const plain=unpack(makeRealisticWardrobeGlb(parts,core,assets));
  assert.ok(!plain.model.meshes[upright].primitives.some(p=>p.extras?.accessory==='drill-locations'));
  const visible=unpack(makeRealisticWardrobeGlb(parts.map(p=>({...p,previewHardware:true})),core,assets));
  const [board]=visible.model.meshes[upright].primitives;
  const byAccessory=name=>visible.model.meshes[upright].primitives.find(p=>p.extras?.accessory===name);
  const coords=primitive=>{
    const bytes=data(visible,primitive.attributes.POSITION);
    return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
  };
  const boardOrigin=coords(board).slice(0,3),holes=coords(byAccessory('drill-locations'));
  const face=panel.drilling[0],edge=panel.edgeDrilling[0];
  // The upright's local X points toward the rear, Y up, and +Z into the cabinet.
  const check=(index,expected)=>expected.forEach((value,k)=>
    assert.ok(Math.abs((holes[index*17*3+k]-boardOrigin[k])*1000-value)<.001));
  check(0,[panel.thickness+.14,face.y,-face.x]);
  check(panel.drilling.length,[edge.z,-.14,-edge.x]);
  const rails=coords(byAccessory('drawer-runners'));
  assert.ok(Math.abs((Math.max(...rails.filter((_,i)=>i%3===2))-Math.min(...rails.filter((_,i)=>i%3===2)))*1000-450)<.001);
  assert.ok(byAccessory('hinge-and-cam-seats'));
});
test('real wardrobe uses registered PBR surface maps once per finish and exact native poses/geometry',()=>{
  for(const pair of [['plywood','oak'],['american-walnut','turkish-walnut']]){
    const spec={...defaultWardrobe(),interiorFinish:pair[0],exteriorFinish:pair[1]};
    const parts=buildWardrobe(spec);
    const textures=maps(pair),real=unpack(makeRealisticWardrobeGlb(parts,core,textures));
    const base=unpack(makeCadAssemblyGlb(parts,core));
    assert.equal(real.model.images.length,6);
    assert.equal(real.model.materials.length,4);
    assert.equal(real.model.meshes.length,parts.length);
    for(const [i,part] of parts.entries()){
      const mesh=real.model.meshes[i],p=mesh.primitives[0],baseP=base.model.meshes[i].primitives[0];
      assert.deepEqual(data(real,p.attributes.POSITION),data(base,baseP.attributes.POSITION));
      assert.deepEqual(data(real,p.attributes.NORMAL),data(base,baseP.attributes.NORMAL));
      assert.equal(mesh.name,part.name);
      const mat=real.model.materials[p.material],pbr=mat.pbrMetallicRoughness;
      if(part.fabrication===false){
        assert.equal(mat.name,'aluminium');assert.equal(pbr.metallicFactor,1);
        assert.equal(pbr.baseColorTexture,undefined);
      }else if(part.id==='back'){
        assert.equal(mat.name,'melamine-white');
        const [r,g,b]=pbr.baseColorFactor;
        assert.ok(r===g&&g===b&&r>.8&&r<1);
        assert.equal(pbr.baseColorTexture,undefined);assert.equal(pbr.metallicFactor,0);
      }else{
        assert.equal(mat.name,part.finish);
        assert.deepEqual(pbr.baseColorFactor,[1,1,1,1]);assert.equal(pbr.metallicFactor,0);
        for(const [slot,ref] of [['color',pbr.baseColorTexture],['orm',pbr.metallicRoughnessTexture],['normal',mat.normalTexture]]){
          const map=real.model.images[real.model.textures[ref.index].source];
          const v=real.model.bufferViews[map.bufferView];
          assert.equal(map.mimeType,'image/jpeg');
          assert.equal(Buffer.compare(real.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength),textures.get(mat.name)[slot]),0);
        }
        assert.equal(mat.occlusionTexture.index,pbr.metallicRoughnessTexture.index);
      }
    }
  }
});

test('Mesan pin inspection uses the same upright as the CAD bore and the nominal 17 mm turned body',()=>{
  const spec={...defaultWardrobe(),exteriorFinish:'plywood',interiorFinish:'plywood'};
  spec.bays[0].hardware={shelfSupport:'mesan-103-02-05'};
  const parts=buildWardrobe(spec),stock=maps(['plywood']);
  const ordinary=unpack(makeRealisticWardrobeGlb(parts,core,stock));
  assert.ok(ordinary.model.meshes.every(mesh=>!mesh.primitives.some(p=>p.extras?.accessory==='mesan-shelf-pins')));
  const inspected=unpack(makeRealisticWardrobeGlb(parts.map(part=>({...part,previewHardware:true})),core,stock));
  const pins=inspected.model.meshes.flatMap(mesh=>mesh.primitives).filter(p=>p.extras?.accessory==='mesan-shelf-pins');
  assert.deepEqual(pins.map(p=>p.extras.partId),['upright-1','upright-2']);
  for(const pin of pins){
    const {min,max}=inspected.model.accessors[pin.attributes.POSITION];
    assert.ok(Math.abs(1000*(max[0]-min[0])-17)<.002);
  }
});
test('texture grain follows the long face axis and photographs repeat at nominal physical size',()=>{
  for(const [finish,repeat,grain] of [['oak',1830,1],['plywood',500,0],['american-walnut',1000,0],['turkish-walnut',1000,0]]){
    const parts=buildWardrobe({...defaultWardrobe(),interiorFinish:finish,exteriorFinish:finish});
    const real=unpack(makeRealisticWardrobeGlb(parts,core,maps([finish])));
    for(const id of ['top','bay-1-door-1']){
      const index=parts.findIndex(p=>p.id===id),p=parts[index];
      const uvBytes=data(real,real.model.meshes[index].primitives[0].attributes.TEXCOORD_0);
      const uv=new Float32Array(uvBytes.buffer,uvBytes.byteOffset,uvBytes.byteLength/4);
      const along=p.width>p.height?1:3;
      assert.ok(Math.abs(Math.abs(uv[along*2+grain]-uv[grain])-Math.max(p.width,p.height)/repeat)<1e-5);
      assert.ok(Math.abs(uv[along*2+1-grain]-uv[1-grain])<1e-6);
    }
  }
});
test('missing or malformed material maps fail instead of silently replacing a wood finish',()=>{
  const parts=buildWardrobe({...defaultWardrobe(),exteriorFinish:'oak'}),textures=maps(['plywood','oak']);
  assert.throws(()=>makeRealisticWardrobeGlb(parts,core,new Map()),/WARDROBE_TEXTURE/);
  textures.get('oak').normal=new Uint8Array(4);
  assert.throws(()=>makeRealisticWardrobeGlb(parts,core,textures),/WARDROBE_TEXTURE/);
});

test('the preview room floor and rear wall meet the native cabinet and remain outside the manufacturing assembly',()=>{
  const surface=new URL('../mark-designer/web/showroom-materials/',import.meta.url);
  const read=name=>readFileSync(new URL(name,surface));
  const maps={
    wall:['../../../assets/cad-materials/wardrobe/room-limewash.jpg','white_plaster_02-normal.jpg','white_plaster_02-arm.jpg'].map(read),
    floor:['../../../assets/cad-materials/wardrobe/room-porcelain.jpg'].map(read)
  };
  const spec={...defaultWardrobe(),exteriorFinish:'matte-greige',interiorFinish:'matte-ivory'};
  for(const width of [1200,3600]){
    const parts=buildWardrobe({...spec,width}),original=structuredClone(parts),room={maps};
    const {model}=unpack(makeRealisticWardrobeGlb(parts,core,new Map(),true,room));
    const cabinetRoot=model.nodes[0],roomRoot=model.nodes.find(node=>node.name==='Fixed bedroom');
    assert.equal(roomRoot.extras.previewOnly,true);
    assert.ok(model.scenes[0].nodes.includes(model.nodes.indexOf(roomRoot)));
    assert.ok(!cabinetRoot.children.includes(model.nodes.indexOf(roomRoot)));
    const architecture=model.meshes[roomRoot.mesh].primitives;
    const bounds=material=>model.accessors[architecture.find(p=>model.materials[p.material].name===material).attributes.POSITION];
    const floor=bounds('Mark room / Porcelain floor'),plaster=bounds('Mark room / Mineral plaster');
    const base=model.accessors[model.meshes[parts.findIndex(p=>p.id==='base')].primitives[0].attributes.POSITION];
    const back=model.accessors[model.meshes[parts.findIndex(p=>p.id==='back')].primitives[0].attributes.POSITION];
    assert.equal(base.min[1],floor.min[1]);
    assert.equal(base.min[1],floor.max[1]);
    assert.equal(cabinetRoot.scale[2],-1);
    assert.ok(Math.abs(plaster.max[2]+back.min[2])<.00001,'outer cabinet back meets the room wall');
    const bed=bounds('Mark room / Suite upholstery'),quilt=bounds('Mark room / Suite duvet');
    const furnitureArea=room.bounds.obstacles.find(box=>box.maxX<room.bounds.cabinet.minX);
    assert.ok(furnitureArea,'the walk camera accounts for the upholstered suite');
    for(const fabric of [bed,quilt]){
      assert.ok(fabric.min[0]>=furnitureArea.minX&&fabric.max[0]<=furnitureArea.maxX);
      assert.ok(fabric.min[2]>=furnitureArea.minZ&&fabric.max[2]<=furnitureArea.maxZ);
    }
    assert.ok(room.bounds.cabinet.minX-furnitureArea.maxX>=.65,'clear aisle beside the wardrobe');
    assert.deepEqual(parts,original);
    assert.ok(Math.abs(room.bounds.cabinet.height-spec.height/1000)<.00001);
    assert.ok(room.bounds.right-room.bounds.left>width/1000);
  }
});

test('the ray renderer casts warm light onto wood below two distinct shelves',()=>{
  const spec={...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:'matte-ivory'};
  spec.bays=spec.bays.map(bay=>({...bay,doors:0}));
  spec.bays[1].led=true;spec.bays[1].ledMounts=['shelf-1','shelf-2'];
  const mesh=makeRealisticWardrobeGlb(buildWardrobe(spec),core,new Map());
  const env=readFileSync(new URL('../mark-designer/web/showroom-materials/studio_small_09_1k.hdr',import.meta.url));
  const runtime=readFileSync(new URL('../modules/cad/bedroom-photo-worker.mjs',import.meta.url),'utf8');
  const context=runInNewContext(runtime+'\n({render,readGeometry});',{self:{},TextDecoder,postMessage(){}});
  const tree=context.readGeometry(mesh.buffer,{});
  assert.equal(tree.spots.length,2);
  assert.ok(Math.abs(tree.spots[0].position[1]-tree.spots[1].position[1])>.1);
  const args={geometry:mesh.buffer,environment:env.buffer.slice(env.byteOffset,env.byteOffset+env.byteLength),images:{},width:48,height:48};
  const on=context.render(args);
  // Remove spot extensions without touching diffuser geometry, to isolate cast light.
  const {model,bin}=unpack(mesh);delete model.extensions.KHR_lights_punctual;
  const off=packRoomGlb(model,[{bytes:bin,offset:0}],bin.length);
  const ambient=context.render({...args,geometry:off.buffer});
  let brighter=0;
  for(let i=0;i<on.length;i+=4)if(on[i]>ambient[i]+5)brighter++;
  assert.ok(brighter>5,'warm light changes the pixels on nearby wood');
});

test('wardrobe LED temperatures round-trip by compartment and tint the strip and its spotlight',()=>{
  const spec={...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:'matte-ivory',led:true};
  spec.bays[1].ledTemperature=4000;spec.bays[2].ledTemperature=5000;
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  const parts=buildWardrobe(spec),topIndex=parts.findIndex(part=>part.id==='top');
  assert.deepEqual(parts[topIndex].previewLedFixtures.map(f=>f.temperature),[3000,4000,5000]);
  const {model}=unpack(makeRealisticWardrobeGlb(parts,core,new Map()));
  const diffusers=model.meshes[topIndex].primitives.filter(primitive=>primitive.extras?.accessory==='display-led')
    .map(primitive=>model.materials[primitive.material]);
  assert.deepEqual(diffusers.map(item=>item.name),['Warm LED diffuser','Neutral LED diffuser','Cool white LED diffuser']);
  const spots=model.extensions.KHR_lights_punctual.lights;
  for(let i=1;i<3;i++){
    assert.ok(diffusers[i].emissiveFactor[2]>diffusers[i-1].emissiveFactor[2]);
    assert.ok(spots[i].color[2]>spots[i-1].color[2]);
  }
  const zip=unzipSync(workshopZip(core,parts,spec,'LED'));
  const purchased=JSON.parse(strFromU8(zip['Purchased-accessories.json']));
  assert.deepEqual(purchased.filter(item=>item.temperatureK).map(item=>[item.item,item.temperatureK,item.bays]),
    [['warm-led-strip',3000,[1]],['neutral-led-strip',4000,[2]],['cool-white-led-strip',5000,[3]]]);
  spec.bays[2].led=false;
  assert.equal(parseWardrobeDesign(serializeWardrobeDesign(spec)).bays[2].ledTemperature,5000);
  assert.equal(buildWardrobe(spec).find(part=>part.id==='top').previewLedFixtures.length,2);
  spec.bays[2].ledTemperature=6500;
  assert.throws(()=>serializeWardrobeDesign(spec),RangeError);
});

test('LED profile follows each mounting face through an exploded right-angle return',async()=>{
  const {buildConfiguredWardrobe,defaultReturnWing}=await import('../modules/cad/bedroom-corner.mjs');
  const spec={...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:'matte-ivory',returnWing:defaultReturnWing()};
  const bay=spec.returnWing.bays[0];
  Object.assign(bay,{led:true,shelves:3,doors:0,ledMounts:['left','right','top','shelf-1']});
  const parts=buildConfiguredWardrobe(spec),top=parts.find(p=>p.id==='wing-top');
  for(const fixture of top.previewLedFixtures){
    assert.equal(fixture.profile,fixture.key==='top'?'angled':fixture.key.startsWith('shelf')?'surface':'recessed');
  }
  const side=parts.find(p=>p.id==='wing-upright-1');
  assert.ok(side.previewMountedLights.length>0);
  for(const f of side.previewMountedLights){
    const low=f.center[2]-f.length/2,high=low+f.length;
    for(const s of parts.filter(p=>p.id.startsWith('wing-bay-1-shelf-'))){
      const z=s.pose.origin[2];
      assert.ok(high<=z-1||low>=z+s.thickness+1,'channel clears the shelf end');
    }
  }
  const split=parts.map((p,i)=>({...p,previewExplodedBores:true,
    pose:{...p.pose,origin:p.pose.origin.map((v,k)=>v+(k+1)*(i+1)*7)}}));
  const extents=pieces=>{
    const {model}=unpack(makeRealisticWardrobeGlb(pieces,core,new Map()));
    return pieces.filter(p=>p.previewMountedLights).map(p=>{
      const mesh=model.meshes[pieces.indexOf(p)],wood=model.accessors[mesh.primitives[0].attributes.POSITION];
      const channel=mesh.primitives.find(q=>q.extras?.accessory==='led-profile');
      const lens=mesh.primitives.find(q=>q.extras?.accessory==='display-led');
      assert.ok(channel&&lens);assert.notEqual(channel.material,lens.material);
      const lamp=model.accessors[lens.attributes.POSITION];
      if(p.id==='wing-upright-1')assert.ok(Math.abs(lamp.min[2]-wood.min[2])<.001||Math.abs(lamp.min[2]-wood.max[2])<.001);
      return lamp.min.map((v,k)=>v-wood.min[k]);
    });
  };
  const installed=extents(parts),exploded=extents(split);
  installed.forEach((v,i)=>v.forEach((n,k)=>assert.ok(Math.abs(n-exploded[i][k])<.00001)));
  bay.ledProfile='imaginary';assert.throws(()=>serializeWardrobeDesign(spec));
});

test('room finish follows mixed facade area and exposed backing through the live mesh builder',()=>{
  function finish(open,glazed,backPanel){
    const spec={...defaultWardrobe(),exteriorFinish:'matte-ivory',interiorFinish:'matte-graphite'};
    for(const bay of spec.bays){
      if(open)bay.doors=0;
      else if(glazed)bay.leafMaterials=['aluminium'];
    }
    if(backPanel)spec.backPanel=backPanel;
    const room={preset:'adaptive',maps:{}};
    makeRealisticWardrobeGlb(buildWardrobe(spec),core,new Map(),true,room);
    return room.finish;
  }
  const rebate={type:'melamine-rebate-4.5',recessMm:5,overlapMm:10};
  assert.equal(finish(true,false,{...rebate,splitMode:'auto'}),finish(true,false,rebate));
  assert.equal(finish(false,false),'matte-ivory');
  assert.match(finish(true,false),/^#[0-9a-f]{6}$/);
  assert.notEqual(finish(false,true),finish(true,false));
});
