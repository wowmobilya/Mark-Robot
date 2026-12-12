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
test('local team review labels only the selected messages, preserves order and never fabricates sizes',()=>{
  const convert=require('../modules/chat/smart-measures.js').convert;
  const rows=[
    {id:'4',text:'المقاس ١٢٠ × ٦٠ سم',author:'سارة'},
    {id:'5',text:'موعد التسليم؟',author:'طارق'},
    {id:'6',text:'120 × 60',author:'T'}
  ];
  const result=work.review(rows,'ar',convert);
  assert.deepEqual(result.map(m=>m.id),['4','5','6']);
  assert.equal(result[0].conversion,'120 × 60 cm = 1200 × 600 mm');
  assert(result[0].tags.includes('measurements'));
  assert(result[1].tags.includes('appointment')&&result[1].tags.includes('open-questions'));
  assert.equal(result[2].conversion,'');
  assert.deepEqual(work.review(Array(13).fill(rows[0]),'ar',convert),[]);
  assert.deepEqual(work.review([],'ar',convert),[]);
});
test('selected-message preview is all-or-nothing and cannot include a record outside this brief',async()=>{
  let rows=['1','2','3'],allowed=true;
  const generations=[],records=['1','3'];
  const source=work.createSource({roomId:'fixture',lang:()=> 'ar',allowed:()=>allowed,records,id:()=> 'id',request:async(action,payload)=>{
    if(action==='assistant.status')return {provider:{configured:true},sources:{chat:true}};
    if(action==='assistant.inspect')return {fingerprint:'fp',rows:rows.map((record,i)=>({source:'chat',record,text:'Message '+record,ref:'E'+(i+1)}))};
    generations.push(payload);
    return {fingerprint:'fp',answer:{notes:[{summary:'test',refs:['E3']}]}};
  }});
  records.push('2');
  const preview=await source.load();
  assert.deepEqual(preview.evidence.map(row=>row.ref),['E1','E3']);
  assert.equal(source.reference('E2'),undefined);
  await assert.rejects(source.analyze({actionId:'conflicts',selectedRefs:['E2']}),{code:'INVALID_ASSISTANT_INPUT'});
  assert.equal(generations.length,0);
  await source.analyze({actionId:'call-brief',selectedRefs:['E3']});
  assert.deepEqual(generations[0].refs,['E3']);
  for(rows of [['2','3'],['1','1','2'],['3','1','1']]){
    assert.deepEqual(await source.load(),{evidence:[],aiAvailable:false,incomplete:true});
    await assert.rejects(source.analyze({actionId:'conflicts',selectedRefs:['E1']}),{code:'AI_EVIDENCE_CHANGED'});
  }
  assert.equal(generations.length,1);
  allowed=false;
  await assert.rejects(source.analyze({actionId:'brief',selectedRefs:['E3']}),{code:'ACCESS_DENIED'});
});
