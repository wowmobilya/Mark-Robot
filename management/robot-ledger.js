/* Owner-only, reviewed accounting commands. Use the same cloud transactions as
   Finance and the invoice sync service. No local shadow ledger or auto-retries. */
(function (root) {
  'use strict';
  const reviews = new WeakMap();
  const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[1-8][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
  const clean = v => typeof v === 'string' && !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(v) ? v.trim() : '';
  const norm = v => clean(v).normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/\s+/g,' ');
  const boxName = v => norm(v).replace(/^(?:ال)?صندوق\s+/,'');
  const id = v => Number.isSafeInteger(v) || !!clean(v);
  const words = {
    company:'الشركة الرئيسية|Main company|Ana şirket|Société principale|Основная компания',
    date:'التاريخ|Date|Tarih|Date|Дата', customer:'العميل|Customer|Müşteri|Client|Клиент',
    vendor:'المورّد|Supplier|Tedarikçi|Fournisseur|Поставщик', box:'الصندوق|Cashbox|Kasa|Caisse|Касса',
    accountKind:'نوع الحساب|Account type|Hesap türü|Type de compte|Тип счёта',
    bank:'مصرفي|Bank|Banka|Banque|Банк', custody:'عهدة|Custody|Emanet|Dépôt|Подотчёт',
    source:'من صندوق|From|Çıkan kasa|Depuis|Из кассы', target:'إلى صندوق|To|Giren kasa|Vers|В кассу',
    settlement:'التسوية|Settlement|Ödeme|Règlement|Расчёт',
    deferred:'بيع آجل دون قبض أو ضريبة مضافة|Credit sale, no receipt or added VAT|Vadeli satış, tahsilat ve ek KDV yok|Vente à crédit, sans encaissement ni TVA ajoutée|Продажа в кредит без оплаты и дополнительного НДС',
    purchase:'فاتورة شراء مدفوعة من الصندوق|Paid purchase invoice from cashbox|Kasadan ödenen alış faturası|Facture d’achat réglée en caisse|Оплаченная закупка из кассы',
    receipt:'قبض في الصندوق دون ربط بفاتورة|Cash receipt, not allocated to an invoice|Faturadan bağımsız tahsilat|Encaissement non affecté à une facture|Приход без привязки к счёту',
    payment:'صرف من الصندوق دون ربط بفاتورة|Cash payment, not allocated to an invoice|Faturadan bağımsız ödeme|Décaissement non affecté à une facture|Расход без привязки к счёту',
    rate:'سعر الصرف|Exchange rate|Kur|Taux de change|Курс',
    cash:'صافي حركة الصندوق|Net cash flow|Net nakit akışı|Flux net de trésorerie|Чистый денежный поток',
    due:'المتبقي على فواتير البيع بالدولار|Open sales invoices in USD|Açık satış faturaları (USD)|Ventes à régler en USD|Остаток по счетам в USD',
    count:'عدد الحركات|Entries|Hareketler|Opérations|Операции',
    recent:'أحدث الحركات|Latest entries|Son işlemler|Dernières opérations|Последние операции',
    review:'تحتاج مراجعة|Review needed|Kontrol gerekli|À vérifier|Проверить',
    reference:'المرجع|Reference|Referans|Référence|Номер',
    ACCESS_DENIED:'يتطلب التنفيذ اتصالاً وحساب المالك وصلاحية المحاسبة.|An online owner with accounting access is required.|Muhasebe erişimli şirket sahibi çevrimiçi olmalı.|Accès comptable du propriétaire en ligne requis.|Требуется доступ владельца к бухгалтерии онлайн.',
    BOOK:'هذا الأمر متاح للشركة الرئيسية فقط.|Available for the main company only.|Yalnızca ana şirkette kullanılabilir.|Réservé à la société principale.|Только для основной компании.',
    INVALID:'راجع البيانات والكميات والأسعار والعملة.|Check details, quantities, prices and currency.|Bilgileri, miktarı, fiyatı ve para birimini kontrol edin.|Vérifiez les données, quantités, prix et devise.|Проверьте данные, количество, цены и валюту.',
    PARTY:'حدّد اسمًا واحدًا مطابقًا للحساب.|Choose one exact account name.|Tek bir hesap seçin.|Choisissez un seul compte.|Выберите один счёт.',
    BOX:'حدّد صندوقًا مختلفًا بالعملة المطلوبة.|Choose a distinct cashbox in that currency.|Bu para biriminde farklı bir kasa seçin.|Choisissez une caisse distincte dans cette devise.|Выберите другую кассу в этой валюте.',
    PRODUCT:'حدّد اسم المنتج المطابق في المعرض.|Use the exact catalog product name.|Tam ürün adını seçin.|Indiquez le nom exact du produit.|Укажите точное название товара.',
    FX:'حدّث سعر صرف الدولار في المحاسبة أولاً.|Update the USD rate in Accounting first.|Önce USD kurunu güncelleyin.|Actualisez le taux USD.|Обновите курс USD.',
    STALE:'تغيّرت بيانات المراجعة. جهّز الطلب من جديد.|Details changed. Review again.|Bilgiler değişti. Yeniden inceleyin.|Données modifiées. Vérifiez à nouveau.|Данные изменились. Проверьте снова.',
    LIMIT:'البيانات كثيرة للمراجعة الصوتية. استخدم المحاسبة.|Too many rows for voice review. Use Accounting.|Çok fazla kayıt var. Muhasebeyi kullanın.|Trop de lignes. Utilisez la comptabilité.|Слишком много записей. Откройте бухгалтерию.',
    READ:'تعذّرت قراءة بيانات الحساب. حاول لاحقًا.|Unable to read the ledger. Try later.|Defter okunamadı. Sonra deneyin.|Lecture impossible. Réessayez plus tard.|Не удалось прочитать данные. Повторите позже.',
    FUNDS:'الرصيد غير كافٍ.|Insufficient balance.|Yetersiz bakiye.|Solde insuffisant.|Недостаточно средств.',
    UNCERTAIN:'لم يصل تأكيد الحفظ. راجع السجل قبل أي طلب جديد.|No confirmation received. Check the ledger before a new request.|Onay alınamadı. Yeni işlemden önce kaydı kontrol edin.|Aucune confirmation. Vérifiez le journal avant une nouvelle opération.|Нет подтверждения. Проверьте журнал перед новой операцией.'
  };
  function localized(language) {
    const idx = ['ar','en','tr','fr','ru'].indexOf(String(language || 'ar').slice(0,2));
    return key => words[key].split('|')[idx < 0 ? 1 : idx];
  }
  function fail(t,code,details) {
    throw Object.assign(new Error(t(code)),{code,ledger:true},details);
  }
  const dayNow = () => {
    const d = new Date();
    return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-');
  };
  const grants = {
    sale:['customers.view','products.view','invoices.edit','gallery.edit'],
    purchase:['purchasing.edit','products.view','finance.edit','gallery.edit'],
    receipt:['payments.edit','finance.edit','customers.view'],
    payment:['payments.edit','finance.edit','customers.view'],
    transfer:['finance.edit'],
    statement:['payments.view','invoices.view','customers.view']
  };
  function connection(ctx,kind) {
    const {client,workspaceId,ownerId,assertLive} = ctx;
    const t = localized(ctx.language);
    const session=client?.getSnapshot?.();
    if (!session || !Object.hasOwn(grants,kind) || !id(workspaceId) || !id(ownerId) || typeof assertLive !== 'function') fail(t,'ACCESS_DENIED');
    const enforce = (identity,wid) => {
      const user=identity?.currentAccount;
      if (wid !== workspaceId || user?.id !== ownerId || user.role !== 'owner' || user.status !== 'active' ||
          ['none','second'].includes(user.bookAccess) || user.deletedAt ||
          (user.expiresAt && !(Date.parse(user.expiresAt)>Date.now())) ||
          (identity.allowedApps && !identity.allowedApps.includes('accounting')) ||
          identity.restrictedApps?.includes('accounting')) fail(t,'ACCESS_DENIED');
    };
    const guard = () => {
      if (assertLive() === false || root.navigator?.onLine === false) fail(t,'ACCESS_DENIED');
      const snap = client.getSnapshot();
      enforce(snap,snap.workspaceId);
      if (snap.authGeneration!==session.authGeneration || snap.sessionVersion!==session.sessionVersion ||
          !snap.authenticated || snap.offlineVerified || !['finance.view',...grants[kind]].every(key=>client.can(key))) fail(t,'ACCESS_DENIED');
      if (root.document?.documentElement?.dataset?.wfBooks || (ctx.book && ctx.book !== 'first') || (ctx.bookId && ctx.bookId !== workspaceId)) fail(t,'BOOK');
    };
    async function request(action,payload,signal) {
      guard();
      const result = await client.request(action,payload,{assertAuthorized:guard,signal});
      guard();
      if (!result || result.ok === false) fail(t,'READ');
      return result;
    }
    async function scope() {
      const [snapshot,books]=await Promise.all([request('session.snapshot',{}),request('books.read',{})]);
      enforce(snapshot.identity,snapshot.workspaceId);
      if (books.owner!==true || !books.first || !clean(books.firstName)) fail(t,'BOOK');
      const day=dayNow();
      return {book:'first',bookId:workspaceId,companyName:clean(books.firstName),year:Number(day.slice(0,4)),day};
    }
    return {t,request,guard,scope,sessionKey:JSON.stringify([workspaceId,ownerId,session.authGeneration,session.sessionVersion])};
  }
  async function companyContext(client) {
    const snap=client.getSnapshot();
    return connection({client,workspaceId:snap.workspaceId,ownerId:snap.currentAccount?.id,assertLive:()=>true},'statement').scope();
  }
  // Scan complete pages before matching. A name duplicated on the last page
  // must never silently pick the first customer, supplier, cashbox or model.
  async function list(db,tab,filter={}) {
    const gallery=tab==='products', rows=[], limit=gallery?100:200;
    for (let page=0; page<50; page++) {
      const paging={offset:rows.length,limit};
      const data=gallery ? await db.request('gallery.snapshot',{...paging,manage:true})
        : await db.request('finance.list',{tab,...filter,...paging});
      const more=gallery?data.hasMore:data.more;
      if (!Array.isArray(data.items) || typeof more!=='boolean' || more&&!data.items.length) fail(db.t,'READ');
      rows.push(...data.items);
      if (!more) return rows;
    }
    fail(db.t,'LIMIT');
  }
  function choose(db,field,input,rows,normalize=norm) {
    const code=field==='recipient'?'PARTY':field==='product'?'PRODUCT':'BOX';
    const key=normalize(input);
    const matches=rows.filter(r=>key && normalize(r.name)===key);
    if (matches.length===1 && id(matches[0].id)) return matches[0];
    const names=rows.map(r=>clean(r.name)).filter(Boolean);
    const relevant=names.filter(name=>normalize(name).includes(key));
    const choices=[...new Set(relevant.length?relevant:names)].slice(0,6);
    fail(db.t,code,{field,choices:matches.length>1?[]:choices});
  }
  async function findParty(db,d) {
    const [customers,vendors]=await Promise.all([
      d.kind==='purchase'||d.partyType==='vendor'?[]:list(db,'customers'),
      d.kind==='sale'||d.partyType==='customer'?[]:list(db,'resources',{resource:'vendor'})
    ]);
    const rows=[...customers.map(r=>({...r,type:'customer'})),...vendors.filter(r=>r.kind==='vendor' && r.active===true).map(r=>({...r,type:'vendor'}))];
    const p=choose(db,'recipient',d.recipient,rows);
    return {id:p.id,type:p.type,name:clean(p.name)};
  }
  const validBox = b => b.active===true && clean(b.name) && (uuid.test(b.id) || b.id==='main:'+b.currency);
  async function findBoxes(db,d) {
    const rows=(await list(db,'boxes')).filter(b=>validBox(b) && b.currency===d.currency);
    const box=choose(db,'box',d.box,rows,boxName);
    const target=d.kind==='transfer'?choose(db,'toBox',d.toBox,rows.filter(r=>r.id!==box.id),boxName):null;
    return [box,target].map(r=>{
      if (!r) return null;
      const accountKind=Object.hasOwn(r,'accountKind')?r.accountKind:'cash';
      if (!['cash','bank','custody'].includes(accountKind)) fail(db.t,'BOX');
      return {id:r.id,name:clean(r.name),accountKind};
    });
  }
  const money = cents => (cents<0n?'-':'')+String((cents<0n?-cents:cents)/100n)+'.'+String((cents<0n?-cents:cents)%100n).padStart(2,'0');
  function cents(t,v) {
    if (!/^(0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(v)) fail(t,'INVALID');
    const [whole,frac='']=String(v).split('.');
    const n=BigInt(whole)*100n+BigInt(frac.padEnd(2,'0'));
    if (n<=0n) fail(t,'INVALID');
    return n;
  }
  function input(t,d) {
    if (!d || typeof d.kind!=='string' || !Object.hasOwn(grants,d.kind)) fail(t,'INVALID');
    // Omitted draft slots are allowed. Never discard an explicitly malformed
    // filter or date and unintentionally broaden a statement or change a day.
    for (const field of ['day','date','currency','amount','text','recipient','box','toBox']) {
      if (Object.hasOwn(d,field) && (typeof d[field]!=='string' || (d[field] && !clean(d[field])))) fail(t,'INVALID');
    }
    if ((d.day && d.day!==dayNow()) || (d.date && d.date!==dayNow()) ||
        (Object.hasOwn(d,'items') && !Array.isArray(d.items))) fail(t,'INVALID');
    const {kind}=d;
    if(Object.hasOwn(d,'partyType')&&(!['customer','vendor'].includes(d.partyType)||!['payment','receipt','statement'].includes(kind)))fail(t,'INVALID');
    const currency=clean(d.currency).toUpperCase();
    if ((kind!=='statement'||currency) && !/^[A-Z]{3}$/.test(currency)) fail(t,'INVALID',{field:'currency'});
    const invoice=kind==='purchase'||kind==='sale';
    if (kind==='sale' && (!['USD','EUR','TRY'].includes(currency)||d.box) || kind!=='transfer' && d.toBox ||
        kind==='transfer' && d.recipient || kind==='statement' && (d.amount||d.box) ||
        !invoice && d.items?.length) fail(t,'INVALID');
    let amount=0n;
    const items=[];
    if (invoice) {
      if (!Array.isArray(d.items) || !d.items.length || d.items.length>30) fail(t,'INVALID');
      for (const item of d.items) {
        if (!item || typeof item.qty!=='string' || typeof item.price!=='string') fail(t,'INVALID');
        const qty=Number(item.qty),price=cents(t,item.price);
        if (!/^[1-9]\d{0,6}$/.test(item.qty) || qty>1000000 || !clean(item.name)) fail(t,'INVALID');
        amount+=price*BigInt(qty);
        items.push({name:clean(item.name),qty,price:money(price)});
      }
      if (amount>=1000000000000n || d.amount && cents(t,d.amount)!==amount) fail(t,'INVALID');
    } else if (kind!=='statement') amount=cents(t,d.amount);
    const text=clean(d.text);
    if (d.text && !text || text.length>500) fail(t,'INVALID');
    return {kind,currency,items,text,partyType:d.partyType,amount:kind==='statement'?'':money(amount),recipient:clean(d.recipient),box:clean(d.box),toBox:clean(d.toBox)};
  }

  async function inspect(db,records) {
    const result=await db.request('sync.inspect',{records});
    if (!result.ok || result.changes?.length!==records.length) fail(db.t,'READ');
    return records.map(key=>{
      const row=result.changes.find(v=>v.store===key.store && v.id===key.id);
      if (!row || !Number.isSafeInteger(row.revision) || row.revision<0 ||
          (row.deleted!==true && row.value?.id!==key.id)) fail(db.t,'READ');
      return row;
    });
  }
  async function resolveInvoice(db,d,party) {
    const products=(await list(db,'products')).map(r=>({id:r.productId,name:r.name,hasImage:r.hasImage}));
    const matches=d.items.map(item=>choose(db,'product',item.name,products));
    const ids=[...new Set(matches.map(m=>m.id))];
    const sale=d.kind==='sale', fx=sale && d.currency!=='USD';
    const records=await inspect(db,[
      ...ids.map(id=>({store:'products',id})),
      ...(sale?[{store:'companies',id:party.id}]:[]),
      ...(fx?[{store:'settings',id:'main'},{store:'settings',id:'usdTry'}]:[])
    ]);
    const current=row=>{
      const v=row.value;
      if (row.deleted || !v || v.deleted || v.deletedAt || v.isDeleted || v.active===false || v.archived) fail(db.t,'STALE');
      return v;
    };
    const items=d.items.map((line,i)=>{
      const match=matches[i],row=records[ids.indexOf(match.id)],p=current(row);
      if (clean(p.name)!==clean(match.name)) fail(db.t,'STALE');
      return {...line,name:clean(p.name),productId:match.id,product:p,hasImage:match.hasImage===true,revision:row.revision};
    });
    const customer=sale?current(records[ids.length]):null;
    if (customer && clean(customer.name)!==party.name) fail(db.t,'STALE');
    let rate=1;
    if (fx) {
      const settings=records[ids.length+1],pair=records[ids.length+2];
      const manual=settings.deleted?null:settings.value[d.currency==='TRY'?'manualUsdTry':'manualUsdEur'];
      const saved=pair.deleted?null:pair.value[d.currency==='TRY'?'value':'eur'];
      rate=Number(manual || saved);
      if (!Number.isFinite(rate) || rate<=0 || !/^\d{1,10}(\.\d{1,10})?$/.test(String(rate))) fail(db.t,'FX');
    }
    return {customer,items,rate};
  }
  // Only signed URLs for this workspace's private storage endpoint are rendered.
  // Never persist expiring links in invoices or in retry identities.
  async function photos(db,items) {
    const urls=new Map(),profile=root.WOW_CLOUD_CONFIG?.projectUrl;
    if (!profile || !items.some(item=>item.hasImage)) return urls;
    const controller=new AbortController();
    let timer;
    const tasks=items.filter(item=>item.hasImage).slice(0,6).map(async item=>{
      try {
        const {url}=await db.request('gallery.image',{productId:item.productId},controller.signal);
        const u=new URL(url);
        if (!controller.signal.aborted && u.protocol==='https:' && !u.username && !u.password &&
            u.origin===new URL(profile).origin && u.pathname.startsWith('/storage/v1/object/sign/mark-robot-private/')) {
          urls.set(item.productId,u.href);
        }
      } catch { /* optional image, never a financial dependency */ }
    });
    try {
      await Promise.race([Promise.all(tasks),new Promise(resolve=>{timer=setTimeout(resolve,650);})]);
    } finally { clearTimeout(timer); controller.abort(); }
    db.guard();
    return urls;
  }
  function paidDetail(state) {
    const {items,d}=state;
    return [...items.map(x=>x.name+' × '+x.qty+' @ '+x.price+' '+d.currency),d.text].filter(Boolean).join('\n');
  }
  // The editor adds line totals as exact decimal strings, then rounds USD
  // once. Allocate cumulative values at sub-cent precision so rounding error
  // cannot move an exact half-cent below the threshold on a later edit.
  function usdAmounts(t,d,rate) {
    const [whole,part='']=String(rate).split('.');
    const factor=10n**BigInt(part.length),divisor=BigInt(whole+part);
    const numerator=cents(t,d.amount)*factor;
    const result=(numerator+divisor/2n)/divisor;
    if (result<=0n || result>=1000000000000n) fail(t,'FX');
    // Keep at most 15 significant decimal digits through a JSON round trip.
    // Truncating cumulative amounts preserves both sides of the .005 boundary.
    let scale=1000000n,source=0n,allocated=0n;
    while ((result+1n)*scale>999999999999999n) scale/=10n;
    const usdLines=d.items.map(item=>{
      const amount=cents(t,item.price)*BigInt(item.qty);
      source+=amount;
      const next=source*factor*scale/divisor;
      const total=Number(next-allocated)/Number(scale*100n);
      allocated=next;
      if (total<=0 || Math.round(total*rate*100)!==Number(amount)) fail(t,'FX');
      return total;
    });
    return {usdTotal:money(result),usdLines};
  }
  async function resolve(db,d,ownerId) {
    const scope=await db.scope();
    const [party,[box,toBox]]=await Promise.all([
      d.kind==='transfer'?null:findParty(db,d),
      ['sale','statement'].includes(d.kind)?[null,null]:findBoxes(db,d)
    ]);
    const invoice=d.items.length?await resolveInvoice(db,d,party):{items:[],rate:1};
    if (party?.type==='customer' && d.kind!=='sale') {
      const [record]=await inspect(db,[{store:'companies',id:party.id}]);
      const co=record.value;
      if (record.deleted || !co || co.deleted || co.deletedAt || co.isDeleted || co.active===false || co.archived ||
          clean(co.name)!==party.name) fail(db.t,'STALE');
    }
    const state={scope,party,box,toBox,d,...invoice};
    if (d.kind==='sale') Object.assign(state,usdAmounts(db.t,d,invoice.rate));
    if (d.kind==='purchase' && paidDetail(state).length>1500) fail(db.t,'LIMIT');
    const intentKey=JSON.stringify([scope.bookId,ownerId,scope.day,d.kind,party?.type,party?.id,
      box?.id,box?.accountKind,toBox?.id,toBox?.accountKind,d.amount,d.currency,d.text,invoice.rate,invoice.items.map(i=>[i.productId,i.qty,i.price])]);
    const signature=JSON.stringify([intentKey,scope.companyName,party?.name,box?.name,toBox?.name,
      invoice.customer?.type,invoice.items.map(i=>[i.name,i.revision])]);
    return {...state,intentKey,signature};
  }
  function rowsFor(t,s) {
    const {scope,party,d,box,toBox,rate}=s;
    const rows=[[t('company'),scope.companyName],[t('date'),scope.day]];
    if (party) rows.push([t(party.type),party.name]);
    if (box) rows.push([t(toBox?'source':'box'),box.name]);
    if (box && !toBox && box.accountKind!=='cash') rows.push([t('accountKind'),t(box.accountKind)]);
    if (toBox) rows.push([t('target'),toBox.name]);
    if (d.kind==='sale' && d.currency!=='USD') rows.push([t('rate'),'1 USD = '+rate+' '+d.currency+' · '+s.usdTotal+' USD']);
    if (d.kind!=='statement' && d.kind!=='transfer') rows.push([t('settlement'),t(d.kind==='sale'?'deferred':d.kind)]);
    return rows;
  }
  const lock = a => Object.freeze(a.map(row=>Object.freeze(row)));
  async function prepare(draft,ctx) {
    const t=localized(ctx.language);
    try {
      const d=input(t,draft),db=connection(ctx,d.kind);
      const state=await resolve(db,d,ctx.ownerId);
      const urls=await photos(db,state.items);
      db.guard();
      const prepared=Object.freeze({...state.scope,intentKey:state.intentKey,
        kind:d.kind,recipient:state.party?.name||'',currency:d.currency,total:d.amount?d.amount+' '+d.currency:'',
        rows:lock(rowsFor(t,state)),
        items:lock(state.items.map(({productId,name,price,qty})=>({name,price,qty,productId,image:urls.get(productId)||''})))
      });
      reviews.set(prepared,{client:ctx.client,sessionKey:db.sessionKey,d,signature:state.signature,expires:Date.now()+5*60*1000});
      return prepared;
    } catch (error) {
      if (error?.ledger) throw error;
      fail(t,/ACCESS|AUTH|SESSION/.test(error?.code)?'ACCESS_DENIED':'READ');
    }
  }

  // finance.list(statement) is a cash movement report. Receipts can be
  // unallocated, so never subtract those a second time from invoice balances.
  async function statement(db,state) {
    const {party,d}=state,t=db.t;
    const filter={party:{id:party.id,type:party.type}};
    const [moves,bills]=await Promise.all([
      list(db,'statement',{...filter,...(d.currency?{currency:d.currency}:{})}),
      party.type==='customer' && (!d.currency || d.currency==='USD')?list(db,'invoices',filter):[]
    ]);
    const rows=rowsFor(t,state),latest=new Map();
    for (const m of moves) {
      if (!/^[A-Z]{3}$/.test(m.currency) || d.currency && m.currency!==d.currency ||
          ![m.outflow,m.inflow].every(v=>/^\d+(\.\d{1,2})?$/.test(v)) ||
          !/^-?\d+(\.\d{1,2})?$/.test(m.balance)) fail(t,'READ');
      latest.set(m.currency,m.balance);
    }
    rows.push([t('count'),String(moves.length)]);
    for (const [currency,balance] of latest) rows.push([t('cash'),balance+' '+currency]);
    if (bills.length) {
      let due=0n,unknown=false;
      for (const bill of bills) {
        if (bill.companyId!==party.id || bill.currency!=='USD') fail(t,'READ');
        if (['cancelled','canceled','void','draft'].includes(bill.status)) continue;
        if (!['paid','pending','overdue'].includes(bill.status) || !/^-?\d+(\.\d+)?$/.test(bill.remaining)) { unknown=true;continue; }
        const [whole,frac='']=String(bill.remaining).replace(/^-/,'').split('.');
        const amount=BigInt(whole)*100n+BigInt(frac.padEnd(2,'0').slice(0,2))+(Number(frac[2])>=5?1n:0n);
        due+=String(bill.remaining).startsWith('-')?-amount:amount;
      }
      rows.push([t('due'),unknown?t('review'):money(due)+' USD']);
    }
    const recent=moves.slice().reverse().sort((a,b)=>String(b.day).localeCompare(String(a.day))).slice(0,12);
    if (recent.length) rows.push([t('recent'),recent.length+' / '+moves.length]);
    for (const m of recent) {
      const amount=Number(m.outflow)>0?'-'+m.outflow:'+'+m.inflow;
      rows.push([[clean(m.day),clean(m.description)||clean(m.reference)].filter(Boolean).join(' · '),amount+' '+m.currency]);
    }
    return {kind:'statement',rows,total:'',currency:d.currency,recipient:party.name,items:[]};
  }

  function financeCommand(s,requestId) {
    const {d,scope,party,box,toBox}=s;
    const body={commandId:requestId,day:scope.day,amount:d.amount};
    if (d.kind==='transfer') return ['finance.transfer',{...body,fromBox:box.id,toBox:toBox.id,
      note:d.text,reference:'TR-'+requestId}];
    const purchase=d.kind==='purchase',incoming=d.kind==='receipt';
    const reference=(purchase?'PI-':incoming?'RC-':'PM-')+requestId;
    // Store all lines with the supplier, reference and posting in one journal
    // transaction. This is not a procurement order or a pending stock receipt.
    return ['finance.transaction',{...body,reference,currency:d.currency,kind:incoming?'income':'expense',
      box:box.id,party:{type:party.type,id:party.id},method:box.accountKind==='custody'?'other':box.accountKind,
      description:(purchase?'فاتورة شراء مدفوعة':incoming?'سند قبض':'سند صرف')+' · '+party.name.slice(0,180),
      note:purchase?paidDetail(s):d.text}];
  }

  const positive = v => Number.isFinite(Number(v)) && Number(v)>0 ? Number(v):0;
  const media = image => /^wfmedia:[^\s]{1,180}$/.test(image)?image:null;
  function invoiceRecord(db,state,requestId,language) {
    const {party,d,scope,customer,items,rate}=state;
    const lines=items.map(({product:p,productId,name,price,qty},i)=>{
      const dims=Array.isArray(p.dims) && p.dims.length?p.dims:[{l:p.dimL,w:p.dimW,h:p.dimH}];
      const description={name,dimensions:clean(p.dimensions),color:clean(p.color)||'STANDARD',
        cbm:positive(p.cbm),packets:positive(p.packets)||1,weight:positive(p.weight),
        image:media(p.image),type:clean(p.type)||'other',hsCode:clean(p.hsCode),
        dimPieces:dims.map(r=>({l:positive(r.l),w:positive(r.w),h:positive(r.h)}))};
      const lineTotal=Number(cents(db.t,price)*BigInt(qty))/100;
      return {...description,lineId:requestId+'-'+i,productId,qty,tier:'A',setpcs:'SET',
        priceUSD:Number(cents(db.t,price))/(100*rate),totalUSD:state.usdLines[i],totalCBM:description.cbm*qty,
        ['price'+d.currency]:Number(price),['total'+d.currency]:lineTotal,
        productSnapshot:{...description,priceUSD:positive(p.priceA || p.priceUSD)}};
    });
    const grandTotal=Number(state.usdTotal);
    const companyType=['internal_retail','internal_wholesale'].includes(customer.type)?customer.type:'external';
    // The robot has its own invoice number series. Never rewrite shared
    // settings or consume a manual offline invoice counter from another device.
    return {id:requestId,invNo:'SR-'+requestId,companyId:party.id,companyName:party.name,
      companyType,companyLogo:media(customer.logo),country:clean(customer.country),city:clean(customer.city),
      province:clean(customer.province),buyerName:clean(customer.buyerName),
      currency:d.currency,tier:'A',payMethod:'deferred',kdvEnabled:false,kdvRate:0,kdvAmtUSD:0,
      items:lines,subtotalUSD:grandTotal,discountUSD:0,depositUSD:0,grandTotal,remainingUSD:grandTotal,
      totalPaidUSD:0,payments:[],notes:d.text,date:scope.day,regDate:scope.day,loadDate:'',
      createdAt:new Date().toISOString(),delivered:false,deliveredAt:null,plate:'',truck:'',
      totalCBM:Number(lines.reduce((sum,l)=>sum+l.totalCBM,0).toFixed(4)),
      totalPackets:lines.reduce((sum,l)=>sum+l.qty*l.packets,0),
      ...(d.currency==='TRY'?{usdTry:rate}:d.currency==='EUR'?{usdEur:rate}:{}),
      printLang:['ar','tr','en','fr','ru'].includes(language)?language:'ar',printOpts:{}};
  }
  function sameInvoice(v,invoice) {
    return v && ['id','invNo','companyId','companyName','companyType','currency','grandTotal','regDate','notes','usdTry','usdEur','payMethod']
      .every(key=>v[key]===invoice[key]) && !v.deleted && !v.cancelled && !v.voided &&
      v.items?.length===invoice.items.length && invoice.items.every((item,i)=>
        ['lineId','productId','name','qty','priceUSD','totalUSD'].every(key=>item[key]===v.items[i]?.[key]));
  }
  async function send(db,action,body) {
    db.guard();
    try {
      const r=await db.request(action,body);
      if (r.queued || r.pending) fail(db.t,'UNCERTAIN');
      return r;
    } catch (e) {
      if (e?.code==='INVALID_INSUFFICIENT_BALANCE') fail(db.t,'FUNDS');
      if (['IDEMPOTENCY_MISMATCH','INVALID_COMMAND_ID','INVALID_FINANCE_INPUT','CONFLICT','INVALID_CUSTOMER','INVALID_VENDOR','INVALID_TRANSFER','INVALID_QUOTE'].includes(e?.code)) fail(db.t,'STALE');
      if (['APP_ACCESS_DENIED','AUTH_REQUIRED','SESSION_REVOKED'].includes(e?.code)) fail(db.t,'ACCESS_DENIED');
      // No automatic retry after dispatch. Keep the review's request UUID for
      // the server receipt (or inspect the existing sale) on explicit retry.
      fail(db.t,'UNCERTAIN');
    }
  }
  async function postSale(db,state,requestId,language) {
    const raw=invoiceRecord(db,state,requestId,language);
    if (typeof root.WFCostCore?.captureInvoiceCosts!=='function') fail(db.t,'READ');
    const invoice=root.WFCostCore.captureInvoiceCosts(raw,state.items.map(i=>i.product),raw.createdAt);
    const key={store:'invoices',id:requestId};
    const [prior]=await inspect(db,[key]);
    if (prior.revision>0) {
      if (prior.deleted || !sameInvoice(prior.value,invoice)) fail(db.t,'STALE');
      return invoice.invNo;
    }
    const batchId='robot-sale-'+requestId;
    const r=await send(db,'sync.push',{batchId,origin:'live',deviceId:'wow-robot',
      operations:[{...key,kind:'put',baseRevision:0,value:invoice}]});
    const row=Array.isArray(r.changes) && r.changes.find(c=>c.store===key.store && c.id===requestId);
    if (!r.ok || r.batchId!==batchId || row?.revision!==1 || row.deleted || !sameInvoice(row.value,invoice)) fail(db.t,'UNCERTAIN');
    return invoice.invNo;
  }
  async function execute(prepared,ctx,requestId) {
    const t=localized(ctx.language);
    const review=reviews.get(prepared);
    if (!review || review.client!==ctx.client || !uuid.test(requestId) ||
        review.expires<=Date.now() || review.requestId && review.requestId!==requestId) fail(t,'STALE');
    if (review.busy) fail(t,'UNCERTAIN');
    review.busy=true;
    review.requestId=requestId;
    try {
      const {d}=review;
      const db=connection(ctx,d.kind);
      db.guard();
      if (db.sessionKey!==review.sessionKey) fail(t,'STALE');
      if (review.receipt) return review.receipt;
      const state=await resolve(db,d,ctx.ownerId);
      if (state.signature!==review.signature || review.expires<=Date.now()) fail(t,'STALE');
      if (d.kind==='statement') return await statement(db,state);
      let reference;
      if (d.kind==='sale') reference=await postSale(db,state,requestId,ctx.language);
      else {
        const [action,body]=financeCommand(state,requestId);
        const r=await send(db,action,body);
        if (r.id!==requestId || (d.kind==='transfer' && Number(r.received)!==Number(d.amount))) fail(t,'UNCERTAIN');
        reference=body.reference;
      }
      const receipt=Object.freeze({id:requestId,kind:d.kind,total:prepared.total,
        rows:lock([...prepared.rows,[t('reference'),reference]])});
      review.receipt=receipt;
      // The server owns this commit. Pull it through the normal sync engine
      // without re-enqueuing the record or changing local settings.
      try { root.WFCloudSyncEngine?.syncNow?.()?.catch?.(()=>{}); } catch { /* scheduled pull still applies */ }
      return receipt;
    } catch(e) {
      if (e?.ledger) throw e;
      fail(t,'READ');
    } finally { review.busy=false; }
  }
  // A name is a suggestion only. Resolve both IDs again on review and approval.
  async function boxChoices(draft,ctx){
    if(!['receipt','payment','transfer','purchase'].includes(draft?.kind)||!(/^[A-Z]{3}$/.test(draft.currency)))return [];
    const db=connection(ctx,draft.kind);
    await db.scope();
    const boxes=(await list(db,'boxes')).filter(b=>validBox(b)&&b.currency===draft.currency);
    const blocked=draft.kind==='transfer'?boxName(draft.box||draft.toBox||''):'';
    const names=new Map();
    for(const box of boxes){
      const key=boxName(box.name);
      if(!key||key===blocked)continue;
      names.set(key,names.has(key)?null:clean(box.name));
    }
    db.guard();
    return [...names.values()].filter(Boolean).slice(0,6);
  }
  root.WOWRobotLedger=Object.freeze({prepare,execute,companyContext,boxChoices});
})(typeof window==='undefined'?globalThis:window);
