(function(root){
  'use strict';
  const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  function linkSpans(text){
    const spans=[];
    for(const hit of text.matchAll(/https?:\/\/[^\s<>"']+/giu)){
      let value=hit[0].replace(/[.,;!?،؛؟。]+$/u,'');
      // Keep balanced parentheses in model links, such as /sofa_(blue).
      while(/[)\]]$/u.test(value)){
        const end=value.at(-1),start=end===')'?'(':'[';
        if(value.split(end).length<=value.split(start).length)break;
        value=value.slice(0,-1);
      }
      if(/[\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value))continue;
      try{
        const url=new URL(value);
        if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)
          spans.push({start:hit.index,end:hit.index+value.length,href:url.href});
      }catch{}
    }
    return spans;
  }
  function links(text){return [...new Set(linkSpans(String(text||'')).map(span=>span.href))];}
  function content(text,query){
    const source=String(text||''),spans=linkSpans(source),runs=[];
    let offset=0,index=0;
    for(const part of parts(source,query)){
      const limit=offset+part.value.length;
      while(offset<limit){
        const link=spans[index],inside=link&&offset>=link.start,end=Math.min(limit,link?(inside?link.end:link.start):limit);
        const href=inside?link.href:null;
        if(!runs.length||runs.at(-1).href!==href)runs.push({href,parts:[]});
        runs.at(-1).parts.push({value:source.slice(offset,end),match:part.match});
        offset=end;if(link&&offset===link.end)index++;
      }
    }
    return runs;
  }
  function parts(text,query){
    const source=String(text||''),term=String(query||'');
    if(!term)return [{value:source,match:false}];
    const expression=new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'giu'),output=[];let start=0;
    for(const match of source.matchAll(expression)){if(match.index>start)output.push({value:source.slice(start,match.index),match:false});output.push({value:match[0],match:true});start=match.index+match[0].length;}
    if(start<source.length)output.push({value:source.slice(start),match:false});return output;
  }
  function recorderType(Recorder,kind='audio'){
    const types=kind==='video'?['video/webm;codecs=vp8,opus','video/mp4','video/webm']:['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'];
    return types.find(type=>Recorder.isTypeSupported?.(type))||'';
  }
  function isTransient(error){return ['NETWORK','STORAGE_UNAVAILABLE','SERVICE_UNAVAILABLE'].includes(error?.code);}
  function after(value,other){try{return BigInt(value||0)>BigInt(other||0);}catch{return false;}}
  function timeline(messages,calls,pending,{before,more,until}={}){
    const entries=messages.map(value=>({kind:'message',key:value.id,at:Date.parse(value.createdAt)||0,value}));
    const times=entries.map(entry=>entry.at);
    const lower=more&&times.length?Math.min(...times):-Infinity;
    const upper=before?(until??(times.length?Math.max(...times):-Infinity)):Infinity;
    for(const value of calls){
      const at=Date.parse(value.endedAt||value.createdAt);
      if(Number.isFinite(at)&&at>=lower&&(before&&until!=null?at<upper:at<=upper))entries.push({kind:'call',key:value.id,at,value});
    }
    if(!before)for(const [key,value] of pending)entries.push({kind:'pending',key,at:Date.parse(value.createdAt)||0,value});
    const order={message:0,call:1,pending:2};
    return entries.sort((a,b)=>{
      if(a.at!==b.at)return a.at-b.at;
      if(a.kind!==b.kind)return order[a.kind]-order[b.kind];
      if(a.kind==='message')return after(a.key,b.key)?1:after(b.key,a.key)?-1:0;
      if(a.kind==='pending')return 0; // Preserve local enqueue order at identical clock resolution.
      return a.key<b.key?-1:a.key>b.key?1:0;
    });
  }
  function avatarName(name,username=''){return (String(name??'').trim()||String(username??'').trim()).replace(/\s+/gu,' ');}
  const avatarSegmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  function avatarInitials(name,username){
    // Extract only display initials. The account name and search text stay intact.
    const value=avatarName(name,username).normalize('NFC')
      .replace(/[\u0640\u064b-\u065f\u0670]/gu,'')
      .replace(/[\u0660-\u0669\u06f0-\u06f9]/gu,d=>String(d.charCodeAt(0)&15));
    const words=value.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu);
    if(!words)return '';
    const initial=word=>{
      const first=avatarSegmenter?avatarSegmenter.segment(word)[Symbol.iterator]().next().value.segment:String.fromCodePoint(word.codePointAt(0));
      const upper=first.toUpperCase();
      return upper.length===first.length?upper:first;
    };
    const first=initial(words[0]);
    if(words.length===1)return first;
    const last=initial(words[words.length-1]);
    // A narrow gap keeps Arabic initials from joining into a different word.
    return first+(/\p{Script=Arabic}/u.test(first+last)?'\u202f':'')+last;
  }
  function avatarTone(name,username){
    let hash=0;for(const character of avatarName(name,username).normalize('NFC').toLowerCase())hash=(Math.imul(hash,31)+character.codePointAt(0))>>>0;
    return hash%6;
  }
  function avatarNameSize(name,username){
    const value=avatarName(name,username);
    let count=0;
    for(const _ of avatarSegmenter?avatarSegmenter.segment(value):value)if(++count>40)break;
    return count<=10?'short':count<=22?'medium':count<=40?'long':'extended';
  }
  // Keep the displayed text and outgoing messages intact. Only fold local search keys.
  function inboxKey(value,lang='en'){
    return String(value||'').toLocaleLowerCase(lang).normalize('NFKD')
      .replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/gu,'').replace(/[ىی]/gu,'ي').replace(/ک/gu,'ك')
      .replace(/[٠-٩۰-۹]/gu,d=>String(d.charCodeAt(0)&15)).replace(/\s+/gu,' ').trim();
  }
  // The device stores only scoped digests. Pins can order authorized rows, never supply them.
  function devicePins(session,allowed,storage,subtle){
    const {workspaceId,userId}=session||{};
    if(!uuid.test(workspaceId)||!uuid.test(userId)||!subtle||!storage)return null;
    const scope=JSON.stringify(['wow-chat-pins-v1',workspaceId,userId]);
    const digest=async id=>{
      const bytes=await subtle.digest('SHA-256',new TextEncoder().encode(scope+id));
      return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    };
    const key=digest('').then(id=>'wow_chat_pins_'+id,()=>null);
    const read=k=>{
      if(!k)throw Error('PIN_STORAGE');
      const raw=storage.getItem(k);
      if(!raw)return new Set();
      const items=JSON.parse(raw);
      if(!Array.isArray(items)||!items.every(id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id)))throw Error('PIN_STORAGE');
      return new Set(items);
    };
    const known=new Map(),pins=new Set();
    let revision=0;
    async function load(ids){
      const ticket=++revision,k=await key;
      if(!allowed()||ticket!==revision)return;
      const saved=read(k),next=[];
      for(const id of known.keys())if(!ids.has(id))known.delete(id);
      if(saved.size){
        const list=[...ids].filter(id=>uuid.test(id));
        for(let i=0;i<list.length;i+=16){
          if(!allowed()||ticket!==revision)return;
          const batch=list.slice(i,i+16);
          const tokens=await Promise.all(batch.map(id=>known.get(id)||digest(id)));
          if(!allowed()||ticket!==revision)return;
          batch.forEach((id,index)=>{known.set(id,tokens[index]);if(saved.has(tokens[index]))next.push(id);});
        }
      }
      if(!allowed()||ticket!==revision)return;
      pins.clear();for(const id of next)pins.add(id);
    }
    async function set(id,on){
      if(!uuid.test(id)||!allowed(id))return false;
      const [k,token]=await Promise.all([key,known.get(id)||digest(id)]);
      if(!allowed(id))return false;
      const saved=read(k);
      if(on)saved.add(token);else saved.delete(token);
      if(saved.size)storage.setItem(k,JSON.stringify([...saved]));else storage.removeItem(k);
      revision++;known.set(id,token);
      if(on)pins.add(id);else pins.delete(id);
      return true;
    }
    return {load,set,has:id=>pins.has(id)};
  }
  const core={inboxKey,devicePins,validRoom:v=>typeof v==='string'&&uuid.test(v),links,parts,content,after,timeline,recorderType,isTransient,avatarName,avatarInitials,avatarTone,avatarNameSize,reactions:['👍','❤️','😂','😮','😢','🙏','🎉','🔥','👏','👎']};
  root.WFChatCore=core;if(typeof module!=='undefined'&&module.exports)module.exports=core;
})(globalThis);
