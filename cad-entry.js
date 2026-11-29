/* Furniture CAD in the ordinary company router, fenced to the verified actor. */
(function(root){
 'use strict';
 const doc=root.document;if(!doc||!root.WFOperations||!root.WFCadWorkspace)return;
 const title={ar:'CAD الأثاث',en:'Furniture CAD',tr:'Mobilya CAD',fr:'CAO mobilier',ru:'Мебель CAD'};
 const subtitle={ar:'ارسم القطع، راجع الأبعاد، وجهّز المواد للموديل.',en:'Draw parts, check dimensions and prepare model materials.',tr:'Parçaları çizin, ölçüleri kontrol edin ve model malzemelerini hazırlayın.',fr:'Dessinez les pièces, vérifiez les dimensions et préparez les matières du modèle.',ru:'Нарисуйте детали, проверьте размеры и подготовьте материалы модели.'};
 let page,instance=null;
 const denied=()=>Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
 function scope(){
  const access=root.WFAccountAccess,local=access?.service?.getSnapshot?.().currentAccount,c=root.WFCloud?.getSnapshot?.();
  if(doc.documentElement.dataset.wfAccountState!=='ready'||!local||local.status!=='active'||!root.WFAccountPolicy.canRoute(local,'cad')||
    !c?.authenticated||!c.workspaceId||c.currentAccount?.id!==c.userId||c.currentAccount?.status!=='active'||!root.WFAccountPolicy.canRoute(c.currentAccount,'cad')||
    !Number.isSafeInteger(c.sessionVersion)||!Number.isSafeInteger(local.sessionVersion)||c.sessionVersion!==c.currentAccount.sessionVersion||
    c.role!==c.currentAccount.role||!Number.isSafeInteger(c.authGeneration))return '';
  if(access.isRemote?.()?local.id!==c.userId||local.role!==c.role||local.sessionVersion!==c.sessionVersion:
    !c.linkedOwner||local.role!=='owner'||c.currentAccount.role!=='owner')return '';
  return JSON.stringify([c.workspaceId,c.userId,c.sessionVersion,c.authGeneration,local.id,local.sessionVersion,local.role,local.permissions]);
 }
 function mount(){
  if(instance){instance.refreshScope();return;}
  let live=true;
  const authorized=(captured=scope())=>{if(!live||!captured||captured!==scope()||!page.page.classList.contains('active'))throw denied();};
  const products=()=>root.WFOperations.state().products||[];
  const canPrepareRecipe=()=>!!scope()&&root.WFCloud?.getSnapshot?.().currentAccount?.role==='owner';
  const request=async(action,payload={},options={})=>{
   const captured=scope(),check=()=>{authorized(captured);options.assertAuthorized?.();};check();
   const result=await root.WFCloud.request(action,payload,{...options,assertAuthorized:check});check();return result;
  };
  const canFile=permission=>{
   if(!live||!scope())return false;
   const local=root.WFAccountAccess?.service?.getSnapshot?.().currentAccount,current=root.WFCloud?.getSnapshot?.().currentAccount;
   return !!local&&!!current&&root.WFAccountPolicy.can(local,permission)&&root.WFAccountPolicy.can(current,permission);
  };
  let privateCopies;
  if(root.WFCadCloud?.create){
   try{
    const endpoint=new URL(root.WFCloud.getConfig().endpoint);
    if(endpoint.protocol==='https:'&&!endpoint.username&&!endpoint.password)privateCopies=root.WFCadCloud.create({
     getScope:()=>live?scope():'',getIdentity:()=>root.WFCloud?.getSnapshot?.(),can:canFile,request,projectUrl:endpoint.origin
    });
   }catch{/* Local project files remain available when cloud storage is not configured. */}
  }
  instance=root.WFCadWorkspace.mount(page.body,{language:root.WFOperations.locale(),adapter:{
   getScope:()=>live?scope():'',getWorkspaceId:()=>root.WFCloud?.getSnapshot?.().workspaceId||'',getProducts:products,canPrepareRecipe,privateCopies,
   subscribe(callback){
    const events=['wf-cloud-session-change','wf-account-access-change'];for(const event of events)root.addEventListener(event,callback);
    const observer=new MutationObserver(callback);observer.observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
    return ()=>{for(const event of events)root.removeEventListener(event,callback);observer.disconnect();};
   },
   getRecipeChoices:async()=>{if(!canPrepareRecipe())throw denied();const data=await request('workflow.recipes');if(!canPrepareRecipe())throw denied();return {models:products().map(p=>({id:p.id,name:p.name})),
    materials:(data.catalog||[]).filter(m=>root.WFCadRecipe.areaUnit(m.unit)).map(m=>({id:m.id,name:m.label,unit:m.unit}))};},
   onRecipeHandoff:async(drawing,guard={})=>{
    const captured=scope();authorized(captured);if(!canPrepareRecipe())throw denied();guard.assertAuthorized?.();const data=await request('workflow.recipes');guard.assertAuthorized?.();
    const recipe=root.WFCadRecipe.build(drawing,products(),data.catalog||[]);authorized(captured);
    if(!await root.WFFlowWorkspace?.prepareRecipeDraft(recipe))throw Object.assign(Error('CANCELLED'),{code:'CANCELLED'});
   }
  }});
  const dispose=instance.dispose;instance.dispose=()=>{live=false;dispose();};
 }
 page=root.WFOperations.register({id:'cad',title,subtitle,parent:'dashboard',onEnter:mount,onLanguage:()=>instance?.updateLanguage(root.WFOperations.locale())});
 const previous=root.showPage;
 root.showPage=function(id){
  if(id!=='cad'&&page.page.classList.contains('active')&&instance&&!instance.canLeave()){
   root.history.replaceState({...root.history.state,page:'cad'},'','#cad');return false;
  }
  return previous.apply(this,arguments);
 };
 new MutationObserver(()=>{if(!page.page.classList.contains('active')&&instance){instance.dispose();instance=null;}}).observe(page.page,{attributes:true,attributeFilter:['class']});
 const beforeUnload=e=>{if(instance?.hasUnsavedChanges()){e.preventDefault();e.returnValue='';}};root.addEventListener('beforeunload',beforeUnload);
 root.addEventListener('pagehide',()=>{instance?.dispose();instance=null;});
 const updateGuard=()=>root.WFAppUpdates?.registerGuard?.('furniture-cad',()=>!!instance?.hasUnsavedChanges());
 updateGuard();root.addEventListener('load',updateGuard,{once:true});
 root.WFCad=Object.freeze({canOpen:()=>!!scope(),open:()=>root.WFOperations.open('cad'),title:lang=>title[lang]||title.en});
})(window);
