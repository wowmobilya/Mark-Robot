'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const copy=require('../mark-help-copy.js');
const scripts=require('../docs/research/mark-help-arabic-scripts.json');

test('every topic has beginner guidance and an actionable next step in all five interface languages',()=>{
  assert.ok(copy.topics.length>=19);
  for(const topic of copy.topics){
    const summaries=new Set(),nextSteps=new Set();
    for(const locale of ['ar','en','tr','fr','ru']){
      const guide=copy.guide(topic,locale);
      for(const key of ['title','summary','next'])assert.ok(guide[key].trim(),topic+' '+locale+' '+key);
      if(topic==='cad')assert.equal(guide.title,locale==='ar'?'مارك كاد':'Mark CAD');
      summaries.add(guide.summary);nextSteps.add(guide.next);
    }
    assert.equal(summaries.size,5,topic+' localized summaries');
    assert.equal(nextSteps.size,5,topic+' localized next steps');
  }
});
test('unknown input and private error messages cannot become guide copy',()=>{
  for(const code of ['invoice 123','__proto__','constructor',{},undefined]){
    const guide=copy.guide('private customer','en',code);
    assert.equal(guide.topic,'onboarding');assert.equal(guide.recovery,null);
  }
  assert.match(copy.guide('workflowDesign','en','CYCLE').recovery,/cycle/);
  assert.match(copy.guide('materialTotals','en','CATALOG_LINK_REQUIRED').recovery,/catalog material/);
  assert.match(copy.guide('invoices','en','ACCESS_DENIED').recovery,/workspace/);
  assert.equal(copy.locale('ar-SY'),'ar');
  assert.equal(copy.topicForPage('page-manufacturing'),'manufacturing');
  assert.equal(copy.topicForPage('page-gallery-orders'),'gallery');
  assert.equal(copy.topicForPage('page-cad'),'cad');
  assert.match(copy.guide('cad','en').detail,/DXF/i);
  assert.equal(copy.topicForPage('/external?secret'),'onboarding');
});
test('recording scripts use bounded static Arabic text and supported guide IDs',()=>{
  assert.equal(scripts.voice,'Mark - Natural Conversations');
  assert.deepEqual(Object.keys(scripts.scripts),['onboarding','workflowDesign','workflowRules','materials','materialTotals','runs','cad']);
  for(const [topic,text] of Object.entries(scripts.scripts)){
    assert.ok(copy.topics.includes(topic));
    assert.ok(text.split(/\s+/).length>=50 && text.split(/\s+/).length<=100);
    assert.match(text,/\p{Script=Arabic}/u);
    assert.ok(!text.includes('{'));
  }
});

test('released guide catalog pins every exact script to intact original-provider MP3 bytes',()=>{
  const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
  const manifest=require('../assets/mark-help/metadata.json');
  assert.equal(manifest.voice,scripts.voice);assert.equal(manifest.voiceId,224932);
  assert.equal(manifest.engine,'Eleven v3 via Artlist');assert.equal(manifest.locale,'ar');
  assert.equal(manifest.stability,0.5);assert.equal(manifest.voiceEffect,'NONE');
  assert.deepEqual(Object.keys(manifest.clips).sort(),Object.keys(scripts.scripts).sort());
  for(const [topic,clip] of Object.entries(manifest.clips)){
    assert.equal(clip.text,scripts.scripts[topic]);
    assert.equal(clip.path,'assets/mark-help/ar-'+topic+'.mp3');
    const bytes=fs.readFileSync(path.join(__dirname,'..',clip.path));
    assert.equal(clip.bytes,bytes.length);
    assert.equal(clip.sha256,crypto.createHash('sha256').update(bytes).digest('hex'));
    assert.match(clip.generationId,/^[a-f0-9-]{36}$/i);
  }
});
