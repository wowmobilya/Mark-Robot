import {callTag} from '../../_shared/turn-usage.mjs';
import {arrayOf,bool,choice,context,demand,integer,name,privateActions,short,uuid} from './files.mjs';
import {createProductionActions,normalizeProductionRef} from './chat-production.mjs';
import {chatParts} from './chat-parts.mjs';
import {projectDelta} from './delta.mjs';

const bigint=(value,allowZero=false)=>{
  demand(typeof value==='string'&&/^(?:0|[1-9][0-9]{0,18})$/.test(value)&&(value!=='0'||allowZero)&&BigInt(value)<=9223372036854775807n);
  return value;
};
const id=value=>bigint(value);
const draftGuard=body=>Object.hasOwn(body,'draftRevision')
  ? {draftRevision:body.draftRevision===null?null:bigint(body.draftRevision,true),
    ...(body.draftRevision!==null&&Object.hasOwn(body,'draftWriteId')?{draftWriteId:uuid(body.draftWriteId)}:{})} : {};
function chosenMentions(body){
  const ids=Object.hasOwn(body,'mentionIds')?arrayOf(body.mentionIds,uuid,99):null;
  if(!Object.hasOwn(body,'mentionTargets'))return ids?{mentionIds:ids}:{};
  const targets=body.mentionTargets;
  demand(Array.isArray(targets)&&targets.length>0&&targets.length<=99,'INVALID_MENTION');
  const mentionTargets=targets.map(target=>{
    demand(target&&typeof target==='object'&&Object.keys(target).length===2&&
      typeof target.username==='string'&&/^[\p{L}\p{N}_.@-]{3,64}$/u.test(target.username),'INVALID_MENTION');
    return {id:uuid(target.id),username:target.username};
  });
  const selected=new Set(mentionTargets.map(target=>target.id));
  demand(selected.size===mentionTargets.length&&(!ids||ids.length===selected.size&&ids.every(id=>selected.has(id))),'INVALID_MENTION');
  return {mentionIds:ids||[...selected],mentionTargets};
}
const optional=(value,fn)=>value==null?null:fn(value);
const emoji=value=>short(value??'',16,true);
const reactions=['👍','❤️','😂','😮','😢','🙏','🎉','🔥','👏','👎',''];
export function turnConfiguration(voiceTurn={}){
    const urlText=typeof voiceTurn.urls==='string'?voiceTurn.urls:voiceTurn.url||'';
    const urls=String(urlText).split(',').map(s=>s.trim()).filter(s=>
      /^turns?:[A-Za-z0-9.-]+(?::[0-9]{2,5})?(?:\?transport=(?:udp|tcp))?$/.test(s)).slice(0,4);
    const secret=voiceTurn.secret;
    const sharedSecret=typeof secret==='string'&&secret.length>=32&&secret.length<=512?secret:null;
    const {cloudflareKeyId,cloudflareToken}=voiceTurn;
    const managed=typeof cloudflareKeyId==='string'&&/^[a-f0-9]{32}$/i.test(cloudflareKeyId)&&
      typeof cloudflareToken==='string'&&/^[A-Za-z0-9._~-]{32,512}$/.test(cloudflareToken);
    return {urls,secret:sharedSecret,managed,configured:managed||!!(urls.length&&sharedSecret)};
}
const relayLifetime=7200;
async function managedRelay(voiceTurn,fetchImpl,callKind){
  // Only the joined participant receives the ephemeral credentials. Never return a provider error body.
  const endpoint='https://rtc.live.cloudflare.com/v1/turn/keys/'+voiceTurn.cloudflareKeyId+'/credentials/generate-ice-servers';
  try{
    const response=await fetchImpl(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(4000),
      headers:{Authorization:'Bearer '+voiceTurn.cloudflareToken,'Content-Type':'application/json'},
      body:JSON.stringify({ttl:relayLifetime,customIdentifier:callTag(callKind)})});
    if(!response.ok)return [];
    const {iceServers}=await response.json();
    if(!Array.isArray(iceServers))return [];
    return iceServers.slice(0,8).flatMap(server=>{
      const {username,credential}=server||{};
      if(!username||!credential||typeof username!=='string'||typeof credential!=='string')return [];
      const values=Array.isArray(server.urls)?server.urls:[server.urls];
      const urls=values.filter(url=>typeof url==='string'&&/^turns?:turn\.cloudflare\.com:(3478|443|80|5349)\?transport=(udp|tcp)$/.test(url));
      return urls.length?[{urls,username,credential}]:[];
    });
  }catch{return [];}
}
export function createChatActions({moduleRpc,storage,voiceTurn={},fetchImpl=fetch,relayEnabled=async()=>false,background=globalThis.EdgeRuntime?.waitUntil?.bind(globalThis.EdgeRuntime)}){
  const {rpc,sign,upload,collect}=privateActions('chat',moduleRpc,storage);
  const room=b=>({roomId:uuid(b.roomId)});
  const message=b=>({...room(b),messageId:id(b.messageId)});
  const group=b=>({name:name(b.name,100),description:short(b.description??'',500,true),emoji:emoji(b.emoji),...(b.groupType===undefined?{}:{groupType:choice(b.groupType,['general','manufacturing'])})});
  const handlers={
    ...chatParts({moduleRpc,storage}),
    init:async(a)=>{
      const profile=await rpc(a,'init');
      const cleanup=collect(a).catch(()=>{});
      if(background){try{background(cleanup);}catch{await cleanup;}}else await cleanup;
      return profile;
    },
    rooms:async(a,b)=>projectDelta(await rpc(a,'rooms'),'rooms',b._known),
    people:(a,b)=>rpc(a,'people',{query:short(b.query??'',100,true),offset:integer(b.offset??0,0,100000),staffOnly:bool(b.staffOnly??false),...(b.callableOnly===undefined?{}:{callableOnly:bool(b.callableOnly)})}),
    profile:(a,b)=>rpc(a,'profile',{name:short(b.name??'',100,true),status:short(b.status??'',160,true),assetId:optional(b.assetId,uuid)}),
    group:(a,b)=>rpc(a,'group',{...group(b),members:b.members?.length?arrayOf(b.members,uuid,98):[]}),
    direct:(a,b)=>rpc(a,'direct',{targetId:uuid(b.targetId)}),
    feed:async(a,b)=>projectDelta(await rpc(a,'feed',{...room(b),before:optional(b.before,id),query:short(b.query??'',160,true),starred:bool(b.starred??false),
      mentioned:bool(b.mentioned??false),kind:optional(b.kind,v=>choice(v,['image','video','audio','files','links']))}),'messages',b._known),
    members:(a,b)=>rpc(a,'members',room(b)),
    member:(a,b)=>rpc(a,'member',{...room(b),targetId:uuid(b.targetId),operation:choice(b.operation,['add','remove','ban','unban','promote','demote'])}),
    'room.update':(a,b)=>rpc(a,'room.update',{...room(b),...group(b),assetId:optional(b.assetId,uuid)}),
    'room.delete':(a,b)=>rpc(a,'room.delete',room(b)),
    send:(a,b)=>{
      const production=Object.hasOwn(b,'productionRef');
      if(Object.hasOwn(b,'poll')){
        demand(b.poll===true&&!production&&!b.fileId&&!b.assetId);
        return rpc(a,'send',{...room(b),requestId:uuid(b.requestId),text:short(b.text,240),poll:true,draftRevision:null});
      }
      if(production)demand(!Object.hasOwn(b,'fileId')&&!Object.hasOwn(b,'assetId'));
      const data={...room(b),requestId:uuid(b.requestId),text:short(b.text??'',8000,true),messageId:optional(b.replyId,id),assetId:optional(b.assetId,uuid),...draftGuard(b),...chosenMentions(b),...(b.fileId?{fileId:uuid(b.fileId)}:{}),...(production?{productionRef:normalizeProductionRef(b.productionRef)}:{})};
      if(b.multipart===true&&data.assetId)return moduleRpc('wow_chat_parts_service','send',{...data,...context(a)});
      return rpc(a,'send',data);
    },
    sendFile:async(a,b)=>{
      demand(!Object.hasOwn(b,'productionRef'));
      const roomId=uuid(b.roomId),requestId=uuid(b.requestId),text=short(b.text??'',8000,true),messageId=optional(b.replyId,id);
      const guard={...draftGuard(b),...chosenMentions(b)};
      const uploaded=await upload(a,b,()=>({roomId,purpose:'message'}));
      return rpc(a,'send',{roomId,requestId,text,messageId,assetId:uuid(uploaded.asset.id),...guard});
    },
    edit:(a,b)=>rpc(a,'edit',{...message(b),text:short(b.text??'',8000,true),...chosenMentions(b)}),
    delete:(a,b)=>rpc(a,'delete',message(b)),
    hide:(a,b)=>rpc(a,'hide',message(b)),
    forward:(a,b)=>{
      demand(!Object.hasOwn(b,'productionRef'));
      return rpc(a,'forward',{...message(b),sourceRoomId:uuid(b.sourceRoomId),requestId:uuid(b.requestId)});
    },
    info:(a,b)=>rpc(a,'info',message(b)),
    react:(a,b)=>rpc(a,'react',{...message(b),emoji:choice(b.emoji,reactions)}),
    pollVote:(a,b)=>rpc(a,'pollVote',{...message(b),choice:choice(b.choice,['yes','no']),revision:integer(b.revision,0,999999999)}),
    star:(a,b)=>rpc(a,'star',{...message(b),active:bool(b.active)}),
    typing:(a,b)=>rpc(a,'typing',{...room(b),typing:bool(b.typing)}),
    receipts:(a,b)=>rpc(a,'receipts',{state:choice(b.state,['delivered','read']),messageIds:arrayOf(b.messageIds,id,50)}),
    read:(a,b)=>rpc(a,'read',message(b)),
    draft:(a,b)=>rpc(a,'draft',{...room(b),text:short(b.text??'',8000,true),...draftGuard(b),...chosenMentions(b)}),
    prefs:(a,b)=>{
      const data=room(b);
      if(b.muted!==undefined)data.muted=bool(b.muted);
      if(b.followUp!==undefined)data.followUp=choice(b.followUp,['none','measurements','approval','production','delivery']);
      if(b.archived!==undefined)data.archived=bool(b.archived);
      if(b.disappearing!==undefined)data.disappearing=choice(b.disappearing,['off','24h','7d','30d']);
      if(b.wallpaper!==undefined){data.wallpaper=choice(b.wallpaper,['plain','cool','warm','custom']);data.assetId=data.wallpaper==='custom'?uuid(b.assetId):null;}
      if(b.markWallpaper!==undefined){demand(data.wallpaper==='plain');data.markWallpaper=choice(b.markWallpaper,['auto','day','night','off']);}
      return rpc(a,'prefs',data);
    },
    clear:(a,b)=>rpc(a,'clear',room(b)),
    upload:(a,b)=>upload(a,b,meta=>{
      const purpose=choice(b.purpose??'message',['message','wallpaper','profile','room']);
      if(purpose!=='message')demand(meta.kind==='image','INVALID_MEDIA');
      return {roomId:purpose==='profile'?null:uuid(b.roomId),purpose};
    }),
    asset:(a,b)=>{
      const purpose=choice(b.purpose??'message',['message','room','profile','wallpaper']);
      return sign(a,'asset.open',purpose==='profile'?{purpose,targetId:uuid(b.targetId)}:{...room(b),purpose,...(purpose==='message'?{messageId:id(b.messageId)}:{})});
    }
  };
  // Authenticated REST RPCs manage authoritative call lifecycle. Realtime
  // Broadcast/Presence carries ephemeral SDP/ICE; the server never stores them.
  const callContext=actor=>({userId:uuid(actor?.userId),sessionId:uuid(actor?.sessionId)});
  const callValidators={
    start:body=>({roomId:uuid(body.roomId),kind:choice(body.kind,['audio','video'])}),
    inbox:()=>({}),
    people:body=>({roomId:uuid(body.roomId),callId:uuid(body.callId),query:String(body.query||'').slice(0,80)}),
    invite:body=>({roomId:uuid(body.roomId),callId:uuid(body.callId),targetId:uuid(body.targetId)}),
    status:body=>({callId:uuid(body.callId)}),
    accept:body=>({callId:uuid(body.callId)}),
    decline:body=>({callId:uuid(body.callId)}),
    end:body=>({callId:uuid(body.callId)}),
    leave:body=>({callId:uuid(body.callId)}),
    heartbeat:body=>({callId:uuid(body.callId)}),
    connected:body=>({callId:uuid(body.callId)}),
    upgradeRequest:body=>({callId:uuid(body.callId),requestId:uuid(body.requestId)}),
    upgradeDecide:body=>({callId:uuid(body.callId),requestId:uuid(body.requestId),accept:bool(body.accept)}),
    history:body=>({roomId:uuid(body.roomId)})
  };
  const presenceAction=({actor,body})=>moduleRpc('wow_chat_presence_service',body?.enabled===undefined?'status':'privacy',{userId:actor.userId,sessionId:actor.sessionId,...(body?.roomId?{roomId:uuid(body.roomId)}:{}),...(body?.enabled===undefined?{}:{enabled:bool(body.enabled)})});
  const voiceActions=Object.fromEntries(Object.entries(callValidators).map(([action,normalize])=>
    ['chat.call.'+action,({actor,body})=>moduleRpc('wow_voice_service',action,{...normalize(body||{}),...callContext(actor)})]));
  voiceActions['chat.call.ice']=async({actor,body})=>{
    const callId=uuid(body?.callId);
    const snapshot=await moduleRpc('wow_voice_service','status',{callId,...callContext(actor)});
    if(snapshot.status!=='active'||!snapshot.participants?.some(p=>p.id===actor.userId&&p.status==='joined'))
      demand(false,'VOICE_CALL_UNAVAILABLE');
    return authorizedRelay(actor,{voiceTurn,relayEnabled,fetchImpl,callKind:snapshot.kind});
  };
  return {'chat.presence':presenceAction,...Object.fromEntries(Object.entries(handlers).map(([action,run])=>['chat.'+action,({actor,body})=>run(actor,body)])),...voiceActions,...createProductionActions({moduleRpc,storage})};
}

// Callers must verify the active user and call scope before requesting credentials.
export async function authorizedRelay(actor,{callKind,voiceTurn={},relayEnabled=async()=>false,fetchImpl=fetch}){
    const {urls,secret,managed}=turnConfiguration(voiceTurn);
    if(urls.length && secret){
      const expiry=Math.floor(Date.now()/1000)+relayLifetime,username=expiry+':'+uuid(actor.userId);
      const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-1'},false,['sign']);
      const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(username)));
      const credential=btoa(String.fromCharCode(...bytes));
      return {iceServers:[{urls,username,credential}],relayProvider:'coturn',iceTransportPolicy:'relay',relayReady:true,expiresIn:relayLifetime};
    }
    const iceServers=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}];
    if(managed&&await relayEnabled().catch(()=>false)===true)iceServers.push(...await managedRelay(voiceTurn,fetchImpl,callKind));
    const relayReady=iceServers.length>1;
    return {iceServers,relayProvider:relayReady?'cloudflare':null,iceTransportPolicy:'all',
      relayReady,expiresIn:relayReady?relayLifetime:0};
}
