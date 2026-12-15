/* The selected layer is a ceiling. Application roles and the other layer still apply. */
(()=>{
  'use strict';
  const apps=['showroom','chat','accounting'],locales=['ar','en','tr','fr','ru'];
  const labels={
    title:['حساب واحد للتطبيقات الثلاثة','One login for three apps','Üç uygulama, tek hesap','Un compte pour trois applications','Один вход в три приложения'],
    note:['اختر شخصًا وحدد تطبيقاته. تبقى مهام كل حساب حسب صلاحياته.','Choose a person and their apps. Existing task permissions still apply.','Kişiyi ve uygulamalarını seçin. Görev izinleri korunur.','Choisissez une personne et ses applications. Les droits métier restent en place.','Выберите сотрудника и приложения. Права на операции сохраняются.'],
    account:['الحساب','Account','Hesap','Compte','Аккаунт'],
    owner:['مالك الشركة','Company owner','Şirket sahibi','Propriétaire','Владелец'],
    staff:['فريق الشركة','Staff','Çalışan','Équipe','Сотрудник'],
    chat:['واو شات','WOW CHAT','WOW SOHBET','WOW TCHAT','ВАУ ЧАТ'],
    accounting:['المحاسبة','Accounting','Muhasebe','Comptabilité','Учёт'],
    showroom:['المعرض','Showroom','Mağaza','Magasin','Магазин'],
    all:['السماح بكل المتاح','Allow all available','Tüm izinlileri aç','Autoriser tout ce qui est disponible','Разрешить все доступные'],
    paused:['الحساب غير نشط','Account inactive','Hesap etkin değil','Compte inactif','Аккаунт неактивен'],
    locked:['مقيّد من الإدارة','Admin restriction','Yönetim kısıtladı','Limité par l’administration','Запрет администратора'],
    ownerBlock:['أوقفه المالك','Blocked by owner','Sahip kapattı','Bloqué par le propriétaire','Запрет владельца'],
    missing:['ينقصه إذن المهام','Task rights needed','Görev izni gerekli','Droits métier requis','Нужны права на задачи'],
    yes:['مسموح','Allowed','İzinli','Autorisé','Разрешено'],
    no:['محجوب','Blocked','Kapalı','Bloqué','Запрещено'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    loading:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    none:['لا توجد حسابات هنا بعد.','No accounts here yet.','Henüz hesap yok.','Aucun compte ici.','Здесь пока нет аккаунтов.'],
    next:['التالي','Next','Sonraki','Suivant','Далее'],
    prev:['السابق','Previous','Önceki','Précédent','Назад'],
    save:['مراجعة التغييرات','Review changes','Değişiklikleri incele','Vérifier les changements','Проверить изменения'],
    confirm:['تأكيد الحفظ','Confirm save','Kaydı onayla','Confirmer','Сохранить'],
    reset:['تراجع','Discard','Vazgeç','Annuler','Отмена'],
    done:['تم الحفظ','Saved','Kaydedildi','Enregistré','Сохранено'],
    offline:['يسري التغيير على الأجهزة غير المتصلة عند عودة الاتصال أو انتهاء إذن العمل دون اتصال.','Offline devices apply changes when they reconnect or their offline access expires.','Çevrimdışı cihazlar bağlanınca veya izin süresi bitince güncellenir.','Les appareils hors ligne se mettent à jour à la reconnexion ou à expiration de leur accès.','Офлайн-устройства обновятся при подключении или истечении офлайн-доступа.'],
    error:['تعذّر التأكد. حدّث البيانات قبل المتابعة.','Unconfirmed. Refresh before continuing.','Doğrulanamadı. Önce yenileyin.','Non confirmé. Actualisez pour continuer.','Нет подтверждения. Обновите данные.'],
    conflict:['تغيّرت الصلاحيات. حدّث وراجعها مجددًا.','Access changed. Refresh and review again.','İzinler değişti. Yeniden inceleyin.','Droits modifiés. Actualisez et vérifiez.','Права изменились. Обновите и проверьте.']
  };
  const node=(tag,txt,cls)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(txt!=null)el.textContent=txt;
    if(tag==='button')el.type='button';
    return el;
  };
  const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
  function mount({host,workspaceId,language,owner=false,request,current=()=>true,canSend=()=>true,accountId}){
    const ix=locales.indexOf(language),t=k=>labels[k][ix]||labels[k][1];
    const prefix=owner?'subscription.members.':'memberApps.';
    const container=node('details',null,'wf-member-apps'),summary=node('summary',t('title')),panel=node('div',null,'wma-panel');
    window.WFAdminEmoji?.mark(summary,'people');
    const message=node('div',null,'wma-message'),body=node('div',null,'wma-body');
    const refresh=node('button',t('refresh'),'wma-refresh');
    message.setAttribute('role','status');panel.append(node('p',t('note')),refresh,message,body);
    container.append(summary,panel);host.append(container);
    let loaded=false,disposed=false,seq=0,offset=0,changing=false,writing=false;
    const live=()=>!disposed&&container.isConnected&&current();
    const valid=(data,id)=>{
      if(data?.workspaceId!==workspaceId||!Number.isSafeInteger(data.total)||data.total<0||!Array.isArray(data.members)||data.members.length>30||
        (id&&(data.members.length!==1||data.members[0].id!==id))||data.members.some(m=>!uuid(m?.id)||typeof m.name!=='string'||typeof m.username!=='string'||
          !/^[a-f0-9]{32}$/.test(m.version)||typeof m.active!=='boolean'||(owner&&m.role==='owner')||m.role==='customer'||
          ['denied','locked','ownerDenied','missing'].some(k=>!Array.isArray(m[k])||m[k].some(app=>!apps.includes(app)))))throw Error();
      return data;
    };
    function render(data,chosen){
      body.replaceChildren();changing=false;refresh.disabled=false;
      if(!data.members.length){message.textContent=t('none');return;}
      const label=node('label',t('account')),select=node('select');
      for(const m of data.members)select.append(new Option((m.name||m.username)+' · @'+m.username+' · '+t(m.role==='owner'?'owner':'staff'),m.id));
      if(chosen)select.value=chosen;
      label.append(select);body.append(label);
      const navigation=node('div',null,'wma-actions');
      if(!accountId&&data.total>30){
        for(const delta of [-30,30]){
          const btn=node('button',t(delta>0?'next':'prev'));btn.disabled=offset+delta<0||offset+delta>=data.total;
          btn.onclick=()=>{offset+=delta;load();};navigation.append(btn);
        }
        body.append(navigation);
      }
      const editor=node('div',null,'wma-editor');body.append(editor);
      function edit(){
        const m=data.members.find(x=>x.id===select.value);
        if(!m)return;
        const denied=new Set(m.denied),tiles=node('div',null,'wma-tiles'),actions=node('div',null,'wma-actions');
        const reset=node('button',t('reset')),all=node('button',t('all')),save=node('button',t('save'),'wma-primary');
        const review=node('div',null,'wma-review');review.setAttribute('role','status');
        let deadline=0;
        const buttons=apps.map(app=>{
          const button=node('button',null,'wma-tile'),icon=node('img'),state=node('small');
          icon.src='/'+app+'/icon-192.png';icon.alt='';icon.width=32;icon.height=32;
          button.append(icon,node('strong',t(app)),state);button.dataset.application=app;
          button.onclick=()=>{denied.has(app)?denied.delete(app):denied.add(app);paint();};
          tiles.append(button);return {app,button,state};
        });
        const dirty=()=>apps.filter(k=>denied.has(k)!==m.denied.includes(k));
        function paint(){
          deadline=0;review.replaceChildren();save.textContent=t('save');message.textContent='';
          for(const {app,button,state} of buttons){
            const locked=m.locked.includes(app),on=!locked&&!denied.has(app);
            button.disabled=locked;button.setAttribute('aria-pressed',String(on));
            const status=locked?'locked':!on?'no':!owner&&m.ownerDenied.includes(app)?'ownerBlock':!m.active?'paused':m.missing.includes(app)?'missing':'yes';
            state.textContent=t(status);button.dataset.effective=String(status==='yes');
          }
          changing=!!dirty().length;select.disabled=refresh.disabled=changing;navigation.hidden=changing;
          save.hidden=reset.hidden=!changing;all.disabled=!apps.some(app=>denied.has(app)&&!m.locked.includes(app));
        }
        reset.onclick=()=>{edit();};
        all.onclick=()=>{for(const app of apps)if(!m.locked.includes(app))denied.delete(app);paint();};
        save.onclick=async()=>{
          if(!live()||writing||!changing||!container.open)return;
          if(Date.now()>=deadline){
            deadline=Date.now()+60000;review.replaceChildren(node('bdi',m.name+' · @'+m.username));
            for(const k of dirty())review.append(node('div',t(k)+' · '+t(denied.has(k)?'no':'yes')));
            review.append(node('small',t('offline')));save.textContent=t('confirm');return;
          }
          writing=true;const ticket=++seq,guard=()=>live()&&canSend()&&seq===ticket&&container.open&&Date.now()<deadline;
          editor.inert=true;message.textContent=t('loading');
          try{
            const payload={workspaceId,accountId:m.id,version:m.version,denied:[...denied],confirmed:true};
            if(!guard())throw Error();
            const reply=valid(await request(prefix+'set',payload,guard),m.id);
            const updated=reply.members[0];
            if(!live()||ticket!==seq)return;
            if(updated.version===m.version||apps.some(a=>updated.denied.includes(a)!==denied.has(a)))throw Error();
            data.members[data.members.indexOf(m)]=updated;render(data,m.id);message.textContent=t('done');
          }catch(err){
            if(live()&&ticket===seq){body.replaceChildren();loaded=changing=false;message.textContent=t(err.code==='CONFLICT'?'conflict':'error');}
          }finally{writing=false;if(live()&&ticket===seq)refresh.disabled=false;}
        };
        actions.append(all,reset,save);editor.replaceChildren(tiles,review,actions);paint();
      }
      select.onchange=edit;edit();
    }
    async function load(){
      if(!live()||writing||changing||!container.open)return;
      const ticket=++seq;loaded=true;refresh.disabled=true;message.textContent=t('loading');body.replaceChildren();
      try{
        const data=valid(await request(prefix+'list',{workspaceId,...(accountId?{accountId}:{offset})}),accountId);
        if(live()&&ticket===seq)render(data);
      }catch{if(live()&&ticket===seq){loaded=false;message.textContent=t('error');}}
      finally{if(live()&&ticket===seq)refresh.disabled=false;}
    }
    refresh.onclick=load;
    container.ontoggle=()=>{if(container.open&&!loaded){load();window.WFNavigationMotion?.reveal?.(panel);}};
    if(accountId)container.open=true;
    return {invalidate(){if(writing)return;seq++;loaded=changing=false;body.replaceChildren();if(container.open)load();},
      dispose(){disposed=true;seq++;container.remove();}};
  }
  window.WFMemberApps=Object.freeze({mount});
})();
