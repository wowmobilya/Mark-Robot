/* Founder-only intake. Provisioning, verification and rejection all need explicit review. */
(()=>{
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const labels={
    title:['طلبات الاشتراك والوصول','Subscription and access requests','Abonelik ve erişim istekleri','Demandes d’abonnement et d’accès','Заявки на подписку и доступ'],
    alerts:['التنبيهات','Notifications','Bildirimler','Notifications','Уведомления'],
    owners:['تفعيل المالك','Owner activation','Sahip etkinleştirme','Activation du propriétaire','Активация владельца'],
    support:['رسائل الدعم','Support inbox','Destek kutusu','Messages du support','Обращения в поддержку'],
    history:['الطلبات المقبولة','Approved requests','Onaylanan istekler','Demandes approuvées','Одобренные заявки'],
    latest:['أحدث طلب','Latest request','Son istek','Dernière demande','Последняя заявка'],
    attention:['طلبات بانتظار مراجعتك','Requests awaiting your review','İncelemenizi bekleyen istekler','Demandes à examiner','Заявки на рассмотрении'],
    setup:['فتح إعداد المالك','Open owner setup','Sahip kurulumunu aç','Configurer le propriétaire','Настроить владельца'],
    inviteHint:['إذا فقدت الدعوة، تحقّق من هوية المالك وحالة الحساب قبل إصدار دعوة جديدة. ستُلغى الدعوة السابقة.','Lost the invitation? Verify the owner and account status first. Issuing a new invitation cancels the old one.','Davet kayıpsa önce sahibi ve hesap durumunu doğrulayın. Yeni davet eskisini iptal eder.','Invitation perdue ? Vérifiez le propriétaire et le compte. Une nouvelle invitation annule la précédente.','Если приглашение утеряно, проверьте владельца и статус счёта. Новое приглашение отменит предыдущее.'],
    missing:['لم نجد هذا الطلب في الصفحات الأخيرة. راجع القوائم حسب الحالة.','This request was not in recent pages. Check the lists by status.','Bu istek son sayfalarda yok. Durum listelerini kontrol edin.','Demande absente des pages récentes. Consultez les listes par statut.','На последних страницах заявки нет. Проверьте списки по статусу.'],
    finish:['أكمل المراجعة المفتوحة أو أغلقها أولًا.','Finish or close the open review first.','Önce açık incelemeyi tamamlayın veya kapatın.','Terminez ou fermez d’abord la demande ouverte.','Сначала завершите или закройте открытое рассмотрение.'],
    stale:['آخر عدد معروف','Last known count','Son bilinen sayı','Dernier nombre connu','Последнее известное число'],
    pending:['بانتظارك','Pending','Bekleyen','En attente','На рассмотрении'],
    approved:['مقبولة','Approved','Onaylanan','Approuvées','Одобрены'],
    rejected:['مرفوضة','Rejected','Reddedilen','Refusées','Отклонены'],
    renew:['تجديد الاشتراك','Renewal','Yenileme','Renouvellement','Продление'],
    new:['شركة جديدة','New company','Yeni şirket','Nouvelle entreprise','Новая компания'],
    access:['إتاحة تطبيق','App access','Uygulama erişimi','Accès à une application','Доступ к приложению'],
    empty:['لا توجد طلبات هنا.','No requests here.','Burada istek yok.','Aucune demande.','Нет заявок.'],
    loading:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    error:['لم يصل تأكيد من الخادم. حدّث للتحقق.','Unconfirmed. Refresh to verify.','Onay alınamadı. Yenileyin.','Non confirmé. Actualisez pour vérifier.','Нет подтверждения. Обновите данные.'],
    inactive:['تحقّق من تفعيل الباقة ومنح الإذن المطلوب أولًا.','Check the active plan and requested permissions first.','Önce paketi ve izinleri kontrol edin.','Vérifiez le forfait et les droits demandés.','Сначала проверьте тариф и права.'],
    processed:['عولج الطلب. حدّث القائمة.','Already reviewed. Refresh the list.','İstek incelendi. Listeyi yenileyin.','Demande traitée. Actualisez.','Заявка уже рассмотрена. Обновите список.'],
    submitted:['تم تحديث الطلب','Request updated','İstek güncellendi','Demande mise à jour','Заявка обновлена'],
    next:['التالي','Next','Sonraki','Suivant','Далее'],
    prev:['السابق','Previous','Önceki','Précédent','Назад'],
    company:['تطبيقات الشركة والأدوار','Company apps and roles','Şirket uygulamaları ve roller','Applications et rôles','Приложения и роли'],
    plan:['إدارة الاشتراك','Manage subscription','Aboneliği yönet','Gérer l’abonnement','Управление подпиской'],
    verify:['تحقق من التنفيذ واقبل','Verify and approve','Doğrula ve onayla','Vérifier et approuver','Проверить и одобрить'],
    reject:['رفض الطلب','Reject request','Reddet','Refuser','Отклонить'],
    create:['إنشاء الشركة وتجهيز دعوة المالك','Create company and owner invitation','Şirket ve sahip daveti oluştur','Créer l’entreprise et l’invitation','Создать компанию и приглашение'],
    createDevice:['مراجعة تفويض المالك','Review owner access','Sahip yetkisini incele','Vérifier les droits du propriétaire','Проверить права владельца'],
    device:['إرسال إعداد الحساب إلى جهاز الطلب','Send account setup to the requesting device','Hesap kurulumunu talebin geldiği cihaza gönder','Envoyer la configuration sur l’appareil demandeur','Отправить настройку аккаунта на устройство заявителя'],
    deviceHint:['يُكمل المالك الإعداد من التطبيق نفسه على هذا الجهاز. ألغِ التحديد لتسليم دعوة برمز QR.','The owner completes setup in the same app on that device. Uncheck to share a QR invitation instead.','Şirket sahibi kurulumu aynı cihazdaki uygulamada tamamlar. QR kodlu davet için işareti kaldırın.','Le propriétaire termine la configuration dans la même application sur cet appareil. Décochez pour partager un code QR.','Владелец завершит настройку в том же приложении на своём устройстве. Снимите отметку для приглашения по QR-коду.'],
    identity:['تحقّق من هوية مقدّم الطلب وملكيته للشركة عبر وسيلة موثوقة.','Verify the applicant’s identity and company ownership through a trusted channel.','Güvenilir bir kanaldan başvuranın kimliğini ve şirket sahibi olduğunu doğrulayın.','Vérifiez par un moyen fiable l’identité du demandeur et son statut de propriétaire.','Проверьте личность заявителя и право собственности на компанию по надёжному каналу.'],
    authority:['بموافقتك تُنشأ الشركة ويحصل صاحب الطلب على صلاحيات المالك فور إنشاء بيانات الدخول، دون موافقة ثانية.','Approval creates the company and grants the applicant owner access as soon as they set up sign-in, without a second approval.','Onayınızla şirket oluşturulur. Başvuran, giriş bilgilerini oluşturduğu anda ikinci onay olmadan sahip yetkilerini alır.','Votre accord crée l’entreprise. Dès qu’il crée ses identifiants, le demandeur obtient les droits de propriétaire sans autre approbation.','Одобрение создаёт компанию. Заявитель получит права владельца сразу после создания данных для входа, без повторного одобрения.'],
    authorize:['تحقّقت وأفوّض المالك','Verified · Authorize owner','Doğruladım, yetki ver','Identité vérifiée · Autoriser','Проверено · Дать права владельца'],
    qr:['مشاركة دعوة المالك برمز QR','Share a QR invitation with the owner','Sahiple QR kodlu davet paylaş','Partager une invitation par code QR avec le propriétaire','Передать владельцу приглашение по QR-коду'],
    delivered:['تمّ تفويض المالك. الإعداد متاح على جهاز الطلب.','Owner access authorized. Setup is available on the requesting device.','Sahip yetkisi onaylandı. Kurulum, talebin geldiği cihazda hazır.','Droits du propriétaire accordés. Configuration disponible sur l’appareil demandeur.','Доступ владельца одобрен. Настройка доступна на устройстве заявителя.'],
    unconfirmed:['أُنشئت الشركة. تعذّر تأكيد التفويض أو تسليم الإعداد. تحقّق من حالة المالك.','Company created. Authorization or delivery could not be confirmed. Check owner setup.','Şirket oluşturuldu. Yetki veya teslimat doğrulanamadı. Sahip kurulumunu kontrol edin.','Entreprise créée. Autorisation ou envoi non confirmé. Vérifiez la configuration du propriétaire.','Компания создана. Не удалось подтвердить доступ или доставку. Проверьте настройки владельца.'],
    validUntil:['مهلة إكمال الإعداد حتى','Complete setup by','Son kurulum tarihi','Configuration à terminer avant le','Завершить настройку до'],
    dismiss:['إغلاق','Dismiss','Kapat','Fermer','Закрыть'],
    caution:['تحقق من هوية مقدم الطلب قبل مشاركة دعوة المالك معه. يظل دخول المالك بانتظار موافقتك.','Verify the applicant before sharing the owner invitation. Owner sign-in needs your approval.','Davetten önce başvuranı doğrulayın. Sahip girişi onayınızı gerektirir.','Vérifiez le demandeur avant de partager l’invitation. La connexion nécessite votre approbation.','Проверьте заявителя до передачи приглашения. Вход владельца требует вашего одобрения.'],
    renewNote:['احفظ مدة الاشتراك أولًا، ثم تحقّق واقبل الطلب.','Save the new term first, then verify and approve.','Önce yeni süreyi kaydedin, ardından onaylayın.','Enregistrez la période avant de vérifier et approuver.','Сохраните новый срок, затем проверьте и одобрите.'],
    extend:['أضف مدة الباقة إلى الرصيد المتبقي','Extend from the later of today or expiry','Kalan süreye paket süresini ekle','Ajouter une période au temps restant','Добавить период к оставшемуся сроку'],
    confirm:['تأكيد','Confirm','Onayla','Confirmer','Подтвердить'],
    cancel:['رجوع','Back','Geri','Retour','Назад']
  };
  const word=(lang,key)=>labels[key][languages.indexOf(lang)]||labels[key][1];
  const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
  const node=(tag,txt,cls,icon)=>{
    const el=document.createElement(tag);
    if(tag==='button')el.type='button';
    if(txt!=null)el.textContent=txt;
    if(cls)el.className=cls;
    if(icon)window.WFAdminEmoji?.mark(el,icon);
    return el;
  };
  function renewal({expiry,plans,select,state,language,localDate}){
    const add=node('button',word(language,'extend'),'sr-extend','plus');
    const days=()=>Number(plans.find(p=>p.id===select.value)?.durationDays);
    function render(){add.hidden=!(Number.isInteger(days())&&days()>0&&days()<=36500);}
    add.onclick=()=>{
      const time=Math.max(Date.now(),Date.parse(state.expiresAt)||0);
      expiry.value=localDate(new Date(time+days()*86400000));
      expiry.dispatchEvent(new Event('input',{bubbles:true}));expiry.focus();
    };
    select.addEventListener('change',render);expiry.parentElement.after(add);render();
  }
  // The header bell normally opens support. Keep its native destination for
  // modified clicks and when the founder inbox could not be verified.
  function notifications({inbox,home,t,language,live,signal,open,refresh}){
    if(!inbox)return;
    const original=inbox.title,menu=node('nav',null,'sr-notices'),badge=node('span',null,'sr-badge');
    menu.id='sr-notices';menu.hidden=badge.hidden=true;
    menu.setAttribute('aria-label',t('alerts'));badge.setAttribute('aria-hidden','true');
    inbox.append(badge);inbox.after(menu);
    const link=(key,hash,icon)=>{
      const a=node('a',null,'sr-notice',icon);a.href=hash;
      a.append(node('span',t(key)));menu.append(a);return a;
    };
    const pending=link('title','#requests','plan'),latest=link('latest','#requests','eye');
    const accepted=link('history','#requests/approved','check'),owners=link('owners','#home','key'),support=link('support','#support','support');
    for(const a of [pending,owners,support])a.append(node('bdi'));
    const ownerBox=document.querySelector('#content .platform-owner-alerts');
    const activation=ownerBox?.querySelector('.platform-owner-count'),messages=document.querySelector('#content .platform-support-count');
    let known=false,total=0,stale=false;
    function draw(){
      if(!live()||!known)return;
      const number=n=>n.toLocaleString(language);
      const update=(a,n)=>{a.lastChild.textContent=Number.isSafeInteger(n)?number(n):'—';};
      update(pending,total);
      update(owners,activation&&!activation.hidden?Number(activation.textContent):null);
      update(support,Number(messages?.dataset.unread));
      owners.hidden=!ownerBox;
      badge.hidden=!total;badge.textContent=total>99?'99+':number(total);
      const description=[t('alerts'),t('title'),number(total),stale?t('stale'):''].filter(Boolean).join(' · ');
      inbox.title=description;inbox.setAttribute('aria-label',description);
      pending.firstElementChild.textContent=t('title')+(stale?' · '+t('stale'):'');
    }
    const watcher=new MutationObserver(draw);
    for(const el of [activation,messages])if(el)watcher.observe(el,{attributes:true,childList:true});
    function close(){menu.hidden=true;if(known)inbox.setAttribute('aria-expanded','false');}
    inbox.addEventListener('click',e=>{
      if(!known||!live()||e.defaultPrevented||e.button||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;
      e.preventDefault();
      if(!menu.hidden){close();return;}
      menu.hidden=false;inbox.setAttribute('aria-expanded','true');
      pending.focus({preventScroll:true});window.WFNavigationMotion?.reveal?.(menu);refresh();
    },{signal});
    menu.onclick=e=>{
      const a=e.target.closest('a');
      if(!a||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;
      close();
      if(a===owners&&ownerBox){
        ownerBox.open=true;
        requestAnimationFrame(()=>{if(live()&&!home.hidden)ownerBox.querySelector('summary')?.focus();});
      }else if(a!==support&&a.hash===location.hash){
        e.preventDefault();open(a===accepted?'approved':a===latest?a.hash.split('/')[1]:undefined);
      }
    };
    const outside=e=>{if(!menu.hidden&&!menu.contains(e.target)&&!inbox.contains(e.target))close();};
    document.addEventListener('pointerdown',outside,{signal});
    document.addEventListener('focusin',outside,{signal});
    document.addEventListener('keydown',e=>{
      if(!menu.hidden&&e.key==='Escape'){e.preventDefault();close();inbox.focus({preventScroll:true});}
    },{signal});
    window.addEventListener('hashchange',close,{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)close();},{signal});
    signal.addEventListener('abort',()=>{
      watcher.disconnect();menu.remove();badge.remove();
      inbox.removeAttribute('aria-controls');inbox.removeAttribute('aria-expanded');
      inbox.title=original;inbox.setAttribute('aria-label',original);
    },{once:true});
    return (n,id,outdated)=>{
      known=true;total=n;stale=outdated;
      inbox.setAttribute('aria-controls',menu.id);inbox.setAttribute('aria-expanded',String(!menu.hidden));
      latest.hidden=!id;latest.href=id?'#requests/'+id:'#requests';draw();
    };
  }
  function mount({plansBox,home,inbox,request,language,current,inviteCode,showInvite,openSubscription}){
    const t=k=>word(language,k);
    const box=node('div',null,'sr-inbox'),head=node('div',null,'sr-top'),tabs=node('div',null,'sr-tabs');
    const items=node('div',null,'sr-items'),status=node('div',null,'sr-status'),pages=node('div',null,'sr-actions');
    const reload=node('button',t('refresh'),'sr-refresh','refresh'),count=node('bdi');
    const shortcut=node('a',null,'sr-shortcut','notification'),copy=node('span'),subtitle=node('small',t('attention'));
    copy.append(node('strong',t('title')),subtitle);
    shortcut.href='#requests';shortcut.hidden=true;shortcut.append(copy,count);home.prepend(shortcut);
    count.setAttribute('aria-live','polite');box.tabIndex=-1;
    status.setAttribute('role','status');box.dataset.markMotion='card';
    const receipt=node('section',null,'sr-receipt');
    receipt.hidden=true;receipt.tabIndex=-1;receipt.setAttribute('role','status');
    head.append(node('h3',t('title'),null,'plan'),reload);box.append(head,tabs,receipt,status,items,pages);plansBox.before(box);
    let state='pending',offset=0,busy=false,alive=true,stamp=0,timer,reading=false,queued=false,lastPending,route,signature='';
    const stop=new AbortController(),signal=stop.signal;
    const reviewCodes=new Map(),mounted=new Set();
    const live=()=>alive&&box.isConnected&&current();
    const bell=notifications({inbox,home,t,language,live,signal,open,refresh:pulse});
    function notify(data,stale=false){
      if(!data)return;
      const value=data.total.toLocaleString(language);
      if(count.textContent!==value)count.textContent=value;
      shortcut.hidden=!data.total;subtitle.textContent=t(stale?'stale':'attention');
      bell?.(data.total,data.latest,stale);
    }
    for(const key of ['pending','approved','rejected']){
      const tab=node('button',t(key));tab.dataset.filter=key;
      tab.onclick=()=>{if(busy||!live())return;state=key;offset=0;load();};tabs.append(tab);
    }
    shortcut.onclick=()=>{if(location.hash==='#requests')open();};
    function clearRows(){for(const m of mounted)m.dispose();mounted.clear();items.replaceChildren();pages.replaceChildren();}
    function lock(value){
      busy=value;reload.disabled=value;box.setAttribute('aria-busy',String(value));
      items.inert=pages.inert=value;
      for(const tab of tabs.children){tab.disabled=value;tab.setAttribute('aria-pressed',String(tab.dataset.filter===state));}
    }
    function deliveryReceipt(row,result,title,requested){
      const expires=typeof result.expiresAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(result.expiresAt)?Date.parse(result.expiresAt):NaN;
      const delivered=requested&&result.deliveredToDevice===true&&result.ownerAuthorized===true&&Number.isFinite(expires)&&expires>Date.now();
      const heading=node('strong',t(delivered?'delivered':'unconfirmed'),null,delivered?'check':'warning');
      const company=node('div'),actions=node('div',null,'sr-actions');
      company.append(node('bdi',row.companyName),' · ',node('bdi',title));
      receipt.replaceChildren(heading,company);
      if(delivered){
        const date=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'}).format(expires);
        const line=node('small',t('validUntil')+' '),time=node('time',date);
        time.dateTime=result.expiresAt;line.append(time);receipt.append(line);
      }
      const link=node('a',t('setup'),'sr-link','key'),dismiss=node('button',t('dismiss'));
      link.href='#company/'+result.workspaceId+'/activation';
      dismiss.onclick=()=>{receipt.hidden=true;receipt.replaceChildren();reload.focus();};
      actions.append(link,dismiss);receipt.append(actions);receipt.hidden=false;
      if(!plansBox.parentElement.hidden){
        receipt.focus({preventScroll:true});receipt.scrollIntoView({block:'center',behavior:'instant'});
        window.WFNavigationMotion?.reveal?.(receipt);
      }
    }
    function entry(row){
      const card=node('details',null,'sr-card'),label=node('summary'),info=node('span',null,'sr-info'),content=node('div',null,'sr-detail');
      card.dataset.request=row.id;
      const app=window.WFPlatformCatalog?.find(a=>a.id===row.app);
      const title=app?.names[languages.indexOf(language)]||row.app;
      if(app?.icon){const icon=node('img');icon.src=app.icon;icon.width=38;icon.height=38;icon.alt='';label.append(icon);}
      info.append(node('bdi',row.companyName),node('small',t(row.kind)+' · '+title));
      label.append(info,node('time',new Date(row.createdAt).toLocaleDateString(language,{day:'numeric',month:'short'})));
      const persona=node('div',null,'sr-person');
      persona.append(node('bdi',[row.name,row.username&&'@'+row.username].filter(Boolean).join(' · ')));
      if(row.contact){const contact=node('bdi',row.contact);contact.dir='ltr';persona.append(contact);}
      persona.append(node('small',new Date(row.createdAt).toLocaleString(language)));
      content.append(persona);card.append(label,content);items.append(card);
      let built=false;
      card.ontoggle=()=>{
        if(!card.open){content.querySelector('.sr-review')?.replaceChildren();return;}
        if(built||!live())return;
        built=true;window.WFNavigationMotion?.reveal?.(content);
        if(state!=='pending'){
          if(row.kind==='new'&&state==='approved'&&uuid(row.workspaceId)){
            const link=node('a',t('setup'),'sr-link','key');
            link.href='#company/'+row.workspaceId+'/activation';
            content.append(link,node('p',t('inviteHint'),'sr-hint'));
          }
          return;
        }
        const panel=node('div',null,'sr-work'),actions=node('div',null,'sr-actions'),out=node('div',null,'sr-feedback'),review=node('div',null,'sr-review');
        out.setAttribute('role','status');content.append(panel,actions,review,out);
        const action=node('button',t(row.kind==='new'?'create':'verify'),'sr-primary','check');
        const reject=node('button',t('reject'),'sr-reject','stop');
        let selection,form,device;
        if(row.kind==='new'){
          form=node('form');form.onsubmit=e=>{e.preventDefault();action.click();};
          selection=window.WFCompanyCreatePlan.mount({form,request,language});
          const mode=form.querySelector('select');mode.required=true;
          form.addEventListener('input',()=>review.replaceChildren());
          const notice=node('p',t('caution'));panel.append(notice,form);
          if(row.inApp===true&&[row.name,row.contact,row.companyName].every(value=>typeof value==='string'&&value.trim())){
            const option=node('label',null,'sr-device-option'),copy=node('span');
            device=node('input');device.type='checkbox';device.checked=true;
            const hint=node('small',t('deviceHint'));hint.id='sr-hint-'+row.id;
            device.setAttribute('aria-describedby',hint.id);
            const caption=node('strong',t('device'));caption.id='sr-option-'+row.id;
            device.setAttribute('aria-labelledby',caption.id);
            copy.append(caption,hint);option.append(device,copy);form.append(option);
            const update=()=>{
              notice.textContent=t(device.checked?'identity':'caution');
              action.textContent=t(device.checked?'createDevice':'create');review.replaceChildren();
            };
            device.onchange=update;update();
          }
        }else{
          const url='#company/'+row.workspaceId;
          const link=node('a',t('company'),'sr-link','apps');link.href=url+'/apps/'+row.app;
          const plan=node('a',t('plan'),'sr-link','plan');plan.href=url+'/subscription';
          if(row.kind==='access'){
            const target=node('div');panel.append(target);
            const controls=['showroom','chat','accounting'].includes(row.app)&&window.WFMemberApps?.mount({host:target,workspaceId:row.workspaceId,accountId:row.requesterId,language,request,current:live,canSend:()=>card.open&&!plansBox.parentElement.hidden});
            if(controls)mounted.add(controls);
            panel.append(link,plan);
          }else{
            const editor=node('div');panel.append(node('p',t('renewNote')),editor,plan);
            openSubscription(editor,{id:row.workspaceId,name:row.companyName}).catch(()=>{editor.textContent=t('error');});
          }
        }
        actions.append(action,reject);
        const ask=(decision,button)=>{
          if(!live()||busy||!card.open)return;
          let subscription;
          if(decision==='provision'){
            if(!form.reportValidity())return;
            try{subscription=selection.selection();}catch{out.textContent=t('inactive');return;}
            if(!subscription)return;
          }
          out.textContent='';
          const deliverToDevice=!!subscription&&device?.checked===true;
          const confirm=node('button',t(deliverToDevice?'authorize':'confirm'),'sr-primary','check'),cancel=node('button',t('cancel'));
          const pair=node('div',null,'sr-actions');pair.append(cancel,confirm);
          const heading=node('strong',button.textContent+' · ');heading.append(node('bdi',row.companyName));
          review.replaceChildren(heading);
          if(subscription)review.append(node('div',t(deliverToDevice?'device':'qr'),'sr-route',deliverToDevice?'phone':'key'));
          if(deliverToDevice){
            const recipient=node('div',null,'sr-owner-recipient'),contact=node('bdi',row.contact);
            contact.dir='ltr';recipient.id='sr-recipient-'+row.id;
            recipient.append(node('bdi',row.name),contact,node('small',title));
            const warning=node('div',null,'sr-owner-warning');warning.id='sr-warning-'+row.id;
            warning.append(node('strong',t('identity'),null,'warning'),node('p',t('authority')));
            confirm.setAttribute('aria-describedby',recipient.id+' '+warning.id);
            review.append(recipient,warning);
          }
          review.append(pair);
          cancel.onclick=()=>{review.replaceChildren();button.focus();};
          if(deliverToDevice){
            heading.tabIndex=-1;heading.focus({preventScroll:true});
            review.scrollIntoView({block:'center',behavior:'instant'});
          }else confirm.focus();
          const deadline=Date.now()+60000;
          confirm.onclick=async()=>{
            const guard=()=>live()&&confirm.isConnected&&card.open&&!plansBox.parentElement.hidden&&Date.now()<deadline&&
              (!subscription||deliverToDevice===(device?.checked===true));
            if(busy||!guard()){cancel.click();return;}
            lock(true);out.textContent=t('loading');
            try{
              if(subscription){
                // A device-bound credential must never be reused for a QR invitation.
                if(reviewCodes.get(row.id)?.device!==deliverToDevice)reviewCodes.set(row.id,{token:inviteCode(),device:deliverToDevice});
                const setupToken=reviewCodes.get(row.id).token;
                const result=await request('subscriptionRequests.provision',{id:row.id,setupToken,subscription,...(deliverToDevice?{deliverToDevice:true,authorizeOwner:true}:{})},guard);
                if(result?.id!==row.id||result.state!=='approved'||!uuid(result.workspaceId)||
                   result.subscription?.planId!==subscription.planId||result.subscription.mode!==subscription.mode)throw Error();
                if(!live())return;
                reviewCodes.delete(row.id);
                if(deliverToDevice||result.deliveredToDevice===true||result.ownerAuthorized===true){
                  deliveryReceipt(row,result,title,deliverToDevice);
                  if(items.children.length===1)offset=Math.max(0,offset-30);
                  lock(false);await load(true);
                  return;
                }
                await showInvite({code:setupToken,workspace:result.workspaceId,subscription:result.subscription});
                return;
              }
              const result=await request('subscriptionRequests.review',{decision,id:row.id,...(decision==='approve'?{workspaceId:row.workspaceId}:{})},guard);
              if(result?.id!==row.id||result.state!==(decision==='approve'?'approved':'rejected'))throw Error();
              if(!live())return;
              reviewCodes.delete(row.id);lock(false);
              if(items.children.length===1)offset=Math.max(0,offset-30);
              await load(true);
            }catch(err){
              if(live()&&!revoked(err))out.textContent=t(err.code==='SUBSCRIPTION_NOT_ACTIVE'?'inactive':err.code==='REQUEST_ALREADY_REVIEWED'?'processed':'error');
            }finally{review.replaceChildren();if(live()){lock(false);idle();}}
          };
        };
        action.onclick=()=>ask(row.kind==='new'?'provision':'approve',action);
        reject.onclick=()=>ask('reject',reject);
      };
    }
    const active=()=>items.querySelector('details[open]');
    const cardFor=id=>uuid(id)?items.querySelector('[data-request="'+id+'"]'):null;
    function revoked(err){
      if(!['ACCESS_DENIED','AUTH_REQUIRED','SESSION_REVOKED','ACCOUNT_UNAVAILABLE'].includes(err?.code))return false;
      dispose();return true;
    }
    async function read(filter,start,ticket){
      const result=await request('subscriptionRequests.list',{state:filter,offset:start});
      if(!live()||ticket!==stamp)throw Error();
      if(!Number.isSafeInteger(result.total)||result.total<0||!Array.isArray(result.requests)||result.requests.length>30||
        result.requests.some(r=>!uuid(r?.id)||!['new','access','renew'].includes(r.kind)||r.state!==filter||
        !Number.isFinite(Date.parse(r.createdAt))||!/^[a-z][a-z0-9-]{0,39}$/.test(r.app)||
        r.kind!=='new'&&(!uuid(r.workspaceId)||!uuid(r.requesterId))))throw Error();
      if(filter==='pending'){
        lastPending={total:result.total,latest:start?lastPending?.latest:result.requests[0]?.id};
        notify(lastPending);
      }
      return result;
    }
    function draw(result,changed=false){
      signature=JSON.stringify(result.requests);
      clearRows();for(const row of result.requests)entry(row);
      status.textContent=[changed?t('submitted'):'',result.total?t(state)+' · '+result.total.toLocaleString(language):t('empty')].filter(Boolean).join(' · ');
      for(const delta of [-30,30]){
        if(offset+delta<0||offset+delta>=result.total)continue;
        const btn=node('button',t(delta>0?'next':'prev'));
        btn.onclick=()=>{if(!busy){offset+=delta;load();}};pages.append(btn);
      }
    }
    function focus(card,expand=false){
      if(!live()||plansBox.parentElement.hidden)return;
      if(expand&&card)card.open=true;
      const target=card?.querySelector('summary')||box;
      target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});
    }
    function schedule(){
      clearTimeout(timer);
      if(alive&&!document.hidden)timer=setTimeout(pulse,30000);
    }
    function idle(){
      if(!live()||busy)return;
      if(route){const {id}=route;route=null;open(id);}
      else if(queued){queued=false;pulse();}
    }
    // The bell always reports pending subscriptions, independent of the inbox's
    // active filter. A new count cannot destroy an expanded form or its focus.
    async function pulse(){
      if(!live()||document.hidden||navigator.onLine===false){schedule();return;}
      if(busy||reading){queued=true;return;}
      reading=true;const ticket=stamp;
      try{
        const result=await read('pending',0,ticket);
        if(!live()||ticket!==stamp||busy||state!=='pending'||offset||active()||
          items.contains(document.activeElement)||pages.contains(document.activeElement))return;
        if(signature!==JSON.stringify(result.requests))draw(result);
      }catch(err){
        if(live()&&ticket===stamp&&!revoked(err))notify(lastPending,true);
      }finally{reading=false;schedule();idle();}
    }
    async function load(changed=false,target){
      if(!live()||busy)return;
      const ticket=++stamp;
      lock(true);clearRows();signature='';status.textContent=t('loading');
      try{
        let result=await read(state,offset,ticket);
        if(target&&!result.requests.some(r=>r.id===target)){
          // Resolve older notification links only on explicit navigation. Bounded
          // lookup also covers a request reviewed on a second device.
          search:for(const filter of ['pending','approved','rejected']){
            for(let start=filter==='pending'?30:0;start<(filter==='pending'?90:30);start+=30){
              if(!live())return;
              if(route||plansBox.parentElement.hidden)break search;
              if(filter==='pending'&&start>=lastPending.total)break;
              const page=await read(filter,start,ticket);
              if(page.requests.some(r=>r.id===target)){state=filter;offset=start;result=page;break search;}
            }
          }
        }
        if(!live()||ticket!==stamp)return;
        draw(result,changed);
        if(target&&!cardFor(target))status.textContent=t('missing');
      }catch(err){if(live()&&ticket===stamp&&!revoked(err)){status.textContent=t('error');if(state==='pending')notify(lastPending,true);}}
      finally{if(alive&&ticket===stamp){lock(false);schedule();idle();}}
    }
    async function open(id){
      if(!live()||plansBox.parentElement.hidden||id&&id!=='approved'&&!uuid(id))return;
      if(busy){route={id};return;}
      const filter=id==='approved'?'approved':'pending',target=uuid(id)?id.toLowerCase():null;
      if(target&&cardFor(target)?.open){focus(cardFor(target),true);return;}
      if(state==='pending'&&active()){
        if(target||filter!==state)status.textContent=t('finish');
        focus(active());return;
      }
      if(state===filter&&!offset&&!target&&signature){
        focus();if(state==='pending')pulse();return;
      }
      const hash=location.hash;
      state=filter;offset=0;await load(false,target);
      if(!busy&&live()&&!route&&location.hash===hash)focus(cardFor(target),true);
    }
    reload.onclick=()=>load();
    for(const event of ['online','focus','wow-subscription-changed'])window.addEventListener(event,pulse,{signal});
    document.addEventListener('visibilitychange',pulse,{signal});
    load();
    function dispose(){alive=false;stop.abort();stamp++;clearTimeout(timer);reviewCodes.clear();clearRows();box.remove();shortcut.remove();}
    return {open,dispose};
  }
  window.WFSubscriptionRequests=Object.freeze({mount,renewal});
})();
