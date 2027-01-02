/* Real founder-visible counters, not synthetic history or total server bandwidth. */
(() => {
  'use strict';
  const catalog={
    ar:{title:'نبض المنصة',subtitle:'ملخص مباشر من قائمة الشركات المصرّح بها',all:'إجمالي الشركات',active:'النشطة في الصفحة',paused:'الموقوفة في الصفحة',accounts:'الحسابات في الصفحة',chart:'توزيع حالة الشركات في الصفحة الحالية',loaded:'شركات معروضة',traffic:'استهلاك تمرير المكالمات',trafficNote:'نقل مكالمات TURN في الشهر الحالي بالتوقيت العالمي؛ لا يمثل كامل استهلاك السيرفر.',getTraffic:'قراءة الاستهلاك',loading:'جارٍ جلب الاستهلاك...',unknown:'غير متاح',failed:'تعذّر تحميل الاستهلاك',usage:'من الحصة المشتركة',part:'في الصفحة',total:'إجمالي الشركة',units:'جيجابايت'},
    en:{title:'Platform pulse',subtitle:'Current counters from authorized company records',all:'Total companies',active:'Active on this page',paused:'Suspended on this page',accounts:'Accounts on this page',chart:'Company status split on this page',loaded:'Companies loaded',traffic:'Call relay traffic',trafficNote:'TURN call relay egress this UTC calendar month; not total server bandwidth.',getTraffic:'Read usage',loading:'Loading usage...',unknown:'Unavailable',failed:'Could not load usage',usage:'of shared allowance',part:'On this page',total:'Total companies',units:'GB'},
    tr:{title:'Platform özeti',subtitle:'Yetkili şirket verilerinden anlık özet',all:'Toplam şirket',active:'Bu sayfada etkin',paused:'Bu sayfada askıda',accounts:'Bu sayfadaki hesaplar',chart:'Sayfadaki şirket durumları',loaded:'Yüklenen şirketler',traffic:'Arama aktarım trafiği',trafficNote:'UTC takvim ayında TURN arama çıkış trafiği; sunucunun toplam bant kullanımı değildir.',getTraffic:'Kullanımı oku',loading:'Yükleniyor...',unknown:'Kullanılamıyor',failed:'Kullanım okunamadı',usage:'ortak kotadan',part:'Bu sayfada',total:'Toplam şirket',units:'GB'},
    fr:{title:'Aperçu plateforme',subtitle:'Données réelles des sociétés autorisées',all:'Total sociétés',active:'Actives sur cette page',paused:'Suspendues sur cette page',accounts:'Comptes sur cette page',chart:'Statut des sociétés sur cette page',loaded:'Sociétés chargées',traffic:'Trafic du relais d’appels',trafficNote:'Trafic TURN des appels du mois civil UTC ; ce n’est pas tout le trafic serveur.',getTraffic:'Lire la consommation',loading:'Chargement…',unknown:'Indisponible',failed:'Impossible de lire la consommation',usage:'du quota partagé',part:'Sur cette page',total:'Total sociétés',units:'Go'},
    ru:{title:'Сводка платформы',subtitle:'Данные доступных администратору компаний',all:'Всего компаний',active:'Активные на странице',paused:'Приостановлены на странице',accounts:'Аккаунтов на странице',chart:'Состояние компаний на странице',loaded:'Загружено компаний',traffic:'Трафик ретрансляции звонков',trafficNote:'Исходящий TURN-трафик текущего месяца UTC; не весь трафик сервера.',getTraffic:'Проверить расход',loading:'Загрузка...',unknown:'Нет данных',failed:'Не удалось получить расход',usage:'от общей квоты',part:'На этой странице',total:'Всего компаний',units:'ГБ'}
  };
  const make=(tag,css,text)=>{const e=document.createElement(tag);if(css)e.className=css;if(text!==undefined)e.textContent=text;return e;};
  const providerText={
    ar:['استهلاك حساب Supabase','من لوحة فوترة المؤسسة، لجميع مشاريعها','المستهلك','الحصة','المتبقي','آخر قراءة من المزوّد','قراءة سابقة','لم تتوفر قراءة موثقة من المزوّد.','فترة الفوترة (UTC)، حتى بداية','مساحة أقراص قواعد البيانات','تخزين الملفات','النقل الصادر العادي','النقل الصادر المخبّأ','المستخدمون النشطون شهرياً','رسائل Realtime','ذروة اتصالات Realtime','استدعاءات Edge Functions','تحويلات الصور','ساعات الحوسبة','آخر قراءة محفوظة؛ تعذّر تحديثها.','غير محدود'],
    en:['Supabase account usage','Organization billing dashboard · all its projects','Used','Allowance','Remaining','Provider reading','Previous reading','No verified provider reading is available.','Billing period (UTC), until the start of','Database disk','File storage','Regular outbound transfer','Cached outbound transfer','Monthly active users','Realtime messages','Peak Realtime connections','Edge Function invocations','Image transformations','Compute hours','Showing saved readings; refresh failed.','Unlimited'],
    tr:['Supabase hesap kullanımı','Kuruluşun faturalama paneli · tüm projeler','Kullanılan','Kota','Kalan','Sağlayıcı ölçümü','Önceki ölçüm','Doğrulanmış sağlayıcı ölçümü yok.','Fatura dönemi (UTC), bitiş başlangıcı','Veritabanı diski','Dosya depolama','Normal giden trafik','Önbellekli giden trafik','Aylık etkin kullanıcı','Realtime mesajları','En yüksek Realtime bağlantısı','Edge Function çağrıları','Görsel dönüşümleri','İşlem saati','Kayıtlı ölçümler gösteriliyor; yenileme başarısız.','Sınırsız'],
    fr:['Utilisation du compte Supabase','Facturation de l’organisation · tous ses projets','Utilisé','Quota','Restant','Mesure du fournisseur','Mesure antérieure','Aucune mesure vérifiée du fournisseur.','Période UTC, jusqu’au début du','Disque des bases','Stockage des fichiers','Trafic sortant ordinaire','Trafic sortant en cache','Utilisateurs actifs mensuels','Messages Realtime','Pic de connexions Realtime','Invocations Edge Functions','Transformations d’images','Heures de calcul','Dernières mesures conservées. Actualisation impossible.','Illimité'],
    ru:['Использование аккаунта Supabase','Панель биллинга организации · все проекты','Использовано','Лимит','Остаток','Показания провайдера','Предыдущее измерение','Нет проверенных показаний провайдера.','Период UTC, до начала','Диск баз данных','Хранилище файлов','Обычный исходящий трафик','Кэшированный исходящий трафик','Активные пользователи за месяц','Сообщения Realtime','Пик соединений Realtime','Вызовы Edge Functions','Преобразования изображений','Часы вычислений','Показаны сохранённые данные. Не удалось обновить.','Без лимита']
  };
  const providerKeys=['database_disk_gb','file_storage_gb','egress_gb','cached_egress_gb','mau','realtime_messages','realtime_peak_connections','edge_invocations','image_transformations','compute_hours','log_query_gb','log_ingestion_gb','sso_mau','third_party_mau'];
  const providerExtra={
    ar:['قرص المشروع المحجوز ضمن الباقة','تخزين الملفات المحتسب للفوترة','بيانات استعلامات السجل','بيانات السجلات المستقبلة','مستخدمو الدخول الموحّد شهرياً','مستخدمو تسجيل الدخول الخارجي شهرياً'],
    en:['Provisioned project disk · included allocation','File storage · prorated billing usage','Log query data','Log ingestion','Monthly SSO users','Monthly third-party auth users'],
    tr:['Proje diski · pakete dahil ayrılan alan','Dosya depolama · oranlanmış fatura kullanımı','Günlük sorgu verileri','Alınan günlük verileri','Aylık SSO kullanıcıları','Aylık üçüncü taraf giriş kullanıcıları'],
    fr:['Disque provisionné du projet · capacité incluse','Stockage de fichiers · facturation au prorata','Requêtes de journaux','Ingestion des journaux','Utilisateurs SSO mensuels','Utilisateurs mensuels avec authentification tierce'],
    ru:['Выделенный диск проекта · квота тарифа','Хранилище файлов · расчёт за период','Данные запросов к журналам','Приём данных журналов','Пользователи SSO за месяц','Пользователи сторонней авторизации за месяц']
  };
  const monitorCopy={
    ar:['المكالمات الآن','صوت','فيديو','يرنّ','آخر قراءة للمكالمات','يفتح تفاصيل المكالمات','تحديث تلقائي','لم يرسل المزوّد قراءة للنقل','عرض آخر استهلاك موثّق','وقت التحقق من الاستهلاك','بيانات الترحيل من خادم مستقل','بانتظار عودة الاتصال'],
    en:['Calls now','Voice','Video','Ringing','Call snapshot','View call details','Auto refresh','No traffic reading from the provider','Show last verified usage','Usage verified','Independently hosted relay','Waiting for connection'],
    tr:['Şu anki aramalar','Ses','Video','Çalıyor','Son arama ölçümü','Arama ayrıntıları','Otomatik yenileme','Sağlayıcı trafik verisi göndermedi','Son doğrulanan kullanımı göster','Kullanım doğrulaması','Bağımsız aktarma sunucusu','Bağlantı bekleniyor'],
    fr:['Appels en cours','Audio','Vidéo','Sonnerie','Relevé des appels','Voir les appels','Actualisation auto','Trafic non communiqué par le fournisseur','Voir le dernier relevé vérifié','Trafic vérifié','Relais indépendant','En attente de connexion'],
    ru:['Текущие вызовы','Аудио','Видео','Звонок','Данные о вызовах','Подробности вызовов','Автообновление','Нет данных о трафике от провайдера','Последние данные расхода','Проверка трафика','Собственный ретранслятор','Ожидание подключения']
  };
  const usageCopy={
    ar:['الحصة مشتركة. قراءة المكالمات وحدها لا تكفي لمعرفة المتبقي.','القراءة بلا تاريخ.','لا تتوفر قراءة حديثة لاستهلاك المكالمات.'],
    en:['The allowance is shared. Call traffic alone cannot determine the remaining amount.','This reading is undated.','No recent call traffic reading.'],
    tr:['Kota ortaktır. Yalnızca arama trafiğinden kalan miktar hesaplanamaz.','Ölçümün tarihi yok.','Güncel arama trafiği verisi yok.'],
    fr:['Le quota est partagé. Le trafic des appels seul ne permet pas de calculer le solde.','Relevé sans date.','Aucun relevé récent du trafic des appels.'],
    ru:['Квота общая. По трафику звонков нельзя определить остаток.','Замер без даты.','Нет свежих данных о трафике звонков.']
  };
  const emptyTurn={
    ar:'لم تُرجع Cloudflare قياسات TURN لهذا الشهر.',
    en:'Cloudflare returned no TURN samples this month.',
    tr:'Cloudflare bu ay için TURN ölçümü döndürmedi.',
    fr:'Cloudflare n’a fourni aucun relevé TURN ce mois-ci.',
    ru:'В этом месяце Cloudflare не вернул замеров TURN.'
  };
  function utcMonth(at,offset=0){
    const date=new Date(at);
    return Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+offset,1);
  }
  // An undated legacy response is displayed as such. It cannot drive a live usage alert.
  function usageSample(data){
    const legacy=!!data&&!Object.hasOwn(data,'usageStatus')&&!Object.hasOwn(data,'usageCheckedAt');
    const at=typeof data?.usageCheckedAt==='string'?Date.parse(data.usageCheckedAt):NaN;
    const now=Date.now(),age=now-at,start=utcMonth(now);
    const period=data?.usageFrom;
    const recent=age>=-60000&&age<=120000&&utcMonth(at)===start&&
      (period===undefined||period===new Date(start).toISOString().slice(0,10));
    const bytes=data?.turnEgressBytes;
    const valid=Number.isSafeInteger(bytes)&&bytes>=0&&data?.provider!=='coturn';
    const empty=recent&&data?.usageStatus==='no_samples'&&bytes===null&&data.provider!=='coturn';
    return {at,legacy,empty,bytes:valid&&(legacy||recent&&data?.usageStatus==='ok')?bytes:null};
  }
  function providerMeter(language,unknown){
    const w=providerText[language]||providerText.en,box=make('section','platform-provider-usage'),meta=make('p'),status=make('p'),tiles=make('div','platform-provider-tiles');
    const more=make('details'),extraTiles=make('div','platform-provider-tiles');
    const extraLabel={ar:'مقاييس الحساب الإضافية',en:'Additional account metrics',tr:'Diğer hesap ölçümleri',fr:'Autres mesures du compte',ru:'Дополнительные показатели аккаунта'};
    more.append(make('summary','',extraLabel[language]||extraLabel.en),extraTiles);more.hidden=true;
    box.append(make('h4','',w[0]),make('small','',w[1]),meta,tiles,more,status);status.setAttribute('role','status');status.textContent=w[7];
    const archived=make('details','mc-archived-usage'),openArchive=make('summary','',(monitorCopy[language]||monitorCopy.en)[8]);
    archived.append(openArchive);archived.hidden=true;box.append(archived);
    function historic(old){
      const wrapper=old?archived:box;
      box.dataset.snapshot=old?'history':'current';
      archived.hidden=!old;
      if(tiles.parentNode!==wrapper){
        if(old)wrapper.append(tiles,more);
        else status.before(tiles,more);
      }
    }
    const previous=new Map(),number=new Intl.NumberFormat(language,{maximumFractionDigits:4}),date=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeZone:'UTC'});
    const stamp=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
    const numeric=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
    const formatDate=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?date.format(new Date(value)):unknown;
    function draw(data,failed){
      if(failed){historic(previous.size>0);status.textContent=previous.size?w[19]:w[7];return;}
      if(data?.provider!=='supabase'||data.source!=='billing_dashboard'||!Array.isArray(data.metrics)||!Number.isFinite(Date.parse(data.verifiedAt))){
        historic(false);tiles.replaceChildren();extraTiles.replaceChildren();more.hidden=true;meta.textContent='';previous.clear();status.textContent=w[7];return;
      }
      historic(data.stale===true);
      meta.textContent=(data.stale?w[6]:w[5])+' · '+stamp.format(new Date(data.verifiedAt))+' UTC · '+formatDate(data.periodStart)+' — '+w[8]+' '+formatDate(data.periodEnd);
      status.textContent='';const visible=new Set();
      for(const m of data.metrics){
        const index=providerKeys.indexOf(m.key);if(index<0||visible.has(m.key))continue;visible.add(m.key);
        let row=previous.get(m.key);
        if(!row){
          const extra=providerExtra[language]||providerExtra.en,label=index<2?extra[index]:index>=10?extra[index-8]:w[9+index];
          const tile=make('article','platform-provider-tile'),heading=make('h5','',label),cells=make('dl'),track=make('div','platform-provider-meter'),fill=make('span');
          const fields=[w[2],w[3],w[4]].map(label=>{const group=make('div'),reading=make('dd');group.append(make('dt','',label),reading);cells.append(group);return reading;});
          track.setAttribute('role','meter');track.setAttribute('aria-label',label);track.setAttribute('aria-valuemin','0');track.append(fill);tile.append(heading,cells,track);(index<4?tiles:extraTiles).append(tile);
          row={tile,fields,track,fill};previous.set(m.key,row);
        }
        const unit=['GB','GB-month'].includes(m.unit)?' '+m.unit:'';
        for(const [i,value] of [m.used,m.limit,m.remaining].entries())row.fields[i].textContent=numeric(value)?number.format(value)+unit:m.unlimited===true&&i!==0?w[20]:unknown;
        const hasRatio=numeric(m.used)&&numeric(m.limit)&&m.limit>0;row.track.hidden=!hasRatio;
        if(hasRatio){
          const used=Math.min(m.used,m.limit);row.track.setAttribute('aria-valuemax',String(m.limit));row.track.setAttribute('aria-valuenow',String(used));
          row.fill.style.inlineSize=String(100*used/m.limit)+'%';
        }
      }
      for(const [key,row] of previous)if(!visible.has(key)){row.tile.remove();previous.delete(key);}
      more.hidden=!extraTiles.childElementCount;
      if(!visible.size)status.textContent=w[7];
    }
    return {box,draw};
  }
  const fmt=(locale,n)=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(n);
  const relayWords={
    ar:['إعداد خادم الترحيل','مكتمل','غير مكتمل','ترحيل المكالمات','مفعّل','متوقف','آخر فحص','الحصة الشهرية المشتركة','المتبقي حسب الفوترة','أقصى متبقٍ محسوب من استهلاك TURN وحده','إدارة ترحيل المكالمات','دليل تشغيل السيرفر'],
    en:['Relay configuration','Configured','Incomplete','Call relay','Enabled','Off','Last checked','Shared monthly allowance','Billing allowance remaining','Upper bound based on TURN usage alone','Manage call relay','Server operations guide'],
    tr:['Aktarım yapılandırması','Hazır','Eksik','Arama aktarımı','Etkin','Kapalı','Son kontrol','Ortak aylık kota','Faturaya göre kalan','Yalnız TURN kullanımına göre üst sınır','Arama aktarımını yönet','Sunucu işletim kılavuzu'],
    fr:['Configuration du relais','Configuré','Incomplète','Relais des appels','Activé','Désactivé','Dernière vérification','Quota mensuel partagé','Solde selon la facturation','Maximum restant selon le seul trafic TURN','Gérer le relais','Guide du serveur'],
    ru:['Настройка ретранслятора','Настроен','Не завершена','Ретрансляция звонков','Включена','Выключена','Последняя проверка','Общая месячная квота','Остаток по биллингу','Максимальный остаток только по трафику TURN','Управление ретрансляцией','Руководство по серверу']
  };
  const noticesCopy={
    ar:['تنبيهات التشغيل','لا توجد تنبيهات ضمن القراءات المتاحة.','موعد الفاتورة المسجّل','موعد فوترة تقديري','راجع تاريخ الفاتورة','تجاوزت القراءة حد التنبيه','قراءة Supabase السابقة تحتاج إلى تحديث.','قراءة استهلاك Supabase غير متاحة.','استهلاك TURN غير متاح.','تعذّرت قراءة موعد الفوترة.','جارٍ قراءة المؤشرات…','مقاييس دون قراءة كاملة','متابعة','قريب من الحد','اقترب من نفاد الحصة','بلغ الحصة أو تجاوزها'],
    en:['Operational alerts','No alerts in the available readings.','Recorded invoice date','Estimated billing date','Review the invoice date','Usage threshold reached','The previous Supabase reading needs updating.','Supabase usage reading unavailable.','TURN usage unavailable.','Billing date unavailable.','Reading indicators…','Metrics with incomplete readings','Review','Approaching allowance','Almost at allowance','Allowance reached or exceeded'],
    tr:['İşletim bildirimleri','Mevcut ölçümlerde uyarı yok.','Kayıtlı fatura tarihi','Tahmini fatura tarihi','Fatura tarihini kontrol edin','Kullanım eşiğine ulaşıldı','Önceki Supabase ölçümü güncellenmeli.','Supabase kullanım ölçümü yok.','TURN kullanım verisi yok.','Fatura tarihi okunamadı.','Göstergeler okunuyor…','Eksik ölçümlü kalemler','İncele','Kotaya yaklaşıyor','Kota dolmak üzere','Kotaya ulaşıldı veya aşıldı'],
    fr:['Alertes d’exploitation','Aucune alerte parmi les mesures disponibles.','Échéance de facture enregistrée','Date de facturation estimée','Vérifier la date de la facture','Seuil de consommation atteint','La mesure Supabase précédente doit être actualisée.','Mesure Supabase indisponible.','Trafic TURN indisponible.','Échéance indisponible.','Lecture des indicateurs…','Mesures incomplètes','Consulter','Quota approché','Quota presque atteint','Quota atteint ou dépassé'],
    ru:['Системные уведомления','По доступным данным предупреждений нет.','Дата счёта по записи','Ожидаемая дата выставления счёта','Проверить дату счёта','Достигнут порог использования','Предыдущие показания Supabase нужно обновить.','Нет данных об использовании Supabase.','Нет данных о трафике TURN.','Нет данных о дате счёта.','Получение данных…','Показатели с неполными данными','Проверить','Приближение к квоте','Квота почти исчерпана','Квота достигнута или превышена']
  };
  function operationalNotices({host,language,billingNotice,noticePreferences,providerBox}){
    const t=noticesCopy[language]||noticesCopy.en,w=providerText[language]||providerText.en,e=providerExtra[language]||providerExtra.en;
    const billingWarning={ar:'راجع تكاليف الاستضافة',en:'Review hosting costs',tr:'Barındırma maliyetlerini inceleyin',
      fr:'Vérifiez les frais d’hébergement',ru:'Проверьте расходы на хостинг'};
    const panel=make('section','platform-ops-alerts'),list=make('ul'),feedback=make('p'),heading=make('h4','',t[0]);
    panel.append(heading,feedback,list);feedback.textContent=t[10];
    let current=null,last='';
    function reveal(target){target.scrollIntoView({block:'center'});target.tabIndex=-1;target.focus({preventScroll:true});}
    function render(){
      if(!panel.isConnected)return;
      const prefs=noticePreferences?.()||{},rows=[];
      const add=(priority,order,title,detail,kind,target)=>rows.push({priority,order,title,detail,kind,target});
      if(prefs.billing!==false){
        const bill=billingNotice?.();
        if(bill?.unavailable)add(3,0,t[9],'','billing');
        else if(bill?.risk===true)add(1,0,billingWarning[language]||billingWarning.en,bill.text,'billing');
        else if(Number.isInteger(bill?.days)&&bill.days<=7){
          const priority=bill.days<=0&&!bill.projected?0:bill.days<=1?1:2;
          add(priority,Date.parse(bill.due),bill.projected?t[3]:bill.days<0?t[4]:t[2],bill.text,'billing');
        }
      }
      if(current&&prefs.provider!==false){
        const {snapshot,relay}=current,categories=new Map(),incomplete=[];
        const report=window.WFSubscriptionUsage?.summary(current.calls,language);
        for(const alert of report?.alerts||[])add(alert.priority,1,report.title,alert.text,'calls');
        function check(label,used,limit,target){
          if(!Number.isFinite(used)||used<0||!Number.isFinite(limit)||limit<0){incomplete.push(label);return;}
          const ratio=limit===0?(used>0?Infinity:0):used/limit;
          const band=ratio>=1?0:ratio>=.95?1:ratio>=.8?2:null;
          if(band===null)return;
          const key=band+target;if(!categories.has(key))categories.set(key,{band,target,items:[]});
          const percent=Number.isFinite(ratio)?' '+new Intl.NumberFormat(language,{style:'percent',maximumFractionDigits:1}).format(ratio):'';
          categories.get(key).items.push(label+percent);
        }
        if(!snapshot||snapshot.provider!=='supabase'||!Array.isArray(snapshot.metrics)||!snapshot.metrics.length||snapshot.source!=='billing_dashboard'||!Number.isFinite(Date.parse(snapshot.verifiedAt)))add(3,0,t[7],'','provider');
        else if(snapshot.stale)add(3,0,t[6],new Intl.DateTimeFormat(language,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(snapshot.verifiedAt)),'provider');
        else for(const m of snapshot.metrics){
          const i=providerKeys.indexOf(m.key);if(i<0||m.unlimited===true)continue;
          check(i<2?e[i]:i>=10?e[i-8]:w[i+9],m.used,m.limit,'provider');
        }
        if(relay?.provider!=='coturn'&&(relay?.usageStatus!=='unconfigured'||relay?.active===true)){
          const sample=usageSample(relay);
          if(sample.bytes!==null&&!sample.legacy&&Number.isFinite(relay?.includedGb))check('Cloudflare TURN',sample.bytes/1e9,relay.includedGb,'calls');
          else add(3,1,sample.empty?(emptyTurn[language]||emptyTurn.en):t[8],'','calls');
        }
        for(const {band,target,items} of categories.values())add(band,Number.MAX_SAFE_INTEGER,t[15-band],items.join(' · '),target);
        if(incomplete.length)add(3,2,t[11],Array.from(new Set(incomplete)).join(' · '),'provider');
      }
      rows.sort((a,b)=>a.priority-b.priority||a.order-b.order);
      const signature=JSON.stringify([Boolean(current),rows]);if(signature===last)return;last=signature;
      feedback.textContent=rows.length?'':current?t[1]:t[10];list.replaceChildren();
      for(const row of rows){
        const item=make('li'),link=make('a'),strong=make('strong','',row.title);item.dataset.priority=String(row.priority);
        link.href=row.kind==='billing'?'#settings':row.kind==='calls'?'#calls':'#home';
        link.append(strong);if(row.detail)link.append(make('span','',row.detail));
        if(row.kind==='billing')link.onclick=event=>{const cue=host.querySelector('.hosting-billing-cue');if(cue){event.preventDefault();cue.click();}};
        else if(row.kind==='provider')link.onclick=event=>{event.preventDefault();reveal(providerBox);};
        item.append(link);list.append(item);
      }
    }
    const event='wow-admin-notices-changed';host.addEventListener(event,render);
    return {panel,update(snapshot,relay,calls){current={snapshot,relay,calls};render();},render,dispose(){host.removeEventListener(event,render);panel.remove();}};
  }
  // Only the founder's current directory page and the existing subscription clock.
  // A paid plan describes its terms. This API has no ledger of money received.
  function commercialInsights({host,rows,clocks,current,language}){
    const follow=host.querySelector('.ac-follow');
    if(!follow||!rows.length||!clocks?.snapshot||!clocks.subscribe||!current)return;
    const labels={
      title:['تحليل اشتراكات الشركات النشطة','Active company subscriptions','Etkin şirket abonelikleri','Abonnements des sociétés actives','Подписки активных компаний'],
      scope:['الشركات النشطة في الصفحة','Active companies on this page','Sayfadaki etkin şirketler','Sociétés actives de cette page','Активные компании на странице'],
      due:['تنتهي خلال ٧ أيام','Due in 7 days','7 gün içinde','Sous 7 jours','В ближайшие 7 дней'],
      expired:['منتهية','Expired','Süresi dolanlar','Expirés','Истекли'],
      trials:['تجارب سارية','Live trials','Aktif denemeler','Essais en cours','Активные пробные'],
      missing:['بلا اشتراك','No plan','Abonelik yok','Sans abonnement','Без подписки'],
      checked:['أقدم قراءة','Oldest reading','En eski ölçüm','Relevé le plus ancien','Первый замер'],
      unknown:['تعذّر التحقق','Unverified','Doğrulanamadı','Non vérifiées','Нет данных'],
      undated:['بلا تاريخ انتهاء','No expiry date','Bitiş tarihi yok','Sans date de fin','Без даты окончания'],
      trial:['تجريبي','Trial','Deneme','Essai','Пробная'],
      paid:['باقة مدفوعة','Paid plan','Ücretli plan','Offre payante','Платный тариф'],
      prices:['أسعار الباقات الحالية','Current plan prices','Güncel paket fiyatları','Prix actuels des forfaits','Текущие цены тарифов'],
      pricesHint:['راجع سعر كل باقة بعملتها قبل تقديم عرض التجديد.','Check each plan’s price and currency before quoting renewal.','Yenilemeden önce fiyatı ve para birimini kontrol edin.','Vérifiez les tarifs et devises avant le renouvellement.','Перед продлением проверьте цены и валюты.'],
      rate:['سعر الباقة الحالي','Current list price','Güncel fiyat','Tarif actuel','Текущая цена'],
      accounts:['حسابات','Accounts','Hesaplar','Comptes','Аккаунты'],
      receipt:['الإيراد المحصّل غير متاح هنا. نوع الباقة لا يؤكّد استلام دفعة.','Collections unavailable. Plan type cannot verify a payment.','Tahsilat bilgisi yok. Paket türü ödemeyi doğrulamaz.','Encaissements indisponibles. Le forfait ne confirme aucun paiement.','Данных о поступлениях нет. Тариф не подтверждает оплату.'],
      empty:['لا توجد نتائج ضمن البيانات المتحقَّق منها.','No matches among verified records.','Doğrulanan kayıtlarda sonuç yok.','Aucun résultat parmi les données vérifiées.','Нет совпадений в проверенных данных.'],
      dueHint:['ابدأ بالأقرب انتهاءً وراجع التجديد مع الشركة.','Review the nearest expirations first.','Önce süresi en yakın olanları inceleyin.','Examinez les échéances les plus proches.','Начните с ближайших продлений.'],
      expiredHint:['راجع أحدث الاشتراكات المنتهية وتحقق من التجديد.','Check the most recent lapses for renewal.','Son biten aboneliklerin yenilenmesini kontrol edin.','Vérifiez les derniers abonnements expirés.','Проверьте продление недавно истёкших подписок.'],
      trialsHint:['راجع التجربة مع الشركة قبل انتهائها واعرض الباقة المناسبة.','Review the trial before it ends and discuss a suitable plan.','Deneme bitmeden uygun paketi görüşün.','Proposez une offre adaptée avant la fin de l’essai.','Обсудите тариф до конца пробного периода.'],
      missingHint:['تحقّق من احتياج الشركة قبل اقتراح باقة.','Check company needs before offering a plan.','Paket önermeden önce ihtiyacı kontrol edin.','Vérifiez les besoins avant de proposer un forfait.','Уточните потребности перед предложением тарифа.']
    };
    const lang=['ar','en','tr','fr','ru'].indexOf(language),t=k=>labels[k][lang]||labels[k][1];
    const num=n=>fmt(language,n),date=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'});
    const active=rows.filter(c=>c.status==='active'),box=make('details','mc-commercial');
    const head=make('summary'),title=make('strong','',t('title')),lead=make('span'),body=make('div','mc-commercial-body');
    const filters=make('div','mc-commercial-filters'),note=make('small'),hint=make('p'),list=make('div','mc-commercial-list');
    const keys=['due','expired','trials','missing','prices'],buttons=new Map();
    let selected=null,last='';
    window.WFAdminEmoji?.mark(title,'chart');
    filters.setAttribute('role','group');filters.setAttribute('aria-label',t('title'));
    hint.setAttribute('role','status');
    for(const key of keys){
      const button=make('button'),amount=make('bdi');
      button.type='button';button.dataset.insight=key;button.append(make('span','',t(key)),amount);
      button.onclick=()=>{selected=key;draw();window.WFNavigationMotion?.reveal?.(list);};
      filters.append(button);buttons.set(key,{button,amount});
    }
    head.append(title,lead);body.append(note,filters,hint,list,make('small','',t('receipt')));
    box.append(head,body);follow.insertBefore(box,follow.querySelector('.ac-queue'));
    box.ontoggle=()=>{if(box.open){draw();window.WFNavigationMotion?.reveal?.(body);}};
    function clear(){
      last='';selected=null;box.open=false;box.hidden=true;
      lead.textContent=note.textContent=hint.textContent='';list.replaceChildren();
      for(const {amount} of buttons.values())amount.textContent='';
    }
    function draw(){
      if(!box.isConnected||!current()){clear();return;}
      const snapshot=clocks.snapshot();
      const groups={due:[],expired:[],trials:[],missing:[],prices:[]};
      let unknown=0,undated=0,checked=Infinity;
      for(const company of active){
        const item=snapshot.items.get(company.id),s=item?.subscription;
        if(!s||s.workspaceId!==company.id||!Number.isFinite(item.checkedAt)||typeof s.hasSubscription!=='boolean'){unknown++;continue;}
        const end=s.expiresAt==null?null:Date.parse(s.expiresAt);
        if(s.hasSubscription&&end!==null&&!Number.isFinite(end)){unknown++;continue;}
        checked=Math.min(checked,item.checkedAt);
        const row={company,end:s.hasSubscription?end:null,plan:s.hasSubscription?s.planName:'',type:s.hasSubscription?s.subscriptionType:null};
        if(s.hasSubscription){
          // Preserve all four fractional digits without a floating-point conversion.
          if(typeof s.planPrice==='string'&&/^\d{1,12}(?:\.\d{1,4})?$/.test(s.planPrice)&&
            typeof s.planCurrency==='string'&&/^[A-Z]{3}$/.test(s.planCurrency)){
            row.price=s.planPrice.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'')+' '+s.planCurrency;
          }
          groups.prices.push(row);
        }
        if(!s.hasSubscription)groups.missing.push(row);
        else if(end===null)undated++;
        else if(end<=snapshot.now)groups.expired.push(row);
        else{
          if(end-snapshot.now<=7*86400000)groups.due.push(row);
          if(row.type==='trial')groups.trials.push(row);
        }
      }
      const priority=keys.find(k=>k!=='prices'&&groups[k].length)||'due',key=selected||priority;
      const stamp=JSON.stringify([groups,unknown,undated,checked,key,snapshot.busy]);
      if(stamp===last)return;
      last=stamp;box.hidden=false;
      const scope=[t('scope')+' · '+num(active.length)];
      if(unknown)scope.push(t('unknown')+' · '+num(unknown));
      if(undated)scope.push(t('undated')+' · '+num(undated));
      if(Number.isFinite(checked))scope.push(t('checked')+' · '+date.format(checked));
      note.textContent=scope.join('  •  ');
      const unseen=unknown===active.length&&unknown>0;
      lead.textContent=snapshot.busy?'…':unseen?t('unknown'):t(priority)+' · '+num(groups[priority].length);
      for(const [k,{button,amount}] of buttons){
        button.setAttribute('aria-pressed',String(k===key));
        amount.textContent=snapshot.busy?'…':unseen?'—':num(groups[k].length);
      }
      const matches=groups[key];
      if(key!=='prices')matches.sort((a,b)=>key==='expired'?b.end-a.end:a.end-b.end);
      hint.textContent=snapshot.busy?'…':matches.length?t(key+'Hint'):unseen?t('unknown'):t('empty');
      const focus=list.contains(document.activeElement)?document.activeElement.href:null;
      list.replaceChildren();
      if(!snapshot.busy)for(const {company,end,plan,type,price} of matches){
        const link=make('a'),facts=[];
        if(type==='trial'||type==='paid')facts.push(t(type));
        if(plan)facts.push(plan);
        if(Number.isSafeInteger(company.accounts)&&company.accounts>=0)facts.push(t('accounts')+' · '+num(company.accounts));
        link.href='#company/'+encodeURIComponent(company.id)+'/subscription';
        link.append(make('bdi','',company.name),make('small','',facts.join(' • ')));
        if(price||key==='prices'){
          const rate=make('small','',t('rate')+' · '),value=make('bdi','',price||(catalog[language]||catalog.en).unknown);
          if(price)value.dir='ltr';
          rate.append(value);link.append(rate);
        }
        if(end!==null)link.append(make('bdi','',date.format(end)));
        list.append(link);
      }
      if(focus)([...list.children].find(a=>a.href===focus)||buttons.get(key).button).focus({preventScroll:true});
    }
    const unsubscribe=clocks.subscribe(draw);
    draw();
    return {draw,dispose(){unsubscribe();clear();box.remove();}};
  }
  function mount({host,state,request,language='ar',billingNotice,noticePreferences,clocks,current}){
    if(!host||!Array.isArray(state?.companies)||host.querySelector('.platform-analytics'))return;
    const t=catalog[language]||catalog.ar;
    const words=relayWords[language]||relayWords.ar;
    const rows=state.companies,active=rows.filter(x=>x.status==='active').length,paused=rows.filter(x=>x.status==='suspended').length;
    const accounts=rows.every(x=>Number.isSafeInteger(x.accounts)&&x.accounts>=0)?rows.reduce((n,x)=>n+x.accounts,0):null;
    const total=Number.isSafeInteger(state.total)&&state.total>=0?state.total:null,loaded=rows.length;
    const section=make('section','platform-analytics');
    const header=make('header','platform-analytics-header');
    header.append(make('h3','',t.title),make('p','',t.subtitle));
    const cards=make('div','platform-analytics-stats');
    const stats=[[t.all,total,'companies'],[t.active,active,'active'],[t.paused,paused,'paused'],[t.accounts,accounts,'accounts']];
    for(const [label,value,kind] of stats){
      const tile=make('article','platform-analytics-tile');
      tile.dataset.metric=kind;tile.append(make('span','platform-analytics-symbol'),make('span','platform-analytics-title',label),make('strong','platform-analytics-value',value==null?t.unknown:fmt(language,value)));
      if(kind!=='companies')tile.append(make('small','platform-analytics-scope',t.part));
      cards.append(tile);
    }
    const viz=make('section','platform-analytics-visual');
    const circle=make('div','platform-analytics-donut');
    const ratio=loaded?100*active/loaded:0;
    circle.style.setProperty('--platform-active-share','0%');
    circle.setAttribute('role','img');circle.setAttribute('aria-label',t.chart+': '+active+' / '+loaded);
    const center=make('span','platform-analytics-donut-center');
    center.append(make('strong','',String(loaded)),make('small','',t.loaded));circle.append(center);
    const legend=make('div','platform-analytics-legend');
    for(const [label,value,name] of [[t.active,active,'active'],[t.paused,paused,'suspended']]){
      const line=make('p','platform-analytics-legend-item');
      line.dataset.category=name;line.append(make('span','platform-analytics-legend-dot'),make('span','',label),make('strong','',fmt(language,value)));
      legend.append(line);
    }
    viz.append(circle,legend);
    const network=make('section','platform-analytics-traffic'),head=make('div','platform-analytics-traffic-head');
    const title=make('h4','',t.traffic),refresh=make('button','platform-analytics-refresh',t.getTraffic);
    refresh.type='button';head.append(title,refresh);
    const value=make('strong','platform-analytics-traffic-value',t.unknown);
    const usage=make('p','platform-analytics-usage',t.trafficNote),track=make('div','platform-analytics-track'),progress=make('span','platform-analytics-progress');
    track.setAttribute('role','progressbar');track.setAttribute('aria-label',t.traffic);track.setAttribute('aria-valuemin','0');
    track.hidden=true;track.append(progress);
    const status=make('p','platform-analytics-feedback');status.setAttribute('role','status');
    const facts=make('dl','platform-relay-facts');
    function fact(icon,label){
      const row=make('div'),term=make('dt'),symbol=make('span','',icon),caption=make('span','',label),result=make('dd','',t.unknown);
      symbol.setAttribute('aria-hidden','true');term.append(symbol,caption);row.append(term,result);facts.append(row);return {caption,result};
    }
    const configuration=fact('⚙',words[0]),activation=fact('◉',words[3]),quota=fact('▤',words[7]),remaining=fact('◔',words[8]),checked=fact('◷',words[6]);
    const links=make('nav','platform-relay-links');
    for(const [href,label] of [['#calls',words[10]],['#server-guide',words[11]]]){
      const link=make('a','',label);link.href=href;links.append(link);
    }
    const wordsLive=monitorCopy[language]||monitorCopy.en;
    const nowCalls=make('a','mc-live-calls'),liveTitle=make('strong','',wordsLive[0]),asOf=make('time'),callGrid=make('span','mc-call-metrics');
    nowCalls.href='#calls';nowCalls.title=wordsLive[5];nowCalls.hidden=true;
    const cells=['activeAudio','activeVideo','ringing'].map((key,i)=>{
      const item=make('span'),label=make('span','',wordsLive[i+1]),number=make('bdi','',t.unknown);
      item.dataset.liveCall=key;item.append(label,number);callGrid.append(item);return {key,number};
    });
    nowCalls.append(liveTitle,asOf,callGrid);
    const timeFormat=new Intl.DateTimeFormat(language,{timeStyle:'medium'});
    const fullTime=new Intl.DateTimeFormat(language,{dateStyle:'short',timeStyle:'medium'});
    function drawCalls(data){
      const stamp=Date.parse(data?.capturedAt);
      const age=Date.now()-stamp;
      const usable=age>=-60000&&age<=120000&&cells.every(({key})=>Number.isSafeInteger(data[key])&&data[key]>=0);
      nowCalls.hidden=!usable;
      if(!usable){for(const {number} of cells)number.textContent='—';return;}
      asOf.dateTime=data.capturedAt;
      asOf.textContent=wordsLive[4]+' · '+timeFormat.format(stamp);
      for(const {key,number} of cells)number.textContent=fmt(language,data[key]);
    }
    const auto=make('small','mc-auto-check',wordsLive[6]);
    const monthly=make('a','mc-month-calls');
    monthly.href='#calls';monthly.hidden=true;
    const monthlyClock=new Intl.DateTimeFormat(language,{timeStyle:'medium',timeZone:'UTC'});
    function drawMonthly(sample){
      const report=window.WFSubscriptionUsage?.summary(sample,language);
      const r=report&&utcMonth(report.at)===utcMonth(Date.now())?report:null;
      monthly.hidden=!r;monthly.classList.toggle('mc-live-calls',!!r);
      if(!r){monthly.replaceChildren();return;}
      const grid=make('span','mc-call-metrics'),stamp=make('time');
      stamp.dateTime=sample.capturedAt;stamp.textContent=monthlyClock.format(r.at);
      for(const [label,value] of r.fields.slice(0,3)){
        const item=make('span');item.append(make('span','',label),make('bdi','',value));grid.append(item);
      }
      monthly.replaceChildren(make('strong','',r.title+' · UTC'),stamp,grid);
    }
    network.append(nowCalls,monthly,head,auto,value,track,usage,facts,links,status);
    const size=n=>fmt(language,n)+' '+t.units;
    const valid=n=>Number.isFinite(n)&&n>=0;
    const provider=providerMeter(language,t.unknown);
    const notices=operationalNotices({host,language,billingNotice,noticePreferences,providerBox:provider.box});
    let lastAttempt=0,pending=null,disposed=false,trafficMonth=null;
    async function read(){
      if(refresh.disabled||!section.isConnected)return;
      lastAttempt=Date.now();refresh.disabled=true;network.setAttribute('aria-busy','true');status.textContent=t.loading;
      try{
        const [relay,snapshot]=await Promise.allSettled([request('relay.get'),request('plans.list',{includeServerUsage:true,includeSubscriptionUsage:true})]);
        if(disposed||!section.isConnected||navigator.onLine===false)return false;
        const source=snapshot.value?.serverUsage;
        const verified=source?.provider==='supabase'&&source.source==='billing_dashboard'&&source.stale===false&&
          Number.isFinite(Date.parse(source.verifiedAt))&&Array.isArray(source.metrics)&&source.metrics.length>0;
        drawMonthly(snapshot.value?.subscriptionUsage);
        drawCalls(relay.value?.calls);
        provider.draw(snapshot.value?.serverUsage,snapshot.status==='rejected');
        notices.update(snapshot.value?.serverUsage,relay.value,snapshot.value?.subscriptionUsage);
        if(relay.status==='rejected')throw relay.reason;
        const data=relay.value;
        if(!data||typeof data!=='object')throw Error();
        const selfHosted=data.provider==='coturn';
        const {bytes,legacy,empty,at:measuredAt}=usageSample(data);
        trafficMonth=bytes===null&&!empty?null:utcMonth(legacy?Date.now():measuredAt);
        const shared=data.usageScope==='turn_only',copy=usageCopy[language]||usageCopy.en;
        resetTrack();
        for(const item of [value,usage,quota.result.parentNode,remaining.result.parentNode])item.hidden=selfHosted;
        if(selfHosted){
          configuration.result.textContent='coturn';activation.result.textContent=words[4];
          checked.caption.textContent=wordsLive[4];checked.result.textContent=nowCalls.hidden?t.unknown:fullTime.format(Date.parse(data.calls.capturedAt));
          track.hidden=true;status.textContent=wordsLive[10];
          return verified&&!nowCalls.hidden;
        }
        configuration.result.textContent=typeof data?.configured==='boolean'?words[data.configured?1:2]:t.unknown;
        const active=data.active??data.enabled;
        activation.result.textContent=typeof active==='boolean'?words[active?4:5]:t.unknown;
        checked.caption.textContent=wordsLive[9];
        const used=bytes===null?null:bytes/1e9;
        checked.result.textContent=(used!==null||empty)&&Number.isFinite(measuredAt)?fullTime.format(measuredAt):t.unknown;
        value.textContent=used===null?t.unknown:bytes>0&&bytes<1e7?new Intl.NumberFormat(language,{
          style:'unit',unit:bytes>=1e6?'megabyte':bytes>=1e3?'kilobyte':'byte',maximumFractionDigits:2
        }).format(bytes/(bytes>=1e6?1e6:bytes>=1e3?1e3:1)):size(used);
        quota.result.textContent=valid(data.includedGb)?size(data.includedGb):t.unknown;
        const actual=!shared&&used!==null&&valid(data.remainingGb);
        const estimate=!shared&&legacy&&!actual&&used!==null&&valid(data.includedGb);
        remaining.caption.textContent=words[estimate?9:8];
        remaining.result.textContent=actual?size(data.remainingGb):estimate?size(Math.max(0,data.includedGb-used)):t.unknown;
        if(!shared&&used!==null&&valid(data.includedGb)&&data.includedGb>0){
          track.hidden=false;
          const percent=Math.max(0,Math.min(100,(used/data.includedGb)*100));
          progress.style.inlineSize=percent.toFixed(2)+'%';
          track.setAttribute('aria-valuemax',String(data.includedGb));
          track.setAttribute('aria-valuenow',String(Math.min(used,data.includedGb)));
          usage.textContent=size(data.includedGb)+' · '+t.usage+'. '+t.trafficNote;
        }else{track.hidden=true;usage.textContent=t.trafficNote;}
        if(shared)usage.textContent=copy[0];
        status.textContent=empty?(emptyTurn[language]||emptyTurn.en):used===null?
          (['ok','no_samples'].includes(data.usageStatus)?copy[2]:wordsLive[7]):legacy?copy[1]:'';
        return verified&&(used!==null||empty)&&(!Object.hasOwn(data,'calls')||!nowCalls.hidden);
      }catch{
        if(section.isConnected)unavailable(t.failed);
        return false;
      }finally{refresh.disabled=false;network.removeAttribute('aria-busy');}
    }
    function resetTrack(){
      track.hidden=true;track.removeAttribute('aria-valuenow');track.removeAttribute('aria-valuemax');progress.style.inlineSize='0%';
    }
    function unavailable(message){
      drawCalls(null);resetTrack();trafficMonth=null;
      for(const field of [configuration,activation,quota,remaining,checked])field.result.textContent=t.unknown;
      value.textContent=t.unknown;usage.textContent=t.trafficNote;status.textContent=message;
    }
    function update(){
      if(disposed||!section.isConnected||navigator.onLine===false)return Promise.resolve(false);
      if(!pending)pending=read().finally(()=>{pending=null;});
      return pending;
    }
    refresh.onclick=update;
    section.append(provider.box,network,header,cards,viz);
    const hero=host.querySelector('.platform-home-hero');
    const form=host.querySelector('.platform-create-form');
    const billing=host.querySelector('.hosting-billing-cue');
    if(hero&&billing){hero.after(billing,section);}
    else if(hero)hero.after(section);else if(form)form.before(section);else host.prepend(section);
    const alertSettings=host.querySelector('.platform-server-alert-settings');
    const readings=alertSettings?.closest('.platform-server-readings');
    if(readings)readings.before(notices.panel);else if(alertSettings)alertSettings.after(notices.panel);else section.append(notices.panel);
    notices.render();
    const commercial=commercialInsights({host,rows,clocks,current,language});
    // Schedule once per visible home. Coalesce manual, resume and periodic reads.
    let timer;
    function autoRefresh(event){
      clearTimeout(timer);
      if(!section.isConnected){dispose();return;}
      commercial?.draw();
      if(document.hidden||section.closest('[hidden],[inert]')||disposed)return;
      if(navigator.onLine===false){drawMonthly(null);unavailable(wordsLive[11]);lastAttempt=0;return;}
      const now=Date.now(),month=utcMonth(now);
      if(!monthly.hidden){
        const captured=Date.parse(monthly.querySelector('time').dateTime);
        if(utcMonth(captured)!==month||now-captured>120000){drawMonthly(null);notices.render();}
      }
      // Drop prior-period counters even if the next read stalls or is still in flight.
      if(trafficMonth!==null&&trafficMonth!==month){
        trafficMonth=null;resetTrack();value.textContent=remaining.result.textContent=checked.result.textContent=t.unknown;
        usage.textContent=t.trafficNote;status.textContent=(usageCopy[language]||usageCopy.en)[2];
        notices.render();
      }
      if(!nowCalls.hidden&&Date.now()-Date.parse(asOf.dateTime)>120000)drawCalls(null);
      const interval=60000;
      const due=lastAttempt+interval-Date.now();
      if(event?.type==='online'||due<=0)void update();
      timer=setTimeout(autoRefresh,Math.min(utcMonth(now,1)-now,Math.max(1000,interval-(Date.now()-lastAttempt))));
    }
    function dispose(){
      if(disposed)return;
      disposed=true;clearTimeout(timer);observer.disconnect();
      document.removeEventListener('visibilitychange',autoRefresh);
      for(const name of ['online','offline','pageshow'])window.removeEventListener(name,autoRefresh);
      notices.dispose();
      commercial?.dispose();
    }
    const observer=new MutationObserver(()=>autoRefresh());
    for(let parent=section;parent;parent=parent.parentElement){
      observer.observe(parent,{childList:parent!==section,attributes:true,attributeFilter:['hidden','inert']});
    }
    document.addEventListener('visibilitychange',autoRefresh);
    for(const name of ['online','offline','pageshow'])window.addEventListener(name,autoRefresh);
    autoRefresh();
    requestAnimationFrame(()=>{
      if(section.isConnected)circle.style.setProperty('--platform-active-share',ratio.toFixed(3)+'%');
    });
    return {refresh:update,dispose};
  }
  window.WFPlatformAnalytics=Object.freeze({mount});
})();
