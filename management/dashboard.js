/* WOW Management uses the company workspace controls and the current owner's grants.
   Keep the app picker and its listeners in place when switching to daily work. */
(function(root){
  'use strict';
  if(!root.WFAndroidEdition?.management)return;
  const doc=root.document,html=doc.documentElement;
  const labels={
    background:['العمل في الخلفية','Background activity','Arka planda çalışma','Activité en arrière-plan','Фоновая работа'],
    leave:['مغادرة التطبيق','Leave app','Uygulamadan ayrıl','Quitter l’application','Выйти из приложения'],
    inbox:['مراسلة المؤسس','Contact founder','Kurucuya yaz','Contacter le fondateur','Связаться с основателем'],
    alerts:['الإشعارات','Notifications','Bildirimler','Notifications','Уведомления'],
    apps:['التطبيقات','Apps','Uygulamalar','Applications','Приложения'],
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
  let returnToApps;
  function mount({brief,company,session,canManage,open,lang,t,icon,node}){
    const identity=brief.querySelector('.mk-identity'),home=doc.getElementById('page-dashboard');
    const text=k=>labels[k][['ar','en','tr','fr','ru'].indexOf(lang())];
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
    function act(action){
      const id=++intent,ownerKey=scope,origin=selected;
      if(ready())return action();
      if(!scope||!access().isRevalidating())return;
      const deadline=Date.now()+3000;
      access().whenRevalidated().then(()=>{
        if(id===intent&&Date.now()<deadline&&scope===ownerKey&&selected===origin&&ready()&&
            !doc.hidden&&!doc.querySelector('dialog[open],#wfSubscriptionDialog[open],#sidebar.open'))action();
      },()=>{});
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
    const picture=src=>{const el=node('img');el.src=src;el.alt='';el.decoding='async';return el;};
    function control(id,symbol,action){
      const btn=node('button','wf-owner-'+id);btn.type='button';
      btn.append(icon(symbol),node('span','wf-owner-label'));
      btn.onclick=()=>act(action);return btn;
    }
    const bar=node('div','wf-owner-bar'),brand=node('div','wf-owner-brand'),title=node('strong');
    const verified=node('small');verified.append(icon('yes'),node('span'));
    const info=node('div');info.append(title,verified);brand.append(picture(root.WFAndroidEdition.icon),info);
    const back=control('back','back',()=>choose(''));
    const inbox=control('inbox','messages',()=>contact?.open());
    inbox.setAttribute('aria-haspopup','dialog');
    const alerts=control('alerts','bell',()=>{if(access().canRoute('notifications'))root.WFNotifications?.open();});
    const actions=node('div','wf-owner-actions');
    const devices=control('devices','device',()=>{if(canManage())open('management',true);});
    for(const entry of [company,devices]){
      entry.removeAttribute('aria-haspopup');
      entry.setAttribute('aria-controls','wfSubscriptionDialog');
    }
    const pending=node('div','wf-owner-pending');
    pending.id='wfOwnerPending';
    actions.append(company,devices);bar.append(brand,back,inbox,alerts);
    identity.before(bar,pending);identity.after(actions);
    function counter(btn,key,value){
      const amount=value>0?new Intl.NumberFormat(lang()).format(Math.min(99,value))+(value>99?'+':''):'';
      const name=[text(key),amount].filter(Boolean).join(' · ');
      if(btn.title!==name){btn.title=name;btn.setAttribute('aria-label',name);}
      const tag=amount;
      if(tag!==btn.lastChild.textContent)btn.lastChild.textContent=tag;
      btn.lastChild.dir='ltr';btn.lastChild.hidden=!tag;
    }
    function counts(){
      const allowed=scope&&scope===owner();
      inbox.hidden=!allowed||!contact;
      alerts.hidden=!allowed||!access().canRoute('notifications');
      const notices=!alerts.hidden&&root.WFPush?.getSnapshot()?.entries||[];
      counter(inbox,'inbox',0);
      counter(alerts,'alerts',notices.filter(item=>!item.read).length);
    }
    function mode(){
      if(!scope){delete html.dataset.ownerView;return;}
      html.dataset.ownerView=selected?'work':'apps';
      back.hidden=!selected;brand.hidden=!!selected;
      company.lastChild.textContent=selected?text('manage')+' '+text(selected):t('company');
    }
    function choose(key){
      if(!ready()||key&&!canOpen(key))return;
      const previous=selected;
      selected=key;mode();
      if(!key){
        const last=identity.querySelector('[data-workspace="'+previous+'"]');
        last?.focus({preventScroll:true});
        root.WFNavigationMotion?.reveal?.(currentPicker);
      }
      bar.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    function decorate(){
      if(!scope||scope!==owner()||!home.classList.contains('active'))return;
      let picker=identity.querySelector('.mk-workspace-picker');
      if(picker&&picker===currentPicker)return;
      if(!picker){
        // The shared home intentionally omits the switcher with a single business app.
        if(!identity.querySelector('.mk-banner')&&apps.some(canOpen))return;
        picker=node('div','mk-workspace-picker');picker.setAttribute('role','group');identity.prepend(picker);
      }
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
              act(()=>{if(canOpen(key))identity.querySelector('[data-workspace="'+key+'"]')?.click();});
              return;
            }
            intent++;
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
          manage.setAttribute('aria-label',text('manage')+' '+text(key));
          manage.setAttribute('aria-controls','wfSubscriptionDialog');
          row.append(manage);
        }
        rows.push(row);
      }
      picker.replaceChildren(...rows);
      if(selected)selected=html.dataset.markWorkspace||'';
      mode();
    }
    function update(){
      const next=owner();
      if(!home.classList.contains('active')||doc.hidden)intent++;
      if(next!==scope){intent++;scope=next;selected='';}
      connectContact();
      for(const item of nativeMenu){
        const label=text(item.dataset.ownerAction);
        if(item.lastChild.textContent!==label)item.lastChild.textContent=label;
        if(item.dataset.wfNavUnavailable!==String(!scope))item.dataset.wfNavUnavailable=String(!scope);
      }
      bar.hidden=!scope;actions.hidden=!scope||!canManage();
      devices.hidden=!root.WFWorkerDevices?.available?.();
      const actor=scope&&session()?.actor;
      title.textContent=actor?.name||actor?.username||root.WFAndroidEdition.name();
      title.dir='auto';
      verified.lastChild.textContent=t('adminBadge');
      back.lastChild.textContent=text('apps');devices.lastChild.textContent=t('devices');
      if(selected&&!canOpen(selected))selected='';
      const notice=doc.querySelector('.wf-worker-notice');
      const host=scope&&home.classList.contains('active')?pending:doc.body;
      if(notice&&notice.parentElement!==host)host.append(notice);
      mode();decorate();counts();
    }
    // Only watch the workspace slot. Its children are replaced on route or permission changes.
    new MutationObserver(decorate).observe(identity,{childList:true});
    new MutationObserver(update).observe(home,{attributes:true,attributeFilter:['class']});
    root.addEventListener('offline',update);
    root.addEventListener('online',update);
    doc.addEventListener('visibilitychange',update);
    returnToApps=()=>{
      if(!selected||!home.classList.contains('active')||
         doc.querySelector('dialog[open],#wfSubscriptionDialog[open],details[open]:focus-within,.modal-ov.open,#sidebar.open,.delete-modal-ov.open,.wf-restore-ov.open'))return false;
      act(()=>choose(''));return true;
    };
    root.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!event.defaultPrevented&&returnToApps())event.preventDefault();
    });
    const connect=()=>{root.WFPush?.subscribe(counts);update();};
    if(doc.readyState==='loading'||!root.WFPush)doc.addEventListener('DOMContentLoaded',connect,{once:true});else connect();
    update();return update;
  }
  root.WFManagementDashboard=Object.freeze({mount,artwork,back:()=>returnToApps?.()});
})(window);
