import test from 'node:test';
import assert from 'node:assert/strict';
import {recommendFactoryMachine} from '../modules/cad/bedroom-factory-auto.mjs';

const saws=['Turanlar T-PE 433','Turanlar T-PE 435'];
const panel=(width,height,thickness)=>({width,height,part:{type:'panel',thickness},cut:true,bands:[]});

test('automatic candidates follow the actual part, including rejected or unknown setups',()=>{
  assert.equal(recommendFactoryMachine('saw',panel(2400,550,18),saws).machine,saws[0]);
  assert.equal(recommendFactoryMachine('saw',panel(3100,550,18),saws).machine,saws[1]);
  const unknown= recommendFactoryMachine('saw',panel(3100,550,18),[saws[0]]);
  assert.equal(unknown.machine,'');
  assert.deepEqual(unknown.assessment.reasons,['table-variant']);
  const excessive=recommendFactoryMachine('saw',panel(4500,550,18),saws);
  assert.equal(excessive.machine,'');
  assert.equal(excessive.assessment.status,'outside');
  assert.deepEqual(excessive.assessment.reasons,['work-area']);
  assert.equal(recommendFactoryMachine('pack',panel(400,550,18)).assessment.status,'na');
  assert.equal(recommendFactoryMachine('stock',{cut:false},saws).machine,'');
});
