const currencies = ['TRY', 'SYP', 'USD', 'EUR'];
const prefix = 'cashbox-entry/';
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
  let version=0, saving=false, viewState='idle', displayedRows=[], statusMessage=null;
  const projection=form.querySelector('.wow-projection');
  const formatters=new Map();
  let balances=new Map();
  function preview(){
    projection.hidden=true;projection.textContent='';
    if(viewState!=='ready'||saving||!fields.amount.value||globalThis.WFAccountAccess&&!globalThis.WFAccountAccess.can('payments.edit'))return;
    const caption={ar:'الرصيد بعد الحركة',en:'Balance after entry',tr:'İşlem sonrası bakiye',fr:'Solde après opération',ru:'Остаток после операции'};
    try{
      const entry=makeEntry(Object.fromEntries(new FormData(form)), 'preview', '');
      const after=entry.legs.map(({currency,units})=>{
        const next=balances.get(currency)+units;
        if(!Number.isSafeInteger(next))throw Error();
        return format(next,currency);
      });
      projection.textContent=caption[language()]+' · '+after.join('  /  ');
      projection.hidden=false;
    }catch{ /* Partial input: the submit path owns validation messages. */ }
  }
  form.oninput=()=>{if(!saving&&statusMessage){statusMessage=null;paintStatus();}preview();};
  const format=(units,currency)=>{
    const lang=language(), key=lang+':'+currency;
    if(!formatters.has(key))formatters.set(key,new Intl.NumberFormat(lang==='ar'?'ar-u-nu-latn':lang,{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}));
    return formatters.get(key).format(units/100);
  };
  function paintStatus() {
    status.textContent=statusMessage?.key ? text(statusMessage.key) : statusMessage?.error ? cashboxErrorMessage(statusMessage.error,language()) : '';
    form.querySelector('button').textContent=text(saving?'saving':'save');
  }
  const statement=globalThis.WFBusinessApp==='accounting';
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
  function paintRows() {
    const output=box.querySelector('output'), list=box.querySelector('ol'), currency=fields.currency.value;
    list.replaceChildren();preview();
    if(viewState!=='ready') { output.textContent=viewState==='loading'?text('loading'):viewState==='error'?text('loadError'):''; return; }
    const value=balances.get(currency);
    output.textContent=Number.isSafeInteger(value)?text('balance')+'  '+format(value,currency):text('loadError');
    if(statement){
      list.setAttribute('aria-label',text('history')+' · '+currency);
      if(!displayedRows.length){list.textContent=text('empty');return;}
      const lang=language();
      const numbers=new Intl.NumberFormat(lang,{numberingSystem:'latn',minimumFractionDigits:2,maximumFractionDigits:2});
      const fragment=document.createDocumentFragment();
      for(const row of displayedRows)fragment.append(statementLine(row,currency,numbers,lang));
      list.append(fragment);
      reveal(list);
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
    paintRows(); paintStatus();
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
  async function render() {
    const revision=++version, currency=fields.currency.value;
    updateType();
    viewState='loading'; displayedRows=[]; paintRows();
    try {
      const [keys,invoices,payments]=await Promise.all([dbGetAllKeysRaw('settings'),dbGetAll('invoices'),dbGetAll('payments')]);
      const entries=await Promise.all(keys.filter(k=>String(k).startsWith(prefix)).map(k=>dbGet('settings',k)));
      if (revision!==version) return;
      const {groups,unattached}=WOWStatementCore.collectPayments(invoices,payments);
      const records=entries.filter(Boolean);
      const receipts=[...Array.from(groups.values()).flat(),...unattached];
      const indexed=cashIndex(records,receipts);
      balances=new Map();
      for(const [code,rows] of indexed){
        if(code===currency)displayedRows=rows.sort(newestFirst);
        balances.set(code,rows.reduce((sum,row)=>sum+row.units,0));
      }
      viewState='ready'; paintRows();
    } catch {
      if (revision===version) { viewState='error'; paintRows(); }
    }
  }
  const refreshWhenOpen=()=>{if(page.classList.contains('active')) render();};
  new MutationObserver(refreshWhenOpen).observe(page,{attributes:true,attributeFilter:['class']});
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  translate();
  refreshWhenOpen();
  fields.currency.onchange=render;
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
      await render();
    } catch(error) { statusMessage={error}; paintStatus(); }
    finally { saving=false; button.disabled=false; paintStatus(); preview(); }
  };
}
