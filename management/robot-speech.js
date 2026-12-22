/* Editable owner accounting fields. No account lookup, consent handling or writes. */
(function(root){
  'use strict';
  const plain=(s,n=140)=>typeof s==='string'&&s.length<=n&&!/[<>\p{Cc}\p{Cf}\u2028\u2029]/u.test(s);
  const fold=s=>s.toLowerCase().replace(/[إأآ]/g,'ا').replace(/ة/g,'ه');
  const ascii=s=>s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/٫/g,'.');
  const kinds=['sale','purchase','receipt','payment','transfer','statement'];
  const empty=kind=>({kind,recipient:'',items:[],currency:'',amount:'',box:'',toBox:'',text:''});
  const invoice=k=>k==='sale'||k==='purchase';
  const amountPattern=/^\d{1,12}(?:\.\d{1,4})?$/;
  const positive=s=>amountPattern.test(s)&&/[1-9]/.test(s);
  const codes=new Map();
  for(const [code,aliases] of [
    ['USD',['دولار','دولارا','دولارات','دولار أمريكي','dollar','dollars','$']],
    ['TRY',['ليرة تركية','ليرات تركية','ليرة تركي','ليره تركي','TL','₺']],
    ['EUR',['يورو','euro','euros','€']],['SYP',['ليرة سورية','ليرة سوري','ليرات سورية']],
    ['SAR',['ريال سعودي']],['AED',['درهم إماراتي']],['GBP',['جنيه إسترليني']],
    ['KWD',['دينار كويتي']],['JOD',['دينار أردني']],['IQD',['دينار عراقي']],
    ['EGP',['جنيه مصري']],['QAR',['ريال قطري']],['CNY',['يوان صيني']],['RUB',['روبل روسي']]
  ])for(const word of [code,...aliases])codes.set(fold(word),code);
  const currency=s=>codes.get(fold(s));
  function copy(state){
    if(!kinds.includes(state?.kind)||!Array.isArray(state.items)||state.items.length>5)return null;
    const q=empty(state.kind);
    for(const k of ['recipient','box','toBox','amount','currency','text']){
      if(!plain(state[k],k==='text'?400:140))return null;
      q[k]=state[k];
    }
    if(q.currency&&currency(q.currency)!==q.currency||q.amount&&!positive(q.amount))return null;
    for(const r of state.items){
      if(!plain(r?.name)||!plain(r.qty,20)||!plain(r.price,20)||
        r.qty&&!positive(r.qty)||r.price&&!positive(r.price))return null;
      q.items.push({name:r.name,qty:r.qty,price:r.price});
    }
    return q;
  }

  // Accept only complete numbers with the usual Arabic order and conjunctions.
  // Keep decimal strings exact. A model such as K905 is never a number.
  const values=new Map();
  function words(start,step,rows){
    rows.forEach((row,i)=>row.split(' ').forEach(w=>values.set(fold(w),start+step*i)));
  }
  words(1,1,['واحد واحدة وحدة','تنين اتنين اثنين اثنان تنتين اثنتين','ثلاث ثلاثة تلات تلاتة','أربع أربعة','خمس خمسة','ست ستة','سبع سبعة','ثمان تمان ثمانية تمانية','تسع تسعة','عشرة عشر',
    'حدعش حداش أحدعشر','تنعش تناش اتناش اثناعشر','تلتعش تلتعشر','أربعطعش أربعتعش','خمسطعش خمستعش','ستطعش ستعش','سبعطعش سبعتعش','تمنطعش تمنتعش','تسعطعش تسعتعش']);
  words(20,10,['عشرين عشرون','ثلاثين تلاتين ثلاثون','أربعين أربعون','خمسين خمسون','ستين ستون','سبعين سبعون','ثمانين تمانين ثمانون','تسعين تسعون']);
  words(100,100,['مئة مائة مية','مئتين ميتين مائتين مائتان','ثلاثمئة ثلاثمائة تلتمية تلاتمية','أربعمئة أربعمائة أربعمية','خمسمئة خمسمائة خمسمية','ستمئة ستمائة ستمية','سبعمئة سبعمائة سبعمية','ثمانمئة ثمانمائة تمنمية تمانمية','تسعمئة تسعمائة تسعمية']);
  const scale=/^(?:الف|الاف|الفين|الفان)$/;
  const numeric=w=>values.has(w)||scale.test(w)||amountPattern.test(w);
  function amount(raw){
    const v=fold(ascii(raw));
    if(positive(v))return v;
    const tokens=v.replace(/ و /g,' و').split(' ');
    function group(chunk){
      if(!chunk.length)return 0;
      const [a,b,...rest]=chunk,n=values.get(a)||(/^[1-9]\d{0,2}$/.test(a)?Number(a):0);
      if(!n)return null;
      if(!b)return n;
      if(!values.has(a))return null;
      if(n<=9&&(b==='عشر'||b==='عشره')&&!rest.length)return n+10;
      if(!b.startsWith('و'))return null;
      const m=values.get(b.slice(1));
      if(n<=9&&m>=20&&m<=90&&!rest.length)return n+m;
      if(n<100)return null;
      const end=group([b.slice(1),...rest]);
      return end&&end<100?n+end:null;
    }
    const i=tokens.findIndex(w=>scale.test(w));
    if(i<0)return String(group(tokens)||'');
    const unit=tokens[i];
    const high=i===0?(unit==='الف'?1:unit==='الاف'?null:2):
      unit==='الف'||unit==='الاف'?group(tokens.slice(0,i)):null;
    if(!high)return '';
    const tail=tokens.slice(i+1);
    if(!tail.length)return String(high*1000);
    if(!tail[0].startsWith('و'))return '';
    tail[0]=tail[0].slice(1);
    const low=group(tail);
    return low?String(high*1000+low):'';
  }
  const joined=w=>w==='و'||w.startsWith('و')&&numeric(w.slice(1));
  function numberEnd(tokens,i){
    let j=i+1;
    while(j<tokens.length&&(numeric(tokens[j])||joined(tokens[j])))j++;
    return j;
  }
  // Normalize unambiguous spoken numbers before delegating invoice items and
  // line editing to the shared quote grammar. Do not strip delivery requests.
  function invoiceWords(s){
    const raw=s.split(' '),tokens=raw.map(w=>fold(ascii(w))),out=[];
    for(let i=0;i<tokens.length;){
      const w=tokens[i];
      const unit=currency(w+' '+tokens[i+1]);
      if(unit){out.push(unit);i+=2;continue;}
      if(currency(w)){out.push(currency(w));i++;continue;}
      if(out.length&&currency(out[out.length-1])&&joined(w)){
        out.push('و');
        if(w==='و'){i++;continue;}
        tokens[i]=w.slice(1);
      }else if(!numeric(w)){out.push(raw[i++]);continue;}
      const end=numberEnd(tokens,i),n=amount(tokens.slice(i,end).join(' '));
      if(!n)return '';
      out.push(n);i=end;
    }
    return out.join(' ');
  }

  const commands=[
    ['sale',/^(?:فاتور[ةه] (?:بيع|مبيعات)(?: [آا]جل[ةه])?|بيع فاتور[ةه]|sales? invoice)(?= |$)/i],
    ['purchase',/^(?:فاتور[ةه] (?:شراء|مشتريات|شرا)(?: مدفوع[ةه])?|شراء مدفوع للمورد|purchase invoice)(?= |$)/i],
    ['receipt',/^(?:سند قبض|(?:دفع[ةه] )?(?:قبض|مقبوض[ةه]|وارد[ةه])|(?:[اإ]قبض|قبضت|[اإ]ستلمت?|استلام|قبضنا|استلمنا)(?: دفع[ةه])?|receipt|receive(?:d)?(?: payment)?)(?= |$)/i],
    ['payment',/^(?:سند (?:دفع|صرف)|(?:دفع[ةه] )?(?:صرف|مدفوع[ةه]|صادر[ةه])|دفع[ةه] دفع|(?:[اإ]دفع|دفعت|دفعنا|سددت?|دفع)(?: دفع[ةه])?|pay(?:ment)?)(?= |$)/i],
    ['transfer',/^(?:حول|حوال[ةه]|تحويل(?: بين صندوقين)?|انقل|نقل|transfer)(?= |$)/i],
    ['statement',/^(?:كشف (?:ال)?حساب|account statement)(?= |$)/i]
  ];
  const disallowed=/(?:^|[ ،,])(?:او|و?(?:حفظ|ابدا|التنفيذ|تنفيذ|ارسال|اكد\p{L}*|اؤكد|اوكد|تاكيد|اكيد|غلط|ماشي|شكرا|تمام|خلص|كمل|تم|انهاء|لازم|بلا|مو|مش|ما|نعم|اوافق|ارفض|موافق|اغلاق|الغ\p{L}*|احفظ\p{L}*|ارسل\p{L}*|ابع[ثت]\p{L}*|نفذ\p{L}*|سكر|اغلق|ارجع|لا|ولا|بدون|الا|ثم|بعدين|بعد|كيف|كم|متى|ليش|هل|اذا|صح|رجع|وافق|حذف|احذف|امسح|send|confirm|save|yes|no|cancel|delete|stop|submit))(?=[ ،,.!]|$)/iu;
  const extra=/(?:^|[ ،,])و?(?:حول|حواله|تحويل|فاتوره|دفعه|بيع|شراء|اشتري|اشتر|بيعني|سند|دفع|ادفع|دفعت|قبض|قبضت|استلم|استلمت|اقبض|افتح|اطبع\p{L}*|سجل|اصرف|كشف|بروفرما|خصم|بخصم|الاجمالي|المجموع|نقد|بنك|شحن|شامل|شامله|ضريبه|سعر الصرف|ايصال|بكره|بكرا|امبارح|غدا|امس|اليوم|صرف|بنكيا|نقدا|نقدي|شيك|كاش|اجل|invoice|pay|transfer|receive)(?=[ ,،]|$)/u;
  function name(s){
    if(!plain(s)||!s||!/^\p{L}[\p{L}\p{M}\p{N}'._& -]*$/u.test(s))return false;
    return !fold(ascii(s)).split(' ').some((w,i)=>/^[.-]?\d/.test(w)||numeric(w)||joined(w)||currency(w)||
      i>0&&w.startsWith('و')&&w!=='واو'||
      /^(?:من|الى|في|عليها|عليه|ل|مع|عن|عبر|صندوق|الصندوق|لصندوق|للصندوق|مبلغ|قيمه|المبلغ|زبون|عميل|مورد|الزبون|العميل|المورد|الطرف|الحساب|بالدولار|ليره|ليرات|الف|مليون|مليار|سالب|سعر|السعر|العدد|المنتج|العمله|الكميه|الاستلام|اليوم|الفتره|عدل|صحح|غير|شيل|جديد|نص|نصف|ربع|صفر|and|from|to|for|cashbox)$/.test(w));
  }
  // A leading lam can belong to the name itself. With «لليان» only
  // the first lam is a preposition. Explicit party labels keep any spelling.
  const lamName=s=>/^ل(?:يان|ينا|يلى|يلا|يلي|ين|يث|يال|يليا|يا|يانا|ؤي|وي|انا|ارا|اما|مى|ما|ميس|بنى|بنا|جين|طيف[ةه]?|طفي|بيب|ورا|ورين|وجين|مار)(?: |$)/.test(s);
  const lamTarget=s=>s.startsWith('ل')&&!lamName(s)&&!/^ل(?:ل?صندوق|ير[ةه]|يرات)(?: |$)/.test(s);
  function stripLam(s){
    return lamTarget(s)?s.replace(/^ل(?:ل(?=مورد |عميل |زبون ))? ?/,''):s;
  }
  const systemBoxes=new Set(['USD','TRY','EUR','SYP']);
  function boxCode(s){
    const label=fold(s).replace(/(^| )ال/g,'$1');
    const code=label==='تركي'?'TRY':label==='سوري'?'SYP':currency(label);
    return systemBoxes.has(code)?code:'';
  }
  function party(s){
    return s.replace(/^(?:اسم )?(?:(?:ال)?(?:زبون|عميل|مورد|حساب)|customer|client|supplier)(?: |$)/i,'');
  }
  function invoiceFields(q,s,initial){
    const parse=root.WOWRobotDrafts?.parseQuote;
    if(!parse)return null;
    // The purchase form debits a specific source cashbox, never a default one.
    const source=s.match(/(?:^| )(?:من )?(?:ال)?صندوق (.+)$/);
    if(source){
      if(q.kind!=='purchase')return null;
      q.box=boxCode(source[1])||source[1];
      if(!systemBoxes.has(q.box)&&!name(q.box))return null;
      s=s.slice(0,source.index).trim();
      if(!s)return q;
    }
    if(/(?:^| )(?:ل|لل|ال)?صندوق(?: |$)/.test(s))return null;
    if(initial){
      if(q.kind==='sale'&&/^(?:من |(?:ل(?:ل|ال)?)?مورد )/.test(s))return null;
      if(q.kind==='purchase'&&/^(?:من |ل(?:ل|ال)?)?(?:زبون|عميل) /.test(s))return null;
      if(q.kind==='purchase')s=s.replace(/^من /,'ل').replace(/^المورد /,'للمورد ');
      s=s.replace(/^(?:ل(?:ل|ال)?|باسم )?مورد(?: |$)/,'لزبون ').trim();
      if(/^(?:زبون|عميل|الزبون|العميل) /.test(s))s=s.replace(/^(?:ال)?(?:زبون|عميل) /,'لزبون ');
    }else s=s.replace(/^(?:المورد|مورد|اسم المورد) /,'الزبون ');
    const spoken=invoiceWords(s);
    if(!spoken&&s)return null;
    const result=initial?parse('بروفرمة '+spoken):parse(spoken,{...q,kind:'proforma'});
    if(!result||result.items.some(row=>row.price&&!positive(row.price)))return null;
    return {...q,...result,kind:q.kind};
  }
  function moneyParts(s){
    const raw=s.split(' '),tokens=raw.map(w=>fold(ascii(w))),rest=[];
    let value='',code='';
    for(let i=0;i<raw.length;){
      // Reserve the cashbox name before interpreting amount currencies.
      const w=tokens[i],next=tokens[i+1];
      if(/^(?:(?:بال|ال|ل|لل)?صندوق|cashbox)$/.test(w)&&next){
        const two=boxCode(next+' '+tokens[i+2]),box=two||boxCode(next);
        if(box){rest.push(raw[i],box);i+=two?3:2;continue;}
      }
      const pair=currency(w+' '+next);
      if(pair||currency(w)){
        if(code)return null;
        code=pair||currency(w);i+=pair?2:1;
      }else if(numeric(w)){
        if(value)return null;
        const end=numberEnd(tokens,i);
        value=amount(tokens.slice(i,end).join(' '));
        if(!value)return null;
        i=end;
      }else if(/^(?:ب?مبلغ|ب?قيمه|المبلغ|amount)$/.test(w)){
        if(!numeric(tokens[i+1]||''))return null;
        i++;
      }else rest.push(raw[i++]);
    }
    return {value,code,rest:rest.join(' ')};
  }
  function cashFields(q,s,initial){
    const m=moneyParts(s.replace(/، *(?=(?:في|على|من|إلى|الى|صندوق|الصندوق) |ل\S)/g,' '));
    if(!m||m.code&&q.currency&&q.currency!==m.code)return null;
    if(m.value)q.amount=m.value;
    if(m.code)q.currency=m.code;
    s=m.rest;
    if(!s)return q;
    const transfer=q.kind==='transfer',incoming=q.kind==='receipt';
    if(q.kind==='payment'){
      // «من صندوق المعرض لخالد» and «لخالد من صندوق المعرض» are equivalent.
      s=s.replace(/((?:^| )(?:ال)?صندوق .+?) (?=ل(?!ير|ل?صندوق )\S)/,'$1\n');
    }
    if(transfer)s=s.replace(/^المصدر /,'من ').replace(/^(?:الوجه[ةه]|الهدف) /,'إلى ');
    const segments=s.replace(/(?:^| )بالصندوق /g,' في الصندوق ').trim().replace(/(^| )((?:(?:من|[إا]لى|في|على|from|to|in|into) )?(?:(?:ال|ل|لل)?صندوق|cashbox) |(?:من|[إا]لى|from|to) )/gi,
      (_,gap,label)=>(gap?'\n':'')+label).split('\n');
    const seen=new Set();
    for(const segment of segments){
      const clause=segment.match(/^(?:(من|[إا]لى|في|على|from|to|in|into) )?(?:(ال|ل|لل)?صندوق|cashbox) (.+)$/i);
      let key,field;
      if(clause){
        const from=/^(?:من|from)$/i.test(clause[1]),to=clause[2]?.startsWith('ل')||/^(?:[إا]لى|to|into)$/i.test(clause[1]);
        if((from&&to)||(incoming&&from)||(!transfer&&!incoming&&to))return null;
        if(transfer&&!from&&!to)return null;
        key=transfer&&to?'toBox':'box';field=clause[3];
      }else if(transfer){
        const dir=segment.match(/^(المصدر|من|[إا]لى|الوجه[ةه]|الهدف|from|to|source|destination) (.+)$/i);
        if(!dir)return null;
        key=/^(?:المصدر|من|from|source)$/i.test(dir[1])?'box':'toBox';field=dir[2];
      }else{
        const from=/^(?:من|from) /i.test(segment),to=lamTarget(segment)||/^(?:[إا]لى|to) /i.test(segment);
        if(incoming&&to||!incoming&&from)return null;
        key='recipient';
        const raw=stripLam(segment).replace(/^(?:من|[إا]لى|to|from) /i,'');
        field=party(raw);
        if(!initial&&raw===field&&!from&&!to)return null;
      }
      if(seen.has(key)||!(clause&&systemBoxes.has(field))&&!name(field))return null;
      seen.add(key);q[key]=field;
    }
    if(transfer&&q.box&&fold(q.box)===fold(q.toBox))return null;
    return q;
  }
  // A vendor and a customer can share a name. Carry an explicit role
  // through corrections, and never search the opposite list as a fallback.
  function parse(text,state=null){
    const d=fields(text,state);
    if(!d||!['statement','payment','receipt'].includes(d.kind))return d;
    const said=fold(text).split(/(?:^| )(?:ملاحظ[ةه]|note) /)[0];
    const vendor=/(?:^| )(?:(?:ل|لل|ال)?مورد|vendor|supplier)(?: |:|$)/iu.test(said);
    const customer=/(?:^| )(?:(?:ل|لل|ال)?(?:زبون|عميل)|customer|client)(?: |:|$)/iu.test(said);
    if(vendor&&customer)return null;
    const partyType=vendor?'vendor':customer?'customer':state?.partyType;
    if(partyType&&!['vendor','customer'].includes(partyType))return null;
    return partyType?{...d,partyType}:d;
  }
  function fields(text,state=null){
    if(!plain(text,400)||/[?؟]/u.test(text))return null;
    let s=text.trim().replace(/[\u064b-\u0652ـ]/g,'').replace(/\s+/g,' ').replace(/[.!،]$/u,'').trim();
    if(!s)return null;
    const initial=state===null;
    const removeLine=!initial&&invoice(state?.kind)&&/^(?:احذف|إحذف|امسح|delete) (?:السطر|البند|line) \S+$/i.test(s);
    if(!removeLine&&disallowed.test(fold(s)))return null;
    let q;
    if(initial){
      s=s.replace(/^(?:يا واو(?: ر[و]?بوت)? |لو سمحت |من فضلك |please )?/i,'')
        .replace(/^(?:بدي |ممكن )?(?:(?:ت?جهز|ت?عمل|[اأ]عمل|سوي|ساوي|حضر|[أا]نشئ|سجل|سجلي|[أا]ضف|اكتب|طلع|[اأ]عرض|هات|[اأ]عطيني|ورجيني|prepare|create|record|show)(?: ?لي)? )?/i,'');
      const hit=commands.find(([,pattern])=>pattern.test(s));
      if(hit){q=empty(hit[0]);s=s.replace(hit[1],'').trim();}
      else if(/^دفع[ةه] /.test(s)){
        s=s.slice(5);
        const from=/(?:^| )من (?!(?:ال)?صندوق )/.test(s);
        const to=s.split(' ').some(lamTarget)||/(?:^| )[إا]لى (?!(?:ال)?صندوق )/.test(s);
        if(from===to)return null;
        q=empty(from?'receipt':'payment');
      }else return null;
      if(!s)return q;
    }else{
      q=copy(state);
      if(!q)return null;
      s=s.replace(/^(?:غير|عدل|خلي|صحح|set|change) /i,'');
      const update=s.match(/^(?:اسم )?(?:(?:ال)?(?:زبون|عميل|مورد|طرف|حساب)|customer|supplier|client)[: ]+(.+)$/i);
      if(update&&(q.kind==='purchase'&&/^(?:اسم )?(?:ال)?(?:زبون|عميل)/.test(s)||q.kind==='sale'&&/^(?:اسم )?(?:ال)?مورد/.test(s)))return null;
      if(update&&q.kind!=='transfer'&&name(update[1])&&!extra.test(fold(update[1])))return {...q,recipient:update[1]};
      const note=s.match(/^(?:ملاحظ[ةه]|note)[: ]+(.+)$/i);
      if(note&&q.kind!=='statement'&&!extra.test(fold(note[1])))return {...q,text:note[1]};
      if(/^(?:ال)?عمل[ةه] |^currency /i.test(s)){
        const code=currency(s.slice(s.indexOf(' ')+1));
        return code&&q.kind!=='statement'&&(!q.currency||q.currency===code||!q.amount&&!q.items.some(r=>r.price))?{...q,currency:code}:null;
      }
      const value=s.match(/^(?:المبلغ|مبلغ|amount) (?:[إا]لى |ل ?|to )?(.+)$/i);
      if(value){
        const money=moneyParts(value[1]);
        if(invoice(q.kind)||q.kind==='statement'||!money?.value||money.rest)return null;
        s=value[1];
      }else if(q.amount&&moneyParts(s)?.value)return null;
      if(!s)return null;
      // Labeled edits always take priority. A bare name fills the next
      // unambiguous field, and never overwrites a name already supplied.
      const label=/^(?:(?:ال)?(?:صنف|سعر|منتج|عدد|كمي[ةه])|السطر|البند|[اأ]?ضيف|[اأ]ضف|زيد|شيل|ملاحظ[ةه]|المصدر|الوجه[ةه]|الهدف|item|product|line|add|qty|price|note|source|destination)(?: |$)/i;
      if(!label.test(s)&&name(s)&&!extra.test(fold(s))){
        if(!q.recipient&&q.kind!=='transfer')return {...q,recipient:s};
        if(q.kind==='transfer'){
          if(Boolean(q.box)===Boolean(q.toBox))return null;
          if(fold(q.box||q.toBox)===fold(s))return null;
          return {...q,[q.box?'toBox':'box']:s};
        }
        if(!q.box&&(q.kind==='payment'||q.kind==='receipt'||q.kind==='purchase'&&q.items.length&&q.items.every(row=>row.qty&&row.price&&row.name)))return {...q,box:s};
        if(q.kind==='statement')return null;
      }
    }
    if(extra.test(fold(s)))return null;
    if(invoice(q.kind))return invoiceFields(q,s,initial);
    if(q.kind==='statement'){
      const recipient=party(stripLam(s).replace(/^for /i,''));
      return name(recipient)?{...q,recipient}:null;
    }
    return cashFields(q,s,initial);
  }
  root.WOWRobotSpeech=Object.freeze({parse});
})(window);
