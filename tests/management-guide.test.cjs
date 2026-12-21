'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const file=require.resolve('../management/guide.js');
const {topics,answer,isActive}=require(file);
test('independent public knowledge for all four apps in five languages',()=>{
  const ids=topics('ar').map(row=>row.id);
  for(const id of ['creator','management','accounting','showroom','wow-chat'])assert.ok(ids.includes(id));
  assert.equal(isActive(),false);
  for(const lang of ['ar','en','tr','fr','ru']){
    const rows=topics(lang);
    assert.deepEqual(rows.map(row=>row.id),ids);
    for(const row of rows){
      assert.match(row.id,/^[a-z-]+$/);
      assert.equal(answer(row.title,lang),row.answer,row.id+' '+lang);
      assert.doesNotMatch(row.answer,/إدارة مارك|Mark Admin|تفعيل حساب المالك|console|https?:|@/);
    }
    rows[0].answer='new value';
    assert.notEqual(topics(lang)[0].answer,'new value');
  }
  assert.match(answer('مين علّمك؟','ar-SY'),/المهندس معتز بالله حاج شعبان/);
  assert.match(answer('كيف بضيف موظف؟','ar'),/الفريق/);
  assert.match(answer('كيف بنزل التطبيقات؟','ar'),/تنزيل/);
  assert.match(answer('How do I check devices?','en'),/device/);
});
test('questions about drafts and unknown or live data do not consume local help',()=>{
  for(const q of ['اكتب رسالة للموظف','اكتبلي مسودة لفريق المحاسبة','أنشئ بروفرما من المعرض','Write a message to the team','Draft a pro forma for the showroom','قديش راتب الموظف؟','كم جهاز الموظف؟','unrelated request',null,'x'.repeat(401)])
    assert.equal(answer(q,'ar'),'',String(q));
});
test('no guide exported to other app surfaces, no UI or network at install',()=>{
  for(const edition of ['accounting','showroom','chat','platform','management']){
    const window={document:{},WFAndroidEdition:{[edition]:true}};
    vm.runInNewContext(fs.readFileSync(file,'utf8'),{window});
    assert.equal(!!window.WOWOwnerGuide,edition==='management');
    if(edition==='management')assert.equal(window.WOWOwnerGuide.isActive(),false);
  }
});
