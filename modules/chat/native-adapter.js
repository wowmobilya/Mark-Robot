/* Native Android presentation of the authenticated chat. The web workspace owns all writes. */
(function(root){
  'use strict';
  root.WFNativeChatAdapter={mount(context){
    const port=root.MarkNativeChatPort,doc=root.document;
    if(root.location.origin!=='https://markrobot.wowfurniture.com.tr'||root.top!==root||typeof port?.postMessage!=='function')return;
    const {app,page,feed,list,draft}=context,scope=root.crypto.randomUUID();
    let previous='',revision=1,mode='native',disposed=false,frame=0,sending=false;
    const publish=value=>{
      const raw=JSON.stringify(value);
      if(raw===previous)return;
      try{port.postMessage(raw);previous=raw;app.toggleAttribute('data-native-chat-presented',value.screen!=='hide');}catch(_){/* The web workspace remains usable if the host disconnects. */}
    };
    const hide=()=>publish({screen:'hide'});
    const surfaceVisible=()=>!disposed&&page?.classList.contains('active')&&!doc.hidden&&doc.documentElement.dataset.wfAccountState!=='locked'&&
      !context.covered()&&!doc.querySelector('dialog[open]')&&mode==='native';
    const visible=()=>surfaceVisible()&&context.authorized();
    const webThread=()=>!!context.room()&&(typeof root.MarkNativeRoomsOnly?.postMessage==='function'||
      /(?:^| )MarkRobotAndroid\//.test(root.navigator.userAgent)&&root.MarkNativeChatThreadSupported!==true);
    // The installed native inbox shows initials. Keep authorized photo-bearing lists
    // in the WebView so their existing scoped image loader also owns presentation.
    const webInbox=()=>!context.room()&&context.authorized()&&context.hasInboxPhotos();
    const webSurface=()=>webThread()||webInbox();
    const text=(node,selector,max)=>node.querySelector(selector)?.textContent?.trim().slice(0,max)||'';
    function items(thread){
      if(!thread)return Array.from(list.querySelectorAll('[data-room-id]')).slice(0,240).map(n=>({
        id:n.dataset.roomId,title:text(n,'.wf-chat-room-label strong',140),text:text(n,'.wf-chat-room-label small',190),
        time:text(n,'time',42),unread:text(n,'.wf-chat-badge',12),own:false}));
      // Read only rendered, permission-filtered text. Never expose asset URLs, location payloads or hidden production fields.
      return Array.from(feed.querySelectorAll('[data-timeline-key]')).slice(-120).map(n=>{
        const own=n.classList.contains('own'),m=context.message(n.dataset.msg),chip=n.querySelector('.wf-chat-call-chip');
        const row={id:n.dataset.timelineKey,own,title:'',text:'',time:text(n,'time',42),...messageFields(n)};
        if(chip){
          row.kind='call';row.text=[chip.querySelector('.wf-history-icon')?.getAttribute('aria-label'),text(chip,':scope > span:not(.wf-history-icon)',160)].filter(Boolean).join(' · ');
          row.time=text(chip,'small',100);return row;
        }
        if(n.classList.contains('system')){row.kind='event';row.text=text(n,'small',300);return row;}
        if(!own&&context.room()?.kind!=='direct'&&n.dataset.continuation!=='true')row.title=text(n,'.wf-chat-by b',140);
        const body=text(n,'.wf-chat-bubble > p,.wf-poll-question,.wf-chat-location-card strong,.wf-production-card > strong,.wf-production-card > p',1400);
        const asset=m?.asset,kind=asset&&({audio:'audio',image:'image',video:'video',pdf:'pdf'})[asset.kind];
        const name=asset?.name?.slice(0,190),description=asset?[kind==='pdf'?'PDF':context.t(kind||'files'),name].filter(Boolean).join(' · '):'';
        row.kind=asset?.kind||'message';row.text=[body,description].filter(Boolean).join(' · ')||text(n,'.wf-chat-file,.wf-chat-media-caption',300);
        return row;
      });
    }
    function messageFields(node){
      const m=context.message(node.dataset.msg),result={};
      if(m){
        result.messageId=m.id;result.myReaction=context.emoji(m.myReaction)?m.myReaction:null;
        result.reactions=Object.fromEntries(Object.entries(m.reactions||{}).filter(([emoji,count])=>context.emoji(emoji)&&Number.isSafeInteger(count)&&count>0));
      }
      if(node.classList.contains('own')&&node.dataset.receipt){result.receipt=node.dataset.receipt;result.receiptLabel=node.dataset.receiptLabel;}
      return result;
    }
    function publishCurrent(){
      if(!surfaceVisible()||webSurface()){hide();return;}
      // A same-identity foreground gate temporarily pauses actions; recheck on its settled event.
      if(context.checking())return;
      if(!context.canShowShell()){hide();return;}
      const room=context.room(),thread=!!room,loading=!context.authorized()||!context.loaded()||thread&&!context.feedReady();
      publish({screen:thread?'thread':'rooms',scope,roomId:room?.id||'',title:thread?context.name(room):context.t('rooms'),loading,loadingText:loading?context.loadingText():'',items:loading?[]:items(thread),
        replyTo:thread&&!loading?context.quote():null,draft:thread&&!loading&&context.draftReady?.()!==false?draft.value:'',revision,canSend:thread&&!loading&&!sending&&context.canCompose(),lang:context.language(),rtl:doc.documentElement.dir==='rtl',
        dark:doc.documentElement.dataset.theme==='dark',labels:{chats:context.t('rooms'),more:context.t('more'),send:context.t('send'),message:context.t('messageField'),back:context.t('back')}});
    }
    function schedule(){
      if(frame||disposed)return;
      frame=root.requestAnimationFrame(()=>{frame=0;publishCurrent();});
    }
    async function action(m){
      if(!m||typeof m!=='object'||m.scope!==scope||!visible()||webSurface()||m.roomId!==(context.room()?.id||''))return false;
      if(m.type==='room'&&!context.room()&&typeof m.id==='string'&&Array.from(list.querySelectorAll('[data-room-id]')).some(n=>n.dataset.roomId===m.id)){
        revision++;await context.open(m.id);
      }else if(m.type==='back'||m.type==='rooms'){
        revision++;if(context.room())context.leave();else if(m.type==='back')context.exit();
      }else if(m.type==='calls'||m.type==='more'){
        hide();mode='advanced';
        if(m.type==='calls')context.calls();else context.more();
        return true;
      }else if(m.type==='seen'){
        if(!context.room()||!context.feedReady()||m.revision!==revision||!Array.isArray(m.ids)||m.ids.length>120)return false;
        context.seen(m.ids.filter(id=>typeof id==='string'&&context.message(id)));
      }else if(m.type==='reply'||m.type==='react'||m.type==='cancelReply'){
        if(!context.room()||!context.canEdit()||m.revision!==revision)return false;
        if(m.type!=='react'&&context.draftReady?.()===false)return false;
        if(m.type==='cancelReply'){if(!context.quote())return false;revision++;context.cancelReply();}
        else{
          const msg=context.message(m.id);if(!msg)return false;
          if(m.type==='reply'){revision++;context.reply(msg);}
          else{if(!context.emoji(m.emoji))return false;await context.react(msg,m.emoji);}
        }
      }else if(m.type==='draft'||m.type==='send'){
        if(!context.room()||!context.canCompose()||sending||typeof m.text!=='string'||m.text.length>8000)return false;
        if(m.type==='send'){
          if(m.revision!==revision||!m.text.trim()||m.text!==draft.value)return false;
          revision++;sending=true;
          try{await context.send();}finally{sending=false;schedule();}
        }else if(draft.value!==m.text){draft.value=m.text;draft.dispatchEvent(new Event('input',{bubbles:true}));}
      }else return false;
      schedule();return true;
    }
    const publicApi=Object.freeze({action:m=>action(m).catch(()=>{schedule();return false;})});root.MarkNativeChat=publicApi;
    const observer=new MutationObserver(schedule);observer.observe(app,{subtree:true,childList:true,attributes:true,attributeFilter:['data-screen','data-call-history','hidden','open','disabled']});
    observer.observe(page,{attributes:true,attributeFilter:['class']});observer.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','dir','data-wf-account-state']});
    const check=()=>{if(!surfaceVisible()||!context.checking()&&!context.canShowShell())hide();else schedule();};
    doc.addEventListener('visibilitychange',check);root.addEventListener('wf-cloud-session-change',check);root.addEventListener('wf-account-access-change',check);
    const overlays=new MutationObserver(check);overlays.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['open']});
    app.addEventListener('input',schedule);schedule();
    return {webThread,presenting:()=>visible()&&!webSurface(),resume(){mode='native';previous='';schedule();},dispose(){disposed=true;hide();if(root.MarkNativeChat===publicApi)delete root.MarkNativeChat;
      root.cancelAnimationFrame(frame);observer.disconnect();overlays.disconnect();app.removeEventListener('input',schedule);
      doc.removeEventListener('visibilitychange',check);root.removeEventListener('wf-cloud-session-change',check);root.removeEventListener('wf-account-access-change',check);}};
  }};
})(globalThis);
