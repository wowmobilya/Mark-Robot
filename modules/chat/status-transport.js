/* Private company statuses share WOW's verified, renewable chat session. */
(function(root){
  'use strict';
  if(root.WFMarkChatApp!==true)return;
  const deny=()=>{throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});};
  const identity=()=>{
    const active=root.WFCloud?.getSnapshot?.();
    if(!active?.authenticated||!active.userId||!active.workspaceId||active.currentAccount?.role==='customer'||
        !root.WFAccountAccess?.can('chat.view')||root.WFAccountAccess.isRevalidating?.())deny();
    return JSON.stringify([active.workspaceId,active.userId,active.sessionVersion,active.authGeneration]);
  };
  async function request(action,data={},options={}){
    if(!['list','media','view','post','viewers','delete','feedback'].includes(action))deny();
    const actor=identity(), check=()=>{
      if(identity()!==actor||action==='feedback'&&!root.WFAccountAccess.can('chat.edit'))deny();
    };
    check();
    if(action==='feedback'&&(![null,'like','dislike'].includes(data.reaction)||
       typeof data.comment!=='string'||Array.from(data.comment).length>500))deny();
    if(action==='post'&&(!root.WFAccountAccess.can('chat.edit')||!data.file?.size||data.file.size>20*1024*1024))deny();
    const payload=action==='list'?{}:action==='post'?data:
      action==='feedback'?{id:data.id,reaction:data.reaction,comment:data.comment}:{id:data.id};
    const result=await root.WFCloud.request('chat.status.'+action,payload,{assertAuthorized:check,
      ...(action==='media'&&options?.signal?{signal:options.signal}:{})});
    check();
    if(action==='media'){
      const url=new URL(result.url);
      if(url.protocol!=='https:'||url.origin!==new URL(root.WOW_CLOUD_CONFIG.projectUrl).origin||
         url.username||url.password||url.hash||!url.searchParams.get('token')||
         !/^\/storage\/v1\/object\/sign\/wow-chat-status\/status\/[a-f\d-]{36}\.(?:jpg|png|webp|mp4|webm)$/.test(url.pathname)||
         url.pathname.split('/').at(-1).split('.')[0]!==payload.id)deny();
    }
    return result;
  }
  root.WOWStatusTransport=Object.freeze({request});
})(window);
