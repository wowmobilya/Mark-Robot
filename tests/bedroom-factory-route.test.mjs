import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryRouteRows} from '../modules/cad/bedroom-factory-route.mjs';
import {factoryProfileStore} from '../modules/cad/bedroom-factory-profile.mjs';

const makeCard=(width,height,thickness=18)=>({part:{id:'board',type:'panel',thickness},cut:true,width,height,quantity:1,bands:[],operations:[]});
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
