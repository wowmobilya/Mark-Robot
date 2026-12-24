(function(root){
  'use strict';
  const prayers=['fajr','dhuhr','asr','maghrib','isha'];
  const methods=['Turkey','MuslimWorldLeague','Egyptian','Karachi','UmmAlQura'];
  const cities=[{lat:21.422,lon:39.826,method:'UmmAlQura'},{lat:33.514,lon:36.277,method:'MuslimWorldLeague'},{lat:41.008,lon:28.978,method:'Turkey'},{lat:30.044,lon:31.236,method:'Egyptian'},{lat:39.933,lon:32.860,method:'Turkey'},{lat:37.066,lon:37.383,method:'Turkey'},{lat:36.800,lon:34.633,method:'Turkey'},{lat:37.000,lon:35.322,method:'Turkey'},{lat:36.202,lon:37.134,method:'MuslimWorldLeague'}];
  const recordings={
    adhan:{file:'makkah-haram-clear',author:'Seyfula Islam',url:'https://commons.wikimedia.org/wiki/File:Adhan,_Great_Mosque_of_Mecca_-_Jan_21,_2013.webm',license:'CC BY 3.0'},
    damascus:{file:'damascus-old-city',author:'Fatema Omrani · Masmaa',url:'https://www.masmaa.org/en/audio/maghrib-call-to-prayer-from-old-damascus',license:'CC BY 4.0'},
    istanbul:{file:'istanbul-mosques',author:'pravda23',url:'https://freesound.org/people/pravda23/sounds/634304/',license:'CC0'},
    cairo:{file:'cairo-morning',author:'musesdelight · Masmaa',url:'https://www.masmaa.org/en/audio/morning-call-to-prayer-in-cairo',license:'CC0'},
    excerpt:{file:'makkah-sai-excerpt',author:'Masmaa',url:'https://www.masmaa.org/en/audio/call-to-prayer-sai-route',license:'CC BY'}
  };
  const regional=['adhan','damascus','istanbul','cairo'];
  const audibleMode=mode=>mode==='local'||Object.hasOwn(recordings,mode);
  const soundsAt=(mode,key)=>audibleMode(mode)&&(mode!=='cairo'||key==='fajr');
  const langs=['ar','en','tr','fr','ru'];
  const copy={
    accountNeeded:['سجّل الدخول لعرض المواقيت وحفظ إعداداتك على هذا الجهاز.','Sign in to see prayer times and save preferences on this device.','Vakitleri görmek ve ayarları bu cihazda saklamak için giriş yapın.','Connectez-vous pour afficher les horaires et enregistrer vos préférences sur cet appareil.','Войдите, чтобы посмотреть время молитв и сохранить настройки на этом устройстве.'],
    angles:["الفجر / العشاء", "Fajr / Isha", "İmsak / Yatsı", "Fajr / Isha", "Фаджр / Иша"],
    makkahInterval:["العشاء بعد المغرب بـ 90 دقيقة، وبـ 120 دقيقة في رمضان", "Isha is 90 minutes after Maghrib, or 120 in Ramadan", "Yatsı akşamdan 90, Ramazan’da 120 dakika sonra", "Isha a lieu 90 minutes après Maghrib, ou 120 pendant le ramadan", "Иша через 90 минут после Магриба, в Рамадан — через 120"],
    attribution:["مصدر التسجيل وترخيصه", "Recording source and licence", "Kayıt kaynağı ve lisansı", "Source et licence de l’enregistrement", "Источник и лицензия записи"],

    place:['الموقع وطريقة الحساب','Location and calculation','Konum ve hesaplama','Lieu et calcul','Место и расчёт'],
    preferences:['إعدادات المواقيت والأذان','Prayer and adhan settings','Vakit ve ezan ayarları','Réglages des horaires et de l’adhan','Настройки времени и азана'],
    cancel:['إلغاء','Cancel','Vazgeç','Annuler','Отмена'],
    playAdhan:['استمع للأذان','Listen to the adhan','Ezanı dinle','Écouter l’adhan','Слушать азан'],
    saved:['تم حفظ إعدادات المواقيت.','Prayer settings saved.','Vakit ayarları kaydedildi.','Réglages enregistrés.','Настройки сохранены.'],
    cities:[['مكة المكرّمة','دمشق','إسطنبول','القاهرة','أنقرة','غازي عنتاب','مرسين','أضنة','حلب'],['Makkah','Damascus','Istanbul','Cairo','Ankara','Gaziantep','Mersin','Adana','Aleppo'],['Mekke','Şam','İstanbul','Kahire','Ankara','Gaziantep','Mersin','Adana','Halep'],['La Mecque','Damas','Istanbul','Le Caire','Ankara','Gaziantep','Mersin','Adana','Alep'],['Мекка','Дамаск','Стамбул','Каир','Анкара','Газиантеп','Мерсин','Адана','Алеппо']],
    reference:['مرجع المواقيت','Timetable reference','Vakit kaynağı','Référence des horaires','Источник расписания'],
    refCalc:['شرح طرق الحساب','Calculation methods','Hesaplama yöntemleri','Méthodes de calcul','Методы расчёта'],
    compare:['المواقيت محسوبة للموقع والطريقة المختارين. راجع التقويم المحلي عند اختلاف المواقيت.','Times are calculated for your selected location and method. Check the local timetable for differences.','Vakitler seçtiğiniz konum ve yönteme göre hesaplanır. Fark varsa yerel takvimi kontrol edin.','Les horaires sont calculés pour le lieu et la méthode choisis. En cas d’écart, consultez le calendrier local.','Время рассчитывается для выбранных места и метода. При расхождениях сверьтесь с местным расписанием.'],
    sound:['أذان مسجّل','Recorded adhan','Ezan kaydı','Adhan enregistré','Запись азана'],
    recordings:['تسجيل الأذان','Adhan recording','Ezan kaydı seçimi','Enregistrement de l’adhan','Запись для воспроизведения'],
    recordingNames:[['مكة المكرّمة','دمشق الشام','إسطنبول، تركيا','القاهرة، مصر'],['Makkah','Damascus, Syria','Istanbul, Türkiye','Cairo, Egypt'],['Mekke','Şam, Suriye','İstanbul, Türkiye','Kahire, Mısır'],['La Mecque','Damas, Syrie','Istanbul, Turquie','Le Caire, Égypte'],['Мекка','Дамаск, Сирия','Стамбул, Турция','Каир, Египет']],
    recordingNotes:[['المسجد الحرام · 3:17','مقطع من أذان المغرب في دمشق القديمة · 1:00','نداء مساجد من شوارع إسطنبول · 4:53','مقطع صباحي للفجر · 1:03'],['Grand Mosque · 3:17','Old Damascus, Maghrib excerpt · 1:00','Istanbul mosques, street recording · 4:53','Morning excerpt for Fajr · 1:03'],['Mescid-i Haram · 3:17','Eski Şam, akşam ezanından bölüm · 1:00','İstanbul camileri, sokak kaydı · 4:53','Sabah ezanından bölüm · 1:03'],['Grande Mosquée · 3:17','Vieux Damas, extrait du Maghrib · 1:00','Mosquées d’Istanbul, prise de rue · 4:53','Extrait du matin pour Fajr · 1:03'],['Заповедная мечеть · 3:17','Старый Дамаск, фрагмент магриба · 1:00','Призыв мечетей с улиц Стамбула · 4:53','Утренний фрагмент для фаджра · 1:03']],
    morning:['يُشغَّل تسجيل القاهرة عند الفجر. لبقية الصلوات يظهر التذكير على الشاشة.','The Cairo morning recording plays at Fajr. Other prayers use an on-screen reminder.','Kahire sabah kaydı imsakta çalar. Diğer vakitlerde ekran uyarısı gösterilir.','L’enregistrement du Caire est diffusé au Fajr. Les autres prières ont un rappel à l’écran.','Утренняя запись из Каира звучит на фаджр. Для остальных молитв появится напоминание на экране.'],
    preview:['معاينة الصوت','Preview audio','Sesi dinle','Écouter un aperçu','Прослушать'],
    stop:['إيقاف الصوت','Stop audio','Sesi durdur','Arrêter le son','Остановить'],
    notification:['تفعيل إشعارات الجهاز','Enable device notifications','Cihaz bildirimlerini aç','Activer les notifications','Включить уведомления'],
    granted:['إشعارات الجهاز مفعّلة','Device notifications enabled','Cihaz bildirimleri açık','Notifications activées','Уведомления включены'],
    permissionSettings:['إشعارات الجهاز غير متاحة. تظهر التذكيرات داخل البرنامج.','Device notifications are unavailable. Reminders appear in the app.','Cihaz bildirimleri kullanılamıyor. Hatırlatmalar uygulamada görünür.','Notifications indisponibles. Les rappels s’affichent dans l’application.','Уведомления устройства недоступны. Напоминания появятся в приложении.'],
    timing:['تعمل التذكيرات عندما يكون البرنامج مفتوحًا. قد يطلب المتصفح نقرة لتشغيل الصوت.','Reminders run while the app is open. Your browser may ask you to tap to play audio.','Hatırlatmalar uygulama açıkken çalışır. Tarayıcı sesi çalmak için dokunmanızı isteyebilir.','Les rappels fonctionnent quand l’application est ouverte. Le navigateur peut demander un geste pour lire le son.','Напоминания работают, пока приложение открыто. Для звука браузер может потребовать нажатие.'],
    tomorrow:['غدًا','Tomorrow','Yarın','Demain','Завтра'],
    title:['مواقيت الصلاة','Prayer times','Namaz vakitleri','Horaires de prière','Время молитвы'],
    todayTimes:['مواقيت اليوم','Today’s prayer times','Bugünün namaz vakitleri','Horaires du jour','Время молитв сегодня'],
    fallback:['تعذّر تشغيل الأذان الكامل. يُشغَّل مقطع مكة المحفوظ.','The full adhan is unavailable. Playing the saved Makkah excerpt.','Tam ezan kullanılamıyor. Kayıtlı Mekke bölümü çalınıyor.','Adhan complet indisponible. Lecture de l’extrait de La Mecque enregistré.','Полный азан недоступен. Звучит сохранённый фрагмент из Мекки.'],
    remaining:['الوقت المتبقي','Time remaining','Kalan süre','Temps restant','Осталось'],
    next:['الصلاة القادمة','Next prayer','Sonraki namaz','Prochaine prière','Следующая молитва'],
    names:[['الفجر','الظهر','العصر','المغرب','العشاء'],['Fajr','Dhuhr','Asr','Maghrib','Isha'],['İmsak','Öğle','İkindi','Akşam','Yatsı'],['Fajr','Dhuhr','Asr','Maghrib','Isha'],['Фаджр','Зухр','Аср','Магриб','Иша']],
    open:['المواقيت والإعدادات','Times and settings','Vakitler ve ayarlar','Horaires et réglages','Расписание и настройки'],
    details:['التفاصيل','Details','Ayrıntılar','Détails','Подробнее'],
    sermon:['خطبة الجمعة','Friday sermon','Cuma hutbesi','Prêche du vendredi','Пятничная проповедь'],
    fridayPrayer:['صلاة الجمعة','Friday prayer','Cuma namazı','Prière du vendredi','Пятничная молитва'],
    country:['بلد خطبة الجمعة','Friday sermon country','Cuma hutbesi ülkesi','Pays du prêche','Страна для проповеди'],
    autoCountry:['حسب توقيت الموقع','From the location time zone','Konumun saat dilimine göre','D’après le fuseau du lieu','По часовому поясу места'],
    setup:['حدد موقعك لحساب المواقيت','Set your location to calculate times','Vakitler için konum belirleyin','Indiquez votre position','Укажите своё местоположение'],
    locate:['استخدام موقعي','Use my location','Konumumu kullan','Utiliser ma position','Определить местоположение'],
    coords:['خط العرض، خط الطول','Latitude, longitude','Enlem, boylam','Latitude, longitude','Широта, долгота'],
    method:['طريقة الحساب','Calculation method','Hesaplama yöntemi','Méthode de calcul','Метод расчёта'],
    methodNames:[['تقريب طريقة ديانت التركية','رابطة العالم الإسلامي','الهيئة المصرية','جامعة كراتشي','أم القرى، مكة'],['Türkiye (Diyanet approximation)','Muslim World League','Egyptian authority','University of Karachi','Umm al-Qura, Makkah'],['Türkiye (Diyanet’e yaklaşık)','Dünya İslam Birliği','Mısır Genel Kurumu','Karaçi Üniversitesi','Ümmü’l-Kurâ, Mekke'],['Turquie (approximation Diyanet)','Ligue islamique mondiale','Autorité égyptienne','Université de Karachi','Umm al-Qura, La Mecque'],['Турция (приближение Диянет)','Лига исламского мира','Египетское управление','Университет Карачи','Умм аль-Кура, Мекка']],
    asr:['حساب العصر','Asr calculation','İkindi hesabı','Calcul de l’Asr','Расчёт Асра'],
    schools:[['الجمهور','حنفي'],['Standard','Hanafi'],['Standart','Hanefî'],['Standard','Hanafite'],['Стандартный','Ханафитский']],
    mode:['التذكير أثناء فتح البرنامج','Reminder while the app is open','Uygulama açıkken hatırlat','Rappel quand l’application est ouverte','Напоминание в открытом приложении'],
    modes:[['متوقف','تنبيه فقط','أذان مكة'],['Off','Notification only','Makkah adhan'],['Kapalı','Yalnızca bildirim','Mekke ezanı'],['Désactivé','Notification seule','Adhan de La Mecque'],['Выключено','Только уведомление','Азан из Мекки']],
    excerpt:['مقطع من أذان مكة · 19 ثانية دون إنترنت','Makkah adhan excerpt · 19 seconds, offline','Mekke ezanından bölüm · 19 saniye, çevrimdışı','Extrait de l’adhan de La Mecque · 19 secondes, hors ligne','Фрагмент азана из Мекки · 19 секунд, офлайн'],
    recording:['تسجيلي على هذا الجهاز','My recording on this device','Bu cihazdaki kaydım','Mon enregistrement sur cet appareil','Моя запись на устройстве'],
    chooseAudio:['اختر ملفًا صوتيًا (حتى 12 ميبيبايت)','Choose audio (up to 12 MiB)','Ses dosyası seçin (en fazla 12 MiB)','Choisir un fichier audio (12 Mio maximum)','Выберите аудио (до 12 МиБ)'],
    listen:['استماع / إيقاف','Listen / stop','Dinle / durdur','Écouter / arrêter','Слушать / остановить'],
    save:['حفظ','Save','Kaydet','Enregistrer','Сохранить'],close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    forget:['مسح موقعي والتذكيرات','Clear my location and reminders','Konumu ve hatırlatmaları sil','Effacer ma position et mes rappels','Удалить местоположение и напоминания'],
    invalid:['تحقق من الإحداثيات أو أذونات الموقع.','Check the coordinates or location permission.','Koordinatları veya konum iznini kontrol edin.','Vérifiez les coordonnées ou l’autorisation de localisation.','Проверьте координаты или разрешение геолокации.'],
    missing:['يتعذر حساب هذه المواقيت في هذا الموقع والتاريخ.','Times unavailable for this date and location.','Bu tarih ve konum için vakit hesaplanamadı.','Horaires indisponibles à cette date et position.','Расписание недоступно для этой даты и места.'],
    soundFail:['تعذر تشغيل الأذان. اضغط للاستماع.','Audio unavailable. Tap to listen.','Ses çalınamadı. Dinlemek için dokunun.','Audio indisponible. Appuyez pour écouter.','Не удалось воспроизвести азан. Нажмите для повтора.'],
    writeFail:['تعذر حفظ الإعدادات على هذا الجهاز.','Could not save on this device.','Bu cihaza kaydedilemedi.','Enregistrement impossible sur cet appareil.','Не удалось сохранить на этом устройстве.']
  };
  function parseLocation(raw){
    const parts=String(raw).trim().split(/[,،;]/).map(x=>x.trim());
    if(parts.length!==2||parts.some(x=>!/^[-+]?\d{1,3}(?:\.\d+)?$/.test(x)))return null;
    const [lat,lon]=parts.map(Number);
    if(Math.abs(lat)>90||Math.abs(lon)>180)return null;
    return {lat:Math.round(lat*1000)/1000,lon:Math.round(lon*1000)/1000};
  }
  function calculate(config,now,library,lookup){
    const zone=lookup(config.lat,config.lon);
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now);
    const date=Object.fromEntries(parts.map(({type,value})=>[type,Number(value)]));
    const params=library.CalculationMethod[config.method]();
    params.madhab=library.Madhab[config.school];
    const ramadan=config.method==='UmmAlQura'?new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{month:'numeric',timeZone:'UTC'}):null;
    const rows=[];
    for(let offset=-1;offset<=1;offset++){
      const day=new Date(date.year,date.month-1,date.day+offset,12);
      if(ramadan){
        // The Islamic night begins at sunset. Use the calendar date of the fast following this evening.
        const nextMorning=new Date(Date.UTC(date.year,date.month-1,date.day+offset+1,12));
        params.ishaInterval=Number(ramadan.format(nextMorning))===9?120:90;
      }
      const times=new library.PrayerTimes(new library.Coordinates(config.lat,config.lon),day,params);
      for(const key of prayers){const at=times[key].getTime();if(Number.isFinite(at))rows.push({key,at,offset,friday:key==='dhuhr'&&day.getDay()===5});}
    }
    rows.sort((a,b)=>a.at-b.at);
    return {zone,rows};
  }
  if(typeof module==='object'&&module.exports){module.exports={calculate,parseLocation,copy,soundsAt,recordings};return;}
  const doc=root.document,track=doc.querySelector('.wf-greeting-faces');
  if(!track||!root.adhan||!root.tzlookup)return;
  const el=(tag,label)=>{const n=doc.createElement(tag);if(label)n.textContent=label;return n;};
  const lang=()=>Math.max(0,langs.indexOf(doc.documentElement.lang.split('-')[0]));
  const t=key=>copy[key][lang()];
  const face=el('section');face.id='wfPrayer';face.className='wf-greeting-extra wf-prayer-face';face.inert=true;
  face.setAttribute('aria-hidden','true');
  const mark=el('span');mark.className='wf-prayer-mark';mark.setAttribute('aria-hidden','true');
  mark.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 54h46M16 54V34h32v20M19 34c0-9 9-11 13-18 4 7 13 9 13 18M28 54v-8a4 4 0 0 1 8 0v8M9 50V22l3-7 3 7v7M49 29v-7l3-7 3 7v28M33 7a5 5 0 1 0 5 6 5 5 0 0 1-5-6Z"/></svg>';
  const title=el('strong');title.id='wfPrayerTitle';
  const line=el('span'),next=el('b'),open=el('button');open.type='button';open.id='wfPrayerOpen';open.className='btn';
  const actions=el('div');actions.className='wf-prayer-actions';
  const prayerGlyphs={
    fajr:'<path d="M3 18h18M5 14h14m-11 0a4 4 0 0 1 8 0M12 4v2m-6 2 1.5 1.5M18 8l-1.5 1.5"/>',
    dhuhr:'<path d="M3 21h18M6 21v-8h11v8M6 13c0-3.6 3.2-4.7 5.5-7 2.3 2.3 5.5 3.4 5.5 7M10 21v-3a1.5 1.5 0 0 1 3 0v3M20 21V8m-1 2h2M20 3v2m-1-1h2"/>',
    asr:'<path d="M3 19h18M5 15h14m-11 0v-1a4 4 0 0 1 8 0v1M12 5v2m-6 2 1.5 1.5M18 9l-1.5 1.5"/>',
    maghrib:'<path d="M3 18h18m-16 3h14M4 13h16m-12 0a4 4 0 0 0 8 0m-4-9v5m-2-2 2 2 2-2"/>',
    isha:'<path d="M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5ZM16 4v4m-2-2h4m2 3v2m-1-1h2"/>'
  };
  const schedule=el('dl');schedule.className='wf-prayer-home-times';schedule.hidden=true;
  const homeTimes=prayers.map(key=>{
    const tile=el('div'),label=el('span'),term=el('dt'),detail=el('dd'),value=el('time');
    const icon=el('span');icon.className='wf-prayer-home-icon';icon.setAttribute('aria-hidden','true');
    icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" focusable="false">'+prayerGlyphs[key]+'</svg>';
    term.append(icon,label);detail.append(value);tile.append(term,detail);schedule.append(tile);
    return {key,tile,label,value};
  });
  let scheduleRows,scheduleLocale;
  function updateHomeTimes(timetable,upcoming){
    const rows=timetable?.rows||null,locale=langs[lang()];
    if(scheduleRows!==rows||scheduleLocale!==locale){
      scheduleRows=rows;scheduleLocale=locale;
      schedule.setAttribute('aria-label',t('todayTimes'));
      const today=rows?.filter(row=>row.offset===0)||[];
      schedule.hidden=today.length===0;
      const format=today.length?new Intl.DateTimeFormat(locale,{numberingSystem:'latn',timeZone:timetable.zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):null;
      for(const {key,label,value} of homeTimes){
        const row=today.find(entry=>entry.key===key);
        label.textContent=name(key,row);value.textContent=row?format.format(row.at):'—';
        if(row)value.dateTime=new Date(row.at).toISOString();
        else value.removeAttribute('datetime');
      }
    }
    for(const {key,tile} of homeTimes){
      if(upcoming?.offset===0&&upcoming.key===key)tile.setAttribute('aria-current','time');
      else if(tile.hasAttribute('aria-current'))tile.removeAttribute('aria-current');
    }
  }
  function makeSermonButton(){
    const button=el('button',t('sermon'));button.type='button';button.className='btn wf-prayer-sermon';button.hidden=true;
    button.onclick=event=>{
      event.stopPropagation();
      const context=fridayContext(Date.now());
      if(!context||typeof root.WFFridaySermon?.open!=='function')return;
      root.WFFridaySermon.open(context);
    };
    return button;
  }
  const sermon=makeSermonButton();let modalSermon;
  const settingsOpen=doc.getElementById('wfPrayerSettingsOpen');
  if(settingsOpen)settingsOpen.hidden=false;
  const heading=el('div');heading.className='wf-prayer-heading';heading.append(mark,title);
  const nextLine=el('div');nextLine.className='wf-prayer-next-line';nextLine.append(line,next);
  const remaining=el('small'),progress=el('span'),fill=el('span');remaining.className='wf-prayer-remaining';
  progress.className='wf-prayer-progress';progress.setAttribute('aria-hidden','true');
  progress.append(fill);
  const countdown=el('div');countdown.className='wf-prayer-home-countdown';countdown.append(remaining,progress);
  actions.append(open,sermon);face.append(heading,nextLine,schedule,countdown,actions);track.append(face);
  const audio=new Audio();audio.preload='none';
  let localUrl='',audioGeneration=0,pendingAudio=null,preparedMode='';
  function recording(owner,key,operation,blob){
    return new Promise((resolve,reject)=>{
      const open=indexedDB.open('wf-prayer-audio-v1',1);
      open.onupgradeneeded=()=>open.result.createObjectStore('recordings');
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction('recordings',operation==='get'?'readonly':'readwrite');
        const store=tx.objectStore('recordings'),id=[owner,key];
        const request=operation==='put'?store.put(blob,id):store[operation](id);
        tx.oncomplete=()=>{db.close();resolve(request.result);};
        tx.onabort=tx.onerror=()=>{db.close();reject(tx.error);};
      };
    });
  }
  const notice=el('aside');notice.className='wf-prayer-notice';notice.setAttribute('role','status');notice.hidden=true;doc.body.append(notice);
  let config=null,scope='',cache=null,cacheDay='',modal=null,updatePreview=null,lastEvent='',noticeTimer,nextAt=0,nextStart=null;
  let monitorTimer,countdownTimer,lastFillTarget=0,lastFillTime=0;
  const storeId=()=>{if(['checking','locked'].includes(doc.documentElement.dataset.wfAccountState))return '';
    const account=root.WFAccountAccess?.actor?.(),cloud=root.WFCloud?.getSnapshot?.();
    return account?.id?'wf.prayer.v1.'+JSON.stringify([cloud?.workspaceId||'',account.id]):'';};
  function stopAudio(){
    audioGeneration++;pendingAudio?.abort();pendingAudio=null;preparedMode='';audio.pause();audio.removeAttribute('src');audio.load();
    if(localUrl){URL.revokeObjectURL(localUrl);localUrl='';}
  }
  function read(){
    try{const data=JSON.parse(localStorage.getItem(scope));if(!data||!parseLocation(data.lat+','+data.lon)||
      !methods.includes(data.method)||!['Shafi','Hanafi'].includes(data.school)||!['off','notice'].includes(data.mode)&&!audibleMode(data.mode))return null;
      return data;
    }catch{return null;}
  }
  function reload(){
    stopAudio();modal?.close();notice.hidden=true;scope=storeId();config=scope?read():null;cache=null;lastEvent='';
    if(prayerPage?.page.classList.contains('active'))settings();
    render();scheduleTimers();
  }
  const fmt=(at,zone,hourCycle)=>new Intl.DateTimeFormat(langs[lang()],{numberingSystem:'latn',timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle}).format(at);
  const name=(key,row)=>row?.friday?t('fridayPrayer'):t('names')[prayers.indexOf(key)];
  async function play(mode=config?.mode,chosen){
    const prepared=mode===preparedMode&&localUrl&&!chosen&&!audio.error&&scope===storeId();
    if(!prepared)stopAudio();
    const token=audioGeneration,owner=scope;
    let blob,asset;
    try{
      if(prepared){await audio.play();return token===audioGeneration&&owner===storeId();}
      if(mode==='local')blob=chosen||await recording(owner,config?.audioKey,'get');
      else if(recordings[mode]){
        pendingAudio=new AbortController();
        asset='./assets/prayer/'+recordings[mode].file+'.mp3';
        const response=await fetch(asset,{signal:pendingAudio.signal});
        if(!response.ok)throw Error('NO_AUDIO');
        blob=await response.blob();
      }
      if(token!==audioGeneration||owner!==storeId())return;
      if(!(blob instanceof Blob)||!blob.size)throw Error('NO_AUDIO');
      localUrl=URL.createObjectURL(blob);preparedMode=mode;audio.src=localUrl;
      try{await audio.play();}
      catch(error){
        // Some WebKit media backends require a byte-range source for MP3.
        // Only bundled audio can retry by path. Private recordings stay in memory.
        if(token!==audioGeneration||owner!==storeId())return;
        if(!asset||error?.name!=='NotSupportedError')throw error;
        URL.revokeObjectURL(localUrl);localUrl='';preparedMode='';
        audio.src=asset;await audio.play();
      }
      return token===audioGeneration&&owner===storeId();
    }catch(error){
      if(token!==audioGeneration||owner!==storeId())return;
      stopAudio();
      if(mode!=='adhan'||error?.name==='NotAllowedError')throw error;
      if(await play('excerpt')&&owner===storeId()){message(t('fallback'),true,'excerpt');return true;}
    }finally{if(token===audioGeneration)pendingAudio=null;}
  }
  function message(label,offerPlay=false,sourceMode=config?.mode){
    clearTimeout(noticeTimer);notice.replaceChildren(el('strong',label));
    if(offerPlay){const b=el('button',t('listen'));b.type='button';b.onclick=()=>audio.paused?play(sourceMode).catch(()=>{}):stopAudio();notice.append(b);}
    const close=el('button',t('close'));close.type='button';close.onclick=()=>{notice.hidden=true;stopAudio();};notice.append(close);
    notice.hidden=false;noticeTimer=setTimeout(()=>{notice.hidden=true;},offerPlay?200000:45000);
  }
  function alertPrayer(row){
    const owner=scope,id=String(row.at),settings=config,mode=settings.mode;
    const stillDue=()=>{const elapsed=Date.now()-row.at;return storeId()===owner&&config===settings&&elapsed>=0&&elapsed<60000;};
    if(lastEvent===id)return;
    lastEvent=id;
    const fire=async()=>{
      if(!stillDue())return;
      try{if(localStorage.getItem(owner+'.last')===id)return;localStorage.setItem(owner+'.last',id);}catch{return;}
      const label=t('title')+' · '+name(row.key,row);message(label,soundsAt(mode,row.key));
      if(root.Notification?.permission==='granted'){
        try{
          const reg=await navigator.serviceWorker?.getRegistration();
          if(!stillDue())return;
          const options={tag:'wf-prayer-'+id,silent:true};
          if(reg)await reg.showNotification(label,options);
          else if(typeof root.Notification==='function')new root.Notification(label,options);
        }catch{}
      }
      if(soundsAt(mode,row.key)&&stillDue())play(mode).catch(()=>{if(stillDue())message(t('soundFail'),true,mode);});
    };
    if(navigator.locks)navigator.locks.request('wf-prayer-'+owner,fire).catch(()=>{});else fire();
  }
  function render(){
    title.textContent=t('title');open.textContent=t('details');open.title=t('open');open.disabled=!scope;
    if(settingsOpen){settingsOpen.textContent=t('open');settingsOpen.disabled=!scope;}
    line.textContent=config?t('next'):t('setup');nextAt=0;nextStart=null;
    const now=Date.now();
    if(!config){next.textContent='';updateHomeTimes();updateCountdown(now);syncSermon(now);return;}
    try{
      const zone=cache?.zone||root.tzlookup(config.lat,config.lon);
      const day=new Intl.DateTimeFormat('en-CA',{timeZone:zone}).format(now);
      if(!cache||cacheDay!==day){cache=calculate(config,new Date(now),root.adhan,root.tzlookup);cacheDay=day;}
      const upcoming=cache.rows.find(r=>r.at>now);
      updateHomeTimes(cache,upcoming);
      next.textContent=upcoming?name(upcoming.key,upcoming)+' · '+fmt(upcoming.at,zone,'h23')+(upcoming.offset>0?' · '+t('tomorrow'):''):t('missing');
      if(upcoming){
        nextAt=upcoming.at;
        nextStart=cache.rows[cache.rows.indexOf(upcoming)-1]?.at??null;
      }
      updateCountdown(now);
      syncSermon(now);
      const due=cache.rows.find(r=>now>=r.at&&now-r.at<60000);
      if(due&&config.mode!=='off'&&storeId()===scope)alertPrayer(due);
    }catch{cache=null;nextAt=0;nextStart=null;updateHomeTimes();updateCountdown(now);next.textContent=t('missing');syncSermon(now);}
  }
  const digits=langs.map(locale=>new Intl.NumberFormat(locale,{numberingSystem:'latn',minimumIntegerDigits:2,useGrouping:false}));
  const timeLabel=el('span'),clock=el('bdi');clock.dir='ltr';
  remaining.append(timeLabel,clock);
  function clockValue(node,target,now){
    const seconds=Math.max(0,Math.ceil((target-now)/1000)),format=digits[lang()];
    const value=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>format.format(n)).join(':');
    if(node.textContent!==value)node.textContent=value;
  }
  function updateCountdown(now){
    const target=nextAt,start=nextStart;
    if(countdown.hidden!==!target)countdown.hidden=!target;
    if(clock.hidden!==!target)clock.hidden=!target;
    setUrgency(face,target-now);
    const label=t('remaining');
    if(timeLabel.textContent!==label)timeLabel.textContent=label;
    const showProgress=!!target&&Number.isFinite(start)&&target>start;
    const tick=now-lastFillTime;
    if(tick!==0||target!==lastFillTarget||!showProgress){
      face.toggleAttribute('data-prayer-interpolate',showProgress&&!face.inert&&!doc.hidden
        &&target===lastFillTarget&&tick>0&&tick<=1500);
    }
    lastFillTarget=showProgress?target:0;
    lastFillTime=now;
    if(progress.hidden===showProgress)progress.hidden=!showProgress;
    if(target){
      clockValue(clock,target,now);
      if(showProgress){
        const elapsed=String(Math.max(0,Math.min(1,(now-start)/(target-start))));
        if(fill.style.getPropertyValue('--prayer-elapsed')!==elapsed)fill.style.setProperty('--prayer-elapsed',elapsed);
      }
    }
  }
  function setUrgency(element,remainingMs){
    const tone=remainingMs>0&&remainingMs<=5*60000?'soon':remainingMs>0&&remainingMs<=15*60000?'near':'normal';
    if(element.dataset.prayerUrgency!==tone)element.dataset.prayerUrgency=tone;
  }
  function fridayContext(now){
    if(!config||!cache?.zone||!scope||storeId()!==scope||root.WFAccountAccess?.canRoute?.('friday-sermon')===false)return null;
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{
      timeZone:cache.zone,calendar:'gregory',numberingSystem:'latn',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit'
    }).formatToParts(now).map(part=>[part.type,part.value]));
    if(parts.weekday!=='Fri')return null;
    const country=/^[A-Z]{2}$/.test(config.sermonCountry||'')?config.sermonCountry:root.WFFridaySources?.forZone(cache.zone);
    if(!country)return null;
    const place=cities.findIndex(city=>city.lat===config.lat&&city.lon===config.lon);
    const named=root.WFTurkeyLocationPicker?.resolve(config);
    return {country,region:named?root.WFTurkeyLocationPicker.name(named):place>=0?t('cities')[place]:cache.zone,date:parts.year+'-'+parts.month+'-'+parts.day};
  }
  function syncSermon(now){
    const enabled=typeof root.WFFridaySermon?.open==='function'&&!!fridayContext(now);
    for(const button of [sermon,modalSermon])if(button){
      if(button.hidden===enabled)button.hidden=!enabled;
      if(button.textContent!==t('sermon'))button.textContent=t('sermon');
    }
  }
  const field=(label,control)=>{const wrap=el('label');wrap.append(el('span',label),control);return wrap;};
  function radioGroup(key,caption,options,current,changed){
    const group=el('fieldset');group.className='wf-prayer-group';group.dataset.group=key;
    group.append(el('legend',caption));
    for(const [value,label,note] of options){
      const wrap=el('label'),radio=el('input'),caption=el('span');
      radio.type='radio';radio.name='wf-prayer-'+key;radio.value=value;radio.checked=current===value;
      radio.addEventListener('change',changed);caption.append(el('strong',label));
      if(note)caption.append(el('small',note));
      wrap.append(radio,caption);group.append(wrap);
    }
    return group;
  }
  const valueOf=group=>group.querySelector('input:checked')?.value;
  const route='prayer-times';
  let prayerPage,launcher;
  function registerPrayerPage(){
    if(prayerPage||!root.WFOperations||!root.WFAccountPolicy?.permissionForRoute(route))return;
    prayerPage=root.WFOperations.register({
      id:route,parent:'dashboard',
      title:Object.fromEntries(langs.map((language,index)=>[language,copy.title[index]])),
      onEnter:()=>settings(),
      onLanguage(){
        if(prayerPage?.page.classList.contains('active')){
          modal?.close();
          settings();
        }
      }
    });
    for(const trigger of [open,settingsOpen])trigger?.setAttribute('aria-controls',prayerPage.page.id);
    new MutationObserver(()=>{
      if(prayerPage.page.classList.contains('active')){settings();return;}
      modal?.close();
      if(launcher?.closest('.page.active')&&!launcher.disabled&&!launcher.closest('[inert]'))
        launcher.focus({preventScroll:true});
      launcher=null;
    }).observe(prayerPage.page,{attributes:true,attributeFilter:['class']});
  }
  function openPrayerPage(trigger){
    if(!scope||storeId()!==scope)return;
    registerPrayerPage();
    if(!prayerPage)return;
    launcher=trigger;
    prayerPage.definition.parent=trigger?.closest('.page')?.id.slice(5)||'dashboard';
    if(root.WFOperations.open(route)&&prayerPage.page.classList.contains('active'))
      prayerPage.title.focus({preventScroll:true});
  }
  function settings(){
    if(modal||!prayerPage)return;
    const empty=prayerPage.body.querySelector('[data-prayer-sign-in]');
    if(!scope||storeId()!==scope){
      const note=empty||el('p');note.setAttribute('role','status');note.className='wf-prayer-setup';
      note.dataset.prayerSignIn='';note.textContent=t('accountNeeded');
      if(!empty)prayerPage.body.append(note);
      return;
    }
    empty?.remove();
    const accounting=root.WFBusinessApp==='accounting';
    const owner=scope,dialog=el('section');dialog.className='wf-prayer-settings';
    const active=()=>panel===modal&&prayerPage.page.classList.contains('active')&&storeId()===owner;
    const panel={close:cleanup};
    modal=panel;
    const preview=el('section'),status=el('p');preview.className='wf-prayer-preview';status.setAttribute('role','status');
    const preferences=el('details'),preferencesSummary=el('summary',t('preferences')),preferencesBody=el('div');
    preferences.className='wf-prayer-page-options';preferences.open=!config;
    preferencesBody.className='wf-prayer-page-options-body';preferences.append(preferencesSummary,preferencesBody);
    const location=el('details'),locationSummary=el('summary',t('place'));location.open=!config;
    location.className='wf-prayer-place';location.append(locationSummary);
    const coords=el('input');coords.type='text';coords.dir='ltr';coords.value=config?config.lat+', '+config.lon:'';
    const country=el('select');country.append(el('option',t('autoCountry')));country.firstChild.value='';
    const regionNames=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames([langs[lang()]],{type:'region'}):null;
    for(const code of ['SY','TR','EG','AE','SA','JO','QA','MA','KW','OM','BH','DZ','TN','LB','PS','IQ','GB','FR','DE','US','CA']){
      const option=el('option',regionNames?.of(code)||code);option.value=code;country.append(option);
    }
    country.value=config?.sermonCountry||'';
    const buttons=el('div');buttons.className='wf-prayer-cities';
    for(const [index,city] of cities.entries()){
      const button=el('button',t('cities')[index]);button.type='button';
      button.onclick=()=>{cityPicker?.set(null);namedPlace=null;coords.value=city.lat+', '+city.lon;country.value='';countryPicker?.sync();for(const option of method.querySelectorAll('input'))option.checked=option.value===city.method;status.textContent='';show();};
      buttons.append(button);
    }
    const locate=el('button',t('locate'));locate.type='button';locate.className='wf-prayer-locate';locate.dataset.wowCityLocate='';
    const method=radioGroup('method',t('method'),methods.map((k,i)=>[k,t('methodNames')[i]]),config?.method||'MuslimWorldLeague',()=>show());
    const school=radioGroup('school',t('asr'),['Shafi','Hanafi'].map((k,i)=>[k,t('schools')[i]]),config?.school||'Shafi',()=>show());
    const references=el('details');references.className='wf-prayer-refs';
    references.append(el('summary',t('refCalc')),el('small',t('compare')));
    const methodList=el('dl'),number=new Intl.NumberFormat(langs[lang()],{numberingSystem:'latn'});
    for(const [i,key] of methods.entries()){
      const calculation=root.adhan.CalculationMethod[key]();
      const isha=calculation.ishaInterval?t('makkahInterval'):number.format(calculation.ishaAngle)+'°';
      methodList.append(el('dt',t('methodNames')[i]),el('dd',t('angles')+' · '+number.format(calculation.fajrAngle)+'° / '+isha));
    }
    references.append(methodList);
    const places=root.WFTurkeyLocationPicker;
    let namedPlace=places?.resolve(config);
    function applyLocation(place,position){
      if(!active())return;
      const pos=parseLocation(position.latitude+', '+position.longitude);
      if(!pos){status.textContent=t('invalid');return;}
      namedPlace=place;coords.value=pos.lat+', '+pos.lon;
      country.value='';countryPicker?.sync();
      if(place)method.querySelector('[value="Turkey"]').checked=true;
      status.textContent='';show();
    }
    const cityPicker=places?.create({initial:namedPlace,active,
      onSelect:(place,auto,position)=>applyLocation(place,auto?position:place),
      foreign:position=>applyLocation(null,position)});
    if(cityPicker){
      cityPicker.button.classList.add('wf-prayer-locate');
      location.append(cityPicker.host);
    }
    location.append(buttons,field(t('coords'),coords));
    if(!cityPicker)location.append(locate);
    location.append(field(t('country'),country),method,school,references);
    const mode=radioGroup('mode',t('mode'),[['off',t('modes')[0]],['notice',t('modes')[1]],['sound',t('sound')]],
      audibleMode(config?.mode)?'sound':config?.mode||'off',()=>audioControls());
    const options=regional.map((key,i)=>[key,t('recordingNames')[i],t('recordingNotes')[i]]);
    options.push(['excerpt',t('excerpt')],['local',t('recording')]);
    const sources=radioGroup('recording',t('recordings'),options,audibleMode(config?.mode)?config.mode:'adhan',()=>audioControls());
    const file=el('input');file.type='file';file.accept='audio/*';
    const fileField=field(t('chooseAudio'),file);
    const credit=el('div'),morning=el('p',t('morning')),listen=el('button',t('preview'));
    credit.className='wf-prayer-credit';morning.className='wf-prayer-hint';listen.type='button';listen.className='wf-prayer-listen';
    const hint=el('p',t('timing'));hint.className='wf-prayer-hint';
    const notify=el('button');notify.type='button';notify.className='wf-prayer-notify';
    function notificationState(){
      const supported=typeof root.Notification?.requestPermission==='function';
      notify.disabled=!supported||['granted','denied'].includes(root.Notification?.permission);
      notify.textContent=!supported||root.Notification?.permission==='denied'?t('permissionSettings'):
        root.Notification?.permission==='granted'?t('granted'):t('notification');
    }
    notify.onclick=async()=>{try{await root.Notification.requestPermission();}catch{status.textContent=t('permissionSettings');}notificationState();};
    function candidate(){
      const pos=parseLocation(coords.value);
      return pos?{...pos,...(namedPlace?{province:namedPlace.province,district:namedPlace.district}:{}),
        sermonCountry:country.value,method:valueOf(method),school:valueOf(school),mode:valueOf(mode)==='sound'?valueOf(sources):valueOf(mode)}:null;
    }
    let previewKey='',nextPreview=0,previewClock;
    const setup=el('p',t('setup'));setup.className='wf-prayer-setup';
    function show(){
      const state=candidate(),now=Date.now();
      setup.hidden=!!state;
      if(accounting)for(const [i,button] of Array.from(buttons.children).entries()){
        button.setAttribute('aria-pressed',String(state?.lat===cities[i].lat&&state?.lon===cities[i].lon));
      }
      if(!state){preview.hidden=true;previewKey='';nextPreview=0;previewClock=null;return;}
      try{
        const zone=root.tzlookup(state.lat,state.lon);
        const day=new Intl.DateTimeFormat(langs[lang()],{numberingSystem:'latn',timeZone:zone,weekday:'short',month:'short',day:'numeric'}).format(now);
        const key=[state.province,state.district,state.lat,state.lon,state.method,state.school,day].join('|');
        if(key===previewKey&&now<nextPreview)return;
        const {rows}=calculate(state,new Date(now),root.adhan,root.tzlookup),upcoming=rows.find(row=>row.at>now);
        preview.replaceChildren();preview.hidden=false;previewKey=key;nextPreview=upcoming?.at||0;previewClock=null;
        const place=cities.findIndex(city=>city.lat===state.lat&&city.lon===state.lon);
        const meta=el('div');meta.className='wf-prayer-preview-meta';
        meta.append(el('strong',namedPlace?places.name(namedPlace):place>=0?t('cities')[place]:coords.value),el('small',zone),el('span',day));preview.append(meta);
        if(upcoming){
          const hero=el('div'),label=el('div'),time=el('time',fmt(upcoming.at,zone));
          hero.className='wf-prayer-preview-next';time.dateTime=new Date(upcoming.at).toISOString();
          label.append(el('small',t('next')),el('strong',name(upcoming.key,upcoming)+(upcoming.offset>0?' · '+t('tomorrow'):'')));
          previewClock=el('bdi');previewClock.dir='ltr';previewClock.setAttribute('aria-label',t('remaining'));
          hero.append(label,time,previewClock);preview.append(hero);clockValue(previewClock,nextPreview,now);
        }
        const grid=el('dl');grid.className='wf-prayer-times';
        for(const prayer of prayers){
          const pair=el('div'),row=rows.find(r=>r.offset===0&&r.key===prayer);
          if(row&&row.at===nextPreview)pair.setAttribute('aria-current','time');
          pair.append(el('dt',name(prayer,row)),el('dd',row?fmt(row.at,zone):'—'));grid.append(pair);
        }
        const guide=el('div');guide.className='wf-prayer-method-note';
        guide.append(el('span',t('methodNames')[methods.indexOf(state.method)]),el('span',t('asr')+' · '+t('schools')[state.school==='Hanafi'?1:0]));
        preview.append(grid,guide);
      }catch{preview.replaceChildren();preview.hidden=true;previewKey='';nextPreview=0;previewClock=null;status.textContent=t('missing');}
    }
    updatePreview=(now,full)=>{if(full||nextPreview&&now>=nextPreview)show();if(previewClock)clockValue(previewClock,nextPreview,now);setUrgency(preview,nextPreview-now);};
    if(!cityPicker)locate.onclick=()=>{if(!navigator.geolocation){status.textContent=t('invalid');return;}
      locate.disabled=true;locate.dataset.locationAction='capture';navigator.geolocation.getCurrentPosition(pos=>{
        delete locate.dataset.locationAction;
        if(!active())return;
        coords.value=pos.coords.latitude.toFixed(3)+', '+pos.coords.longitude.toFixed(3);
        country.value='';countryPicker?.sync();
        if(!config&&root.tzlookup(pos.coords.latitude,pos.coords.longitude)==='Europe/Istanbul')
          method.querySelector('[value="Turkey"]').checked=true;
        status.textContent='';locate.disabled=false;show();
      },()=>{delete locate.dataset.locationAction;if(active()){locate.disabled=false;status.textContent=t('invalid');}},{timeout:12000,maximumAge:300000});
    };
    coords.oninput=()=>{cityPicker?.set(null);namedPlace=null;show();};
    let previewing=false,listenRequest=0;
    const listenNow=el('button',t('playAdhan'));listenNow.type='button';listenNow.className='wf-prayer-listen-now';
    const syncListen=()=>{
      const playing=previewing||(!audio.paused&&!audio.ended&&!audio.error);
      for(const button of [listen,listenNow]){
        button.setAttribute('aria-pressed',String(playing));
        button.setAttribute('aria-busy',String(previewing));
      }
      listen.textContent=playing?t('stop'):t('preview');
      listenNow.textContent=playing?t('stop'):t('playAdhan');
      listen.dataset.playing=listenNow.dataset.playing=String(playing);
    };
    audio.addEventListener('play',syncListen);audio.addEventListener('pause',syncListen);audio.addEventListener('ended',syncListen);
    async function listenTo(key,track){
      const request=++listenRequest;
      if(previewing||!audio.paused){previewing=false;stopAudio();syncListen();return;}
      status.textContent='';previewing=true;syncListen();
      try{await play(key,track);}
      catch{if(active()&&request===listenRequest)status.textContent=t('soundFail');}
      finally{if(request===listenRequest){previewing=false;syncListen();}}
    }
    listen.onclick=()=>listenTo(valueOf(sources),file.files[0]);
    listenNow.onclick=()=>accounting&&valueOf(mode)==='sound'
      ?listenTo(valueOf(sources),file.files[0]):listenTo(audibleMode(config?.mode)?config.mode:'adhan');
    function audioControls(){
      listenRequest++;previewing=false;stopAudio();syncListen();const on=valueOf(mode)==='sound',key=valueOf(sources),record=recordings[key];
      sources.hidden=!on;listen.hidden=!on;fileField.hidden=!on||key!=='local';credit.hidden=!on||!record;
      morning.hidden=!on||key!=='cairo';notify.hidden=hint.hidden=valueOf(mode)==='off';notificationState();
      credit.replaceChildren();
      if(record){
        const attribution=el('details'),source=el('code',record.url);
        source.dir='ltr';
        attribution.append(el('summary',t('attribution')),el('p',record.author+' · '+record.license),source);
        const licenses={'CC0':'https://creativecommons.org/publicdomain/zero/1.0/','CC BY 3.0':'https://creativecommons.org/licenses/by/3.0/',
          'CC BY 4.0':'https://creativecommons.org/licenses/by/4.0/'};
        if(licenses[record.license]){const license=el('code',licenses[record.license]);license.dir='ltr';attribution.append(license);}
        credit.append(attribution);
      }
    }
    file.addEventListener('change',()=>{listenRequest++;previewing=false;stopAudio();syncListen();});audioControls();
    const save=el('button',t('save'));save.type='button';save.className='btn btn-p';
    save.onclick=async()=>{
      const data=candidate();if(!data||storeId()!==owner){status.textContent=t('invalid');return;}
      save.disabled=true;
      let stagedKey='';
      try{
        const chosen=file.files[0],existing=config?.audioKey;
        calculate(data,new Date(),root.adhan,root.tzlookup);
        if(data.mode==='local'){
          if(chosen){
            if(!chosen.size||chosen.size>12*1024*1024||!chosen.type.startsWith('audio/')||!audio.canPlayType(chosen.type)){
              status.textContent=t('chooseAudio');return;
            }
            stagedKey=crypto.randomUUID();await recording(owner,stagedKey,'put',chosen);data.audioKey=stagedKey;
          }else if(existing)data.audioKey=existing;
          else{status.textContent=t('chooseAudio');return;}
        }
        if(!active())return;
        localStorage.setItem(owner,JSON.stringify(data));stagedKey='';
        if(existing&&existing!==data.audioKey)recording(owner,existing,'delete').catch(()=>{});
      }catch{status.textContent=t('writeFail');return;}
      finally{save.disabled=false;if(stagedKey)recording(owner,stagedKey,'delete').catch(()=>{});}


      notice.hidden=true;config=data;cache=null;forget.hidden=false;
      status.textContent=t('saved');preferences.open=false;preferencesSummary.focus();render();
      if(accounting)scroll.scrollTop=0;
    };
    const forget=el('button',t('forget'));forget.type='button';forget.hidden=!config;forget.onclick=()=>{
      try{localStorage.removeItem(owner);localStorage.removeItem(owner+'.last');}catch{status.textContent=t('writeFail');return;}
      if(config?.audioKey)recording(owner,config.audioKey,'delete').catch(()=>{});
      notice.hidden=true;config=null;cache=null;panel.close();settings();render();
      prayerPage.body.querySelector('.wf-prayer-page-options summary')?.focus();};
    const footer=el('footer'),scroll=el('div');
    const shortcuts=el('div');shortcuts.className='wf-prayer-page-actions';
    modalSermon=makeSermonButton();shortcuts.append(listenNow,modalSermon);
    preferencesBody.append(location,mode,sources,fileField,morning,credit,listen,hint,notify);
    if(accounting){
      const cancel=el('button',t('cancel'));cancel.type='button';cancel.className='btn wf-prayer-cancel';
      cancel.onclick=()=>{if(active())prayerPage.page.querySelector('.sct-back-btn')?.click();};
      scroll.className='wf-prayer-scroll';scroll.tabIndex=0;scroll.setAttribute('aria-label',t('preferences'));
      scroll.append(preview,setup,shortcuts,preferences);
      forget.className='wf-prayer-forget';preferencesBody.append(forget);
      footer.append(status,save,cancel);dialog.append(scroll,footer);
    }else{
      footer.append(save,forget);preferencesBody.append(footer);
      dialog.append(preview,setup,shortcuts,status,preferences);
    }
    let countryPicker;
    function cleanup(){
      stopAudio();updatePreview=null;modalSermon=undefined;
      audio.removeEventListener('play',syncListen);audio.removeEventListener('pause',syncListen);audio.removeEventListener('ended',syncListen);
      cityPicker?.cancel();countryPicker?.dispose();
      dialog.remove();modal=null;scheduleTimers();
    }
    prayerPage.body.append(dialog);
    cityPicker?.translate();
    countryPicker=root.WFCountryPicker?.mountLocalized?.(country,t('country'),langs[lang()]);
    show();syncSermon(Date.now());scheduleTimers();
    if(!config)cityPicker?.auto();
  }
  open.onclick=event=>{event.stopPropagation();if(!face.inert)openPrayerPage(open);};
  if(settingsOpen)settingsOpen.onclick=()=>openPrayerPage(settingsOpen);
  registerPrayerPage();
  new MutationObserver(()=>{if(scope!==storeId())reload();else render();}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
  root.addEventListener('wf-account-access-change',()=>{if(scope!==storeId())reload();});
  root.addEventListener('storage',e=>{if(e.key===scope)reload();});
  function resume(){if(scope!==storeId())reload();else render();updatePreview?.(Date.now(),true);}
  function stopTimers(){clearInterval(monitorTimer);clearInterval(countdownTimer);}
  function scheduleTimers(){
    stopTimers();
    const visible=!doc.hidden&&(!face.inert||modal);
    if(visible&&(config||modal)){
      monitorTimer=setInterval(resume,15000);
      countdownTimer=setInterval(()=>{
        const now=Date.now();
        if(nextAt&&(now>=nextAt||(nextStart!==null&&now<nextStart)))render();
        else if(!face.inert)updateCountdown(now);
        updatePreview?.(now,false);
      },1000);
    }else if(config&&config.mode!=='off'){
      // A saved reminder may still be due while the app is open in another tab or section.
      monitorTimer=setInterval(()=>{if(scope!==storeId()||Date.now()>=nextAt)resume();},15000);
    }
  }
  function visibilityChanged(){
    lastFillTarget=0;
    face.toggleAttribute('data-prayer-suspended',doc.hidden);
    if(doc.hidden)face.removeAttribute('data-prayer-interpolate');
    else resume();
    scheduleTimers();
  }
  new MutationObserver(visibilityChanged).observe(face,{attributes:true,attributeFilter:['inert']});
  doc.addEventListener('visibilitychange',visibilityChanged);
  doc.addEventListener('DOMContentLoaded',()=>syncSermon(Date.now()),{once:true});
  root.addEventListener('pageshow',visibilityChanged);
  root.addEventListener('pagehide',()=>{stopTimers();stopAudio();});reload();
})(globalThis);
