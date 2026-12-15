// Tilawa Live · founder-only console. No local persistence of profiles or connection details.
(() => {
  'use strict';
  const words = {
    overview:['نظرة عامة','Overview','Genel bakış','Vue d’ensemble','Обзор'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    checked:['آخر فحص','Last check','Son kontrol','Dernier contrôle','Проверено'],
    accounts:['الحسابات','Accounts','Hesaplar','Comptes','Аккаунты'],
    requests:['الطلبات','Requests','Talepler','Demandes','Заявки'],
    rooms:['الحلقات','Rooms','Odalar','Salons','Комнаты'],
    events:['السجل','Activity','Hareketler','Journal','Журнал'],
    resources:['الموارد','Usage','Kullanım','Ressources','Ресурсы'],
    students:['الطلاب','Students','Öğrenciler','Élèves','Ученики'],
    pending:['قيد المراجعة','Pending','Beklemede','En attente','На проверке'],
    approved:['معتمد','Approved','Onaylı','Validé','Одобрено'],
    denied:['مرفوض','Denied','Reddedildi','Refusé','Отклонено'],
    blocked:['محظور','Blocked','Engelli','Bloqué','Блокировка'],
    teacher:['معلّم','Teacher','Öğretmen','Enseignant','Учитель'],
    student:['طالب','Student','Öğrenci','Élève','Ученик'],
    sheikh:['شيخ','Sheikh','Şeyh','Cheikh','Шейх'],
    all:['كل الحسابات','All accounts','Tüm hesaplar','Tous les comptes','Все аккаунты'],
    filter:['حالة الحساب','Account status','Hesap durumu','État du compte','Статус аккаунта'],
    find:['الاسم أو المعرّف','Name or ID','Ad veya kimlik','Nom ou identifiant','Имя или ID'],
    search:['بحث','Search','Ara','Chercher','Найти'],
    next:['التالي','Next','Sonraki','Suivant','Далее'],
    previous:['السابق','Previous','Önceki','Précédent','Назад'],
    loading:['جارٍ التحديث…','Refreshing…','Yenileniyor…','Actualisation…','Обновление…'],
    unavailable:['غير متاح','Unavailable','Yok','Indisponible','Нет данных'],
    failed:['تعذّر جلب البيانات. اضغط تحديث للمحاولة مجددًا.','Could not load data. Refresh to retry.','Veriler alınamadı. Yenilemeyi deneyin.','Chargement impossible. Actualisez la page.','Ошибка загрузки. Обновите данные.'],
    delayed:['تعذّر تحديث الأعداد.','Counts could not be refreshed.','Sayılar yenilenemedi.','Totaux indisponibles.','Не удалось обновить счётчики.'],
    empty:['لا توجد نتائج هنا.','No results here.','Sonuç bulunamadı.','Aucun résultat.','Нет результатов.'],
    clear:['لا توجد طلبات اعتماد معلّقة.','No approvals pending.','Bekleyen onay yok.','Aucune demande en attente.','Нет заявок на проверку.'],
    verify:['قبل الاعتماد، طابق المعرّف مع المعلّم أو الشيخ. قد تتشابه الأسماء.','Verify the ID with the teacher or sheikh. Names may match.','Kimliği öğretmen veya şeyhle doğrulayın. Adlar aynı olabilir.','Vérifiez l’identifiant avec l’enseignant ou le cheikh. Des homonymes existent.','Сверьте ID с учителем или шейхом. Имена могут совпадать.'],
    approve:['اعتماد','Approve','Onayla','Valider','Одобрить'],
    deny:['رفض','Deny','Reddet','Refuser','Отклонить'],
    revoke:['سحب الاعتماد','Revoke approval','Onayı kaldır','Retirer la validation','Отозвать одобрение'],
    block:['حظر','Block','Engelle','Bloquer','Заблокировать'],
    unblock:['فك الحظر','Unblock','Engeli kaldır','Débloquer','Разблокировать'],
    delete:['حذف الحساب','Delete account','Hesabı sil','Supprimer le compte','Удалить аккаунт'],
    close:['إغلاق الحلقة','Close room','Odayı kapat','Fermer le salon','Закрыть комнату'],
    private:['بيانات الاتصال','Connection details','Bağlantı bilgileri','Infos de connexion','Данные подключения'],
    protected:['إخفاء البيانات','Hide details','Bilgileri gizle','Masquer les infos','Скрыть данные'],
    device:['الجهاز','Device','Cihaz','Appareil','Устройство'],
    seen:['آخر اتصال','Last connection','Son bağlantı','Dernière connexion','Последнее подключение'],
    privacy:['آخر اتصال مسجّل فقط. معلومات الجهاز من التطبيق، وقد يشترك أكثر من شخص بعنوان IP واحد.','Latest record only. Device details come from the app. IP addresses may be shared.','Yalnızca son kayıt. Cihaz bilgisi uygulamadan gelir. IP ortak olabilir.','Dernier relevé uniquement. L’app indique l’appareil. L’adresse IP peut être partagée.','Только последняя запись. Данные устройства передаёт приложение. IP может быть общим.'],
    room:['حلقة بلا عنوان','Untitled room','Adsız oda','Salon sans titre','Без названия'],
    listed:['منشورة','Listed','Listede','Publié','В каталоге'],
    unlisted:['غير مدرجة','Unlisted','Liste dışı','Non répertorié','Вне каталога'],
    live:['إذن استضافة ساري','Valid host permit','Etkin yayın izni','Autorisation active','Активный допуск ведущего'],
    roomHint:['إذن الاستضافة الساري لا يؤكد وجود بث صوتي الآن.','An active host permit does not confirm live audio.','Etkin izin canlı ses yayınını doğrulamaz.','Une autorisation active ne confirme pas une diffusion audio.','Активный допуск не означает, что сейчас идёт эфир.'],
    confirm:['تأكيد','Confirm','Doğrula','Confirmer','Подтвердить'],
    cancel:['إلغاء','Cancel','Vazgeç','Annuler','Отмена'],
    final:['حذف نهائي','Permanently delete','Kalıcı olarak sil','Supprimer définitivement','Удалить навсегда'],
    irreversible:['التأكيد الأخير. لا يمكن التراجع عن الحذف.','Final check. Deletion cannot be undone.','Son onay. Silme geri alınamaz.','Dernière confirmation. Suppression irréversible.','Последнее подтверждение. Удаление необратимо.'],
    deleteHint:['ستُغلق حلقات الحساب وتُزال بيانات الملف الشخصي. سيبقى المعرّف لمنع استخدامه مجددًا.','Closes this account’s rooms and removes profile details. Its ID is retained to prevent reuse.','Hesabın odaları kapanır ve profil bilgileri silinir. Tekrar kullanımı önlemek için kimlik saklanır.','Les salons du compte seront fermés et le profil supprimé. Son identifiant sera conservé pour empêcher sa réutilisation.','Комнаты аккаунта будут закрыты, а данные профиля удалены. ID сохранится для защиты от повторного использования.'],
    blockStudent:['سيتوقف وصول الطالب بهذا الحساب.','Access with this student account will be blocked.','Bu öğrenci hesabıyla erişim engellenir.','Ce compte élève sera bloqué.','Вход с этого аккаунта ученика будет заблокирован.'],
    unblockStudent:['سيتمكن الطالب من استخدام هذا الحساب مجددًا.','This student can use this account again.','Öğrenci hesabını tekrar kullanabilir.','L’élève pourra de nouveau utiliser ce compte.','Ученик снова сможет пользоваться аккаунтом.'],
    blockHint:['يلغي الحظر اعتماد التدريس أيضًا. سيحتاج المعلّم أو الشيخ لاعتماد جديد بعد فك الحظر.','Blocking also revokes teaching approval. Unblocking requires a new teaching approval.','Engelleme öğretme onayını da kaldırır. Engel kalkınca yeniden onay gerekir.','Le blocage retire aussi la validation d’enseignement. Il faudra valider à nouveau.','Блокировка снимает одобрение. После разблокировки преподавателю потребуется новое одобрение.'],
    unblockHint:['فك الحظر لا يعيد اعتماد التدريس.','Unblocking does not restore teaching approval.','Engeli kaldırmak öğretme onayını geri getirmez.','Le déblocage ne rétablit pas la validation.','Разблокировка не возвращает одобрение.'],
    closeHint:['ستختفي الحلقة ولن يُستخدم معرّفها مجددًا. قد تستمر المكالمات الجارية.','The room will be hidden and its ID retired. Existing calls may continue.','Oda gizlenir ve kimlik tekrar kullanılamaz. Mevcut görüşmeler sürebilir.','Le salon sera masqué et son identifiant désactivé. Les appels en cours peuvent continuer.','Комната будет скрыта, ID отключён. Текущие звонки могут продолжиться.'],
    approveHint:['يسمح الاعتماد بإنشاء الحلقات.','Approval permits room creation.','Onay oda açma izni verir.','La validation autorise la création de salons.','Одобрение разрешит создавать комнаты.'],
    revokeHint:['سيفقد الحساب صلاحية إنشاء حلقات جديدة.','The account will lose permission to create rooms.','Hesap oda açma iznini kaybeder.','Le compte ne pourra plus créer de salons.','Аккаунт потеряет право создавать комнаты.'],
    denyHint:['سيُرفض طلب اعتماد التدريس.','This teaching request will be rejected.','Öğretme talebi reddedilir.','La demande d’enseignement sera refusée.','Заявка на преподавание будет отклонена.'],
    saving:['جارٍ الحفظ…','Saving…','Kaydediliyor…','Enregistrement…','Сохранение…'],
    saved:['حفظ الخادم القرار.','Decision saved.','Karar kaydedildi.','Décision enregistrée.','Решение сохранено.'],
    stale:['تغيّرت البيانات. راجع أحدث نسخة قبل التأكيد.','Data changed. Review the latest record before confirming.','Veri değişti. Onaylamadan önce son kaydı inceleyin.','Données modifiées. Vérifiez avant de confirmer.','Данные изменились. Проверьте их ещё раз.'],
    uncertain:['تعذّر تأكيد الحفظ. راجع آخر حالة قبل إعادة المحاولة.','Save unconfirmed. Check the latest state before retrying.','Kayıt doğrulanamadı. Tekrar denemeden önce son durumu kontrol edin.','Enregistrement incertain. Vérifiez l’état avant de réessayer.','Сохранение не подтверждено. Проверьте данные перед повтором.']
  };
  const history = {
    student:['تسجيل أو تعديل طالب','Student registration or update','Öğrenci kaydı veya değişikliği','Inscription ou modification d’élève','Регистрация или обновление ученика'],
    pending:['طلب اعتماد','Approval request','Onay talebi','Demande de validation','Заявка на проверку'],
    approve:['اعتماد التدريس','Teaching approved','Öğretme onayı','Enseignement validé','Преподавание одобрено'],
    deny:['رفض الطلب','Request denied','Talep reddedildi','Demande refusée','Заявка отклонена'],
    revoke:['سحب الاعتماد','Approval revoked','Onay kaldırıldı','Validation retirée','Одобрение отозвано'],
    block:['حظر حساب','Account blocked','Hesap engellendi','Compte bloqué','Аккаунт заблокирован'],
    unblock:['فك حظر حساب','Account unblocked','Engel kaldırıldı','Compte débloqué','Аккаунт разблокирован'],
    delete:['حذف حساب','Account deleted','Hesap silindi','Compte supprimé','Аккаунт удалён'],
    close:['إغلاق حلقة','Room closed','Oda kapatıldı','Salon fermé','Комната закрыта'],
    device:['عرض بيانات اتصال','Connection details viewed','Bağlantı bilgisi görüntülendi','Infos de connexion consultées','Просмотр данных подключения'],
    publish:['نشر حلقة','Room listed','Oda listelendi','Salon publié','Публикация комнаты'],
    register:['تسجيل حلقة','Room registered','Oda kaydedildi','Salon enregistré','Комната зарегистрирована']
  };

  const sections={requests:'shield',accounts:'people',rooms:'play',events:'list',resources:'chart'};
  const icons={approve:'check',deny:'stop',revoke:'stop',block:'stop',unblock:'key',delete:'trash',
    close:'stop',device:'screen',cancel:'close',refresh:'refresh',next:'next',previous:'previous',search:'search'};
  function el(tag,cls='',text=''){
    const n=document.createElement(tag);
    n.className=cls;n.textContent=text;
    return n;
  }
  function mark(n,key){window.WFAdminEmoji?.mark(n,key);return n;}
  function idCode(id){
    const code=el('bdi','tl-id',id);code.dir='ltr';return code;
  }
  function mount({host,language,request,usage,onChange,onTab,tab='requests'}){
    const lang=['ar','en','tr','fr','ru'].includes(language)?language:'en';
    const index=['ar','en','tr','fr','ru'].indexOf(lang);
    const t=key=>words[key]?.[index]??words.unavailable[index];
    const number=new Intl.NumberFormat(lang),date=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short'});
    const time=at=>at&&Number.isFinite(Date.parse(at))?date.format(new Date(at)):t('unavailable');
    const root=el('div','tl-console'),summary=el('section','tl-summary');
    const top=el('div','tl-top'),stamp=el('small'),meters=el('div','tl-meters');
    const tabs=el('div','tl-tabs'),stage=el('div','tl-stage'),results=el('div','tl-results');
    const filterBar=el('form','tl-filters'),filters=el('select','tl-filter'),query=el('input','tl-query');
    const note=el('p','tl-hint'),feedback=el('p','tl-feedback'),list=el('div','tl-list'),pager=el('div','tl-pager');
    const slot=el('div','tl-resources');slot.hidden=true;
    let current,filter='all',term='',page=0,serial=0,meterSerial=0,loading=false,writing=false,disposed=false;
    let disclosure,review,digest='',overviewPending=false;
    const active=()=>!disposed&&root.isConnected&&!document.hidden&&!root.closest('[hidden],[inert]');
    const frozen=()=>writing||review||disclosure;
    function control(op,label,run,icon=icons[op]){
      const b=el('button','platform-interactive',label);
      b.type='button';b.dataset.tlAction=op;b.onclick=run;
      if(icon)mark(b,icon);
      return b;
    }
    const refreshButton=control('refresh',t('refresh'),()=>refresh(true));
    const values={};
    const heading=el('h3'),fold=control('overview',t('overview'),()=>{
      meters.hidden=!meters.hidden;
      fold.setAttribute('aria-expanded',String(!meters.hidden));
      if(!meters.hidden)window.WFNavigationMotion?.reveal(meters);
    });
    fold.setAttribute('aria-expanded','true');
    heading.append(fold,stamp);top.append(heading,refreshButton);
    summary.dataset.markMotion='card';
    summary.append(top,meters);
    for(const [key,glyph] of Object.entries({accounts:'people',students:'profile',pending:'clock',approved:'shield',blocked:'lock',rooms:'play'})){
      const meter=el('div'),value=el('bdi','','—');
      values[key]=value;meter.append(mark(el('span','',t(key)),glyph),value);meters.append(meter);
    }
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Tilawa Live');
    for(const [key,glyph] of Object.entries(sections)){
      const b=control(key,t(key),()=>select(key),glyph);
      delete b.dataset.tlAction;b.dataset.tlTab=key;tabs.append(b);
    }
    filters.setAttribute('aria-label',t('filter'));
    for(const name of ['all','pending','approved','student','blocked','denied']){
      const opt=el('option','',t(name==='student'?'students':name));opt.value=name;filters.append(opt);
    }
    query.type='search';query.autocomplete='off';query.maxLength=60;query.placeholder=t('find');query.setAttribute('aria-label',t('find'));
    const search=control('search',t('search'));search.type='submit';
    filterBar.append(filters,query,search);
    function apply(){
      if(!active()||writing||current!=='accounts')return;
      filter=filters.value;term=query.value.trim();page=0;read();
    }
    filters.onchange=apply;
    filterBar.onsubmit=e=>{e.preventDefault();apply();};
    query.addEventListener('search',()=>{if(!query.value&&term)apply();});
    feedback.setAttribute('role','status');feedback.tabIndex=-1;
    results.append(filterBar,note,feedback,list,pager);
    if(usage)slot.append(usage);
    stage.append(results,slot);
    root.append(summary,tabs,stage);
    host.append(root);

    async function overview(){
      if(!active()||overviewPending)return;
      const token=++meterSerial;
      overviewPending=true;
      try{
        const res=await request({op:'overview'});
        if(!active()||token!==meterSerial)return;
        if(res?.ok!==true||!Object.keys(values).every(k=>Number.isSafeInteger(res[k])&&res[k]>=0))throw Error();
        for(const [key,n] of Object.entries(values))n.textContent=number.format(res[key]);
        stamp.textContent=t('checked')+' · '+time(res.at);
      }catch{
        if(!active()||token!==meterSerial)return;
        stamp.textContent=t('delayed');
        for(const n of Object.values(values))n.textContent='—';
      }finally{if(token===meterSerial)overviewPending=false;}
    }
    function hidePrivate(){
      if(!disclosure)return;
      const {trigger,box,expiry}=disclosure;disclosure=null;clearTimeout(expiry);
      box.replaceChildren();box.remove();
      trigger.setAttribute('aria-expanded','false');trigger.textContent=t('private');
      mark(trigger,'screen');
    }
    async function showPrivate(row,item,trigger){
      if(!active()||writing||!row.isConnected)return;
      const closing=disclosure?.trigger===trigger;
      hidePrivate();cancelReview();
      if(closing)return;
      const box=el('div','tl-private',t('loading'));
      box.setAttribute('role','status');
      trigger.setAttribute('aria-expanded','true');trigger.textContent=t('protected');mark(trigger,'eyeOff');
      row.append(box);disclosure={box,trigger,expiry:setTimeout(hidePrivate,60000)};
      trigger.focus({preventScroll:true});
      window.WFNavigationMotion?.reveal(box);
      const valid=()=>active()&&disclosure?.box===box&&box.isConnected;
      try{
        const res=await request({op:'device',id:item.id,revision:item.revision});
        if(!valid())return;
        if(res?.ok!==true||res.status!=='ok'){
          box.textContent=['stale','missing'].includes(res?.status)?t('stale'):t('failed');return;
        }
        const fields=el('dl');
        for(const [title,value] of [[t('device'),res.device],['IP',res.ip],[t('seen'),time(res.seen)]]){
          const field=el('dd');field.append(el('bdi','',value||t('unavailable')));
          fields.append(el('dt','',title),field);
        }
        box.replaceChildren(fields,el('small','',t('privacy')));
      }catch{if(valid())box.textContent=t('failed');}
    }
    function cancelReview(restore=false){
      if(!review||writing)return;
      const {box,trigger}=review;review=null;box.remove();
      trigger.setAttribute('aria-expanded','false');
      if(restore)trigger.focus();
    }
    function confirm(row,item,op,trigger){
      if(!active()||writing||!row.isConnected)return;
      const closing=review?.trigger===trigger;
      cancelReview();hidePrivate();
      if(closing)return;
      const box=el('div','tl-review'),actions=el('div','tl-actions');
      const title=el('strong','',t(op)+' · '),warning=el('p','',t(op+'Hint'));
      title.append(el('bdi','',item.name||t('room')));
      if(op==='block'&&item.role==='student')warning.textContent=t('blockStudent');
      if(op==='unblock'&&item.role==='student')warning.textContent=t('unblockStudent');
      trigger.setAttribute('aria-expanded','true');
      const cancel=control('cancel',t('cancel'),()=>cancelReview(true));
      const proceed=control('confirm',t('confirm')+' · '+t(op),()=>{
        if(review?.box!==box||writing)return;
        if(op!=='delete')return commit(box,item,op);
        warning.textContent=t('irreversible');
        const final=control('final',t('final'),()=>commit(box,item,op),'trash');
        actions.replaceChildren(cancel,final);
        cancel.focus();
      },icons[op]);
      actions.append(proceed,cancel);
      box.append(title,idCode(item.id),warning,actions);
      box.setAttribute('role','group');box.setAttribute('aria-label',t(op));
      row.append(box);review={box,trigger};
      cancel.focus();window.WFNavigationMotion?.reveal(title);
    }
    function lock(on){
      writing=on;list.inert=on;
      for(const button of root.querySelectorAll('.tl-tabs button,.tl-filters>*,.tl-pager button,.tl-top button'))button.disabled=on;
    }
    async function commit(box,item,op){
      if(writing||!active()||review?.box!==box||!box.isConnected)return;
      ++serial;loading=false;lock(true);
      feedback.textContent=t('saving');box.textContent=t('saving');
      let message=t('uncertain');
      try{
        const res=await request({op,id:item.id,revision:item.revision});
        if(res?.ok===true&&res.status==='ok')message=t('saved');
        else if(['missing','stale'].includes(res?.status))message=t('stale');
      }catch{/* Reconcile once by reading. Never repeat a write automatically. */}
      if(disposed)return;
      lock(false);cancelReview();
      if(!active()){list.replaceChildren();digest='';feedback.textContent=message;return;}
      feedback.textContent=message;feedback.focus();
      ++meterSerial;overviewPending=false;overview();read(false,message);
      onChange?.();
    }

    function card(item){
      const row=el('article','tl-row'),body=el('div','tl-identity'),actions=el('div','tl-actions');
      const meta=el('div','tl-tags');
      row.append(body);
      function command(op){
        const b=control(op,t(op),()=>confirm(row,item,op,b));
        b.setAttribute('aria-expanded','false');actions.append(b);
      }
      function badge(key){
        const tag=el('span','tl-tag',t(key));tag.dataset.tlState=key;meta.append(tag);
      }
      if(current==='events'){
        const title=mark(el('strong','',history[item.event]?.[index]||t('unavailable')),icons[item.event]||'list');
        body.append(title,idCode(item.id));row.append(el('small','',time(item.at)));
        return row;
      }
      body.append(el('bdi','tl-name',item.name||t('room')),idCode(item.id));
      if(current==='rooms'){
        badge(item.listed?'listed':'unlisted');
        if(item.live)badge('live');
        command('close');
      }else{
        badge(item.role);
        if(item.state!=='student'&&!item.blocked)badge(item.state);
        if(item.blocked)badge('blocked');
        if(!item.blocked&&item.role!=='student'){
          if(item.state==='pending'){command('approve');command('deny');}
          if(item.state==='approved')command('revoke');
        }
        if(current==='accounts'){
          const device=control('device',t('private'),()=>showPrivate(row,item,device));
          device.setAttribute('aria-expanded','false');actions.append(device);
          command(item.blocked?'unblock':'block');command('delete');
        }
      }
      const last=current==='accounts'?t('seen')+' · '+time(item.seen):time(item.at);
      body.append(meta,el('small','',last));row.append(actions);
      return row;
    }
    function renderPage(items,more){
      list.replaceChildren(...items.map(card));
      if(!items.length)list.append(el('p','tl-empty',t(current==='requests'?'clear':'empty')));
      pager.replaceChildren();
      function go(step){
        if(writing)return;
        page+=step;read();feedback.focus();
      }
      if(page>0)pager.append(control('previous',t('previous'),()=>go(-1)));
      if(page>0||more)pager.append(el('bdi','',number.format(page+1)));
      if(more)pager.append(control('next',t('next'),()=>go(1)));
    }
    async function read(quiet=false,message=''){
      if(!active()||writing||current==='resources')return;
      if(quiet&&(loading||frozen()))return;
      const token=++serial;
      if(!quiet){
        hidePrivate();cancelReview();list.replaceChildren();pager.replaceChildren();digest='';
        feedback.textContent=message||t('loading');
      }
      loading=true;list.setAttribute('aria-busy','true');
      const payload=current==='requests'?{op:'accounts',filter:'pending',page}
        :current==='accounts'?{op:'accounts',filter,page,...(term?{query:term}:{})}:{op:current,page};
      const valid=()=>token===serial&&active()&&!frozen();
      try{
        const res=await request(payload);
        if(!valid())return;
        if(res?.ok!==true||!Array.isArray(res.items)||typeof res.more!=='boolean')throw Error();
        const next=JSON.stringify([res.items,res.more]);
        if(next!==digest){
          // Leave a focused row intact until focus moves away from it.
          if(quiet&&(list.contains(document.activeElement)||pager.contains(document.activeElement)))return;
          renderPage(res.items,res.more);digest=next;
        }
        feedback.textContent=message;
      }catch{
        if(!valid())return;
        list.replaceChildren();pager.replaceChildren();digest='';
        feedback.textContent=[message,t('failed')].filter(Boolean).join(' ');
      }finally{if(token===serial){loading=false;list.removeAttribute('aria-busy');}}
    }
    function select(key){
      if(writing||current===key||disposed)return;
      ++serial;loading=false;page=0;digest='';
      hidePrivate();cancelReview();
      current=key;
      root.dataset.tlView=key;
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.tlTab===key));
      filterBar.hidden=key!=='accounts';
      note.textContent=key==='requests'?t('verify'):key==='rooms'?t('roomHint'):'';
      list.replaceChildren();pager.replaceChildren();feedback.textContent='';
      results.hidden=key==='resources';slot.hidden=!results.hidden;
      onTab?.(key);read();
    }
    function refresh(manual=false){
      if(!active()||writing)return;
      overview();
      if(manual&&current==='resources')onTab?.(current);
      if(manual){hidePrivate();cancelReview();}
      if(!frozen())read(!manual);
    }
    function visibility(){
      if(document.hidden){hidePrivate();cancelReview();return;}
      if(active()){suspended=false;refresh();}
    }
    function escape(e){
      if(e.key!=='Escape'||writing||!frozen())return;
      e.preventDefault();e.stopPropagation();
      const origin=disclosure?.trigger;
      hidePrivate();cancelReview(true);origin?.focus();
    }
    // Authentication can temporarily conceal the dashboard during session renewal.
    // Private details must be requested again even if the same session resumes.
    let suspended=false;
    const observer=new MutationObserver(()=>{
      if(!root.isConnected){destroy();return;}
      if(!active()){
        suspended=true;hidePrivate();cancelReview();
      }else if(suspended){
        suspended=false;refresh();
      }
    });
    for(let n=host;n;n=n.parentElement){
      observer.observe(n,{attributes:true,attributeFilter:['hidden','inert'],childList:true});
    }
    const timer=setInterval(()=>{if(!root.isConnected)destroy();else refresh();},45000);
    function destroy(){
      if(disposed)return;
      disposed=true;serial++;meterSerial++;hidePrivate();review=null;
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',hidePrivate);
      clearInterval(timer);observer.disconnect();root.remove();
    }
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',hidePrivate);
    root.addEventListener('keydown',escape);
    overview();select(Object.hasOwn(sections,tab)?tab:'requests');
    return {refresh,destroy};
  }
  window.WFTilawaConsole=Object.freeze({mount});
})();
