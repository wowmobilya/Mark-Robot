/* One permission-bound entry to Mark Chat, using existing scoped notice/read state. */
(function(root){
  'use strict';
  const doc=root.document;if(!doc||root.WFChatEntry)return;
  const languages=['ar','en','tr','fr','ru'],copy={
    title:['مارك شات','Mark Chat','Mark Chat','Mark Chat','Марк Чат'],
    messages:['رسائل جديدة','New messages','Yeni mesajlar','Nouveaux messages','Новые сообщения'],
    alerts:['{n} تنبيهات جديدة','{n} new alerts','{n} yeni bildirim','{n} nouvelles alertes','Новых уведомлений: {n}'],
    missed:['مكالمة فائتة','Missed call','Cevapsız arama','Appel manqué','Пропущенный звонок']
  };
  const locale=()=>{const value=doc.documentElement.lang?.toLowerCase().split(/[-_]/)[0];return languages.includes(value)?value:'ar';};
  const text=key=>copy[key][languages.indexOf(locale())];
  const sessionKey=state=>JSON.stringify([state?.workspaceId||'',state?.currentAccount?.id||state?.userId||'',state?.sessionVersion??state?.currentAccount?.sessionVersion??0,state?.authGeneration??0]);
  const validId=value=>typeof value==='string'&&/^[1-9]\d{0,18}$/.test(value);
  const after=(value,prior)=>validId(value)&&(!validId(prior)||BigInt(value)>BigInt(prior));
  let button,label,badge,symbol,scope='',pushScope='',alive=true,busy=false,observer;
  const knownRooms=new Map(),readByRoom=new Map(),unsubscribes=[];
  function currentScope(){
    const access=root.WFAccountAccess,local=access?.service?.getSnapshot?.(),actor=local?.currentAccount||access?.actor?.();
    if(!actor?.id||actor.status&&actor.status!=='active'||!access?.can?.('chat.view'))return '';
    return JSON.stringify([actor.id,actor.sessionVersion??0,sessionKey(root.WFCloud?.getSnapshot?.())]);
  }
  function syncScope(){
    const next=currentScope();if(next!==scope){scope=next;pushScope='';knownRooms.clear();readByRoom.clear();}return next;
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
    path.setAttribute('d',missed?'M5 4 11 10 19 2M5 4v5m0-5h5M4 16a15 15 0 0 1 16 0l1 3-4 2-2-3H9l-2 3-4-2 1-3Z':'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H7l-4 2V7.5A5.5 5.5 0 0 1 8.5 2h4a8.5 8.5 0 0 1 8.5 9.5ZM7 8h9M7 12h6');
    svg.append(path);return svg;
  }
  function draw(){
    if(!alive||!button)return;syncScope();button.hidden=!scope;button.disabled=busy||!scope;
    button.closest('.navbar')?.classList.toggle('wf-chat-entry-visible',!!scope);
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
    const notice=unread?text('messages')+' · '+new Intl.NumberFormat(locale()).format(count):'';
    label.textContent=text('title');button.title=[text('title'),notice,missed?text('missed'):''].filter(Boolean).join(' · ');button.setAttribute('aria-label',button.title);
    button.dataset.unread=String(unread);button.dataset.missed=String(missed);
    const kind=missed?'missed':'chat';if(symbol.dataset.kind!==kind){symbol.dataset.kind=kind;symbol.replaceChildren(icon(missed));}
    badge.hidden=!unread;badge.dataset.dot=String(!count);badge.textContent=count?(count>99?'99+':new Intl.NumberFormat(locale()).format(count)):'';
  }
  async function open(){
    if(busy||!syncScope()||!root.WFModules?.open)return;const initial=scope;busy=true;draw();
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
  function start(){
    if(!alive||button)return;const host=doc.querySelector('.navbar .wf-header-controls');if(!host)return;
    button=doc.createElement('button');button.type='button';button.id='wfMarkChatButton';button.hidden=true;button.dataset.wfPermission='chat.view';
    symbol=doc.createElement('span');symbol.className='wf-chat-entry-icon';label=doc.createElement('span');label.className='wf-chat-entry-label';
    badge=doc.createElement('span');badge.className='wf-chat-entry-badge';badge.setAttribute('aria-hidden','true');badge.dir='ltr';badge.hidden=true;
    button.append(symbol,label,badge);button.addEventListener('click',()=>{open().catch(()=>{});});host.insertBefore(button,doc.getElementById('headerSettingsBtn'));
    syncScope();pushScope=scope;
    if(root.WFPush?.subscribe)unsubscribes.push(root.WFPush.subscribe(()=>{syncScope();pushScope=scope;draw();}));
    for(const source of [root.WFCloud,root.WFAccountAccess?.service])if(source?.subscribe)unsubscribes.push(source.subscribe(draw));
    for(const event of ['wf-cloud-session-change','wf-account-access-change'])root.addEventListener(event,draw);
    observer=new MutationObserver(draw);observer.observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
    Promise.allSettled([root.WFAccountAccess?.ready,root.WFPush?.ready]).then(()=>{syncScope();pushScope=scope;draw();});draw();
  }
  root.WFChatEntry=Object.freeze({updateRooms,acknowledgeRead,refresh:draw,dispose(){
    alive=false;observer?.disconnect();for(const off of unsubscribes)off?.();for(const event of ['wf-cloud-session-change','wf-account-access-change'])root.removeEventListener(event,draw);
    button?.closest('.navbar')?.classList.remove('wf-chat-entry-visible');button?.remove();knownRooms.clear();readByRoom.clear();
  }});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(globalThis);
