/* Collect only the missing arguments. This view cannot approve or send a command. */
(()=>{
  'use strict';
  const labels={
    choose:['اختر…','Choose…','Seçin…','Choisir…','Выберите…'],
    create:['اسم الشركة','Company name','Şirket adı','Nom de la société','Название компании'],
    rename:['الاسم الجديد للشركة','New company name','Yeni şirket adı','Nouveau nom de la société','Новое название компании'],
    user:['اسم المستخدم أو معرّف الحساب','Username or account ID','Kullanıcı adı veya hesap kimliği','Nom d’utilisateur ou ID du compte','Логин или ID аккаунта'],
    device:['إجراء الجهاز','Device action','Cihaz işlemi','Action sur l’appareil','Действие с устройством'],
    release:['فك ارتباط الجهاز','Unlink device','Cihaz bağlantısını kaldır','Dissocier l’appareil','Отвязать устройство'],
    block:['حظر الجهاز','Block device','Cihazı engelle','Bloquer l’appareil','Заблокировать устройство'],
    unblock:['رفع الحظر','Unblock device','Engeli kaldır','Débloquer l’appareil','Разблокировать устройство'],
    plan:['اسم الباقة الكامل أو معرّفها','Exact plan name or ID','Paketin tam adı veya kimliği','Nom exact ou ID du forfait','Точное название или ID тарифа'],
    planName:['اسم الباقة الكامل','Exact plan name','Paketin tam adı','Nom exact du forfait','Точное название тарифа'],
    duration:['مدة التمديد','Extension length','Uzatma süresi','Durée de la prolongation','Срок продления'],
    unit:['وحدة المدة','Time unit','Süre birimi','Unité de temps','Единица времени'],
    day:['أيام','Days','Gün','Jours','Дни'],
    month:['أشهر','Months','Ay','Mois','Месяцы'],
    year:['سنوات','Years','Yıl','Ans','Годы'],
    limit:['الإعداد المطلوب','Setting to change','Değişecek ayar','Réglage à modifier','Настройка'],
    extraDevices:['أجهزة إضافية','Extra devices','Ek cihazlar','Appareils supplémentaires','Дополнительные устройства'],
    doubleBundle:['مضاعفة الباقة','Double bundle','Çift paket','Double forfait','Двойной пакет'],
    enabled:['المكالمات','Calling','Aramalar','Appels','Звонки'],
    state:['الحالة الجديدة','New state','Yeni durum','Nouvel état','Новое состояние'],
    on:['تشغيل','On','Açık','Activer','Включить'],
    off:['إيقاف','Off','Kapalı','Désactiver','Выключить'],
    standard:['استخدام حدّ الباقة','Use plan limit','Paket sınırını kullan','Utiliser la limite du forfait','По умолчанию для тарифа'],
    amount:['الحد الجديد','New limit','Yeni sınır','Nouvelle limite','Новый лимит'],
    price:['السعر الجديد','New price','Yeni fiyat','Nouveau prix','Новая цена'],
    currency:['العملة','Currency','Para birimi','Devise','Валюта'],
    due:['تاريخ استحقاق فاتورة الاستضافة','Hosting invoice due date','Barındırma faturası son ödeme tarihi','Échéance de la facture d’hébergement','Срок оплаты хостинга'],
    title:['عنوان الإعلان','Announcement title','Duyuru başlığı','Titre de l’annonce','Заголовок объявления'],
    announce:['نص الإعلان','Announcement text','Duyuru metni','Texte de l’annonce','Текст объявления'],
    reply:['نص الرد','Your reply','Yanıtınız','Votre réponse','Ваш ответ'],
    next:['مراجعة الطلب','Review request','Talebi incele','Vérifier la demande','Проверить запрос'],
    missing:['أكمل هذا الحقل.','Complete this field.','Bu alanı doldurun.','Complétez ce champ.','Заполните это поле.'],
    error:['تحقق من القيمة المدخلة.','Check this value.','Bu değeri kontrol edin.','Vérifiez cette valeur.','Проверьте значение.'],
    range:['أدخل عددًا صحيحًا ضمن النطاق','Enter a whole number in the range','Bu aralıkta bir tam sayı girin','Saisissez un nombre entier entre','Введите целое число в диапазоне'],
    decimal:['أدخل سعرًا موجبًا أو صفرًا، بأربع منازل عشرية كحد أقصى.','Enter zero or a positive price with up to four decimal places.','Sıfır veya en çok dört ondalıklı pozitif bir fiyat girin.','Saisissez un prix positif ou nul avec quatre décimales maximum.','Введите ноль или положительную цену, до четырёх знаков после запятой.']
  };
  const digits=text=>text.replace(/[٠-٩۰-۹]/gu,c=>String(c.charCodeAt(0)&15));
  const text=value=>['boolean','number','string'].includes(typeof value)?String(value):'';
  const durationMax={day:3650,month:120,year:10};
  function draw({body,node,make,language,w,command,submit,plans}){
    const index=['ar','en','tr','fr','ru'].indexOf(language);
    const t=k=>labels[k]?.[index]||labels[k]?.[1]||w(k);
    const {kind}=command;
    const editor=node('div','mk-editor');
    editor.dataset.kind=kind;
    const alert=node('p','mk-note mk-problem');
    alert.id='mk-editor-problem';alert.setAttribute('role','alert');
    const checks=new Map();
    const field=(host,key,caption,tag='input')=>{
      const label=node('label','mk-find'),input=node(tag,'');
      input.name=key;input.required=true;input.autocomplete='off';
      label.append(node('span','',t(caption)),input);host.append(label);
      checks.set(key,{input});
      return input;
    };
    function entry(host,key,caption,max,initial=command[key],multiline=false){
      const input=field(host,key,caption,multiline?'textarea':'input');
      input.dir='auto';input.value=text(initial);
      // Preserve pasted values in full so an oversized name, amount or message
      // cannot become a different valid command by silent truncation.
      if(multiline){
        input.rows=4;
        const counter=node('bdi','mk-count');
        counter.dir='ltr';input.after(counter);
        input.oninput=()=>{counter.textContent=input.value.length+' / '+max;};
        input.oninput();
      }
      const unsafe=multiline?/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u:/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/u;
      checks.get(key).error=v=>v.length>max||unsafe.test(v)?t('error'):'';
      return input;
    }
    function choice(host,key,caption,items,initial=command[key]){
      const select=field(host,key,caption,'select');
      for(const [value,label] of [['',t('choose')],...items]){
        const opt=node('option','',label);opt.value=value;select.append(opt);
      }
      const allowed=items.map(([value])=>value);
      select.value=allowed.includes(text(initial))?text(initial):'';
      checks.get(key).error=v=>allowed.includes(v)?'':t('error');
      return select;
    }
    const pick=(host,key,caption,items)=>choice(host,key,caption,items.map(i=>[i,t(i)]));
    function plan(key,caption){
      const input=entry(editor,key,caption,100);
      input.spellcheck=false;input.autocapitalize='none';
      if(!Array.isArray(plans))return;
      const list=node('datalist','');
      list.id='mk-editor-plans';
      for(const name of new Set(plans)){
        if(typeof name!=='string'||!name.trim()||name.length>100||/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/u.test(name))continue;
        const option=node('option','');option.value=name;list.append(option);
      }
      if(list.childElementCount){
        editor.append(list);input.setAttribute('list',list.id);
      }
    }
    const pair=()=>{const row=node('div','mk-pair');editor.append(row);return row;};
    function number(host,caption,initial,min,max){
      const input=entry(host,'value',caption,8,initial);
      input.inputMode='numeric';input.dir='ltr';
      const spec=checks.get('value');
      spec.format=digits;
      spec.error=v=>/^(0|[1-9]\d{0,5})$/.test(v)&&+v>=min&&+v<=max()?'':t('range')+' '+min+'–'+max();
      return input;
    }
    if(kind==='create'||kind==='rename')entry(editor,'value',kind,100);
    else if(kind==='subscribe')plan('value','plan');
    else if(kind==='revoke'){
      entry(editor,'value','user',100).autocapitalize='none';
      pick(editor,'field','device',['release','block','unblock']);
    }else if(kind==='extend'){
      const row=pair();
      const unit=pick(row,'unit','unit',Object.keys(durationMax));
      const amount=number(row,'duration',command.value,1,()=>durationMax[unit.value]||3650);
      unit.onchange=()=>{amount.placeholder=unit.value?'1–'+durationMax[unit.value]:'';};
      unit.onchange();
    }else if(kind==='limit'){
      const target=choice(editor,'field','limit',[
        ['voiceMinutes',w('usedVoiceMinutes')],['videoMinutes',w('usedVideoMinutes')],
        ...['extraDevices','doubleBundle','enabled'].map(id=>[id,t(id)])
      ]);
      const detail=node('div','mk-control');editor.append(detail);
      function show(value){
        detail.replaceChildren();checks.delete('value');
        const id=target.value;
        detail.hidden=!id;
        if(!id)return;
        if(id==='doubleBundle'||id==='enabled'){
          choice(detail,'value','state',[['true',t('on')],['false',t('off')]],value);
        }else{
          const minutes=id!=='extraDevices';
          const input=number(detail,'amount',value==='null'?'':value,0,()=>minutes?100000:100);
          input.placeholder=minutes?'0–100000':'0–100';
          if(minutes){
            const label=node('label','mk-default'),standard=node('input','');
            standard.type='checkbox';standard.checked=value==='null';
            label.append(standard,node('span','',t('standard')));detail.append(label);
            standard.onchange=()=>{input.disabled=standard.checked;input.required=!standard.checked;};
            standard.onchange();
            checks.get('value').standard=standard;
          }
        }
      }
      target.onchange=()=>show('');
      show(command.value);
    }else if(kind==='price'){
      plan('field','planName');
      const row=pair(),input=entry(row,'value','price',17);
      input.inputMode='decimal';input.dir='ltr';input.placeholder='0.00';
      checks.get('value').format=v=>digits(v).replace('٫','.');
      checks.get('value').error=v=>/^\d{1,12}(?:\.\d{1,4})?$/.test(v)?'':t('decimal');
      choice(row,'unit','currency',['USD','EUR','TRY'].map(code=>[code,code]));
    }else if(kind==='billing'){
      const due=field(editor,'value','due');
      due.type='date';due.max='9999-12-31';due.dir='ltr';due.value=digits(text(command.value));
      checks.get('value').error=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&due.validity.valid?'':t('error');
    }else if(kind==='announce'||kind==='reply'){
      if(kind==='announce')entry(editor,'title','title',120);
      entry(editor,'value',kind,kind==='announce'?2500:3000,command.value,true);
    }else return false;
    const clear=()=>{
      if(!alert.textContent)return;
      alert.textContent='';
      for(const {input} of checks.values()){
        input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby');
      }
    };
    editor.addEventListener('input',clear);
    editor.addEventListener('change',clear);
    const next=make('mk-primary mk-preview',t('next'),()=>{
      if(!editor.isConnected||!body.contains(editor)||next.disabled)return;
      clear();
      // Discard stale values, e.g. a unit from a different limit or a prior message.
      const result={...command};
      for(const k of ['value','field','unit','title'])delete result[k];
      for(const [key,{input,error,format,standard}] of checks){
        if(standard?.checked){result[key]='null';continue;}
        const raw=input.value.trim(),v=format?format(raw):raw;
        const problem=v?error(v):t('missing');
        if(problem){
          input.setAttribute('aria-invalid','true');
          input.setAttribute('aria-describedby',alert.id);
          alert.textContent=input.labels[0].firstChild.textContent+' · '+problem;
          input.focus();
          return;
        }
        result[key]=v;
      }
      next.disabled=true;
      submit(result);
    },'eye');
    editor.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.isComposing&&event.target.tagName==='INPUT'&&event.target.type!=='checkbox'){
        event.preventDefault();next.click();
      }
    });
    editor.append(alert,next);
    body.append(editor);
    return true;
  }
  window.WFMarkEditor=Object.freeze({draw});
})();
