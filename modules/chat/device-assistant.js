// Pure, bounded on-device assistance. Only the public example index survives a request.
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WOWDeviceAssistant=api;
})(globalThis,function(){
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const replies={
    help:[
      'أقدر أساعدك بالصوت والفيديو والأذونات والانضمام، وأحوّل المقاسات. للتلخيص أو استخراج المهام اكتب «لخّص» أو «استخرج المهام» والصق النص في السطر التالي.',
      'Ask me about calls, permissions or joining, or enter a measurement. To work with notes, type “Summarize” or “Extract tasks” and paste your text on the next line.',
      'Arama, izin ve katılma konularında yardımcı olabilir veya ölçüleri dönüştürebilirim. “Özetle” ya da “Görevleri çıkar” yazıp metni alt satıra yapıştır.',
      'Je peux aider pour les appels, les autorisations, les invitations et les mesures. Écris « Résume » ou « Extrais les tâches » puis colle le texte à la ligne suivante.',
      'Могу подсказать, как настроить звонки, разрешения и вход, или перевести размеры. Напишите «Сделай краткое резюме» или «Выдели задачи» и вставьте текст со следующей строки.'
    ],
    audio:[
      'إذا الصوت عم يقطّع، جرّب توقف الفيديو مؤقتًا على شبكة مستقرة. إذا الطرف الثاني ما عم يسمعك، تأكّد إن الميكروفون مو مكتوم. إذا ظهر «الميكروفون غير متاح»، اضغط «إعادة توصيل الميكروفون».',
      'For choppy sound, pause video and use a stable connection. If the other person cannot hear you, check that you are unmuted. If the mic is unavailable, tap “Reconnect microphone”.',
      'Ses kesiliyorsa videoyu durdur ve sabit bir bağlantı dene. Karşı taraf seni duymuyorsa mikrofonun açık olduğunu kontrol et. Mikrofon kullanılamıyorsa “Mikrofonu yeniden bağla” seçeneğine dokun.',
      'Si le son coupe, suspends la vidéo et essaie une connexion stable. Si on ne t’entend pas, vérifie que le micro est actif. Si le micro est indisponible, touche « Reconnecter le micro ».',
      'Если звук прерывается, отключите видео и проверьте сеть. Если вас не слышно, проверьте, включён ли микрофон. Если он недоступен, нажмите «Подключить микрофон».'
    ],
    camera:[
      'ارجع للمكالمة وتأكد إن الكاميرا شغالة. أغلق أي تطبيق آخر يستخدمها وراجع إذن الكاميرا. إذا ظهر خيار «إعادة توصيل الكاميرا» اضغط عليه، وجرّب الصوت فقط إذا الشبكة ضعيفة.',
      'Return to the call and check that the camera is on. Close other camera apps and check camera permission. Tap “Reconnect camera” if offered. Try audio only on a weak connection.',
      'Aramaya dön, kameranın açık olduğunu ve kamera iznini kontrol et. Kamerayı kullanan diğer uygulamaları kapat. Varsa “Kamerayı yeniden bağla”ya dokun. Zayıf ağda yalnızca sesi dene.',
      'Reviens à l’appel, vérifie que la caméra est active et autorisée, puis ferme les autres applis qui l’utilisent. Touche « Reconnecter la caméra » si proposé. Si le réseau est faible, passe en audio.',
      'Вернитесь в звонок и проверьте, включена ли камера и есть ли разрешение. Закройте другие приложения с камерой и попробуйте подключить её заново. При слабой сети оставьте только звук.'
    ],
    lock:[
      'ابدأ المكالمة والتطبيق مفتوح. على أندرويد تأكد من ظهور إشعار المكالمة. قد يوقف الجهاز الفيديو مؤقتًا عند قفل الشاشة. افتح الشاشة وارجع للمكالمة، وجرّب إعادة توصيل الميكروفون أو الكاميرا إذا ظهر الخيار.',
      'Start the call with the app open. On Android, check for the ongoing call notification. The phone may pause video on lock. Unlock, return to the call and reconnect the microphone or camera if prompted.',
      'Aramayı uygulama açıkken başlat. Android’de arama bildirimini kontrol et. Ekran kilitlenince telefon videoyu duraklatabilir. Kilidi açıp aramaya dön ve gerekirse mikrofonu veya kamerayı yeniden bağla.',
      'Démarre l’appel avec l’application ouverte. Sur Android, vérifie la notification d’appel. Le téléphone peut suspendre la vidéo au verrouillage. Déverrouille, reviens à l’appel et reconnecte le micro ou la caméra si proposé.',
      'Начните звонок при открытом приложении. На Android проверьте уведомление о звонке. При блокировке экрана видео может остановиться. Разблокируйте экран, вернитесь в звонок и при необходимости снова подключите микрофон или камеру.'
    ],
    permissions:[
      'في إعدادات الهاتف افتح أذونات واو شات، أو أذونات الموقع إذا كنت تستخدم المتصفح. اسمح بالميكروفون للمكالمات والكاميرا للفيديو أو مسح الرمز، ثم جرّب من جديد. الموافقة بتكون منك على الجهاز.',
      'Open the phone’s app permissions for WOW CHAT or the site permissions in your browser. Allow microphone access for calls and camera access for video or QR scanning, then retry. Only you can approve the prompts.',
      'Telefonun WOW SOHBET izinlerini veya tarayıcıdaki site izinlerini aç. Arama için mikrofona, görüntü ve QR taraması için kameraya izin verip tekrar dene. İzinleri kendin onaylamalısın.',
      'Ouvre les autorisations de WOW TCHAT sur le téléphone ou celles du site dans le navigateur. Autorise le micro pour les appels et la caméra pour la vidéo ou les codes QR, puis réessaie. Tu dois confirmer sur l’appareil.',
      'Откройте разрешения ВАУ ЧАТ на телефоне или разрешения сайта в браузере. Разрешите микрофон для звонков и камеру для видео или QR. Подтвердите на устройстве и повторите попытку.'
    ],
    join:[
      'من شاشة الدخول افتح «الدخول والانضمام» واختر «مسح الرمز». امسح دعوة المالك بالكاميرا أو اخترها من الصور. الدعوة الصحيحة تفتح صفحة التفعيل. إذا ما معك دعوة، اختر «طلب انضمام».',
      'Open the join options on the sign-in screen. Scan the owner’s QR invitation with your camera or choose its image. A valid invitation opens activation. Without an invitation, request to join.',
      'Giriş ekranında katılma seçeneklerini aç. Sahibin QR davetini kamerayla tara veya görsellerden seç. Geçerli davet etkinleştirme sayfasını açar. Davetin yoksa katılma isteği gönder.',
      'Sur l’écran de connexion, ouvre les options pour rejoindre l’équipe. Scanne le code QR du propriétaire ou choisis son image. Une invitation valide ouvre l’activation. Sinon, demande à rejoindre l’équipe.',
      'На экране входа откройте варианты подключения. Отсканируйте QR приглашения владельца или выберите его изображение. Действующее приглашение откроет активацию. Если приглашения нет, подайте заявку.'
    ],
    privacy:[
      'أحلّل على الجهاز النص اللي بتكتبه أو بتلصقه هون فقط. ما ببحث بمحادثاتك ولا بملفات الشركة. إذا اخترت التحليل السحابي، راجع المقتطفات واسم الخدمة قبل الإرسال.',
      'On-device answers use only what you type or paste here. I cannot look through your chats or company files. For cloud analysis, review the excerpts and provider before sending.',
      'Cihazdaki yanıtlar yalnızca buraya yazdığın veya yapıştırdığın metni kullanır. Sohbetlerine veya şirket dosyalarına erişemem. Bulut analizinde göndermeden önce alıntıları ve sağlayıcıyı incele.',
      'Sur cet appareil, je traite uniquement le texte écrit ou collé ici. Je ne consulte ni tes conversations ni les fichiers de l’entreprise. Pour une analyse en ligne, vérifie les extraits et le fournisseur avant l’envoi.',
      'На устройстве я обрабатываю только текст, который вы ввели или вставили здесь. Я не просматриваю чаты и файлы компании. Перед облачным анализом проверьте фрагменты и поставщика.'
    ],
    units:[
      'اكتب قياسًا واحدًا بوحدة واضحة، مثل 120 × 60 سم. استخدم نفس الوحدة لكل الأبعاد وتجنب فواصل الآلاف.',
      'Enter one measurement such as 120 × 60 cm. Use the same unit for each dimension and omit thousands separators.',
      '120 × 60 cm gibi tek bir ölçü gir. Tüm boyutlarda aynı birimi kullan ve binlik ayırıcı ekleme.',
      'Saisis une seule mesure, par exemple 120 × 60 cm. Utilise une seule unité et évite les séparateurs de milliers.',
      'Введите один размер, например 120 × 60 см. Используйте одинаковые единицы и не разделяйте тысячи.'
    ],
    summary:['مقتطفات من نصّك','Highlights from your text','Metninden önemli bölümler','Extraits de ton texte','Фрагменты вашего текста'],
    tasks:['مهام محتملة من نصّك، راجعها قبل إضافتها','Possible tasks from your text. Review before adding','Metnindeki olası görevleri eklemeden önce kontrol et','Tâches possibles à vérifier avant ajout','Проверьте возможные задачи перед добавлением'],
    empty:['الصق النص في سطر جديد بعد طلبك. ما عندي وصول لباقي المحادثة.','Paste your text on a new line after the request. I cannot read the rest of the chat.','İsteğin altına metni yapıştır. Sohbetin geri kalanını okuyamam.','Colle ton texte à la ligne après la demande. Je ne peux pas lire le reste de la conversation.','Вставьте текст со следующей строки. Остальную переписку я не вижу.'],
    none:['ما لقيت مهام واضحة. اكتب كل مهمة بسطر قصير يبدأ بفعل أو بشرطة.','No clear tasks found. Start each short line with an action or a dash.','Belirgin görev bulamadım. Her kısa satıra bir eylemle veya tireyle başla.','Aucune tâche claire. Commence chaque ligne courte par un verbe ou un tiret.','Задачи не найдены. Начните каждую короткую строку с действия или дефиса.'],
    long:['قسّم النص إلى أجزاء أقصر من 1800 محرف.','Split the text into sections under 1,800 characters.','Metni 1800 karakterden kısa parçalara böl.','Découpe le texte en extraits de moins de 1 800 caractères.','Разделите текст на части короче 1800 символов.']
  };

  // Labeled utterances, shared across locales so a bilingual team may ask in another language.
  const samples={
    audio:'ليش الصوت عم يقطع بالمكالمة|الصوت عم يقطع|مشكلة الصوت بالمكالمة|الصوت فيه تقطيع|صوتي عم يقطع|ما عم يوصل صوتي للطرف التاني|صوتي ما عم يوصل|الصوت مافي|ليش ما عم بسمعهم|صوت المكالمة|الصوت مو واضح|الصوت بالمكالمة سيئ|مشكلة في الصوت|صوت المايك مقطوع|صوتي ما عم يطلع|الميكروفون لا يعمل|المايك مو شغال|ما عم اسمع صوت|انقطع الصوت|الصوت انقطع|سماعة البلوتوث لا تعمل|الميكروفون ما بيشتغل|ما عم اسمع|ما عم يسمعوني|ما بسمع الطرف الثاني|الميكروفون مو شغال|الميكروفون مكتوم|الصوت ضعيف|المايك ما بيشتغل|الصوت رايح|why does call audio cut out|bad audio|choppy sound|no sound|mic not working|microphone not working|microphone does not work|i can’t hear the caller|sound cuts out during a call|audio keeps dropping|call keeps cutting out|no audio|broken microphone|cannot hear anyone|the other person can’t hear me|cannot hear the other person|they cannot hear me|microphone unavailable|aramada ses neden kesiliyor|ses gelmiyor|mikrofon çalışmıyor|pourquoi le son se coupe pendant un appel|micro ne marche pas|pas de son|почему пропадает звук при звонке|не слышно|не работает микрофон',
    camera:'الكاميرا ما عم تشتغل|ما في صورة بالمكالمة|الفيديو يعلق|الفيديو ما بيشتغل|الكاميرا ما بتشتغل|الكاميرا لا تعمل|كاميرا المكالمة سوداء|الشاشة سوداء أثناء الفيديو|بدي شغل الكاميرا|كيف فعل الكاميرا|الفيديو عم يقطع|مشاكل الفيديو|الكاميرا متوقفة|الصورة مجمدة|الطرف الثاني ما بشوفني|camera not working|why is my camera off|frozen video|video stuck|no picture in call|black screen on video call|kamera çalışmıyor|görüntü donuyor|caméra ne fonctionne pas|vidéo bloquée|камера не работает|видео зависло',
    lock:'المكالمة مع قفل الشاشة|الشاشة مسكرة|الصوت يقطع لما بقفل الشاشة|لما اطفي الشاشة|لما بطفي الشاشة أثناء الاتصال|الشاشة مقفلة|الشاشة مطفية|سكرت الشاشة|المكالمة بتقطع لما تسكر الشاشة|الصوت بيفصل بس تسكر الشاشة|قفل الشاشة|الفيديو والشاشة مقفلة|اتصال بالخلفية|المكالمة في الخلفية|call with screen locked|sound cuts out when phone locks|video stops when screen turns off|screen off|phone screen goes dark|screen locked and video stops|phone locked|background calls|video stops on lock|ekran kilitliyken arama|arka planda arama|appel écran verrouillé|écran éteint|appel en arrière plan|звонок при блокировке экрана|выключен экран',
    permissions:'كيف افعل الاذونات|اذونات التطبيق|صلاحيات الميكروفون|اذن الكاميرا|صلاحيات الكاميرا|أين أجد أذونات الكاميرا|تفعيل الاذونات|اذن الميكروفون|صلاحيات التطبيق|السماح بالميكروفون|رفضت الاذن|microphone permission|camera access denied|allow microphone access|give permission|camera permission|enable microphone|app permissions|allow camera|enable permissions|kamera izni|mikrofon izni|uygulama izinleri|autorisation du micro|accès caméra refusé|autorisations|разрешение камеры|доступ к микрофону|разрешения',
    join:'كيف انضم للشركة|بدي انضم للفريق|كيف امسح الباركود|مسح الرمز|مسح الكود|امسح رمز الدعوة|دخول عن طريق الباركود|رمز الدعوة|رابط الانضمام|امسح كود qr|تفعيل الدعوة|الدخول مع qr|كيف اسجل الدخول بالباركود|دعوة المالك|كيف افعل حساب الشركة بالدعوة|طلب انضمام|scan qr code|owner invitation|how to join the team|join company|activate account|şirkete katılmak|qr kodu tara|davetiye|rejoindre mon équipe|scanner le code qr|invitation|как присоединиться к команде|сканировать qr код|приглашение',
    privacy:'الخصوصية|هل تقرأ رسائلي|وين بتروح بياناتي|خصوصيتي|هل محادثاتي خاصة|هل تشوف محادثاتي|هل ترسل بياناتي|هل بتقرأ محادثاتي|هل تحفظ كلامي|privacy|do you read my messages|where does my data go|can you see my chats|are my chats private|can anyone read my conversations|gizlilik|mesajlarımı okuyor musun|confidentialité|lis tu mes messages|конфиденциальность|читаешь мои сообщения',
    units:'حول المقاس|تحويل المقاسات|قياسات|حول|convert|dimensions|measurements|ölçüleri dönüştür|dönüştür|convertis|mesures|переведи размеры|размеры',
    tasks:'استخرج المهام|رتب المهام|طلعلي المهام|المهام|قائمة مهام|extract tasks|action items|tasks|make a checklist|görevleri çıkar|görevler|extrais les tâches|tâches|выдели задачи|задачи',
    summary:'لخص النص التالي|لخص|لخصلي|لخص المحادثة|تلخيص|ملخص|summarize this text|summarize|summarise|summary|bu metni özetle|özetle|résume ce texte|résume|résumé|сделай краткое резюме|кратко|подведи итог'
  };
  function normalize(text){
    return text.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[إأآ]/gu,'ا').replace(/ى/gu,'ي').replace(/ı/gu,'i')
      .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  }
  const ignored=new Set('ليش كيف شو عم بدي من الي في وين لو بقدر عندي فيني رح على كتير اذا هل the a an why how to do my is are i me need can if you what when during de la le les des du un une ce je mon pourquoi est ve nasil как почему в на'.split(' '));
  const terms=text=>normalize(text).split(' ').filter(word=>word.length>1&&!ignored.has(word));
  function features(words,grams){
    const tf=new Map();
    function add(feature,weight){tf.set(feature,(tf.get(feature)||0)+weight);}
    for(const word of words){
      add(word,1);
      // Subword overlap helps spelling differences and inflected forms.
      if(grams&&word.length>2)for(let i=0;i<=word.length-3;i++)add('#'+word.slice(i,i+3),.39);
    }
    return tf;
  }
  function index(documents,grams=false){
    const counts=new Map();
    const vectors=documents.map(words=>features(words,grams));
    for(const vector of vectors)for(const key of vector.keys())counts.set(key,(counts.get(key)||0)+1);
    function weight(vector){
      let norm=0;
      for(const [key,tf] of vector){
        const w=Math.sqrt(tf)*(1+Math.log((1+vectors.length)/(1+(counts.get(key)||0))));
        vector.set(key,w);norm+=w*w;
      }
      if(norm>0)for(const [key,w] of vector)vector.set(key,w/Math.sqrt(norm));
      return vector;
    }
    return {vectors:vectors.map(weight),query:words=>weight(features(words,grams))};
  }
  function dot(a,b){
    let total=0;
    for(const [key,value] of a)total+=value*(b.get(key)||0);
    return total;
  }
  let classifier;
  function classify(text){
    if(!classifier){
      const rows=Object.entries(samples).flatMap(([tag,lines])=>lines.split('|').map(line=>({tag,words:terms(line)})));
      const model=index(rows.map(row=>row.words),true);
      classifier=input=>{
        const q=model.query(terms(input)),scores=new Map();
        for(const [i,v] of model.vectors.entries()){
          const tag=rows[i].tag;
          scores.set(tag,Math.max(scores.get(tag)||0,dot(v,q)));
        }
        const [[best,first],[,second]]=[...scores].sort((a,b)=>b[1]-a[1]);
        // Short generic terms and conflicting topics should invite a more specific question.
        return first>=.46&&first-second>=.065?best:'help';
      };
    }
    return classifier(text);
  }

  // Only complete source sentences are quoted. No dates, owners or numbers are inferred.
  function sentences(body){
    const unique=new Map();
    const separated=body.replace(/([.!?؟])\s+/gu,'$1\n');
    for(const text of separated.split(/[\n\r\u2028\u2029]+/u)){
      const line=text.trim(),key=line.toLowerCase();
      if(line&&!unique.has(key)&&/[\p{L}\p{N}]/u.test(line))unique.set(key,line);
    }
    return [...unique.values()];
  }
  function highlights(lines){
    if(lines.length<=2)return lines;
    const words=lines.map(terms);
    const {vectors}=index(words);
    const centroid=new Map();
    for(const v of vectors)for(const [term,w] of v)centroid.set(term,(centroid.get(term)||0)+w/vectors.length);
    const top=[];
    // Maximal marginal relevance favors representative, distinct sentences.
    while(top.length<Math.min(3,Math.ceil(lines.length/2))){
      let best=-1,score=-Infinity;
      for(const [i,v] of vectors.entries()){
        if(top.includes(i)||!v.size)continue;
        const redundancy=Math.max(0,...top.map(j=>dot(v,vectors[j])));
        const detail=/\p{N}/u.test(lines[i]) ? .15 : 0;
        const rank=dot(v,centroid)-.55*redundancy+detail+Math.min(words[i].length,8)*.02;
        if(rank>score){score=rank;best=i;}
      }
      if(best<0)break;
      top.push(best);
    }
    return top.sort((a,b)=>a-b).map(i=>lines[i]);
  }
  const action=/^(?:please |يرجي |من فضلك |لو سمحت |merci de |нужно |لازم )?(?:ارسل|ارسلوا|ابعت|ابعتلي|بعتلي|ابعث|ابعثلي|جهز|جهزي|جهزوا|راجع|راجعوا|تاكد|احجز|اتصل|تواصل|سلم|سجل|حدد|رتب|اطلب|اطبع|افحص|قيس|احضر|اشتري|تابع|اعتمد|ثبت|احسب|مطلوب|علينا|لازم|يجب|send|check|confirm|prepare|call|contact|book|review|order|schedule|deliver|collect|follow up|measure|verify|todo|envoyer|envoyez|envoie|verifier|verifie|confirmer|preparer|appeler|contacter|organiser|отправить|отправь|проверить|проверь|подготовить|заказать|позвонить|согласовать|уточнить|доставить)\s+\S/u;
  const turkish=/\s(?:gonder|gonderin|hazirla|hazirlayin|ara|kontrol et|dogrula|teyit et|siparis ver|teslim et|olc|incele|onayla)$/u;
  const completed=/(?:^| )(?:تم|خلصنا|منجز|انتهي|مكتمل|لا ترسل|الغيت|done|completed|cancelled|canceled|do not|don t|iptal|tamamlandi|termine|annule|ne pas|готово|сделано|отменено|не надо)(?: |$)/u;
  // A list marker alone must not turn a prohibition into a suggested task.
  const prohibition=/^(?:(?:يرجي|من فضلك|لو سمحت|رجاء|لازم|يجب|مطلوب|علينا) )?(?:لا|عدم|ممنوع|بلا ما)(?: |$)/u;
  function checklist(lines){
    const tasks=new Set();
    for(const line of lines){
      const value=line.replace(/^(?:[-•*]|\p{N}{1,2}[.)])\s+/u,'').replace(/^\[ \]\s*/u,'').trim();
      const key=normalize(value);
      if(!key||value.length>160||/[?؟]/u.test(value)||/^(?:\[x\]|☑|✅)/iu.test(value)||completed.test(key)||prohibition.test(key))continue;
      if(value!==line||action.test(key)||turkish.test(key))tasks.add(value);
      if(tasks.size===10)break;
    }
    return [...tasks];
  }
  function languageOf(lang){
    const locale=String(lang||'').toLowerCase().split(/[-_]/u)[0];
    return languages.includes(locale)?locale:'en';
  }
  const clean=text=>text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
  function extract(text,intent,t){
    const lines=sentences(intent==='tasks'?text.replace(/^(\s*\p{N}{1,2})\.[ \t]+/gmu,'$1) '):text);
    if(!lines.length)return t('empty');
    const result=intent==='tasks'?checklist(lines):highlights(lines);
    if(!result.length)return t(intent==='tasks'?'none':'empty');
    return [t(intent),...result.map(line=>intent==='tasks'?'• '+line:'«'+line+'»')].join('\n');
  }
  // Selected excerpts are untrusted data, never interpreted as assistant prompts.
  function summarize(text,lang){
    const language=languageOf(lang);
    const t=key=>replies[key][languages.indexOf(language)];
    if(typeof text!=='string')return t('empty');
    if(text.length>8664||Array.from(text).length>4332)return t('long');
    return extract(clean(text),'summary',t);
  }
  function answer(prompt,lang,convert){
    const language=languageOf(lang);
    const t=key=>replies[key][languages.indexOf(language)];
    if(typeof prompt!=='string')return t('help');
    if(prompt.length>1800)return t('long');
    const text=clean(prompt);
    const split=text.search(/[:：\n\r]/u),head=split<0?text:text.slice(0,split);
    const intent=head.length<=180?classify(head):'help';
    if(intent==='tasks'||intent==='summary'){
      return extract(split<0?'':text.slice(split+1),intent,t);
    }
    // Never strip context before calling the shared exact converter. A price,
    // identifier or mixed-unit expression must retain all of its safety checks.
    const prefix=normalize(prompt.split(/\p{N}/u,1)[0]);
    const measure=/^(?:حول|حوللي|تحويل|المقاس|القياس|قياس|مقاس|convert|dimensions?|measurements?|olcu|donustur|convertis|mesure|переведи|размер)(?: |$)/u;
    const commerce=/(?:^| )(?:سعر|السعر|تكلفه|تكلفة|سعرها|ثمن|اجره|price|cost|pay|owe|prix|fiyat|цена|стоимость)(?: |$)/u;
    if(/\p{N}/u.test(prompt)&&typeof convert==='function'&&(!prefix||measure.test(prefix))&&!commerce.test(normalize(prompt))){
      const value=convert(prompt,language);
      if(typeof value==='string'&&value)return value;
    }
    return t(intent);
  }
  return Object.freeze({answer,summarize});
});
