(function(root){
 'use strict';
 const words={
  en:['Join a company','Company QR or invitation link','Scan QR','Company link','Open company','Name','Username','Password','Send join request','Waiting for approval','Approved','Rejected','Show this QR to your company administrator.','Join requests','Company invitation','Refresh','Approve','Reject','Confirm','Cancel','No pending requests.','Previous','Next','Scan a request QR','Review request','Request link','Check the company link or QR.','Could not complete the request. Check your connection and try again.','Username already in use.','Sign in','Company name','Copy link','Copied','Choose a password of at least 12 characters.'],
  ar:['الانضمام إلى شركة','رمز الشركة أو رابط الدعوة','مسح الرمز','رابط الشركة','فتح الشركة','الاسم','اسم المستخدم','كلمة المرور','إرسال طلب الانضمام','بانتظار الموافقة','تمت الموافقة','مرفوض','اعرض هذا الرمز على مسؤول شركتك.','طلبات الانضمام','دعوة الشركة','تحديث','موافقة','رفض','تأكيد','إلغاء','لا توجد طلبات معلّقة.','السابق','التالي','مسح رمز طلب','مراجعة الطلب','رابط الطلب','تحقق من رابط الشركة أو رمز QR.','تعذّر إتمام الطلب. تحقق من الاتصال ثم أعد المحاولة.','اسم المستخدم مستخدم بالفعل.','تسجيل الدخول','اسم الشركة','نسخ الرابط','تم النسخ','اختر كلمة مرور من ١٢ حرفًا على الأقل.'],
  tr:['Şirkete katıl','Şirket QR kodu veya davet bağlantısı','QR tara','Şirket bağlantısı','Şirketi aç','Ad','Kullanıcı adı','Parola','Katılma talebi gönder','Onay bekleniyor','Onaylandı','Reddedildi','Bu QR kodunu şirket yöneticinize gösterin.','Katılma talepleri','Şirket daveti','Yenile','Onayla','Reddet','Onayla','Vazgeç','Bekleyen talep yok.','Önceki','Sonraki','Talep QR kodunu tara','Talebi incele','Talep bağlantısı','Şirket bağlantısını veya QR kodunu kontrol edin.','İşlem tamamlanamadı. Bağlantıyı kontrol edip tekrar deneyin.','Kullanıcı adı kullanımda.','Giriş yap','Şirket adı','Bağlantıyı kopyala','Kopyalandı','En az 12 karakterli bir parola seçin.'],
  fr:['Rejoindre une société','Code QR de société ou lien d’invitation','Scanner le QR','Lien de la société','Ouvrir la société','Nom','Identifiant','Mot de passe','Envoyer la demande','En attente de validation','Approuvée','Refusée','Présentez ce code QR à votre administrateur.','Demandes d’adhésion','Invitation de la société','Actualiser','Approuver','Refuser','Confirmer','Annuler','Aucune demande en attente.','Précédent','Suivant','Scanner une demande','Examiner la demande','Lien de demande','Vérifiez le lien ou le code QR de la société.','Échec de la demande. Vérifiez la connexion et réessayez.','Identifiant déjà utilisé.','Connexion','Société','Copier le lien','Copié','Choisissez un mot de passe d’au moins 12 caractères.'],
  ru:['Присоединиться к компании','QR-код или ссылка компании','Сканировать QR','Ссылка компании','Открыть компанию','Имя','Имя пользователя','Пароль','Отправить заявку','Ожидает одобрения','Одобрено','Отклонено','Покажите этот QR-код администратору компании.','Заявки на вступление','Приглашение в компанию','Обновить','Одобрить','Отклонить','Подтвердить','Отмена','Нет ожидающих заявок.','Назад','Далее','Сканировать заявку','Рассмотреть заявку','Ссылка на заявку','Проверьте ссылку или QR-код компании.','Запрос не выполнен. Проверьте подключение и повторите попытку.','Имя пользователя уже занято.','Войти','Название компании','Скопировать ссылку','Скопировано','Придумайте пароль длиной не менее 12 символов.']
 };
 const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
 const entry=typeof module==='object'&&module.exports?require('./owner-invite.js'):root.WFOwnerInvite;
 const link=entry.companyLink;
 function readLink(raw,base,type,workspace){
  const result=entry.classify(raw,base);
  return result&&result.type===type&&(!workspace||result.workspace===workspace)?result.url:null;
 }
 function readPairing(raw,base){return readLink(raw,base,'device');}
 if(typeof module==='object'&&module.exports){module.exports={link,readLink,readPairing};return;}
 const doc=root.document;
 const node=(tag,caption)=>{const n=doc.createElement(tag);if(caption)n.textContent=caption;return n;};
 function btn(label,action){const b=node('button',label);b.type='button';b.className='btn';b.onclick=action;return b;}
 async function qr(container,url,caption,lang){
  const w=words[lang]||words.en,box=node('div');box.className='wf-join-qr';
  const label=node('label',caption),input=node('input');input.type='url';input.readOnly=true;input.value=url;input.dir='ltr';input.setAttribute('aria-label',caption);
  label.append(input);box.append(label,btn(w[31],async event=>{try{await navigator.clipboard.writeText(url);event.target.textContent=w[32];}catch{input.select();}}));
  container.append(box);
  try{const z=root.ZXingBrowser||await (root.WFOwnerInvite?.loadQrTools||root.qblLoadFallback)();if(!box.isConnected)return;
   const svg=new z.BrowserQRCodeSvgWriter().write(url,660,660,new Map([[0,'M']]));svg.setAttribute('role','img');svg.setAttribute('aria-label',caption);
   svg.setAttribute('shape-rendering','crispEdges');svg.style.background='white';box.prepend(svg);
  }catch{/* The selectable canonical link remains available. */}
 }
 const hints={
  ar:['أدخل اسمك.','استخدم ٣ إلى ٦٤ حرفًا أو رقمًا. الرموز المسموحة . _ @ -','جارٍ إرسال الطلب…','إظهار كلمة المرور','إخفاء كلمة المرور','أنت غير متصل. أعد المحاولة عند عودة الاتصال.'],
  en:['Enter your name.','Use 3–64 letters, numbers or . _ @ -','Sending request…','Show password','Hide password','Offline. Try again when connected.'],
  tr:['Adınızı girin.','3–64 harf, rakam veya . _ @ - kullanın.','İstek gönderiliyor…','Parolayı göster','Parolayı gizle','Çevrimdışısınız. Bağlanınca tekrar deneyin.'],
  fr:['Indiquez votre nom.','Utilisez 3 à 64 lettres, chiffres ou . _ @ -','Envoi en cours…','Afficher le mot de passe','Masquer le mot de passe','Hors connexion. Réessayez une fois en ligne.'],
  ru:['Введите имя.','От 3 до 64 букв, цифр или знаков . _ @ -','Отправка заявки…','Показать пароль','Скрыть пароль','Нет сети. Повторите после подключения.']
 };
 function mountApplicant({container,client,base,workspace,lang,eyeIcon}){
  const business=!!root.WFWorkspaceUI||['accounting','showroom'].includes(root.WFBusinessApp);
  const reading=entry.mount(container,base,lang,{type:'company',unified:business});
  const {details}=reading,panel=node('div');details.classList.add('wf-company-join','wf-company-join-applicant');
  if(!client||!uuid.test(workspace))return reading;
  const query=new URLSearchParams(root.location.search),isJoin=!!readLink(root.location.href,base,'company',workspace);
  // A malformed join or mixed-purpose URL must not preselect this application form.
  if(query.has('join')&&!isJoin)return reading;
  if(isJoin)details.open=true;
  reading.panel.append(panel);
  let locale=lang,receipt=null,busy=false,error='',inputName='',inputUser='',attempt=null;
  const hint=i=>(hints[locale]||hints.en)[i];
  const standalone=root.WFMarkChatApp===true||business;
  const touchChat=()=>root.WFMarkChatApp===true&&(root.WFTouchKeyboard?.isTouchDevice?.()||
   root.navigator?.maxTouchPoints>0||root.matchMedia?.('(any-pointer: coarse)')?.matches===true);
  let syncPassword;
  function clearPassword(){
   const field=panel.querySelector('input[autocomplete=new-password]');
   if(field){field.value='';field.type='password';syncPassword?.();}
  }
  const txt=i=>(words[locale]||words.en)[i];
  function draw(){
   syncPassword=null;panel.replaceChildren();const chosen=link(base,workspace);
   if(receipt){panel.append(node('strong',txt({pending:9,approved:10,rejected:11}[receipt.state])));
    if(receipt.state==='pending'){panel.append(node('p',txt(12)));qr(panel,link(standalone?new URL('/',base):base,workspace,receipt.id),txt(24),locale);}
    const sign=node('a',txt(29)),u=new URL(chosen);u.searchParams.delete('join');sign.href=u.href;panel.append(sign);return;}
   const form=node('form'),inputs=[];form.className='wf-join-form';const message=node('p',error);message.setAttribute('role','status');
   for(const [index,type,auto,max] of [[5,'text','name',100],[6,'text','username',64],[7,'password','new-password',128]]){
    const line=node('label',txt(index)),input=node('input');input.className='fi';input.type=type;input.autocomplete=auto;input.maxLength=max;input.required=true;
    if(index===7){input.minLength=12;input.setAttribute('aria-label',txt(7));input.setAttribute('enterkeyhint','done');}else input.value=index===5?inputName:inputUser;
    if(index===6){input.dir='ltr';input.spellcheck=false;input.autocapitalize='none';}
    line.append(input);form.append(line);inputs.push(input);
   }
   const note=node('small',txt(33)),send=node('button',txt(8));send.className='btn btn-p';send.type='submit';send.disabled=busy;
   if(standalone){
    const [name,user,password]=inputs;
    for(const [index,input] of inputs.entries()){
     input.enterKeyHint=index===2?'go':'next';input.readOnly=busy;
     input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');message.textContent='';error='';});
     if(index!==2)input.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.isComposing){event.preventDefault();inputs[index+1].focus();}
     });
    }
    name.oninput=()=>{inputName=name.value;};user.oninput=()=>{inputUser=user.value;};
    const wrap=node('span'),reveal=node('button'),meter=node('span');
    wrap.className='wow-join-secret';meter.className='wow-join-count';
    reveal.type='button';reveal.className='wf-login-visibility';
    const sync=()=>{
     const visible=password.type==='text';
     if(reveal.getAttribute('aria-pressed')!==String(visible)){
      reveal.setAttribute('aria-pressed',String(visible));reveal.setAttribute('aria-label',hint(visible?4:3));
      if(eyeIcon)reveal.innerHTML=eyeIcon(visible?'eyeOff':'eye');else reveal.textContent=hint(visible?4:3);
     }
     const size=Array.from(password.value).length;
     meter.textContent=size?(size>=12?'✓':size+' / 12'):'';
     meter.dir='ltr';meter.setAttribute('aria-hidden','true');
    };
    reveal.onclick=()=>{password.type=password.type==='text'?'password':'text';sync();};
    syncPassword=sync;password.addEventListener('input',sync);sync();
    const label=password.parentElement;password.id='wowJoinPassword';label.htmlFor=password.id;
    label.after(wrap);wrap.append(password,reveal);note.append(meter);
    note.id='wowJoinHelp';password.setAttribute('aria-describedby',note.id);
   }
   form.append(note,send,message);panel.append(form);
   // Keep native constraint checks, but announce the first invalid field in place.
   if(root.WFMarkChatApp===true)form.addEventListener('invalid',event=>{
    if(!touchChat())return;
    event.preventDefault();
    if(event.target!==inputs.find(input=>!input.validity.valid))return;
    event.target.setAttribute('aria-invalid','true');message.textContent=event.target.validationMessage;
    event.target.scrollIntoView({block:'nearest'});
   },true);
   form.onsubmit=async event=>{
    event.preventDefault();if(busy||!form.reportValidity())return;
    inputName=inputs[0].value.trim();inputUser=inputs[1].value.trim();
    function invalid(index,copy){
      inputs[index].setAttribute('aria-invalid','true');message.textContent=copy;
      if(touchChat())inputs[index].scrollIntoView({block:'nearest'});else inputs[index].focus();
    }
    if(!inputName)return invalid(0,hint(0));
    if(!/^[\p{L}\p{N}._@-]{3,64}$/u.test(inputUser.normalize('NFC').toLowerCase().normalize('NFC')))return invalid(1,hint(1));
    if(Array.from(inputs[2].value).length<12)return invalid(2,txt(33));
    if(root.navigator?.onLine===false){message.textContent=hint(5);return;}
    busy=true;send.disabled=true;message.textContent='';
    form.setAttribute('aria-busy','true');send.textContent=hint(2);
    inputs.forEach(input=>input.readOnly=true);
    try{
    const key='wf.companyJoin.attempt:'+JSON.stringify([workspace,inputUser]);let saved;
    try{saved=JSON.parse(root.sessionStorage.getItem(key));}catch{}
    if(!saved||!uuid.test(saved.requestId)||!(/^[a-f0-9]{64}$/.test(saved.claimToken))){
     saved=attempt?.key===key?attempt:{requestId:crypto.randomUUID(),claimToken:[...crypto.getRandomValues(new Uint8Array(32))].map(n=>n.toString(16).padStart(2,'0')).join('')};
    }
    attempt={...saved,key};try{root.sessionStorage.setItem(key,JSON.stringify({requestId:saved.requestId,claimToken:saved.claimToken}));}catch{}
    const response=await client.request('auth.companyJoin',{workspaceId:workspace,requestId:saved.requestId,claimToken:saved.claimToken,username:inputUser,name:inputName,password:inputs[2].value},{authenticated:false});
     if(response.id!==saved.requestId||!['pending','approved','rejected'].includes(response.state))throw Error();
     receipt={id:response.id,state:response.state};inputs[2].value='';if(details.isConnected)draw();
    }catch(e){
      error=e?.code==='INVALID_USERNAME'?hint(1):e?.code==='INVALID_PASSWORD'?txt(33):txt(['USERNAME_TAKEN','USERNAME_EXISTS'].includes(e?.code)?28:27);
      message.textContent=error;
    }
    finally{
      busy=false;
      if(form.isConnected){
       form.removeAttribute('aria-busy');inputs.forEach(input=>input.readOnly=false);
       send.disabled=false;send.textContent=txt(8);
      }else if(!receipt&&details.isConnected)draw();
    }
   };
  }
  draw();return {updateLanguage(l){if(l===locale)return;locale=l;reading.updateLanguage(l);draw();},
   clearPassword,
   signedIn(){
    if(!standalone)return;
    clearPassword();
    const form=panel.querySelector('.wf-join-form');
    if(form){
     inputName=inputUser=error='';
     for(const field of form.querySelectorAll('input')){field.value='';field.removeAttribute('aria-invalid');}
     form.querySelector('[role=status]').textContent='';
     root.WFAppUpdates?.markClean(form);
    }
   },
   stop(){reading.stop();if(standalone)clearPassword();},dispose:reading.dispose};
 }
 function mountOwner({container,client,base,lang}){
  const s=client?.getSnapshot(),workspace=s?.workspaceId,actor=s?.currentAccount?.id;
  if(!s?.authenticated||s.mode!=='remote'||s.currentAccount?.role!=='owner'||!uuid.test(workspace))return null;
  const valid=()=>{const cur=client.getSnapshot();return details.isConnected&&cur.authenticated&&cur.mode==='remote'&&cur.workspaceId===workspace&&cur.currentAccount?.id===actor&&cur.currentAccount.role==='owner';};
  const details=node('details'),summary=node('summary'),body=node('div'),rows=node('div'),status=node('p');details.className='wf-owner-invite wf-company-join wf-company-join-owner';
  details.append(summary,body);container.append(details);status.setAttribute('role','status');
  const review=readLink(root.location.href,base,'review',workspace);
  let locale=lang,offset=0,selected=review?new URL(review).searchParams.get('reviewJoin'):null;
  let reading,drawn=false,ticket=0;
  const txt=i=>(words[locale]||words.en)[i];
  async function load(){
   if(!valid())return;const run=++ticket;rows.replaceChildren();status.textContent='';
   try{
    const response=await client.request('companyJoin.list',selected?{id:selected}:{offset});
    if(run!==ticket||!valid())return;
    if(!Array.isArray(response.requests))throw Error();
    const items=selected?response.requests.filter(r=>r.id===selected):response.requests;
    if(!items.length)rows.append(node('p',txt(20)));
    for(const r of items){
     const entry=node('article'),controls=node('div');entry.className='wf-join-request';entry.append(node('strong',r.name),node('span',r.username));
     if(r.createdAt&&Number.isFinite(Date.parse(r.createdAt)))entry.append(node('time',new Date(r.createdAt).toLocaleString(locale)));
     entry.append(node('small',txt({pending:9,approved:10,rejected:11}[r.state])),controls);rows.append(entry);
     if(r.state!=='pending')continue;
     function actions(){
      controls.replaceChildren();
      for(const [decision,i] of [['approved',16],['rejected',17]])controls.append(btn(txt(i),()=>{
       controls.replaceChildren(node('strong',txt(i)+' · '+r.name),btn(txt(19),actions));
       const confirm=btn(txt(18),async()=>{
        if(!valid())return;confirm.disabled=true;
        try{await client.request('companyJoin.decide',{id:r.id,decision});if(valid())await load();}
        catch{status.textContent=txt(27);confirm.disabled=false;}
       });controls.append(confirm);confirm.focus();
      }));
     }
     actions();
    }
    if(selected){rows.append(btn(txt(13),()=>{selected=null;offset=0;load();}));return;}
    if(offset>0)rows.append(btn(txt(21),()=>{offset=Math.max(0,offset-50);load();}));
    if(items.length&&offset+items.length<response.total)rows.append(btn(txt(22),()=>{offset+=items.length;load();}));
   }catch{if(valid()&&run===ticket)status.textContent=txt(27);}
  }
  function open(){
   reading?.dispose();body.replaceChildren();drawn=true;const guide=node('p',({ar:'هذا الرابط والرمز لطلبات العملاء فقط. تُنشئ الموافقة حساب عميل. لإضافة موظف أو ربط جهاز، استخدم أدوات الحسابات.',en:'This link and QR are for customers only. Approval creates a customer account. Use the account tools to add staff or link a device.',tr:'Bağlantı ve QR yalnızca müşteriler içindir. Onay, müşteri hesabı oluşturur. Çalışan eklemek veya cihaz bağlamak için hesap araçlarını kullanın.',fr:'Ce lien et ce QR sont réservés aux clients. L’approbation crée un compte client. Pour ajouter un employé ou associer un appareil, utilisez les outils de compte.',ru:'Ссылка и QR предназначены только для клиентов. При одобрении создаётся аккаунт клиента. Для сотрудников и привязки устройств используйте управление аккаунтами.'})[locale]||'');guide.className='wf-join-guidance';body.append(guide);qr(body,link(base,workspace),txt(14),locale);
   reading=entry.mount(body,base,locale,{type:'review',workspace,isAvailable:valid,onAccept(url){
    selected=new URL(url).searchParams.get('reviewJoin');offset=0;load();
   }});
   body.append(btn(txt(15),load),status,rows);load();
  }
  summary.textContent=txt(13);details.ontoggle=()=>{if(details.open&&!drawn)open();else if(!details.open)reading?.stop();};
  if(selected){details.open=true;open();}
  return {updateLanguage(l){if(l===locale)return;locale=l;summary.textContent=txt(13);if(drawn)open();},dispose(){ticket++;reading?.dispose();details.remove();}};
 }
 const teamWords={
  ar:['إنشاء رمز دخول للموظف','امسح الرمز مرة واحدة على هاتف الموظف خلال دقيقتين.','رمز دخول الموظف','مشاركة','نسخ الرابط','تنزيل الدعوة','انتهت صلاحية الرمز.','أرسل الدعوة للموظف وحده.','الدردشة','المعرض','المحاسبة','الوقت المتبقي'],
  en:['Create employee sign-in QR','Scan once on the employee’s phone within two minutes.','Employee sign-in QR','Share','Copy link','Download invitation','Code expired.','Share only with this employee.','Chat','Showroom','Accounting','Time remaining'],
  tr:['Çalışan giriş kodu oluştur','İki dakika içinde çalışanın telefonuyla bir kez tarayın.','Çalışan giriş QR kodu','Paylaş','Bağlantıyı kopyala','Daveti indir','Kodun süresi doldu.','Yalnızca bu çalışanla paylaşın.','Sohbet','Mağaza','Muhasebe','Kalan süre'],
  fr:['Créer un QR pour l’employé','Scannez une fois avec le téléphone de l’employé sous deux minutes.','QR de connexion de l’employé','Partager','Copier le lien','Télécharger l’invitation','Code expiré.','À partager uniquement avec cet employé.','Discussion','Showroom','Comptabilité','Temps restant'],
  ru:['Создать QR-код для сотрудника','Отсканируйте один раз телефоном сотрудника в течение двух минут.','QR-код для входа сотрудника','Поделиться','Копировать ссылку','Скачать приглашение','Срок кода истёк.','Отправьте только этому сотруднику.','Чат','Салон','Бухгалтерия','Осталось времени']
 };
 // Only the Management employee invitation uses these icons and the local QR treatment.
 const teamArt={
  chat:'M20 11a8 8 0 0 1-8 8H8l-5 2 1.6-5A8.5 8.5 0 1 1 20 11ZM8 10h8m-8 4h5',
  accounting:'M5 3h14v18l-3-2-4 2-4-2-3 2ZM9 8h6m-6 4h3m3 0h.1',
  showroom:'M5 10v10h14V10M3 8l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM10 20v-6h4v6',
  share:'M9 11l6-4m-6 6 6 4M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  copy:'M9 11a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2ZM15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5ZM12 14v3'
 };
 function teamIcon(key){
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),path=doc.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','wf-team-icon');
  path.setAttribute('d',teamArt[key]);svg.append(path);return svg;
 }
 // Keep every encoded cell and the original white margin. Round only exposed corners;
 // shared edges, solid runs, and all cell centres remain intact. Unknown encoders keep their output.
 function styleTeamCode(svg){
  const rects=Array.from(svg.children),size=Number(rects[0]?.getAttribute('width'));
  if(!(size>=4)||!rects.every(r=>r.localName==='rect'&&Number(r.getAttribute('width'))===size&&Number(r.getAttribute('height'))===size))return;
  const cells=rects.map(r=>[Number(r.getAttribute('x')),Number(r.getAttribute('y'))]);
  const grid=new Set(cells.map(([x,y])=>x+','+y)),has=(x,y)=>grid.has(x+','+y);
  const left=Math.min(...cells.map(([x])=>x)),right=Math.max(...cells.map(([x])=>x));
  const top=Math.min(...cells.map(([,y])=>y)),bottom=Math.max(...cells.map(([,y])=>y));
  const path=doc.createElementNS(svg.namespaceURI,'path'),parts=[];
  for(const [x,y] of cells){
   const u=x+size,v=y+size,t=!has(x,y-size),b=!has(x,v),l=!has(x-size,y),r=!has(u,y);
   // Finder targets stay square so pure-barcode readers recover the exact module pitch.
   const finder=(x-left<7*size&&(y-top<7*size||bottom-y<7*size))||(right-x<7*size&&y-top<7*size);
   const radius=finder?0:size*.38;
   const tl=t&&l?radius:0,tr=t&&r?radius:0,bl=b&&l?radius:0,br=b&&r?radius:0;
   parts.push('M'+(x+tl)+' '+y+'H'+(u-tr)+(tr?'Q'+u+' '+y+' '+u+' '+(y+tr):'')+
    'V'+(v-br)+(br?'Q'+u+' '+v+' '+(u-br)+' '+v:'')+'H'+(x+bl)+(bl?'Q'+x+' '+v+' '+x+' '+(v-bl):'')+
    'V'+(y+tl)+(tl?'Q'+x+' '+y+' '+(x+tl)+' '+y:'')+'Z');
  }
  path.setAttribute('fill','#10272b');path.setAttribute('d',parts.join(''));svg.replaceChildren(path);
 }
 function mountTeamCard({container,client,account,lang,issueNow}){
  const t=teamWords[lang]||teamWords.en,w=words[lang]||words.en;
  const box=node('section'),body=node('div'),feedback=node('p'),issue=btn(t[0],generate);
  const appNames={chat:t[8],showroom:t[9],accounting:t[10]};
  const clean=value=>String(value||'').replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g,' ').trim();
  function scope(){
   const state=client.getSnapshot(),actor=state?.currentAccount,employee=state?.accounts?.find(a=>a.id===account.id);
   if(!state?.authenticated||!uuid.test(state.workspaceId)||actor?.role!=='owner'||actor.status!=='active'||
      !actor.id||actor.id===account.id||employee?.status!=='active'||!employee.role||['owner','customer'].includes(employee.role)||
      (employee.expiresAt&&!(Date.parse(employee.expiresAt)>Date.now()))||employee.name!==account.name||
      employee.username!==account.username||employee.role!==account.role||employee.sessionVersion!==account.sessionVersion)return null;
   return JSON.stringify([state.workspaceId,state.authGeneration,state.allowedApps,actor.id,actor.sessionVersion,actor.permissions,employee]);
  }
  const initial=scope();
  if(!initial)return;
  box.className='wf-team-card';box.dir=lang==='ar'?'rtl':'ltr';box.lang=lang;
  feedback.setAttribute('role','status');body.className='wf-team-body';
  issue.className='wf-team-issue';box.append(body,feedback,issue);container.append(box);
  let serial=0,timer,unsubscribe;
  const lifecycle=new AbortController();
  function reset(message=''){
   ++serial;clearTimeout(timer);body.replaceChildren();feedback.textContent=message;issue.hidden=false;issue.disabled=false;
  }
  function dispose(){
   reset();lifecycle.abort();observer.disconnect();unsubscribe?.();box.remove();
  }
  function authorized(){
   if(lifecycle.signal.aborted)return false;
   if(!box.isConnected||scope()!==initial||root.WFAndroidEdition?.management!==true){dispose();return false;}
   return true;
  }
  const observer=new MutationObserver(()=>{if(!box.isConnected)dispose();});
  for(let p=box.parentElement;p;p=p.parentElement)observer.observe(p,{childList:true});
  unsubscribe=client.subscribe?.(authorized);
  root.addEventListener('wf-account-access-change',authorized,{signal:lifecycle.signal});
  root.addEventListener('pagehide',dispose,{signal:lifecycle.signal});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset();},{signal:lifecycle.signal});
  async function generate(event){
   if((event&&!event.isTrusted)||issue.disabled||issue.hidden||doc.hidden||!authorized()||root.WFAccountAccess?.isRevalidating?.())return;
   reset();issue.disabled=true;
   const id=serial,start=Date.now(),mono=performance.now();
   const remaining=()=>120000-Math.max(Date.now()-start,performance.now()-mono);
   function active(){
    if(id!==serial||!authorized())return false;
    if(doc.hidden||remaining()<=0||root.WFAccountAccess?.isRevalidating?.()){reset(t[6]);return false;}
    return true;
   }
   const gesture=e=>e.isTrusted&&active();
   try{
    const value=await client.issueTeamPairing(account.id);
    if(!active())return;
    const {tokenHash,companyName,workspaceId,apps}=value;
    if(!/^[a-f0-9]{64}$/.test(tokenHash)||typeof tokenHash!=='string'||workspaceId!==client.getSnapshot().workspaceId||
       typeof companyName!=='string'||!clean(companyName)||!Array.isArray(apps)||!apps.length||new Set(apps).size!==apps.length||
       !apps.every(a=>typeof a==='string'&&Object.hasOwn(appNames,a)))throw Error();
    const url='https://markrobot.wowfurniture.com.tr/wow/team/#'+tokenHash;
    const company=clean(companyName),name=clean(account.name),handle='@'+clean(account.username);
    const text=['WOW · '+company,name+'  '+handle,apps.map(a=>appNames[a]).join(' · '),t[1],t[7],url].join('\n');
    const heading=node('header'),clock=node('time'),brand=node('strong','WOW'),person=node('div'),tags=node('div');
    brand.dir='ltr';clock.dir='ltr';clock.setAttribute('role','timer');clock.setAttribute('aria-label',t[11]);
    heading.append(brand,node('bdi',company),clock);
    person.className='wf-team-person';person.append(node('bdi',name),node('bdi',handle));person.lastChild.dir='ltr';
    tags.className='wf-team-apps';for(const a of apps){
     const tag=node('span',appNames[a]);tag.prepend(teamIcon(a));tags.append(tag);
    }
    const code=node('div');code.className='wf-team-qr';
    try{
     const z=root.ZXingBrowser||await root.WFOwnerInvite.loadQrTools();
     if(!active())return;
     const svg=new z.BrowserQRCodeSvgWriter().write(url,660,660,new Map([[0,'M']]));
     svg.setAttribute('role','img');svg.setAttribute('aria-label',t[2]);styleTeamCode(svg);
     code.append(svg);
    }catch{code.hidden=true;}
    if(!active())return;
    function tick(){
     if(!active())return;
     const seconds=Math.ceil(remaining()/1000);
     clock.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
     clock.style.setProperty('--remaining',seconds*3+'deg');
     clock.setAttribute('aria-label',t[11]+' · '+clock.textContent);
     timer=setTimeout(tick,Math.min(1000,Math.max(1,remaining())));
    }
    const actions=node('div'),manual=node('div');
    actions.className='wf-team-actions';
    const download=btn(t[5],e=>{
     if(!gesture(e))return;
     const a=node('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
     a.download='WOW.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    });
    const share=btn(t[3],async e=>{
     if(!gesture(e))return;
     try{
      if(root.MarkDeviceFiles?.postMessage){root.MarkDeviceFiles.postMessage(JSON.stringify({action:'text',text}));return;}
     }catch{/* Offer the platform share sheet below. */}
     try{await root.navigator.share({title:'WOW · '+company,text});}
     catch(error){if(error?.name!=='AbortError'&&active()){share.replaceWith(download);download.focus();}}
    });
    const copy=btn(t[4],async e=>{
     if(!gesture(e))return;
     try{await root.navigator.clipboard.writeText(url);if(active())feedback.textContent=w[32];}
     catch{
      if(!active())return;
      const input=node('input');input.value=url;input.dir='ltr';input.readOnly=true;input.setAttribute('aria-label',t[4]);
      manual.replaceChildren(input);input.focus();input.select();
     }
    });
    share.prepend(teamIcon('share'));download.prepend(teamIcon('save'));copy.prepend(teamIcon('copy'));
    actions.append(root.MarkDeviceFiles?.postMessage||root.navigator.share?share:download,copy);
    const privacy=node('small',t[7]);privacy.prepend(teamIcon('lock'));
    body.append(heading,person,tags,code,node('p',code.hidden?t[7]:t[1]),actions,manual,privacy);
    if(code.hidden)body.lastChild.remove();
    issue.hidden=true;tick();
    if(event)actions.firstChild.focus({preventScroll:true});
   }catch{if(active())reset(w[27]);}
  }
  if(issueNow)generate();
 }
 function mountPairing({container,client,account,lang,issueNow=false}){
  if(root.WFAndroidEdition?.management===true&&account.role!=='owner'&&account.role!=='customer'&&client.issueTeamPairing)
   return mountTeamCard({container,client,account,lang,issueNow});
  const labels={
   ar:['إصدار رمز دخول للجهاز','امسح الرمز بكاميرا الجهاز الجديد خلال دقيقتين لتسجيل الدخول باسم','انتهت صلاحية الرمز. أصدر رمزًا جديدًا.'],
   en:['Create device sign-in QR','Scan with the new device camera within two minutes to sign in as','This code expired. Create a new code.'],
   tr:['Cihaz giriş QR kodu oluştur','İki dakika içinde yeni cihazın kamerasıyla tarayarak şu kullanıcı olarak giriş yapın','Kodun süresi doldu. Yeni kod oluşturun.'],
   fr:['Créer un QR de connexion','Scannez sous deux minutes avec le nouvel appareil pour vous connecter en tant que','Ce code a expiré. Créez un nouveau code.'],
   ru:['Создать QR для входа','Отсканируйте камерой нового устройства в течение двух минут для входа как','Срок кода истёк. Создайте новый код.']
  }[lang]||['Create device sign-in QR','Scan within two minutes to sign in as','Code expired.'];
  const box=node('section'),output=node('div'),issue=btn(labels[0],generate);
  box.className='wf-account-device-card';box.append(issue,output);container.append(box);
  let timer;
  async function generate(){
   if(issue.disabled)return;
   const started=Date.now();issue.disabled=true;output.replaceChildren();clearTimeout(timer);
   try{
    const {url}=await client.request('device.issuePairing',{accountId:account.id});
    if(!box.isConnected)return;
    const value=new URL(url);
    if(value.origin!==root.location.origin||!value.hash.startsWith('#wf-device-pair='))throw Error();
    await qr(output,url,labels[1]+' '+account.name,lang);
    timer=setTimeout(()=>{output.replaceChildren(node('p',labels[2]));},Math.max(0,120000-(Date.now()-started)));
   }catch{if(box.isConnected)output.textContent=(words[lang]||words.en)[27];}
   finally{issue.disabled=false;}
  }
  if(issueNow)generate();
 }
 root.WFCompanyJoin={mountApplicant,mountOwner,mountPairing,link,readLink,readPairing};
})(globalThis);
