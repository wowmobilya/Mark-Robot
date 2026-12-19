/* Full-page navigation for existing chat settings. Forms keep their real save APIs. */
(function(root){
  'use strict';
  function create({host,covered=[],title,back,groups,renderHome,icon,signal}){
    const doc=host.ownerDocument;
    let page=null,content=null,heading=null,backButton=null,detail=null,previousFocus=null,cleanupHome=null,disposed=false;
    let openingItem='',returnItem='',returnScroll=0;
    const el=(tag,text,cls)=>{const node=doc.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
    function closeDetail(){
      const old=detail;detail=null;
      if(old){old.open=false;old.dispatchEvent(new Event('close'));old.remove();}
    }
    function unmountHome(){
      cleanupHome?.();cleanupHome=null;
    }
    function close(transition){
      if(!page)return;
      unmountHome();closeDetail();page.remove();page=null;content=null;heading=null;backButton=null;
      returnItem='';returnScroll=0;
      for(const node of covered)node.inert=false;
      if(!transition?.switchTab&&previousFocus?.isConnected&&previousFocus!==doc.activeElement)previousFocus.focus({preventScroll:true});previousFocus=null;
    }
    function home(fresh=false){
      if(!page)return;
      const returning=!!detail,itemToRestore=returnItem,scrollToRestore=returnScroll;
      unmountHome();closeDetail();page.dataset.settingsView='home';heading.textContent=title();page.setAttribute('aria-label',title());
      backButton.setAttribute('aria-label',back());content.replaceChildren();
      returnItem='';returnScroll=0;
      if(renderHome){cleanupHome=renderHome(content);if(!fresh)content.scrollTop=0;return;}
      for(const group of groups()){
        const section=el('section',null,'wf-chat-settings-group');
        if(group.title)section.append(el('h2',group.title));
        const list=el('div',null,'wf-chat-settings-list');
        const items=group.items.filter(Boolean);
        // Only the chat preferences group, never a shared work/detail panel.
        if(root.WFMarkChatApp&&items.some(item=>item.id==='chats')){
          const language=root.WOWLanguage;
          if(language)items.unshift({id:'language',title:language.title(),description:language.name(),
            onSelect:()=>language.mount(dialog(language.title(),'language').body,false)});
          const subscription=root.WFSubscriptionWorkspace?.chatItem();
          if(subscription)items.unshift(subscription);
          const robot=root.WOWRobot;
          if(robot?.surface==='chat')items.push({id:'wow-robot',title:robot.label(),icon:'direct',onSelect:robot.open});
        }
        const makeRow=item=>{
          const row=el('button',null,'wf-chat-settings-row');row.type='button';row.dataset.setting=item.id;
          const mark=el('span',null,'wf-chat-settings-symbol');
          if(item.id==='language'&&root.WOWLanguage)mark.append(root.WOWLanguage.flag());
          else if(icon)mark.append(icon(item.icon||'more'));
          const text=el('span',null,'wf-chat-settings-row-text');text.append(el('strong',item.title));
          if(item.description)text.append(el('small',item.description));
          row.append(mark,text);const arrow=el('span',null,'wf-chat-settings-chevron');arrow.setAttribute('aria-hidden','true');if(icon)arrow.append(icon('back'));row.append(arrow);
          row.onclick=()=>{
            if(!page||disposed)return;
            openingItem=item.id;
            try{item.onSelect();}finally{openingItem='';}
          };return row;
        };
        for(const item of items)list.append(makeRow(item));
        if(root.WFMarkChatApp&&items.some(item=>item.id==='chats')){
          // The worker summary may arrive after this page is already open.
          const refreshEntry=()=>{
            const previous=list.querySelector('[data-setting="piecework"]');
            const item=root.WFPieceworkWorker?.chatItem();
            if(!item){
              if(previous===doc.activeElement)(previous.nextElementSibling||backButton).focus({preventScroll:true});
              previous?.remove();
            }else if(previous){
              previous.querySelector('strong').textContent=item.title;
              previous.querySelector('small').textContent=item.description;
            }else{
              const top=content.scrollTop;
              list.prepend(makeRow(item));
              if(top>0)content.scrollTop=top;
            }
          };
          root.addEventListener('wf-piecework-changed',refreshEntry);
          cleanupHome=()=>root.removeEventListener('wf-piecework-changed',refreshEntry);
          refreshEntry();
        }
        section.append(list);content.append(section);
      }
      if(!fresh)content.scrollTop=returning?scrollToRestore:0;
      if(returning){
        const row=[...content.querySelectorAll('[data-setting]')].find(node=>node.dataset.setting===itemToRestore);
        (row||backButton).focus({preventScroll:true});
      }
    }
    function open(){
      if(disposed)return;if(page){home();return;}
      previousFocus=doc.activeElement===doc.body?host.querySelector('.wf-chat-dock [data-tab=rooms]'):doc.activeElement;for(const node of covered)node.inert=true;
      page=el('section',null,'wf-chat-settings-page');page.setAttribute('role','region');page.setAttribute('aria-label',title());
      const header=el('header',null,'wf-chat-settings-header');
      backButton=el('button',null,'wf-chat-settings-back');backButton.type='button';
      if(icon)backButton.append(icon('back'));backButton.onclick=()=>detail?home():close();
      heading=el('h1',title());heading.tabIndex=-1;
      header.append(backButton,heading);
      if(root.WFMarkChatApp)root.WFSubscriptionWorkspace?.attachOwnerBadge?.(header);
      content=el('div',null,'wf-chat-settings-content');page.append(header,content);host.append(page);
      page.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();detail?home():close();}});
      home(true);backButton.focus({preventScroll:true});
    }
    function dialog(caption,id='detail'){
      if(!page)open();
      if(!detail){returnItem=openingItem;returnScroll=content.scrollTop;}
      unmountHome();closeDetail();page.dataset.settingsView=id;heading.textContent=caption;page.setAttribute('aria-label',caption);
      backButton.setAttribute('aria-label',title());content.replaceChildren();
      const d=el('section',null,'wf-chat-settings-panel'),body=el('div',null,'wf-chat-settings-form');d.open=true;d.setAttribute('aria-label',caption);
      d.close=()=>{if(detail===d)home();};d.append(body);detail=d;content.append(d);content.scrollTop=0;heading.focus({preventScroll:true});
      return {d,body};
    }
    const dispose=()=>{disposed=true;close();};signal?.addEventListener('abort',dispose,{once:true});
    return Object.freeze({open,close,dialog,home,isOpen:()=>!!page,updateLanguage(){
      if(!page)return;
      if(detail){
        backButton.setAttribute('aria-label',title());
        if(page.dataset.settingsView==='language'&&root.WOWLanguage){
          heading.textContent=root.WOWLanguage.title();
          page.setAttribute('aria-label',heading.textContent);detail.setAttribute('aria-label',heading.textContent);
        }
      }
      else home();
    },dispose});
  }
  const mediaCopy={
    title:['Media auto-download','التنزيل التلقائي للوسائط','Otomatik medya indirme','Téléchargement automatique','Автозагрузка медиа'],
    summary:['Photos, video, audio and PDF','الصور والفيديو والصوت وملفات PDF','Fotoğraf, video, ses ve PDF','Photos, vidéos, audio et PDF','Фото, видео, аудио и PDF'],
    preview:['Preview only','معاينة فقط','Yalnızca önizleme','Aperçu uniquement','Только предпросмотр'],
    manual:['On tap','عند الضغط','Dokununca','Au toucher','По нажатию'],
    wifi:['Wi-Fi only','واي فاي فقط','Yalnızca Wi-Fi','Wi-Fi uniquement','Только Wi-Fi'],
    always:['Wi-Fi and mobile data','الواي فاي وبيانات الهاتف','Wi-Fi ve mobil veri','Wi-Fi et données mobiles','Wi-Fi и мобильная сеть'],
    detail:[
      'Visible messages only. Up to 2 MiB each and 8 MiB per chat session. Data Saver pauses automatic downloads. If Wi-Fi cannot be verified, tap to open.',
      'للرسائل الظاهرة فقط. حتى ٢ ميبي بايت للملف و٨ ميبي بايت لجلسة الدردشة. يوقف توفير البيانات التنزيل التلقائي. عند تعذّر تأكيد الواي فاي اضغط لفتح الملف.',
      'Yalnızca görünür mesajlar. Dosya başına 2 MiB, oturum başına 8 MiB. Veri tasarrufu otomatik indirmeyi duraklatır. Wi-Fi doğrulanamazsa açmak için dokunun.',
      'Messages visibles uniquement. 2 Mio par fichier, 8 Mio par session. L’économiseur de données interrompt les téléchargements automatiques. Si le Wi-Fi est inconnu, touchez pour ouvrir.',
      'Только видимые сообщения. До 2 МиБ на файл и 8 МиБ на сеанс. Экономия трафика приостанавливает загрузку. Если Wi-Fi не подтверждён, нажмите для открытия.'
    ],
    temporary:['Settings apply for this session only.','تسري الخيارات لهذه الجلسة فقط.','Ayarlar yalnızca bu oturum için geçerli.','Réglages valables pour cette session uniquement.','Настройки действуют только в этом сеансе.']
  };
  const safeTypes={
    image:['image/jpeg','image/png','image/webp','image/avif','image/gif'],
    video:['video/mp4','video/webm','video/quicktime'],
    audio:['audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav','audio/aac'],
    pdf:['application/pdf']
  };
  function media({api,storageKey,lang,t,active,main,signal,visible,query,load,redraw}){
    const C=root.WFFileCore,copy=C.translator(mediaCopy,lang);
    const modes={image:'preview',video:'preview',audio:'manual',pdf:'manual'};
    const choices=kind=>['image','video'].includes(kind)?['preview','manual','wifi','always']:['manual','wifi','always'];
    const ready=storageKey.then(key=>{
      if(!key||!active())return null;
      const name='wow_media_v1_'+key;
      try{
        const saved=JSON.parse(root.localStorage.getItem(name));
        for(const kind of Object.keys(modes))if(choices(kind).includes(saved?.[kind]))modes[kind]=saved[kind];
      }catch{/* A missing local preference never enables downloads. */}
      return name;
    });
    function settings(host){
      const body=C.el('details',null,'wf-chat-media-settings');
      body.append(C.el('summary',copy('title')),C.el('p',copy('summary'),'wf-chat-media-note'));host.prepend(body);
      ready.then(name=>{
        if(!active()||!body.isConnected)return;
        const fields=C.el('div',null,'wf-chat-media-options'),note=C.el('p',null,'wf-chat-media-note');
        note.setAttribute('role','status');
        for(const kind of Object.keys(modes)){
          const select=C.options(choices(kind).map(mode=>[mode,copy(mode)]),modes[kind]);
          select.dataset.mediaChoice=kind;
          select.onchange=()=>{
            if(!active()||!select.isConnected||!choices(kind).includes(select.value))return;
            modes[kind]=select.value;changed=true;stop();
            try{
              if(name)root.localStorage.setItem(name,JSON.stringify(modes));
              note.textContent=name?'':copy('temporary');
            }catch{note.textContent=copy('temporary');}
          };
          fields.append(C.field(kind==='pdf'?'PDF':t(kind),select));
        }
        body.append(fields,C.el('p',copy('detail'),'wf-chat-media-note'),note);
      });
    }
    let remaining=8*1024*1024,changed=false;
    const jobs=new Map(),running=new Map(),attempted=new Set();
    const connection=root.navigator.connection;
    const usable=job=>active()&&!main.inert&&!document.hidden&&job.target.isConnected&&job.shown&&visible(job.message);
    const allowed=({asset,expiresAt,deleted})=>{
      const mode=modes[asset.kind];
      return !expiresAt&&!deleted&&asset.source!=='files'&&safeTypes[asset.kind]?.includes(asset.mime)&&
        Number.isSafeInteger(asset.bytes)&&asset.bytes>0&&asset.bytes<=2*1024*1024&&
        root.navigator.onLine!==false&&!api.getSession()?.offlineVerified&&!api.isRevalidating?.()&&!connection?.saveData&&
        (mode==='always'||mode==='wifi'&&connection?.type==='wifi');
    };
    const token=m=>JSON.stringify([m.roomId,m.id,m.asset.id]);
    async function transfer(job){
      const {message:m,controller}=job,params=query(),id=token(m);
      const current=()=>!controller.signal.aborted&&usable(job)&&JSON.stringify(params)===JSON.stringify(query());
      const saved=await api.localChatMedia.get(m,params);
      if(!current())return;
      if(saved instanceof Blob&&saved.size)return saved;
      if(!allowed(m)||attempted.has(id)||m.asset.bytes>remaining||attempted.size>=48)return;
      // Require the same message on the authorized offline page before spending bytes.
      const page=await api.readCached('chat.feed',params);
      if(!current()||!allowed(m)||m.asset.bytes>remaining||attempted.size>=48||
        !page?.messages?.some(row=>row.roomId===m.roomId&&row.id===m.id&&row.asset?.id===m.asset.id&&!row.deleted&&!row.expiresAt))return;
      remaining-=m.asset.bytes;attempted.add(id);
      const blob=await load(m,controller.signal,()=>current()&&allowed(m));
      if(!blob||!current()||!allowed(m))return;
      await api.localChatMedia.put(m,params,blob);
      // The encrypted store verifies the signed digest. Only show the confirmed copy.
      if(current())return api.localChatMedia.get(m,params);
    }
    function pump(){
      for(const job of jobs.values()){
        if(running.size>=2)return;
        if(job.done||!usable(job))continue;
        const id=token(job.message);if(running.has(id))continue;
        job.done=true;job.controller=new AbortController();
        const task=transfer(job).catch(()=>null);
        running.set(id,task);
        task.then(blob=>{if(blob&&usable(job)&&!job.controller.signal.aborted)job.show?.(blob);})
          .finally(()=>{running.delete(id);pump();});
      }
    }
    function stop(){
      for(const job of jobs.values()){
        if(job.controller&&!job.controller.signal.aborted)job.controller.abort();
        job.done=false;
      }
    }
    const observer=root.IntersectionObserver&&new root.IntersectionObserver(entries=>{
      for(const entry of entries){
        const job=jobs.get(entry.target);if(!job)continue;
        job.shown=entry.isIntersecting&&entry.intersectionRatio>0;
        if(!job.shown&&job.controller&&!job.controller.signal.aborted){job.controller.abort();job.done=false;}
      }
      pump();
    });
    function reset(){observer?.disconnect();stop();jobs.clear();}
    function resume(){
      stop();
      if(main.inert||document.hidden||!active())return;
      if(changed){changed=false;redraw();}else pump();
    }
    const cover=new MutationObserver(resume);cover.observe(main,{attributes:true,attributeFilter:['inert']});
    document.addEventListener('visibilitychange',resume,{signal});
    root.addEventListener('offline',resume,{signal});root.addEventListener('online',resume,{signal});
    root.addEventListener('pagehide',stop,{signal});connection?.addEventListener?.('change',resume,{signal});
    signal.addEventListener('abort',()=>{cover.disconnect();reset();},{once:true});
    async function watch(target,message,show,preview){
      await ready;
      if(!active()||!target.isConnected)return;
      const mode=modes[message.asset.kind];
      if(mode==='preview'){preview?.();return;}
      if(!observer||!Object.hasOwn(modes,message.asset.kind)||message.expiresAt||mode==='manual'&&!show)return;
      jobs.set(target,{target,message,show});observer.observe(target);
    }
    return {settings,watch,reset,pending:m=>running.get(token(m))};
  }
  root.WFChatSettings=Object.freeze({create,media});
})(globalThis);
