/* Founder console layout. Only presentation choices are stored, never readings or company state. */
(() => {
  'use strict';
  const copy = {
    ar:['طي','فتح','طي الكل','فتح الكل','تحديث التطبيق','التحقق من التحديث','تنزيل أندرويد','إعادة المحاولة','جارٍ التحقق…','تعذّر التحقق من الإصدار. تحقق من الاتصال.','أحدث إصدار متاح','التحقق داخل التطبيق','القراءات','الحالات','آخر قراءة','طي التنقل','توسيع التنقل','هذه الصفحة','ملخص','التطبيقات والتحديثات','التفاصيل','بطاقات','قائمة','إصدار الويب','تحديث الخادم والاشتراكات','تعذر تحديث بعض القراءات','عرض التغييرات'],
    en:['Collapse','Expand','Collapse all','Expand all','App updates','Check for updates','Download for Android','Retry','Checking…','Could not check the version. Check your connection.','Latest available','Check in the app','Readings','Status','Last reading','Collapse navigation','Expand navigation','This page','Overview','App & updates','Details','Cards','List','Web version','Refresh server and subscriptions','Some readings could not be refreshed','What’s new'],
    tr:['Daralt','Genişlet','Tümünü daralt','Tümünü genişlet','Uygulama güncellemesi','Güncellemeleri kontrol et','Android için indir','Tekrar dene','Kontrol ediliyor…','Sürüm kontrol edilemedi. Bağlantıyı kontrol edin.','Son sürüm','Uygulamada kontrol et','Ölçümler','Durum','Son ölçüm','Menüyü daralt','Menüyü genişlet','Bu sayfa','Özet','Uygulama ve güncellemeler','Ayrıntılar','Kartlar','Liste','Web sürümü','Sunucu ve abonelikleri yenile','Bazı ölçümler yenilenemedi','Yenilikler'],
    fr:['Réduire','Développer','Tout réduire','Tout développer','Mise à jour','Vérifier les mises à jour','Télécharger pour Android','Réessayer','Vérification…','Version indisponible. Vérifiez la connexion.','Dernière version','Vérifier dans l’application','Mesures','État','Dernière mesure','Réduire le menu','Ouvrir le menu','Cette page','Aperçu','Application et mises à jour','Détails','Cartes','Liste','Version web','Actualiser le serveur et les abonnements','Certaines mesures sont indisponibles','Nouveautés'],
    ru:['Свернуть','Развернуть','Свернуть всё','Развернуть всё','Обновление','Проверить обновления','Скачать для Android','Повторить','Проверка…','Не удалось узнать версию. Проверьте соединение.','Последняя версия','Проверить в приложении','Показатели','Статус','Последнее значение','Свернуть меню','Развернуть меню','На странице','Обзор','Приложение и обновления','Подробнее','Карточки','Список','Веб-версия','Обновить сервер и подписки','Не все данные удалось обновить','Что нового']
  };
  const make=(tag,cls,text)=>{
    const n=document.createElement(tag);n.className=cls;
    if(text!=null)n.textContent=text;
    if(tag==='button')n.type='button';
    return n;
  };
  const mark=(node,key)=>window.WFAdminEmoji?.mark(node,key);
  const read=k=>{try{return localStorage.getItem(k)==='1';}catch{return false;}};
  const write=(k,v)=>{try{localStorage.setItem(k,v?'1':'0');}catch{}};
  const nativeCode=new URL(location.href).searchParams.get('adminNative');
  const webCopy={
    ar:['تحديث الواجهة','احفظ أي تعديلات مفتوحة قبل إعادة تحميل الإدارة. هل تريد المتابعة؟','تعذّر التحقق من إصدار الواجهة.','لاحقًا','تحديث الآن'],
    en:['Update interface','Save any edits before reloading Admin. Continue?','Could not check the web version.','Later','Update now'],
    tr:['Arayüzü güncelle','Yönetimi yenilemeden önce değişiklikleri kaydedin. Devam edilsin mi?','Web sürümü kontrol edilemedi.','Daha sonra','Şimdi güncelle'],
    fr:['Mettre à jour l’interface','Enregistrez les modifications avant de recharger. Continuer ?','Version web indisponible.','Plus tard','Mettre à jour'],
    ru:['Обновить интерфейс','Сохраните изменения перед перезагрузкой. Продолжить?','Не удалось проверить веб-версию.','Позже','Обновить']
  };
  let lastWebCheck=Date.now(),onResume=null;
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&Date.now()-lastWebCheck>=300000)onResume?.();
  });
  function reviewUpdate(host,trigger,words,current,next,install){
    if(!host.isConnected||host.querySelector('.mc-update-review'))return;
    const dialog=make('dialog','mc-update-review'),title=make('h2','',words[0]);
    const message=make('p','',words[1]),versions=make('bdi','',current+' → '+next);
    const actions=make('div','mc-review-actions'),later=make('button','',words[3]),apply=make('button','',words[4]);
    title.id='mc-review-title';message.id='mc-review-message';versions.dir='ltr';
    dialog.setAttribute('aria-labelledby',title.id);dialog.setAttribute('aria-describedby',message.id);
    later.autofocus=true;later.value='cancel';apply.value='confirm';mark(apply,'download');
    actions.append(later,apply);dialog.append(title,versions,message,actions);host.append(dialog);
    const origin=location.href;
    later.onclick=()=>dialog.close('cancel');
    apply.onclick=()=>dialog.close('confirm');
    dialog.onclose=()=>{
      const active=dialog.isConnected&&location.href===origin;
      dialog.remove();
      if(!active)return;
      if(dialog.returnValue==='confirm')install();
      else trigger.focus({preventScroll:true});
    };
    dialog.showModal();later.focus({preventScroll:true});
    window.WFNavigationMotion?.reveal(versions);
  }
  window.addEventListener('hashchange',()=>document.querySelector('.mc-update-review[open]')?.close('cancel'));
  function webCheck(host,language){
    const words=webCopy[language]||webCopy.en;
    const release=Number(document.querySelector('script[data-surface="admin"]')?.dataset.release);
    const update=make('button','mc-web-update'),error=make('small','mc-web-message');
    error.setAttribute('role','status');update.hidden=true;error.hidden=true;
    host.append(update,error);
    let pending=false;
    const check=async(manual=false)=>{
      if(!host.isConnected){if(onResume===check)onResume=null;return;}
      if(!release||pending||host.querySelector('.mc-update-review'))return;
      pending=true;lastWebCheck=Date.now();error.hidden=true;
      host.dataset.sectionReading=JSON.stringify({status:'loading'});
      update.hidden=true;update.onclick=null;
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
      try{
        const result=await fetch('./index.html',{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!result.ok)throw Error();
        const next=Number(/<script\b[^>]*\bdata-surface="admin"[^>]*\bdata-release="(\d{1,8})"/i.exec(await result.text())?.[1]);
        if(!Number.isSafeInteger(next)||next<1)throw Error();
        if(!host.isConnected)return;
        host.dataset.sectionReading=JSON.stringify({status:'ready',checkedAt:Date.now(),release,next});
        if(next<=release)return;
        update.textContent=words[0]+' · '+next;mark(update,'download');update.hidden=false;
        update.onclick=()=>reviewUpdate(host,update,words,release,next,()=>{
          const dest=new URL('./',location.href);
          if(/^[1-9]\d{0,7}$/.test(nativeCode||''))dest.searchParams.set('adminNative',nativeCode);
          dest.searchParams.set('v',next);dest.hash='settings';location.replace(dest.href);
        });
      }catch{host.dataset.sectionReading=JSON.stringify({status:'unavailable'});if(manual){error.textContent=words[2];error.hidden=false;}}
      finally{clearTimeout(timer);pending=false;}
    };
    host.addEventListener('mark-section-refresh',()=>check());
    onResume=check;
    return check;
  }
  function updatePanel(host,t,language){
    const box=make('div','mc-updates'),status=make('p','mc-check-state'),actions=make('div','mc-update-actions');
    const version=host.querySelector('small');
    if(version)version.textContent=t[23]+' · '+(document.querySelector('[data-release]')?.dataset.release||version.textContent);
    const check=make('button','mc-check',t[5]);
    mark(check,'refresh');status.setAttribute('role','status');
    const details=make('details','mc-notes'),note=make('p',''),title=make('summary','',t[26]);
    details.append(title,note);details.hidden=true;
    const download=make('a','mc-download',t[6]);mark(download,'download');download.hidden=true;
    // Only Android resolves the explicit package. The marker never authorizes a session or a download.
    if(/^\d{1,8}$/.test(nativeCode||'')&&Number(nativeCode)>=15){
      const anchor=make('a','mc-native',t[11]);
      const fallback=new URL('./',location.href);fallback.hash='settings';
      anchor.href='intent://updates/check#Intent;scheme=markadmin;package=tr.com.wowfurniture.markrobot.admin;S.browser_fallback_url='+encodeURIComponent(fallback.href)+';end';
      mark(anchor,'download');actions.append(anchor);
    }
    actions.append(check,download);
    box.append(actions,status,details);host.querySelector('h3').after(box);
    const checkWeb=webCheck(box,language);
    check.onclick=async()=>{
      if(check.disabled)return;
      void checkWeb(true);
      check.disabled=true;check.setAttribute('aria-busy','true');
      details.hidden=download.hidden=true;download.removeAttribute('href');status.textContent=t[8];
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
      try{
        const result=await fetch('../android-admin-updates/current.json',{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
        if(!result.ok)throw Error();
        const data=await result.json();
        if(data.packageName!=='tr.com.wowfurniture.markrobot.admin'||!Number.isSafeInteger(data.versionCode)||
          data.versionCode<1||!/^\d+\.\d+\.\d+$/.test(data.versionName)||!Number.isSafeInteger(data.size)||
          data.size<1||!/^[a-f0-9]{64}$/i.test(data.sha256))throw Error();
        if(!host.isConnected)return;
        status.textContent=t[10]+' · Android '+data.versionName+' · '+(data.size/1048576).toLocaleString(language,{maximumFractionDigits:2})+' MB';
        note.textContent=String(data.releaseNotes?.[language]||data.releaseNotes?.en||'').slice(0,1400);
        details.hidden=!note.textContent;details.open=true;
        download.href='../android-admin-updates/releases/mark-robot-'+data.versionCode+'.apk';
        download.hidden=actions.querySelector('.mc-native')!==null&&Number(nativeCode)>=data.versionCode;
        check.textContent=t[5];
      }catch{status.textContent=t[9];check.textContent=t[7];}
      finally{clearTimeout(timer);check.disabled=false;check.removeAttribute('aria-busy');}
    };
  }
  // Keep the existing service callbacks and status regions alive during layout changes.
  function servicePanel(home){
    const card=home.querySelector('.platform-server-robot');
    if(!card)return;
    const header=card.querySelector('.platform-server-robot-head');
    const refresh=header?.querySelector(':scope>.platform-server-robot-refresh');
    const brief=header?.querySelector('.platform-robot-briefing');
    const add=header?.querySelector('.platform-agent-create-company');
    const services=card.querySelector('.platform-home-services');
    const alerts=card.querySelector('.platform-ops-alerts');
    const details=card.querySelector('.platform-server-readings');
    if(header&&refresh&&!header.querySelector('.mc-service-actions')){
      const row=make('div','mc-service-actions');
      header.append(row);row.append(refresh);mark(refresh,'refresh');
      if(brief){row.append(brief);mark(brief.querySelector('button'),'play');}
      // The same company action is already available in the editable shortcut group.
      if(add){row.append(add);mark(add,'plus');}
    }
    mark(services?.querySelector('a'),'phone');
    mark(alerts?.querySelector('h4'),'bell');mark(details?.querySelector('summary'),'tools');
    mark(home.querySelector('.hosting-billing-cue strong'),'calendar');
    mark(card.querySelector('.platform-server-diagnostics button'),'copy');
    mark(card.querySelector('.platform-server-alert-settings summary'),'sliders');
    card.classList.add('mc-services');
  }
  function mount({home,companies,settings,menu,language,userId}){
    servicePanel(home);
    const t=copy[language]||copy.en;
    const prefix='wow.admin.layout.v2.'+userId+'.';
    const toggle=make('button','mc-rail-button');
    function navigation(compact){
      document.getElementById('content').toggleAttribute('data-mc-rail',compact);
      toggle.setAttribute('aria-expanded',String(!compact));toggle.title=t[compact?16:15];
      toggle.setAttribute('aria-label',toggle.title);toggle.textContent=compact?'':toggle.title;
      mark(toggle,compact?'expand':'collapse');
    }
    for(const link of menu.querySelectorAll('.platform-section-link'))link.title=link.textContent;
    navigation(read(prefix+'rail'));
    toggle.onclick=()=>{const next=toggle.getAttribute('aria-expanded')==='true';navigation(next);write(prefix+'rail',next);};
    menu.append(toggle);
    for(const h of document.querySelectorAll('.platform-page>h2[id^=platform-title-]')){
      const symbol=make('span','mc-route-symbol');
      window.WFAdminEmoji?.route(symbol,h.id.slice(15));h.prepend(symbol);
    }
    const page=companies.querySelector('.platform-company-overview');
    if(page){
      const list=make('button','mc-switch-view');
      function mode(line){
        companies.toggleAttribute('data-mc-list',line);list.setAttribute('aria-pressed',String(line));
        list.textContent=t[line?21:22];mark(list,line?'apps':'list');
      }
      mode(read(prefix+'list'));list.onclick=()=>{const v=!companies.hasAttribute('data-mc-list');mode(v);write(prefix+'list',v);};
      page.querySelector('.platform-overview-tools').append(list);
    }
    const app=settings.querySelector('[data-admin-app-settings]');
    if(!app)return;
    app.querySelector('h3').textContent=t[19];
    updatePanel(app,t,language);
    const device=settings.querySelector('.platform-settings-group:has(.platform-settings-preferences)');
    const account=settings.querySelector('.platform-settings-group:has(.platform-signout-settings)');
    const alerts=settings.querySelector('.platform-notification-settings');
    const billing=settings.querySelector('.platform-hosting-billing');
    const first=make('div','mc-stack'),second=make('div','mc-stack');
    const grid=make('div','mc-settings-grid');
    const settingsShortcuts=make('div','mc-links');
    for(const a of settings.querySelectorAll(':scope>a')){
      if(a.matches('.pm-entry'))mark(a,'tools');
      settingsShortcuts.append(a);
    }
    const all=make('button','mc-fold-all');
    const actions=make('div','mc-heading');actions.append(settings.querySelector('h2'),all);
    settings.prepend(actions,settingsShortcuts,grid);
    grid.append(first,second);
    const folds=[];
    // Independent columns keep short panels together without stretching them into empty boxes.
    function section(stack,el,id,key){
      if(!el)return;
      stack.append(el);
      const heading=el.querySelector('h3');if(!heading)return;
      const label=heading.textContent,btn=make('button','mc-disclosure');
      mark(btn,key);
      const caption=make('span','',label),arrow=make('span','mc-chevron');
      arrow.setAttribute('aria-hidden','true');btn.append(caption,arrow);
      heading.replaceChildren(btn);el.dataset.mcGroup=id;
      const storageKey=prefix+id;
      function fold(closed,save=true){
        el.toggleAttribute('data-mc-folded',closed);
        btn.setAttribute('aria-expanded',String(!closed));btn.title=t[closed?1:0]+' · '+label;
        if(save)write(storageKey,closed);
      }
      fold(read(storageKey),false);
      if(id==='billing')home.querySelector('.hosting-billing-cue')?.addEventListener('click',()=>{fold(false);sync();});
      btn.onclick=()=>{fold(!el.hasAttribute('data-mc-folded'));sync();};
      folds.push({el,fold});
    }
    function sync(){
      const closed=folds.every(({el})=>el.hasAttribute('data-mc-folded'));
      all.textContent=t[closed?3:2];mark(all,closed?'expand':'collapse');
      all.onclick=()=>{for(const {fold} of folds)fold(!closed);sync();};
    }
    section(first,app,'updates','download');section(first,account,'account','profile');section(first,alerts,'alerts','bell');
    section(second,device,'device','sliders');section(second,billing,'billing','calendar');sync();
    for(const [selector,key] of [['.platform-password-settings button','key'],['.platform-audio-feedback','bell'],['.platform-audio-music','play'],['.platform-mark-voice','robot'],['.hosting-billing-primary','save']]){
      mark(settings.querySelector(selector),key);
    }
  }
  function instruments({home,language,t,open,server,clocks,refreshSources}){
    const stats=home.querySelector('.sh-stats'),meters=stats?.querySelector('.ac-meters');
    if(!meters)return;
    const words=copy[language]||copy.en;
    const header=stats.querySelector('.sh-title'),title=header.querySelector('h3'),original=title.textContent;
    const flip=make('button','mc-flip',words[12]),back=make('section','mc-scope'),bank=make('div','mc-bank');
    const scope=header.querySelector('small');
    const foot=make('div','mc-read-actions'),refresh=make('button','mc-read-refresh',words[24]),feedback=make('span','');
    feedback.setAttribute('role','status');mark(refresh,'refresh');
    const ledgers=new Map(),readable=new Set();
    for(const key of ['latency','connections','incidents','accounts','due','support']){
      const captionText=t(key)+(['accounts','due'].includes(key)?' · '+words[17]:'');
      const card=make('button','mc-reading'),caption=make('span','',captionText),num=make('bdi',''),time=make('time','');
      const trend=document.createElementNS('http://www.w3.org/2000/svg','svg');
      trend.setAttribute('viewBox','0 0 116 28');trend.setAttribute('aria-hidden','true');
      card.append(caption,num,trend,time);card.onclick=()=>open(key);bank.append(card);
      ledgers.set(key,{card,num,time,trend});
    }
    refresh.disabled=!server?.readNow&&!clocks?.refreshAll;
    refresh.onclick=async()=>{
      if(refresh.disabled)return;
      refresh.disabled=true;refresh.setAttribute('aria-busy','true');feedback.textContent=words[8];
      try{
        const results=await Promise.allSettled([server?.readNow?.(),refreshSources?refreshSources():clocks?.refreshAll?.()]);
        const complete=['latency','connections','incidents','due'].every(key=>readable.has(key));
        feedback.textContent=!complete||results.some(r=>r.status==='rejected'||r.value===false)?words[25]:'';
      }finally{refresh.disabled=false;refresh.removeAttribute('aria-busy');}
    };
    foot.append(refresh,feedback);back.append(bank,foot);
    back.hidden=true;stats.append(back);header.append(flip);
    flip.setAttribute('aria-pressed','false');mark(flip,'chart');
    flip.onclick=()=>{
      const show=back.hidden;
      back.hidden=!show;meters.hidden=show;scope.hidden=show;
      flip.setAttribute('aria-pressed',String(show));
      flip.textContent=words[show?13:12];mark(flip,show?'list':'chart');
      title.textContent=show?t('control'):original;
      const display=show?back:meters;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.wfMotion!=='reduced'){
        for(const panel of [meters,back])for(const anim of panel.getAnimations())anim.cancel();
        display.animate?.([{transform:'perspective(650px) rotateX(-25deg)',opacity:.38},{transform:'none',opacity:1}],
          {duration:280,easing:'cubic-bezier(.16,.82,.24,1)'});
      }
    };
    const format=new Intl.DateTimeFormat(language,{timeStyle:'medium'});
    function paint(key,value,change,series,available){
      const entry=ledgers.get(key);if(!entry)return;
      const {num,card,trend,time}=entry,latest=series.at(-1);
      if(available)readable.add(key);else readable.delete(key);
      num.textContent=value;time.textContent=available&&latest?format.format(latest.date):change;
      card.setAttribute('aria-label',[card.firstElementChild.textContent,value,change,available?words[14]+' '+time.textContent:''].join(' '));
      trend.replaceChildren();
      let first=series.length-1;
      while(first>0&&!series[first].gap)first--;
      const points=available?series.slice(Math.max(0,first)):[];
      trend.style.display=points.length<2?'none':'';
      if(points.length<2)return;
      const min=Math.min(...points.map(p=>p.value)),max=Math.max(...points.map(p=>p.value));
      const line=document.createElementNS(trend.namespaceURI,'polyline');
      line.setAttribute('points',points.map((p,i)=>(3+110*i/(points.length-1))+','+(max===min?14:25-22*(p.value-min)/(max-min))).join(' '));
      trend.append(line);
    }
    return {paint,dispose(){flip.remove();back.remove();meters.hidden=false;scope.hidden=false;title.textContent=original;}};
  }

  // These modules build their controls lazily. Decorate only the buttons they create.
  const symbols=[
    ['.platform-relay>button,.platform-server-info>button,.platform-server-guide>div>section:first-child>button,.platform-guide-files>button','refresh'],
    ['.platform-relay form button','phone'],['.platform-guide-files form button','upload'],
    ['.pm-toolbar .pm-button','companies'],['.pm-modes .pm-button:first-child','gear'],['.pm-modes .pm-button:last-child','screen']
  ];
  const target=document.getElementById('content');
  if(target)new MutationObserver(changes=>{
    for(const change of changes)for(const root of change.addedNodes){
      if(root.nodeType!==1||!root.closest('#platform-page-calls,#platform-page-manufacturing,#platform-page-server-guide'))continue;
      for(const b of root.matches('button')?[root]:root.querySelectorAll('button:not([data-ma-icon])')){
        const pair=symbols.find(([selector])=>b.matches(selector));if(pair)mark(b,pair[1]);
      }
    }
  }).observe(target,{subtree:true,childList:true});
  window.WFAdminControls=Object.freeze({mount,instruments});
})();
