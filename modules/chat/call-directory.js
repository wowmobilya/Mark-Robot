/* Participant-scoped call history and the people selector for real room calls. */
(function(root){
  'use strict';
  // Embedded inboxes share messages, but only the Chat app owns calls in this suite.
  if(root.WFAndroidEdition?.management===true || ['accounting','showroom'].includes(root.WFBusinessApp))return;
  const words={
    recent:['الحديثة','Recent','Son aramalar','Récents','Недавние'],
    calls:['المكالمات','Calls','Aramalar','Appels','Звонки'],back:['العودة إلى الدردشات','Back to chats','Sohbetlere dön','Retour aux discussions','Назад к чатам'],
    all:['الكل','All','Tümü','Tous','Все'],missed:['فائتة','Missed','Cevapsız','Manqués','Пропущенные'],
    answered:['تم الرد','Answered','Yanıtlanan','Répondus','С ответом'],
    noUnanswered:['لا توجد مكالمات صادرة دون إجابة.','No unanswered outgoing calls.','Yanıtsız giden arama yok.','Aucun appel sortant sans réponse.','Нет исходящих звонков без ответа.'],
    noDeclined:['لا توجد مكالمات مرفوضة.','No declined calls.','Reddedilen arama yok.','Aucun appel refusé.','Нет отклонённых звонков.'],
    noAnswered:['لا توجد مكالمات تم الرد عليها.','No answered calls.','Yanıtlanan arama yok.','Aucun appel répondu.','Нет звонков с ответом.'],
    incoming:['واردة','Incoming','Gelen','Entrant','Входящий'],outgoing:['صادرة','Outgoing','Giden','Sortant','Исходящий'],
    completed:['مكتملة','Completed','Tamamlandı','Terminé','Завершён'],declined:['مرفوضة','Declined','Reddedildi','Refusé','Отклонён'],
    unanswered:['دون إجابة','No answer','Yanıtsız','Sans réponse','Нет ответа'],
    audio:['اتصال صوتي','Voice call','Sesli arama','Appel audio','Аудиозвонок'],video:['اتصال فيديو','Video call','Görüntülü arama','Appel vidéo','Видеозвонок'],
    empty:['لا توجد مكالمات سابقة.','No calls yet.','Henüz arama yok.','Aucun appel pour le moment.','Пока нет звонков.'],
    noMissed:['لا توجد مكالمات فائتة.','No missed calls.','Cevapsız arama yok.','Aucun appel manqué.','Нет пропущенных звонков.'],
    loading:['جاري تحميل المكالمات…','Loading calls…','Aramalar yükleniyor…','Chargement des appels…','Загрузка звонков…'],
    saved:['عرض السجل المحفوظ على الجهاز','Showing history saved on this device','Cihazda kayıtlı geçmiş gösteriliyor','Historique enregistré sur cet appareil','Показана сохранённая история'],
    uncached:['بعض السجلات غير محفوظة على هذا الجهاز.','Some history is unavailable on this device.','Bazı kayıtlar bu cihazda yok.','Une partie de l’historique est indisponible sur cet appareil.','Часть истории недоступна на этом устройстве.'],
    failed:['تعذّر تحميل بعض المكالمات.','Some calls could not be loaded.','Bazı aramalar yüklenemedi.','Certains appels ne sont pas disponibles.','Не удалось загрузить часть звонков.'],
    refresh:['تحديث','Refresh','Yenile','Actualiser','Обновить'],more:['عرض المزيد','Show more','Daha fazla göster','Afficher plus','Показать ещё'],
    nextRooms:['تحميل سجل محادثات أخرى','Load history from more chats','Diğer sohbetlerin geçmişini yükle','Charger l’historique d’autres discussions','Загрузить историю других чатов'],
    groupNote:['سيُنشأ شات جماعي للمشاركين المحددين.','A group chat will be created for the selected people.','Seçilen kişiler için grup sohbeti oluşturulacak.','Une discussion de groupe sera créée pour ces contacts.','Для выбранных участников будет создан групповой чат.'],
    redial:['إعادة الاتصال','Redial','Tekrar ara','Rappeler','Перезвонить'],
    connecting:['جارٍ الاتصال…','Connecting…','Bağlanıyor…','Connexion…','Подключение…'],
    group:['مكالمة جماعية','Group call','Grup araması','Appel de groupe','Групповой звонок'],
    selected:['المحددون','Selected','Seçilenler','Sélection','Выбрано'],call:['اتصال','Call','Ara','Appeler','Позвонить'],
    unavailable:['تعذّر بدء المكالمة. تحقق من الاتصال وتوفر المشاركين.','Could not start the call. Check your connection and participant availability.','Arama başlatılamadı. Bağlantıyı ve katılımcıları kontrol edin.','Impossible de démarrer l’appel. Vérifiez la connexion et les participants.','Не удалось начать звонок. Проверьте связь и доступность участников.']
  };
  const paths={audio:'M20 16v3a2 2 0 0 1-2.3 2C9 20 4 15 3 6.3A2 2 0 0 1 5 4h3l2 5-2 2a15 15 0 0 0 5 5l2-2z',video:'M4 5.5h10q1.5 0 1.5 1.5v10q0 1.5-1.5 1.5H4q-1.5 0-1.5-1.5V7q0-1.5 1.5-1.5ZM15.5 10l6-4v12l-6-4',
    missedArrow:'M3 6l9 10 8-9m-8 0h8v8',noAnswerArrow:'M5 19 18 6M10 6h8v8M14 18h7',declinedArrow:'M3 13V5h8M3 5l10 10m0-2 8 8m0-8-8 8',
    all:'M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5m4-1v5l3 2',
    answered:'M21 11.5v.5a9 9 0 1 1-5-8M8 11.5l4 4 9-10',
    unanswered:'M4 11a8 8 0 0 1 8-8m1 5h7V1.5m0 6.5-5-5M3.5 20.5l3.7-2.1.3-2.7c3-1.1 6-1.1 9 0l.3 2.7 3.7 2.1 1.2-2.3c1.1-6.6-20.5-6.6-19.4 0z',
    declined:'M9 3l6 6m0-6L9 9M3.5 20.5l3.7-2.1.3-2.7c3-1.1 6-1.1 9 0l.3 2.7 3.7 2.1 1.2-2.3c1.1-6.6-20.5-6.6-19.4 0z',
    incoming:'M18 6 6 18m0-8v8h8',outgoing:'M6 18 18 6m-8 0h8v8',missed:'M20 4l-8 7-8-7m6 0H4v6M3.5 21l3.7-2.1.3-2.7c3-1.1 6-1.1 9 0l.3 2.7 3.7 2.1 1.2-2.3c1.1-6.6-20.5-6.6-19.4 0z',back:'m14 5-7 7 7 7',refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',check:'m5 12 5 5L20 7'};
  function disposition(item,me){
    if(item.callerId===me||!Object.hasOwn(item,'selfJoinedAt'))return item.status;
    if(item.selfParticipantStatus==='declined')return 'declined';
    return !item.selfJoinedAt?'missed':item.status;
  }
  function duration(item,room){
    if(!Object.hasOwn(item,'selfJoinedAt'))return room.kind==='direct'&&Number.isFinite(item.durationSeconds)?item.durationSeconds:null;
    const start=Math.max(Date.parse(item.startedAt),Date.parse(item.selfJoinedAt));
    const end=Math.min(Date.parse(item.endedAt),item.selfLeftAt?Date.parse(item.selfLeftAt):Infinity);
    return Number.isFinite(start)&&Number.isFinite(end)?Math.max(0,Math.floor((end-start)/1000)):null;
  }
  function create({reportContact,readHistory,currentRooms,host,lang,request,allowed,online,userId,roomName,addAvatar,personAvatar,redial,busy,resolveRoom,start,staff,chatText,dialog}){
    const doc=host.ownerDocument;
    const tr=k=>words[k][Math.max(0,['ar','en','tr','fr','ru'].indexOf(lang()))];
    const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
    const icon=key=>{const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),p=doc.createElementNS(ns,'path');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');p.setAttribute('d',paths[key]);svg.append(p);return svg;};
    const button=(label,fn,cls,key)=>{const n=el('button',null,cls);n.type='button';n.setAttribute('aria-label',label);n.title=label;
      if(key)n.append(icon(key));else n.textContent=label;n.onclick=fn;return n;};
    let page=null,opener=null,version=0,rooms=[],records=[],cursor=0,limit=60,filter='all',loading=false,stale=false,failed=false,uncached=false,selectionDialog=null;
    // Only keep a short, in-memory preview for this mounted account.
    let preview=null,owner=null,dialing=null;
    function remember(){
      if(!permitted()||failed){preview=null;return;}
      preview={owner:userId(),until:Date.now()+60000,rows:records.slice(0,60).map(({item,room})=>
        ({item,kind:room.kind,peer:room.peer?.id}))};
    }
    const permitted=()=>!!userId()&&(!page||owner===userId())&&allowed();
    const current=seq=>!!page&&seq===version&&permitted();
    function handleBack(event){
      if(!page||event.key!=='Escape'||event.defaultPrevented||!page.getClientRects().length)return;
      if(!page.contains(event.target)&&event.target!==doc.body&&!event.target?.closest?.('.wf-chat-dock'))return;
      if(doc.querySelector('dialog[open],.modal-ov.open,#sidebar.open'))return;
      event.preventDefault();event.stopPropagation();close();
    }
    // Keep the visible times current without redrawing avatars, resetting focus
    // or starting new network requests. No timer survives dismissal.
    let clock=null;
    function updateTimes(){
      clearTimeout(clock);
      if(!page||doc.hidden)return;
      const locale=lang(),now=Date.now(),midnight=new Date(now);
      midnight.setHours(0,0,0,0);
      const yesterday=new Date(midnight);yesterday.setDate(yesterday.getDate()-1);
      const relative=new Intl.RelativeTimeFormat(locale,{numeric:'auto',numberingSystem:'latn'});
      const time=new Intl.DateTimeFormat(locale,{timeStyle:'short',numberingSystem:'latn'});
      const date=new Intl.DateTimeFormat(locale,{dateStyle:'medium',numberingSystem:'latn'});
      let delay=Infinity;
      for(const stamp of page.querySelectorAll('.wf-directory-detail time')){
        const at=new Date(stamp.dateTime),elapsed=now-at;
        let label;
        if(at>=midnight&&elapsed>=0&&elapsed<3600000){
          label=relative.format(-Math.floor(elapsed/60000),elapsed<60000?'second':'minute');
          // Batch updates across recent entries, even for a busy call list.
          delay=Math.min(delay,60000);
        }else{
          const days=at>=midnight&&at<=now?0:at>=yesterday&&at<midnight?-1:null;
          label=days===null?date.format(at):relative.format(days,'day')+(locale==='ar'?'، ':', ')+time.format(at);
          if(days!==null){
            const next=new Date(midnight);next.setDate(next.getDate()+1);
            delay=Math.min(delay,next-now);
          }
        }
        if(stamp.textContent!==label)stamp.textContent=label;
      }
      if(Number.isFinite(delay))clock=setTimeout(updateTimes,Math.max(1000,delay+20));
    }
    function close(transition){clearTimeout(clock);doc.removeEventListener('visibilitychange',updateTimes);doc.removeEventListener('keydown',handleBack);version++;page?.remove();page=null;delete host.dataset.callHistory;records=[];rooms=[];if(!transition?.switchTab&&opener?.isConnected&&opener!==doc.activeElement)opener.focus({preventScroll:true});opener=null;}
    function redialControl(item,room){
      // Snapshot the person and medium shown, never a mutable object from a prior workspace.
      const id=room.id,peer=room.peer.id,kind=item.kind,actor=userId(),seq=version;
      if(peer===actor||item.roomId!==id||![actor,peer].includes(item.callerId))return null;
      const b=button([tr('redial'),tr(kind),roomName(room)].join(' · '),dial,'wf-directory-icon wf-directory-redial',kind);
      b.dataset.redial=item.id;
      b.append(el('span',tr('redial'),'wf-directory-accessible'));
      b.disabled=!online()||!!dialing;
      if(dialing===item.id)b.setAttribute('aria-busy','true');
      async function dial(){
        if(dialing||!b.isConnected||!current(seq)||actor!==userId()||!online()||busy()||doc.hidden)return;
        const active=currentRooms?currentRooms():rooms;
        const target=Array.isArray(active)&&active.find(r=>r.id===id&&r.kind==='direct'&&r.peer?.id===peer);
        const status=page.querySelector('.wf-directory-status');
        if(!target||target.peer.status==='disabled'||target.callable===false||target.peer.callable===false||
           !records.some(r=>r.item===item&&r.room.id===id)||item.kind!==kind||item.roomId!==id||![actor,peer].includes(item.callerId)){
          status.hidden=false;status.textContent=tr('unavailable');return;
        }
        dialing=item.id;
        b.setAttribute('aria-busy','true');
        for(const control of page.querySelectorAll('[data-redial]'))control.disabled=true;
        status.hidden=false;status.textContent=tr('connecting');
        let error=false;
        try{await redial(target,kind);}catch{error=true;}
        finally{
          dialing=null;
          if(page&&permitted()){
            const note=page.querySelector('.wf-directory-status');
            if(error&&seq===version){note.hidden=false;note.textContent=tr('unavailable');}
            else if(note.textContent===tr('connecting')){note.hidden=true;note.textContent='';}
            for(const control of page.querySelectorAll('[data-redial]')){
              control.removeAttribute('aria-busy');control.disabled=!online();
            }
          }
        }
      }
      return b;
    }
    function render(){
      if(!page)return;if(!permitted()){close();return;}
      const header=el('header',null,'wf-call-directory-head'),back=button(tr('back'),close,'wf-directory-icon wf-directory-back','back');
      header.append(back,el('h1',tr('calls')),button(tr('refresh'),()=>load(true),'wf-directory-icon','refresh'));
      const toolbar=el('div',null,'wf-call-directory-filters');
      toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label',tr('calls'));
      for(const k of ['all','missed','unanswered','answered','declined']){
        const b=button(tr(k),()=>{
          if(filter===k)return;
          filter=k;limit=60;render();
          const scroll=page?.querySelector('.wf-directory-scroll');
          if(scroll)scroll.scrollTop=0;
          page?.querySelector('[data-call-filter="'+k+'"]')?.focus({preventScroll:true});
        },'wf-directory-filter',k);
        b.dataset.callFilter=k;b.append(el('span',tr(k)));b.setAttribute('aria-pressed',String(k===filter));toolbar.append(b);
      }
      const status=el('p',null,'wf-directory-status');status.setAttribute('role','status');
      status.textContent=dialing?tr('connecting'):[(stale||!online())&&tr('saved'),uncached&&tr('uncached'),failed&&tr('failed')].filter(Boolean).join(' · ');
      status.hidden=!status.textContent;
      const list=el('div',null,'wf-directory-list'),visible=records.filter(({item})=>{
        const outcome=disposition(item,userId());
        if(filter==='answered')return outcome==='completed';
        if(filter==='declined')return outcome==='declined';
        if(filter==='unanswered')return outcome==='missed'&&item.callerId===userId();
        return filter==='all'||(outcome==='missed'&&item.callerId!==userId());
      });
      const dates=new Intl.DateTimeFormat(lang(),{dateStyle:'medium',timeStyle:'short',numberingSystem:'latn'});
      const actor=userId(),groups=[];
      // A count never hides a different caller, direction, outcome, medium or date.
      // Keep the records themselves separate for exact times and participant durations.
      for(const {item,room} of visible.slice(0,limit)){
        const date=new Date(item.createdAt),outcome=disposition(item,actor),prev=groups.at(-1);
        if(prev&&room.kind==='direct'&&room.id===prev.room.id&&room.peer?.id===prev.room.peer?.id&&
            item.callerId===prev.item.callerId&&item.kind===prev.item.kind&&outcome===prev.outcome&&
            prev.date-date<3600000&&prev.date.toDateString()===date.toDateString()){
          prev.items.push(item);
        }else groups.push({item,room,date,outcome,items:[item]});
      }
      const expanded=new Set(Array.from(page.querySelectorAll('.wf-directory-info[open]'),node=>node.closest('article').dataset.callId));
      if(groups.length)list.append(el('h2',tr('recent'),'wf-directory-day'));
      for(const {item,room,date,outcome,items} of groups){
        const outbound=item.callerId===actor,missed=!outbound&&outcome==='missed',direction=outbound?'outgoing':'incoming';
        const row=el('article',null,'wf-directory-row');row.dataset.direction=missed?'missed':direction;row.dataset.outcome=outcome;row.dataset.medium=item.kind;row.dataset.callId=item.id;
        addAvatar(row,room);
        const info=el('details',null,'wf-directory-info'),summary=el('summary'),title=el('span',null,'wf-directory-name');
        const name=el('strong');name.append(el('bdi',roomName(room)));title.append(name);
        if(items.length>1)title.append(el('bdi','('+items.length+')','wf-directory-count'));
        const detail=el('span',null,'wf-directory-detail');
        const description=tr(direction)+' · '+tr(outcome==='missed'?(outbound?'unanswered':'missed'):outcome);
        const when=el('time');when.dateTime=item.createdAt;when.title=dates.format(date);
        const arrow=missed?'missedArrow':outcome==='missed'?'noAnswerArrow':outcome==='declined'?'declinedArrow':direction;
        detail.append(icon(arrow),el('span',description,'wf-directory-accessible'),when);
        summary.append(title,detail);
        const history=el('span',null,'wf-directory-history');
        history.append(el('span',tr(item.kind)+' · '+description));
        for(const call of items){
          const entry=el('span'),stamp=el('time',dates.format(new Date(call.createdAt)));stamp.dateTime=call.createdAt;entry.append(stamp);
          const seconds=outcome==='completed'?duration(call,room):null;
          if(seconds!==null){
            const value=Math.max(0,Math.floor(seconds));
            entry.append(el('bdi',Math.floor(value/60)+':'+String(value%60).padStart(2,'0')));
          }
          history.append(entry);
        }
        info.append(summary,history);info.open=expanded.has(String(item.id));row.append(info);
        const action=room.kind==='direct'&&room.peer?.id&&redialControl(item,room);
        if(action)row.append(action);
        else{const kind=el('span',null,'wf-directory-kind');kind.setAttribute('role','img');kind.setAttribute('aria-label',tr(item.kind));kind.append(icon(item.kind));row.append(kind);}
        list.append(row);
      }
      if(!visible.length&&!loading&&!failed&&!uncached)list.append(el('p',tr({all:'empty',missed:'noMissed',answered:'noAnswered',unanswered:'noUnanswered',declined:'noDeclined'}[filter]),'wf-directory-empty'));
      if(visible.length>limit)list.append(button(tr('more'),()=>{limit+=60;render();},'wf-directory-more'));
      if(cursor<rooms.length&&!loading)list.append(button(tr('nextRooms'),()=>batch(version,false),'wf-directory-more'));
      const scroll=page.querySelector('.wf-directory-scroll')||el('div',null,'wf-directory-scroll'),previous=scroll.scrollTop;
      scroll.replaceChildren(toolbar);if(filter==='all' && reportContact?.allowed())scroll.append(reportContact.button());scroll.append(status,list);if(scroll.parentNode===page)page.firstElementChild.replaceWith(header);else page.replaceChildren(header,scroll);updateTimes();if(previous)scroll.scrollTop=previous;
    }
    async function batch(seq,force){
      if(!current(seq)||loading)return;loading=true;
      const chunk=rooms.slice(cursor,cursor+12);cursor+=chunk.length;render();
      function replaceHistory(room,history){
        records=records.filter(row=>row.room.id!==room.id);
        for(const item of history)if(item.roomId===room.id&&item.id&&item.callerId&&['audio','video'].includes(item.kind)&&
          ['completed','declined','missed'].includes(item.status)&&Number.isFinite(Date.parse(item.createdAt)))records.push({item,room});
      }
      const saved=new Set(records.map(row=>row.room.id)),staleRooms=new Set();
      if(readHistory){
        await Promise.all(chunk.map(async room=>{
          try{
            const value=await readHistory(room.id);
            if(current(seq)&&rooms.some(r=>r.id===room.id)&&Array.isArray(value?.history)){
              replaceHistory(room,value.history);saved.add(room.id);
            }
          }catch{}
        }));
        if(!current(seq))return;
        if(saved.size){
          records.sort((a,b)=>Date.parse(b.item.createdAt)-Date.parse(a.item.createdAt));
          const wasStale=stale;stale=true;render();stale=wasStale;
        }
      }
      let next=0;
      async function read(){
        while(current(seq)&&next<chunk.length){
          const room=chunk[next++];
          if(readHistory&&!online()){if(!saved.has(room.id))uncached=true;continue;}
          try{const result=await request('call.history',{roomId:room.id},force);
            if(!current(seq)||!rooms.some(r=>r.id===room.id))continue;
            if(!Array.isArray(result.history))throw Error('INVALID_RESPONSE');
            if(result._sync?.stale===true)staleRooms.add(room.id);
            replaceHistory(room,result.history);
          }catch(e){if(!current(seq))return;
            if(e.code==='OFFLINE_NOT_CACHED'||e.code==='NETWORK'){
              if(saved.has(room.id))staleRooms.add(room.id);else uncached=true;
            }else{preview=null;replaceHistory(room,[]);failed=true;}
          }
        }
      }
      await Promise.all([read(),read(),read()]);if(!current(seq))return;
      stale||=staleRooms.size>0;
      records.sort((a,b)=>Date.parse(b.item.createdAt)-Date.parse(a.item.createdAt));loading=false;remember();render();
    }
    async function load(force=false){
      const seq=++version;records=[];rooms=[];cursor=0;limit=60;loading=true;stale=false;failed=false;uncached=false;
      try{const cached=force?null:currentRooms?.();
        if(!Array.isArray(cached)||preview?.owner!==userId()||preview.until<=Date.now())preview=null;
        if(preview){
          const allowedRooms=new Map(cached.filter(r=>['group','direct'].includes(r.kind)).slice(0,12).map(r=>[r.id,r]));
          for(const {item,peer,kind} of preview.rows){
            const room=allowedRooms.get(item.roomId);
            if(room&&room.kind===kind&&room.peer?.id===peer)records.push({item,room});
          }
        }
        if(!Array.isArray(cached))render();
        const result=Array.isArray(cached)?{rooms:cached}:await request('rooms',{},force);if(!current(seq))return;
        rooms=(result.rooms||[]).filter(r=>['group','direct'].includes(r.kind));stale=result._sync?.stale===true;loading=false;await batch(seq,force);
      }catch(e){if(!current(seq))return;loading=false;uncached=['OFFLINE_NOT_CACHED','NETWORK'].includes(e.code);failed=!uncached;render();}
    }
    function open(){if(!permitted()||page)return;owner=userId();opener=doc.activeElement===doc.body?host.querySelector('.wf-chat-dock [data-tab=rooms]'):doc.activeElement;host.dataset.callHistory='open';page=el('section',null,'wf-call-directory-page');
      page.setAttribute('aria-label',tr('calls'));page.tabIndex=-1;host.append(page);filter='all';doc.addEventListener('keydown',handleBack);doc.addEventListener('visibilitychange',updateTimes);load();page.focus({preventScroll:true});}
    function reconcile(list){
      if(!permitted()){preview=null;close();return;}const usable=new Map(list.map(r=>[r.id,r]));
      if(preview)preview.rows=preview.rows.filter(({item,kind,peer})=>{const r=usable.get(item.roomId);return r?.kind===kind&&r.peer?.id===peer;});
      if(!page)return;
      if(rooms.some(r=>!usable.has(r.id)||usable.get(r.id).kind!==r.kind||usable.get(r.id).peer?.id!==r.peer?.id)){load(true);return;}
      let changed=false;for(const row of records){const r=usable.get(row.room.id);if(r&&(roomName(r)!==roomName(row.room)||r.avatar!==row.room.avatar||r.peer?.avatar!==row.room.peer?.avatar)){row.room=r;changed=true;}}
      if(changed)render();
    }
    function entry(){const b=button(tr('calls'),open,'wf-call-directory-entry','audio');b.append(el('span',tr('calls')));return b;}
    function pick(kind,emptyLabel){
      if(dialing||!permitted()||!online()||busy()||selectionDialog?.open)return;
      const {d,body}=dialog(chatText('chooseCallPeer'));selectionDialog=d;d.classList.add('wf-contact-sheet');body.classList.add('wf-directory-picker');const picked=new Map();let rev=0,offset=0,shown=20,pageSize=0,timer,pending=false,people=[],firstPage=[],resolved=null;
      const valid=()=>d.open&&d.isConnected&&selectionDialog===d&&permitted()&&online()&&!busy(),max=staff()?3:1;
      const query=el('input');query.type='search';query.placeholder=chatText('searchPeople');query.maxLength=100;query.setAttribute('aria-label',query.placeholder);
      const chips=el('div',null,'wf-directory-chips'),count=el('strong'),list=el('div',null,'wf-directory-people'),nav=el('div',null,'wf-directory-paging'),notice=el('p',null,'wf-directory-status'),hint=el('p',null,'wf-directory-hint'),go=button(tr('call'),dial,'wf-directory-dial',kind);
      count.setAttribute('aria-live','polite');notice.setAttribute('role','status');body.append(query,count,chips,list,nav,hint,notice,go);
      function change(p){if(!valid()||pending)return;if(picked.has(p.id))picked.delete(p.id);else if(picked.size<max)picked.set(p.id,p);else return;resolved=null;notice.textContent='';paint();}
      function paint(){
        count.textContent=tr('selected')+' · '+picked.size+' / '+max;chips.replaceChildren();list.replaceChildren();go.disabled=!picked.size||pending||!valid();
        go.replaceChildren(icon(kind),el('span',tr(kind)+(picked.size?' ('+picked.size+')':'')));go.setAttribute('aria-label',tr(kind));
        hint.textContent=picked.size>1?tr('groupNote'):'';
        for(const p of picked.values()){const chip=button(p.name||p.username,()=>change(p),'wf-directory-chip');chip.append(' ×');chip.disabled=pending;chips.append(chip);}
        if(kind==='audio'&&!picked.size&&reportContact?.allowed()&&reportContact.matches(query.value))list.append(reportContact.button(()=>d.close()));
        for(const p of people.slice(0,shown)){
          const name=p.name||p.username,b=button(name,()=>change(p),'wf-directory-person');b.setAttribute('aria-pressed',String(picked.has(p.id)));b.replaceChildren();personAvatar(b,p,()=>valid()&&people.some(v=>v.id===p.id&&v.avatar===p.avatar));
          const title=el('span',null,'wf-directory-info');title.append(el('strong',name));if(p.username)title.append(el('small','@'+p.username));b.append(title);
          const mark=el('span',null,'wf-directory-check');if(picked.has(p.id))mark.append(icon('check'));b.append(mark);b.disabled=pending||!picked.has(p.id)&&picked.size>=max;list.append(b);
        }
      }
      function pages(){
        nav.replaceChildren();
        if(offset)nav.append(button(chatText('previous'),()=>{offset-=100;find();}));
        if(shown<people.length)nav.append(button(tr('more'),()=>{shown+=20;paint();pages();}));
        else if(pageSize===100)nav.append(button(chatText('next'),()=>{offset+=100;find();}));
      }
      async function find(){
        const seq=++rev;try{const result=await request('people',{query:query.value,offset,staffOnly:true,callableOnly:true});if(!valid()||rev!==seq)return;
          const all=result.people||[];shown=20;pageSize=all.length;people=all.filter(p=>p.id&&p.id!==userId());if(!query.value.trim()&&!offset)firstPage=people;paint();pages();notice.textContent='';
          if(!people.length&&!list.children.length)list.append(el('p',chatText(query.value.trim()||offset?'noCallMatch':emptyLabel),'wf-chat-call-empty'));
        }catch(e){if(valid()&&seq===rev){people=[];paint();nav.replaceChildren();notice.textContent=tr('failed');}}
      }
      async function dial(){
        if(!valid()||pending||!picked.size||picked.size>max)return;pending=true;paint();const selected=[...picked.values()];
        try{const target=await resolveRoom(selected,valid,()=>resolved,id=>{resolved=id;});
          if(!valid()||!target)return;d.close();await start(target,kind);
        }catch(e){if(valid()){notice.textContent=tr('unavailable');}}
        finally{pending=false;if(valid())paint();}
      }
      d.addEventListener('close',()=>{clearTimeout(timer);rev++;if(selectionDialog===d)selectionDialog=null;},{once:true});
      query.oninput=()=>{
        rev++;offset=0;shown=20;pageSize=0;clearTimeout(timer);
        const term=query.value.trim().toLocaleLowerCase(lang());
        people=firstPage.filter(p=>[p.name,p.username].some(v=>String(v||'').toLocaleLowerCase(lang()).includes(term)));
        paint();pages();notice.textContent='';timer=setTimeout(find,140);
      };
      paint();find();if(!root.matchMedia?.('(pointer: coarse)').matches)query.focus();
    }
    root.addEventListener('online',render);root.addEventListener('offline',render);
    return Object.freeze({open,entry,pick,reconcile,render,close,checkAccess(){if(!permitted()){preview=null;selectionDialog?.close();close();}},dispose(){preview=null;root.removeEventListener('online',render);root.removeEventListener('offline',render);selectionDialog?.close();close();}});
  }
  root.WFChatCallDirectory=Object.freeze({create});
})(globalThis);
