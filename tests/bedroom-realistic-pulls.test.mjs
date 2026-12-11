import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {inspectBay} from '../modules/cad/bedroom-models.mjs';
import {finishes} from '../cad-materials.mjs';

function render(parts){
  const glb=makeRealisticWardrobeGlb(parts,core,new Map());
  const length=new DataView(glb.buffer).getUint32(12,true),bin=glb.subarray(28+length);
  const model=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+length)));
  function vec3(id){
    const a=model.accessors[id],v=model.bufferViews[a.bufferView];
    const floats=new Float32Array(bin.buffer,bin.byteOffset+v.byteOffset,a.count*3);
    return Array.from({length:a.count},(_,i)=>floats.slice(i*3,i*3+3));
  }
  return {model,vec3};
}
function satinWardrobe(finish){
  const spec={...defaultWardrobe(),exteriorFinish:finish,interiorFinish:finish};
  spec.bays[0].doors=2;
  return buildWardrobe(spec);
}
test('satin fronts keep catalogue colour in linear light and render without any image dependencies',()=>{
  for(const key of ['matte-greige','matte-ivory','matte-graphite']){
    const {model}=render(satinWardrobe(key)),pbr=model.materials.find(m=>m.name===key).pbrMetallicRoughness;
    const encoded=pbr.baseColorFactor.slice(0,3).map(c=>Math.round((c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055)*255).toString(16).padStart(2,'0')).join('');
    assert.equal('#'+encoded,finishes[key].color);
    assert.equal(pbr.roughnessFactor,finishes[key].roughness);
    assert.equal(pbr.metallicFactor,0);assert.equal(model.images.length,0);
  }
});
const subtract=(a,b)=>Array.from(a,(n,i)=>n-b[i]);
const unit=v=>v.map(n=>n/Math.hypot(...v));
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
test('metal pulls keep their handed free-edge placement and projection when the actual door opens',()=>{
  const stock=satinWardrobe('matte-greige'),before=JSON.stringify(stock);
  const measured=[];
  for(const open of [false,true]){
    const parts=inspectBay(stock,0,{doors:open}),asset=render(parts);
    let doors=0;
    for(const [i,p] of parts.entries()){
      const mesh=asset.model.meshes[i];
      if(!/^bay-\d+-door-[12]$/.test(p.id)){assert.equal(mesh.primitives.length,1);continue;}
      doors++;
      const [panel,pull]=mesh.primitives;
      assert.equal(pull.extras.accessory,'display-pull');assert.equal(pull.extras.partId,p.id);
      assert.equal(asset.model.materials[pull.material].pbrMetallicRoughness.metallicFactor,1);
      const cap=asset.vec3(panel.attributes.POSITION),origin=cap[4],axisX=unit(subtract(cap[5],origin)),axisOut=unit(subtract(cap[4],cap[0]));
      const points=asset.vec3(pull.attributes.POSITION).map(v=>subtract(v,origin));
      const xs=points.map(v=>1000*dot(v,axisX)),out=points.map(v=>1000*dot(v,axisOut));
      const actual=(Math.min(...xs)+Math.max(...xs))/2;
      assert.ok(Math.abs(actual-(p.id.endsWith('-2')?38:p.width-38))<.001);
      assert.ok(Math.abs(Math.max(...out)-42)<.001);assert.ok(Math.abs(Math.min(...out)+.35)<.001);
      assert.ok(asset.vec3(pull.attributes.NORMAL).every(v=>Math.abs(Math.hypot(...v)-1)<1e-5));
      if(p.id==='bay-1-door-2')measured.push(axisOut);
    }
    assert.equal(doors,4);
  }
  assert.ok(Math.abs(dot(measured[0],measured[1]))<1e-5);
  assert.equal(JSON.stringify(stock),before);
});
test('machined door fronts retain their pull and reed datums in both assembled poses',()=>{
  const parts=satinWardrobe('matte-greige');
  const id=parts.find(p=>/bay-1-door-/.test(p.id)).id;
  for(const open of [false,true]){
    const posed=inspectBay(parts,0,{doors:open}).map(p=>p.id===id?{...p,frontDetail:'ribbed'}:p);
    const reference=render(posed);
    const machined=render(posed.map(p=>p.id===id?{...p,previewHardware:true,drilling:[
      {x:22.5,y:120,face:'bottom',role:'hinge-cup',diameter:35,depth:13}
    ]}:p));
    for(const tag of ['reeded-front','display-pull']){
      const vertices=asset=>{
        const mesh=asset.model.meshes[posed.findIndex(p=>p.id===id)];
        return asset.vec3(mesh.primitives.find(p=>p.extras?.accessory===tag).attributes.POSITION);
      };
      const a=vertices(reference),b=vertices(machined);
      assert.equal(a.length,b.length);
      assert.ok(a.every((pt,i)=>pt.every((n,k)=>Math.abs(n-b[i][k])<0.000001)),tag);
    }
  }
});
