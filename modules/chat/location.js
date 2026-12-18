(function(root){
  'use strict';
  const langs=['en','ar','tr','fr','ru'];
  const copy={
    title:['Current location','موقعي الحالي','Güncel konum','Ma position actuelle','Моё местоположение'],
    recipient:['Conversation','المحادثة','Sohbet','Discussion','Чат'],
    team:['Company team','فريق الشركة','Şirket ekibi','Équipe de l’entreprise','Команда компании'],
    group:['Group conversation','محادثة المجموعة','Grup sohbeti','Discussion de groupe','Групповой чат'],
    direct:['Private conversation','محادثة خاصة','Özel sohbet','Discussion privée','Личный чат'],
    how:['Get one location and review it here. Insert adds a map link to your private chat draft. Tap Send to share it with this conversation.',
      'حدّد موقعك مرة واحدة وراجعه هون. لما تضيف الرابط بينحفظ بمسودتك الخاصة. اضغط إرسال ليشوفه الطرف التاني بهالمحادثة.',
      'Konumunuzu bir kez alıp burada kontrol edin. Ekle, harita bağlantısını özel taslağınıza ekler. Bu sohbette paylaşmak için Gönder’e dokunun.',
      'Relevez votre position une fois et vérifiez-la ici. Le lien sera ajouté à votre brouillon privé. Touchez Envoyer pour le partager dans cette discussion.',
      'Определите местоположение один раз и проверьте его. Ссылка на карту добавится в личный черновик. Нажмите «Отправить», чтобы поделиться ею в этом чате.'],
    capture:['Get my location','حدّد موقعي','Konumumu al','Obtenir ma position','Определить местоположение'],
    insert:['Insert into draft','إضافة للمسودة','Taslağa ekle','Insérer dans le brouillon','Вставить в черновик'],
    waiting:['Waiting for your device’s location…','بانتظار تحديد الموقع من جهازك…','Cihazın konumu bekleniyor…','Recherche de la position de l’appareil…','Ожидаем координаты устройства…'],
    denied:['Location permission was not allowed. You can change it in the browser’s site settings and try again.','ما تم السماح بالموقع. فيك تغيّر الإذن بإعدادات الموقع بالمتصفح وتجرّب مرة تانية.','Konum izni verilmedi. Tarayıcının site ayarlarından izni değiştirip tekrar deneyebilirsiniz.','L’accès à la position a été refusé. Vous pouvez modifier cette autorisation dans les paramètres du site et réessayer.','Доступ к геолокации запрещён. Измените разрешение в настройках сайта и повторите попытку.'],
    timeout:['The location request timed out. Try again.','انتهت مهلة تحديد الموقع. جرّب مرة تانية.','Konum isteği zaman aşımına uğradı. Tekrar deneyin.','Le délai de géolocalisation est dépassé. Réessayez.','Время ожидания истекло. Попробуйте ещё раз.'],
    failed:['Your device could not provide a current location. Try again.','ما قدر جهازك يحدّد موقعك الحالي. جرّب مرة تانية.','Cihaz güncel konumu sağlayamadı. Tekrar deneyin.','L’appareil n’a pas pu fournir de position actuelle. Réessayez.','Устройство не определило текущее местоположение. Попробуйте ещё раз.'],
    unsupported:['Location is unavailable here. Open the app using HTTPS in a browser with location support.','تحديد الموقع مو متاح هون. افتح التطبيق باتصال HTTPS بمتصفح بيدعم الموقع.','Konum burada kullanılamıyor. Uygulamayı konum destekleyen bir tarayıcıda HTTPS ile açın.','La position est indisponible ici. Ouvrez l’application en HTTPS dans un navigateur compatible.','Геолокация здесь недоступна. Откройте приложение по HTTPS в браузере с поддержкой геолокации.'],
    draftFull:['The link could not be inserted. Check the draft length and try again.','تعذّرت إضافة الرابط. تأكّد من طول المسودة وجرّب مرة تانية.','Bağlantı eklenemedi. Taslağın uzunluğunu kontrol edip tekrar deneyin.','Le lien n’a pas pu être inséré. Vérifiez la longueur du brouillon puis réessayez.','Вставить ссылку не удалось. Проверьте длину черновика и попробуйте ещё раз.'],
    coordinates:['Coordinates','الإحداثيات','Koordinatlar','Coordonnées','Координаты'],
    accuracy:['Estimated accuracy','الدقة التقريبية','Tahmini doğruluk','Précision estimée','Оценка точности'],
    time:['Captured at','وقت تحديد الموقع','Alınma zamanı','Heure du relevé','Время определения'],
    shared:['Shared location','موقع مشترك','Paylaşılan konum','Position partagée','Местоположение'],
    map:['Open map','فتح الخريطة','Haritayı aç','Ouvrir la carte','Открыть карту']
  };
  const coordinate=n=>Number(n.toFixed(6)).toFixed(6);
  function mapLink(lat,lon){
    const url=new URL('https://www.openstreetmap.org/');
    url.searchParams.set('mlat',lat);url.searchParams.set('mlon',lon);url.hash='map=17/'+lat+'/'+lon;
    return url.href;
  }
  function readLink(text){
    if(typeof text!=='string'||text.length>180)return null;
    const link=text.trim(),prefix='https://www.openstreetmap.org/?mlat=';
    if(!link.startsWith(prefix))return null;
    const url=new URL(link),lat=url.searchParams.get('mlat'),lon=url.searchParams.get('mlon');
    const valid=(s,limit)=>typeof s==='string'&&/^-?(?:0|[1-9]\d{0,2})\.\d{6}$/.test(s)&&Math.abs(Number(s))<=limit&&coordinate(Number(s))===s;
    return valid(lat,90)&&valid(lon,180)&&mapLink(lat,lon)===link?{lat,lon,link}:null;
  }
  function create({api,lang,room,roomNow,dialog,el,act,stage}){
    let current=null,alive=true;
    const tr=k=>copy[k][Math.max(0,langs.indexOf(lang()))];
    function principal(){
      const s=api.getSession?.(),who=s?.userId||s?.currentAccount?.id;
      if(!who||s.authenticated===false&&!s.offlineVerified)return null;
      return JSON.stringify([who,s.workspaceId,s.authGeneration,s.sessionVersion,s.sessionId,s.currentAccount?.sessionVersion]);
    }
    const allowed=r=>alive&&r&&roomNow(r.id)&&api.can('chat.edit')&&!!principal();
    function close(){
      if(!current)return;
      const view=current;current=null;view.sample=null;view.dialog.close();view.body.replaceChildren();
    }
    function valid(view){
      if(!alive||!view.dialog.open||current!==view)return false;
      if(principal()!==view.principal||!roomNow(view.roomId)||!allowed(room())){close();return false;}
      return true;
    }
    function open(r){
      if(!allowed(r))return;
      close();
      const {d,body}=dialog(tr('title')),view={dialog:d,body,roomId:r.id,principal:principal(),sample:null};
      d.classList.add('wf-chat-location-picker');current=view;
      d.addEventListener('close',()=>{if(current===view)current=null;view.sample=null;body.replaceChildren();},{once:true});
      const recipient=el('p'),name=el('bdi',r.name||r.peer?.name||tr(r.kind==='direct'?'direct':r.kind==='team'?'team':'group'));
      recipient.append(el('span',tr('recipient')+' · '),name);
      const status=el('p'),details=el('dl',null,'wf-chat-location-details'),buttons=el('div',null,'wf-chat-location-actions');
      status.setAttribute('role','status');details.hidden=true;
      function fail(code){
        if(!valid(view))return;
        view.sample=null;details.replaceChildren();details.hidden=true;insert.hidden=true;capture.disabled=false;
        status.textContent=tr(code===1?'denied':code===3?'timeout':'failed');
      }
      const capture=act(tr('capture'),event=>{
        if(!valid(view)||capture.disabled||event?.isTrusted!==true)return;
        view.sample=null;details.replaceChildren();details.hidden=true;insert.hidden=true;capture.disabled=true;
        status.textContent=tr('waiting');
        const request=Symbol();view.request=request;
        try{
          root.navigator.geolocation.getCurrentPosition(position=>{
            if(!valid(view)||view.request!==request)return;
            const {latitude,longitude,accuracy}=position?.coords||{},reported=position?.timestamp,now=Date.now();
            // Some WebKit providers report epoch microseconds. Accept that representation only for a fresh sample.
            const time=Number.isFinite(reported)&&Math.abs(reported/1000-now)<=60000?reported/1000:reported;
            if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180||
              !Number.isFinite(accuracy)||accuracy<0||!Number.isFinite(time)||Math.abs(now-time)>60000){fail(2);return;}
            const lat=coordinate(latitude),lon=coordinate(longitude),when=el('time',new Date(time).toLocaleString(lang(),{numberingSystem:'latn'}));
            when.dateTime=new Date(time).toISOString();
            const coords=el('dd',lat+', '+lon);coords.dir='ltr';
            const saved=el('dd');saved.append(when);
            const accuracyText=new Intl.NumberFormat(lang(),{numberingSystem:'latn',style:'unit',unit:'meter',unitDisplay:'short',maximumFractionDigits:1}).format(accuracy);
            details.replaceChildren(el('dt',tr('coordinates')),coords,el('dt',tr('accuracy')),el('dd',accuracyText),el('dt',tr('time')),saved);
            view.sample=mapLink(lat,lon);details.hidden=false;status.textContent='';insert.hidden=false;capture.disabled=false;
          },error=>{if(view.request===request)fail(error?.code);},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
        }catch{fail(2);}
      });
      const insert=act(tr('insert'),()=>{
        if(!valid(view)||!view.sample)return;
        if(stage({roomId:view.roomId,text:view.sample})===false){status.textContent=tr('draftFull');return;}
        close();
      },'wf-collab-primary');
      capture.dataset.locationCapture='';insert.dataset.locationInsert='';insert.hidden=true;
      let supported=false;
      try{supported=root.isSecureContext&&typeof root.navigator.geolocation?.getCurrentPosition==='function';}catch{}
      if(!supported){capture.disabled=true;status.textContent=tr('unsupported');}
      buttons.append(capture,insert);body.append(recipient,el('p',tr('how')),status,details,buttons);
    }
    function render(message){
      if(!alive||message?.roomId&&!roomNow(message.roomId))return null;
      const point=readLink(message?.text);if(!point)return null;
      const card=el('div',null,'wf-chat-location-card'),coords=el('bdi',point.lat+', '+point.lon),a=el('a',tr('map'));
      coords.dir='ltr';a.href=point.link;a.target='_blank';a.rel='noopener noreferrer nofollow';a.referrerPolicy='no-referrer';
      card.append(el('strong',tr('shared')),coords,a);return card;
    }
    function check(){if(current)valid(current);}
    root.addEventListener('wf-cloud-session-change',check);root.addEventListener('wf-account-access-change',check);root.addEventListener('pagehide',close);
    return {choice:r=>allowed(r)?act(tr('title'),()=>open(r)):null,render,close,dispose(){
      alive=false;close();root.removeEventListener('wf-cloud-session-change',check);root.removeEventListener('wf-account-access-change',check);root.removeEventListener('pagehide',close);
    }};
  }
  root.WFChatLocation=Object.freeze({create});
})(window);
