/* WOW Management. A local simulation never posts a worker event. */
(function(root){
  'use strict';
  if(!root.WFAndroidEdition?.management||root.WOWRewardRules)return;
  const words={
    title:['واو روبوت • قواعد النقاط','WOW Robot • Point rules','WOW Robot • Puan kuralları','WOW Robot • Règles de points','WOW Робот • Правила баллов'],
    entry:['اضبط القواعد وجرّبها قبل التطبيق','Set up and preview rules','Kuralları ayarlayın ve deneyin','Configurer et tester les règles','Настройка и проверка правил'],
    info:['أطبّق النقاط فقط بعد تأكيدك لكل حالة موثّقة. لا تتغيّر الرواتب أو السجلات السابقة.','Points only change when you confirm a verified case. Payroll and previous records stay unchanged.','Puanlar yalnızca doğruladığınız olaylarda değişir. Maaşlar ve önceki kayıtlar değişmez.','Seul un cas vérifié et confirmé affecte les points. La paie et les anciens dossiers restent inchangés.','Баллы меняются после подтверждения каждого случая. Зарплаты и прежние записи не меняются.'],
    rules:['القواعد','Rules','Kurallar','Règles','Правила'],
    event:['توثيق حالة','Verify a case','Olay doğrula','Valider un cas','Проверка случая'],
    enabled:['تفعيل قواعد النقاط','Enable point rules','Puan kurallarını etkinleştir','Activer les règles','Включить правила'],
    on:['مفعّلة','Enabled','Açık','Activées','Включены'],
    off:['متوقفة','Off','Kapalı','Désactivées','Выключены'],
    needsRewards:['فعّل مكافآت الموظفين من صفحة الفريق أولًا.','Enable employee rewards on the Team page first.','Önce Ekip sayfasında ödülleri etkinleştirin.','Activez d’abord les récompenses sur la page Équipe.','Сначала включите награды на странице команды.'],
    needsRules:['فعّل القواعد واحفظها قبل توثيق حالة.','Enable and save rules before verifying a case.','Önce kuralları etkinleştirip kaydedin.','Activez et enregistrez d’abord les règles.','Сначала включите и сохраните правила.'],
    late:['التأخير','Late arrival','Geç kalma','Retard','Опоздание'],
    unexcusedAbsence:['الغياب بلا عذر','Unexcused absence','Mazeretsiz devamsızlık','Absence injustifiée','Прогул'],
    verifiedError:['خطأ موثّق','Verified error','Doğrulanmış hata','Erreur vérifiée','Подтверждённая ошибка'],
    quality:['مكافأة الجودة','Quality reward','Kalite ödülü','Prime qualité','Награда за качество'],
    threshold:['دقائق التأخير أو أكثر','Minutes late or more','Dakika ve üzeri','Minutes de retard ou plus','Минут и более'],
    minutes:['دقائق التأخير','Minutes late','Gecikme (dk.)','Minutes de retard','Минут опоздания'],
    minus:['نقاط الخصم','Points deducted','Düşülen puan','Points retirés','Списать баллы'],
    plus:['نقاط المكافأة','Points awarded','Eklenen puan','Points accordés','Начислить баллы'],
    ranges:['من 0 إلى 1000 نقطة. الصفر يوقف الحالة.','0–1,000 points. Zero turns off that rule.','0–1000 puan. Sıfır bu kuralı kapatır.','De 0 à 1 000 points. Zéro désactive la règle.','От 0 до 1000 баллов. Ноль отключает правило.'],
    exemptions:['الموظفون المستثنون','Exempt employees','Muaf çalışanlar','Employés exemptés','Исключения'],
    empty:['لا يوجد موظفون مؤهلون.','No eligible employees.','Uygun çalışan yok.','Aucun employé éligible.','Нет подходящих сотрудников.'],
    noResults:['لم يُعثر على اسم مطابق.','No matching names.','Eşleşen ad yok.','Aucun nom correspondant.','Совпадений нет.'],
    inactive:['إزالة الاستثناءات لحسابات لم تعُد مؤهلة','Remove exemptions for ineligible accounts','Uygun olmayan hesapların muafiyetini kaldır','Retirer les exemptions des comptes non éligibles','Удалить исключения для недоступных аккаунтов'],
    effective:['تسري القواعد الجديدة من يوم حفظها بتوقيت إسطنبول.','New rules apply from the day you save them, Istanbul time.','Kurallar kaydedildiği gün İstanbul saatine göre başlar.','Les règles prennent effet le jour de leur enregistrement, heure d’Istanbul.','Правила действуют со дня сохранения по Стамбулу.'],
    find:['بحث بالاسم','Find by name','İsme göre ara','Recherche par nom','Поиск по имени'],
    demo:['جرّب القاعدة','Try a rule','Kuralı dene','Tester la règle','Проверить правило'],
    simulation:['معاينة فقط، دون حفظ أو تغيير الرصيد.','Preview only. No changes are saved.','Önizleme. Değişiklik kaydedilmez.','Simulation sans enregistrement.','Пример без сохранения.'],
    points:['تغيّر النقاط','Point change','Puan değişimi','Variation de points','Изменение баллов'],
    kind:['نوع الحالة','Case type','Olay türü','Type de cas','Тип случая'],
    choose:['اختر موظفًا','Choose an employee','Çalışan seçin','Choisir un employé','Выберите сотрудника'],
    person:['الموظف','Employee','Çalışan','Employé','Сотрудник'],
    day:['التاريخ بتوقيت إسطنبول','Date in Istanbul','İstanbul tarihi','Date à Istanbul','Дата по Стамбулу'],
    note:['سبب موثّق','Verified reason','Doğrulanmış gerekçe','Motif vérifié','Подтверждённая причина'],
    excusedLabel:['استثناء هذه الحالة بعذر','Excuse this case','Bu olayı mazeretli say','Excuser ce cas','Уважительная причина'],
    once:['مرة واحدة لكل موظف ونوع وتاريخ، حتى عند اعتماد عذر.','One case per employee, type and day, including excused cases.','Mazeretler dâhil her çalışan, olay türü ve gün için tek kayıt.','Un cas par employé, type et jour, même avec justificatif.','Один случай каждого типа на сотрудника в день, включая уважительные причины.'],
    reviewEvent:['مراجعة الحالة','Review case','Olayı incele','Vérifier le cas','Проверить случай'],
    reviewRules:['مراجعة القواعد','Review rules','Kuralları incele','Vérifier les règles','Проверить правила'],
    save:['حفظ القواعد','Save rules','Kuralları kaydet','Enregistrer les règles','Сохранить правила'],
    confirm:['تأكيد الحالة وتطبيق النقاط','Confirm and apply points','Onayla ve puanları uygula','Confirmer et appliquer les points','Подтвердить и применить'],
    confirmExcuse:['تأكيد العذر دون تغيير النقاط','Confirm excuse without changing points','Puan değiştirmeden mazereti onayla','Valider le motif sans modifier les points','Подтвердить без изменения баллов'],
    cancel:['رجوع للتعديل','Back to editing','Düzenlemeye dön','Revenir aux modifications','Вернуться к правке'],
    discard:['تجاهل التغييرات؟','Discard changes?','Değişiklikler silinsin mi?','Abandonner les modifications ?','Отменить изменения?'],
    leave:['تجاهل ومغادرة','Discard and leave','Sil ve çık','Quitter sans enregistrer','Выйти без сохранения'],
    wait:['لحظة…','Working…','Bekleyin…','Un instant…','Подождите…'],
    reload:['تحديث القواعد','Reload rules','Kuralları yenile','Actualiser les règles','Обновить правила'],
    unavailable:['تعذّر تحميل القواعد. تحقّق من الاتصال وحاول مجددًا.','Could not load rules. Check the connection and retry.','Kurallar alınamadı. Bağlantıyı kontrol edip tekrar deneyin.','Chargement impossible. Vérifiez la connexion et réessayez.','Не удалось загрузить правила. Проверьте сеть и повторите.'],
    uncertain:['تعذّر التحقق من النتيجة. حدّث القواعد وتحقّق من سجل النقاط قبل إعادة المحاولة.','Result uncertain. Reload rules and check the points history before retrying.','Sonuç doğrulanamadı. Tekrar denemeden önce kuralları yenileyip puan geçmişini kontrol edin.','Résultat incertain. Actualisez les règles et vérifiez l’historique avant de réessayer.','Результат неизвестен. Обновите правила и проверьте историю баллов перед повтором.'],
    conflict:['تغيّرت القواعد. حدّثها قبل المتابعة.','Rules changed. Reload before continuing.','Kurallar değişti. Devam etmeden önce yenileyin.','Les règles ont changé. Actualisez-les avant de continuer.','Правила изменились. Обновите их.'],
    denied:['هذا الإجراء متاح للمالك فقط.','Only the owner can do this.','Yalnızca şirket sahibi yetkilidir.','Action réservée au propriétaire.','Доступно только владельцу.'],
    invalid:['راجع القيم والتاريخ والسبب.','Check the values, date and reason.','Değerleri, tarihi ve nedeni kontrol edin.','Vérifiez les valeurs, la date et le motif.','Проверьте значения, дату и причину.'],
    saved:['حُفظت القواعد.','Rules saved.','Kurallar kaydedildi.','Règles enregistrées.','Правила сохранены.'],
    applied:['طُبّقت النقاط.','Points applied.','Puanlar uygulandı.','Points appliqués.','Баллы изменены.'],
    excused:['حالة بعذر دون تغيير النقاط.','Excused case. Points unchanged.','Mazeretli olay. Puanlar değişmedi.','Cas justifié. Points inchangés.','Уважительная причина. Баллы не изменились.'],
    exempt:['الموظف مستثنى.','Employee is exempt.','Çalışan muaf.','Employé exempté.','Сотрудник исключён.'],
    belowThreshold:['التأخير أقل من الحد المحدد.','Below the late threshold.','Gecikme sınırın altında.','Retard inférieur au seuil.','Опоздание ниже порога.'],
    disabled:['القاعدة متوقفة.','Rule is off.','Kural kapalı.','Règle désactivée.','Правило отключено.'],
    insufficient:['لا يوجد رصيد متاح يكفي للخصم.','Not enough available points.','Kullanılabilir puan yetersiz.','Pas assez de points disponibles.','Недостаточно доступных баллов.'],
    duplicate:['سبق توثيق الحالة لهذا اليوم.','This case was already recorded for that day.','Olay o gün için zaten kaydedildi.','Cas déjà enregistré pour cette date.','Случай уже записан на эту дату.']
  };
  const translate=language=>{
    const index=Math.max(0,['ar','en','tr','fr','ru'].indexOf(language));
    return key=>words[key][index];
  };
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  };
  function robot(){
    const img=node('img','wpr-face');
    img.alt='';img.width=48;img.height=48;img.src=root.WFAndroidEdition.icon||'/management/icon-192.png';
    return img;
  }
  function entry(language,open){
    const t=translate(language),button=node('button','wpr-entry'),copy=node('span');
    button.type='button';button.dataset.command='pointRules';
    copy.append(node('strong','',t('title')),node('small','',t('entry')));
    const arrow=node('span','wpr-next');arrow.setAttribute('aria-hidden','true');
    button.append(robot(),copy,arrow);button.onclick=open;
    return button;
  }

  const kinds={late:'latePoints',unexcusedAbsence:'absencePoints',verifiedError:'errorPoints',quality:'qualityPoints'};
  const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
  const day=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
    Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
  const signed=n=>n>0?'+'+n:String(n);
  function validConfig(data){
    return typeof data.enabled==='boolean'&&integer(data.lateMinutes,1,1440)&&
      Object.values(kinds).every(key=>integer(data[key],0,1000))&&
      Array.isArray(data.exemptAccountIds)&&data.exemptAccountIds.every(id=>typeof id==='string'&&!!id);
  }
  function validRules(data){
    return !!data&&validConfig(data)&&integer(data.version,0,Number.MAX_SAFE_INTEGER)&&
      typeof data.rewardsEnabled==='boolean'&&day(data.today)&&
      (data.effectiveFrom===null?!data.enabled:day(data.effectiveFrom))&&Array.isArray(data.accounts)&&
      data.accounts.every(a=>a&&typeof a.accountId==='string'&&a.accountId&&typeof a.name==='string')&&
      new Set(data.accounts.map(a=>a.accountId)).size===data.accounts.length;
  }
  // The server checks permissions, exemptions, duplicates and available balance again.
  function estimate(config,kind,minutes,id,excused){
    if(!validConfig(config)||!Object.hasOwn(kinds,kind)||kind==='late'&&!integer(minutes,1,1440))return {reason:'invalid',delta:0};
    const amount=config[kinds[kind]];
    if(!amount)return {reason:'disabled',delta:0};
    if(id&&config.exemptAccountIds.includes(id))return {reason:'exempt',delta:0};
    if(excused)return {reason:'excused',delta:0};
    if(kind==='late'&&minutes<config.lateMinutes)return {reason:'belowThreshold',delta:0};
    return {reason:'',delta:kind==='quality'?amount:-amount};
  }
  function mount({slot,language,active,request,back}){
    const t=translate(language),controller=new AbortController(),signal=controller.signal;
    const page=node('section','wpr-page'),status=node('p','wpr-status'),main=node('div','wpr-main');
    const review=node('section','wpr-review'),tabs=node('nav','wpr-tabs'),intro=node('div','wpr-intro');
    let saved,busy=false,dirty=false,returnTo=null,mode='rules',pending=false;
    const current=()=>!signal.aborted&&slot.isConnected&&page.parentElement===slot&&active();
    const ready=()=>current()&&!busy&&!document.hidden;
    const announce=(text,failed=false)=>{
      status.textContent=text;status.dataset.error=String(failed);
    };
    function control(key,click,cls=''){
      const b=node('button',cls,t(key));b.type='button';b.dataset.wpr=key;
      b.onclick=()=>{if(ready())click();};return b;
    }
    function field(key,input){
      const label=node('label','wpr-field');label.append(node('span','',t(key)),input);return label;
    }
    function numeric(name,value,min=0,max=1000){
      const input=node('input');input.type='number';input.inputMode='numeric';input.name=name;
      input.min=String(min);input.max=String(max);input.required=true;input.step='1';input.value=String(value);return input;
    }
    function toggle(key,value){
      const input=node('input');input.type='checkbox';input.name=key;input.checked=value;
      const label=node('label','wpr-toggle');label.append(input,node('span','',t(key)));
      return {label,input};
    }
    function optionBox(name,values){
      const select=node('select');select.name=name;
      for(const [value,text] of values)select.add(new Option(text,value));
      return select;
    }
    function focus(el){
      slot.scrollTop=0;el.focus({preventScroll:true});root.WFNavigationMotion?.reveal?.(el);
    }
    function cancelReview(){
      const origin=returnTo;returnTo=null;review.hidden=true;review.replaceChildren();
      main.hidden=tabs.hidden=false;origin?.focus();
    }
    function reviewAction(label,rows,commit,origin){
      if(!ready()||!review.hidden)return;
      returnTo=origin||document.activeElement;
      const title=node('h3','',t(label==='leave'?'discard':label)),list=node('dl');
      title.tabIndex=-1;
      for(const [key,value] of rows){
        const dd=node('dd');dd.append(node('bdi','',value));
        if(key==='points')dd.className='wpr-delta';
        list.append(node('dt','',t(key)),dd);
      }
      const controls=node('div','wpr-controls');
      const apply=control(label,()=>{if(!review.hidden&&review.contains(apply))commit();},'wpr-primary');
      controls.append(control('cancel',cancelReview),apply);
      review.replaceChildren(title);
      if(rows.length)review.append(list);
      if(label==='save')review.append(node('p','',t('effective')));
      if(label==='confirm'||label==='confirmExcuse')review.append(node('p','',t('once')));
      review.append(controls);main.hidden=tabs.hidden=true;review.hidden=false;focus(title);
    }
    function abandon(next){
      if(!dirty){next();return;}
      reviewAction('leave',[],()=>{dirty=false;cancelReview();next();});
    }
    function errorState(err,writing){
      const message=({ACCESS_DENIED:'denied',REWARDS_DISABLED:'needsRewards',CONFLICT:'conflict',INVALID_REQUEST:'invalid'})[err?.code]||
        (writing?'uncertain':'unavailable');
      announce(t(message),true);
      dirty=false;returnTo=null;review.hidden=tabs.hidden=true;review.replaceChildren();
      main.hidden=false;main.replaceChildren(control('reload',()=>load()));slot.scrollTop=0;
    }
    async function load(result=''){
      if(!current()||busy)return;
      busy=true;announce(result||t('wait'));page.setAttribute('aria-busy','true');
      try{
        const data=await request('rules',{},signal);
        if(!current())return;
        if(!validRules(data))throw Error('INVALID_RESPONSE');
        saved=data;announce(result);show(mode);slot.scrollTop=0;
      }catch(err){if(current())errorState(err,false);}
      finally{busy=false;page.removeAttribute('aria-busy');}
    }
    async function submit(operation,values){
      if(!ready()||review.hidden||pending)return;
      pending=busy=true;review.inert=true;page.setAttribute('aria-busy','true');
      announce(t('wait'));slot.scrollTop=0;
      try{
        const result=await request(operation,{...values,expectedVersion:saved.version,
          confirmed:true,requestId:root.crypto.randomUUID()},signal);
        if(!current())return;
        if(result?.ok!==true)throw Error('INVALID_RESPONSE');
        let notice;
        if(operation==='saveRules'){
          if(!Number.isSafeInteger(result.version)||result.version<=saved.version)throw Error('INVALID_RESPONSE');
          notice=t('saved');
        }else{
          if(!['applied','excused','exempt','belowThreshold','disabled','insufficient','duplicate'].includes(result.reason)||
             !integer(result.delta,-1000,1000))throw Error('INVALID_RESPONSE');
          notice=t(result.reason)+' '+t('points')+' '+signed(result.delta);
          if(result.reason==='applied')document.dispatchEvent(new Event('wf-worker-rewards-changed'));
        }
        dirty=false;returnTo=null;review.hidden=true;review.replaceChildren();
        busy=false;await load(notice);
      }catch(err){if(current())errorState(err,true);}
      finally{busy=pending=false;review.inert=false;page.removeAttribute('aria-busy');}
    }
    function preview(form){
      const area=node('section','wpr-preview'),line=node('div','wpr-pair');
      const kind=optionBox('kind',Object.keys(kinds).map(key=>[key,t(key)])),minutes=numeric('minutes',saved.lateMinutes,1,1440);
      const late=field('minutes',minutes),result=node('output','wpr-result'),value=node('bdi','wpr-delta'),reason=node('span');
      result.append(node('span','',t('points')),value,reason);
      const update=({delta,reason:key})=>{
        late.hidden=minutes.disabled=kind.value!=='late';
        value.textContent=key==='invalid'?'—':signed(delta);reason.textContent=key?t(key):'';
      };
      line.append(field('kind',kind),late);area.append(line,result);form.append(area);
      return {area,kind,minutes,update};
    }
    function settings(){
      const form=node('form','wpr-form'),head=node('section','wpr-block');
      const enabled=toggle('enabled',saved.enabled),grid=node('div','wpr-grid'),fields={};
      enabled.input.setAttribute('role','switch');
      enabled.input.disabled=!saved.rewardsEnabled&&!saved.enabled;
      head.append(enabled.label,node('p','',t('ranges')));
      if(!saved.rewardsEnabled)head.append(node('strong','',t('needsRewards')));
      form.append(head,grid);
      for(const [kind,key] of Object.entries(kinds)){
        const block=node('section','wpr-rule'),amount=numeric(key,saved[key]);
        fields[key]=amount;
        block.append(node('h3','',t(kind)));
        if(kind==='late'){
          fields.lateMinutes=numeric('lateMinutes',saved.lateMinutes,1,1440);
          block.append(field('threshold',fields.lateMinutes));
        }
        block.append(field(kind==='quality'?'plus':'minus',amount));grid.append(block);
      }
      const exempt=new Set(saved.exemptAccountIds),namesById=new Map(saved.accounts.map(a=>[a.accountId,a.name]));
      const inactive=[...exempt].filter(id=>!namesById.has(id));
      if(inactive.length){
        const remove=control('inactive',()=>{
          for(const id of inactive)exempt.delete(id);
          remove.disabled=true;summaryText();update();
        });
        remove.append(' ('+inactive.length+')');head.append(remove);
      }
      const exceptions=node('details','wpr-block'),summary=node('summary'),search=node('input'),list=node('div','wpr-staff');
      search.type='search';search.placeholder=t('find');search.setAttribute('aria-label',t('find'));
      exceptions.append(summary,search,list);form.append(exceptions);
      const summaryText=()=>{summary.textContent=t('exemptions')+' ('+exempt.size+')';};
      function renderList(){
        const q=search.value.trim().toLocaleLowerCase(language);
        const fragment=document.createDocumentFragment();
        for(const {name,accountId} of saved.accounts){
          if(q&&!name.toLocaleLowerCase(language).includes(q))continue;
          const label=node('label','wpr-toggle'),box=node('input');
          box.type='checkbox';box.value=accountId;box.checked=exempt.has(accountId);
          label.append(box,node('bdi','',name));fragment.append(label);
        }
        list.replaceChildren(fragment.childNodes.length?fragment:node('p','',t(q?'noResults':'empty')));
      }
      search.oninput=renderList;
      exceptions.ontoggle=()=>{if(exceptions.open)renderList();};
      list.onchange=e=>{
        const account=e.target;
        if(account.checked)exempt.add(account.value);else exempt.delete(account.value);
        summaryText();update();
      };
      summaryText();
      const config=()=>({enabled:enabled.input.checked,
        ...Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.valueAsNumber])),
        exemptAccountIds:[...exempt]});
      const demo=preview(form),submitButton=control('reviewRules',reviewSettings,'wpr-primary');
      demo.area.prepend(node('h3','',t('demo')),node('p','',t('simulation')));
      form.append(submitButton);
      function update(){
        const cfg=config();
        dirty=cfg.enabled!==saved.enabled||Object.keys(fields).some(key=>cfg[key]!==saved[key])||
          exempt.size!==saved.exemptAccountIds.length||saved.exemptAccountIds.some(id=>!exempt.has(id));
        demo.update(estimate(cfg,demo.kind.value,demo.minutes.valueAsNumber));
        submitButton.disabled=!dirty||!saved.rewardsEnabled&&cfg.enabled||inactive.some(id=>exempt.has(id));
      }
      function reviewSettings(){
        const cfg=config();
        if(submitButton.disabled||!main.contains(form))return;
        for(const input of Object.values(fields))if(!input.reportValidity())return;
        if(!validConfig(cfg)||exempt.size>1000){announce(t('invalid'),true);return;}
        const names=cfg.exemptAccountIds.map(id=>namesById.get(id));
        reviewAction('save',[
          ['enabled',t(cfg.enabled?'on':'off')],['threshold',cfg.lateMinutes],
          ...Object.entries(kinds).map(([kind,key])=>[kind,signed(kind==='quality'?cfg[key]:-cfg[key])]),
          ['exemptions',names.join(' · ')||'—'],...(inactive.length?[['inactive',inactive.length]]:[])
        ],()=>submit('saveRules',cfg),submitButton);
      }
      form.addEventListener('input',update);
      form.onchange=update;form.onsubmit=e=>{e.preventDefault();if(ready())reviewSettings();};
      update();return form;
    }
    function eventForm(){
      if(!saved.rewardsEnabled||!saved.enabled||!saved.accounts.length){
        return node('p','wpr-block',t(!saved.rewardsEnabled?'needsRewards':!saved.enabled?'needsRules':'empty'));
      }
      const form=node('form','wpr-form'),identity=node('div','wpr-pair');
      const person=optionBox('accountId',[['',t('choose')],...saved.accounts.map(a=>[a.accountId,a.name])]);
      person.required=true;
      const date=node('input');date.type='date';date.name='day';date.required=true;
      date.min=saved.effectiveFrom;date.max=saved.today;date.value=saved.today;
      const allowedDate=value=>day(value)&&value>=saved.effectiveFrom&&value<=saved.today;
      if(date.type!=='date'){date.placeholder='YYYY-MM-DD';date.dir='ltr';}
      identity.append(field('person',person),field('day',date));
      form.append(node('p','',t('once')),identity);
      const check=preview(form),note=node('textarea'),excuse=toggle('excusedLabel',false);
      note.name='note';note.required=true;note.maxLength=240;note.rows=3;
      check.minutes.value='';
      const button=control('reviewEvent',reviewEvent,'wpr-primary');
      form.append(field('note',note),excuse.label,button);
      const values=()=>({
        accountId:person.value,day:date.value,kind:check.kind.value,
        minutes:check.kind.value==='late'?check.minutes.valueAsNumber:0,
        note:note.value.trim(),excused:excuse.input.checked
      });
      const predict=data=>estimate(saved,data.kind,data.minutes,data.accountId,data.excused);
      function update(){
        const data=values(),result=predict(data);
        dirty=!!(person.value||note.value||check.minutes.value||data.excused||date.value!==saved.today);
        const inRange=allowedDate(data.day);
        date.setAttribute('aria-invalid',String(!inRange));
        check.update(inRange?result:{reason:'invalid',delta:0});
        button.disabled=!data.accountId||!data.note||!inRange||!!result.reason&&result.reason!=='excused';
      }
      function reviewEvent(){
        const data=values(),result=predict(data),account=saved.accounts.find(a=>a.accountId===data.accountId);
        if(!main.contains(form)||button.disabled||!form.reportValidity()||!account||!data.note||!allowedDate(data.day)||
          result.reason&&result.reason!=='excused')return;
        const rows=[['person',account.name],['day',data.day],['kind',t(data.kind)]];
        if(data.kind==='late')rows.push(['minutes',data.minutes]);
        rows.push(['note',data.note],['points',signed(result.delta)]);
        if(data.excused)rows.push(['excusedLabel',t('excused')]);
        reviewAction(data.excused?'confirmExcuse':'confirm',rows,()=>submit('recordEvent',data),button);
      }
      form.oninput=form.onchange=update;
      form.onsubmit=e=>{e.preventDefault();if(ready())reviewEvent();};
      update();return form;
    }
    function show(key){
      mode=key;dirty=false;
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.wpr===mode));
      main.replaceChildren(mode==='rules'?settings():eventForm());main.hidden=tabs.hidden=false;
    }
    intro.append(robot(),node('p','',t('info')));
    status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
    tabs.setAttribute('aria-label',t('title'));
    for(const key of ['rules','event'])tabs.append(control(key,()=>{
      if(key===mode||!review.hidden)return;
      abandon(()=>{announce('');show(key);focus(tabs.querySelector('[aria-pressed=true]'));});
    }));
    review.hidden=tabs.hidden=true;
    page.append(intro,status,tabs,main,review);slot.replaceChildren(page);
    queueMicrotask(()=>load());
    const dispose=()=>{controller.abort();page.remove();};
    dispose.keepOpen=()=>{
      if(pending)return true;
      if(!review.hidden){cancelReview();return true;}
      if(dirty){abandon(back);return true;}
      return false;
    };
    return dispose;
  }
  root.WOWRewardRules=Object.freeze({entry,mount,title:language=>translate(language)('title')});
})(window);
