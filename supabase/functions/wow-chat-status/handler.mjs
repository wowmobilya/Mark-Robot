// The client never chooses a bucket, path, actor or company. All requests
// authenticate at Auth and then check the bound WOW session in PostgreSQL.
const ORIGIN='https://markrobot.wowfurniture.com.tr', BUCKET='wow-chat-status';
const MAX=20*1024*1024;
const uuid=/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const pathPattern=/^status\/[a-f\d-]{36}\.(?:jpg|png|webp|mp4|webm)$/;
const mimeTypes=['image/jpeg','image/png','image/webp','video/mp4','video/webm'];
function fail(code,status=400){throw Object.assign(new Error(code),{code,status});}
function mediaType(d,type){
  const word=(offset,n)=>String.fromCharCode(...d.subarray(offset,offset+n));
  return d.length>=16 && ({
    'image/jpeg':d[0]===255&&d[1]===216&&d[2]===255,
    'image/png':word(0,8)==='\x89PNG\r\n\x1a\n',
    'image/webp':word(0,4)==='RIFF'&&word(8,4)==='WEBP',
    'video/mp4':word(4,4)==='ftyp'&&/^(?:isom|iso[2-9]|avc1|mp4[12]|M4V |dash|MSNV|3gp[456])$/.test(word(8,4)),
    'video/webm':word(0,4)==='\x1a\x45\xdf\xa3'&&word(0,128).includes('webm')
  })[type]===true;
}
async function read(req,limit){
  if(!req.body||Number(req.headers.get('content-length'))>limit)fail('TOO_LARGE',413);
  const reader=req.body.getReader(), chunks=[];let count=0;
  while(true){
    const {value,done}=await reader.read();if(done)break;
    count+=value.length;if(count>limit){await reader.cancel();fail('TOO_LARGE',413);}
    chunks.push(value);
  }
  const result=new Uint8Array(count);let pos=0;
  for(const chunk of chunks){result.set(chunk,pos);pos+=chunk.length;}
  return result;
}
export function createChatStatus({base,key,fetcher=fetch,background=p=>p.catch(()=>{})}){
  const url=new URL(base).origin,root='/storage/v1/object/',bucket=BUCKET+'/';
  const service={apikey:key,...(key?.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key})};
  async function invoke(path,body,method='POST',headers={},deadline=9500){
    const data=body instanceof Uint8Array;
    const res=await fetcher(url+path,{method,headers:{...service,'Content-Type':'application/json',...headers},
      body:body==null?undefined:data?body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(deadline)});
    const result=await res.json().catch(()=>null);
    if(!res.ok){
      if(path==='/auth/v1/user'&&[400,401,403].includes(res.status))fail('AUTH_REQUIRED',401);
      const message=result?.message;
      if(['ACCESS_DENIED','APP_ACCESS_DENIED','SESSION_REVOKED','AUTH_REQUIRED','SESSION_EXPIRED','NOT_FOUND','STATUS_EXPIRED','INVALID_REQUEST','CONFLICT','RATE_LIMITED','LIMIT_EXCEEDED','QUOTA_EXCEEDED','MEDIA_REQUIRED','UPLOAD_REQUIRED','STORAGE_LIMIT_REACHED'].includes(message))
        fail(message,message==='INVALID_REQUEST'?400:message==='CONFLICT'?409:message==='RATE_LIMITED'?429:403);
      if(data&&(res.status===409||result?.error==='Duplicate'))fail('CONFLICT',409);
      fail('SERVICE_UNAVAILABLE',503);
    }
    return result;
  }
  function valid(path){if(!pathPattern.test(path))fail('INVALID_RESPONSE',502);return path;}
  const erase=paths=>invoke(root+BUCKET,{prefixes:paths.map(valid)},'DELETE');
  async function sweep(){
    const info=await invoke('/rest/v1/rpc/wow_chat_status_cleanup',{p_limit:30});
    if(info?.paths?.length)await erase(info.paths.slice(0,30));
  }
  return async function handle(request){
    const origin=request.headers.get('origin');
    const headers={'Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Methods':'POST, OPTIONS',
      'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Origin':ORIGIN};
    const reply=(body,status=200)=>Response.json(body,{headers,status});
    try{
      if(origin!==ORIGIN)fail('FORBIDDEN',403);
      if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
      if(request.method!=='POST')fail('METHOD_NOT_ALLOWED',405);
      if(!key)fail('SERVICE_UNAVAILABLE',503);
      const token=request.headers.get('authorization')?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i)?.[1];
      if(!token||token.length>12000)fail('AUTH_REQUIRED',401);
      let claim;
      try{const part=token.split('.')[1].replaceAll('-','+').replaceAll('_','/');
        claim=JSON.parse(atob(part.padEnd(Math.ceil(part.length/4)*4,'=')));}catch{fail('AUTH_REQUIRED',401);}
      if(!uuid.test(claim?.sub)||!uuid.test(claim?.session_id)||claim?.role!=='authenticated')fail('AUTH_REQUIRED',401);
      const user=await invoke('/auth/v1/user',null,'GET',{Authorization:'Bearer '+token});
      if(user?.id!==claim.sub)fail('AUTH_REQUIRED',401);
      const rpc=(action,payload={})=>invoke('/rest/v1/rpc/wow_chat_status',{p_action:action,
        p_data:{...payload,userId:user.id,sessionId:claim.session_id}});
      const contentType=request.headers.get('content-type')||'';
      if(/^multipart\/form-data;/i.test(contentType)){
        let form;try{const bytes=await read(request,MAX+12288);
          form=await new Response(bytes,{headers:{'Content-Type':contentType}}).formData();
        }catch(e){if(e?.code==='TOO_LARGE')throw e;fail('INVALID_REQUEST');}
        const file=form.get('file'),category=form.get('category'),caption=form.get('caption'),requestId=form.get('requestId');
        if(!uuid.test(requestId)||!file?.size||file.size>MAX||!mimeTypes.includes(file.type)||
            !['work','issue','done','notice','idea'].includes(category)||typeof caption!=='string'||Array.from(caption).length>500)
          fail('INVALID_REQUEST');
        const bytes=new Uint8Array(await file.arrayBuffer());
        if(!mediaType(bytes,file.type))fail('INVALID_MEDIA');
        const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
        const item=await rpc('prepare',{mime:file.type,size:bytes.length,category,caption,requestId,sha256});
        if(!uuid.test(item?.id))fail('INVALID_RESPONSE',502);
        if(item.committed===true)return reply({ok:true,id:item.id});
        const path=valid(item.path);
        // Never overwrite a completed upload, including concurrent retries.
        try{await invoke(root+bucket+path,bytes,'POST',{'Content-Type':file.type,'Cache-Control':'max-age=0','x-upsert':'false'},25000);}
        catch(e){if(e?.code!=='CONFLICT')throw e;}
        const saved=await rpc('commit',{id:item.id});
        background(sweep().catch(()=>{}));
        return reply({ok:true,id:saved.id});
      }
      if(!/^application\/json\b/i.test(contentType))fail('INVALID_REQUEST');
      // A 500-code-point comment may encode as 500 escaped surrogate pairs.
      let body,bytes;
      try{bytes=await read(request,6400);body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{fail('INVALID_REQUEST');}
      // Keep protected guide playback on the same authenticated Chat media service.
      if(body?.action==='workerRewards.guide'){
        if(Object.keys(body).length!==1||bytes.length>256)fail('INVALID_REQUEST');
        const result=await invoke('/rest/v1/rpc/wow_rewards_guide',{p_user_id:user.id,p_session_id:claim.session_id});
        if(result?.edition!=='728'||!['owner','employee'].includes(result.role)||
           typeof result.key!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(result.key))fail('INVALID_RESPONSE',502);
        return reply({ok:true,edition:result.edition,role:result.role,key:result.key});
      }
      const action=body?.action?.match?.(/^chat\.status\.(list|view|feedback|viewers|media|delete|settings|configure|restrict)$/)?.[1];
      if(!action||(action!=='feedback'&&bytes.length>2048))fail('INVALID_REQUEST');
      if(action==='feedback'){
        const {id,reaction,comment}=body;
        if(typeof id!=='string'||!uuid.test(id)||![null,'like','dislike'].includes(reaction)||
           typeof comment!=='string'||/[\u0000\uD800-\uDFFF]/u.test(comment)||Array.from(comment).length>500)fail('INVALID_REQUEST');
        const saved=await rpc(action,{id,reaction,comment});
        if(saved?.ok!==true||saved.reaction!==reaction||saved.comment!==comment)fail('INVALID_RESPONSE',502);
        return reply({ok:true,reaction:saved.reaction,comment:saved.comment});
      }
      if(action==='restrict'){
        const {id,canView,canPost}=body;
        if(!uuid.test(id)||typeof canView!=='boolean'||typeof canPost!=='boolean'||(!canView&&canPost))fail('INVALID_REQUEST');
        return reply({ok:true,...await rpc(action,{id,canView,canPost})});
      }
      if(action==='configure'){
        const {hours,enabled,staffPost}=body;
        if(!Number.isInteger(hours)||hours<1||hours>168||typeof enabled!=='boolean'||typeof staffPost!=='boolean')
          fail('INVALID_REQUEST');
        return reply({ok:true,...await rpc(action,{hours,enabled,staffPost})});
      }
      const solo=action==='list'||action==='settings';
      if(!solo&&!uuid.test(body?.id))fail('INVALID_REQUEST');
      const result=await rpc(action,solo?{}:{id:body.id});
      if(action==='media'){
        const path=valid(result.path);
        const expiresIn=Math.min(90,Math.floor((Date.parse(result.expiresAt)-Date.now())/1000));
        if(!Number.isFinite(expiresIn)||expiresIn<=0)fail('STATUS_EXPIRED',403);
        const signed=await invoke(root+'sign/'+bucket+path,{expiresIn});
        const target=new URL('/storage/v1'+signed.signedURL,url);
        if(target.pathname!==root+'sign/'+bucket+path||!target.searchParams.get('token'))fail('INVALID_RESPONSE',502);
        return reply({ok:true,url:target.href,mime:result.mime});
      }
      if(action==='delete'){if(result.path)background(erase([result.path]).catch(()=>{}));return reply({ok:true});}
      if(action==='list'&&Math.random()<0.02)background(sweep().catch(()=>{}));
      return reply({ok:true,...result});
    }catch(error){
      if(error?.code&&Number.isInteger(error.status)&&error.status>=400&&error.status<=599)
        return reply({ok:false,error:{code:error.code}},error.status);
      return reply({ok:false,error:{code:'SERVICE_UNAVAILABLE'}},503);
    }
  };
}
