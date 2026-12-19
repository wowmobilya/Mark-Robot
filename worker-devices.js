/* Device policy and one-time approvals within the signed-in company workspace. */
(function(root){
  'use strict';
  const doc=root.document;
  const copy={
    search:['ابحث بالاسم أو اسم المستخدم','Find by name or username','Ad veya kullanıcı adıyla ara','Nom ou identifiant','Поиск по имени или логину'],
    noMatch:['لا يوجد عامل مطابق','No matching employee','Eşleşen çalışan yok','Aucun employé trouvé','Сотрудник не найден'],
    results:['نتائج البحث','Search results','Arama sonuçları','Résultats de recherche','Результаты поиска'],
    primary:['جهاز أساسي مرتبط','Primary device linked','Ana cihaz bağlı','Appareil principal associé','Основное устройство подключено'],
    unbound:['لا يوجد جهاز أساسي','No primary device','Ana cihaz yok','Aucun appareil principal','Нет основного устройства'],
    deviceCode:['رمز المطابقة','Matching code','Doğrulama kodu','Code de vérification','Код проверки'],
    compare:['طابق هذا الرمز مع العامل قبل السماح.','Compare this code with the employee before approving.','Onaylamadan önce kodu çalışanla karşılaştırın.','Comparez ce code avec l’employé avant d’autoriser.','Сверьте код с сотрудником перед одобрением.'],
    pending:['طلبات دخول من أجهزة جديدة','New device requests','Yeni cihaz istekleri','Demandes de connexion','Запросы на вход'],
    review:['مراجعة','Review','İncele','Examiner','Проверить'],
    none:['لا توجد طلبات معلّقة','No pending requests','Bekleyen istek yok','Aucune demande en attente','Нет ожидающих запросов'],
    account:['اختر العامل','Choose employee','Çalışan seçin','Choisir un employé','Выберите сотрудника'],
    count:['الأجهزة الإضافية المرتبطة','Linked extra devices','Bağlı ek cihazlar','Appareils supplémentaires liés','Дополнительные устройства'],
    policy:['الدخول من جهاز آخر','Sign-in from another device','Başka cihazdan giriş','Connexion sur un autre appareil','Вход с другого устройства'],
    manual:['برمز ربط فقط','Pairing code only','Yalnızca eşleştirme kodu','Par code uniquement','Только по коду'],
    single:['الجهاز الأساسي فقط','Primary device only','Yalnızca ana cihaz','Appareil principal uniquement','Только основное устройство'],
    approval:['بموافقتي','My approval','Onayımla','Avec mon accord','С моего согласия'],
    manualHelp:['أنشئ رمزًا من «ربط جهاز» لكل جهاز إضافي.','Issue a pairing code for each extra device.','Her ek cihaz için bir eşleştirme kodu oluşturun.','Créez un code pour chaque appareil supplémentaire.','Создайте код для каждого нового устройства.'],
    singleHelp:['يلغي ربط الأجهزة الإضافية ويمنع الدخول منها. يبقى الجهاز الأساسي مرتبطًا.','Unlinks extra devices and blocks sign-in from them. The primary device stays linked.','Ek cihazları kaldırır ve girişlerini engeller. Ana cihaz bağlı kalır.','Dissocie les autres appareils et bloque leur connexion. L’appareil principal reste associé.','Отключает дополнительные устройства и блокирует вход с них. Основное устройство остаётся подключённым.'],
    approvalHelp:['يصلك طلب هنا عند إدخال كلمة المرور الصحيحة على جهاز جديد. يمكنك أيضًا ربطه برمز.','Review new devices here after a correct password. You can still issue a pairing code.','Doğru parola girilince istek buraya gelir. Kodla da eşleştirebilirsiniz.','Un mot de passe correct envoie une demande ici. Vous pouvez aussi fournir un code.','После ввода верного пароля здесь появится запрос. Можно также выдать код.'],
    blocked:['هذا الحساب مقيّد بالجهاز الأساسي. راجع أجهزة العاملين.','This account is limited to the primary device. Check Employee devices.','Bu hesap yalnızca ana cihazda kullanılabilir. Çalışan cihazlarını kontrol edin.','Compte limité à l’appareil principal. Vérifiez les appareils des employés.','Разрешено только основное устройство. Проверьте устройства сотрудников.'],
    resumeReview:['راجع الطلب مجددًا بعد العودة.','Review the request again after returning.','Geri döndüğünüzde isteği yeniden inceleyin.','Vérifiez à nouveau la demande à votre retour.','Проверьте запрос ещё раз после возвращения.'],
    remaining:['الوقت المتبقي','Time left','Kalan süre','Temps restant','Осталось'],
    alertPhone:['لتلقّي طلبات الدخول بعد إغلاق التطبيق، فعّل الإشعارات بحساب المالك في واو شات.','For sign-in requests while this app is closed, enable notifications in WOW CHAT as the owner.','Uygulama kapalıyken giriş isteklerini almak için WOW CHAT’te şirket sahibi hesabınızla bildirimleri açın.','Pour recevoir les demandes de connexion une fois l’application fermée, activez les notifications du compte propriétaire dans WOW CHAT.','Чтобы получать запросы на вход при закрытом приложении, включите уведомления в WOW CHAT под аккаунтом владельца.'],
    alertReady:['فعّل التنبيهات هنا لتلقّي طلبات الدخول عند إغلاق واو شات.','Turn on alerts to receive sign-in requests when WOW CHAT is closed.','WOW CHAT kapalıyken giriş isteklerini almak için bildirimleri açın.','Activez les notifications pour recevoir les demandes de connexion quand WOW CHAT est fermé.','Включите уведомления о запросах на вход, когда WOW CHAT закрыт.'],
    alertDenied:['اسمح بإشعارات واو شات في إعدادات الجهاز، ثم أعد التحقق.','Allow WOW CHAT notifications in device settings, then check again.','Cihaz ayarlarında WOW CHAT bildirimlerine izin verip tekrar kontrol edin.','Autorisez les notifications de WOW CHAT dans les réglages, puis vérifiez à nouveau.','Разрешите уведомления WOW CHAT в настройках устройства и проверьте снова.'],
    alertInstall:['أضف واو شات إلى الشاشة الرئيسية وافتحه من أيقونته لتفعيل الإشعارات.','Add WOW CHAT to your home screen and open it there to enable notifications.','Bildirimler için WOW CHAT’i ana ekrana ekleyin ve oradan açın.','Ajoutez WOW CHAT à l’écran d’accueil et ouvrez-le depuis son icône pour activer les notifications.','Добавьте WOW CHAT на главный экран и откройте его оттуда для включения уведомлений.'],
    expires:['ينتهي الطلب','Expires','Son geçerlilik','Expiration','Срок действия'],
    approve:['سماح','Allow','İzin ver','Autoriser','Разрешить'],
    reject:['رفض','Deny','Reddet','Refuser','Отклонить'],
    allowHelp:['تحقق من العامل والجهاز قبل السماح. سيُطلب منه تسجيل الدخول مجددًا على الجهاز نفسه.','Verify the employee and device first. They must sign in again on that device.','Önce çalışanı ve cihazı doğrulayın. Aynı cihazdan tekrar giriş yapmalıdır.','Vérifiez l’employé et l’appareil. Il devra se reconnecter sur cet appareil.','Проверьте сотрудника и устройство. После одобрения потребуется повторный вход с него.'],
    denyHelp:['لن يُربط هذا الجهاز بالحساب.','This device will not be linked.','Bu cihaz bağlanmayacak.','Cet appareil ne sera pas associé.','Устройство не будет подключено.'],
    save:['حفظ الإعداد','Save setting','Ayarı kaydet','Enregistrer','Сохранить'],
    confirm:['تأكيد','Confirm','Onayla','Confirmer','Подтвердить'],
    saved:['حُفظ إعداد الدخول','Sign-in setting saved','Giriş ayarı kaydedildi','Paramètre enregistré','Настройка сохранена'],
    approved:['تم السماح. على العامل إعادة تسجيل الدخول من الجهاز نفسه.','Approved. The employee must sign in again on the same device.','Onaylandı. Çalışan aynı cihazdan yeniden giriş yapmalı.','Accord donné. L’employé doit se reconnecter sur le même appareil.','Одобрено. Сотруднику нужно повторить вход на этом устройстве.'],
    rejected:['رُفض الطلب','Request denied','İstek reddedildi','Demande refusée','Запрос отклонён'],
    empty:['لا توجد حسابات عاملين','No employees','Çalışan yok','Aucun employé','Нет сотрудников'],
    stale:['تغيّر الإعداد أو انتهى الطلب. راجع القائمة المحدّثة.','The setting changed or the request expired. Check the updated list.','Ayar değişti veya istek sona erdi. Güncel listeyi kontrol edin.','Le réglage a changé ou la demande a expiré. Vérifiez la liste.','Настройка изменилась или запрос истёк. Проверьте список.'],
    unknown:['تعذر تأكيد النتيجة. راجع الحالة قبل إعادة المحاولة.','Result unconfirmed. Check the status before retrying.','Sonuç doğrulanamadı. Yeniden denemeden önce durumu kontrol edin.','Résultat incertain. Vérifiez l’état avant de réessayer.','Результат не подтверждён. Перед повтором проверьте статус.'],
    offline:['تعذر تحديث الأجهزة. تأكد من الاتصال وأعد المحاولة.','Could not refresh devices. Check the connection and retry.','Cihazlar güncellenemedi. Bağlantıyı kontrol edip tekrar deneyin.','Actualisation impossible. Vérifiez la connexion et réessayez.','Не удалось обновить устройства. Проверьте подключение.']
  };
  const language=()=>['ar','en','tr','fr','ru'].includes(doc.documentElement.lang)?doc.documentElement.lang:'ar';
  const label=id=>copy[id][['ar','en','tr','fr','ru'].indexOf(language())];
  function node(tag,cls,text){
    const el=doc.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;
  }
  function action(id,fn,text=label(id)){
    const b=node('button','wf-sub-button',text);b.type='button';b.dataset.deviceAction=id;b.onclick=fn;return b;
  }
  const valid=row=>row?.id&&row.accountId&&Date.parse(row.expiresAt)>Date.now();
  let owner,renderAlert,refresh,active,reviewDevices,refreshPanel,alertArrived;
  const available=()=>!!owner?.()&&!doc.hidden&&root.navigator.onLine!==false;
  function watch(options){
    if(owner)return;
    owner=options.owner;
    reviewDevices=options.open;
    let timer,flight,last=0,alert,key,shown='',hidden='',suspended=false,queued=false;
    function clear(){alert?.remove();alert=null;}
    renderAlert=(rows,forKey)=>{
      if(owner()?.key!==forKey)return;
      const pending=rows.filter(valid),stamp=JSON.stringify(pending.map(r=>r.id).sort());
      if(!pending.length||stamp===hidden||doc.hidden||active){clear();return;}
      if(alert&&shown===stamp)return;
      shown=stamp;
      clear();
      alert=node('aside','wf-worker-notice');alert.dataset.count=String(pending.length);
      const review=action('review',()=>{if(owner()?.key===forKey)options.open();});
      const status=node('span','',label('pending')+' · '+pending.length);
      status.setAttribute('role','status');
      const close=action('close',()=>{hidden=stamp;clear();},'');
      close.append(options.icon('close'));close.setAttribute('aria-label',options.t('close'));
      alert.append(options.icon('device'),status,review,close);
      const host=doc.getElementById('wfOwnerPending');
      (host?.closest('#page-dashboard.active')?host:doc.body).append(alert);root.WFNavigationMotion?.reveal(alert);
    };
    async function check(){
      clearTimeout(timer);
      const context=owner();
      if(key!==context?.key||doc.hidden||suspended||root.navigator.onLine===false){
        if(key!==context?.key){hidden='';key=context?.key;}
        flight?.abort();flight=null;queued=false;clear();last=0;
      }
      if(!context||doc.hidden||suspended||root.navigator.onLine===false||flight)return;
      if(active){clear();last=0;return;}
      const delay=45000-(Date.now()-last);
      if(delay>0){timer=setTimeout(check,delay);return;}
      const read=flight=new AbortController();
      const guard=()=>{if(owner()?.key!==context.key||read.signal.aborted)throw Error('ACCESS_DENIED');};
      last=Date.now();
      try{
        const data=await context.client.request('workerDevices.list',{pendingOnly:true},{authenticated:true,signal:read.signal,assertAuthorized:guard});
        guard();renderAlert(data.requests,context.key);
      }catch{if(flight===read)clear();}
      finally{
        if(flight===read){
          flight=null;
          if(queued){queued=false;last=0;check();}
          else timer=setTimeout(check,45000);
        }
      }
    }
    refresh=()=>{if(Date.now()-last>5000)last=0;check();};
    // A push is a hint only. Read the signed-in owner's live queue, never a decision from the payload.
    alertArrived=()=>{
      if(!available())return;
      if(active){refreshPanel?.();return;}
      if(flight)queued=true;
      else {last=0;check();}
    };
    for(const event of ['wf-cloud-session-change','wf-account-access-change','offline'])root.addEventListener(event,check);
    for(const event of ['online','focus'])root.addEventListener(event,refresh);
    root.addEventListener('pagehide',()=>{suspended=true;check();});
    root.addEventListener('pageshow',()=>{suspended=false;refresh();});
    doc.addEventListener('visibilitychange',refresh);
    let locale=language();
    new MutationObserver(()=>{
      if(locale!==language()){locale=language();clear();last=0;}
      check();
    }).observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-account-state','lang']});
    check();
  }
  // Permission to display system notifications and a bound company account are separate.
  function notifications(host,current,signal){
    const text=node('p','wf-worker-alerts');
    if(!root.WFMarkChatApp){
      if(['showroom','accounting'].includes(root.WFBusinessApp)){
        text.textContent=label('alertPhone');host.append(text);
      }
      return;
    }
    const push=root.WFPush,words=root.WFCallPushStatus;
    if(!push?.getSnapshot||!push.subscribe||!words?.text)return;
    const status=node('span'),control=action('push',send,'');
    status.setAttribute('role','status');
    text.append(status,control);host.append(text);
    let running=false,queued=false,failed=false;
    function command(s){
      if(!s?.owner||s.busy||running)return '';
      if(s.status==='enabled'&&s.bound&&s.canTest&&!queued)return 'test';
      if(s.status==='ready'&&s.canEnable)return 'enable';
      return ['denied','updating','error','unavailable','offline'].includes(s.status)?'refresh':'';
    }
    function paint(){
      const s=push.getSnapshot();
      text.hidden=!current()||!s?.owner;
      if(text.hidden)return;
      if(!s.bound)queued=false;
      const op=command(s);
      const hint={ready:'alertReady',denied:'alertDenied',install:'alertInstall',offline:'offline'};
      const line=hint[s.status]?label(hint[s.status]):
        words.text(s.status==='updating'||s.status==='enabled'&&!s.bound?'error':s.status);
      status.textContent=[line,queued?words.text('testQueued'):failed?words.text('failed'):''].filter(Boolean).join(' ');
      if(op){control.textContent=words.text(op==='refresh'?'retry':op);control.dataset.pushAction=op;}
      control.hidden=(!op&&!s.busy&&!running)||!control.textContent;
      control.disabled=!op;
    }
    async function send(event){
      if(!event.isTrusted||!current()||doc.hidden||!control.isConnected||control.closest('[hidden]'))return;
      const op=command(push.getSnapshot());
      if(!op||control.dataset.pushAction!==op||!push[op])return;
      running=true;failed=false;paint();
      try{
        await push[op]();
        if(!current())return;
        const state=push.getSnapshot();
        queued=op==='test'&&state.canTest&&state.feedback==='testQueued';
        failed=op==='test'?!queued:state.feedback==='failed';
      }catch{failed=true;}
      finally{running=false;if(current())paint();}
    }
    const unsubscribe=push.subscribe(paint);
    signal.addEventListener('abort',unsubscribe,{once:true});paint();
    return paint;
  }
  function mount({slot,client,key,icon,button,t,employeeId}){
    if(!available()||owner()?.key!==key)return null;
    const stop=new AbortController();
    const current=()=>!stop.signal.aborted&&root.navigator.onLine!==false&&owner()?.key===key&&slot.isConnected;
    const guard=()=>{if(!current())throw Error('ACCESS_DENIED');};
    const request=(op,params,signal=stop.signal)=>client.request('workerDevices.'+op,params,{authenticated:true,signal,assertAuthorized:guard});
    const panel=node('section','wf-worker-devices'),tools=node('div','wf-worker-header');
    const main=node('div','wf-worker-grid'),requests=node('section','wf-worker-list'),settings=node('section','wf-worker-settings');
    const feedback=node('p','wf-sub-feedback'),review=node('div','wf-worker-review');
    feedback.setAttribute('role','status');feedback.tabIndex=-1;
    const reload=button('refresh','refresh',()=>load('',true),true);
    const title=node('h3','',label('pending'));
    const queue=node('div','wf-worker-queue');
    const count=node('span','wf-worker-badge'),jump=action('account',()=>{
      if(!current()||main.hidden||!review.hidden)return;
      const target=settings.querySelector('input[type=search],select');
      target?.focus({preventScroll:true});settings.scrollIntoView({block:'start',behavior:'instant'});
    });
    jump.classList.add('wf-worker-jump');jump.prepend(icon('users'));jump.hidden=true;
    count.hidden=true;title.append(count);title.setAttribute('aria-live','polite');
    const updateCount=n=>{count.hidden=false;count.textContent=String(n);};
    queue.append(requests,jump);tools.append(icon('device'),title,reload);main.append(queue,settings);
    review.hidden=true;panel.append(tools,feedback,main,review);slot.append(panel);
    active=panel;refresh();
    const updateNotifications=notifications(queue,current,stop.signal);
    let reading,writing=false,timer,selected=employeeId,draft,queued=false,nextPoll=0,resuming=false;
    let requestSignature='',workerSignature='',query='';
    function cancelRead(){
      reading?.abort();reading=null;reload.disabled=false;
    }
    const time=iso=>new Intl.DateTimeFormat(language(),{numberingSystem:'latn',dateStyle:'short',timeStyle:'short'}).format(new Date(iso));
    const person=row=>{
      const name=node('span','wf-worker-name');
      name.append(node('bdi','',row.name));
      if(row.username){const handle=node('bdi','wf-worker-handle','@'+row.username);handle.dir='ltr';name.append(handle);}
      return name;
    };
    function idle(){
      const empty=node('p','wf-worker-empty',label('none'));empty.prepend(icon('yes'));requests.append(empty);
    }
    function details(row){
      const info=node('div','wf-worker-details');
      const code=node('bdi','wf-worker-code',row.id.slice(0,6).toUpperCase());code.dir='ltr';
      const remaining=node('bdi','wf-worker-time');remaining.dir='ltr';remaining.setAttribute('role','timer');
      remaining.dataset.until=Date.parse(row.expiresAt);remaining.title=label('expires')+' · '+time(row.expiresAt);
      const timing=node('small','wf-worker-deadline',label('remaining')+' ');
      timing.append(remaining);
      const identity=node('div','wf-worker-identity'),device=node('bdi','wf-worker-device',row.deviceLabel);
      identity.append(icon('device'),person(row));
      const verification=node('div','wf-worker-check'),pin=node('small','wf-worker-pin',label('deviceCode'));
      pin.append(code);verification.append(pin,timing);
      info.append(identity,device,verification);
      return info;
    }
    // One foreground clock for every visible request and the slower queue refresh.
    function schedule(){
      clearTimeout(timer);
      if(doc.hidden||!current()||writing||resuming)return;
      const now=Date.now();
      let delay=Infinity,expired=false;
      for(const clock of (review.hidden?requests:review).querySelectorAll('.wf-worker-time')){
        const left=Number(clock.dataset.until)-now;
        if(left<=0){
          if(!review.hidden){load(label('stale'));return;}
          clock.closest('article').remove();expired=true;continue;
        }
        delay=Math.min(delay,left,1000);
        const seconds=Math.ceil(left/1000);
        clock.toggleAttribute('data-urgent',seconds<=60);
        clock.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      }
      if(expired){
        requestSignature='';
        updateCount(requests.childElementCount);
        jump.hidden=requests.childElementCount<2||!settings.querySelector('select');
        if(!requests.childElementCount)idle();
      }
      if(review.hidden&&!reading){
        if(queued||now>=nextPoll){load('',true);return;}
        delay=Math.min(delay,nextPoll-now);
      }
      if(Number.isFinite(delay))timer=setTimeout(schedule,delay);
    }
    function ask(op,row,mode,trigger){
      if(!current()||writing||resuming||!review.hidden||doc.hidden||!main.contains(trigger)||main.hidden)return;
      if(reading){queued=true;cancelRead();}
      if(op!=='policy'&&!valid(row)){load(label('stale'));return;}
      clearTimeout(timer);feedback.textContent='';main.hidden=true;tools.hidden=true;
      review.hidden=false;
      const back=button('cancel','close',()=>{
        if(writing||!review.contains(back))return;
        review.replaceChildren();review.hidden=true;tools.hidden=false;main.hidden=false;
        trigger.focus();schedule();
      });
      const confirm=action('confirm',async()=>{
        if(writing||resuming||!current()||review.hidden||!review.contains(confirm)||doc.hidden)return;
        if(op!=='policy'&&!valid(row)){load(label('stale'));return;}
        writing=true;clearTimeout(timer);confirm.disabled=back.disabled=true;feedback.textContent=t('sending');
        const params=op==='policy'?{accountId:row.accountId,mode,expectedMode:row.mode}:{requestId:row.id};
        let message;
        try{
          const result=await request(op,{...params,confirmed:true});
          if(result?.ok!==true)throw Error('INVALID_RESPONSE');
          message=label(op==='policy'?'saved':op==='approve'?'approved':'rejected');
        }catch(e){
          message=e.code==='DEVICE_LIMIT_REACHED'?t('quota'):e.code==='RATE_LIMITED'?t('slow'):e.code==='SUBSCRIPTION_EXPIRED'?t('inactive'):
            ['CONFLICT','ACCESS_DENIED','APP_ACCESS_DENIED','DEVICE_SINGLE_ONLY'].includes(e.code)?label('stale'):label('unknown');
        }
        // Always reconcile with a fresh read. Never automatically replay an approval.
        if(!stop.signal.aborted)await root.WFAccountAccess.whenRevalidated?.();
        writing=false;
        if(op==='policy'){draft=null;workerSignature='';}
        if(current()){await load(message);if(current())feedback.focus();}
      });
      const actions=node('div','wf-sub-actions');actions.append(back,confirm);
      const heading=node('h3','wf-worker-section',label(op==='policy'?mode:op));
      heading.prepend(icon(op==='policy'?'sliders':op==='approve'?'yes':'close'));
      heading.id='wfWorkerReviewTitle';review.setAttribute('aria-labelledby',heading.id);review.setAttribute('role','group');
      review.append(heading,op==='policy'?person(row):details(row));
      if(op==='approve')review.append(node('strong','',label('compare')));
      review.append(node('p','',label(op==='policy'?mode+'Help':op==='approve'?'allowHelp':'denyHelp')),actions);
      slot.scrollTop=0;back.focus();root.WFNavigationMotion?.reveal(review);schedule();
    }
    function drawRequests(rows){
      requests.replaceChildren();
      updateCount(rows.length);
      for(const row of rows){
        const card=node('article','wf-worker-card'),actions=node('div','wf-sub-actions');
        card.dataset.markMotion='card';
        const info=details(row);info.id='wfWorkerRequest'+requests.childElementCount;
        for(const command of ['reject','approve']){
          const b=action(command,()=>ask(command,row,null,b));b.setAttribute('aria-describedby',info.id);
          b.prepend(icon(command==='approve'?'yes':'close'));actions.append(b);
        }
        card.append(info,actions);requests.append(card);
      }
      if(!rows.length)idle();
    }
    function drawWorkers(workers){
      const focused=doc.activeElement===settings.querySelector('input[type=search]');
      settings.replaceChildren();
      if(!workers.length){query='';settings.append(node('p','',label('empty')));return;}
      const heading=node('h3','wf-worker-section',label('account')),picker=node('select');
      heading.append(node('span','wf-worker-badge',workers.length));heading.prepend(icon('users'));
      heading.id='wfWorkerPickerTitle';settings.append(heading);
      const labelEl=node('div','wf-sub-picker');
      labelEl.append(picker);picker.dataset.deviceWorker='';picker.setAttribute('aria-labelledby',heading.id);
      for(const row of workers)picker.add(new Option(row.name+' · @'+row.username,row.accountId));
      // A missing target must not silently select a different worker's policy.
      if(selected!==undefined)picker.value=selected;
      const form=node('div','wf-worker-policy');
      function choose(){
        selected=picker.value;
        const row=workers.find(item=>item.accountId===selected);
        form.replaceChildren();
        if(!row)return;
        const group=node('fieldset'),desc=node('p','wf-worker-desc');
        const controls=node('div','wf-sub-actions');
        const save=action('save',()=>ask('policy',row,mode,save));
        let mode=draft?.id===row.accountId&&draft.initial===row.mode?draft.mode:row.mode;
        group.append(node('legend','',label('policy')));
        for(const value of ['manual','approval','single']){
          const radio=node('input'),choice=node('label');
          radio.type='radio';radio.name='wf-device-policy';radio.value=value;radio.checked=value===mode;
          radio.onchange=()=>{
            mode=value;draft=mode===row.mode?null:{id:row.accountId,initial:row.mode,mode};
            save.disabled=!draft;desc.textContent=label(value+'Help');
          };
          choice.append(radio,node('span','',label(value)));group.append(choice);
        }
        save.disabled=mode===row.mode;controls.append(save);desc.textContent=label(mode+'Help');
        desc.id='wfWorkerPolicyHelp';desc.setAttribute('aria-live','polite');
        group.setAttribute('aria-describedby',desc.id);
        const summary=node('div','wf-worker-summary');
        if(typeof row.primaryBound==='boolean'){
          const primary=node('small','',label(row.primaryBound?'primary':'unbound'));
          primary.prepend(icon('device'));summary.append(primary);
        }
        const extra=node('small','',label('count'));extra.append(node('bdi','wf-worker-badge',row.pairedCount));
        summary.append(extra);form.append(summary,group,desc,controls);
      }
      picker.onchange=()=>{draft=null;choose();};
      // Search only the current authorized list. Do not change a policy target
      // until the owner explicitly selects an employee.
      if(workers.length>5||query){
        const box=node('div','wf-worker-search'),input=node('input'),results=node('div','wf-worker-results');
        const status=node('small','wf-worker-matches');
        input.type='search';input.autocomplete='off';input.spellcheck=false;input.dataset.wfNativeKeyboard='';
        input.placeholder=label('search');input.setAttribute('aria-label',label('search'));input.value=query;
        status.setAttribute('role','status');
        box.append(icon('search'),input);settings.append(box,status,results);
        const normal=s=>String(s).trim().toLocaleLowerCase(language()).normalize('NFKD').replace(/\p{M}|ـ/gu,'');
        function filter(){
          query=input.value;
          const term=normal(query);results.replaceChildren();status.textContent='';
          form.hidden=labelEl.hidden=!!term;results.hidden=!term;
          if(!term)return;
          const matches=workers.filter(row=>normal(row.name+' @'+row.username).includes(term));
          status.textContent=matches.length?label('results')+' · '+matches.length:label('noMatch');
          for(const row of matches){
            const pick=action('account',()=>{
              if(!current()||!results.contains(pick)||writing||resuming||doc.hidden)return;
              if(picker.value!==row.accountId){picker.value=row.accountId;draft=null;choose();}
              input.value='';filter();picker.focus();
            },'');
            pick.append(person(row));results.append(pick);
          }
        }
        input.oninput=filter;
        input.onkeydown=event=>{
          if(event.key==='Escape'&&input.value){event.preventDefault();event.stopPropagation();input.value='';filter();}
        };
        filter();
        if(focused)input.focus({preventScroll:true});
      }
      settings.append(labelEl,form);choose();
    }
    async function load(message='',background=false){
      if(!current()||reading||writing||background&&(doc.hidden||!review.hidden))return;
      const read=reading=new AbortController();
      queued=false;reload.disabled=true;
      if(!background){
        feedback.textContent=message||t('loading');review.hidden=true;review.replaceChildren();
        tools.hidden=false;main.hidden=true;slot.scrollTop=0;
      }
      schedule();
      try{
        const data=await request('list',{},read.signal);
        if(reading!==read||!current()||!review.hidden)return;
        if(!Array.isArray(data?.workers)||!Array.isArray(data.requests))throw Error('INVALID_RESPONSE');
        const rows=data.requests.filter(valid);
        const nextRequests=JSON.stringify(rows),nextWorkers=JSON.stringify(data.workers);
        if(requestSignature!==nextRequests){
          drawRequests(rows);requestSignature=nextRequests;
        }
        if(workerSignature!==nextWorkers){
          // Carry an unsaved choice only while its original employee and policy still match.
          if(draft&&!data.workers.some(row=>row.accountId===draft.id&&row.mode===draft.initial)){
            draft=null;message=message||label('stale');
          }
          drawWorkers(data.workers);workerSignature=nextWorkers;
        }
        jump.hidden=rows.length<2||!data.workers.length;
        main.hidden=false;feedback.textContent=message;updateNotifications?.();
      }catch{
        if(reading===read&&current()){
          feedback.textContent=[message,label('offline')].filter(Boolean).join(' ');main.hidden=true;
        }
      }finally{
        if(reading===read){
          reading=null;reload.disabled=false;nextPoll=Date.now()+45000;schedule();
        }
      }
    }
    refreshPanel=()=>{queued=true;schedule();};
    const resume=async()=>{
      if(doc.hidden){
        resuming=true;clearTimeout(timer);cancelRead();return;
      }
      await root.WFAccountAccess.whenRevalidated?.();
      if(!current()||doc.hidden)return;
      const recheck=resuming&&!review.hidden&&!writing;
      resuming=false;
      // Another owner may have answered during a device lock. Never restore a live confirm button.
      if(recheck)load(label('resumeReview'));
      else refreshPanel();
    };
    doc.addEventListener('visibilitychange',resume,{signal:stop.signal});
    root.addEventListener('online',resume,{signal:stop.signal});
    load();
    return ()=>{
      stop.abort();cancelRead();clearTimeout(timer);slot.replaceChildren();active=null;refreshPanel=null;refresh();
    };
  }
  root.WFWorkerDevices=Object.freeze({watch,mount,available,singleMessage:()=>label('blocked'),
    open:()=>available()&&reviewDevices(),
    refresh:()=>alertArrived?.()});
})(window);
