/* Business label settings shared by the company and founder applications. */
(function(root){
  'use strict';
  const languages=['ar','en','tr','fr','ru'],names={ar:'العربية',en:'English',tr:'Türkçe',fr:'Français',ru:'Русский'};
  const words={
    title:['ترجمة مصطلحات الشركة','Business terminology','Şirket terminolojisi','Terminologie de l’entreprise','Терминология компании'],
    intro:['اختر مجال العمل لترجمة أسماء الأقسام بالمعنى المناسب.','Choose an industry to translate category names in context.','Kategori adlarını bağlama göre çevirmek için sektör seçin.','Choisissez un secteur pour traduire les catégories dans leur contexte.','Выберите отрасль для перевода названий категорий по смыслу.'],
    industry:['مجال الشركة','Company industry','Şirket sektörü','Secteur de l’entreprise','Отрасль компании'],
    general:['جميع المجالات','General business','Genel ticaret','Tous secteurs','Общий профиль'],
    'furniture-hardware':['إكسسوارات الأثاث','Furniture hardware','Mobilya aksesuarları','Quincaillerie du meuble','Мебельная фурнитура'],
    'sofa-manufacturing':['صناعة الأرائك','Sofa manufacturing','Koltuk imalatı','Fabrication de canapés','Производство диванов'],
    kitchens:['المطابخ','Kitchens','Mutfaklar','Cuisines','Кухни'],
    'furniture-retail':['تجارة الأثاث','Furniture retail','Mobilya satışı','Vente de meubles','Розничная продажа мебели'],
    'bedroom-manufacturing':['صناعة غرف النوم','Bedroom manufacturing','Yatak odası imalatı','Mobilier de chambre','Производство мебели для спален'],
    custom:['مجال آخر','Custom industry','Özel sektör tanımı','Autre secteur','Другая отрасль'],
    customName:['اسم مجال العمل','Industry name','Sektör adı','Nom du secteur','Название отрасли'],
    online:['الترجمة عبر الخادم','Online translation','Çevrimiçi çeviri','Traduction en ligne','Онлайн-перевод'],
    onlineHint:['عند التفعيل، يمكن إرسال اسم قسم غير معروف إلى OpenAI. أدخل مصطلحات عامة فقط.','When enabled, an unmatched category name may be sent to OpenAI. Enter only general business terms.','Açıldığında eşleşmeyen kategori adı OpenAI’a gönderilebilir. Yalnızca genel ticari terimler girin.','Si activée, une catégorie inconnue peut être envoyée à OpenAI. Saisissez uniquement des termes commerciaux génériques.','При включении неизвестное название категории может быть отправлено в OpenAI. Вводите только общие деловые термины.'],
    configured:['المزوّد مضبوط','Provider configured','Sağlayıcı yapılandırıldı','Fournisseur configuré','Провайдер настроен'],
    off:['القاموس المحلي فقط','Local glossary only','Yalnızca yerel sözlük','Glossaire local uniquement','Только локальный словарь'],
    missing:['المزوّد غير مضبوط','Provider not configured','Sağlayıcı yapılandırılmadı','Fournisseur non configuré','Провайдер не настроен'],
    dictionary:['قاموس الشركة','Company glossary','Şirket sözlüğü','Glossaire de l’entreprise','Словарь компании'],
    dictionaryHint:['أضف المصطلح ومعناه بلغتين على الأقل.','Add each term in at least two languages.','Her terimi en az iki dilde ekleyin.','Ajoutez chaque terme dans au moins deux langues.','Укажите каждый термин минимум на двух языках.'],
    add:['إضافة مصطلح','Add term','Terim ekle','Ajouter un terme','Добавить термин'],
    remove:['حذف المصطلح','Remove term','Terimi sil','Retirer le terme','Удалить термин'],
    protected:['أسماء تُحفظ كما هي','Names to preserve','Aynen korunacak adlar','Noms à conserver','Имена без перевода'],
    protectedHint:['اكتب اسمًا واحدًا في كل سطر، مثل العلامة التجارية.','One literal name per line, such as a brand.','Her satıra bir ad girin, örneğin bir marka.','Un nom par ligne, par exemple une marque.','По одному названию в строке, например бренд.'],
    save:['حفظ الإعدادات','Save settings','Ayarları kaydet','Enregistrer','Сохранить настройки'],
    reload:['إعادة تحميل الإعدادات','Reload settings','Ayarları yeniden yükle','Recharger les réglages','Загрузить настройки заново'],
    saved:['حُفظت إعدادات الترجمة.','Translation settings saved.','Çeviri ayarları kaydedildi.','Réglages de traduction enregistrés.','Настройки перевода сохранены.'],
    invalid:['تحقّق من المصطلحات والأسماء المتكررة والمجال.','Check the terms, duplicate names and industry.','Terimleri, yinelenen adları ve sektörü kontrol edin.','Vérifiez les termes, les doublons et le secteur.','Проверьте термины, повторяющиеся названия и отрасль.'],
    changed:['تغيّرت الإعدادات. أعد تحميلها قبل الحفظ.','These settings changed. Reload them before saving.','Ayarlar değişti. Kaydetmeden önce yeniden yükleyin.','Les réglages ont changé. Rechargez-les avant d’enregistrer.','Настройки изменились. Загрузите их заново перед сохранением.'],
    failure:['تعذّر الاتصال. بقي النص الأصلي محفوظًا.','Connection unavailable. The original text is retained.','Bağlantı kurulamadı. Özgün metin korunuyor.','Connexion indisponible. Le texte d’origine est conservé.','Нет соединения. Исходный текст сохранён.'],
    waiting:['جارٍ التحميل…','Loading…','Yükleniyor…','Chargement…','Загрузка…'],
    limit:['تم بلوغ حد الطلبات. يمكنك إدخال الترجمة يدويًا.','Request limit reached. You can enter the translation manually.','İstek sınırına ulaşıldı. Çeviriyi elle girebilirsiniz.','Limite de requêtes atteinte. La saisie manuelle reste possible.','Лимит запросов исчерпан. Перевод можно ввести вручную.'],
    example:['تجربة اسم قسم','Preview a category name','Kategori adını dene','Tester un nom de catégorie','Проверить название категории'],
    source:['لغة الأصل','Source language','Kaynak dil','Langue source','Исходный язык'],
    submit:['عرض الترجمة','Preview translations','Çevirileri göster','Voir les traductions','Показать переводы'],
    unresolved:['تحتاج إلى ترجمة','Translation needed','Çeviri gerekiyor','Traduction à compléter','Нужен перевод'],
    manual:['يدوي','Manual','Elle girildi','Manuelle','Вручную'],
    glossary:['من القاموس','Glossary','Sözlük','Glossaire','Словарь'],
    provider:['ترجمة آلية','Machine translated','Makine çevirisi','Traduction automatique','Машинный перевод'],
    preserved:['كما هو','Preserved','Korundu','Conservé','Без изменений'],
    translations:['ترجمات الاسم','Name translations','Ad çevirileri','Traductions du nom','Переводы названия'],
    sourceAction:['اعتمد هذه اللغة للأصل','Use this as the source language','Bu dili kaynak dil yap','Utiliser cette langue comme source','Назначить исходным языком'],
    sourceUsed:['اللغة الأصلية','Original language','Özgün dil','Langue d’origine','Язык оригинала']
  };
  const origins=new Set(['company-glossary','domain-glossary','general-glossary','preserved','provider']);
  const t=(key,lang)=>words[key]?.[Math.max(0,languages.indexOf(lang))]||key;
  const locale=()=>languages.includes(root.document.documentElement.lang)?root.document.documentElement.lang:'en';
  const defaults=()=>({revision:0,domain:'general',customDomainName:'',onlineEnabled:false,providerConfigured:false,glossary:[],protectedTerms:[]});
  const core=()=>root.WFLabelTranslationCore;
  function configuration(status){
    const {domain,customDomainName,onlineEnabled,glossary,protectedTerms}=status;
    return {domain,customDomainName,onlineEnabled,glossary,protectedTerms};
  }
  function statusValue(value){
    if(!value||!Number.isSafeInteger(value.revision)||value.revision<0||typeof value.providerConfigured!=='boolean'||!core()?.validateSettings(configuration(value)))throw Error('INVALID_STATUS');
    return {revision:value.revision,providerConfigured:value.providerConfigured,...configuration(value)};
  }
  function identity(){
    const access=root.WFAccountAccess,cloud=root.WFCloud?.getSnapshot?.();
    if(root.document.documentElement.dataset.wfAccountState!=='ready'||access?.can?.('settings.edit')!==true)return null;
    const local=access.service?.getSnapshot?.(),account=local?.currentAccount;
    if(local?.configured===false&&!access.isRemote?.()&&!cloud?.linkedOwner)return 'local/initial';
    if(!account||account.status!=='active')return null;
    if(access.isRemote?.()||cloud?.linkedOwner){
      if(!cloud?.authenticated||!cloud.workspaceId||cloud.currentAccount?.status!=='active'||cloud.userId!==cloud.currentAccount.id)return null;
      if(!Number.isSafeInteger(cloud.authGeneration)||!Number.isSafeInteger(cloud.sessionVersion)||cloud.currentAccount.sessionVersion!==cloud.sessionVersion)return null;
      if(access.isRemote?.()&&(account.id!==cloud.userId||account.sessionVersion!==cloud.sessionVersion))return null;
      if(cloud.linkedOwner&&(account.role!=='owner'||cloud.currentAccount.role!=='owner'))return null;
      return ['cloud',cloud.workspaceId,cloud.userId,cloud.authGeneration,cloud.sessionVersion,account.id,account.sessionVersion].join('/');
    }
    return ['local',account.id,account.sessionVersion].join('/');
  }
  let cached=null,pending=null;
  function localSettings(){return typeof S==='object'?S.settings?.labelTerminology:null;}
  async function mainRequest(action,payload,live=()=>true){
    const key=identity();
    const assertAuthorized=()=>{
      if(!key||key!==identity()||!live())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',local:true});
    };
    assertAuthorized();
    if(!key.startsWith('local/'))return root.WFCloud.request('labels.'+action,payload,{assertAuthorized});
    if(action==='status')return localSettings()||defaults();
    if(action!=='configure'||payload.onlineEnabled)throw Error('ACCESS_DENIED');
    const [saved]=await wfWriteBatch([{store:'settings',type:'merge',id:'main',value:payload,merge:(stored,input)=>{
      assertAuthorized();
      const prior=stored?.labelTerminology||defaults();
      if(input.expectedRevision!==prior.revision)throw Error('CONFLICT');
      return {...stored,id:'main',labelTerminology:{...configuration(input),revision:prior.revision+1,providerConfigured:false}};
    }}]);
    assertAuthorized();
    S.settings.labelTerminology=saved.labelTerminology;return saved.labelTerminology;
  }
  async function mainStatus(force=false){
    const key=identity();if(!key)return defaults();
    if(!force&&cached?.key===key)return cached.value;
    if(pending?.key===key)return pending.promise;
    const job={key};pending=job;
    job.promise=(async()=>{
      const value=statusValue(await mainRequest('status',{}));
      if(key!==identity()||job!==pending)throw Error('ACCESS_DENIED');
      const previous=cached?.key===key?cached.value.revision:null;
      cached={key,value};if(previous!==null&&previous!==value.revision)changed(true);return value;
    })().finally(()=>{if(pending===job)pending=null;});
    return job.promise;
  }
  function fallback(){
    const key=identity(),value=key&&cached?.key===key?cached.value:defaults();return {...value,onlineEnabled:false};
  }
  function editPolicy(){
    if(root.navigator.onLine===false)return Promise.resolve(fallback());
    return mainStatus(true);
  }
  function changed(revalidated=false){root.dispatchEvent(new CustomEvent('wf-translation-settings-change',{detail:{revalidated}}));}
  function scopeKey(){return identity();}
  async function suggest(settings,sourceLanguage,text,targets,request,live=()=>true){
    const input={settings,sourceLanguage,text,targets},known=core().resolve(input);
    if(!known.unresolved.length||!settings.onlineEnabled||!settings.providerConfigured||root.navigator.onLine===false||!core().canSendOnline(input)||!live())return known;
    const missing=[...known.unresolved],requestId=root.crypto.randomUUID();
    const result=await request('suggest',{requestId,revision:settings.revision,field:'categoryName',sourceLanguage,text,targets:missing},live);
    if(!live()||result?.requestId!==requestId||result.revision!==settings.revision)throw Error('CONFLICT');
    const labels={...known.labels},provenance={...known.origins};
    for(const lang of missing){
      const value=result.labels?.[lang],origin=result.origins?.[lang];
      if(typeof value==='string'&&value.length<=80&&core().isSafeLabel(value)&&origins.has(origin)){labels[lang]=value;provenance[lang]=origin;}
    }
    return {labels,origins:provenance,unresolved:targets.filter(lang=>!Object.hasOwn(labels,lang))};
  }
  const originLabel=(origin,lang)=>t(origin==='manual'?'manual':origin==='provider'?'provider':origin==='preserved'?'preserved':origins.has(origin)?'glossary':'unresolved',lang);
  const el=(tag,cls='',text='')=>{const item=root.document.createElement(tag);if(cls)item.className=cls;if(text)item.textContent=text;return item;};
  const button=(text,act,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=act;return b;};
  const field=(text,input)=>{const label=el('label','wf-lt-field');label.append(el('span','',text),input);return label;};
  function glyph(name){
    const shell=el('span','wf-lt-symbol');
    shell.setAttribute('aria-hidden','true');
    if(root.WFLabelBusinessIcons)shell.innerHTML=root.WFLabelBusinessIcons.svg(name);
    else shell.textContent='◇';
    return shell;
  }
  function icon(domain){return glyph(domain==='translate'?'languages':core().iconForDomain(domain));}
  function labelIcon(settings,sourceLanguage,text){return glyph(core().iconForLabel({settings,sourceLanguage,text}));}
  function languageButtons(value,onChange,title){
    const group=el('div','wf-lt-languages');group.setAttribute('role','group');group.setAttribute('aria-label',title);
    for(const lang of languages){const b=button(names[lang],()=>{set(lang);onChange(lang);});b.lang=lang;b.dataset.lang=lang;group.append(b);}
    function set(selected){for(const b of group.children)b.setAttribute('aria-pressed',String(b.dataset.lang===selected));}
    set(value);return {group,set};
  }
  function errorWord(error){
    const code=error?.publicCode||error?.code||error?.message;
    return code==='CONFLICT'?'changed':code==='RATE_LIMITED'||error?.index===1?'limit':code==='INVALID_REQUEST'?'invalid':'failure';
  }
  function mount(host,{language=locale,request,scope,status:load=()=>request('status',{}),onSaved=()=>{}}){
    let alive=true,generation=0,openedScope='',settings=null,previewId=0;
    const lang=()=>typeof language==='function'?language():language;
    const panel=el('details','wf-lt-panel'),summary=el('summary','wf-lt-summary'),heading=el('strong','',t('title',lang()));
    summary.append(icon('translate'),heading);panel.append(summary);host.append(panel);
    const content=el('div','wf-lt-content');panel.append(content);
    function current(ticket,key){return alive&&panel.open&&panel.isConnected&&generation===ticket&&scope()===key&&!!key;}
    async function open(){
      const ticket=++generation,key=scope();openedScope=key;settings=null;previewId++;
      content.replaceChildren(el('p','wf-lt-note',t('waiting',lang())));
      if(!key){panel.open=false;content.replaceChildren();return;}
      try{const result=statusValue(await load());if(current(ticket,key)){settings=result;editor(ticket,key);}}
      catch{if(current(ticket,key))content.replaceChildren(el('p','wf-lt-note',t('failure',lang())),button(t('reload',lang()),open));}
    }
    function editor(ticket,key){
      const L=k=>t(k,lang()),draft=structuredClone(configuration(settings)),form=el('form','wf-lt-form'),controls=el('fieldset','wf-lt-controls');
      const domains=el('div','wf-lt-domains'),custom=el('input');custom.maxLength=80;custom.value=draft.customDomainName;custom.dir='auto';
      const customWrap=field(L('customName'),custom),section=el('fieldset','wf-lt-section');section.append(el('legend','',L('industry')),domains,customWrap);
      function pick(domain){draft.domain=domain;customWrap.hidden=domain!=='custom';for(const b of domains.children)b.setAttribute('aria-pressed',String(b.dataset.domain===domain));}
      for(const domain of core().DOMAINS){const b=button('',()=>pick(domain));b.dataset.domain=domain;b.append(icon(domain),el('span','',L(domain)));domains.append(b);}pick(draft.domain);
      const switcher=el('input');switcher.type='checkbox';switcher.checked=draft.onlineEnabled;switcher.disabled=!settings.providerConfigured&&!draft.onlineEnabled;
      const online=el('label','wf-lt-switch');online.append(switcher,el('strong','',L('online')));
      const provider=el('div','wf-lt-online');provider.append(online,el('small','',L(settings.providerConfigured?'configured':'missing')),el('p','wf-lt-note',L('onlineHint')));
      const dict=el('details','wf-lt-glossary'),dictTitle=el('summary','',L('dictionary')),terms=el('div','wf-lt-terms');
      dict.append(dictTitle,el('p','wf-lt-note',L('dictionaryHint')),terms);
      function addRow(term,focus=false){
        const row=el('fieldset','wf-lt-term'),legend=el('legend','',L('dictionary')),inputs={};row.append(legend);
        for(const l of languages){const input=el('input');input.value=term.labels[l]||'';input.dir='auto';input.lang=l;input.maxLength=80;input.oninput=()=>{if(input.value.trim())term.labels[l]=input.value.trim();else delete term.labels[l];};inputs[l]=input;row.append(field(names[l],input));}
        row.append(button(L('remove'),()=>{draft.glossary=draft.glossary.filter(item=>item!==term);row.remove();add.disabled=draft.glossary.length>=32;}));terms.append(row);if(focus)inputs[lang()].focus();
      }
      const add=button(L('add'),()=>{if(draft.glossary.length>=32)return;const term={id:root.crypto.randomUUID(),labels:{}};draft.glossary.push(term);addRow(term,true);add.disabled=draft.glossary.length>=32;});
      add.disabled=draft.glossary.length>=32;dict.append(add);for(const term of draft.glossary)addRow(term);
      const keep=el('textarea');keep.rows=2;keep.maxLength=32*81;keep.dir='auto';keep.value=draft.protectedTerms.join('\n');
      const protectedWrap=field(L('protected'),keep);protectedWrap.append(el('small','wf-lt-note',L('protectedHint')));
      const feedback=el('p','wf-lt-status');feedback.setAttribute('role','status');
      const save=el('button','wf-lt-primary',L('save'));save.type='submit';
      controls.append(section,provider,dict,protectedWrap,save);form.append(controls,feedback);
      form.onsubmit=async ev=>{
        ev.preventDefault();if(!current(ticket,key)||controls.disabled)return;
        draft.customDomainName=draft.domain==='custom'?custom.value.trim():'';
        draft.onlineEnabled=switcher.checked;draft.protectedTerms=keep.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
        if(!core().validateSettings(draft)){feedback.textContent=L('invalid');return;}
        controls.disabled=true;feedback.textContent=L('waiting');
        try{const result=statusValue(await request('configure',{expectedRevision:settings.revision,...draft},()=>current(ticket,key)));if(!current(ticket,key))return;previewId++;settings=result;onSaved(result);if(current(ticket,key)){editor(ticket,key);content.querySelector('.wf-lt-status').textContent=L('saved');}}
        catch(err){if(current(ticket,key)){feedback.textContent=L(errorWord(err));if(errorWord(err)==='changed')feedback.append(button(L('reload'),open));}}
        finally{controls.disabled=false;}
      };
      const preview=el('details','wf-lt-preview'),sample=el('input');sample.maxLength=80;sample.dir='auto';let from=lang();
      const output=el('div','wf-lt-results');output.setAttribute('role','status');
      const selector=languageButtons(from,l=>{from=l;previewId++;output.replaceChildren();},L('source'));
      const run=button(L('submit'),async()=>{
        if(!current(ticket,key))return;
        const seq=++previewId,text=sample.value.trim(),model=settings,targets=languages.filter(l=>l!==from);
        output.replaceChildren();if(!core().isSafeLabel(text)){output.textContent=L('invalid');return;}
        output.textContent=L('waiting');const live=()=>seq===previewId&&current(ticket,key)&&preview.open&&model===settings;
        try{const values=await suggest(model,from,text,targets,request,live);if(live()){const sampleLabel=el('div','wf-lt-preview-label');sampleLabel.append(labelIcon(model,from,text),el('bdi','',text));output.replaceChildren(sampleLabel);for(const l of targets){const line=el('div');const value=el('bdi','',values.labels[l]||'—');value.lang=l;line.append(el('small','',names[l]),value,el('small','',originLabel(values.origins[l],lang())));output.append(line);}}}
        catch(err){if(live())output.textContent=L(errorWord(err));}
      });
      sample.oninput=()=>{previewId++;output.replaceChildren();};preview.ontoggle=()=>{if(!preview.open){previewId++;output.replaceChildren();}};
      preview.append(el('summary','',L('example')),field(L('example'),sample),el('span','wf-lt-label',L('source')),selector.group,run,output);
      content.replaceChildren(el('p','wf-lt-note',L('intro')),form,preview);
    }
    panel.ontoggle=()=>{if(panel.open)open();else{generation++;settings=null;previewId++;content.replaceChildren();}};
    return {panel,refresh(){heading.textContent=t('title',lang());if(panel.open){if(openedScope!==scope()){panel.open=false;content.replaceChildren();}else open();}},dispose(){alive=false;generation++;panel.remove();}};
  }
  let mainView=null;
  function mainMount(){
    const host=root.document.getElementById('stab-language');if(!host||mainView)return;
    mainView=mount(host,{scope:identity,request:mainRequest,status:()=>mainStatus(true),onSaved:value=>{pending=null;cached={key:identity(),value};changed();}});
    mainView.panel.hidden=!identity();session();
  }
  let lastScope=null;
  function session(){
    const next=identity();if(mainView)mainView.panel.hidden=!next;
    if(lastScope===next)return;lastScope=next;pending=null;cached=null;
    mainView?.refresh();changed();
    if(next&&core())mainStatus().then(()=>{if(identity()===next)changed();}).catch(()=>{});

  }
  function mountAdmin(host,{workspaceId,request,scope,language}){return mount(host,{language,scope,request:(action,payload)=>request('labels.'+action,{...payload,workspaceId})});}
  function display(field,original,target){
    if(!['galleryDescription','materialCategory','productDescription'].includes(field)||!core()||typeof original!=='string'||!core().isSafeLabel(original)||!languages.includes(target))return original;
    const settings=fallback();
    // A short legacy field has no recorded source language. Require unanimous
    // matching non-identity glossary readings, and always retain the original data.
    const readings=new Set();
    const asTarget=core().resolve({settings,sourceLanguage:target,text:original,targets:languages.filter(l=>l!==target)});
    if(Object.keys(asTarget.labels).length)readings.add(original);
    for(const sourceLanguage of languages){if(sourceLanguage===target)continue;const result=core().resolve({settings,sourceLanguage,text:original,targets:[target]});if(result.labels[target])readings.add(result.labels[target]);}
    return readings.size===1?[...readings][0]:original;
  }
  root.WFLabelTranslationUI=Object.freeze({mountAdmin,identity:scopeKey,status:mainStatus,editPolicy,fallback,suggest:(s,l,v,targets,live)=>suggest(s,l,v,targets,mainRequest,live),
    languageButtons,labelIcon,originLabel,display,word:t,languageNames:names,errorWord});
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',mainMount,{once:true});else mainMount();
  for(const ev of ['wf-cloud-session-change','wf-account-access-change'])root.addEventListener(ev,session);
  new MutationObserver(()=>{mainMount();mainView?.refresh();session();}).observe(root.document.documentElement,{attributes:true,attributeFilter:['lang']});
})(window);
