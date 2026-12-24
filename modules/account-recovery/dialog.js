/* WOW account recovery. Session-bound receipts and codes live only in memory. */
(function(root){
 'use strict';
 const doc=root.document,langs=['ar','en','tr','fr','ru'];
 const words={
  copy:['نسخ الرمز','Copy code','Kodu kopyala','Copier le code','Копировать код'],
  paste:['لصق الرمز','Paste code','Kodu yapıştır','Coller le code','Вставить код'],
  copied:['تم النسخ','Copied','Kopyalandı','Copié','Скопировано'],
  invalidPaste:['انسخ الأرقام الستة فقط، ثم الصقها هنا.','Copy just the six digits, then paste here.','Yalnızca altı rakamı kopyalayıp buraya yapıştır.','Copiez uniquement les six chiffres, puis collez-les ici.','Скопируйте только шесть цифр и вставьте их сюда.'],
  manual:['اضغط مطوّلًا داخل الخانات واختر لصق.','Touch and hold the boxes to paste.','Kutulara basılı tutup yapıştır.','Appuyez longuement pour coller.','Удерживайте поле для вставки.'],
  select:['حدّد الرمز ثم اختر نسخ.','Select the code, then copy.','Kodu seç ve kopyala.','Sélectionnez le code et copiez-le.','Выделите и скопируйте код.'],
  brand:['إدارة واو','WOW Management','WOW Yönetim','WOW Gestion','WOW Управление'],
  headline:['احمِ حسابك','Protect your account','Hesabını koru','Protégez votre compte','Защитите аккаунт'],
  explain:['أضف بريدك لنرسل لك رمزًا إذا نسيت كلمة المرور.','Add an email to get a code if you forget your password.','Şifreni unutursan kod almak için e-postanı ekle.','Ajoutez un e-mail pour recevoir un code en cas d’oubli.','Добавьте почту для восстановления пароля.'],
  forgot:['استعادة كلمة المرور','Reset password','Parolayı sıfırla','Réinitialiser le mot de passe','Сброс пароля'],
  hint:['استخدم اسم الدخول وبريد الاسترداد المؤكّد لشركتك.','Use your company username and verified recovery email.','Şirket kullanıcı adını ve doğrulanmış e-postanı gir.','Utilisez votre identifiant et l’e-mail vérifié de votre entreprise.','Укажите логин компании и подтверждённую почту.'],
  email:['بريد الاسترداد','Recovery email','Kurtarma e-postası','E-mail de récupération','Почта для восстановления'],
  username:['اسم الدخول','Username','Kullanıcı adı','Identifiant','Имя пользователя'],
  customer:['لديّ حساب زبون','I’m a customer','Müşteriyim','Compte client','Я покупатель'],
  current:['كلمة المرور الحالية لتأكيد هويتك','Confirm with your current password','Mevcut parolanla doğrula','Confirmez avec le mot de passe actuel','Подтвердите текущим паролем'],
  password:['كلمة مرور جديدة','New password','Yeni parola','Nouveau mot de passe','Новый пароль'],
  repeat:['تأكيد كلمة المرور','Confirm password','Parolayı doğrula','Confirmer le mot de passe','Повторите пароль'],
  rules:['اختر كلمة مرور من 12 إلى 128 حرفًا.','Use 12 to 128 characters.','12–128 karakter kullan.','Utilisez 12 à 128 caractères.','От 12 до 128 символов.'],
  save:['حفظ كلمة المرور','Save password','Parolayı kaydet','Enregistrer','Сохранить пароль'],
  code:['أدخل الرمز','Enter the code','Kodu gir','Saisissez le code','Введите код'],
  sent:['أرسلنا إلى بريدك رمزًا من 6 أرقام.','We sent a six-digit code to your email.','E-postana altı haneli bir kod gönderdik.','Un code à six chiffres a été envoyé.','На почту отправлен шестизначный код.'],
  private:['إذا تطابقت البيانات، سيصلك رمز من 6 أرقام.','If the details match, you’ll get a six-digit code.','Bilgiler eşleşirse altı haneli kod gelir.','Si les données correspondent, vous recevrez un code à six chiffres.','Если данные совпадут, придёт шестизначный код.'],
  timer:['صالح لمدة 10 دقائق','Valid for 10 minutes','10 dakika geçerli','Valable 10 minutes','Действует 10 минут'],
  send:['إرسال رمز التأكيد','Send code','Kodu gönder','Envoyer le code','Отправить код'],
  confirm:['تأكيد الرمز','Confirm code','Kodu doğrula','Vérifier','Подтвердить'],
  resend:['إعادة الإرسال','Resend','Yeniden gönder','Renvoyer','Ещё раз'],
  edit:['تعديل البريد','Edit email','E-postayı düzelt','Modifier l’e-mail','Изменить почту'],
  back:['رجوع','Back','Geri','Retour','Назад'],
  exit:['تسجيل الخروج','Sign out','Çıkış','Déconnexion','Выйти'],
  ok:['تم تأكيد بريدك','Email verified','E-posta doğrulandı','E-mail vérifié','Почта подтверждена'],
  done:['تم حفظ كلمة المرور','Password saved','Parola kaydedildi','Mot de passe enregistré','Пароль сохранён'],
  go:['متابعة','Continue','Devam','Continuer','Далее'],
  login:['العودة للدخول','Back to sign in','Girişe dön','Se connecter','Ко входу'],
  bad:['الرمز غير صحيح أو انتهت صلاحيته. استخدم أحدث رسالة.','Invalid or expired code. Use the latest email.','Kod geçersiz veya süresi doldu. Son e-postayı kullan.','Code incorrect ou expiré. Vérifiez le dernier e-mail.','Неверный или просроченный код. Проверьте последнее письмо.'],
  mismatch:['تحقّق من تطابق كلمتَي المرور وطولهما.','Check password length and that both entries match.','Parola uzunluğunu ve eşleşmesini kontrol et.','Vérifiez la longueur et la correspondance.','Проверьте длину и совпадение паролей.'],
  limited:['طلبات كثيرة. انتظر قليلًا قبل المحاولة مجددًا.','Too many requests. Try again later.','Çok fazla istek. Daha sonra dene.','Trop de demandes. Réessayez plus tard.','Слишком много запросов. Повторите позже.'],
  failed:['تعذّر إكمال الخطوة. تحقّق من الاتصال وحاول مجددًا.','Couldn’t complete this step. Check your connection and try again.','İşlem tamamlanamadı. Bağlantını kontrol edip tekrar dene.','Échec. Vérifiez la connexion et réessayez.','Не удалось завершить. Проверьте подключение.'],
  unavailable:['خدمة البريد غير متاحة الآن. تواصل مع الإدارة.','Email recovery is unavailable. Contact your administrator.','Kurtarma hizmeti kapalı. Yöneticiyle görüş.','Service indisponible. Contactez votre administrateur.','Сервис недоступен. Обратитесь к администратору.'],
  check:['راجع البريد واسم الدخول.','Check your email and username.','E-posta ve kullanıcı adını kontrol et.','Vérifiez l’e-mail et l’identifiant.','Проверьте почту и логин.'],
  retry:['إعادة المحاولة','Retry','Tekrar dene','Réessayer','Повторить'],
  trouble:['لم يصلك الرمز؟ تحقّق من البريد غير المرغوب ومن رابط شركتك.','No code? Check spam and your company link.','Kod gelmedi mi? Spam ve şirket bağlantını kontrol et.','Vérifiez les indésirables et le lien de votre entreprise.','Проверьте спам и ссылку компании.'],
  reauth:['أعد إدخال كلمة المرور الحالية.','Enter your current password again.','Mevcut parolanı tekrar gir.','Saisissez à nouveau votre mot de passe.','Введите текущий пароль ещё раз.'],
  uncertain:['لم يتأكد الحفظ. جرّب الدخول بكلمة المرور الجديدة أو تواصل مع الإدارة.','Save not confirmed. Try signing in with the new password or contact support.','Kayıt doğrulanamadı. Yeni parolayı dene ya da desteğe başvur.','Enregistrement incertain. Essayez de vous connecter ou contactez le support.','Смена не подтверждена. Попробуйте войти или обратитесь в поддержку.']
 };
 const make=(tag,name,value)=>{const n=doc.createElement(tag);if(name)n.className=name;if(value)n.textContent=value;return n;};
 const normalizePin=value=>value.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/[\s\-\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'');
 // Mirror normalizeCustomerEmail before requesting a message. The server validates it again.
 function validEmail(value){
  const email=value.toLowerCase();
  if(email.length>254||!(/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(email)&&!email.includes('..')&&!email.endsWith('.invalid')))return false;
  const [local,domain]=email.split('@');
  return local.length<=64&&!local.startsWith('.')&&!local.endsWith('.')&&domain.split('.').every(label=>label.length<=63&&!label.startsWith('-')&&!label.endsWith('-'));
 }
 function pastedPin(value){
  if(typeof value!=='string'||value.length>64)return '';
  const code=normalizePin(value);
  return /^\d{6}$/.test(code)?code:'';
 }
 const icons={email:'M3 6h18v12H3z M3 6l9 7 9-7',username:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',check:'m4 12 5 5L20 6',send:'M22 2 9 15M22 2l-7 20-6-7-7-6Z'};
 function icon(key){
  const span=make('span','wfr-symbol');span.setAttribute('aria-hidden','true');
  span.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';return span;
 }
 let active,scope='',serial=0,checked=false,retry;
 function clear(){clearTimeout(retry);checked=false;scope='';serial++;active?.destroy();}
 function open({client,lang,reset=false,username='',customer,reauthenticate=false,signOut,checkAgain,failed=false}){
  if(active)return;
  const locale=langs.includes(lang)?lang:'ar',t=key=>words[key][langs.indexOf(locale)];
  let stage=failed?'retry':'email',email='',requestId='',ticket='',until=0,busy=false,timer,finished=false;
  const dialog=make('dialog','wow-recovery'),oldFocus=doc.activeElement;
  dialog.id='wowRecovery';dialog.dataset.wfNativeKeyboard='';dialog.lang=locale;dialog.dir=locale==='ar'?'rtl':'ltr';
  dialog.setAttribute('aria-labelledby','wowRecoveryTitle');dialog.setAttribute('closedby','none');
  const view=make('div','wfr-view'),head=make('div','wfr-head'),brand=make('div','wfr-brand',t('brand'));
  const logo=make('img');logo.src='/management/icon-192.png';logo.width=72;logo.height=72;logo.alt='';
  const title=make('h2'),sub=make('p'),who=make('bdi','wfr-who'),form=make('form'),error=make('div','wfr-error');
  title.id='wowRecoveryTitle';sub.id='wowRecoveryHint';dialog.setAttribute('aria-describedby',sub.id);
  head.append(icon('email'),icon('lock'),logo,brand);form.noValidate=true;error.setAttribute('role','alert');
  view.append(head,title,sub,who,form);dialog.append(view);const host=reset&&doc.getElementById('wfAccountLock');(host||doc.body).append(dialog);
  const live=()=>active?.dialog===dialog;
  function destroy(){
   if(!live())return;
   active=null;clearInterval(timer);ticket=requestId=email='';form.reset();dialog.close();dialog.remove();
   if(oldFocus?.isConnected&&!oldFocus.closest?.('[hidden],[inert]'))oldFocus.focus({preventScroll:true});
  }
  active={dialog,destroy,reset};
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(reset&&!busy)destroy();});
  dialog.addEventListener('close',()=>{if(live()&&!reset&&!finished)dialog.showModal();else destroy();});
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  const button=(key,click,kind='')=>{
   const b=make('button',kind,t(key));b.type=click?'button':'submit';
   if(click)b.addEventListener('click',()=>{if(!busy)click();});return b;
  };
  function field(key,type,auto,value=''){
   const label=make('label','wfr-field'),input=make('input'),wrap=make('span');
   input.type=type;input.name=key;input.dir=type==='email'?'ltr':'auto';input.value=value;
   input.autocomplete=auto;input.autocapitalize='none';input.required=true;input.spellcheck=false;
   input.maxLength=type==='email'?254:type==='password'?128:64;
   wrap.append(icon(type==='password'?'lock':key),input);label.append(t(key),wrap);form.append(label);return input;
  }
  let revision=0,pending;
  // Only a rejected code marks the field. Keep the existing input, focus and live alert.
  function markRejectedCode(rejected){
   const otp=form.elements.otp;
   if(!otp||doc.documentElement.dataset.markApp!=='accounting')return;
   if(rejected){
    error.id='wowRecoveryCodeError';
    otp.setAttribute('aria-invalid','true');otp.setAttribute('aria-describedby',error.id);
   }else if(otp.hasAttribute('aria-invalid')){
    otp.removeAttribute('aria-invalid');otp.removeAttribute('aria-describedby');
   }
  }
  function pin(){
   const row=make('div','wfr-pin'),input=make('input');row.dir='ltr';
   input.type='text';input.dir='ltr';input.inputMode='numeric';input.autocomplete='one-time-code';
   input.name='otp';input.autocapitalize='none';input.enterKeyHint='done';input.setAttribute('aria-label',t('code')+' (6)');
   const boxes=Array.from({length:6},()=>{const box=make('span');box.setAttribute('aria-hidden','true');row.append(box);return box;});
   function draw(){
    boxes.forEach((b,i)=>{b.textContent=input.value[i]||'';b.classList.toggle('current',i===Math.min(5,input.selectionStart??0));});
    if(form.querySelector('.wfr-primary'))form.querySelector('.wfr-primary').disabled=input.value.length!==6;
   }
   let draft='';
   input.addEventListener('input',event=>{
    revision++;
    const raw=input.value,value=raw.length<=64?normalizePin(raw):'';
    if(raw.length>64||!/^\d{0,6}$/.test(value)||(event.inputType==='insertFromPaste'&&value.length!==6)){
     input.value=draft;error.textContent=t('invalidPaste');
    }else{
     const pos=normalizePin(raw.slice(0,input.selectionStart)).length;
     draft=value;input.value=value;input.setSelectionRange(pos,pos);error.textContent='';
    }
    markRejectedCode(false);
    draw();
   });
   input.addEventListener('paste',e=>{
    if(!e.clipboardData)return;
    e.preventDefault();
    applyPaste(input,e.clipboardData.getData('text/plain')||e.clipboardData.getData('text'));
   });
   input.addEventListener('click',e=>{const r=row.getBoundingClientRect(),p=Math.max(0,Math.min(input.value.length,Math.floor((e.clientX-r.left)*6/r.width)));if(e.detail&&p<input.value.length)input.setSelectionRange(p,p+1);draw();});
   for(const ev of ['select','keyup','focus'])input.addEventListener(ev,draw);
   row.append(input);form.append(row);return input;
  }
  function applyPaste(input,text){
   revision++;input.focus();
   const code=pastedPin(text);
   if(!code){error.textContent=t('invalidPaste');return;}
   input.value=code;input.dispatchEvent(new Event('input'));
  }
  async function work(task){
   if(busy||!live())return;busy=true;revision++;error.textContent='';form.setAttribute('aria-busy','true');
   if(stage==='code')markRejectedCode(false);
   const controls=Array.from(form.elements).filter(n=>!n.disabled);for(const n of controls)n.disabled=true;
   try{await task();}catch(e){
    if(!live())return;
    const uncertain=!e?.code||['NETWORK','INVALID_RESPONSE','TIMEOUT'].includes(e.code);
    if(!reset&&stage==='code'&&uncertain&&checkAgain){destroy();checkAgain();return;}
    const code=stage==='new'&&uncertain?'PASSWORD_RESET_UNCONFIRMED':e?.code;
    if(code==='RECOVERY_CHANGED'&&!reset){destroy();checkAgain();return;}
    if(code==='REAUTH_REQUIRED'){reauthenticate=true;stage='email';render();}
    if(stage==='new'){pending=null;ticket=requestId='';stage='email';render();}
    const key=({REAUTH_REQUIRED:'reauth',INVALID_CODE:'bad',INVALID_EMAIL:'check',INVALID_USERNAME:'check',RATE_LIMITED:'limited',
     INVALID_PASSWORD:'mismatch',PASSWORD_RESET_UNCONFIRMED:'uncertain',RECOVERY_UNAVAILABLE:'unavailable',UNKNOWN_ACTION:'unavailable',RECOVERY_MAIL_FAILED:'unavailable'})[code];
    if(stage==='code'&&code==='INVALID_CODE')markRejectedCode(true);
    error.textContent=t(key||'failed');error.scrollIntoView({block:'nearest'});
   }finally{
    busy=false;for(const n of controls)n.disabled=false;form.removeAttribute('aria-busy');
    if(live()&&stage==='code'&&error.textContent){form.elements.otp?.focus();form.elements.otp?.select();}
   }
  }
  async function send(currentPassword){
   if(reset&&pending&&pending.username===username&&pending.email===email.toLowerCase()&&pending.until>Date.now()){
    requestId=pending.requestId;until=pending.until;stage='code';render();return;
   }
   const data={email,locale};
   const result=reset?await client.recoveryStart({...data,username}):await client.recoverySend({...data,currentPassword});
   if(!live())return;
   if(!result?.accepted||!result.requestId)throw Error();
   requestId=result.requestId;until=Date.now()+60000;
   if(reset)pending={username,email:email.toLowerCase(),requestId,until};
   stage='code';render();
  }
  function render(){
   clearInterval(timer);form.replaceChildren();error.textContent='';dialog.dataset.step=stage;view.scrollTop=0;
   who.textContent=stage==='code'?email:reset?'':username;who.dir=stage==='code'?'ltr':'auto';
   let submit,secondary,action,focus,validate;
   const footer=make('div','wfr-actions'),more=make('div','wfr-more');
   if(stage==='email'){
    title.textContent=t(reset?'forgot':'headline');sub.textContent=t(reset?'hint':'explain');
    const user=reset?field('username','text','username',username):null,mail=field('email','email','email',email);
    const pass=!reset&&reauthenticate?field('current','password','current-password'):null;
    focus=user&&!username?user:mail;
    validate=()=>{
     email=mail.value.trim();if(user)username=user.value.trim();
     if(!mail.checkValidity()||!validEmail(email)||user&&!username){error.textContent=t('check');(!username&&user?user:mail).focus();return;}
     if(pass&&!pass.value){error.textContent=t('reauth');pass.focus();return;}
     return true;
    };
    action=()=>{
     const password=pass?.value;if(pass)pass.value='';return send(password);
    };
    submit='send';
    if(reset&&customer)more.append(button('customer',()=>{destroy();customer();}));
   }else if(stage==='code'){
    title.textContent=t('code');sub.textContent=t(reset?'private':'sent');
    const input=pin();focus=input;submit='confirm';
    const tools=make('div','wfr-clipboard');
    const current=id=>id===revision&&live()&&input.isConnected&&!busy;
    const paste=button('paste',async()=>{
     const id=++revision;
     try{
      const value=await root.navigator.clipboard.readText();
      if(current(id))applyPaste(input,value);
     }catch{if(current(id)){input.focus();error.textContent=t('manual');}}
    });
    const copy=button('copy',async()=>{
     if(input.value.length!==6)return;
     copy.textContent=t('copy');
     const id=++revision;
     try{
      await root.navigator.clipboard.writeText(input.value);
      if(current(id)){copy.textContent=t('copied');error.textContent='';}
     }catch{if(current(id)){input.focus();input.select();error.textContent=t('select');}}
    });
    copy.setAttribute('aria-live','polite');
    copy.disabled=true;input.addEventListener('input',()=>{copy.disabled=input.value.length!==6;copy.textContent=t('copy');});
    tools.append(paste,copy);form.append(tools);
    form.append(make('small','wfr-timer',t('timer')));
    const edit=()=>{stage='email';render();};
    const resend=button('resend',()=>reauthenticate&&!reset?edit():work(()=>send()));
    const tick=()=>{const left=Math.max(0,Math.ceil((until-Date.now())/1000));resend.disabled=left>0||busy;resend.textContent=t('resend')+(left?' ('+left+')':'');if(!left&&!busy)clearInterval(timer);};
    tick();timer=setInterval(tick,1000);more.append(button('edit',edit),resend);
    if(reset)more.append(make('small','wfr-help',t('trouble')));
    action=async()=>{
     if(input.value.length!==6){error.textContent=t('bad');return;}
     const data={code:input.value,requestId};
     const result=reset?await client.recoveryCode(data):await client.recoveryConfirm(data);
     if(!live())return;
     if(reset){if(!result?.ticket)throw Error();pending=null;ticket=result.ticket;stage='new';}
     else{if(!result?.verified)throw Error();finished=true;stage='done';}
     render();
    };
   }else if(stage==='new'){
    title.textContent=t('password');sub.textContent=t('rules');submit='save';
    const a=field('password','password','new-password'),b=field('repeat','password','new-password');focus=a;
    action=async()=>{
     if(a.value!==b.value||Array.from(a.value).length<12||Array.from(a.value).length>128){error.textContent=t('mismatch');return;}
     const result=await client.recoveryFinish({requestId,ticket,newPassword:a.value});
     if(!live())return;if(result?.changed!==true)throw Error();
     ticket='';finished=true;stage='done';render();
    };
   }else if(stage==='retry'){
    title.textContent=t('headline');sub.textContent=t('failed');submit='retry';action=()=>{destroy();checkAgain();};
   }else{
    title.textContent=t(reset?'done':'ok');sub.textContent='';submit=reset?'login':'go';action=destroy;
   }
   if(!finished)secondary=button(reset?'back':'exit',()=>reset?destroy():work(signOut),'wfr-secondary');
   const primary=button(submit,null,'wfr-primary');primary.prepend(icon(submit==='send'?'send':'check'));primary.disabled=stage==='code';
   footer.append(primary);if(secondary)footer.append(secondary);
   form.append(error,footer,more);form.onsubmit=e=>{e.preventDefault();if(!busy&&(!validate||validate()))work(action);};
   if(!dialog.open)dialog.showModal();
   if(focus&&stage!=='email')focus.focus({preventScroll:true});
   else if(stage==='done')primary.focus({preventScroll:true});
   root.WFNavigationMotion?.reveal?.(form,0);
  }
  render();
 }
 function account({client,lang,signOut}){
  const state=client?.getSnapshot?.(),a=state?.currentAccount;
  if(!client?.recoveryStatus||!state?.authenticated||!a?.id||a.role==='customer'||!client.isRemote?.()){clear();return;}
  const id=[state.workspaceId,a.id,state.authGeneration,a.sessionVersion].join('/');
  if(scope!==id){clear();scope=id;}
  if(checked)return;checked=true;
  const run=++serial;
  const current=()=>run===serial&&doc.documentElement.dataset.wfAccountState==='ready'&&client.getSnapshot().currentAccount?.id===a.id;
  const opts={client,lang,username:a.username,signOut,checkAgain(){checked=false;account({client,lang,signOut});}};
  client.recoveryStatus().then(result=>{
   if(current()&&result.configured===true&&result.required===true)open({...opts,reauthenticate:!!result.reauthenticate});
  }).catch(e=>{
   if(!current()||['UNKNOWN_ACTION','ACCESS_DENIED','SESSION_REVOKED','AUTH_REQUIRED'].includes(e?.code))return;
   if(root.navigator.onLine===false){retry=setTimeout(()=>{if(current())opts.checkAgain();},30000);return;}
   open({...opts,failed:true});
  });
 }
 root.WFRecovery=Object.freeze({account,clear,forgot:options=>open({...options,reset:true})});
})(window);
