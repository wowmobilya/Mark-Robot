/* Company controls are only mounted inside a live owner's Management dialog. */
(function(root){
  'use strict';
  if(!root.WFAndroidEdition?.management)return;
  const labels={
    title:['حالات الشركة','Company status','Şirket durumları','Statuts de l’entreprise','Статусы компании'],
    enabled:['إظهار الحالات في واو شات','Enable status in WOW Chat','WOW Chat durumlarını aç','Activer les statuts dans WOW Chat','Включить статусы в WOW Chat'],
    hours:['مدة الحالات الجديدة بالساعات','Hours for new statuses','Yeni durum süresi (saat)','Durée des nouveaux statuts en heures','Срок новых статусов в часах'],
    group:['صلاحيات الموظفين','Staff permissions','Çalışan izinleri','Accès du personnel','Права сотрудников'],
    search:['ابحث بالاسم','Search by name','Ada göre ara','Rechercher un nom','Найти по имени'],
    both:['مشاهدة ونشر','View and post','Görüntüle ve paylaş','Voir et publier','Просмотр и публикация'],
    read:['مشاهدة فقط','View only','Yalnız görüntüle','Voir seulement','Только просмотр'],
    none:['حظر الحالات','Block status access','Durumları engelle','Bloquer les statuts','Запретить доступ'],
    save:['حفظ المدة والتفعيل','Save duration and access','Süre ve erişimi kaydet','Enregistrer la durée et l’accès','Сохранить срок и доступ'],
    staff:['يُحفظ تغيير صلاحية كل موظف فورًا. لا يؤثر على دردشاته.','Each change saves immediately and keeps chat access unchanged.','Değişiklikler hemen kaydedilir. Sohbet izni değişmez.','Chaque modification est enregistrée aussitôt. Les droits de discussion restent inchangés.','Изменения сохраняются сразу. Доступ к чатам не меняется.'],
    retry:['إعادة المحاولة','Retry','Tekrar dene','Réessayer','Повторить'],
    wait:['لحظة…','Working…','Bekleyin…','Un instant…','Подождите…'],
    saved:['تم الحفظ ✓','Saved ✓','Kaydedildi ✓','Enregistré ✓','Сохранено ✓'],
    failed:['تعذّر تأكيد الحفظ. أعد تحميل الإعدادات.','Could not confirm. Reload settings.','Doğrulanamadı. Ayarları yenileyin.','Confirmation impossible. Rechargez les réglages.','Не удалось подтвердить. Обновите настройки.'],
    missing:['لا يوجد موظفون مطابقون','No matching staff','Eşleşen çalışan yok','Aucun membre trouvé','Сотрудники не найдены']
  };
  function create({language,current,signal,request}){
    const i=Math.max(0,['ar','en','tr','fr','ru'].indexOf(language));
    function el(tag,cls='',text=''){const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;}
    const t=k=>labels[k][i],box=el('details','wow-status-control'),head=el('summary'),panel=el('div','wsc-panel');
    const art=el('span','wsc-art','◷');art.setAttribute('aria-hidden','true');head.append(art,el('strong','',t('title')));
    box.append(head,panel);
    const msg=el('p','wsc-msg');msg.setAttribute('role','status');
    const retry=el('button','wf-sub-button',t('retry'));retry.type='button';retry.onclick=load;
    let busy=false,loaded=false;
    const active=()=>!signal.aborted&&current()&&box.isConnected;
    function error(){
      loaded=false;msg.textContent=t('failed');panel.replaceChildren(msg,retry);
    }
    async function load(){
      if(loaded||busy||!active())return;
      busy=true;msg.textContent=t('wait');panel.replaceChildren(msg);
      try{
        const p=await request('settings',{});
        if(!active())return;
        if(!Number.isInteger(p.hours)||!Array.isArray(p.members))throw Error('INVALID_RESPONSE');
        render(p);loaded=true;
      }catch{if(active())error();}finally{busy=false;}
    }
    function render(p){
      const form=el('form','wsc-main'),flag=el('input'),enabled=el('label','wsc-on'),duration=el('label','',t('hours'));
      flag.type='checkbox';flag.checked=p.enabled;flag.setAttribute('role','switch');
      enabled.append(flag,el('strong','',t('enabled')));
      const hours=el('input');hours.type='number';hours.inputMode='numeric';hours.required=true;
      hours.min='1';hours.max='168';hours.step='1';hours.value=String(p.hours);
      duration.append(hours);
      const presets=el('div','wsc-presets');
      for(const n of [1,6,12,24,48,72]){
        const choice=el('button','',String(n));choice.type='button';
        choice.onclick=()=>{hours.value=String(n);refresh();};presets.append(choice);
      }
      const submit=el('button','wf-sub-button',t('save'));submit.type='submit';
      function refresh(){
        for(const option of presets.children)option.setAttribute('aria-pressed',String(hours.value===option.textContent));
        submit.disabled=busy||!hours.validity.valid||(hours.valueAsNumber===p.hours&&flag.checked===p.enabled);
      }
      hours.oninput=flag.onchange=refresh;
      form.append(enabled,duration,presets,submit);
      const title=el('strong','',t('group')),hint=el('small','',t('staff')),search=el('input'),list=el('div','wsc-people');
      search.type='search';search.placeholder=t('search');search.setAttribute('aria-label',t('search'));search.hidden=p.members.length<6;
      const none=el('p','',t('missing'));none.hidden=!!p.members.length;
      const rows=[];
      async function save(action,data,done){
        if(!active()||busy)return;
        busy=true;msg.textContent=t('wait');
        const controls=panel.querySelectorAll('button,input,select');
        controls.forEach(e=>e.disabled=true);
        try{
          const result=await request(action,data);
          if(!active())return;
          done(result);msg.textContent=t('saved');
        }catch{if(active())error();}
        finally{busy=false;controls.forEach(e=>e.disabled=false);refresh();}
      }
      form.onsubmit=e=>{
        e.preventDefault();if(!form.reportValidity())return;
        const data={enabled:flag.checked,hours:hours.valueAsNumber,staffPost:p.staffPost!==false};
        save('configure',data,result=>{
          if(result.hours!==data.hours||result.enabled!==data.enabled)throw Error('INVALID_RESPONSE');
          p={...p,...data};
        });
      };
      for(const member of p.members){
        const row=el('label','wsc-person'),name=el('bdi','',member.name),mode=el('select');
        const access=member.canView?(member.canPost?'both':'read'):'none';
        for(const k of ['both','read','none']){
          if(k==='both'&&member.canEdit===false)continue;
          mode.add(new Option(t(k),k,false,access===k));
        }
        mode.onchange=()=>{
          const next={id:member.id,canView:mode.value!=='none',canPost:mode.value==='both'};
          save('restrict',next,r=>{
            if(r.id!==member.id||r.canView!==next.canView||r.canPost!==next.canPost)throw Error('INVALID_RESPONSE');
          });
        };
        row.append(name,mode);rows.push(row);list.append(row);
      }
      search.oninput=()=>{
        const term=search.value.trim().toLocaleLowerCase(language);
        for(const row of rows)row.hidden=!row.firstChild.textContent.toLocaleLowerCase(language).includes(term);
        none.hidden=rows.some(row=>!row.hidden);
      };
      msg.textContent='';panel.replaceChildren(form,msg,title,hint,search,list,none);
      busy=false;refresh();
      root.WFNavigationMotion?.reveal(panel);
    }
    box.ontoggle=()=>{if(box.open)load();};return box;
  }
  root.WOWStatusSettings=Object.freeze({create});
})(window);
