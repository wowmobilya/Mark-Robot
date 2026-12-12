'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const work=require('../modules/chat/work-center.js');
const modes=['call-brief','changes','conflicts','before-production'];
test('WOW team tools are localized, scoped and grounded in selected sources',async()=>{
  assert.equal(work.actions.length,24);
  assert.equal(work.wowActions.length,28);
  for(const mode of modes){
    const entry=work.wowActions.find(v=>v.id===mode);
    assert.equal(new Set(entry.label).size,5);
    assert(entry.focus.length<=240);
    for(const lang of ['ar','en','fr','tr','ru']){
      const text=work.prepare(mode,lang).notes[0].text;
      assert(text.includes('☐')&&!text.includes('undefined'));
    }
    const calls=[];let allowed=true;
    const source=work.createSource({roomId:'fixture',lang:()=>'ar',allowed:()=>allowed,id:()=>mode,request:async(name,payload)=>{
      calls.push({name,payload});
      if(name==='assistant.status')return {provider:{configured:true},sources:{chat:true}};
      if(name==='assistant.inspect')return {fingerprint:'v1',rows:[
        {source:'chat',ref:'A',text:'one source'},{source:'chat',ref:'B',text:'private'},
        {source:'chat',ref:'C',text:'gone',expiresAt:'2000-01-01T00:00:00Z'}
      ]};
      return {fingerprint:'v1',answer:{notes:[{summary:'test',refs:['A']}]}};
    }});
    const sample=await source.load();
    assert.equal(sample.evidence.length,2);
    for(const selectedRefs of [[],['C'],['A','missing']]){
      await assert.rejects(source.analyze({actionId:mode,selectedRefs}));
    }
    assert.equal(calls.length,2);
    await source.analyze({actionId:mode,selectedRefs:['A']});
    assert.equal(calls[2].name,'assistant.generate');
    assert.deepEqual(calls[2].payload.refs,['A']);
    assert.equal(calls[2].payload.focus,entry.focus);
    assert.doesNotMatch(JSON.stringify(calls[2]),/one source|private/);
    allowed=false;
    await assert.rejects(source.analyze({actionId:mode,selectedRefs:['A']}),{code:'ACCESS_DENIED'});
    assert.equal(calls.length,3);
  }
});
test('local reply suggestions are bounded templates, never copied instructions',()=>{
  for(const [value,lang,word] of [['موعد التسليم','ar','ساعة'],['Need a price','en','model'],['montaj','tr','Montaj'],['couleur','fr','couleur'],['монтаж','ru','монтаж']]){
    const result=work.replyIdeas(value+' <img>',''+lang);
    assert(result[0].includes(word));
    assert(!result.join('').includes('<img>'));
  }
  assert.deepEqual(work.replyIdeas('hello','en'),[]);
  assert.deepEqual(work.replyIdeas('quote'.repeat(600),'en'),[]);
  assert.equal(work.replyIdeas('damage for delivery with wrong dimensions and price','en').length,2);
});
