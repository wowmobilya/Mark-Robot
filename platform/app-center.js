/* Founder workspace. No names, drafts or access decisions are saved to browser storage. */
(() => {
  'use strict';
  const catalog=window.WFPlatformCatalog;
  if(!Array.isArray(catalog))return;
  const locales=['ar','en','tr','fr','ru'];
  const roles=['owner','manager','sales','carpentry','assembly','warehouse','customer','custom'];
  const messages={
    apps:['التطبيقات','Applications','Uygulamalar','Applications','Приложения'],
    center:['تطبيقات الشركة','Company apps','Şirket uygulamaları','Applications de la société','Приложения компании'],
    company:['ملف الشركة','Company','Şirket','Société','Компания'],
    subscription:['الاشتراك','Subscription','Abonelik','Abonnement','Подписка'],
    devices:['الأجهزة','Devices','Cihazlar','Appareils','Устройства'],
    usage:['الاستهلاك','Usage','Kullanım','Utilisation','Расход'],
    restore:['معاينة هذه الصلاحيات','Preview these permissions','Bu izinleri önizle','Aperçu des droits','Просмотреть права'],
    target:['الشركة المحددة','Selected company','Seçilen şirket','Société sélectionnée','Выбранная компания'],
    protected:['للمؤسس فقط','Founder only','Yalnızca kurucu','Fondateur uniquement','Только основатель'],
    follow:['تحتاج متابعة','Needs attention','İlgilenilecekler','À suivre','Требуют внимания'],
    page:['في هذه الصفحة','On this page','Bu sayfada','Sur cette page','На этой странице'],
    none:['لا توجد حالات عاجلة بين الاشتراكات المفحوصة.','No urgent issues among checked subscriptions.','Kontrol edilen aboneliklerde acil durum yok.','Aucune urgence parmi les abonnements vérifiés.','У проверенных подписок нет срочных проблем.'],
    all:['الكل','All','Tümü','Tout','Все'],
    moreIssues:['بقية الحالات','More cases','Diğer durumlar','Autres cas','Остальные случаи'],
    fewerIssues:['عرض أقل','Show less','Daha az göster','Réduire','Свернуть'],
    active:['نشطة','Active','Etkin','Actives','Активные'],
    suspended:['موقوفة','Suspended','Askıda','Suspendues','Приостановлены'],
    expired:['اشتراك منتهٍ','Expired','Süresi doldu','Expirés','Истекли'],
    soon:['أقل من ٣ أيام','Under 3 days','3 günden az','Moins de 3 jours','Менее 3 дней'],
    missing:['بلا اشتراك','No subscription','Abonelik yok','Sans abonnement','Без подписки'],
    unknown:['تعذّر التحقق','Unverified','Doğrulanamadı','Non vérifié','Не проверено'],
    checking:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    companyOwner:['واو للإدارة مخصّص لمالك الشركة الموثّق. تفعيل التطبيق يحافظ على صلاحيات المحاسبة والمعرض والشات.','WOW Management is for the verified owner. Activation keeps the existing accounting, showroom and chat permissions.','WOW Yönetim doğrulanmış şirket sahibine özeldir. Etkinleştirme uygulama izinlerini değiştirmez.','WOW Gestion est réservé au propriétaire vérifié. Les droits des trois applications restent inchangés.','WOW Управление доступно только подтверждённому владельцу. Права трёх приложений сохраняются.'],
    open:['فتح','Open','Aç','Ouvrir','Открыть'],
    search:['بحث سريع','Quick search','Hızlı arama','Recherche rapide','Быстрый поиск'],
    find:['قسم أو شركة في هذه الصفحة','Section or company on this page','Bu sayfada bölüm veya şirket','Rubrique ou société sur cette page','Раздел или компания на странице'],
    results:['النتائج','Results','Sonuçlar','Résultats','Результаты'],
    before:['الحالة الحالية','Current','Şimdi','État actuel','Сейчас'],
    after:['بعد الحفظ','After saving','Kaydettikten sonra','Après enregistrement','После сохранения'],
    noMatch:['لا توجد نتائج','No matches','Sonuç yok','Aucun résultat','Совпадений нет'],
    status:['إتاحة التطبيق','App access','Uygulama erişimi','Accès à l’application','Доступ к приложению'],
    on:['مفعّل','Enabled','Etkin','Activé','Включено'],
    allRoles:['كل الأدوار','All roles','Tüm roller','Tous les rôles','Все роли'],
    off:['متوقف','Disabled','Kapalı','Désactivé','Выключено'],
    limit:['مقيّد','Restricted','Sınırlı','Restreint','Ограничено'],
    access:['الأدوار المسموح لها','Allowed roles','İzinli roller','Rôles autorisés','Разрешённые роли'],
    roleNote:['العدد بجانب الدور يبيّن حساباته النشطة. يظل كل حساب ضمن صلاحياته الأصلية.','Counts show active accounts per role. Existing permissions still apply.','Sayılar etkin hesapları gösterir. Mevcut izinler geçerlidir.','Les chiffres indiquent les comptes actifs. Les droits existants restent en vigueur.','Показаны активные аккаунты по ролям. Исходные права сохраняются.'],
    shared:['العملاء والمنتجات والفواتير مشتركة داخل الشركة حسب الصلاحيات. الإيقاف لا يحذف البيانات.','Customer, product and invoice records are shared within the company by permission. Disabling keeps the data.','Müşteri, ürün ve faturalar yetkiye göre şirket içinde paylaşılır. Kapatmak verileri silmez.','Clients, produits et factures sont partagés selon les droits dans la société. Les données sont conservées.','Клиенты, товары и счета общие в компании в рамках прав. Отключение сохраняет данные.'],
    owner:['المالك','Owner','Sahip','Propriétaire','Владелец'],
    manager:['المدير','Manager','Yönetici','Direction','Руководитель'],
    sales:['المبيعات','Sales','Satış','Ventes','Продажи'],
    carpentry:['النجارة','Carpentry','Marangozhane','Menuiserie','Столярный цех'],
    assembly:['التركيب','Assembly','Montaj','Montage','Сборка'],
    warehouse:['المستودع','Warehouse','Depo','Entrepôt','Склад'],
    customer:['العملاء','Customers','Müşteriler','Clients','Клиенты'],
    custom:['مخصص','Custom','Özel','Personnalisé','Особая роль'],
    mark:['الفواتير','Invoices','Faturalar','Factures','Счета'],
    chat:['غرف المحادثة النشطة','Active rooms','Etkin odalar','Salons actifs','Активные чаты'],
    showroom:['طلبات المعرض','Gallery orders','Mağaza siparişleri','Commandes','Заказы галереи'],
    accounting:['قيود اليومية','Journal entries','Yevmiye kayıtları','Écritures','Проводки'],
    markNote:['مدخل مارك الرئيسي والمساعد وإدارة الخادم.','Main Mark entry, assistant and server operations.','Mark ana girişi, asistan ve sunucu işlemleri.','Accès principal, assistant et serveur Mark.','Вход в Mark, помощник и сервер.'],
    chatNote:['المحادثات والمكالمات عبر جميع مداخل الشركة.','Messages and calls across company apps.','Tüm şirket uygulamalarında sohbet ve aramalar.','Discussions et appels dans les applications de la société.','Чаты и звонки во всех приложениях компании.'],
    showroomNote:['مدخل الصالة وخدمات المعرض والطلبات.','Showroom entry, gallery and order services.','Mağaza girişi, galeri ve sipariş hizmetleri.','Accès au magasin, galerie et commandes.','Вход в салон, галерея и заказы.'],
    accountingNote:['مدخل المحاسبة والدفتر السحابي والرواتب ومراحل العمل.','Accounting entry, cloud ledger, payroll and workflows.','Muhasebe girişi, bulut defteri, bordro ve iş akışları.','Comptabilité, journal cloud, paie et processus.','Вход в бухгалтерию, облачный журнал, зарплата и процессы.'],
    saved:['حُفظت الصلاحيات','Access saved','Erişim kaydedildi','Accès enregistré','Доступ сохранён'],
    reviewExpired:['انتهت مهلة الدقيقة. راجع التغييرات مجددًا.','The one-minute review expired. Review changes again.','Bir dakikalık onay süresi doldu. Değişiklikleri yeniden inceleyin.','Le délai d’une minute a expiré. Vérifiez à nouveau les changements.','Минута истекла. Проверьте изменения ещё раз.'],
    observed:['لم يصل تأكيد الحفظ. الإعداد المطلوب ظاهر الآن على الخادم.','No save receipt. The server now shows the requested setting.','Kayıt yanıtı alınamadı. İstenen ayar şu an sunucuda görünüyor.','Enregistrement non confirmé. Le serveur affiche maintenant le réglage demandé.','Сохранение не подтверждено. Сейчас на сервере видна нужная настройка.'],
    proforma:['تتطلب متابعة جاهزية الفواتير الأولية صلاحية واو شات والمحاسبة معًا، وموافقة المالك وصلاحيات الحساب.','Pro forma tracking requires both WOW CHAT and Accounting, owner approval and account permissions.','Proforma takibi için WOW SOHBET ve Muhasebe erişimi, sahip onayı ve hesap izinleri gerekir.','Le suivi des factures pro forma nécessite WOW TCHAT et Comptabilité, l’accord du propriétaire et les droits du compte.','Для отслеживания проформ требуются доступ к ВАУ ЧАТ и учёту, согласие владельца и права аккаунта.'],
    pending:['تغييرات غير محفوظة','Unsaved changes','Kaydedilmedi','Modifications en attente','Не сохранено'],
    save:['مراجعة التغييرات','Review changes','Değişiklikleri incele','Vérifier les modifications','Проверить изменения'],
    confirm:['تأكيد الحفظ','Confirm save','Kaydı onayla','Confirmer','Подтвердить'],
    cancel:['إلغاء','Cancel','İptal','Annuler','Отмена'],
    reset:['تراجع','Discard','Geri al','Annuler les changements','Отменить изменения'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    accessError:['تعذّرت قراءة صلاحيات التطبيقات من الخادم. التعديل غير متاح.','Could not verify app access with the server. Editing is unavailable.','Erişim doğrulanamadı. Düzenleme yapılamıyor.','Droits non vérifiés par le serveur. Modification indisponible.','Сервер не подтвердил права. Редактирование недоступно.'],
    conflict:['تغيّرت الصلاحيات على الخادم. راجع النسخة الحالية قبل الحفظ مجددًا.','Access changed on the server. Check the latest version before saving again.','Erişim değişti. Kaydetmeden önce son sürümü inceleyin.','Les droits ont changé. Vérifiez la dernière version avant de réessayer.','Права изменились. Проверьте текущую версию перед сохранением.'],
    uncertain:['تعذّر تأكيد الحفظ. حدّث للتحقق من النتيجة.','Save not confirmed. Refresh to check the result.','Kayıt doğrulanmadı. Sonucu kontrol etmek için yenileyin.','Enregistrement non confirmé. Actualisez pour vérifier.','Сохранение не подтверждено. Обновите данные.'],
    pick:['اختر دورًا واحدًا على الأقل أو أوقف التطبيق.','Select a role or disable the app.','Rol seçin veya uygulamayı kapatın.','Choisissez un rôle ou désactivez l’application.','Выберите роль или отключите приложение.'],
    history:['آخر التغييرات','Recent changes','Son değişiklikler','Modifications récentes','Последние изменения'],
    blocked:['أدوار محجوبة','Blocked roles','Engelli roller','Rôles bloqués','Заблокированные роли'],
    covered:['الحسابات النشطة ضمن الأدوار المسموحة','Active accounts in allowed roles','İzinli rollerdeki etkin hesaplar','Comptes actifs des rôles autorisés','Активные аккаунты с разрешёнными ролями'],
    added:['ستُتاح لهذه الأدوار','Newly allowed roles','Yeni izin verilen roller','Nouveaux rôles autorisés','Новые разрешённые роли'],
    removed:['سيتوقف وصول هذه الأدوار','Roles losing access','Erişimi kaldırılacak roller','Rôles qui perdront l’accès','Роли, теряющие доступ'],
    online:['تتطلب الحسابات المقيّدة اتصالًا للتحقق من الصلاحيات.','Restricted accounts need a connection to verify access.','Kısıtlı hesapların doğrulama için bağlantıya ihtiyacı var.','Une connexion est nécessaire pour vérifier les accès restreints.','Для проверки ограниченного доступа нужно подключение.'],
    paused:['الشركة موقوفة. تفعيل التطبيق لا يعيد تشغيل الشركة.','This company is suspended. App access cannot reactivate it.','Şirket askıda. Uygulama şirketi etkinleştirmez.','Société suspendue. L’application ne peut pas la réactiver.','Компания приостановлена. Включение приложения это не изменит.'],
    unlinked:['بانتظار ربط الخادم','Awaiting server registration','Sunucu kaydı bekleniyor','En attente du serveur','Ожидает подключения'],
    firstUse:['متوقف افتراضيًا. فعّل التطبيق واختر الأدوار لهذه الشركة فقط.','Off by default. Enable the app and select roles for this company only.','Varsayılan olarak kapalı. Uygulamayı açıp yalnız bu şirket için rol seçin.','Désactivée par défaut. Activez l’application et choisissez les rôles pour cette société uniquement.','По умолчанию отключено. Включите приложение и выберите роли только для этой компании.'],
    revision:['إصدار الصلاحيات','Policy revision','Yetki sürümü','Version des droits','Версия прав'],
    baseline:['الإعداد الافتراضي','Default policy','Varsayılan ayar','Droits par défaut','Настройки по умолчанию'],
    serverOnly:['تطبيق مسجّل على الخادم','Server-registered app','Sunucuya kayıtlı uygulama','Application enregistrée sur le serveur','Приложение зарегистрировано на сервере'],
    pendingLink:['لم يُرجع الخادم صلاحيات هذا التطبيق. حدّث بعد اكتمال الربط.','The server returned no policy for this app. Refresh after registration.','Sunucu bu uygulamanın izinlerini göndermedi. Kayıttan sonra yenileyin.','Le serveur n’a fourni aucun droit pour cette application. Actualisez après l’enregistrement.','Сервер не вернул настройки этого приложения. Обновите после регистрации.'],
    filters:['بحث وتصفية','Search and filter','Ara ve filtrele','Recherche et filtres','Поиск и фильтры'],
    appName:['اسم التطبيق','App name','Uygulama adı','Nom de l’application','Название приложения'],
    clear:['مسح التصفية','Clear filters','Filtreleri temizle','Effacer les filtres','Сбросить фильтры'],
    matrix:['جدول الصلاحيات','Access matrix','Erişim tablosu','Tableau des accès','Матрица доступа'],
    role:['الدور','Role','Rol','Rôle','Роль'],
    roleScope:['تطبيقات هذا الدور','Apps for this role','Bu rolün uygulamaları','Applications de ce rôle','Приложения для этой роли'],
    allowed:['مسموح','Allowed','İzinli','Autorisé','Разрешено'],
    denied:['محجوب','Blocked','Engelli','Bloqué','Заблокировано'],
    staff:['الحسابات النشطة','Active accounts','Etkin hesaplar','Comptes actifs','Активные аккаунты'],
    current:['الصلاحيات المحفوظة','Saved access','Kayıtlı izinler','Accès enregistrés','Сохранённые права'],
    compare:['مقارنة المسودات','Compare drafts','Taslakları karşılaştır','Comparer les brouillons','Сравнить черновики'],
    noDrafts:['لا توجد تعديلات معلّقة.','No pending edits.','Bekleyen değişiklik yok.','Aucune modification en attente.','Нет несохранённых изменений.'],
    draft:['المسودة','Draft','Taslak','Brouillon','Черновик'],
    jump:['فتح المسودة','Open draft','Taslağı aç','Ouvrir le brouillon','Открыть черновик'],
    draftTools:['أدوات الصلاحيات','Permission tools','İzin araçları','Outils de gestion des droits','Настройка прав'],
    draftOnly:['تعدّل هذه الأدوات مسودة التطبيق المحدد فقط. راجع التغييرات وأكّد الحفظ لتطبيقها.','These tools only edit this app’s draft. Review and confirm to save.','Bu araçlar yalnızca seçili uygulamanın taslağını değiştirir. Kaydetmek için kontrol edip onaylayın.','Ces outils modifient uniquement le brouillon de cette application. Vérifiez puis confirmez pour enregistrer.','Меняется только черновик выбранного приложения. Для сохранения проверьте и подтвердите изменения.'],
    source:['نسخ الأدوار المحفوظة من','Copy saved roles from','Kayıtlı rolleri şuradan kopyala','Copier les rôles enregistrés depuis','Источник сохранённых ролей'],
    copyHint:['تظهر التطبيقات المفعّلة دون تعديلات معلّقة.','Only enabled apps without pending edits appear.','Yalnızca bekleyen değişikliği olmayan etkin uygulamalar gösterilir.','Seules les applications actives sans modification en attente apparaissent.','Показаны только включённые приложения без несохранённых изменений.'],
    copy:['نسخ إلى المسودة','Copy to draft','Taslağa kopyala','Copier dans le brouillon','Копировать в черновик'],
    admins:['المالك والمدير فقط','Owner and manager only','Yalnızca sahip ve yönetici','Propriétaire et direction uniquement','Только владелец и руководитель'],
    undo:['تراجع عن التعديل','Undo edit','Geri al','Annuler la modification','Отменить правку'],
    redo:['إعادة التعديل','Redo edit','Yinele','Rétablir','Повторить правку'],
    changed:['حسابات نشطة تتغيّر إتاحتها حسب الدور','Active accounts whose role setting changes','Rol ayarı değişen etkin hesaplar','Comptes actifs concernés par le réglage','Активные аккаунты с изменением настроек роли']
  };
  function lexicon(lang){
    const i=locales.indexOf(lang);
    return {t:key=>Object.hasOwn(messages,key)?messages[key][i]||messages[key][1]:'',
      name:a=>a.names[i]||a.names[1],num:n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString(lang):'—'};
  }
  const roleIcons={owner:'key',manager:'shield',sales:'money',carpentry:'gear',assembly:'settings',warehouse:'folder',customer:'people',custom:'profile'};
  const stateIcons={on:'check',off:'stop',limit:'lock',unknown:'clock',unlinked:'info',suspended:'stop',allowed:'check',denied:'lock',expired:'warning',soon:'clock'};
  const el=(tag,cls,value,icon)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(value!=null)node.textContent=value;
    if(tag==='button')node.type='button';
    if(icon)window.WFAdminEmoji?.mark(node,icon);
    return node;
  };
  const glyph=(key,icon)=>{
    const n=el('span','ac-glyph');
    n.setAttribute('aria-hidden','true');
    n.innerHTML=window.WFMarkSectionIcons?.svg(key)||'';
    if(icon==='route')window.WFAdminEmoji?.route(n,key);
    else if(icon)window.WFAdminEmoji?.art(n,icon);
    return n;
  };
  function badge(app){
    if(!app.icon)return glyph('dashboard','apps');
    const img=el('img','ac-logo');img.alt='';img.src=app.icon;img.width=44;img.height=44;
    img.onerror=()=>img.replaceWith(glyph('dashboard','apps'));
    return img;
  }
  const link=(url,label,cls,icon)=>{const a=el('a',cls,label,icon);a.href=url;return a;};
  const motion=node=>window.WFNavigationMotion?.reveal?.(node);
  const byId=id=>catalog.find(a=>a.id===id);
  const entry=(company,app)=>'#company/'+company+'/apps'+(app?'/'+app:'');
  const validApp=id=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(id)&&id!=='platform';
  const localApps=catalog.filter(app=>validApp(app.id));
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  const validRoles=list=>Array.isArray(list)&&list.every(r=>roles.includes(r))&&new Set(list).size===list.length;
  const same=(a,b)=>a.enabled===b.enabled&&roles.every(r=>a.blockedRoles.includes(r)===b.blockedRoles.includes(r));
  const stateOf=row=>!row?'unlinked':!row.enabled?'off':row.blockedRoles.length?'limit':'on';
  const permitted=(item,role)=>item.enabled&&!item.blockedRoles.includes(role);
  const normalized=(value,lang)=>value.toLocaleLowerCase(lang).normalize('NFD').replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي');
  function validated(result,id){
    if(result?.workspaceId!==id||!['active','suspended'].includes(result.status)||!Number.isFinite(Date.parse(result.checkedAt))||
      !result.roles||typeof result.roles!=='object'||Array.isArray(result.roles)||Object.entries(result.roles).some(([r,v])=>!roles.includes(r)||!integer(v))||
      !integer(Object.values(result.roles).reduce((sum,n)=>sum+n,0))||
      !Array.isArray(result.apps)||new Set(result.apps.map(r=>r.appId)).size!==result.apps.length||
      result.apps.some(r=>!validApp(r.appId)||!integer(r.revision)||r.revision>999999999||!validRoles(r.blockedRoles)||
        r.enabled&&r.blockedRoles.length===roles.length||
        typeof r.enabled!=='boolean'||r.count!=null&&!integer(r.count)||!Array.isArray(r.history)||
        r.history.some(h=>!validRoles(h.blockedRoles)||typeof h.enabled!=='boolean'||!Number.isFinite(Date.parse(h.at)))))throw Error('INVALID_RESPONSE');
    return result;
  }
  function picker(rows,current,caption,onchange){
    const select=el('select','ac-select');select.setAttribute('aria-label',caption);
    for(const c of rows){const option=el('option','',c.name);option.value=c.id;select.append(option);}
    select.value=current;select.onchange=()=>onchange(select.value);return select;
  }

  // App tools are projections of the last validated company response. A disabled
  // company always wins over the app setting. Account permissions still apply.
  function permissionTools({lang,managed,itemFor,draftFor,jump,tiles,editor}){
    const {t,name,num}=lexicon(lang);
    const root=el('div','ac-tools'),bar=el('div','ac-tool-bar'),switches=new Map();
    let data=null;
    function panel(key,icon){
      const panel=el('div','ac-tool-panel'),button=el('button','ac-secondary',t(key),icon);
      panel.id='ac-tool-'+key;panel.hidden=true;
      button.dataset.tool=key;button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','false');
      button.onclick=()=>{
        const open=panel.hidden;
        for(const [control,body] of switches){
          body.hidden=control!==button||!open;control.setAttribute('aria-expanded',String(!body.hidden));
        }
        if(open){
          if(key==='compare')drawDrafts();
          if(key==='matrix')drawMatrix();
          motion(panel);
          if(key==='filters')input.focus({preventScroll:true});
        }
      };
      panel.onkeydown=e=>{
        if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing){
          e.stopPropagation();button.click();button.focus();
        }
      };
      bar.append(button);root.append(panel);switches.set(button,panel);
      return {panel,button};
    }
    root.append(bar);root.hidden=true;
    const filters=panel('filters','filter'),matrix=panel('matrix','shield'),compare=panel('compare','compare');
    const input=el('input','ac-query'),clear=el('button','ac-secondary',t('clear'),'reset');
    const savedStates=['all','on','limit','off','unlinked'];
    const stateName=key=>t(key==='on'?'allRoles':key);
    const status=picker([...savedStates,'pending'].map(id=>({id,name:stateName(id)})),'all',t('status'),filter);
    const summary=el('div','ac-access-summary'),paused=el('p','ac-access-paused',t('paused'),'stop');
    summary.setAttribute('role','group');summary.setAttribute('aria-label',t('current'));
    const counters=new Map();
    for(const key of savedStates){
      const button=el('button','ac-access-filter'),value=el('strong');
      button.dataset.state=key;
      button.append(el('span','',stateName(key),key==='all'?'apps':stateIcons[key]),value);
      button.onclick=()=>{
        // The count always covers the whole selected company, even after a text search.
        status.value=key===status.value&&!input.value?'all':key;input.value='';filter();
        motion(tiles);
      };
      summary.append(button);counters.set(key,{button,value});
    }
    const title=el('div','ac-access-title');
    title.append(el('span','',t('current')),paused);root.prepend(title,summary);
    function updateCounts(){
      paused.hidden=data.status!=='suspended';
      const counts={all:managed.length,on:0,limit:0,off:0,unlinked:0};
      for(const app of managed)counts[stateOf(itemFor(app.id))]++;
      for(const [key,{button,value}] of counters){
        value.textContent=num(counts[key]);
        button.disabled=!counts[key];
        button.hidden=key==='unlinked'&&!counts[key];
      }
    }
    const count=el('span','ac-filter-count'),empty=el('p','ac-no-match',t('noMatch'));
    empty.hidden=true;count.setAttribute('role','status');
    input.type='search';input.autocomplete='off';input.placeholder=t('appName');input.setAttribute('aria-label',t('appName'));
    input.oninput=filter;clear.onclick=()=>{clearFilters();input.focus();};
    filters.panel.append(input,status,clear,count);root.append(empty);
    function clearFilters(){input.value='';status.value='all';filter();}
    function filter(){
      const terms=normalized(input.value,lang).trim().split(/\s+/),key=status.value;
      let shown=0;
      [...tiles.children].forEach((tile,i)=>{
        const app=managed[i],text=normalized([app.id,...app.names].join(' '),lang);
        const matches=key==='all'||(key==='pending'?!!draftFor(app.id):stateOf(itemFor(app.id))===key);
        tile.hidden=!matches||terms.some(term=>!text.includes(term));
        if(!tile.hidden)shown++;
      });
      empty.hidden=shown>0;
      tiles.classList.toggle('ac-single-result',shown===1);
      // A filter must never leave a different, hidden app open for editing.
      editor.hidden=!tiles.querySelector('[aria-pressed=true]:not([hidden])');
      const stats=num(shown)+' / '+num(managed.length);
      count.textContent=stats;
      for(const [state,{button}] of counters)button.setAttribute('aria-pressed',String(key===state&&!input.value));
      filters.button.textContent=t('filters');
      if(key!=='all'||input.value){
        const ratio=el('bdi','',stats);ratio.dir='ltr';filters.button.append(ratio);
      }
    }
    function effective(item,role){
      if(!item)return 'unlinked';
      if(data.status==='suspended')return 'suspended';
      if(!item.enabled)return 'off';
      return permitted(item,role)?'allowed':'denied';
    }
    const roleSelect=picker(roles.map(id=>({id,name:t(id)})),roles[0],t('roleScope'),coverage);
    roleSelect.classList.add('ac-role-select');
    const coverageList=el('ul','ac-coverage'),stats=el('p','ac-role-stats',null,'chart');
    stats.setAttribute('role','status');
    const intro=el('label','ac-role-label');intro.append(el('span','',t('roleScope'),'people'),roleSelect);
    const wrap=el('div','ac-matrix-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',t('matrix'));
    const scopeNote=el('p','ac-note');
    matrix.panel.append(intro,stats,coverageList,wrap,scopeNote);
    function coverage(){
      const role=roleSelect.value;
      let allowed=0,linked=0;
      coverageList.replaceChildren();
      for(const app of managed){
        const state=effective(itemFor(app.id),role),line=el('li'),label=el('span','ac-status',t(state),stateIcons[state]);
        if(state==='allowed')allowed++;
        if(state!=='unlinked')linked++;
        label.dataset.tone=state==='allowed'?'on':state==='unlinked'?'warn':'off';
        const open=el('button','ac-coverage-open'),arrow=el('span','ac-arrow','›');
        arrow.setAttribute('aria-hidden','true');
        open.dataset.forApp=app.id;
        open.setAttribute('aria-label',[t('open'),name(app),t(role),t(state)].join(' · '));
        open.append(el('bdi','',name(app)),label,arrow);
        open.onclick=()=>{clearFilters();matrix.button.click();jump(app);};
        line.dataset.access=state;line.append(open);coverageList.append(line);
      }
      // The API groups only active accounts; a missing group has zero active accounts.
      const n=data.roles[role]||0;
      const ratio=el('bdi','',linked?num(allowed)+' / '+num(linked):t('unlinked'));
      ratio.dir=linked?'ltr':'auto';
      stats.replaceChildren(t('staff')+' · '+num(n)+'   ·   '+t('allowed')+' · ',ratio);
      for(const tr of wrap.querySelectorAll('tbody tr'))tr.classList.toggle('ac-current-role',tr.dataset.scope===role);
    }
    function drawMatrix(){
      const table=el('table','ac-matrix'),header=table.createTHead().insertRow();
      table.createCaption().textContent=t('current');
      for(const title of [t('role'),...managed.map(name)]){
        const cell=el('th','',title);cell.scope='col';header.append(cell);
      }
      const body=table.createTBody();
      for(const role of roles){
        const line=body.insertRow(),title=el('th','',t(role),roleIcons[role]);
        title.scope='row';line.dataset.scope=role;line.append(title);
        title.append(el('small','',num(data.roles[role]||0)));
        for(const app of managed){
          const state=effective(itemFor(app.id),role),cell=line.insertCell();
          cell.dataset.access=state;
          if(state==='allowed'||state==='denied'){
            const icon=el('span','ac-status',state==='allowed'?'✓':'×');
            icon.dataset.tone=state==='allowed'?'on':'off';
            icon.setAttribute('role','img');icon.setAttribute('aria-label',t(state));icon.title=t(state);
            cell.append(icon);
          }else cell.textContent=t(state);
        }
      }
      wrap.replaceChildren(table);
      scopeNote.textContent=(data.status==='suspended'?t('paused')+' ':'')+t('roleNote');
      coverage();
    }
    function drawDrafts(){
      const pending=managed.filter(app=>draftFor(app.id));
      compare.button.textContent=t('compare')+' · '+num(pending.length);
      compare.panel.replaceChildren();
      if(compare.panel.hidden)return;
      if(!pending.length)compare.panel.append(el('p','ac-note',t('noDrafts')));
      for(const app of pending){
        const group=el('div','ac-comparison'),item=itemFor(app.id),draft=draftFor(app.id);
        const open=el('button','ac-secondary ac-jump',t('jump'),'eye');
        open.dataset.forApp=app.id;open.setAttribute('aria-label',t('jump')+' · '+name(app));
        open.onclick=()=>{clearFilters();compare.button.click();jump(app);};
        group.append(el('bdi','',name(app)),open);
        for(const [key,value] of [['current',item],['draft',draft]]){
          const line=el('p','ac-diff-'+key);
          line.append(el('strong','',t(key),key==='current'?'server':'edit'),' · '+t(stateOf(value)));
          if(value?.blockedRoles.length)line.append(el('small','',t('blocked')+' · '+value.blockedRoles.map(t).join(lang==='ar'?'، ':', ')));
          group.append(line);
        }
        if(!item||draft.revision!==item.revision)group.append(el('p','ac-dirty',t(item?'conflict':'unlinked')));
        else if(draft.enabled&&draft.blockedRoles.length===roles.length)group.append(el('p','ac-dirty',t('pick')));
        compare.panel.append(group);
      }
    }
    function sync(snapshot){
      const changed=data!==snapshot;data=snapshot;root.hidden=!data;
      if(!data){
        editor.hidden=false;wrap.replaceChildren();coverageList.replaceChildren();compare.panel.replaceChildren();stats.textContent='';
        for(const {value} of counters.values())value.textContent='';
        return;
      }
      if(changed)updateCounts();
      if(changed&&!matrix.panel.hidden)drawMatrix();
      drawDrafts();filter();
    }
    return {root,sync,clearFilters};
  }

  function mountHome({home,companies,rows,links,nav,lang,companyRows,titles}){
    const {t,name,num}=lexicon(lang);
    const summary=el('section','ac-summary'),meters=el('div','ac-meters'),main=el('div','ac-launch'),follow=el('div','ac-follow');
    const filterCompanies=key=>{
      const filter=companies.querySelector('.platform-overview-status select'),search=companies.querySelector('.platform-overview-search input');
      if(filter&&search){search.value='';filter.value=key;filter.dispatchEvent(new Event('change'));}
    };
    const cells=new Map();
    for(const [key,icon] of [['active','companies'],['suspended','settings'],['expired','plans'],['soon','daily-tasks']]){
      const box=el('button','ac-meter'),count=el('strong'),track=el('span','ac-track'),bar=el('i');
      box.dataset.tone=key;box.dataset.markMotion='card';
      box.append(glyph(icon),el('span','',t(key)),count,track);track.append(bar);
      box.onclick=()=>{filterCompanies(key);location.hash='companies';};
      cells.set(key,{count,bar,box});meters.append(box);
    }
    const head=el('div','ac-head'),grid=el('div','ac-launch-grid'),targets=[];
    head.append(el('h3','',t('center')));
    const shortcuts=el('nav','ac-company-links');
    const paths=['company','subscription','devices','usage'];
    const icons={company:'companies',subscription:'plan',devices:'screen',usage:'chart'};
    for(const key of paths)shortcuts.append(link('#companies',t(key),'ac-shortcut',icons[key]));
    function point(wid){
      const company=rows.find(c=>c.id===wid);
      if(!company)return;
      for(const [a,id] of targets){
        a.href=entry(wid,id);
        a.setAttribute('aria-label',company.name+' · '+name(byId(id)));
      }
      shortcuts.setAttribute('aria-label',company.name);
      paths.forEach((key,i)=>shortcuts.children[i].href='#company/'+wid+(i?'/'+key:''));
    }
    if(rows.length)head.append(picker(rows,rows[0].id,t('target'),point));
    for(const app of localApps){
      const a=link('#companies','','ac-app');a.append(badge(app),el('bdi','',name(app)));
      if(rows.length)targets.push([a,app.id]);
      grid.append(a);
    }
    if(rows.length)point(rows[0].id);
    const admin=byId('platform');
    main.append(head,grid);
    if(rows.length)main.append(shortcuts);
    if(admin){const a=link('#settings','','ac-founder');a.append(badge(admin),el('span','',name(admin)),el('small','',t('protected')));main.append(a);}
    const queue=el('div','ac-queue'),more=link('#companies',t('all'),'ac-more','companies'),title=el('div','ac-head');
    const expand=el('button','ac-expand',null,'list');
    expand.hidden=true;queue.id='admin-attention-queue';
    expand.setAttribute('aria-controls',queue.id);
    title.append(el('h3','',t('follow')),el('small','',t('page')),more);follow.append(title,queue,expand);
    let expanded=false;
    function showIssues(){
      const issues=[...queue.querySelectorAll('.ac-issue')];
      if(issues.length<=3)expanded=false;
      issues.forEach((item,i)=>{item.hidden=!expanded&&i>=3;});
      expand.hidden=issues.length<=3;
      expand.textContent=expanded?t('fewerIssues'):t('moreIssues')+' · '+num(Math.max(0,issues.length-3));
      expand.setAttribute('aria-expanded',String(expanded));
    }
    expand.onclick=()=>{
      expanded=!expanded;showIssues();
      const target=queue.querySelectorAll('.ac-issue')[expanded?3:0];
      target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',behavior:'instant'});
    };
    summary.append(meters,main,follow);
    function clearHomeFilter(event){
      if(event.target.closest('a[href="#companies"]')&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey)filterCompanies('all');
    }
    home.addEventListener('click',clearHomeFilter);
    summary.setAttribute('aria-label',t('page'));if(rows.length||window.WFAdminSmartHome)home.prepend(summary);
    const priority=['expired','soon','suspended','missing','unknown'];
    let last='';
    function update(){
      const data=rows.map(c=>{
        const clock=companyRows.get(c.id)?.row.querySelector('.wf-subscription-clock'),sub=clock?.dataset.state||'checking';
        const reason=priority.find(k=>sub===k||c.status===k||k==='unknown'&&sub==='unavailable');
        return {c,sub,reason,deadline:Date.parse(clock?.querySelector('time')?.dateTime)||0};
      });
      const known=data.filter(x=>!['checking','unavailable'].includes(x.sub)).length;
      for(const [key,{count,bar,box}] of cells){
        const access=['active','suspended'].includes(key),denom=access?rows.length:known;
        const value=data.filter(x=>(access?x.c.status:x.sub)===key).length;
        count.textContent=denom?num(value):'—';
        box.setAttribute('aria-label',[t(key),count.textContent,t('page'),num(denom)].join(' · '));
        bar.style.transform='scaleX('+(denom?value/denom:0)+')';
        box.style.setProperty('--mc-share',(denom?Math.min(value/denom,1):0)*100+'%');
      }
      const items=data.filter(x=>x.reason).sort((a,b)=>priority.indexOf(a.reason)-priority.indexOf(b.reason)||a.deadline-b.deadline);
      const stamp=JSON.stringify([known,items.map(x=>[x.c.id,x.reason])]);
      if(stamp===last)return;last=stamp;
      more.textContent=t('all')+' · '+num(rows.length);
      const list=items.map(({c,reason})=>{
        const a=link('#company/'+c.id+(reason==='suspended'?'/management':'/subscription'),'','ac-issue');
        a.dataset.tone=reason;
        a.append(el('bdi','',c.name),el('small','',t(reason),stateIcons[reason]),el('span','ac-arrow','›'));return a;
      });
      if(!items.length)list.push(el('p','',known===rows.length?t('none'):t('checking')));
      if(known!==rows.length)list.push(el('small','',t('unknown')+' · '+num(rows.length-known)));
      queue.replaceChildren(...list);showIssues();
    }
    const observer=new MutationObserver(update);
    for(const {row} of companyRows.values()){
      const clock=row.querySelector('.wf-subscription-clock');
      if(clock)observer.observe(clock,{attributes:true,attributeFilter:['data-state']});
    }
    update();
    const search=el('button','ac-search',t('search')),dialog=el('dialog','ac-dialog ac-finder'),query=el('input'),results=el('div','ac-results');
    const resultTotal=el('output','ac-result-total'),searchTitle=el('h3','',t('search'),'search');
    resultTotal.setAttribute('aria-live','polite');searchTitle.append(resultTotal);
    query.setAttribute('enterkeyhint','go');search.setAttribute('aria-haspopup','dialog');
    search.prepend(glyph('global-search','search'));search.append(el('kbd','','Ctrl K'));search.setAttribute('aria-keyshortcuts','Control+k Meta+k');
    const close=el('button','ac-secondary',t('cancel'),'close');
    const top=el('div','ac-head');top.append(searchTitle,close);close.onclick=()=>dialog.close();
    query.type='search';query.autocomplete='off';query.placeholder=t('find');query.setAttribute('aria-label',t('find'));
    dialog.setAttribute('aria-label',t('search'));dialog.append(top,query,results);nav.append(search,dialog);
    const destinations=Object.entries(links).map(([key,a])=>['#'+key,a.querySelector('.platform-nav-label')?.textContent||a.textContent,key]);
    for(const id of ['manufacturing','server-guide'])if(titles[id])destinations.push(['#'+id,titles[id],id]);
    for(const c of rows){
      destinations.push(['#company/'+c.id,c.name,'companies'],[entry(c.id),c.name+' · '+t('apps'),'companies']);
      for(const app of localApps)destinations.push([entry(c.id,app.id),c.name+' · '+name(app),'companies',app]);
    }
    const normalize=s=>normalized(s,lang);
    function match(){
      const terms=normalize(query.value).trim().split(/\s+/);
      results.replaceChildren();
      for(const [url,label,key,app] of destinations){
        if(app&&!terms[0])continue;
        const searchable=normalize(app?[label,...app.names,app.id].join(' '):label);
        if(!terms.every(word=>searchable.includes(word)))continue;
        const a=link(url,'','ac-result');a.append(app?badge(app):glyph(key,'route'),el('bdi','',label));a.onclick=()=>dialog.close();results.append(a);
      }
      const count=results.children.length;
      resultTotal.textContent=count.toLocaleString(lang);
      resultTotal.setAttribute('aria-label',t('results')+' · '+resultTotal.textContent);
      if(!count)results.append(el('p','ac-empty',t('noMatch'),'search'));
      results.scrollTop=0;
    }
    query.oninput=match;
    dialog.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'&&e.target===query){e.preventDefault();results.querySelector('a')?.click();}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();const entries=[query,...results.querySelectorAll('a')];
        entries[(entries.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+entries.length)%entries.length].focus();
      }
    };
    search.onclick=()=>{query.value='';match();dialog.showModal();query.focus();motion(dialog);};
    const shortcut=e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!e.repeat&&!e.defaultPrevented&&search.isConnected&&
         !search.closest('[inert],[hidden]')&&!document.querySelector('dialog[open]')){
        e.preventDefault();search.click();
      }
    };
    document.addEventListener('keydown',shortcut);
    return ()=>{observer.disconnect();home.removeEventListener('click',clearHomeFilter);document.removeEventListener('keydown',shortcut);if(dialog.open)dialog.close();};
  }

  // Drafts stay within one authenticated directory generation, indexed by tenant and application.
  function mount({host,company,rows,request,lang,initial,drafts,onSelect}){
    const {t,name,num}=lexicon(lang),id=company.id;
    const screen=el('section','ac-workspace'),head=el('div','ac-head'),tiles=el('div','ac-tiles'),editor=el('div','ac-editor');
    const info=el('p','ac-info',t('shared'),'info'),feedback=el('p','ac-notice'),refresh=el('button','ac-secondary',t('refresh'),'refresh');
    const time=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short'});
    const draftKey=key=>id+'/'+key;
    // A newer server can list apps before this build has their translated names.
    // Never share a tenant's live registry, revisions or decisions with another mount.
    const managed=[...localApps],registry=new Map(managed.map(app=>[app.id,app]));
    function register(key){
      if(!registry.has(key)){
        const app={id:key,names:locales.map(()=>key),remote:true};
        registry.set(key,app);managed.push(app);
      }
      return registry.get(key);
    }
    let alive=true,selected=validApp(initial)?register(initial):managed[0],data=null,busy=false,review=null;
    let route=entry(id,initial||'');
    const current=()=>alive&&screen.isConnected&&location.hash.toLowerCase()===route;
    const row=key=>data?.apps.find(r=>r.appId===key);
    const trail=new Map(),draftFor=key=>drafts.get(draftKey(key));
    const tools=permissionTools({lang,managed,itemFor:row,draftFor,tiles,editor,jump:app=>activate(app,true)});
    const companies=rows.some(c=>c.id===id)?rows:[company,...rows];
    screen.dataset.workspace=id;
    const select=picker(companies,id,t('target'),value=>{
      if(value!==id&&current()&&!review?.open&&companies.some(c=>c.id===value)){
        lock(true);tools.root.hidden=true;tiles.replaceChildren();editor.replaceChildren();notice(t('checking'));
        location.hash=entry(value,selected.id);
      }else select.value=id;
    });
    head.append(el('h3','',t('center'),'apps'),select,refresh);
    feedback.setAttribute('role','status');
    const members=el('div','ac-members');
    screen.append(head,feedback,members,tools.root,tiles,editor,info);host.replaceChildren(screen);
    const people=window.WFMemberApps?.mount({host:members,workspaceId:id,request,language:lang,current});
    function notice(message,tone=''){
      feedback.dataset.tone=tone;feedback.textContent=message;
      window.WFAdminEmoji?.mark(feedback,tone==='warn'?'warning':tone==='ok'?'check':'clock');
    }
    function lock(flag,writing=false){
      busy=flag;select.disabled=writing;refresh.disabled=flag;tools.root.inert=tiles.inert=editor.inert=flag;screen.setAttribute('aria-busy',String(flag));
    }
    function activate(app,jump=false){
      if(!current()||busy||review?.open)return;
      if(selected!==app){
        selected=app;route=entry(id,app.id);history.replaceState(history.state,'',route);onSelect?.(app.id);paint();
      }
      const target=jump?editor:tiles.querySelector('[aria-pressed=true]');
      if(jump)editor.tabIndex=-1;
      target?.focus({preventScroll:!jump});
      if(jump)editor.scrollIntoView({block:'start',behavior:'instant'});
      motion(editor);
    }
    function paintTiles(){
      tiles.replaceChildren();
      for(const app of managed){
        const item=row(app.id),button=el('button','ac-app'),copy=el('span','ac-app-copy');
        const count=el('small'),key=data?stateOf(item):'unknown';
        button.dataset.app=app.id;button.dataset.tone=key;
        button.setAttribute('aria-pressed',String(app===selected));
        const prefix=data&&drafts.has(draftKey(app.id))?t('current')+' · ':'';
        copy.append(el('bdi','',name(app)),el('span','ac-status',prefix+t(key),stateIcons[key]));
        if(item&&integer(item.count)&&t(app.id+'Note')){count.textContent=num(item.count)+' · '+t(app.id);copy.append(count);}
        else if(item&&app.remote)copy.append(el('small','',t('serverOnly')));
        if(drafts.has(draftKey(app.id)))copy.append(el('small','ac-dirty',t('pending'),'edit'));
        button.append(badge(app),copy);
        button.onclick=()=>activate(app);
        tiles.append(button);
      }
    }
    function paint(){
      paintTiles();editor.replaceChildren();
      const app=selected,source=row(app.id),key=draftKey(app.id);
      editor.setAttribute('role','region');editor.setAttribute('aria-label',name(app));
      if(!source){
        tools.sync(data);
        editor.append(el('h3','',name(app),'apps'),el('p','',data?t('pendingLink'):t('accessError'),'warning'));
        if(data&&drafts.has(key)){
          const discard=el('button','ac-secondary',t('reset'),'reset');
          discard.onclick=()=>{drafts.delete(key);trail.delete(key);paint();activate(app,true);};
          editor.append(discard);
        }
        return;
      }
      const stored=drafts.get(key),stale=!!stored&&stored.revision!==source.revision;
      const ownerOnly=app.id==='management';
      const firstUse=!source.enabled&&source.revision===0&&!source.blockedRoles.length;
      const draft=stored||{enabled:source.enabled,blockedRoles:[...source.blockedRoles],revision:source.revision};
      const top=el('div','ac-head'),title=el('h3','',name(app)),toggle=el('button','ac-toggle');
      toggle.setAttribute('role','switch');toggle.setAttribute('aria-label',t('status')+' · '+name(app));
      top.append(badge(app),title,toggle);editor.append(top);
      const scope=el('div','ac-policy');
      scope.append(el('bdi','',company.name,'companies'),el('bdi','',app.id),
        el('span','',source.revision?t('revision')+' '+num(source.revision):t('baseline'),'shield'));
      editor.append(scope);
      if(data.status==='suspended')editor.append(el('p','ac-dirty',t('paused'),'stop'));
      const activation=el('p','ac-note ac-first-use',t('firstUse'),'key');
      if(firstUse)editor.append(activation);
      if(t(app.id+'Note'))editor.append(el('p','ac-note',t(app.id+'Note')));
      const field=el('fieldset','ac-roles'),picks=el('div','ac-options'),note=el('p','ac-note',t('roleNote'));
      if(ownerOnly)note.textContent=t('companyOwner');
      field.append(el('legend','',t('access'),'key'),picks,note);
      const indicator=el('p','ac-pending'),buttons=el('div','ac-buttons'),reviewBtn=el('button','ac-primary',t('save'),'eye'),reset=el('button','ac-secondary',t('reset'),'reset');
      // Keep bounded edit history private to this company view and this app revision.
      const stack=trail.get(key)||{undo:[],redo:[],revision:source.revision};
      trail.set(key,stack);
      const snapshot=x=>({enabled:x.enabled,blockedRoles:[...x.blockedRoles]});
      const undo=el('button','ac-secondary ac-undo',t('undo'),'undo'),redo=el('button','ac-secondary ac-redo',t('redo'),'redo');
      const extras=el('details','ac-draft-tools'),controls=el('div','ac-tool-actions');
      const adminOnly=el('button','ac-secondary ac-admins',t('admins'),'shield');
      const copy=el('button','ac-secondary ac-copy',t('copy'),'copy');
      const sources=managed.filter(a=>a!==app&&row(a.id)?.enabled&&!draftFor(a.id));
      const from=picker([{id:'',name:t('source')},...sources.map(a=>({id:a.id,name:name(a)}))],'',t('source'),copyState);
      function copyState(){
        const candidate=row(from.value);
        copy.disabled=stale||!draft.enabled||!sources.some(a=>a.id===from.value)||!candidate||same(candidate,draft);
      }
      const label=el('label','ac-copy-source',t('source'));
      label.append(from,el('small','ac-note',t('copyHint')));
      controls.append(undo,redo);
      if(!ownerOnly)controls.append(adminOnly,label,copy);
      extras.append(el('summary','',t('draftTools'),'edit'),el('p','ac-note',t('draftOnly')),controls);
      extras.ontoggle=()=>{if(extras.open)motion(controls);};
      const matches=()=>current()&&toggle.isConnected&&select.value===id&&selected===app&&row(app.id)===source;
      const editable=()=>matches()&&!busy&&!stale&&!review?.open;
      function change(next){
        if(ownerOnly&&next)next={enabled:next.enabled,blockedRoles:next.enabled?roles.filter(role=>role!=='owner'):[]};
        if(!editable()||!next||same(draft,next))return;
        if(stack.undo.length>=32)stack.undo.shift();
        stack.undo.push(snapshot(draft));stack.redo.length=0;
        Object.assign(draft,snapshot(next));update();
      }
      function step(from,to){
        if(!editable()||!from.length)return;
        to.push(snapshot(draft));Object.assign(draft,from.pop());update();
      }
      undo.onclick=()=>step(stack.undo,stack.redo);
      redo.onclick=()=>step(stack.redo,stack.undo);
      const admins={enabled:true,blockedRoles:roles.filter(r=>r!=='owner'&&r!=='manager')};
      adminOnly.onclick=()=>{if(!adminOnly.disabled)change(admins);};
      copy.onclick=()=>{copyState();if(!copy.disabled)change(row(from.value));};
      const summary=el('div','ac-reach'),eligible=el('bdi'),track=el('span','ac-track'),bar=el('i');
      const sum=rs=>rs.reduce((n,r)=>n+(data.roles[r]||0),0);
      const total=sum(roles);
      track.setAttribute('aria-hidden','true');track.append(bar);
      const summaryTitle=el('span','','','people');
      summary.append(summaryTitle,eligible,track);editor.append(summary);
      const affected=()=>roles.reduce((sum,r)=>sum+(permitted(draft,r)!==permitted(source,r)?data.roles[r]||0:0),0);
      const historyPanel=el('details','ac-history');
      function update(){
        const dirty=!same(source,draft),invalid=draft.enabled&&draft.blockedRoles.length===roles.length;
        const paused=data.status==='suspended';
        const covered=paused?0:sum(roles.filter(r=>permitted(draft,r)));
        activation.hidden=ownerOnly||draft.enabled;
        summaryTitle.textContent=(dirty?t('draft')+' · ':'')+t('covered');
        eligible.dir='ltr';eligible.textContent=num(covered)+' / '+num(total);
        summary.dataset.tone=paused?'off':stateOf(draft);
        bar.style.transform='scaleX('+(total?covered/total:0)+')';
        if(dirty)drafts.set(key,draft);else drafts.delete(key);
        field.disabled=ownerOnly||stale||!draft.enabled;toggle.disabled=stale;toggle.textContent=t(draft.enabled?'on':'off');toggle.setAttribute('aria-checked',String(draft.enabled));
        for(const input of picks.querySelectorAll('input')){
          const allowed=!draft.blockedRoles.includes(input.dataset.role);
          input.checked=allowed&&(!firstUse||draft.enabled);
          const status=paused?'suspended':!draft.enabled?'off':allowed?'allowed':'denied';
          const flag=input.parentElement.querySelector('.ac-role-state');
          flag.textContent=t(status);flag.dataset.access=status;
        }
        undo.disabled=stale||!stack.undo.length;redo.disabled=stale||!stack.redo.length;
        from.disabled=stale||!draft.enabled||!sources.length;
        adminOnly.disabled=stale||!draft.enabled||same(admins,draft);copyState();
        reviewBtn.disabled=!dirty||invalid||stale;reset.disabled=!dirty&&!stale;
        for(const preview of historyPanel.querySelectorAll('button'))preview.disabled=dirty||stale;
        indicator.textContent=stale?t('conflict'):invalid?t('pick'):dirty?t('pending')+' · '+t('changed')+' '+num(affected()):'';
        if(indicator.textContent)window.WFAdminEmoji?.mark(indicator,stale||invalid?'warning':'edit');
        const tile=tiles.querySelector('[aria-pressed=true] .ac-app-copy');
        if(tile)tile.querySelector('.ac-status').textContent=(dirty?t('current')+' · ':'')+t(stateOf(source));
        if(!dirty)tile?.querySelector('.ac-dirty')?.remove();
        else if(!tile?.querySelector('.ac-dirty'))tile?.append(el('small','ac-dirty',t('pending'),'edit'));
        tools.sync(data);
      }
      for(const role of roles){
        if(ownerOnly&&role!=='owner')continue;
        const box=el('label'),input=el('input');input.type='checkbox';input.checked=!draft.blockedRoles.includes(role);input.dataset.role=role;
        input.onchange=()=>{
          change({...draft,blockedRoles:roles.filter(r=>r===role?!input.checked:draft.blockedRoles.includes(r))});
        };
        box.append(input,el('span','',t(role),roleIcons[role]),el('small','',num(data.roles[role]||0)),el('em','ac-role-state'));picks.append(box);
      }
      // Require an explicit role choice on first activation. Preserve existing
      // restrictions when reactivating a previously configured policy.
      toggle.onclick=()=>change({enabled:!draft.enabled,blockedRoles:firstUse?(draft.enabled?[]:roles):draft.blockedRoles});
      reset.onclick=()=>{trail.delete(key);drafts.delete(key);paint();editor.querySelector('.ac-toggle')?.focus({preventScroll:true});};
      buttons.append(reviewBtn,reset);indicator.setAttribute('role','status');editor.append(field,extras,indicator,buttons);
      historyPanel.append(el('summary','',t('history')+' · '+num(source.history.length),'history'));
      for(const h of source.history){
        const line=el('p','',time.format(new Date(h.at))+' · '+t(stateOf(h)));
        if(h.blockedRoles.length)line.append(el('small','',t('blocked')+' · '+h.blockedRoles.map(t).join(lang==='ar'?'، ':', ')));
        if(!same(h,source)){
          const preview=el('button','ac-secondary ac-restore',t('restore'),'eye');
          preview.onclick=()=>{
            if(busy||stale||drafts.has(key))return;
            change(h);toggle.focus();motion(editor);
          };
          line.append(preview);
        }
        historyPanel.append(line);
      }
      if(source.history.length)editor.append(historyPanel);
      reviewBtn.onclick=()=>{
        if(!editable()||reviewBtn.disabled)return;
        const dialog=el('dialog','ac-dialog'),actions=el('div','ac-buttons'),ok=el('button','ac-primary',t('confirm'),'save'),cancel=el('button','ac-secondary',t('cancel'),'close');
        review=dialog;dialog.classList.add('ac-review');dialog.setAttribute('aria-label',t('save'));
        const header=el('div','ac-review-head'),content=el('div','ac-review-content');
        header.append(el('h3','',t('save'),'shield'));
        const states=el('div','ac-review-states');
        for(const [key,policy] of [['before',source],['after',draft]]){
          const state=el('div','ac-state'),value=stateOf(policy);
          state.dataset.state=value;
          state.append(el('small','',t(key)),el('strong','',t(value),value==='off'?'stop':value==='on'?'check':'lock'));
          states.append(state);
        }
        const target=el('div','ac-policy-target'),identity=el('div');
        identity.append(el('bdi','',company.name),el('bdi','',name(app)));
        target.append(badge(app),identity);
        const identifiers=el('bdi','ac-policy-id',app.id+' · '+id);
        identifiers.dir='ltr';
        content.append(target,identifiers,states,el('p','ac-affected',t('changed')+' · '+num(affected()),'people'));
        if(data.status==='suspended')content.append(el('p','ac-dirty',t('paused'),'stop'));
        const list=rs=>rs.map(t).join(lang==='ar'?'، ':', ');
        const added=roles.filter(r=>permitted(draft,r)&&!permitted(source,r));
        const removed=roles.filter(r=>!permitted(draft,r)&&permitted(source,r));
        if(added.length)content.append(el('p','ac-added',t('added')+' · '+list(added),'check'));
        if(removed.length){
          content.append(el('p','ac-removed',t('removed')+' · '+list(removed),'lock'));
          content.append(el('p','ac-info',t('online')));
        }
        if(app.id==='chat'||app.id==='accounting')content.append(el('p','ac-info ac-dependency',t('proforma'),'info'));
        content.append(el('p','ac-info',t('shared')));
        dialog.append(header,content,actions);actions.append(cancel,ok);screen.append(dialog);
        dialog.onclose=()=>{dialog.remove();if(review===dialog)review=null;};
        cancel.onclick=()=>dialog.close();
        const change={...snapshot(draft),revision:source.revision,appId:app.id,confirmed:true};
        const opened=Date.now(),status=data.status,before=snapshot(source);
        const counts=[...added,...removed].map(role=>[role,data.roles[role]??0]);
        const valid=()=>matches()&&drafts.get(key)===draft&&same(change,draft)&&draft.revision===change.revision&&
          Date.now()>=opened&&Date.now()-opened<60000;
        const unchanged=fresh=>{
          const item=fresh.apps.find(a=>a.appId===app.id);
          return fresh.status===status&&item?.revision===change.revision&&same(item,before)&&
            counts.every(([role,n])=>(fresh.roles[role]??0)===n);
        };
        ok.onclick=()=>{
          if(busy||review!==dialog||!dialog.open||!matches()||reviewBtn.disabled)return;
          dialog.close();
          if(!valid()){notice(t('reviewExpired'),'warn');return;}
          void read({change,valid,unchanged});
        };
        dialog.showModal();cancel.focus({preventScroll:true});content.scrollTop=0;motion(dialog);
      };
      update();
    }
    async function read(approval){
      if(!current()||busy||select.value!==id||review?.open)return;
      const change=approval?.change;
      lock(true,!!change);notice(t('checking'));
      let saved=false,attempted=false,reason='';
      const fetchCurrent=async()=>validated(await request('company.apps.get',{workspaceId:id}),id);
      try{
        // Compare the reviewed policy and affected population before the revision-checked write.
        let result=await fetchCurrent();
        if(!current())return;
        if(change){
          if(!approval.valid())reason='reviewExpired';
          else if(!approval.unchanged(result))reason='conflict';
          else{
            try{
              // Recheck the deadline and route even if the transport had to resume a session.
              attempted=true;
              result=validated(await request('company.apps.set',{workspaceId:id,change},approval.valid),id);
            }catch(error){
              if(!current())return;
              if(error?.index===-1&&!approval.valid())reason='reviewExpired';
              else if(error?.index===4||error?.index===-1||error?.code==='ACCESS_DENIED'){
                reason='accessError';throw error;
              }else{
                reason=error?.code==='CONFLICT'?'conflict':'uncertain';
                // Reconcile once without replay. A matching re-read is not a write receipt.
                result=await fetchCurrent();
              }
            }
            const updated=result.apps.find(a=>a.appId===change.appId);
            if(updated?.revision===change.revision+1&&same(updated,change)){
              if(reason==='uncertain')reason='observed';
              saved=!reason;
            }else reason=reason||'uncertain';
          }
        }
        if(!current())return;
        data=result;
        if(change)people?.invalidate();
        for(const item of data.apps)register(item.appId);
        for(const app of managed){
          const key=draftKey(app.id);
          if(trail.get(key)?.revision!==row(app.id)?.revision)trail.delete(key);
        }
        for(const item of data.apps){
          const key=draftKey(item.appId),draft=drafts.get(key);
          if(draft&&same(draft,item))drafts.delete(key);
        }
        const msg=saved?t('saved'):reason?t(reason):'';
        notice((msg?msg+' · ':'')+time.format(new Date(data.checkedAt)),saved?'ok':reason?'warn':'');
        paint();
        // A reviewed save can change the app's category or clear its last draft.
        // Keep the same app visible for confirmation, including reconciled writes.
        if(change&&editor.hidden)tools.clearFilters();
      }catch{
        if(!current())return;
        data=null;trail.clear();notice(t(reason||(attempted?'uncertain':'accessError')),'warn');paint();
      }finally{if(current()){lock(false);if(change)editor.querySelector('.ac-toggle')?.focus({preventScroll:true});}}
    }
    refresh.onclick=()=>read();void read();motion(screen);
    return {refresh:()=>read(),close(){alive=false;people?.dispose();review?.close();screen.remove();}};
  }
  // Private application control. No entries in the tenant app registry or public catalogue.
  function mountDesigner({home,request,lang,current}){
    const anchor=home.querySelector('.ac-launch .ac-founder');
    if(!anchor||typeof current!=='function'||typeof request!=='function')return;
    const {t}=lexicon(lang),i=locales.indexOf(lang);
    const labels={
      heading:['واو ديزينر','WOW Designer','WOW Designer','WOW Designer','WOW Designer'],
      note:['لإصدار باقة أو كود تشغيل، افتح إدارة مارك المحلية على الكمبيوتر. رابط التنزيل الخاص صالح لساعة ولا يتضمن كود التشغيل.','Issue plans and activation codes in local Mark Admin on your computer. Private download links last one hour and do not include the activation code.','Paket ve etkinleştirme kodlarını bilgisayardaki yerel Mark Yönetim’den oluşturun. Bir saatlik özel indirme bağlantısı etkinleştirme kodunu içermez.','Créez les forfaits et codes d’activation dans Mark Admin en local sur votre ordinateur. Le lien privé, valable une heure, ne contient pas le code.','Создавайте тарифы и коды активации в локальной панели Mark на компьютере. Приватная ссылка действует час и не содержит код активации.'],
      issue:['إنشاء رابط لساعة','Create 1-hour link','1 saatlik bağlantı oluştur','Créer un lien pour une heure','Создать ссылку на час'],
      copy:['نسخ رابط التنزيل','Copy download link','İndirme bağlantısını kopyala','Copier le lien','Скопировать ссылку'],
      copied:['نُسخ الرابط','Link copied','Bağlantı kopyalandı','Lien copié','Ссылка скопирована'],
      manual:['انسخ الرابط المحدد يدويًا','Copy the selected link manually','Seçili bağlantıyı kopyalayın','Copiez le lien sélectionné','Скопируйте выделенную ссылку'],
      until:['حتى','Until','Bitiş','Jusqu’au','До'],
      plan:['باقة','Plan','Paket','Forfait','Тариф'],
      days:['يوم','days','gün','jours','дн.'],
      active:['نشطة','Active','Etkin','Actif','Активен'],
      pending:['بانتظار التفعيل','Awaiting activation','Etkinleştirme bekleniyor','En attente d’activation','Ожидает активации'],
      paused:['متوقفة','Paused','Duraklatıldı','En pause','Приостановлен'],
      blocked:['محظورة','Blocked','Engellendi','Bloqué','Заблокирован'],
      pause:['إيقاف مؤقت','Pause','Duraklat','Suspendre','Приостановить'],
      resume:['تفعيل الباقة','Enable plan','Paketi etkinleştir','Activer le forfait','Включить тариф'],
      block:['حظر','Block','Engelle','Bloquer','Заблокировать'],
      unblock:['رفع الحظر','Unblock','Engeli kaldır','Débloquer','Разблокировать'],
      device:['جهاز','Device','Cihaz','Appareil','Устройство'],
      confirm:['تأكيد','Confirm','Onayla','Confirmer','Подтвердить'],
      cancel:['إلغاء','Cancel','İptal','Annuler','Отмена'],
      check:['يُطبّق القرار عند التحقق التالي على الجهاز.','Changes apply at the next device check.','Değişiklik sonraki cihaz kontrolünde uygulanır.','La modification prend effet à la prochaine vérification.','Изменения вступят в силу при следующей проверке устройства.'],
      none:['لا توجد باقات بعد.','No plans yet.','Henüz paket yok.','Aucun forfait.','Тарифов пока нет.'],
      wait:['جارٍ الاتصال بالخادم…','Contacting server…','Sunucuya bağlanılıyor…','Connexion au serveur…','Подключение к серверу…'],
      done:['تم التحديث','Updated','Güncellendi','Mis à jour','Обновлено'],
      failed:['تعذّر تأكيد الحالة. حدّث القائمة قبل إعادة المحاولة.','Could not confirm the status. Refresh before retrying.','Durum doğrulanamadı. Tekrar denemeden önce yenileyin.','État non confirmé. Actualisez avant de réessayer.','Статус не подтверждён. Обновите список перед повтором.'],
      stale:['حدّث القائمة للتحقق من الحالة الحالية.','Refresh to check the latest status.','Son durumu kontrol etmek için yenileyin.','Actualisez pour vérifier l’état.','Обновите список для проверки статуса.'],
      expiredLink:['انتهت صلاحية رابط التنزيل.','Download link expired.','İndirme bağlantısının süresi doldu.','Lien expiré.','Срок действия ссылки истёк.']
    };
    const word=key=>labels[key]?.[i]||labels[key]?.[1]||t(key);
    const date=stamp=>new Date(stamp*1000).toLocaleString(lang+'-u-nu-latn',{dateStyle:'medium',timeStyle:'short'});
    const now=()=>Math.floor(Date.now()/1000);
    const root=el('div','ac-designer'),toggle=el('button','ac-designer-toggle');
    const body=el('section','ac-designer-body'),refresh=el('button','ac-secondary',t('refresh'),'refresh');
    const bar=el('div','ac-designer-bar'),title=el('strong'),notice=el('p','ac-notice'),list=el('div','ac-designer-list');
    toggle.append(glyph('cad','apps'),el('span','',word('heading')),el('small','',t('protected')));
    toggle.id='acDesignerToggle';body.id='acDesignerBody';
    toggle.setAttribute('aria-controls',body.id);body.setAttribute('aria-labelledby',toggle.id);
    notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
    bar.append(title,refresh);body.append(bar,el('p','ac-note',word('note')),notice,list);
    root.append(toggle,body);anchor.after(root);
    let generation=0,busy=false,expiryTimer,staleTimer,invite,question;
    function forget(){
      clearTimeout(expiryTimer);
      invite?.remove();invite=null;
      question?.remove();question=null;
    }
    function erase(){
      ++generation;busy=false;clearTimeout(staleTimer);forget();
      list.replaceChildren();title.textContent='';notice.textContent='';refresh.disabled=false;
      body.removeAttribute('aria-busy');
    }
    function close(){
      erase();toggle.setAttribute('aria-expanded','false');body.hidden=true;
    }
    function live(){return current()&&root.isConnected&&!body.hidden&&!root.closest('[hidden],[inert]')}
    function valid(data){
      const r=data?.release,plans=data?.plans;
      if(data?.ok!==true||!r||typeof r.version!=='string'||!integer(r.code)||!integer(r.size)||!Array.isArray(plans))return false;
      const id=x=>typeof x==='string'&&!!x;
      return new Set(plans.map(p=>p.id)).size===plans.length&&plans.every(p=>
        id(p.id)&&!Object.hasOwn(p,'code')&&['active','paused','blocked'].includes(p.status)&&
        [p.days,p.max,p.devices,p.until,p.start].every(integer)&&p.max>0&&p.days>0&&
        Array.isArray(p.seats)&&new Set(p.seats.map(s=>s.key)).size===p.seats.length&&
        p.seats.every(s=>id(s.key)&&typeof s.label==='string'&&typeof s.blocked==='boolean'));
    }
    function confirm(origin,label,send){
      forget();
      const area=question=el('div','ac-designer-confirm');
      const yes=el('button','ac-secondary',word('confirm')),no=el('button','ac-secondary',word('cancel'));
      const cancel=()=>{forget();origin.focus()};
      area.append(el('strong','',label+'؟'),el('p','ac-note',word('check')),no,yes);
      area.setAttribute('role','group');area.setAttribute('aria-label',label);
      area.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();cancel()}};
      no.onclick=cancel;yes.onclick=()=>{if(area===question)send()};
      origin.parentNode.after(area);no.focus();
    }
    function showInvite(raw,card,at){
      const url=new URL(raw.url);
      if(url.protocol!=='https:'||url.host!=='sldthbnigivpsqixccah.supabase.co'||url.username||url.password||
         !integer(raw.until)||raw.until<=now()||raw.until>now()+3900)throw Error();
      const box=invite=el('div','ac-designer-invite'),copy=el('button','ac-secondary',word('copy'));
      const fresh=()=>generation===at&&box===invite&&live()&&now()<raw.until;
      function expire(){
        if(box!==invite)return;
        if(box.contains(document.activeElement))refresh.focus({preventScroll:true});
        forget();notice.textContent=word('expiredLink');
      }
      expiryTimer=setTimeout(expire,Math.max(1,raw.until*1000-Date.now()));
      copy.onclick=async()=>{
        if(!fresh())return expire();
        try{
          await navigator.clipboard.writeText(url.href);
          if(fresh())notice.textContent=word('copied');
        }catch{
          if(!fresh())return;
          const input=box.querySelector('input')||el('input');
          input.dir='ltr';input.readOnly=true;input.value=url.href;input.autocomplete='off';
          input.setAttribute('aria-label',word('copy'));box.append(input);input.focus();input.select();
          notice.textContent=word('manual');
        }
      };
      box.append(copy,el('small','',word('until')+' '+date(raw.until)));
      card.querySelector('.ac-designer-actions').after(box);return copy;
    }
    function render(data,kind,params,at){
      if(!valid(data))throw Error();
      const cards=document.createDocumentFragment();
      let focus;
      for(const [index,p] of data.plans.entries()){
        const card=el('div','ac-designer-plan'),actions=el('div','ac-designer-actions');
        const name=word('plan')+' '+(data.plans.length-index),ended=p.start>0&&p.until<=now();
        const status=ended?'expired':p.status==='active'&&!p.start?'pending':p.status;
        const heading=el('strong','',name+' · '+p.days+' '+word('days')+' · '+word(status));
        heading.tabIndex=-1;
        card.append(heading,el('small','',t('devices')+' '+p.devices+' / '+p.max+(p.start?' · '+word('until')+' '+date(p.until):'')));
        if(!ended){
          const run=p.status==='active',state=el('button','ac-secondary',word(run?'pause':'resume'));
          state.onclick=()=>confirm(state,name+' · '+state.textContent,()=>load('state',{id:p.id,status:run?'paused':'active'}));
          actions.append(state);
          if(run){
            const issue=el('button','ac-secondary',word('issue'));
            issue.onclick=()=>load('invite',{id:p.id});actions.append(issue);
          }
          card.append(actions);
        }
        for(const [index,seat] of p.seats.entries()){
          const label=seat.label&&!seat.label.includes(seat.key)?seat.label:word('device')+' '+(index+1);
          const row=el('div','ac-designer-seat'),button=el('button','ac-secondary',word(seat.blocked?'unblock':'block'));
          row.append(el('bdi','',label));
          button.setAttribute('aria-label',button.textContent+' · '+label);
          button.onclick=()=>confirm(button,name+' · '+button.textContent+' · '+label,
            ()=>load('device',{id:p.id,key:seat.key,blocked:!seat.blocked}));
          if(!ended)row.append(button);
          card.append(row);
        }
        if(params.id===p.id){
          if(kind==='invite'&&(ended||p.status!=='active'))throw Error();
          if(kind==='state'&&p.status!==params.status)throw Error();
          if(kind==='device'&&!p.seats.some(s=>s.key===params.key&&s.blocked===params.blocked))throw Error();
          focus=kind==='invite'?showInvite(data.invite,card,at):heading;
        }
        cards.append(card);
      }
      if(kind!=='summary'&&!focus)throw Error();
      if(!data.plans.length)cards.append(el('p','ac-note',word('none')));
      title.textContent='v'+data.release.version+' · '+(data.release.size/1000000).toFixed(1)+' MB';
      list.replaceChildren(cards);
      staleTimer=setTimeout(()=>{if(generation===at){erase();notice.textContent=word('stale')}},kind==='invite'?3600000:300000);
      return focus;
    }
    async function load(kind,params={}){
      if(busy||!live())return;
      const previous=document.activeElement;
      erase();busy=true;refresh.disabled=true;body.setAttribute('aria-busy','true');
      const at=generation,validRequest=()=>generation===at&&live();
      notice.textContent=word('wait');
      try{
        const result=await request('designer.'+kind,params,validRequest);
        if(!validRequest())return;
        const focus=render(result,kind,params,at);
        notice.textContent=word('done');
        if(focus&&(document.activeElement===document.body||document.activeElement===previous))focus.focus();
      }catch{
        if(!validRequest())return;
        forget();list.replaceChildren();notice.textContent=word('failed');
      }finally{
        if(at===generation){
          busy=false;refresh.disabled=false;body.removeAttribute('aria-busy');
          if(!live())close();
          else if(document.activeElement===document.body)refresh.focus({preventScroll:true});
        }
      }
    }
    close();
    toggle.onclick=()=>{
      if(!body.hidden)return close();
      if(!current())return;
      body.hidden=false;toggle.setAttribute('aria-expanded','true');motion(body);load('summary');
    };
    refresh.onclick=()=>load('summary');
    window.addEventListener('pagehide',close);
    return {close,dispose(){close();window.removeEventListener('pagehide',close);root.remove()}};
  }

  window.WFPlatformApps=Object.freeze({mountDesigner,mountHome,mount,validated,lexicon,roles:Object.freeze([...roles]),caption:lang=>lexicon(lang).t('apps'),entry});
})();
