/* Ask Mark's offline parser produces suggestions, never operations. Only a complete,
   single-scope imperative can produce a change preview. The caller must independently
   revalidate authority, current state and explicit approval before any write. */
(()=>{
  'use strict';
  const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu,'')
    .replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ı/g,'i')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const dictionary=rows=>new Map(Object.entries(rows).flatMap(([id,s])=>s.split('|').map(w=>[normalize(w),id])));
  const aliases={
    mark:'مارك روبوت|مارك ربوت|مارك روبط|مارك الروبوت|مارك|markrobot',
    chat:'واو شات|واوشات|واو تشات|واوتشات|الشات|شات|wowchat|sohbet|tchat|чат',
    accounting:'محاسبة|المحاسبة|الحسابات المالية|muhasebe|comptabilité|учёт|бухгалтерия',
    showroom:'مبيع صالة|مبيع الصالة|مبيعات الصالة|مبيعات صالة|مبيعات المعرض|الصالة|صالة|المعرض|mağaza|magasin|салон'
  };
  const actions=dictionary({
    enable:'شغل|شغلي|شغللي|فعل|فعلي|فعللي|تفعل|تشغل|تفعيل|تشغيل|enable|activate|turn on|etkinleştir|aç|activer|включи|включить',
    disable:'وقف|وقفي|وقفلي|أوقف|أطفئ|طفي|تطفي|تسكر|توقف|تعطل|سكر|عطل|تعطيل|إيقاف|إلغاء تفعيل|disable|deactivate|turn off|stop|kapat|devre dışı bırak|désactiver|désactive|отключить|отключи|выключи',
    allow:'اسمح|اسمحلي|تسمح|منح|اسمحوا|السماح|اعطي|أعط|اعط|امنح|فك الحظر|ارفع الحظر|allow|grant|unblock|izin ver|autoriser|autorise|разреши|разрешить',
    block:'امنع|تمنع|منع|سحب صلاحية|اسحب صلاحية|احظر|حظر|احجب|block|deny|revoke|engelle|bloque|bloquer|interdire|запретить|запрети|заблокируй'
  });
  const roles=dictionary({
    sales:'المبيعات|مبيعات|البائعين|الباعة|sales|satış|ventes|продажи|продажам',
    manager:'المدير|مدير|المدراء|المديرين|manager|managers|yönetici|direction|руководитель',
    owner:'المالك|مالك|المالكين|owner|owners|sahip|propriétaire|владелец',
    customer:'العميل|عميل|العملاء|الزبائن|الزبون|الزباين|عملاء|customer|customers|müşteriler|clients|клиенты',
    assembly:'التركيب|تركيب|assembly|montaj|montage|сборка',
    carpentry:'النجارة|نجارة|carpentry|marangozhane|menuiserie|столярный цех',
    warehouse:'المستودع|المخزن|المستودعات|warehouse|depo|entrepôt|склад',
    custom:'مخصص|المخصص|custom|özel|personnalisé|особая роль'
  });
  const topics=dictionary({
    devices:'جهاز|الأجهزة|أجهزة|أجهزتها|devices|device|cihazlar|appareils|устройства',
    usage:'استهلكت|استهلك|استهلكنا|المتبقي من|استخدام|الاستخدام|استهلاك|الاستهلاك|استهلاكها|مساحة|التخزين|usage|storage|kullanım|consommation|расход',
    subscription:'اشتراك|الاشتراك|اشتراكها|باقة|الباقة|تجديد|جدد|مدد|subscription|renew|abonelik|abonnement|подписка',
    activation:'تفعيل|التفعيل|التنشيط|دعوة|الموافقة|موافقة|وافق|approval|activation|onay|активация',
    management:'إدارة|الإدارة|إيقاف|تعليق|علق|جمد|اسم|أعد تسمية|إلغاء التعليق|suspend|resume|rename|management|gestion|yönetim|управление',
    accounts:'حساب|حسابات|الحسابات|مستخدم|مستخدمين|المستخدمين|accounts|users|hesaplar|comptes|аккаунты',
    apps:'التطبيقات|تطبيقات|تطبيقاتها|الصلاحيات|صلاحيات|apps|permissions|uygulamalar|applications|приложения'
  });
  const navigate=new Set(normalize('افتح افتحلي روح ادخل خذني اذهب انقلني جدد مدد علق جمد غير اعد احذف احذفلي وافق open suspend resume rename renew ouvrir aç открыть').split(' '));
  const scope=new Set(normalize('شركة لشركة بشركة الشركة للشركة بالشركة company société şirket şirkette компании компания').split(' '));
  const filler=new Set(normalize('بدي اريد ياك منك رجاء من لي عند ل في عن على وصول الوصول دخول الدخول استخدام صلاحية صلاحيات دور فريق تطبيق التطبيق برنامج البرنامج للبرنامج للتطبيق بالتطبيق please the app access to in of for on at role pour la le de des les aux à chez için uygulama uygulamasını для в приложение').split(' '));
  const unsafe=new Set(normalize('لا مو ما مابدي لاتوقف لاوقف مش بدون إلا كل الكل جميع كافة أو ثم و كمان بعد except all not no and or don never then ne pas sans et ou tous tüm ve ya değil не или все и').split(' '));
  const appNouns=new Set(normalize('تطبيق التطبيق برنامج البرنامج app application uygulama приложение').split(' '));
  const appId=id=>typeof id==='string'&&id!=='platform'&&/^[a-z][a-z0-9-]{0,39}$/.test(id);
  const unique=a=>[...new Set(a)];

  // Attached Arabic prepositions are only stripped in front of a known full name.
  function forms(word){
    const out=[word];
    if(/^[بل]\p{Script=Arabic}/u.test(word))out.push(word.slice(1));
    if(word.startsWith('لل'))out.push('ا'+word.slice(1));
    return out;
  }
  function matches(words,index,table){
    for(let n=Math.min(3,words.length-index);n>0;n--){
      const rest=words.slice(index+1,index+n);
      for(const first of table===actions?[words[index]]:forms(words[index])){
        const id=table.get([first,...rest].join(' '));
        if(id)return {id,n};
      }
    }
  }
  function entities(words,companies,apps){
    const byStart=new Map(),found=[];
    words.forEach((word,i)=>{
      // After an explicit company label the next word belongs to the name.
      // Never shorten a name like بدر to a different firm called در.
      for(const form of scope.has(words[i-1])?[word]:forms(word)){
        if(!byStart.has(form))byStart.set(form,[]);
        byStart.get(form).push(i);
      }
    });
    function add(type,id,name){
      if(typeof name!=='string'||!name||name.length>300)return;
      const parts=normalize(name).split(' ');
      for(const start of byStart.get(parts[0])||[]){
        if(type==='app'&&name==='مارك'&&!appNouns.has(words[start-1]))continue;
        if(parts.every((word,i)=>!i||word===words[start+i]))found.push({type,id,start,end:start+parts.length});
      }
    }
    for(const c of companies){
      if(typeof c?.id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(c.id))add('company',c.id,c.name);
    }
    for(const app of apps){
      if(!appId(app?.id))continue;
      add('app',app.id,app.id);
      if(Array.isArray(app.names))for(const n of app.names)add('app',app.id,n);
      if(Object.hasOwn(aliases,app.id))for(const n of aliases[app.id].split('|'))add('app',app.id,n);
    }
    // A shorter name inside a complete name is not a second target. Equal
    // normalized names retain every matching ID for explicit disambiguation.
    found.sort((a,b)=>a.start-b.start||b.end-a.end);
    let previous=null;
    const spans=[];
    for(const f of found){
      if(previous&&previous.end>=f.end){
        if(previous.start===f.start&&previous.end===f.end)previous.hits.push(f);
      }else{
        previous={start:f.start,end:f.end,hits:[f]};
        spans.push(previous);
      }
    }
    return spans;
  }

  function parse(text,{companies=[],apps=[]}={}){
    const result={kind:'none',companyIds:[],appIds:[]};
    if(typeof text!=='string'||!text.trim())return result;
    if(text.length>300||/[\p{Cc}\p{Cf}<>;{}]/u.test(text))return {...result,kind:'unclear'};
    const words=normalize(text).replace(/^يا مارك /,'').replace(/^(لو سمحت|من فضلك) /,'').replace(/ (لو سمحت|من فضلك)$/,'').split(' ');
    const spans=entities(words,companies,apps);
    const hits=spans.flatMap(x=>x.hits);
    const ids=type=>unique(hits.filter(h=>h.type===type).map(h=>h.id));
    const companyIds=ids('company'),appIds=ids('app');
    result.companyIds=companyIds;result.appIds=appIds;
    // Mask names before classifying verbs and roles. A company or new catalog
    // entry named "Stop", "Enable" or "المدير" cannot itself issue an instruction.
    const terms=words.slice();
    for(const {start,end} of spans)terms.fill('',start,end);
    const verbs=[],groups=[],extra=[];
    let topic,go=false,explicit=false,blocked=false;
    for(let i=0;i<terms.length;i++){
      const w=terms[i];
      if(!w)continue;
      if(scope.has(w)){explicit=true;continue;}
      const verb=matches(terms,i,actions),role=matches(terms,i,roles);
      const subject=matches(terms,i,topics);
      if(subject&&!topic)topic=subject.id;
      if(navigate.has(w))go=true;
      if(unsafe.has(w)||w==='من'&&!verbs.length)blocked=true;
      if(verb){verbs.push(verb.id);i+=verb.n-1;}
      else if(role){groups.push(role.id);i+=role.n-1;}
      else if(!filler.has(w))extra.push(w);
    }
    if(!spans.length&&(!explicit||(!verbs.length&&!go&&!topic&&scope.has(terms.at(-1)))))return result;
    if(groups.length===1)result.role=groups[0];
    const unresolved=explicit&&!companyIds.length;
    if(!companyIds.length&&(explicit||verbs.length)){
      const index=terms.findIndex(t=>scope.has(t));
      const clue=terms.slice(index+1).filter(w=>w&&extra.includes(w)).join(' ');
      if(clue)result.search=clue.slice(0,120);
    }
    const ambiguous=companyIds.length>1||appIds.length>1||spans.length!==companyIds.length+appIds.length||
      spans.some((s,i)=>i>0&&spans[i-1].end>s.start||new Set(s.hits.map(h=>h.type)).size>1);
    const unclear=()=>({...result,kind:'unclear'});
    if(ambiguous||verbs.length>1||groups.length>1)return unclear();
    const verb=verbs[0];
    if(verb&&appIds.length){
      const reserved=({start,end})=>unsafe.has(words[start])||matches(words,start,roles)?.n===end-start||
        matches(words,start,actions)?.n===end-start;
      if(spans.some(reserved))return unclear();
      if(blocked||go||/[?؟!，,،:؛/\\&+|="“”]/u.test(text))return unclear();
      let kind=verb;
      if(result.role)kind=['enable','allow'].includes(verb)?'allow':'block';
      else if(['block','allow'].includes(verb))return unclear();
      if(!companyIds.length)return {...unclear(),requested:kind};
      // Unknown words can be conditions, extra targets or negations. Never
      // discard them for a write even when both names appear to match.
      if(extra.length||spans.length!==2)return unclear();
      return {...result,kind};
    }
    if(unresolved||!appIds.length&&terms.some(w=>appNouns.has(w)))return unclear();
    if(verb==='enable'&&result.role==='owner'&&!topic)topic='activation';
    if(verb&&(blocked||result.role&&topic!=='activation'))return unclear();
    if(verb&&!topic&&extra.length)return unclear();
    if(verb&&!topic)topic='management';
    if((go||verb)&&companyIds.length){
      const section=topic==='accounts'?'overview':topic||(appIds.length?'apps':'overview');
      return {...result,kind:'navigate',section};
    }
    return {...result,kind:'inspect',topic:topic||(appIds.length?'apps':'overview')};
  }
  // Hide directory names before classification. Never read words inside a name
  // as a command, including when a company has a verb for a name.
  function mask(text,{companies=[],apps=[]}={}){
    const words=normalize(text.replace(/^يا مارك\s+/u,'')).split(' ');
    const spans=entities(words,companies,apps);
    const ids=type=>unique(spans.flatMap(s=>s.hits.filter(h=>h.type===type).map(h=>h.id)));
    const companyIds=ids('company'),appIds=ids('app');
    let ambiguous=spans.length!==companyIds.length+appIds.length;
    const rest=words.slice(),model=words.slice();
    for(const [i,span] of spans.entries()){
      const {start,end,hits}=span;
      if(i&&spans[i-1].end>start||new Set(hits.map(h=>h.type)).size>1)ambiguous=true;
      rest.fill('',start,end);
      model.fill('',start,end);
      model[start]=hits[0].type==='company'?'الشركة':'التطبيق';
    }
    const harmless=new Set('ياك حضرتك هلق فورا حاليا بليز لو سمحت تكرمت فضلك الله يخليك بسرعه ترجع يرجع يرجعلي شغال تشتغل يشتغل خليه خلي حاجز متوقف سكرلي طفيلي رجعلي حجب احرم عطيني افتحلي افتح رجع طفي اطفئ'.split(' '));
    let rolesFound=0;
    const simpleApp=spans.length===2&&rest.every((w,i)=>{
      if(!w||scope.has(w)||filler.has(w)||harmless.has(w)||matches(rest,i,actions))return true;
      if(matches(rest,i,roles))return ++rolesFound===1;
      return false;
    });
    return {companyIds,appIds,ambiguous,simpleApp,text:model.filter(Boolean).join(' ').replace(/(?:^|\s)[بل]?الشركه الشركة|(?:^|\s)[بل]?شركه الشركة/g,' الشركة').trim()};
  }
  window.WFMarkUnderstand=Object.freeze({parse,mask});
})();
