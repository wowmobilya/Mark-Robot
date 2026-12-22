/* WOW Management uses the company workspace controls and the current owner's grants.
   Keep the app picker and its listeners in place when switching to daily work. */
(function(root){
  'use strict';
  if(!root.WFAndroidEdition?.management)return;
  const doc=root.document,html=doc.documentElement;
  const labels={
    pin:['إضافة إلى الشاشة الرئيسية','Add to Home screen','Ana ekrana ekle','Ajouter à l’accueil','На главный экран'],
    pinRequest:['راجع طلب الإضافة على هاتفك.','Review the prompt on your phone.','Telefondaki isteği inceleyin.','Vérifiez la demande sur le téléphone.','Проверьте запрос на телефоне.'],
    pinUnavailable:['تعذّرت الإضافة. جرّب من قائمة الأدوات في شاشة هاتفك.','Try adding it from your phone’s widgets.','Ana ekranın widget listesinden eklemeyi deneyin.','Essayez depuis la liste des widgets.','Попробуйте добавить из списка виджетов.'],
    guide:['واو ربوت','WOW Robot','WOW Robot','WOW Robot','WOW Robot'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    calculators:['أدوات الفريق','Team tools','Ekip araçları','Outils d’équipe','Инструменты команды'],
    background:['العمل في الخلفية','Background activity','Arka planda çalışma','Activité en arrière-plan','Фоновая работа'],
    leave:['مغادرة التطبيق','Leave app','Uygulamadan ayrıl','Quitter l’application','Выйти из приложения'],
    inbox:['مراسلة المؤسس','Contact founder','Kurucuya yaz','Contacter le fondateur','Связаться с основателем'],
    alerts:['الإشعارات','Notifications','Bildirimler','Notifications','Уведомления'],
    desk:['مساحات العمل','Workspaces','Çalışma alanları','Espaces de travail','Рабочие области'],
    permitted:['المتاح','Available','Kullanılabilir','Disponibles','Доступно'],
    staff:['الموظفون النشطون','Active employees','Aktif çalışanlar','Employés actifs','Активные сотрудники'],
    tools:['أدوات الشركة','Company tools','Şirket araçları','Outils de l’entreprise','Инструменты компании'],
    apps:['التطبيقات','Apps','Uygulamalar','Applications','Приложения'],
    showName:['عرض الاسم الكامل','Show full name','Tam adı göster','Afficher le nom complet','Показать полное имя'],
    hideName:['طيّ الاسم','Collapse name','Adı daralt','Réduire le nom','Свернуть имя'],
    manage:['إدارة','Manage','Yönet','Gérer','Управление'],
    accounting:['المحاسبة','Accounting','Muhasebe','Comptabilité','Бухгалтерия'],
    showroom:['المعرض','Showroom','Mağaza','Ventes','Магазин'],
    chat:['الشات','Chat','Sohbet','Discussion','Чат'],
    books:['الحسابات والتقارير','Accounts and reports','Hesaplar ve raporlar','Comptes et rapports','Счета и отчёты'],
    sales:['المنتجات والمبيعات','Products and sales','Ürünler ve satışlar','Produits et ventes','Товары и продажи'],
    rooms:['الحالات والصلاحيات','Statuses and permissions','Durumlar ve izinler','Statuts et autorisations','Статусы и права'],
    launch:['فتح','Open','Aç','Ouvrir','Открыть'],
    inactive:['مراجعة التفعيل','Review access','Erişimi incele','Vérifier l’accès','Проверить доступ']
  };
  const apps=['accounting','showroom','chat'];
  const artwork={accounting:'/accounting/icon-192.png?v=626',showroom:'/showroom/icon-192.png?v=626',chat:'/chat/icon-192.png?v=624'};
  const descriptions={accounting:'books',showroom:'sales',chat:'rooms'};
  const access=()=>root.WFAccountAccess;
  const canOpen=key=>key==='chat'?access().canRoute(key)&&access().appAllowed(key):root.WFBusinessRoutes?.available(key);
  let returnToApps,canKeepPicker,currentGuide,openShortcut;
  function mount({brief,company,session,canManage,open,lang,t,icon,node}){
    const identity=brief.querySelector('.mk-identity'),home=doc.getElementById('page-dashboard');
    const text=k=>labels[k][['ar','en','tr','fr','ru'].indexOf(lang())]||labels[k][1];
    const owner=()=>access()?.appAllowed?.('management')?session()?.key||'':'';
    let scope='',selected='',currentPicker;
    let contact=null,contactKey='';
    function contactScope(){
      const current=session();
      return current?.actor.role==='owner'&&access()?.appAllowed?.('management')?current.key:'';
    }
    function connectContact(){
      const current=contactScope(),key=current+'/'+lang();
      if(contactKey!==key||!current){contact?.dispose();contact=null;contactKey='';}
      if(!current||contact||!root.WFFounderMessages)return;
      const {client}=session();
      function assertAuthorized(){
        if(contactKey!==key||contactScope()!==current||access().isRevalidating())
          throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
      }
      contactKey=key;
      contact=root.WFFounderMessages.mount({founder:false,lang:lang(),scope:contactScope,
        request:async(action,params)=>{
          if(access().isRevalidating())await access().whenRevalidated();
          assertAuthorized();
          return client.request(action,params,{assertAuthorized});
        }});
    }
    function openNotice(detail){
      if(!contact||!scope||scope!==contactScope()||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(detail?.contactId))return;
      if(detail.kind==='founder.message')contact.open();
      else if(detail.kind==='founder.call')contact.refresh();
    }
    root.addEventListener('wow-founder-open',event=>openNotice(event.detail));
    const ready=()=>scope&&scope===owner()&&!access().isRevalidating()&&home.classList.contains('active');
    // A tap during a resume check belongs only to this owner and this view.
    let intent=0;
    let waiting=null;
    function clearWaiting(){
      if(!waiting)return;
      clearTimeout(waiting.timer);
      waiting.control?.removeAttribute('aria-busy');
      waiting=null;
    }
    function act(action,control){
      clearWaiting();
      const id=++intent,ownerKey=scope,origin=selected;
      if(ready())return action();
      if(!scope||!access().isRevalidating())return;
      const deadline=Date.now()+3000;
      waiting={control,timer:setTimeout(()=>{clearWaiting();intent++;},3000)};
      control?.setAttribute('aria-busy','true');
      access().whenRevalidated().then(()=>{
        if(id===intent)clearWaiting();
        if(id===intent&&Date.now()<deadline&&scope===ownerKey&&selected===origin&&ready()&&
            !doc.hidden&&!doc.querySelector('dialog[open],#wfSubscriptionDialog[open],#sidebar.open'))action();
      },()=>{if(id===intent)clearWaiting();});
    }
    // Only the installed app owns an Android task. A menu tap requests a native prompt,
    // never a settings change, a logout, or an immediate task exit.
    const nativeMenu=[];
    const group=doc.querySelector('#sidebar .wf-nav-settings');
    if(group&&typeof root.WowManagementExitPort?.postMessage==='function'){
      for(const key of ['background','leave']){
        const item=node('button','nav-item'),glyph=icon(key);
        item.type='button';item.dataset.ownerAction=key;item.setAttribute('aria-haspopup','dialog');
        glyph.classList.add('nav-icon');glyph.setAttribute('data-wf-business-icon','');
        item.append(glyph,node('span','',text(key)));
        item.onclick=event=>{
          if(!event.isTrusted||!scope||scope!==owner()||doc.hidden)return;
          root.closeSidebar?.();
          root.WowManagementExitPort.postMessage(key==='leave'?'open':'background');
        };
        nativeMenu.push(item);group.append(item);
      }
    }
    const picture=src=>{const el=node('img');el.width=el.height=64;el.src=src;el.alt='';el.decoding='async';return el;};
    function control(id,symbol,action){
      const btn=node('button','wf-owner-'+id);btn.type='button';
      btn.append(icon(symbol),node('span','wf-owner-label'));
      btn.onclick=()=>act(action,btn);return btn;
    }
    let guide=null;
    // Unlike the app picker, each conversation belongs to a single verified
    // session and grant set. Retire the whole dialog when any of them changes.
    function guideScope(retain=false){
      const account=access(),current=session();
      if(!root.WFAndroidEdition?.management||html.dataset.wowEdition!=='management'||
          html.dataset.wfAccountState!=='ready'||!home.classList.contains('active')||
          !current?.key||current.key!==scope||current.actor?.role!=='owner'||current.actor.status!=='active'||
          !current.workspaceId||!current.actor.id||
          (!(retain&&account?.isRevalidating?.())&&(account?.isRevalidating?.()||!canManage()))||
          !account?.appAllowed?.('management'))return '';
      return JSON.stringify([current.key,current.workspaceId,current.actor.id,current.actor.sessionVersion,
        current.actor.permissions,lang(),...apps.map(name=>account.appAllowed(name))]);
    }
    function closeGuide(view=guide){
      if(!view||guide!==view)return;
      guide=null;
      clearTimeout(view.deadline);view.stopPin?.();view.handle?.dispose();
      if(view.dialog.open)view.dialog.close();
      view.dialog.remove();
    }
    function checkGuide(){
      const view=guide;
      if(!view)return;
      if(view.scope!==guideScope(true))return closeGuide(view);
      const pending=access().isRevalidating();
      if(pending===view.paused)return;
      view.paused=pending;
      view.host.inert=pending;
      view.host.style.visibility=pending?'hidden':'';
      view.dialog.setAttribute('aria-busy',String(pending));
      clearTimeout(view.deadline);
      if(pending){
        // Keep only the same owner's layout. No commands, visible history,
        // audio capture or response delivery while the grant is rechecked.
        view.deadline=setTimeout(()=>closeGuide(view),5000);
        access().whenRevalidated?.().then(()=>{
          if(guide===view&&!access().isRevalidating())checkGuide();
        },()=>closeGuide(view));
      }
      view.handle?.setChecking?.(pending);
      if(!pending)view.refreshPin?.();
    }
    // The launcher can target the guide or request one call. A newer gesture cancels it.
    let shortcutTicket=0;
    const cancelShortcut=()=>{shortcutTicket++;};
    for(const event of ['pointerdown','keydown','visibilitychange'])doc.addEventListener(event,cancelShortcut,true);
    root.addEventListener('pagehide',cancelShortcut);
    openShortcut=(talk=false)=>{
      const account=access(),key=session()?.key;
      if(doc.hidden||account?.isRevalidating?.()||!scope||scope!==key)return false;
      const existing=talk?guide:null;
      const busy=()=>guide!==existing||doc.querySelector('dialog[open]:not(#wowOwnerGuide),#sidebar.open,.modal-ov.open,.delete-modal-ov.open,.wf-restore-ov.open');
      if(busy()||!canManage()||!account?.appAllowed?.('management'))return true;
      const ticket=++shortcutTicket,deadline=Date.now()+15000;
      const valid=()=>ticket===shortcutTicket&&Date.now()<deadline&&!doc.hidden&&!busy()&&
        key===scope&&session()?.key===key&&account===access()&&!account.isRevalidating()&&
        account.appAllowed('management')&&canManage();
      // The client coalesces this verification with an in-flight login or
      // foreground refresh. Do not reuse cached grants when the server fails.
      Promise.resolve().then(()=>valid()?account.refresh():Promise.reject()).then(()=>{
        if(!valid())return;
        if(!home.classList.contains('active')&&root.showPage?.('dashboard',false)===false)return;
        if(!valid()||!guideScope())return;
        if(!existing)showGuide();
        if(!talk||!guide||existing&&existing!==guide)return;
        const view=guide,gesture=shortcutTicket,until=Math.min(deadline,Date.now()+2400);
        function deliver(){
          if(gesture!==shortcutTicket||guide!==view||doc.hidden||!view.dialog.open||
            Date.now()>=until||account!==access()||key!==scope||session()?.key!==key||
            view.scope!==guideScope()||account.isRevalidating())return;
          const handled=talk==='type'?root.WFMarkGuideCall?.startTypingFromWidget?.():root.WFMarkGuideCall?.startFromWidget?.();
          if(!handled)setTimeout(deliver,100);
        }
        deliver();
      }).catch(()=>{ /* Use the application's existing access and connectivity feedback. */ });
      return true;
    };
    function pinControl(host,view,active){
      const port=root.WowRobotShortcut,intro=host.querySelector('.mg-intro');
      if(!port?.postMessage||!intro)return;
      const pin=node('button','mg-btn');pin.type='button';pin.dataset.ownerPin='';
      pin.setAttribute('aria-label',text('pin'));pin.title=text('pin');
      pin.append(icon('install'),node('span','mg-label',text('pin')));
      const state=node('span','mg-note');state.hidden=true;state.setAttribute('role','status');
      state.dataset.pinState='';
      let timer,hideNote,probe,fallback,disposed=false,known=false;
      pin.hidden=true;
      const visible=()=>!disposed&&!doc.hidden&&active()&&view.dialog.open;
      function check(){
        if(!visible())return;
        try{port.postMessage('status');}catch{/* Older app builds only understand pin. */}
        if(!known){clearTimeout(fallback);fallback=setTimeout(()=>{if(visible()&&!known)pin.hidden=false;},800);}
      }
      function returned(){
        clearTimeout(probe);
        if(!visible())return;
        check();
        probe=setTimeout(check,700);
      }
      const reply=event=>{
        if(!visible())return;
        const value=event.data;
        if(value==='placed'||value==='absent'){
          known=true;clearTimeout(fallback);
          pin.hidden=value==='placed';
          if(pin.hidden){clearTimeout(timer);pin.disabled=false;state.hidden=true;}
          return;
        }
        if(!['requested','unavailable'].includes(value)||pin.hidden)return;
        clearTimeout(timer);pin.disabled=false;
        caption(state,text(value==='requested'?'pinRequest':'pinUnavailable'));state.hidden=false;
        clearTimeout(hideNote);hideNote=setTimeout(()=>{state.hidden=true;},4500);
        if(value==='requested')returned();
      };
      port.onmessage=reply;
      pin.onclick=event=>{
        if(!event.isTrusted||!visible()||pin.hidden||pin.disabled)return;
        state.hidden=true;pin.disabled=true;
        timer=setTimeout(()=>{pin.disabled=false;returned();},3500);
        try{port.postMessage('pin');}catch{reply({data:'unavailable'});}
      };
      view.refreshPin=returned;
      view.stopPin=()=>{
        disposed=true;
        for(const handle of [timer,hideNote,probe,fallback])clearTimeout(handle);
        if(port.onmessage===reply)port.onmessage=null;
        root.removeEventListener('focus',returned);doc.removeEventListener('visibilitychange',returned);
      };
      intro.append(pin,state);
      root.addEventListener('focus',returned);doc.addEventListener('visibilitychange',returned);
      returned();
    }
    function showGuide(){
      cancelShortcut();
      const key=guideScope();
      if(!key||guide||doc.hidden||!root.WFMarkGuide?.mount||!root.WOWOwnerGuide)return;
      const dialog=node('dialog','ms-dialog mg-window'),host=node('div','mg-host');
      const close=node('button','ms-close');
      dialog.id='wowOwnerGuide';dialog.setAttribute('aria-label',text('guide'));
      close.type='button';close.setAttribute('aria-label',text('close'));close.append(icon('close'));
      dialog.append(close,host);doc.body.append(dialog);
      const view=guide={scope:key,dialog,host,paused:false};
      const active=()=>guide===view&&dialog.open&&dialog.isConnected&&key===guideScope();
      close.onclick=()=>closeGuide(view);
      dialog.addEventListener('close',()=>closeGuide(view),{once:true});
      dialog.addEventListener('cancel',event=>{event.preventDefault();closeGuide(view);});
      try{
        dialog.showModal();
        const local=root.WOWOwnerGuide.answer;
        const chat=()=>active()&&!doc.hidden&&access()?.appAllowed?.('chat')===true&&
          session()?.client?.can?.('chat.view')===true&&session()?.client?.can?.('chat.edit')===true;
        const delivery={
          ledger:{client:session().client,workspaceId:session().workspaceId,ownerId:session().actor.id,
            allowed:()=>active()&&!doc.hidden&&root.navigator.onLine!==false&&access()?.appAllowed?.('accounting')===true},
          allowed:chat,
          customers:root.WOWRobotDrafts?.customerDirectory?.(session().client,session().workspaceId,session().actor.id,chat),
          async request(action,payload,assertFresh){
            function assertAuthorized(){
              assertFresh?.();
              if(!chat()||!['chat.people','chat.rooms','chat.direct','chat.send','chat.sendFile'].includes(action))throw Error('ACCESS_DENIED');
            }
            assertAuthorized();
            const result=await session().client.request(action,payload,{assertAuthorized});
            assertAuthorized();
            return result;
          }
        };
        view.handle=root.WFMarkGuide.mount({host,language:lang,mode:'owner',active,local,delivery,
          navigate(route){
            if(!active()||doc.hidden||!canManage()||!['team','devices'].includes(route))return false;
            closeGuide(view);
            if(key===guideScope()&&canManage()){
              if(route==='team')open('management',false,'team');
              else open('management',true);
            }
            return true;
          },
          preferenceScope:session().workspaceId+'.'+session().actor.id,
          retaining:()=>guide===view&&view.paused&&dialog.open&&dialog.isConnected&&key===guideScope(true),
          async ask({question,history,lang:language,requestId,voice},signal){
            function assertAuthorized(){
              if(signal?.aborted||!active())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
            }
            assertAuthorized();
            const spoken=['fable','alloy','cedar','verse','ash','onyx'].includes(voice);
            const answer=!spoken&&local(question,language);
            if(answer)return {answer};
            const turn={question,lang:language,requestId,...(spoken?{voice}:{}),history:history.slice(-2).map(({question,answer})=>({question,answer}))};
            const result=await session().client.request('guide.owner',turn,{signal,assertAuthorized});
            assertAuthorized();
            return {answer:result?.answer,...(spoken&&typeof result?.speech==='string'?{speech:result.speech}:{}),...(result?.draft?{draft:result.draft}:{})};
          }});
        pinControl(host,view,active);
        // Existing offline tools remain reachable without a duplicate launcher.
        if(root.WOWRobot?.open){
          const tools=node('button','mg-btn');tools.type='button';tools.dataset.ownerTools='';
          tools.setAttribute('aria-label',text('calculators'));tools.title=text('calculators');
          tools.append(icon('sliders'));
          tools.onclick=()=>{if(active()){closeGuide(view);if(key===guideScope())root.WOWRobot.open();}};
          host.querySelector('.mg-form')?.prepend(tools);
        }
      }catch(error){closeGuide(view);throw error;}
    }
    const robot=control('guide','messages',showGuide);
    robot.dataset.wowRobot='management';robot.classList.add('wf-sub-button','wr-entry');
    robot.setAttribute('aria-haspopup','dialog');
    currentGuide=()=>!!guide&&guide.dialog.open&&guide.dialog.isConnected&&guide.scope===guideScope();
    root.addEventListener('pagehide',()=>closeGuide());
    root.addEventListener('focus',checkGuide);
    root.addEventListener('wf-cloud-session-change',checkGuide);
    root.addEventListener('wf-account-access-change',checkGuide);
    new MutationObserver(checkGuide).observe(html,{attributes:true,attributeFilter:['data-wf-account-state','data-wow-edition','lang']});
    const bar=node('div','wf-owner-bar'),brand=node('div','wf-owner-brand'),title=node('strong');
    const verified=node('small');verified.append(icon('yes'),node('span'));
    const info=node('div');info.append(title,verified);brand.append(picture(root.WFAndroidEdition.icon),info);
    // Only clipped names become disclosures. Keep full names available to
    // assistive technology regardless of the visual line limit.
    function attr(el,key,value){
      if(el.getAttribute(key)!==value)el.setAttribute(key,value);
    }
    function hide(el,hidden){
      if(el.hidden!==hidden)el.hidden=hidden;
    }
    function caption(el,label){
      if(el.textContent!==label)el.textContent=label;
    }
    let nameFrame=null;
    function scheduleNameMeasure(){
      if(nameFrame!==null)return;
      nameFrame=root.requestAnimationFrame(()=>{
        nameFrame=null;
        if(!doc.hidden&&title.isConnected)measureName();
      });
    }
    function measureName(){
      if(!title.clientWidth)return;
      const expanded=title.getAttribute('aria-expanded')==='true';
      if(!expanded&&title.scrollHeight<=title.clientHeight+1){
        for(const key of ['role','tabindex','aria-expanded','aria-label','title'])title.removeAttribute(key);
        return;
      }
      attr(title,'tabindex','0');
      attr(title,'role','button');
      attr(title,'aria-expanded',String(expanded));
      attr(title,'aria-label',title.textContent+' · '+text(expanded?'hideName':'showName'));
      attr(title,'title',title.textContent);
    }
    function toggleName(){
      if(!title.hasAttribute('aria-expanded'))return;
      title.setAttribute('aria-expanded',String(title.getAttribute('aria-expanded')!=='true'));
      measureName();
    }
    title.addEventListener('click',toggleName);
    title.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '||(event.key==='Escape'&&title.getAttribute('aria-expanded')==='true')){
        event.preventDefault();event.stopPropagation();toggleName();
      }
    });
    if(root.ResizeObserver)new ResizeObserver(measureName).observe(title);
    const back=control('back','back',()=>choose(''));
    const inbox=control('inbox','messages',()=>contact?.open());
    inbox.setAttribute('aria-haspopup','dialog');
    const alerts=control('alerts','bell',()=>{if(access().canRoute('notifications'))root.WFNotifications?.open();});
    const actions=node('div','wf-owner-actions');
    const devices=control('devices','device',()=>{if(canManage())open('management',true);});
    const team=control('team','users',()=>{if(canManage())open('management',false,'team');});
    const badge=node('bdi','wf-owner-total');
    badge.dir='ltr';team.append(badge);
    const section=node('div','wf-owner-heading'),desk=node('h2'),permitted=node('span'),total=node('bdi');
    total.dir='ltr';section.append(desk,permitted,total);
    const tools=node('h2','wf-owner-tools');
    let expiry;
    function refreshTeam(current){
      clearTimeout(expiry);
      const snapshot=current?.client.getSnapshot();
      const members=snapshot?.accounts;
      const visible=!!current&&current.key===scope&&current.actor.role==='owner';
      hide(team,!visible);
      caption(team.querySelector('.wf-owner-label'),t('people'));
      // The cloud identity already supplies the owner's accounts. Device approvals
      // and app installations have separate owners and must not be inferred here.
      const known=visible&&Array.isArray(members)&&snapshot.workspaceId===current.workspaceId;
      let count=0,next=Infinity;
      if(known){
        const now=Date.now();
        for(const account of members){
          if(!account?.id||account.id===current.actor.id||account.status!=='active'||
              !account.role||account.role==='owner'||account.role==='customer')continue;
          if(account.expiresAt){
            const until=Date.parse(account.expiresAt);
            if(!(until>now))continue;
            next=Math.min(next,until);
          }
          count++;
        }
        if(Number.isFinite(next)&&!doc.hidden&&home.classList.contains('active'))
          expiry=setTimeout(update,Math.max(1,Math.min(2147483647,next-Date.now()+10)));
      }
      const amount=known?countLabel(count):'';
      caption(badge,amount);hide(badge,!known);
      const label=known?t('people')+' · '+text('staff')+' '+amount:t('people');
      attr(team,'aria-label',label);attr(team,'title',label);
    }
    company.onclick=()=>act(()=>{if(canManage())open();},company);
    for(const entry of [company,team,devices]){
      entry.removeAttribute('aria-haspopup');
      entry.setAttribute('aria-controls','wfSubscriptionDialog');
    }
    const pending=node('div','wf-owner-pending');
    pending.id='wfOwnerPending';
    actions.append(company,team,devices);
    if(root.WFMarkGuide?.mount&&root.WOWOwnerGuide)actions.append(robot);
    bar.append(brand,back,inbox,alerts);
    actions.setAttribute('role','group');
    identity.before(bar,pending,section);identity.after(tools,actions);
    // Follow visual direction within the picker. Moving focus never launches
    // an application, submits a change, or suppresses the normal Tab order.
    identity.addEventListener('keydown',event=>{
      if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!ready())return;
      const from=event.target.closest('.wf-owner-row button');
      if(!from||!currentPicker?.contains(from))return;
      const key=event.key;
      if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(key))return;
      const buttons=Array.from(currentPicker.querySelectorAll('button:not(:disabled)')).filter(b=>b.getClientRects().length);
      let to=key==='Home'?buttons[0]:key==='End'?buttons.at(-1):null;
      if(!to){
        // The same rows can stack vertically or form three columns. Compare
        // physical centres, so arrows also follow the mirrored layout in RTL.
        const horizontal=key==='ArrowRight'||key==='ArrowLeft';
        const sign=key==='ArrowRight'||key==='ArrowDown'?1:-1;
        const origin=from.getBoundingClientRect();
        let best=Infinity;
        for(const button of buttons){
          const rect=button.getBoundingClientRect();
          const x=rect.left+rect.width/2-origin.left-origin.width/2;
          const y=rect.top+rect.height/2-origin.top-origin.height/2;
          const forward=sign*(horizontal?x:y),offset=Math.abs(horizontal?y:x);
          if(forward<1||offset>forward)continue;
          const distance=forward+offset*2;
          if(distance<best){best=distance;to=button;}
        }
      }
      if(!to)return;
      event.preventDefault();
      to.focus({preventScroll:true});
      to.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    });
    let numberFormat,numberLang;
    function countLabel(value){
      const locale=lang();
      if(!numberFormat||numberLang!==locale){
        numberFormat=new Intl.NumberFormat(locale,{numberingSystem:'latn'});
        numberLang=locale;
      }
      return numberFormat.format(value);
    }
    function counter(btn,key,value){
      const amount=value>0?countLabel(Math.min(99,value))+(value>99?'+':''):'';
      const name=[text(key),amount].filter(Boolean).join(' · ');
      const exact=value>99?text(key)+' · '+countLabel(value):name;
      if(btn.title!==exact){btn.title=exact;btn.setAttribute('aria-label',exact);}
      const tag=amount;
      if(tag!==btn.lastChild.textContent)btn.lastChild.textContent=tag;
      attr(btn.lastChild,'dir','ltr');hide(btn.lastChild,!tag);
    }
    function counts(snapshot){
      const allowed=scope&&scope===owner();
      if(allowed&&access().isRevalidating())return;
      hide(inbox,!allowed||!contact);
      hide(alerts,!allowed||!access().canRoute('notifications'));
      let unread=0;
      if(!alerts.hidden){
        const entries=snapshot?.entries??root.WFPush?.getSnapshot?.()?.entries??[];
        for(const item of entries)if(!item.read)unread++;
      }
      counter(inbox,'inbox',0);
      counter(alerts,'alerts',unread);
    }
    function mode(){
      if(!scope){delete html.dataset.ownerView;return;}
      attr(html,'data-owner-view',selected?'work':'apps');
      hide(back,!selected);hide(brand,!!selected);
      caption(company.lastChild,selected?text('manage')+' '+text(selected):t('company'));
    }
    // A changed workspace or set of grants replaces the picker. Remember only a
    // logical key, never a detached button, and never take focus from a dialog.
    let pickerFocus=null;
    doc.addEventListener('focusin',event=>{
      const button=event.target.closest?.('.wf-owner-row button');
      pickerFocus=button&&identity.contains(button)
        ? {kind:button.dataset.manage?'manage':'workspace',key:button.dataset.manage||button.dataset.workspace}
        : null;
    });
    doc.addEventListener('pointerdown',()=>{pickerFocus=null;},{capture:true,passive:true});
    function restorePicker(){
      const target=pickerFocus;
      pickerFocus=null;
      if(!target||selected||!apps.includes(target.key)||doc.activeElement!==doc.body||
         doc.hidden||!ready()||doc.querySelector('dialog[open],#wfSubscriptionDialog[open],#sidebar.open,.modal-ov.open'))return;
      const button=currentPicker.querySelector('button[data-'+target.kind+'="'+target.key+'"]:not(:disabled)');
      if(button&&button.getClientRects().length)button.focus({preventScroll:true});
    }
    function choose(key){
      if(!ready()||key&&!canOpen(key))return;
      const previous=selected;
      const fromPicker=currentPicker?.contains(doc.activeElement);
      pickerFocus=null;
      selected=key;mode();
      if(key&&fromPicker)back.focus({preventScroll:true});
      if(!key){
        const last=identity.querySelector('[data-workspace="'+previous+'"]');
        last?.focus({preventScroll:true});
        root.WFNavigationMotion?.reveal?.(currentPicker);
      }
      bar.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    // Keep live controls (and a touch or keyboard focus in progress) when
    // refreshing records. Rebuild on changes to any input used to make rows.
    let pickerKey;
    const rowKey=()=>JSON.stringify([scope,lang(),html.dataset.markWorkspace,
      apps.map(canOpen),access().appAllowed('chat'),canManage()]);
    canKeepPicker=picker=>!!picker&&picker===currentPicker&&ready()&&pickerKey===rowKey();
    function decorate(){
      if(!ready())return;
      let picker=identity.querySelector('.mk-workspace-picker');
      if(picker&&picker===currentPicker)return;
      if(!picker){
        // The shared home intentionally omits the switcher with a single business app.
        if(!identity.querySelector('.mk-banner')&&apps.some(canOpen))return;
        picker=node('div','mk-workspace-picker');picker.setAttribute('role','group');identity.prepend(picker);
      }
      const launching=picker.contains(doc.activeElement);
      currentPicker=picker;picker.setAttribute('aria-label',text('apps'));
      const rows=[];
      for(const key of apps){
        const existing=picker.querySelector('[data-workspace="'+key+'"]');
        if(!existing&&canOpen(key)&&html.dataset.markWorkspace!==key)continue;
        const enabled=!!existing||canOpen(key);
        const row=node('div','wf-owner-row'),label=node('span','wf-owner-name',text(key));
        row.dataset.app=key;
        const launch=existing||node(enabled?'button':'div',enabled?'mk-workspace-choice':'wf-owner-unavailable');
        if(enabled){
          launch.type='button';launch.dataset.workspace=key;
          if(!existing)launch.setAttribute('aria-pressed','true');
          launch.addEventListener('click',e=>{
            if(!ready()){
              e.stopImmediatePropagation();
              act(()=>{if(canOpen(key))identity.querySelector('[data-workspace="'+key+'"]')?.click();},launch);
              return;
            }
            clearWaiting();intent++;
            if(!canOpen(key)){e.stopImmediatePropagation();return;}
            if(key!=='chat'&&!selected)choose(key);
          },{capture:true});
        }
        // A subscribed Chat is managed here, but ordinary chats open only in the Chat app.
        const available=enabled||(key==='chat'&&access().appAllowed(key));
        const copy=node('span','wf-owner-copy');
        copy.append(label,node('small','',text(available?descriptions[key]:'inactive')));
        if(enabled){
          const hint=node('span','wf-owner-open',text('launch'));hint.append(icon('back'));
          copy.append(hint);
        }
        const glyph=launch.querySelector('.mk-glyph')||icon('card');
        launch.replaceChildren(glyph,picture(artwork[key]),copy);
        row.append(launch);
        if(canManage()){
          const manage=control('manage','sliders',()=>{if(canManage())open(key);});
          manage.dataset.manage=key;manage.lastChild.textContent=text('manage');
          manage.title=text('manage')+' '+text(key);
          manage.setAttribute('aria-label',manage.title);
          manage.setAttribute('aria-controls','wfSubscriptionDialog');
          row.append(manage);
        }
        rows.push(row);
      }
      picker.replaceChildren(...rows);
      pickerKey=rowKey();
      if(selected)selected=html.dataset.markWorkspace||'';
      mode();restorePicker();
      // The shared picker may focus the new workspace just before its
      // temporary buttons are moved into the management rows.
      if(launching&&selected&&ready()&&doc.activeElement===doc.body&&!doc.hidden&&
         !doc.querySelector('dialog[open],#wfSubscriptionDialog[open],#sidebar.open,.modal-ov.open')){
        back.focus({preventScroll:true});
      }
    }
    function update(){
      checkGuide();
      const candidate=owner(),checking=access()?.isRevalidating();
      const next=checking&&candidate!==scope?'':candidate;
      if(!home.classList.contains('active')||doc.hidden||next!==scope){clearWaiting();intent++;pickerFocus=null;}
      // A resume check temporarily denies commands. Keep only this already
      // verified owner's layout. All taps still pass through act() and live grants.
      if(next&&checking)return;
      if(next!==scope){
        currentPicker?.remove();currentPicker=null;
        scope=next;selected='';title.removeAttribute('aria-expanded');
      }
      connectContact();
      for(const item of nativeMenu){
        const label=text(item.dataset.ownerAction);
        if(item.lastChild.textContent!==label)item.lastChild.textContent=label;
        if(item.dataset.wfNavUnavailable!==String(!scope))item.dataset.wfNavUnavailable=String(!scope);
      }
      const allowed=!!scope&&canManage();
      hide(bar,!scope);hide(actions,!allowed);hide(company,!allowed);
      if(!allowed||!doc.hidden)hide(devices,!allowed||!root.WFWorkerDevices?.available?.());
      const current=scope&&session(),actor=current?.actor;
      refreshTeam(allowed?current:null);
      hide(robot,!allowed||!guideScope());caption(robot.lastChild,text('guide'));
      hide(section,!scope);hide(tools,!allowed);
      caption(desk,text('desk'));caption(tools,text('tools'));
      attr(actions,'aria-label',text('tools'));
      caption(permitted,text('permitted'));
      caption(total,scope?countLabel(apps.filter(key=>access().appAllowed(key)).length)+' / '+countLabel(apps.length):'');
      const name=actor?.name||actor?.username||root.WFAndroidEdition.name();
      if(title.textContent!==name){
        title.removeAttribute('aria-expanded');title.textContent=name;
        // Avoid forcing style/layout midway through the owner update. Equal
        // box sizes can mask a new overflow from ResizeObserver.
        if(root.ResizeObserver)scheduleNameMeasure();
      }
      attr(title,'dir','auto');
      caption(verified.lastChild,t('adminBadge'));
      caption(back.lastChild,text('apps'));caption(devices.lastChild,t('devices'));
      if(selected&&!canOpen(selected))selected='';
      const notice=doc.querySelector('.wf-worker-notice');
      const host=scope&&home.classList.contains('active')?pending:doc.body;
      if(notice&&notice.parentElement!==host)host.append(notice);
      mode();decorate();counts();
      if(scope&&!selected&&!root.ResizeObserver)measureName();
    }
    // Only watch the workspace slot. Its children are replaced on route or permission changes.
    new MutationObserver(decorate).observe(identity,{childList:true});
    new MutationObserver(update).observe(home,{attributes:true,attributeFilter:['class']});
    root.addEventListener('offline',update);
    root.addEventListener('online',update);
    doc.addEventListener('visibilitychange',()=>{
      if(doc.hidden&&nameFrame!==null){root.cancelAnimationFrame(nameFrame);nameFrame=null;}
      update();
      if(!doc.hidden&&root.ResizeObserver)scheduleNameMeasure();
    });
    returnToApps=()=>{
      if(!selected||!home.classList.contains('active')||
         doc.querySelector('dialog[open],#wfSubscriptionDialog[open],details[open]:focus-within,.modal-ov.open,#sidebar.open,.delete-modal-ov.open,.wf-restore-ov.open'))return false;
      act(()=>choose(''));return true;
    };
    root.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||event.defaultPrevented)return;
      if(waiting){clearWaiting();intent++;event.preventDefault();return;}
      if(returnToApps())event.preventDefault();
    });
    const connect=()=>{root.WFPush?.subscribe(counts);update();};
    if(doc.readyState==='loading'||!root.WFPush)doc.addEventListener('DOMContentLoaded',connect,{once:true});else connect();
    update();return update;
  }
  root.WFManagementDashboard=Object.freeze({mount,artwork,openRobotShortcut:mode=>openShortcut?.(mode==='type'?'type':mode===true)===true,guideActive:()=>currentGuide?.()===true,back:()=>returnToApps?.(),canKeepPicker:picker=>canKeepPicker?.(picker)});
})(window);
