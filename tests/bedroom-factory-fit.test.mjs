import test from 'node:test';
import assert from 'node:assert/strict';
import {assessFactoryPart} from '../modules/cad/bedroom-factory-fit.mjs';

const panel=(width,height,thickness=18,bands=[])=>({width,height,cut:true,part:{type:'panel',thickness},bands});

test('Turanlar distinguishes cut height, interchangeable table variants and maxima',()=>{
  const assess=(width,thickness)=>assessFactoryPart('saw','Turanlar T-PE 433',panel(width,600,thickness));
  assert.equal(assess(2800,54).status,'within');
  assert.deepEqual(assess(3000,18).reasons,['table-variant']);
  assert.ok(assess(4201,18).reasons.includes('work-area'));
  assert.ok(assess(2000,55).reasons.includes('panel-thickness'));
  assert.equal(assessFactoryPart('saw','Turanlar T-PE 435',panel(4200,600,90)).status,'within');
});
test('bander checks feed size of each requested edge and flags optional pre-milling setup',()=>{
  const assess=(w,h,t,indices,m='Turanlar T-EB 601')=>assessFactoryPart('edge',m,panel(w,h,t,indices.map(index=>({index}))));
  assert.equal(assess(200,90,18,[0]).status,'within');
  assert.ok(assess(200,90,18,[0,1]).reasons.includes('feed-length'));
  assert.ok(assess(200,68,18,[0]).reasons.includes('feed-width'));
  assert.equal(assess(120,70,8,[0],'Turanlar T-EB 701').status,'within');
  assert.equal(assess(120,70,8,[0]).status,'outside');
  assert.equal(assess(120,70,47,[0]).status,'unverified');
  assert.equal(assess(120,70,51,[0]).status,'outside');
  assert.equal(assess(60,50,8,[]).status,'na');
  const angled=panel(500,200,18,[{length:55}]);angled.part.type='outline';
  assert.equal(assessFactoryPart('edge','Turanlar T-EB 701',angled).status,'outside');
});
test('AES considers both horizontal axes in a rotated panel and exact selected router model',()=>{
  const p=panel(3000,2000);
  assert.equal(assessFactoryPart('router','AES SUPER NOVA 2136',p).status,'within');
  assert.equal(assessFactoryPart('router','AES SUPER NOVA 2128',p).status,'outside');
  assert.equal(assessFactoryPart('router','AES SUPER NOVA 2136',panel(2150,2500)).status,'outside');
  assert.equal(assessFactoryPart('drill','AES SIRIUS',panel(2500,950)).status,'within');
  assert.equal(assessFactoryPart('drill','AES SIRIUS',panel(2500,951)).status,'outside');
});
test('SIRIUS enforces feed length, transverse size and board thickness in either orientation',()=>{
  const drill=(w,h,t)=>assessFactoryPart('drill','AES SIRIUS',panel(w,h,t));
  assert.deepEqual(drill(200,100,4.5).reasons,['feed-length','panel-thickness']);
  assert.equal(drill(80,250,6).status,'within');
  assert.equal(drill(250,80,70).status,'within');
  assert.deepEqual(drill(250,79,6).reasons,['feed-width']);
  assert.deepEqual(drill(250,100,71).reasons,['panel-thickness']);
});
test('a missing dimension, arbitrary machine or wrong station never yields a verified fit',()=>{
  assert.equal(assessFactoryPart('drill','AES SIRIUS',panel(NaN,800)).status,'unverified');
  assert.equal(assessFactoryPart('router','My router',panel(200,300)).status,'unverified');
  assert.equal(assessFactoryPart('drill','Turanlar T-PE 433',panel(200,300)).status,'unverified');
  assert.equal(assessFactoryPart('stock','',panel(200,300)).status,'na');
  assert.equal(assessFactoryPart('drill','AES SIRIUS',{cut:false}).status,'na');
});

test('a sloped or shaped panel fitting the nominal footprint still requires a feed and clamping datum',()=>{
  for(const part of [{type:'outline'},{type:'rounded'},{type:'panel',profile:'chamfer'}]){
    const card=panel(700,450,18,[{index:0,length:700}]);
    Object.assign(card.part,part);
    for(const [station,model] of [['drill','AES SIRIUS'],['edge','Turanlar T-EB 701']]){
      const fit=assessFactoryPart(station,model,card);
      assert.equal(fit.status,'unverified');assert.ok(fit.reasons.includes('feed-orientation'));
    }
    card.width=1100;card.height=1000;
    assert.equal(assessFactoryPart('drill','AES SIRIUS',card).status,'outside');
  }
});
