(() => {
  if (document.getElementById('mark-device-tools') || window.top !== window) return;
  const language = document.documentElement.lang.toLowerCase().split('-')[0];
  const translations = {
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
    if (language === 'ar') return ar;
    return translations[en]?.[['tr','fr','ru'].indexOf(language)] || en;
  }
  const launcher = document.createElement('button');
  launcher.id = 'mark-device-tools';
  launcher.textContent = label('ملفات وموقع', 'Files & location');
  launcher.style.cssText = 'position:fixed;inset-inline-end:8px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:900;border:0;border-radius:20px;padding:7px 12px;background:#153847;color:white';
  const panel = document.createElement('dialog');
  panel.id='mark-device-panel';
  panel.setAttribute('aria-label',launcher.textContent);
  launcher.setAttribute('aria-haspopup','dialog');
  panel.style.cssText = 'border:0;border-radius:16px;padding:18px;max-width:min(90vw,420px)';
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.setAttribute('aria-label',label('اختر الملف','Choose file'));
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const map = document.createElement('a');
  map.textContent = label('فتح في الخرائط','Open in Maps');
  map.target = '_blank'; map.rel = 'noopener noreferrer'; map.hidden = true;
  const preview = document.createElement('div');
  let objectUrl, generation = 0, previewVersion = 0;
  function button(a, e, fn) {
    const b = document.createElement('button');
    b.textContent = label(a,e); b.type = 'button'; b.style.margin = '4px';
    b.onclick = async () => {
      try { await fn(); } catch (err) { if (err.name !== 'AbortError') status.textContent = err.message; }
    };
    if(e==='Find my location')b.dataset.deviceAction='location';
    panel.append(b);
  }
  function clearFile() {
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
    panel.append(picker, document.createElement('hr'));
    button('فتح','Open',async () => {
      const f = file(); if(native)return sendFile('open',f); clearFile();
      if (f.type.startsWith('text/')) { const p = document.createElement('pre'); const version=previewVersion; p.textContent = await f.slice(0,200000).text(); if(version===previewVersion && panel.open)preview.replaceChildren(p); return; }
      const tag = /^image\/(png|jpeg|gif|webp)$/.test(f.type) ? 'img' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : f.type === 'application/pdf' ? 'iframe' : '';
      if (!tag) throw Error(label('نزّل الملف وافتحه بتطبيق يدعم صيغته','Download and open with a compatible app'));
      const el = document.createElement(tag); if(tag==='iframe') el.setAttribute('sandbox','');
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
  button('تحديد موقعي','Find my location',() => {
    const id = ++generation; map.hidden = true;
    status.textContent = label('جارٍ تحديد الموقع…','Locating…');
    if (!navigator.geolocation) throw Error(label('الموقع غير متاح','Location unavailable'));
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (id !== generation) return;
      const point = [coords.latitude,coords.longitude].map(v => v.toFixed(6)).join(',');
      status.textContent = point + ' ± ' + Math.round(coords.accuracy) + ' m';
      map.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(point); map.hidden = false;
    }, err => { if(id===generation) status.textContent=err.code===1?label('اسمح بالوصول إلى الموقع من إعدادات الجهاز','Allow location access in device settings'):label('تعذّر تحديد الموقع. حاول مجدداً.','Location unavailable. Try again.'); }, {enableHighAccuracy:true,timeout:20000});
  });
  button('إغلاق','Close',() => panel.close());
  panel.append(status,map,preview);
  panel.onclose = () => { generation++; map.hidden=true; map.removeAttribute('href'); status.textContent=''; clearFile(); picker.value=''; };
  const hostedScript=Boolean(document.currentScript?.src);
  let frame, timer, showBasic = false, pendingPick;
  function basic() {
    showBasic = true;
    clearTimeout(timer);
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
  function launch() {
    panel.showModal();
    if(showBasic || !hostedScript || !window.WebAssembly || !['/', '/index.html', '/platform/', '/platform/index.html','/chat/','/chat/index.html'].includes(location.pathname))return;
    frame=document.createElement('iframe');
    frame.title=launcher.textContent;
    frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden;background:white';
    frame.src='/device-tools-flutter/index.html';
    panel.append(frame);
    // Basic controls remain usable during startup and on unsupported/offline clients.
    timer=setTimeout(basic,16000);
  }
  panel.addEventListener('pointerdown',event=>{
    if(frame && frame.style.visibility==='hidden' && event.target!==frame)basic();
  });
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
  launcher.onclick = launch;
  document.body.append(launcher,panel);
})();
