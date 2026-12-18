(() => {
  if (document.getElementById('mark-device-tools') || window.top !== window) return;
  const language = () => document.documentElement.lang.toLowerCase().split('-')[0];
  const business = () => ['showroom','accounting'].includes(document.documentElement.dataset.markApp);
  const translations = {
  'Choose a file to preview, download or share.':['Önizlemek, indirmek veya paylaşmak için bir dosya seçin.','Choisissez un fichier à afficher, télécharger ou partager.','Выберите файл для просмотра, скачивания или отправки.'],
  'Location is requested only when you tap the button.':['Konum yalnızca düğmeye dokununca istenir.','La localisation est demandée uniquement en appuyant sur le bouton.','Доступ к геопозиции запрашивается только при нажатии.'],
  'Offline · Coordinates are available. Maps need a connection.':['Çevrimdışı · Koordinatlar hazır. Harita için bağlanın.','Hors ligne · Coordonnées disponibles. La carte nécessite une connexion.','Нет сети · Координаты доступны. Для карты нужен интернет.'],
  'Offline · Check location services and retry.':['Çevrimdışı · Konum hizmetlerini kontrol edip tekrar deneyin.','Hors ligne · Vérifiez la localisation et réessayez.','Нет сети · Проверьте геолокацию и повторите попытку.'],
  'Location timed out. Try again.':['Konum zaman aşımı. Tekrar deneyin.','Délai dépassé. Réessayez.','Время ожидания истекло. Повторите попытку.'],
  "Files & location": [
    "Dosyalar ve konum",
    "Fichiers et position",
    "Файлы и местоположение"
  ],
  "Open in Maps": [
    "Haritalarda aç",
    "Ouvrir dans la carte",
    "Открыть на карте"
  ],
  "Choose file": [
    "Dosya seç",
    "Choisir un fichier",
    "Выбрать файл"
  ],
  "Choose a file first": [
    "Önce bir dosya seçin",
    "Sélectionnez un fichier",
    "Сначала выберите файл"
  ],
  "Current file limit is 18 MB": [
    "Dosya sınırı 18 MB",
    "Taille maximale : 18 Mo",
    "Максимальный размер — 18 МБ"
  ],
  "Download failed": [
    "İndirilemedi",
    "Échec du téléchargement",
    "Не удалось скачать"
  ],
  "Unable to share these files": [
    "Dosyalar paylaşılamadı",
    "Impossible de partager ces fichiers",
    "Не удалось отправить файлы"
  ],
  "Open": [
    "Aç",
    "Ouvrir",
    "Открыть"
  ],
  "Download and open with a compatible app": [
    "İndirip uyumlu bir uygulamada açın",
    "Téléchargez et ouvrez avec une application compatible",
    "Скачайте и откройте в совместимом приложении"
  ],
  "Download": [
    "İndir",
    "Télécharger",
    "Скачать"
  ],
  "Share": [
    "Paylaş",
    "Partager",
    "Поделиться"
  ],
  "File sharing is unavailable in this browser. Use Download.": [
    "Bu tarayıcıda dosyayı indirerek paylaşabilirsiniz.",
    "Utilisez le téléchargement pour partager depuis cet appareil.",
    "Скачайте файл, чтобы отправить его с устройства."
  ],
  "Find my location": [
    "Konumumu bul",
    "Me localiser",
    "Определить местоположение"
  ],
  "Locating…": [
    "Konum bulunuyor…",
    "Localisation…",
    "Поиск местоположения…"
  ],
  "Location unavailable": [
    "Konum kullanılamıyor",
    "Position indisponible",
    "Местоположение недоступно"
  ],
  "Allow location access in device settings": [
    "Cihaz ayarlarında konum erişimine izin verin",
    "Autorisez la localisation dans les réglages",
    "Разрешите геолокацию в настройках"
  ],
  "Location unavailable. Try again.": [
    "Konum bulunamadı. Yeniden deneyin.",
    "Position indisponible. Réessayez.",
    "Местоположение недоступно. Повторите попытку."
  ],
  "Close": [
    "Kapat",
    "Fermer",
    "Закрыть"
  ]
};
  function label(ar, en) {
    if (language() === 'ar') return ar;
    return translations[en]?.[['tr','fr','ru'].indexOf(language())] || en;
  }
  const launcher = document.createElement('button');
  launcher.id = 'mark-device-tools';
  launcher.type = 'button';
  launcher.textContent = label('ملفات وموقع', 'Files & location');
  const paths={
    files:'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    open:'M13 5h6v6m0-6-8 8 M9 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3',
    download:'M12 3v12m-4-4 4 4 4-4 M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
    share:'M12 15V3m-4 4 4-4 4 4 M7 10H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2',
    location:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    close:'m6 6 12 12M18 6 6 18'
  };
  function glyph(key){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    svg.setAttribute('width','20');svg.setAttribute('height','20');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');
    svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
    path.setAttribute('d',paths[key]);svg.append(path);return svg;
  }
  const launchText=document.createElement('span');launchText.textContent=launcher.textContent;
  const launchIcon=document.createElement('span');
  launchIcon.className='nav-icon';launchIcon.setAttribute('aria-hidden','true');
  launchIcon.append(glyph('files'));
  launcher.replaceChildren(launchIcon,launchText);
  launcher.title=launchText.textContent;
  const source=document.currentScript?.src;
  if(source && !document.querySelector('link[data-mark-device-style]')){
    const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.dataset.markDeviceStyle='';
    sheet.href=new URL('device-tools.css?v=656', source).href;document.head.append(sheet);
  }
  const panel = document.createElement('dialog');
  panel.id='mark-device-panel';
  panel.setAttribute('aria-label',launcher.textContent);
  launcher.setAttribute('aria-haspopup','dialog');
  launcher.setAttribute('aria-controls',panel.id);
  const heading=document.createElement('h2');
  heading.append(glyph('files'),document.createTextNode(launcher.textContent));
  panel.append(heading);
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.setAttribute('aria-label',label('اختر الملف','Choose file'));
  const fileLabel=document.createElement('label');
  fileLabel.className='mark-file-source';
  const browse=document.createElement('span');browse.textContent=label('اختر الملف','Choose file');
  const filename=document.createElement('bdi');
  const fileSize=document.createElement('small');fileSize.dir='ltr';
  fileLabel.append(glyph('files'),browse,filename,fileSize,picker);
  const fileHint=document.createElement('p'), geoHint=document.createElement('p');
  const locationStatus=document.createElement('p');
  locationStatus.setAttribute('role','status');locationStatus.dir='auto';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const map = document.createElement('a');
  map.textContent = label('فتح في الخرائط','Open in Maps');
  map.target = '_blank'; map.rel = 'noopener noreferrer'; map.hidden = true;
  const preview = document.createElement('div');
  let objectUrl, generation = 0, previewVersion = 0;
  const captions=[];
  function button(a, e, fn) {
    const b = document.createElement('button');
    const key=e==='Find my location'?'location':e.toLowerCase();
    b.dataset.deviceAction=key;b.type='button';
    const text=document.createElement('span');text.textContent=label(a,e);b.append(glyph(key),text);
    captions.push(()=>{text.textContent=label(a,e);if(key==='close'){b.setAttribute('aria-label',text.textContent);b.title=text.textContent;}});
    b.onclick = async () => {
      if (b.getAttribute('aria-busy')==='true') return;
      const selected=picker.files[0];
      if (key!=='close' && key!=='location') status.textContent='';
      b.setAttribute('aria-busy','true');
      try { await fn(); } catch (err) {
        if (panel.open && err.name !== 'AbortError' && selected===picker.files[0]) status.textContent=err.message;
      } finally { b.removeAttribute('aria-busy'); }
    };
    panel.append(b);
    return b;
  }
  function localize(){
    const name=label('ملفات وموقع','Files & location');
    launchText.textContent=name;launcher.title=name;launcher.setAttribute('aria-label',name);
    panel.setAttribute('aria-label',name);heading.lastChild.textContent=name;
    browse.textContent=label('اختر الملف','Choose file');picker.setAttribute('aria-label',browse.textContent);
    map.textContent=label('فتح في الخرائط','Open in Maps');
    fileHint.textContent=label('اختر ملفًا لمعاينته أو تنزيله أو مشاركته.','Choose a file to preview, download or share.');
    for (const update of captions)update();
    syncMap();
  }
  let mediaPreview;
  function clearFile() {
    mediaPreview?.abort();mediaPreview=undefined;
    const selected=picker.files[0];
    status.textContent='';
    filename.textContent=selected?.name || '';
    if (selected) {
      const unit=selected.size>=1048576 ? 2 : selected.size>=1024 ? 1 : 0;
      fileSize.textContent=new Intl.NumberFormat(language()||'en',{numberingSystem:'latn',maximumFractionDigits:1}).format(selected.size/(1024**unit))+' '+['B','KB','MB'][unit];
    } else fileSize.textContent='';
    filename.title=selected?.name || '';
    for(const b of panel.querySelectorAll('[data-device-action="open"],[data-device-action="share"],[data-device-action="download"]'))b.disabled=!selected;
    previewVersion++;
    preview.replaceChildren();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
  }
  picker.onchange = clearFile;
  function file() {
    if (!picker.files[0]) throw Error(label('اختر الملف أولاً','Choose a file first'));
    return picker.files[0];
  }
  function url() { return objectUrl ||= URL.createObjectURL(file()); }
  const native = window.MarkDeviceFiles;
  async function sendFile(action,f) {
    if(f.size>18*1024*1024) throw Error(label('الحد الحالي للملف 18 ميغابايت','Current file limit is 18 MB'));
    const bytes=await new Promise((ok,fail)=>{
      const reader=new FileReader();
      reader.onload=()=>ok(reader.result.split(',')[1]); reader.onerror=()=>fail(reader.error);
      reader.readAsDataURL(f);
    });
    native.postMessage(JSON.stringify({action,name:f.name,type:f.type||'application/octet-stream',bytes}));
  }
  if(native){
    async function download(event) {
      const a=event.target.closest?.('a[download]');
      if(!a || !a.href || event.defaultPrevented) return;
      const target=new URL(a.href);
      if(!['blob:','data:','https:'].includes(target.protocol))return;
      // Remote downloads retain the originating page's credential/CORS rules.
      event.preventDefault();
      try {
        const response=await fetch(target.href);
        if(!response.ok)throw Error(label('تعذّر التنزيل','Download failed'));
        const blob=await response.blob();
        await sendFile('save',new File([blob],a.download||'download',{type:blob.type}));
      } catch(err) {
        status.textContent=err.message||label('تعذّر التنزيل','Download failed');
        if(!panel.open)panel.showModal();
      }
    }
    // Connected links bubble to the window. Exports also use detached anchors.
    window.addEventListener('click',download);
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() {
      if(this.isConnected || !this.hasAttribute('download'))return click.call(this);
      this.addEventListener('click',download,{once:true});
      try {return click.call(this);} finally {this.removeEventListener('click',download);}
    };
    const webCanShare = navigator.canShare?.bind(navigator);
    const webShare = navigator.share?.bind(navigator);
    const acceptsFile = data => data?.files?.length===1 && data.files[0] instanceof File && data.files[0].size<=18*1024*1024;
    const acceptsText = data => !data?.files?.length && Boolean(data?.url || data?.text);
    const canShare = data => acceptsFile(data) || acceptsText(data) || !!webCanShare?.(data);
    async function share(data){
      if(acceptsFile(data))return sendFile('share',data.files[0]);
      if(acceptsText(data)){
        native.postMessage(JSON.stringify({action:'text',text:[data.text,data.url].filter(Boolean).join(' ')}));return;
      }
      if(webShare && webCanShare?.(data))return webShare(data);
      throw Error(label('تعذّرت مشاركة هذه الملفات','Unable to share these files'));
    }
    window.MarkFileShare={canShare,share};
    // Some embedded clients provide getter-only navigator properties.
    for(const [key,value] of Object.entries({canShare,share})){
      try {Object.defineProperty(navigator,key,{value,configurable:true});} catch {}
    }

  }
  {
    panel.append(fileHint,fileLabel);
    button('فتح','Open',async () => {
      const f=file();clearFile();
      if(window.MarkModelAttachments?.supportedPreview(f)){
        mediaPreview=new AbortController();
        return window.MarkModelAttachments.render(preview,f,mediaPreview.signal);
      }
      if(native)return sendFile('open',f);
      if (f.type.startsWith('text/')) { const p = document.createElement('pre'); const version=previewVersion; p.textContent = await f.slice(0,200000).text(); if(version===previewVersion && panel.open)preview.replaceChildren(p); return; }
      const tag = /^image\/(png|jpeg|gif|webp)$/.test(f.type) ? 'img' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : f.type === 'application/pdf' ? 'iframe' : '';
      if (!tag) throw Error(label('نزّل الملف وافتحه بتطبيق يدعم صيغته','Download and open with a compatible app'));
      const el = document.createElement(tag); if(tag==='iframe') el.setAttribute('sandbox','');
      el.onerror=()=>{if(panel.open && preview.contains(el)) {preview.replaceChildren();status.textContent=label('نزّل الملف وافتحه بتطبيق يدعم صيغته','Download and open with a compatible app');}};
      el.src = url(); el.controls = true; el.style.maxWidth = '100%'; preview.append(el);
    });
    button('تنزيل','Download',async () => { if(native)return sendFile('save',file()); const a=document.createElement('a'); a.download=file().name; a.href=url(); a.click(); });
    button('مشاركة','Share',async () => {
      const data = {files:[file()]};
      if(native)return sendFile('share',data.files[0]);
      if (!navigator.canShare?.(data)) throw Error(label('المتصفح لا يدعم مشاركة الملفات. استخدم التنزيل.','File sharing is unavailable in this browser. Use Download.'));
      await navigator.share(data);
    });
  }
  panel.append(status,preview,document.createElement('hr'),geoHint);
  let point='', locationTimer;
  function syncMap(){
    if(frame?.style.visibility==='visible')return;
    map.hidden=!point || !navigator.onLine;
    if(map.hidden)map.removeAttribute('href');
    else map.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(point);
    geoHint.textContent=point ? (navigator.onLine?'':label('دون اتصال · الإحداثيات متاحة. تحتاج الخرائط إلى اتصال.','Offline · Coordinates are available. Maps need a connection.')) : label('لا يُطلب موقعك إلا عند الضغط على الزر.','Location is requested only when you tap the button.');
  }
  function clearLocation(){
    clearTimeout(locationTimer);generation++;point='';locationStatus.textContent='';
    locate.disabled=false;locate.removeAttribute('aria-busy');syncMap();
  }
  const locate=button('تحديد موقعي','Find my location',() => {
    clearLocation();const id=generation;
    locate.disabled=true;
    locationStatus.textContent=label('جارٍ تحديد الموقع…','Locating…');
    function finish(message){
      if(id!==generation || !panel.open)return;
      clearTimeout(locationTimer);generation++;locate.disabled=false;
      locationStatus.textContent=message;syncMap();
    }
    function fail(err){
      if(err?.code===1)return finish(label('اسمح بالوصول إلى الموقع من إعدادات الجهاز','Allow location access in device settings'));
      if(!navigator.onLine)return finish(label('دون اتصال · تحقّق من تفعيل الموقع وأعد المحاولة.','Offline · Check location services and retry.'));
      if(err?.code===3)return finish(label('انتهى وقت تحديد الموقع. أعد المحاولة.','Location timed out. Try again.'));
      finish(label('تعذّر تحديد الموقع. حاول مجدداً.','Location unavailable. Try again.'));
    }
    try {
      if (!navigator.geolocation)return finish(label('الموقع غير متاح','Location unavailable'));
      locationTimer=setTimeout(()=>fail({code:3}),21000);
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if(id!==generation || !panel.open)return;
        if(!Number.isFinite(coords.latitude)||!Number.isFinite(coords.longitude))return fail();
        point=[coords.latitude,coords.longitude].map(v=>v.toFixed(6)).join(',');
        finish(point+(Number.isFinite(coords.accuracy)?' ± '+Math.round(coords.accuracy)+' m':''));
      },fail,{enableHighAccuracy:true,timeout:20000});
    } catch(err){fail(err);}
  });
  button('إغلاق','Close',() => panel.close());
  panel.append(locationStatus,map);
  panel.onclose = () => { clearLocation(); map.hidden=true; map.removeAttribute('href'); picker.value=''; clearFile(); };
  for(const type of ['online','offline'])window.addEventListener(type,()=>{if(panel.open)syncMap();});
  const hostedScript=Boolean(document.currentScript?.src);
  let frame, timer, flight, showBasic = false, pendingPick;
  function basic() {
    showBasic = true;
    clearTimeout(timer);
    flight?.abort();
    flight=undefined;
    frame?.remove();
    frame = undefined;
    for (const child of panel.children) {
      if (child.dataset.flutterHidden) {
        delete child.dataset.flutterHidden;
        child.hidden = false;
      }
    }
    panel.style.removeProperty('width');
    panel.style.removeProperty('height');
    map.style.removeProperty('display');
  }
  function choose() {
    return new Promise((resolve,reject) => {
      const element=document.createElement('input');
      element.type='file';
      const finish=select=>{
        pendingPick=undefined;
        if(select && element.files.length) {
          picker.files=element.files;
          clearFile();
        }
        element.remove();
        resolve(select ? picker.files[0]?.name || '' : '');
      };
      pendingPick=()=>finish(false);
      element.onchange=()=>finish(true);
      element.oncancel=()=>finish(false);
      element.hidden=true;
      panel.append(element);
      try {element.click();} catch(error){element.remove();pendingPick=undefined;reject(error);}
    });
  }
  const openButton=panel.querySelector('button');
  window.MarkFlutterDeviceHost={
    get language(){return document.documentElement.lang || 'en';},
    ready(source){
      if(!panel.open || !frame || frame.contentWindow!==source)return;
      clearTimeout(timer);
      for(const child of panel.children){
        if(child!==frame && !child.hidden){child.dataset.flutterHidden='1';child.hidden=true;}
      }
      panel.style.width='min(90vw,420px)';
      panel.style.height='min(78dvh,500px)';
      frame.style.visibility='visible';
      frame.focus();
    },
    async run(source, action){
      if(!panel.open || !frame || frame.contentWindow!==source)throw Error('Inactive screen');
      if(action==='choose')return choose();
      if(action==='close'){panel.close();return '';}
      if(action==='basic'){basic();return '';}
      if(action==='map'){
        if(map.href && !map.hidden)map.click();
        return '';
      }
      if(action==='locate'){
        if(!navigator.geolocation)throw Error(label('الموقع غير متاح','Location unavailable'));
        const token=++generation;
        map.hidden=true;
        const {coords}=await new Promise((ok,fail)=>navigator.geolocation.getCurrentPosition(ok,
          error=>fail(Error(error.code===1?label('اسمح بالوصول إلى الموقع من إعدادات الجهاز','Allow location access in device settings'):label('تعذّر تحديد الموقع','Location unavailable'))),
          {enableHighAccuracy:true,timeout:20000}));
        if(token!==generation || frame?.contentWindow!==source)throw Error('Inactive screen');
        const point=[coords.latitude,coords.longitude].map(v=>v.toFixed(6)).join(',');
        map.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(point);
        // The link is operated by the Flutter map button while the frame is visible.
        map.hidden=false;
        map.style.display='none';
        return point+' ± '+Math.round(coords.accuracy)+' m';
      }
      const f=file();
      if(!['open','save','share'].includes(action))throw Error('Unknown action');
      if(action==='open' && window.MarkModelAttachments?.supportedPreview(f)){basic();openButton.click();return '';}
      if(native){await sendFile(action,f);return '';}
      if(action==='share'){
        if(!navigator.canShare?.({files:[f]}))throw Error(label('مشاركة الملفات غير متاحة في هذا المتصفح','File sharing unavailable in this browser'));
        await navigator.share({files:[f]});
      }else if(action==='save'){
        const a=document.createElement('a');a.download=f.name;a.href=url();a.click();
      }else{basic();openButton.click();}
      return '';
    }
  };
  async function launch() {
    if(panel.open || launcher.closest('[inert],[data-wf-access-hidden]') || window.WFAccountAccess?.isRevalidating?.())return;
    const mobileDrawer=business() && launcher.closest('#sidebar.open');
    if(mobileDrawer)window.closeSidebar?.();
    panel.showModal();
    if(mobileDrawer)panel.addEventListener('close',()=>{
      (document.querySelector('.page.active .wf-section-menu')||document.getElementById('desktopSidebarToggle'))?.focus({preventScroll:true});
    },{once:true});
    if(business() || !navigator.onLine)return;
    if(showBasic || !hostedScript || !window.AbortController || !window.WebAssembly || !['/', '/index.html', '/platform/', '/platform/index.html','/chat/','/chat/index.html'].includes(location.pathname))return;
    const attempt=flight=new AbortController();
    timer=setTimeout(basic,16000);
    try {
      // Older caches can substitute the main HTML shell for an uninstalled feature.
      const entry='/device-tools-flutter/index.html';
      const page=await fetch(entry,{signal:attempt.signal,mode:'same-origin',redirect:'error'});
      if(!page.ok || !/text\/html/i.test(page.headers.get('content-type')||'') ||
         !(await page.text()).includes('name="mark-device-screen" content="flutter"'))throw Error();
      if(attempt!==flight || !panel.open)return;
      frame=document.createElement('iframe');
      frame.title=launcher.textContent;
      frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden;background:white';
      frame.src=entry;
      panel.append(frame);
    } catch {if(attempt===flight)basic();}
  }
  function keepActiveControls(event){
    if(flight && (!frame || frame.style.visibility==='hidden') && event.target!==frame)basic();
  }
  panel.addEventListener('pointerdown',keepActiveControls);
  panel.addEventListener('keydown',keepActiveControls);
  panel.addEventListener('change',keepActiveControls);
  panel.addEventListener('close',()=>{
    pendingPick?.(); basic(); showBasic=false; map.style.removeProperty('display');
  });
  window.MarkDeviceTools=Object.freeze({
    open(mode,trigger){
      if(!['files','location'].includes(mode))return;
      basic();
      const parent=trigger?.closest('#wfAccountLock,dialog[open]')||document.body;
      parent.append(panel);
      if(!panel.open)panel.showModal();
      panel.addEventListener('close',()=>{
        document.body.append(panel);
        if(trigger?.isConnected)trigger.focus({preventScroll:true});
      },{once:true});
      if(mode==='files'){picker.focus();picker.click();}
      else {const action=panel.querySelector('[data-device-action=location]');action.focus();action.click();}
    }
  });
  clearFile();localize();
  new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  launcher.onclick = launch;
  const sidebarEntry=document.getElementById('wfSidebarReleaseNotes');
  const utilityBar=document.querySelector('.platform-preferences,header .suite')?.parentElement;
  if(sidebarEntry){launcher.classList.add('nav-item');sidebarEntry.before(launcher);}
  else if(utilityBar){launcher.dataset.compact='true';utilityBar.append(launcher);}
  else document.body.append(launcher);
  document.body.append(panel);
})();
