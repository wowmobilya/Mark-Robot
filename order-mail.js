/* Company owner controls for showroom order updates. No addresses are supplied by the browser. */
(function(root){
  'use strict';
  const locales=['ar','en','tr','fr','ru'],languages=['العربية','English','Türkçe','Français','Русский'];
  const modes=['off','selected','all'],metrics=['queued','accepted','delivered','failed','skipped'];
  const steps=['pending','manufacturing','ready','delivered'];
  const symbols={pending:'📥',manufacturing:'🛠️',ready:'✨',delivered:'📦',
    audience:'👥',stages:'🔔',content:'📝',language:'🌐',preview:'✉️',history:'📊'};
  const timeline={
    ar:['استلام الطلب','التصنيع','جاهز','تم التسليم'],
    en:['Received','In production','Ready','Delivered'],
    tr:['Alındı','Üretimde','Hazır','Teslim edildi'],
    fr:['Reçue','En fabrication','Prête','Livrée'],
    ru:['Получен','В производстве','Готов','Доставлен']
  };
  const labels={
    title:['تحديثات الطلب بالبريد','Order updates by email','Sipariş bildirimleri','Suivi par e-mail','Письма о заказе'],
    note:['عند وصول طلب المعرض إلى مرحلة تختارها، نرسل تحديثًا إلى البريد الموثّق في حساب الزبون النشط.','When a showroom order reaches a selected stage, we email the verified address on the active customer account.','Mağaza siparişi seçilen aşamaya ulaştığında aktif müşteri hesabının doğrulanmış adresine e-posta gönderilir.','À chaque étape choisie, le suivi de la commande du magasin est envoyé à l’adresse vérifiée du compte client actif.','При переходе заказа магазина на выбранный этап письмо уйдёт на подтверждённый адрес активного клиента.'],
    audience:['من يستلم التحديث؟','Who gets updates?','Kimlere gönderilsin?','Qui reçoit le suivi ?','Кому отправлять письма?'],
    stages:['متى نرسل؟','When to send','Ne zaman gönderilsin?','Quand envoyer ?','Когда отправлять?'],
    required:['اختر مرحلة واحدة على الأقل لتفعيل الإرسال.','Select at least one stage to enable updates.','Bildirimler için en az bir aşama seçin.','Choisissez au moins une étape pour activer le suivi.','Для отправки выберите хотя бы один этап.'],
    items:['إظهار المنتجات والكميات','Show products and quantities','Ürün ve miktarları göster','Afficher les articles et les quantités','Показывать товары и количество'],
    basic:['بدون المنتجات والكميات','Without products and quantities','Ürünleri ve miktarları gizle','Sans articles ni quantités','Без товаров и количества'],
    superseded:['إذا تغيّرت الحالة قبل الإرسال، نتخطّى رسالة المرحلة السابقة حتى لو لم تختر المرحلة الجديدة.','If the status changes before sending, we skip the previous update even if the new stage is not selected.','Gönderimden önce durum değişirse yeni aşama seçili olmasa bile önceki bildirim atlanır.','Si le statut change avant l’envoi, le message précédent est ignoré même si la nouvelle étape n’est pas sélectionnée.','Если статус изменится до отправки, предыдущее письмо будет пропущено, даже если новый этап не выбран.'],
    content:['محتوى الرسالة','Email details','Mesaj içeriği','Contenu du message','Содержание письма'],
    sampleStage:['مرحلة المعاينة','Preview stage','Ön izleme aşaması','Étape à prévisualiser','Этап для просмотра'],
    previewOnly:['للمعاينة فقط. لم تختر الإرسال في هذه المرحلة.','Preview only. This stage is not selected for sending.','Yalnızca ön izleme. Bu aşama gönderim için seçilmedi.','Aperçu uniquement. Cette étape n’est pas sélectionnée pour l’envoi.','Только пример. Этот этап не выбран для отправки.'],
    off:['متوقف','Off','Kapalı','Désactivé','Отключено'],
    selected:['زبائن محددون','Selected customers','Seçilen müşteriler','Clients sélectionnés','Выбранные клиенты'],
    active:['الإرسال التلقائي','Automatic email','Otomatik e-posta','Envoi automatique','Автоотправка'],
    configured:['المراحل المحفوظة','Saved stages','Kayıtlı aşamalar','Étapes enregistrées','Этапы'],
    verified:['زبائن مؤهّلون','Eligible customers','Uygun müşteriler','Clients éligibles','Доступные клиенты'],
    allStages:['كل المراحل','All stages','Tüm aşamalar','Toutes les étapes','Все этапы'],
    expired:['انتهت مهلة التأكيد. راجع خياراتك من جديد.','Confirmation expired. Review your choices again.','Onay süresi doldu. Seçimlerinizi yeniden inceleyin.','Délai expiré. Vérifiez vos choix à nouveau.','Время истекло. Заново проверьте настройки.'],
    uncertain:['لم نتأكد من الحفظ. حدّث الحالة للتحقق قبل إعادة المحاولة.','Save not confirmed. Refresh to check before retrying.','Kayıt doğrulanamadı. Yeniden denemeden önce durumu yenileyin.','Sauvegarde incertaine. Actualisez avant de réessayer.','Сохранение не подтверждено. Обновите статус перед повторной попыткой.'],
    unchanged:['لم تُحفظ التعديلات. بقيت خياراتك للمراجعة.','Changes were not saved. Your choices are ready for review.','Kaydedilmedi. Seçimleriniz inceleme için korundu.','Modifications non enregistrées. Vos choix sont conservés.','Изменения не сохранены. Выбранные настройки сохранены в форме.'],
    draft:['لم يُحفظ','Unsaved','Kaydedilmedi','Non enregistré','Не сохранено'],
    kept:['اختيارات سابقة من صفحات أخرى','Prior selections on other pages','Diğer sayfalardaki önceki seçimler','Sélections précédentes sur les autres pages','Ранее отмечено на других страницах'],
    all:['كل الزبائن','All customers','Tüm müşteriler','Tous les clients','Все клиенты'],
    search:['بحث باسم الزبون','Find a customer by name','Adıyla müşteri ara','Rechercher par nom','Найти по имени'],
    empty:['لا يوجد زبون مطابق لديه بريد موثّق.','No matching customer with a verified email.','Doğrulanmış e-postası olan müşteri bulunamadı.','Aucun client trouvé avec une adresse vérifiée.','Нет совпадений с подтверждённым адресом.'],
    clear:['إلغاء التحديد','Clear selection','Seçimi temizle','Effacer la sélection','Снять выбор'],
    prev:['السابق','Previous','Önceki','Précédent','Назад'],
    next:['التالي','Next','Sonraki','Suivant','Далее'],
    language:['لغة الرسالة','Email language','E-posta dili','Langue du message','Язык письма'],
    preview:['مثال على الرسالة','Sample email','Örnek e-posta','Exemple de message','Пример письма'],
    sender:['من','From','Kimden','De','От'],
    history:['نشاط آخر 30 يومًا','Last 30 days','Son 30 gün','30 derniers jours','Последние 30 дней'],
    queueNote:['سيتخطّى النظام الرسائل التي ما زالت تنتظر الإرسال بالإعدادات السابقة.','Emails still queued under the old settings will be skipped.','Eski ayarlarla sırada bekleyen e-postalar atlanacak.','Les messages encore en attente avec les anciens réglages seront ignorés.','Письма в очереди со старыми настройками будут пропущены.'],
    queued:['بانتظار الإرسال','Queued','Sırada','En attente','В очереди'],
    accepted:['قبله المزوّد','Accepted','Kabul edildi','Acceptés','Принято'],
    delivered:['تم التسليم','Delivered','Teslim edildi','Remis','Доставлено'],
    failed:['فشل أو لم يتأكد','Failed or uncertain','Hata veya belirsiz','Échec ou doute','Сбой или нет данных'],
    skipped:['تم تخطّيه','Skipped','Atlandı','Ignorés','Пропущено'],
    refresh:['تحديث الحالة','Refresh status','Durumu yenile','Actualiser','Обновить'],
    review:['مراجعة التغييرات','Review changes','Değişiklikleri incele','Vérifier les changements','Проверить изменения'],
    confirm:['تأكيد الحفظ','Confirm save','Kaydı onayla','Confirmer','Сохранить'],
    cancel:['تراجع','Discard','Vazgeç','Annuler','Отмена'],
    start:['تسري الإعدادات على التغييرات القادمة فقط. لا نرسل رسالة عند الحفظ.','Only future updates apply. Saving sends no email.','Yalnızca sonraki değişiklikler için geçerli. Kaydederken e-posta gönderilmez.','Seuls les changements à venir sont concernés. Aucun envoi à l’enregistrement.','Только для будущих изменений. При сохранении письмо не отправится.'],
    stop:['لن نرسل تحديثات تلقائية للزبائن.','Automatic customer updates will be off.','Müşterilere otomatik bildirim gönderilmeyecek.','Les envois automatiques aux clients seront désactivés.','Автоматическая отправка клиентам будет отключена.'],
    check:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    saved:['تم حفظ الإعدادات','Settings saved','Ayarlar kaydedildi','Réglages enregistrés','Настройки сохранены'],
    error:['تعذّر التحقق. حدّث الحالة قبل المتابعة.','Could not verify. Refresh before continuing.','Doğrulanamadı. Devam etmeden önce yenileyin.','Vérification impossible. Actualisez avant de continuer.','Не удалось проверить. Обновите статус.'],
    conflict:['تغيّرت الإعدادات في جهاز آخر. حدّث الحالة وراجع خياراتك.','Settings changed elsewhere. Refresh and review.','Ayarlar değişti. Yenileyip gözden geçirin.','Réglages modifiés ailleurs. Actualisez et vérifiez.','Настройки изменены на другом устройстве. Обновите и проверьте.'],
    invalid:['راجع الاختيارات. ربما تغيّر بريد أحد الزبائن أو توقف حسابه. يمكنك إلغاء التحديد واختيار الزبائن مجددًا.','Review your selection. An email or account may have changed. Clear the selection to choose again.','Bir adres veya hesap değişmiş olabilir. Seçimi temizleyip müşterileri yeniden seçin.','Une adresse ou un compte a pu changer. Effacez la sélection et choisissez à nouveau.','Возможно, адрес или статус клиента изменился. Снимите выбор и выберите клиентов снова.']
  };
  // Illustrative values only, never customer information or a test send.
  const titles={
    ar:['استلمنا طلبك','طلبك قيد التصنيع','طلبك جاهز','تم تسليم طلبك'],
    en:['We received your order','Your order is in production','Your order is ready','Your order has been delivered'],
    tr:['Siparişinizi aldık','Siparişiniz üretimde','Siparişiniz hazır','Siparişiniz teslim edildi'],
    fr:['Nous avons reçu votre commande','Votre commande est en fabrication','Votre commande est prête','Votre commande a été livrée'],
    ru:['Мы получили ваш заказ','Ваш заказ в производстве','Ваш заказ готов','Ваш заказ доставлен']
  };
  const examples={
    ar:['تأكيد استلام طلبك','مرحبًا نور!','المرحلة الحالية','شكرًا لاختيارك لنا.','رقم الطلب',['خزانة عاجية بواجهات جوزية','طاولة جانبية'],'لأي سؤال أو تصحيح، يمكنك الرد على هذه الرسالة.'],
    en:['Order confirmation','Hello Noor!','Current stage','Thank you for choosing us.','Order number',['Wooden cabinet','Side table'],'Reply to this email if you have a question or need to correct a detail.'],
    tr:['Sipariş onayı','Merhaba Nur!','Güncel aşama','Bizi tercih ettiğiniz için teşekkür ederiz.','Sipariş numarası',['Ahşap dolap','Yan sehpa'],'Sorularınız veya düzeltme talepleriniz için bu e-postayı yanıtlayabilirsiniz.'],
    fr:['Confirmation de commande','Bonjour Nour!','Étape actuelle','Merci pour votre confiance.','Numéro de commande',['Armoire en bois','Table d’appoint'],'Pour toute question ou correction, vous pouvez répondre à cet e-mail.'],
    ru:['Подтверждение заказа','Здравствуйте, Анна!','Текущий этап','Спасибо, что выбрали нас.','Номер заказа',['Деревянный шкаф','Приставной столик'],'Если у вас есть вопросы или нужно исправить данные, ответьте на это письмо.']
  };
  const uuid=id=>typeof id==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const sameStages=(a,b)=>a.length===b.length&&a.every((stage,i)=>stage===b[i]);
  function node(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  }
  function mount({host,workspaceId,language,request,current,icon,signal}){
    const t=k=>labels[k][locales.indexOf(language)]||labels[k][1];
    const emoji=key=>{
      const mark=node('span','wom-emoji',symbols[key]);
      mark.setAttribute('aria-hidden','true');return mark;
    };
    const heading=(key,tag='b')=>{
      const title=node(tag);title.append(emoji(key),t(key));return title;
    };
    const panel=node('details','wf-order-mail'),summary=node('summary'),badge=node('small');
    const content=node('div','wom-content'),status=node('div','wom-status'),stats=node('div','wom-stats');
    const history=heading('history','strong');history.hidden=true;
    const editor=node('div','wom-editor'),live=()=>!signal.aborted&&panel.isConnected&&current();
    const btn=(key,fn,symbol)=>{
      const b=node('button','wf-sub-button');b.type='button';b.dataset.mail=key;
      if(symbol)b.append(icon(symbol));
      b.append(node('span','',t(key)));b.onclick=fn;return b;
    };
    const refresh=btn('refresh',()=>load(), 'refresh');
    status.setAttribute('role','status');
    function avatar(){
      const image=node('img','wom-avatar');image.src='/assets/wow-mail-avatar.jpg';image.alt='WOW Furniture';
      image.width=44;image.height=44;return image;
    }
    const indicator=node('div','wom-live');
    indicator.hidden=true;
    summary.append(avatar(),node('strong','',t('title')),badge,icon('back'));
    content.append(indicator,node('p','',t('note')),editor,status,history,stats,refresh);
    panel.hidden=true;panel.append(summary,content);host.before(panel);
    let snapshot,busy=false,dirty=false,review=0,resetReview,expiry,saving=false,recover=false,unconfirmed=null;
    function report(data){
      const caption=node('div'),detail=node('div'),stages=node('bdi','',data.stages.length+' / 4');
      stages.dir='ltr';
      const value=node('strong','',t(data.mode));caption.append(node('small','',t('active')),value);
      detail.append(node('small','',t('verified')),node('strong','',data.total));
      const count=node('div');count.append(node('small','',t('configured')),stages);
      indicator.dataset.mode=data.mode;indicator.replaceChildren(caption,detail,count);indicator.hidden=false;
    }
    function validate(data){
      if(data?.workspaceId!==workspaceId||typeof data.available!=='boolean')throw Error();
      if(!data.available)return false;
      if(!count(data.version)||!modes.includes(data.mode)||!locales.includes(data.language)||
        !Array.isArray(data.stages)||!data.stages.length||!sameStages(data.stages,steps.filter(key=>data.stages.includes(key)))||
        typeof data.includeItems!=='boolean'||
        !Array.isArray(data.customerIds)||data.customerIds.length>100||!data.customerIds.every(uuid)||
        new Set(data.customerIds).size!==data.customerIds.length||(data.mode==='selected')!==(data.customerIds.length>0)||!count(data.total)||
        !Array.isArray(data.customers)||data.customers.length>25||data.customers.some(c=>
          !uuid(c?.id)||typeof c.name!=='string'||typeof c.email!=='string'||!c.email.includes('•••@'))||
        !metrics.every(k=>count(data.stats?.[k])))throw Error();
      return true;
    }
    function paintStats(data){
      history.hidden=false;
      stats.replaceChildren(...metrics.map(key=>{
        const item=node('div');item.append(node('strong','',data[key]),node('span','',t(key)));return item;
      }));
    }
    function render(){
      clearTimeout(expiry);review=0;
      const origin=snapshot;
      let mode=origin.mode,offset=0,term='',includeItems=origin.includeItems;
      const selected=new Set(origin.customerIds),known=new Map();
      const modesRow=node('div','wom-options'),recipients=node('div','wom-recipients');
      const enabled=new Set(origin.stages),chosen=()=>steps.filter(key=>enabled.has(key));
      // Disabling needs no new choice. Retain the last saved stages if all were cleared.
      const savedStages=()=>mode==='off'&&!enabled.size?origin.stages:chosen();
      const stageRow=node('div','wom-stages'),detailsRow=node('div','wom-options wom-details');
      const required=node('small','',t('required'));required.setAttribute('role','status');
      const lang=node('select','wom-language'),label=node('label');
      locales.forEach((key,i)=>lang.add(new Option(languages[i],key,false,key===origin.language)));
      label.append(heading('language'),lang);
      const preview=node('details','wom-preview'),sample=node('div','wom-sample');
      const banner=node('div','wom-brand'),logo=node('img');
      logo.src='/assets/wow-order-ivory.jpg';logo.alt='WOW Furniture';
      logo.width=600;logo.height=174;banner.append(logo);
      const sampleLabel=node('label','',t('sampleStage')),sampleStage=node('select','wom-sample-stage');
      const sampleNote=node('small','',t('previewOnly'));sample.setAttribute('aria-live','polite');
      for(const [i,key] of steps.entries()){
        const title=timeline[language][i],toggle=node('button','wf-sub-button');
        toggle.type='button';toggle.dataset.stage=key;
        toggle.append(icon('yes'),emoji(key),node('span','',title));
        toggle.onclick=()=>{
          if(enabled.has(key))enabled.delete(key);
          else{enabled.add(key);sampleStage.value=key;}
          paint();showSample();
        };
        stageRow.append(toggle);sampleStage.add(new Option(title,key,false,key===origin.stages[0]));
      }
      const stageTools=node('div','wom-line'),allStages=btn('allStages',()=>{
        for(const key of steps)enabled.add(key);
        paint();showSample();
      });
      stageTools.append(heading('stages'),allStages);
      for(const key of ['basic','items']){
        detailsRow.append(btn(key,()=>{includeItems=key==='items';paint();showSample();}));
      }
      for(const [group,key] of [[modesRow,'audience'],[stageRow,'stages'],[detailsRow,'content']]){
        group.setAttribute('role','group');group.setAttribute('aria-label',t(key));
      }
      sampleStage.onchange=showSample;sampleLabel.append(sampleStage);
      preview.append(heading('preview','summary'),sampleLabel,sampleNote,sample);
      function showSample(){
        const [base,hello,currentStage,thanks,number,items,help]=examples[lang.value];
        const index=steps.indexOf(sampleStage.value),title=titles[lang.value][index];
        sampleNote.hidden=enabled.has(sampleStage.value);
        const from=node('div','wom-sender'),sender=node('div');
        sender.append(node('small','',t('sender')+' · WOW Furniture'),node('bdi','','info@wowfurniture.com.tr'));from.append(avatar(),sender);
        from.dir=language==='ar'?'rtl':'ltr';
        sample.lang=lang.value;sample.dir=lang.value==='ar'?'rtl':'ltr';
        const withRef=text=>{
          const line=node('strong','',text+' · '),ref=node('bdi','','WOW-0052');
          ref.dir='ltr';line.append(ref);return line;
        };
        const progress=node('ol','wom-progress'),caption=node('small');
        caption.append(currentStage+' · '+timeline[lang.value][index]+' · ');
        const position=node('bdi','',(index+1)+' / '+steps.length);position.dir='ltr';caption.append(position);
        timeline[lang.value].forEach((name,i)=>{
          const entry=node('li'),jump=node('button');
          jump.type='button';jump.setAttribute('aria-pressed',String(i===index));
          jump.setAttribute('aria-label',name);
          jump.append(emoji(steps[i]),node('span','',lang.value==='ru'&&i===1?'В работе':name));entry.append(jump);
          jump.onclick=()=>{
            sampleStage.value=steps[i];showSample();
            sample.querySelector('li[aria-current] button').focus({preventScroll:true});
          };
          if(i===index)entry.setAttribute('aria-current','step');
          progress.append(entry);
        });
        const letter=node('div','wom-letter');
        letter.append(banner,node('div','wom-greeting',hello),node('b','',title),node('div','',thanks),withRef(number),caption,progress);
        if(includeItems)items.forEach((item,i)=>{
          const row=node('div','wom-item'),quantity=node('bdi','','× '+(i+1));
          quantity.dir='ltr';row.append(node('span','',item),quantity);letter.append(row);
        });
        letter.append(node('small','wom-help',help));
        sample.replaceChildren(from,withRef(index?title:base),letter);
      }
      const search=node('input'),rows=node('div','wom-rows'),counter=node('span');
      search.type='search';search.maxLength=60;search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
      const find=node('form','wom-line'),go=btn('search',null,'search');go.type='submit';go.setAttribute('aria-label',t('search'));go.lastChild.remove();
      find.append(search,go);
      const nav=node('div','wom-line'),pages=node('span'),prev=btn('prev',()=>pageAt(offset-25)),next=btn('next',()=>pageAt(offset+25));
      nav.append(prev,pages,next);
      const picked=node('div','wom-line'),clear=btn('clear',()=>{selected.clear();known.clear();paint();});
      picked.append(counter,clear);
      recipients.append(find,picked,rows,nav);
      const actions=node('div','wom-line'),cancel=btn('cancel',()=>{render();editor.querySelector('[aria-pressed=true]')?.focus();});
      const reviewBox=node('div','wom-review');
      const save=btn('review',async()=>{
        if(!live()||!panel.open||busy||!dirty||unconfirmed||mode==='selected'&&!selected.size||mode!=='off'&&!enabled.size)return;
        if(Date.now()>=review){
          clearTimeout(expiry);review=Date.now()+60000;
          expiry=setTimeout(()=>{
            if(!review||saving||!live())return;
            resetReview();status.textContent=t('expired');
          },60000);
          reviewBox.replaceChildren(node('strong','',t(mode)+(mode==='selected'?' · '+selected.size:'')+
            (mode==='off'?'':' · '+languages[locales.indexOf(lang.value)])),node('p','',t(mode==='off'?'stop':'start')));
          reviewBox.append(node('div','wom-reviewed-stages',savedStages().map(k=>timeline[language][steps.indexOf(k)]).join(' · ')),
            node('div','',t(includeItems?'items':'basic')));
          if(origin.mode!=='off')reviewBox.append(node('small','',t('queueNote')));
          if(mode==='selected'){
            const list=node('div','wom-reviewed');let previous=0;
            for(const id of selected){
              const c=known.get(id);
              if(!c){previous++;continue;}
              const entry=node('div');entry.append(node('bdi','',c.name),' · ',node('bdi','',c.email));list.append(entry);
            }
            if(previous)list.append(node('div','',t('kept')+' · '+previous));
            reviewBox.append(list);
          }
          reviewBox.hidden=false;save.lastChild.textContent=t('confirm');save.dataset.mail='confirm';
          root.WFNavigationMotion?.reveal?.(reviewBox);return;
        }
        const values={mode,language:lang.value,stages:savedStages(),includeItems,
          customerIds:mode==='selected'?[...selected]:[],version:origin.version};
        await load(values);
      },'yes');
      save.classList.add('wom-primary');actions.append(cancel,save);
      resetReview=()=>{
        clearTimeout(expiry);review=0;reviewBox.hidden=true;
        save.lastChild.textContent=t('review');save.dataset.mail='review';
      };
      function paint(){
        resetReview();status.textContent='';
        for(const b of modesRow.children)b.setAttribute('aria-pressed',String(b.dataset.mail===mode));
        for(const b of stageRow.children)b.setAttribute('aria-pressed',String(enabled.has(b.dataset.stage)));
        for(const b of detailsRow.children)b.setAttribute('aria-pressed',String(b.dataset.mail===(includeItems?'items':'basic')));
        allStages.disabled=enabled.size===steps.length;required.hidden=mode==='off'||enabled.size>0;
        for(const b of rows.querySelectorAll('button')){
          const on=selected.has(b.dataset.customer);
          b.setAttribute('aria-pressed',String(on));b.disabled=!on&&selected.size>=100;
        }
        counter.replaceChildren(t('selected')+' · ',node('bdi','',selected.size+' / 100'));clear.disabled=!selected.size;
        recipients.hidden=mode!=='selected';
        dirty=mode!==origin.mode||lang.value!==origin.language||includeItems!==origin.includeItems||
          !sameStages(savedStages(),origin.stages)||mode==='selected'&&
          (origin.customerIds.length!==selected.size||origin.customerIds.some(id=>!selected.has(id)));
        badge.textContent=t(dirty?'draft':origin.mode);
        refresh.disabled=dirty;actions.hidden=!dirty;save.disabled=mode==='selected'&&!selected.size||!required.hidden;
      }
      function draw(data){
        rows.replaceChildren();
        for(const customer of data.customers){
          if(selected.has(customer.id))known.set(customer.id,customer);
          const b=node('button','wf-sub-button');b.type='button';b.dataset.customer=customer.id;
          const name=node('bdi','',customer.name),address=node('small','',customer.email);address.dir='ltr';
          b.append(name,address,icon('yes'));
          b.onclick=()=>{
            if(selected.has(customer.id)){selected.delete(customer.id);known.delete(customer.id);}
            else if(selected.size<100){selected.add(customer.id);known.set(customer.id,customer);}
            paint();
          };
          rows.append(b);
        }
        if(!data.customers.length)rows.append(node('p','',t('empty')));
        nav.hidden=data.total<=25&&!offset;prev.disabled=offset===0;next.disabled=offset+25>=data.total;
        pages.dir='ltr';pages.textContent=data.total?(Math.floor(offset/25)+1)+' / '+Math.ceil(data.total/25):'0 / 0';
        paint();
      }
      async function pageAt(start,query=term){
        if(!live()||busy||!panel.open||start<0)return;
        busy=true;editor.inert=true;refresh.disabled=true;status.textContent=t('check');
        try{
          const result=await request('subscription.orderMail.get',{offset:start,search:query});
          if(!live())return;
          if(!validate(result)){hide();return;}
          if(result.version!==origin.version||result.mode!==origin.mode){failure('conflict');return;}
          term=query;offset=start;draw(result);paintStats(result.stats);
        }catch(err){
          if(!live())return;
          if(['ACCESS_DENIED','APP_ACCESS_DENIED'].includes(err.code)){hide();return;}
          search.value=term;status.textContent=t('error');
        }finally{
          busy=false;editor.inert=false;refresh.disabled=dirty;
          if(live()&&panel.open&&find.isConnected)(rows.querySelector('button:enabled')||go).focus({preventScroll:true});
        }
      }
      find.onsubmit=e=>{e.preventDefault();pageAt(0,search.value.trim());};
      for(const key of modes)modesRow.append(btn(key,()=>{mode=key;paint();}));
      lang.onchange=()=>{paint();showSample();};
      editor.replaceChildren(heading('audience'),modesRow,recipients,
        stageTools,stageRow,required,node('small','wom-superseded',t('superseded')),
        heading('content'),detailsRow,label,preview,reviewBox,actions);
      draw(origin);showSample();badge.textContent=t(origin.mode);
    }
    function clearState(){
      clearTimeout(expiry);review=0;indicator.hidden=true;indicator.replaceChildren();unconfirmed=null;
    }
    function hide(){
      clearState();recover=false;
      panel.hidden=true;history.hidden=true;panel.open=false;snapshot=null;dirty=false;resetReview=null;
      editor.replaceChildren();stats.replaceChildren();status.textContent=badge.textContent='';
    }
    function failure(key){
      clearState();
      snapshot=null;dirty=false;review=0;resetReview=null;history.hidden=true;editor.replaceChildren();stats.replaceChildren();badge.textContent='';
      status.textContent=t(key);panel.hidden=false;
    }
    const denied=err=>['ACCESS_DENIED','APP_ACCESS_DENIED','SESSION_REVOKED','ACCOUNT_UNAVAILABLE','AUTH_REQUIRED'].includes(err?.code);
    const matches=(data,values)=>data.version===values.version+1&&values.mode===data.mode&&values.language===data.language&&
      sameStages(data.stages,values.stages)&&data.includeItems===values.includeItems&&
      values.customerIds.length===data.customerIds.length&&values.customerIds.every(id=>data.customerIds.includes(id));
    function apply(data,saved){
      snapshot=data;unconfirmed=null;recover=false;panel.hidden=false;
      report(data);paintStats(data.stats);render();status.textContent=saved?t('saved'):'';
    }
    // Resolve a lost response against the committed version. Never repeat the write.
    async function reconcile(){
      const pending=unconfirmed;
      try{
        const data=await request('subscription.orderMail.get',{offset:0,search:''});
        if(!live())return;
        if(!validate(data)){hide();return;}
        if(matches(data,pending)){apply(data,true);return;}
        if(data.version!==pending.version||data.mode!==snapshot.mode){failure('conflict');return;}
        unconfirmed=null;status.textContent=t('unchanged');
      }catch(err){
        if(!live())return;
        if(denied(err)){hide();return;}
        status.textContent=t('uncertain');
      }
    }
    async function load(values,background=false){
      if(!live()||busy||!values&&dirty&&!unconfirmed||background&&!recover&&(!panel.open||!snapshot||editor.contains(document.activeElement)))return;
      busy=true;saving=!!values;refresh.disabled=true;
      if(!background){editor.inert=true;status.textContent=t('check');}
      let approved=false;
      try{
        if(unconfirmed){await reconcile();return;}
        // The transport checks scope both before dispatch and on receipt. A confirmed
        // write is still valid if the view collapses or the review expires in flight.
        const guard=()=>{
          if(!live())return false;
          if(!values||approved)return true;
          approved=panel.open&&!document.hidden&&Date.now()<review;
          return approved;
        };
        const data=await request('subscription.orderMail.'+(values?'set':'get'),values||{offset:0,search:''},guard);
        if(!live())return;
        if(!validate(data)){hide();return;}
        if(values&&!matches(data,values))throw Error('UNCONFIRMED');
        if(background&&snapshot){
          paintStats(data.stats);report(data);
          if(dirty||editor.contains(document.activeElement))return;
          if(data.version===snapshot.version&&snapshot.mode===data.mode){
            if(status.textContent===t('error'))status.textContent='';
            return;
          }
        }
        apply(data,!!values);
      }catch(err){
        if(!live())return;
        if(denied(err)){hide();return;}
        if(panel.hidden){recover=true;return;}
        if(values){
          resetReview?.();
          if(err.code==='INVALID_INPUT'){status.textContent=t('invalid');return;}
          if(err.code==='CONFLICT'){failure('conflict');return;}
          unconfirmed=values;await reconcile();return;
        }
        if(background){status.textContent=t('error');return;}
        failure('error');
      }finally{
        busy=false;saving=false;editor.inert=!!unconfirmed;refresh.disabled=dirty&&!unconfirmed;
      }
    }
    const pause=()=>{if(!saving)resetReview?.();};
    panel.ontoggle=()=>{if(panel.open)root.WFNavigationMotion?.reveal?.(content);else pause();};
    signal.addEventListener('abort',hide,{once:true});
    load();
    return {refresh:()=>load(null,true),pause,dirty:()=>dirty,saving:()=>saving,
      resume:()=>{if(recover||unconfirmed||panel.open&&!dirty)load(null,true);},hide};
  }
  root.WFOrderMail=Object.freeze({mount});
})(window);
