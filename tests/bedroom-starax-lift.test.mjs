import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {staraxLift,staraxLiftFit,staraxLiftLayout,staraxLiftGeometry} from '../modules/cad/bedroom-starax-lift.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';

test('S-6014-G uses clear bay dimensions and the minimum installation depth in the mounting instruction',()=>{
  const fit=(width,depth=320,height=900)=>staraxLiftFit({width,depth,height});
  for(const width of [850,1000,1150])assert.equal(fit(width).ok,true);
  for(const width of [849.99,1150.01])assert.equal(fit(width).reason,'width');
  assert.equal(fit(950,319.99).reason,'depth');
  assert.equal(fit(950,450,899.99).reason,'height');
  assert.equal(fit(NaN).reason,'dimensions');
  assert.equal(staraxLift.depth,290);
  assert.equal(staraxLift.sku,'S-6014-G');
  assert.equal(staraxLift.retailerSku,'STMS.6014.G');
  assert.throws(()=>staraxLiftGeometry(840));
});

test('telescoping rail, recessed paired housings and centre pull fit the complete stored assembly',()=>{
  for(const width of [850,960,1150]){
    const g=staraxLiftGeometry(width),layout=staraxLiftLayout(width);
    assert.equal(layout.pull.start[0],width/2);
    for(const s of g){
      assert.ok(s.indices.every(i=>Number.isInteger(i)&&i>=0&&i<s.positions.length/3));
      assert.ok(s.positions.every(Number.isFinite)&&s.normals.every(Number.isFinite));
      for(let i=0;i<s.positions.length;i+=3){
        const [x,y,z]=s.positions.slice(i,i+3);
        assert.ok(x>=-.001&&x<=width+.001&&y>=-.001&&y<=290.001&&z>=-.001&&z<=900.001,s.part);
        assert.ok(Math.abs(Math.hypot(...s.normals.slice(i,i+3))-1)<.0001);
      }
    }
    const exterior=(part,func)=>func(...g.find(s=>s.part===part).positions.filter((_,i)=>i%3===0));
    assert.equal(exterior('housing-left',Math.min),0);
    assert.equal(exterior('housing-right',Math.max),width);
  }
});

test('the purchased kit renders as three PBR batches with the correct handed poses on either run',()=>{
  const panel=(id,x,angle)=>({id,name:id,type:'panel',width:1000,height:290,thickness:900,quantity:1,
    material:'Starax',finish:'aluminium',fabrication:false,pose:{origin:[x,45,180],rotation:[0,0,angle]}});
  const parts=[panel('bay-2-starax-lift',10,0),panel('wing-bay-1-starax-lift',1500,-90)];
  const glb=makeRealisticWardrobeGlb(parts,core,new Map()),size=new DataView(glb.buffer,glb.byteOffset).getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+size)));
  for(const [i,p] of parts.entries()){
    const primitives=model.meshes[i].primitives;
    assert.equal(primitives.length,3);
    assert.ok(primitives.every(s=>s.extras?.accessory==='starax-lift'&&s.extras.partId===p.id));
    assert.deepEqual(new Set(primitives.map(s=>model.materials[s.material].name)),new Set(['Starax chromed steel','Starax grey','Starax dark grip']));
    const pos=primitives.map(s=>model.accessors[s.attributes.POSITION]);
    const spans=[0,1,2].map(k=>Math.max(...pos.map(a=>a.max[k]))-Math.min(...pos.map(a=>a.min[k])));
    const [wide,narrow]=i?[2,0]:[0,2];
    assert.ok(Math.abs(spans[wide]-1)<.00001&&Math.abs(spans[narrow]-.29)<.00001);
    assert.ok(spans[1]>.899&&spans[1]<=.901);
  }
});
