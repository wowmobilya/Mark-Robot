/* Company statuses. Keep signed media and unpublished files within this dialog. */
(function(root){
 'use strict';
 const languages=['ar','en','tr','fr','ru'];
 const words={
  title:['حالات الشركة','Company status','Şirket durumları','Statuts de l’entreprise','Статусы компании'],
  team:['صور وفيديوهات من فريقك','Photos and videos from your team','Ekibinden fotoğraf ve videolar','Photos et vidéos de votre équipe','Фото и видео вашей команды'],
  reconnect:['اتصل بالإنترنت لعرض حالات فريقك ونشر حالة جديدة','Connect to view team updates and share a status','Ekip durumlarını görmek ve paylaşmak için internete bağlanın','Connectez-vous pour voir et publier des statuts','Подключитесь к сети для просмотра и публикации статусов'],
  offline:['آخر الحالات المتاحة. اتصل بالإنترنت لفتح الصور والفيديوهات.','Recent updates. Connect to open photos and videos.','Son durumlar. Fotoğraf ve videolar için internete bağlanın.','Derniers statuts. Connectez-vous pour ouvrir les photos et vidéos.','Недавние статусы. Для фото и видео нужна сеть.'],
  paused:['أوقفت الإدارة حالات الشركة مؤقتًا','Management has paused company updates','Yönetim şirket durumlarını duraklattı','La direction a suspendu les statuts','Руководство приостановило публикации'],
  restricted:['مشاهدة الحالات غير متاحة لحسابك حاليًا','Updates are currently unavailable for your account','Hesabınız şu anda durumları göremiyor','Les statuts ne sont pas disponibles pour ce compte','Статусы сейчас недоступны вашему аккаунту'],
  pause:['إيقاف مؤقت','Pause','Duraklat','Pause','Пауза'],
  play:['متابعة','Resume','Devam et','Reprendre','Продолжить'],
  add:['إضافة حالة','Add status','Durum ekle','Ajouter un statut','Добавить статус'],
  ttl:['تظهر للفريق لمدة','Visible to your team for','Ekibinize gösterim süresi','Visible par votre équipe pendant','Доступно команде'],
  catchUp:['شاهد الجديد','Play new','Yenileri izle','Voir les nouveautés','Смотреть новые'],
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
  like:['أعجبني','Like','Beğendim','J’aime','Нравится'],
  dislike:['لم يعجبني','Dislike','Beğenmedim','Je n’aime pas','Не нравится'],
  comment:['اكتب تعليقًا','Comment','Yorum yaz','Commentaire','Комментарий'],
  submit:['حفظ التعليق','Save comment','Yorumu kaydet','Enregistrer le commentaire','Сохранить комментарий'],
  erase:['حذف التعليق','Delete comment','Yorumu sil','Supprimer le commentaire','Удалить комментарий'],
  privacy:['يرى ردّك ناشر الحالة ومالك الشركة فقط','Only the author and company owner see your feedback','Yanıtınızı yalnızca paylaşan kişi ve şirket sahibi görür','Seuls l’auteur et le propriétaire de l’entreprise voient votre réponse','Ваш отзыв видят только автор и владелец компании'],
  saved:['تم الحفظ','Saved','Kaydedildi','Enregistré','Сохранено'],
  limit:['الحد الأقصى 500 حرف','Maximum 500 characters','En fazla 500 karakter','500 caractères maximum','Не более 500 символов'],
  empty:['لا توجد حالات هنا الآن','No updates here yet','Henüz durum yok','Aucun statut pour le moment','Здесь пока нет статусов'],
  image:['صورة','Photo','Fotoğraf','Photo','Фото'],
  video:['فيديو','Video','Video','Vidéo','Видео'],
  choose:['اختر صورة أو فيديو','Choose a photo or video','Fotoğraf veya video seç','Choisir une photo ou une vidéo','Выбрать фото или видео'],
  gallery:['المعرض','Gallery','Galeri','Galerie','Галерея'],
  snap:['التقاط صورة','Take photo','Fotoğraf çek','Prendre une photo','Сделать фото'],
  record:['تسجيل فيديو','Record video','Video çek','Filmer','Снять видео'],
  drop:['أو اسحب صورة أو فيديو إلى هنا','Or drop a photo or video here','Veya buraya bir fotoğraf ya da video bırakın','Ou déposez une photo ou une vidéo ici','Или перетащите сюда фото или видео'],
  clear:['إزالة الملف','Remove file','Dosyayı kaldır','Retirer le fichier','Убрать файл'],
  change:['تغيير الملف','Change file','Dosyayı değiştir','Changer de fichier','Заменить файл'],
  category:['نوع الحالة','Category','Kategori','Catégorie','Категория'],
  caption:['أضف وصفًا اختياريًا','Add an optional caption','Açıklama ekle (isteğe bağlı)','Légende facultative','Описание (необязательно)'],
  send:['نشر الحالة','Post status','Durumu paylaş','Publier','Опубликовать'],
  posting:['جارٍ نشر الحالة…','Posting status…','Paylaşılıyor…','Publication…','Публикация…'],
  posted:['نُشرت الحالة','Status posted','Durum paylaşıldı','Statut publié','Статус опубликован'],
  fileLimit:['الحد الأقصى 20 ميغابايت','Up to 20 MB','En fazla 20 MB','20 Mo maximum','До 20 МБ'],
  invalid:['اختر ملفًا مدعومًا حتى 20 ميغابايت','Choose a supported file up to 20 MB','En fazla 20 MB boyutunda desteklenen bir dosya seçin','Choisissez un fichier compatible de 20 Mo maximum','Выберите поддерживаемый файл до 20 МБ'],
  quota:['بلغت حد نشر الحالات خلال 24 ساعة. حاول لاحقًا.','You reached the 24-hour posting limit. Try again later.','24 saatlik paylaşım sınırına ulaştınız. Daha sonra tekrar deneyin.','Limite de publication sur 24 h atteinte. Réessayez plus tard.','Лимит публикаций за 24 часа исчерпан. Попробуйте позже.'],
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
 const categories=['work','issue','done','notice','idea'];
 const types={'image/jpeg':'image','image/png':'image','image/webp':'image','video/mp4':'video','video/webm':'video'};
 const art={
  all:['M3 6a3 3 0 0 1 3-3h4v7H3ZM14 14h7v4a3 3 0 0 1-3 3h-4Z','M14 3h4a3 3 0 0 1 3 3v4h-7ZM3 14h7v7H6a3 3 0 0 1-3-3Z'],
  work:['M5 7h14a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 19 20H5a2.5 2.5 0 0 1-2.5-2.5v-8A2.5 2.5 0 0 1 5 7Z','M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 11q9 4 18 0m-9 1.5v2'],
  issue:['M6 3.5h12a3.5 3.5 0 0 1 3.5 3.5v8a3.5 3.5 0 0 1-3.5 3.5h-6L7 22v-3.5H6A3.5 3.5 0 0 1 2.5 15V7A3.5 3.5 0 0 1 6 3.5Z','M12 7v4.5m0 3h.01'],
  done:['M12 2.3l2.7 1.3 3 .2 1.5 2.6 2.2 2-.4 3 .4 3-2.2 2-1.5 2.6-3 .2-2.7 1.4-2.7-1.4-3-.2-1.5-2.6-2.2-2 .4-3-.4-3 2.2-2 1.5-2.6 3-.2Z','m8 11.6 2.6 2.6L16 8.9'],
  notice:['M5 8h4q4 0 8-4v15q-4-4-8-4H5a2.5 2.5 0 0 1-2.5-2.5v-2A2.5 2.5 0 0 1 5 8Z','M7 8v7l1.5 5.5h3L10 15m10-6a4 4 0 0 1 0 5'],
  idea:['M8.5 16.5q0-1.8-1.4-3.2A7 7 0 1 1 17 13.3q-1.5 1.4-1.5 3.2Z','M9 19h6m-5 2.5h4M12 16v-5L9.5 9m2.5 2 2.5-2'],
  send:['M3 10.8 20 3q1.2-.5.9.9L15 21l-4.2-7.2Z','M11 14 20 4'],
  like:['M7 10c3-2 4-4 4.5-7.5C15 2 16 5 14 9h5q3 0 2.3 3l-1.6 6.7Q19.2 21 17 21H9l-2-1Z','M7 10H3q-1 0-1 1v8q0 1 1 1h4'],
  catchUp:['M16.3 11.1a1 1 0 0 1 0 1.8l-6 3.5a1 1 0 0 1-1.5-.9v-7a1 1 0 0 1 1.5-.9Z','M14 2.5a9.7 9.7 0 0 1 7.5 7.5m0 4A9.7 9.7 0 0 1 14 21.5M10 21.5A9.7 9.7 0 0 1 2.5 14m0-4A9.7 9.7 0 0 1 10 2.5'],
  camera:['M5 6.5h2.2L9.4 4h5.2l2.2 2.5H19a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 19 19.5H5A2.5 2.5 0 0 1 2.5 17V9A2.5 2.5 0 0 1 5 6.5Z','M15.7 12.5a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0ZM18 9.7h.01'],
  record:['M5 5.5h8A2.5 2.5 0 0 1 15.5 8v8a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 16V8A2.5 2.5 0 0 1 5 5.5Z','M15.5 10 21.5 6.5v11L15.5 14M10.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z'],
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
  const shape=art[key==='dislike'?'like':key];
  svg.setAttribute('data-symbol',key);svg.setAttribute('focusable','false');
  if(Array.isArray(shape)){
   path.setAttribute('d',shape[0]);path.setAttribute('fill','currentColor');path.setAttribute('fill-opacity','.13');
   const line=document.createElementNS(svg.namespaceURI,'path');
   line.setAttribute('d',shape[1]);svg.append(path,line);
  }else{path.setAttribute('d',shape);svg.append(path);}
  if(key==='dislike')for(const part of svg.children)part.setAttribute('transform','rotate(180 12 12)');
  return svg;
 }
 const value=x=>typeof x==='function'?x():x;
 // One short-lived snapshot of list text per authenticated session. Never store
 // transport responses, signed URLs, audience lists, selected files or callbacks.
 const lifetimeMs=60000;
 let active,memory,forgetTimer,pending,warmTicket;
 function forget(){clearTimeout(forgetTimer);memory=null;}
 function expireMemory(){forget();active?.expire();}
 function reset(){pending=warmTicket=null;forget();active?.close();}
 const live=item=>Date.parse(item.expiresAt)>Date.now();
 const isReaction=key=>key==='like'||key==='dislike';
 function feedbackData(item){
  if(!('reaction' in item||'comment' in item))return {};
  return {reaction:isReaction(item.reaction)?item.reaction:null,comment:typeof item.comment==='string'?item.comment:''};
 }
 function rowData(item){
  const {id,name,caption,kind,category,createdAt,expiresAt,mine,seen,canManage}=item;
  return {id,name:String(name||''),caption:String(caption||''),kind,category,createdAt:String(createdAt||''),expiresAt:String(expiresAt),
   mine:mine===true,seen:seen===true,canManage:canManage===true,...feedbackData(item)};
 }
 function snapshot(actor,result){
  const items=result.items.filter(item=>typeof item?.id==='string'&&item.id&&live(item)&&['image','video'].includes(item.kind)&&categories.includes(item.category)).map(rowData);
  const hours=Number.isInteger(result.hours)&&result.hours>=1&&result.hours<=168?result.hours:24;
  return {actor,items,hours,staffPost:result.staffPost!==false,mayPost:result.canPost!==false,until:Date.now()+lifetimeMs};
 }
 function save(data){
  forget();memory=data;
  forgetTimer=setTimeout(expireMemory,data.until-Date.now());
 }
 function readList(actor,transport){
  if(!actor)return transport('list',{});
  if(pending?.actor===actor)return pending.promise;
  const job={actor};
  job.promise=Promise.resolve(transport('list',{})).finally(()=>{if(pending===job)pending=null;});
  pending=job;
  return job.promise;
 }
 // The chat inbox has already rendered. Only prime list metadata, never
 // fetch media or register a view. Opening a tab shares this pending read.
 // Navigation follows only the authenticated list policy. Store a negative hint
 // across restarts for this company and account, never a grant or any content.
 function bindVisibility(options,session,changed,ready){
  const {scope,current,online,request}=options,actor=value(scope);
  const key=session?.workspaceId&&session?.userId?
   'wow-status-hidden:'+JSON.stringify([session.workspaceId,session.userId]):null;
  let visible=true,busy=false,checked=-Infinity,revision=0;
  try{if(key)visible=root.localStorage.getItem(key)!=='1';}catch{}
  const valid=()=>!!actor&&actor===value(scope)&&current()&&value(online)===true;
  const bound={...options,visible:()=>visible,prepare,async request(action,payload,flags){
   if(action!=='list')return request(action,payload,flags);
   const attempt=++revision;
   checked=Date.now();
   const result=await request(action,payload,flags);
   if(attempt!==revision||!valid())return result;
   const denied=result?.enabled===false||result?.canView===false;
   if(!denied&&(result?.enabled!==true||!Array.isArray(result.items)))return result;
   if(visible===denied){
    visible=!denied;
    try{
     if(key){if(denied)root.localStorage.setItem(key,'1');else root.localStorage.removeItem(key);}
    }catch{}
    if(denied)reset();
    changed();
   }
   return result;
  }};
  // Share pending reads and reuse the active viewer’s own permission and
  // expiry handling so a read-only change also removes the publishing button.
  function prepare(resumed=false){
   const allowed=()=>!document.hidden&&ready()&&valid()&&root.navigator.onLine!==false;
   const interval=resumed?5000:root.navigator.connection?.saveData?120000:45000;
   if(busy||Date.now()-checked<interval||!allowed())return;
   busy=true;
   const run=async()=>{
    try{
     if(!allowed()||Date.now()-checked<interval)return;
     checked=Date.now();
     if(active?.actor===actor){
      await active.recheck();
     }else if(root.navigator.connection?.saveData){
      await readList(actor,bound.request);
     }else await warm({...bound,refreshPolicy:true});
    }catch{/* A failed check cannot grant access or change the last known policy. */}
    finally{busy=false;}
   };
   if(root.requestIdleCallback)root.requestIdleCallback(run,{timeout:1200});else root.setTimeout(run,100);
  }
  return bound;
 }
 async function warm({scope,current,request,online,refreshPolicy=false}){
  const actor=value(scope);
  const allowed=()=>current()&&value(scope)===actor&&root.navigator.onLine!==false&&value(online)===true;
  if(active||typeof actor!=='string'||!actor||!allowed()||pending?.actor===actor||
     !refreshPolicy&&memory?.actor===actor&&memory.until>Date.now())return;
  forget();
  const ticket=warmTicket={};
  try{
   const result=await readList(actor,request);
   if(ticket!==warmTicket||active||!allowed()||result.enabled===false||result.canView===false)return;
   save(snapshot(actor,result));
  }catch{/* A manual visit can retry with fresh authorization. */}
 }
 function open({language,canPost,request:transport,current,scope,online=true,present}){
  if(typeof current!=='function'||!current()||typeof transport!=='function'){reset();return;}
  warmTicket=null;active?.close();
  const actor=value(scope);
  const scoped=typeof actor==='string'&&actor.length>0;
  if(pending?.actor!==actor)pending=null;
  const connected=()=>root.navigator.onLine!==false&&value(online)===true;
  let onlineNow=connected(),sequence=0,verifiedUntil=0,policy='';
  if(!scoped||memory?.actor!==actor||memory.until<=Date.now())forget();
  const lang=String(value(language)||'ar').split('-')[0],index=languages.indexOf(lang);
  const t=key=>words[key][index<0?1:index];
  const clock=new Intl.DateTimeFormat(index<0?'en':lang,{numberingSystem:'latn',hour:'2-digit',minute:'2-digit'});
  const time=date=>Number.isFinite(Date.parse(date))?clock.format(new Date(date)):'';
  const dialog=el('dialog'),opener=document.activeElement===document.body&&present?document.querySelector('.wf-chat-dock [data-tab=rooms]'):document.activeElement;
  dialog.id='wow-chat-status';dialog.className='wow-status';dialog.dir=lang==='ar'?'rtl':'ltr';dialog.lang=lang;
  dialog.setAttribute('aria-labelledby','wow-status-title');
  let items=[],filter='all',revision=0,closed=false,backAction=close,cleanup,expiry,notice,hours=24;
  let selected=null,returnId=null,scrollTop=0,checkSeen,updateFeedback,enabled=false,staffPost=false,mayPost=false;
  const postAllowed=()=>enabled&&connected()&&mayPost&&value(canPost)===true&&(staffPost||root.WFCloud?.getSnapshot?.()?.currentAccount?.role==='owner');
  if(memory){
   ({hours,staffPost,mayPost,until:verifiedUntil}=memory);
   items=memory.items.filter(live).map(rowData);enabled=true;
  }
  function remember(){
   if(!scoped||!enabled||verifiedUntil<=Date.now()||!valid())return;
   save({actor,hours,staffPost,mayPost,until:verifiedUntil,items:items.filter(live).map(rowData)});
  }
  function valid(version=revision){
   if(closed||version!==revision)return false;
   // A wake check temporarily denies reads. Keep the current list and draft
   // until the account event confirms or revokes their original scope.
   if(root.WFAccountAccess?.isRevalidating?.())return false;
   if(!current()||value(scope)!==actor){forget();close();return false;}
   if(!dialog.open||!dialog.isConnected){close();return false;}
   return true;
  }
  function releaseMedia(media){
   media.onload=media.onplaying=media.onerror=media.onended=media.ontimeupdate=media.onloadeddata=null;
   media.pause?.();media.removeAttribute('src');media.load?.();
  }
  function clear(keepList){
   revision++;checkSeen=updateFeedback=null;clearTimeout(expiry);
   cleanup?.();cleanup=null;
   for(const media of dialog.querySelectorAll('img,video'))releaseMedia(media);
   if(keepList)keepList.replaceChildren();
   else dialog.replaceChildren();
  }
  function close(transition){
   if(closed)return;
   closed=true;observer.disconnect();items=[];selected=null;
   // During a tab handoff this is a non-modal embedded page. Detach
   // before clearing the focused list so the browser need not lay it out.
   const handoff=transition?.switchTab&&dialog.hasAttribute('data-chat-pane');
   if(handoff)dialog.remove();
   document.removeEventListener('visibilitychange',visibility);
   root.removeEventListener('online',sync);root.removeEventListener('offline',sync);
   root.removeEventListener('wf-account-access-change',sync);
   root.removeEventListener('wf-cloud-session-change',sync);
   dialog.close();dialog.remove();clear();
   if(active===controller)active=null;
   if(!handoff&&opener?.isConnected&&opener!==document.activeElement)opener.focus({preventScroll:true});
  }
  function visibility(){
   if(document.hidden){dialog.querySelector('video')?.pause();return;}
   if(!valid())return;
   sync();
   if(selected&&!live(selected))return list(t('expired'));
   checkSeen?.();
  }
  const observer=new MutationObserver(()=>valid());
  const controller={actor,recheck:()=>refresh(undefined,true),close,sync,expire,revoke(key,reason){if(key===actor&&valid())restrict(reason);},
   back(){if(!valid())return false;backAction();return true;}};
  active=controller;
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
  document.addEventListener('visibilitychange',visibility);
  root.addEventListener('online',sync);root.addEventListener('offline',sync);
  root.addEventListener('wf-account-access-change',sync);
  root.addEventListener('wf-cloud-session-change',sync);
  dialog.oncancel=event=>{event.preventDefault();controller.back();};
  dialog.onclose=close;
  dialog.addEventListener('focusin',()=>checkSeen?.());

  function button(key,run,glyph,iconOnly=false){
   const b=el('button');b.type='button';b.dataset.action=key;
   if(glyph)b.append(icon(glyph));
   if(iconOnly){b.setAttribute('aria-label',t(key));b.title=t(key);}
   else b.append(t(key));
   b.onclick=()=>{if(b.isConnected&&!b.disabled&&valid())run();};
   return b;
  }
  function panel(mode,title,goBack,item=null){
   // An in-flight tab animation belongs to the scroller. Refresh its data
   // synchronously without detaching that layer or carrying rows across views.
   const keep=mode==='list'&&dialog.dataset.mode==='list'&&dialog.querySelector('.ws-body');
   clear(keep);selected=item;dialog.dataset.mode=mode;backAction=goBack||close;
   const head=el('div','head'),heading=el('h2',null,title),body=keep||el('div','body');
   heading.id='wow-status-title';heading.tabIndex=-1;heading.dir='auto';
   const key=goBack?'back':'close';
   head.append(button(key,controller.back,key,true),heading);
   const oldNotice=notice;
   notice=el('div','message');notice.setAttribute('role','status');
   // Present the first pane with its title in place. Native dialog focus
   // otherwise visits an empty surface and forces a second layout.
   if(keep){
    dialog.querySelector('.ws-head').replaceWith(head);
    oldNotice.replaceWith(notice);
   }else dialog.append(head,notice,body);
   if(revision===1){
    heading.setAttribute('autofocus','');
    if(!present?.(dialog)){document.body.append(dialog);dialog.showModal();}
   }
   if(document.activeElement!==heading)heading.focus({preventScroll:true});
   if(item)expiry=setTimeout(()=>{if(valid())list(t('expired'));},Math.max(0,Date.parse(item.expiresAt)-Date.now()));
   return {head,body,version:revision};
  }
  function failure(where,run,key='failed'){
   where.replaceChildren(el('span',null,t(key)),button('retry',run,'refresh'));
  }
  function progress(where,key){
   const bar=el('progress');bar.setAttribute('aria-label',t(key));
   where.replaceChildren(bar);
   if(key==='posting')where.prepend(el('span',null,t(key)));
  }
  function badge(key){
   const label=el('span','category');label.dataset.category=key;
   label.append(icon(key),el('span',null,t(key)));return label;
  }
  function lifetime(){
   const duration=new Intl.NumberFormat(index<0?'en':lang,{numberingSystem:'latn',style:'unit',unit:'hour',unitDisplay:'long'}).format(hours);
   const hint=el('small','ttl',t('ttl')+' '+duration);hint.prepend(icon('time'));return hint;
  }
  function visibleItems(){return items.filter(item=>live(item)&&(filter==='all'||item.category===filter));}
  function restrict(key){
   if(pending?.actor===actor)pending=null;
   sequence++;forget();items=[];enabled=mayPost=false;verifiedUntil=0;returnId=null;
   policy=key;list();
  }
  function revoke(reason){
   // A denial delivered after closing must still invalidate this session's
   // earlier snapshot, without disturbing another account's active dialog.
   if(scoped&&memory?.actor===actor)forget();
   if(scoped||active===controller)active?.revoke(actor,reason);
  }
  async function request(action,payload,options){
   if(!valid()||!connected()||(action!=='list'&&!enabled))throw Error('OFFLINE');
   try{
    if(action==='list')return await readList(scoped?actor:null,transport);
    const result=await transport(action,payload,options);
    if((action==='delete'||action==='post')&&pending?.actor===actor)pending=null;
    return result;
   }
   catch(error){
    if(error?.status===401||action==='list'&&error?.status===403||
     /^(ACCESS_DENIED|APP_ACCESS_DENIED|FORBIDDEN|UNAUTHORIZED|AUTH_REQUIRED|SESSION_REVOKED|SESSION_EXPIRED)$/.test(error?.code||error?.message))revoke('restricted');
    throw error;
   }
  }
  function expire(){
   if(!valid()||verifiedUntil>Date.now()||connected())return;
   items=[];enabled=mayPost=false;verifiedUntil=0;
   if(dialog.dataset.mode!=='compose')list();
  }
  function sync(){
   if(!valid())return;
   const next=connected();
   if(next===onlineNow){
    updateFeedback?.();
    if(!next&&enabled&&verifiedUntil<=Date.now())expire();
    return;
   }
   onlineNow=next;sequence++;
   if(!next&&verifiedUntil<=Date.now()){items=[];enabled=mayPost=false;}
   if(dialog.dataset.mode==='compose')notice.textContent=next?'':t('reconnect');
   else list();
   if(next)refresh();
  }
  async function refresh(message,silent=false){
   if(!valid())return;
   if(!connected()){sync();return;}
   const attempt=++sequence,versions=new Map(items.map(row=>[row.id,row.feedbackVersion]));
   try{
    const result=await request('list',{});
    if(result.enabled===false||result.canView===false)return revoke(result.enabled===false?'paused':'restricted');
    if(!valid()||attempt!==sequence)return;
    const {items:next,hours:duration}=snapshot(actor,result);
    const changed=!enabled||hours!==duration||mayPost!==(result.canPost!==false)||staffPost!==(result.staffPost!==false)||
     JSON.stringify(items.map(rowData))!==JSON.stringify(next);
    enabled=true;policy='';hours=duration;mayPost=result.canPost!==false;staffPost=result.staffPost!==false;
    verifiedUntil=Date.now()+lifetimeMs;
    if(selected){
     const fresh=next.find(row=>row.id===selected.id);
     if(!fresh||selected.canManage&&!fresh.canManage){
      items=next;remember();return list(t('unavailable'));
     }
    }
    if(dialog.dataset.mode==='compose'&&!postAllowed()){items=next;remember();return list();}
    // Preserve the active viewer's gesture and queue. A removed row can no
    // longer be opened from an earlier queue, even if an old handler survives.
    const previous=new Map(items.map(item=>[item.id,item]));
    items=next.map(row=>{
     const prior=previous.get(row.id);
     if(!prior)return row;
     row.seen||=prior.seen;
     if(prior.feedbackVersion!==versions.get(row.id))Object.assign(row,feedbackData(prior));
     if(!('reaction' in row)){delete prior.reaction;delete prior.comment;}
     return Object.assign(prior,row);
    });
    remember();updateFeedback?.();
    if(dialog.dataset.mode!=='list'||!changed&&!message&&!notice.textContent)return;
    scrollTop=dialog.querySelector('.ws-body')?.scrollTop||0;
    list(message,document.activeElement?.closest('.ws-filters'));
   }catch{
    if(!valid()||attempt!==sequence)return;
    if(!connected())return sync();
    if(silent)return;
    if(!enabled||verifiedUntil<=Date.now())return restrict('failed');
    if(dialog.dataset.mode==='list')failure(notice,()=>refresh(message));
   }
  }
  function list(message='',focusFilter=false){
   const {head,body,version}=panel('list',t('title'));
   head.append(button('refresh',()=>refresh(),'refresh',true));
   const offline=!connected();
   if(!enabled){
    const key=policy||(offline?'reconnect':'team');
    const intro=el('div','intro');
    const options=el('div','topics');
    for(const category of categories)options.append(badge(category));
    intro.append(icon('empty'),el('strong',null,t(key)));
    if(!policy)intro.append(options);
    if(key==='failed')intro.append(button('retry',()=>refresh(),'refresh'));
    body.append(intro);return;
   }
   notice.textContent=offline?t('offline'):message;
   if(postAllowed()){
    const add=button('add',compose,'add');
    const copy=el('span','copy');copy.append(el('strong',null,t('add')),lifetime());
    const camera=el('span','camera');camera.append(icon('camera'),icon('add'));
    add.replaceChildren(camera,copy,icon('next'));body.append(add);
   }else body.append(lifetime());
   const filters=el('div','filters');filters.setAttribute('role','group');filters.setAttribute('aria-label',t('category'));
   const available=new Set(items.filter(live).map(item=>item.category));
   if(!available.has(filter))filter='all';
   for(const key of ['all',...categories.filter(key=>available.has(key))]){
    const option=button(key,()=>{filter=key;scrollTop=0;returnId=null;list('',true);});
    option.replaceChildren(badge(key));
    option.setAttribute('aria-pressed',String(filter===key));filters.append(option);
   }
   if(available.size>1)body.append(filters);
   const rows=visibleItems();
   if(!rows.length){
    const empty=el('p','empty',t('empty'));empty.prepend(icon('empty'));body.append(empty);
   }
   let restore;
   for(const [group,subset] of [['own',rows.filter(r=>r.mine)],['fresh',rows.filter(r=>!r.mine&&!r.seen)],['viewed',rows.filter(r=>!r.mine&&r.seen)]]){
    if(!subset.length)continue;
    const label=el('h3',null,t(group));label.append(el('span',null,subset.length));body.append(label);
    if(group==='fresh'&&!offline){
     const bar=el('div','group');
     const play=button('catchUp',()=>{
      scrollTop=body.scrollTop;
      const queue=visibleItems().filter(r=>!r.mine&&!r.seen);
      if(queue.length)viewer(queue[0],queue);else list();
     },'catchUp');
     bar.append(label,play);body.append(bar);
    }
    for(const item of subset){
     const row=button(item.kind,()=>{scrollTop=body.scrollTop;viewer(item);});
     row.disabled=offline;
     row.className='ws-row';row.dataset.group=group;
     const ring=el('span','ring'),line=el('span','line'),copy=el('span','copy');
     const initial=Array.from(String(item.name||'').trim())[0]||'';
     ring.setAttribute('aria-hidden','true');ring.dataset.category=item.category;
     ring.append(el('bdi',null,initial.toLocaleUpperCase(lang)),icon(item.kind));
     line.append(el('bdi',null,item.name),el('time',null,time(item.createdAt)));
     const detail=el('span','detail');detail.append(badge(item.category));
     if(item.caption)detail.append(el('bdi','snippet',item.caption));
     copy.append(line,detail);
     row.replaceChildren(ring,copy);row.setAttribute('aria-label',[t(group),item.name,t(item.kind),t(item.category),item.caption,time(item.createdAt)].filter(Boolean).join(' · '));
     body.append(row);
     if(item.id===returnId)restore=row;
    }
   }
   body.scrollTop=scrollTop;
   const target=focusFilter&&filters.isConnected?filters.querySelector('[aria-pressed=true]'):restore;
   if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'nearest',inline:'nearest'});}
   if(rows.length){
    const expires=Math.min(...rows.map(item=>Date.parse(item.expiresAt)));
    expiry=setTimeout(()=>{if(valid(version)){scrollTop=body.scrollTop;list();}},Math.max(0,expires-Date.now()));
   }
  }
  function feedback(item,actions,ready){
   const box=el('div','feedback'),controls=el('div','responses'),field=el('textarea');
   const hint=el('small','privacy',t('privacy')),message=el('span','receipt');
   hint.id='ws-privacy';message.setAttribute('role','status');
   controls.setAttribute('role','group');controls.setAttribute('aria-label',t('privacy'));
   const up=button('like',()=>submit('like'),'like',true),down=button('dislike',()=>submit('dislike'),'dislike',true);
   const send=button('submit',()=>submit(),'send',true);
   field.dir='auto';field.placeholder=t('comment');field.rows=1;field.enterKeyHint='send';
   field.setAttribute('aria-label',t('comment'));field.setAttribute('aria-describedby',hint.id);
   controls.append(up,down,field,send);box.append(controls,hint,message);actions.prepend(box);
   const allowed=()=>!item.mine&&'reaction' in item&&postAllowed()&&items.includes(item)&&live(item);
   const canSend=()=>allowed()&&ready()&&item.seen&&!item.sending;
   function update(){
    box.hidden=!allowed();
    if(box.hidden)return;
    const value=item.draft??item.comment;
    if(field.value!==value)field.value=value;
    const disabled=!canSend(),text=value.trim(),long=Array.from(text).length>500;
    for(const b of [up,down]){
     b.disabled=disabled;b.setAttribute('aria-pressed',String(item.reaction===b.dataset.action));
    }
    controls.setAttribute('aria-busy',String(!!item.sending));
    field.readOnly=disabled;
    field.setAttribute('aria-invalid',String(long));
    send.disabled=disabled||long||text===item.comment;
    const erase=!text&&!!item.comment;
    send.title=t(erase?'erase':'submit');send.setAttribute('aria-label',send.title);
    const glyph=erase?'remove':item.feedbackMessage==='saved'&&send.disabled?'done':'send';
    if(send.firstElementChild?.dataset.symbol!==glyph)send.replaceChildren(icon(glyph));
    message.classList.toggle('ws-confirmed',!long&&item.feedbackMessage==='saved');
    const label=long?t('limit'):item.feedbackMessage?t(item.feedbackMessage):'';
    if(message.textContent!==label)message.textContent=label;
   }
   field.oninput=()=>{
    item.draft=field.value===item.comment?undefined:field.value;
    item.feedbackMessage='';update();
   };
   field.onkeydown=event=>{
    if(event.key!=='Enter'||event.shiftKey||event.isComposing)return;
    event.preventDefault();send.click();
   };
   async function submit(key){
    if(!canSend())return;
    // A reaction never submits unsaved text. A comment preserves the last confirmed vote.
    const reaction=key?(key===item.reaction?null:key):item.reaction;
    const comment=key?item.comment:field.value.trim();
    if(Array.from(comment).length>500||reaction===item.reaction&&comment===item.comment)return;
    const focused=document.activeElement,keyboard=focused?.matches(':focus-visible');
    item.sending=true;item.feedbackMessage='';update();
    try{
     const result=await request('feedback',{id:item.id,reaction,comment});
     if(!valid()||!items.includes(item)||!live(item))return;
     if(result?.ok!==true||result.reaction!==reaction||result.comment!==comment)throw Error();
     item.reaction=reaction;item.comment=comment;item.feedbackVersion=(item.feedbackVersion||0)+1;
     if(!key)item.draft=undefined;
     item.feedbackMessage='saved';remember();
    }catch(error){
     if(!valid()||!items.includes(item))return;
     if(['NOT_FOUND','STATUS_EXPIRED'].includes(error?.code)){
      items=items.filter(row=>row!==item);remember();
      if(selected===item)list(t('unavailable'));
     }else item.feedbackMessage='failed';
    }finally{
     item.sending=false;
     if(valid()&&selected===item){
      updateFeedback?.();
      if(focused?.isConnected&&controls.contains(focused)&&document.activeElement===document.body){
       (keyboard?(focused.disabled?field:focused):dialog.querySelector('h2')).focus({preventScroll:true});
      }
     }
    }
   }
   updateFeedback=update;update();
   return ()=>!box.hidden&&(item.sending||item.draft!==undefined||document.activeElement===field||box.querySelector('button:focus-visible'));
  }
  function viewer(item,queue=null,direction=0){
   if(!enabled||!connected())return sync();
   if(!live(item)||!items.includes(item))return list(t('expired'));
   returnId=item.id;
   const {head,body,version}=panel('viewer',item.name,()=>list(),item);
   const rows=queue?queue.filter(live):visibleItems(),position=rows.indexOf(item);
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
    if(rows[position+offset])viewer(rows[position+offset],queue,offset);
    else if(offset>0)list();
   };
   const prev=button('previous',()=>move(-1),'previous',true),next=button('next',()=>move(1),'next',true);
   prev.disabled=!position;next.disabled=position===rows.length-1;
   nav.append(prev,el('bdi','counter',(position+1)+' / '+rows.length));
   if(item.canManage===true){
    nav.append(button('viewers',()=>manage(item,false,queue),'viewers'),button('remove',()=>manage(item,true,queue),'remove',true));
   }
   nav.append(next);
   const actions=el('div','actions');actions.append(nav);
   body.append(meter,stage,copy,actions);
   const currentItem=()=>valid(version)&&live(item)&&items.includes(item);
   let ready=false;
   const editing=item.mine?()=>false:feedback(item,actions,()=>ready&&currentItem());
   const keydown=event=>{
    if(event.target.matches('video,textarea,input')||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
     event.preventDefault();move((event.key==='ArrowRight')===(dialog.dir==='ltr')?1:-1);
    }
   };
   dialog.addEventListener('keydown',keydown);
   let tick,held=null;
   const source=new AbortController();
   cleanup=()=>{source.abort();clearInterval(tick);dialog.removeEventListener('keydown',keydown);};
   const reduced=()=>root.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.wfMotion==='reduced';
   const video=item.kind==='video',media=el(video?'video':'img');
   function navigation(){
    let elapsed=0,last=performance.now(),paused=reduced();
    const progressAt=value=>{fill.style.transform='scaleX('+Math.min(1,value)+')';};
    if(video){
     media.ontimeupdate=()=>{if(Number.isFinite(media.duration)&&media.duration>0)progressAt(media.currentTime/media.duration);};
     media.onended=()=>{if(!reduced()&&!document.hidden&&!held&&!editing())move(1);};
    }else{
     const pause=button('pause',()=>{paused=!paused;update();},'pause',true);
     function update(){
      const key=paused?'play':'pause';pause.dataset.action=key;pause.title=t(key);
      pause.setAttribute('aria-label',t(key));pause.replaceChildren(icon(key));
     }
     update();head.append(pause);
     tick=setInterval(()=>{
      const now=performance.now(),delta=now-last;last=now;
      if(!valid(version)||document.hidden||held||paused||!media.naturalWidth||!dialog.contains(document.activeElement)||editing())return;
      elapsed+=Math.min(150,delta);progressAt(elapsed/7000);
      if(elapsed>=7000)move(1);
     },80);
    }
   }
   function gestures(){
    const forward=right=>right===(dialog.dir==='ltr')?1:-1;
    stage.onpointerdown=e=>{
     if(held||!e.isPrimary||e.button!==0||(!media.isConnected&&!stage.hasAttribute('aria-busy')))return;
     const box=stage.getBoundingClientRect();
     if(video&&e.clientY>box.bottom-72)return;
     stage.setPointerCapture(e.pointerId);
     held={id:e.pointerId,x:e.clientX,y:e.clientY,box,time:e.timeStamp,axis:null,track:!reduced(),resume:video&&!media.paused,
      anchorX:e.clientX,anchorTime:e.timeStamp,lastX:e.clientX,lastTime:e.timeStamp};
     if(held.resume)media.pause();
    };
    function axis(dx,dy){
     if(!held.axis&&Math.max(Math.abs(dx),Math.abs(dy))>=9)held.axis=Math.abs(dx)>Math.abs(dy)*1.25?'x':'y';
     return held.axis;
    }
    stage.onpointermove=e=>{
     if(!held||held.id!==e.pointerId)return;
     const dx=e.clientX-held.x;
     if(axis(dx,e.clientY-held.y)!=='x')return;
     // Use a recent window so a brief flick still works after holding to pause.
     if(e.timeStamp-held.anchorTime>90){
      held.anchorX=held.lastX;held.anchorTime=held.lastTime;
     }
     held.lastX=e.clientX;held.lastTime=e.timeStamp;
     if(!held.track)return;
     const blocked=!position&&forward(dx<0)<0;
     const limit=Math.max(1,held.box.width*(blocked ? .08 : .5));
     const shift=limit*Math.tanh(dx*(blocked ? .28 : 1)/limit);
     if(!media.hasAttribute('data-dragging'))media.setAttribute('data-dragging','');
     media.style.setProperty('--ws-drag','translateX('+shift+'px)');
    };
    function release(e){
     if(!held||held.id!==e.pointerId)return;
     const {x,y,box,time,resume,anchorX,anchorTime}=held;
     const dx=e.clientX-x,dy=e.clientY-y,locked=axis(dx,dy);held=null;
     media.removeAttribute('data-dragging');media.style.removeProperty('--ws-drag');
     if(!valid(version)||document.hidden)return;
     let offset=0;
     if(e.type==='pointerup'&&locked==='x'){
      const speed=(e.clientX-anchorX)*Math.sign(dx)/Math.max(1,e.timeStamp-anchorTime);
      if(Math.abs(dx)>=48||Math.abs(dx)>=20&&speed>=.45)offset=forward(dx<0);
     }else if(e.type==='pointerup'&&!locked&&e.timeStamp-time<270){
      const fraction=(x-box.left)/box.width;
      if(!video||fraction<.3||fraction>.7)offset=forward(fraction>.5);
      else{
       if(!resume&&media.isConnected)media.play().catch(()=>{});
       return;
      }
     }
     if(offset>0||offset<0&&position>0)return move(offset);
     if(resume&&media.isConnected)media.play().catch(()=>{});
    }
    stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=release;
   }
   stage.setAttribute('aria-busy','true');stage.append(icon(item.kind));gestures();
   const unavailable=()=>{
    if(!currentItem())return;
    ready=false;checkSeen=null;updateFeedback?.();clearInterval(tick);
    if(media.isConnected)releaseMedia(media);
    stage.removeAttribute('aria-busy');failure(stage,()=>viewer(item,queue),'unavailable');
   };
   async function load(){
    try{
     const handle=await request('media',{id:item.id},{signal:source.signal});
     if(!currentItem())return;
     const url=new URL(handle.url);
     if(url.protocol!=='https:'||url.origin!==new URL(root.WOW_CLOUD_CONFIG.projectUrl).origin||url.username||url.password||
       !url.pathname.startsWith('/storage/v1/object/sign/wow-chat-status/')||types[handle.mime]!==item.kind)throw Error();
     function seen(){
      if(!currentItem()||!connected()||!ready||document.hidden||!media.isConnected||item.seen||item.mine||item.recording)return;
      if(!dialog.contains(document.activeElement)||!media.getClientRects().length)return;
      item.recording=true;
      (async()=>{
       try{
        const result=await request('view',{id:item.id});
        if(!valid()||!live(item))return;
        if(result?.ok!==true)throw Error();
        item.seen=true;remember();
        if(dialog.dataset.mode==='list'&&items.includes(item))list();
       }catch{if(currentItem())notice.textContent=t('viewFailed');}
       finally{item.recording=false;if(selected===item)updateFeedback?.();}
      })();
     }
     checkSeen=seen;
     media.onerror=unavailable;
     const showMedia=()=>{
      stage.removeAttribute('aria-busy');
      if(direction&&!held&&!reduced())root.WFNavigationMotion?.reveal?.(media,direction);
      direction=0;
     };
     const started=()=>{
      if(!currentItem()||!media.isConnected)return;
      showMedia();ready=true;seen();updateFeedback?.();
     };
     if(video){
      media.controls=true;media.playsInline=true;media.preload=reduced()?'metadata':'auto';
      media.setAttribute('aria-label',item.caption||item.name);
      media.onloadeddata=showMedia;
      media.onplaying=started;
     }else{
      media.alt=item.caption||item.name;media.referrerPolicy='no-referrer';media.fetchPriority='high';media.decoding='async';
      media.onload=()=>media.naturalWidth?started():unavailable();
     }
     stage.replaceChildren(media);navigation();media.src=url.href;
     if(video&&!reduced()&&!document.hidden&&!held)media.play().catch(error=>{
      if(error.name!=='NotAllowedError'||!currentItem()||!media.isConnected||document.hidden||held||reduced())return;
      media.muted=true;media.play().catch(()=>{});
     });
    }catch{if(!source.signal.aborted)unavailable();}
   }
   load();
  }

  async function manage(item,deleting,queue=null){
   if(item.canManage!==true||!live(item))return list();
   const {body,version}=panel(deleting?'delete':'viewers',t(deleting?'remove':'viewers'),()=>viewer(item,queue),item);
   const stillHere=()=>valid(version)&&live(item)&&item.canManage===true;
   if(deleting){
    const cancel=button('cancel',controller.back);
    const remove=button('remove',async()=>{
     if(!stillHere())return;
     remove.disabled=true;cancel.disabled=true;progress(notice,'remove');
     try{
      const result=await request('delete',{id:item.id});
      if(!stillHere())return;
      if(!result?.ok)throw Error();
      sequence++;items=items.filter(row=>row.id!==item.id);remember();returnId=null;list(t('deleted'));
     }catch{if(stillHere()){notice.textContent=t('failed');remove.disabled=cancel.disabled=false;}}
    },'remove');
    body.append(el('p',null,t('confirm')),el('bdi','snippet',item.caption||item.name),cancel,remove);cancel.focus();return;
   }
   progress(notice,'viewers');
   try{
    const result=await request('viewers',{id:item.id});
    if(!stillHere())return;
    if(!Array.isArray(result.seen)||!Array.isArray(result.unseen))throw Error();
    notice.replaceChildren();
    const total=result.seen.length+result.unseen.length;
    if(total){
     const summary=el('div','summary'),meter=el('progress');
     meter.max=total;meter.value=result.seen.length;meter.setAttribute('aria-label',t('seen'));
     summary.append(icon('viewers'),el('strong',null,t('viewers')),el('bdi',null,result.seen.length+' / '+total),meter);
     body.append(summary);
    }
    for(const key of ['seen','unseen']){
     const label=el('h3',null,t(key));label.append(el('span',null,result[key].length));
     const list=el('ul');body.append(label,list);
     for(const person of result[key]){
      const row=el('li','line');row.append(el('bdi',null,person.name));
      if(key==='seen'){
       if(isReaction(person.reaction)){
        const vote=el('span','vote',t(person.reaction));vote.prepend(icon(person.reaction));row.append(vote);
       }
       row.append(el('time',null,time(person.viewedAt)));
       if(typeof person.comment==='string'&&person.comment){
        const text=el('p','comment',person.comment);text.dir='auto';row.append(text);
       }
      }
      list.append(row);
     }
    }
   }catch{if(stillHere())failure(notice,()=>manage(item,false,queue));}
  }
  function compose(){
   if(!postAllowed())return list();
   const {body,version}=panel('compose',t('add'),()=>list());
   const preview=el('div','preview'),choices=el('div','choices'),caption=el('textarea');
   const sources=el('div','sources'),tools=el('div','media-actions'),hint=el('small','formats',t('fileLimit'));
   hint.prepend(el('bdi',null,'JPG, PNG, WebP, MP4, WebM'),el('br'));
   sources.setAttribute('role','group');sources.setAttribute('aria-label',t('choose'));
   choices.setAttribute('role','group');choices.setAttribute('aria-label',t('category'));
   caption.placeholder=t('caption');caption.setAttribute('aria-label',t('caption'));caption.maxLength=500;caption.rows=3;caption.dir='auto';
   let file,local,category='work',requestId,busy=false;
   const release=()=>{
    const media=preview.firstElementChild;
    if(media)media.onerror=null;
    const video=preview.querySelector('video');
    if(video){video.pause();video.removeAttribute('src');video.load();}
    if(local)URL.revokeObjectURL(local);
    file=local=null;preview.replaceChildren();
   };
   cleanup=release;
   function changed(){requestId=null;}
   caption.oninput=changed;
   for(const key of categories){
    const option=button(key,()=>{
     if(key!==category)changed();category=key;
     for(const entry of choices.children)entry.setAttribute('aria-pressed',String(entry===option));
    });
    option.replaceChildren(badge(key));option.setAttribute('aria-pressed',String(key===category));choices.append(option);
   }
   // Each capture input must be single-select and request exactly one media family.
   for(const [key,glyph,kind] of [['gallery','image'],['snap','camera','image'],['record','record','video']]){
    const picker=el('input');picker.type='file';picker.hidden=true;picker.dataset.source=key;
    picker.accept=kind?kind+'/*':Object.keys(types).join(',');
    if(kind)picker.setAttribute('capture','environment');
    picker.onchange=()=>{
     const candidate=picker.files[0];picker.value='';
     if(candidate)chooseFile(candidate,kind);
    };
    const action=button(key,()=>{
     if(!busy&&postAllowed()){preview.querySelector('video')?.pause();picker.click();}
    },glyph);
    sources.append(picker,action);
   }
   sources.append(el('small','drop',t('drop')));
   const gallery=sources.querySelector('[data-action=gallery]');
   const change=button('change',()=>{
    preview.querySelector('video')?.pause();showSources(sources.hidden);
    if(!sources.hidden)gallery.focus();
   },'image');
   const remove=button('clear',()=>clearFile(),'close');
   tools.append(change,remove);tools.hidden=true;
   function clearFile(message=''){
    release();changed();send.disabled=true;notice.textContent=message;showSources(true);gallery.focus();
   }
   function showSources(show){
    tools.hidden=!file;sources.hidden=hint.hidden=!show;
    change.setAttribute('aria-expanded',String(show));
   }
   function chooseFile(candidate,kind){
    if(!valid(version)||busy||!postAllowed())return;
    if(!candidate?.size||candidate.size>20*1024*1024||!Object.hasOwn(types,candidate.type)||(kind&&types[candidate.type]!==kind)){
     clearFile(t('invalid'));return;
    }
    release();changed();file=candidate;notice.replaceChildren();
    const video=types[file.type]==='video',media=el(video?'video':'img');
    if(video){media.controls=true;media.playsInline=true;media.preload='metadata';media.setAttribute('aria-label',t('video'));}
    else media.alt=t('image');
    media.onerror=()=>{
     if(!busy&&valid(version)&&file===candidate)clearFile(t('unavailable'));
    };
    local=URL.createObjectURL(file);media.src=local;preview.append(media);
    showSources(false);send.disabled=false;change.focus({preventScroll:true});body.scrollTop=0;
   }
   const fileDrag=e=>e.dataTransfer?.types.includes('Files');
   body.ondragover=e=>{
    if(!fileDrag(e))return;
    e.preventDefault();e.dataTransfer.dropEffect=busy?'none':'copy';
    if(!busy)body.dataset.dropping='true';
   };
   body.ondragleave=e=>{if(!body.contains(e.relatedTarget))delete body.dataset.dropping;};
   body.ondrop=e=>{
    if(!fileDrag(e))return;
    e.preventDefault();delete body.dataset.dropping;
    const files=e.dataTransfer.files;
    chooseFile(files.length===1?files[0]:null);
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
     filter='all';scrollTop=0;returnId=null;list(t('posted'));refresh(t('posted'));
    }catch(error){
     if(!valid(version))return;
     notice.textContent=t(error?.code==='QUOTA_EXCEEDED'?'quota':'failed');busy=false;
     for(const entry of controls)entry.disabled=false;
    }
   });
   send.prepend(icon('send'));send.disabled=true;
   body.append(preview,tools,sources,hint,el('h3',null,t('category')),choices,caption,lifetime(),send);
  }
  list();if(onlineNow)refresh();return controller;
 }
 root.addEventListener('pagehide',reset);
 root.WOWChatStatus=Object.freeze({open,warm,bindVisibility,reset,sync:()=>active?.sync(),close:transition=>active?.close(transition),back:()=>active?.back()??false});
})(window);
