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
  function avatarName(name,username=''){return (String(name??'').trim()||String(username??'').trim()).replace(/\s+/gu,' ');}
  function avatarTone(name,username){
    let hash=0;for(const character of avatarName(name,username).normalize('NFC').toLowerCase())hash=(Math.imul(hash,31)+character.codePointAt(0))>>>0;
    return hash%6;
  }
  function avatarNameSize(name,username){
    const value=avatarName(name,username),count=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(value)).length:Array.from(value).length;
    return count<=10?'short':count<=22?'medium':count<=40?'long':'extended';
  }
  const core={validRoom:v=>typeof v==='string'&&uuid.test(v),links,parts,content,after,recorderType,isTransient,avatarName,avatarTone,avatarNameSize,reactions:['👍','❤️','😂','😮','😢','🙏','🎉','🔥','👏','👎']};
  root.WFChatCore=core;if(typeof module!=='undefined'&&module.exports)module.exports=core;
})(globalThis);
