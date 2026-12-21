'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const file=require.resolve('../platform/assistant/guide-help.js');
const {topics,answer}=require(file);

test('self-contained browser catalog and CommonJS produce identical immutable-by-copy guidance',()=>{
  const browser={window:{}};
  vm.runInNewContext(readFileSync(file,'utf8'),browser);
  const guide=browser.window.WFMarkGuideHelp;
  assert.ok(Object.isFrozen(guide));
  const ids=topics('ar').map(row=>row.id);
  assert.equal(new Set(ids).size,20);
  const seen=new Set();
  for(const lang of ['ar','tr','en','fr','ru']){
    const rows=topics(lang);
    assert.deepEqual(rows.map(row=>row.id),ids);
    assert.equal(JSON.stringify(rows),JSON.stringify(guide.topics(lang)));
    for(const row of rows){
      assert.match(row.id,/^[a-z]+(?:-[a-z]+)*$/);
      assert.deepEqual(Object.keys(row),['id','title','answer']);
      assert.ok(row.answer.length>=40&&row.answer.length<=350,row.id);
      assert.doesNotMatch(row.answer,/<|https?:|@/);
      assert.ok(!seen.has(row.answer));seen.add(row.answer);
      assert.equal(answer(row.title,lang),row.answer,row.id);
      assert.equal(guide.answer(row.title,lang),row.answer);
    }
    rows[0].answer='changed';rows.length=0;
    assert.equal(topics(lang).length,20);
    assert.notEqual(topics(lang)[0].answer,'changed');
  }
  assert.deepEqual(topics('AR-SY'),topics('ar'));
  assert.deepEqual(topics('tr_TR'),topics('tr'));
});
function expect(lang,sets){
  for(const [id,questions] of Object.entries(sets)){
    const row=topics(lang).find(item=>item.id===id);
    assert.ok(row,id);
    for(const question of questions)assert.equal(answer(question,lang),row.answer,question);
  }
}
test('Arabic help is grounded in the corresponding company, owner and admin tasks',()=>{
  expect('ar-SY',{
    'create-company':['يا مارك كيف بضيف شركة جديدة؟','من فضلك، شلون أنشئ شركة؟'],
    'owner-invite':['كيف بطلع دعوة للمالك؟','انتهت دعوة المالك'],
    'owner-activation':['وين بلاقي طلب التفعيل؟','كيف بفعّل المالك؟'],
    'company-status':['الشركة موقوفة شو أعمل؟','كيف بفعّل الشركة؟'],
    devices:['وَيْن الأجْهزة والجلسات؟','شو الفرق بين حظر الجهاز وفك الارتباط؟'],
    subscription:['كيف بجدد اشتراك الشركة؟'],
    usage:['وين بلاقي استهلاك التخزين؟'],
    'app-access':['كيف براجع صلاحيات الموظف؟'],
    'owner-recovery':['كيف استرجع حساب المالك؟'],
    'admin-updates':['كيف بحدّث البرنامج؟','وين التحديثات؟'],
    notifications:['ما عم توصل الإشعارات'],
    support:['وين صندوق الدعم؟'],
    'server-health':['كيف افحص السيرفر؟'],
    'admin-login':['ما عم يفوت على إدارة مارك','كيف بغير كلمة السر؟'],
    'wow-chat':['ليش واو شات ما عم يفتح؟'],
    'wow-showroom':['وين بلاقي طلبات المعرض؟'],
    'wow-accounting':['كيف أفعل برنامج المحاسبة؟'],
    'wow-management':['كيف بدخل على واو للإدارة؟'],
    proforma:['كيف بتابع البروفورما بواو شات؟']
  });
});
test('five languages, mixed script and diacritics',()=>{
  expect('tr',{'create-company':['Yeni şirket nasıl oluşturulur?'],devices:['Cihazlar nerede?'],'wow-chat':['WOW SOHBET neden açılmıyor?']});
  expect('en',{usage:['Where can I check storage usage?'],'app-access':['How do I review app permissions?'],'wow-management':['How do I access WOW Management?']});
  expect('fr',{subscription:['Comment renouveler mon abonnement ?'],'owner-activation':['Où trouver la demande d’activation ?']});
  expect('ru',{devices:['Где устройства?'],'admin-updates':['Как обновить приложение?']});
  expect('ar',{'wow-chat':['كيف بفعل WOW Chat؟']});
});
test('founder credit is limited to authored guidance and explicit creator questions',()=>{
  expect('ar',{creator:['مين علّمك؟','مين يلي برمجك؟','مين هو اللي عملك؟','من الذي قام بتصميمك؟','مِين طوّرك؟','يا مارك مين هو معتز؟','من مؤسس مارك روبوت؟','من هو المهندس معتز بالله حاج شعبان؟']});
  expect('en',{creator:['Who made you?','Who taught you?','Who is Moataz?']});
  expect('tr',{creator:['Seni kim geliştirdi?']});
  expect('fr',{creator:['Qui t’a créé ?']});
  expect('ru',{creator:['Кто тебя создал?']});
  assert.match(answer('مين صممك؟','ar'),/المهندس معتز بالله حاج شعبان/);
  assert.doesNotMatch(answer('مين علمك؟','ar'),/درّب|تدريب|GPT/i);
});
test('abstains on actions, data, unsupported intents and sensitive input',()=>{
  for(const question of [null,{},'','فعّل الشركة','احذف الحساب','ارفع حد التخزين','ابعت إعلان','مدد اشتراك الشركة شهر','بدي توقف واو شات','اعرض الأجهزة','شو حالة السيرفر؟','مين عنده اشتراك؟','كم بقي من التخزين؟','وين رقم الجهاز؟','وين الأجهزة ٠١٢٣؟','كيف بفتح الدعم test@example.com','وين الدعم https://example.test','ليش الجو حار؟','كيف بفتح الدعم؟'.repeat(40),'Disable WOW Chat','How much storage do we use?','Who created the customer?','مين معتز الحسن؟','Who is Moataz Brown?','Какой сегодня расход?','Où est mon ticket 55 ?'])assert.equal(answer(question,'ar'),'',String(question));
});
