/* WOW owner-invitation QR: uses the original robot-face vector from assets/mark-robot-logo.svg.
   The setup token is sensitive. It is shared only on an explicit user action. */
(() => {
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  const words={
    ar:['مشاركة صورة QR','مشاركة الدعوة كنص','حفظ صورة QR','نسخ الرابط','دعوة مالك الشركة','شارك هذه الدعوة مع مالك الشركة فقط؛ قد تسمح بإنشاء حساب المالك.','حُفظت الصورة','تم نسخ رابط الدعوة','تعذّرت المشاركة؛ يمكنك حفظ الصورة أو نسخ الرابط.'],
    en:['Share QR image','Share invitation text','Save QR image','Copy invitation link','Company owner invitation','Share this invitation only with the company owner; it can enable owner account setup.','Image saved','Invitation link copied','Sharing unavailable; save the image or copy the link.'],
    tr:['QR görselini paylaş','Davet metnini paylaş','QR görselini kaydet','Davet bağlantısını kopyala','Şirket sahibi daveti','Bu daveti yalnızca şirket sahibiyle paylaşın; sahip hesabı oluşturulabilir.','Görsel kaydedildi','Bağlantı kopyalandı','Paylaşım kullanılamıyor; görseli kaydedin veya bağlantıyı kopyalayın.'],
    fr:['Partager l’image QR','Partager le texte','Enregistrer l’image QR','Copier le lien','Invitation du propriétaire','Partagez cette invitation uniquement avec le propriétaire. Elle permet de créer son compte.','Image enregistrée','Lien copié','Partage indisponible ; enregistrez l’image ou copiez le lien.'],
    ru:['Поделиться QR-изображением','Поделиться текстом','Сохранить QR','Копировать ссылку','Приглашение владельца','Делитесь приглашением только с владельцем: оно позволяет создать аккаунт.','Изображение сохранено','Ссылка скопирована','Не удалось поделиться. Сохраните изображение или скопируйте ссылку.']
  };
  const destinations={
    ar:{heading:'طريقتان لفتح الدعوة',qr:'اختر رابط QR والمشاركة',copy:'نسخ',scan:'امسح الرمز لفتح الدعوة',private:'دعوة خاصة',
      app:['تطبيق أندرويد','رابط دعوة تطبيق أندرويد','لأجهزة أندرويد، مع إمكانية المتابعة في المتصفح.'],
      web:['متصفح الويب','رابط دعوة الويب','يفتح إعداد حساب المالك في متصفح الويب.']},
    en:{heading:'Two ways to open the invitation',qr:'Choose the QR and sharing link',copy:'Copy',scan:'Scan to open the invitation',private:'Private invitation',
      app:['Android app','Android app invitation link','For Android devices, with a browser option.'],
      web:['Web browser','Web invitation link','Opens owner setup in a web browser.']},
    tr:{heading:'Daveti açmanın iki yolu',qr:'QR ve paylaşım bağlantısını seçin',copy:'Kopyala',scan:'Daveti açmak için tarayın',private:'Özel davet',
      app:['Android uygulaması','Android uygulaması davet bağlantısı','Android cihazlar için; gerekirse tarayıcıdan devam edin.'],
      web:['Web tarayıcısı','Web davet bağlantısı','Sahip kurulumunu web tarayıcısında açar.']},
    fr:{heading:'Deux façons d’ouvrir l’invitation',qr:'Choisir le lien du QR et du partage',copy:'Copier',scan:'Scannez pour ouvrir l’invitation',private:'Invitation privée',
      app:['Application Android','Lien d’invitation Android','Pour Android, avec la possibilité de continuer dans le navigateur.'],
      web:['Navigateur web','Lien d’invitation web','Ouvre la configuration du propriétaire dans le navigateur.']},
    ru:{heading:'Два способа открыть приглашение',qr:'Выберите ссылку для QR-кода и отправки',copy:'Копировать',scan:'Сканируйте, чтобы открыть приглашение',private:'Личное приглашение',
      app:['Приложение Android','Ссылка-приглашение для Android','Для Android. При необходимости можно продолжить в браузере.'],
      web:['Веб-браузер','Ссылка-приглашение для браузера','Открывает настройку владельца в веб-браузере.']}
  };
  const labels=()=>words[document.documentElement.lang]||words.ar;
  const E=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;};
  let sequence=0;
  function icon(kind){
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
    path.setAttribute('d',{
      app:'M8 2.5h8A2.5 2.5 0 0 1 18.5 5v14a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 19V5A2.5 2.5 0 0 1 8 2.5Z M10 5h4 M11 18.5h2',
      web:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M3 12h18 M12 3c4 4.5 4 13.5 0 18-4-4.5-4-13.5 0-18Z',
      copy:'M9 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z M16 8V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3'
    }[kind]);svg.append(path);return svg;
  }
  const originalRobot=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 -70 480 480">
    <rect x="60" y="-70" width="480" height="480" rx="84" fill="#eff5f6"/>
    <defs><g id="eye"><path d="M -29 -70 Q 0 -80 29 -70" fill="none" stroke="#171923" stroke-width="7" stroke-linecap="round"/>
    <ellipse rx="34" ry="50" fill="#171923"/><ellipse cx="-10" cy="-18" rx="10" ry="13" fill="#fff"/>
    <circle cx="13" cy="19" r="4" fill="#d7d7dd"/></g></defs>
    <use href="#eye" transform="translate(174 147.84)"/><use href="#eye" transform="translate(426 147.84)"/>
    <path d="M 274 252.72 Q 300 273.72 326 252.72" fill="none" stroke="#171923" stroke-width="9" stroke-linecap="round"/>
  </svg>`;
  function markQr(svg){
    if(!svg?.classList?.contains('platform-setup-qr')||svg.querySelector('[data-wow-robot-qr]'))return svg;
    const box=document.createElementNS(ns,'rect');
    box.setAttribute('x','282');box.setAttribute('y','282');box.setAttribute('width','96');box.setAttribute('height','96');
    box.setAttribute('rx','18');box.setAttribute('fill','#fff');box.setAttribute('data-wow-robot-qr','');
    const icon=document.importNode(new DOMParser().parseFromString(originalRobot,'image/svg+xml').documentElement,true);
    icon.setAttribute('x','288');icon.setAttribute('y','288');icon.setAttribute('width','84');icon.setAttribute('height','84');
    icon.setAttribute('aria-hidden','true');svg.append(box,icon);
    return svg;
  }
  function download(blob,name){
    const address=URL.createObjectURL(blob),anchor=E('a');anchor.href=address;anchor.download=name;
    anchor.style.display='none';document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(address),1200);
  }
  function svgPng(svg,{name,heading,destination,scan,privateLabel}){
    return new Promise((resolve,reject)=>{
      const source=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'});
      const img=new Image(),url=URL.createObjectURL(source);
      img.onload=()=>{
        URL.revokeObjectURL(url);
        const canvas=document.createElement('canvas');canvas.width=960;canvas.height=1160;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#ffffff';ctx.fillRect(0,0,960,1160);
        ctx.fillStyle='#3f7c94';ctx.fillRect(0,0,960,16);
        ctx.textAlign='center';ctx.fillStyle='#213a48';ctx.font='bold 52px system-ui, sans-serif';
        ctx.fillText(name,480,115,820);
        ctx.fillStyle='#5d7180';ctx.font='32px system-ui, sans-serif';ctx.fillText(heading,480,167,820);
        ctx.drawImage(img,150,250,660,660);
        ctx.fillStyle='#153847';ctx.font='bold 32px system-ui, sans-serif';ctx.fillText(destination,480,990,820);
        ctx.fillStyle='#526975';ctx.font='27px system-ui, sans-serif';ctx.fillText(scan,480,1038,820);
        ctx.fillStyle='#738697';ctx.font='23px system-ui, sans-serif';ctx.fillText('Mark Robot · '+privateLabel,480,1090,820);
        canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG_EXPORT_FAILED')),'image/png');
      };
      img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('QR_RENDER_FAILED'));};
      img.src=url;
    });
  }
  function attach(container,{svg,url,name='Mark Robot',link}) {
    if(!container||!svg||!url||container.querySelector('.platform-qr-actions'))return;
    const links=window.WFOwnerInvite?.invitationLinks?.(url,new URL('../',location.href).href);
    const Writer=window.ZXingBrowser?.BrowserQRCodeSvgWriter;
    if(!links||!Writer)return;
    const w=labels(),buttons=E('div','platform-qr-actions'),note=E('p','platform-qr-note',w[5]),status=E('p','platform-qr-feedback');
    const copy=destinations[document.documentElement.lang]||destinations.ar;
    const controls=E('div','platform-invite-links'),heading=E('h3','platform-invite-heading',copy.heading),rows=E('div','platform-invite-urls');
    const selector=E('fieldset','platform-invite-selector'),legend=E('legend','',copy.qr),hint=E('p','platform-invite-destination-hint');
    const frame=E('div','platform-qr-frame'),caption=E('p','platform-invite-selected');
    const group='platform-invite-destination-'+(++sequence),choices=new Map();let selected;
    hint.id=group+'-hint';selector.append(legend);controls.append(heading,rows,selector,hint);
    status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    caption.setAttribute('aria-live','polite');
    function feedback(message,choice){status.textContent=choice.label+' · '+message;}
    async function copyLink(choice,input){
      try{
        await navigator.clipboard.writeText(choice.url);
        feedback(w[7],choice);
        window.WFAnimatedEmoji?.play(status,'👍');
      }
      catch{input?.focus();input?.select();feedback(w[8],choice);}
    }
    function select(kind){
      const choice=choices.get(kind);if(!choice)return;
      selected=choice;choice.radio.checked=true;frame.replaceChildren(choice.svg);
      container.dataset.inviteDestination=kind;hint.textContent=copy[kind][2];
      caption.replaceChildren(icon(kind),E('span','',copy[kind][0]+' · QR'));
      if(link)link.href=choice.url;
      status.textContent='';
    }
    for(const kind of ['app','web']){
      const label=copy[kind][0],target=links[kind];
      const qr=target===url?svg:new Writer().write(target,660,660,new Map([[0,'M']]));
      qr.classList.add('platform-setup-qr');qr.dataset.inviteDestination=kind;
      qr.setAttribute('shape-rendering','crispEdges');qr.style.background='white';qr.setAttribute('role','img');qr.setAttribute('aria-label',w[4]+' · '+label);
      markQr(qr);
      const row=E('div','platform-invite-url'),labelNode=E('label','platform-invite-url-label'),input=E('input','platform-invite-url-input');
      const field=group+'-'+kind;row.dataset.inviteLink=kind;labelNode.htmlFor=field;labelNode.append(icon(kind),E('span','',copy[kind][1]));
      input.id=field;input.type='url';input.value=target;input.readOnly=true;input.dir='ltr';input.spellcheck=false;input.autocomplete='off';
      input.addEventListener('focus',()=>input.select());
      const copyButton=E('button','platform-invite-link-copy');copyButton.type='button';copyButton.setAttribute('aria-label',copy.copy+' · '+copy[kind][1]);copyButton.append(icon('copy'),E('span','',copy.copy));
      const option=E('label','platform-invite-option'),radio=E('input'),body=E('span','platform-invite-option-body');
      radio.type='radio';radio.name=group;radio.value=kind;radio.setAttribute('aria-label',label);radio.setAttribute('aria-describedby',hint.id);
      body.append(icon(kind),E('span','',label));option.append(radio,body);selector.append(option);
      // Serialization starts from a detached clone. Every explicit action below
      // captures this complete choice before awaiting PNG creation or sharing.
      const choice=Object.freeze({kind,label,url:target,svg:qr,radio,input,filename:'Mark-Owner-Invitation-'+(kind==='app'?'Android':'Web')+'.png',
        imagePromise:svgPng(qr.cloneNode(true),{name,heading:w[4],destination:label,scan:copy.scan,privateLabel:copy.private}).catch(()=>null)});
      choices.set(kind,choice);radio.addEventListener('change',()=>{if(radio.checked)select(kind);});
      copyButton.addEventListener('click',async()=>{copyButton.disabled=true;try{await copyLink(choice,input);}finally{if(copyButton.isConnected)copyButton.disabled=false;}});
      row.append(labelNode,input,copyButton);rows.append(row);
    }
    svg.before(controls,frame);svg.remove();select('app');
    const add=(kind,index,action)=>{
      const btn=E('button','platform-qr-'+kind,w[index]);btn.type='button';
      btn.addEventListener('click',async()=>{
        const choice=selected;
        btn.disabled=true;try{await action(choice);}catch(error){if(error?.name!=='AbortError')feedback(w[8],choice);}
        finally{if(btn.isConnected)btn.disabled=false;}
      });
      buttons.append(btn);
    };
    add('share-image',0,async choice=>{
      const blob=await choice.imagePromise;if(!blob){feedback(w[8],choice);return;}
      const file=new File([blob],choice.filename,{type:'image/png'});
      if(typeof navigator.share==='function'&&navigator.canShare?.({files:[file]})){
        await navigator.share({title:w[4]+' · '+choice.label,files:[file]});
      }else{download(blob,choice.filename);feedback(w[6],choice);}
    });
    add('share-text',1,async choice=>{
      if(typeof navigator.share==='function')await navigator.share({title:w[4],text:w[4]+' · '+choice.label+': '+choice.url,url:choice.url});
      else await copyLink(choice,choice.input);
    });
    add('save',2,async choice=>{const blob=await choice.imagePromise;if(!blob){feedback(w[8],choice);return;}download(blob,choice.filename);feedback(w[6],choice);});
    add('copy',3,choice=>copyLink(choice,choice.input));
    container.append(caption,buttons,note,status);
  }
  window.WFPlatformInviteShare=Object.freeze({markQr,attach});
})();
