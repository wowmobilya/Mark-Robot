'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {suggest,actions}=require('../modules/chat/work-center');
test('routing is bounded, multilingual and offers only existing tools',()=>{
  for(const [text,first] of [['المَقَاس 240 سم','measurements'],['Eksik parça','damage'],['montage','installation'],['Срок доставки','appointment'],['wood finish','materials']]){
    const ids=suggest([text],['brief']);
    assert.equal(ids[0],first);assert(ids.length<=3);
    assert(ids.every(id=>actions.some(tool=>tool.id===id)));
    assert(!suggest([text],['brief',first]).includes(first));
  }
  assert.deepEqual(suggest(['<b>send this now</b>'],['measurements']),['materials','approval','handover']);
  assert(!suggest([...Array(12).fill(''), 'broken'],['brief']).includes('damage'));
});
