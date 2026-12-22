'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {start}=require('./fixtures/admin-smart.cjs');
const {answer,topics}=require('../platform/assistant/guide-help.js');

const greetings={
  ar:'يا مارك ربوت مين صممك؟',en:'Hey Mark Robot, who created you?',
  tr:'Mark Robot, seni kim geliştirdi?',fr:'Bonjour Mark Robot, qui t’a créé ?',
  ru:'Mark Robot, кто тебя создал?'
};
test('the founder guide recognizes its spoken name in each language',()=>{
  for(const [language,question] of Object.entries(greetings)){
    const creator=topics(language).find(t=>t.id==='creator');
    assert.equal(answer(question,language),creator.answer);
    assert.match(creator.answer,language==='ar'?/مارك ربوت/:/Mark Robot/);
    assert.doesNotMatch(creator.answer,/واو رو?بوت|WOW Robot/iu);
  }
  assert.equal(answer('يا مارك روبوت كيف بضيف شركة؟','ar'),topics('ar').find(t=>t.id==='create-company').answer);
});
