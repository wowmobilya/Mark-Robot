/* One permission-bound entry to Mark Chat, using existing scoped notice/read state. */
(function(root){
  'use strict';
  const doc=root.document;if(!doc||root.WFChatEntry||root.WFAndroidEdition?.management)return;
  // Shared accounts and notifications stay connected. Conversations belong
  // to the standalone app, so do not attach a launcher to either business app.
  if(['accounting','showroom'].includes(root.WFBusinessApp)){
    doc.getElementById('wfMarkChatButton')?.remove();
    return;
  }
  const languages=['ar','en','tr','fr','ru'],copy={
    title:['مارك شات','Mark Chat','Mark Chat','Mark Chat','Марк Чат'],
    messages:['رسائل جديدة','New messages','Yeni mesajlar','Nouveaux messages','Новые сообщения'],
    alerts:['{n} تنبيهات جديدة','{n} new alerts','{n} yeni bildirim','{n} nouvelles alertes','Новых уведомлений: {n}'],
    missed:['مكالمة فائتة','Missed call','Cevapsız arama','Appel manqué','Пропущенный звонок']
  };
  root.WOWChatBrand?.localize?.(copy);
  const locale=()=>{const value=doc.documentElement.lang?.toLowerCase().split(/[-_]/)[0];return languages.includes(value)?value:'ar';};
  const text=key=>copy[key][languages.indexOf(locale())];
  const sessionKey=state=>JSON.stringify([state?.workspaceId||'',state?.currentAccount?.id||state?.userId||'',state?.sessionVersion??state?.currentAccount?.sessionVersion??0,state?.authGeneration??0]);
  const validId=value=>typeof value==='string'&&/^[1-9]\d{0,18}$/.test(value);
  const roomId=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  const after=(value,prior)=>validId(value)&&(!validId(prior)||BigInt(value)>BigInt(prior));
  const messageKey=(room,message)=>room+':'+message;
  const callKey=id=>'call:'+id;
  const previewText=(value,limit)=>typeof value==='string'?Array.from(value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()).slice(0,limit).join(''):'';
  const maxMessageId=9223372036854775807n;
  let button,label,badge,symbol,missedBadge,header,homeTools,dashboard,scope='',pushScope='',alive=true,busy=false,observer,layoutObserver;
  let incomingCall,foregroundMessage,messagePreview,displayed,roomTimer,expiryTimer,roomRequest,openingAlert,scopeEpoch=0;
  const knownRooms=new Map(),readByRoom=new Map(),unsubscribes=[];
  const dismissed=new Set();
  const openingChat=()=>busy||!!openingAlert;
  function currentScope(){
    const access=root.WFAccountAccess,local=access?.service?.getSnapshot?.(),actor=local?.currentAccount||access?.actor?.();
    const accountState=doc.documentElement.dataset.wfAccountState;
    if(accountState==='checking'||accountState==='locked'||!actor?.id||actor.status&&actor.status!=='active'||!access?.can?.('chat.view'))return '';
    return JSON.stringify([actor.id,actor.sessionVersion??0,sessionKey(root.WFCloud?.getSnapshot?.())]);
  }
  function syncScope(){
    const next=currentScope();
    if(next!==scope){
      scope=next;scopeEpoch++;pushScope='';knownRooms.clear();readByRoom.clear();dismissed.clear();
      incomingCall=foregroundMessage=messagePreview=openingAlert=null;
    }
    return next;
  }
  function accepts(session){return alive&&!!syncScope()&&!!session?.currentAccount?.id&&sessionKey(session)===sessionKey(root.WFCloud?.getSnapshot?.());}
  function notices(){
    const state=root.WFPush?.getSnapshot?.();if(!scope||pushScope!==scope||!state?.bound)return [];
    return (state.entries||[]).filter(item=>item.route==='chat'&&!item.read&&['chat','call.missed'].includes(item.kind)&&
      (item.kind!=='chat'||after(item.params?.messageId,readByRoom.get(item.params?.roomId))));
  }
  function icon(missed){
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),path=doc.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',missed?'M6 4 11 9 19 3M6 4v4m0-4h4M4 15a15 15 0 0 1 16 0l1 3-4 2-2-3H9l-2 3-4-2 1-3Z':'M3.1 21v-9.6c0-3.5 2.45-6.2 5.9-6.2h6.2a5.65 5.65 0 0 1 5.7 5.65v2.62a5.65 5.65 0 0 1-5.7 5.65H7L3.1 21Z');
    svg.append(path);
    if(!missed){
      const facade=doc.createElementNS(svg.namespaceURI,'path');
      facade.setAttribute('data-mark-chat-company','');
      facade.setAttribute('d','M8.95 5.2V2.15h6.1V5.2M11.35 3.65h1.3');
      svg.append(facade);
      for(const x of [8.4,15.4]){
        const eye=doc.createElementNS(svg.namespaceURI,'g');
        eye.setAttribute('transform',`translate(${x} 11) scale(.044)`);
        eye.setAttribute('data-mark-chat-eye','');
        for(const [tag,attributes] of [
          ['path',{d:'M-29-70Q0-80 29-70',fill:'none','stroke-width':15}],
          ['ellipse',{rx:34,ry:50,fill:'currentColor',stroke:'none'}],
          ['ellipse',{cx:-10,cy:-18,rx:10,ry:13,fill:'var(--card,#fff)',stroke:'none'}],
          ['circle',{cx:13,cy:19,r:5,fill:'var(--card,#fff)',stroke:'none'}],
        ]){
          const detail=doc.createElementNS(svg.namespaceURI,tag);
          for(const [key,value] of Object.entries(attributes))detail.setAttribute(key,value);
          eye.append(detail);
        }
        svg.append(eye);
      }
      const smile=doc.createElementNS(svg.namespaceURI,'path');
      smile.setAttribute('data-mark-chat-smile','');
      smile.setAttribute('d','M8.6 14.35c2.25 1.12 4.65 1.22 6.86-.32-.2 2.08-1.64 3.42-3.43 3.42-1.66 0-2.92-1.14-3.43-3.1Z');
      smile.setAttribute('fill','currentColor');
      smile.setAttribute('stroke','none');
      svg.append(smile);
    }
    return svg;
  }
  function onHome(){
    const host=homeTools?.closest('.wf-greeting-flip');
    return !!(host&&!host.hidden&&!host.classList.contains('dashboard-off')&&dashboard?.classList.contains('active'));
  }
  function homeAuthorized(){
    const moduleCan=root.WFModules?.can;
    return alive&&!!scope&&onHome()&&!doc.hidden&&doc.documentElement.dataset.wfAccountState==='ready'&&
      root.WFAccountAccess?.isRevalidating?.()!==true&&root.WFCloud?.getSnapshot?.()?.authenticated===true&&
      (!moduleCan||moduleCan('chat.view')===true);
  }
  function checkHome(expected,epoch){
    if(epoch!==scopeEpoch||expected!==currentScope()||!homeAuthorized())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',local:true});
  }
  function rememberDismissal(id){
    dismissed.add(id);if(dismissed.size>80)dismissed.delete(dismissed.values().next().value);
  }
  function messageCandidate(entries){
    let candidate=foregroundMessage;
    for(const item of entries){
      const room=item.params?.roomId,id=item.params?.messageId;
      if(item.kind!=='chat'||!roomId(room)||!validId(id)||BigInt(id)>maxMessageId||!after(id,candidate?.messageId))continue;
      candidate={key:messageKey(room,id),roomId:room,messageId:id,eventId:item.eventId};
    }
    if(candidate&&(dismissed.has(candidate.key)||!after(candidate.messageId,readByRoom.get(candidate.roomId))))return null;
    return candidate;
  }
  function prepareMessage(candidate){
    if(!root.WFCloud?.request||messagePreview?.key===candidate.key)return;
    const expected=scope,epoch=scopeEpoch,preview={key:candidate.key,value:null};messagePreview=preview;
    const next=BigInt(candidate.messageId)+1n;
    root.WFCloud.request('chat.feed',{roomId:candidate.roomId,before:next<=maxMessageId?String(next):null},
      {assertAuthorized:()=>checkHome(expected,epoch)}).then(result=>{
      if(epoch!==scopeEpoch||expected!==currentScope()||messagePreview!==preview||!homeAuthorized())return;
      const message=result?.messages?.find(row=>row.id===candidate.messageId&&row.roomId===candidate.roomId);
      const member=root.WFCloud.getSnapshot()?.userId;
      const expiresAt=message?.expiresAt?Date.parse(message.expiresAt):Infinity;
      if(!message||message.deleted||message.event||message.authorId===member||!(expiresAt>Date.now())){rememberDismissal(candidate.key);return;}
      const name=previewText(message.author,80);
      // Production objects may include private, structured data only the authorized chat view can display.
      const excerpt=message.production?'':previewText(message.text,140);
      preview.value={name,excerpt,expiresAt};
    }).catch(()=>{
      if(expected===currentScope()&&messagePreview===preview&&homeAuthorized())rememberDismissal(candidate.key);
    }).finally(()=>{if(expected===scope&&messagePreview===preview)draw();});
  }
  function drawHomeAlert(entries){
    const ui=root.WFHomeQuickTools;
    if(!ui)return;
    clearTimeout(expiryTimer);displayed=null;
    if(homeAuthorized()&&!root.WFManagementDashboard){
      const now=Date.now();
      if(incomingCall?.expiresAt>now&&!dismissed.has(incomingCall.key))displayed=incomingCall;
      else{
        const candidate=messageCandidate(entries);
        if(candidate){
          prepareMessage(candidate);
          if(messagePreview?.key===candidate.key&&messagePreview.value?.expiresAt>now)
            displayed={...candidate,...messagePreview.value,kind:'message'};
        }
      }
      if(Number.isFinite(displayed?.expiresAt))expiryTimer=setTimeout(draw,Math.min(2147483647,Math.max(1,displayed.expiresAt-now)));
    }else messagePreview=null;
    ui.showAlert(displayed?{kind:displayed.kind,name:displayed.name,excerpt:displayed.excerpt,
      busy:openingChat(),open:openHomeAlert,dismiss:dismissHomeAlert}:null);
  }
  async function openHomeAlert(){
    const entry=displayed,expected=scope,epoch=scopeEpoch;
    if(!entry||openingChat()||!homeAuthorized()||expected!==currentScope())return;
    openingAlert=entry.key;draw();
    try{
      let opened=false;
      if(entry.eventId&&root.WFPush?.openEntry)opened=await root.WFPush.openEntry(entry.eventId);
      else if(root.WFModules?.open){
        const target=entry.kind==='message'?{roomId:entry.roomId,messageId:entry.messageId}:{roomId:entry.roomId,callId:entry.callId};
        opened=(await root.WFModules.open('chat',target))!==false;
      }
      if(opened&&epoch===scopeEpoch&&expected===currentScope())rememberDismissal(entry.key);
    }finally{if(epoch===scopeEpoch&&expected===scope){openingAlert=null;draw();}}
  }
  function dismissHomeAlert(){
    if(displayed&&homeAuthorized()&&scope===currentScope()){rememberDismissal(displayed.key);draw();}
  }
  function updateIncomingCall(session,call){
    if(!accepts(session))return;
    const person=call?.participants?.find(p=>p.id===call.callerId);
    const expiresAt=Date.parse(call?.expiresAt);
    const next=roomId(call?.id)&&roomId(call?.roomId)&&['audio','video'].includes(call.kind)&&['ringing','active'].includes(call.status)&&
      roomId(call.callerId)&&call.callerId!==session.userId&&
      call.participants?.some(p=>p.id===session.userId&&p.status==='invited')&&expiresAt>Date.now()?
      {key:callKey(call.id),roomId:call.roomId,callId:call.id,kind:call.kind,name:previewText(person?.name,80),expiresAt}:null;
    if(next?.key!==incomingCall?.key||next?.expiresAt!==incomingCall?.expiresAt||next?.name!==incomingCall?.name||next?.kind!==incomingCall?.kind){
      incomingCall=next;draw();
    }
    return !!(next&&!root.WFManagementDashboard&&homeAuthorized()&&root.WFHomeQuickTools);
  }
  function needsForegroundRooms(){
    const push=root.WFPush?.getSnapshot?.();
    return homeAuthorized()&&!!root.WFCloud?.request&&(!push?.bound||push.nativeRingtone===true);
  }
  function scheduleRooms(delay=4500){
    if(!needsForegroundRooms()){clearTimeout(roomTimer);roomTimer=null;return;}
    if(roomTimer||roomRequest)return;
    roomTimer=setTimeout(async()=>{
      roomTimer=null;if(!needsForegroundRooms())return;
      const expected=scope,epoch=scopeEpoch,request={};roomRequest=request;
      try{
        const result=await root.WFCloud.request('chat.rooms',{}, {assertAuthorized:()=>checkHome(expected,epoch)});
        if(epoch!==scopeEpoch||expected!==currentScope()||!needsForegroundRooms())return;
        const now=Date.now();let newest=null;
        for(const room of result?.rooms||[]){
          const last=room.last;
          if(!roomId(room.id)||!validId(last?.id)||BigInt(last.id)>maxMessageId)continue;
          if(!Number(room.unread)&&after(last.id,readByRoom.get(room.id)))readByRoom.set(room.id,last.id);
          const key=messageKey(room.id,last.id),received=Date.parse(last.at);
          if(!room.muted&&!room.archived&&Number(room.unread)>0&&last.incoming===true&&
            (!last.expiresAt||Date.parse(last.expiresAt)>now)&&after(last.id,readByRoom.get(room.id))&&
            (key===foregroundMessage?.key||received<=now+10000&&now-received<=120000)&&after(last.id,newest?.messageId))
            newest={key,roomId:room.id,messageId:last.id};
        }
        foregroundMessage=newest;
      }catch{
        if(epoch===scopeEpoch&&expected===scope)foregroundMessage=null;
      }finally{
        if(roomRequest===request)roomRequest=null;
        scheduleRooms(18000);draw();
      }
    },delay);
  }
  function draw(){
    if(!alive||!button)return;
    syncScope();
    button.toggleAttribute('hidden',!scope);
    button.toggleAttribute('disabled',openingChat()||!scope);
    const atHome=onHome();
    if(atHome&&button.parentNode!==homeTools)homeTools.insertBefore(button,homeTools.querySelector('[data-quick-route="mark-designer"]'));
    else if(!atHome&&button.parentNode!==header)placeInHeader();
    header.closest('.navbar')?.classList.toggle('wf-chat-entry-visible',!!scope&&!atHome);
    const entries=notices(),missed=entries.some(item=>item.kind==='call.missed');
    let count=0;
    for(const room of knownRooms.values()){
      if(!room.lastId||after(room.lastId,readByRoom.get(room.id)))count+=room.unread;
    }
    const newer=new Set();
    for(const item of entries){
      if(item.kind!=='chat')continue;
      const {roomId,messageId}=item.params||{};
      const room=knownRooms.get(roomId);
      if(!room||!room.lastId||after(messageId,room.lastId))newer.add(roomId+':'+messageId);
    }
    count+=newer.size;
    const unread=count>0;
    const notice=unread?text('messages')+' · '+new Intl.NumberFormat(locale(),{numberingSystem:'latn'}).format(count):'';
    const title=text('title');if(label.textContent!==title)label.textContent=title;
    button.setAttribute('aria-label',[title,notice,missed?text('missed'):''].filter(Boolean).join(' · '));
    if(atHome)button.removeAttribute('title');else button.title=button.getAttribute('aria-label');
    button.dataset.unread=String(unread);button.dataset.missed=String(missed);
    missedBadge.hidden=!missed;
    badge.hidden=!unread;badge.dataset.dot=String(!count);badge.textContent=count?(count>99?'99+':new Intl.NumberFormat(locale(),{numberingSystem:'latn'}).format(count)):'';
    drawHomeAlert(entries);scheduleRooms();
  }
  async function open(){
    if(openingChat()||!syncScope()||!root.WFModules?.open)return;const initial=scope;busy=true;draw();
    try{
      const missed=notices().find(item=>item.kind==='call.missed');
      if(missed&&root.WFPush?.openEntry){const opened=await root.WFPush.openEntry(missed.eventId);if(opened)return;}
      if(initial===currentScope())await root.WFModules.open('chat');
    }finally{busy=false;draw();}
  }
  function updateRooms(session,rooms){
    if(!accepts(session))return;knownRooms.clear();
    for(const room of rooms||[]){
      if(typeof room.id!=='string')continue;const lastId=validId(room.last?.id)?room.last.id:'';
      knownRooms.set(room.id,{id:room.id,lastId,unread:Math.max(0,Math.floor(Number(room.unread)||0))});
      if(!Number(room.unread)&&after(lastId,readByRoom.get(room.id)))readByRoom.set(room.id,lastId);
    }
    draw();
  }
  function acknowledgeRead(session,roomId,messageId){
    if(!accepts(session)||!validId(messageId))return;
    if(after(messageId,readByRoom.get(roomId)))readByRoom.set(roomId,messageId);draw();
  }
  function placeInHeader(){
    const settings=doc.getElementById('headerSettingsBtn');
    header.insertBefore(button,settings?.parentNode===header?settings:null);
  }
  function start(){
    if(!alive||button)return;header=doc.querySelector('.navbar .wf-header-controls');if(!header)return;
    homeTools=doc.getElementById('wfHomeQuickTools');dashboard=homeTools?.closest('#page-dashboard');
    // Home declares its centre button before layout. This controller alone owns its
    // visibility so the deferred general account-control scan cannot flash an empty slot.
    button=homeTools?.querySelector('#wfMarkChatButton')||doc.createElement('button');
    button.type='button';button.id='wfMarkChatButton';button.hidden=true;
    symbol=doc.createElement('span');symbol.className='wf-chat-entry-icon';label=doc.createElement('span');label.className='wf-chat-entry-label';
    symbol.dataset.markMascot='chat';
    const description=doc.createElement('span');description.className='wf-quick-tool-copy';
    description.append(label);button.dataset.quickDescription='chat';
    badge=doc.createElement('span');badge.className='wf-chat-entry-badge';badge.setAttribute('aria-hidden','true');badge.dir='ltr';badge.hidden=true;
    missedBadge=doc.createElement('span');missedBadge.className='wf-chat-entry-missed';missedBadge.setAttribute('aria-hidden','true');missedBadge.hidden=true;
    const artwork=root.WFMarkSectionIcons?.artwork?.('chat')&&root.WFMarkSectionIcons.svg('chat');
    if(root.WOWChatBrand?.icon){
      const logo=doc.createElement('img');logo.src=root.WOWChatBrand.icon;logo.alt='';logo.width=24;logo.height=24;symbol.append(logo);
    }else if(artwork)symbol.innerHTML=artwork;else symbol.append(icon(false));
    missedBadge.append(icon(true));
    button.append(symbol,description,badge,missedBadge);button.addEventListener('click',()=>{open().catch(()=>{});});
    syncScope();pushScope=scope;
    if(root.WFPush?.subscribe)unsubscribes.push(root.WFPush.subscribe(()=>{syncScope();pushScope=scope;draw();}));
    for(const source of [root.WFCloud,root.WFAccountAccess?.service])if(source?.subscribe)unsubscribes.push(source.subscribe(draw));
    for(const event of ['wf-cloud-session-change','wf-account-access-change'])root.addEventListener(event,draw);
    observer=new MutationObserver(draw);observer.observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
    if(dashboard){
      layoutObserver=new MutationObserver(draw);layoutObserver.observe(dashboard,{attributes:true,attributeFilter:['class']});
      root.addEventListener('wf-home-layout-change',draw);
    }
    doc.addEventListener('visibilitychange',draw);
    Promise.allSettled([root.WFAccountAccess?.ready,root.WFPush?.ready]).then(()=>{syncScope();pushScope=scope;draw();});draw();
  }
  root.WFChatEntry=Object.freeze({updateRooms,acknowledgeRead,updateIncomingCall,refresh:draw,dispose(){
    alive=false;observer?.disconnect();layoutObserver?.disconnect();root.removeEventListener('wf-home-layout-change',draw);
    doc.removeEventListener('visibilitychange',draw);clearTimeout(roomTimer);clearTimeout(expiryTimer);root.WFHomeQuickTools?.showAlert(null);
    for(const off of unsubscribes)off?.();for(const event of ['wf-cloud-session-change','wf-account-access-change'])root.removeEventListener(event,draw);
    header?.closest('.navbar')?.classList.remove('wf-chat-entry-visible');button?.remove();knownRooms.clear();readByRoom.clear();
  }});
  if(doc.readyState==='loading'&&!(doc.getElementById('wfHomeQuickTools')&&doc.querySelector('.navbar .wf-header-controls')))doc.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(globalThis);
