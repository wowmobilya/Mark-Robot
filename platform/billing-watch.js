// Founder-only receipts are read through the session-bound dashboard transport.
// The browser never contacts a vendor, stores a receipt or triggers a collection.
(()=>{
  'use strict';
  const names={supabase:'Supabase',cloudflare:'Cloudflare',github:'GitHub',openai:'OpenAI',resend:'Resend',gemini:'Gemini'};
  const labels={
    domain:['وثّق نطاق الإرسال في Resend لاستقبال التنبيهات بالبريد.','Verify the sending domain in Resend to receive email alerts.','E-posta uyarılarını almak için Resend’de gönderen alan adını doğrulayın.','Vérifiez le domaine d’envoi dans Resend pour recevoir les alertes.','Подтвердите домен отправителя в Resend для получения уведомлений.'],
    realtime:['البث والاتصال الفوري','Realtime','Gerçek zamanlı iletişim','Temps réel','Связь в реальном времени'],
    realtimeEstimate:['تقدير Realtime من المزوّد','Provider Realtime estimate','Sağlayıcının Realtime tahmini','Estimation Realtime du fournisseur','Оценка Realtime провайдером'],
    noSpendData:['لا توجد قراءات تكلفة للدورة','No cost samples for this cycle','Bu dönem için maliyet verisi yok','Aucun relevé de coût pour la période','Нет данных о стоимости за период'],
    emailPlan:['خدمة البريد','Email service','E-posta hizmeti','Service e-mail','Почтовый сервис'],
    freePlan:['خطة مجانية','Free plan','Ücretsiz plan','Offre gratuite','Бесплатный тариф'],
    noIssued:['لا فواتير صادرة عند الفحص','No invoices issued at check time','Kontrolde düzenlenmiş fatura yoktu','Aucune facture émise au dernier contrôle','На момент проверки счета не выставлены'],
    outdated:['مرّ أكثر من يوم على القراءة','Reading over 24 hours old','Veri 24 saatten eski','Relevé de plus de 24 h','Данные старше суток'],
    usageCost:['تكلفة الاستخدام منفصلة عن الفواتير','Usage cost, separate from invoices','Faturadan ayrı kullanım tutarı','Coût d’utilisation hors factures','Стоимость использования отдельно от счетов'],
    usedGB:['المستخدم','Used','Kullanılan','Utilisé','Использовано'],
    includedGB:['المشمول بالخطة','Included','Dahil','Inclus','Включено'],
    billableGB:['الخاضع للفوترة','Billable','Faturalandırılabilir','Facturable','К оплате'],
    alertBudget:['عتبة تنبيه دون إيقاف الإنفاق','Alert threshold only, no spending cap','Uyarı eşiği, harcamayı sınırlamaz','Seuil d’alerte sans blocage des dépenses','Порог уведомлений без ограничения расходов'],
    personal:['اشتراكاتي الشخصية','My personal subscriptions','Kişisel aboneliklerim','Mes abonnements personnels','Мои личные подписки'],
    personalReview:['راجع اشتراكاتك الشخصية','Review your personal subscriptions','Kişisel aboneliklerinizi kontrol edin','Vérifiez vos abonnements personnels','Проверьте личные подписки'],
    privateNote:['سجلّ خاص منفصل عن فواتير الخدمات. قد تظهر عدة أحداث للاشتراك نفسه.','Private history, separate from service invoices. One subscription may have several entries.','Hizmet faturalarından ayrı kişisel geçmiş. Aynı abonelik için birden fazla kayıt olabilir.','Historique privé distinct des factures de service. Un abonnement peut avoir plusieurs entrées.','Личная история отдельно от счетов сервисов. У одной подписки может быть несколько записей.'],
    receipt:['إيصال دفع سابق','Past payment receipt','Geçmiş ödeme makbuzu','Reçu de paiement antérieur','Чек прошлой оплаты'],
    unsuccessful:['محاولة دفع فاشلة دون خصم','Failed payment attempt, no charge','Başarısız ödeme, ücret alınmadı','Échec du paiement, aucun débit','Платёж не прошёл, списания нет'],
    ended:['انتهى الاشتراك','Subscription ended','Abonelik sona erdi','Abonnement terminé','Подписка завершена'],
    ending:['إلغاء مجدول','Cancellation scheduled','İptal planlandı','Résiliation prévue','Запланирована отмена'],
    renewal:['إشعار تجديد','Renewal notice','Yenileme bildirimi','Avis de renouvellement','Уведомление о продлении'],
    review:['تذكير بالمراجعة','Review reminder','Kontrol hatırlatıcısı','Rappel de vérification','Напоминание о проверке'],
    reviewDate:['موعد المراجعة','Review date','Kontrol tarihi','Date de vérification','Дата проверки'],
    periodEnd:['نهاية الفترة المدفوعة للمراجعة فقط، والتجديد غير مؤكد','Paid period ends. Review only, renewal unconfirmed','Ödenen dönem sonu. Yenileme kesinleşmedi','Fin de la période payée à vérifier, renouvellement non confirmé','Конец оплаченного срока. Продление не подтверждено'],
    cancelDate:['تاريخ الإلغاء','Cancellation date','İptal tarihi','Date de résiliation','Дата отмены'],
    renewDate:['موعد التجديد المُعلن','Announced renewal date','Bildirilen yenileme tarihi','Date de renouvellement annoncée','Указанная дата продления'],
    observed:['آخر تحقق','Verified','Doğrulama','Vérification','Проверено'],
    title:['فواتير الاشتراكات','Subscription invoices','Abonelik faturaları','Factures des abonnements','Счета за подписки'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    checking:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверяем…'],
    error:['تعذّر التحقق من الفواتير. أعد المحاولة.','Could not check invoices. Try again.','Faturalar kontrol edilemedi. Tekrar deneyin.','Vérification impossible. Réessayez.','Не удалось проверить счета. Повторите попытку.'],
    none:['لم تصل فواتير مؤكّدة بعد. قد توجد رسوم لم تظهر هنا.','No verified invoices yet. Charges may still apply.','Henüz doğrulanmış fatura yok. Ücret yansıyabilir.','Aucune facture vérifiée pour le moment. Des frais restent possibles.','Подтверждённых счетов пока нет. Возможны списания.'],
    older:['فواتير أخرى','More invoices','Diğer faturalar','Autres factures','Ещё счета'],
    paid:['مدفوعة','Paid','Ödendi','Payée','Оплачен'],
    issued:['صادرة','Issued','Düzenlendi','Émise','Выставлен'],
    open:['بانتظار الدفع','Unpaid','Ödenmedi','À régler','Не оплачен'],
    void:['ملغاة','Void','İptal edildi','Annulée','Аннулирован'],
    failed:['تعذّر الدفع','Payment failed','Ödeme başarısız','Échec du paiement','Оплата не прошла'],
    due:['الاستحقاق','Due','Son ödeme','Échéance','Срок оплаты'],
    sources:['مصادر الفواتير','Invoice sources','Fatura kaynakları','Sources de facturation','Источники счетов'],
    current:['محدّث','Up to date','Güncel','À jour','Актуально'],
    partial:['بيانات جزئية','Partial data','Kısmi veri','Données partielles','Неполные данные'],
    unavailable:['غير متاح','Unavailable','Kullanılamıyor','Indisponible','Недоступно'],
    denied:['صلاحية القراءة مطلوبة','Read access needed','Okuma izni gerekli','Accès en lecture requis','Нужен доступ для чтения'],
    stale:['قراءة سابقة','Older reading','Önceki veri','Ancien relevé','Старые данные'],
    dashboard:['لوحة المزوّد','Provider dashboard','Sağlayıcı paneli','Console du fournisseur','Кабинет поставщика'],
    invoice:['فاتورة المزوّد','Provider invoice','Sağlayıcı faturası','Facture du fournisseur','Счёт поставщика'],
    api:['اتصال مباشر','Direct connection','Doğrudan bağlantı','Connexion directe','Прямое подключение'],
    emptyTurn:['لم تُرجع Cloudflare قياسات TURN لهذا الشهر.','Cloudflare returned no TURN samples this month.','Cloudflare bu ay için TURN ölçümü döndürmedi.','Cloudflare n’a fourni aucun relevé TURN ce mois-ci.','В этом месяце Cloudflare не вернул замеров TURN.'],
    turn:['خروج بيانات TURN للحساب بالكامل، ولا يحدّد تكلفة بث تلاوة.','TURN egress across the account. Tilawa streaming costs cannot be inferred.','Hesap genelindeki TURN çıkışı tilavet yayını maliyetini belirtmez.','Le trafic TURN du compte ne permet pas de chiffrer le coût de Tilawa.','Исходящий трафик TURN по всему аккаунту не показывает стоимость трансляций Tilawa.'],
    mail:['تنبيهات بريد المؤسس','Founder email alerts','Kurucuya e-posta uyarıları','Alertes e-mail du fondateur','Уведомления основателя по почте'],
    ready:['جاهزة للإرسال','Ready to send','Gönderime hazır','Prêtes à envoyer','Готовы к отправке'],
    sent:['تم الإرسال','Sent','Gönderildi','Envoyé','Отправлено'],
    lastSent:['آخر إرسال','Last sent','Son gönderim','Dernier envoi','Последняя отправка'],
    mailError:['تعذّر إرسال التنبيه','Send failed','Uyarı gönderilemedi','Échec de l’envoi','Не удалось отправить'],
    lastRun:['آخر فحص للخادم','Last server check','Son sunucu kontrolü','Dernier contrôle serveur','Последняя проверка на сервере'],
    paused:['تأخّر الفحص. تحقّق من حسابات المزوّدين.','Check overdue. Review your provider accounts.','Kontrol gecikti. Sağlayıcı hesaplarını inceleyin.','Contrôle en retard. Vérifiez vos comptes fournisseurs.','Проверка задерживается. Сверьтесь с поставщиками.'],
    daily:['رسائل اليوم','Daily emails','Günlük e-postalar','E-mails par jour','Писем за день'],
    monthly:['رسائل الشهر','Monthly emails','Aylık e-postalar','E-mails par mois','Писем за месяц'],
    reset:['تتجدّد الحصة','Quota resets','Kota yenilenmesi','Renouvellement','Обновление квоты'],
    unknown:['الحد غير متاح','Limit unavailable','Limit bilinmiyor','Plafond indisponible','Лимит неизвестен'],
    incomplete:['التغطية جزئية','Partial coverage','Kısmi kapsam','Couverture partielle','Неполный охват'],
    timing:[
      'يفحص الخادم البيانات المتاحة كل ٣٠ دقيقة حتى مع إغلاق التطبيق. عند توفر البريد يُرسل تنبيهًا قبل الاستحقاق بأسبوع ويوم، وعند بلوغ ٨٠٪ و٩٥٪ و١٠٠٪ من الحصص المرصودة. قد يتأخر التنبيه عن الخصم.',
      'The server checks available data every 30 minutes even when the app is closed. When email is available, alerts are sent 7 days and 1 day before payment and at 80%, 95% and 100% of monitored quotas. Charges can precede alerts.',
      'Uygulama kapalıyken de sunucu mevcut verileri 30 dakikada bir kontrol eder. E-posta açıksa vadeye 7 ve 1 gün kala, ayrıca izlenen kota %80, %95 ve %100 olduğunda uyarı gönderilir. Tahsilat uyarıdan önce olabilir.',
      'Le serveur vérifie les données disponibles toutes les 30 minutes, même appli fermée. Si l’e-mail est disponible, envoi à 7 jours et 1 jour de l’échéance et à 80 %, 95 % et 100 % des quotas suivis. Le débit peut précéder l’alerte.',
      'Сервер проверяет доступные данные каждые 30 минут даже при закрытом приложении. Если почта доступна, предупреждения отправляются за 7 дней и за 1 день до оплаты и при достижении 80%, 95% и 100% отслеживаемых квот. Списание может произойти раньше.'
    ],
    alerts:['التنبيهات الأخيرة','Recent alerts','Son uyarılar','Alertes récentes','Последние предупреждения'],
    increase:['ارتفاع التكلفة','Cost increase','Maliyet artışı','Hausse du coût','Рост расходов'],
    reminder:['اقتراب الاستحقاق','Due soon','Ödeme yaklaşıyor','Échéance proche','Скоро оплата'],
    quota:['ارتفاع الاستهلاك','High usage','Yüksek kullanım','Utilisation élevée','Высокий расход'],
    cap:['راجع سقف الإنفاق','Review spending cap','Harcama sınırını kontrol edin','Vérifier le plafond de dépenses','Проверьте лимит расходов'],
    missing:['قراءة مفقودة','Missing reading','Eksik ölçüm','Relevé manquant','Нет данных'],
    forecast:['تجاوز متوقّع للحصة','Projected overage','Tahmini kota aşımı','Dépassement prévu','Прогноз превышения квоты']
  };
  const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  const instant=s=>typeof s==='string'&&date(s.slice(0,10))&&s[10]==='T'&&/(Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s));
  const optional=s=>s===null||instant(s);
  const quota=q=>Number.isSafeInteger(q?.used)&&q.used>=0&&(q.limit===null||Number.isSafeInteger(q.limit)&&q.limit>=0)&&instant(q.resets_at);
  const known=row=>row&&Object.hasOwn(names,row.provider);
  const personalStates={paid:'receipt',failed:'unsuccessful',ending:'ending',ended:'ended',renewal:'renewal',review:'review'};
  function validPersonal(item){
    const name=item?.label;
    return typeof name==='string'&&name.trim()===name&&name.length>0&&[...name].length<=64&&
      /^[\p{L}\p{N} +()._&-]+$/u.test(name)&&/[\p{L}\p{N}]/u.test(name)&&!/^www\./iu.test(name)&&
      typeof item.status==='string'&&Object.hasOwn(personalStates,item.status)&&date(item.eventOn)&&
      (item.nextOn===null||date(item.nextOn))&&instant(item.observedAt)&&
      (item.amount===null&&item.currency===null||Number.isFinite(item.amount)&&item.amount>=0&&
        typeof item.currency==='string'&&/^[A-Z]{3}$/.test(item.currency));
  }
  function valid(m){
    return m?.ok===true&&instant(m.checkedAt)&&optional(m.lastRun)&&optional(m.lastSent)&&
      ['ready','unavailable','failed','sent'].includes(m.mail)&&
      (m.turn===null||Number.isSafeInteger(m.turn?.bytes)&&m.turn.bytes>=0&&instant(m.turn.observedAt))&&
      (m.resend==null||instant(m.resend.observedAt)&&quota(m.resend.daily)&&quota(m.resend.monthly))&&
      Array.isArray(m.providers)&&m.providers.every(p=>known(p)&&optional(p.observedAt)&&
        ['current','unavailable','partial','denied','stale'].includes(p.state)&&
        ['invoice','api','dashboard',null].includes(p.source))&&
      Array.isArray(m.invoices)&&m.invoices.every(i=>known(i)&&date(i.issuedOn)&&(i.dueDate===null||date(i.dueDate))&&
        typeof i.currency==='string'&&/^[A-Z]{3}$/.test(i.currency)&&Number.isFinite(i.amount)&&i.amount>=0&&
        ['paid','issued','open','failed','void'].includes(i.status))&&
      Array.isArray(m.alerts)&&m.alerts.every(a=>instant(a?.createdAt)&&(a.provider==='personal'?
        ['due','review'].includes(a.kind):known(a)&&['increase','due','stale','quota','cap','missing','open','failed','forecast'].includes(a.kind)));
  }
  function el(tag,cls='',text='',icon){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    n.textContent=text;
    if(icon)window.WFAdminEmoji?.mark(n,icon);
    return n;
  }
  function mount({host,request,language}){
    const languages=['ar','en','tr','fr','ru'],lang=languages.includes(language)?language:'en';
    const index=languages.indexOf(lang),t=k=>labels[k][index];
    const calendar=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeZone:'UTC'});
    const clock=new Intl.DateTimeFormat(lang,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Europe/Istanbul',timeZoneName:'short'});
    function time(value,civil=false){
      const n=el('time','',(civil?calendar:clock).format(Date.parse(value)));
      n.dateTime=value;n.dir='auto';return n;
    }
    function line(label,stamp,civil=false){
      const n=el('small','bw-line',label);
      if(stamp)n.append(' ',time(stamp,civil));
      return n;
    }
    function group(key,icon){
      const box=el('details','bw-group'),caption=el('summary'),rows=el('div','bw-list');
      caption.append(el('span','',t(key),icon));
      box.append(caption,rows);body.append(box);
      return {box,rows,caption:caption.firstChild};
    }
    const panel=host.querySelector('.platform-hosting-billing')||host;
    const jump=el('a','bw-link',t('title'),'plan'),section=el('section','billing-watch');
    const heading=el('h4','',t('title'),'plan'),refresh=el('button','platform-interactive',t('refresh'),'refresh');
    const bar=el('div','bw-bar'),status=el('p','bw-status'),body=el('div','bw-body');
    const first=el('div','bw-first'),mail=el('div','bw-mail');
    heading.id='bw-title';heading.tabIndex=-1;refresh.type='button';status.setAttribute('role','status');
    section.setAttribute('aria-labelledby',heading.id);section.dataset.markMotion='card';
    bar.append(heading,refresh);section.append(bar,status,body);
    body.hidden=true;body.append(first);
    const older=group('older','history');body.append(mail);
    const alerts=group('alerts','bell'),sources=group('sources','server');
    jump.href='#settings';
    jump.onclick=e=>{
      e.preventDefault();
      if(panel.hasAttribute('data-mc-folded'))panel.querySelector('.mc-disclosure')?.click();
      heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});
    };
    host.append(jump);panel.append(section);

    function invoice(i){
      const item=el('div','bw-invoice'),dateInfo=el('div'),amountInfo=el('div');
      const number=new Intl.NumberFormat(lang,{style:'currency',currency:i.currency,currencyDisplay:'code',maximumFractionDigits:6});
      const amount=el('bdi','bw-value',number.format(i.amount));
      const badge=el('span','bw-badge',t(i.status));
      if(['open','failed'].includes(i.status))badge.classList.add('bw-warn');
      dateInfo.append(el('bdi','',names[i.provider]),line(t('issued'),i.issuedOn,true));
      if(i.dueDate&&!['void','paid'].includes(i.status))dateInfo.append(line(t('due'),i.dueDate,true));
      amountInfo.append(amount,badge);item.append(dateInfo,amountInfo);
      return item;
    }
    function row(id,value,stamp,source){
      const item=el('div','bw-row'),name=el('bdi','',names[id]);
      item.append(name,el('span','',value));
      if(source||stamp)item.append(line(source?t(source):'',stamp));
      return item;
    }
    // Keep private details out of the DOM until the founder explicitly opens them.
    let personal=null,records=[];
    function showPersonal(){
      if(!personal)return;
      const {box,rows}=personal;
      rows.replaceChildren();
      if(!box.open||!active())return;
      rows.append(el('p','',t('privateNote')));
      for(const item of records){
        const entry=el('div','bw-evidence'),name=el('bdi','',item.label);
        const event=line(t(personalStates[item.status]),item.eventOn,true);
        if(item.status==='failed')event.classList.add('bw-warn');
        entry.append(name);
        if(item.amount!==null){
          const fmt=new Intl.NumberFormat(lang,{style:'currency',currency:item.currency,currencyDisplay:'code',maximumFractionDigits:6});
          entry.append(el('bdi','',fmt.format(item.amount)));
        }
        entry.append(event);
        if(item.nextOn){
          const next={paid:'periodEnd',ending:'cancelDate',renewal:'renewDate'}[item.status]||'reviewDate';
          entry.append(line(t(next),item.nextOn,true));
        }
        entry.append(line(t('observed'),item.observedAt));rows.append(entry);
      }
    }
    function setPersonal(items){
      if(!Array.isArray(items)||!items.length||items.length>50||!items.every(validPersonal)){
        records=[];
        if(personal){
          personal.box.ontoggle=null;personal.box.open=false;
          personal.rows.replaceChildren();personal.box.remove();personal=null;
        }
        return;
      }
      records=[...items].sort((a,b)=>b.eventOn.localeCompare(a.eventOn));
      if(!personal){
        personal=group('personal','key');
        personal.box.classList.add('bw-personal');
        personal.box.ontoggle=showPersonal;
      }
      showPersonal();
    }
    function statement(item,s,now){
      const sizes=['usedGB','includedGB','billableGB'];
      const value=n=>n===null||(Number.isFinite(n)&&n>=0);
      if(!s||!instant(s.observedAt)||typeof s.empty!=='boolean'||
        !(s.provider==='cloudflare'&&s.product==='realtime'||s.provider==='resend'&&s.product==='mail')||
        !(s.free===null||typeof s.free==='boolean')||!(s.renewal===null||date(s.renewal))||
        !(s.period===null||date(s.period)&&s.period.endsWith('-01'))||
        ![...sizes,'amount','budget'].every(key=>value(s[key])))return;
      const header=line(t('dashboard')+' · '+t(s.product==='mail'?'emailPlan':'realtime'),s.observedAt);
      header.classList.add('bw-statement');
      if(Date.parse(now)-Date.parse(s.observedAt)>86400000)header.prepend(el('strong','bw-warn',t('outdated')+' · '));
      item.append(header);
      const tags=[];
      if(s.period)tags.push(new Intl.DateTimeFormat(lang,{year:'numeric',month:'long',timeZone:'UTC'}).format(Date.parse(s.period)));
      if(s.free===true)tags.push(t('freePlan'));
      if(s.empty)tags.push(t('noIssued'));
      if(tags.length)item.append(line(tags.join(' · ')));
      const amount=new Intl.NumberFormat(lang,{style:'currency',currency:'USD',currencyDisplay:'code',maximumFractionDigits:20});
      const size=new Intl.NumberFormat(lang,{maximumFractionDigits:20});
      const volumes=sizes.filter(key=>s[key]!==null);
      if(volumes.length){
        const n=line('');
        for(const k of volumes){
          if(n.childNodes.length)n.append(' · ');
          n.append(t(k)+' ',el('bdi','',size.format(s[k])+' GB'));
        }
        item.append(n);
      }
      for(const [key,label] of [['amount','usageCost'],['budget','alertBudget']]){
        if(s[key]===null)continue;
        const n=line(t(label));
        n.append(' ',el('bdi','',amount.format(s[key])));item.append(n);
      }
      if(s.renewal)item.append(line(t('renewDate'),s.renewal,true));
    }
    function render(m){
      const invoices=[...m.invoices].sort((a,b)=>b.issuedOn.localeCompare(a.issuedOn));
      first.replaceChildren(invoices.length?invoice(invoices[0]):el('p','',t('none')));
      older.box.hidden=invoices.length<2;
      older.rows.replaceChildren(...invoices.slice(1).map(invoice));
      const late=!m.lastRun||Date.parse(m.checkedAt)-Date.parse(m.lastRun)>70*60000;
      const title=el('strong','',t('mail'),'mail');
      const state=el('span','bw-badge',t(m.mail==='failed'?'mailError':m.mail));
      if(m.mail==='unavailable'||m.mail==='failed')state.classList.add('bw-warn');
      mail.replaceChildren(title,state);
      if(m.mail==='failed'&&m.mailReason==='domain')mail.append(el('span','bw-warn',t('domain')));
      if(m.lastSent)mail.append(line(t('lastSent'),m.lastSent));
      if(m.lastRun)mail.append(line(t('lastRun'),m.lastRun));
      if(late)mail.append(el('span','bw-warn',t('paused')));
      mail.append(el('small','',t('timing')));
      setPersonal(m.personal);
      const notices=m.alerts.filter((a,i,all)=>a.provider!=='personal'||personal&&i===all.findIndex(item=>item.provider==='personal'));
      alerts.box.hidden=!notices.length;
      alerts.rows.replaceChildren(...notices.map(a=>a.provider==='personal'?
        el('div','bw-row',t('personalReview')):row(a.provider,t(a.kind==='due'?'reminder':a.kind),a.createdAt)));
      alerts.caption.textContent=t('alerts')+' · '+new Intl.NumberFormat(lang).format(notices.length);
      sources.rows.replaceChildren();
      const incomplete=Object.keys(names).some(id=>!m.providers.some(p=>p.provider===id&&p.state==='current'&&p.observedAt));
      sources.caption.textContent=t('sources')+(incomplete?' · '+t('incomplete'):'');
      for(const id of Object.keys(names)){
        const p=m.providers.find(x=>x.provider===id);
        const readings=Array.isArray(m.statements)&&m.statements.length<=2?m.statements.filter(s=>s?.provider===id):[];
        const apiState=p?.state==='denied'&&readings.length?'API · ':'';
        const item=row(id,apiState+t(p?.state||'unavailable'),p?.observedAt,p?.source);
        if(p?.state==='denied'||p?.state==='stale')item.classList.add('bw-warn');
        if(id==='cloudflare'&&(m.turn||m.turnCheck)){
          const check=m.turnCheck;
          const measured=m.turn&&(!check||check.state==='ok');
          const stamp=measured?m.turn.observedAt:check?.checkedAt;
          const verified=instant(stamp);
          const age=Date.parse(m.checkedAt)-Date.parse(stamp);
          const old=!verified||age>3600000||age< -60000||
            new Date(stamp).toISOString().slice(0,7)!==new Date(m.checkedAt).toISOString().slice(0,7);
          if(measured){
            const value=new Intl.NumberFormat(lang,{style:'unit',unit:'byte'}).format(m.turn.bytes);
            item.append(line((old?t('stale')+' · ':'')+value+' · '+t('turn'),stamp));
          }else if(check?.state==='no_samples'&&verified){
            item.append(line((old?t('stale')+' · ':'')+t('emptyTurn'),stamp));
          }else{
            item.append(line('TURN · '+t(check?.state==='denied'?'denied':'unavailable'),verified?stamp:null));
          }
        }
        if(id==='cloudflare'&&m.realtime&&instant(m.realtime.checkedAt)){
          const rt=m.realtime;
          const age=Date.parse(m.checkedAt)-Date.parse(rt.checkedAt);
          const n=line('API · '+t('realtimeEstimate'),rt.checkedAt);
          n.classList.add('bw-realtime');
          if(age>4200000||age< -60000)n.append(' · ',el('strong','bw-warn',t('stale')));
          else if(rt.state==='current'&&date(rt.period)&&rt.period<=rt.checkedAt.slice(0,10)&&
              Number.isFinite(rt.amount)&&rt.amount>=0){
            const amount=new Intl.NumberFormat(lang,{style:'currency',currency:'USD',currencyDisplay:'code',maximumFractionDigits:20});
            n.append(' · ',el('bdi','',amount.format(rt.amount)));
          }else n.append(' · ',t(rt.state==='no_samples'?'noSpendData':
            ['denied','partial'].includes(rt.state)?rt.state:'unavailable'));
          item.append(n);
        }
        if(id==='resend'&&m.resend){
          const stamp=m.resend.observedAt,format=new Intl.NumberFormat(lang).format;
          item.append(line(Date.parse(m.checkedAt)-Date.parse(stamp)>3600000?t('stale'):'',stamp));
          for(const key of ['daily','monthly']){
            const q=m.resend[key],info=el('div','bw-quota');
            const amount=el('bdi','',format(q.used)+(q.limit===null?' · '+t('unknown'):' / '+format(q.limit)));
            amount.dir='ltr';
            info.append(el('span','',t(key)),amount);
            if(q.limit>0&&Date.parse(q.resets_at)>Date.parse(m.checkedAt)){
              const progress=el('progress');
              progress.max=q.limit;progress.value=Math.min(q.limit,q.used);
              progress.setAttribute('aria-label',t(key));
              info.append(progress);
            }
            info.append(line(t(Date.parse(q.resets_at)<=Date.parse(m.checkedAt)?'stale':'reset'),q.resets_at));item.append(info);
          }
        }
        if(readings.length===1)statement(item,readings[0],m.checkedAt);
        sources.rows.append(item);
      }
      body.hidden=false;
      status.textContent='';
    }
    let disposed=false,paused=false,visible=null,pending=false,generation=0,timer;
    const active=()=>!disposed&&!paused&&section.isConnected&&!document.hidden&&
      !section.closest('[hidden],[inert],[data-mc-folded]')&&navigator.onLine!==false;
    function reset(){
      setPersonal(null);
      for(const node of [first,older.rows,alerts.rows,sources.rows,mail])node.replaceChildren();
      body.hidden=true;
    }
    async function read(){
      if(!active()||pending)return;
      clearTimeout(timer);
      pending=true;refresh.disabled=true;section.setAttribute('aria-busy','true');
      if(body.hidden)status.textContent=t('checking');
      const ticket=generation,canSend=()=>ticket===generation&&active();
      try{
        const m=await request('billingWatch',{},canSend);
        if(!canSend())return;
        if(!valid(m))throw Error('INVALID_RESPONSE');
        render(m);
      }catch{
        if(canSend()){reset();status.textContent=t('error');}
      }finally{
        pending=false;refresh.disabled=!active();section.setAttribute('aria-busy','false');
        if(canSend())timer=setTimeout(read,300000);
        else if(active())void read();
      }
    }
    function sync(){
      if(!section.isConnected)return dispose();
      const next=active();
      if(visible===next)return;
      visible=next;generation++;clearTimeout(timer);
      refresh.disabled=pending||!visible;
      if(visible)void read();
      else{reset();status.textContent=navigator.onLine===false?t('error'):'';}
    }
    function hide(){paused=true;sync();}
    function show(){paused=false;sync();}
    const events=[[window,'offline',sync],[window,'online',sync],[window,'pagehide',hide],[window,'pageshow',show],[document,'visibilitychange',sync]];
    const observer=new MutationObserver(sync);
    // Admin remounts the entire settings panel after sign-out or a language change.
    for(const node of [panel,host,host.closest('#content')]){
      if(node)observer.observe(node,{attributes:true,attributeFilter:['inert','hidden','data-mc-folded'],childList:true});
    }
    for(const [node,name,fn] of events)node.addEventListener(name,fn);
    refresh.onclick=read;
    sync();
    function dispose(){
      disposed=true;generation++;clearTimeout(timer);observer.disconnect();
      for(const [node,name,fn] of events)node.removeEventListener(name,fn);
      reset();section.remove();jump.remove();
    }
    return {dispose};
  }
  window.WFBillingWatch=Object.freeze({mount});
})();
