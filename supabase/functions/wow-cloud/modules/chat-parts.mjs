// One authenticated, independently verified storage object per chunk.
// The database binds every index to its digest before any bytes are published.
import {context,describeUpload,demand,integer,name,safeObject,short,uuid} from './files.mjs';

const chunk=4*1024*1024, hashPattern=/^[a-f0-9]{64}$/;
function decode(value,limit){
  demand(typeof value==='string'&&value.length>0&&value.length<=Math.ceil(limit/3)*4&&
    value.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(value),'INVALID_MEDIA');
  let raw;
  try {raw=atob(value);}catch{demand(false,'INVALID_MEDIA');}
  demand(raw.length>0&&raw.length<=limit,'INVALID_MEDIA');
  const bytes=new Uint8Array(raw.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}
async function hash(bytes){
  const result=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(result),v=>v.toString(16).padStart(2,'0')).join('');
}
function classify(head,tail,filename,mime){
  // Binary formats use bounded header and trailer checks. UTF-8 can split at
  // either edge of the sample, so only trim an incomplete boundary sequence.
  const sample=new Uint8Array(head.length+tail.length);
  sample.set(head);sample.set(tail,head.length);
  if(/\.(txt|csv|md|json|log|tsv|rtf)$/i.test(filename)){
    try{
      const decoder=new TextDecoder('utf-8',{fatal:true});
      decoder.decode(head,{stream:true});
      let start=0;
      while(start<3&&(tail[start]&192)===128)start++;
      new TextDecoder('utf-8',{fatal:true}).decode(tail.subarray(start));
      demand(!sample.includes(0),'INVALID_MEDIA');
      return describeUpload(new TextEncoder().encode('text'),filename,mime);
    }catch{demand(false,'INVALID_MEDIA');}
  }
  return describeUpload(sample,filename,mime);
}
const progress=(row)=>({id:uuid(row.id),next:integer(row.next,0,Number.MAX_SAFE_INTEGER),ready:row.ready===true});
export function chatParts({moduleRpc,storage}){
  const rpc=(a,op,data)=>moduleRpc('wow_chat_parts_service',op,{...data,...context(a)});
  return {
    async 'parts.begin'(a,b){
      const roomId=uuid(b.roomId),requestId=uuid(b.requestId),filename=name(b.name);
      const bytes=integer(b.bytes,2*chunk+1,Number.MAX_SAFE_INTEGER);
      demand(typeof b.digest==='string'&&hashPattern.test(b.digest),'INVALID_MEDIA');
      const head=decode(b.head,4096),tail=decode(b.tail,1024);
      demand(head.length===4096&&tail.length===1024,'INVALID_MEDIA');
      const split=Math.max(0,1024-((bytes-1)%chunk+1));
      const format=classify(head,tail,filename,short(b.mime??'',150,true));
      const meta={roomId,requestId,name:filename,bytes,digest:b.digest,...format,
        headDigest:await hash(head),tailDigest:await hash(tail.subarray(split)),
        priorDigest:split?await hash(tail.subarray(0,split)):null};
      return progress(await rpc(a,'begin',meta));
    },
    async 'parts.put'(a,b){
      const roomId=uuid(b.roomId),assetId=uuid(b.assetId),index=integer(b.index,0,Number.MAX_SAFE_INTEGER);
      const data=decode(b.data,chunk),digest=await hash(data);
      const input={roomId,assetId,index,digest,bytes:data.length};
      const receipt=await rpc(a,'prepare',input);
      demand(uuid(receipt.id)===assetId,'INVALID_RESPONSE');
      if(receipt.stored===true)return progress(receipt);
      const path=safeObject(receipt.path,'chat'),parts=path.split('/');
      demand(parts[2]===uuid(a.userId)&&parts[3]===assetId&&parts[4]===digest,'INVALID_RESPONSE');
      const total=integer(receipt.totalBytes,2*chunk+1,Number.MAX_SAFE_INTEGER),last=Math.floor((total-1)/chunk);
      const end=total-last*chunk;
      demand(index<=last&&data.length===(index===last?end:chunk),'INVALID_MEDIA');
      if(!index)demand(await hash(data.subarray(0,4096))===receipt.headDigest,'INVALID_MEDIA');
      if(index===last)demand(await hash(data.subarray(-1024))===receipt.tailDigest,'INVALID_MEDIA');
      if(index===last-1&&end<1024)demand(await hash(data.subarray(end-1024))===receipt.priorDigest,'INVALID_MEDIA');
      if(receipt.mime==='text/plain'){
        let start=0;
        if(index)while(start<3&&(data[start]&192)===128)start++;
        try{new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(start),{stream:index!==last});}
        catch{demand(false,'INVALID_MEDIA');}
        demand(!data.includes(0),'INVALID_MEDIA');
      }
      if(receipt.present!==true)await storage.put(path,data,'application/octet-stream');
      return progress(await rpc(a,'commit',input));
    },
    async 'parts.open'(a,b){
      const roomId=uuid(b.roomId),messageId=b.messageId,index=integer(b.index,0,Number.MAX_SAFE_INTEGER);
      demand(typeof messageId==='string'&&/^[1-9][0-9]{0,18}$/.test(messageId)&&BigInt(messageId)<=9223372036854775807n);
      const part=await rpc(a,'open',{roomId,messageId,index}),path=safeObject(part.path,'chat');
      const id=uuid(part.id),ttl=integer(part.ttl,1,60);
      demand(path.split('/')[3]===id&&path.split('/')[4]===part.digest,'INVALID_RESPONSE');
      const expiresAt=new Date(Date.now()+ttl*1000).toISOString();
      return {id,digest:part.digest,bytes:integer(part.bytes,1,chunk),url:await storage.sign(path,ttl),expiresAt};
    }
  };
}
