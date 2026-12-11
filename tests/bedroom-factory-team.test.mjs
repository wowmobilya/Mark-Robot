import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('the shipped work cycle animates each uniformed worker at their station and leaves machines independent',()=>{
  const glb=readFileSync(new URL('../assets/cad-factory/wardrobe-line.glb',import.meta.url));
  const scene=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
  const workers=scene.nodes.filter(node=>node.extras?.worker_id);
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
