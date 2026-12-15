/* Company owner controls for new showroom order confirmations. No addresses are supplied by the browser. */
(function(root){
  'use strict';
  const locales=['ar','en','tr','fr','ru'],languages=['العربية','English','Türkçe','Français','Русский'];
  const modes=['off','selected','all'],metrics=['queued','accepted','delivered','failed','skipped'];
  const labels={
    title:['تأكيد الطلبات بالبريد','Order confirmations by email','E-posta ile sipariş onayı','Confirmation par e-mail','Подтверждения по почте'],
    note:['عند التفعيل نرسل تأكيدًا لكل طلب جديد من المعرض إلى البريد الموثّق في حساب الزبون النشط. لا يشمل الفواتير أو الطلبات السابقة.','When enabled, each new showroom order gets a confirmation at the verified email of the active customer account. Excludes invoices and past orders.','Etkinleştirildiğinde mağazadaki her yeni sipariş için aktif müşteri hesabının doğrulanmış e-posta adresine onay gönderilir. Faturalar ve eski siparişler hariçtir.','Une fois activée, la confirmation des nouvelles commandes du magasin est envoyée à l’adresse vérifiée du compte client actif. Hors factures et anciennes commandes.','После включения подтверждения новых заказов из магазина будут отправляться на подтверждённый адрес активного клиента. Счета и старые заказы исключены.'],
    audience:['من يستلم التأكيد؟','Who gets a confirmation?','Kimler onay alır?','Qui reçoit la confirmation ?','Кому отправлять письмо?'],
    off:['متوقف','Off','Kapalı','Désactivé','Отключено'],
    selected:['زبائن محددون','Selected customers','Seçilen müşteriler','Clients sélectionnés','Выбранные клиенты'],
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
    start:['عند الحفظ يبدأ الإرسال للطلبات الجديدة فقط. لن نرسل رسالة الآن.','Saving applies to new orders only. No email is sent now.','Yalnızca yeni siparişlere uygulanır. Şimdi e-posta gönderilmez.','Seules les nouvelles commandes sont concernées. Aucun envoi immédiat.','Только для новых заказов. Сейчас письмо не отправится.'],
    stop:['سيتوقف التأكيد التلقائي للطلبات الجديدة.','This stops confirmations for new orders.','Yeni siparişler için onay gönderimi durur.','Les confirmations des nouvelles commandes seront désactivées.','Подтверждения новых заказов будут отключены.'],
    check:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    saved:['تم حفظ الإعدادات','Settings saved','Ayarlar kaydedildi','Réglages enregistrés','Настройки сохранены'],
    error:['تعذّر التحقق. حدّث الحالة قبل المتابعة.','Could not verify. Refresh before continuing.','Doğrulanamadı. Devam etmeden önce yenileyin.','Vérification impossible. Actualisez avant de continuer.','Не удалось проверить. Обновите статус.'],
    conflict:['تغيّرت الإعدادات في جهاز آخر. حدّث الحالة وراجع خياراتك.','Settings changed elsewhere. Refresh and review.','Ayarlar değişti. Yenileyip gözden geçirin.','Réglages modifiés ailleurs. Actualisez et vérifiez.','Настройки изменены на другом устройстве. Обновите и проверьте.'],
    invalid:['راجع الاختيارات. ربما تغيّر بريد أحد الزبائن أو توقف حسابه. يمكنك إلغاء التحديد واختيار الزبائن مجددًا.','Review your selection. An email or account may have changed. Clear the selection to choose again.','Bir adres veya hesap değişmiş olabilir. Seçimi temizleyip müşterileri yeniden seçin.','Une adresse ou un compte a pu changer. Effacez la sélection et choisissez à nouveau.','Возможно, адрес или статус клиента изменился. Снимите выбор и выберите клиентов снова.']
  };
  // Illustrative values only, never customer information or a test send.
  const examples={
    ar:['تأكيد استلام طلبك','مرحبًا نور!','استلمنا طلبك','شكرًا لاختيارك لنا.','رقم الطلب','كرسي','لأي سؤال أو تصحيح، يمكنك الرد على هذه الرسالة.'],
    en:['Order confirmation','Hello Noor!','We received your order','Thank you for choosing us.','Order number','Chair','Reply to this email if you have a question or need to correct a detail.'],
    tr:['Sipariş onayı','Merhaba Nur!','Siparişinizi aldık','Bizi tercih ettiğiniz için teşekkür ederiz.','Sipariş numarası','Sandalye','Sorularınız veya düzeltme talepleriniz için bu e-postayı yanıtlayabilirsiniz.'],
    fr:['Confirmation de commande','Bonjour Nour !','Nous avons reçu votre commande','Merci pour votre confiance.','Numéro de commande','Chaise','Pour toute question ou correction, vous pouvez répondre à cet e-mail.'],
    ru:['Подтверждение заказа','Здравствуйте, Анна!','Мы получили ваш заказ','Спасибо, что выбрали нас.','Номер заказа','Стул','Если у вас есть вопросы или нужно исправить данные, ответьте на это письмо.']
  };
  const uuid=id=>typeof id==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  function node(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  }
  function mount({host,workspaceId,language,request,current,icon,signal}){
    const t=k=>labels[k][locales.indexOf(language)]||labels[k][1];
    const panel=node('details','wf-order-mail'),summary=node('summary'),badge=node('small');
    const content=node('div','wom-content'),status=node('div','wom-status'),stats=node('div','wom-stats');
    const history=node('strong','',t('history'));history.hidden=true;
    const editor=node('div','wom-editor'),live=()=>!signal.aborted&&panel.isConnected&&current();
    const btn=(key,fn,symbol)=>{
      const b=node('button','wf-sub-button');b.type='button';b.dataset.mail=key;
      if(symbol)b.append(icon(symbol));
      b.append(node('span','',t(key)));b.onclick=fn;return b;
    };
    const refresh=btn('refresh',()=>load(), 'refresh');
    status.setAttribute('role','status');
    summary.append(icon('mail'),node('strong','',t('title')),badge,icon('back'));
    content.append(node('p','',t('note')),editor,status,history,stats,refresh);
    panel.hidden=true;panel.append(summary,content);host.before(panel);
    let snapshot,busy=false,dirty=false,review=0,resetReview;
    function validate(data){
      if(data?.workspaceId!==workspaceId||typeof data.available!=='boolean')throw Error();
      if(!data.available)return false;
      if(!count(data.version)||!modes.includes(data.mode)||!locales.includes(data.language)||
        !Array.isArray(data.customerIds)||data.customerIds.length>100||!data.customerIds.every(uuid)||
        new Set(data.customerIds).size!==data.customerIds.length||!count(data.total)||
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
      const origin=snapshot;
      let mode=origin.mode,offset=0,term='';
      const selected=new Set(origin.customerIds),known=new Map();
      const modesRow=node('div','wom-options'),recipients=node('div','wom-recipients');
      const lang=node('select'),label=node('label','',t('language'));
      locales.forEach((key,i)=>lang.add(new Option(languages[i],key,false,key===origin.language)));
      label.append(lang);
      const preview=node('details','wom-preview'),sample=node('div','wom-sample');
      preview.append(node('summary','',t('preview')),sample);
      function showSample(){
        const [subject,hello,title,thanks,number,item,help]=examples[lang.value];
        const from=node('small','',t('sender')+' · ');from.append(node('bdi','','info@wowfurniture.com.tr'));
        from.dir=language==='ar'?'rtl':'ltr';
        sample.lang=lang.value;sample.dir=lang.value==='ar'?'rtl':'ltr';
        const ref=node('bdi','','00052-X'),order=node('strong','',number+' · ');
        order.append(ref);
        sample.replaceChildren(from,node('strong','',subject+' · 00052-X'),node('bdi','wom-brand','WOW · WOW Furniture'),
          node('div','',hello),node('b','',title),node('div','',thanks),order,node('div','',item+' × 2'),node('small','',help));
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
      const actions=node('div','wom-line'),cancel=btn('cancel',()=>{render();modesRow.firstChild.focus();});
      const reviewBox=node('div','wom-review');
      const save=btn('review',async()=>{
        if(!live()||!panel.open||busy||!dirty||mode==='selected'&&!selected.size)return;
        if(Date.now()>=review){
          review=Date.now()+60000;
          reviewBox.replaceChildren(node('strong','',t(mode)+(mode==='selected'?' · '+selected.size:'')+
            (mode==='off'?'':' · '+languages[locales.indexOf(lang.value)])),node('p','',t(mode==='off'?'stop':'start')));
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
        const values={mode,language:lang.value,customerIds:mode==='selected'?[...selected]:[],version:origin.version};
        await load(values);
      },'yes');
      save.classList.add('wom-primary');actions.append(cancel,save);
      resetReview=()=>{
        review=0;reviewBox.hidden=true;
        save.lastChild.textContent=t('review');save.dataset.mail='review';
      };
      function paint(){
        resetReview();status.textContent='';
        for(const b of modesRow.children)b.setAttribute('aria-pressed',String(b.dataset.mail===mode));
        for(const b of rows.querySelectorAll('button')){
          const on=selected.has(b.dataset.customer);
          b.setAttribute('aria-pressed',String(on));b.disabled=!on&&selected.size>=100;
        }
        counter.replaceChildren(t('selected')+' · ',node('bdi','',selected.size+' / 100'));clear.disabled=!selected.size;
        recipients.hidden=mode!=='selected';
        dirty=mode!==origin.mode||lang.value!==origin.language||mode==='selected'&&
          (origin.customerIds.length!==selected.size||origin.customerIds.some(id=>!selected.has(id)));
        badge.textContent=t(dirty?'draft':origin.mode);
        refresh.disabled=dirty;actions.hidden=!dirty;save.disabled=mode==='selected'&&!selected.size;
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
        pages.dir='ltr';pages.textContent=(Math.floor(offset/25)+1)+' / '+Math.ceil(data.total/25);
        paint();
      }
      async function pageAt(start,query=term){
        if(!live()||busy||!panel.open||start<0)return;
        busy=true;editor.inert=true;refresh.disabled=true;status.textContent=t('check');
        try{
          const result=await request('subscription.orderMail.get',{offset:start,search:query});
          if(!live())return;
          if(!validate(result)){hide();return;}
          if(result.version!==origin.version){failure('conflict');return;}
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
      modesRow.setAttribute('role','group');modesRow.setAttribute('aria-label',t('audience'));
      for(const key of modes)modesRow.append(btn(key,()=>{mode=key;paint();}));
      lang.onchange=()=>{paint();showSample();};
      editor.replaceChildren(node('b','',t('audience')),modesRow,recipients,label,preview,reviewBox,actions);
      draw(origin);showSample();badge.textContent=t(origin.mode);
    }
    function hide(){
      panel.hidden=true;history.hidden=true;panel.open=false;snapshot=null;dirty=false;resetReview=null;
      editor.replaceChildren();stats.replaceChildren();status.textContent=badge.textContent='';
    }
    function failure(key){
      snapshot=null;dirty=false;review=0;resetReview=null;history.hidden=true;editor.replaceChildren();stats.replaceChildren();badge.textContent='';
      status.textContent=t(key);panel.hidden=false;
    }
    async function load(values,background=false){
      if(!live()||busy||!values&&dirty||background&&(!panel.open||!snapshot||editor.contains(document.activeElement)))return;
      busy=true;refresh.disabled=true;editor.inert=true;
      if(!background)status.textContent=t('check');
      try{
        const guard=()=>live()&&(!values||panel.open&&Date.now()<review);
        const data=await request('subscription.orderMail.'+(values?'set':'get'),values||{offset:0,search:''},guard);
        if(!live())return;
        if(!validate(data)){hide();return;}
        if(values&&(data.version<=values.version||values.mode!==data.mode||values.language!==data.language||
          values.customerIds.length!==data.customerIds.length||values.customerIds.some(id=>!data.customerIds.includes(id))))throw Error();
        paintStats(data.stats);
        panel.hidden=false;
        if(!background||data.version!==snapshot?.version){snapshot=data;render();}
        status.textContent=values?t('saved'):'';
      }catch(err){
        if(!live())return;
        if(panel.hidden||['ACCESS_DENIED','APP_ACCESS_DENIED'].includes(err.code)){hide();return;}
        if(values&&err.code==='INVALID_INPUT'){resetReview?.();status.textContent=t('invalid');return;}
        if(background){status.textContent=t('error');return;}
        failure(err.code==='CONFLICT'?'conflict':'error');
      }finally{busy=false;editor.inert=false;refresh.disabled=dirty;}
    }
    panel.ontoggle=()=>{if(panel.open)root.WFNavigationMotion?.reveal?.(content);else resetReview?.();};
    signal.addEventListener('abort',hide,{once:true});
    load();
    return {refresh:()=>load(null,true),hide};
  }
  root.WFOrderMail=Object.freeze({mount});
})(window);
