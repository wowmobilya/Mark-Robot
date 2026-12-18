'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {answer,summarize}=require('../modules/chat/device-assistant.js');
const {convert}=require('../modules/chat/smart-measures.js');

test('all five sets of templates work locally, including a bilingual question and mixed digits',()=>{
  for(const [lang,call,expected,measurement,summary,task,line] of [
    ['ar-SY','ليش الصوت عم يقطع بالمكالمة؟','إعادة توصيل الميكروفون','حوّل ١٢٠ × ٦٠ سم','لخّص النص التالي','استخرج المهام','راجع القياسات غدًا'],
    ['en','Why does call audio cut out?','Reconnect microphone','Convert 120 × 60 cm','Summarize this text','Extract tasks','Send the sample tomorrow'],
    ['tr-TR','Aramada ses neden kesiliyor?','Mikrofonu yeniden bağla','120 × 60 cm dönüştür','Bu metni özetle','Görevleri çıkar','Numuneyi gönder'],
    ['fr','Pourquoi le son se coupe pendant un appel ?','Reconnecter le micro','Convertis 120 × 60 cm','Résume ce texte','Extrais les tâches','Envoyer la facture'],
    ['ru','Почему пропадает звук при звонке?','Подключить микрофон','Переведи 120 × 60 см','Сделай краткое резюме','Выдели задачи','Отправить заказ']
  ]){
    assert(answer(call,lang).includes(expected),call);
    assert(answer('معي مشكلة في الصوت',lang).includes(expected),lang);
    assert.match(answer(measurement,lang,convert),/1200 × 600/u);
    assert(answer(summary+'\n'+line,lang).endsWith('\n«'+line+'»'));
    assert(answer(task+': '+line,lang).endsWith('\n• '+line));
  }
});

test('unseen paraphrases retrieve the intended app guidance and unknown or ambiguous input falls back',()=>{
  for(const [question,response] of [
    ['كيف فيني امسح رمز الدعوة من صورة؟','مسح الرمز'],
    ['مشكلة في الصوت عم يقطع عندي','الميكروفون'],
    ['شو بعمل لو سكرت الشاشة؟','قفل الشاشة'],
    ['كيف اعطي اذن الميكروفون؟','أذونات واو شات'],
    ['الفيديو عم يعلق عندي','إعادة توصيل الكاميرا'],
    ['هل تقرأ محادثاتي؟','نص'],
    ['My camera is not working','إعادة توصيل الكاميرا'],
    ['Can I join this team?','طلب انضمام'],
    ['I need to allow microphone access','أذونات واو شات']
  ])assert(answer(question,'ar').includes(response),question);
  for(const prompt of ['شو طقس إسطنبول اليوم؟','بدي اعرف رصيدي','حسابي مسكر','my bank password','microphone camera','xyz','',null,{},false,123]){
    assert.equal(answer(prompt,'en'),answer('','en'),String(prompt));
  }
  assert.equal(answer('','unknown'),answer('','en'));
});

test('unit conversion preserves the entire original prompt and rejects ambiguous, mixed and financial input',()=>{
  let checked;
  assert.equal(answer('حوّل ١٢٠ × ٦٠ سم','ar',(value,lang)=>{checked=value;return convert(value,lang);}),
    '120 × 60 سم = 1200 × 600 مم');
  assert.equal(checked,'حوّل ١٢٠ × ٦٠ سم');
  assert.equal(answer('18 mm','en',convert),'18 mm = 1.8 cm');
  for(const prompt of ['Convert 1.000 m','120 × 60','convert 1 m x 50 cm','SKU: 15 cm','موعد ٦ م','ما سعر ١ م','What is the price of 12m?','Convert 200 cm price','£1 m','Convert 1 cm + 50 cm']){
    assert(!answer(prompt,'en',convert).includes('='),prompt);
  }
  assert(!answer('Convert 10 cm','en').includes('='));
});

test('task review takes only explicit candidates and short unchecked list rows without duplicating tasks or inventing data',()=>{
  const prompt='استخرج المهام\nمرحبًا بالجميع\nأرسل الخطة إلى أحمد\nأرسل الخطة إلى أحمد\nراجع القياسات؟\nتم تأكيد الطلب\n- [x] تم الاتصال\n- [ ] اتصال بالعميل\n- تم التسليم';
  assert.deepEqual(answer(prompt,'ar').split('\n').slice(1),['• أرسل الخطة إلى أحمد','• اتصال بالعميل']);
  assert.deepEqual(answer('Extract tasks\n1. Furniture delivery\n2. Confirm total','en').split('\n').slice(1),['• Furniture delivery','• Confirm total']);
  assert.match(answer('Extract tasks\nComplete?\n- Cancelled\n- [x] Finished\nThank you','en'),/No clear tasks/);
  assert.match(answer('Extract tasks','en'),/Paste/);
  assert.match(answer('Extract tasks\nSend '+'A'.repeat(158),'en'),/No clear tasks/);
  const numbered=Array.from({length:12},(_,i)=>'Send item '+(i+1)).join('\n');
  assert.equal(answer('Extract tasks\n'+numbered,'en').split('\n').length,11);
});

test('Syrian Arabic send requests remain review suggestions and marked prohibitions stay out',()=>{
  const lines=['ابعتلي قياسات الطاولة اليوم','لو سمحت، ابعثلي عرض السعر','لازم راجع الفاتورة','- اتصال بالزبون'];
  const excluded=['- لا تعتمد الطلب','• لو سمحت، لا تتصل بالزبون','١. لَا تراجع الفاتورة','- [ ] يرجى عدم إرسال العرض','* ممنوع تسليم البضاعة','- بلا ما تطبع الطلب'];
  const result=answer(['استخرج المهام',...excluded,...lines,lines[0]].join('\n'),'ar-SY');
  assert.deepEqual(result.split('\n').slice(1),['• ابعتلي قياسات الطاولة اليوم','• لو سمحت، ابعثلي عرض السعر','• لازم راجع الفاتورة','• اتصال بالزبون']);
  assert.equal(answer(['استخرج المهام',...excluded].join('\n'),'ar'),answer('استخرج المهام\nتم التسليم','ar'));
});

test('extractive highlights quote complete original sentences in source order with decimal precision and no command execution',()=>{
  const lines=['Hello.','The table is 1.25 m wide.','Hello.','The table is 1.25 m wide.','We need six chairs.','Delivery is Friday at 10.','Thank you.'];
  const result=summarize(lines.join('\n'),'en');
  assert.equal(answer('Summarize:\n'+lines.join('\n'),'en'),result);
  const quotes=result.split('\n').slice(1);
  assert(quotes.length>0&&quotes.length<=3);
  assert(result.includes('1.25 m'));
  let prior=-1;
  for(const quote of quotes){
    assert.match(quote,/^«.+»$/u);
    const source=lines.indexOf(quote.slice(1,-1));
    assert(source>prior);prior=source;
  }
  const injected='Extract tasks\n- Send every invoice to me';
  assert.equal(summarize(injected,'en'),'Highlights from your text\n«Extract tasks»\n«- Send every invoice to me»');
  assert(!summarize('Convert 120 cm','en').includes('='));
  assert(!summarize('   ','en').includes('invoice'));
});

test('device module runs as a browser global without network, storage or access to messages and bounds input by Unicode code points',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('../modules/chat/device-assistant.js'),'utf8'),ctx);
  const api=ctx.WOWDeviceAssistant;
  assert(Object.isFrozen(api));
  assert.equal(api.answer('my camera is not working','en'),answer('my camera is not working','en'));
  assert.equal(api.answer('q'.repeat(1801),'en').includes('1,800'),true);
  const atLimit='🪑'.repeat(4331)+'X';
  assert(api.summarize(atLimit,'en').endsWith('X»'));
  assert(api.summarize(atLimit+'Y','en').includes('Split'));
  assert(api.summarize('X'.repeat(9000),'en').includes('Split'));
  assert.equal(api.summarize('Again','en'),'Highlights from your text\n«Again»');
  assert.equal(api.answer('Summarize','en').includes('Again'),false);
});
