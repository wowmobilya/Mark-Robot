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
   form.onsubmit=async event=>{
    event.preventDefault();if(busy||!form.reportValidity())return;
    inputName=inputs[0].value.trim();inputUser=inputs[1].value.trim();
    function invalid(index,copy){
      inputs[index].setAttribute('aria-invalid','true');inputs[index].focus();message.textContent=copy;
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
 function mountPairing({container,client,account,lang,issueNow=false}){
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
