(() => {
  'use strict';
  const words={
    ar:['تمرير المكالمات','يساعد تمرير الصوت والفيديو عبر Cloudflare عند تعذّر الاتصال المباشر بين الهاتفين.','الحالة','مفعّل','متوقف','إعداد خدمة Cloudflare غير مكتمل.','الحصة الشهرية المشتركة','سعر كل جيجابايت إضافية','استهلاك تمرير المكالمات','المتبقي من حصة الفوترة','غير متاح','الحصة مشتركة مع خدمات Realtime الأخرى. عدّاد المكالمات يخص الشهر الميلادي بتوقيت UTC.','أسعار Cloudflare','فوترة Cloudflare','راجعت التسعير وأوافق على احتساب التجاوز من حساب Cloudflare.','تفعيل التمرير','إيقاف التمرير','عند الإيقاف يتوقف إصدار التصاريح الجديدة. قد تبقى التصاريح السابقة صالحة لساعتين.','تحديث','تعذّر التحقق من الحالة. حدّث البيانات قبل إجراء تغيير آخر.','جارٍ التحقق…'],
    en:['Call relay','Relay voice and video through Cloudflare when the phones cannot connect directly.','Status','Enabled','Off','Cloudflare relay setup is incomplete.','Shared monthly allowance','Price per additional GB','Call relay usage','Remaining billing allowance','Unavailable','Other Realtime services share this allowance. Call relay usage covers the UTC calendar month.','Cloudflare pricing','Cloudflare billing','I reviewed the rates and accept overage charges to this Cloudflare account.','Enable relay','Turn off relay','Turning off the relay stops new credentials. Existing credentials can last up to two hours.','Refresh','Could not verify the status. Refresh before making another change.','Checking…'],
    tr:['Arama aktarımı','Telefonlar doğrudan bağlanamadığında ses ve görüntüyü Cloudflare üzerinden aktarır.','Durum','Etkin','Kapalı','Cloudflare aktarım kurulumu eksik.','Ortak aylık kota','Ek GB başına fiyat','Arama aktarımı kullanımı','Kalan fatura kotası','Kullanılamıyor','Diğer Realtime hizmetleri bu kotayı paylaşır. Arama kullanımı UTC takvim ayını kapsar.','Cloudflare fiyatları','Cloudflare faturaları','Fiyatları inceledim ve bu Cloudflare hesabına yansıtılan aşım ücretlerini kabul ediyorum.','Aktarımı etkinleştir','Aktarımı kapat','Kapatınca yeni erişim bilgisi verilmez. Mevcut bilgiler iki saate kadar geçerli kalabilir.','Yenile','Durum doğrulanamadı. Başka bir değişiklik yapmadan önce yenileyin.','Kontrol ediliyor…'],
    fr:['Relais d’appels','Transmet la voix et la vidéo via Cloudflare lorsque les téléphones ne peuvent pas se connecter directement.','État','Activé','Désactivé','La configuration du relais Cloudflare est incomplète.','Quota mensuel partagé','Prix par Go supplémentaire','Consommation du relais','Quota de facturation restant','Indisponible','Les autres services Realtime partagent ce quota. La consommation du relais couvre le mois civil en UTC.','Tarifs Cloudflare','Facturation Cloudflare','J’ai consulté les tarifs et j’accepte les frais de dépassement sur ce compte Cloudflare.','Activer le relais','Désactiver le relais','La désactivation interrompt la délivrance de nouveaux accès. Les accès existants restent valables jusqu’à deux heures.','Actualiser','Impossible de vérifier l’état. Actualisez avant toute nouvelle modification.','Vérification…'],
    ru:['Ретрансляция','Передаёт голос и видео через Cloudflare, когда телефоны не могут соединиться напрямую.','Состояние','Включено','Выключено','Настройка ретрансляции Cloudflare не завершена.','Общая месячная квота','Цена за дополнительный ГБ','Трафик ретрансляции','Остаток квоты по счёту','Недоступно','Квота общая с другими сервисами Realtime. Трафик измеряется за календарный месяц по UTC.','Тарифы Cloudflare','Счета Cloudflare','Я ознакомился с тарифами и принимаю оплату за превышение квоты в этом аккаунте Cloudflare.','Включить ретрансляцию','Выключить ретрансляцию','После выключения новые разрешения не выдаются. Текущие действуют до двух часов.','Обновить','Не удалось проверить состояние. Обновите данные перед изменением.','Проверка…']
  };
  const serviceWords={
    ar:['معلومات السيرفر','خدمة Mark Robot','متاح','تعذّر الوصول','آخر فحص','فتح مشروع Supabase','فحص الخدمة'],
    en:['Server information','Mark Robot service','Available','Unreachable','Last checked','Open Supabase project','Check service'],
    fr:['Informations serveur','Service Mark Robot','Disponible','Injoignable','Dernière vérification','Ouvrir le projet Supabase','Vérifier le service'],
    tr:['Sunucu bilgileri','Mark Robot hizmeti','Erişilebilir','Ulaşılamıyor','Son kontrol','Supabase projesini aç','Hizmeti denetle'],
    ru:['Сведения о сервере','Сервис Mark Robot','Доступен','Недоступен','Последняя проверка','Открыть проект Supabase','Проверить сервис']
  };
  const capabilities={
    ar:['زمن الاستجابة','تمرير المكالمات','رسائل الطلبات SMS','كشوف الحساب بالبريد','كشوف الحساب عبر واتساب','مُعدّ','غير مُعدّ','مزوّد تمرير المكالمات المُعدّ'],
    en:['Response time','Call relay','Order SMS','Statements by email','Statements via WhatsApp','Configured','Unconfigured','Configured relay provider'],
    tr:['Yanıt süresi','Arama aktarma','Sipariş SMS','E-posta ile ekstre','WhatsApp ile ekstre','Yapılandırıldı','Yapılandırılmadı','Yapılandırılmış aktarma sağlayıcısı'],
    fr:['Temps de réponse','Relais des appels','SMS de commande','Relevés par e-mail','Relevés via WhatsApp','Configuré','Non configuré','Fournisseur de relais configuré'],
    ru:['Время отклика','Ретрансляция звонков','SMS о заказе','Выписки по почте','Выписки в WhatsApp','Настроено','Не настроено','Настроенный провайдер ретрансляции']
  };
  const callWords={
    ar:{
      push:'إشعارات أندرويد',title:'مكالمات المنصة',current:'المكالمات الجارية',recent:'آخر 24 ساعة',audio:'صوت',video:'فيديو',ringing:'يرنّ',missed:'فائتة',
      note:'من سجل المكالمات. يشمل الصوت والفيديو المكالمات المُجاب عنها، ولا يقيس جودة البث.',
      unavailable:'تعذّرت قراءة سجل المكالمات.',snapshot:'آخر قراءة',old:'قراءة سابقة',usage:'وقت قراءة الاستهلاك',
      metering:'لم يُربط عدّاد نقل البيانات.',failed:'تعذّرت قراءة الاستهلاك من المزوّد.',
      own:'يستخدم مارك خادم coturn لتمرير مكالمات الصوت والفيديو.',backup:'إيقاف التمرير الاحتياطي عبر Cloudflare',none:'خادم التمرير غير مُعدّ.'
    },
    en:{
      push:'Android notifications',title:'Platform calls',current:'In progress',recent:'Last 24 hours',audio:'Voice',video:'Video',ringing:'Ringing',missed:'Missed',
      note:'Voice and video count answered calls in the call log. Media quality is not measured.',
      unavailable:'Could not read the call log.',snapshot:'Last reading',old:'Previous reading',usage:'Usage checked',
      metering:'Traffic metering is not connected.',failed:'Could not retrieve usage from the provider.',
      own:'Mark routes voice and video calls through coturn.',backup:'Turn off Cloudflare fallback',none:'No call relay is configured.'
    },
    tr:{
      push:'Android bildirimleri',title:'Platform aramaları',current:'Devam edenler',recent:'Son 24 saat',audio:'Sesli',video:'Görüntülü',ringing:'Çalıyor',missed:'Cevapsız',
      note:'Sesli ve görüntülü sayıları kayıttaki yanıtlanmış aramalardır. Yayın kalitesi ölçülmez.',
      unavailable:'Arama kaydı okunamadı.',snapshot:'Son okuma',old:'Önceki okuma',usage:'Kullanım kontrolü',
      metering:'Trafik ölçümü bağlı değil.',failed:'Sağlayıcıdan kullanım bilgisi alınamadı.',
      own:'Mark sesli ve görüntülü aramaları coturn üzerinden iletir.',backup:'Cloudflare yedek aktarımını kapat',none:'Arama aktarımı yapılandırılmamış.'
    },
    fr:{
      push:'Notifications Android',title:'Appels de la plateforme',current:'En cours',recent:'Dernières 24 h',audio:'Audio',video:'Vidéo',ringing:'Sonnerie',missed:'Manqués',
      note:'Les compteurs audio et vidéo indiquent les appels décrochés du journal. La qualité du flux n’est pas mesurée.',
      unavailable:'Journal des appels inaccessible.',snapshot:'Dernier relevé',old:'Relevé précédent',usage:'Trafic vérifié',
      metering:'La mesure du trafic n’est pas connectée.',failed:'Impossible de lire la consommation du fournisseur.',
      own:'Mark relaie les appels audio et vidéo via coturn.',backup:'Désactiver le relais de secours Cloudflare',none:'Aucun relais d’appels configuré.'
    },
    ru:{
      push:'Уведомления Android',title:'Звонки платформы',current:'Сейчас',recent:'За 24 часа',audio:'Аудио',video:'Видео',ringing:'Вызов',missed:'Пропущено',
      note:'Показаны принятые аудио- и видеозвонки по журналу. Качество связи не измеряется.',
      unavailable:'Не удалось прочитать журнал звонков.',snapshot:'Последние данные',old:'Предыдущие данные',usage:'Трафик проверен',
      metering:'Учёт трафика не подключён.',failed:'Не удалось получить данные о трафике у провайдера.',
      own:'Марк передаёт аудио- и видеовызовы через coturn.',backup:'Отключить резервный ретранслятор Cloudflare',none:'Ретранслятор не настроен.'
    }
  };
  const turnWords={
    ar:{empty:'لم تُرجع Cloudflare قياسات TURN لهذا الشهر.',scope:'التقسيم حسب نوع مكالمة WOW عند إصدار تصريح التمرير للمكالمات الجديدة الموسومة فقط. يشمل الفيديو الصوت المرافق له.'},
    en:{empty:'Cloudflare returned no TURN samples this month.',scope:'Only newly tagged WOW calls are grouped by call type at relay authorization. Video includes its audio.'},
    tr:{empty:'Cloudflare bu ay için TURN ölçümü döndürmedi.',scope:'Yalnızca yeni etiketlenen WOW aramaları aktarım izni verildiği andaki türe göre ayrılır. Görüntülü aramaya ses de dahildir.'},
    fr:{empty:'Cloudflare n’a fourni aucun relevé TURN ce mois-ci.',scope:'Seuls les nouveaux appels WOW identifiés sont classés par type à l’autorisation du relais. La vidéo inclut son audio.'},
    ru:{empty:'В этом месяце Cloudflare не вернул замеров TURN.',scope:'Указан тип новых отмеченных звонков WOW при выдаче разрешения на ретрансляцию. Видеозвонки включают звук.'}
  };
  const guideWords={
    ar:{
      title:'تحليل المكالمات وحلّ المشاكل',answered:'المُجاب عنها في 24 ساعة',zero:'لا توجد مكالمات مُجاب عنها في آخر 24 ساعة.',
      retry:'حدّث سجل المكالمات لعرض توزيع الصوت والفيديو.',offline:'الجهاز غير متصل. سنحدّث القراءات عند عودة الاتصال.',
      unreachable:'تعذّر الوصول إلى الخدمة. تأكد من اتصالك ثم اضغط «فحص الخدمة».',
      direct:'عند تعذّر الاتصال المباشر، قد تحتاج المكالمة إلى خادم تمرير. راجع إعدادات التمرير أدناه.',
      device:'إذا غاب الصوت أو الفيديو، تحقّق من إذن الميكروفون والكاميرا على الجهازين ثم جرّب مكالمة قصيرة.',
      shared:'راجع فوترة Cloudflare لمعرفة الحصة المتبقية.',
      outdated:'تعذّر تأكيد وقت قراءة الاستهلاك. انتظر التحديث التالي.'
    },
    en:{
      title:'Call insights and troubleshooting',answered:'Answered in the last 24 hours',zero:'No calls were answered during this period.',
      retry:'Refresh the call log to see the voice and video breakdown.',offline:'This device is offline. Readings will refresh on reconnect.',
      unreachable:'The service did not respond. Check your connection, then select “Check service”.',
      direct:'Calls may need a relay if a direct connection fails. Review the relay settings below.',
      device:'If audio or video is missing, check microphone and camera permissions on both devices and try a short call.',
      shared:'Check Cloudflare billing for the remaining allowance.',
      outdated:'Usage time could not be verified. Wait for the next reading.'
    },
    tr:{
      title:'Arama analizi ve sorun giderme',answered:'Son 24 saatte yanıtlananlar',zero:'Bu süre içinde yanıtlanan arama yok.',
      retry:'Ses ve görüntü dağılımını görmek için arama kaydını yenileyin.',offline:'Cihaz çevrimdışı. Bağlantı kurulunca veriler yenilenecek.',
      unreachable:'Hizmet yanıt vermedi. Bağlantınızı kontrol edip “Hizmeti denetle”yi seçin.',
      direct:'Doğrudan bağlantı kurulamazsa aktarım gerekebilir. Aşağıdaki aktarım ayarlarını kontrol edin.',
      device:'Ses veya görüntü yoksa iki cihazdaki mikrofon ve kamera izinlerini kontrol edin, ardından kısa bir arama deneyin.',
      shared:'Kalan kota için Cloudflare faturasına bakın.',
      outdated:'Kullanım zamanı doğrulanamadı. Sonraki ölçümü bekleyin.'
    },
    fr:{
      title:'Analyse et dépannage des appels',answered:'Appels décrochés en 24 h',zero:'Aucun appel décroché sur cette période.',
      retry:'Actualisez le journal pour voir la répartition audio et vidéo.',offline:'Appareil hors ligne. Les données seront actualisées à la reconnexion.',
      unreachable:'Le service ne répond pas. Contrôlez votre connexion, puis sélectionnez « Vérifier le service ».',
      direct:'En cas d’échec de la connexion directe, un relais peut être nécessaire. Vérifiez ses réglages ci-dessous.',
      device:'Si le son ou la vidéo manque, vérifiez les autorisations du micro et de la caméra sur les deux appareils, puis passez un appel bref.',
      shared:'Consultez la facturation Cloudflare pour le quota restant.',
      outdated:'Heure du relevé non vérifiée. Attendez le prochain relevé.'
    },
    ru:{
      title:'Анализ звонков и помощь',answered:'Принятые звонки за 24 часа',zero:'За этот период нет принятых звонков.',
      retry:'Обновите журнал, чтобы увидеть доли аудио- и видеозвонков.',offline:'Устройство не в сети. Данные обновятся при подключении.',
      unreachable:'Сервис не отвечает. Проверьте соединение и нажмите «Проверить сервис».',
      direct:'Если прямое соединение невозможно, может потребоваться ретранслятор. Проверьте настройки ниже.',
      device:'Если нет звука или видео, проверьте доступ к микрофону и камере на обоих устройствах и сделайте короткий звонок.',
      shared:'Остаток квоты уточняйте в счетах Cloudflare.',
      outdated:'Время измерения трафика не подтверждено. Дождитесь следующего обновления.'
    }
  };
  const make=(tag,text,cls)=>{
    const node=document.createElement(tag);
    if(text!=null)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  };
  const stamp=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT/.test(value)&&Number.isFinite(Date.parse(value));
  function recent(stampAt){
    if(!stamp(stampAt))return false;
    const age=Date.now()-Date.parse(stampAt);
    return age>=-60000&&age<=120000;
  }
  const count=value=>Number.isSafeInteger(value)&&value>=0;
  const valid=n=>Number.isFinite(n)&&n>=0;
  function link(title,href){
    const a=make('a',title);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function illustration(){
    const art=make('span',null,'call-orbit');
    art.setAttribute('aria-hidden','true');
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('focusable','false');
    for(const d of [
      'M11 15H35Q41 15 41 21V43Q41 49 35 49H11Q5 49 5 43V21Q5 15 11 15ZM41 26L55 18Q59 16 59 20V44Q59 48 55 46L41 38',
      'M19 26a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0ZM15 32a8 8 0 0 0 16 0M23 40v4'
    ]){
      const path=document.createElementNS(ns,'path');path.setAttribute('d',d);svg.append(path);
    }
    art.append(svg);return art;
  }

  function mount(host,lang,request){
    const t=words[lang]||words.ar,c=callWords[lang]||callWords.ar,g=guideWords[lang]||guideWords.ar;
    const service=serviceWords[lang]||serviceWords.ar,labels=capabilities[lang]||capabilities.ar;
    const number=new Intl.NumberFormat(lang),date=new Intl.DateTimeFormat(lang,{dateStyle:'short',timeStyle:'medium'});
    const time=new Intl.DateTimeFormat(lang,{timeStyle:'medium'});
    const unit=new Intl.NumberFormat(lang,{style:'unit',unit:'gigabyte',unitDisplay:'short',maximumFractionDigits:3});
    const usd=new Intl.NumberFormat(lang,{style:'currency',currency:'USD',currencyDisplay:'code',maximumFractionDigits:4});
    const value=(n,fmt)=>valid(n)?fmt.format(n):t[10];
    function traffic(bytes){
      if(!count(bytes))return t[10];
      if(bytes===0||bytes>=1e9)return unit.format(bytes/1e9);
      const [scale,name]=bytes>=1e6?[1e6,'megabyte']:bytes>=1e3?[1e3,'kilobyte']:[1,'byte'];
      return new Intl.NumberFormat(lang,{style:'unit',unit:name,maximumFractionDigits:2}).format(bytes/scale);
    }
    const hero=make('article',null,'call-overview'),banner=make('div',null,'call-banner'),heading=make('div');
    const health=make('p',null,'call-service'),summary=make('div',null,'call-summary');
    const snapshot=make('p',null,'call-asof'),feedback=make('p'),refresh=make('button',t[18],'mc-read-refresh');
    const body=make('div',null,'call-provider'),info=make('section',null,'platform-server-info');
    for(const node of [hero,body,info])node.dataset.markMotion='card';
    health.setAttribute('role','status');feedback.setAttribute('role','status');
    refresh.type='button';window.WFAdminEmoji?.mark(refresh,'refresh');
    heading.append(make('h3',c.title),health,snapshot);banner.append(illustration(),heading);
    const counters=new Map();
    for(const [title,fields] of [[c.current,['activeAudio','activeVideo','ringing']],[c.recent,['audio24h','video24h','missed24h']]]){
      const row=make('div',null,'call-counts');row.append(make('h4',title));
      fields.forEach((key,i)=>{
        const cell=make('div'),caption=make('span',i===0?c.audio:i===1?c.video:key==='ringing'?c.ringing:c.missed);
        const reading=make('strong','—');reading.dataset.call=key;
        counters.set(key,reading);cell.append(caption,reading);row.append(cell);
      });
      summary.append(row);
    }
    summary.append(feedback,refresh);
    const guide=make('details',null,'call-guide'),toggle=make('summary',g.title),content=make('div');
    const total=make('strong'),mix=make('div',null,'call-mix'),track=make('div',null,'call-split');
    const audio=make('span'),video=make('span'),advice=make('p',null,'call-advice');
    const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1});
    track.setAttribute('aria-hidden','true');
    window.WFAdminEmoji?.mark(toggle,'chart');
    mix.append(audio,video,track);
    const breakdown=make('div');breakdown.append(total,mix);
    content.append(breakdown,advice);guide.append(toggle,content);
    guide.ontoggle=()=>{
      if(!guide.open||!visible())return;
      explain();
      window.WFNavigationMotion?.reveal?.(content);
    };
    hero.append(banner,summary,make('small',c.note),guide);
    const config=window.WOW_CLOUD_CONFIG,endpoint=new URL(config.endpoint,location.href);
    const checked=make('p'),check=make('button',service[6]),details=make('dl');
    check.type='button';
    info.append(make('h3',service[0]),make('bdi',endpoint.hostname),details,checked,check);
    if(/^[a-z0-9]{20}$/.test(config.projectRef)&&endpoint.hostname===config.projectRef+'.supabase.co'){
      info.append(link(service[5],'https://supabase.com/dashboard/project/'+config.projectRef));
    }
    const month=make('div'),stream=make('div');
    const subscription=window.WFSubscriptionUsage?.mount({host:month,lang});
    // Keep the legacy card only on a shell without the standalone Tilawa console.
    const dedicated=window.WFTilawaConsole?.mount&&window.WFTilawaUsage?.mount;
    const tilawa=dedicated?null:window.WFSubscriptionUsage?.mountTilawa?.({host:stream,lang});
    host.append(hero,...(subscription?[month]:[]),...(tilawa?[stream]:[]),body,info);
    window.WFNavigationMotion?.reveal?.(hero);
    let disposed=false,serviceRequest=null,reportedProvider=null,state=null,lastCalls=null,signature=null;
    let timer,pending=false,lastRead=0,control=null,connectionVersion=0;
    const visible=()=>!disposed&&host.isConnected&&!document.hidden&&!host.closest('[hidden],[inert]');
    function explain(){
      // Missed and ringing calls are separate. The log is not a record of every attempt.
      const calls=hero.dataset.reading==='ok'&&recent(lastCalls?.capturedAt)?lastCalls:null;
      const answered=calls?calls.audio24h+calls.video24h:null;
      mix.hidden=!count(answered)||answered===0;
      total.textContent=!count(answered)?g.retry:answered===0?g.zero:g.answered+'\u00a0·\u00a0'+number.format(answered);
      if(!mix.hidden){
        audio.textContent=c.audio+' '+percent.format(calls.audio24h/answered);
        video.textContent=c.video+' '+percent.format(calls.video24h/answered);
        track.style.setProperty('--voice-share',calls.audio24h/answered);
      }
      const serviceStatus=hero.dataset.service;
      if(serviceStatus==='offline'){total.textContent=c.unavailable;advice.textContent='';}
      else if(serviceStatus==='unavailable')advice.textContent=g.unreachable;
      else if(serviceStatus==='checking'||(!state&&pending))advice.textContent=t[20];
      else if(!state)advice.textContent='';
      else advice.textContent=providerMode(state)==='coturn'||state.active?g.device:g.direct;
    }
    function showCalls(sample){
      const fresh=recent(sample?.capturedAt)&&[...counters.keys()].every(key=>count(sample[key]));
      if(fresh)lastCalls=sample;
      hero.dataset.reading=fresh?'ok':lastCalls?'previous':'missing';
      // Share only the verified aggregate. Never reuse a previous sample as live.
      hero.dataset.sectionReading=JSON.stringify(fresh
        ?{status:'ready',checkedAt:Date.parse(sample.capturedAt),audio:sample.activeAudio,video:sample.activeVideo,missed:sample.missed24h}
        :{status:'unavailable'});
      const captured=lastCalls&&new Date(lastCalls.capturedAt);
      const format=captured?.toDateString()===new Date().toDateString()?time:date;
      snapshot.textContent=lastCalls?(fresh?c.snapshot:c.old)+' · '+format.format(captured):'';
      for(const [key,reading] of counters){
        const shown=lastCalls?number.format(lastCalls[key]):'—';
        if(reading.textContent!==shown)reading.textContent=shown;
        if(lastCalls)reading.removeAttribute('aria-label');else reading.setAttribute('aria-label',t[10]);
      }
      feedback.textContent=fresh?'':c.unavailable;
      explain();
    }
    function providerMode(s){
      if((Object.hasOwn(s,'provider')?s.provider:reportedProvider)==='coturn')return 'coturn';
      if(s.configured||s.enabled||s.provider==='cloudflare'||!Object.hasOwn(s,'provider'))return 'cloudflare';
      return 'none';
    }
    function showRelay(s){
      const mode=providerMode(s);
      // Only rebuild the consent form when its terms or provider change.
      const terms=JSON.stringify([mode,s.enabled,s.configured,s.active,valid(s.includedGb)?s.includedGb:null,valid(s.overageUsdPerGb)?s.overageUsdPerGb:null]);
      if(signature!==terms){
        signature=terms;control=null;body.replaceChildren(make('h3',t[0]));
        if(mode==='none'){body.append(make('p',c.none));return;}
        if(mode==='coturn'){
          body.append(make('p',c.own),make('p',c.metering));
          if(!s.enabled)return;
        }else{
          const readings=make('dl'),resources=make('div',null,'platform-relay-links');
          resources.append(link(t[12],'https://developers.cloudflare.com/realtime/sfu/platform/pricing/'),link(t[13],'https://dash.cloudflare.com/?to=/:account/billing'));
          body.append(make('p',t[1]),readings,make('p',null,'call-usage'),make('p',null,'call-scope'),resources);
        }
        const form=make('form'),submit=make('button',mode==='coturn'?c.backup:t[s.enabled?16:15]);
        submit.type='submit';
        const checkbox=make('input');checkbox.type='checkbox';checkbox.required=true;
        const canEnable=s.configured&&valid(s.includedGb)&&valid(s.overageUsdPerGb);
        if(!s.enabled){
          const label=make('label');label.append(checkbox,make('span',t[14]));form.append(label);
          checkbox.disabled=!canEnable;checkbox.onchange=()=>control?.();
        }
        control=()=>{submit.disabled=pending||(!s.enabled&&(!canEnable||!checkbox.checked));};
        control();form.append(submit);
        form.onsubmit=event=>{
          event.preventDefault();if(!visible()||body.hidden||pending||submit.disabled||!form.isConnected)return;
          perform('relay.set',s.enabled?{enabled:false}:{enabled:true,acceptPricing:true});
        };
        body.append(make('p',t[17]),form);
      }
      if(mode!=='cloudflare')return;
      const readings=body.querySelector('dl'),usage=body.querySelector('.call-usage');
      function add(label,text){const entry=make('dd');entry.append(make('bdi',text));readings.append(make('dt',label),entry);}
      readings.replaceChildren();
      add(t[2],!s.configured?t[5]:s.active?t[3]:t[4]);
      add(t[6],value(s.includedGb,unit));add(t[7],value(s.overageUsdPerGb,usd));
      // Older relays omitted both the status and timestamp. Keep those totals explicitly undated.
      const legacy=!Object.hasOwn(s,'usageStatus')&&!Object.hasOwn(s,'usageCheckedAt');
      const copy=turnWords[lang]||turnWords.ar;
      const month=new Date().toISOString().slice(0,7);
      const current=recent(s.usageCheckedAt)&&new Date(s.usageCheckedAt).toISOString().startsWith(month)&&
        (s.usageFrom===undefined||s.usageFrom===month+'-01');
      const measured=current&&s.usageStatus==='ok'&&count(s.turnEgressBytes);
      const empty=current&&s.usageStatus==='no_samples'&&s.turnEgressBytes===null;
      const kinds=measured&&s.turnByCallKind;
      add(t[8],measured||legacy?traffic(s.turnEgressBytes):t[10]);
      if(kinds){
        add(c.audio+' · WOW',traffic(kinds.audio));
        add(c.video+' · WOW',traffic(kinds.video));
      }
      add(t[9],s.usageScope!=='turn_only'&&(measured||legacy)?value(s.remainingGb,unit):t[10]);
      body.querySelector('.call-scope').textContent=[kinds&&copy.scope,t[11],s.usageScope==='turn_only'&&g.shared].filter(Boolean).join(' ');
      usage.textContent=s.usageStatus==='unconfigured'?c.metering:['unavailable','denied'].includes(s.usageStatus)?c.failed:
        measured||empty?(empty?copy.empty:c.usage)+' · '+date.format(new Date(s.usageCheckedAt)):g.outdated;
    }
    async function checkService(){
      if(!visible()||serviceRequest)return;
      if(navigator.onLine===false)return disconnected();
      check.disabled=true;
      if(!health.textContent||Date.now()-lastRead>2*interval){
        hero.dataset.service='checking';health.textContent=t[20];
      }
      const started=performance.now(),stop=new AbortController(),timeout=setTimeout(()=>stop.abort(),10000);
      serviceRequest=stop;
      try{
        const url=new URL(endpoint);url.pathname=url.pathname.replace(/\/$/,'')+'/health';url.search='';url.hash='';
        const response=await fetch(url,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:stop.signal});
        const data=await response.json();
        if(!response.ok||data.ok!==true||data.service!=='mark-robot')throw Error();
        if(serviceRequest!==stop||!visible())return;
        hero.dataset.service='available';
        health.textContent=service[1]+' · '+service[2];
        const timing=new Intl.NumberFormat(lang,{style:'unit',unit:'millisecond'}).format(Math.round(performance.now()-started));
        details.replaceChildren(make('dt',labels[0]),make('dd',timing));
        const flags=[data.turnConfigured,data.orderSmsConfigured,data.statementChannels?.email,data.statementChannels?.whatsapp];
        flags.forEach((flag,index)=>details.append(make('dt',labels[index+1]),make('dd',typeof flag==='boolean'?labels[flag?5:6]:t[10])));
        details.append(make('dt',c.push),make('dd',typeof data.androidPushConfigured==='boolean'?labels[data.androidPushConfigured?5:6]:t[10]));
        reportedProvider=data.turnConfigured===true?data.turnProvider:null;
        const provider=data.turnConfigured===false?labels[6]:reportedProvider==='coturn'?'coturn':reportedProvider==='cloudflare'?'Cloudflare TURN':t[10];
        details.append(make('dt',labels[7]),make('dd',provider));
        if(state&&!pending)showRelay(state);
      }catch{
        if(serviceRequest!==stop||!visible())return;
        reportedProvider=null;hero.dataset.service='unavailable';health.textContent=service[1]+' · '+service[3];details.replaceChildren();
        if(state&&!pending)showRelay(state);
      }finally{
        clearTimeout(timeout);
        if(serviceRequest===stop){
          serviceRequest=null;check.disabled=false;
          checked.textContent=service[4]+' · '+date.format(new Date());
          explain();
        }
      }
    }
    const interval=30000;
    function schedule(delay=interval){
      clearTimeout(timer);
      if(visible()&&!pending)timer=setTimeout(()=>perform('relay.get'),delay);
    }
    // A missing provider meter must not hide the database's admitted call time.
    // This endpoint is only read while the founder has Calls open.
    async function readMonth(version){
      if(!subscription)return;
      let report=null;
      try{report=(await request('plans.list',{includeSubscriptionUsage:true}))?.subscriptionUsage;}
      catch{/* Do not turn a failed request into a zero-minute report. */}
      if(!disposed&&host.isConnected&&version===connectionVersion){
        subscription.update(report);tilawa?.update(report?.tilawa);
      }
    }
    async function perform(action,params={}){
      if(!visible()||pending)return;
      if(navigator.onLine===false)return disconnected();
      const version=connectionVersion;
      clearTimeout(timer);pending=true;refresh.disabled=true;refresh.setAttribute('aria-busy','true');control?.();
      if(lastCalls&&Date.now()-lastRead>2*interval)showCalls(null);
      if(!lastCalls||hero.dataset.reading==='previous')feedback.textContent=t[20];
      if(action==='relay.get')checkService();
      const monthly=readMonth(version);
      try{
        const result=await request(action,params);
        if(disposed||!host.isConnected||version!==connectionVersion)return;
        if(typeof result?.enabled!=='boolean'||typeof result.configured!=='boolean'||typeof result.active!=='boolean')throw Error();
        state=result;
        showRelay(state);showCalls(state.calls);
        if(action==='relay.set')checkService();
      }catch{
        if(disposed||!host.isConnected||version!==connectionVersion)return;
        state=null;signature=null;control=null;
        body.replaceChildren(make('h3',t[0]),make('p',t[19]));
        showCalls(null);
      }finally{
        await monthly;
        pending=false;refresh.disabled=false;refresh.removeAttribute('aria-busy');control?.();
        if(!disposed){
          if(navigator.onLine===false)disconnected();
          // The connection returned before the previous request finished. Reconcile by reading only.
          else if(version!==connectionVersion)perform('relay.get');
          else{body.hidden=false;lastRead=Date.now();explain();schedule();}
        }
      }
    }
    refresh.onclick=()=>perform('relay.get');
    check.onclick=checkService;
    function pause(){
      clearTimeout(timer);serviceRequest?.abort();serviceRequest=null;check.disabled=false;
    }
    function disconnected(){
      // Keep previous counters labelled and preserve the form until we can recheck its terms.
      connectionVersion++;pause();subscription?.update(null);tilawa?.update(null);lastRead=0;body.hidden=true;refresh.disabled=check.disabled=true;
      details.replaceChildren();checked.textContent='';
      hero.dataset.service='offline';health.textContent=g.offline;
      showCalls(null);feedback.textContent='';
    }
    function close(){
      if(disposed)return;
      disposed=true;pause();subscription?.dispose();stream.remove();observer.disconnect();
      document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('offline',disconnected);
      window.removeEventListener('online',resume);window.removeEventListener('pageshow',resume);
      window.removeEventListener('pagehide',pause);
    }
    function resume(event){
      if(!host.isConnected){close();return;}
      if(!visible()){pause();return;}
      if(navigator.onLine===false)return disconnected();
      const remaining=lastRead+interval-Date.now();
      if(!pending&&(remaining<=0||event?.type==='online'))perform('relay.get');
      else{
        if(!hero.dataset.service||hero.dataset.service==='checking')checkService();
        schedule(remaining);
      }
    }
    // The dashboard keeps inactive sections mounted and replaces their ancestors on logout.
    const observer=new MutationObserver(()=>resume());
    for(let node=host;node;node=node.parentElement){
      observer.observe(node,{attributes:true,attributeFilter:['hidden','inert'],childList:node!==host});
    }
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('offline',disconnected);
    window.addEventListener('online',resume);window.addEventListener('pageshow',resume);
    window.addEventListener('pagehide',pause);
    resume();
    return {close};
  }
  window.WFPlatformRelay=Object.freeze({mount});
})();
