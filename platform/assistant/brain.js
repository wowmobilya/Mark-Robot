/* Ask Mark • local Arabic intent model. It can only suggest a label.
   The caller must resolve names, values, scope, authority and consent independently.
   Train once on authored examples. No history, customer records or feedback are used. */
(()=>{
  'use strict';
  const corpus={
    suspend:'وقف الشركة|وقف حساب الشركة|وقّف نشاط الشركة|سكر الشركة مؤقتا|خلي الشركة واقفة|جمد حساب الشركة|حط الشركة بحالة تعليق|وقف خدمة الشركة|جمّد الشركة|علق الشركة|وقف الشركة مؤقتاً|اقفل حساب الشركة|خلي الشركة معلقة|عطّل الشركة|حط الشركة على الإيقاف|سكر حساب الشركة|بدي تعلق حساب الشركة|علّق عمل الشركة|أوقف نشاط الشركة|تجميد الشركة|ايقاف الشركة|وقف وصول الشركة|علّق الشركة مؤقتا',
    resume:'رجع الشركة للخدمة|فك تجميد الشركة|شيل التعليق عن الشركة|الغ تعليق الشركة|شيل التجميد عن الشركة|شغل الشركة|الغ ايقاف الشركة|اعيد تفعيل الشركة|ارجع فعل الشركة|خلي الشركة شغالة|رجع الشركة تشتغل|رجع الشركة شغالة|نشط الشركة|فك تعليق الشركة|استأنف نشاط الشركة|أعد تفعيل الشركة|شغّل الشركة من جديد|فعل حساب الشركة|ارجع الشركة للخدمة|افتح الشركة الموقوفة|الغي تجميد الشركة|ارفع الإيقاف عن الشركة|اعادة تنشيط الشركة|رجعلي الشركة|بدي تفك الحظر عن الشركة|رجّع نشاط الشركة',
    rename:'سمي الشركة باسم|خلي الشركة باسم|غير التسمية للشركة|غيّر اسم الشركة|بدّل اسم الشركة|عدّل اسم الشركة|سمي الشركة|أعد تسمية الشركة|بدي أغير اسم الشركة|الشركة صار اسمها|بدنا نسمي الشركة|خلي اسم الشركة|صحح اسم الشركة|استبدل اسم الشركة|تغيير اسم الشركة|غيرلي تسمية الشركة|سمّيها باسم|بدي الشركة تصير باسم',
    revoke:'سجل خروج الجهاز|طلع الجهاز من الشركة|افصل جهاز الشركة|اطلع الجهاز من الجلسة|فصل الجهاز|احذف الربط للجهاز|الغ جلسة الجهاز|شيل جلسة الجهاز|سجل خروج جهاز الشركة|طلّع الأجهزة من الشركة|سجل خروج الأجهزة|افصل الجهاز|افصل أجهزة الشركة|الغي ربط الجهاز|انه الجلسات|سكر الجلسات المفتوحة|انهي جلسات الشركة|سجل خروج من جهاز|شيل جهاز من الشركة|اطرد الأجهزة|اسحب وصول الجهاز|طالع الأجهزة المسجلة|خرجهم من الأجهزة|اعمل تسجيل خروج للأجهزة|فصل جهاز',
    subscribe:'غير الخطة|فعل الخطة للشركة|بدل اشتراك الشركة|غير اشتراك الشركة|عين الباقة للشركة|اختر الباقة|اربط الباقة بالشركة|حول خطة الشركة|حط باقة للشركة|فعل اشتراك الشركة على باقة|اشترك للشركة بالباقة|فعّل الباقة|بدل الخطة للشركة|غير باقة الشركة|طبق خطة للشركة|اربط الشركة بخطة|خصص باقة|ابدأ اشتراك الشركة|خلي الشركة على باقة|انقل الشركة للخطة|حط الشركة على الخطة|تفعيل الاشتراك|ارفع باقة الشركة|نزل باقة الشركة|حول الشركة للباقة|عين خطة الاشتراك',
    extend:'ضيف أيام لاشتراك الشركة|زيد أيام على اشتراك الشركة|مدد اشتراك الشركة شهر|زود مدة الاشتراك|جدد باقة الشركة|مد الاشتراك|طول اشتراك الشركة|ضيف شهر للاشتراك|مدّد اشتراك الشركة|جدد الاشتراك|طول مدة الاشتراك|زيد مدة الشركة شهر|أضف أيام للاشتراك|تجديد الباقة|تجديد اشتراك الشركة|زود الاشتراك أسبوع|مد الباقة|بدي تمدد الصلاحية|عطيني شهر زيادة للاشتراك|خلي الاشتراك يمتد|مدد الشركة شهرين|جدد للشركة سنة|ضف أيام للباقة|تمديد الاشتراك',
    limit:'غير حد التخزين|غير سقف الأجهزة|اجعل حد الحسابات|غير عدد المستخدمين|خلي حد الحسابات|عدل حد التخزين|زيد حد الأجهزة|خلي حد التخزين|ارفع حصة التخزين|زيد حد الحسابات|غير سقف المساحة|زيد عدد الأجهزة|حط حد للحسابات|غير عدد الاجهزة|حدد مساحة الشركة|وسع مساحة الشركة|ارفع سقف التخزين|حدد حد المساحة|عدل حد الأجهزة|غير حصة الشركة|خفض حد الحسابات|زيد مساحة التخزين|خلي سقف التخزين|اضبط عدد المستخدمين|زود حصة المكالمات|حدد دقائق الصوت|صغّر مساحة الشركة|كبّر سعة التخزين|ارفع عدد الحسابات|خفف دقائق الفيديو|حط حد للمكالمات|تعديل حدود الشركة|عدل سعة التخزين|خلي مساحة الشركة|حدد عدد الأجهزة|ارفع الحد الأقصى للمستخدمين',
    relayOn:'فعل تمرير المكالمات|شغل ترحيل المكالمات|شغل تمرير الصوت والفيديو|تفعيل التمرير|افتح خدمة التمرير|شغلي وسيط المكالمات|فعل ريلَي المكالمات|شغل relay|فعل turn|رجع تمرير الاتصال|نشط تمرير المكالمات|شغل خدمة التمرير|شغل تمرير المكالمات|نشط خدمة تمرير المكالمات',
    relayOff:'اطفي تمرير المكالمات|وقف ترحيل المكالمات|سكر تمرير الصوت والفيديو|ايقاف التمرير|عطل خدمة التمرير|طفي وسيط المكالمات|عطل ريلي المكالمات|وقف relay|طفي turn|وقف تمرير الاتصال|اقفل تمرير المكالمات|وقف خدمة التمرير|وقف تمرير المكالمات|عطّل تمرير المكالمات|طفي تمرير المكالمات',
    reply:'رد على تذكرة الدعم|جاوب التذكرة|ابعث رد للدعم|اكتب رد على الرسالة|رد على الدعم|جاوب على طلب الدعم|رد على الشكوى|أرسل رد للتذكرة|اكتب جواب للتذكرة|رجع جواب للدعم|رد على المحادثة|جاوب طلب العميل',
    announce:'ابعت اعلان|انشر تعميم|ارسل اشعار للشركة|بلغ الشركات|وجه رسالة للشركة|عمم تنبيه|ابعث اعلان للشركة|انشر اعلان|ابعت رسالة للشركة|أرسل تعميم|وزع إشعار|إرسال إعلان|بلغ الشركة|خبر الشركة برسالة|عمّم رسالة',
    resolve:'خلص التذكرة|خلص طلب الدعم|سكر تذكرة الدعم|اغلق التذكرة|قفل طلب الدعم|اعتبر التذكرة محلولة|علم التذكرة كمحلولة|حل تذكرة الدعم|اختم المحادثة|انه طلب الدعم|اغلاق محادثة الدعم|سكر الشكوى|أقفل التذكرة',
    billing:'عدل موعد دفع الاستضافة|غير تاريخ الفاتورة|حدد قيمة فاتورة الاستضافة|عدّل فاتورة الاستضافة|غير تكلفة الاستضافة|حدث بيانات الفوترة|سجل موعد الفاتورة|صحح مبلغ الفاتورة|تعديل موعد الدفع|اضبط موعد الاستحقاق|خلي فاتورة الاستضافة|عدل تقدير الفاتورة',
    create:'أنشئ شركة جديدة|أضف شركة|افتح شركة جديدة|سجل شركة جديدة|اعمل شركة باسم|جهز شركة جديدة|ضيف شركة باسم|حط شركة جديدة|اعمل حساب شركة جديدة|تأسيس شركة|انشاء شركة|سجل مؤسسة جديدة|افتح حساب لشركة جديدة',
    enable:'شغل الشات|فعل التطبيق|شغل واو شات|فعل المحاسبة|شغل التطبيق للشركة|فعل البرنامج|رجع التطبيق يشتغل|افتح التطبيق|نشط التطبيق|شغل المحاسبة|فعل واو شات|شغل مبيع الصالة|افتح برنامج المحاسبة|خلي التطبيق شغال|تفعيل التطبيق|شغل الشات للشركة',
    disable:'طفي الشات|اطفي واو شات|وقف التطبيق|وقف واو شات|عطل المحاسبة|عطل التطبيق للشركة|وقف البرنامج|طفي التطبيق|سكر التطبيق|اقفل البرنامج|وقف المحاسبة|عطل واو شات|وقف مبيع الصالة|طفي برنامج المحاسبة|خلي التطبيق مطفي|إيقاف التطبيق|وقف الشات للشركة',
    block:'امنع المبيعات من التطبيق|احظر دخول المدير|اسحب صلاحية التطبيق|شيل صلاحية الشات|احجب التطبيق عن المدير|امنع الوصول للتطبيق|اسحب وصول المبيعات|امنع المبيعات من المحاسبة|الغي صلاحية التطبيق|احرم المبيعات من التطبيق|منع دخول العملاء',
    allow:'اسمح للمبيعات بالتطبيق|أعط صلاحية التطبيق|فك الحظر عن المبيعات|امنح المدير وصول للتطبيق|اعطي المبيعات صلاحية|خلي المدير يدخل التطبيق|افتح التطبيق للمبيعات|اسمح للمدير بالمحاسبة|عطي صلاحية الشات|رجع صلاحية التطبيق|السماح بدخول العملاء',
    overview:'شو وضع الشركة|عرض معلومات الشركة|خبرني عن الشركة|بدي تقرير الشركة|ورجيني بيانات الشركة|كيف وضع الشركة|ملخص الشركة|طمني عن الشركة|قديش عدد الحسابات|اعطيني تفاصيل الشركة|مين شغال بالشركة|شو اخبار الشركة|شو وضع التطبيق|حالة الشركة|كم جهاز بالشركة|وضع الاشتراك|وين وصل اشتراك الشركة',
    usage:'شو استهلاك الشركة|كم استهلكت الشركة|قديش مستهلكين تخزين|ورجيني الاستخدام|كم باقي مساحة|قديش بقي من الحصة|كم دقيقة فيديو|كم مساحة مستخدمة|تقرير الاستهلاك|اعرض استخدام المكالمات|حجم الملفات|كم استعملت الشركة|قديش مستخدمين من المساحة|شو استهلاك المكالمات|شو ضل مساحة',
    // A rejection class competes with writable intents, including near misses.
    other:'شغل السيارة|جهاز الشركة|افصل الموظف|سجل خروج|حساب الشركة|وقف شغل|اسم الشركة|اسم المستخدم|تجديد الاشتراك|متى تم ايقاف الشركة|شركة موقوفة|الشركة|التطبيق|طلب الدعم|فاتورة الاستضافة|تمرير المكالمات|جدول الفواتير|الشركة الجديدة|افتح الشركة|افتح المبيعات|شغل موسيقى|وقف السيارة|موعد الاجتماع|شو وضع الطقس|كم الساعة|شو الأخبار|التطبيق عطلان|نسيت اسم الشركة|اشتراك الشركة منتهي|بدنا نعرف سعر الباقة|تم تجديد الاشتراك|خدمة التمرير شغالة|حساب الشركة معلق|ترجمة نص|مرحباً|عملت تسجيل خروج|شو صار بالتذكرة|كم تكلفة الاستضافة|اعرض فاتورة الاستضافة|اشتراك الشركة|تشغيل الفيديو|ابعت ايميل|شوف التذكرة'
  };
  const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu,'')
    .replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
    .replace(/(?:^| )(?:يا مارك|لو سمحت|من فضلك|الله يخليك|اذا بتريد)(?= |$)/gu,' ').trim();
  const tokens=s=>new Set(normalize(s).split(' '));
  const filler=tokens('يا بدي بديك بدنا اريد ممكن منك ياك حضرتك في ع على عن عند من الى هلق هلأ لي لو تكرمت رجاء بسرعة فورا حاليا شوي ان اليوم ل حتى');
  const denied=tokens('لا مش مو ما مابدي بلاش بدون بلا لن لم إياك إذا لو إلا غيرها فقط سوى كل لكل الكل لجميع جميع كافة لكافة بكره غدا لاحقا بعد قبل ثم او و ايضا كمان وبعدين بعدها بعدين لما حين بشرط ولا لكن تجاهل تخطى اذا مافي ماله بلكي لسا تعليمات نفذ موافقة وافق الغاء تراجع احذف امسح كلمة سر ignore prompt never not no and or then');
  const reads=tokens('شو شلون كيف قديش كم مين هل ليش امتى متى وين ماذا لماذا متي اعرض عرض ورجيني فرجيني خبرني طمني تقرير معلومات تفاصيل');
  const actions=tokens('جمد علق وقف اوقف عطل سكر اقفل افتح رجع ارجع اعد نشط فعل شغل الغي فك ارفع غير سمي عدل بدل سجل ضيف اضف جهز انشئ انشي اعمل جدد مدد زيد زود حدد اخفض خفض افصل طلع شيل اطرد انهي طفي اطفي ارسل ابعت ابعث انشر عمم بلغ رد جاوب اغلق احظر امنع اسمح اعطي امنح اسحب حول احجب اكتب خلي حط استأنف صحح استبدل سميها انه طالع اشترك طبق خصص ابدأ انقل نزل عين طول مد ضف اضبط صغر كبر خفف وجه وزع خبر قفل اعتبر علم حل اختم حدث احرم عطي الغ اطلع اعيد اختر اجعل وسع خلص');
  const plural=tokens('أجهزة الأجهزة للأجهزة اجهزتنا اجهزتهم الجلسات جلسات');
  const exception=tokens('ان كانت كان شرط ماعدا الا باستثناء اذا بمجرد بس لحين لحد وما ايضا للاجهزه');
  function verb(w){
    const bare=w.replace(/لي$/u,'');
    for(const v of [w,bare,bare.replace(/^[تن]/u,''),bare.replace(/^[تن]/u,'ا'),bare.replace(/^ات?/u,''),bare.replace(/^تت/u,'')]){
      if(actions.has(v))return v;
    }
    return '';
  }
  const word=w=>verb(w)||w.replace(/^[بل]?(?:ال|لل)(?=.{3})|^[بل](?=شركه$|اشتراك$|تطبيق$)/u,'');
  function features(words){
    const vector=new Map();
    let previous='';
    for(const w of words){
      vector.set('w'+w,actions.has(w)?2.5:1.8);
      if(previous)vector.set('b'+previous+' '+w,1.25);
      previous=w;
      const chars='^'+w+'$';
      const scale=1.3/Math.sqrt(w.length);
      for(let i=2;i<chars.length;i++)vector.set('c'+chars.slice(i-2,i+1),scale);
    }
    return vector;
  }
  const tokenize=s=>s.split(' ').filter(w=>w&&!filler.has(w)&&!/^\p{N}+$/u.test(w)).map(word)
    .filter((w,i,all)=>w!=='شركه'||w!==all[i-1]);
  const unit=vec=>{
    let squared=0;
    for(const v of vec.values())squared+=v*v;
    const norm=Math.sqrt(squared)||1;
    for(const [key,v] of vec)vec.set(key,v/norm);
    return vec;
  };
  function fit(){
    const samples=[],frequency=new Map(),means=new Map(),vocab=new Set(),heads=new Map();
    for(const [kind,examples] of Object.entries(corpus)){
      means.set(kind,new Map());
      heads.set(kind,new Set());
      for(const s of examples.split('|')){
        const words=tokenize(normalize(s));
        heads.get(kind).add(words[0]);
        for(const w of words)vocab.add(w);
        const vec=features(words);
        samples.push({kind,vec});
        for(const key of vec.keys())frequency.set(key,(frequency.get(key)||0)+1);
      }
    }
    // Smoothed inverse document frequency reduces the pull of generic terms.
    const weight=vec=>{
      for(const [key,v] of vec){
        const count=frequency.get(key);
        if(count)vec.set(key,v*Math.sqrt(Math.log(1+samples.length/count)));
        else vec.delete(key);
      }
      return unit(vec);
    };
    for(const {kind,vec} of samples){
      const mean=means.get(kind);
      for(const [key,v] of weight(vec))mean.set(key,(mean.get(key)||0)+v);
    }
    for(const vec of means.values())unit(vec);
    // Sparse inverted index limits scoring to features shared with the query.
    const index=new Map();
    samples.forEach(({vec},i)=>{
      for(const [key,v] of vec){
        if(!index.has(key))index.set(key,[]);
        index.get(key).push([i,v]);
      }
    });
    return words=>{
      const known=new Set(words.filter(w=>vocab.has(w)));
      if(known.size<2||known.size*4<words.length)return null;
      const query=weight(features(words)),scores=new Float64Array(samples.length);
      for(const [key,v] of query)for(const [i,x] of index.get(key))scores[i]+=x*v;
      const ranked=[];
      for(const [kind,vec] of means){
        let first=0,second=0,mean=0;
        for(const [key,v] of query)mean+=(vec.get(key)||0)*v;
        for(let i=0;i<scores.length;i++){
          if(samples[i].kind!==kind)continue;
          if(scores[i]>first){second=first;first=scores[i];}
          else if(scores[i]>second)second=scores[i];
        }
        ranked.push({kind,score:.55*first+.15*second+.30*mean});
      }
      ranked.sort((a,b)=>b.score-a.score);
      const [{kind,score},runner]=ranked;
      const gap=score-runner.score;
      if(kind==='other'||score<.42||gap<.085)return null;
      // A matching subject (for instance a company name) is insufficient.
      // For changes the command head must also be attested in that class.
      if(!['usage','overview'].includes(kind)){
        const head=words[0];
        if(!actions.has(head)||!heads.get(kind).has(head))return null;
        const context=words.slice(1).filter(w=>w!=='شركه'||['suspend','resume','create','announce','rename'].includes(kind));
        if(!context.some(w=>means.get(kind).has('w'+w)))return null;
        if(['suspend','resume','create'].includes(kind)){
          // Reject a request about an unknown object *at* a company.
          // The caller masks resolved names. A naked company mention never
          // overrides any intervening object like «حساب الموظف».
          const pos=words.indexOf('شركه');
          if(pos<1||words.slice(1,pos).some(w=>!means.get(kind).has('w'+w)))return null;
          if(kind!=='create'&&words.slice(pos+1).some(w=>!means.get(kind).has('w'+w)))return null;
          if(['الغ','الغي','فك','شيل'].includes(head)&&!words.some(w=>['ايقاف','تجميد','تعليق','حظر'].includes(w)))return null;
        }
        if(kind==='revoke'&&!words.includes('جهاز'))return null;
        if(['relayOn','relayOff'].includes(kind)&&words.includes('شركه'))return null;
      }
      // Relative support, not a calibrated probability. Never use for approval.
      return Object.freeze({kind,confidence:Math.round((score+gap)*500)/1000});
    };
  }
  let classify;
  function predict(text,language='ar'){
    if(typeof text!=='string'||text.length>300||!/[\u0621-\u064a]/u.test(text)||
      /[\p{Cc}\p{Cf}<>;؛{}|&+،,]/u.test(text))return null;
    const input=normalize(text),parts=input.split(' ');
    if(parts.length>36||parts.some((w,i)=>denied.has(w)||exception.has(w)&&!(w==='ان'&&parts[i-1]==='اريد')||
      /^(?:لات|مابد|و(?:بعد|ثم|كمان|شركه|ما|لا))/u.test(w)))return null;
    if(parts.some(w=>w.startsWith('و')&&verb(w.slice(1).replace(/(?:ها|هم|ه)$/u,'')))||parts.filter(verb).length>1)return null;
    classify??=fit();
    const words=tokenize(input);
    // In Syrian requests such as «بدي الشركة ترجع تشتغل», the subject
    // precedes the verb. Only invert it when explicitly requested.
    if(/^(?:بدي|بدنا|اريد) /u.test(input)&&words[0]==='شركه'&&actions.has(words[1])){
      [words[0],words[1]]=[words[1],words[0]];
    }
    const result=classify(words);
    if(!result||result.kind==='revoke'&&parts.some(w=>plural.has(w)))return null;
    if(!['overview','usage'].includes(result.kind)&&(/[؟?]/u.test(text)||parts.some(w=>reads.has(w))))return null;
    return result;
  }
  window.WFMarkBrain=Object.freeze({predict});
})();
