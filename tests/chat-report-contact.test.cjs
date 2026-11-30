'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {topic,answer}=require('../modules/chat/report-contact');
const parts=['2026-11-30','Sales: 12.03 USD','Payments: 5 USD','Refunds: 0 USD'];
let offset=0;
const snap={reportComplete:true,narration:parts.join(' '),summarySegmentIndexes:[1,2,3],narrationSegments:parts.map(text=>{const start=offset;offset+=text.length+1;return{text,start,end:offset-1};})};
test('company report replies copy only exact issued segments, preserve currency and reject incomplete sources',()=>{
 assert.equal(answer(snap,'sales'),parts.slice(0,2).join('\n'));
 assert.equal(answer(snap,'payments'),[parts[0],parts[2],parts[3]].join('\n'));
 assert.equal(answer({...snap,reportComplete:false},'sales'),null);
 assert.equal(answer({...snap,narration:'changed'},'sales'),null);
 assert.equal(answer(snap,'cash'),null);
});
test('local follow-up matching rejects forecasts, named breakdowns and alternative periods',()=>{
 assert.equal(topic('كم كانت مبيعات اليوم؟'),'sales');
 assert.equal(topic('What are the daily sales today?'),'sales');
 for(const q of ['مبيعات أحمد','ما مبيعات 2024؟','sales last month','هل ستزيد المبيعات؟','give me a client phone number',''])assert.equal(topic(q),null);
});

test('Syrian follow-ups use the last issued section and do not guess other dates or forecasts',()=>{
 const {followUp}=require('../modules/chat/report-contact.js');
 assert.equal(followUp('مارك، قديش بعنا اليوم؟',null),'sales');
 assert.equal(followUp('واللي بعده','sales'),'payments');
 assert.equal(followUp('عيدلي','payments'),'payments');
 assert.equal(followUp('كمل',null),null);
 assert.equal(followUp('قديش رح نبيع بكرا','sales'),null);
});