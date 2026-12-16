/* A contact has two authenticated participants. It never enters a team room. */
(function(root){
 'use strict';
 const doc=root.document;
 const labels={
  ar:['اتصال الإدارة','المؤسس','صاحب الشركة','مكالمة واردة','جارٍ الاتصال…','يرنّ…','جارٍ الربط…','الرد','رفض','إنهاء','الميكروفون','الكاميرا','مشاركة الشاشة','إيقاف المشاركة','تصغير','العودة إلى الاتصال','تعذّر الاتصال. تحقق من الشبكة وأذونات الصوت والفيديو.','إغلاق','مشغول الآن','جارٍ استعادة الاتصال…','مشاركة نافذة إدارة واو فقط','تعذّرت المشاركة. يمكنك متابعة المكالمة.','صوت','فيديو','تشغيل الصوت','انتهت المكالمة','توقّفت المشاركة'],
  en:['Management call','Founder','Company owner','Incoming call','Calling…','Ringing…','Connecting…','Answer','Decline','End','Microphone','Camera','Share screen','Stop sharing','Minimize','Return to call','Could not connect. Check your network and media permissions.','Close','Busy','Reconnecting…','Sharing only the WOW Management window','Sharing unavailable. Your call can continue.','Audio','Video','Play audio','Call ended','Sharing stopped'],
  tr:['Yönetim araması','Kurucu','Şirket sahibi','Gelen arama','Aranıyor…','Çalıyor…','Bağlanıyor…','Yanıtla','Reddet','Bitir','Mikrofon','Kamera','Ekranı paylaş','Paylaşımı durdur','Küçült','Aramaya dön','Bağlanılamadı. Ağ ve medya izinlerini kontrol edin.','Kapat','Meşgul','Yeniden bağlanıyor…','Yalnızca WOW Yönetim penceresi paylaşılıyor','Ekran paylaşılamadı. Aramaya devam edebilirsiniz.','Ses','Video','Sesi aç','Arama bitti','Paylaşım durdu'],
  fr:['Appel de gestion','Fondateur','Propriétaire','Appel entrant','Appel…','Sonnerie…','Connexion…','Répondre','Refuser','Raccrocher','Micro','Caméra','Partager l’écran','Arrêter le partage','Réduire','Revenir à l’appel','Vérifiez le réseau et les autorisations du micro et de la caméra.','Fermer','Occupé','Reconnexion…','Seule la fenêtre WOW Gestion est partagée','Partage indisponible. L’appel continue.','Audio','Vidéo','Activer le son','Appel terminé','Partage arrêté'],
  ru:['Связь с руководством','Основатель','Владелец компании','Входящий вызов','Вызов…','Идут гудки…','Соединение…','Ответить','Отклонить','Завершить','Микрофон','Камера','Показать экран','Остановить показ','Свернуть','К звонку','Проверьте сеть и разрешения микрофона и камеры.','Закрыть','Занято','Повторное подключение…','Показано только окно WOW Управление','Не удалось показать экран. Звонок продолжается.','Аудио','Видео','Включить звук','Вызов завершён','Показ остановлен']
 };
 const art={phone:'M5 3h4l2 5-2 2a14 14 0 0 0 5 5l2-2 5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2Z',end:'M2 15v-3C7 6 17 6 22 12v3l-5 1-1-4a14 14 0 0 0-8 0l-1 4Z',mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4',camera:'M3 6h12v12H3zM15 10l6-4v12l-6-4',screen:'M3 4h18v13H3zM12 17v4M8 21h8M9 11l3-3 3 3M12 8v6',down:'M5 9l7 7 7-7',play:'M6 4v16l13-8z'};
 const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
 const stop=s=>s?.getTracks().forEach(t=>t.stop());
 const node=(parent,name,cls,text)=>{const el=doc.createElement(name);el.className='wfc-'+cls;if(text)el.textContent=text;parent.append(el);return el;};
 function mount({request,scope,lang,founder}){
  const owner=scope(),t=labels[lang]||labels.en;
  if(!owner||typeof founder!=='boolean')return;
  let live=true,active=null,reading=false,timer,errors=0;
  const valid=()=>live&&owner===scope();
  const same=c=>active===c&&valid()&&!c.closed;
  const rpc=(name,data)=>valid()?request('founder.call.'+name,data):Promise.reject(Error('scope'));
  const address=company=>founder?{workspaceId:company}:{};
  function schedule(ms){clearTimeout(timer);if(live)timer=setTimeout(poll,ms);}
  function mark(c,method){
   if(!valid()||!uuid(c.id))return;
   rpc(method,{callId:c.id}).catch(()=>{});
  }
  function release(c){
   c.closed=true;clearInterval(c.clock);clearTimeout(c.limit);clearInterval(c.ring);
   c.tone?.close().catch(()=>{});c.tone=null;
   c.pc?.close();stop(c.stream);stop(c.share);c.share=null;
   c.preview.srcObject=c.video.srcObject=null;
   c.bridge?.stop();delete doc.documentElement.dataset.wfFounderShare;
   c.mini.remove();c.d.close();c.d.remove();
   if(active===c)active=null;
  }
  function end(c,action,reason){
   if(!c||active!==c)return;
   if(action)mark(c,action);
   release(c);
   if(valid()&&reason){
    const status=node(doc.body,'div','feedback',reason);
    status.setAttribute('role','status');setTimeout(()=>status.remove(),3500);
   }
   schedule(1700);
  }
  function fail(c,e){
   if(!same(c))return;
   end(c,c.id?(c.incoming&&!c.accepted?'reject':'hangup'):null,e?.code==='CALL_BUSY'||e?.status===409?t[18]:t[16]);
  }
  function ringing(c){
   if(root.WFAndroidEdition?.management||!root.AudioContext)return;
   try{
    const audio=c.tone=new AudioContext();
    const ping=()=>{
     if(!same(c)||audio.state!=='running'||doc.hidden)return;
     const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime;
     o.frequency.value=494;o.frequency.setValueAtTime(659,at+.18);o.connect(g);g.connect(audio.destination);
     g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(.06,at+.05);
     g.gain.exponentialRampToValueAtTime(.001,at+.56);o.start();o.stop(at+.6);
    };
    ping();c.ring=setInterval(ping,2450);
   }catch{/* System alert remains available. */}
  }
  function minimize(c){
   if(!same(c))return;
   c.mini.hidden=false;c.d.close();
   if(typeof c.mini.showPopover==='function'&&!c.mini.matches(':popover-open'))c.mini.showPopover();
  }
  function show(c){
   if(!same(c))return;
   if(typeof c.mini.hidePopover==='function'&&c.mini.matches(':popover-open'))c.mini.hidePopover();
   c.mini.hidden=true;
   if(!c.d.open)c.d.showModal();
  }
  function make(kind,workspaceId,incoming){
   root.dispatchEvent(new Event('wow-founder-call-open'));
   const c=active={kind,sequence:0,workspaceId,incoming,joined:false,accepted:false,closed:false};
   const d=c.d=node(doc.body,'dialog','surface');
   d.dataset.markCallActive='1';d.dir=lang==='ar'?'rtl':'ltr';d.lang=lang;d.setAttribute('aria-label',t[0]);d.dataset.phase=incoming?'incoming':'outgoing';
   const stage=node(d,'div','stage');
   const video=c.video=node(stage,'video','remote'),preview=c.preview=node(stage,'video','self');
   for(const track of [video,preview]){track.playsInline=true;track.autoplay=true;}
   preview.muted=true;video.hidden=preview.hidden=true;
   const bio=c.bio=node(stage,'div','bio');
   node(bio,'small','kicker',t[0]+' · '+t[kind==='video'?23:22]);
   c.face=node(bio,'span','face','W');c.name=node(bio,'strong','name',t[founder?2:1]);
   c.detail=node(bio,'span','detail');c.state=node(stage,'span','state',t[incoming?3:4]);c.state.setAttribute('role','status');
   c.info=node(stage,'span','info');c.info.setAttribute('aria-live','polite');
   const row=node(d,'div','row');
   const button=(label,icon,fn,cls=icon)=>{
    const b=node(row,'button',cls);b.type='button';b.dataset.command=cls;
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+art[icon]+'"/></svg>';
    node(b,'span','caption',label);b.onclick=()=>{if(same(c))fn(b);};return b;
   };
   c.play=button(t[24],'play',b=>video.play().then(()=>b.hidden=true).catch(()=>{}));c.play.hidden=true;
   c.answer=button(t[7],'phone',b=>{
    if(b.disabled||c.accepting)return;
    b.disabled=c.accepting=true;c.state.textContent=t[6];clearInterval(c.ring);c.tone?.close().catch(()=>{});c.tone=null;
    negotiate(c).catch(e=>fail(c,e));
   });c.answer.hidden=!incoming;
   c.mic=button(t[10],'mic',b=>toggle(c.stream.getAudioTracks()[0],b));
   c.camera=button(t[11],'camera',b=>{toggle(c.stream.getVideoTracks()[0],b);preview.hidden=!c.stream.getVideoTracks()[0].enabled;});
   c.screen=button(t[12],'screen',()=>share(c));
   c.down=button(t[14],'down',()=>minimize(c));
   for(const b of [c.mic,c.camera,c.screen,c.down])b.hidden=true;
   c.end=button(t[incoming?8:9],'end',()=>end(c,c.incoming&&!c.accepted?'reject':'hangup'));
   c.mini=node(doc.body,'div','mini');c.mini.hidden=true;
   c.mini.dir=d.dir;
   if(typeof c.mini.showPopover==='function')c.mini.setAttribute('popover','manual');
   const back=node(c.mini,'button','back',t[15]);back.onclick=()=>show(c);
   c.unshare=node(c.mini,'button','stop',t[13]);c.unshare.hidden=true;c.unshare.onclick=()=>stopShare(c);
   d.oncancel=e=>{e.preventDefault();if(c.joined)minimize(c);};
   c.limit=setTimeout(()=>end(c,c.id&&(!incoming||c.accepted)?'hangup':null,t[25]),50000);
   show(c);if(incoming)ringing(c);
   return c;
  }
  function identify(c,v){
   const name=(founder?v.ownerName:v.founderName)||t[founder?2:1];
   c.name.textContent=name;c.detail.textContent=founder?v.companyName:t[1];
   c.face.textContent=Array.from(name.trim())[0]||'W';
  }
  function toggle(track,b){if(track){track.enabled=!track.enabled;b.setAttribute('aria-pressed',String(!track.enabled));}}
  function connected(c){
   if(!same(c)||c.joined||!c.accepted||c.pc?.connectionState!=='connected')return;
   c.joined=true;clearTimeout(c.limit);c.d.dataset.phase='active';c.answer.hidden=true;
   c.end.lastElementChild.textContent=t[9];c.mic.hidden=c.down.hidden=false;
   c.camera.hidden=c.kind!=='video';
   c.screen.hidden=c.kind!=='video'||founder||!(root.WowSupportDisplay||navigator.mediaDevices?.getDisplayMedia);
   c.since=Date.now();c.state.textContent='00:00';
   c.clock=setInterval(()=>{
    if(!same(c)){end(c);return;}
    const n=Math.floor((Date.now()-c.since)/1000),pad=x=>String(x).padStart(2,'0');
    c.state.textContent=c.pc.connectionState==='connected'?pad(Math.floor(n/60))+':'+pad(n%60):t[19];
   },1000);
  }
  async function gathered(c){
   const pc=c.pc;
   if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
    const done=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',change);resolve();};
    const change=()=>{if(pc.iceGatheringState==='complete')done();};
    const timer=setTimeout(done,4700);pc.addEventListener('icegatheringstatechange',change);
   });
   if(!same(c)||!pc.localDescription?.sdp?.includes('a=candidate:'))throw Error('ICE');
   return pc.localDescription.sdp;
  }
  async function negotiate(c){
   const connection=await rpc('ice',address(c.workspaceId));
   if(!same(c)||doc.hidden)return end(c);
   if(!uuid(connection.workspaceId)||c.workspaceId&&connection.workspaceId!==c.workspaceId)throw Error('scope');
   c.workspaceId=connection.workspaceId;identify(c,connection);
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:c.kind==='video'?{width:{ideal:960},height:{ideal:540},facingMode:'user'}:false});
   if(!same(c)||doc.hidden){stop(stream);return end(c);}
   c.stream=stream;
   if(c.kind==='video'){c.preview.hidden=false;c.preview.srcObject=stream;}
   const pc=c.pc=new RTCPeerConnection({iceServers:connection.iceServers||[],iceTransportPolicy:connection.iceTransportPolicy||'all',bundlePolicy:'balanced'});
   const remote=new MediaStream();
   pc.ontrack=e=>{
    if(!same(c))return;
    remote.addTrack(e.track);
    c.video.srcObject=remote;
    if(e.track.kind==='video'){c.video.hidden=false;c.bio.hidden=true;}
    c.video.play().catch(()=>{if(same(c))c.play.hidden=false;});
   };
   pc.onconnectionstatechange=()=>{
    if(!same(c))return;
    if(pc.connectionState==='failed')return fail(c);
    connected(c);
   };
   if(c.incoming)await pc.setRemoteDescription({type:'offer',sdp:c.offer});
   for(const track of stream.getTracks()){
    const sender=pc.addTrack(track,stream);if(track.kind==='video')c.sender=sender;
   }
   await pc.setLocalDescription(c.incoming?await pc.createAnswer():await pc.createOffer());
   const sdp=await gathered(c);
   if(!same(c))return;
   const result=c.incoming?await rpc('accept',{callId:c.id,answer:sdp}):await rpc('start',{...address(c.workspaceId),kind:c.kind,requestId:crypto.randomUUID(),offer:sdp});
   const v=result.call;
   if(!uuid(v?.id)||v.workspaceId!==c.workspaceId||v.kind!==c.kind||v.outgoing!==!c.incoming||c.id&&v.id!==c.id)throw Error('scope');
   c.id=v.id;
   if(!same(c)){if(valid())mark(c,'hangup');return;}
   c.accepting=false;c.accepted=v.status==='active';
   c.state.textContent=t[c.accepted?6:5];c.answer.hidden=true;
   c.expires=Date.parse(v.expiresAt);connected(c);
   schedule(250);
  }
  async function start(kind,workspaceId){
   if(!valid()||doc.hidden||active||!['audio','video'].includes(kind)||founder&&!uuid(workspaceId)||!founder&&workspaceId)throw Error('scope');
   const c=make(kind,workspaceId,false);
   try{await negotiate(c);}catch(e){fail(c,e);}
  }
  function stopShare(c){
   c.sequence++;const source=c.share;c.share=null;
   delete doc.documentElement.dataset.wfFounderShare;
   c.bridge?.stop();c.bridge=null;
   stop(source);if(!same(c))return;
   c.screen.disabled=false;c.camera.disabled=false;c.unshare.hidden=true;
   c.screen.lastElementChild.textContent=t[12];c.screen.setAttribute('aria-pressed','false');c.info.textContent=t[26];
   if(source)c.sender.replaceTrack(c.stream.getVideoTracks()[0]).catch(()=>{if(same(c))c.info.textContent=t[21];});
  }
  async function share(c){
   if(!same(c)||!c.joined||founder||!c.sender||doc.hidden)return;
   if(c.share)return stopShare(c);
   if(c.screen.disabled)return;
   try{
    c.screen.disabled=true;
    const capture=++c.sequence;
    let stream;
    if(root.WowSupportDisplay){
     doc.documentElement.dataset.wfFounderShare=c.id;
     c.bridge=root.WFFounderDisplay.connect(c.id,()=>{if(c.sequence===capture)stopShare(c);},()=>same(c)&&c.kind==='video'&&c.pc?.connectionState==='connected'&&c.joined&&c.accepted&&c.sequence===capture);
     stream=await c.bridge.start();
    }else stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
    if(!same(c)||capture!==c.sequence||doc.hidden){stop(stream);stopShare(c);return;}
    const track=stream.getVideoTracks()[0];c.share=stream;track.contentHint='detail';
    track.onended=()=>{if(c.share===stream)stopShare(c);};
    await c.sender.replaceTrack(track);
    if(!same(c)||c.share!==stream)return;
    c.camera.disabled=true;c.unshare.hidden=false;c.screen.lastElementChild.textContent=t[13];
    c.screen.setAttribute('aria-pressed','true');c.info.textContent=c.bridge?t[20]:t[12];minimize(c);
   }catch(e){stopShare(c);if(same(c)&&e?.name!=='NotAllowedError')c.info.textContent=t[21];}
   finally{c.screen.disabled=false;}
  }
  async function poll(){
   if(!valid()){dispose();return;}
   if(reading)return;
   const c=active;
   if(!c&&(doc.hidden||navigator.onLine===false))return;
   reading=true;
   try{
    if(c&&(!c.id||c.accepting))return;
    const beat=!!c?.accepted;
    const result=await rpc(!c?'inbox':beat?'heartbeat':'status',c?{callId:c.id}:{});
    if(!valid()||active!==c)return;
    const v=result.call;errors=0;
    if(!c){
     if(!doc.hidden&&uuid(v?.id)&&uuid(v.workspaceId)&&v.outgoing===false&&v.fromFounder!==founder&&
        v.status==='ringing'&&['audio','video'].includes(v.kind)&&v.offer&&Date.parse(v.expiresAt)>Date.now()){
       const incoming=make(v.kind,v.workspaceId,true);
       incoming.id=v.id;incoming.offer=v.offer;incoming.expires=Date.parse(v.expiresAt);identify(incoming,v);
     }
     return;
    }
    if(!v||v.id!==c.id||v.workspaceId!==c.workspaceId||v.kind!==c.kind||v.outgoing!==!c.incoming||
       !['ringing','active'].includes(v.status))return end(c,null,t[25]);
    c.expires=Date.parse(v.expiresAt);
    if(v.status==='active'&&!c.accepted){
     if(c.accepting)return;
     if(c.incoming||!v.answer)return end(c);
     c.accepted=true;c.state.textContent=t[6];
     await c.pc.setRemoteDescription({type:'answer',sdp:v.answer});connected(c);
    }
   }catch(e){
    errors++;
    if(c&&same(c)&&([401,403,409].includes(e?.status)||['ACCESS_DENIED','SESSION_REVOKED'].includes(e?.code)||Date.now()>=c.expires||errors>=4))end(c,null,t[16]);
   }finally{
    reading=false;
    if(live&&(active||!doc.hidden))schedule(active?(active.accepted?6500:1250):Math.min(60000,6500*Math.pow(2,Math.min(errors,4))));
   }
  }
  function refresh(){
   if(!valid())return dispose();
   if(doc.hidden){if(active?.share||active?.bridge)stopShare(active);if(!active)clearTimeout(timer);return;}
   schedule(10);
  }
  function dispose(){
   if(!live)return;
   if(active){if(active.id&&active.accepted)mark(active,'hangup');release(active);}
   live=false;clearTimeout(timer);root.removeEventListener('pagehide',dispose);
  }
  root.addEventListener('pagehide',dispose);
  schedule(300);
  return Object.freeze({start,refresh,dispose});
 }
 root.WFFounderCalls=Object.freeze({mount});
})(window);
