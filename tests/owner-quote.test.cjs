'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../management/robot-drafts.js'),'utf8');
const parseQuote=vm.runInThisContext('(window=>{'+source+'\nreturn window.WOWRobotDrafts.parseQuote;})({WFAndroidEdition:{management:true}})');
const line=(name='',qty='',price='')=>({name,qty,price});
const quote=(recipient='',items=[],currency='',text='')=>({kind:'proforma',recipient,items,currency,text});
const single=quote('أحمد',[line('طاولة','2','100')],'USD');
const double=quote('أحمد',[line('طاولة','2','50'),line('كرسي','3','20')],'USD');

test('Explicit commands create partial drafts, never infer missing values',()=>{
  for (const v of ['جهز بروفرمة لزبون','جهّز بروفرما','جهز لي بروفرمة للعميل','بدي بروفورما','جهز بروفرمة لزبون وابعثها بعد ما اكدلو']) assert.deepEqual(parseQuote(v),quote(),v);
  for (const v of ['جهز بروفرمة لزبون أحمد','يا واو ربوت حضر لي بروفرمة لأحمد','جهزلي بروفرما للعميل أحمد']) assert.deepEqual(parseQuote(v),quote('أحمد'),v);
  assert.deepEqual(parseQuote('جهز بروفرمة لأحمد العلي فيها طاولة'),quote('أحمد العلي',[line('طاولة')]));
  assert.deepEqual(parseQuote('جهز بروفرمة فيها ٢ طاولة'),quote('',[line('طاولة','2')]));
  assert.deepEqual(parseQuote('جهز بروفرمة لأحمد فيها كرسي بسعر ٠'),quote('أحمد',[line('كرسي','','0')]));
});

test('Recognizes multiple items and consumes delivery instructions only as inert trailing words',()=>{
  for (const v of ['جهز بروفرمة لأحمد فيها ٢ طاولة بسعر ٥٠ دولار و٣ كرسي بسعر ٢٠ دولار وابعثها بعد ما أكدلك',
    'جهز بروفرمة لأحمد فيها ۲ طاولة بسعر ۵۰ USD و ۳ كرسي بسعر ۲۰',
    'سوي عرض سعر لزبون أحمد مع طاولة عدد 2 بسعر 50، كرسي الكمية 3 السعر 20 دولار أمريكي']) assert.deepEqual(parseQuote(v),double,v);
  for (const v of ['جهز بروفرمة لأحمد طاولة عدد ٢ بسعر ١٠٠ دولار','جهز بروفرمة لأحمد ٢ طاولة بسعر ١٠٠ دولار',
    'جهز بروفرمة لزبون أحمد فيها طاولة عدد تنين بسعر مية دولار']) assert.deepEqual(parseQuote(v),single,v);
});

test('Step-by-step missing fields and corrections preserve other fields',()=>{
  let q=parseQuote('جهز بروفرمة');
  q=parseQuote('اسم العميل أحمد العلي',q);
  assert.deepEqual(q,quote('أحمد العلي'));
  q=parseQuote('الزبون محمد',q);
  q=parseQuote('الصنف طاولة',q);
  assert.deepEqual(q,quote('محمد',[line('طاولة')]));
  q=parseQuote('غير الكمية لخمسة',q);
  q=parseQuote('السعر 50',q);
  q=parseQuote('دولار',q);
  q=parseQuote('ملاحظة التسليم الخميس',q);
  assert.deepEqual(q,quote('محمد',[line('طاولة','5','50')],'USD','التسليم الخميس'));
  q=parseQuote('ضيف كرسي الكمية ٣ بسعر ٢٥',q);
  assert.deepEqual(q.items,[line('طاولة','5','50'),line('كرسي','3','25')]);
  assert.equal(q.text,'التسليم الخميس');
  assert.deepEqual(parseQuote('السطر الثاني السعر 20',q).items,[q.items[0],line('كرسي','3','20')]);
  assert.deepEqual(parseQuote('السطر ١ الكمية 3',q).items,[line('طاولة','3','50'),q.items[1]]);
});

test('Prompted full line replaces a single empty row without adding a blank one',()=>{
  for (const state of [quote('أحمد'),quote('أحمد',[line()])]) assert.deepEqual(parseQuote('طاولة عدد ٢ بسعر ١٠٠ دولار',state),single);
  assert.deepEqual(parseQuote('الزبون أحمد العلي',single),{...single,recipient:'أحمد العلي'});
  assert.deepEqual(parseQuote('الكمية ٢',quote('أيمن')),quote('أيمن',[line('','2')]));
});

test('Arabic decimals, fixed model codes, English drafts and exact units',()=>{
  assert.deepEqual(parseQuote('اعمل بروفرمة لأمجد فيها ١٫٢٥ طاولة K905 بسعر ٥٠٫٢٥ ليرة تركية'),quote('أمجد',[line('طاولة K905','1.25','50.25')],'TRY'));
  assert.deepEqual(parseQuote('prepare a pro forma for Alex with 2 tables at 40.60 EUR and 3 chairs at 20 EUR and send it after I confirm'),quote('Alex',[line('tables','2','40.60'),line('chairs','3','20')],'EUR'));
  assert.deepEqual(parseQuote('change quantity to three',single),quote('أحمد',[line('طاولة','3','100')],'USD'));
  assert.deepEqual(parseQuote('add 2 chairs at 25',single).items,[...single.items,line('chairs','2','25')]);
});

test('Bare numbers fill only one identifiable missing numeric field',()=>{
  assert.equal(parseQuote('٢',quote('أحمد',[line('طاولة')])),null);
  assert.deepEqual(parseQuote('٢',quote('أحمد',[line('طاولة','','100')],'USD')),single);
  assert.deepEqual(parseQuote('١٠٠ دولار',quote('أحمد',[line('طاولة','2')])),single);
  assert.deepEqual(parseQuote('السعر 20',quote('أحمد',[line('طاولة','2','50'),line('كرسي','3')],'USD')),double);
  for(const v of ['٢','الكمية ٤','السعر ٨٠','الصنف طاولة','السطر الثالث السعر ٥']) assert.equal(parseQuote(v,double),null,v);
});

test('Consent, cancellation, help, disallowed writes and mixed utterances do not authorize actions',()=>{
  for (const s of ['أكد الإرسال','أرسلها','ابعتها','نعم','أوافق','أغلق','ارجع','أكد وأرسل','ابعث بروفرمة لأحمد','إلغاء','غير العملة للدولار وأرسلها','ما هو سعر الصنف؟','كيف أجهز بروفرمة','أرسل رسالة للعميل','جهز بروفرمة لأحمد وابعثها لمحمد','جهز بروفرمة لأحمد ولا ترسلها','الزبون أحمد وأرسلها','نفذ','Confirm send','send it','stop','delete']) {
    assert.equal(parseQuote(s),null,s);
    assert.equal(parseQuote(s,single),null,s);
  }
  assert.deepEqual(parseQuote('ملاحظة أكد الإرسال',single),{...single,text:'أكد الإرسال'});
});

test('Rejects conflicting currencies, unsupported operations and invalid or ambiguous amounts',()=>{
  for(const s of ['جهز بروفرمة لأحمد فيها كرسي بسعر 30 دولار كندي','جهز بروفرمة لأحمد فيها ٢ كرسي بسعر ٣ دولار و٢ طاولة بسعر ١ يورو','جهز بروفرمة لأحمد فيها 2 كرسي بسعر 10 دولار مع خصم 10','جهز بروفرمة لأحمد فيها ٢ كرسي المجموع ٤٥','جهز بروفرمة لأحمد العلي طاولة عدد ٢ بسعر ١٠٠ دولار','جهز بروفرمة لأحمد فيها ٠ كرسي بسعر 50','جهز بروفرمة لأحمد فيها كرسي الكمية 1.2222','جهز بروفرمة لأحمد فيها ٣ طاولة بسعر 50 ليرة','جهز بروفرمة لأحمد فيها ٢ طاولة بسعر ١,٠٠٠ دولار']) assert.equal(parseQuote(s),null,s);
  for(const s of ['الكمية صفر','الكمية مليون','الكمية -5','السعر -3','السعر 1000000','السعر 1.23456','السعر 50 60','السعر 3 يورو','يورو','الزبون <script>','الزبون محمد\u202E','الزبون أحمد ٢ طاولة','الكمية 3 والسعر 5']) assert.equal(parseQuote(s,single),null,s);
});

test('Immutable snapshots, bounded storage and no state beyond editable fields',()=>{
  const original=Object.freeze({...single,items:Object.freeze([Object.freeze({...single.items[0],token:'ignored'})]),sent:true,account:'ignore'});
  const next=parseQuote('السعر ١٠٠',original);
  assert.deepEqual(next,single);assert.notEqual(next.items[0],original.items[0]);
  assert.equal(parseQuote('الكمية 3',{...single,kind:'message'}),null);
  assert.equal(parseQuote('ملاحظة x',{...single,items:[null]}),null);
  assert.equal(parseQuote('ضيف طاولة',quote('أحمد',Array(5).fill(line('كرسي','1','2')))),null);
  assert.equal(parseQuote('جهز بروفرمة ل'+'ا'.repeat(141)),null);
  assert.equal(parseQuote('ملاحظة '+'ا'.repeat(401),single),null);
  assert.equal(parseQuote(null),null);
});

test('Unseparated quantities, mixed customers and extrapolated number words require clarification',()=>{
  for (const v of ['طاولة وكرسي بسعر ٥٠','٢ طاولة ٣ كرسي بسعر ٥٠','أربع طاولات وثلاث كراسي بسعر عشرين دولار',
    'ثلاث وعشرين طاولة بسعر ١٠','خمسين ألف طاولة بسعر ٣٠','2.5 طاولة بتخفيض 25','٢ طاولة ونصف بسعر 10','twenty five chairs at 10 USD']) {
    assert.equal(parseQuote('جهز بروفرمة لأحمد فيها '+v),null,v);
  }
  assert.equal(parseQuote('جهز بروفرمة لأحمد ومحمد'),null);
  assert.deepEqual(parseQuote('جهز بروفرمة لأحمد فيها ٢ طاولة بسعر ٥٠ دولار، و٣ كرسي بسعر ٢٠ دولار'),double);
});


test('Natural dual quantities, username lookup and line removal only affect the editable quote',()=>{
  assert.deepEqual(parseQuote('جهز بروفرمة لأحمد فيها طاولتين بسعر ١٠٠ دولار'),single);
  assert.equal(parseQuote('الزبون @client12',single).recipient,'@client12');
  assert.deepEqual(parseQuote('شيل السطر الثاني',double).items,[double.items[0]]);
  assert.equal(parseQuote('احذف السطر الرابع',double),null);
  assert.equal(parseQuote('احذف السطر الثاني وابعثها',double),null);
});
