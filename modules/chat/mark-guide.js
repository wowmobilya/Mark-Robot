/* WOW CHAT's local usage guide. No messages, requests or fabricated coworkers. */
(function(root){
 'use strict';
 const languages=['en','ar','tr','fr','ru'];
 const words={
  title:['WOW CHAT','واو شات','WOW SOHBET','WOW TCHAT','ВАУ ЧАТ'],
  guide:['Mark guide','دليل مارك','Mark rehberi','Guide Mark','Руководство Mark'],
  role:['Your guide to work conversations','دليلك لمحادثات العمل','İş görüşmeleri rehberiniz','Votre guide des échanges professionnels','Ваш гид по рабочим беседам'],
  hello:['I’m Mark. Keep your conversations connected to the work. Choose a topic to get started.','أنا مارك. خلّينا نربط الحكي بالشغل. اختار موضوع وبفرجيك كيف تبدأ.','Ben Mark. Konuşmalarınızı işle bağlantılı tutun. Başlamak için bir konu seçin.','Moi, c’est Mark. Reliez vos échanges au travail. Choisissez un sujet pour commencer.','Я Марк. Свяжем общение с работой. Выберите тему, чтобы начать.'],
  production:['Orders & items','الطلبيات والقطع','Siparişler ve kalemler','Commandes et articles','Заказы и позиции'],
  productionBody:["Select models in a production card to total pieces. Use Sizes for measurements and colour, or tap the photo to enlarge it, when a matching proforma is accessible. Attach the order or a line and review before sending. Prices stay hidden.","حدّد الموديلات في بطاقة التصنيع لجمع القطع. اضغط «المقاسات» لعرض الأبعاد واللون، أو اضغط الصورة لتكبيرها عند توفر بروفورما مطابقة ضمن صلاحياتك. أرفق الطلب أو بندًا وراجعه قبل الإرسال. تبقى الأسعار مخفية.","Adetleri toplamak için üretim kartında modelleri seçin. Erişebildiğiniz eşleşen proforma varsa ölçü ve rengi görün ya da fotoğrafa dokunup büyütün. Sipariş veya kalemi ekleyin ve göndermeden kontrol edin. Fiyatlar gizli kalır.","Sélectionnez les modèles pour totaliser les pièces. Si la pro forma correspondante est accessible, affichez les mesures et la couleur ou touchez la photo pour l’agrandir. Vérifiez la commande ou la ligne jointe avant l’envoi. Les prix restent masqués.","Выберите модели в карточке, чтобы сложить количество изделий. Если доступна соответствующая проформа, откройте размеры и цвет или нажмите на фото для увеличения. Прикрепите заказ или позицию и проверьте перед отправкой. Цены скрыты."],
  mentions:['Choose a person','حدّد شخصًا','Bir kişi seçin','Choisir une personne','Выбрать человека'],
  mentionsBody:['Use @ or the person picker in a group. Choose a current member, write your question and send. Mentions respect membership and notification preferences.','استعمل @ أو زر اختيار الشخص بالمجموعة. اختار عضوًا حاليًا، اكتب سؤالك وأرسل. التنبيه بيتبع العضوية وإعدادات الإشعارات.','Grupta @ veya kişi seçiciyi kullanın. Mevcut üyeyi seçip sorunuzu yazın ve gönderin. Bildirimler üyeliğe ve bildirim tercihlerine uyar.','Utilisez @ ou le sélecteur dans un groupe. Choisissez un membre actuel, rédigez puis envoyez. Les alertes respectent ses préférences.','Используйте @ или выбор участника в группе. Выберите действующего участника, напишите вопрос и отправьте. Уведомления учитывают членство и настройки.'],
  gestures:['Touch shortcuts','حركات اللمس','Dokunma kısayolları','Gestes tactiles','Сенсорные жесты'],
  gesturesBody:['Hold a message to open its actions. Swipe horizontally to prepare a reply. The ⋯ button offers the same actions, and nothing is sent by the gesture alone.','اضغط مطوّلًا على الرسالة لتفتح إجراءاتها، أو اسحبها يمين أو يسار لتجهّز رد. زر ⋯ بيوفّر نفس الإجراءات، والسحب لحاله ما بيرسل شي.','İşlemler için mesaja basılı tutun; yanıt hazırlamak için yatay kaydırın. ⋯ düğmesi de aynı işlemleri sunar. Hareket tek başına mesaj göndermez.','Appuyez longuement pour les actions, ou glissez horizontalement pour préparer une réponse. Le bouton ⋯ offre les mêmes actions. Le geste seul n’envoie rien.','Удерживайте сообщение для действий или сдвиньте его вбок для ответа. Те же действия есть в кнопке ⋯. Сам жест ничего не отправляет.'],
  follow:['Follow up','تابع الشغل','Takip edin','Assurer le suivi','Отслеживать работу'],
  followBody:['Use a quick reply as an editable draft. Set your private follow-up stage to find conversations waiting for measurements, approval or delivery. Production status stays in the actual order.','الرد السريع بينحط كمسودة بتعدّلها قبل الإرسال. حدّد مرحلة متابعتك الخاصة لتلاقي اللي ناطر مقاسات أو اعتماد أو تسليم. حالة التصنيع بتضل من الطلبية الأصلية.','Hızlı yanıtı düzenlenebilir taslak olarak kullanın. Ölçü, onay veya teslimat bekleyen görüşmeler için özel takip aşamanızı seçin. Üretim durumu gerçek siparişte kalır.','Les réponses rapides restent modifiables. Votre étape de suivi privée aide à retrouver les échanges en attente de mesures, validation ou livraison. Le statut de fabrication vient de la commande.','Быстрый ответ — редактируемый черновик. Личная стадия помогает найти беседы в ожидании размеров, согласования или доставки. Производственный статус остаётся в заказе.'],
  voice:['Voice notes','الرسائل الصوتية','Sesli mesajlar','Messages vocaux','Голосовые сообщения'],
  voiceBody:['Tap the microphone to record. Pause when supported, review, then choose Send or Discard. Playback offers 1×, 1.5× and 2×. The recording limit opens review without sending.','اضغط الميكروفون لتسجّل. فيك توقف مؤقتًا إذا جهازك بيدعم، وتراجع التسجيل، وبعدين تختار الإرسال أو الحذف. الاستماع بسرعة 1× أو 1.5× أو 2×، وحد التسجيل بيفتح المعاينة بدون إرسال.','Kayıt için mikrofona dokunun. Destekleniyorsa duraklatın, dinleyin, sonra gönderin veya silin. Oynatma hızları 1×, 1,5× ve 2×. Kayıt sınırı göndermeden önizlemeyi açar.','Touchez le micro pour enregistrer. Mettez en pause si possible, écoutez puis envoyez ou supprimez. Vitesses : 1×, 1,5× et 2×. La limite ouvre l’aperçu sans envoyer.','Нажмите микрофон для записи. При поддержке устройства можно поставить запись на паузу, прослушать, отправить или удалить. Скорости: 1×, 1,5× и 2×. Лимит открывает предпросмотр без отправки.'],
  location:['Share a location','مشاركة الموقع','Konum paylaşın','Partager une position','Поделиться местоположением'],
  locationBody:['Choose Current location in attachments. Request one position, review the named conversation, coordinates, accuracy and time, then insert the link into your draft. Only Send shares it in the chat.','من المرفقات اختار موقعي الحالي. حدّد الموقع مرة واحدة، وراجع اسم المحادثة والإحداثيات والدقة والوقت، وبعدين أضف الرابط لمسودتك. المشاركة بتصير لما تضغط إرسال.','Eklerden Güncel konum’u seçin. Bir konum alın; sohbet adını, koordinatları, doğruluğu ve zamanı kontrol edip bağlantıyı taslağa ekleyin. Yalnızca Gönder’e basınca paylaşılır.','Choisissez Ma position actuelle dans les pièces jointes. Relevez une position, vérifiez la discussion, les coordonnées, la précision et l’heure, puis insérez le lien dans le brouillon. Envoyer le partage dans le chat.','Выберите местоположение во вложениях. Определите его один раз, проверьте беседу, координаты, точность и время, затем вставьте ссылку в черновик. Только «Отправить» публикует её в чате.'],
  about:['About Mark Robot','عن مارك ربوت','Mark Robot hakkında','À propos de Mark Robot','О Mark Robot'],
  aboutBody:['Mark Robot brings conversations, orders and production follow-up into the company workspace. Built through more than eight years of experimentation, refinement and late-night work.','مارك ربوت بيجمع المحادثات والطلبيات ومتابعة التصنيع ضمن مساحة الشركة. ثمرة أكثر من ثماني سنوات من المتابعة والتجربة والتطوير وليالٍ من العمل.','Mark Robot, görüşmeleri, siparişleri ve üretim takibini şirket çalışma alanında birleştirir. Sekiz yılı aşkın deneme, geliştirme ve gece çalışmasının ürünü.','Mark Robot réunit échanges, commandes et suivi de fabrication dans l’espace de l’entreprise. Le fruit de plus de huit ans d’essais, d’améliorations et de nuits de travail.','Mark Robot объединяет беседы, заказы и контроль производства в рабочем пространстве компании. Результат более восьми лет экспериментов, улучшений и ночной работы.'],
  creator:['Concept & development · Eng. Mutez Billah Haj Shaban','فكرة وتطوير · المهندس معتز بالله حاج شعبان','Fikir ve geliştirme · Müh. Mutez Billah Haj Shaban','Conception et développement · Ing. Mutez Billah Haj Shaban','Идея и разработка · инженер Мутаз Биллах Хадж Шаабан'],
  done:['Start a conversation','ابدأ المحادثة','Sohbete başlayın','Commencer une discussion','Начать беседу']
 };
 root.WOWChatBrand?.localize?.(words);
 let iconId=0;
 function markIcon(doc){
  if(root.WFMarkChatApp&&root.WOWChatBrand){
   const face=root.WOWChatBrand.mascot(doc);face.classList.add('wf-mark-chat-face');return face;
  }
  // Exact geometry of the existing assets/mark-face.svg; only one decorative wink.
  const ns='http://www.w3.org/2000/svg',make=(tag,attrs={})=>{const n=doc.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;};
  const svg=make('svg',{viewBox:'60 -70 480 480','aria-hidden':'true',focusable:'false',class:'wf-mark-chat-face'}),defs=make('defs'),id='wf-mark-chat-eye-'+(++iconId),eye=make('g',{id});
  eye.append(make('path',{d:'M -29 -70 Q 0 -80 29 -70',fill:'none',stroke:'#171923','stroke-width':'7','stroke-linecap':'round'}),make('ellipse',{rx:'34',ry:'50',fill:'#171923'}),make('ellipse',{cx:'-10',cy:'-18',rx:'10',ry:'13',fill:'#fff'}),make('circle',{cx:'13',cy:'19',r:'4',fill:'#d7d7dd'}));
  defs.append(eye);const right=make('g',{class:'wf-mark-chat-wink'});right.append(make('use',{href:'#'+id,transform:'translate(426 147.84)'}));
  svg.append(defs,make('use',{href:'#'+id,transform:'translate(174 147.84)'}),right,make('path',{d:'M 274 252.72 Q 300 273.72 326 252.72',fill:'none',stroke:'#171923','stroke-width':'9','stroke-linecap':'round'}));return svg;
 }
 function create({api,lang,dialog,el,act,available=()=>({})}){
  const initial=api.getSession?.()||{},identity=s=>[s?.workspaceId,s?.userId,s?.sessionVersion,s?.authGeneration].join('|');
  const scope=identity(initial),seenKey=initial.workspaceId&&initial.userId?'wf-mark-chat-guide-v1:'+initial.workspaceId+':'+initial.userId:null;
  let alive=true,opened=false,current=null,topic='about',trigger=null;
  const locale=()=>String(typeof lang==='function'?lang():lang||'en').split('-')[0];
  const t=k=>words[k]?.[Math.max(0,languages.indexOf(locale()))]||'';
  const allowed=()=>{const s=api.getSession?.();return alive&&!!seenKey&&!!(s?.authenticated||s?.offlineVerified)&&identity(s)===scope&&api.can('chat.view');};
  const story=()=>root.WOWChatBrand?.standalone?undefined:root.WFMarkProductStory?.forLanguage?.(locale());
  function updateButton(b){b.replaceChildren(markIcon(b.ownerDocument),el('span',t('guide')));b.title=t('guide');b.setAttribute('aria-label',t('guide'));}
  // The guide has one inbox entry per session. Move it into the rebuilt
  // menu instead of retaining every previous menu through its trigger.
  function button(){
   if(!trigger){trigger=act('',()=>show(),'wf-mark-chat-guide-trigger');updateButton(trigger);}
   return trigger;
  }
  function seen(){try{return root.localStorage?.getItem(seenKey)==='1';}catch{return opened;}}
  function markSeen(){if(allowed())try{root.localStorage?.setItem(seenKey,'1');}catch{}}
  function show(){
   if(!allowed())return false;if(current?.d.open)return true;
   const {d,body}=dialog(t('title'));current={d,body};d.classList.add('wf-mark-chat-guide');d.dataset.markGuide='true';d.dir=locale()==='ar'?'rtl':'ltr';opened=true;
   const intro=el('section',null,'wf-mark-chat-intro'),avatar=el('span',null,'wf-mark-chat-avatar'),text=el('div');avatar.append(markIcon(d.ownerDocument));text.append(el('strong',t('role')),el('p',t('hello')));intro.append(avatar,text);
   const topics=el('div',null,'wf-mark-chat-topics'),answer=el('article',null,'wf-mark-chat-answer');answer.setAttribute('aria-live','polite');answer.setAttribute('aria-atomic','true');
   const footer=el('footer',null,'wf-mark-chat-guide-footer'),credit=el('small',story()?.credit||t('creator')),done=act(t('done'),()=>{if(!allowed()){d.close();return;}markSeen();d.close();},'wf-mark-chat-done');done.dataset.markGuideDone='true';
   footer.append(credit,done);const caps=available()||{},keys=[...(caps.production?['production']:[]),...(caps.canEdit&&caps.mentions?['mentions']:[]),...(caps.canEdit?['gestures','follow']:[]),...(caps.voice?['voice']:[]),...(caps.canEdit&&caps.location?['location']:[]),'about'];
   function select(key){
    if(!allowed()){d.close();return;}topic=key;
    for(const b of topics.children)b.setAttribute('aria-pressed',String(b.dataset.markGuideTopic===key));
    answer.replaceChildren(el('strong',t(key)),el('p',key==='about'?(story()?.shortStory||t('aboutBody')):t(key+'Body')));
    if(key==='about'){const photo=el('img',null,'wf-mark-chat-creator');photo.src='/developer-portrait.jpg';photo.alt=story()?.name||t('creator');photo.width=46;photo.height=46;photo.loading='lazy';answer.prepend(photo);}
   }
   for(const key of keys){const b=act(t(key),()=>select(key));b.dataset.markGuideTopic=key;topics.append(b);}
   body.replaceChildren(intro,topics,answer,footer);select(keys.includes(topic)?topic:keys[0]);
   d.addEventListener('close',()=>{if(current?.d===d){markSeen();current=null;}},{once:true});return true;
  }
  function maybeOpen({deepLink=false}={}){if(deepLink||!allowed()||opened||seen())return false;return show();}
  function updateLanguage(){if(trigger)updateButton(trigger);if(current?.d.open){const d=current.d;current=null;d.close();show();}}
  function dispose(){alive=false;const d=current?.d;current=null;d?.close();trigger=null;}
  return Object.freeze({button,show,maybeOpen,updateLanguage,dispose});
 }
 root.WFMarkChatGuide=Object.freeze({create,markIcon});
})(typeof window==='object'?window:globalThis);
