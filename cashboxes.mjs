const currencies = ['TRY', 'SYP', 'USD', 'EUR'];
const prefix = 'cashbox-entry/';
const deckCopy = {
  ar:['الصندوق السابق','الصندوق التالي','صندوق الحركة'],
  en:['Previous cashbox','Next cashbox','Cashbox for this movement'],
  tr:['Önceki kasa','Sonraki kasa','İşlem kasası'],
  fr:['Caisse précédente','Caisse suivante','Caisse du mouvement'],
  ru:['Предыдущая касса','Следующая касса','Касса для операции']
};
const balanceFormats = new Map();

export function formatCashboxBalance(units, language = 'ar', currency) {
  if (!Number.isSafeInteger(units)) return '—';
  const lang = localeKey(language);
  const key = lang + ':' + (currency || '');
  if (!balanceFormats.has(key)) {
    const options = { numberingSystem: 'latn', minimumFractionDigits: 2, maximumFractionDigits: 2 };
    if (currency) Object.assign(options, { style: 'currency', currency });
    balanceFormats.set(key, new Intl.NumberFormat(lang, options));
  }
  const exact = BigInt(units), magnitude = exact < 0n ? -exact : exact;
  const whole = magnitude / 100n, fraction = String(magnitude % 100n).padStart(2, '0');
  const integer = exact < 0n ? whole ? -whole : -0 : whole;
  return balanceFormats.get(key).formatToParts(integer).map(part => part.type === 'fraction' ? fraction : part.value).join('');
}

const labels = {receipt:'قبض', expense:'صرف', transfer:'تحويل', opening:'رصيد افتتاحي', invoice:'دفعة فاتورة نقدية'};
const TEXT = {
  ar: {
    title:'صناديق العملات', cashbox:'الصندوق', type:'نوع الحركة', amount:'المبلغ', target:'إلى صندوق', received:'المبلغ المستلم بعملة الوجهة', note:'البيان', save:'حفظ الحركة', saving:'جارٍ الحفظ…', history:'سجل الصندوق',
    loading:'جارٍ قراءة الرصيد…', balance:'الرصيد المسجّل', empty:'لا توجد حركات مسجّلة في هذا الصندوق.', loadError:'تعذّرت قراءة الرصيد. أعد فتح الصندوق.', saved:'تم حفظ الحركة.', saveError:'تعذّر حفظ الحركة. احتفظ ببياناتك وحاول مجددًا.',
    amountInvalid:'أدخل مبلغًا موجبًا بدقة منزلتين على الأكثر.', amountPositive:'أدخل مبلغًا أكبر من صفر.', typeInvalid:'اختر الصندوق ونوع الحركة.', targetInvalid:'اختر صندوقًا آخر للتحويل.',
    receipt:'قبض', expense:'صرف', transfer:'تحويل', opening:'رصيد افتتاحي', invoice:'دفعة فاتورة نقدية', movement:'حركة مسجّلة', TRY:'الليرة التركية', SYP:'الليرة السورية', USD:'الدولار الأمريكي', EUR:'اليورو'
  },
  en: {
    title:'Cashboxes', cashbox:'Cashbox', type:'Movement type', amount:'Amount', target:'To cashbox', received:'Amount received in the destination currency', note:'Note', save:'Save movement', saving:'Saving…', history:'Cashbox history',
    loading:'Reading balance…', balance:'Recorded balance', empty:'No movements are recorded in this cashbox.', loadError:'The balance could not be read. Reopen the cashbox.', saved:'Movement saved.', saveError:'The movement could not be saved. Keep your input and try again.',
    amountInvalid:'Enter a positive amount with up to two decimal places.', amountPositive:'Enter an amount greater than zero.', typeInvalid:'Choose a cashbox and movement type.', targetInvalid:'Choose a different destination cashbox.',
    receipt:'Receipt', expense:'Expense', transfer:'Transfer', opening:'Opening balance', invoice:'Cash invoice payment', movement:'Recorded movement', TRY:'Turkish lira', SYP:'Syrian pound', USD:'US dollar', EUR:'Euro'
  },
  tr: {
    title:'Para kasaları', cashbox:'Kasa', type:'İşlem türü', amount:'Tutar', target:'Hedef kasa', received:'Hedef para biriminde alınan tutar', note:'Açıklama', save:'İşlemi kaydet', saving:'Kaydediliyor…', history:'Kasa hareketleri',
    loading:'Bakiye okunuyor…', balance:'Kayıtlı bakiye', empty:'Bu kasada kayıtlı hareket yok.', loadError:'Bakiye okunamadı. Kasayı yeniden açın.', saved:'İşlem kaydedildi.', saveError:'İşlem kaydedilemedi. Girdiğiniz bilgileri koruyup yeniden deneyin.',
    amountInvalid:'En fazla iki ondalık basamaklı pozitif bir tutar girin.', amountPositive:'Sıfırdan büyük bir tutar girin.', typeInvalid:'Kasa ve işlem türünü seçin.', targetInvalid:'Aktarım için başka bir kasa seçin.',
    receipt:'Tahsilat', expense:'Ödeme', transfer:'Transfer', opening:'Açılış bakiyesi', invoice:'Nakit fatura ödemesi', movement:'Kayıtlı hareket', TRY:'Türk lirası', SYP:'Suriye lirası', USD:'ABD doları', EUR:'Euro'
  },
  fr: {
    title:'Caisses', cashbox:'Caisse', type:'Type de mouvement', amount:'Montant', target:'Caisse de destination', received:'Montant reçu dans la devise de destination', note:'Libellé', save:'Enregistrer le mouvement', saving:'Enregistrement…', history:'Historique de la caisse',
    loading:'Lecture du solde…', balance:'Solde enregistré', empty:'Aucun mouvement enregistré dans cette caisse.', loadError:'Impossible de lire le solde. Rouvrez la caisse.', saved:'Mouvement enregistré.', saveError:'Impossible d’enregistrer le mouvement. Conservez votre saisie et réessayez.',
    amountInvalid:'Saisissez un montant positif avec deux décimales au maximum.', amountPositive:'Saisissez un montant supérieur à zéro.', typeInvalid:'Choisissez une caisse et un type de mouvement.', targetInvalid:'Choisissez une autre caisse de destination.',
    receipt:'Encaissement', expense:'Décaissement', transfer:'Transfert', opening:'Solde initial', invoice:'Paiement de facture en espèces', movement:'Mouvement enregistré', TRY:'Livre turque', SYP:'Livre syrienne', USD:'Dollar américain', EUR:'Euro'
  },
  ru: {
    title:'Кассы', cashbox:'Касса', type:'Тип операции', amount:'Сумма', target:'Касса получателя', received:'Полученная сумма в валюте получателя', note:'Примечание', save:'Сохранить операцию', saving:'Сохранение…', history:'История кассы',
    loading:'Загрузка баланса…', balance:'Учтённый баланс', empty:'В этой кассе нет записанных операций.', loadError:'Не удалось загрузить баланс. Откройте кассу заново.', saved:'Операция сохранена.', saveError:'Не удалось сохранить операцию. Сохраните введённые данные и повторите попытку.',
    amountInvalid:'Введите положительную сумму, не более двух знаков после запятой.', amountPositive:'Введите сумму больше нуля.', typeInvalid:'Выберите кассу и тип операции.', targetInvalid:'Выберите другую кассу для перевода.',
    receipt:'Поступление', expense:'Расход', transfer:'Перевод', opening:'Начальный остаток', invoice:'Оплата счёта наличными', movement:'Записанная операция', TRY:'Турецкая лира', SYP:'Сирийский фунт', USD:'Доллар США', EUR:'Евро'
  }
};
const localeKey = value => {
  const key = String(value || 'ar').toLowerCase().split(/[-_]/)[0];
  return Object.hasOwn(TEXT,key) ? key : 'en';
};
export function cashboxText(key, language = 'ar') { return TEXT[localeKey(language)][key] ?? TEXT.en[key] ?? key; }
// Entry validation/storage keep their existing contract. Only known validation
// messages are translated at the UI boundary; raw storage details are not UI copy.
export function cashboxErrorMessage(error, language = 'ar') {
  const key = ['amountInvalid','amountPositive','typeInvalid','targetInvalid'].find(key => TEXT.ar[key] === error?.message);
  return cashboxText(key || 'saveError',language);
}

function minor(value) {
  const normalized=String(value).trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/[٫,]/g,'.');
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) throw Error('أدخل مبلغًا موجبًا بدقة منزلتين على الأكثر.');
  const amount = Number(match[1])*100 + Number((match[2] || '').padEnd(2,'0'));
  if (!amount) throw Error('أدخل مبلغًا أكبر من صفر.');
  return amount;
}

export function makeEntry({currency,type,amount,target,received,note}, id, date) {
  if (!currencies.includes(currency) || !Object.hasOwn(labels,type) || type==='invoice') throw Error('اختر الصندوق ونوع الحركة.');
  const units = minor(amount);
  const legs = [{currency, units:['expense','transfer'].includes(type) ? -units : units}];
  if (type==='transfer') {
    if (!currencies.includes(target) || target===currency) throw Error('اختر صندوقًا آخر للتحويل.');
    legs.push({currency:target, units:minor(received)});
  }
  return {id:prefix+id, date, type, note, legs};
}

function cashIndex(entries, payments) {
  const byCurrency = new Map(currencies.map(code=>[code,[]]));
  for (const entry of entries) {
    if (!entry.id?.startsWith(prefix)) continue;
    for (const leg of entry.legs || []) {
      if (Number.isSafeInteger(leg.units))
        byCurrency.get(leg.currency)?.push({date:entry.date, type:entry.type, units:leg.units, note:entry.note});
    }
  }
  for (const {raw:p} of payments) {
    if (p.receiptType!=='cash') continue;
    const original = p.originalAmount!=null && !!p.originalCurrency;
    const denomination = original ? p.originalCurrency : p.amountBasis==='USD' ? 'USD' : p.currency;
    const rows=byCurrency.get(denomination==='TL'?'TRY':denomination);
    if(!rows)continue;
    const amount=Number(original?p.originalAmount:p.amount);
    const units=globalThis.WOWStatementCore?.cents?WOWStatementCore.cents(amount):Math.sign(amount)*Math.round(Math.abs(amount)*100);
    if (Number.isSafeInteger(units) && units) rows.push({date:p.date || '',type:'invoice', units, note:p.note || ''});
  }
  return byCurrency;
}
const newestFirst=(a,b)=>String(b.date).localeCompare(String(a.date));
export function cashRows(entries, payments, currency) {
  return (cashIndex(entries,payments).get(currency)||[]).sort(newestFirst);
}

// Describe only the signed change of this leg in the selected currency.
// A transfer has two different impacts and a correction can reverse either.
const balanceChange={
  ar:['زيادة في الرصيد','نقص في الرصيد','دون تغيير','أثر غير محدد'],
  en:['Balance increase','Balance decrease','No change','Undetermined'],
  tr:['Bakiye artışı','Bakiye azalışı','Değişiklik yok','Belirsiz'],
  fr:['Solde en hausse','Solde en baisse','Sans changement','Indéterminé'],
  ru:['Увеличение остатка','Уменьшение остатка','Без изменений','Не определено']
};
function statementLine(row,currency,numbers,language){
  const create=(tag,className,content)=>{
    const el=document.createElement(tag);
    el.className=className;
    if(content!=null)el.textContent=content;
    return el;
  };
  const known=Number.isSafeInteger(row.units);
  const sign=known?Math.sign(row.units):0;
  const code=sign>0?'in':sign<0?'out':'neutral';
  const mark=sign>0?'+':sign<0?'−':'';
  const line=create('li','cash-line');
  line.dataset.flow=code;
  const symbol=create('span','cash-symbol',mark||'·');
  symbol.setAttribute('aria-hidden','true');
  const info=create('div','cash-description');
  const kind=Object.hasOwn(labels,row.type)?row.type:'movement';
  info.append(create('strong','cash-kind',cashboxText(kind,language)));
  const day=globalThis.WOWStatementCore?.day?.(row.date);
  const date=create(day?'time':'span','cash-date',day||String(row.date||'').slice(0,10)||'—');
  if(day)date.dateTime=day;
  date.dir='ltr';info.append(date);
  const money=create('div','cash-change');
  const value=create('bdi','cash-value',known?mark+numbers.format(Math.abs(row.units)/100)+' '+currency:'—');
  value.dir='ltr';
  const label=balanceChange[language][!known?3:sign>0?0:sign<0?1:2];
  money.append(value,create('span','cash-impact',label));
  line.append(symbol,info,money);
  if(row.note){
    const note=create('small','cash-note',row.note);
    note.dir='auto';
    if(String(row.note).length>72){
      const details=create('details','cash-more');
      details.append(create('summary','',cashboxText('note',language)),note);
      line.append(details);
    }else line.append(note);
  }
  return line;
}

function mountSales() {
  const total=document.getElementById('s-total');
  const card=total?.closest('.wf-dash-sales');
  if (!card || card.querySelector('.sales-currencies')) return;
  const heading=document.createElement('div');
  heading.className='sales-heading';
  const icon=card.querySelector('.stat-icon');
  if(icon)heading.append(icon);
  heading.append(total.parentElement);
  card.prepend(heading);
  const list=document.createElement('dl');
  list.className='sales-currencies';
  card.append(list);
  const words={ar:['المبيعات حسب عملة الفاتورة','سعر أو مبلغ مفقود'],en:['Sales by invoice currency','Missing rate or amount'],tr:['Fatura para birimine göre satış','Kur veya tutar eksik'],fr:['Ventes par devise de facture','Taux ou montant manquant'],ru:['Продажи по валюте счёта','Нет курса или суммы']};
  function render(){
    if(typeof S==='undefined' || !globalThis.WOWStatementCore?.salesByCurrency)return;
    const lang=S.lang || 'ar', copy=words[lang] || words.en;
    list.setAttribute('aria-label',copy[0]);
    const regionNames=new Intl.DisplayNames([lang],{type:'currency'});
    const format=new Intl.NumberFormat(lang,{numberingSystem:'latn',maximumFractionDigits:2});
    const cells=[];
    for(const [code,row] of WOWStatementCore.salesByCurrency(S.invoices || [])){
      const cell=document.createElement('div'), label=document.createElement('dt'), amount=document.createElement('dd');
      label.textContent=code;
      let name=code;
      if (/^[A-Z]{3}$/.test(code)) name=regionNames.of(code);
      label.title=name;
      label.setAttribute('aria-label',name);
      amount.textContent=row.missing?'—':format.format(row.units/100);
      if(row.missing){
        const reason=document.createElement('small');
        reason.textContent=copy[1];
        amount.append(reason);
      }
      cell.append(label,amount);cells.push(cell);
    }
    list.replaceChildren(...cells);
  }
  new MutationObserver(render).observe(total,{childList:true,characterData:true,subtree:true});
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
}

export function mount() {
  mountSales();
  const page = document.querySelector('#page-cashboxes');
  if (!page || page.querySelector('.cashboxes')) return;
  const box = document.createElement('section');
  box.className='card cashboxes';
  box.innerHTML='<form><div class="cashbox-overview"><label><span data-cashbox-copy="cashbox"></span><select name="currency"></select></label><output aria-live="polite"></output></div><label><span data-cashbox-copy="type"></span><select name="type"></select></label><label><span data-cashbox-copy="amount"></span><input name="amount" type="text" dir="ltr" required inputmode="decimal"></label><label hidden><span data-cashbox-copy="target"></span><select name="target"></select></label><label hidden><span data-cashbox-copy="received"></span><input name="received" type="text" dir="ltr" inputmode="decimal"></label><label><span data-cashbox-copy="note"></span><input name="note" maxlength="180" dir="auto"></label><output class="wow-projection" data-wf-permission="payments.edit" aria-live="polite" hidden></output><button class="btn btn-p" type="submit" data-cashbox-copy="save"></button></form><p role="status"></p><h3 data-cashbox-copy="history"></h3><ol></ol>';
  page.querySelector('header').after(box);
  const form=box.querySelector('form'), fields=form.elements, status=box.querySelector('[role=status]');
  form.querySelector('button').dataset.wfPermission='payments.edit';
  for(const input of [fields.type,fields.amount,fields.target,fields.received,fields.note])input.closest('label').dataset.wfPermission='payments.edit';
  const language=()=>localeKey(document.documentElement.lang);
  const text=key=>cashboxText(key,language());
  for (const key of currencies) fields.currency.add(new Option(text(key)+' · '+key,key));
  for (const key of ['receipt','expense','transfer','opening']) fields.type.add(new Option(text(key),key));
  let version=0, saving=false, viewState='idle', statusMessage=null;
  let balances=new Map(), rowsByCurrency=new Map(), dataScope='', refreshFrame=0;
  const statement=globalThis.WFBusinessApp==='accounting';
  const viewAllowed=()=>!statement||!globalThis.WFAccountAccess||globalThis.WFAccountAccess.can('payments.view');
  let deck=null, deckController=null, deckTrack=null, deckPrev=null, deckNext=null;
  let viewedCurrency=fields.currency.value;
  const balanceCards=new Map();
  const format=(units,currency)=>formatCashboxBalance(units,language(),currency);
  const balanceScope=()=>{
    const cloud=globalThis.WFCloud?.getSnapshot?.();
    const access=globalThis.WFAccountAccess;
    return JSON.stringify([cloud?.workspaceId,cloud?.userId,cloud?.authGeneration,cloud?.sessionVersion,
      cloud?.authenticated,access?.actor?.()?.id,access?.cartKey?.()]);
  };
  const replaceText=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
  function setBalanceGlyph(icon,value) {
    const role=!Number.isSafeInteger(value)?'unknown':value<0?'negative':'balance';
    if (icon.dataset.cashEmphasis===role) return;
    icon.dataset.cashEmphasis=role;
    if (role==='balance') icon.innerHTML=globalThis.WFMarkSectionIcons?.svg('cashboxes')||'';
    else icon.textContent=role==='negative'?'↓':'—';
  }
  function updateDeck({ realign=true }={}) {
    if (!deck) return;
    deckTrack.setAttribute('aria-label',text('title'));
    const [previous,next,source]=deckCopy[language()];
    replaceText(box.querySelector('[data-cashbox-copy="cashbox"]'),source);
    deckPrev.setAttribute('aria-label',previous);
    deckNext.setAttribute('aria-label',next);
    for (const [code,card] of balanceCards) {
      const value=viewState==='ready'?balances.get(code):undefined;
      replaceText(card.name,text(code));
      replaceText(card.caption,text('balance'));
      replaceText(card.value,formatCashboxBalance(value,language()));
      setBalanceGlyph(card.icon,value);
    }
    const show=viewState==='ready'&&viewAllowed();
    const wasHidden=deck.hidden;
    deck.hidden=!show;
    box.toggleAttribute('data-cash-deck-ready',show);
    if (show&&(realign||wasHidden)) deckController.select(currencies.indexOf(viewedCurrency),{ smooth:false, notify:false });
  }
  function chooseCurrency(code) {
    if (!currencies.includes(code)||!viewAllowed()) return;
    if (viewedCurrency===code) return;
    // Browsing changes the balance and history only. FormData still reads
    // the explicit source and destination controls in the movement form.
    viewedCurrency=code;
    paintRows();
    if (deck&&document.documentElement.dataset.wfMotion!=='reduced'&&!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const icon=balanceCards.get(code)?.icon;
      if (icon&&page.classList.contains('active')) globalThis.WFNavigationMotion?.reveal?.(icon);
    }
  }
  if (statement&&globalThis.WFCashCarousel) {
    deck=document.createElement('section');
    deck.className='cashbox-deck';
    deck.dataset.cashCarousel='';
    deck.hidden=true;
    deckTrack=document.createElement('div');
    deckTrack.dataset.cashCarouselTrack='';
    deckTrack.tabIndex=0;
    deckTrack.setAttribute('role','region');
    const controls=document.createElement('div');
    controls.className='cash-deck-controls';
    const arrow=(dataset,direction)=>{
      const button=document.createElement('button');
      button.type='button';
      button.dataset[dataset]='';
      button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+direction+'"/></svg>';
      return button;
    };
    deckPrev=arrow('cashPrev','m15 6-6 6 6 6');
    deckNext=arrow('cashNext','m9 6 6 6-6 6');
    const index=document.createElement('span');
    index.dataset.cashIndex='';
    index.dir='ltr';
    index.setAttribute('role','status');
    index.setAttribute('aria-live','polite');
    index.setAttribute('aria-atomic','true');
    controls.append(deckPrev,index,deckNext);
    for(const code of currencies){
      const card=document.createElement('article');
      card.className='cashbox-balance-slide';
      card.dataset.cashSlide='';
      card.dataset.cashCurrency=code;
      const header=document.createElement('div');
      header.className='cashbox-balance-head';
      const title=document.createElement('span');
      title.className='cashbox-balance-title';
      const identity=document.createElement('span');
      identity.className='cashbox-balance-identity';
      const icon=document.createElement('span');
      icon.className='cashbox-balance-icon';
      icon.setAttribute('aria-hidden','true');
      const currencyCode=document.createElement('bdi');
      currencyCode.className='cashbox-balance-code';
      currencyCode.dir='ltr';
      currencyCode.textContent=code;
      identity.append(icon,title);
      header.append(identity,currencyCode);
      const data=document.createElement('div');
      data.className='cashbox-balance-data';
      const caption=document.createElement('span');
      caption.className='cashbox-balance-caption';
      const value=document.createElement('bdi');
      value.dir='ltr';
      value.className='cashbox-balance-value';
      data.append(caption,value);
      card.append(header,data);
      deckTrack.append(card);
      balanceCards.set(code,{name:title,caption,value,icon});
    }
    deck.append(deckTrack,controls);
    box.prepend(deck);
    deckController=globalThis.WFCashCarousel.mount(deck,{
      index:currencies.indexOf(fields.currency.value),
      onChange(index,card){chooseCurrency(card.dataset.cashCurrency);}
    });
  }
  const projection=form.querySelector('.wow-projection');
  function preview(){
    projection.hidden=true;projection.textContent='';
    if(viewState!=='ready'||saving||!fields.amount.value||globalThis.WFAccountAccess&&!globalThis.WFAccountAccess.can('payments.edit'))return;
    const caption={ar:'الرصيد بعد الحركة',en:'Balance after entry',tr:'İşlem sonrası bakiye',fr:'Solde après opération',ru:'Остаток после операции'};
    try{
      const entry=makeEntry(Object.fromEntries(new FormData(form)), 'preview', '');
      const after=entry.legs.map(({currency,units})=>{
        const before=balances.get(currency);
        const next=before+units;
        if(!Number.isSafeInteger(before)||!Number.isSafeInteger(next))throw Error();
        return format(next,currency);
      });
      projection.textContent=caption[language()]+' · '+after.join('  /  ');
      projection.hidden=false;
    }catch{ /* Partial input: the submit path owns validation messages. */ }
  }
  form.oninput=()=>{if(!saving&&statusMessage){statusMessage=null;paintStatus();}preview();};
  function paintStatus() {
    status.textContent=statusMessage?.key ? text(statusMessage.key) : statusMessage?.error ? cashboxErrorMessage(statusMessage.error,language()) : '';
    form.querySelector('button').textContent=text(saving?'saving':'save');
  }

  const history=box.querySelector('ol');
  function reveal(el){
    if(page.classList.contains('active')&&!document.documentElement.hasAttribute('data-wf-calm')&&
       document.documentElement.dataset.wfMotion!=='reduced'&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
      globalThis.WFNavigationMotion?.reveal?.(el);
  }
  if(statement){
    history.classList.add('cash-statement');
    history.addEventListener('toggle',event=>{
      if(event.target.matches('details.cash-more[open]'))reveal(event.target.querySelector('.cash-note'));
    },true);
  }
  function paintRows({ animate=true, refreshHistory=true }={}) {
    const output=box.querySelector('output'), list=box.querySelector('ol'), currency=deckController?viewedCurrency:fields.currency.value;
    const displayedRows=rowsByCurrency.get(currency)||[];
    if (refreshHistory) list.replaceChildren();
    preview();
    if(viewState!=='ready') { replaceText(output,viewState==='loading'?text('loading'):viewState==='error'?text('loadError'):''); return; }
    const value=balances.get(currency);
    replaceText(output,Number.isSafeInteger(value)?text('balance')+'  '+format(value,currency):text('loadError'));
    if (!refreshHistory) return;
    if(statement){
      list.setAttribute('aria-label',text('history')+' · '+currency);
      if(!displayedRows.length){list.textContent=text('empty');return;}
      const lang=language();
      const numbers=new Intl.NumberFormat(lang,{numberingSystem:'latn',minimumFractionDigits:2,maximumFractionDigits:2});
      const fragment=document.createDocumentFragment();
      for(const row of displayedRows)fragment.append(statementLine(row,currency,numbers,lang));
      list.append(fragment);
      if (animate) reveal(list);
      return;
    }
    for(const row of displayedRows) {
      const li=document.createElement('li'), detail=document.createElement('span'), value=document.createElement('bdi'), meta=document.createElement('small');
      detail.textContent=text(Object.hasOwn(labels,row.type)?row.type:'movement');
      value.textContent=format(row.units,currency);
      // These are saved user values, never translation keys or authored UI.
      meta.textContent=[String(row.date).slice(0,10),row.note].filter(Boolean).join(' · ');
      meta.dir='auto'; li.append(detail,value,meta); list.append(li);
    }
    if(!displayedRows.length)list.textContent=text('empty');
  }
  function translate() {
    box.dir=language()==='ar'?'rtl':'ltr';
    for(const label of box.querySelectorAll('[data-cashbox-copy]'))label.textContent=text(label.dataset.cashboxCopy);
    for(const option of fields.currency.options)option.textContent=text(option.value)+' · '+option.value;
    for(const option of fields.type.options)option.textContent=text(option.value);
    for(const option of fields.target.options)option.textContent=text(option.value);
    for(const label of document.querySelectorAll('[data-wf-ui="Cashboxes"]'))label.textContent=text('title');
    // Repaint the already read rows, preserving selected options and every
    // draft input. A language change does not need another storage request.
    updateDeck(); paintRows(); paintStatus();
  }
  function updateType() {
    const currency=fields.currency.value;
    const transfer=fields.type.value==='transfer';
    const previous=fields.target.value;
    fields.target.replaceChildren(...currencies.filter(c=>c!==currency).map(c=>new Option(text(c),c)));
    if (previous && previous!==currency) fields.target.value=previous;
    for (const input of [fields.target,fields.received]) {
      input.closest('label').hidden=!transfer;
      input.disabled=!transfer;
      input.required=transfer;
    }
  }
  function clearView(state='idle') {
    balances=new Map();
    rowsByCurrency=new Map();
    viewState=state;
    updateDeck();
    paintRows();
  }
  function historyDiffers(previous,next) {
    return previous.length!==next.length||previous.some((row,i)=>{
      const other=next[i];
      return row.date!==other.date||row.type!==other.type||row.units!==other.units||row.note!==other.note;
    });
  }
  async function render({ background=false }={}) {
    const revision=++version, scope=balanceScope();
    const permitted=viewAllowed();
    const retain=background&&permitted&&viewState==='ready'&&dataScope===scope;
    if (!background) updateType();
    dataScope=scope;
    if (!retain) clearView(permitted?'loading':'idle');
    const current=()=>revision===version&&scope===balanceScope()&&viewAllowed();
    if (!permitted) return;
    try {
      const [keys,invoices,payments]=await Promise.all([dbGetAllKeysRaw('settings'),dbGetAll('invoices'),dbGetAll('payments')]);
      if (!current()) return;
      const entries=await Promise.all(keys.filter(k=>String(k).startsWith(prefix)).map(k=>dbGet('settings',k)));
      if (!current()) return;
      const {groups,unattached}=WOWStatementCore.collectPayments(invoices,payments);
      const receipts=[...Array.from(groups.values()).flat(),...unattached];
      const index=cashIndex(entries.filter(Boolean),receipts);
      const nextBalances=new Map();
      for (const [code,rows] of index) {
        rows.sort(newestFirst);
        const exact=rows.reduce((sum,row)=>sum+BigInt(row.units),0n);
        nextBalances.set(code,Number(exact));
      }
      const currency=deckController?viewedCurrency:fields.currency.value;
      const refreshHistory=!retain||historyDiffers(rowsByCurrency.get(currency)||[],index.get(currency)||[]);
      balances=nextBalances;
      rowsByCurrency=index;
      viewState='ready';
      updateDeck({ realign:!retain });
      paintRows({ animate:!background,refreshHistory });
    } catch {
      if (current()) clearView('error');
    }
  }
  function cancelRefresh() {
    if (refreshFrame) cancelAnimationFrame(refreshFrame);
    refreshFrame=0;
  }
  const refreshWhenOpen=()=>{
    cancelRefresh();
    if (page.classList.contains('active')) render();
    else {
      version++;
      dataScope='';
      clearView();
    }
  };
  let lastActive=page.classList.contains('active');
  new MutationObserver(()=>{
    const active=page.classList.contains('active');
    if (active===lastActive) return;
    lastActive=active;
    refreshWhenOpen();
  }).observe(page,{attributes:true,attributeFilter:['class']});
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if (statement) {
    const onScopeChange=()=>{
      if (!page.classList.contains('active')) return;
      // An equivalent connection/session signal must not cancel de-duplicated
      // refreshes or clear the user's active cash movement.
      if (dataScope===balanceScope()&&((viewState==='idle')===!viewAllowed())) return;
      refreshWhenOpen();
    };
    for (const event of ['wf-cloud-session-change','wf-account-access-change']) window.addEventListener(event,onScopeChange);
    window.addEventListener('wf-cloud-data-change',event=>{
      if (!page.classList.contains('active')||!viewAllowed()||refreshFrame) return;
      const stores=event.detail?.stores;
      if (!Array.isArray(stores)||!stores.some(store=>['settings','payments','invoices'].includes(store))) return;
      refreshFrame=requestAnimationFrame(()=>{
        refreshFrame=0;
        if (page.classList.contains('active')&&viewAllowed()) render({ background:true });
      });
    });
  }
  translate();
  refreshWhenOpen();
  fields.currency.onchange=()=>{
    if (!deckController) return render();
    updateType();
    preview();
  };
  fields.type.onchange=()=>{updateType();preview();};
  form.onsubmit=async event=>{
    event.preventDefault();
    if(globalThis.WFAccountAccess&&!globalThis.WFAccountAccess.allow('payments.edit'))return;
    if (saving) return;
    saving=true;
    const button=form.querySelector('button');
    button.disabled=true; paintStatus();
    try {
      const data=Object.fromEntries(new FormData(form));
      const entry=makeEntry(data,wfNewRecordId(),new Date().toISOString());
      const submitted=JSON.stringify(data);
      await dbPut('settings',entry);
      // Do not erase a second draft typed while the first write was in flight.
      if(submitted===JSON.stringify(Object.fromEntries(new FormData(form)))){
        fields.amount.value=fields.received.value=fields.note.value='';
        statusMessage={key:'saved'};
        form.dispatchEvent(new CustomEvent('wf-cashbox-entry-saved',{bubbles:true}));
      }else statusMessage=null;
      paintStatus();
      await render({ background:statement });
    } catch(error) { statusMessage={error}; paintStatus(); }
    finally { saving=false; button.disabled=false; paintStatus(); preview(); }
  };
}
