/* WOW Management owner guide. Drafts live in the open card only. */
(function (root) {
  'use strict';
  const supported=()=>root.WFAndroidEdition?.management===true||root.WFMarkChatApp===true||['showroom','accounting'].includes(root.WFBusinessApp);
  if (!supported()) return;
  const languages = ['ar','en','tr','fr','ru'];
  const labels = {
    proforma:['مسودة بروفرما','Proforma draft','Proforma taslağı','Brouillon de facture pro forma','Черновик проформы'],
    message:['مسودة رسالة','Message draft','Mesaj taslağı','Brouillon de message','Черновик сообщения'],
    local:['لم تُسجَّل في الحسابات','Not posted to accounts','Hesaplara işlenmedi','Non comptabilisée','Не проведено в учёте'],
    unsent:['الإرسال يدوي','Send manually','Elle gönderim','Envoi manuel','Отправка вручную'],
    chat:['إرسال عبر واو شات','Send via WOW Chat','WOW Chat ile gönder','Envoyer via WOW Chat','Отправить в WOW Chat'],
    send:['تأكيد الإرسال','Confirm send','Göndermeyi onayla','Confirmer l’envoi','Подтвердить отправку'],
    search:['بحث بالاسم','Search by name','Ada göre ara','Rechercher par nom','Поиск по имени'],
    more:['عرض المزيد','Show more','Daha fazla göster','Afficher plus','Показать ещё'],
    team:['فريق الشركة','Company team','Şirket ekibi','Équipe de l’entreprise','Команда компании'],
    group:['مجموعة','Group','Grup','Groupe','Группа'],
    empty:['لم نجد مستلمًا متاحًا','No recipients found','Alıcı bulunamadı','Aucun destinataire trouvé','Получатели не найдены'],
    loading:['جارٍ التحقق من المستلمين…','Checking recipients…','Alıcılar kontrol ediliyor…','Vérification des destinataires…','Проверка получателей…'],
    unavailable:['تعذّر التحقق من المستلم. اختره مجددًا.','Could not verify the recipient. Select again.','Alıcı doğrulanamadı. Tekrar seçin.','Destinataire non vérifié. Sélectionnez à nouveau.','Не удалось проверить получателя. Выберите заново.'],
    sending:['جارٍ الإرسال…','Sending…','Gönderiliyor…','Envoi en cours…','Отправка…'],
    unknown:['لم يتأكد الإرسال. راجع واو شات أو أعد المحاولة هنا.','Send unconfirmed. Check WOW Chat or retry here.','Gönderim doğrulanamadı. WOW Chat’i kontrol edin veya burada tekrar deneyin.','Envoi non confirmé. Vérifiez WOW Chat ou réessayez ici.','Отправка не подтверждена. Проверьте WOW Chat или повторите здесь.'],
    sent:['تم الإرسال إلى','Sent to','Gönderildi','Envoyé à','Отправлено'],
    tooLong:['حدّ الرسالة ٨٠٠٠ حرف','Maximum 8,000 characters','En fazla 8.000 karakter','8 000 caractères maximum','Не более 8 000 символов'],
    recipient:['الموظف أو الفريق أو المجموعة','Employee, team or group','Çalışan, ekip veya grup','Employé, équipe ou groupe','Сотрудник, команда или группа'],
    customer:['العميل','Customer','Müşteri','Client','Клиент'],
    currency:['العملة','Currency','Para birimi','Devise','Валюта'],
    changed:['تأكّد من الأسعار بعد تغيير العملة. لا يوجد تحويل تلقائي.','Recheck prices after changing the currency. No conversion is applied.','Para birimi değişti. Fiyatları kontrol edin. Otomatik dönüşüm yok.','Vérifiez les prix après le changement de devise. Aucune conversion automatique.','Проверьте цены после смены валюты. Автоконвертация не выполняется.'],
    name:['الصنف','Item','Ürün','Article','Товар'],
    qty:['الكمية','Quantity','Miktar','Quantité','Количество'],
    price:['سعر الوحدة','Unit price','Birim fiyat','Prix unitaire','Цена за единицу'],
    amount:['المبلغ','Amount','Tutar','Montant','Сумма'],
    total:['الإجمالي','Total','Toplam','Total','Итого'],
    notes:['ملاحظات','Notes','Notlar','Notes','Примечания'],
    text:['نص الرسالة','Message','Mesaj','Message','Текст сообщения'],
    add:['إضافة صنف','Add item','Ürün ekle','Ajouter un article','Добавить товар'],
    remove:['حذف الصنف','Remove item','Ürünü kaldır','Retirer cet article','Удалить товар'],
    copy:['نسخ','Copy','Kopyala','Copier','Копировать'],
    copied:['تم النسخ','Copied','Kopyalandı','Copié','Скопировано'],
    print:['طباعة أو حفظ PDF','Print or save PDF','Yazdır veya PDF kaydet','Imprimer ou enregistrer en PDF','Печать или сохранение PDF'],
    share:['مشاركة','Share','Paylaş','Partager','Поделиться'],
    confirm:['فتح قائمة المشاركة','Open share sheet','Paylaşım menüsünü aç','Ouvrir le menu de partage','Открыть меню отправки'],
    review:['راجع النص واختر المستلم بنفسك في قائمة المشاركة.','Review the text and choose the recipient yourself in the share sheet.','Metni kontrol edip paylaşım menüsünden alıcıyı seçin.','Relisez le texte et choisissez le destinataire dans le menu de partage.','Проверьте текст и выберите получателя в меню отправки.'],
    cancel:['رجوع للتعديل','Back to editing','Düzenlemeye dön','Revenir au brouillon','Вернуться к правке'],
    required:['أكمل الحقل المحدد أولًا.','Complete the highlighted field.','İşaretli alanı doldurun.','Complétez le champ indiqué.','Заполните выделенное поле.'],
    invalid:['أدخل كمية موجبة وسعرًا غير سالب. حتى ٣ خانات للكمية و٤ للسعر بعد الفاصلة.','Use a positive quantity and a nonnegative price. Up to 3 decimal places for quantity and 4 for price.','Pozitif miktar ve sıfır veya üstü fiyat girin. Miktar için en fazla 3, fiyat için 4 ondalık basamak.','Quantité positive et prix positif ou nul. Au plus 3 décimales pour la quantité et 4 pour le prix.','Количество больше нуля, цена от нуля. До 3 знаков после запятой для количества и 4 для цены.'],
    failure:['تعذّر تنفيذ الإجراء. يمكنك نسخ النص يدويًا.','Action unavailable. You can copy the text manually.','İşlem yapılamadı. Metni elle kopyalayabilirsiniz.','Action indisponible. Vous pouvez copier le texte manuellement.','Действие недоступно. Скопируйте текст вручную.'],
    shared:['فُتحت خيارات المشاركة','Share options opened','Paylaşım menüsü açıldı','Menu de partage ouvert','Меню отправки открыто'],
    choose:['اختر','Choose','Seçin','Choisir','Выбрать']
  };
  const icons = {
    add:'M12 5v14M5 12h14',
    remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    copy:'M9 9h11v12H9zM5 16H3V3h11v2',
    share:'M12 16V3M7 8l5-5 5 5M5 12H3v9h18v-9h-2',
    chat:'M21 12a9 9 0 0 1-13 8l-5 1 1-5a9 9 0 1 1 17-4M8 10h8M8 14h5',
    send:'M21 3 3 10l7 4 4 7 7-18ZM10 14 21 3',
    print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM16 11h1',
    confirm:'M4 12l5 5L20 6'
  };
  const node = (tag, css='', text='') => {
    const n=document.createElement(tag);
    n.className=css;
    n.textContent=text;
    return n;
  };
  const clean = value => typeof value==='string' || typeof value==='number' ? String(value) : '';
  // Fixed-point arithmetic. Round each extended amount once, in the selected currency.
  function decimal(value, places) {
    const raw=clean(value).trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/[٫,]/g,'.');
    if (!/^(?:\d{1,14}(?:\.\d+)?|\.\d+)$/.test(raw)) return null;
    const [whole,part='']=raw.split('.');
    if (part.length>places) return null;
    return {units:BigInt(whole+part.padEnd(places,'0')), display:(whole||'0')+(part?'.'+part:'')};
  }
  const mounted=new WeakMap();
  function mount({host,active,language,draft,delivery}={}) {
    const noop={dispose(){}};
    if (!host || typeof active!=='function' || !['proforma','message'].includes(draft?.kind)) return noop;
    const isOwner=()=>{
      try { return supported() && active()===true; }
      catch { return false; }
    };
    if (!isOwner()) return noop;
    mounted.get(host)?.();
    const code=String(typeof language==='function'?language():language||'en').split('-')[0].toLowerCase();
    const lang=languages.includes(code)?code:'en', t=key=>labels[key][languages.indexOf(lang)];
    const invoice=draft.kind==='proforma', lines=[];
    let currency, list, total, preview, printFrame, cleanupPrint, disposed=false, revision=0, busy=false;
    let chatButton, chatView, lookupTimer, lastSent;
    const attempts=new Map();
    function canDeliver() {
      try { return !invoice && typeof delivery?.request==='function' && delivery.allowed()===true; }
      catch { return false; }
    }
    const card=node('section','mg-draft');
    card.lang=lang;
    card.dir=lang==='ar'?'rtl':'ltr';
    const top=node('div','mg-draft-head');
    top.append(node('strong','',t(draft.kind)),node('span','mg-status',t(invoice?'local':'unsent')));
    card.append(top);
    const hint=node('div','mg-status');
    hint.setAttribute('role','status');
    const actions=node('div','mg-draft-actions');
    const review=node('div','mg-draft-review');
    review.hidden=true;
    function dispose() {
      if (disposed) return;
      disposed=true;
      clearTimeout(lookupTimer);
      attempts.clear();
      chatView=lastSent=null;
      mounted.delete(host);
      clearTimeout(cleanupPrint);
      printFrame?.remove();
      card.remove();
      card.replaceChildren();
      preview=null;
      lines.length=0;
      root.removeEventListener('wf-cloud-session-change',guard);
      root.removeEventListener('wf-account-access-change',guard);
      root.removeEventListener('pagehide',dispose);
    }
    function guard() {
      if (disposed || !card.isConnected || !isOwner()) { dispose();return false; }
      if (chatButton) {
        chatButton.hidden=!canDeliver() || sentToCurrentRecipient();
        if (chatView && chatButton.hidden) {resetPreview();hint.textContent=t('unavailable');}
      }
      return true;
    }
    function button(key,command,primary=false) {
      const b=node('button','mg-btn'+(primary?' mg-allow':''));
      b.type='button';
      b.dataset.draftAction=key;
      b.setAttribute('aria-label',t(key));
      b.title=t(key);
      if (icons[key]) {
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 24 24');
        svg.setAttribute('aria-hidden','true');
        const path=document.createElementNS(svg.namespaceURI,'path');
        path.setAttribute('d',icons[key]);
        svg.append(path);
        b.append(svg);
      }
      if (key!=='remove') b.append(node('span','',t(key)));
      b.addEventListener('click',event=>{
        if (event.isTrusted && !busy && guard()) command();
      });
      return b;
    }
    function field(parent,key,value,title=key,tag='input') {
      const wrap=node('label','mg-draft-field');
      wrap.dataset.part=key;
      const input=node(tag);
      input.dataset.draftField=key;
      input.autocomplete='off';
      input.spellcheck=false;
      input.dir='auto';
      if (key==='qty'||key==='price') { input.inputMode='decimal';input.dir='ltr'; }
      if (tag==='textarea') input.rows=invoice?2:5;
      input.value=clean(value);
      wrap.append(node('span','',t(title)),input);
      parent.append(wrap);
      return input;
    }
    const party=node('div','mg-draft-party');
    const recipient=field(party,'recipient',draft.recipient,invoice?'customer':'recipient');
    card.append(party);
    function line(item={}) {
      const row=node('div','mg-draft-item');
      const name=field(row,'name',item?.name);
      const qty=field(row,'qty',item?.qty);
      const price=field(row,'price',item?.price);
      const amount=node('bdi','mg-draft-amount','—');
      amount.setAttribute('aria-label',t('amount'));
      const entry={row,name,qty,price,amount};
      const remove=button('remove',()=>{
        const index=lines.indexOf(entry);
        if (index<0) return;
        if (lines.length===1) name.value=qty.value=price.value='';
        else { lines.splice(index,1); row.remove(); }
        changed();
        lines[Math.min(index,lines.length-1)].name.focus();
      });
      row.append(remove,amount);
      list.append(row);
      lines.push(entry);
      return name;
    }
    if (invoice) {
      currency=field(party,'currency','','currency','select');
      const supplied=clean(draft.currency).trim().toUpperCase();
      const codes=new Set(['TRY','USD','EUR','GBP','SAR','AED','IQD','SYP','RUB','QAR','KWD','JOD','EGP','CNY']);
      if (/^[A-Z]{3}$/.test(supplied) && (!Intl.supportedValuesOf || Intl.supportedValuesOf('currency').includes(supplied))) codes.add(supplied);
      currency.add(new Option(t('choose'),''));
      for(const id of codes) currency.add(new Option(id,id));
      currency.value=codes.has(supplied)?supplied:'';
      list=node('div','mg-draft-lines');
      card.append(list);
      for (const item of Array.isArray(draft.items)?draft.items:[]) line(item);
      if (!lines.length) line();
      const summary=node('div','mg-draft-head');
      total=node('bdi','mg-draft-total');
      total.dataset.draftTotal='';
      summary.append(button('add',()=>{const focus=line();changed();focus.focus();}),total);
      card.append(summary);
    }
    const body=field(card,'text',draft.text,invoice?'notes':'text','textarea');
    function sentToCurrentRecipient() {
      return lastSent?.text===body.value.trim() && lastSent.recipient===recipient.value.trim();
    }
    function render(check=false) {
      let invalid, warning='required', sum=0n, complete=true;
      function flag(input,reason='required') {
        if (!invalid) {invalid=input;warning=reason;}
      }
      const who=recipient.value.trim(), note=body.value.trim();
      if (!who) flag(recipient);
      const rows=[];
      if (!invoice && !note) flag(body);
      if (invoice) {
        const unit=currency.value;
        if (!unit) flag(currency);
        const digits=unit?new Intl.NumberFormat('en',{style:'currency',currency:unit}).resolvedOptions().maximumFractionDigits:2;
        const divisor=10n**BigInt(7-digits);
        function money(units) {
          const s=String(units).padStart(digits+1,'0');
          return (digits?s.slice(0,-digits)+'.'+s.slice(-digits):s)+' '+unit;
        }
        for (const {name,qty,price,amount} of lines) {
          const q=decimal(qty.value,3), p=decimal(price.value,4);
          if (!name.value.trim()) flag(name);
          if (!q?.units) flag(qty,qty.value?'invalid':'required');
          if (!p) flag(price,price.value?'invalid':'required');
          if (!q?.units || !p || !unit) {
            complete=false;
            amount.textContent='—';
            continue;
          }
          const extended=(q.units*p.units+divisor/2n)/divisor;
          sum+=extended;
          amount.textContent=money(extended);
          if (check) rows.push([name.value.trim(),q.display,p.display,money(extended)]);
        }
        total.textContent=t('total')+' · '+(complete?money(sum):'—');
      }
      if (invalid) {
        if (check) { hint.textContent=t(warning);invalid.setAttribute('aria-invalid','true');invalid.focus(); }
        return null;
      }
      if (!check) return null;
      const exported=invoice?[t('proforma'),t('customer')+' · '+who,...rows.map(r=>r[0]+'  '+r[1]+' × '+r[2]+' = '+r[3]),total.textContent,note].filter(Boolean).join('\n'):note;
      return {who,note,rows,exported};
    }
    function resetPreview() {
      clearTimeout(lookupTimer);
      chatView=null;
      preview=null;
      review.hidden=true;
      review.replaceChildren();
      actions.hidden=false;
    }
    function changed(event) {
      if (review.contains(event?.target||null)) return;
      if (!guard()) return;
      revision++;
      resetPreview();
      card.querySelectorAll('[aria-invalid]').forEach(n=>n.removeAttribute('aria-invalid'));
      hint.textContent=currency && currency===event?.target && lines.some(row=>row.price.value)?t('changed'):'';
      if (lastSent) {
        const same=sentToCurrentRecipient();
        top.lastChild.textContent=t(same?'sent':'unsent')+(same?' · '+lastSent.recipient:'');
      }
      render();
    }
    function manual(text) {
      hint.textContent=t('failure');
      const box=node('textarea','mg-draft-manual');
      box.readOnly=true;
      box.dir='auto';
      box.value=text;
      box.rows=6;
      box.setAttribute('aria-label',t('copy'));
      review.replaceChildren(box);
      review.hidden=false;
      box.focus();
      box.select();
    }
    async function transfer(mode) {
      const data=render(true);
      if (!data) return;
      if (mode==='share' && (data.exported!==preview?.exported || data.who!==preview?.who)) {
        resetPreview();return;
      }
      const current=revision;
      resetPreview();
      busy=true;
      actions.setAttribute('aria-busy','true');
      try {
        if (mode==='share') await navigator.share({text:data.exported});
        else await navigator.clipboard.writeText(data.exported);
        if (guard() && current===revision) hint.textContent=t(mode==='share'?'shared':'copied');
      } catch(error) {
        if (guard() && current===revision && error?.name!=='AbortError') manual(data.exported);
      } finally {
        busy=false;
        actions.removeAttribute('aria-busy');
      }
    }
    function confirmShare() {
      const data=render(true);
      if (!data) return;
      hint.textContent='';
      preview=data;
      const text=node('p','mg-draft-preview',data.exported);
      text.dir='auto';
      const confirm=button('confirm',()=>transfer('share'),true);
      const back=button('cancel',()=>{resetPreview();actions.querySelector('[data-draft-action=share]').focus();});
      const row=node('div','mg-draft-actions');
      row.append(confirm,back);
      review.replaceChildren(node('strong','',data.who),text,node('span','mg-status',t('review')),row);
      review.hidden=false;
      actions.hidden=true;
      confirm.focus();
    }
    // A suggested name is never a destination. Only live, scoped roster entries
    // can be selected, and opening a direct room is itself a confirmed write.
    const uuid=id=>typeof id==='string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id);
    function destinations(rows,staff) {
      if (!Array.isArray(rows)) throw Error('INVALID_ROSTER');
      const items=[];
      for (const row of rows) {
        if (!uuid(row?.id)) continue;
        const name=clean(row.name).trim(), username=clean(row.username).trim();
        if (staff) {
          if (row.owner!==false || row.role==='customer' || !username) continue;
          items.push({kind:'staff',id:row.id,username,label:[name,'@'+username].filter(Boolean).join(' · ')});
        } else if (row.kind==='team' || (row.kind==='group' && name)) {
          const label=[t(row.kind),name,row.kind==='group'?row.id.slice(-6):''].filter(Boolean).join(' · ');
          items.push({kind:row.kind,id:row.id,label});
        }
      }
      return items;
    }
    function live(view) {
      return guard() && chatView===view && !chatButton.hidden && review.isConnected &&
        view.revision===revision && view.text===body.value.trim() && view.who===recipient.value;
    }
    function cancelChat() {
      resetPreview();
      hint.textContent='';
      chatButton.focus();
    }
    function chooseDestination() {
      if (!canDeliver()) return;
      const text=body.value.trim();
      if (!text || text.length>8000) {
        hint.textContent=t(text?'tooLong':'required');
        body.setAttribute('aria-invalid','true');body.focus();return;
      }
      resetPreview();
      const view=chatView={revision,text,who:recipient.value};
      review.hidden=false;
      actions.hidden=true;
      const search=field(review,'search',''), list=node('div','mg-draft-roster');
      search.type='search';search.maxLength=100;
      const more=button('more',()=>load(false));
      const status=node('span','mg-status');
      status.setAttribute('role','status');
      const back=button('cancel',cancelChat);
      review.append(status,list,more,back);
      more.hidden=true;
      hint.textContent='';
      let offset=0, generation=0, rooms;
      function option(target) {
        const b=node('button','mg-btn mg-destination');
        b.type='button';
        b.append(node('bdi','',target.label));
        b.addEventListener('click',event=>{
          if (!event.isTrusted || busy || !list.contains(b) || !live(view)) return;
          clearTimeout(lookupTimer);
          generation++;
          recipient.value=target.label;
          recipient.removeAttribute('aria-invalid');
          if (sentToCurrentRecipient()) {
            resetPreview();
            chatButton.hidden=true;
            hint.textContent=top.lastChild.textContent=t('sent')+' · '+target.label;
            return;
          }
          view.who=target.label;
          view.target=target;
          const message=node('p','mg-draft-preview',text);
          message.dir='auto';
          const controls=node('div','mg-draft-actions');
          const confirm=button('send',()=>sendChat(view,confirm),true);
          controls.append(confirm,back);
          review.replaceChildren(node('bdi','mg-draft-to',target.label),message,controls);
          confirm.focus();
        });
        list.append(b);
      }
      async function load(reset) {
        if (!live(view)) return;
        const index=++generation,query=search.value.trim();
        if (reset) { offset=0;list.replaceChildren(); }
        more.hidden=true;
        status.textContent=t('loading');
        try {
          const [roster,result]=await Promise.all([
            rooms || delivery.request('chat.rooms',{}),
            delivery.request('chat.people',{staffOnly:true,query,offset})
          ]);
          if (!live(view) || generation!==index) return;
          rooms=roster;
          const staff=destinations(result?.people,true);
          if (reset) for (const room of destinations(rooms?.rooms,false)) {
            if (room.label.toLocaleLowerCase(lang).includes(query.toLocaleLowerCase(lang))) option(room);
          }
          staff.forEach(option);
          offset+=result.people.length;
          more.hidden=result.people.length!==100 || offset>100000;
          status.textContent=list.childElementCount?'':t('empty');
        } catch {
          if (live(view) && generation===index) {cancelChat();hint.textContent=t('unavailable');}
        }
      }
      search.addEventListener('input',()=>{
        generation++;clearTimeout(lookupTimer);
        list.replaceChildren();more.hidden=true;
        status.textContent=t('loading');
        lookupTimer=setTimeout(()=>load(true),220);
      });
      load(true);
      search.focus({preventScroll:true});
    }
    async function sendChat(view,confirm) {
      if (!live(view) || !review.contains(confirm)) return;
      const {target,text}=view, staff=target.kind==='staff';
      const key=JSON.stringify([target.kind,target.id,text]);
      busy=true;
      recipient.readOnly=body.readOnly=true;
      review.setAttribute('aria-busy','true');
      review.querySelectorAll('button').forEach(b=>b.disabled=true);
      hint.textContent=t('sending');
      let dispatched=false, receipt;
      try {
        const roster=staff?await delivery.request('chat.people',{staffOnly:true,query:target.username,offset:0}):
          await delivery.request('chat.rooms',{});
        if (!live(view)) return;
        const current=destinations(staff?roster?.people:roster?.rooms,staff);
        if (!current.some(row=>row.id===target.id && row.kind===target.kind && row.label===target.label)) {
          throw Error('RECIPIENT_CHANGED');
        }
        let roomId=target.id;
        if (staff) {
          const result=await delivery.request('chat.direct',{targetId:target.id});
          if (!live(view)) return;
          roomId=result?.roomId;
        }
        if (!uuid(roomId)) throw Error('INVALID_ROOM');
        // On timeout the server may already have accepted the message.
        // A retry must submit the same room, body and request ID.
        if (!attempts.has(key)) attempts.set(key,{roomId,text,requestId:root.crypto.randomUUID(),draftRevision:null});
        const attempt=attempts.get(key);
        if (attempt.roomId!==roomId) throw Error('ROOM_CHANGED');
        dispatched=true;
        const result=await delivery.request('chat.send',{...attempt});
        if (!live(view)) return;
        if (result?.ok===false || result?.queued || typeof result?.id!=='string' ||
            !/^[1-9]\d*$/.test(result.id)) throw Error('NO_RECEIPT');
        receipt={kind:'message',text,recipient:target.label};
        lastSent=receipt;
        resetPreview();
        chatButton.hidden=true;
        top.lastChild.textContent=t('sent')+' · '+target.label;
        hint.textContent=top.lastChild.textContent;
      } catch {
        if (live(view)) {
          if (!dispatched) resetPreview();
          hint.textContent=t(dispatched?'unknown':'unavailable');
        }
      } finally {
        busy=false;
        recipient.readOnly=body.readOnly=false;
        review.removeAttribute('aria-busy');
        review.querySelectorAll('button').forEach(b=>b.disabled=false);
      }
      if (receipt && guard() && canDeliver()) {
        try { await delivery.onSent?.({...receipt}); } catch { /* Receipt remains authoritative. */ }
      }
    }
    function printDraft() {
      const data=render(true);
      if (!data) return;
      // Print an isolated document containing only the approved draft, never the dashboard.
      printFrame?.remove();
      clearTimeout(cleanupPrint);
      const frame=node('iframe','mg-draft-paper');
      frame.title=t('print');
      frame.tabIndex=-1;
      printFrame=frame;
      card.append(frame);
      try {
        const doc=frame.contentDocument, win=frame.contentWindow;
        doc.documentElement.lang=lang;
        doc.documentElement.dir=card.dir;
        doc.title=t('proforma');
        const style=doc.createElement('style');
        style.textContent='@page{margin:16mm}body{font:14px/1.7 system-ui;color:#142b40;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{text-align:start;padding:8px;border-bottom:1px solid #ccd4dc}th:first-child{width:35%}tr{break-inside:avoid}p{white-space:pre-wrap}h2{text-align:end}';
        doc.head.append(style);
        doc.body.append(node('h1','',t('proforma')),node('p','',t('customer')+' · '+data.who));
        const table=doc.createElement('table'), header=table.createTHead().insertRow(), tbody=table.createTBody();
        for (const key of ['name','qty','price','amount']) header.append(node('th','',t(key)));
        for (const cells of data.rows) {
          const tr=tbody.insertRow();
          cells.forEach((value,i)=>{const cell=tr.insertCell();cell.dir=i?'ltr':'auto';cell.textContent=value;});
        }
        doc.body.append(table,node('h2','',total.textContent),node('p','',data.note));
        win.addEventListener('afterprint',()=>frame.remove(),{once:true});
        cleanupPrint=setTimeout(()=>frame.remove(),120000);
        if (guard()) win.print();
      } catch {
        frame.remove();
        if (guard()) manual(data.exported);
      }
    }
    actions.append(button('copy',()=>transfer('copy')));
    if (invoice && typeof root.print==='function' && !/; wv\)|MarkRobotAndroid\//i.test(navigator.userAgent)) {
      actions.append(button('print',printDraft));
    }
    if (canDeliver()) chatButton=button('chat',chooseDestination,true);
    if (typeof navigator.share==='function') actions.append(button('share',confirmShare,!chatButton));
    if (chatButton) actions.append(chatButton);
    card.append(hint,actions,review);
    card.addEventListener('input',changed);
    // Enter inside the draft must not submit the assistant conversation form.
    card.addEventListener('keydown',event=>{
      if (event.key==='Enter') {
        event.stopPropagation();
        if (event.target.tagName==='INPUT') event.preventDefault();
      }
    });
    root.addEventListener('wf-cloud-session-change',guard);
    root.addEventListener('wf-account-access-change',guard);
    root.addEventListener('pagehide',dispose,{once:true});
    mounted.set(host,dispose);
    host.replaceChildren(card);
    render();
    return {dispose};
  }
  root.WOWRobotDrafts=Object.freeze({mount});
})(window);
