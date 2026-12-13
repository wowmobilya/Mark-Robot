/* A bounded, in-memory tape of founder readings. No synthetic ticks, client tracking or new polling. */
(()=>{
  'use strict';
  const labels={
    market:['نبض الإدارة','Admin pulse','Yönetim nabzı','Activité','Обзор'],
    control:['وحدة المؤشرات','Indicator controls','Gösterge paneli','Indicateurs','Индикаторы'],
    settings:['تخصيص الشريط','Edit ticker','Şeridi düzenle','Personnaliser le bandeau','Настроить ленту'],
    accounts:['الحسابات','Accounts','Hesaplar','Comptes','Аккаунты'],
    active:['شركات نشطة','Active companies','Etkin şirketler','Sociétés actives','Активные компании'],
    companies:['كل الشركات','All companies','Tüm şirketler','Toutes les sociétés','Все компании'],
    suspended:['شركات موقوفة','Suspended','Askıda','Suspendues','Приостановлено'],
    due:['خلال ٧ أيام','Due in 7 days','7 gün içinde','Sous 7 jours','За 7 дней'],
    expired:['اشتراكات منتهية','Expired plans','Süresi dolanlar','Forfaits expirés','Истекшие подписки'],
    support:['دعم غير مقروء','Unread support','Okunmamış destek','Demandes non lues','Непрочитанные'],
    latency:['استجابة الخادم','Latency','Gecikme','Latence','Отклик'],
    connections:['اتصالات القاعدة','DB connections','DB bağlantıları','Connexions BD','Подключения БД'],
    incidents:['حوادث مفتوحة','Open incidents','Açık olaylar','Incidents ouverts','Открытые инциденты'],
    page:['في هذه الصفحة','On this page','Bu sayfada','Sur cette page','На странице'],
    global:['المنصة','Platform','Platform','Plateforme','Платформа'],
    new:['أول قراءة','First reading','İlk ölçüm','Première mesure','Первый замер'],
    unavailable:['غير متاح','Unavailable','Veri yok','Indisponible','Нет данных'],
    pause:['إيقاف الشريط','Pause ticker','Şeridi durdur','Mettre en pause','Пауза'],
    play:['تحريك الشريط','Play ticker','Şeridi oynat','Animer le bandeau','Пуск'],
    last:['آخر قراءة','Last reading','Son ölçüm','Dernière mesure','Последний замер'],
    previous:['السابقة','Previous','Önceki','Précédente','Предыдущий'],
    change:['التغيّر','Change','Fark','Évolution','Изменение'],
    history:['سجل الجلسة','Session history','Oturum geçmişi','Historique de session','История сеанса'],
    minimum:['الأدنى','Low','En düşük','Minimum','Минимум'],
    maximum:['الأعلى','High','En yüksek','Maximum','Максимум'],
    sample:['اختيار قراءة','Select reading','Ölçüm seç','Choisir une mesure','Выбрать замер'],
    review:['متابعة الشركات','Review companies','Şirketleri incele','Examiner les sociétés','Обзор компаний'],
    inbox:['فتح الدعم','Open support','Destek','Ouvrir le support','Открыть поддержку'],
    guide:['دليل الخادم','Server guide','Sunucu rehberi','Guide du serveur','Справка по серверу'],
    distribution:['الحسابات حسب الشركة','Accounts by company','Şirkete göre hesaplar','Comptes par société','Аккаунты по компаниям'],
    hint:['يتكوّن خط الاتجاه بعد قراءتين من المصدر نفسه.','The trend line starts after two readings from the same source.','Aynı kaynaktan iki ölçümle grafik başlar.','La courbe apparaît dès la deuxième mesure de la même source.','Для графика нужны два замера из одного источника.'],
    refresh:['تحديث الخادم','Check server','Sunucuyu denetle','Vérifier le serveur','Проверить сервер'],
    renew:['تحديث الاشتراكات','Refresh plans','Abonelikleri yenile','Actualiser les abonnements','Обновить подписки'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    speed:['مدة العرض بالثواني','Seconds per step','Gösterim süresi (sn)','Durée en secondes','Интервал в секундах'],
    save:['تطبيق','Apply','Uygula','Appliquer','Применить'],
    note:['اختر مؤشرًا واحدًا على الأقل. لا يغيّر تحرّك الشريط وتيرة قراءة الخادم.','Choose at least one metric. Ticker speed does not change server checks.','En az bir gösterge seçin. Şerit hızı sunucu sorgularını etkilemez.','Choisissez un indicateur au minimum. La cadence des requêtes reste inchangée.','Выберите хотя бы один показатель. Скорость ленты не влияет на частоту запросов.'],
    error:['تعذّر حفظ التفضيلات على الجهاز','Could not save preferences','Ayarlar kaydedilemedi','Enregistrement impossible','Не удалось сохранить настройки'],
    details:['عرض القراءات','View readings','Ölçümleri göster','Voir les mesures','Показать замеры']
  };
  const icons={accounts:'people',companies:'companies',active:'check',suspended:'stop',due:'calendar',expired:'warning',support:'mail',latency:'lightning',connections:'server',incidents:'bell'};
  const keys=Object.keys(icons),pageKeys=['accounts','active','suspended','due','expired'];
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  const node=(tag,c,text,key)=>{
    const el=document.createElement(tag);if(c)el.className=c;if(text!==undefined)el.textContent=text;
    if(key)window.WFAdminEmoji?.mark(el,key);return el;
  };
  function mount({home,state,offset,history,server,clocks,refreshSources,userId,language,support}){
    const toolbar=home.querySelector('.sh-toolbar');
    if(!toolbar||!userId)return;
    const lang=['ar','en','tr','fr','ru'].indexOf(language),t=key=>labels[key][lang]||labels[key][1];
    const number=n=>n.toLocaleString(language),formatTime=new Intl.DateTimeFormat(language,{timeStyle:'medium'});
    const dateTime=new Intl.DateTimeFormat(language,{dateStyle:'short',timeStyle:'medium'});
    const ms=new Intl.NumberFormat(language,{style:'unit',unit:'millisecond',maximumFractionDigits:0});
    const show=(key,v)=>valid(v)?(key==='latency'?ms.format(v):number(v)):'—';
    const prefsKey='wf.admin.market.v1.'+userId;
    if(history.get('owner')!==userId){history.clear();history.set('owner',userId);}
    const scope=JSON.stringify([offset,state.companies.map(r=>r.id).sort()]);
    if(history.get('scope')!==scope){for(const k of pageKeys)history.delete(k);history.set('scope',scope);}
    const defaultPrefs={selected:['accounts','active','due','support','latency','companies','expired','suspended','connections','incidents'],interval:6,auto:true};
    let prefs=defaultPrefs;
    try{
      const saved=JSON.parse(localStorage.getItem(prefsKey));
      if(Array.isArray(saved?.selected)&&saved.selected.length&&saved.selected.length<=keys.length&&
        saved.selected.every(k=>keys.includes(k))&&new Set(saved.selected).size===saved.selected.length&&
        [4,6,10,15].includes(saved.interval)&&typeof saved.auto==='boolean')
        prefs={selected:saved.selected,interval:saved.interval,auto:saved.auto};
    }catch{}
    const btn=(cls,text,icon,fn)=>{const b=node('button',cls,text,icon);b.type='button';b.onclick=fn;return b;};
    const action=(cls,label,icon,fn)=>{
      const b=btn(cls,'',null,fn);b.setAttribute('aria-label',label);b.title=label;
      const glyph=node('span');window.WFAdminEmoji?.art(glyph,icon);
      if(!glyph.dataset.maArt)glyph.textContent=label;
      b.append(glyph);return b;
    };
    const ticker=node('section','ma-ticker'),rail=node('div','ma-rail');
    ticker.setAttribute('aria-label',t('market'));ticker.dataset.homeSize='wide';
    const control=btn('ma-control',t('market'),'chart',()=>open(prefs.selected[0]));
    control.setAttribute('aria-haspopup','dialog');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const staticMode=()=>reduced.matches||document.documentElement.dataset.wfMotion==='reduced';
    let auto=prefs.auto&&!staticMode(),timer=null,disposed=false,hover=false,current=0,chosen=prefs.selected[0];
    const saveError=node('small','ma-save-error');saveError.setAttribute('role','alert');
    const pause=action('ma-pause',t('pause'),'pause',()=>{
      auto=!auto;
      saveError.textContent=write({...prefs,auto})?'':t('error');
      hover=false;schedule();
    });
    ticker.append(control,rail,pause,saveError);toolbar.after(ticker);
    const dialog=node('dialog','ac-dialog ma-console');
    dialog.setAttribute('aria-label',t('control'));
    const head=node('div','ma-header'),settings=node('details','ma-preferences'),body=node('div','ma-content');
    const x=action('ma-close',t('close'),'close',()=>dialog.close());x.autofocus=true;
    head.append(node('h3','',t('control'),'chart'),x);
    const options=node('div','ma-options'),checks=new Map(),speed=node('select','ma-speed');
    for(const delay of [4,6,10,15])speed.add(new Option(number(delay),String(delay)));
    const duration=node('label','',t('speed'));duration.append(speed);
    const note=node('small','ma-note',t('note'));note.setAttribute('role','status');
    const apply=btn('ma-apply',t('save'),'check',()=>{
      const selected=defaultPrefs.selected.filter(k=>checks.get(k).checked);
      if(!selected.length)return;
      if(!write({selected,interval:Number(speed.value),auto:prefs.auto}))return;
      saveError.textContent='';
      if(!selected.includes(chosen))chosen=selected[0];
      settings.open=false;current=0;rail.scrollLeft=0;drawTape();display();schedule();
    });
    function write(value){
      try{localStorage.setItem(prefsKey,JSON.stringify(value));prefs=value;note.textContent=t('note');return true;}
      catch{note.textContent=t('error');return false;}
    }
    for(const k of defaultPrefs.selected){
      const box=node('input'),label=node('label');box.type='checkbox';box.value=k;
      box.onchange=()=>{apply.disabled=![...checks.values()].some(n=>n.checked);};
      checks.set(k,box);label.append(box,node('span','',t(k),icons[k]));options.append(label);
    }
    settings.append(node('summary','',t('settings'),'filter'),options,duration,note,apply);
    const chartBox=node('div','ma-chartbox'),list=node('div','ma-quotes'),bars=node('div','ma-bars');
    const footer=node('div','ma-footer');
    function refresh(key,icon,fn){
      const b=btn('ma-'+key,t(key),icon,async()=>{
        b.disabled=true;b.setAttribute('aria-busy','true');
        try{await fn();}finally{b.disabled=false;b.removeAttribute('aria-busy');}
      });
      footer.append(b);
    }
    if(server?.readNow)refresh('refresh','server',()=>server.readNow());
    if(clocks?.refreshAll)refresh('renew','calendar',()=>clocks.refreshAll());
    body.append(settings,chartBox,list,bars);dialog.append(head,body,footer);home.append(dialog);
    const values=new Map(),tiles=new Map(),quotes=new Map(),gaps=new Set();
    const rows=state.companies;
    const consoleView=window.WFAdminControls?.instruments({home,language,t,open,server,clocks,refreshSources});
    function record(key,value,date=Date.now()){
      if(disposed)return;
      const series=history.get(key)||[];
      const currentValue=valid(value)&&Number.isFinite(date)&&date>=(series.at(-1)?.date??0)?value:null;
      if(currentValue!==null){
        series.push({value:currentValue,date,gap:gaps.delete(key)});
        if(series.length>24)series.shift();
        history.set(key,series);
      }else if(values.has(key)||series.length)gaps.add(key);
      values.set(key,currentValue);paintQuote(key);
      if(dialog.open&&key===chosen)graph();
    }
    function model(k){
      const v=values.get(k),series=history.get(k)||[],prior=series.at(-2);
      const delta=!valid(v)||!prior||series.at(-1)?.gap?null:v-prior.value;
      const change=delta===null?(valid(v)?t('new'):t('unavailable')):(delta>0?'▲ ':delta<0?'▼ ':'═ ')+number(Math.abs(delta));
      return {v,series,delta,change,prior};
    }
    function paintQuote(k){
      const {v,change,delta,series}=model(k);
      consoleView?.paint(k,show(k,v),change,series,valid(v));
      for(const el of [tiles.get(k),quotes.get(k)]){
        if(!el)continue;
        const n=el.querySelector('bdi'),small=el.querySelector('small');
        const next=show(k,v);
        if(n.textContent!==next){
          if(n.textContent&&!staticMode()&&n.getClientRects().length){
            for(const anim of n.getAnimations())anim.cancel();
            n.animate?.([{transform:'perspective(220px) rotateX(-58deg)',opacity:.35},{transform:'none',opacity:1}],{duration:270,easing:'ease-out'});
          }
          n.textContent=next;
        }
        small.textContent=change;
        el.dataset.trend=delta>0?'up':delta<0?'down':'flat';
        const scope=t(pageKeys.includes(k)?'page':'global');
        el.setAttribute('aria-label',[t(k),scope,n.textContent,change].join(' · '));
        el.title=t(k)+' · '+scope+' · '+change;
        if(el===quotes.get(k))el.setAttribute('aria-pressed',String(chosen===k));
      }
    }
    function quote(k){
      const el=btn('ma-quote','',null,()=>open(k));el.dataset.metric=k;
      el.append(node('span','',t(k),icons[k]),node('bdi'),node('small'));
      return el;
    }
    function drawTape(){
      rail.replaceChildren();tiles.clear();
      for(const k of prefs.selected){const el=quote(k);tiles.set(k,el);rail.append(el);paintQuote(k);}
    }
    for(const k of defaultPrefs.selected){
      const el=quote(k);el.onclick=()=>{chosen=k;display();chartBox.scrollIntoView({block:'nearest'});};
      quotes.set(k,el);list.append(el);
    }
    function display(){
      for(const k of keys)paintQuote(k);
      graph();
    }
    function graph(){
      const k=chosen,{v,change,delta,series,prior}=model(k),latest=series.at(-1);
      const restore=chartBox.querySelector('.ma-scrub:focus');
      const title=node('h4','',t(k)+' · '+t(pageKeys.includes(k)?'page':'global'),icons[k]);
      const nums=node('div','ma-numbers');
      for(const [label,val] of [['last',show(k,v)],['previous',show(k,valid(v)?(latest?.gap?null:prior?.value):latest?.value)],['change',change]]){
        const item=node('div');item.append(node('small','',t(label)),node('bdi','',val));nums.append(item);
      }
      chartBox.replaceChildren(title,nums);
      const info=node('div','ma-legend');
      info.append(node('small','',t('history')+' · '+number(series.length)),node('time','',latest?formatTime.format(latest.date):'—'));
      chartBox.append(info);
      if(series.length<2)chartBox.append(node('p','ma-hint',t('hint')));
      else{
        const lo=Math.min(...series.map(p=>p.value)),hi=Math.max(...series.map(p=>p.value));
        const pts=series.map((p,i)=>[8+384*i/(series.length-1),hi===lo?50:90-80*(p.value-lo)/(hi-lo)]);
        const line=node('div','ma-plot');line.dir='ltr';
        line.dataset.trend=delta>0?'up':delta<0?'down':'flat';
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 400 100');svg.setAttribute('aria-hidden','true');
        const svgPart=(name,attrs)=>{
          const item=document.createElementNS(svg.namespaceURI,name);
          for(const [attr,value] of Object.entries(attrs))item.setAttribute(attr,value);svg.append(item);return item;
        };
        // Break the line across a missing reading, so a gap never implies continuity.
        let start=0;
        for(let end=1;end<=series.length;end++){
          if(end<series.length&&!series[end].gap)continue;
          const points=pts.slice(start,end).map(p=>p.join(',')).join(' ');
          svgPart('polygon',{points:pts[start][0]+',100 '+points+' '+pts[end-1][0]+',100',fill:'currentColor',opacity:'.1'});
          svgPart('polyline',{points,fill:'none',stroke:'currentColor','stroke-width':2.8,'stroke-linejoin':'round',pathLength:1});
          start=end;
        }
        pts.forEach(([cx,cy],i)=>{
          const dot=svgPart('circle',{cx,cy,r:i===pts.length-1?4.4:3,fill:'currentColor'});
          const text=document.createElementNS(svg.namespaceURI,'title');
          text.textContent=formatTime.format(series[i].date)+' · '+show(k,series[i].value);dot.append(text);
        });
        const cursor=svgPart('line',{y1:0,y2:100,stroke:'currentColor','stroke-dasharray':'3 3'});
        const scrub=node('input','ma-scrub');scrub.type='range';scrub.min='0';scrub.max=String(series.length-1);
        scrub.setAttribute('aria-label',t('sample')+' · '+t(k));
        const reading=node('div','ma-reading'),when=node('time'),amount=node('bdi');
        reading.append(when,amount);
        const dots=svg.querySelectorAll('circle');
        scrub.oninput=()=>{
          const i=scrub.valueAsNumber,point=series[i];
          cursor.setAttribute('x1',pts[i][0]);cursor.setAttribute('x2',pts[i][0]);
          dots.forEach((dot,j)=>dot.setAttribute('r',i===j?'6':'3'));
          when.dateTime=new Date(point.date).toISOString();when.textContent=dateTime.format(point.date);
          amount.textContent=show(k,point.value);
          scrub.setAttribute('aria-valuetext',when.textContent+' · '+amount.textContent);
        };
        scrub.value=restore?.value??scrub.max;scrub.oninput();
        const range=node('div','ma-extremes');range.id='ma-extremes';
        scrub.setAttribute('aria-describedby',range.id);
        range.append(node('span','',t('minimum')+' · '+show(k,lo)),node('span','',t('maximum')+' · '+show(k,hi)));
        line.append(svg,scrub);chartBox.append(line,reading,range);
        if(restore)scrub.focus({preventScroll:true});
      }
      if(series.length){
        const details=node('details','ma-history');details.open=!!chartBox.dataset.expanded;
        details.ontoggle=()=>{if(details.isConnected)chartBox.dataset.expanded=details.open?'1':'';};
        details.append(node('summary','',t('details'),'history'));
        for(const point of series.slice().reverse()){
          const pair=node('div');pair.append(node('time','',dateTime.format(point.date)),node('bdi','',show(k,point.value)));details.append(pair);
        }
        chartBox.append(details);
      }
      const dest=k==='support'?'inbox':['latency','connections','incidents'].includes(k)?'guide':'review';
      const monitor=home.querySelector('.cm-launch');
      const route={guide:'#server-guide',inbox:'#support',review:'#companies'}[dest];
      if(dest!=='inbox'||support)chartBox.append(btn('ma-jump',t(dest),{inbox:'support',review:'companies',guide:'server'}[dest],()=>{
        dialog.close();
        if(dest==='review'&&monitor&&!monitor.disabled&&!monitor.hidden)monitor.click();
        else location.hash=route;
      }));
    }
    function open(k){
      chosen=k;settings.open=false;
      for(const [key,box] of checks)box.checked=prefs.selected.includes(key);
      speed.value=String(prefs.interval);apply.disabled=false;
      display();dialog.showModal();body.scrollTop=0;
      window.WFNavigationMotion?.reveal(dialog);
    }
    function schedule(){
      clearTimeout(timer);
      if(staticMode())auto=false;
      const text=t(auto?'pause':'play');
      pause.disabled=staticMode();pause.title=text;pause.setAttribute('aria-label',text);
      window.WFAdminEmoji?.art(pause.firstChild,auto?'pause':'play');
      if(!auto||disposed||document.hidden||home.hidden||home.closest('[inert]')||home.querySelector('dialog[open]')||
        hover||rail.contains(document.activeElement)||rail.scrollWidth<=rail.clientWidth+1)return;
      timer=setTimeout(()=>{
        const first=rail.firstElementChild;
        if(!first)return;
        const end=Math.abs(rail.scrollLeft)+rail.clientWidth>=rail.scrollWidth-3;
        current=end?0:(current+1)%tiles.size;
        const next=rail.children[current];
        const distance=Math.abs(next.offsetLeft-first.offsetLeft);
        rail.scrollTo({left:getComputedStyle(rail).direction==='rtl'?-distance:distance,behavior:'smooth'});
        schedule();
      },prefs.interval*1000);
    }
    const halt=()=>{auto=false;schedule();};
    rail.addEventListener('pointerdown',halt,{passive:true});
    rail.addEventListener('wheel',halt,{passive:true});
    rail.onpointerenter=e=>{if(e.pointerType==='mouse'&&matchMedia('(any-hover:hover)').matches){hover=true;schedule();}};
    rail.onpointerleave=()=>{hover=false;schedule();};
    rail.onfocusin=schedule;rail.onfocusout=()=>queueMicrotask(schedule);
    const pauseOnChange=()=>{if(home.hidden&&dialog.open)dialog.close();schedule();};
    const watcher=new MutationObserver(pauseOnChange);
    watcher.observe(home,{subtree:true,attributes:true,attributeFilter:['open']});
    watcher.observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-motion']});
    const visibility=new MutationObserver(pauseOnChange);
    visibility.observe(home,{attributes:true,attributeFilter:['hidden']});
    visibility.observe(home.closest('#content'),{attributes:true,attributeFilter:['inert']});
    const resize=new ResizeObserver(schedule);resize.observe(rail);
    document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',schedule);
    const badge=support?.querySelector('.platform-support-count');
    const unread=()=>record('support',/^\d+$/.test(badge?.dataset.unread)?Number(badge.dataset.unread):null);
    const inbox=new MutationObserver(unread);
    if(badge)inbox.observe(badge,{attributes:true,attributeFilter:['data-unread']});
    const byStatus=status=>rows.every(c=>['active','suspended'].includes(c.status))?rows.filter(c=>c.status===status).length:null;
    record('companies',state.total);record('active',byStatus('active'));record('suspended',byStatus('suspended'));
    record('accounts',rows.every(c=>valid(c.accounts))?rows.reduce((sum,c)=>sum+c.accounts,0):null);
    unread();
    function deadlines(tick){
      const reading=clocks?.snapshot?.();if(!reading||reading.busy)return;
      const data=rows.map(row=>reading.items.get(row.id)?.subscription);
      const verified=Number.isFinite(reading.now)&&data.every(item=>item&&(item.hasSubscription===false||
        (item.hasSubscription===true&&Number.isFinite(Date.parse(item.expiresAt||'')))));
      const left=data.filter(s=>s?.hasSubscription&&s.expiresAt).map(s=>Date.parse(s.expiresAt)-reading.now);
      for(const [key,list] of [['due',left.filter(n=>n>0&&n<=7*86400000)],['expired',left.filter(n=>n<=0)]]){
        const count=verified?list.length:null;
        if(!tick||values.get(key)!==count)record(key,count);
      }
    }
    const unsub=clocks?.subscribe?.(deadlines);
    deadlines(false);
    const stopServer=server?.subscribeReadings?.(data=>{
      record('latency',data.latency);
      for(const k of ['incidents','connections'])record(k,data[k],data.checkedAt||Date.now());
    });
    const max=Math.max(1,...rows.map(c=>valid(c.accounts)?c.accounts:0));
    if(rows.length)bars.append(node('h4','',t('distribution')+' · '+t('page'),'companies'));
    for(const r of rows){
      const link=node('a','ma-bar');link.href='#company/'+r.id;
      const track=node('span','ma-track'),fill=node('i');
      fill.style.width=(valid(r.accounts)?r.accounts*100/max:0)+'%';track.append(fill);
      link.append(node('bdi','',r.name),track,node('bdi','',show('accounts',r.accounts)));
      link.onclick=()=>dialog.close();bars.append(link);
    }
    drawTape();schedule();
    return {dispose(){
      disposed=true;consoleView?.dispose();clearTimeout(timer);unsub?.();stopServer?.();resize.disconnect();watcher.disconnect();visibility.disconnect();inbox.disconnect();
      document.removeEventListener('visibilitychange',schedule);reduced.removeEventListener('change',schedule);
      if(dialog.open)dialog.close();dialog.remove();ticker.remove();
    }};
  }
  window.WFAdminMarket=Object.freeze({mount});
})();
