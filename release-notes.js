/* Release copy is explicitly registered per version and surface. */
(function(root){
  'use strict';
  const languages=['en','ar','tr','fr','ru'];
  const releases={
    '267':{
      main:{intro:['I’m Mark. Let me show you what changed in chat, calls and invoices.','أنا مارك. خلّيني أفرجيك شو تغيّر بالدردشة والمكالمات والفواتير.','Ben Mark. Sohbetlerde, aramalarda ve faturalarda nelerin değiştiğini göstereyim.','Moi, c’est Mark. Je vais vous montrer les nouveautés des discussions, des appels et des factures.','Я Марк. Расскажу, что изменилось в чатах, звонках и отправке счетов.'],entries:[
        ['Conversations on every screen','محادثات تناسب كل شاشة','Her ekranda sohbet','Des discussions sur tous les écrans','Чаты для любого экрана'],
        ['Open a conversation at its unread messages. On larger screens, your inbox stays next to the conversation.','افتح المحادثة عند الرسائل غير المقروءة. على الشاشات الكبيرة، تبقى قائمة المحادثات بجانب الرسائل.','Sohbeti okunmamış mesajlardan açın. Geniş ekranlarda sohbet listesi mesajların yanında kalır.','La discussion s’ouvre à hauteur des messages non lus. Sur grand écran, la liste reste à côté des messages.','Чат открывается на непрочитанных сообщениях. На большом экране список бесед остаётся рядом с перепиской.'],
        ['Private offline storage','تشفير الدردشة على الجهاز','Şifreli çevrimdışı depolama','Stockage hors ligne chiffré','Шифрование данных на устройстве'],
        ['The app encrypts cached private messages and pending sends on this device.','يشفّر البرنامج على هذا الجهاز نسخ الرسائل الخاصة المحفوظة والرسائل التي تنتظر الإرسال.','Uygulama bu cihazda saklanan özel mesajları ve gönderilmeyi bekleyen iletileri şifreler.','L’application chiffre sur cet appareil les messages privés en cache et les envois en attente.','Приложение шифрует на этом устройстве сохранённые личные сообщения и очередь отправки.'],
        ['Call reconnection','استعادة اتصال المكالمات','Aramalarda yeniden bağlantı','Reconnexion des appels','Восстановление звонков'],
        ['Calls try to reconnect after a network change. Some networks require a configured relay.','تحاول المكالمة إعادة الاتصال عند تغيّر الشبكة. تحتاج بعض الشبكات إلى إعداد خادم ترحيل للمكالمات.','Ağ değiştiğinde arama yeniden bağlanmayı dener. Bazı ağlar yapılandırılmış bir aktarma sunucusu gerektirir.','L’appel tente de se reconnecter après un changement de réseau. Certains réseaux nécessitent un relais configuré.','После смены сети звонок пытается восстановить связь. Для некоторых сетей нужен настроенный сервер ретрансляции.'],
        ['Send invoices with Mark','إرسال الفواتير مع مارك','Mark ile fatura gönderme','Envoyer des factures avec Mark','Отправка счетов с Марком'],
        ['Send with Mark can deliver invoices by email or WhatsApp when the company has configured the provider for that channel.','يمكن لخيار «إرسال مع مارك» إرسال الفواتير بالبريد الإلكتروني أو واتساب عند إعداد خدمة الإرسال للقناة المختارة.','Mark ile Gönder, şirket ilgili kanalın sağlayıcısını yapılandırdığında faturaları e-postayla veya WhatsApp üzerinden iletebilir.','Envoyer avec Mark permet de transmettre les factures par e-mail ou WhatsApp si l’entreprise a configuré le service correspondant.','Функция «Отправить с Марком» передаёт счета по электронной почте или через WhatsApp, если компания настроила сервис для выбранного канала.']
      ]},
      admin:{intro:['I’m Mark. Let me show you how to set a new password for a company account.','أنا مارك. خلّيني أفرجيك كيف فيك تعيّن كلمة مرور جديدة لحساب بالشركة.','Ben Mark. Bir şirket hesabına nasıl yeni parola verebileceğinizi göstereyim.','Moi, c’est Mark. Voici comment attribuer un nouveau mot de passe à un compte de société.','Я Марк. Расскажу, как задать новый пароль учётной записи компании.'],entries:[
        ['Set a company account password','تعيين كلمة مرور لحساب شركة','Şirket hesabına yeni parola','Nouveau mot de passe d’un compte','Новый пароль учётной записи'],
        ['Founders can choose an eligible account and assign a new password from the company page. Existing passwords stay private.','يستطيع مؤسس المنصة اختيار حساب مؤهل من صفحة الشركة وتعيين كلمة مرور جديدة له. تبقى كلمات المرور الحالية خاصة.','Platform kurucusu şirket sayfasından uygun bir hesap seçip yeni parola belirleyebilir. Mevcut parolalar gizli kalır.','Le fondateur peut choisir un compte admissible sur la page de la société et lui attribuer un nouveau mot de passe. Les mots de passe actuels restent confidentiels.','Основатель платформы может выбрать подходящую учётную запись на странице компании и задать новый пароль. Действующие пароли остаются закрытыми.'],
        ['Confirm the account and session changes','تأكيد الحساب وإنهاء جلساته','Hesap ve oturum onayı','Confirmation du compte et des sessions','Подтверждение аккаунта и завершение сеансов'],
        ['Review the selected account before confirming. The reset revokes its online sessions. Offline access ends at reconnection or when its offline grant expires.','راجع الحساب المحدد قبل التأكيد. يُلغي التغيير جلسات الدخول المتصلة. ويتوقف الوصول دون اتصال عند عودة الشبكة أو انتهاء الإذن المحفوظ.','Onaylamadan önce seçili hesabı kontrol edin. Sıfırlama çevrimiçi oturumları kapatır. Çevrimdışı erişim yeniden bağlanıldığında veya izin süresi dolduğunda sona erer.','Vérifiez le compte choisi avant de confirmer. La réinitialisation ferme ses sessions en ligne. L’accès hors ligne prend fin à la reconnexion ou à l’expiration de son autorisation.','Перед подтверждением проверьте выбранную учётную запись. Сброс завершает сеансы онлайн. Автономный доступ прекращается при подключении или по окончании срока разрешения.'],
        ['See the result of each reset','معرفة نتيجة تغيير كلمة المرور','Sıfırlama sonucunu görün','Résultat de chaque réinitialisation','Результат смены пароля'],
        ['The dashboard shows success after server confirmation. An uncertain result prompts you to check the account before trying again.','تعرض اللوحة نجاح العملية بعد تأكيد الخادم. إذا تعذر تأكيد النتيجة، تطلب منك التحقق من الحساب قبل المحاولة مجددًا.','Panel, sunucu onayından sonra başarıyı gösterir. Sonuç belirsizse tekrar denemeden önce hesabı kontrol etmenizi ister.','Le tableau de bord indique le succès après confirmation du serveur. En cas de résultat incertain, il invite à vérifier le compte avant de réessayer.','Панель сообщает об успехе после подтверждения сервера. Если результат неизвестен, она предложит проверить аккаунт перед повторной попыткой.']
      ]}
    }
  };
  const titles=['What’s new','ما الجديد','Yenilikler','Nouveautés','Что нового'];
  const versions=['Version','الإصدار','Sürüm','Version','Версия'];
  const dismissals=['Got it','تم','Anladım','Compris','Понятно'];
  function notesFor(release,surface,language){
    if(!Object.hasOwn(releases,release)||!['main','admin'].includes(surface))return null;
    const entry=releases[release][surface];if(!entry)return null;
    const {intro,entries}=entry,locale=String(language||'').toLowerCase().split('-')[0];
    const index=Math.max(0,languages.indexOf(locale)),items=[];
    for(let n=0;n<entries.length;n+=2)items.push({title:entries[n][index],body:entries[n+1][index]});
    return {language:languages[index],title:titles[index],version:versions[index]+' '+release,done:dismissals[index],intro:intro[index],items};
  }
  const seenKey=(surface,release)=>'wf_release_notes_seen_v1.'+surface+'.'+release;
  if(typeof module==='object'&&module.exports){module.exports={notesFor,seenKey};return;}
  const doc=root.document,script=doc.currentScript;
  const {surface,release}=script?.dataset||{};
  if(!notesFor(release,surface,'en')||typeof root.HTMLDialogElement!=='function')return;
  const main=surface==='main',key=seenKey(surface,release);
  const markPortrait=new URL('assets/mark-robot-logo.svg',script.src).href;
  const text=()=>notesFor(release,surface,doc.documentElement.lang);
  const el=(name,cls)=>{const node=doc.createElement(name);if(cls)node.className=cls;return node;};
  function visible(node){
    if(!node||!node.getClientRects().length||node.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    for(let parent=node;parent;parent=parent.parentElement){
      const style=getComputedStyle(parent);
      if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)return false;
    }
    const box=node.getBoundingClientRect();
    return box.bottom>0&&box.top<innerHeight&&box.right>0&&box.left<innerWidth;
  }
  const dirtyForms=new Set();
  let locallySeen=false,timer=0,dialog=null,launcher=null,priorFocus=null,autoOpened=false,paused=false,lastInput=Date.now();
  function seen(){
    if(locallySeen)return true;
    for(const store of ['localStorage','sessionStorage'])try{if(root[store].getItem(key)==='1')return true;}catch{}
    return false;
  }
  function acknowledge(){
    locallySeen=true;
    for(const store of ['localStorage','sessionStorage'])try{root[store].setItem(key,'1');break;}catch{}
  }
  function authenticated(){
    if(!main)return !!doc.querySelector('#content .platform-account-bar')&&!!doc.querySelector('#platform-page-home');
    const access=root.WFAccountAccess,snapshot=access?.service?.getSnapshot?.();
    if(!snapshot||doc.documentElement.dataset.wfAccountState!=='ready')return false;
    const route=doc.querySelector('.page.active')?.id.replace(/^page-/,'');
    if(route&&access.canRoute?.(route)===false)return false;
    return snapshot.configured===false&&!access.isRemote?.()||!!snapshot.currentAccount&&snapshot.authenticated!==false;
  }
  function home(){
    return main?doc.querySelector('.page.active')?.id==='page-'+(root.WFAccountAccess?.initialRoute?.('dashboard')||'dashboard'):
      (!location.hash||location.hash==='#home')&&visible(doc.getElementById('platform-page-home'));
  }
  function blocked(){
    if(doc.visibilityState!=='visible'||doc.readyState!=='complete'||!authenticated()||!home())return true;
    if(doc.activeElement?.matches('input,textarea,select,[contenteditable="true"]'))return true;
    if(main){
      const safety=root.WFAppUpdates?.getSafety?.();
      if(!safety||!safety.visible||!safety.idle||safety.dirty||safety.editing||safety.dialog||safety.busy||safety.speech||safety.camera||safety.downloading)return true;
    }else{
      for(const form of dirtyForms){if(form.isConnected)return true;dirtyForms.delete(form);}
      if(root.speechSynthesis?.speaking||root.speechSynthesis?.pending)return true;
      if([...doc.querySelectorAll('audio,video')].some(media=>media.srcObject?.active||(!media.paused&&!media.ended)))return true;
    }
    const blockers=main?'.wf-calling-active':'dialog[open],[aria-modal="true"],[aria-busy="true"],[data-phase="busy"],.wf-calling-active';
    return [...doc.querySelectorAll(blockers)].some(visible);
  }
  function attach(){
    const sidebar=main&&authenticated()&&root.WFAccountAccess.canRoute?.('settings')===false;
    const host=doc.querySelector(main?(sidebar?'#sidebar':'#stab-about .wf-about-identity'):'.platform-app-actions');
    if(!host)return;
    if(!launcher){
      launcher=el('button','wf-release-notes-link');launcher.type='button';launcher.setAttribute('aria-haspopup','dialog');
      launcher.addEventListener('click',()=>open(false));
    }
    if(launcher.parentElement!==host)host.insertBefore(launcher,sidebar?host.querySelector(':scope > #wfDevCredit'):null);
    const label=text().title;if(launcher.textContent!==label)launcher.textContent=label;
    launcher.hidden=!authenticated();
  }
  function paint(){
    if(!dialog)return;
    const copy=text();dialog.lang=copy.language;dialog.dir=copy.language==='ar'?'rtl':'ltr';
    dialog.querySelector('h2').textContent=copy.title;
    dialog.querySelector('.wf-release-intro').textContent=copy.intro;
    dialog.querySelector('.wf-release-version').textContent=(main?'WOW':'WOW Admin')+' · '+copy.version;
    const list=dialog.querySelector('ul');list.replaceChildren();
    for(const item of copy.items){
      const row=el('li'),title=el('h3'),body=el('p');title.textContent=item.title;body.textContent=item.body;row.append(title,body);list.append(row);
    }
    dialog.querySelector('button').textContent=copy.done;
  }
  function close(count){
    if(!dialog)return;
    if(count)acknowledge();
    const closing=dialog;dialog=null;closing.close();closing.remove();
    if(priorFocus?.isConnected&&visible(priorFocus))priorFocus.focus({preventScroll:true});
    priorFocus=null;autoOpened=false;schedule();
  }
  function open(automatic){
    if(dialog||!authenticated()||automatic&&(seen()||blocked()))return;
    priorFocus=doc.activeElement;autoOpened=automatic;
    dialog=el('dialog','wf-release-notes');dialog.setAttribute('aria-labelledby','wf-release-title');
    const header=el('header'),version=el('span','wf-release-version'),title=el('h2'),list=el('ul'),footer=el('footer'),done=el('button','wf-release-done');
    title.id='wf-release-title';title.tabIndex=-1;list.tabIndex=0;list.setAttribute('role','list');done.type='button';done.addEventListener('click',()=>close(true));
    const author=el('div','wf-release-author'),portrait=el('img','wf-release-portrait'),intro=el('p','wf-release-intro');
    portrait.src=markPortrait;portrait.alt='';portrait.width=80;portrait.height=80;
    author.append(portrait,intro);header.append(version,title,author);footer.append(done);dialog.append(header,list,footer);
    // Keep the underlying mobile drawer open when dismissing its child dialog.
    dialog.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
    });
    dialog.addEventListener('cancel',event=>{event.preventDefault();close(true);});
    doc.body.append(dialog);paint();dialog.showModal();title.focus({preventScroll:true});
  }
  function schedule(){
    clearTimeout(timer);timer=0;
    if(paused||doc.visibilityState==='hidden')return;
    attach();
    if(dialog){if(!authenticated())close(false);return;}
    if(seen()||!authenticated())return;
    timer=root.setTimeout(()=>{
      if(paused)return;
      if(!seen()&&!blocked()&&Date.now()-lastInput>=3000)open(true);
      else schedule();
    },home()?Math.max(1200,3050-(Date.now()-lastInput)):4000);
  }
  function interaction(){lastInput=Date.now();}
  for(const event of ['pointerdown','keydown','wheel'])doc.addEventListener(event,interaction,{passive:true,capture:true});
  if(!main){
    doc.addEventListener('input',event=>{const form=event.target.closest?.('#content form');if(form)dirtyForms.add(form);},true);
    doc.addEventListener('reset',event=>{queueMicrotask(()=>{if(!event.defaultPrevented)dirtyForms.delete(event.target);});},true);
  }
  root.addEventListener('storage',event=>{if(event.key===key&&seen()&&dialog&&autoOpened)close(false);});
  root.addEventListener('pagehide',()=>{paused=true;clearTimeout(timer);close(false);});
  root.addEventListener('pageshow',()=>{paused=false;schedule();});
  for(const event of ['load','hashchange','wf-account-access-change','focus'])root.addEventListener(event,schedule);
  doc.addEventListener('visibilitychange',schedule);
  new MutationObserver(changes=>{
    if(changes.some(record=>record.attributeName==='lang')){attach();paint();}
    if(changes.some(record=>record.attributeName==='data-wf-account-state'))schedule();
  }).observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
  // The main application switches routes with classes. The admin rebuilds its
  // signed-in section after authentication and navigation.
  const homeNode=doc.getElementById('page-dashboard'),adminContent=doc.getElementById('content');
  if(main&&homeNode)new MutationObserver(schedule).observe(homeNode,{attributes:true,attributeFilter:['class']});
  if(!main&&adminContent)new MutationObserver(schedule).observe(adminContent,{childList:true});
  schedule();
})(typeof window==='object'?window:globalThis);
