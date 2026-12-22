/* Local, bounded intent matching. The index contains only curated commands, never
   business records. The query selects a preview, never a URL, a request or a write. */
(()=>{
  'use strict';
  function guideRequest({question,lang,requestId,history,voice}){
    // Only the current guide conversation can contribute context. Never pass
    // local command previews, company selections or audio back to the server.
    const pairs=Array.isArray(history)?history.slice(-2).filter(pair=>
      typeof pair?.question==='string'&&pair.question.trim()&&pair.question.length<=400&&
      typeof pair.answer==='string'&&pair.answer.trim()&&pair.answer.length<=800
    ).map(({question,answer})=>({question,answer})):[];
    return {question,lang,requestId,history:pairs,...(['fable','alloy','cedar','verse','ash','onyx'].includes(voice)?{voice}:{})};
  }
  const intents=[
    ['expired','companies','warning','اشتراك منتهي اشتراكاتهم منتهية انتهى اشتراكه خلص منتهيه expired overdue aboneliği bitti süresi dolmuş expiré échéance просроченные истекли'],
    ['soon','companies','time','اشتراك قرب ينتهي باقي أيام تجديد بتنتهي قريب تنتهي قريبا soon expiring renewal yenileme bitiyor yakında bientôt renouveler скоро заканчивается'],
    ['missing','companies','calendar','ما عندها بدون اشتراك مشتركة بلا no subscription missing aboneliği olmayan sans abonnement без подписки'],
    ['companies','companies','companies','شركات الشركات شركة عدد الشركات المؤسسة companies businesses company firmalar şirketler sociétés entreprises компании фирмы'],
    ['apps','companies','apps','تطبيق تطبيقات التطبيقات سماح وصول إذن صلاحية صلاحيات مستخدمين واو شات روبوت صالة محاسبة apps access permissions users wow chat accounting showroom uygulamalar yetkiler accès applications autorisations приложения разрешения'],
    ['plans','plans','plan','سعر اسعار باقة باقات الباقات أسعار خطط تكاليف packages plans prices pricing tariffs paket fiyatlar tarif forfaits prix цены тарифы'],
    ['support','support','mail','دعم الدعم تذاكر رسائل شكاوى غير مقروءة ما شفتها unread inbox tickets support messages destek okunmamış talepler assistance demandes non lus поддержка непрочитанные обращения'],
    ['video','calls','phone','فيديو الفيديو مكالمة مرئية مراي مرئي video görüntülü vidéo visio видео видеозвонки'],
    ['audio','calls','phone','صوتية صوت الصوت مكالمة صوتيه audio voice sesli vocales голосовые аудио'],
    ['missed','calls','phone','مكالمات فائتة فائته ضائعة ما رديت missed unanswered cevapsız manqués пропущенные'],
    ['calls','calls','phone','اتصال المكالمات مكالمات اتصال متصلين هلأ calls calling aramalar appels звонки'],
    ['updates','settings','download','الإصدار اصدار تحديث البرنامج تنزيل اندرويد version update download güncelleme sürüm mise à jour версия обновление'],
    ['guide','server-guide','server','الخادم السيرفر سيرفر حالة اتصال استضافة الشبكة server health network hosting sunucu bağlantı serveur hébergement сервер сеть'],
    ['relay','server-guide','phone','تمرير المكالمات relay turn aktarım relais ретрансляция'],
    ['manufacturing','manufacturing','gear','تصنيع التصنيع مصنع ورشة انتاج الماكينة مسارات تصميم manufacture manufacturing factory production workflow cad üretim fabrika fabrication atelier производство цех'],
    ['settings','settings','sliders','الذكاء ذكاء ذكاء اصطناعي ai إعدادات اعدادات المساعد التحكم مارك assistant preferences settings ayarlar asistan réglages paramètres настройки помощника']
  ];
  function words(s){
    return s.toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ı/g,'i')
      .split(/[^\p{L}\p{N}]+/u).map(w=>w.replace(/^ال(?=.{3})/u,'')).filter(w=>w.length>=2);
  }
  function features(tokens){
    const terms=new Map();
    for(const w of tokens){
      terms.set(w,3);
      const padded=' '+w+' ';
      for(let i=0;i<padded.length-2;i++)terms.set('~'+padded.slice(i,i+3),1);
    }
    return terms;
  }
  // Inverse document frequency favours specific words over common words such as "calls".
  function indexFor(entries,t){
    const freq=new Map();
    const docs=entries.map(([key,,,examples])=>{
      const vector=features(words(t(key)+' '+examples));
      for(const term of vector.keys())freq.set(term,(freq.get(term)||0)+1);
      return {key,vector};
    });
    return query=>{
      const terms=features(words(query));
      const scores=docs.map(({key,vector})=>{
        let score=0;
        for(const [term,weight] of terms){
          if(vector.has(term))score+=weight*weight*Math.log(1+docs.length/freq.get(term));
        }
        return {key,score};
      }).sort((a,b)=>b.score-a.score);
      return scores.filter(x=>x.score>=7&&x.score>=scores[0].score*.45).slice(0,4).map(x=>x.key);
    };
  }
  function mount({panels,root,profile,userId,access,language,t,node,mark,live,authorized=live,route,snapshot,navigate,value,stamp,metrics}){
    const settings=panels.settings,home=panels.home;
    const optionKey='wow.admin.helper.v1.'+userId;
    const prefs={home:true,suggest:true};
    try{const saved=JSON.parse(localStorage.getItem(optionKey));for(const k in prefs)if(saved?.[k]===false)prefs[k]=false;}catch{}
    const dialog=node('dialog','ms-dialog'),head=node('div','ms-head'),title=node('h2','',t('ask'));
    const close=mark(node('button','ms-close'),'close'),explain=node('p','ms-help',t('local'));
    const face=node('img','ms-mark');face.src='admin-icon-192.png?v=624';face.alt='';face.width=50;face.height=50;
    close.setAttribute('aria-label',t('close'));head.append(face,title,close);dialog.setAttribute('aria-label',t('assistant'));
    const field=node('label','ms-question',t('question')),input=node('input','ms-query'),clear=mark(node('button','ms-clear'),'undo');
    input.type='search';input.maxLength=300;input.dir='auto';input.autocomplete='off';input.spellcheck=false;
    input.placeholder=t('hint');input.setAttribute('autocorrect','off');input.setAttribute('enterkeyhint','search');
    field.append(input);clear.setAttribute('aria-label',t('clear'));clear.title=t('clear');
    const box=node('div','ms-entry'),results=node('div','ms-results'),notice=node('p','ms-help');
    notice.setAttribute('role','status');box.append(field,clear);
    const options=node('details','ms-options'),summary=mark(node('summary','',t('settings')),'sliders');
    options.append(summary);dialog.append(head,explain,box,notice,results,options);
    // Keep the assistant outside any card it can navigate or scroll.
    root.append(dialog);
    const control=window.WFMarkPanel?.mount({node,mark,dialog,head,explain,close,notice,box,results,options,dismiss,update,live,language,t,access});
    // Keep help strictly separate from action selection, command previews and writes.
    const guideTitle=t('guideTitle');
    const guideDialog=node('dialog','ms-dialog mg-window'),guideHost=node('div','mg-host');
    const guideClose=mark(node('button','ms-close'),'close'),guideLink=mark(node('button','mg-entry',guideTitle),'sparkles');
    guideClose.setAttribute('aria-label',t('close'));guideDialog.setAttribute('aria-label',guideTitle);
    const available=!!(window.WFMarkGuide?.mount&&window.WFMarkGuideHelp?.answer&&access?.request);
    let mounted=null;
    const local=(q,lang)=>window.WFMarkGuideHelp.answer(q,lang);
    function closeGuide(){
      mounted?.dispose();mounted=null;
      if(guideDialog.open)guideDialog.close();
      guideHost.replaceChildren();guideDialog.remove();
    }
    function openGuide(){
      if(!available||!live()||guideDialog.open||control?.busy())return;
      if(dialog.open)dismiss();
      const visible=()=>authorized()&&guideDialog.open&&guideDialog.isConnected;
      root.append(guideDialog);guideDialog.showModal();
      try{
        mounted=window.WFMarkGuide.mount({host:guideHost,language,active:visible,local,
          async ask(turn,signal){
            if(!visible()||signal.aborted)throw Error('INACTIVE');
            const request=guideRequest(turn);
            const {question,lang,voice}=request;
            if(!voice){
              if(lang==='ar'&&/(?:استهلاك|تكلفة|تكلفه|حدود|دقائق|دقايق|تمرير).{0,16}(?:مكالم|اتصال)|(?:مكالم|اتصال).{0,20}(?:دقائق|دقايق|استهلاك|تمرير)/u.test(question)){
                return {answer:window.WFMarkGuide.callsText,clip:'calls'};
              }
              const answer=local(question,lang);
              const short=question.trim().split(/\s+/u).length<=6;
              if(answer&&(short||window.WFMarkGuideHelp.topics(lang).some(t=>t.title===question||(t.id==='creator'&&t.answer===answer))))return {answer};
            }
            const reply=await access.request('guide.ask',request,()=>visible()&&!signal.aborted,signal);
            if(!visible()||signal.aborted)throw Error('INACTIVE');
            if(typeof reply?.answer!=='string'||!reply.answer.trim()||reply.answer.length>800)throw Error('NO_ANSWER');
            return {answer:reply.answer,...(voice&&typeof reply.speech==='string'?{speech:reply.speech}:{})};
          }
        });
        guideClose.focus({preventScroll:true});
        window.WFNavigationMotion?.reveal(guideDialog);
      }catch{closeGuide();}
    }
    function voiceLink(){
      if(location.hash!=='#ask-mark'||!available||!live())return;
      history.replaceState(history.state,'',location.pathname+location.search+'#home');
      openGuide();
    }
    function leaveGuide(){if(guideDialog.open&&document.hidden&&!mounted?.awaitingPermission?.()&&!mounted?.allowBackground?.())closeGuide();}
    if(available){
      guideDialog.append(guideClose,guideHost);
      guideLink.setAttribute('aria-haspopup','dialog');guideLink.onclick=openGuide;head.after(guideLink);
      guideClose.onclick=closeGuide;
      guideDialog.addEventListener('close',()=>{if(!guideDialog.open)closeGuide();});
      guideDialog.addEventListener('cancel',e=>{e.preventDefault();closeGuide();});
      window.addEventListener('hashchange',voiceLink);
      document.addEventListener('visibilitychange',leaveGuide);
      requestAnimationFrame(voiceLink);
    }
    function releaseGuide(){
      window.removeEventListener('hashchange',voiceLink);
      document.removeEventListener('visibilitychange',leaveGuide);
      closeGuide();guideDialog.remove();
    }
    const homeAsk=mark(node('button','ms-home-ask',t('ask')),'sparkles');
    const greeting=home.querySelector('.sh-hello');
    if(greeting)greeting.after(homeAsk);
    const preferences=node('button','ms-settings-entry',t('assistant'));
    mark(preferences,'robot');(settings.querySelector('.mc-links')||settings).append(preferences);
    const profileAsk=mark(node('button','ms-profile-ask',t('ask')),'sparkles');
    profile.querySelector('.platform-company-profile-header')?.after(profileAsk);
    for(const trigger of [homeAsk,preferences,profileAsk]){
      trigger.setAttribute('aria-haspopup','dialog');trigger.onclick=()=>open(trigger,trigger===preferences);
    }
    function sync(){
      homeAsk.hidden=!prefs.home;
      if(greeting)greeting.hidden=prefs.home;
    }
    sync();
    const alert=node('small','ms-error',t('memory'));alert.hidden=true;alert.setAttribute('role','alert');
    for(const key of ['home','suggest']){
      const label=node('label',''),check=node('input','');
      check.type='checkbox';check.checked=prefs[key];label.append(check,node('span','',t(key)));options.append(label);
      check.onchange=()=>{
        prefs[key]=check.checked;sync();update();
        try{localStorage.setItem(optionKey,JSON.stringify(prefs));alert.hidden=true;}catch{alert.hidden=false;}
      };
    }
    options.append(alert);
    const choices=new Map(intents.map(([key,id,icon])=>[key,{id,icon}]));
    let rank,trigger,previous='',choosing=false;
    function recommended(){
      const id=route(),list=[];
      if(prefs.suggest){
        if(metrics[id])list.push(metrics[id][0]);
        const companies=snapshot('companies'),support=snapshot('support');
        if(companies.status==='ready'){
          for(const key of ['expired','soon','missing'])if(companies[key]>0)list.push(key);
        }
        if(support.status==='ready'&&support.unread>0)list.push('support');
        if(id==='calls')list.push('video','missed');
        if(id==='profile')list.push('apps');
      }
      return [...new Set([...list,'companies','apps','plans','support','calls','guide','manufacturing','updates'])];
    }
    function describe(key){
      const {id,icon}=choices.get(key);
      if(['apps','settings'].includes(key))return {key,id,icon,label:t(key),detail:t('open')};
      const r=snapshot(id),shown=value(id,key,r);
      return {key,id,icon,label:t(key)+(shown==='—'?'':' · '+shown),
        detail:r.status==='loading'&&route()!==id?t('opening'):stamp(id,r)};
    }
    function update(){
      if(!dialog.open||control?.active())return;
      if(!live()){dismiss();return;}
      const query=input.value.trim();
      if(query&&!rank)rank=indexFor(intents,t);
      const picker=home.querySelector('.ac-launch select');
      const matches=(query?rank(query):recommended()).filter(k=>
        (k!=='apps'||picker?.length));
      const cards=choosing?[...picker.options].map(option=>({
        key:'app-'+option.value,company:option.value,label:option.textContent,detail:t('apps'),icon:'companies'
      })):matches.map(describe);
      if(query&&!choosing&&control){
        const scoped=control.suggest(query);
        if(scoped.length)cards.unshift(...scoped);
      }
      const signature=JSON.stringify([query,cards]);
      clear.disabled=!input.value&&!choosing;notice.hidden=!!cards.length;
      if(!cards.length)notice.textContent=t('nomatch');
      if(previous===signature)return;
      previous=signature;
      const focus=results.contains(document.activeElement)?document.activeElement.dataset.intent:null;
      const scroll=results.scrollTop;
      const rows=cards.map(({key,id,icon,label,detail,company,command})=>{
        const b=node('button','ms-result'),caption=mark(node('strong','',label),icon);
        if(command)b.classList.add('mk-intent');
        b.dataset.intent=key;b.append(caption,node('small','',detail));
        b.onclick=()=>{
          if(!live()||!dialog.open)return;
          if(command){if(input.value.trim()===query)control.select(command,query);return;}
          if(key==='settings'){options.open=true;summary.focus();return;}
          if(key==='apps'){
            choosing=true;input.value='';results.scrollTop=0;update();results.querySelector('button')?.focus();
            return;
          }
          if(company){
            if(!/^[a-f0-9-]{36}$/i.test(company)||![...picker.options].some(o=>o.value===company))return;
            dismiss();location.hash='company/'+company+'/apps';return;
          }
          dismiss();navigate(id,key);
        };
        return b;
      });
      results.replaceChildren(...rows);results.scrollTop=scroll;
      if(focus)(rows.find(el=>el.dataset.intent===focus)||input).focus({preventScroll:true});
    }
    function reset(){control?.reset();choosing=false;input.value='';results.replaceChildren();previous='';options.open=false;alert.hidden=true;dialog.scrollTop=0;}
    function dismiss(){if(dialog.open)dialog.close();reset();}
    function open(from,edit=false){
      if(!live()||dialog.open)return;
      reset();trigger=from;dialog.showModal();options.open=edit;update();
      (edit?summary:close).focus({preventScroll:true});
      window.WFNavigationMotion?.reveal(dialog);
    }
    close.onclick=dismiss;dialog.onclose=()=>{
      if(dialog.open)return;
      reset();
      if(trigger?.isConnected&&!trigger.closest('[hidden],[inert]')&&document.activeElement===document.body)trigger.focus({preventScroll:true});
      trigger=null;
    };
    dialog.onclick=e=>{if(e.target===dialog&&!control?.busy()){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
    }};
    input.oninput=()=>{choosing=false;results.scrollTop=0;update();};
    clear.onclick=()=>{choosing=false;input.value='';update();input.focus();};
    input.onkeydown=e=>{
      if(!e.isComposing&&['Enter','ArrowDown'].includes(e.key)){e.preventDefault();results.querySelector('button')?.focus();}
    };
    return {open,update,close:dismiss,dispose(){releaseGuide();dismiss();dialog.remove();homeAsk.remove();preferences.remove();profileAsk.remove();}};
  }
  window.WFAdminAssistant=Object.freeze({mount});
})();
