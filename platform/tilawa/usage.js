/* Only the authenticated Tilawa aggregate belongs here. No global plan rows,
   relay invoices, device details or estimates of personal consumption. */
(()=>{
  'use strict';
  const labels={
    refresh:['تحديث القياس','Refresh usage','Kullanımı yenile','Actualiser les mesures','Обновить данные'],
    reading:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    failure:['تعذّرت قراءة الاستهلاك. حاول مجددًا.','Could not read usage. Try again.','Kullanım alınamadı. Tekrar deneyin.','Mesures indisponibles. Réessayez.','Не удалось получить данные. Повторите попытку.'],
    offline:['انقطع الاتصال. نتحقق مجددًا عند عودته.','Offline. We’ll check again when connected.','Bağlantı yok. Bağlanınca tekrar deneyeceğiz.','Hors ligne. Nouvelle vérification à la reconnexion.','Нет сети. Повторим проверку при подключении.'],
    stale:['قراءة الخادم قديمة. حدّث القياس.','The server reading is out of date. Refresh usage.','Sunucu verileri eski. Kullanımı yenileyin.','Les mesures du serveur sont anciennes. Actualisez-les.','Данные сервера устарели. Обновите их.'],
    capacity:['سعة تسجيل القياسات هذا الشهر','Monthly metering capacity','Aylık ölçüm kapasitesi','Capacité de mesure mensuelle','Лимит сбора статистики за месяц'],
    reports:['التقارير المستلمة','Reports received','Alınan raporlar','Rapports reçus','Получено отчётов'],
    sessions:['الجلسات المسجّلة','Recorded sessions','Kaydedilen oturumlar','Sessions enregistrées','Учтено сеансов'],
    high:['بلغ تسجيل القياسات ٨٠٪ من سعته أو أكثر.','Metering is at 80% capacity or more.','Ölçüm kapasitesinin en az %80’i doldu.','La collecte atteint au moins 80 % de sa capacité.','Занято не менее 80 % лимита сбора данных.'],
    full:['بلغ التسجيل حدّه. قد تنقص بعض القراءات.','Metering limit reached. Some readings may be missing.','Ölçüm sınırına ulaşıldı. Bazı veriler eksik olabilir.','Limite de collecte atteinte. Certaines mesures peuvent manquer.','Достигнут лимит сбора. Некоторые данные могут отсутствовать.'],
    terms:[
      'هذه الحدود لحفظ التقارير فقط. لا تتوفر هنا حصة البث أو تكلفته لدى المزوّد.',
      'These limits apply to recording reports only. Provider streaming quotas and charges are unavailable here.',
      'Bu sınırlar yalnızca rapor kaydı içindir. Sağlayıcının yayın kotası ve ücreti burada gösterilemiyor.',
      'Ces limites concernent la collecte seule. Quotas et tarifs de diffusion du fournisseur indisponibles ici.',
      'Лимиты относятся только к сбору отчётов. Данные о квоте и стоимости трансляций у провайдера недоступны.'
    ],
    hostGrants:["حلقات بإذن استضافة سارٍ","Rooms with hosting permission","Geçerli yayın izinli odalar","Salons autorisés à diffuser","Комнаты с правом на эфир"],
    dayRooms:["تسجيلات الحلقات خلال ٢٤ ساعة","Room registrations in 24 h","24 saatte oda kayıtları","Salons inscrits en 24 h","Регистрации комнат за 24 ч"],
    serverInfo:["من الخادم مباشرة. إذن الاستضافة لا يعني أن البث مستمر.","Server activity. Permission does not imply live media.","Sunucu etkinliği. İzin, yayının sürdüğünü göstermez.","Activité du serveur. Une autorisation ne confirme pas la diffusion.","Данные сервера. Разрешение ещё не означает активную трансляцию."],
    guide:["ينتقل الصوت والفيديو بين الأجهزة مباشرة. تظهر الأرقام بعد وصول أول قياس مجهول من اتصال نشط. غياب التقارير لا يعني أن الاستهلاك صفر.","Media flows directly between devices. Usage appears after an active connection sends anonymous counts. No reports does not mean zero usage.","Medya doğrudan cihazlar arasında aktarılır. İlk anonim rapor geldiğinde kullanım görünür. Rapor yoksa tüketim sıfır kabul edilmez.","Le média passe entre appareils. Les mesures apparaissent dès le premier rapport anonyme. Sans rapport, le volume reste inconnu.","Передача идёт между устройствами. Объёмы появятся после первого анонимного отчёта. Отсутствие отчёта не означает нулевой расход."]
  };
  function el(tag,cls,text,icon){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    if(icon)window.WFAdminEmoji?.mark(node,icon);
    return node;
  }
  const count=v=>Number.isSafeInteger(v)&&v>=0;
  const interval=30000, maxAge=120000;
  function mount({host,language,request}){
    const languages=['ar','en','tr','fr','ru'];
    const lang=languages.includes(language)?language:'en',t=k=>labels[k][languages.indexOf(lang)];
    const format=new Intl.NumberFormat(lang).format;
    const summary=window.WFSubscriptionUsage.tilawaSummary,intro=summary(null,lang);
    const card=el('div','tl-usage su-tilawa'),head=el('div','su-head'),body=el('div','tl-readings');
    const button=el('button','platform-interactive',t('refresh'),'refresh'),status=el('div','tl-check');
    button.type='button';card.dataset.markMotion='card';
    head.append(el('h3','',intro.title,'chart'),button);
    status.setAttribute('role','status');
    card.append(head,status,body,el('small','',intro.note));host.append(card);

    function limitsBox(limits,sessions){
      if(!limits||![limits.sessions,limits.reports,limits.maxSessions,limits.maxReports].every(count)||
        limits.sessions!==sessions||limits.reports<sessions||!limits.maxReports||!limits.maxSessions)return null;
      const box=el('section','tl-capacity');
      box.append(el('h4','',t('capacity'),'server'));
      const peak=Math.max(sessions/limits.maxSessions,limits.reports/limits.maxReports);
      if(peak>=.8)box.append(el('strong','tl-warning',t(peak>=1?'full':'high'),'warning'));
      for(const [label,value,max] of [['reports',limits.reports,limits.maxReports],['sessions',sessions,limits.maxSessions]]){
        const row=el('div','tl-limit'),amount=el('bdi','',format(value)+' / '+format(max));
        const progress=el('progress');
        amount.dir='ltr';progress.max=max;progress.value=Math.min(value,max);
        progress.setAttribute('aria-label',t(label));
        row.append(el('span','',t(label)),amount,progress);box.append(row);
      }
      box.append(el('small','',t('terms')));
      return box;
    }
    let expired,timer,stopped=false,paused=false,visible=false,busy=false,epoch=0;
    function reset(state){
      clearTimeout(expired);body.replaceChildren();
      card.dataset.sample=state;status.textContent=t(state);
    }
    function display(reply){
      const sample=reply?.tilawa,report=summary(sample,lang);
      if(reply?.ok!==true||!sample)return reset('failure');
      const at=Date.parse(sample.capturedAt),start=Date.parse(sample.periodStart),end=Date.parse(sample.periodEnd);
      const now=Date.now(),month=new Date(at);
      if(at+maxAge<=now||end<=now)return reset('stale');
      if(!report.meta||start!==Date.UTC(month.getUTCFullYear(),month.getUTCMonth(),1)||
        end!==Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1))return reset('failure');
      const empty=sample.sessions===0&&sample.lastReportAt===null&&sample.liveSessions===0&&
        ['seconds','videoSeconds','audioSent','audioReceived','videoSent','videoReceived'].every(k=>sample[k]===0);
      if(!empty&&(!report.fields.length||
        (sample.liveSessions>0)!==(at-Date.parse(sample.lastReportAt)<=90000)))return reset('failure');
      clearTimeout(expired);
      expired=setTimeout(()=>reset('stale'),Math.min(at+maxAge,end)-now);
      card.dataset.sample=empty?'empty':'reported';
      status.textContent=empty?intro.missing:'';
      const stamp=el('small','tl-stamp');
      for(const [i,entry] of report.meta.split(' · ').entries()){
        stamp.append(el('span','',entry,i===0?'calendar':null));
      }
      body.replaceChildren(stamp);
      const usage=reply.serverActivity;
      if(count(usage?.authorizedRooms)&&count(usage?.registered24h)){
        const activity=el('section','tl-activity');
        for(const [key,value] of [['hostGrants',usage.authorizedRooms],['dayRooms',usage.registered24h]]){
          const line=el('div','tl-limit');
          line.append(el('span','',t(key)),el('bdi','',format(value)));
          activity.append(line);
        }
        activity.append(el('small','',t('serverInfo')));body.append(activity);
      }
      if(empty)body.append(el('p','tl-guide',t('guide')));
      else{
        const totals=el('div','su-totals');
        for(const [label,value] of report.fields){
          const cell=el('div'),reading=el('strong','',value);
          reading.dir='auto';cell.append(el('span','',label),reading);totals.append(cell);
        }
        body.append(totals);
      }
      const capacity=limitsBox(reply.meterLimits,sample.sessions);
      if(capacity)body.append(capacity);
    }
    function active(){
      return !stopped&&!paused&&!document.hidden&&card.isConnected&&
        !card.closest('[hidden],[inert]')&&card.getClientRects().length>0;
    }
    async function refresh(){
      if(!visible)return sync();
      if(!active()||busy||navigator.onLine===false)return;
      clearTimeout(timer);
      const version=epoch,canSend=()=>version===epoch&&active()&&navigator.onLine!==false;
      busy=true;button.disabled=true;button.setAttribute('aria-busy','true');
      if(!body.childElementCount)status.textContent=t('reading');
      try{
        const response=await request(canSend);
        if(canSend())display(response);
      }catch{if(canSend())reset('failure');}
      finally{
        busy=false;button.removeAttribute('aria-busy');button.disabled=navigator.onLine===false;
        if(canSend())timer=setTimeout(refresh,interval);
        else if(visible&&active()&&navigator.onLine!==false)refresh();
      }
    }
    function sync(){
      const next=active()&&navigator.onLine!==false;
      if(visible===next){
        if(!next&&active()){button.disabled=true;reset('offline');}
        return;
      }
      visible=next;epoch++;clearTimeout(timer);clearTimeout(expired);
      button.disabled=busy||navigator.onLine===false;
      if(visible)return refresh();
      reset(navigator.onLine===false?'offline':'reading');
    }
    function hide(){paused=true;sync();}
    function show(){paused=false;sync();}
    // The console mounts this card before adding its slot to the dashboard.
    // Observe only the current ancestor chain once attached. A hidden slot
    // invalidates in-flight work even when the user immediately switches back.
    let attached=false;
    const observer=new MutationObserver(records=>{
      if(!card.isConnected&&attached){destroy();return;}
      if(records.some(record=>record.type==='childList'))watch();
      sync();
    });
    function watch(){
      observer.disconnect();
      if(!card.isConnected){
        observer.observe(document.documentElement,{childList:true,subtree:true});return;
      }
      attached=true;
      for(let node=host;node;node=node.parentElement){
        observer.observe(node,{attributes:true,attributeFilter:['inert','hidden'],childList:node!==host});
      }
    }
    watch();
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('online',sync);window.addEventListener('offline',sync);
    window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);
    button.onclick=refresh;sync();
    function destroy(){
      stopped=true;epoch++;clearTimeout(timer);clearTimeout(expired);
      observer.disconnect();button.onclick=null;card.remove();
      document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('online',sync);window.removeEventListener('offline',sync);
      window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);
    }
    return {refresh,destroy};
  }
  window.WFTilawaUsage=Object.freeze({mount});
})();
