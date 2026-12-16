/* Company statuses. Keep signed media and unpublished files within this dialog. */
(function(root){
 'use strict';
 const languages=['ar','en','tr','fr','ru'];
 const words={
  title:['حالات الشركة','Company status','Şirket durumları','Statuts de l’entreprise','Статусы компании'],
  paused:['أوقفت الإدارة حالات الشركة مؤقتًا','Management has paused company updates','Yönetim şirket durumlarını duraklattı','La direction a suspendu les statuts','Руководство приостановило публикации'],
  restricted:['مشاهدة الحالات غير متاحة لحسابك حاليًا','Updates are currently unavailable for your account','Hesabınız şu anda durumları göremiyor','Les statuts ne sont pas disponibles pour ce compte','Статусы сейчас недоступны вашему аккаунту'],
  pause:['إيقاف مؤقت','Pause','Duraklat','Pause','Пауза'],
  play:['متابعة','Resume','Devam et','Reprendre','Продолжить'],
  add:['إضافة حالة','Add status','Durum ekle','Ajouter un statut','Добавить статус'],
  ttl:['مدة ظهور الحالة الجديدة للفريق','Visible to your team for','Ekibinize gösterim süresi','Visible par votre équipe pendant','Доступно команде'],
  fresh:['حالات جديدة','New updates','Yeni durumlar','Nouveaux statuts','Новые статусы'],
  viewed:['حالات شاهدتها','Viewed updates','Görülen durumlar','Statuts consultés','Просмотренные'],
  own:['حالاتي','My updates','Durumlarım','Mes statuts','Мои статусы'],
  all:['الكل','All','Tümü','Tous','Все'],
  work:['سير العمل','Work','İş akışı','Travail','Работа'],
  issue:['مشكلة','Issue','Sorun','Problème','Проблема'],
  done:['إنجاز','Done','Tamamlandı','Terminé','Готово'],
  notice:['تعميم','Notice','Duyuru','Annonce','Объявление'],
  idea:['فكرة','Idea','Fikir','Idée','Идея'],
  close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
  back:['رجوع','Back','Geri','Retour','Назад'],
  next:['التالي','Next','Sonraki','Suivant','Далее'],
  previous:['السابق','Previous','Önceki','Précédent','Назад'],
  load:['جارٍ التحميل…','Loading…','Yükleniyor…','Chargement…','Загрузка…'],
  empty:['لا توجد حالات هنا الآن','No updates here yet','Henüz durum yok','Aucun statut pour le moment','Здесь пока нет статусов'],
  image:['صورة','Photo','Fotoğraf','Photo','Фото'],
  video:['فيديو','Video','Video','Vidéo','Видео'],
  choose:['اختر صورة أو فيديو','Choose a photo or video','Fotoğraf veya video seç','Choisir une photo ou une vidéo','Выбрать фото или видео'],
  change:['تغيير الملف','Change file','Dosyayı değiştir','Changer de fichier','Заменить файл'],
  category:['نوع الحالة','Category','Kategori','Catégorie','Категория'],
  caption:['أضف وصفًا اختياريًا','Add an optional caption','Açıklama ekle (isteğe bağlı)','Légende facultative','Описание (необязательно)'],
  send:['نشر الحالة','Post status','Durumu paylaş','Publier','Опубликовать'],
  posting:['جارٍ نشر الحالة…','Posting status…','Paylaşılıyor…','Publication…','Публикация…'],
  posted:['نُشرت الحالة','Status posted','Durum paylaşıldı','Statut publié','Статус опубликован'],
  invalid:['اختر ملفًا مدعومًا حتى ٢٠ ميغابايت','Choose a supported file up to 20 MB','En fazla 20 MB boyutunda desteklenen bir dosya seçin','Choisissez un fichier compatible de 20 Mo maximum','Выберите поддерживаемый файл до 20 МБ'],
  quota:['بلغت حد نشر الحالات خلال ٢٤ ساعة. حاول لاحقًا.','You reached the 24-hour posting limit. Try again later.','24 saatlik paylaşım sınırına ulaştınız. Daha sonra tekrar deneyin.','Limite de publication sur 24 h atteinte. Réessayez plus tard.','Лимит публикаций за 24 часа исчерпан. Попробуйте позже.'],
  refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
  retry:['إعادة المحاولة','Retry','Tekrar dene','Réessayer','Повторить'],
  failed:['تعذّر إتمام الطلب. تحقق من الاتصال أو الصلاحيات.','Request failed. Check your connection or access.','İşlem başarısız. Bağlantınızı veya yetkinizi kontrol edin.','Échec de la demande. Vérifiez votre connexion ou vos droits.','Не удалось выполнить запрос. Проверьте подключение или права доступа.'],
  viewFailed:['لم تُسجّل المشاهدة','View not recorded','Görüntüleme kaydedilemedi','Vue non enregistrée','Просмотр не записан'],
  unavailable:['تعذّر عرض الملف','Unable to display media','Medya görüntülenemedi','Média indisponible','Не удалось открыть файл'],
  expired:['انتهت مدة الحالة','Status expired','Durumun süresi doldu','Statut expiré','Срок статуса истёк'],
  viewers:['المشاهدات','Viewers','Görüntüleyenler','Vues','Просмотры'],
  seen:['شاهدوا','Seen by','Görenler','Ont vu','Посмотрели'],
  unseen:['لم يشاهدوا بعد','Not yet seen by','Henüz görmeyenler','Pas encore vu','Ещё не посмотрели'],
  remove:['حذف الحالة','Delete status','Durumu sil','Supprimer le statut','Удалить статус'],
  confirm:['حذف هذه الحالة من حسابات الفريق؟','Delete this status for the team?','Bu durum ekipten silinsin mi?','Supprimer ce statut pour l’équipe ?','Удалить статус для всей команды?'],
  deleted:['حُذفت الحالة','Status deleted','Durum silindi','Statut supprimé','Статус удалён'],
  cancel:['إلغاء','Cancel','İptal','Annuler','Отмена']
 };
 const categories={work:'🛠️',issue:'⚠️',done:'✅',notice:'📣',idea:'💡'};
 const types={'image/jpeg':'image','image/png':'image','image/webp':'image','video/mp4':'video','video/webm':'video'};
 const art={
  close:'M6 6l12 12M6 18 18 6',back:'M14 5l-7 7 7 7',previous:'M14 5l-7 7 7 7',next:'M10 5l7 7-7 7',
  pause:'M8 5v14M16 5v14',play:'M7 4v16l12-8Z',
  refresh:'M20 10a8 8 0 1 0-1 6M20 4v6h-6',add:'M5 12h14M12 5v14',
  image:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 17l5-5 4 4 4-5 5 5M9 8h.2',
  video:'M5 6h8q2 0 2 2v8q0 2-2 2H5q-2 0-2-2V8q0-2 2-2ZM15 10l6-4v12l-6-4',
  viewers:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  remove:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7M14 10v7',
  time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  empty:'M12 3a9 9 0 0 0-9 9m1 4a9 9 0 0 0 12 4m3-3a9 9 0 0 0-3-13M10 9l5 3-5 3Z'
 };
 const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls)node.className='ws-'+cls;
  if(text!=null)node.textContent=text;
  return node;
 };
 function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');
  path.setAttribute('d',art[key]);svg.append(path);return svg;
 }
 const value=x=>typeof x==='function'?x():x;
 let active;
 function open({language,canPost,request,current}){
  if(typeof current!=='function'||!current()||typeof request!=='function')return;
  active?.close();
  const lang=String(value(language)||'ar').split('-')[0],index=languages.indexOf(lang);
  const t=key=>words[key][index<0?1:index];
  const clock=new Intl.DateTimeFormat(index<0?'en':lang,{hour:'2-digit',minute:'2-digit'});
  const time=date=>Number.isFinite(Date.parse(date))?clock.format(new Date(date)):'';
  const dialog=el('dialog'),opener=document.activeElement;
  dialog.id='wow-chat-status';dialog.className='wow-status';dialog.dir=lang==='ar'?'rtl':'ltr';dialog.lang=lang;
  dialog.setAttribute('aria-labelledby','wow-status-title');
  let items=[],filter='all',revision=0,closed=false,backAction=close,cleanup,expiry,notice,hours=24;
  let selected=null,returnId=null,scrollTop=0,checkSeen,enabled=true,staffPost=true,mayPost=true;
  const live=item=>Date.parse(item.expiresAt)>Date.now();
  const postAllowed=()=>enabled&&mayPost&&value(canPost)===true&&(staffPost||root.WFCloud?.getSnapshot?.()?.currentAccount?.role==='owner');
  function valid(version=revision){
   if(closed||version!==revision)return false;
   if(!dialog.open||!dialog.isConnected||!current()){close();return false;}
   return true;
  }
  function clear(){
   revision++;checkSeen=null;clearTimeout(expiry);
   cleanup?.();cleanup=null;
   for(const media of dialog.querySelectorAll('img,video')){
    media.onload=media.onplaying=media.onerror=null;
    media.pause?.();media.removeAttribute('src');media.load?.();
   }
   dialog.replaceChildren();
  }
  function close(){
   if(closed)return;
   closed=true;clear();observer.disconnect();
   document.removeEventListener('visibilitychange',visibility);
   root.removeEventListener('pagehide',close);
   dialog.close();dialog.remove();
   if(active===controller)active=null;
   if(opener?.isConnected)opener.focus({preventScroll:true});
  }
  function visibility(){
   if(!valid())return;
   if(document.hidden){dialog.querySelector('video')?.pause();return;}
   if(selected&&!live(selected))return list(t('expired'));
   checkSeen?.();
  }
  const observer=new MutationObserver(()=>valid());
  const controller={close,back(){if(!valid())return false;backAction();return true;}};
  active=controller;
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
  document.addEventListener('visibilitychange',visibility);
  root.addEventListener('pagehide',close);
  dialog.oncancel=event=>{event.preventDefault();controller.back();};
  dialog.onclose=close;
  dialog.addEventListener('focusin',()=>checkSeen?.());
  document.body.append(dialog);dialog.showModal();

  function button(key,run,glyph,iconOnly=false){
   const b=el('button');b.type='button';b.dataset.action=key;
   if(glyph)b.append(icon(glyph));
   if(iconOnly){b.setAttribute('aria-label',t(key));b.title=t(key);}
   else b.append(t(key));
   b.onclick=()=>{if(b.isConnected&&!b.disabled&&valid())run();};
   return b;
  }
  function panel(mode,title,goBack,item=null){
   clear();selected=item;dialog.dataset.mode=mode;backAction=goBack||close;
   const head=el('div','head'),heading=el('h2',null,title),body=el('div','body');
   heading.id='wow-status-title';heading.tabIndex=-1;heading.dir='auto';
   const key=goBack?'back':'close';
   head.append(button(key,controller.back,key,true),heading);
   notice=el('div','message');notice.setAttribute('role','status');
   dialog.append(head,notice,body);heading.focus({preventScroll:true});
   if(item)expiry=setTimeout(()=>{if(valid())list(t('expired'));},Math.max(0,Date.parse(item.expiresAt)-Date.now()));
   return {head,body,version:revision};
  }
  function failure(where,run,key='failed'){
   where.replaceChildren(el('span',null,t(key)),button('retry',run,'refresh'));
  }
  function progress(where,key='load'){
   const bar=el('progress');bar.setAttribute('aria-label',t(key));
   where.replaceChildren(el('span',null,t(key)),bar);
  }
  function badge(key){
   const label=el('span','category',t(key)),emoji=el('span','emoji',categories[key]);
   label.dataset.category=key;emoji.setAttribute('aria-hidden','true');label.prepend(emoji);return label;
  }
  function lifetime(){
   const duration=new Intl.NumberFormat(index<0?'en':lang,{style:'unit',unit:'hour',unitDisplay:'long'}).format(hours);
   const hint=el('small','ttl',t('ttl')+' · '+duration);hint.prepend(icon('time'));return hint;
  }
  function visibleItems(){return items.filter(item=>live(item)&&(filter==='all'||item.category===filter));}
  async function refresh(message){
   const {version}=panel('list',t('title'));progress(notice);
   try{
    const result=await request('list',{});
    if(!valid(version))return;
    enabled=result.enabled!==false&&result.canView!==false;
    mayPost=result.canPost!==false;staffPost=result.staffPost!==false;
    if(!enabled){items=[];list(t(result.enabled===false?'paused':'restricted'));return;}
    hours=Number.isInteger(result.hours)&&result.hours>=1&&result.hours<=168?result.hours:24;
    items=result.items.filter(item=>item.id&&live(item)&&['image','video'].includes(item.kind)&&Object.hasOwn(categories,item.category));
    list(message);
   }catch{if(valid(version))failure(notice,()=>refresh(message));}
  }
  function list(message='',focusFilter=false){
   const {head,body,version}=panel('list',t('title'));
   head.append(button('refresh',()=>refresh(),'refresh',true));
   notice.textContent=message;
   if(!enabled)return;
   if(postAllowed()){
    const add=button('add',compose,'add');
    const copy=el('span','copy');copy.append(el('strong',null,t('add')),lifetime());
    add.replaceChildren(icon('add'),copy);body.append(add);
   }else body.append(lifetime());
   const filters=el('div','filters');filters.setAttribute('role','group');filters.setAttribute('aria-label',t('category'));
   for(const key of ['all',...Object.keys(categories)]){
    const option=button(key,()=>{filter=key;scrollTop=0;returnId=null;list('',true);});
    if(key!=='all')option.replaceChildren(badge(key));
    option.setAttribute('aria-pressed',String(filter===key));filters.append(option);
   }
   body.append(filters);
   const rows=visibleItems();
   if(!rows.length){
    const empty=el('p','empty',t('empty'));empty.prepend(icon('empty'));body.append(empty);
   }
   let restore;
   for(const [group,subset] of [['own',rows.filter(r=>r.mine)],['fresh',rows.filter(r=>!r.mine&&!r.seen)],['viewed',rows.filter(r=>!r.mine&&r.seen)]]){
    if(!subset.length)continue;
    const label=el('h3',null,t(group));label.append(el('span',null,subset.length));body.append(label);
    for(const item of subset){
     const row=button(item.kind,()=>{scrollTop=body.scrollTop;viewer(item);});
     row.className='ws-row';row.dataset.group=group;
     const ring=el('span','ring'),line=el('span','line'),copy=el('span','copy');
     ring.append(icon(item.kind));ring.dataset.category=item.category;
     line.append(el('bdi',null,item.name),el('time',null,time(item.createdAt)));
     copy.append(line,badge(item.category));
     if(item.caption)copy.append(el('bdi','snippet',item.caption));
     row.replaceChildren(ring,copy);row.setAttribute('aria-label',[t(group),item.name,t(item.kind),t(item.category),item.caption,time(item.createdAt)].filter(Boolean).join(' · '));
     body.append(row);
     if(item.id===returnId)restore=row;
    }
   }
   body.scrollTop=scrollTop;
   const target=focusFilter?filters.querySelector('[aria-pressed=true]'):restore;
   if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'nearest',inline:'nearest'});}
   if(rows.length){
    const expires=Math.min(...rows.map(item=>Date.parse(item.expiresAt)));
    expiry=setTimeout(()=>{if(valid(version)){scrollTop=body.scrollTop;list();}},Math.max(0,expires-Date.now()));
   }
  }
  function viewer(item){
   if(!live(item))return list(t('expired'));
   returnId=item.id;
   const {head,body,version}=panel('viewer',item.name,()=>list(),item);
   const rows=visibleItems(),position=rows.indexOf(item);
   head.append(el('time',null,time(item.createdAt)));
   const stage=el('div','stage'),copy=el('div','description'),nav=el('div','nav');
   const meter=el('div','position');
   const fill=el('i');
   meter.setAttribute('aria-hidden','true');
   for(let i=Math.max(0,position-8);i<Math.min(rows.length,position+9);i++){
    const part=el('span');part.dataset.complete=String(i<position);if(i===position)part.append(fill);meter.append(part);
   }
   copy.append(badge(item.category));
   if(item.caption){const caption=el('p',null,item.caption);caption.dir='auto';copy.append(caption);}
   const move=offset=>{
    if(!valid(version))return;
    if(rows[position+offset])viewer(rows[position+offset]);
    else if(offset>0)list();
   };
   const prev=button('previous',()=>move(-1),'previous',true),next=button('next',()=>move(1),'next',true);
   prev.disabled=!position;next.disabled=position===rows.length-1;
   nav.append(prev,el('bdi','counter',(position+1)+' / '+rows.length));
   if(item.canManage===true){
    nav.append(button('viewers',()=>manage(item,false),'viewers'),button('remove',()=>manage(item,true),'remove',true));
   }
   nav.append(next);
   body.append(meter,stage,copy,nav);
   const keydown=event=>{
    if(event.target.tagName==='VIDEO'||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
     event.preventDefault();move((event.key==='ArrowRight')===(dialog.dir==='ltr')?1:-1);
    }
   };
   dialog.addEventListener('keydown',keydown);
   let tick,held=null;
   cleanup=()=>{clearInterval(tick);dialog.removeEventListener('keydown',keydown);};
   const reduced=()=>root.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.wfMotion==='reduced';
   function navigation(media,video){
    let elapsed=0,last=performance.now(),paused=reduced();
    const progressAt=value=>{fill.style.transform='scaleX('+Math.min(1,value)+')';};
    const forward=right=>right===(dialog.dir==='ltr')?1:-1;
    if(video){
     media.ontimeupdate=()=>{if(Number.isFinite(media.duration)&&media.duration>0)progressAt(media.currentTime/media.duration);};
     media.onended=()=>{if(!reduced()&&!document.hidden&&!held)move(1);};
    }else{
     const pause=button('pause',()=>{paused=!paused;update();},'pause',true);
     function update(){
      const key=paused?'play':'pause';pause.dataset.action=key;pause.title=t(key);
      pause.setAttribute('aria-label',t(key));pause.replaceChildren(icon(key));
     }
     update();head.append(pause);
     tick=setInterval(()=>{
      const now=performance.now(),delta=now-last;last=now;
      if(!valid(version)||document.hidden||held||paused||!media.naturalWidth||!dialog.contains(document.activeElement))return;
      elapsed+=Math.min(150,delta);progressAt(elapsed/7000);
      if(elapsed>=7000)move(1);
     },80);
    }
    stage.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0||!media.isConnected)return;
     const box=stage.getBoundingClientRect();
     if(video&&e.clientY>box.bottom-72)return;
     held={x:e.clientX,y:e.clientY,time:performance.now(),resume:video&&!media.paused};
     if(held.resume)media.pause();
     stage.setPointerCapture(e.pointerId);
    };
    function release(e){
     if(!held||!valid(version))return;
     const {x,y,time,resume}=held;held=null;
     const dx=e.clientX-x,dy=e.clientY-y,box=stage.getBoundingClientRect();
     if(e.type==='pointerup'&&Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)return move(forward(dx<0));
     if(e.type==='pointerup'&&performance.now()-time<270&&Math.hypot(dx,dy)<14){
      const fraction=(x-box.left)/box.width;
      if(!video||fraction<.3||fraction>.7)return move(forward(fraction>.5));
      if(resume)return;
      media.play().catch(()=>{});return;
     }
     if(resume&&!document.hidden)media.play().catch(()=>{});
    }
    stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=release;
   }
   progress(stage);
   const currentItem=()=>valid(version)&&live(item);
   const unavailable=()=>{if(currentItem())failure(stage,()=>viewer(item),'unavailable');};
   async function load(){
    try{
     const handle=await request('media',{id:item.id});
     if(!currentItem())return;
     const url=new URL(handle.url);
     if(url.protocol!=='https:'||url.origin!==new URL(root.WOW_CLOUD_CONFIG.projectUrl).origin||url.username||url.password||
       !url.pathname.startsWith('/storage/v1/object/sign/wow-chat-status/')||types[handle.mime]!==item.kind)throw Error();
     const video=item.kind==='video',media=el(video?'video':'img');
     let ready=false;
     function seen(){
      if(!currentItem()||!ready||document.hidden||!media.isConnected||item.seen||item.mine||item.recording)return;
      if(!dialog.contains(document.activeElement)||!media.getClientRects().length)return;
      item.recording=true;
      (async()=>{
       try{
        const result=await request('view',{id:item.id});
        if(!valid()||!live(item))return;
        if(result?.ok!==true)throw Error();
        item.seen=true;
        if(dialog.dataset.mode==='list'&&items.includes(item))list();
       }catch{if(currentItem())notice.textContent=t('viewFailed');}
       finally{item.recording=false;}
      })();
     }
     checkSeen=seen;
     media.onerror=unavailable;
     if(video){
      media.controls=true;media.playsInline=true;media.preload='metadata';
      media.setAttribute('aria-label',item.caption||item.name);
      media.onplaying=()=>{ready=true;seen();};
     }else{
      media.alt=item.caption||item.name;media.referrerPolicy='no-referrer';
      media.onload=()=>{ready=media.naturalWidth>0;seen();};
     }
     stage.replaceChildren(media);navigation(media,video);media.src=url.href;
     if(video&&!reduced()&&!document.hidden)media.play().catch(()=>{});
    }catch{unavailable();}
   }
   load();
  }

  async function manage(item,deleting){
   if(item.canManage!==true||!live(item))return list();
   const {body,version}=panel(deleting?'delete':'viewers',t(deleting?'remove':'viewers'),()=>viewer(item),item);
   const stillHere=()=>valid(version)&&live(item)&&item.canManage===true;
   if(deleting){
    const cancel=button('cancel',controller.back);
    const remove=button('remove',async()=>{
     if(!stillHere())return;
     remove.disabled=true;cancel.disabled=true;progress(notice);
     try{
      const result=await request('delete',{id:item.id});
      if(!stillHere())return;
      if(!result?.ok)throw Error();
      items=items.filter(row=>row.id!==item.id);returnId=null;list(t('deleted'));
     }catch{if(stillHere()){notice.textContent=t('failed');remove.disabled=cancel.disabled=false;}}
    },'remove');
    body.append(el('p',null,t('confirm')),el('bdi','snippet',item.caption||item.name),cancel,remove);cancel.focus();return;
   }
   progress(notice);
   try{
    const result=await request('viewers',{id:item.id});
    if(!stillHere())return;
    if(!Array.isArray(result.seen)||!Array.isArray(result.unseen))throw Error();
    notice.replaceChildren();
    for(const key of ['seen','unseen']){
     const label=el('h3',null,t(key));label.append(el('span',null,result[key].length));
     const list=el('ul');body.append(label,list);
     for(const person of result[key]){
      const row=el('li','line');row.append(el('bdi',null,person.name));
      if(key==='seen')row.append(el('time',null,time(person.viewedAt)));
      list.append(row);
     }
    }
   }catch{if(stillHere())failure(notice,()=>manage(item,false));}
  }
  function compose(){
   if(!postAllowed())return list();
   const {body,version}=panel('compose',t('add'),()=>list());
   const picker=el('input'),preview=el('div','preview'),choices=el('div','choices'),caption=el('textarea');
   picker.type='file';picker.accept=Object.keys(types).join(',');picker.hidden=true;
   choices.setAttribute('role','group');choices.setAttribute('aria-label',t('category'));
   caption.placeholder=t('caption');caption.setAttribute('aria-label',t('caption'));caption.maxLength=500;caption.rows=3;caption.dir='auto';
   const select=button('choose',()=>picker.click(),'image'),hint=el('small','formats','JPG · PNG · WebP · MP4 · WebM · 20 MB');
   let file,local,category='work',requestId,busy=false;
   const release=()=>{
    if(local)URL.revokeObjectURL(local);
    local=null;preview.querySelector('video')?.pause();preview.replaceChildren();
   };
   cleanup=release;
   function changed(){requestId=null;}
   caption.oninput=changed;
   for(const key of Object.keys(categories)){
    const option=button(key,()=>{
     if(key!==category)changed();category=key;
     for(const entry of choices.children)entry.setAttribute('aria-pressed',String(entry===option));
    });
    option.replaceChildren(badge(key));option.setAttribute('aria-pressed',String(key===category));choices.append(option);
   }
   picker.onchange=()=>{
    if(!valid(version)||busy)return;
    const candidate=picker.files[0];picker.value='';
    if(!candidate)return;
    if(!candidate.size||candidate.size>20*1024*1024||!Object.hasOwn(types,candidate.type)){
     release();changed();file=null;send.disabled=true;select.replaceChildren(icon('image'),t('choose'));
     notice.textContent=t('invalid');return;
    }
    release();changed();file=candidate;notice.replaceChildren();
    const video=types[file.type]==='video',media=el(video?'video':'img');
    if(video){media.controls=true;media.playsInline=true;media.preload='metadata';media.setAttribute('aria-label',t('video'));}
    else media.alt=t('image');
    local=URL.createObjectURL(file);media.src=local;preview.append(media);
    select.replaceChildren(icon('image'),t('change'));send.disabled=false;
   };
   const send=button('send',async()=>{
    if(!valid(version)||busy||!file||!postAllowed())return;
    busy=true;preview.querySelector('video')?.pause();progress(notice,'posting');
    const controls=body.querySelectorAll('button,input,textarea');
    for(const entry of controls)entry.disabled=true;
    try{
     requestId??=crypto.randomUUID();
     const result=await request('post',{file,caption:caption.value.trim(),category,requestId});
     if(!valid(version))return;
     if(!result?.id)throw Error();
     filter='all';scrollTop=0;returnId=null;refresh(t('posted'));
    }catch(error){
     if(!valid(version))return;
     notice.textContent=t(error?.code==='QUOTA_EXCEEDED'?'quota':'failed');busy=false;
     for(const entry of controls)entry.disabled=false;
    }
   });
   send.disabled=true;
   body.append(picker,preview,select,hint,el('h3',null,t('category')),choices,caption,lifetime(),send);
  }
  refresh();return controller;
 }
 root.WOWChatStatus=Object.freeze({open,close:()=>active?.close(),back:()=>active?.back()??false});
})(window);
