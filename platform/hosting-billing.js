(() => {
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const words={
    title:['موعد دفع الاستضافة','Hosting payment reminder','Barındırma ödeme hatırlatıcısı','Rappel de paiement de l’hébergement','Напоминание об оплате хостинга'],
    intro:['انقل تاريخ الدفع من فاتورة Supabase. يظهر التذكير في الرئيسية لتجهيز رصيد البطاقة.','Enter the payment date from your Supabase invoice. The reminder appears on Home so you can fund your card in time.','Supabase faturanızdaki ödeme tarihini girin. Kart bakiyenizi zamanında hazırlamanız için hatırlatma ana sayfada görünür.','Indiquez la date de paiement figurant sur votre facture Supabase. Le rappel s’affiche dans l’accueil pour vous permettre d’approvisionner votre carte.','Введите дату платежа из счёта Supabase. Напоминание на главной поможет вовремя пополнить карту.'],
    due:['تاريخ الدفع في الفاتورة','Invoice payment date','Faturadaki ödeme tarihi','Date de paiement de la facture','Дата платежа по счёту'],
    amount:['المبلغ المتوقع (اختياري)','Expected amount (optional)','Beklenen tutar (isteğe bağlı)','Montant prévu (facultatif)','Ожидаемая сумма (необязательно)'],
    currency:['رمز العملة','Currency code','Para birimi kodu','Code de devise','Код валюты'],
    lead:['التذكير قبل الموعد بأيام','Remind me this many days ahead','Kaç gün önce hatırlatılsın','Nombre de jours de préavis','За сколько дней напомнить'],
    save:['حفظ التذكير','Save reminder','Hatırlatmayı kaydet','Enregistrer le rappel','Сохранить напоминание'],
    saved:['حُفظ التذكير.','Reminder saved.','Hatırlatma kaydedildi.','Rappel enregistré.','Напоминание сохранено.'],
    empty:['لم يُحدد موعد الدفع بعد.','No payment date set yet.','Ödeme tarihi henüz girilmedi.','Aucune date de paiement enregistrée.','Дата платежа ещё не задана.'],
    scheduled:['موعد الدفع المسجّل','Scheduled payment','Kayıtlı ödeme tarihi','Paiement prévu','Платёж запланирован'],
    prepare:['جهّز رصيد البطاقة','Prepare your card balance','Kart bakiyenizi hazırlayın','Prévoyez le solde sur votre carte','Пополните карту к дате платежа'],
    today:['موعد الدفع اليوم','Payment is due today','Ödeme günü bugün','Paiement prévu aujourd’hui','Дата платежа сегодня'],
    past:['انقضى الموعد المسجّل. راجع الفاتورة.','The recorded date has passed. Check your invoice.','Kayıtlı tarih geçti. Faturanızı kontrol edin.','La date enregistrée est passée. Vérifiez votre facture.','Указанная дата прошла. Проверьте счёт.'],
    source:['أدخل المؤسس هذا التاريخ من الفاتورة. يُحسب موعد التذكير بحسب تاريخ إسطنبول.','Date entered by the founder from an invoice. Reminder days follow Istanbul time.','Tarih, kurucu tarafından faturadan girildi. Hatırlatma İstanbul tarihine göre hesaplanır.','Date saisie par le fondateur à partir d’une facture. Le rappel suit la date à Istanbul.','Дата введена основателем по счёту. Напоминание рассчитывается по стамбульскому времени.'],
    loading:['جارٍ قراءة التذكير…','Loading reminder…','Hatırlatma yükleniyor…','Chargement du rappel…','Загружаем напоминание…'],
    unavailable:['تعذّر التحقق من التذكير.','Could not verify the reminder.','Hatırlatma doğrulanamadı.','Impossible de vérifier le rappel.','Не удалось проверить напоминание.'],
    uncertain:['تعذّر تأكيد الحفظ. اقرأ آخر موعد مسجّل قبل إعادة المحاولة.','The change could not be confirmed. Check the saved reminder before retrying.','Değişiklik doğrulanamadı. Yeniden denemeden önce kayıtlı hatırlatmayı kontrol edin.','La modification n’a pas pu être confirmée. Vérifiez le rappel enregistré avant de réessayer.','Не удалось подтвердить изменение. Проверьте сохранённое напоминание перед новой попыткой.'],
    conflict:['تغيّر التذكير. اقرأ أحدث نسخة قبل التعديل.','The reminder changed. Load the latest version before editing.','Hatırlatma değişti. Düzenlemeden önce son sürümü yükleyin.','Le rappel a été modifié. Chargez la version actuelle avant de le modifier.','Напоминание изменилось. Загрузите актуальную версию перед редактированием.'],
    reload:['قراءة الموعد المحفوظ','Load saved reminder','Kayıtlı hatırlatmayı getir','Charger le rappel enregistré','Загрузить сохранённое напоминание'],
    invalid:['تحقّق من التاريخ وعدد الأيام. عند إدخال مبلغ، أضف رمز العملة من ثلاثة أحرف.','Check the date and lead time. If you enter an amount, include its three-letter currency code.','Tarihi ve gün sayısını kontrol edin. Tutar girdiyseniz üç harfli para birimi kodunu da girin.','Vérifiez la date et le préavis. Si vous indiquez un montant, ajoutez le code de devise à trois lettres.','Проверьте дату и число дней. Если указана сумма, добавьте трёхбуквенный код валюты.'],
    remove:['إزالة التذكير','Remove reminder','Hatırlatmayı kaldır','Supprimer le rappel','Удалить напоминание'],
    question:['إزالة تاريخ الدفع والتذكير المحفوظ؟','Remove the saved date and reminder?','Kayıtlı tarih ve hatırlatma kaldırılsın mı?','Supprimer la date et le rappel enregistrés ?','Удалить сохранённую дату и напоминание?'],
    cancel:['إلغاء','Cancel','Vazgeç','Annuler','Отмена'],
    stale:['تقدير قديم، راجع الفاتورة الحالية','Outdated estimate. Check the current invoice','Eski tahmin. Güncel faturayı kontrol edin','Estimation ancienne. Vérifiez la facture actuelle','Оценка устарела. Проверьте текущий счёт'],
    unverified:['تاريخ التحقق غير موثوق. راجع الفاتورة الحالية.','Unverified snapshot date. Check the current invoice.','Doğrulama tarihi güvenilir değil. Güncel faturayı kontrol edin.','Date de vérification incertaine. Consultez la facture actuelle.','Дата проверки недостоверна. Проверьте текущий счёт.'],
    exclusions:['حتى عند تفعيل سقف الإنفاق، قد تُحتسب تكاليف الحوسبة وحوسبة الفروع والإضافات التي اخترتها.','Compute, branch compute and optional add-ons you enable can still incur charges with the spend cap on.','Harcama sınırı açıkken de işlem gücü, dal işlem gücü ve seçtiğiniz eklentiler için ücret alınabilir.','Même avec le plafond activé, le calcul, y compris celui des branches, et les options souscrites peuvent être facturés.','Даже при включённом лимите возможна плата за вычисления, в том числе для веток, и подключённые дополнения.'],
    costGuide:['راجع ضوابط التكلفة في Supabase','Review Supabase cost controls','Supabase maliyet kontrollerini inceleyin','Consulter les contrôles des coûts Supabase','Как контролировать расходы в Supabase'],
    increase:['ارتفع تقدير الفاتورة. راجع استهلاك هذه الدورة الآن.','Invoice estimate increased. Review this cycle’s usage now.','Fatura tahmini yükseldi. Bu dönemin kullanımını şimdi inceleyin.','La facture estimée a augmenté. Vérifiez la consommation de cette période.','Оценка счёта выросла. Проверьте расход за этот период.'],
    previous:['التقدير السابق لهذه الدورة','Previous estimate this cycle','Bu dönem için önceki tahmin','Estimation précédente de cette période','Предыдущая оценка за этот период'],
    capOff:['سقف الإنفاق متوقف. راجع إعدادات الفوترة في Supabase.','Spend cap is off. Review billing settings in Supabase.','Harcama sınırı kapalı. Supabase faturalandırma ayarlarını kontrol edin.','Plafond désactivé. Vérifiez les paramètres de facturation dans Supabase.','Лимит расходов отключён. Проверьте настройки оплаты в Supabase.'],
    removed:['أُزيل التذكير.','Reminder removed.','Hatırlatma kaldırıldı.','Rappel supprimé.','Напоминание удалено.']
  };
  function node(tag,cls,text){
    const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
  }
  function day(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))return NaN;
    const time=Date.parse(value+'T00:00:00Z');
    return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value?time:NaN;
  }
  const dayMs=86400000,billingZone='Europe/Istanbul';
  const civilDate=new Intl.DateTimeFormat('en',{timeZone:billingZone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});
  function istanbulDate(instant){
    const fields=Object.fromEntries(civilDate.formatToParts(instant).map(part=>[part.type,part.value]));
    return fields.year.padStart(4,'0')+'-'+fields.month+'-'+fields.day;
  }
  const amountPattern=/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/;
  const invoiceCopy={
    ar:['تقدير فاتورة الاستضافة','تقدير شهري مبني على آخر دورة مؤكدة','تاريخ الفاتورة المتوقع','الإجمالي التقديري','قبل الضريبة','الضريبة التقديرية','سقف الإنفاق','مفعّل','متوقف','آخر تحقق من لوحة Supabase','دورة الفوترة','الخطة','تنبيه الفاتورة'],
    en:['Hosting invoice estimate','Monthly projection from the last verified cycle','Expected invoice date','Estimated total','Subtotal','Estimated tax','Spend cap','On','Off','Last verified in Supabase Dashboard','Billing period','Plan','Invoice reminder'],
    tr:['Tahmini barındırma faturası','Son doğrulanan dönemden aylık tahmin','Beklenen fatura tarihi','Tahmini toplam','Ara toplam','Tahmini vergi','Harcama sınırı','Açık','Kapalı','Supabase panelinde son doğrulama','Fatura dönemi','Plan','Fatura hatırlatıcısı'],
    fr:['Estimation de la facture','Projection mensuelle du dernier cycle vérifié','Date de facture prévue','Total estimé','Sous-total','Taxe estimée','Plafond de dépenses','Activé','Désactivé','Dernière vérification dans le tableau de bord Supabase','Période de facturation','Forfait','Rappel de facture'],
    ru:['Оценка счёта за хостинг','Месячный прогноз по последнему проверенному периоду','Ожидаемая дата счёта','Расчётная сумма','Без налога','Расчётный налог','Лимит расходов','Включён','Выключен','Последняя проверка в панели Supabase','Расчётный период','Тариф','Напоминание о счёте']
  };
  const providerModel=m=>m?.source==='supabase-dashboard'||m?.source==='monthly-projection';
  // A read of the stored projection does not refresh the provider's own timestamp.
  function providerTime(value){
    if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value)||
      !Number.isFinite(day(value.slice(0,10))))return NaN;
    return Date.parse(value);
  }
  const decimalAmount=x=>(typeof x==='string'||typeof x==='number')&&amountPattern.test(String(x));
  // The provider RPC supplies this pair only for the same cycle and currency.
  function priorEstimate(b,verified){
    const previous=providerTime(b.previousVerifiedAt);
    if(b.source!=='supabase-dashboard'||!(previous<verified)||typeof b.previousAmount!=='string'||
       !decimalAmount(b.previousAmount)||Number(b.previousAmount)>=Number(b.amount))return null;
    return {amount:Number(b.previousAmount),time:previous};
  }
  function valid(b){
    if(!b||b.provider!=='Supabase'||b.timeZone!==billingZone||!Number.isSafeInteger(b.revision)||b.revision<0||!Number.isInteger(b.remindDays)||b.remindDays<0||b.remindDays>365||
      !Number.isFinite(day(b.serverDate))||typeof b.checkedAt!=='string'||!Number.isFinite(Date.parse(b.checkedAt))||istanbulDate(Date.parse(b.checkedAt))!==b.serverDate)return false;
    if(b.dueDate===null)return b.source===null&&b.daysRemaining===null&&b.amount===null&&b.currency===null;
    if(!Number.isFinite(day(b.dueDate))||b.daysRemaining!==(day(b.dueDate)-day(b.serverDate))/dayMs)return false;
    if(providerModel(b))return decimalAmount(b.amount)&&typeof b.currency==='string'&&/^[A-Z]{3}$/.test(b.currency)&&b.estimatedAmount===true;
    return b.source==='manual-invoice'&&
      ((b.amount===null&&b.currency===null)||(typeof b.amount==='string'&&amountPattern.test(b.amount)&&typeof b.currency==='string'&&/^[A-Z]{3}$/.test(b.currency)));
  }
  function decimal(raw){
    return raw.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[,٫]/g,'.');
  }
  function mount({settings,home,request,language='ar'}){
    if(!settings||!home||typeof request!=='function')return;
    const lang=languages.includes(language)?language:'ar',t=key=>words[key][languages.indexOf(lang)];
    const w=invoiceCopy[lang];
    const section=node('section','platform-hosting-billing'),title=node('h3','',t('title')),provider=node('span','hosting-billing-provider','Supabase');
    title.tabIndex=-1;const heading=node('div','hosting-billing-heading');heading.append(title,provider);
    const summary=node('p','hosting-billing-summary',t('loading')),source=node('p','hosting-billing-help');
    const intro=node('p','hosting-billing-help',t('intro')),form=node('form','hosting-billing-form');form.noValidate=true;
    const fields=node('fieldset','hosting-billing-fields');fields.disabled=true;
    function field(key,type){
      const label=node('label','hosting-billing-field',t(key)),input=node('input');
      input.type=type;input.name=key;input.autocomplete='off';label.append(input);fields.append(label);return input;
    }
    const due=field('due','date'),lead=field('lead','number'),amount=field('amount','text'),currency=field('currency','text');
    due.required=true;due.max='9999-12-31';lead.min='0';lead.max='365';lead.step='1';lead.required=true;
    amount.inputMode='decimal';amount.maxLength=16;amount.dir='ltr';currency.maxLength=3;currency.dir='ltr';currency.placeholder='USD';currency.autocapitalize='characters';currency.spellcheck=false;
    const actions=node('div','hosting-billing-actions');
    function button(key,style){const b=node('button',style,t(key));b.type='button';return b;}
    const save=button('save','hosting-billing-primary'),remove=button('remove',''),reload=button('reload','');save.type='submit';actions.append(save,remove,reload);reload.hidden=remove.hidden=true;
    const confirm=node('div','hosting-billing-confirm'),yes=button('remove',''),cancel=button('cancel','');confirm.hidden=true;
    confirm.append(node('p','',t('question')),yes,cancel);
    const status=node('p','hosting-billing-feedback');status.setAttribute('role','status');
    const facts=node('dl','hosting-invoice-facts');
    const costs=node('p','hosting-billing-help',t('exclusions')),guide=node('a','hosting-billing-help',t('costGuide'));
    guide.href='https://supabase.com/docs/guides/platform/cost-control';guide.target='_blank';guide.rel='noopener noreferrer';
    costs.append(' ',guide);costs.hidden=true;
    const warning=node('p','hosting-billing-summary');warning.hidden=true;warning.setAttribute('aria-live','polite');
    form.append(fields,actions,confirm,status);section.append(heading,intro,warning,summary,source,facts,costs,form);settings.append(section);
    const cue=node('a','hosting-billing-cue'),cueTitle=node('strong','','Supabase · '+t('title')),cueText=node('span','',t('loading'));
    cue.href='#settings';cue.append(cueTitle,cueText);home.append(cue);
    cue.addEventListener('click',()=>setTimeout(()=>{if(section.isConnected){title.focus({preventScroll:true});section.scrollIntoView({block:'start'});}},0));
    let model=null,anchor=0,dirty=false,busy=false,disposed=false,blocked=false,timer,guideCard=null;
    const dateFormat=new Intl.DateTimeFormat(lang,{dateStyle:'medium',calendar:'gregory',timeZone:'UTC'});
    const stampFormat=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short',timeZone:billingZone});
    const stampAt=time=>stampFormat.format(time)+' · Istanbul';
    const relative=new Intl.RelativeTimeFormat(lang,{numeric:'always'});
    function warn(messages=[]){
      const text=messages.join(' ');
      warning.hidden=!text;
      if(warning.textContent!==text)warning.textContent=text;
    }
    function mirror(){
      home.dispatchEvent(new Event('wow-admin-notices-changed'));
      if(!guideCard)return;
      guideCard.replaceChildren(node('h5','',w[12]),node('p','',cueText.textContent));
      if(facts.children.length)guideCard.append(facts.cloneNode(true));
      if(!costs.hidden)guideCard.append(costs.cloneNode(true));
      else if(!source.hidden)guideCard.append(node('p','hosting-billing-help',source.textContent));
    }
    function render(){
      clearTimeout(timer);
      if(!model)return;
      facts.replaceChildren();const auto=providerModel(model);
      form.hidden=intro.hidden=auto;
      costs.hidden=!auto;delete cue.dataset.reading;delete section.dataset.reading;
      if(!model.dueDate){warn();cue.dataset.state=section.dataset.state='unset';cueText.textContent=summary.textContent=t('empty');source.hidden=true;mirror();return;}
      const now=Date.parse(model.checkedAt)+Math.max(0,performance.now()-anchor);
      const verified=auto?providerTime(model.verifiedAt):NaN;
      const unknown=auto&&(!Number.isFinite(verified)||verified>Date.parse(model.checkedAt)+60000);
      const stale=auto&&!unknown&&now-verified>dayMs;
      if(auto)cue.dataset.reading=section.dataset.reading=unknown?'unverified':stale?'stale':'estimate';
      const remaining=(day(model.dueDate)-day(istanbulDate(now)))/dayMs;
      const current=auto&&!unknown&&!stale;
      const previous=current&&remaining>=0?priorEstimate(model,verified):null;
      const messages=[];
      if(previous)messages.push(t('increase'));
      if(current&&model.spendCapEnabled===false)messages.push(t('capOff'));
      warn(messages);
      if(!document.hidden)timer=setTimeout(()=>{
        if(auto&&readable()&&istanbulDate(now)!==istanbulDate(Date.parse(model.checkedAt)+Math.max(0,performance.now()-anchor)))void refresh();
        else render();
      },60000-(now%60000));
      const state=remaining<0?'past':remaining===0?'today':remaining<=model.remindDays?'prepare':'scheduled';
      cue.dataset.state=section.dataset.state=state;
      const parts=[auto?(state==='prepare'&&!unknown&&!stale?t('prepare'):w[2]):t(state),dateFormat.format(new Date(day(model.dueDate)))];
      if(remaining!==0)parts.push(relative.format(remaining,'day'));else if(auto)parts.push(new Intl.RelativeTimeFormat(lang,{numeric:'auto'}).format(0,'day'));
      if(model.amount!==null&&!unknown&&(!stale||Number(model.amount)>0))parts.push(new Intl.NumberFormat(lang,{style:'currency',currency:model.currency,currencyDisplay:'code',minimumFractionDigits:0,maximumFractionDigits:3}).format(Number(model.amount)));
      cueText.textContent=summary.textContent=parts.join(' · ');source.textContent=t('source');source.hidden=false;
      if(auto){
        const money=new Intl.NumberFormat(lang,{style:'currency',currency:model.currency,maximumFractionDigits:3});
        function fact(label,value){if(value!=null)facts.append(node('dt','',label),node('dd','',value));}
        if(unknown){
          source.textContent=t('unverified');cueText.textContent=source.textContent+' · '+summary.textContent;
          mirror();return;
        }
        const stamp=stampAt(verified);
        const projection=model.source==='monthly-projection'?w[1]:w[0];
        source.textContent=stale?[t('stale'),stamp,projection].join(' · '):projection;
        fact(w[9],stamp);fact(w[11],model.plan);
        if(Number.isFinite(day(model.periodStart))&&Number.isFinite(day(model.periodEnd)))fact(w[10],[model.periodStart,model.periodEnd].map(d=>dateFormat.format(day(d))).join(' – '));
        if(!stale||Number(model.amount)>0){
          if(decimalAmount(model.subtotal))fact(w[4],money.format(Number(model.subtotal)));
          if(decimalAmount(model.estimatedTax))fact(w[5],money.format(Number(model.estimatedTax)));
          fact(w[3],money.format(Number(model.amount)));
          if(previous)fact(t('previous'),money.format(previous.amount)+' · '+stampAt(previous.time));
        }
        if(!stale&&typeof model.spendCapEnabled==='boolean')fact(w[6],w[model.spendCapEnabled?7:8]);
        cueText.textContent=[...messages,source.textContent,summary.textContent].join(' · ');
      }
      mirror();
    }
    function controls(){
      fields.disabled=busy||!model||blocked||providerModel(model);save.disabled=fields.disabled;remove.hidden=!model?.dueDate||blocked;remove.disabled=busy;
      reload.disabled=busy;yes.disabled=cancel.disabled=busy;
      currency.disabled=!amount.value.trim();section.setAttribute('aria-busy',String(busy));
    }
    function populate(data){
      model=data;anchor=performance.now();dirty=blocked=false;
      // Never expose a provider estimate as an editable invoice if a later refresh fails.
      if(providerModel(data))due.value=lead.value=amount.value=currency.value='';
      else{
        due.value=data.dueDate||'';lead.value=String(data.remindDays);
        amount.value=data.amount||'';currency.value=data.currency||'';
      }
      confirm.hidden=reload.hidden=true;render();
    }
    async function run(action,payload={},preserveDraft=false){
      if(busy||disposed)return false;busy=true;controls();
      try{
        const reply=await request('hostingBilling.'+action,payload);
        if(disposed)return;
        if(!valid(reply?.billing))throw Error('INVALID_RESPONSE');
        if(preserveDraft){
          if(reply.billing.revision!==model?.revision||providerModel(reply.billing))throw Object.assign(Error('CONFLICT'),{code:'CONFLICT'});
          model=reply.billing;anchor=performance.now();render();
        }else{
          populate(reply.billing);status.textContent=action==='save'?t('saved'):action==='clear'?t('removed'):'';
        }
        return true;
      }catch(error){
        if(disposed)return false;
        blocked=true;reload.hidden=false;confirm.hidden=true;
        clearTimeout(timer);model=null;source.hidden=costs.hidden=true;facts.replaceChildren();form.hidden=false;cue.dataset.state=section.dataset.state='unavailable';
        warn();delete cue.dataset.reading;delete section.dataset.reading;
        cueText.textContent=summary.textContent=t('unavailable');
        mirror();
        const code=error?.publicCode||error?.code;
        if(['ACCESS_DENIED','AUTH_REQUIRED','SESSION_EXPIRED','SESSION_REVOKED'].includes(code)){
          due.value=lead.value=amount.value=currency.value='';dirty=false;
        }
        status.textContent=t(code==='CONFLICT'?'conflict':action==='get'?'unavailable':'uncertain');
        return false;
      }finally{if(!disposed){busy=false;controls();}}
    }
    form.addEventListener('input',()=>{dirty=true;confirm.hidden=true;controls();});
    form.addEventListener('submit',event=>{
      event.preventDefault();if(!model||busy||blocked||providerModel(model))return;
      const value=decimal(amount.value),code=currency.value.trim().toUpperCase(),days=Number(lead.value);
      if(!Number.isFinite(day(due.value))||!lead.value||!Number.isInteger(days)||days<0||days>365||(value&&(!amountPattern.test(value)||!/^[A-Z]{3}$/.test(code)))){
        status.textContent=t('invalid');return;
      }
      void run('save',{expectedRevision:model.revision,dueDate:due.value,remindDays:days,amount:value||null,currency:value?code:null});
    });
    remove.addEventListener('click',()=>{confirm.hidden=false;cancel.focus();});
    cancel.addEventListener('click',()=>{confirm.hidden=true;remove.focus();});
    yes.addEventListener('click',()=>{if(model&&!busy&&!blocked&&!providerModel(model))void run('clear',{expectedRevision:model.revision});});
    reload.addEventListener('click',()=>run('get'));
    // Never replace an edit, repeat a write, or dismiss a confirmation in the background.
    function refresh(){
      if(disposed||busy||dirty||!confirm.hidden||form.contains(document.activeElement))return false;
      return run('get');
    }
    const readable=()=>!disposed&&!document.hidden&&navigator.onLine!==false&&
      [home,section,guideCard].some(view=>view?.isConnected&&!view.closest('[hidden],[inert]'));
    const visible=()=>{
      if(!readable()||busy||!confirm.hidden)return;
      if(dirty){if(model&&!blocked)void run('get',{},true);}
      else void refresh();
    };
    const resumeRead=()=>{if(readable())void refresh();};
    const poll=setInterval(resumeRead,10*60*1000);
    window.addEventListener('online',resumeRead);
    const resumed=event=>{if(event.persisted)visible();};
    document.addEventListener('visibilitychange',visible);window.addEventListener('pageshow',resumed);
    source.hidden=true;void run('get');
    return {refresh,notice(){
      if(!model)return cue.dataset.state==='unavailable'?{unavailable:true}:null;
      if(!model.dueDate)return null;
      const now=Date.parse(model.checkedAt)+Math.max(0,performance.now()-anchor);
      return {days:(day(model.dueDate)-day(istanbulDate(now)))/dayMs,due:model.dueDate,projected:providerModel(model),risk:!warning.hidden,text:cueText.textContent};
    },attachGuide(host){guideCard?.remove();guideCard=node('section','hosting-invoice-guide');host.append(guideCard);mirror();},dispose(){disposed=true;clearTimeout(timer);clearInterval(poll);window.removeEventListener('online',resumeRead);document.removeEventListener('visibilitychange',visible);window.removeEventListener('pageshow',resumed);model=null;section.remove();cue.remove();guideCard?.remove();}};
  }
  window.WFHostingBilling=Object.freeze({mount,valid,providerTime});
})();
