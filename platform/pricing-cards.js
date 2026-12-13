/* WOW founder pricing cards: language-aware previews of authoritative plans.
   Template clicks populate the existing versioned editor; nothing is billed
   or assigned to a company until an explicit save and assignment. */
(() => {
  'use strict';
  const tiers=[
    {key:'month',id:'a0e8f0db-7cf8-4d2a-a230-10f4ddc44a01',name:'Mark Robot Monthly',price:'100',days:30,months:1,deviceLimit:2,storageBytes:4000000000},
    {key:'year',id:'a0e8f0db-7cf8-4d2a-a230-10f4ddc44a02',name:'Mark Robot Annual',price:'1000',days:365,months:12,deviceLimit:3,storageBytes:16000000000},
    {key:'twoYears',id:'a0e8f0db-7cf8-4d2a-a230-10f4ddc44a03',name:'Mark Robot Two Years',price:'1800',days:730,months:24,deviceLimit:6,storageBytes:32000000000,voiceMinutes:1000,videoMinutes:500}
  ];
  const copy={
    ar:{title:'باقات مارك',lead:'اختر مدة تناسب شركتك، وقارن السعر وحدود الأجهزة والتخزين والمكالمات.',month:'الشهري',year:'السنوي',twoYears:'سنتان',
      pitch:['بداية مرنة لاحتياجات شركتك الحالية.','خطّة تناسب ميزانية العام.','خطّط لاشتراكك على مدى أطول.'],recommended:'أقل تكلفة يومية',saved:'محفوظة في النظام',
      draft:'قالب جاهز للحفظ',edit:'تعديل الباقة',create:'إنشاء الباقة',perMonth:'متوسط الشهر',noCharge:'الأسعار للعرض والإدارة فقط؛ لا يتم تحصيل دفعات تلقائيًا.',
      adjust:'اضبط السعر والمدة وحدود الحسابات والأجهزة والتخزين في المحرر قبل الحفظ',currency:'دولار أمريكي'},
    en:{title:'Mark plans',lead:'Pick a term for your company and compare pricing, devices, storage and call allowances.',month:'Monthly',year:'Annual',twoYears:'Two years',
      pitch:['A flexible start for your company.','A term that fits annual budgeting.','Plan your subscription further ahead.'],recommended:'Lowest daily cost',saved:'Saved in system',
      draft:'Ready to create',edit:'Edit plan',create:'Create plan',perMonth:'Monthly equivalent',noCharge:'Prices are for plan management only; no automatic billing.',
      adjust:'Adjust price, duration, seats, devices and storage in the editor before saving',currency:'US dollars'},
    tr:{title:'Mark paketleri',lead:'Şirketinize uygun süreyi seçin. Fiyatları, cihaz, depolama ve arama limitlerini karşılaştırın.',month:'Aylık',year:'Yıllık',twoYears:'İki yıl',
      pitch:['Şirketiniz için esnek bir başlangıç.','Yıllık bütçenize uygun bir süre.','Aboneliğinizi uzun vadeli planlayın.'],recommended:'En düşük günlük maliyet',saved:'Sistemde kayıtlı',
      draft:'Oluşturulmaya hazır',edit:'Paketi düzenle',create:'Paket oluştur',perMonth:'Aylık ortalama',noCharge:'Fiyatlar sadece paket yönetimi içindir; otomatik ödeme alınmaz.',
      adjust:'Kaydetmeden önce fiyat, süre, kullanıcı, cihaz ve depolama sınırlarını düzenleyin',currency:'ABD doları'},
    fr:{title:'Formules Mark',lead:'Choisissez une durée et comparez les prix, les appareils, le stockage et les appels inclus.',month:'Mensuelle',year:'Annuelle',twoYears:'Deux ans',
      pitch:['Un démarrage flexible pour votre société.','Une durée adaptée au budget annuel.','Planifiez votre abonnement à plus long terme.'],recommended:'Coût journalier le plus bas',saved:'Enregistrée',
      draft:'Prête à créer',edit:'Modifier',create:'Créer',perMonth:'Équivalent mensuel',noCharge:'Prix indicatifs pour la gestion ; aucun débit automatique.',
      adjust:'Réglez prix, durée, comptes, appareils et stockage avant enregistrement',currency:'Dollars américains'},
    ru:{title:'Тарифы Марк',lead:'Выберите срок для компании и сравните цены, лимиты устройств, хранилища и звонков.',month:'Месячный',year:'Годовой',twoYears:'Два года',
      pitch:['Гибкий старт для вашей компании.','Срок, удобный для годового бюджета.','Запланируйте подписку на более долгий срок.'],recommended:'Самая низкая цена за день',saved:'Сохранён',
      draft:'Готов к созданию',edit:'Изменить тариф',create:'Создать тариф',perMonth:'За месяц',noCharge:'Цены только для управления тарифами; автоматических списаний нет.',
      adjust:'Перед сохранением измените цену, срок, пользователей, устройства и хранилище',currency:'Доллары США'}
  };
  const benefitCopy={
    ar:['هواتف للموظفين (المالك مستثنى)','تخزين سحابي','دقيقة صوت / شهر','دقيقة فيديو / شهر',
        '+10 $ / شهر للهاتف الإضافي','+20 $ / شهر لمضاعفة المكالمات والتخزين','حدود فعلية مرتبطة بالشركة'],
    en:['Staff phones (owner excluded)','Cloud storage','voice minutes / month','video minutes / month',
        '+$10 / month for an extra phone','+$20 / month to double calls and storage','Real company-linked allowances'],
    tr:['Çalışan telefonu (sahip hariç)','Bulut depolama','sesli dakika / ay','video dakika / ay',
        'Ek telefon +10 $ / ay','Arama ve depolama iki katı +20 $ / ay','Şirkete bağlı gerçek limitler'],
    fr:['Téléphones employés (hors propriétaire)','Stockage cloud','minutes audio / mois','minutes vidéo / mois',
        '+10 $ / mois par téléphone','+20 $ / mois : doubler appels et stockage','Limites réellement liées à la société'],
    ru:['Телефоны работников (без владельца)','Облачное хранилище','минут аудио / месяц','минут видео / месяц',
        '+10 $ / месяц за телефон','+20 $ / месяц удвоить звонки и хранилище','Действующие лимиты компании']
  };
  const whatsappNumber='905386263700'; // Turkish mobile, E.164 without the plus for wa.me.
  const activationEmail='www.mutez@gmail.com'; // Customer-supplied address, retained exactly as provided.
  // Recognizable WhatsApp brand mark (Simple Icons WhatsApp, 24x24); inline, no network request.
  const whatsappPath='M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';
  const contactCopy={
    ar:{heading:'التواصل لتفعيل الاشتراك',info:'طلب التفعيل يُرسل للإدارة ولا يفعّل الباقة تلقائيًا.',whatsapp:'واتساب',call:'اتصال هاتفي',email:'البريد الإلكتروني'},
    en:{heading:'Subscription activation contact',info:'The request goes to the administrator. It does not activate a plan automatically.',whatsapp:'WhatsApp',call:'Call',email:'Email'},
    tr:{heading:'Abonelik etkinleştirme iletişimi',info:'Talep yöneticinize iletilir; paket otomatik etkinleşmez.',whatsapp:'WhatsApp',call:'Telefon',email:'E-posta'},
    fr:{heading:'Contact pour activer l’abonnement',info:'La demande est transmise à l’administrateur, sans activation automatique.',whatsapp:'WhatsApp',call:'Téléphone',email:'E-mail'},
    ru:{heading:'Связь для активации подписки',info:'Запрос отправляется администратору; подписка не включается автоматически.',whatsapp:'WhatsApp',call:'Позвонить',email:'Эл. почта'}
  };
  const activationCopy={
    ar:{button:'طلب التفعيل عبر واتساب',message:(name,amount,days)=>`مرحبًا، أريد طلب تفعيل اشتراك ${name} في Mark Robot بسعر ${amount} لمدة ${days} يومًا. الرجاء توضيح خطوات التفعيل.`},
    en:{button:'Request activation on WhatsApp',message:(name,amount,days)=>`Hello, I'd like to request activation of the Mark Robot ${name} plan for ${amount}, duration ${days} days. Please share the activation steps.`},
    tr:{button:'WhatsApp üzerinden etkinleştirme iste',message:(name,amount,days)=>`Merhaba, Mark Robot ${name} paketini ${days} gün için ${amount} fiyatla etkinleştirmek istiyorum. Aktivasyon adımlarını paylaşır mısınız?`},
    fr:{button:'Demander l’activation sur WhatsApp',message:(name,amount,days)=>`Bonjour, je souhaite demander l'activation de l'abonnement Mark Robot ${name}, pour ${days} jours au prix de ${amount}. Merci de m'indiquer les étapes.`},
    ru:{button:'Запросить активацию в WhatsApp',message:(name,amount,days)=>`Здравствуйте! Хочу запросить подключение тарифа Mark Robot «${name}» на ${days} дней за ${amount}. Сообщите, пожалуйста, порядок активации.`}
  };
  const fxWords={
    ar:{equivalent:'المقابل بالليرة التركية',loading:'جارٍ قراءة سعر البنك المركزي...',unavailable:'السعر الرسمي غير متاح',rate:'سعر بيع العملات'},
    en:{equivalent:'Turkish lira equivalent',loading:'Reading central-bank rate...',unavailable:'Official rate unavailable',rate:'Indicative selling rate'},
    tr:{equivalent:'Türk lirası karşılığı',loading:'Merkez Bankası kuru alınıyor...',unavailable:'Resmî kur kullanılamıyor',rate:'Döviz satış kuru'},
    fr:{equivalent:'Équivalent en livre turque',loading:'Chargement du cours de la banque centrale…',unavailable:'Cours officiel indisponible',rate:'Cours de vente indicatif'},
    ru:{equivalent:'Эквивалент в турецких лирах',loading:'Загрузка курса ЦБ…',unavailable:'Официальный курс недоступен',rate:'Индикативный курс продажи'}
  };
  const money=(value,currency,language)=>{
    if(currency==='USD')return '$'+new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(value);
    return new Intl.NumberFormat(language,{style:'currency',currency,maximumFractionDigits:2}).format(value);
  };
  async function showFx(entries,readRate,language){
    const w=fxWords[language]||fxWords.ar;
    const fail=()=>{for(const entry of entries){if(entry.value.isConnected){entry.value.textContent='—';entry.note.textContent=w.unavailable;}}};
    if(typeof readRate!=='function'){fail();return;}
    try{
      const answer=await readRate('fx.get');
      if(answer?.available!==true||answer?.source!=='TCMB'||answer?.rateType!=='forex_selling'||
        !/^\d{4}-\d{2}-\d{2}$/.test(answer?.date||''))throw Error('RATE_UNAVAILABLE');
      for(const entry of entries){
        if(!entry.value.isConnected)continue;
        const rate=answer.rates?.[entry.currency];
        if(!Number.isFinite(rate)||rate<=0||rate>1000000){entry.value.textContent='—';entry.note.textContent=w.unavailable;continue;}
        entry.value.textContent='≈ '+new Intl.NumberFormat('tr-TR',
          {style:'currency',currency:'TRY',currencyDisplay:'narrowSymbol',minimumFractionDigits:2,maximumFractionDigits:2})
          .format(entry.amount*rate);
        entry.note.textContent='TCMB · '+w.rate+' · '+answer.date;
      }
      return true;
    }catch{fail();return false;}
  }
  const make=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  function svgIcon(kind){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.classList.add('platform-contact-icon');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('focusable','false');svg.setAttribute('aria-hidden','true');
    const mark=document.createElementNS('http://www.w3.org/2000/svg','path');
    if(kind==='whatsapp'){
      svg.classList.add('platform-whatsapp-logo');
      mark.setAttribute('fill','currentColor');mark.setAttribute('d',whatsappPath);
    }else{
      svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.9');
      svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
      mark.setAttribute('d',kind==='call'?'M22 16.92v3a2 2 0 0 1-2.18 2A19.79 19.79 0 0 1 3.09 5.18 2 2 0 0 1 5.08 3h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L9.1 10.9a16 16 0 0 0 4 4l1.27-1.23a2 2 0 0 1 2.11-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.92Z':
        'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm-2 2 10 7L22 7');
    }
    svg.append(mark);return svg;
  }
  function addIcon(link,kind){link.prepend(svgIcon(kind));return link;}
  // Only the signal inside each glyph moves, keeping labels and card edges steady.
  const featureMarks={
    phone:['M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Z','M10 6h4m-3 12h2'],
    storage:['M6 17a4.5 4.5 0 0 1-.7-8.9 6.5 6.5 0 0 1 12.4-.6A4.8 4.8 0 0 1 18 17','M12 20v-9m-3 3 3-3 3 3'],
    voice:['M3 11v2m18-2v2','M7 8v8m5-12v16m5-12v8'],
    video:['M4 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm13 5 5-3v10l-5-3','M6 9h3'],
    'addon-phone':['M15 6V4a1.5 1.5 0 0 0-1.5-1.5h-8A1.5 1.5 0 0 0 4 4v16a1.5 1.5 0 0 0 1.5 1.5h8A1.5 1.5 0 0 0 15 20v-2M8 18h3','M17 8v8m-4-4h8'],
    'addon-double':['m3 15 7-7 7 7','m8 16 7-7 6 6']
  };
  function featureIcon(key){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('focusable','false');
    for(const shape of featureMarks[key]){
      const path=document.createElementNS(ns,'path');
      path.setAttribute('d',shape);
      svg.append(path);
    }
    return svg;
  }
  function visual(key){
    const markup={
      month:'<rect x="31" y="29" width="106" height="102" rx="22"/><path d="M31 62h106M58 17v28M110 17v28"/><path class="wf-tier-line" d="M61 91h30M61 107h20"/><path class="wf-tier-spark" d="m96 102 6 6 14-15"/>',
      year:'<circle cx="84" cy="80" r="53"/><circle cx="84" cy="80" r="33" class="wf-tier-orbit"/><path d="M84 43v38l26 21"/><path class="wf-tier-line" d="M84 35v6m45 39h-6M84 125v-6m-45-39h6"/><circle class="wf-tier-dot" cx="84" cy="27" r="6"/>',
      twoYears:'<path d="M84 16 127 36v44c0 29-15 47-43 61-28-14-43-32-43-61V36L84 16Z"/><path class="wf-tier-line" d="M64 65 84 47l20 18-20 19-20-19ZM64 98l20 17 20-17"/><path class="wf-tier-spark" d="M84 30v8M130 49l9-5M38 49l-9-5"/>'
    };
    const wrap=make('div','wf-plan-art');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 168 158');svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');svg.innerHTML=markup[key];
    wrap.append(svg);return wrap;
  }
  const priced=p=>typeof p.currency==='string'&&/^[A-Z]{3}$/.test(p.currency)&&
    (typeof p.price==='number'||typeof p.price==='string'&&/^\d+(?:\.\d+)?$/.test(p.price))&&
    Number.isFinite(Number(p.price))&&Number(p.price)>=0;
  const valid=plans=>Array.isArray(plans)&&plans.every(p=>typeof p?.id==='string'&&p.id&&typeof p.name==='string'&&p.name.trim())&&
    new Set(plans.map(p=>p.id)).size===plans.length;
  function render(host,plans,onEdit,readRate,previous){
    const w=copy[document.documentElement.lang]||copy.ar,heading=make('header','platform-pricing-heading');
    heading.append(make('h3','',w.title),make('p','',w.lead));
    const grid=make('div','platform-pricing-cards'),fxEntries=[];
    const offers=tiers.map((tier,index)=>{
      const plan=plans.find(entry=>entry.id===tier.id)||plans.find(entry=>entry.name===tier.name)||null;
      return {tier,index,plan,amount:plan?(priced(plan)?Number(plan.price):null):Number(tier.price),
        currency:plan?plan.currency:'USD',days:plan?(Number.isSafeInteger(plan.durationDays)&&plan.durationDays>0?plan.durationDays:null):tier.days};
    });
    const dayFormat=new Intl.NumberFormat(document.documentElement.lang,{style:'unit',unit:'day'});
    for(const {tier:item,index,plan,amount,currency,days} of offers){
      const card=make('article','platform-pricing-card');card.dataset.tier=item.key;card.dataset.markMotion='card';
      const complete=amount!==null&&days!==null;
      const lowestDailyCost=complete&&offers.every(other=>other.index===index||
        (other.amount!==null&&other.days!==null&&other.currency===currency&&amount/days<other.amount/other.days));
      if(lowestDailyCost)card.dataset.recommended='true';
      const visualNode=visual(item.key);
      const eyebrow=make('span','platform-plan-eyebrow',lowestDailyCost?w.recommended:w[item.key]);
      const planName=plan?.name&&plan.name!==item.name&&plan.name!==item.name.replace(/^Mark Robot /,'WOW ')?plan.name:w[item.key];
      const name=make('h4','',planName);
      const pitch=make('p','platform-plan-pitch',days===item.days?w.pitch[index]:'');
      pitch.hidden=!pitch.textContent;
      const price=make('strong','platform-plan-price');
      price.append(make('span','',amount===null?'—':money(amount,currency,document.documentElement.lang)));
      const fx=make('div','platform-plan-fx'),fxIcon=make('span','platform-plan-fx-icon','⇄');
      fxIcon.setAttribute('aria-hidden','true');
      const fxLabel=make('span','platform-plan-fx-label',fxWords[document.documentElement.lang]?.equivalent||fxWords.ar.equivalent);
      const fxValue=make('strong','platform-plan-fx-value','—');fxValue.dir='ltr';
      const fxNote=make('small','platform-plan-fx-note',fxWords[document.documentElement.lang]?.loading||fxWords.ar.loading);
      fx.append(fxIcon,fxLabel,fxValue,fxNote);
      if(amount===null)fxNote.textContent='—';else fxEntries.push({value:fxValue,note:fxNote,amount,currency});
      const duration=make('small','platform-plan-duration',days===null?'—':dayFormat.format(days));
      const monthly=make('span','platform-plan-per-month',w.perMonth+' · '+(complete?money(amount*item.days/(days*item.months),currency,document.documentElement.lang):'—'));
      const label=make('span','platform-plan-label',plan?w.saved:w.draft);
      label.dataset.saved=String(!!plan);
      const button=make('button','platform-plan-edit',plan?w.edit:w.create);button.type='button';
      window.WFAdminEmoji?.mark(button,plan?'edit':'plus');
      button.addEventListener('click',()=>onEdit(item,plan));
      const benefits=benefitCopy[document.documentElement.lang]||benefitCopy.ar;
      const limit=(key,fallback)=>plan?plan[key]??'—':item[key]??fallback;
      const storage=limit('storageBytes',2000000000);
      const values=[
        [String(limit('deviceLimit',2))+' '+benefits[0],'phone'],
        [(storage==='—'?storage:new Intl.NumberFormat(document.documentElement.lang,{maximumFractionDigits:1}).format(storage/1e9))+' GB · '+benefits[1],'storage'],
        [String(limit('voiceMinutes',500))+' '+benefits[2],'voice'],
        [String(limit('videoMinutes',250))+' '+benefits[3],'video'],
        [benefits[4],'addon-phone'],[benefits[5],'addon-double']
      ];
      const featureList=make('ul','platform-plan-features');
      for(const [copy,key] of values){
        const li=make('li','platform-plan-feature');
        li.dataset.feature=key;
        const symbol=make('span','platform-plan-feature-icon');
        symbol.setAttribute('aria-hidden','true');
        symbol.append(featureIcon(key));
        li.append(symbol,make('span','',copy));featureList.append(li);
      }
      const note=make('small','platform-plan-benefits-note',benefits[6]);
      // WhatsApp is an inquiry channel only; saving and assigning plans remain authenticated admin actions.
      const actions=make('div','platform-plan-actions');
      if(complete){
        const lang=document.documentElement.lang in activationCopy?document.documentElement.lang:'ar';
        const whats=activationCopy[lang];
        const formattedAmount=money(amount,currency,lang);
        const activationText=whats.message(planName,formattedAmount,Number(days));
        const whatsappUrl=new URL('https://wa.me/'+whatsappNumber);
        whatsappUrl.searchParams.set('text',activationText);
        const activate=addIcon(make('a','platform-plan-activate',whats.button),'whatsapp');
        activate.href=whatsappUrl.toString();
        activate.target='_blank';activate.rel='noopener noreferrer';activate.referrerPolicy='no-referrer';
        activate.setAttribute('aria-label',whats.button+' · '+(planName));
        actions.append(activate);
      }
      actions.append(button);
      card.append(visualNode,eyebrow,name,pitch,price,fx,duration,monthly,featureList,note,label,actions);
      grid.append(card);
    }
    // A single shared contact block avoids duplicating sensitive contact links
    // across the three cards. Email/phone are explicitly user provided.
    const lang=document.documentElement.lang in contactCopy?document.documentElement.lang:'ar',contact=contactCopy[lang];
    const contactPanel=make('address','platform-sales-contact');
    const contactHeading=make('div','platform-sales-contact-heading');
    contactHeading.append(make('strong','',contact.heading),make('small','',contact.info));
    const channels=make('div','platform-sales-contact-links');
    const chat=addIcon(make('a','platform-sales-channel platform-sales-whatsapp',contact.whatsapp),'whatsapp');
    chat.href='https://wa.me/'+whatsappNumber;chat.target='_blank';chat.rel='noopener noreferrer';chat.referrerPolicy='no-referrer';
    const phone=addIcon(make('a','platform-sales-channel platform-sales-phone','+90 538 626 37 00'),'call');
    phone.href='tel:+905386263700';phone.setAttribute('aria-label',contact.call+' · +90 538 626 37 00');
    phone.dir='ltr';
    const email=addIcon(make('a','platform-sales-channel platform-sales-email',activationEmail),'email');
    email.href='mailto:'+activationEmail;email.setAttribute('aria-label',contact.email+' · '+activationEmail);
    email.dir='ltr';
    channels.append(chat,phone,email);contactPanel.append(contactHeading,channels);
    const panel=make('section','platform-pricing-dashboard');
    panel.append(heading,grid,contactPanel,make('p','platform-plan-disclaimer',w.noCharge+' '+w.adjust));
    const editor=host.querySelector('.platform-plan-editor');
    if(previous)previous.replaceWith(panel);else if(editor)editor.before(panel);else host.append(panel);
    // Match the provider cache windows and keep at most one FX read per panel.
    let fxDue=0,fetching=false;
    async function refreshFx(force=false){
      if(!fxEntries.length||fetching||!force&&Date.now()<fxDue||!panel.isConnected||document.hidden||
        navigator.onLine===false||panel.closest('[hidden],[inert]'))return;
      fetching=true;
      const ok=await showFx(fxEntries,readRate,document.documentElement.lang);
      fxDue=Date.now()+(ok?3600000:300000);
      fetching=false;
    }
    void refreshFx();
    return {panel,refreshFx};
  }
  const conflict={
    ar:'تغيّرت الخطة على الخادم. احتفظنا بمسودتك. اختر الخطة مجددًا لتحميل آخر نسخة.',
    en:'The plan changed on the server. Your draft is intact. Reselect the plan to load its latest version.',
    tr:'Plan sunucuda değişti. Taslağınız korundu. Son sürümü yüklemek için planı yeniden seçin.',
    fr:'Le forfait a changé sur le serveur. Votre brouillon est conservé. Sélectionnez à nouveau le forfait pour charger sa dernière version.',
    ru:'Тариф изменился на сервере. Черновик сохранён. Выберите тариф заново, чтобы загрузить последнюю версию.'
  };
  function mount(host,plans,onEdit,request){
    if(!host||typeof onEdit!=='function')return;
    if(!valid(plans))throw Error('PLANS_UNAVAILABLE');
    const section=host.closest('#platform-page-plans');
    const editor=host.querySelector('.platform-plan-editor'),pick=editor?.querySelector(':scope > select');
    const notice=make('small','',conflict[document.documentElement.lang]||conflict.ar);
    notice.setAttribute('role','status');notice.hidden=true;
    let latest=plans.slice(),checkedAt=Date.now(),busy=false,serial=0;
    // The editor saves using the selected entry's version. Preserve it across remote
    // changes until an explicit selection reloads the editor, even if the row vanished.
    function align(keepSelected){
      const selected=pick?.value,prior=keepSelected&&plans.find(p=>p.id===selected);
      const next=latest.slice();
      notice.hidden=true;
      if(prior){
        const index=next.findIndex(p=>p.id===selected);
        if(JSON.stringify(prior)!==JSON.stringify(next[index])){
          notice.hidden=false;
          if(index===-1)next.push(prior);else next[index]=prior;
        }
      }
      plans.splice(0,plans.length,...next);
      if(!pick||pick.length===next.length+1&&next.every((p,i)=>pick.options[i+1].value===p.id&&pick.options[i+1].textContent===p.name))return;
      pick.replaceChildren(pick.options[0],...next.map(p=>new Option(p.name,p.id)));
      pick.value=selected;
    }
    function edit(tier,plan){align(false);onEdit(tier,plan);}
    let cards=render(host,latest,edit,request);
    if(!section||typeof request!=='function')return;
    if(pick){
      pick.after(notice);
      pick.addEventListener('change',()=>align(false),true);
    }
    function reading(status){
      const detail=Object.freeze({status,checkedAt,plans:status==='ready'?latest.length:null,
        priced:status==='ready'?latest.filter(priced).length:null});
      section.dataset.sectionReading=JSON.stringify(detail);
      section.dispatchEvent(new CustomEvent('mark-section-reading',{detail}));
    }
    const visible=()=>cards.panel.isConnected&&!document.hidden&&!section.closest('[hidden],[inert]');
    async function refresh(event){
      if(busy||!visible())return;
      if(navigator.onLine===false){reading('unavailable');return;}
      const ticket=++serial;
      busy=true;reading('loading');
      try{
        const result=await request('plans.list');
        if(ticket!==serial||!cards.panel.isConnected)return;
        if(!valid(result?.plans))throw Error('PLANS_UNAVAILABLE');
        if(JSON.stringify(latest)!==JSON.stringify(result.plans)){
          const focused=cards.panel.contains(document.activeElement)?document.activeElement:null;
          const tier=focused?.closest('[data-tier]')?.dataset.tier;
          const control=focused?.closest('button,a')?.classList[0];
          latest=result.plans;align(true);
          cards=render(host,latest,edit,request,cards.panel);
          if(control){
            const target=tier?cards.panel.querySelector('[data-tier="'+tier+'"]'):cards.panel;
            (target?.getElementsByClassName(control)[0]||target?.querySelector('button'))?.focus({preventScroll:true});
          }
        }else void cards.refreshFx(event?.type==='mark-section-refresh');
        checkedAt=Date.now();reading('ready');
      }catch{if(ticket===serial&&cards.panel.isConnected)reading('unavailable');}
      finally{if(ticket===serial)busy=false;}
    }
    const resume=()=>{if(Date.now()-checkedAt>=60000)refresh();else if(visible())void cards.refreshFx();};
    const offline=()=>{++serial;busy=false;if(cards.panel.isConnected)reading('unavailable');};
    const timer=setInterval(refresh,60000);
    const observer=new MutationObserver(()=>{
      if(cards.panel.isConnected){resume();return;}
      ++serial;clearInterval(timer);observer.disconnect();
      section.removeEventListener('mark-section-refresh',refresh);
      document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('online',refresh);window.removeEventListener('offline',offline);
    });
    observer.observe(host,{childList:true});
    observer.observe(section,{attributes:true,attributeFilter:['hidden']});
    observer.observe(section.closest('#content')||section.parentElement,{childList:true,attributes:true,attributeFilter:['inert','hidden']});
    section.addEventListener('mark-section-refresh',refresh);
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('online',refresh);window.addEventListener('offline',offline);
    reading('ready');
  }
  window.WFPlatformPricing=Object.freeze({mount,tiers,valid});
})();