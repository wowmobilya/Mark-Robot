(function(root,factory){
 'use strict';
 if(typeof module==='object'&&module.exports)module.exports=factory(root);
 else root.WFCadCloud=factory(root);
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const MAX_BYTES=2000000,MAX_FILES=2500,PAGE_SIZE=60,SUFFIX='.markcad.json';
 const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i,HASH=/^[a-f0-9]{64}$/;
 const SIGNING_PATH='/storage/v1/object/sign/mark-robot-private/';
 const error=code=>Object.assign(Error(code),{code,local:true});
 const demand=(ok,code='INVALID_RESPONSE')=>{if(!ok)throw error(code);};
 const id=(value,code='INVALID_REQUEST')=>{demand(typeof value==='string'&&UUID.test(value),code);return value.toLowerCase();};
 const fileName=(value,code='INVALID_CAD_FILE')=>{
  demand(typeof value==='string'&&value.length>SUFFIX.length&&value.length<=180&&value===value.trim()&&value.toLowerCase().endsWith(SUFFIX)&&
   !/[\\/\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value),code);return value;
 };
 const date=value=>typeof value==='string'&&value.length<=50&&Number.isFinite(Date.parse(value));
 function origin(value){
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&url.href===url.origin+'/'?url.origin:null;}
  catch{return null;}
 }
 function safeError(value,fallback='NETWORK'){
  // Provider/fetch messages can contain a signed URL. Return only a bounded error code.
  const code=[value?.code,value?.message].find(v=>typeof v==='string'&&/^[A-Z][A-Z0-9_]{1,63}$/.test(v));
  return error(code||fallback);
 }
 function metadata(value){
  demand(value&&typeof value==='object'&&!Array.isArray(value));
  const result={id:id(value.id,'INVALID_RESPONSE'),name:fileName(value.name,'INVALID_RESPONSE'),bytes:value.bytes,
   digest:value.digest,createdAt:value.createdAt};
  demand(value.kind==='document'&&value.mime==='text/plain'&&value.archived===false&&Number.isSafeInteger(result.bytes)&&
   result.bytes>0&&result.bytes<=8*1024*1024&&typeof result.digest==='string'&&HASH.test(result.digest)&&date(result.createdAt));
  return result;
 }
 const exposedFile=({id,name,bytes,createdAt})=>({id,name,bytes,createdAt});

 // Return value is assigned to the workspace adapter's privateCopies property.
 // Geometry parsing belongs to the workspace; this layer verifies transport and immutable bytes.
 function create(options={}){
  const project=origin(options.projectUrl),fetcher=options.fetch||root.fetch?.bind(root),crypto=options.crypto||root.crypto;
  const now=options.now||Date.now,encoder=new TextEncoder(),decoder=()=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
  const attempts=new Map(),known=new Map();let knownScope='';
  function current(){
   const scope=options.getScope?.(),identity=options.getIdentity?.();
   demand(typeof scope==='string'&&scope.length>0&&identity&&typeof identity.workspaceId==='string'&&typeof identity.userId==='string'&&
    UUID.test(identity.workspaceId)&&UUID.test(identity.userId),'ACCESS_DENIED');
   return {scope,workspaceId:identity.workspaceId.toLowerCase(),userId:identity.userId.toLowerCase()};
  }
  const same=(a,b)=>a.scope===b.scope&&a.workspaceId===b.workspaceId&&a.userId===b.userId;
  const scopeKey=s=>JSON.stringify([s.scope,s.workspaceId,s.userId]);
  function authorize(captured,permission,guard={}){
   if(guard.signal?.aborted)throw error('CANCELLED');
   demand(project&&typeof options.request==='function'&&typeof fetcher==='function'&&crypto?.subtle&&
    same(captured,current())&&options.can?.('files.view')===true&&options.can?.(permission)===true,'ACCESS_DENIED');
   guard.assertAuthorized?.();
  }
  function begin(permission,guard){
   let captured;try{captured=current();authorize(captured,permission,guard);}catch(e){throw safeError(e,'ACCESS_DENIED');}
   const key=scopeKey(captured);if(key!==knownScope){known.clear();knownScope=key;}
   return {captured,check:()=>authorize(captured,permission,guard)};
  }
  const capability=permission=>{try{begin(permission,{});return true;}catch{return false;}};
  async function request(action,payload,check){
   check();
   try{const result=await options.request(action,payload,{assertAuthorized:check});check();return result;}
   catch(e){check();throw safeError(e);}
  }
  async function sha(bytes,check){
   check();const result=await crypto.subtle.digest('SHA-256',bytes);check();
   return Array.from(new Uint8Array(result),n=>n.toString(16).padStart(2,'0')).join('');
  }
  function base64(bytes){
   let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
   return root.btoa(binary);
  }
  async function save(input={},guard={}){
   const {captured,check}=begin('files.edit',guard),name=fileName(input.name),requestId=id(input.requestId);
   demand(typeof input.text==='string'&&input.text.length>0&&!input.text.includes('\0'),'INVALID_CAD_FILE');
   demand(input.text.length<=MAX_BYTES,'CAD_FILE_TOO_LARGE');
   const bytes=encoder.encode(input.text);demand(bytes.length<=MAX_BYTES,'CAD_FILE_TOO_LARGE');
   demand(decoder().decode(bytes)===input.text,'INVALID_CAD_FILE');
   const digest=await sha(bytes,check),previous=attempts.get(requestId);
   if(previous){
    demand(same(previous,captured),'ACCESS_DENIED');
    demand(previous.name===name&&previous.digest===digest&&previous.bytes===bytes.length,'IDEMPOTENCY_MISMATCH');
   }else{
    demand(attempts.size<MAX_FILES,'RATE_LIMITED');
    // Pin intent before the request: a lost response must never turn a retry into a new copy.
    attempts.set(requestId,{...captured,name,digest,bytes:bytes.length});
   }
   const result=await request('files.upload',{requestId,name,mime:'text/plain',data:base64(bytes),folderId:null,originalBytes:bytes.length},check);
   demand(result?.queued!==true);const file=metadata(result?.file);
   demand(file.name===name&&file.digest===digest&&file.bytes===bytes.length);
   known.set(file.id,file);check();
   return {id:file.id,name:file.name,createdAt:file.createdAt};
  }
  async function list(input={},guard={}){
   const {check}=begin('files.export',guard),offset=input.offset??0;
   demand(Number.isSafeInteger(offset)&&offset>=0&&offset<=MAX_FILES,'INVALID_REQUEST');
   const result=await request('files.list',{query:SUFFIX,kind:'document',sort:'new',folderId:null,archived:false,unfiled:false,offset},check);
   demand(result&&Array.isArray(result.files)&&result.files.length<=PAGE_SIZE&&Number.isSafeInteger(result.count)&&
    result.count>=0&&result.count<=MAX_FILES&&result.files.length===Math.min(PAGE_SIZE,Math.max(0,result.count-offset)));
   const files=[];
   for(const value of result.files){
    // The server query is a substring search. Keep raw-page offsets when filtering its candidates.
    if(value?.kind!=='document'||value.mime!=='text/plain'||!Number.isSafeInteger(value.bytes)||value.bytes<1||value.bytes>MAX_BYTES)continue;
    try{fileName(value.name);}catch{continue;}
    const file=metadata(value);known.set(file.id,file);files.push(exposedFile(file));
   }
   check();const next=offset+result.files.length;
   return {files,nextOffset:next<result.count?next:null};
  }
  function signedUrl(value,captured,fileId,digest,name){
   demand(typeof value==='string'&&value.length<=8192);
   let url;try{url=new URL(value);}catch{throw error('INVALID_RESPONSE');}
   demand(url.protocol==='https:'&&url.origin===project&&!url.username&&!url.password&&!url.hash);
   // Deployed company folders may wrap only this workspace's exact canonical object.
   const canonical=url.pathname.replace(new RegExp('^'+SIGNING_PATH+'companies/[A-Za-z0-9][A-Za-z0-9_-]{0,100}--'+captured.workspaceId+'/'),SIGNING_PATH);
   demand(canonical===SIGNING_PATH+'files/'+captured.workspaceId+'/'+captured.userId+'/'+fileId+'/'+digest);
   demand([...url.searchParams.keys()].every(k=>k==='token'||k==='download')&&url.searchParams.getAll('token').length===1&&
    url.searchParams.get('token').length>0&&url.searchParams.get('token').length<=4096&&url.searchParams.getAll('download').length<=1&&
    (!url.searchParams.has('download')||url.searchParams.get('download')===name));
   return url.href;
  }
  async function read(input={},guard={}){
   const {captured,check}=begin('files.export',guard),fileId=id(input.id),expected=known.get(fileId);
   if(expected)demand(expected.bytes<=MAX_BYTES,'CAD_FILE_TOO_LARGE');
   const handle=await request('files.open',{fileId,download:true},check);
   demand(handle&&handle.mime==='text/plain'&&typeof handle.digest==='string'&&HASH.test(handle.digest)&&date(handle.expiresAt));
   const name=fileName(handle.name,'INVALID_RESPONSE'),expires=Date.parse(handle.expiresAt),time=now();
   demand(Number.isFinite(time)&&expires>time&&expires<=time+120000);
   if(expected)demand(expected.name===name&&expected.digest===handle.digest);
   const url=signedUrl(handle.url,captured,fileId,handle.digest,name),controller=new AbortController();
   const abort=()=>controller.abort(),timer=setTimeout(abort,15000);guard.signal?.addEventListener('abort',abort,{once:true});
   let reader;
   try{
    check();const response=await fetcher(url,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});check();
    demand(response?.ok===true&&response.redirected!==true&&response.body&&typeof response.body.getReader==='function');
    if(response.url)demand(signedUrl(response.url,captured,fileId,handle.digest,name)===url);
    demand(response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()==='text/plain');
    const rawLength=response.headers.get('content-length');let length=null;
    if(rawLength!==null){demand(/^(0|[1-9][0-9]*)$/.test(rawLength));length=Number(rawLength);demand(Number.isSafeInteger(length));demand(length<=MAX_BYTES,'CAD_FILE_TOO_LARGE');}
    reader=response.body.getReader();const parts=[];let size=0;
    for(;;){
     check();const {done,value}=await reader.read();check();if(done)break;
     demand(value instanceof Uint8Array);size+=value.length;demand(size<=MAX_BYTES,'CAD_FILE_TOO_LARGE');parts.push(value);
    }
    demand(size>0);if(expected)demand(size===expected.bytes);
    // Content-Length can describe compressed wire bytes while CORS hides Content-Encoding.
    // The decoded stream is independently bounded and checked against metadata and SHA-256.
    const encoding=response.headers.get('content-encoding')?.trim().toLowerCase();
    if(length!==null&&(encoding==='identity'||(!encoding&&response.type!=='cors')))demand(size===length);
    const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
    demand(await sha(bytes,check)===handle.digest,'INVALID_CAD_FILE');let text;
    try{text=decoder().decode(bytes);}catch{throw error('INVALID_CAD_FILE');}
    demand(!text.includes('\0'),'INVALID_CAD_FILE');check();return {name,text};
   }catch(e){
    controller.abort();
    if(reader)await reader.cancel().catch(()=>{});
    check();throw safeError(e);
   }finally{clearTimeout(timer);guard.signal?.removeEventListener('abort',abort);reader?.releaseLock();}
  }
  return Object.freeze({canSave:()=>capability('files.edit'),canOpen:()=>capability('files.export'),save,list,read});
 }
 return Object.freeze({create});
});
