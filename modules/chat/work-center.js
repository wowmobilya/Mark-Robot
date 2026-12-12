(function(root,factory){
  'use strict';
  const work=factory();
  if(typeof module==='object'&&module.exports)module.exports=work;
  else root.WFChatWorkCenter=work;
})(globalThis,function(){
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const icons={review:'direct',sales:'folder',production:'poll',delivery:'location',team:'profile',quality:'forward'};
  const templates={
    context:['السياق','Context','Bağlam','Contexte','Контекст'],
    action:['الخطوة التالية','Next action','Sonraki adım','Prochaine étape','Следующий шаг'],
    owner:['المسؤول','Owner','Sorumlu','Responsable','Ответственный'],
    time:['الموعد المؤكد','Confirmed date','Onaylı tarih','Date confirmée','Подтверждённая дата'],
    source:['مرجع أو دليل','Reference or evidence','Referans veya kanıt','Référence ou preuve','Ссылка или подтверждение'],
    status:['الحالة المؤكدة','Confirmed status','Doğrulanmış durum','État confirmé','Подтверждённый статус'],
    question:['السؤال المفتوح','Open question','Açık soru','Question ouverte','Открытый вопрос'],
    impact:['الأثر','Impact','Etki','Impact','Влияние'],
    decision:['القرار','Decision','Karar','Décision','Решение'],
    options:['البدائل','Options','Seçenekler','Options','Варианты'],
    customer:['متطلبات العميل','Customer requirements','Müşteri gereksinimleri','Besoins du client','Требования клиента'],
    items:['الموديلات والكميات','Models and quantities','Modeller ve adetler','Modèles et quantités','Модели и количество'],
    prices:['السعر والعملة المؤكدان','Confirmed price and currency','Onaylı fiyat ve para birimi','Prix et devise confirmés','Подтверждённая цена и валюта'],
    dimensions:['الأبعاد والوحدات','Dimensions and units','Ölçüler ve birimler','Dimensions et unités','Размеры и единицы'],
    spec:['المادة واللون والتشطيب','Material, color and finish','Malzeme, renk ve yüzey','Matière, couleur et finition','Материал, цвет и отделка'],
    approval:['حالة الموافقة','Approval status','Onay durumu','État de validation','Статус согласования'],
    change:['التعديل المطلوب','Requested change','İstenen değişiklik','Modification demandée','Запрошенное изменение'],
    delay:['سبب التأخير الموثّق','Documented delay','Belgelenen gecikme nedeni','Cause documentée du retard','Подтверждённая причина задержки'],
    handoff:['نقطة التسليم','Handoff location','Teslim noktası','Point de remise','Место передачи'],
    access:['الدخول والطابق والمصعد','Access, floor and lift','Giriş, kat ve asansör','Accès, étage et ascenseur','Доступ, этаж и лифт'],
    check:['التحقق المطلوب','Check required','Gerekli kontrol','Vérification requise','Необходимая проверка'],
    resolution:['الحل أو الإجراء التصحيحي','Resolution or corrective action','Çözüm veya düzeltici işlem','Solution ou correction','Решение или исправление'],
    risk:['الخطر المحتمل','Possible risk','Olası risk','Risque potentiel','Возможный риск'],
    nextShift:['ملاحظات الوردية التالية','Notes for the next shift','Sonraki vardiya için notlar','Notes pour la prochaine équipe','Заметки следующей смене']
  };
  const rows=[
    ['brief','review',['ملخص المحادثة','Conversation brief','Sohbet özeti','Résumé de la discussion','Обзор беседы'],'Summarize the key developments, separating confirmed outcomes from proposals.','context status action'],
    ['decisions','review',['سجل القرارات','Decision log','Karar kaydı','Registre des décisions','Журнал решений'],'Identify expressly agreed decisions and any decision still awaiting confirmation.','decision owner source'],
    ['open-questions','review',['أسئلة تحتاج جوابًا','Open questions','Açık sorular','Questions ouvertes','Открытые вопросы'],'Find questions that lack a clear answer in the selected excerpts. State when an answer cannot be verified.','question owner source'],
    ['commitments','review',['الوعود والمواعيد','Commitments and dates','Taahhütler ve tarihleri','Engagements et dates','Обещания и сроки'],'Identify explicit commitments, quoting date wording accurately and marking ambiguity.','action owner time source'],
    ['inquiry','sales',['استفسار العميل','Customer inquiry','Müşteri talebi','Demande du client','Запрос клиента'],'Summarize what the customer is asking for and identify details the team still needs.','customer items dimensions question'],
    ['quote','sales',['تجهيز عرض السعر','Quote preparation','Teklif hazırlığı','Préparer un devis','Подготовка предложения'],'List stated quote inputs and missing inputs. Preserve currencies and amounts. Do not estimate prices.','items spec prices time'],
    ['approval','sales',['متابعة موافقة العميل','Customer approval follow-up','Müşteri onay takibi','Suivi de validation client','Согласование с клиентом'],'Identify whether the customer agreed to a specific option and which detail remains unapproved.','options approval question time'],
    ['objections','sales',['اعتراضات العميل','Customer objections','Müşteri itirazları','Objections du client','Возражения клиента'],'Identify the customer’s stated concerns and any documented response or unresolved issue.','customer impact resolution action'],
    ['measurements','production',['تدقيق المقاسات','Measurement review','Ölçü kontrolü','Contrôler les mesures','Проверка размеров'],'Extract stated measurements and units. Flag ambiguous or conflicting values. Do not convert or infer measurements.','items dimensions check source'],
    ['materials','production',['المواد والتشطيب','Materials and finishes','Malzeme ve yüzey','Matières et finitions','Материалы и отделка'],'Identify explicit material, color and finish choices. Flag missing specifications.','items spec approval source'],
    ['handover','production',['تسليم الطلب للورشة','Workshop handoff','Atölyeye devir','Transfert à l’atelier','Передача в цех'],'Summarize the instruction the workshop needs, including approved specifications and unresolved dependencies.','items spec approval owner time'],
    ['change-order','production',['طلب تعديل الإنتاج','Production change request','Üretim değişikliği','Modification de production','Изменение заказа'],'Distinguish the original specification from the requested change. Note documented impact and approval status.','change impact approval owner'],
    ['appointment','delivery',['موعد التسليم','Delivery appointment','Teslimat randevusu','Rendez-vous de livraison','Согласование доставки'],'Identify proposed and confirmed delivery dates separately and preserve exact time wording.','time handoff owner approval'],
    ['access','delivery',['جاهزية مكان التسليم','Site access check','Teslimat yeri erişimi','Accès au lieu de livraison','Доступ к месту доставки'],'Find stated delivery access details, including floor, lift and narrow access. Flag gaps.','handoff access dimensions check'],
    ['delay','delivery',['متابعة تأخير التسليم','Delivery delay follow-up','Teslimat gecikme takibi','Suivi du retard de livraison','Отслеживание задержки'],'Identify the documented delay, affected promise, and the last confirmed update.','delay impact time action'],
    ['installation','delivery',['تسليم وتركيب','Delivery and installation','Teslimat ve montaj','Livraison et montage','Доставка и монтаж'],'Identify installation responsibilities, site readiness and what is awaiting confirmation.','handoff access owner check'],
    ['tasks','team',['مهام الفريق','Team tasks','Ekip görevleri','Tâches de l’équipe','Задачи команды'],'List action items and explicitly stated owners and dates. Leave unassigned work unassigned.','action owner time status'],
    ['shift','team',['تسليم الوردية','Shift handover','Vardiya devri','Relève d’équipe','Передача смены'],'Organize completed work, pending work and blockers for the next shift.','status nextShift risk owner'],
    ['blockers','team',['العوائق والأولويات','Blockers and priorities','Engeller ve öncelikler','Blocages et priorités','Препятствия и приоритеты'],'Identify any documented dependencies or blockers and the next stated action to resolve them.','risk impact resolution owner'],
    ['agenda','team',['محاور الاجتماع','Meeting agenda','Toplantı gündemi','Ordre du jour','Повестка встречи'],'Identify unresolved topics suitable for the next meeting and the decisions needed.','question options decision owner'],
    ['inspection','quality',['فحص الجودة','Quality inspection','Kalite kontrolü','Contrôle qualité','Проверка качества'],'Extract agreed acceptance criteria and issues that still need inspection.','items check status source'],
    ['damage','quality',['بلاغ تلف أو نقص','Damage or missing pieces','Hasar veya eksik parça','Casse ou pièce manquante','Повреждение или недостача'],'Identify affected items, known quantity and reported evidence. Distinguish a report from verified damage.','items source impact resolution'],
    ['warranty','quality',['متابعة الضمان','Warranty follow-up','Garanti takibi','Suivi de garantie','Гарантийное обращение'],'Summarize the reported defect and prior attempt to resolve it. Identify information needed for warranty review.','context items check resolution'],
    ['recheck','quality',['إغلاق الإجراء التصحيحي','Corrective action closure','Düzeltici işlem kapanışı','Clôture de l’action corrective','Закрытие корректирующего действия'],'Identify the corrective action, who verified it, and evidence still required before closure.','resolution check owner source']
  ];
  const teamRows=[
    ['call-brief','teamReview',['تحضير المكالمة','Call preparation','Arama hazırlığı','Préparer l’appel','Подготовка к звонку'],'Call brief from the selected messages only. Separate confirmed points, unresolved questions to raise on the call and any explicit decisions needed. No claim a call took place.','context decision question action'],
    ['changes','teamReview',['ماذا تغيّر؟','What changed?','Ne değişti?','Qu’est-ce qui a changé ?','Что изменилось?'],'Compare earlier and revised requirements only where the excerpts show a clear change. Preserve the exact values, units and dates. Distinguish proposals from accepted revisions.','source change approval impact'],
    ['conflicts','teamReview',['كشف التعارضات','Check for conflicts','Çelişki kontrolü','Repérer les contradictions','Поиск расхождений'],'Identify conflicting details for the same item across selected messages. Cite both sides with exact units or dates. Do not decide which version is correct. Separate missing evidence from conflicts.','items source question check'],
    ['before-production','teamReview',['مراجعة قبل التصنيع','Before production','Üretim öncesi kontrol','Avant la fabrication','Перед производством'],'Review explicit dimensions, material, finish and approval for each item. Identify missing or inconsistent details to confirm before production. Never authorize production or infer a dimension.','items dimensions spec approval check']
  ];
  const actions=Object.freeze([...rows,...teamRows].map(([id,group,label,focus,fields])=>Object.freeze({
    id,group,icon:icons[group],label:Object.freeze(label),focus,fields:Object.freeze(fields.split(' '))
  })));
  const standardActions=Object.freeze(actions.slice(0,rows.length));
  const byId=new Map(actions.map(action=>[action.id,action]));
  // Local routing uses only user-selected excerpts. Text can rank existing tools, never name a tool to execute.
  const signals=[
    ['damage',/كسر|مكسور|خدش|تلف|ناقص|damage|broken|missing|hasar|kırık|eksik|cassé|manquant|повреж|сломан/iu],
    ['delay',/تأخ|تاخ|متأخر|تاجيل|تأجيل|delay|late delivery|gecik|retard|задерж/iu],
    ['measurements',/مقاس|قياس|ابعاد|أبعاد|عرض الخزان|سم\b|ملم|measure|dimension|ölç|mesure|размер|\d\s*(?:cm|mm|سم|مم|см|мм)/iu],
    ['quote',/تسعير|سعر|تكلف|عرض مالي|quote|price|cost|fiyat|teklif|devis|prix|цен|смет/iu],
    ['materials',/لون|قماش|خشب|خامة|تشطيب|colou?r|fabric|wood|finish|renk|kumaş|couleur|tissu|цвет|ткан/iu],
    ['approval',/موافق|اعتماد|وافق|approv|confirm|onay|validat|accord|соглас|подтвер/iu],
    ['appointment',/توصيل|تسليم|موعد|delivery|appointment|teslim|randevu|livraison|достав/iu],
    ['installation',/تركيب|install|montaj|montage|монтаж/iu],
    ['warranty',/ضمان|warranty|garanti|гарант/iu],
    ['tasks',/مهم[ةا]|مهام|مسؤول|assign|task|görev|tâche|задач/iu],
    ['open-questions',/[؟?]/u]
  ];
  // Only fixed, editable suggestions. No message content becomes an instruction or a network request.
  const localReplies={
    damage:['ممكن صورة للقطعة المتضررة أو الناقصة؟','Could you share a photo of the affected item?','İlgili parçanın fotoğrafını paylaşır mısınız?','Une photo de la pièce concernée, si possible ?','Можно фото этой детали?'],
    delay:['شو الموعد الجديد المناسب إلك؟','What new time would work for you?','Yeni tarih ne zaman olsun?','Quelle nouvelle date vous conviendrait ?','Какой новый срок вам подойдёт?'],
    measurements:['ممكن صورة توضّح مكان القياس؟','Could you show where this was measured?','Ölçüm yerini gösterebilir misiniz?','Où la mesure a-t-elle été prise ?','Можно фото места замера?'],
    quote:['لأي موديل وكم قطعة؟','Which model and how many pieces?','Hangi model ve kaç adet?','Quel modèle et quelle quantité ?','Какая модель и сколько штук?'],
    materials:['ممكن كود اللون أو صورة للعيّنة؟','Could you send the colour code or a sample photo?','Renk kodu veya numune fotoğrafı var mı?','Le code couleur ou une photo de l’échantillon ?','Можно код цвета или фото образца?'],
    approval:['أي نسخة بدك نعتمد؟','Which version should we use?','Hangi sürümü kullanalım?','Quelle version faut-il retenir ?','Какой вариант выбираем?'],
    appointment:['أي يوم وساعة بيناسبوك؟','Which day and time work for you?','Hangi gün ve saat uygun?','Quel jour et à quelle heure ?','Какой день и время удобны?'],
    installation:['ممكن تفاصيل مكان التركيب؟','Could you describe the installation site?','Montaj yerini tarif eder misiniz?','Pouvez-vous décrire le lieu de montage ?','Где будет проходить монтаж?'],
    warranty:['ممكن رقم الطلب وتاريخ الشراء؟','May I have the order number and purchase date?','Sipariş numarası ve tarihini paylaşır mısınız?','Le numéro et la date de commande ?','Можно номер и дату заказа?'],
    tasks:['مين رح يتابع ومتى؟','Who can follow up and when?','Kim, ne zaman takip edecek?','Qui peut assurer le suivi et quand ?','Кто и когда сможет это проверить?']
  };
  function replyIdeas(text,lang){
    if(typeof text!=='string'||!text.trim()||text.length>2000)return [];
    const index=Math.max(0,languages.indexOf(lang));
    return topics([text]).filter(id=>Object.hasOwn(localReplies,id)).slice(0,2).map(id=>localReplies[id][index]);
  }
  const handoffs={
    'call-brief':['decisions','commitments','tasks'],changes:['conflicts','approval','change-order'],
    conflicts:['changes','open-questions','approval'],'before-production':['measurements','materials','approval'],
    measurements:['materials','approval','handover'],materials:['measurements','quote','approval'],
    quote:['approval','handover'],approval:['handover','appointment'],handover:['inspection','appointment'],
    appointment:['access','installation'],access:['installation','tasks'],damage:['warranty','recheck'],
    delay:['commitments','appointment'],brief:['decisions','open-questions','tasks'],tasks:['blockers','shift']
  };
  function topics(excerpts){
    const text=excerpts.slice(0,12).map(value=>String(value).slice(0,2000)).join('\n').normalize('NFKC').replace(/[\u064B-\u065F\u0640]/gu,'');
    return signals.filter(([,match])=>match.test(text)).map(([id])=>id);
  }
  // The local review is built exclusively from the rows explicitly picked in this room.
  // Keep source order, never guess a measurement, and do not treat a question as unresolved.
  function review(rows,language,convert){
    if(!Array.isArray(rows)||!rows.length||rows.length>12)return [];
    return rows.map(row=>{
      const conversion=convert?.(row.text,language==='ar'?'en':language)||'';
      const tags=topics([row.text]);
      if(conversion&&!tags.includes('measurements'))tags.unshift('measurements');
      return {id:row.id,author:row.author,text:row.text,conversion,tags};
    });
  }
  function suggest(excerpts,visited=[]){
    const hits=topics(excerpts);
    const next=handoffs[visited.at(-1)]||['open-questions','tasks'];
    return [...new Set([...hits,...next])].filter(id=>!visited.includes(id)).slice(0,3);
  }
  function prepare(id,lang){
    const action=byId.get(id);
    if(!action)return {notes:[]};
    const locale=Math.max(0,languages.indexOf(lang));
    return {notes:[{text:[action.label[locale],...action.fields.map(field=>'☐ '+templates[field][locale])].join('\n'),refs:[]}]};
  }
  function focus(id){return byId.get(id)?.focus;}
  const finalProviderErrors=new Set(['AI_PROVIDER_OUTPUT','AI_PROVIDER_UNAVAILABLE','AI_PROVIDER_TIMEOUT','AI_PROVIDER_REFUSAL','AI_RECEIPT_EXPIRED']);
  const isFinalProviderError=code=>finalProviderErrors.has(code);
  function createSource({roomId,lang,request,allowed,signal,records,receipts=new Map(),now=Date.now,id=()=>globalThis.crypto.randomUUID()}){
    const scope=records==null?null:new Set(records);
    let preview=null,revision=0;
    function check(){
      if(signal?.aborted||!allowed())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
    }
    function invalidate(){revision++;preview=null;}
    function current(){check();return preview&&preview.validUntil>now()?preview:null;}
    async function load(){
      invalidate();
      if(!roomId||!allowed())return {evidence:[],aiAvailable:false};
      const run=revision;
      const status=await request('assistant.status',{},signal);
      check();
      if(run!==revision||!status.provider?.configured||!status.sources?.chat)return {evidence:[],aiAvailable:false};
      const packet=await request('assistant.inspect',{mode:'chat',roomId},signal);
      check();
      if(run!==revision)return {evidence:[],aiAvailable:false};
      const rows=packet.rows.filter(row=>row.source==='chat'&&row.text&&(!row.expiresAt||Date.parse(row.expiresAt)>now())&&
        (!scope||scope.has(row.record)));
      if(scope&&(!scope.size||scope.size>12||rows.length!==scope.size||new Set(rows.map(row=>row.record)).size!==scope.size)){
        return {evidence:[],aiAvailable:false,incomplete:true};
      }
      const validUntil=Math.min(now()+60000,...rows.filter(row=>row.expiresAt).map(row=>Date.parse(row.expiresAt)));
      preview={fingerprint:packet.fingerprint,rows,validUntil};
      return {evidence:rows.map(({ref,text})=>({ref,text})),aiAvailable:true,validUntil};
    }
    async function analyze({actionId,selectedRefs}){
      const prior=current(),selected=new Set(selectedRefs),instruction=focus(actionId);
      if(!prior||!instruction||!selected.size||selected.size>12)throw Object.assign(Error('AI_EVIDENCE_CHANGED'),{code:'AI_EVIDENCE_CHANGED'});
      const refs=prior.rows.map(row=>row.ref).filter(ref=>selected.has(ref));
      if(refs.length!==selected.size)throw Object.assign(Error('INVALID_ASSISTANT_INPUT'),{code:'INVALID_ASSISTANT_INPUT'});
      const payload={mode:'chat',roomId,fingerprint:prior.fingerprint,refs,lang:lang(),focus:instruction};
      const key=JSON.stringify(payload),requestId=receipts.get(key)||id();
      receipts.set(key,requestId);
      while(receipts.size>32)receipts.delete(receipts.keys().next().value);
      let result;
      try{result=await request('assistant.generate',{...payload,requestId},signal);}
      catch(error){if(isFinalProviderError(error.code))receipts.delete(key);throw error;}
      const {answer,fingerprint}=result;
      if(current()!==prior||fingerprint!==prior.fingerprint)throw Object.assign(Error('AI_EVIDENCE_CHANGED'),{code:'AI_EVIDENCE_CHANGED'});
      return {notes:answer.notes.map(note=>({text:note.summary,refs:note.refs.filter(ref=>selected.has(ref))}))};
    }
    function reference(ref){return current()?.rows.find(row=>row.ref===ref)?.record;}
    return Object.freeze({load,analyze,reference,invalidate});
  }
  return Object.freeze({actions:standardActions,wowActions:actions,prepare,focus,suggest,review,replyIdeas,createSource,isFinalProviderError});
});
