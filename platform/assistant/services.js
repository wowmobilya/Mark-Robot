/* Founder services. Every release-bound mutation has a fixed route, preflight,
   reviewable terms and a receipt check. Neither consent nor payloads come from AI. */
(()=>{
  'use strict';
  const words={
    pending:['بانتظار الموافقة','Pending approval','Onay bekliyor','En attente','Ожидает одобрения'],
    access:['الدخول بصلاحيات مالك الشركة','Sign in as the company owner','Şirket sahibi olarak giriş','Accès propriétaire de la société','Вход с правами владельца'],
    noOwner:['لا يوجد طلب مالك جاهز للموافقة.','No owner request is ready for approval.','Onay bekleyen bir sahip talebi yok.','Aucune demande de propriétaire à approuver.','Нет заявки владельца для одобрения.'],
    alerts:['تنبيهات التصنيع على الأجهزة','Production alerts on devices','Cihazlardaki üretim bildirimleri','Alertes de production sur appareils','Уведомления производства на устройствах'],
    missingPush:['خدمة إشعارات التصنيع غير جاهزة.','Production push service is not ready.','Üretim bildirim hizmeti hazır değil.','Le service de notifications n’est pas prêt.','Сервис уведомлений не готов.'],
    shared:['الحصة الشهرية المشتركة','Shared monthly quota','Ortak aylık kota','Quota mensuel partagé','Общая месячная квота'],
    overage:['سعر كل GB إضافي','Rate per extra GB','Ek GB başına ücret','Prix par Go supplémentaire','Цена за дополнительный ГБ'],
    validity:['قد تبقى بيانات الاتصال الحالية صالحة لساعتين','Existing credentials may work for two hours','Mevcut erişim iki saat sürebilir','Les accès existants peuvent durer deux heures','Текущий доступ может сохраниться на два часа'],
    relay:['ترحيل المكالمات عبر Cloudflare','Cloudflare call relay','Cloudflare arama rölesi','Relais Cloudflare','Ретрансляция Cloudflare'],
    amount:['المبلغ المسجّل','Recorded amount','Kayıtlı tutar','Montant enregistré','Сумма счёта']
  };
  const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
  const int=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
  const txt=v=>typeof v==='string'&&v.length>0&&v===v.trim()&&Array.from(v).length<=100&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/u.test(v);
  const priced=v=>typeof v==='string'&&/^\d{1,12}(?:\.\d{1,4})?$/.test(v);
  const canonical=v=>v.replace(/^0+(?=\d)/,'').replace(/(\.\d*?)0+$/,(_,part)=>part).replace(/\.$/,'');
  const currency=v=>typeof v==='string'&&/^[A-Z]{3}$/.test(v);
  const day=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&!v.startsWith('0000')&&
    Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  const timestamp=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
  const issue=(problem,detail)=>detail?{problem,detail}:{problem};
  const denied=e=>[3,4].includes(e?.index)||['ACCESS_DENIED','AUTH_REQUIRED'].includes(e?.code);
  const validPlan=p=>uuid(p?.id)&&txt(p.name)&&int(p.version)&&p.version>0&&
    (p.price===null&&p.currency===null||priced(p.price)&&currency(p.currency))&&
    (p.deviceLimit===null||int(p.deviceLimit,2147483647))&&(p.storageBytes===null||int(p.storageBytes));
  const validBill=b=>b?.provider==='Supabase'&&int(b.revision)&&int(b.remindDays,365)&&
    (b.source==='manual-invoice'&&day(b.dueDate)||b.source===null&&b.dueDate===null&&b.amount===null)&&
    (b.amount===null&&b.currency===null||typeof b.amount==='string'&&/^(?:0|[1-9]\d{0,11})(?:\.\d{1,3})?$/.test(b.amount)&&currency(b.currency));
  const validRelay=s=>s?.configured===true&&typeof s.enabled==='boolean'&&s.active===s.enabled&&
    (s.enabled?s.provider==='cloudflare':s.provider===null)&&int(s.includedGb)&&
    Number.isFinite(s.overageUsdPerGb)&&s.overageUsdPerGb>=0;
  const validAutomation=v=>int(v?.revision,2147483646)&&typeof v.pushReady==='boolean'&&
    typeof v.pushEnabled==='boolean'&&(v.galleryDefinitionId===null||uuid(v.galleryDefinitionId));

  function create({request,language,t}){
    const index=['ar','en','tr','fr','ru'].indexOf(language);
    const w=k=>words[k]?.[index]||words[k]?.[1]||t(k);
    const toggle=enabled=>w(enabled?'on':'off');
    async function prepare(command,company){
      const {kind,field,value,unit,requestId}=command||{};
      const local=['factoryOn','factoryOff','owner'].includes(kind);
      if(local?(!uuid(company?.id)||company.status!=='active'):company!=null)return issue('invalid');
      if(kind!=='price'&&(field||unit||kind!=='billing'&&value))return issue('invalid');
      const workspaceId=company?.id;
      const scoped=r=>r?.workspaceId==null||r.workspaceId===workspaceId;
      function proposal(action,params,fields,context,verify,pricing=false){
        let used=false;
        const stamp=JSON.stringify([kind,workspaceId,action,params,fields,context,pricing]);
        async function execute(guard,accepted=false){
          if(used||typeof guard!=='function'||!guard()||pricing&&accepted!==true)return 'conflict';
          used=true;
          try{
            const reply=await request(action,pricing?{...params,acceptPricing:true}:params,guard);
            if(reply?.ok!==true||!scoped(reply)||!verify(reply))return 'uncertain';
            if(kind==='owner'&&typeof window.dispatchEvent==='function')window.dispatchEvent(new Event('wow-owner-approval-changed'));
            return 'saved';
          }catch(e){
            if(denied(e))return 'accessError';
            if(['CONFLICT','PUSH_NOT_CONFIGURED','PLAN_NOT_FOUND','NOT_FOUND','IDEMPOTENCY_MISMATCH'].includes(e?.code))return 'conflict';
            return 'uncertain';
          }
        }
        return Object.freeze({fields:Object.freeze(fields.map(row=>Object.freeze(row))),stamp,execute,pricing});
      }
      try{
        if(kind==='price'){
          if(!txt(field)||!priced(value)||!['USD','EUR','TRY'].includes(unit))return issue('invalid');
          const result=await request('plans.list',{});
          if(result?.ok!==true||!Array.isArray(result.plans))return issue('unavailable');
          const matches=result.plans.filter(p=>p?.name===field);
          if(matches.length!==1)return issue('pick');
          const p=matches[0];
          if(!validPlan(p)||result.plans.filter(row=>row?.id===p.id).length!==1)return issue('unavailable');
          if(p.currency===unit&&canonical(p.price)===canonical(value))return issue('unchanged');
          // SQL retains omitted entitlement fields. Echo only mandatory, versioned catalog fields.
          const {id,name,deviceLimit,storageBytes,version}=p;
          const payload={id,name,deviceLimit,storageBytes,version,price:value,currency:unit};
          return proposal('plans.save',payload,[[w('price')+' · '+name,p.price===null?'—':p.price+' '+p.currency,value+' '+unit]],
            [p.durationDays,p.userLimit,p.voiceMinutes,p.videoMinutes],r=>{
              const q=r.plan;
              return validPlan(q)&&q.id===id&&q.name===name&&q.version===version+1&&q.currency===unit&&
                canonical(q.price)===canonical(value)&&q.storageBytes===storageBytes&&q.deviceLimit===deviceLimit&&
                ['durationDays','userLimit','voiceMinutes','videoMinutes'].every(k=>q[k]===p[k]);
            });
        }
        if(kind==='billing'){
          if(!day(value))return issue('invalid');
          const result=await request('hostingBilling.get',{}),b=result?.billing;
          if(result?.ok!==true||!b)return issue('unavailable');
          if(![null,'manual-invoice'].includes(b.source))return issue('invalid',w('manual'));
          if(!validBill(b))return issue('unavailable');
          if(b.dueDate===value)return issue('unchanged');
          const {revision,amount,currency,remindDays}=b;
          const fields=[[w('billing')+' · Supabase',b.dueDate||'—',value]];
          if(amount!==null)fields.push([w('amount'),amount+' '+currency,amount+' '+currency]);
          return proposal('hostingBilling.save',{expectedRevision:revision,dueDate:value,amount,currency,remindDays},fields,b.source,r=>{
            const q=r.billing;
            return validBill(q)&&q.revision===revision+1&&q.dueDate===value&&q.currency===currency&&q.amount===amount&&q.remindDays===remindDays;
          });
        }
        if(kind==='factoryOn'||kind==='factoryOff'){
          if(!uuid(requestId))return issue('invalid');
          const result=await request('workflow.status',{workspaceId}),a=result?.automation;
          if(result?.ok!==true||result.workspaceId!==workspaceId||result.canDesign!==true||!validAutomation(a))return issue('unavailable');
          const pushEnabled=kind==='factoryOn';
          if(pushEnabled&&!a.pushReady)return issue('unavailable',w('missingPush'));
          if(pushEnabled===a.pushEnabled)return issue('unchanged');
          const {revision,galleryDefinitionId}=a;
          return proposal('workflow.automation.save',{workspaceId,requestId,expectedRevision:revision,galleryDefinitionId,pushEnabled},
            [[w('alerts'),toggle(a.pushEnabled),toggle(pushEnabled)]],a.pushReady,r=>
              validAutomation(r)&&r.revision===revision+1&&r.galleryDefinitionId===galleryDefinitionId&&
              r.pushEnabled===pushEnabled&&(!pushEnabled||r.pushReady));
        }
        if(kind==='owner'){
          const a=await request('company.activation',{workspaceId});
          if(a?.ok!==true||!scoped(a))return issue('unavailable');
          if(a.state==='active')return issue('unchanged');
          if(a.state!=='awaiting_approval'||a.canApprove!==true)return issue('unavailable',w('noOwner'));
          if(!uuid(a.ownerId)||!txt(a.name)||!txt(a.username)||!timestamp(a.requestedAt))return issue('unavailable');
          const ownerId=a.ownerId;
          return proposal('company.approveOwner',{workspaceId,ownerId},
            [[a.name+' · @'+a.username+' · '+ownerId,w('pending'),w('access')]],
            [a.name,a.username,a.requestedAt],r=>r.state==='active'&&(r.ownerId==null||r.ownerId===ownerId));
        }
        if(kind==='relayOn'||kind==='relayOff'){
          const s=await request('relay.get',{});
          if(s?.ok!==true||!validRelay(s))return issue('unavailable');
          const enabled=kind==='relayOn';
          if(s.enabled===enabled)return issue('unchanged');
          const fields=[[w('relay'),toggle(s.enabled),toggle(enabled)+(enabled?'':' · '+w('validity'))]];
          const {includedGb,overageUsdPerGb}=s;
          if(enabled)fields.push([w('shared'),'—',includedGb+' GB'],[w('overage'),'—',overageUsdPerGb+' USD']);
          return proposal('relay.set',{enabled},fields,[s.provider,includedGb,overageUsdPerGb],
            r=>validRelay(r)&&r.enabled===enabled&&r.includedGb===includedGb&&r.overageUsdPerGb===overageUsdPerGb,enabled);
        }
        return issue('invalid');
      }catch(e){return issue(denied(e)?'accessError':'unavailable');}
    }
    return Object.freeze({prepare});
  }
  window.WFMarkServices=Object.freeze({create});
})();
