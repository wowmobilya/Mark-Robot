/* WOW Management owner guide. Drafts live in the open card only. */
(function (root) {
  'use strict';
  const supported=()=>root.WFAndroidEdition?.management===true||root.WFMarkChatApp===true||['showroom','accounting'].includes(root.WFBusinessApp);
  if (!supported()) return;
  const languages = ['ar','en','tr','fr','ru'];
  const labels = {
    attachment:['نص + ملف PDF','Text + PDF','Metin + PDF','Texte + PDF','Текст + PDF'],
    plain:['نص فقط','Text only','Yalnız metin','Texte seul','Только текст'],
    savePdf:['حفظ PDF','Save PDF','PDF kaydet','Enregistrer le PDF','Сохранить PDF'],
    creating:['تجهيز ملف PDF…','Preparing PDF…','PDF hazırlanıyor…','Préparation du PDF…','Подготовка PDF…'],
    pdfError:['تعذّر تجهيز الملف. لم يُرسل العرض.','Cannot prepare PDF. Nothing sent.','PDF hazırlanamadı. Gönderilmedi.','PDF indisponible. Aucun envoi.','Не удалось создать PDF. Отправки не было.'],
    noPhoto:['بدون صورة','No image','Görsel yok','Sans photo','Без фото'],
    photos:['صور المنتجات','Product images','Ürün görselleri','Images des produits','Фотографии'],
    fetching:['عم أتحقّق من صور الأصناف…','Checking product images…','Görseller kontrol ediliyor…','Vérification des photos…','Проверка фотографий…'],
    quoteTitle:['بروفرما','Proforma','Proforma','Facture pro forma','Проформа'],
    editQuote:['تعديل ومشاركة','Edit and share','Düzenle ve paylaş','Modifier et partager','Изменить и поделиться'],
    reviewQuote:['مراجعة الإرسال','Review delivery','Gönderimi incele','Vérifier l’envoi','Проверить отправку'],
    chooseCustomer:['اختر حساب الزبون في واو شات','Choose the customer’s WOW Chat account','Müşterinin WOW Chat hesabını seçin','Choisissez le compte WOW Chat du client','Выберите аккаунт клиента в WOW Chat'],
    noCustomer:['ما لقيت حساب زبون مطابقًا. اكتب «الزبون» واسم المستخدم، أو افتح التعديل للمشاركة.','No matching account. Change the customer or open the editor to share.','Eşleşen hesap yok. Müşteriyi değiştirin veya düzenleyip paylaşın.','Aucun compte correspondant. Modifiez le client ou partagez depuis l’éditeur.','Нет подходящего аккаунта. Измените клиента или откройте редактор для отправки.'],
    onlyReview:['راجع التفاصيل وعدّلها أو شاركها يدويًا.','Review, edit or share manually.','Kontrol edin, düzenleyin veya paylaşın.','Vérifiez, modifiez ou partagez.','Проверьте, измените или поделитесь вручную.'],
    missing:['شو اسم الزبون؟ قل «الزبون» وبعدها الاسم.','What’s the customer’s name?','Müşterinin adı nedir?','Quel est le nom du client ?','Как зовут клиента?'],
    addModel:['شو الصنف؟ مثلًا «طاولة عدد 2 بسعر 50 دولار».','Which item, quantity and unit price?','Ürün, adet ve birim fiyat nedir?','Quels article, quantité et prix unitaire ?','Назовите товар, количество и цену.'],
    needQty:['كم قطعة؟ قل «الكمية» والعدد.','What quantity?','Kaç adet?','Quelle quantité ?','Сколько штук?'],
    needPrice:['كم سعر القطعة؟ قل «السعر» والمبلغ.','What is the unit price?','Birim fiyatı nedir?','Quel est le prix unitaire ?','Какая цена за штуку?'],
    needUnit:['شو العملة؟ مثلًا دولار أو ليرة تركية.','Which currency?','Hangi para birimi?','Quelle devise ?','Какая валюта?'],
    verifyQuote:['راجع الحساب والأصناف والمجموع. للإرسال اضغط «تأكيد الإرسال».','Check the account, items and total, then confirm sending.','Hesabı, ürünleri ve toplamı kontrol edip onaylayın.','Vérifiez le compte, les articles et le total avant de confirmer.','Проверьте аккаунт, товары и сумму перед подтверждением.'],
    waitQuote:['البروفرما جاهزة. افتح التطبيق للمراجعة والتأكيد.','The proforma is ready. Return to review and confirm.','Proforma hazır. Onaylamak için uygulamaya dönün.','La facture est prête. Revenez pour confirmer.','Проформа готова. Откройте приложение для проверки.'],
    clarifyQuote:['ما غيّرت المسودة. حدّد الحقل والقيمة، أو افتح التعديل.','Draft unchanged. Say the field and value or edit it.','Taslak değişmedi. Alan ve değeri belirtin ya da düzenleyin.','Brouillon inchangé. Précisez le champ et sa valeur ou modifiez-le.','Черновик без изменений. Назовите поле и значение или отредактируйте.'],
    retryQuote:['أعد التحقق','Check again','Tekrar kontrol et','Vérifier à nouveau','Повторить проверку'],
    repeatQuote:['تم تأكيد إرسال هذه البروفرما سابقًا.','Already sent and confirmed.','Bu proforma zaten gönderildi.','Cet envoi a déjà été confirmé.','Эта проформа уже отправлена.'],
    cancelledQuote:['ألغيت المسودة','Draft cancelled','Taslak iptal edildi','Brouillon annulé','Черновик отменён'],
    cancelQuote:['إلغاء العرض','Cancel quote','Teklifi iptal et','Annuler le devis','Отменить предложение'],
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
    tooLong:['حدّ الرسالة 8000 حرف','Maximum 8,000 characters','En fazla 8.000 karakter','8 000 caractères maximum','Не более 8 000 символов'],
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
    invalid:['أدخل كمية موجبة وسعرًا غير سالب. حتى 3 خانات للكمية و4 للسعر بعد الفاصلة.','Use a positive quantity and a nonnegative price. Up to 3 decimal places for quantity and 4 for price.','Pozitif miktar ve sıfır veya üstü fiyat girin. Miktar için en fazla 3, fiyat için 4 ondalık basamak.','Quantité positive et prix positif ou nul. Au plus 3 décimales pour la quantité et 4 pour le prix.','Количество больше нуля, цена от нуля. До 3 знаков после запятой для количества и 4 для цены.'],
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
  // This grammar only prepares editable fields. It never interprets consent or selects an account.
  function parseQuote(text, state=null) {
    const plain=(s,n)=>typeof s==='string' && s.length<=n && !/[<>\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/u.test(s);
    if (!plain(text,400) || /[؟?]/.test(text)) return null;
    const clean=s=>s.trim().replace(/[\u064b-\u0652ـ]/g,'').replace(/\s+/g,' ');
    let s=clean(text).replace(/[.!،]$/,'').trim();
    if (!s) return null;
    const q={kind:'proforma',recipient:'',currency:'',items:[],text:''};
    if (state!==null) {
      if (state?.kind!=='proforma' || !Array.isArray(state.items) || state.items.length>5 ||
          !plain(state.recipient,140) || !plain(state.text,900) || !plain(state.currency,3) || !/^(?:[A-Z]{3})?$/.test(state.currency)) return null;
      q.recipient=state.recipient;q.text=state.text;q.currency=state.currency;
      for (const row of state.items) {
        if (!plain(row?.name,140) || ![row.qty,row.price].every(v=>v==null || plain(v,20) || Number.isFinite(v))) return null;
        q.items.push({name:row.name,qty:String(row.qty??''),price:String(row.price??'')});
      }
    }
    const ascii=v=>v.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/٫/g,'.');
    const words=['صفر zero','واحد واحدة وحدة واحده one','اثنين إثنين اثنان تنين اتنين تنتين اثنتين two','ثلاث ثلاثه ثلاثة تلات تلاته تلاتة three','أربع أربعه أربعة اربع اربعة اربعه four','خمس خمسة خمسه five','ست ستة سته six','سبع سبعة سبعه seven','ثمان ثمانية ثمانيه تمان تمانية eight','تسع تسعة تسعه nine','عشر عشرة عشره ten'];
    function number(v,price=false) {
      const raw=ascii(v.toLowerCase());
      const n=words.findIndex(row=>row.split(' ').includes(raw));
      const tens=['عشرين twenty','ثلاثين تلاتين thirty','أربعين اربعين forty','خمسين fifty','ستين sixty','سبعين seventy','ثمانين تمانين eighty','تسعين ninety','مئة مائة مية ميه'];
      const t=tens.findIndex(row=>row.split(' ').includes(raw));
      const value=n>=0?String(n):t>=0?String(20+t*10):raw;
      if (!(price?/^\d{1,6}(?:\.\d{1,4})?$/:/^\d{1,6}(?:\.\d{1,3})?$/).test(value) ||
          +value>999999 || (!price && +value===0)) return '';
      return value;
    }
    function unit(v) {
      if (/^(?:USD|US\$|دولارات|دولار(?: [أا]مريكي)?|(?:US )?dollars?)$/i.test(v)) return 'USD';
      if (/^(?:TRY|TL|₺|لير[ةه] تركي[ةه]?|ليرات تركي[ةه]|Turkish lira)$/i.test(v)) return 'TRY';
      if (/^(?:EUR|€|يورو|euros?)$/i.test(v)) return 'EUR';
      return /^(?:GBP|SAR|AED|IQD|SYP|RUB|QAR|KWD|JOD|EGP|CNY)$/i.test(v)?v.toUpperCase():'';
    }
    function setPrice(row,raw) {
      const [v,...rest]=raw.split(' '),code=unit(rest.join(' '));
      if (rest.length && (!code || (q.currency && q.currency!==code))) return false;
      if (code) q.currency=code;
      row.price=number(v,true);
      return !!row.price;
    }
    // Reject stray quantities and compound number words ('ثلاث وعشرين', 'خمسين ألف').
    // Codes like K905 remain part of the description, never an implicit price or count.
    const nameOK=v=>plain(v,140) && /^\p{L}[\p{L}\p{M}\d٠-٩۰-۹'.& -]*$/u.test(v) &&
      v.split(' ').every(w=>!unit(w) && !number(w,true) && !(w.startsWith('و') && number(w.slice(1),true)) && !/^[\d٠-٩۰-۹]/.test(w)) &&
      !/(?:^| )و?(?:[أا]لف(?:ين|ان)?|آلاف|الاف|مليون|مليار|مئتين|ميتين|مية|نصف|نص|ربع|thousand|hundred|million|half|dozen|ب?تخفيض|ب?خصم|ضريب[ةه]|[اإ]جمالي|للقطع[ةه]|دولارات|واليوم|بكرا|غدا|غداً|و?(?:ال)?كمي[ةه]|و?(?:ال)?سعر|و?(?:ب?ال|ب)?عدد|و?بسعر|كم|بكم|مع|فيها|بعد|و|فيه|كيف|بدي|بعدين|او|أو|بدون|على|من|خصم|المجموع|اجمالي|إجمالي|ضريبة|شامل|ليرة|دولار|يورو|and|or|at|with|for|price|qty|quantity|total|discount|tax|USD|EUR|TRY)(?: |$)/iu.test(v);
    const customerOK=v=>/^@[a-z0-9._-]{2,64}$/i.test(v)||nameOK(v) && !/[\d٠-٩۰-۹]| و(?!او(?: |$))|^(?:عميلين|زبونين|عميلان|زبونان|لزبون|لعميل)$/.test(v);
    const dual=new Map([['طاولتين','طاولة'],['طاولتان','طاولة'],['كرسيين','كرسي'],['كرسيان','كرسي'],['خزانتين','خزانة'],['سريرين','سرير'],['مكتبين','مكتب']]);
    function addItem(part) {
      const row={name:'',qty:'',price:''};
      const priced=part.split(/ (?:بسعر|(?:و?ال)?سعر(?: القطع[ةه]| الوحد[ةه])?|at|unit price|price) /i);
      if (priced.length>2 || (priced.length===2 && !setPrice(row,priced[1]))) return false;
      const item=priced[0].replace(/^(?:(?:ال)?صنف|(?:ال)?منتج|item) /i,'');
      const quantity=item.match(/^(.+?) (?:و?(?:ال)?كمي[ةه]|(?:ب?ال|ب)?عدد|quantity|qty) (\S+)$/i);
      const [head,...tail]=item.split(' ');
      if (quantity) {
        row.name=quantity[1];
        row.qty=number(quantity[2]);
        if (!row.qty) return false;
      } else if (dual.has(item)) {
        row.qty='2';row.name=dual.get(item);
      } else if (number(head)) {
        row.qty=number(head);row.name=tail.join(' ');
      } else row.name=item;
      if (!nameOK(row.name) || / (?:وكرسي|وطاول[ةه]|وخزان[ةه]|ومكتب|وكنب[ةه]?|وطقم|وسرير|وكراسي|وطاولات)(?: |$)/.test(row.name)) return false;
      if (q.items.length===1 && !Object.values(q.items[0]).some(Boolean)) q.items.length=0;
      q.items.push(row);
      return q.items.length<=5;
    }
    const add=raw=>raw.replace(/، *و *(?=[0-9٠-٩۰-۹])/g,'،').split(/(?:\s*،\s*|, | and | و *(?=[0-9٠-٩۰-۹]))/i).every(addItem);
    if (state===null) {
      // An instruction to send after approval is not approval. Only consume this exact suffix.
      s=s.replace(/(?:،? و *(?:[اأ]رسلها|[اإ]بعثها|ابعتها|ابعثها)(?: بعد (?:ما [اأ]كد(?:ل[كو]| ل[كو])?|ت[اأ]كيدي))?| and send it after (?:I confirm|my approval))$/iu,'');
      const start=s.match(/^(?:(?:يا واو(?: ر[و]?بوت)?|لو سمحت|من فضلك|ممكن|please) )?(?:(?:(?:ت?جهز|ت?عمل|[اأ]عمل|سوي|ساوي|حضر|[أا]نشئ)(?: ?لي)?|بدي|prepare|make|create) )?(?:a )?(?:بر[و]?ف[و]?رم[ةها]|عرض سعر|pro ?forma(?: invoice)?|quote)(?: (.+))?$/iu);
      if (!start) return null;
      const fields=(start[1]||'').split(/(?:^| )(?:فيها|فيه|تحتوي على|مع|with|containing) /i);
      if (fields.length>2) return null;
      if (fields.length===1) {
        const short=fields[0].match(/^((?:ل(?:ل)?(?:زبون |عميل )?|for )[^ ]+) ((?:\p{L}[\p{L}\d-]* (?:عدد|الكمي[ةه]|بسعر)|[\d٠-٩۰-۹]+ \p{L}.*(?:بسعر|at)) .+)$/iu);
        if (short) fields.splice(0,1,short[1],short[2]);
      }
      if (fields[0]) {
        const m=fields[0].match(/^(?:(?:ل(?:ل)?|باسم |for )?(?:زبون|عميل|customer|client)(?: (.+))?|(?:ل(?:ـ)? ?|باسم |for )(.+))$/iu);
        if (!m) return null;
        q.recipient=m[1]||m[2]||'';
        if (q.recipient && !customerOK(q.recipient)) return null;
      }
      if (fields.length===2 && !add(fields[1])) return null;
    } else {
      s=s.replace(/^(?:غير|عدل|خلي|set|change) /i,'');
      const remove=ascii(s).match(/^(?:احذف|إحذف|شيل|امسح|remove|delete) (?:السطر|البند|line) ([1-5]|الأول|الاول|الثاني|الثالث|الرابع|الخامس)$/i);
      if(remove){
        const n=Number(remove[1])||['','الاول','الثاني','الثالث','الرابع','الخامس'].indexOf(remove[1].replace('أ','ا'));
        if(n<1||n>q.items.length)return null;
        q.items.splice(n-1,1);return q;
      }
      const note=s.match(/^(?:ملاحظ[ةه]|note)[: ]+(.+)$/i);
      if (note) { q.text=note[1];return q; }
      const party=s.match(/^(?:اسم )?(?:(?:ال)?زبون|(?:ال)?عميل|customer|client)[: ]+(.+)$/i);
      const code=unit(s.replace(/^(?:(?:ال)?عمل[ةه]|currency)[: ]+/i,''));
      const plus=s.match(/^(?:[أا]?ضيف|[أا]ضف|زيد|add) (.+)$/i);
      if (party) {
        if (!customerOK(party[1])) return null;
        q.recipient=party[1];
      } else if (code) {
        if (q.currency && q.currency!==code && q.items.some(r=>r.price)) return null;
        q.currency=code;
      } else if (plus || ((!q.items.length || (q.items.length===1 && !Object.values(q.items[0]).some(Boolean))) &&
          / (?:عدد|الكمي[ةه]|بسعر|at|qty) /i.test(s))) {
        if (!add(plus?plus[1]:s)) return null;
      } else {
        const index=ascii(s).match(/^(?:السطر|البند|line) ([1-5]|الأول|الاول|الثاني|الثالث|الرابع|الخامس) /i);
        if (index) s=s.slice(index[0].length);
        const item=s.match(/^(?:(?:ال)?صنف|(?:ال)?منتج|item|product)[: ]+(.+)$/i);
        const amount=s.match(/^(?:(?:ال)?كمي[ةه]|(?:ال)?عدد|qty|quantity)[: ]+(?:[إا]لى |ل ?|to )?(.+)$/i);
        const price=s.match(/^(?:(?:ال)?سعر|price)[: ]+(?:[إا]لى |ل ?|to )?(.+)$/i);
        if (!q.items.length && !index && (item||amount||price)) q.items.push({name:'',qty:'',price:''});
        const key=item?'name':amount?'qty':price?'price':'';
        const missing=q.items.filter(r=>!r[key]);
        const i=index?(+index[1]||['','الاول','الثاني','الثالث','الرابع','الخامس'].indexOf(index[1].replace('أ','ا')))-1:0;
        const row=index||q.items.length===1?q.items[i]:key&&missing.length===1?missing[0]:null;
        if (!row) return null;
        if (item) {
          if (!nameOK(item[1])) return null;
          row.name=item[1];
        } else if (amount) {
          row.qty=number(amount[1]);
          if (!row.qty) return null;
        } else if (price) {
          if (!setPrice(row,price[1])) return null;
        } else if (row.name && !row.price && row.qty) {
          if (!setPrice(row,s)) return null;
        } else if (row.name && row.price && !row.qty && number(s)) row.qty=number(s);
        else return null;
      }
    }
    const data=[q.recipient,...q.items.map(r=>r.name)].join(' ');
    if (/(?:^| )و?(?:[أات]رسل\p{L}*|[اإت]بع[ثت]\p{L}*|[أا]كد\p{L}*|ت[اأ]كيد|نفذ|احذف|امسح|سكر|[اأ]غلق|[اأ]?ضيف|[اأ]ضف|send|confirm|delete|cancel|yes|نعم|موافق|لا)(?: |$)/iu.test(data)) return null;
    return q;
  }
  const quoteId=value=>typeof value==='string'&&/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
  const norm=value=>clean(value).normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[؟?!،.,]+$/u,'').trim().replace(/\s+/g,' ');
  const safeName=s=>typeof s==='string'&&s.trim()&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s);
  function customerList(accounts) {
    if(!Array.isArray(accounts))return [];
    return accounts.filter(a=>a&&quoteId(a.id)&&a.role==='customer'&&a.status==='active'&&!a.deletedAt&&
      (!a.expiresAt||Date.parse(a.expiresAt)>Date.now())&&safeName(a.username)&&
      (!a.name||safeName(a.name))&&Array.isArray(a.permissions)&&a.permissions.includes('chat.view'))
      .map(a=>({id:a.id,name:(a.name||a.username).trim(),username:a.username.trim()}));
  }
  const sameCustomer=(a,b)=>!!a&&!!b&&a.id===b.id&&a.name===b.name&&a.username===b.username;
  // The cloud identity is the authority for customer role; a Chat profile name is editable.
  function customerDirectory(client,workspaceId,ownerId,allowed) {
    return async function customers(refresh=false) {
      const valid=()=>{if(!allowed()||root.document.hidden||root.navigator.onLine===false)throw Error('ACCESS_DENIED');};
      valid();
      const result=refresh?await client.request('session.snapshot',{},{assertAuthorized:valid}):client.getSnapshot();
      valid();
      const identity=refresh?result?.identity:result;
      const actor=identity?.currentAccount;
      if(result?.workspaceId!==workspaceId||actor?.id!==ownerId||actor.role!=='owner'||actor.status!=='active'||
        (Array.isArray(identity.allowedApps)&&!identity.allowedApps.includes('chat'))||identity.restrictedApps?.includes?.('chat'))throw Error('ACCESS_DENIED');
      return customerList(identity.accounts);
    };
  }
  const currencyCodes=['TRY','USD','EUR','GBP','SAR','AED','IQD','SYP','RUB','QAR','KWD','JOD','EGP','CNY'];
  const validCurrency=code=>currencyCodes.includes(code)||(/^[A-Z]{3}$/.test(code)&&Intl.supportedValuesOf?.('currency').includes(code));
  function priceMath(unit) {
    const digits=unit?new Intl.NumberFormat('en',{style:'currency',currency:unit}).resolvedOptions().maximumFractionDigits:2;
    const divisor=10n**BigInt(7-digits);
    return {extended:(q,p)=>(q.units*p.units+divisor/2n)/divisor, money(units){
      const s=String(units).padStart(digits+1,'0');
      return (digits?s.slice(0,-digits)+'.'+s.slice(-digits):s)+' '+unit;
    }};
  }
  function quotation(draft,t) {
    const who=clean(draft.recipient).trim(),unit=clean(draft.currency).trim().toUpperCase(),note=clean(draft.text).trim();
    const items=Array.isArray(draft.items)?draft.items:[];
    let missing=!who?'missing':'',sum=0n;
    if(!items.length)missing||='addModel';
    if((who&&!safeName(who))||items.length>100||!validCurrency(unit)&&unit)missing='invalid';
    const math=priceMath(validCurrency(unit)?unit:'');
    const rows=items.map(item=>{
      const name=clean(item?.name).trim(),q=decimal(item?.qty,3),p=decimal(item?.price,4);
      if(!name)missing||='addModel';
      else if(!safeName(name))missing||='invalid';
      if(!q?.units)missing||='needQty';
      if(!p)missing||='needPrice';
      let amount='';
      if(q?.units&&p&&unit){const ext=math.extended(q,p);sum+=ext;amount=math.money(ext);}
      return [name||'…',q?.display||'…',p?.display||'…',amount];
    });
    if(!unit)missing||='needUnit';
    const total=missing?'':math.money(sum);
    const lines=rows.map(([n,q,p,a])=>n+'   '+q+' × '+p+(a?' = '+a:''));
    const text=[t('quoteTitle'),who&&t('customer')+' · '+who,...lines,total&&t('total')+' · '+total,note&&t('notes')+' · '+note].filter(Boolean).join('\n');
    if(text.length>8000)missing='tooLong';
    return {who,unit,note,rows,missing,text,total};
  }
  // Store an opaque key and an idempotency token only, never the recipient, quote or voice.
  const sentAttempts=new Map();
  async function reserveQuote(scope,target,text) {
    const data=new TextEncoder().encode(JSON.stringify([scope,target.id,text]));
    const digest=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
    const key='wow.quote.v1',now=Date.now();
    const readLog=()=>{
      try{
        const log=JSON.parse(root.localStorage.getItem(key));
        if(Array.isArray(log))return log.filter(r=>r&&quoteId(r.id)&&Number.isFinite(r.until)&&r.until>now&&typeof r.sent==='boolean');
      }catch{}
      return [];
    };
    // Keep unresolved receipts for the page lifetime even with storage disabled.
    const prior=readLog().find(r=>r.digest===digest)||sentAttempts.get(digest);
    const valid=prior&&(!prior.sent||now<prior.until);
    const record=valid?prior:{digest,id:root.crypto.randomUUID(),until:now+86400000,sent:false};
    function save(){
      for(const [k,v] of sentAttempts)if(v.sent&&v.until<=now)sentAttempts.delete(k);
      sentAttempts.set(digest,record);
      const log=[record,...readLog().filter(r=>r.digest!==digest)].slice(0,100);
      try{root.localStorage.setItem(key,JSON.stringify(log));}catch{}
    }
    if(!valid)save();
    return {id:record.id,already:record.sent===true,accepted(){record.sent=true;record.until=Date.now()+300000;save();}};
  }

  // A call can prepare and correct an estimate while hidden. A new review in
  // the visible dialog is required before a distinct confirmation may send it.
  function quoteFlow({host,language,draft,delivery,scope,active,visible,onPrompt,onEdit,onClose,onBusy,voice}) {
    const t=key=>labels[key][Math.max(0,languages.indexOf(language))];
    const box=node('section','mg-draft mg-quote'),summary=node('div','mg-quote-summary');
    const status=node('div','mg-status mg-quote-status'),options=node('div','mg-draft-roster'),footer=node('div','mg-draft-actions');
    box.setAttribute('aria-label',t('quoteTitle'));
    status.setAttribute('role','status');
    const pdf=root.WOWRobotPDF;
    const format=node('div','mg-quote-format');
    let attach=!!pdf||draft.format==='pdf',images=[],cached=null,ready=false;
    box.append(summary,format,status,options,footer);host.append(box);
    let current=draft,quote,choice=null,recipients=[],closed=false,busy=false,revision=0,review=null;
    const valid=()=>!closed&&box.isConnected&&active();
    const foreground=()=>valid()&&visible()&&!document.hidden;
    const canSend=()=>foreground()&&scope&&delivery?.allowed?.()===true&&typeof delivery.customers==='function';
    function button(label,handler,primary=false){
      const b=node('button','mg-btn'+(primary?' mg-allow':''),label);
      b.type='button';
      b.addEventListener('click',e=>{
        if(e.isTrusted&&box.contains(b)&&!busy&&foreground())handler();
      });
      return b;
    }
    function clearChoice(){
      revision++;review=null;choice=null;recipients=[];options.replaceChildren();footer.replaceChildren();
    }
    function dispose(){closed=true;clearChoice();cached=null;images=[];current=quote=null;box.remove();}
    function formats(){
      format.replaceChildren();
      if(!pdf||!quote||quote.missing||!ready||busy)return;
      for(const [key,value] of [['attachment',true],['plain',false]]){
        const option=button(t(key),()=>{if(attach!==value){attach=value;void refresh();}});
        option.setAttribute('aria-pressed',String(attach===value));option.dataset.quote=key;
        format.append(option);
      }
      if(attach&&typeof pdf.download==='function'){
        const save=button(t('savePdf'),async()=>{
          if(!foreground()||!ready)return;
          const mark=revision;
          const check=()=>{if(!foreground()||revision!==mark)throw Error('STALE_QUOTE');};
          save.disabled=true;const previous=status.textContent;status.textContent=t('creating');
          try{
            const file=await documentFor(check);check();pdf.download(file,check);status.textContent=previous;
          }catch{if(foreground()&&revision===mark)notice(t('pdfError'),false);}
          finally{save.disabled=false;}
        });
        save.dataset.quote='savePdf';format.append(save);
      }
    }
    async function documentFor(assertLive){
      assertLive();
      if(!ready||!pdf||!attach)throw Error('PDF_UNAVAILABLE');
      const currentQuote=quote,photos=images;
      if(cached&&cached.text===currentQuote.text&&cached.photos===photos&&cached.file)return cached.file;
      const file=await pdf.create({quote:currentQuote,photos,language,assertLive});
      assertLive();
      if(quote!==currentQuote||images!==photos)throw Error('STALE_QUOTE');
      cached={text:quote.text,photos,file};
      return file;
    }
    function notice(message,announce=true,prompt=message){
      status.textContent=message;
      if(!document.hidden)host.scrollTop=host.scrollHeight;
      if(announce&&valid())onPrompt(prompt);
    }
    function controls(){
      const edit=button(t('editQuote'),()=>onEdit(current));
      edit.dataset.quote='edit';
      const cancel=button(t('cancelQuote'),()=>onClose(t('cancelledQuote')));
      cancel.dataset.quote='cancel';
      footer.replaceChildren(edit,cancel);
    }
    const confirmWords=['أكّد إرسال البروفرما','Confirm proforma delivery','Proformayı göndermeyi onayla','Confirmer l’envoi de la facture pro forma','Подтверждаю отправку проформы'][languages.indexOf(language)];
    function username(person){
      const tag=node('bdi','','@'+person.username);tag.dir='ltr';return tag;
    }
    function retryButton(){
      const retry=button(t('retryQuote'),()=>refresh(true,true));
      retry.dataset.quote='retry';footer.prepend(retry);
    }
    function choose(person,announce=true){
      if(!canSend()||!recipients.includes(person))return;
      revision++;choice=person;
      if(current.recipient!==person.name){
        current={...current,recipient:person.name};quote=quotation(current,t);showSummary();
        if(quote.missing){review=null;return notice(t(quote.missing),announce);}
      }
      const label=node('span','mg-draft-to');
      label.append(node('bdi','',person.name),' · ',username(person));
      label.dataset.quote='recipient';
      options.replaceChildren(label);
      controls();
      formats();
      const ticket=review={person,text:quote.text,attach,photos:images,until:Date.now()+120000,revision};
      const send=button(t('send'),()=>commit(ticket),true);
      send.dataset.quote='send';
      footer.prepend(send);
      const say=voice()&&confirmWords;
      const prompt=language==='ar'&&say?'راجع المستلم والمجموع، وقل عبارة التأكيد الظاهرة أو اضغط تأكيد الإرسال.':t('verifyQuote');
      const explanation=language==='ar'&&say?'للتأكيد قل «'+confirmWords+'» أو اضغط الزر.':t('verifyQuote')+(say?' «'+confirmWords+'»':'');
      notice(explanation,announce,prompt);
    }
    function showSummary(){
      const header=node('div','mg-draft-head');
      header.append(node('strong','',t('quoteTitle')),node('bdi','mg-status',quote.unit));
      const who=node('bdi','mg-quote-name',quote.who||'—');
      summary.replaceChildren(header,who);
      for(const [index,[name,q,p,a]] of quote.rows.entries()){
        const row=node('div','mg-quote-line');
        const units=node('bdi','',q+' × '+p);
        const title=node('span','mg-quote-model');
        if(ready&&images[index]){
          const thumb=node('img','mg-product-photo');thumb.src=images[index];thumb.alt=name;thumb.decoding='async';
          title.append(thumb);
        }
        title.append(node('bdi','',name));
        units.dir='ltr';row.append(title,units,node('bdi','',a||'—'));summary.append(row);
      }
      if(quote.total){
        const total=node('div','mg-draft-head');
        total.append(node('strong','',t('total')),node('bdi','mg-draft-total',quote.total));summary.append(total);
      }
      if(ready&&attach&&images.length){
        const count=images.filter(Boolean).length;
        summary.append(node('small','mg-photo-count',count?t('photos')+' · '+count+' / '+images.length:t('noPhoto')));
      }
      if(quote.note)summary.append(node('p','mg-draft-preview',quote.note));
    }
    async function refresh(announce=true,force=false) {
      if(!valid()||busy)return;
      clearChoice();controls();quote=quotation(current,t);images=[];ready=false;formats();showSummary();
      if(quote.missing)return notice(t(quote.missing),announce);
      if(!foreground())return notice(t('waitQuote'),announce);
      const mark=revision;
      if(attach&&!pdf){retryButton();return notice(t('pdfError'),announce);}
      if(pdf){
        const check=()=>{if(!foreground()||revision!==mark)throw Error('STALE_QUOTE');};
        status.textContent=t('fetching');
        try{
          const retained=cached?.text===quote.text&&pdf.current?.(cached.photos)?cached.photos:null;
          const loaded=retained||await pdf.photos(quote,check);
          check();images=loaded;ready=true;showSummary();formats();
        }catch{
          if(foreground()&&revision===mark){retryButton();notice(t('pdfError'),announce);}
          return;
        }
      }
      if(!canSend())return notice(t('onlyReview'),announce);
      status.textContent=t('loading');
      try{
        let accounts=await delivery.customers(force);
        if(!accounts.length&&!force&&mark===revision&&canSend())accounts=await delivery.customers(true);
        if(mark!==revision||!canSend())return;
        const handle=quote.who.startsWith('@'),match=norm(quote.who).replace(/^@/,'');
        recipients=accounts.filter(p=>norm(p.username)===match||!handle&&norm(p.name)===match);
        if(recipients.length===1)return choose(recipients[0],announce);
        if(!handle&&!recipients.length)recipients=accounts.filter(p=>norm(p.name).includes(match)||norm(p.username).includes(match));
        if(!recipients.length){retryButton();return notice(t('noCustomer'),announce);}
        if(recipients.length>10){recipients=[];return notice(t('noCustomer'),announce);}
        recipients.forEach((p,i)=>{
          const opt=button((i+1)+' · '+p.name+' · ',()=>choose(p));
          opt.append(username(p));
          opt.classList.add('mg-destination');options.append(opt);
        });
        notice(t('chooseCustomer'),announce);
      }catch{if(mark===revision&&foreground()){retryButton();notice(t('unavailable'),announce);}}
    }
    function pause(){
      clearChoice();ready=false;images=[];summary.replaceChildren();status.textContent="";
      format.replaceChildren();
      if(!closed&&!busy)controls();
    }
    async function commit(ticket){
      if(!ticket||busy||!canSend()||review!==ticket)return;
      if(ticket.until<Date.now()||ticket.text!==quotation(current,t).text){void refresh();return;}
      const {person,text}=ticket;
      const key=ticket.revision;
      const assertLive=()=>{
        if(!canSend()||revision!==key||ticket!==review||ticket.until<Date.now()||ticket.attach!==attach||images!==ticket.photos||
           !sameCustomer(person,choice)||ticket.text!==quotation(current,t).text)throw Error('STALE_QUOTE');
      };
      busy=true;box.setAttribute('aria-busy','true');
      footer.querySelectorAll('button').forEach(b=>b.disabled=true);
      status.textContent=t('sending');onBusy(true);
      let dispatched=false,done=false,duplicate=false,creating=attach;
      format.querySelectorAll('button').forEach(b=>b.disabled=true);
      try {
        if(attach)status.textContent=t('creating');
        const file=attach?await documentFor(assertLive):null;
        creating=false;assertLive();status.textContent=t('sending');
        const accounts=await delivery.customers(true);
        assertLive();
        if(!accounts.some(p=>sameCustomer(person,p)))throw Error('CHANGED_CONTACT');
        let found=false;
        for(let offset=0;offset<500;offset+=100){
          const directory=await delivery.request('chat.people',{query:person.username,staffOnly:false,offset},assertLive);
          assertLive();
          if(!Array.isArray(directory?.people))break;
          found=directory.people.some(p=>p.id===person.id&&p.username===person.username&&p.owner===false);
          if(found||directory.people.length<100)break;
        }
        if(!found)throw Error('UNAVAILABLE');
        const attempt=await reserveQuote(scope,person,attach?'pdf\n'+text:text);
        assertLive();
        if(attempt.already){duplicate=true;done=true;}
        else{
          const result=await delivery.request('chat.direct',{targetId:person.id},assertLive);
          assertLive();
          if(!quoteId(result?.roomId)||result.queued||result.ok===false)throw Error('NO_ROOM');
          dispatched=true;
          const sent=file?await pdf.send({file,roomId:result.roomId,text,requestId:attempt.id,delivery,assertLive})
            :await delivery.request('chat.send',{roomId:result.roomId,text,requestId:attempt.id,draftRevision:null},assertLive);
          if(sent?.ok===false||sent?.queued||typeof sent?.id!=='string'||!/^[1-9]\d*$/.test(sent.id))throw Error('NO_RECEIPT');
          attempt.accepted();done=true;
        }
      } catch { /* Never infer success or auto-retry when a receipt is missing. */ }
      finally {busy=false;box.removeAttribute('aria-busy');}
      if(closed)return;
      onBusy(false);
      if(!valid())return;
      if(done){
        onClose((duplicate?t('repeatQuote'):t('sent')+(attach?' · PDF':'')+' · '+person.name+' · \u2066@'+person.username+'\u2069'),true);
        return;
      }
      clearChoice();controls();formats();
      retryButton();
      notice(t(dispatched?'unknown':creating?'pdfError':'unavailable'));
    }
    function turn(text,ticket){
      if(busy||!valid())return;
      const s=norm(text);
      if(/^(?:الغ|الغاء|الغي|الغ المسوده|الغ المسودة|الغ البروفرما|cancel|cancel draft|iptal|annuler|отмена)$/u.test(s)){
        onClose(t('cancelledQuote'));return;
      }
      if(/^(?:تعديل|افتح التعديل|edit|duzenle|modifier|изменить)$/u.test(s)&&foreground())return onEdit(current);
      if(confirmWords&&(norm(confirmWords)===s||/^(?:اكد|اوكد) ارسال البر(?:و)?ف(?:و)?رم(?:ا|ة|ه)$/u.test(s))){
        if(ticket&&ticket===review&&canSend())void commit(ticket);
        else void refresh();
        return;
      }
      if(/^(?:(?:ابعثها|ابعتها|ارسلها|خليها|send) )?(?:pdf|بي دي اف|ملف pdf|نص فقط|text only)$/u.test(s)){
        attach=!/^(?:.* )?(?:نص فقط|text only)$/u.test(s);void refresh();return;
      }
      const select=s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).match(/^(?:اختار|اختر|اختيار|choose|select) (?:رقم )?(\d{1,2}|الاول|الثاني|الثالث)$/u);
      if(select&&foreground()&&!review&&recipients.length){
        const n=Number(select[1])||['','الاول','الثاني','الثالث'].indexOf(select[1]);
        if(recipients[n-1])return choose(recipients[n-1]);
      }
      if(/^(?:ارسلها|ابعثها|ابعتها|ارسل|راجع|اعرض البروفرما|send|send it|review)$/u.test(s))return void refresh();
      if(/^(?:كم المجموع|قديش المجموع|كم الاجمالي|total)$/u.test(s)){
        notice(quote.total||t(quote.missing));return;
      }
      const changed=parseQuote(text,current)||(!current.recipient&&/^[\p{L} ]{2,60}$/u.test(text)&&parseQuote('الزبون '+text,current));
      if(!changed){pause();retryButton();notice(t('clarifyQuote'));return;}
      current=changed;
      void refresh();
    }
    return {refresh,turn,pause,dispose,ticket:()=>!busy&&review&&foreground()?review:null};
  }

  const mounted=new WeakMap();
  function mount({host,active,language,draft,delivery,onQuote}={}) {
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
      const codes=new Set(currencyCodes);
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
        const {money,extended:extend}=priceMath(unit);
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
          const extended=extend(q,p);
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
    if (invoice && typeof onQuote==='function') {
      actions.append(button('reviewQuote',()=>{
        const data=render(true);
        if(data)onQuote({kind:'proforma',recipient:data.who,currency:currency.value,text:data.note,
          items:data.rows.map(([name,qty,price])=>({name,qty,price}))});
      },true));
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
  root.WOWRobotDrafts=Object.freeze({mount,parseQuote,quoteFlow,customerDirectory});
})(window);
