import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {readAssembly,renderAssembly,partDefaults,defaults} from '../cad-arc01-project.mjs';
const root=new URL('../workshop-models/MUATAZ-ARC-01/',import.meta.url);
const model=JSON.parse(readFileSync(new URL('data/manifest.json',root)));
const bytes=readFileSync(new URL('preview/muataz-arc-01-project.glb',root));
const assembly=readAssembly(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const part=model.parts.find(p=>p.part_id==='W01');
const source=partDefaults(assembly.gltf,part);
const stage=model.stages.find(s=>s.id==='01_wood_parts');
async function changed(edits){
 const {file}=renderAssembly(assembly,model,{...defaults(model),edits:{W01:{...source,...edits}}},stage);
 return readAssembly(await file.arrayBuffer()).gltf;
}
function material(gltf){
 const node=gltf.nodes.find(n=>n.name==='W01');
 return gltf.materials[gltf.meshes[node.mesh].primitives[0].material];
}
test('moving a part keeps all source materials byte-for-byte and avoids adding duplicate finishes',async()=>{
 const result=await changed({offset:[12,0,0]});
 assert.deepEqual(result.materials,assembly.gltf.materials);
 assert.deepEqual(material(result),material(assembly.gltf));
});
test('renaming a finish preserves its original calibrated color without an eight-bit conversion',async()=>{
 const result=await changed({material:'Custom oak lot 22'});
 assert.deepEqual(material(result),{...material(assembly.gltf),name:'Custom oak lot 22'});
});
