/* Company controls are only mounted inside a live owner's Management dialog. */
(function(root){
  'use strict';
  if(!root.WFAndroidEdition?.management)return;
  const labels={
    confirmOn:['تشغيل مكافآت الفريق؟','Enable team rewards?','Ekip ödülleri açılsın mı?','Activer les primes de l’équipe ?','Включить награды команды?'],
    confirmOff:['إيقاف مكافآت الفريق؟ تبقى النقاط محفوظة.','Turn off team rewards? Points will be kept.','Ekip ödülleri kapatılsın mı? Puanlar korunur.','Désactiver les primes de l’équipe ? Les points seront conservés.','Отключить награды команды? Баллы сохранятся.'],
    title:['الحالات والمكافآت','Statuses and rewards','Durumlar ve ödüller','Statuts et récompenses','Статусы и награды'],
    status:['حالات واو شات','WOW Chat statuses','WOW Chat durumları','Statuts WOW Chat','Статусы WOW Chat'],
    rewards:['مكافآت الفريق','Team rewards','Ekip ödülleri','Récompenses de l’équipe','Награды команды'],
    details:['مدة الحالات وصلاحيات الموظفين','Status duration and staff permissions','Durum süresi ve çalışan izinleri','Durée des statuts et accès du personnel','Срок статусов и права сотрудников'],
    on:['مفعّلة','On','Açık','En service','Включены'],
    off:['متوقفة','Off','Kapalı','À l’arrêt','Выключены'],
    unknown:['غير متاح','Unavailable','Kullanılamıyor','Indisponible','Недоступно'],
    saving:['جارٍ الحفظ…','Saving…','Kaydediliyor…','Enregistrement…','Сохранение…'],
    offline:['أعد الاتصال لتحديث الإعدادات.','Reconnect to refresh settings.','Yenilemek için tekrar bağlanın.','Reconnectez-vous pour actualiser.','Подключитесь к сети для обновления.'],
    denied:['لا تملك صلاحية تعديل هذا الإعداد.','You don’t have permission to change this setting.','Bu ayarı değiştirme izniniz yok.','Vous ne pouvez pas modifier ce réglage.','Нет прав на изменение этой настройки.'],
    loadFailed:['تعذّر تحميل الإعدادات.','Could not load settings.','Ayarlar yüklenemedi.','Impossible de charger les réglages.','Не удалось загрузить настройки.'],
    limited:['نشر الحالات متوقف حاليًا لجميع الموظفين.','Status posting is currently off for all staff.','Tüm çalışanlar için durum paylaşımı kapalı.','La publication de statuts est désactivée pour le personnel.','Публикация статусов отключена для всех сотрудников.'],
    hours:['مدة الحالات الجديدة بالساعات','Hours for new statuses','Yeni durum süresi (saat)','Durée des nouveaux statuts en heures','Срок новых статусов в часах'],
    group:['صلاحيات الموظفين','Staff permissions','Çalışan izinleri','Accès du personnel','Права сотрудников'],
    search:['ابحث بالاسم','Search by name','Ada göre ara','Rechercher un nom','Найти по имени'],
    both:['مشاهدة ونشر','View and post','Görüntüle ve paylaş','Voir et publier','Просмотр и публикация'],
    read:['مشاهدة فقط','View only','Yalnız görüntüle','Voir seulement','Только просмотр'],
    none:['حظر الحالات','Block status access','Durumları engelle','Bloquer les statuts','Запретить доступ'],
    save:['حفظ المدة','Save duration','Süreyi kaydet','Enregistrer la durée','Сохранить срок'],
    staff:['يُحفظ تغيير صلاحية كل موظف فورًا. لا يؤثر على دردشاته.','Each change saves immediately and keeps chat access unchanged.','Değişiklikler hemen kaydedilir. Sohbet izni değişmez.','Chaque modification est enregistrée aussitôt. Les droits de discussion restent inchangés.','Изменения сохраняются сразу. Доступ к чатам не меняется.'],
    retry:['تحديث الإعدادات','Reload settings','Ayarları yenile','Actualiser les réglages','Обновить настройки'],
    wait:['لحظة…','Working…','Bekleyin…','Un instant…','Подождите…'],
    saved:['تم الحفظ ✓','Saved ✓','Kaydedildi ✓','Enregistré ✓','Сохранено ✓'],
    failed:['تعذّر تأكيد الحفظ. أعد تحميل الإعدادات.','Could not confirm. Reload settings.','Doğrulanamadı. Ayarları yenileyin.','Confirmation impossible. Rechargez les réglages.','Не удалось подтвердить. Обновите настройки.'],
    missing:['لا يوجد موظفون مطابقون','No matching staff','Eşleşen çalışan yok','Aucun membre trouvé','Сотрудники не найдены']
  };
  function create({language,current,signal,request,requestRewards}){
    const i=Math.max(0,['ar','en','tr','fr','ru'].indexOf(language));
    const t=k=>labels[k][i];
    function el(tag,cls='',text=''){const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;}
    const box=el('section','wow-status-control'),quick=el('div','wsc-quick');
    const details=el('details'),head=el('summary','',t('details')),panel=el('div','wsc-panel');
    const active=()=>!signal.aborted&&box.isConnected&&current()&&root.navigator.onLine!==false;
    box.setAttribute('aria-label',t('title'));box.dataset.markMotion='card';
    box.append(quick,details);details.append(head,panel);
    details.ontoggle=()=>{
      if(!details.open)return;
      renderMembers();root.WFNavigationMotion?.reveal(panel);
    };

    // Keep the two server operations independent. Retry only reads the current state.
    function feature(key,send,read,toggle){
      const card=el('div','wsc-feature'),button=el('button','wsc-switch'),track=el('span','wsc-track');
      const art=el('span','wsc-art'),caption=el('span','wsc-caption'),state=el('small');
      const message=el('p','wsc-msg'),retry=el('button','wf-sub-button wsc-retry',t('retry'));
      card.dataset.feature=key;
      art.setAttribute('aria-hidden','true');
      art.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+
        (key==='status'?'M12 3a9 9 0 1 1-9 9M4 8l.6-1M7 4.5 8 4M12 8v4l3 2':
          'M4 11v10h16V11M3 7h18v4H3zM12 7v14m0-14C9-1 3 3 6 6q1 1 6 1c3-8 9-4 6-1q-1 1-6 1')+'"/></svg>';
      button.type=retry.type='button';button.disabled=retry.hidden=true;
      button.setAttribute('aria-label',t(key));
      message.setAttribute('role','status');message.setAttribute('aria-atomic','true');
      caption.append(el('strong','',t(key)),state);button.append(art,caption,track);
      card.append(button,message,retry);quick.append(card);
      let value,busy=false,version=0;
      function paint(text,failed=false,editor=false){
        const ready=typeof value==='boolean';
        button.disabled=busy||!ready||failed;
        button.setAttribute('aria-busy',String(busy));
        if(ready){
          button.setAttribute('role','switch');button.setAttribute('aria-checked',String(value));
        }else{
          button.removeAttribute('role');button.removeAttribute('aria-checked');
        }
        state.textContent=busy?text:ready?t(value?'on':'off')+(!editor&&text?' ✓':''):t('unknown');
        retry.hidden=!failed;
        message.textContent=failed?text:'';
        if(key==='status'){
          editorMessage.textContent=editor?text:'';
          lockPanel(button.disabled);
        }
      }
      function unavailable(reason){
        version++;busy=false;value=undefined;paint(t(reason),true);
        if(key==='status'&&reason==='denied'){
          panel.hidden=true;pendingMembers=null;clearMembers();search.value='';
        }
      }
      async function run(operation,source='read'){
        if(busy||!active())return;
        const id=++version,focus=document.activeElement,editor=source==='editor',save=source!=='read';
        busy=true;paint(t(save?'saving':'wait'),false,editor);
        try{
          const result=await operation(async(action,data)=>{
            // A response from before a disconnect must not update the editor or start a write.
            if(id!==version||!active())throw Error('CANCELLED');
            const reply=await send(action,data);
            if(id!==version||!active()||reply?.ok===false)throw Error('INVALID_RESPONSE');
            return reply;
          });
          if(id!==version||signal.aborted)return;
          if(!active()||typeof result!=='boolean')throw Error('INVALID_RESPONSE');
          value=result;busy=false;paint(save?t('saved'):'',false,editor);
        }catch(error){
          if(id!==version||signal.aborted)return;
          const denied=[401,403].includes(error?.status)||error?.code==='ACCESS_DENIED';
          unavailable(denied?'denied':save?'failed':'loadFailed');
        }
        if(document.activeElement===document.body&&(card.contains(focus)||editor&&panel.contains(focus))){
          if(!retry.hidden)retry.focus();
          else if(editor)(focus.disabled?editorMessage:focus).focus({preventScroll:true});
          else button.focus({preventScroll:true});
        }
      }
      const load=()=>run(read);
      retry.onclick=load;
      button.onclick=async()=>{
        if(button.disabled||!active())return;
        const id=version,next=!value;
        if(key==='rewards'&&!await root.WFDialog?.confirm(t(next?'confirmOn':'confirmOff')))return;
        if(id===version&&!button.disabled&&active())run(call=>toggle(call,next),'switch');
      };
      return {run,load,unavailable};
    }

    const form=el('form','wsc-main'),duration=el('label','',t('hours')),hours=el('input');
    const presets=el('div','wsc-presets'),submit=el('button','wf-sub-button',t('save'));
    const title=el('strong','',t('group')),hint=el('small','',t('staff')),search=el('input'),list=el('div','wsc-people');
    const none=el('p','',t('missing')),limited=el('small','',t('limited'));
    const editorMessage=el('p','wsc-msg');
    editorMessage.setAttribute('role','status');editorMessage.tabIndex=-1;
    let settings,pendingMembers,locked=true;
    hours.type='number';hours.inputMode='numeric';hours.required=true;
    hours.min='1';hours.max='168';hours.step='1';duration.append(hours);
    for(const n of [1,6,12,24,48,72]){
      const choice=el('button','',String(n));choice.type='button';
      choice.onclick=()=>{hours.value=String(n);refresh();};presets.append(choice);
    }
    submit.type='submit';hours.oninput=refresh;
    search.type='search';search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
    // Page only the editors, never the search. Keep confirmed permissions
    // with the current response, without retaining detached select elements.
    const page=el('select','wsc-member-page'),size=96;
    page.setAttribute('aria-label',t('group'));
    let members=[],matches=[],rendered=[];
    function clearMembers(){
      members=[];matches=[];rendered=[];
      page.remove();page.replaceChildren();list.replaceChildren();
    }
    function displayPage(){
      const start=Number(page.value)||0,next=matches.slice(start,start+size);
      if(next.length===rendered.length&&next.every((item,i)=>item===rendered[i]))return;
      rendered=next;
      list.replaceChildren(...next.map(memberRow));list.scrollTop=0;
    }
    function filterMembers(){
      const term=search.value.trim().toLocaleLowerCase(language);
      const oldCount=matches.length;
      matches=term?members.filter(item=>item.name.includes(term)):members;
      none.hidden=matches.length!==0;
      if(oldCount!==matches.length)page.replaceChildren();
      if(matches.length<=size)page.remove();
      else if(!page.length){
        const num=new Intl.NumberFormat(language,{numberingSystem:'latn'}).format;
        for(let i=0;i<matches.length;i+=size){
          const range=num(i+1)+' – '+num(Math.min(i+size,matches.length))+' / '+num(matches.length);
          page.add(new Option(range,String(i)));
        }
        page.disabled=locked;
        list.before(page);
      }
      if(page.length)page.selectedIndex=0;
      displayPage();
    }
    page.onchange=displayPage;
    search.oninput=event=>{if(!event?.isComposing)filterMembers();};
    search.oncompositionend=filterMembers;
    form.append(duration,presets,submit);panel.append(form,editorMessage,title,hint,limited,search,list,none);
    panel.hidden=true;

    function refresh(){
      for(const option of presets.children)option.setAttribute('aria-pressed',String(hours.value===option.textContent));
      submit.disabled=locked||!hours.validity.valid||hours.valueAsNumber===settings?.hours;
    }
    function lockPanel(disabled){
      locked=disabled;
      for(const control of panel.querySelectorAll('button,input,select'))control.disabled=disabled;
      refresh();
    }
    function applySettings(p){
      // A feature switch must never submit an uncommitted duration draft.
      if(!settings||hours.valueAsNumber===settings.hours)hours.value=String(p.hours);
      settings={enabled:p.enabled,hours:p.hours};limited.hidden=p.staffPost;panel.hidden=false;
    }
    async function readSettings(call){
      const p=await call('settings',{});
      if(!Number.isInteger(p.hours)||p.hours<1||p.hours>168||typeof p.enabled!=='boolean'||
        typeof p.staffPost!=='boolean'||!Array.isArray(p.members))throw Error('INVALID_RESPONSE');
      return p;
    }
    async function loadSettings(call){
      const p=await readSettings(call);
      applySettings(p);pendingMembers=p.members;
      if(details.open)renderMembers();else clearMembers();
      return p.enabled;
    }
    function renderMembers(){
      if(!details.open||!pendingMembers)return;
      search.hidden=pendingMembers.length<6;
      if(search.hidden)search.value='';
      members=pendingMembers.map(member=>({member,
        name:String(member.name??'').toLocaleLowerCase(language),
        access:member.canView?(member.canPost&&member.canEdit!==false?'both':'read'):'none'}));
      pendingMembers=null;
      filterMembers();
    }
    function memberRow(item){
      const {member}=item;
      const row=el('label','wsc-person'),name=el('bdi','',member.name),mode=el('select');
      mode.disabled=locked;
      for(const k of ['both','read','none']){
        if(k==='both'&&member.canEdit===false)continue;
        mode.add(new Option(t(k),k,false,item.access===k));
      }
      mode.onchange=()=>{
        const selected=mode.value;
        mode.value=item.access;
        if(locked||!list.contains(mode)||selected===item.access)return;
        status.run(async call=>{
          const next={id:member.id,canView:selected!=='none',canPost:selected==='both'};
          const r=await call('restrict',next);
          if(r.id!==member.id||r.canView!==next.canView||r.canPost!==next.canPost)throw Error('INVALID_RESPONSE');
          mode.value=item.access=selected;
          return settings.enabled;
        },'editor');
      };
      row.append(name,mode);return row;
    }
    async function configure(call,patch){
      // The server requires a full configuration. Read the other fields immediately before writing.
      const {enabled,hours,staffPost}=await readSettings(call);
      const data={enabled,hours,staffPost,...patch},r=await call('configure',data);
      if(r.hours!==data.hours||r.enabled!==data.enabled||r.staffPost!==data.staffPost)throw Error('INVALID_RESPONSE');
      applySettings(data);return r.enabled;
    }
    form.onsubmit=e=>{
      e.preventDefault();
      if(!submit.disabled&&form.reportValidity())status.run(call=>configure(call,{hours:hours.valueAsNumber}),'editor');
    };
    const status=feature('status',request,loadSettings,(call,enabled)=>configure(call,{enabled}));
    async function readRewards(call){
      const result=await call('notice',{});
      if(result?.canManage===false)throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
      if(result?.canManage!==true||typeof result.enabled!=='boolean')throw Error('INVALID_RESPONSE');
      return result.enabled;
    }
    const rewards=feature('rewards',requestRewards,readRewards,async(call,enabled)=>{
      const receipt=await call('enable',{enabled,confirmed:true,requestId:root.crypto.randomUUID()});
      if(receipt?.ok!==true||await readRewards(call)!==enabled)throw Error('INVALID_RESPONSE');
      if(active())document.dispatchEvent(new Event('wf-worker-rewards-changed'));
      return enabled;
    });
    document.addEventListener('wf-worker-rewards-changed',rewards.load,{signal});
    function load(){
      if(!active())return;
      status.load();rewards.load();
    }
    root.addEventListener('offline',()=>{status.unavailable('offline');rewards.unavailable('offline');},{signal});
    root.addEventListener('online',async()=>{await root.WFAccountAccess?.whenRevalidated?.();load();},{signal});
    queueMicrotask(load);
    return box;
  }
  root.WOWStatusSettings=Object.freeze({create});
})(window);
