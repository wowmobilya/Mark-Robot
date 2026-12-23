/* Owner-only review step for the existing WOW Robot dialog. No model text dispatches a write. */
(function(root){
  'use strict';
  const labels={
    menu:['أوامر المحاسبة','Accounting actions','Muhasebe işlemleri','Comptabilité','Бухгалтерия'],
    sale:['فاتورة بيع آجلة','Credit sale','Vadeli satış','Vente à crédit','Продажа в кредит'],
    purchase:['شراء مدفوع للمورّد','Paid purchase','Ödenmiş alış','Achat payé','Оплаченная покупка'],
    receipt:['سند قبض','Receipt','Tahsilat','Encaissement','Приход'],
    payment:['سند صرف','Payment','Ödeme','Décaissement','Расход'],
    transfer:['تحويل بين صندوقين','Cash transfer','Kasa transferi','Virement entre caisses','Между кассами'],
    statement:['كشف حساب','Account statement','Hesap ekstresi','Relevé de compte','Выписка'],
    recipient:['الحساب','Account','Hesap','Compte','Счёт'],
    amount:['المبلغ','Amount','Tutar','Montant','Сумма'],
    box:['الصندوق','Cashbox','Kasa','Caisse','Касса'],
    from:['من صندوق','From','Çıkış kasası','De','Из кассы'],
    toBox:['إلى صندوق','To','Giriş kasası','Vers','В кассу'],
    note:['ملاحظة','Note','Not','Note','Примечание'],
    total:['الإجمالي','Total','Toplam','Total','Итого'],
    choose:['حدّد العملية أو قل طلبك كاملًا.','Choose an action or say the full request.','İşlem seçin veya isteğinizi söyleyin.','Choisissez une opération ou dictez la demande.','Выберите операцию или скажите запрос.'],
    person:['قل اسم الحساب، مثل «الزبون أحمد».','Say the account name.','Hesap adını söyleyin.','Précisez le compte.','Назовите счёт.'],
    vendor:['مين المورّد؟ قل «المورّد» وبعدها اسمه.','Say the supplier name.','Tedarikçi adını söyleyin.','Indiquez le fournisseur.','Назовите поставщика.'],
    item:['قل الصنف والعدد وسعر القطعة، مثل «طاولتين بسعر 75 دولار».','Specify item, quantity and unit price.','Ürün, adet ve birim fiyatı belirtin.','Précisez article, quantité et prix unitaire.','Назовите товар, количество и цену.'],
    qty:['كم قطعة؟ قل «الكمية» والعدد.','What quantity?','Kaç adet?','Quelle quantité ?','Сколько единиц?'],
    price:['كم سعر القطعة؟ قل «السعر» والمبلغ.','What is the unit price?','Birim fiyat nedir?','Quel prix unitaire ?','Какая цена?'],
    value:['قل المبلغ والعملة.','Specify amount and currency.','Tutarı ve para birimini söyleyin.','Précisez montant et devise.','Укажите сумму и валюту.'],
    unit:['شو العملة؟ قل «دولار» أو «ليرة تركية» مثلًا.','Which currency?','Hangi para birimi?','Quelle devise ?','Какая валюта?'],
    pickBox:['شو اسم الصندوق؟ قل «الصندوق» وبعدها الاسم.','Name the cashbox.','Kasayı belirtin.','Précisez la caisse.','Назовите кассу.'],
    source:['من أي صندوق؟ قل «من صندوق» وبعدها الاسم.','Which source cashbox?','Hangi kasadan?','Depuis quelle caisse ?','Из какой кассы?'],
    target:['لأي صندوق؟ قل «إلى صندوق» وبعدها الاسم.','Name the receiving cashbox.','Hangi kasaya?','Vers quelle caisse ?','В какую кассу?'],
    cancel:['إلغاء الطلب','Cancel','İptal','Annuler','Отменить'],
    cancelled:['ألغيت الطلب.','Request cancelled.','İptal edildi.','Demande annulée.','Операция отменена.'],
    review:['مراجعة الطلب','Review request','İncele','Vérifier','Проверить'],
    wait:['ارجع للتطبيق لمراجعة التفاصيل والتأكيد.','Return to review and confirm.','İşlemi onaylamak için uygulamaya dönün.','Revenez pour vérifier et confirmer.','Вернитесь для подтверждения.'],
    check:['عم أتحقّق من بيانات الشركة…','Checking company data…','Şirket kontrol ediliyor…','Vérification des données…','Проверяем данные…'],
    verify:['راجع البيانات ثم أكّد العملية من البطاقة.','Review the details, then confirm on the card.','Bilgileri inceleyin ve karttan onaylayın.','Vérifiez et confirmez sur la fiche.','Проверьте данные и подтвердите в карточке.'],
    confirm:['تأكيد التسجيل','Confirm posting','Kaydı onayla','Confirmer la saisie','Подтвердить запись'],
    reveal:['تأكيد عرض الكشف','Confirm and view','Ekstreyi göster','Afficher le relevé','Показать выписку'],
    denied:['يلزم حساب مالك نشط مع صلاحية المحاسبة واتصال بالخادم.','An online owner account with accounting access is required.','Muhasebe yetkili sahip hesabı ve internet gerekli.','Accès propriétaire à la comptabilité et connexion requis.','Нужен онлайн-доступ владельца к бухгалтерии.'],
    clarify:['ما غيّرت الطلب. حدّد الحقل والقيمة أو اضغط مراجعة الطلب.','No changes. Specify a field and value or review.','Değişiklik yok. Alan ve değeri belirtin.','Aucun changement. Précisez champ et valeur.','Без изменений. Укажите поле и значение.'],
    retry:['تعذّر التحقق. راجع البيانات وأعد المحاولة.','Could not verify. Check and retry.','Bilgileri kontrol edip tekrar deneyin.','Vérifiez les données et réessayez.','Проверьте данные и повторите.'],
    saved:['تم التسجيل','Recorded','Kaydedildi','Enregistré','Записано'],
    busy:['بانتظار تأكيد الخادم…','Waiting for receipt…','Sunucu onayı bekleniyor…','En attente de confirmation…','Ожидание подтверждения…'],
    uncertain:['ما وصل إيصال. راجع السجل قبل إعادة المحاولة.','No receipt. Check the ledger before retrying.','Onay yok. Tekrarlamadan önce kayıtları kontrol edin.','Pas de reçu. Vérifiez le registre avant de réessayer.','Нет подтверждения. Сначала проверьте журнал.'],
    repeated:['سبق تسجيل هذا الطلب. راجع السجل.','Already recorded. Check the ledger.','Bu işlem kaydedildi.','Opération déjà enregistrée.','Уже записано.'],
    shown:['الكشف جاهز. فيك تطلب عملية تانية.','Statement ready. You can continue.','Ekstre hazır.','Relevé disponible.','Выписка готова.'],
    back:['إنهاء المراجعة','Done','Bitti','Terminer','Готово'],
    stale:['تغيّرت البيانات. راجع الطلب من جديد.','Data changed. Review again.','Bilgiler değişti. Yeniden inceleyin.','Les données ont changé. Vérifiez à nouveau.','Данные изменились. Проверьте снова.']
  };
  const languageIndex=lang=>Math.max(0,['ar','en','tr','fr','ru'].indexOf(lang));
  const kinds=['sale','purchase','receipt','payment','transfer','statement'];
  const phrases=['أكّد فاتورة البيع','أكّد فاتورة الشراء','أكّد سند القبض','أكّد سند الصرف','أكّد الحوالة','أكّد عرض الكشف'];
  const normalize=v=>String(v).normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[.!؟،?]+$/u,'').trim().replace(/\s+/g,' ');
  const empty=kind=>({kind,recipient:'',currency:'',items:[],amount:'',box:'',toBox:'',text:''});
  function parse(text){
    if(typeof text!=='string'||text.length>400)return null;
    const s=normalize(text);
    if(/^(?:اوامر المحاسبه|اوامر المحاسبة|حركات المحاسبة|عمليات المحاسبة|accounting actions)$/u.test(s))return empty('menu');
    const parsed=root.WOWRobotSpeech?.parse(text);
    if(parsed&&kinds.includes(parsed.kind))return parsed;
    // Ambiguous financial dictation stays on the device for clarification.
    if(/^(?:(?:لو سمحت |يا واو |بدي |يا واو ربوت )?(?:(?:جهز|اعمل|سجل|ساوي|انشئ)(?:لي| لي)? )?(?:فاتور[ةه] (?:بيع|شراء)|دفع[ةه]|حوال[ةه]|سند (?:قبض|صرف)|كشف حساب)|حول \d|ادفع |اقبض )/u.test(s))return empty('menu');
    return null;
  }
  function missing(d){
    if(d.kind==='menu')return 'choose';
    if(d.kind!=='transfer'&&!d.recipient)return d.kind==='purchase'?'vendor':'person';
    if(d.kind==='statement')return '';
    if(['sale','purchase'].includes(d.kind)){
      if(!d.items.length||d.items.some(x=>!x.name))return 'item';
      if(d.items.some(x=>!x.qty))return 'qty';
      if(d.items.some(x=>!x.price))return 'price';
    }else if(!d.amount)return 'value';
    if(!d.currency)return 'unit';
    if(d.kind!=='sale'&&!d.box)return d.kind==='transfer'?'source':'pickBox';
    if(d.kind==='transfer'&&!d.toBox)return 'target';
    return '';
  }
  function node(tag,cls='',text=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=String(text??'');return n;
  }
  // Store only the digest and request UUID. An interrupted attempt must never
  // turn into a second posting because the review was rebuilt on focus.
  const memory=new Map();
  async function reserve(scope,prepared,draft){
    if(!scope||!prepared.intentKey)throw Error('MISSING_INTENT');
    const bytes=new TextEncoder().encode(JSON.stringify([scope,prepared.kind,prepared.intentKey]));
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
    const raw=JSON.stringify([scope,prepared.kind,draft.partyType,draft.recipient,draft.amount,draft.currency,draft.box,draft.toBox,draft.items,draft.text]);
    const command=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),n=>n.toString(16).padStart(2,'0')).join('');
    const key='wow.ledger.receipts.1';
    const log=()=>{
      const list=JSON.parse(root.localStorage.getItem(key)||'[]');
      if(!Array.isArray(list))throw Error('INVALID_RECEIPTS');
      return list.filter(a=>a&&typeof a.hash==='string'&&/^[a-f0-9-]{36}$/.test(a.id)&&(!a.ok||a.until>Date.now()));
    };
    const prev=memory.get(hash);
    const prior=log().find(x=>x.hash===hash)||(prev&&(!prev.ok||prev.until>Date.now())?prev:null);
    if(!prior&&log().some(a=>!a.ok&&a.command===command&&a.hash!==hash))
      throw Object.assign(Error('CHANGED_INTENT'),{code:'CHANGED_INTENT'});
    const entry=prior||{hash,command,id:crypto.randomUUID(),ok:false};
    function save(){
      const rest=log().filter(a=>a.hash!==hash);
      if(rest.length>=500)throw Error('RECEIPT_CAPACITY');
      root.localStorage.setItem(key,JSON.stringify([entry,...rest]));
      memory.set(hash,entry);
      for(const [k,v] of memory)if(v.ok&&v.until<Date.now())memory.delete(k);
    }
    if(!prior)save();
    return {id:entry.id,reused:!!prior,recorded:!!entry.ok,done(){
      entry.ok=true;entry.until=Date.now()+300000;memory.set(hash,entry);
      try{save();}catch{/* Previous UUID stays reserved. */}
    },discard(){
      memory.delete(hash);
      try{root.localStorage.setItem(key,JSON.stringify(log().filter(r=>r.id!==entry.id)));}catch{}
    }};
  }
  function mount({host,draft,delivery,language,scope,active,visible,voice,onPrompt,onClose,onBusy,onNext}){
    const lang=languageIndex(language),t=k=>labels[k]?.[lang]||k;
    const card=node('section','mg-draft mg-quote mg-transaction');
    const summary=node('div','mg-quote-summary'),status=node('div','mg-status mg-quote-status');
    const controls=node('div','mg-draft-actions'),choices=node('div','mg-action-choices');
    const ledger=root.WOWRobotLedger;
    let current=draft,revision=0,closed=false,busy=false,ticket=null,result=null,options=[],unresolved=false,uncertainKey=null;
    const valid=()=>!closed&&card.isConnected&&active();
    const foreground=()=>valid()&&visible()&&!document.hidden;
    card.dataset.ledger=draft.kind;status.setAttribute('role','status');
    card.append(summary,status,choices,controls);host.append(card);
    function notice(text,announce=true,prompt=text){
      status.textContent=text;
      if(!document.hidden)host.scrollTop=host.scrollHeight;
      if(announce&&valid())onPrompt(prompt);
    }
    function button(key,caption,fn,strong=false){
      const btn=node('button','mg-btn'+(strong?' mg-allow':''),caption);
      btn.type='button';btn.dataset.ledgerAction=key;
      btn.onclick=e=>{if(e.isTrusted&&!busy&&foreground()&&card.contains(btn))fn();};
      return btn;
    }
    function row(key,value,cls=''){
      if(value===undefined||value===null||value==='')return;
      const r=node('div','mg-transaction-row '+cls);
      r.append(node('span','',key),node('bdi','',value));summary.append(r);
    }
    function render(prepared=null){
      const d=current;
      card.dataset.ledger=d.kind;
      card.setAttribute('aria-label',t(d.kind));
      const head=node('div','mg-draft-head');
      head.append(node('strong','',t(d.kind)),node('bdi','mg-status',prepared?.currency||d.currency));
      summary.replaceChildren(head);
      if(!prepared){
        row(t('recipient'),d.recipient);row(t('amount'),d.amount);
        row(t(d.kind==='transfer'?'from':'box'),d.box);row(t('toBox'),d.toBox);
      }
      for(const x of prepared?.items||(!result?d.items:[])){
        const item=node('div','mg-transaction-item');
        if(typeof x.image==='string'&&/^(?:https:\/\/|data:image\/(?:jpeg|png|webp);base64,)/i.test(x.image)){
          const img=node('img','mg-product-photo');img.alt=x.name;img.referrerPolicy='no-referrer';
          img.decoding='async';img.onerror=()=>img.remove();img.src=x.image;item.append(img);
        }
        const units=node('bdi','',[x.qty||'…',x.price||'…'].join(' × '));units.dir='ltr';
        item.append(node('bdi','',x.name||'…'),units);summary.append(item);
      }
      if(prepared)for(const [k,v] of prepared.rows||[])row(k,v);
      if(d.text&&!prepared?.rows?.some(pair=>pair[1]===d.text))row(t('note'),d.text);
      if(prepared?.total)row(t('total'),prepared.total,'mg-draft-total');
    }
    function clear(){
      ticket=null;revision++;options=[];choices.replaceChildren();controls.replaceChildren();
    }
    function cancel(){if(!busy&&!closed)onClose(t(result?'back':unresolved?'uncertain':'cancelled'));}
    function footer(extra){
      controls.replaceChildren();
      if(extra)controls.append(extra);
      controls.append(button('cancel',t(result?'back':'cancel'),cancel));
    }
    function retry(){footer(button('review',t('review'),()=>refresh()));}
    function pause(){
      clear();result=null;
      summary.replaceChildren();status.textContent="";
      if(!closed&&!busy)footer();
    }
    function dispose(){closed=true;clear();result=null;current=null;card.remove();}
    function ctx(mark,approval){
      const access=delivery.ledger;
      const assertLive=()=>{
        if(!foreground()||revision!==mark||!access?.allowed?.()||
           (approval&&(ticket!==approval||Date.now()>=approval.until)))throw Error('STALE_REVIEW');
      };
      assertLive();
      return {client:access.client,workspaceId:access.workspaceId,ownerId:access.ownerId,assertLive,language};
    }
    function suggest(field,names){
      const mark=revision;
      for(const text of names.filter(x=>typeof x==='string'&&x.trim()).slice(0,8)){
        const select=()=>{
          if(busy||!foreground()||mark!==revision||unresolved)return;
          current={...current,[field]:text};void refresh();
        };
        options.push(select);choices.append(button('choose',options.length+' · '+text,select));
      }
      if(options.length&&foreground())host.scrollTop=host.scrollHeight;
    }
    function prepareError(e,announce){
      retry();
      if(!unresolved&&['recipient','box','toBox'].includes(e?.field)&&Array.isArray(e.choices))suggest(e.field,e.choices);
      const message=e?.code&&typeof e.message==='string'&&!/^[A-Z_]+$/.test(e.message)?e.message:t('retry');
      notice(message,announce,options.length?t('choose'):t('retry'));
    }
    async function refresh(announce=true){
      if(!valid()||busy)return;
      clear();
      if(result&&(!foreground()||!delivery.ledger?.allowed?.()||document.documentElement.dataset.wfBooks))result=null;
      render(result);footer();
      if(result){notice(t('shown'),announce);host.scrollTop=Math.max(0,card.offsetTop-host.offsetTop);return;}
      if(current.kind==='menu'){
        kinds.forEach(k=>choices.append(button(k,t(k),()=>{current=empty(k);void refresh();})));
      }
      const need=missing(current);
      if(need){
        notice(t(need),announce);
        if(unresolved||!foreground()||!delivery.ledger?.allowed?.())return;
        if(need==='unit')suggest('currency',current.kind==='sale'?['USD','TRY','EUR']:['USD','TRY','EUR','SYP']);
        if(['source','target','pickBox'].includes(need)&&ledger?.boxChoices){
          const mark=revision;
          try{
            const context=ctx(mark);
            const names=await ledger.boxChoices(current,context);
            context.assertLive();
            suggest(need==='target'?'toBox':'box',names);
          }catch{/* Dictation still works when the picker is unavailable. */}
        }
        return;
      }
      if(!foreground())return notice(t('wait'),announce);
      if(!ledger||!delivery?.ledger?.allowed?.()){retry();return notice(t('denied'),announce);}
      const mark=revision;
      status.textContent=t('check');
      try{
        const context=ctx(mark);
        const prepared=await ledger.prepare(current,context);
        context.assertLive();
        if(!prepared||prepared.kind!==current.kind||!Array.isArray(prepared.rows))throw Error('BAD_PREPARATION');
        if(uncertainKey&&uncertainKey!==prepared.intentKey){footer();return notice(t('uncertain'),announce);}
        render(prepared);
        const review=ticket={prepared,mark,until:Date.now()+120000};
        footer(button('confirm',t(current.kind==='statement'?'reveal':'confirm'),()=>commit(review),true));
        const prompt=phrases[kinds.indexOf(current.kind)];
        const words=voice()&&language==='ar'?'راجع البيانات وقل «'+prompt+'» أو اضغط الزر.':t('verify');
        notice(words,announce,t('verify'));
      }catch(e){if(foreground()&&revision===mark)prepareError(e,announce);}
    }
    async function commit(review){
      if(!review||review!==ticket||busy||!foreground())return;
      if(Date.now()>=review.until)return refresh();
      const read=current.kind==='statement';
      let attempt,started=false,receipt,problem;
      busy=true;card.setAttribute('aria-busy','true');controls.replaceChildren();
      status.textContent=t('busy');onBusy(true);
      try{
        const context=ctx(review.mark,review);
        if(!read)attempt=await reserve(scope,review.prepared,current);
        context.assertLive();
        if(!attempt?.recorded){
          started=true;
          receipt=await ledger.execute(review.prepared,context,attempt?.id||crypto.randomUUID());
          if(!receipt||(!read&&!receipt.id)||receipt.queued||receipt.ok===false)throw Error('UNCONFIRMED');
          attempt?.done();
        }
      }catch(e){
        problem=e;
        if(attempt&&!attempt.reused&&!unresolved&&(!started||(e?.ledger&&e.code!=='UNCERTAIN')))attempt.discard();
      }finally{
        busy=false;card.removeAttribute('aria-busy');if(!closed)onBusy(false);
      }
      if(!valid())return;
      if(problem){
        if(!read&&(problem.code==='CHANGED_INTENT'||(started&&(!problem.ledger||problem.code==='UNCERTAIN')))){
          unresolved=true;uncertainKey=review.prepared.intentKey;
        }
        clear();if(problem.code==='CHANGED_INTENT')footer();else retry();
        if(!foreground())return;
        const failure=problem?.ledger&&problem.message?problem.message:t(problem.code==='STALE'?'stale':'retry');
        notice(unresolved?t('uncertain'):failure);
        return;
      }
      if(attempt?.recorded){onClose(t('repeated'));return;}
      if(read){
        if(review!==ticket||!foreground())return;
        result=receipt;return refresh();
      }
      const ref=receipt.rows?.at(-1)?.[1];
      const reference=typeof ref==='string'&&ref.endsWith(receipt.id)?ref:receipt.id;
      onClose(t('saved')+' · '+t(current.kind)+' · '+(receipt.total||review.prepared.total||'')+' · \u2066'+reference.slice(0,reference.length-receipt.id.length+8)+'\u2069',true);
    }
    function turn(text,heard){
      if(!valid()||busy)return;
      const s=normalize(text);
      if(/^(?:الغ|الغي|الغاء|الغ الطلب|الغ العملية|الغ العمليه|تراجع|انهاء المراجعة|cancel|annuler|iptal|отмена)$/u.test(s))return cancel();
      if(result)return onNext(text);
      if(/^ا(?:و)?كد /.test(s)||/^(?:نعم|موافق|تأكيد|تاكيد|نفذ|اكد|ok|yes|confirm)$/u.test(s)){
        const phrase=phrases[kinds.indexOf(current.kind)];
        if(phrase&&s.replace(/^اوكد /,'اكد ')===normalize(phrase)&&ticket&&heard===ticket&&foreground())void commit(ticket);
        else void refresh();
        return;
      }
      const pick=s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).match(/^(?:اختر|اختار|اختيار|choose) (?:رقم )?(\d|الاول|الثاني|الثالث)$/u);
      if(pick&&foreground()&&options.length){
        const idx=Number(pick[1])||['','الاول','الثاني','الثالث'].indexOf(pick[1]);
        if(options[idx-1])return options[idx-1]();
      }
      if(/^(?:راجع|مراجعة|راجع الطلب|اعرض الطلب|review)$/u.test(s))return void refresh();
      if(unresolved){retry();return notice(t('uncertain'));}
      const next=root.WOWRobotSpeech?.parse(text,current.kind==='menu'?null:current);
      if(!next||current.kind!=='menu'&&next.kind!==current.kind){
        clear();retry();notice(t('clarify'));return;
      }
      current=next;void refresh();
    }
    return {refresh,turn,pause,dispose,ticket:()=>!busy&&foreground()?ticket:null};
  }
  root.WOWRobotActions=Object.freeze({mount,parse,menuLabel:lang=>labels.menu[languageIndex(lang)]});
})(window);
