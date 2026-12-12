import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const glb=readFileSync(new URL('../assets/cad-factory/wardrobe-line.glb',import.meta.url));
const scene=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
const workers=scene.nodes.filter(node=>node.extras?.worker_id);

test('each worker has independent facial geometry, matching skin maps and unobstructed irises',()=>{
  const portraits=new Set();
  for(const worker of workers){
    const parts=suffix=>scene.meshes[scene.nodes.find(n=>n.name===worker.name+'-'+suffix).mesh].primitives;
    const face=parts('face');
    portraits.add(face[0].attributes.POSITION);
    for(const primitive of [...face,...parts('left-hand'),...parts('right-hand')]){
      assert.ok(face.some(p=>p.material===primitive.material));
      assert.ok(scene.materials[primitive.material].pbrMetallicRoughness.baseColorTexture);
      assert.ok(Number.isInteger(primitive.attributes.COLOR_0),'complexion must use the rendered color channel');
    }
    // The opaque cornea island on the source texture covered both irises.
    // glTF flips the vertical UV axis relative to Blender.
    for(const primitive of parts('high-poly')){
      const uv=scene.accessors[primitive.attributes.TEXCOORD_0],view=scene.bufferViews[uv.bufferView];
      assert.equal(uv.componentType,5126);
      const start=28+glb.readUInt32LE(12)+(view.byteOffset??0)+(uv.byteOffset??0);
      for(let i=0;i<uv.count;i++){
        const pos=start+i*(view.byteStride??8);
        assert.ok(glb.readFloatLE(pos)<.84||glb.readFloatLE(pos+4)<.84,worker.name);
      }
    }
  }
  assert.equal(portraits.size,workers.length);
});

test('the shipped work cycle animates each uniformed worker at their station and leaves machines independent',()=>{
  assert.deepEqual(workers.map(n=>n.extras.station).sort(),['assembly','pack','quality','router','stock']);
  assert.equal(workers.filter(n=>n.extras.headwear==='fitted hijab').length,2);
  const clip=scene.animations.find(a=>a.name==='work-cycle');
  assert.ok(clip);
  const animated=new Set(clip.channels.map(c=>c.target.node));
  const crewNodes=new Set();
  for(const worker of workers){
    const children=[scene.nodes.indexOf(worker)];
    for(let i=0;i<children.length;i++)children.push(...(scene.nodes[children[i]].children??[]));
    assert.ok(children.some(id=>animated.has(id)),worker.extras.task);
    children.forEach(id=>crewNodes.add(id));
  }
  for(const id of animated)assert.ok(crewNodes.has(id),'a moving joint belongs to a worker');
  for(const [id,node] of scene.nodes.entries()){
    if(node.mesh===undefined)continue;
    for(const primitive of scene.meshes[node.mesh].primitives){
      assert.equal(scene.materials[primitive.material].name.startsWith('worker-'),crewNodes.has(id),node.name);
    }
  }
});
