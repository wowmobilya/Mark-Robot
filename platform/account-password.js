/* Founder-only password assignment. Existing passwords are never read or stored here. */
(function(root){
  'use strict';
  const copy={
    en:{title:'Set account password',explain:'Existing passwords cannot be displayed. You can assign a new password to a company account.',choose:'Select an account',loading:'Loading company accounts…',empty:'No eligible accounts on this page.',previous:'Previous accounts',next:'Next accounts',password:'New password (12–128 characters)',repeat:'Confirm new password',show:'Show',hide:'Hide',copy:'Copy new password',copied:'New password copied.',copyFailed:'Could not copy. Use Show and copy the new password manually.',confirm:'I confirm changing the password for the account shown above and revoking its server sessions.',save:'Set password',cancel:'Cancel',busy:'Updating the password…',invalid:'Use 12–128 characters.',mismatch:'The new passwords do not match.',failed:'Could not load the accounts. Close this window and try again.',uncertain:'The server could not confirm whether the password changed. An administrator must verify the outcome before another attempt.',revoked:'The account’s existing sessions have been revoked.',rejected:'The server rejected this password. Choose a different password.',denied:'This account cannot be changed here. Check the account and your authorization.',success:'Password updated',target:'Selected account',status:'Status'},
    ar:{title:'تعيين كلمة مرور للحساب',explain:'لا يمكن عرض كلمات المرور الحالية. يمكنك تعيين كلمة جديدة لحساب داخل الشركة.',choose:'اختر حسابًا',loading:'جارٍ تحميل حسابات الشركة…',empty:'لا توجد حسابات مؤهلة في هذه الصفحة.',previous:'الحسابات السابقة',next:'الحسابات التالية',password:'كلمة المرور الجديدة (12–128 حرفًا)',repeat:'تأكيد كلمة المرور الجديدة',show:'إظهار',hide:'إخفاء',copy:'نسخ كلمة المرور الجديدة',copied:'نُسخت كلمة المرور الجديدة.',copyFailed:'تعذّر النسخ. استخدم «إظهار» وانسخ كلمة المرور الجديدة يدويًا.',confirm:'أؤكد تغيير كلمة مرور الحساب الموضّح أعلاه وإلغاء جلساته على الخادم.',save:'تعيين كلمة المرور',cancel:'إلغاء',busy:'جارٍ تحديث كلمة المرور…',invalid:'استخدم من 12 إلى 128 حرفًا.',mismatch:'كلمتا المرور الجديدتان غير متطابقتين.',failed:'تعذّر تحميل الحسابات. أغلق النافذة وحاول مجددًا.',uncertain:'لم يؤكد الخادم إن كانت كلمة المرور قد تغيّرت. يلزم أن يتحقق المسؤول من نتيجة العملية قبل محاولة أخرى.',revoked:'أُلغيت جلسات الدخول السابقة للحساب.',rejected:'رفض الخادم كلمة المرور هذه. اختر كلمة مختلفة.',denied:'لا يمكن تعديل هذا الحساب من هنا. تحقق من الحساب وصلاحياتك.',success:'تم تحديث كلمة المرور',target:'الحساب المحدد',status:'الحالة'},
    tr:{title:'Hesap parolası belirle',explain:'Mevcut parolalar görüntülenemez. Bir şirket hesabı için yeni parola belirleyebilirsiniz.',choose:'Hesap seçin',loading:'Şirket hesapları yükleniyor…',empty:'Bu sayfada uygun hesap yok.',previous:'Önceki hesaplar',next:'Sonraki hesaplar',password:'Yeni parola (12–128 karakter)',repeat:'Yeni parolayı doğrula',show:'Göster',hide:'Gizle',copy:'Yeni parolayı kopyala',copied:'Yeni parola kopyalandı.',copyFailed:'Kopyalanamadı. Göster seçeneğini kullanıp yeni parolayı elle kopyalayın.',confirm:'Yukarıdaki hesabın parolasını değiştirmeyi ve sunucu oturumlarını iptal etmeyi onaylıyorum.',save:'Parolayı belirle',cancel:'İptal',busy:'Parola güncelleniyor…',invalid:'12–128 karakter kullanın.',mismatch:'Yeni parolalar eşleşmiyor.',failed:'Hesaplar yüklenemedi. Pencereyi kapatıp tekrar deneyin.',uncertain:'Sunucu parolanın değişip değişmediğini doğrulayamadı. Yeniden denemeden önce yönetici işlemin sonucunu doğrulamalıdır.',revoked:'Hesabın önceki oturumları iptal edildi.',rejected:'Sunucu bu parolayı reddetti. Farklı bir parola seçin.',denied:'Bu hesap buradan değiştirilemez. Hesabı ve yetkinizi kontrol edin.',success:'Parola güncellendi',target:'Seçilen hesap',status:'Durum'},
    fr:{title:'Définir le mot de passe du compte',explain:'Les mots de passe existants ne peuvent pas être affichés. Vous pouvez définir un nouveau mot de passe pour un compte de la société.',choose:'Sélectionner un compte',loading:'Chargement des comptes…',empty:'Aucun compte admissible sur cette page.',previous:'Comptes précédents',next:'Comptes suivants',password:'Nouveau mot de passe (12–128 caractères)',repeat:'Confirmer le nouveau mot de passe',show:'Afficher',hide:'Masquer',copy:'Copier le nouveau mot de passe',copied:'Nouveau mot de passe copié.',copyFailed:'Copie impossible. Affichez le nouveau mot de passe et copiez-le manuellement.',confirm:'Je confirme le changement du mot de passe du compte affiché ci-dessus et la révocation de ses sessions serveur.',save:'Définir le mot de passe',cancel:'Annuler',busy:'Mise à jour du mot de passe…',invalid:'Utilisez entre 12 et 128 caractères.',mismatch:'Les nouveaux mots de passe ne correspondent pas.',failed:'Impossible de charger les comptes. Fermez cette fenêtre et réessayez.',uncertain:'Le serveur ne peut pas confirmer si le mot de passe a changé. Un administrateur doit vérifier le résultat avant une nouvelle tentative.',revoked:'Les anciennes sessions du compte ont été révoquées.',rejected:'Le serveur a refusé ce mot de passe. Choisissez-en un autre.',denied:'Ce compte ne peut pas être modifié ici. Vérifiez le compte et vos droits.',success:'Mot de passe mis à jour',target:'Compte sélectionné',status:'État'},
    ru:{title:'Задать пароль аккаунта',explain:'Существующие пароли нельзя просмотреть. Вы можете задать новый пароль аккаунту компании.',choose:'Выберите аккаунт',loading:'Загрузка аккаунтов компании…',empty:'На этой странице нет подходящих аккаунтов.',previous:'Предыдущие аккаунты',next:'Следующие аккаунты',password:'Новый пароль (12–128 символов)',repeat:'Подтвердите новый пароль',show:'Показать',hide:'Скрыть',copy:'Скопировать новый пароль',copied:'Новый пароль скопирован.',copyFailed:'Не удалось скопировать. Покажите новый пароль и скопируйте его вручную.',confirm:'Подтверждаю смену пароля указанного аккаунта и отзыв его серверных сеансов.',save:'Задать пароль',cancel:'Отмена',busy:'Обновление пароля…',invalid:'Используйте от 12 до 128 символов.',mismatch:'Новые пароли не совпадают.',failed:'Не удалось загрузить аккаунты. Закройте окно и повторите попытку.',uncertain:'Сервер не подтвердил, изменился ли пароль. Перед новой попыткой администратор должен проверить результат.',revoked:'Предыдущие сеансы аккаунта отозваны.',rejected:'Сервер отклонил этот пароль. Выберите другой пароль.',denied:'Этот аккаунт нельзя изменить здесь. Проверьте аккаунт и свои права.',success:'Пароль обновлён',target:'Выбранный аккаунт',status:'Статус'}
  };
  const accessCopy={
    ar:{offline:'يطبّق الجهاز غير المتصل إلغاء الدخول عند اتصاله مجددًا أو انتهاء تصريح العمل دون اتصال.',pending:'يوجد تغيير كلمة مرور بانتظار التحقق لهذا الحساب. يلزم أن يراجع المسؤول نتيجته قبل طلب تغيير آخر.'},
    en:{offline:'An offline device applies revocation when it reconnects or its offline access expires.',pending:'This account has a password change awaiting verification. An administrator must check its outcome before another change.'},
    tr:{offline:'Çevrimdışı cihaz, yeniden bağlandığında veya çevrimdışı erişimi sona erdiğinde iptali uygular.',pending:'Bu hesap için doğrulama bekleyen bir parola değişikliği var. Yeni bir değişiklikten önce yönetici sonucu kontrol etmelidir.'},
    fr:{offline:'Un appareil hors ligne applique la révocation à sa reconnexion ou à l’expiration de son accès hors ligne.',pending:'Un changement de mot de passe attend une vérification pour ce compte. Un administrateur doit en vérifier le résultat avant un nouveau changement.'},
    ru:{offline:'На устройстве без сети отзыв применяется при подключении или истечении срока автономного доступа.',pending:'Смена пароля этого аккаунта ожидает проверки. Перед новой сменой администратор должен проверить результат.'}
  };
  const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!=null)node.textContent=text;return node;};
  const words=language=>copy[language]||copy.en;
  let active=null,sequence=0;
  function open({company,actorId,language='en',request,trigger,onSuccess}={}){
    if(!uuid(company?.id)||typeof request!=='function')throw Error('INVALID_PASSWORD_EDITOR');
    active?.close();
    const w=words(language),access=accessCopy[language]||accessCopy.en,id='platform-account-password-'+(++sequence);
    const dialog=el('dialog','platform-account-password-dialog'),form=el('form'),heading=el('h2','',w.title);
    const companyName=el('bdi','platform-account-password-company',company.name||''),intro=el('p','platform-account-password-intro',w.explain);
    const selectLabel=el('label','platform-account-password-label',w.choose),select=el('select');
    const identity=el('section','platform-account-password-identity'),notice=el('p','platform-account-password-notice');
    const paging=el('nav','platform-account-password-pages'),previous=el('button','platform-account-password-previous',w.previous),next=el('button','platform-account-password-next',w.next),pageInfo=el('span');
    const footer=el('footer','platform-account-password-footer'),cancel=el('button','platform-account-password-cancel',w.cancel),save=el('button','platform-account-password-submit',w.save);
    const retry=el('button','platform-account-password-retry',({ar:'إعادة المحاولة',tr:'Tekrar dene',fr:'Réessayer',ru:'Повторить'})[language]||'Retry');
    retry.type='button';retry.hidden=true;
    heading.tabIndex=-1;heading.autofocus=true;
    for(const [control,icon] of [[heading,'key'],[retry,'refresh'],[save,'save']])root.WFAdminEmoji?.mark(control,icon);
    let alive=true,busy=false,loading=false,serial=0,secretRevision=0,offset=0,total=0,rows=new Map();
    const fields=[],reveals=[];
    heading.id=id;dialog.setAttribute('aria-labelledby',id);dialog.lang=language;dialog.dir=language==='ar'?'rtl':'ltr';
    intro.id=id+'-help';dialog.setAttribute('aria-describedby',intro.id);form.noValidate=true;
    notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');notice.setAttribute('aria-atomic','true');
    select.id=id+'-account';selectLabel.htmlFor=select.id;selectLabel.append(select);select.required=true;
    for(const button of [previous,next,cancel])button.type='button';save.type='submit';
    paging.append(previous,pageInfo,next);form.append(heading,companyName,intro,selectLabel,paging,identity);
    for(const [index,label] of [w.password,w.repeat].entries()){
      const wrap=el('label','platform-account-password-label',label),line=el('span','platform-account-password-entry'),input=el('input'),toggle=el('button','platform-account-password-reveal',w.show);
      input.type='password';input.id=id+'-secret-'+index;input.autocomplete='new-password';input.autocapitalize='off';input.spellcheck=false;input.dir='auto';input.required=true;input.maxLength=256;
      wrap.htmlFor=input.id;toggle.type='button';toggle.setAttribute('aria-controls',input.id);toggle.setAttribute('aria-pressed','false');toggle.setAttribute('aria-label',w.show+' · '+label);
      toggle.onclick=()=>{if(busy||loading)return;const visible=input.type==='password';input.type=visible?'text':'password';toggle.textContent=visible?w.hide:w.show;toggle.setAttribute('aria-pressed',String(visible));toggle.setAttribute('aria-label',(visible?w.hide:w.show)+' · '+label);};
      line.append(input,toggle);wrap.append(line);form.append(wrap);fields.push(input);reveals.push(toggle);
    }
    const copyButton=el('button','platform-account-password-copy',w.copy);copyButton.type='button';
    const confirmLabel=el('label','platform-account-password-confirm'),confirmed=el('input');confirmed.type='checkbox';confirmLabel.append(confirmed,el('span','',w.confirm));
    root.WFAdminEmoji?.mark(copyButton,'copy');
    const body=el('div','platform-account-password-body');
    body.append(...Array.from(form.children).slice(2),retry);
    footer.append(cancel,save);body.append(copyButton,confirmLabel,el('p','platform-account-password-intro',access.offline),notice);form.append(body,footer);dialog.append(form);document.body.append(dialog);
    const current=()=>alive&&dialog.isConnected;
    const eligible=account=>uuid(account?.id)&&account.id!==actorId&&account.role!=='customer'&&['active','suspended'].includes(account.status)&&!account.deletedAt&&(!account.expiresAt||(Number.isFinite(Date.parse(account.expiresAt))&&Date.parse(account.expiresAt)>Date.now()));
    const target=()=>{const account=rows.get(select.value);return eligible(account)?account:null;};
    const valid=()=>!!target()&&Array.from(fields[0].value).length>=12&&Array.from(fields[0].value).length<=128&&fields[0].value===fields[1].value&&confirmed.checked;
    function controls(){
      const locked=busy||loading;select.disabled=locked;
      for(const input of fields)input.disabled=locked||!target();
      for(const button of reveals)button.disabled=locked||!target();
      confirmed.disabled=locked||!target();copyButton.disabled=locked||!fields[0].value;
      previous.disabled=locked||offset===0;next.disabled=locked||offset+40>=total;save.disabled=locked||!valid();cancel.disabled=busy;
      dialog.setAttribute('aria-busy',String(locked));
    }
    function wipe(){
      secretRevision++;
      for(const [index,input] of fields.entries()){
        input.value='';input.type='password';reveals[index].textContent=w.show;reveals[index].setAttribute('aria-pressed','false');reveals[index].setAttribute('aria-label',w.show+' · '+(index?w.repeat:w.password));
      }
      confirmed.checked=false;
    }
    function cleanup(){
      if(!alive)return;alive=false;serial++;wipe();rows.clear();
      root.removeEventListener('hashchange',close);root.removeEventListener('pagehide',close);
      dialog.remove();if(active?.close===close)active=null;
      if(trigger?.isConnected&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
    }
    function close(){if(!alive)return;if(dialog.open)dialog.close();cleanup();}
    dialog.addEventListener('close',cleanup);dialog.addEventListener('cancel',event=>{event.preventDefault();if(!busy)close();});cancel.onclick=()=>{if(!busy)close();};
    root.addEventListener('hashchange',close);root.addEventListener('pagehide',close);
    function changeTarget(){
      wipe();notice.textContent='';identity.replaceChildren();const account=target();
      if(account){identity.append(el('small','',w.target),el('bdi','',account.name||account.username||''),el('bdi','',String(account.username||'')+' · '+String(account.role||'')),el('span','',w.status+': '+account.status));}
      identity.hidden=!account;controls();
    }
    select.onchange=changeTarget;
    for(const field of fields)field.addEventListener('input',()=>{secretRevision++;notice.textContent=fields[1].value&&fields[0].value!==fields[1].value?w.mismatch:'';controls();});
    confirmed.onchange=controls;
    copyButton.onclick=async()=>{
      if(copyButton.disabled||!current())return;
      const revision=secretRevision,accountId=select.value;
      const sameInput=()=>current()&&!busy&&revision===secretRevision&&select.value===accountId;
      try{if(!root.navigator.clipboard?.writeText)throw Error();await root.navigator.clipboard.writeText(fields[0].value);if(sameInput())notice.textContent=w.copied;}
      catch{if(sameInput())notice.textContent=w.copyFailed;}
    };
    async function load(pageOffset){
      if(busy)return;const ticket=++serial;loading=true;offset=pageOffset;wipe();rows.clear();identity.hidden=true;
      retry.hidden=true;paging.hidden=true;pageInfo.textContent='';
      select.replaceChildren(el('option','',w.choose));select.firstChild.value='';notice.textContent=w.loading;controls();
      try{
        const data=await request('company.inspect',{workspaceId:company.id,section:'accounts',offset});
        if(!current()||ticket!==serial)return;
        if(data?.readOnly!==true||data.workspace?.id!==company.id||data.section!=='accounts'||data.offset!==offset||!Number.isSafeInteger(data.total)||data.total<0||!Array.isArray(data.items)||data.items.length>40)throw Error('INVALID_ACCOUNT_LIST');
        total=data.total;paging.hidden=total<=40;
        for(const account of data.items){
          if(!uuid(account?.id)||rows.has(account.id))throw Error('INVALID_ACCOUNT_LIST');rows.set(account.id,account);
          const option=el('option','',[account.name,account.username,account.role,account.status].filter(Boolean).join(' · '));option.value=account.id;option.disabled=!eligible(account);select.append(option);
        }
        pageInfo.textContent=total?(offset+1)+'–'+Math.min(offset+data.items.length,total)+' / '+total:'0';
        notice.textContent=data.items.some(eligible)?'':w.empty;
      }catch{if(current()&&ticket===serial){rows.clear();total=0;select.length=1;paging.hidden=true;retry.hidden=false;notice.textContent=w.failed;}}
      finally{if(current()&&ticket===serial){loading=false;controls();}}
    }
    retry.onclick=()=>load(offset);
    previous.onclick=()=>load(Math.max(0,offset-40));next.onclick=()=>load(offset+40);
    form.onsubmit=async event=>{
      event.preventDefault();if(busy||loading||!current())return;
      const account=target();if(!account||!confirmed.checked)return;
      if(Array.from(fields[0].value).length<12||Array.from(fields[0].value).length>128){notice.textContent=w.invalid;fields[0].focus();return;}
      if(fields[0].value!==fields[1].value){notice.textContent=w.mismatch;fields[1].focus();return;}
      busy=true;notice.textContent=w.busy;controls();
      try{
        const pending=request('company.setAccountPassword',{workspaceId:company.id,accountId:account.id,newPassword:fields[0].value,confirmed:true});
        wipe();const result=await pending;if(!current())return;
        if(result?.changed!==true||result.sessionsRevoked!==true||result.workspaceId!==company.id||result.accountId!==account.id)throw Object.assign(Error(),{publicCode:'PASSWORD_RESET_UNCONFIRMED'});
        const outcome={accountId:account.id,username:account.username||account.name||'',message:w.success};close();onSuccess?.(outcome);
      }catch(error){
        if(!current())return;
        const code=error?.publicCode||error?.code;
        notice.textContent=(code==='PASSWORD_RESET_PENDING'?access.pending:code==='INVALID_PASSWORD'?w.rejected:['ACCESS_DENIED','ACCOUNT_NOT_FOUND','AUTH_REQUIRED','INVALID_TARGET'].includes(code)?w.denied:w.uncertain)+(error?.sessionsRevoked===true?' '+w.revoked:'');
      }finally{wipe();busy=false;if(current())controls();}
    };
    active={close};dialog.showModal();heading.focus({preventScroll:true});body.scrollTop=0;
    root.WFNavigationMotion?.reveal(dialog);load(0);return active;
  }
  root.WFPlatformAccountPassword=Object.freeze({open,close:()=>active?.close(),isOpen:()=>!!active,label:language=>words(language).title});
})(window);
