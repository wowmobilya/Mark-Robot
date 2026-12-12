import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryRouteRows,routeForCard} from '../modules/cad/bedroom-factory-route.mjs';
import {factoryInspectionPart} from '../modules/cad/bedroom-factory-workpiece.mjs';
import {factoryProfileStore} from '../modules/cad/bedroom-factory-profile.mjs';

const makeCard=(width,height,thickness=18)=>({part:{id:'board',type:'panel',thickness},cut:true,width,height,quantity:1,bands:[],operations:[]});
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
