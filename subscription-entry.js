/* Public intake only. Granting access and activating the owner are separate flows. */
(function(root){
  'use strict';
  const copy={
    ar:{
      access:'اشتراك أو انضمام',title:'الوصول إلى الشركة',scan:'رمز أو رابط',subscribe:'اشتراك شركة',join:'انضمام عميل',
      owner:'لمالك الشركة',intro:'أرسل طلبك إلى إدارة مارك. بعد الموافقة تصلك دعوة لتفعيل حساب المالك.',
      companyName:'اسم الشركة',name:'اسمك الكامل',contact:'البريد الإلكتروني أو الهاتف',
      submit:'إرسال طلب الاشتراك',busy:'جارٍ الإرسال…',received:'وصل طلبك إلى إدارة مارك',
      next:'طلبك قيد المراجعة. بعد الموافقة، افتح رابط دعوة المالك أو امسح رمزها هنا لإكمال التفعيل.',
      activate:'فتح دعوة المالك',invalid:'تحقّق من الأسماء وبيانات التواصل.',badContact:'أدخل بريدًا صالحًا أو رقم هاتف من ٧ إلى ١٥ رقمًا.',
      offline:'أنت غير متصل. حاول عند عودة الإنترنت.',limited:'طلبات كثيرة. انتظر قليلًا ثم حاول مجددًا.',unknown:'تعذّر تأكيد الإرسال. أعد المحاولة بالبيانات نفسها.'
    },
    en:{
      access:'Subscribe or join',title:'Company access',scan:'QR or link',subscribe:'Subscribe',join:'Customer',
      owner:'For company owners',intro:'Apply to Mark Admin. Once approved, you’ll receive an invitation to activate the owner account.',
      companyName:'Company name',name:'Full name',contact:'Email or phone',
      submit:'Request a subscription',busy:'Sending…',received:'Mark Admin received your request',
      next:'Your request is under review. Once approved, open the owner invitation link or scan its QR code here to finish setup.',
      activate:'Open owner invitation',invalid:'Check the names and contact details.',badContact:'Enter a valid email or a phone number with 7–15 digits.',
      offline:'You’re offline. Try again when connected.',limited:'Too many requests. Please try again later.',unknown:'Delivery could not be confirmed. Retry with the same details.'
    },
    tr:{
      access:'Abonelik veya katılım',title:'Şirket erişimi',scan:'QR veya bağlantı',subscribe:'Abonelik',join:'Müşteri',
      owner:'Şirket sahipleri için',intro:'Mark Yönetimi’ne başvurun. Onaydan sonra şirket sahibi hesabını etkinleştirme daveti alacaksınız.',
      companyName:'Şirket adı',name:'Ad ve soyad',contact:'E-posta veya telefon',
      submit:'Abonelik isteği gönder',busy:'Gönderiliyor…',received:'Mark Yönetimi başvurunuzu aldı',
      next:'Başvurunuz inceleniyor. Onaydan sonra kurulumu tamamlamak için davet bağlantısını açın veya QR kodunu burada tarayın.',
      activate:'Sahip davetini aç',invalid:'Adları ve iletişim bilgilerini kontrol edin.',badContact:'Geçerli bir e-posta veya 7–15 haneli telefon numarası girin.',
      offline:'Çevrimdışısınız. Bağlanınca tekrar deneyin.',limited:'Çok fazla istek. Daha sonra tekrar deneyin.',unknown:'Teslimat doğrulanamadı. Aynı bilgilerle tekrar deneyin.'
    },
    fr:{
      access:'Abonnement ou accès',title:'Accès à la société',scan:'QR ou lien',subscribe:'Abonnement',join:'Accès client',
      owner:'Pour le propriétaire',intro:'Envoyez votre demande à Mark Admin. Après validation, vous recevrez une invitation pour activer le compte propriétaire.',
      companyName:'Société',name:'Nom complet',contact:'E-mail ou téléphone',
      submit:'Demander un abonnement',busy:'Envoi…',received:'Mark Admin a reçu votre demande',
      next:'Votre demande est en cours d’examen. Après validation, ouvrez le lien d’invitation du propriétaire ou scannez son QR ici pour terminer.',
      activate:'Ouvrir l’invitation du propriétaire',invalid:'Vérifiez les noms et les coordonnées.',badContact:'Indiquez un e-mail valide ou un numéro de téléphone de 7 à 15 chiffres.',
      offline:'Hors connexion. Réessayez une fois en ligne.',limited:'Trop de demandes. Réessayez plus tard.',unknown:'Envoi non confirmé. Réessayez avec les mêmes informations.'
    },
    ru:{
      access:'Подписка или вход',title:'Доступ к компании',scan:'QR или ссылка',subscribe:'Подписка',join:'Клиент',
      owner:'Для владельца',intro:'Отправьте заявку в Mark Admin. После одобрения вы получите приглашение для активации аккаунта владельца.',
      companyName:'Компания',name:'Ваше имя',contact:'Эл. почта или телефон',
      submit:'Запросить подписку',busy:'Отправка…',received:'Mark Admin получил вашу заявку',
      next:'Заявка на рассмотрении. После одобрения откройте ссылку приглашения владельца или отсканируйте здесь QR-код для завершения настройки.',
      activate:'Открыть приглашение владельца',invalid:'Проверьте имена и контактные данные.',badContact:'Введите верный адрес почты или телефон из 7–15 цифр.',
      offline:'Нет сети. Повторите после подключения.',limited:'Слишком много заявок. Повторите позже.',unknown:'Не удалось подтвердить отправку. Повторите с теми же данными.'
    }
  };
  function node(tag,cls){
    const el=root.document.createElement(tag);
    if(cls)el.className=cls;
    return el;
  }
  function normalizeContact(value){
    if(value.includes('@'))return value;
    return value.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
  }
  function mount({client,app,locale}){
    if(!client?.request||!['mark','accounting','showroom','chat','management'].includes(app))return null;
    const words=()=>copy[locale()]||copy.en;
    const trigger=node('button'),surface=node('section','wf-subscription-entry');
    trigger.type='button';trigger.id='wfSubscriptionTab';surface.id='wfSubscriptionEntry';
    trigger.setAttribute('aria-controls',surface.id);surface.setAttribute('aria-labelledby',trigger.id);
    const header=node('div','wf-subscription-summary'),title=node('strong'),description=node('p');
    const icon=node('span');
    icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v4M2 21h10M7 7h1m3 0h1m-5 4h1m3 0h1m-5 4h2m5-1 4-2 4 2v3c0 2-2 4-4 5-2-1-4-3-4-5z"/></svg>';
    header.append(icon,title,description);header.tabIndex=-1;header.setAttribute('role','status');
    const form=node('form'),send=node('button'),status=node('p'),activate=node('button');
    const fields=[];
    for(const [key,max,auto] of [['companyName',100,'section-subscription organization'],['name',80,'section-subscription name'],['contact',160,'off']]){
      const label=node('label'),caption=node('span'),input=node('input','fi');
      label.append(caption,input);form.append(label);fields.push({key,caption,input});
      input.name=key;input.autocomplete=auto;input.dir=key==='contact'?'ltr':'auto';
      input.required=true;input.maxLength=max;input.enterKeyHint=key==='contact'?'go':'next';
      input.setAttribute('aria-describedby','wfSubscriptionFeedback');
      if(key==='contact'){input.autocapitalize='none';input.spellcheck=false;}
      input.oninput=()=>{input.removeAttribute('aria-invalid');status.textContent='';};
      input.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing&&key!=='contact'){
          e.preventDefault();fields[key==='name'?2:1].input.focus();
        }
      };
    }
    status.id='wfSubscriptionFeedback';status.setAttribute('role','alert');
    send.type='submit';form.noValidate=true;form.append(status,send);
    activate.type='button';activate.hidden=true;
    surface.append(header,form,activate);
    let busy=false,attempt=null,received=false;
    function render(){
      const w=words(),product=root.WFAndroidEdition?root.WFAndroidEdition.name():app==='chat'?'WOW CHAT':app==='mark'?(locale()==='ar'?'مارك روبوت':'Mark Robot'):root.WFBusinessRoutes?.name(app)||app;
      trigger.textContent=w.subscribe;
      title.textContent=received?w.received:w.owner+' · '+product;
      description.textContent=received?w.next:w.intro;
      for(const {key,caption} of fields)caption.textContent=w[key];
      form.hidden=received;activate.hidden=!received;activate.textContent=w.activate;
      send.disabled=busy;send.textContent=busy?w.busy:w.submit;
      form.setAttribute('aria-busy',String(busy));
      for(const {input} of fields)input.readOnly=busy;
    }
    function reset(){
      attempt=null;busy=received=false;status.textContent='';form.reset();
      for(const {input} of fields)input.removeAttribute('aria-invalid');
      render();
    }
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy||received||surface.hidden||!surface.closest('details[open]'))return;
      const w=words(),payload={app};
      for(const {key,input} of fields){
        const value=input.value.trim();
        payload[key]=key==='contact'?normalizeContact(value):value;
        const digits=payload[key].replace(/\D/g,'').length;
        const valid=key==='contact'?/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)||
          (/^\+?[\d ()-]+$/.test(payload[key])&&digits>=7&&digits<=15):
          Array.from(value).length>=2&&!/[\p{Cc}\u202a-\u202e\u2066-\u2069<>]/u.test(value);
        if(!valid){
          status.textContent=key==='contact'?w.badContact:w.invalid;
          input.setAttribute('aria-invalid','true');input.focus();return;
        }
      }
      if(root.navigator.onLine===false){status.textContent=w.offline;return;}
      // A lost response does not imply a failed write. Keep the same key for a manual retry.
      const signature=JSON.stringify(payload);
      if(attempt?.signature!==signature)attempt={signature,requestId:root.crypto.randomUUID()};
      const current=attempt;
      busy=true;status.textContent='';render();
      try{
        const result=await client.request('subscription.apply',{...payload,requestId:current.requestId},{authenticated:false});
        if(attempt!==current)return;
        if(result?.state!=='pending'||result.id!==current.requestId)throw Error();
        received=true;form.reset();
      }catch(error){
        if(attempt!==current)return;
        status.textContent=error?.code==='INVALID_INPUT'?w.invalid:error?.code==='RATE_LIMITED'?w.limited:w.unknown;
      }finally{
        if(attempt===current){
          busy=false;render();
          if(received){
            attempt=null;
            if(surface.getClientRects().length)header.focus();
          }
        }
      }
    };
    return {
      surface,trigger,reset,label:()=>words().access,
      select(active){surface.hidden=!active;trigger.setAttribute('aria-pressed',String(active));},
      translate({scan,apply,caption}){
        const w=words();scan.textContent=w.scan;apply.textContent=w.join;caption.textContent=w.title;
        activate.onclick=()=>{scan.click();scan.focus();};
        render();
      }
    };
  }
  root.WFSubscriptionEntry=Object.freeze({mount});
})(globalThis);
