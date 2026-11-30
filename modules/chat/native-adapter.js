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
      try{port.postMessage(raw);previous=raw;}catch(_){/* The web workspace remains usable if the host disconnects. */}
    };
    const hide=()=>publish({screen:'hide'});
    const surfaceVisible=()=>!disposed&&page?.classList.contains('active')&&!doc.hidden&&doc.documentElement.dataset.wfAccountState!=='locked'&&
      !context.covered()&&!doc.querySelector('dialog[open]')&&mode==='native';
    const visible=()=>surfaceVisible()&&context.authorized();
    const text=(node,selector,max)=>node.querySelector(selector)?.textContent?.trim().slice(0,max)||'';
    function items(thread){
      if(!thread)return Array.from(list.querySelectorAll('[data-room-id]')).slice(0,240).map(n=>({
        id:n.dataset.roomId,title:text(n,'.wf-chat-room-label strong',140),text:text(n,'.wf-chat-room-label small',190),
        time:text(n,'time',42),unread:text(n,'.wf-chat-badge',12),own:false}));
      // Read only rendered, permission-filtered text. Never expose asset URLs, location payloads or hidden production fields.
      return Array.from(feed.querySelectorAll('[data-timeline-key]')).slice(-120).map(n=>({
        id:n.dataset.timelineKey,title:text(n,'.wf-chat-by b',140),own:n.classList.contains('own'),
        text:text(n,'.wf-chat-bubble > p',1400)||text(n,'.wf-chat-media-caption,.wf-chat-file,.wf-chat-bubble .wf-chat-poll-question',300)||
          (n.classList.contains('system')?text(n,'small',300):context.t('attachment')),
        time:text(n,'time',42)||text(n,'.wf-chat-bubble > small',100)}));
    }
    function publishCurrent(){
      if(!surfaceVisible()){hide();return;}
      // A same-identity foreground gate temporarily pauses actions; recheck on its settled event.
      if(context.checking())return;
      if(!context.canShowShell()){hide();return;}
      const room=context.room(),thread=!!room,loading=!context.authorized()||!context.loaded()||thread&&!context.feedReady();
      publish({screen:thread?'thread':'rooms',scope,roomId:room?.id||'',title:thread?context.name(room):context.t('rooms'),loading,loadingText:loading?context.loadingText():'',items:loading?[]:items(thread),
        draft:thread&&!loading?draft.value:'',revision,canSend:thread&&!loading&&!sending&&context.canCompose(),lang:context.language(),rtl:doc.documentElement.dir==='rtl',
        dark:doc.documentElement.dataset.theme==='dark',labels:{chats:context.t('rooms'),more:context.t('more'),send:context.t('send'),message:context.t('messageField'),back:context.t('back')}});
    }
    function schedule(){
      if(frame||disposed)return;
      frame=root.requestAnimationFrame(()=>{frame=0;publishCurrent();});
    }
    async function action(m){
      if(!m||typeof m!=='object'||m.scope!==scope||!visible()||m.roomId!==(context.room()?.id||''))return false;
      if(m.type==='room'&&!context.room()&&typeof m.id==='string'&&Array.from(list.querySelectorAll('[data-room-id]')).some(n=>n.dataset.roomId===m.id)){
        revision++;await context.open(m.id);
      }else if(m.type==='back'||m.type==='rooms'){
        revision++;if(context.room())context.leave();else if(m.type==='back')context.exit();
      }else if(m.type==='calls'||m.type==='more'){
        hide();mode='advanced';
        if(m.type==='calls')context.calls();else context.more();
        return true;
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
    return {resume(){mode='native';previous='';schedule();},dispose(){disposed=true;hide();if(root.MarkNativeChat===publicApi)delete root.MarkNativeChat;
      root.cancelAnimationFrame(frame);observer.disconnect();overlays.disconnect();app.removeEventListener('input',schedule);
      doc.removeEventListener('visibilitychange',check);root.removeEventListener('wf-cloud-session-change',check);root.removeEventListener('wf-account-access-change',check);}};
  }};
})(globalThis);
