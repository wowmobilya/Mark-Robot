/* Founder-only intake. Provisioning, verification and rejection all need explicit review. */
(()=>{
  'use strict';
  const languages=['ar','en','tr','fr','ru'];
  const labels={
    title:['طلبات الاشتراك والوصول','Subscription and access requests','Abonelik ve erişim istekleri','Demandes d’abonnement et d’accès','Заявки на подписку и доступ'],
    pending:['بانتظارك','Pending','Bekleyen','En attente','На рассмотрении'],
    approved:['مقبولة','Approved','Onaylanan','Approuvées','Одобрены'],
    rejected:['مرفوضة','Rejected','Reddedilen','Refusées','Отклонены'],
    renew:['تجديد الاشتراك','Renewal','Yenileme','Renouvellement','Продление'],
    new:['شركة جديدة','New company','Yeni şirket','Nouvelle entreprise','Новая компания'],
    access:['إتاحة تطبيق','App access','Uygulama erişimi','Accès à une application','Доступ к приложению'],
    empty:['لا توجد طلبات هنا.','No requests here.','Burada istek yok.','Aucune demande.','Нет заявок.'],
    loading:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],
    error:['لم يصل تأكيد من الخادم. حدّث للتحقق.','Unconfirmed. Refresh to verify.','Onay alınamadı. Yenileyin.','Non confirmé. Actualisez pour vérifier.','Нет подтверждения. Обновите данные.'],
    inactive:['تحقّق من تفعيل الباقة ومنح الإذن المطلوب أولًا.','Check the active plan and requested permissions first.','Önce paketi ve izinleri kontrol edin.','Vérifiez le forfait et les droits demandés.','Сначала проверьте тариф и права.'],
    processed:['عولج الطلب. حدّث القائمة.','Already reviewed. Refresh the list.','İstek incelendi. Listeyi yenileyin.','Demande traitée. Actualisez.','Заявка уже рассмотрена. Обновите список.'],
    submitted:['تم تحديث الطلب','Request updated','İstek güncellendi','Demande mise à jour','Заявка обновлена'],
    next:['التالي','Next','Sonraki','Suivant','Далее'],
    prev:['السابق','Previous','Önceki','Précédent','Назад'],
    company:['تطبيقات الشركة والأدوار','Company apps and roles','Şirket uygulamaları ve roller','Applications et rôles','Приложения и роли'],
    plan:['إدارة الاشتراك','Manage subscription','Aboneliği yönet','Gérer l’abonnement','Управление подпиской'],
    verify:['تحقق من التنفيذ واقبل','Verify and approve','Doğrula ve onayla','Vérifier et approuver','Проверить и одобрить'],
    reject:['رفض الطلب','Reject request','Reddet','Refuser','Отклонить'],
    create:['إنشاء الشركة وتجهيز دعوة المالك','Create company and owner invitation','Şirket ve sahip daveti oluştur','Créer l’entreprise et l’invitation','Создать компанию и приглашение'],
    caution:['تحقق من هوية مقدم الطلب قبل مشاركة دعوة المالك معه. يظل دخول المالك بانتظار موافقتك.','Verify the applicant before sharing the owner invitation. Owner sign-in needs your approval.','Davetten önce başvuranı doğrulayın. Sahip girişi onayınızı gerektirir.','Vérifiez le demandeur avant de partager l’invitation. La connexion nécessite votre approbation.','Проверьте заявителя до передачи приглашения. Вход владельца требует вашего одобрения.'],
    renewNote:['احفظ مدة الاشتراك أولًا، ثم تحقّق واقبل الطلب.','Save the new term first, then verify and approve.','Önce yeni süreyi kaydedin, ardından onaylayın.','Enregistrez la période avant de vérifier et approuver.','Сохраните новый срок, затем проверьте и одобрите.'],
    extend:['أضف مدة الباقة إلى الرصيد المتبقي','Extend from the later of today or expiry','Kalan süreye paket süresini ekle','Ajouter une période au temps restant','Добавить период к оставшемуся сроку'],
    confirm:['تأكيد','Confirm','Onayla','Confirmer','Подтвердить'],
    cancel:['رجوع','Back','Geri','Retour','Назад']
  };
  const word=(lang,key)=>labels[key][languages.indexOf(lang)]||labels[key][1];
  const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
  const node=(tag,txt,cls,icon)=>{
    const el=document.createElement(tag);
    if(tag==='button')el.type='button';
    if(txt!=null)el.textContent=txt;
    if(cls)el.className=cls;
    if(icon)window.WFAdminEmoji?.mark(el,icon);
    return el;
  };
  function renewal({expiry,plans,select,state,language,localDate}){
    const add=node('button',word(language,'extend'),'sr-extend','plus');
    const days=()=>Number(plans.find(p=>p.id===select.value)?.durationDays);
    function render(){add.hidden=!(Number.isInteger(days())&&days()>0&&days()<=36500);}
    add.onclick=()=>{
      const time=Math.max(Date.now(),Date.parse(state.expiresAt)||0);
      expiry.value=localDate(new Date(time+days()*86400000));
      expiry.dispatchEvent(new Event('input',{bubbles:true}));expiry.focus();
    };
    select.addEventListener('change',render);expiry.parentElement.after(add);render();
  }
  function mount({plansBox,home,request,language,current,inviteCode,showInvite,openSubscription}){
    const t=k=>word(language,k);
    const box=node('div',null,'sr-inbox'),head=node('div',null,'sr-top'),tabs=node('div',null,'sr-tabs');
    const items=node('div',null,'sr-items'),status=node('div',null,'sr-status'),pages=node('div',null,'sr-actions');
    const reload=node('button',t('refresh'),'sr-refresh','refresh'),count=node('bdi');
    const shortcut=node('a',t('title'),'sr-shortcut','plan');
    shortcut.href='#plans';shortcut.hidden=true;shortcut.append(count);home.prepend(shortcut);
    status.setAttribute('role','status');box.dataset.markMotion='card';
    head.append(node('h3',t('title'),null,'plan'),reload);box.append(head,tabs,status,items,pages);plansBox.before(box);
    let state='pending',offset=0,busy=false,alive=true,stamp=0,timer;
    const reviewCodes=new Map(),mounted=new Set();
    const live=()=>alive&&box.isConnected&&current();
    const schedule=()=>{
      clearTimeout(timer);if(!alive)return;
      timer=setTimeout(()=>{if(live()&&!document.hidden&&navigator.onLine!==false&&!items.querySelector('details[open]')&&
        (!home.hidden||!plansBox.parentElement.hidden)&&state==='pending'&&!offset)load(true);else schedule();},60000);
    };
    for(const key of ['pending','approved','rejected']){
      const tab=node('button',t(key));tab.dataset.filter=key;
      tab.onclick=()=>{if(busy||!live())return;state=key;offset=0;load();};tabs.append(tab);
    }
    shortcut.onclick=()=>{if(!busy){state='pending';offset=0;load();}};
    function clearRows(){for(const m of mounted)m.dispose();mounted.clear();items.replaceChildren();pages.replaceChildren();}
    function lock(value){
      busy=value;reload.disabled=value;box.setAttribute('aria-busy',String(value));
      items.inert=pages.inert=value;
      for(const tab of tabs.children){tab.disabled=value;tab.setAttribute('aria-pressed',String(tab.dataset.filter===state));}
    }
    function entry(row){
      const card=node('details',null,'sr-card'),label=node('summary'),info=node('span',null,'sr-info'),content=node('div',null,'sr-detail');
      const app=window.WFPlatformCatalog?.find(a=>a.id===row.app);
      const title=app?.names[languages.indexOf(language)]||row.app;
      if(app?.icon){const icon=node('img');icon.src=app.icon;icon.width=38;icon.height=38;icon.alt='';label.append(icon);}
      info.append(node('bdi',row.companyName),node('small',t(row.kind)+' · '+title));
      label.append(info,node('time',new Date(row.createdAt).toLocaleDateString(language,{day:'numeric',month:'short'})));
      const persona=node('div',null,'sr-person');
      persona.append(node('bdi',[row.name,row.username&&'@'+row.username].filter(Boolean).join(' · ')));
      if(row.contact){const contact=node('bdi',row.contact);contact.dir='ltr';persona.append(contact);}
      persona.append(node('small',new Date(row.createdAt).toLocaleString(language)));
      content.append(persona);card.append(label,content);items.append(card);
      let built=false;
      card.ontoggle=()=>{
        if(!card.open||built||!live())return;
        built=true;window.WFNavigationMotion?.reveal?.(content);
        if(state!=='pending')return;
        const panel=node('div',null,'sr-work'),actions=node('div',null,'sr-actions'),out=node('div',null,'sr-feedback'),review=node('div',null,'sr-review');
        out.setAttribute('role','status');content.append(panel,actions,review,out);
        const action=node('button',t(row.kind==='new'?'create':'verify'),'sr-primary','check');
        const reject=node('button',t('reject'),'sr-reject','stop');
        let selection,form;
        if(row.kind==='new'){
          form=node('form');form.onsubmit=e=>{e.preventDefault();action.click();};
          selection=window.WFCompanyCreatePlan.mount({form,request,language});
          const mode=form.querySelector('select');mode.required=true;
          form.addEventListener('input',()=>review.replaceChildren());
          panel.append(node('p',t('caution')),form);
        }else{
          const url='#company/'+row.workspaceId;
          const link=node('a',t('company'),'sr-link','apps');link.href=url+'/apps/'+row.app;
          const plan=node('a',t('plan'),'sr-link','plan');plan.href=url+'/subscription';
          if(row.kind==='access'){
            const target=node('div');panel.append(target);
            const controls=['showroom','chat','accounting'].includes(row.app)&&window.WFMemberApps?.mount({host:target,workspaceId:row.workspaceId,accountId:row.requesterId,language,request,current:live,canSend:()=>card.open&&!plansBox.parentElement.hidden});
            if(controls)mounted.add(controls);
            panel.append(link,plan);
          }else{
            const editor=node('div');panel.append(node('p',t('renewNote')),editor,plan);
            openSubscription(editor,{id:row.workspaceId,name:row.companyName}).catch(()=>{editor.textContent=t('error');});
          }
        }
        actions.append(action,reject);
        const ask=(decision,button)=>{
          if(!live()||busy||!card.open)return;
          let subscription;
          if(decision==='provision'){
            if(!form.reportValidity())return;
            try{subscription=selection.selection();}catch{out.textContent=t('inactive');return;}
            if(!subscription)return;
          }
          out.textContent='';
          const confirm=node('button',t('confirm'),'sr-primary','check'),cancel=node('button',t('cancel'));
          const pair=node('div',null,'sr-actions');pair.append(cancel,confirm);
          review.replaceChildren(node('strong',button.textContent+' · '+row.companyName),pair);
          cancel.onclick=()=>{review.replaceChildren();button.focus();};
          confirm.focus();const deadline=Date.now()+60000;
          confirm.onclick=async()=>{
            const guard=()=>live()&&card.isConnected&&card.open&&!plansBox.parentElement.hidden&&Date.now()<deadline;
            if(busy||!guard()){cancel.click();return;}
            lock(true);out.textContent=t('loading');
            try{
              if(subscription){
                if(!reviewCodes.has(row.id))reviewCodes.set(row.id,inviteCode());
                const code=reviewCodes.get(row.id);
                const result=await request('subscriptionRequests.provision',{id:row.id,setupToken:code,subscription},guard);
                if(result?.id!==row.id||result.state!=='approved'||!uuid(result.workspaceId)||
                   result.subscription?.planId!==subscription.planId||result.subscription.mode!==subscription.mode)throw Error();
                if(!live())return;
                reviewCodes.delete(row.id);
                await showInvite({code,workspace:result.workspaceId,subscription:result.subscription});
                return;
              }
              const result=await request('subscriptionRequests.review',{decision,id:row.id,...(decision==='approve'?{workspaceId:row.workspaceId}:{})},guard);
              if(result?.id!==row.id||result.state!==(decision==='approve'?'approved':'rejected'))throw Error();
              if(!live())return;
              reviewCodes.delete(row.id);lock(false);
              if(items.children.length===1)offset=Math.max(0,offset-30);
              await load(false,true);
            }catch(err){
              if(live())out.textContent=t(err.code==='SUBSCRIPTION_NOT_ACTIVE'?'inactive':err.code==='REQUEST_ALREADY_REVIEWED'?'processed':'error');
            }finally{review.replaceChildren();if(live())lock(false);}
          };
        };
        action.onclick=()=>ask(row.kind==='new'?'provision':'approve',action);
        reject.onclick=()=>ask('reject',reject);
      };
    }
    async function load(quiet=false,changed=false){
      if(!live()||busy)return;
      const ticket=++stamp;
      if(!quiet){lock(true);clearRows();status.textContent=t('loading');}
      try{
        const result=await request('subscriptionRequests.list',{state,offset});
        if(!live()||ticket!==stamp||quiet&&items.querySelector('details[open]'))return;
        if(!Number.isSafeInteger(result.total)||result.total<0||!Array.isArray(result.requests)||result.requests.length>30||
          result.requests.some(r=>!uuid(r?.id)||!['new','access','renew'].includes(r.kind)||r.state!==state||
          !Number.isFinite(Date.parse(r.createdAt))||!/^[a-z][a-z0-9-]{0,39}$/.test(r.app)||
          r.kind!=='new'&&(!uuid(r.workspaceId)||!uuid(r.requesterId))))throw Error();
        if(state==='pending'){count.textContent=result.total.toLocaleString(language);shortcut.hidden=result.total===0;}
        clearRows();for(const row of result.requests)entry(row);
        status.textContent=[changed?t('submitted'):'',result.total?t(state)+' · '+result.total.toLocaleString(language):t('empty')].filter(Boolean).join(' · ');
        for(const delta of [-30,30]){
          if(offset+delta<0||offset+delta>=result.total)continue;
          const btn=node('button',t(delta>0?'next':'prev'));
          btn.onclick=()=>{if(!busy){offset+=delta;load();}};pages.append(btn);
        }
      }catch{if(live()&&ticket===stamp){status.textContent=t('error');shortcut.hidden=true;}}
      finally{if(alive&&ticket===stamp&&!quiet)lock(false);schedule();}
    }
    reload.onclick=()=>load();load();
    return {dispose(){alive=false;stamp++;clearTimeout(timer);reviewCodes.clear();clearRows();box.remove();shortcut.remove();}};
  }
  window.WFSubscriptionRequests=Object.freeze({mount,renewal});
})();
