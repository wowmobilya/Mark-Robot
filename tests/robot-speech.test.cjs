'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scripts=['robot-drafts.js','robot-speech.js'].map(file=>fs.readFileSync(path.join(__dirname,'../management',file),'utf8'));
const parse=vm.runInThisContext('(window=>{'+scripts.join('\n')+'\nreturn window.WOWRobotSpeech.parse;})({WFAndroidEdition:{management:true}})');
const draft=(kind,fields={})=>({kind,recipient:'',items:[],currency:'',amount:'',box:'',toBox:'',text:'',...fields});
const row=(name='',qty='',price='')=>({name,qty,price});

const sale=draft('sale',{recipient:'أحمد',items:[row('طاولة','2','75')],currency:'USD'});
const purchase=draft('purchase',{recipient:'خالد',items:[row('كرسي','3','50')],currency:'USD',box:'المعرض'});
const receipt=draft('receipt',{recipient:'أحمد',amount:'100',currency:'USD',box:'المعرض'});
const payment=draft('payment',{recipient:'خالد',amount:'250',currency:'TRY',box:'المعرض'});
const transfer=draft('transfer',{amount:'50',currency:'USD',box:'المعرض',toBox:'المصنع'});
const statement=draft('statement',{recipient:'أحمد'});

test('Each explicit command can start empty, with no default recipient, currency or box',()=>{
  for(const [kind,phrases] of Object.entries({
    sale:['فاتورة بيع','فاتورة مبيعات','فاتورة بيع آجلة'],purchase:['فاتورة شراء','فاتوره مشتريات','شراء مدفوع للمورّد'],
    receipt:['دفعة قبض','سند قبض','سجل دفعة واردة'],payment:['سند صرف','سند دفع','دفعة دفع'],
    transfer:['حوالة','تحويل','تحويل بين صندوقين','حوّل'],statement:['كشف حساب','كشف الحساب']
  }))for(const phrase of phrases)assert.deepEqual(parse(phrase),draft(kind),phrase);
  for(const phrase of ['فاتورة','دفعة','دفعة أحمد ٥٠ دولار','أحمد','١٠٠ دولار','صندوق المعرض','بروفرمة لأحمد','كيف أسجل فاتورة بيع؟'])assert.equal(parse(phrase),null,phrase);
});

test('Arabic commands preserve full invoice lines and purchase source without guessing',()=>{
  assert.deepEqual(parse('يا واو ربوت جهّزلي فاتورة بيع لأحمد فيها طاولتين بسعر ٧٥ دولار.'),sale);
  assert.deepEqual(parse('فاتورة شراء من المورد خالد فيها ٣ كرسي بسعر ٥٠ دولار من صندوق المعرض'),purchase);
  assert.deepEqual(parse('فاتورة شراء من خالد فيها ۳ كرسي بسعر 50 USD'),{...purchase,box:''});
  assert.deepEqual(parse('فاتورة بيع للعميل أحمد فيها طاولة'),draft('sale',{recipient:'أحمد',items:[row('طاولة')]}));
  assert.deepEqual(parse('جهز فاتورة بيع لأحمد فيها خمس كراسي بسعر مية وخمسين دولار وتلات طاولات بسعر ميتين دولار'),
    {...sale,items:[row('كراسي','5','150'),row('طاولات','3','200')]});
  assert.deepEqual(parse('فاتورة بيع لأحمد فيها ٢ طاولة K905 بسعر ٧٥٫٣٠ دولار و٣ كرسي بسعر ٤٠ دولار'),
    {...sale,items:[row('طاولة K905','2','75.30'),row('كرسي','3','40')]});
});
test('Payment direction, statement owner and transfer ends are explicit',()=>{
  for(const phrase of ['سجل دفعة من أحمد ١٠٠ دولار في صندوق المعرض','قبضت مية دولار من أحمد إلى صندوق المعرض','سند قبض أحمد مبلغ مائة دولار في صندوق المعرض'])assert.deepEqual(parse(phrase),receipt,phrase);
  for(const phrase of ['ادفع ٢٥٠ ليرة تركية لخالد من صندوق المعرض','سند صرف للمورد خالد من صندوق المعرض ميتين وخمسين ليرة تركية','دفعة لخالد 250 TRY من الصندوق المعرض','ادفع ٢٥٠ ليرة تركية، من صندوق المعرض لخالد','سند صرف من صندوق المعرض للمورد خالد بقيمة ميتين وخمسين ليرة تركية'])assert.deepEqual(parse(phrase),phrase.includes('مورد')?{...payment,partyType:'vendor'}:payment,phrase);
  for(const phrase of ['حوّل ٥٠ دولار من صندوق المعرض إلى صندوق المصنع','حوالة من المعرض إلى المصنع خمسين دولار','تحويل من صندوق المعرض لصندوق المصنع ۵۰ USD'])assert.deepEqual(parse(phrase),transfer,phrase);
  for(const phrase of ['كشف حساب أحمد','كشف الحساب للزبون أحمد','طلعلي كشف حساب لأحمد','ورجيني كشف حساب العميل أحمد'])assert.deepEqual(parse(phrase),/زبون|عميل/.test(phrase)?{...statement,partyType:'customer'}:statement,phrase);
  assert.equal(parse('كشف حساب ليلى').recipient,'ليلى');
  assert.equal(parse('دفعة من ليلى ١٠٠ دولار').recipient,'ليلى');
});
test('Number phrases, Eastern Arabic digits, scale and decimal precision',()=>{
  for(const [phrase,value] of [
    ['خمسة وسبعين','75'],['تلاتة و عشرين','23'],['مية وواحد','101'],['مائتان وخمسة وأربعون','245'],
    ['ألف','1000'],['ألفين وخمسمية','2500'],['تلات آلاف وميتين وخمسين','3250'],['٢٥ ألف','25000'],
    ['۱۲۳٫۴۵','123.45'],['0.0200','0.0200']
  ])assert.deepEqual(parse('دفعة من علي '+phrase+' يورو'),draft('receipt',{recipient:'علي',amount:value,currency:'EUR'}),phrase);
  assert.deepEqual(parse('قبضت من أحمد ٧٥'),draft('receipt',{recipient:'أحمد',amount:'75'}));
  assert.deepEqual(parse('حوّل من المكتب إلى المعرض'),draft('transfer',{box:'المكتب',toBox:'المعرض'}));
});
test('Follow-ups fill and edit only one pending draft without mutating the original',()=>{
  for(const [expected,turns] of [
    [purchase,['فاتورة شراء','المورد خالد','صنف كرسي','الكمية تلاتة','السعر خمسين دولار','الصندوق المعرض']],
    [sale,['فاتورة بيع','الحساب أحمد','صنف طاولة','الكمية تنين','خمسة وسبعين دولار']],
    [sale,['فاتورة بيع','أحمد','طاولتين بسعر خمسين دولار','عدل السعر خمسة وسبعين دولار']],
    [receipt,['سند قبض','أحمد','١٠٠','دولار','المعرض']],
    [payment,['سند دفع','الطرف خالد','المبلغ ٢٥٠ ليرة تركية','من صندوق المعرض']],
    [transfer,['حوالة','من صندوق المعرض','المصنع','٥٠ دولار']],
    [transfer,['حوالة','الوجهة صندوق المصنع','المصدر المعرض','المبلغ ٥٠','العملة دولار']],
    [statement,['كشف حساب','أحمد']]
  ]){
    let state=null;
    for(const phrase of turns){
      const before=JSON.stringify(state),next=parse(phrase,state);
      assert.ok(next,phrase);assert.equal(JSON.stringify(state),before);state=next;
    }
    assert.deepEqual(state,expected);
  }
  assert.deepEqual(parse('المبلغ ١٢٠ دولار',receipt),{...receipt,amount:'120'});
  assert.deepEqual(parse('الزبون وائل',statement),{...statement,recipient:'وائل',partyType:'customer'});
  assert.deepEqual(parse('ملاحظة تسليم قريب',sale),{...sale,text:'تسليم قريب'});
  const extra=parse('ضيف كرسي عدد ٣ بسعر ٥٠ دولار',sale);
  assert.deepEqual(extra,{...sale,items:[...sale.items,row('كرسي','3','50')]});
  assert.deepEqual(parse('السطر الثاني الكمية خمسة',extra).items[1],row('كرسي','5','50'));
  assert.deepEqual(parse('احذف السطر الثاني',extra),sale);
  assert.deepEqual(sale.items,[row('طاولة','2','75')]);
});

test('Rejects conflicting, unsupported or risky compound instructions',()=>{
  for(const phrase of [
    'دفعة ٣٠٠ ليرة','دفعة من أحمد إلى خالد ١٠٠ دولار','سند قبض لخالد ٢٠٠ دولار',
    'ادفع ٥٠ دولار من صندوق المعرض إلى صندوق المكتب','قبضت من أحمد من صندوق المعرض',
    'حوّل ٥٠ دولار من المكتب إلى المكتب','حول ١٠ دولار من المكتب من البيت إلى المصنع',
    'حول 50 دولار إلى المصنع إلى المكتب','حوّل ٥٠ يورو من أحمد ومحمد إلى المكتب',
    'دفعة من أحمد ٢٠٠ دولار وادفع ١٠٠ دولار لخالد','ادفع لخالد خمسين دولار واشتري كرسي',
    'فاتورة بيع لأحمد فيها ٢ طاولة بسعر ٥٠ يورو و٣ كرسي بسعر ٤٠ دولار',
    'جهز فاتورة بيع لأحمد فيها طاولتين بسعر ٥٠ دولار وابعثها','فاتورة بيع لأحمد من صندوق المعرض','فاتورة بيع للمورد خالد','فاتورة شراء للعميل أحمد',
    'فاتورة بيع لأحمد فيها طاولتين بسعر صفر دولار','فاتورة شراء من خالد فيها كرسي بسعر خمسين ليرة',
    'إعداد كشف حساب أحمد','كشف حساب أحمد اليوم','كشف حساب أحمد من تاريخ أول الشهر','كشف حساب أحمد واطبعه',
    'كشف حساب أحمد \u202e','دفعة من أحمد <نص>','لا تسجل دفعة قبض من علي','هل سند قبض','كشف حساب؟',
    '',null,{},'ا'.repeat(401)
  ])assert.equal(parse(phrase),null,String(phrase));
  for(const value of ['صفر','0','-50','1e5','3.12345','1,000','٢٬٠٠٠','خمسة ستة','١٠٠ ٢٠٠','١٠٠ يورو','١٠٠ ونص','١٠٠ ألف مليون','ثلاثة أو أربعة','خمسين مليون','٠٫٠٠'])assert.equal(parse('دفعة من خالد '+value+' دولار'),null,value);
});
test('No approval grammar, blank overwrite, cross-kind switching or implicit conversion',()=>{
  for(const state of [draft('sale'),draft('receipt'),sale,purchase,payment,statement,transfer]){
    const before=JSON.stringify(state);
    for(const phrase of ['نعم','أوافق','أرفض','إغلاق','أكد','أؤكد التنفيذ','حفظ','تأكيد','ابدأ التنفيذ','نفذ','إلغاء','سكر','إرسال','أرسلها','ادفع ٧٠','كشف حساب','موافق','ملاحظة احفظ وأرسل','confirm','cancel','send'])assert.equal(parse(phrase,state),null,phrase);
    assert.equal(JSON.stringify(state),before);
  }
  for(const [phrase,state] of [['٢',{...sale,items:[row('طاولة')]}],['العملة يورو',sale],['المبلغ أحمد',receipt],['١٢٠ دولار',receipt],['المبلغ ١٠ يورو',receipt],['خالد',statement],['العملة دولار',statement],['المصدر المصنع',transfer],['أحمد',draft('transfer')]])assert.equal(parse(phrase,state),null,phrase);
  for(const state of [{},'sale',{...sale,kind:'proforma'},{...sale,items:[null]},{...sale,amount:'NaN'},{...sale,currency:'€'}])assert.equal(parse('أحمد',state),null);
});

test('Initial lam in a name is not automatically a payee prefix',()=>{
  for(const recipient of ['ليان','ليان الخطيب','ليلى','لينا','لؤي','ليث','لمى','لانا','لبنى']){
    assert.deepEqual(parse('كشف حساب '+recipient),draft('statement',{recipient}));
    assert.deepEqual(parse('سند صرف '+recipient+' 100 دولار من صندوق المعرض'),{...receipt,kind:'payment',recipient});
    assert.deepEqual(parse('دفعة من '+recipient+' 100 دولار في صندوق المعرض'),{...receipt,recipient});
    assert.deepEqual(parse('دفعة ل'+recipient+' 100 دولار من صندوق المعرض'),{...receipt,kind:'payment',recipient});
  }
  assert.deepEqual(parse('كشف حساب لليان'),draft('statement',{recipient:'ليان'}));
});

test('A system cashbox is a name, never the amount currency',()=>{
  for(const [box,labels] of Object.entries({
    USD:['USD','usd','الدولار','دولار','الدولار الأمريكي'],TRY:['TRY','الليرة التركية','ليرة تركية','التركي'],
    EUR:['EUR','اليورو','يورو'],SYP:['SYP','الليرة السورية','ليرة سورية','السوري']
  }))for(const label of labels){
    assert.deepEqual(parse('دفعة من أحمد ٥٠ دولار لصندوق '+label),{...receipt,amount:'50',box},label);
    assert.deepEqual(parse('صندوق '+label,receipt),{...receipt,box},label);
    assert.deepEqual(parse('من صندوق '+label,purchase),{...purchase,box},label);
    assert.deepEqual(parse('سند صرف من صندوق '+label+' لخالد ٧٠'),draft('payment',{recipient:'خالد',box,amount:'70'}),label);
    assert.deepEqual(parse('صندوق '+label,draft('receipt')),draft('receipt',{box}),label);
  }
  assert.deepEqual(parse('حول ٥٠ دولار من صندوق USD إلى صندوق EUR'),{...transfer,box:'USD',toBox:'EUR'});
  assert.equal(parse('حول ٥٠ دولار من صندوق USD إلى صندوق الدولار'),null);
  assert.equal(parse('دفعة من أحمد ٥٠ دولار يورو لصندوق USD'),null);
  assert.equal(parse('دفعة من أحمد ٥٠ دولار لصندوق USD وصندوق TRY'),null);
});
