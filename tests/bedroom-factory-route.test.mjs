import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryRouteRows,routeForCard} from '../modules/cad/bedroom-factory-route.mjs';
import {factoryInspectionPart} from '../modules/cad/bedroom-factory-workpiece.mjs';
import {factoryProfileStore} from '../modules/cad/bedroom-factory-profile.mjs';
import {equipmentReview} from '../modules/cad/bedroom-factory-setup.mjs';
import {factoryPlaybackRoute,factoryLineGlb} from '../modules/cad/bedroom-factory-playback.mjs';
import {readFileSync} from 'node:fs';

const makeCard=(width,height,thickness=18)=>({part:{id:'board',type:'panel',thickness},cut:true,width,height,quantity:1,bands:[],operations:[]});
test('setup recommends only equipment covering all required parts without overwriting a named vendor',()=>{
  const stage={id:'saw',mode:'in-house',machine:''};
  const group=[makeCard(500,1250),makeCard(3100,900)];
  assert.deepEqual(equipmentReview(stage,group),{status:'missing',suggestion:'Turanlar T-PE 435'});
  assert.equal(equipmentReview(stage,[...group,makeCard(4700,900)]).suggestion,'');
  assert.equal(equipmentReview(stage,[]).status,'na');
  assert.equal(equipmentReview({...stage,mode:'external'},group).suggestion,'');
  assert.deepEqual(equipmentReview({...stage,machine:'Anadolu'},group),{status:'unverified',suggestion:''});
  assert.equal(equipmentReview({...stage,machine:'Turanlar T-PE 433'},[makeCard(400,1000,68)]).status,'outside');
  const route=factoryPlaybackRoute(makeCard(4700,980),factoryProfileStore({}).getActive());
  assert.deepEqual(route.map(s=>s.id),['stock','saw','assembly','quality','pack']);
  assert.equal(route[1].status,'outside');
  const profile=factoryProfileStore({}).getActive();
  assert.equal(factoryPlaybackRoute(group[0],profile)[1].suggested,true);
  profile.stations[1].mode='external';
  const outsourced=factoryPlaybackRoute(group[0],profile)[1];
  assert.equal(outsourced.machine,'');assert.equal(outsourced.suggested,false);
});

test('factory adds one board mesh and two clips, retaining worker animation and exact stock dimensions',()=>{
  const src=readFileSync(new URL('../assets/cad-factory/wardrobe-line.glb',import.meta.url));
  const parse=b=>JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  const previous=parse(src),bytes=Buffer.from(factoryLineGlb(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),[makeCard(500,2040),makeCard(1280,420,8)]));
  const model=parse(bytes),bin=28+bytes.readUInt32LE(12);
  assert.equal(model.meshes.length,previous.meshes.length+1);
  assert.equal(model.animations.length,previous.animations.length+2);
  assert.deepEqual(model.animations[0],previous.animations[0]);
  for(const id of ['saw','router','drill']){
    const mesh=model.meshes[model.nodes.find(n=>n.name===id).mesh];
    assert.ok(mesh.primitives.length>1&&!mesh.primitives.some(p=>model.materials[p.material].name==='oak'));
  }
  const clip=model.animations.find(a=>a.name==='blank-scale'),attr=model.accessors[clip.samplers[0].output];
  const data=new Float32Array(bytes.buffer,bytes.byteOffset+bin+model.bufferViews[attr.bufferView].byteOffset,attr.count*3);
  assert.deepEqual([...data.slice(0,9)].map(n=>Math.round(n*1000)),[0,0,0,2040,18,500,1280,8,420]);
});
test('inspection follows reordered drilling, preserves source features and delays outline cuts until routing',()=>{
  const profile=factoryProfileStore({}).getActive();
  [profile.stations[3],profile.stations[4]]=[profile.stations[4],profile.stations[3]];
  const card=makeCard(960,575);
  const drill={face:'bottom',x:45,y:80,diameter:5,depth:10};
  Object.assign(card.part,{pose:{origin:[135,20,500],rotation:[0,0,0]},drilling:[drill],
    rearRebate:{face:'bottom',edge:'yMax',recessMm:5,overlapMm:10}});
  card.operations.push({...drill,setup:'back'});
  const saved=structuredClone(card);
  const inspect=stage=>{
    const route=routeForCard(card,profile).map(s=>s.id);
    return factoryInspectionPart(card,route.slice(0,route.indexOf(stage)+1));
  };
  assert.equal(inspect('saw').drilling,undefined);
  assert.equal(inspect('drill').rearRebate,undefined);
  assert.deepEqual(inspect('drill').drilling,[drill]);
  assert.deepEqual(inspect('router').rearRebate,saved.part.rearRebate);
  assert.deepEqual(inspect('router').drilling,[drill]);
  assert.deepEqual(card,saved);
  delete card.part.rearRebate;
  Object.assign(card.part,{type:'outline',points:[[0,0],[960,60],[960,575],[0,575]]});
  assert.equal(inspect('stock').type,'panel');
  assert.equal(inspect('router').drilling,undefined);
  assert.deepEqual(inspect('drill').points,card.part.points);
  assert.throws(()=>factoryInspectionPart({...card,purchaseOnly:true},['stock']),RangeError);
});
function sawResult(card,machine='',mode='in-house'){
  const profile=factoryProfileStore({}).getActive();
  Object.assign(profile.stations.find(s=>s.id==='saw'),{machine,mode});
  const [keys,...rows]=factoryRouteRows([card],profile);
  const row=rows.find(r=>r[keys.indexOf('İstasyon')]==='Ebatlama');
  return Object.fromEntries(keys.map((k,i)=>[k,row[i]]));
}

test('factory dispatch distinguishes recommended candidates, assigned equipment and rejected dimensions for each actual part',()=>{
  const saw=sawResult(makeCard(600,2100));
  assert.equal(saw['Makine / tezgâh'],'');
  assert.equal(saw['Önerilen makine (atanmamış)'],'Turanlar T-PE 433');
  assert.match(saw['Öneri kapasite kontrolü'],/içinde/);
  const second=sawResult(makeCard(700,3100));
  assert.equal(second['Önerilen makine (atanmamış)'],'Turanlar T-PE 435');
  const manual=sawResult(makeCard(600,2100),'Taşeron 1','external');
  assert.equal(manual['Makine / tezgâh'],'Taşeron 1');assert.equal(manual.Uygulama,'Dış hizmet');
  assert.ok(!manual['Önerilen makine (atanmamış)']&&!manual['Öneri kapasite kontrolü']);
  const oversize=sawResult(makeCard(5200,800));
  assert.ok(!oversize['Önerilen makine (atanmamış)']);assert.match(oversize['Öneri kapasite kontrolü'],/dışında/);
});
