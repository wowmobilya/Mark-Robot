/* Company-specific Ask Mark operations. A fresh preparation is compared with the
   reviewed preparation by the panel before execute. Only typed fields pass through. */
(()=>{
  'use strict';
  const labels={
    status:['وصول الشركة لكل التطبيقات','Company access to all apps','Şirketin tüm uygulamalara erişimi','Accès de la société aux applications','Доступ компании ко всем приложениям'],
    active:['نشطة','Active','Etkin','Active','Активна'],
    suspended:['موقوفة','Suspended','Askıda','Suspendue','Приостановлена'],
    accounts:['عدد الحسابات','Account count','Hesap sayısı','Nombre de comptes','Количество аккаунтов'],
    name:['اسم الشركة','Company name','Şirket adı','Nom de la société','Название компании'],
    device:['جهاز الحساب','Account device','Hesap cihazı','Appareil du compte','Устройство аккаунта'],
    linked:['مرتبط','Linked','Bağlı','Associé','Привязано'],
    blocked:['محظور','Blocked','Engelli','Bloqué','Заблокировано'],
    released:['فك الارتباط','Unlinked','Bağlantısı kaldırıldı','Dissocié','Привязка снята'],
    sessions:['جلسات الحساب وإشعاراته','Account sessions and push alerts','Hesap oturumları ve bildirimleri','Sessions et notifications du compte','Сеансы и уведомления аккаунта'],
    signOut:['تُغلق الجلسات وتتوقف الإشعارات حتى تسجيل الدخول','Signed out, alerts off until sign-in','Oturumlar sonlandırılır, tekrar girişe kadar bildirimler durur','Déconnexion et arrêt des notifications jusqu’à la prochaine connexion','Выход и отключение уведомлений до следующего входа'],
    chooseDevice:['حدّد اسم دخول حساب واحد مرتبط بجهاز، أو معرّفه الكامل.','Specify one linked username or the full account ID.','Bağlı kullanıcı adını veya tam hesap kimliğini belirtin.','Précisez un identifiant de connexion associé ou l’ID complet.','Укажите логин привязанного аккаунта или полный ID.'],
    liftBlock:['أزل حظر الجهاز أولًا.','Unblock the device first.','Önce cihazın engelini kaldırın.','Débloquez d’abord l’appareil.','Сначала разблокируйте устройство.'],
    plan:['الباقة','Plan','Paket','Forfait','Тариф'],
    choosePlan:['اكتب اسم باقة واحدة بمدة محددة كما يظهر في الباقات.','Specify one exact plan name with a fixed duration.','Süresi belirli paketin tam adını girin.','Indiquez le nom exact d’un forfait à durée définie.','Укажите точное название тарифа с заданным сроком.'],
    needPlan:['اختر باقة للشركة أولًا.','Assign a plan first.','Önce bir paket atayın.','Attribuez d’abord un forfait.','Сначала назначьте тариф.'],
    expiry:['نهاية الاشتراك','Subscription ends','Abonelik bitişi','Fin de l’abonnement','Окончание подписки'],
    price:['سعر الباقة المسجّل','Listed plan price','Paket liste fiyatı','Tarif affiché','Цена тарифа'],
    addon:['الإضافات الشهرية','Monthly extras','Aylık ek ücret','Suppléments mensuels','Доплаты в месяц'],
    enabled:['المكالمات الصوتية والمرئية','Voice and video calls','Sesli ve görüntülü aramalar','Appels audio et vidéo','Аудио- и видеозвонки'],
    voiceMinutes:['سقف دقائق الصوت شهريًا','Monthly voice minute cap','Aylık ses dakikası sınırı','Plafond audio mensuel (min)','Лимит аудио в месяц (мин)'],
    videoMinutes:['سقف دقائق الفيديو شهريًا','Monthly video minute cap','Aylık video dakikası sınırı','Plafond vidéo mensuel (min)','Лимит видео в месяц (мин)'],
    extraDevices:['أجهزة إضافية','Extra devices','Ek cihazlar','Appareils en plus','Дополнительные устройства'],
    doubleBundle:['مضاعفة التخزين ودقائق الباقة','Double plan storage and minutes','Depolama ve dakikaları ikiye katla','Doubler le stockage et les minutes','Удвоение хранилища и минут'],
    on:['مفعّل','On','Açık','Activé','Вкл.'],
    off:['متوقف','Off','Kapalı','Désactivé','Выкл.'],
    standard:['حسب الباقة','Plan default','Paket ayarı','Selon le forfait','По тарифу']
  };
  const id=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
  const natural=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
  const text=v=>typeof v==='string'&&v.length>0&&v===v.trim()&&Array.from(v).length<=100&&
    !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/u.test(v);
  const date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
  const integer=v=>typeof v==='string'&&/^(?:0|[1-9]\d{0,5})$/.test(v)?Number(v):v;
  const switchValue=v=>v==='true'?true:v==='false'?false:v;
  const minute=v=>v===null||natural(v,100000);
  const issue=(problem,detail)=>detail?{problem,detail}:{problem};
  const denied=e=>e?.index===4||e?.index===3||['ACCESS_DENIED','AUTH_REQUIRED'].includes(e?.code);
  function validPlan(p){
    return id(p?.id)&&text(p.name)&&natural(p.version)&&p.version>0&&
      (p.price==null&&p.currency==null||typeof p.price==='string'&&/^\d{1,12}(?:\.\d{1,4})?$/.test(p.price)&&/^[A-Z]{3}$/.test(p.currency));
  }
  function validLimits(s,wid){
    return s?.ok===true&&s.workspaceId===wid&&natural(s.version)&&natural(s.extraDevices,100)&&typeof s.doubleBundle==='boolean'&&
      (s.planId===null&&s.plan==null&&s.expiresAt===null&&!s.extraDevices&&!s.doubleBundle||
       validPlan(s.plan)&&s.planId===s.plan.id&&(s.expiresAt===null||date(s.expiresAt)));
  }
  function validCalls(c){
    return natural(c?.version,999999999)&&typeof c.enabled==='boolean'&&minute(c.voiceMinutes)&&minute(c.videoMinutes);
  }
  // UTC calendar arithmetic, including Jan 31 → Feb 28/29 and leap-day renewals.
  function extend(start,n,unit){
    if(unit==='day')return new Date(start+n*86400000).toISOString();
    const d=new Date(start),day=d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth()+n*(unit==='month'?1:12),1);
    d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
    return d.toISOString();
  }
  function create({request,language}){
    const index=['ar','en','tr','fr','ru'].indexOf(language);
    const w=k=>labels[k][index]||labels[k][1];
    const fmt=v=>v?new Date(v).toLocaleString(language,{timeZone:'UTC',hourCycle:'h23'})+' UTC':'—';
    const val=v=>typeof v==='boolean'?w(v?'on':'off'):v===null?w('standard'):String(v);
    const price=p=>p?.price!=null?p.price+' '+p.currency:'—';
    const monthly=p=>(p.extraDevices*10+(p.doubleBundle?20:0))+' USD';

    async function prepare(command,company){
      const {kind,value,field,unit,at}=command||{}, {id:workspaceId,name,status}=company||{};
      if(!id(workspaceId)||!text(name)||!['active','suspended'].includes(status)||
        !['suspend','resume','rename','revoke','limit','extend','subscribe'].includes(kind))return issue('invalid');
      try{
        const fresh=await request('company.inspect',{workspaceId,section:'summary',offset:0});
        const current=fresh?.workspace,accounts=fresh?.summary?.accounts;
        if(fresh?.ok!==true||fresh.readOnly!==true||current?.id!==workspaceId||current.name!==name||current.status!==status||
          !natural(accounts)||!natural(current.controlRevision)||!date(fresh.capturedAt)||
          Math.abs(Date.now()-Date.parse(fresh.capturedAt))>120000)return issue('conflict');
        const identity=[workspaceId,name,status,current.controlRevision];
        // Each write carries the exact reviewed values, never the model's object.
        function proposal(action,params,fields,context,verify){
          let used=false;
          const payload={workspaceId,...params};
          const stamp=JSON.stringify([identity,kind,action,payload,fields,context]);
          async function execute(guard){
            if(used||typeof guard!=='function'||!guard())return 'conflict';
            used=true;
            try{
              const saved=await request(action,payload,guard);
              return saved?.ok===true&&verify(saved)?'saved':'uncertain';
            }catch(error){
              if(denied(error))return 'accessError';
              if(['CONFLICT','DEVICE_BLOCKED','DEVICE_NOT_BOUND','PLAN_NOT_FOUND','COMPANY_NOT_FOUND'].includes(error?.code))return 'conflict';
              // Never replay an ambiguous mutation.
              return 'uncertain';
            }
          }
          return Object.freeze({fields:Object.freeze(fields.map(row=>Object.freeze(row))),stamp,execute});
        }
        if(kind==='rename'){
          if(!text(value)||field||unit)return issue('invalid');
          if(name===value)return issue('unchanged');
          return proposal('company.rename',{name:value,expectedRevision:current.controlRevision},[[w('name'),name,value]],null,
            r=>r.workspaceId===workspaceId&&r.name===value);
        }
        if(kind==='suspend'||kind==='resume'){
          if(field||unit||value!=null&&value!=='')return issue('invalid');
          const next=kind==='resume'?'active':'suspended';
          if(next===status)return issue('unchanged');
          return proposal('company.status',{status:next,expectedRevision:current.controlRevision},[[w('status'),w(status),w(next)],[w('accounts'),String(accounts),String(accounts)]],accounts,
            r=>r.workspaceId===workspaceId&&r.status===next&&typeof r.changed==='boolean');
        }
        if(kind==='revoke'){
          const operation=field||'release';
          if(!['block','unblock','release'].includes(operation)||unit)return issue('invalid');
          if(!text(value))return issue('pick',w('chooseDevice'));
          // The RPC supports accountId filtering. Username lookups scan at most 3 pages.
          const target=id(value)?{accountId:value.toLowerCase()}:{};
          let total=0,offset=0,match;
          do{
            const r=await request('company.devices',{workspaceId,offset,...target});
            if(r?.ok!==true||r.workspaceId!=null&&r.workspaceId!==workspaceId||!natural(r.total)||
              !Array.isArray(r.devices)||r.devices.length!==Math.min(30,r.total-offset)||
              offset&&total!==r.total)return issue('conflict');
            total=r.total;
            if(total>90)return issue('pick',w('chooseDevice'));
            for(const d of r.devices){
              if(!id(d?.accountId)||!text(d.username)||typeof d.blocked!=='boolean'||!date(d.boundAt))return issue('unavailable');
              if(target.accountId?d.accountId===target.accountId:d.username===value){
                if(match)return issue('pick',w('chooseDevice'));
                match=d;
              }
            }
            offset+=r.devices.length;
          }while(offset<total);
          if(!match)return issue('pick',w('chooseDevice'));
          const {accountId,boundAt,blocked,username}=match;
          const release=operation==='release',block=operation==='block';
          if(release&&blocked)return issue('invalid',w('liftBlock'));
          if(!release&&blocked===block)return issue('unchanged');
          const fields=[[w('device')+' · '+username+' · '+accountId,w(blocked?'blocked':'linked')+' · '+fmt(boundAt),w(release?'released':block?'blocked':'linked')],
            [w('sessions'),username,w('signOut')]];
          return proposal(release?'company.releaseDevice':'company.deviceStatus',
            {accountId,expectedBoundAt:boundAt,confirmed:true,...(release?{}:{blocked:block})},fields,[username,blocked,match.role],
            r=>(r.workspaceId==null||r.workspaceId===workspaceId)&&(r.accountId==null||r.accountId===accountId)&&
              (release?r.released===true:r.blocked===block));
        }
        const s=await request('limits.get',{workspaceId});
        if(!validLimits(s,workspaceId))return issue('unavailable');
        const {planId,expiresAt,extraDevices,doubleBundle,version,callControls:c}=s;
        const next={planId,expiresAt,extraDevices,doubleBundle,version},fields=[];
        const baseline=[s.planId,s.plan?.version,version,expiresAt,extraDevices,doubleBundle,c?.version];
        if(kind==='limit'&&['enabled','voiceMinutes','videoMinutes'].includes(field)){
          if(!validCalls(c))return issue('unavailable');
          const enabled=field==='enabled';
          const v=enabled?switchValue(value):value==='null'?null:integer(value);
          if(value==null||(enabled?typeof v!=='boolean'||unit:!minute(v)||unit&&unit!=='minute'))return issue('invalid');
          if(c[field]===v)return issue('unchanged');
          const callControls={enabled:c.enabled,voiceMinutes:c.voiceMinutes,videoMinutes:c.videoMinutes,version:c.version,[field]:v};
          fields.push([w(field),val(c[field]),val(v)]);
          if(!enabled&&!c.enabled)fields.push([w('enabled'),w('off'),w('off')]);
          return proposal('limits.set',{callControls},fields,baseline,r=>{
            const updated=r.callControls;
            return r.workspaceId===workspaceId&&validCalls(updated)&&updated.version===c.version+1&&
              ['enabled','voiceMinutes','videoMinutes'].every(key=>updated[key]===callControls[key]);
          });
        }
        let selected=s.plan;
        if(kind==='limit'){
          if(!['extraDevices','doubleBundle'].includes(field)||unit)return issue('invalid');
          if(!planId)return issue('invalid',w('needPlan'));
          const v=field==='extraDevices'?integer(value):switchValue(value);
          if(field==='extraDevices'?!natural(v,100):typeof v!=='boolean')return issue('invalid');
          if(s[field]===v)return issue('unchanged');
          if(s.addOnMonthlyUSD!=null&&monthly(s)!==s.addOnMonthlyUSD+' USD')return issue('conflict');
          next[field]=v;
          fields.push([w(field),val(s[field]),val(v)],[w('addon'),monthly(s),monthly(next)]);
        }else{
          const clock=Date.parse(fresh.capturedAt),start=at??Math.floor(clock/60000)*60000;
          if(field||!natural(start)||Math.abs(start-clock)>120000)return issue('invalid');
          if(kind==='subscribe'){
            if(!text(value)||unit)return issue('invalid');
            const result=await request('plans.list',{});
            if(result?.ok!==true||!Array.isArray(result.plans))return issue('unavailable');
            const matches=result.plans.filter(p=>p?.id===value||p?.name===value);
            if(matches.length!==1||!validPlan(matches[0])||!natural(matches[0].durationDays,36500)||!matches[0].durationDays)
              return issue('pick',w('choosePlan'));
            selected=matches[0];
            if(selected.id===planId&&(!expiresAt||Date.parse(expiresAt)>start))return issue('unchanged');
            next.planId=selected.id;
            next.expiresAt=extend(start,selected.durationDays,'day');
            fields.push([w('plan'),s.plan?.name||'—',selected.name],[w('price'),price(s.plan),price(selected)]);
            if(extraDevices||doubleBundle)fields.push([w('addon'),monthly(s),monthly(next)]);
          }else{
            const n=integer(value);
            if(!planId)return issue('invalid',w('needPlan'));
            if(!expiresAt||!['day','month','year'].includes(unit)||!natural(n,unit==='day'?3650:unit==='month'?120:10)||!n)return issue('invalid');
            next.expiresAt=extend(Math.max(start,Date.parse(expiresAt)),n,unit);
            fields.push([w('plan'),s.plan.name,s.plan.name]);
          }
          if(!date(next.expiresAt))return issue('invalid');
          fields.push([w('expiry'),fmt(expiresAt),fmt(next.expiresAt)]);
        }
        return proposal('limits.set',next,fields,[baseline,selected.version],r=>validLimits(r,workspaceId)&&
          r.planId===next.planId&&r.plan?.version===selected.version&&r.version===version+1&&r.doubleBundle===next.doubleBundle&&
          r.extraDevices===next.extraDevices&&(next.expiresAt===null?r.expiresAt===null:date(r.expiresAt)&&Date.parse(r.expiresAt)===Date.parse(next.expiresAt)));
      }catch(error){return issue(denied(error)?'accessError':'unavailable');}
    }
    return Object.freeze({prepare});
  }
  window.WFMarkCompanies=Object.freeze({create});
})();
