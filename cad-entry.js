/* Mark CAD in the ordinary company router, fenced to the verified actor. */
(function(root){
 'use strict';
  if(root.WFBusinessApp||root.WFMarkChatApp||root.WFAndroidEdition?.management)return;
 const doc=root.document;if(!doc||!root.WFOperations)return;
 const assetBase=doc.currentScript?.src||doc.baseURI;
 const title={ar:'مارك كاد',en:'Mark CAD',tr:'Mark CAD',fr:'Mark CAD',ru:'Mark CAD'};
 const subtitle={ar:'ارسم القطع، راجع الأبعاد، وجهّز المواد للموديل.',en:'Draw parts, check dimensions and prepare model materials.',tr:'Parçaları çizin, ölçüleri kontrol edin ve model malzemelerini hazırlayın.',fr:'Dessinez les pièces, vérifiez les dimensions et préparez les matières du modèle.',ru:'Нарисуйте детали, проверьте размеры и подготовьте материалы модели.'};
 let page,instance=null,drawingOrigin='dashboard',toolbarExit=false;
 const denied=()=>Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
 const loaderCopy={
  ar:['جارٍ فتح مساحة الرسم…','تعذّر تحميل أدوات الرسم.','إعادة المحاولة','رجوع','يتطلب فتح الرسم مساحة عمل مصرحاً بها.'],
  en:['Opening the drawing workspace…','Drawing tools could not be loaded.','Retry','Back','An authorized workspace is required to open this drawing.'],
  tr:['Çizim alanı açılıyor…','Çizim araçları yüklenemedi.','Tekrar dene','Geri','Çizimi açmak için yetkili bir çalışma alanı gerekir.'],
  fr:['Ouverture de l’espace de dessin…','Impossible de charger les outils de dessin.','Réessayer','Retour','Un espace de travail autorisé est requis pour ouvrir le dessin.'],
  ru:['Открывается рабочая область…','Не удалось загрузить инструменты чертежа.','Повторить','Назад','Для чертежа требуется доступ к рабочему пространству.']
 };
 const runtimeTemplate=doc.querySelector('#cad-runtime-scripts');
 const runtimeStyles=runtimeTemplate?.content.querySelector('link[rel=stylesheet]');
 let entryState='',entryTicket=0;
 async function loadRuntime(){
   const {loadCadRuntime}=await import(new URL('modules/cad/runtime-loader.mjs?v=813',assetBase));
   return loadCadRuntime();
 }
 function showEntryState(state){
  entryState=state;
  const words=loaderCopy[root.WFOperations.locale()]||loaderCopy.en;
  const status=doc.createElement('p');status.setAttribute('role','status');if(state==='locked')status.className='cad-locked';
  status.textContent=words[state==='loading'?0:state==='failed'?1:4];
  const back=doc.createElement('button');back.type='button';back.className='btn';back.textContent=words[3];
  back.onclick=()=>root.showPage(root.WFAccountAccess?.canRoute?.(drawingOrigin)===false?'dashboard':drawingOrigin);
  const panel=doc.createElement('section');panel.className='wf-ops-card';panel.append(status);
  if(state==='failed'){
    const retry=doc.createElement('button');retry.type='button';retry.className='btn btn-p';
    retry.textContent=words[2];retry.onclick=enter;panel.append(retry);
  }
  panel.append(back);page.body.replaceChildren(panel);
 }
 function enter(){
  if(!page?.page.classList.contains('active'))return;
  if(instance){instance.refreshScope();return;}
  if(!scope()){entryTicket++;showEntryState('locked');return;}
  const ready=root.WFCadWorkspace&&(!runtimeTemplate||root.WFCadRecipe&&root.WFCadCloud)&&
    (!runtimeStyles||runtimeTemplate.dataset.cadRuntimeReady==='true');
  if(ready){entryState='';mount();return;}
  const ticket=++entryTicket;
  showEntryState('loading');
  loadRuntime().then(()=>{
    if(ticket===entryTicket&&page.page.classList.contains('active'))enter();
  },()=>{
    if(ticket===entryTicket&&page.page.classList.contains('active'))showEntryState(scope()?'failed':'locked');
  });
 }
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
   onWardrobeEnter:armWardrobeBack,
   onWardrobeExit:()=>{if(root.history.state?.wfWardrobe===wardrobeEntry)root.history.back();},
   onBack:()=>{
    page.body.querySelector('[data-cad-action="backToMain"]')?.focus({preventScroll:true});
    const destination='dashboard';
    toolbarExit=true;
    try{return root.showPage(destination);}finally{toolbarExit=false;}
   },
   getScope:()=>live?scope():'',getPreferenceScope:()=>{
     if(!live||!scope())return '';
     const cloud=root.WFCloud.getSnapshot(),actor=root.WFAccountAccess.service.getSnapshot().currentAccount;
     return JSON.stringify([cloud.workspaceId,cloud.userId,actor.id]);
   },getWorkspaceId:()=>root.WFCloud?.getSnapshot?.().workspaceId||'',getProducts:products,canPrepareRecipe,privateCopies,
   async canAskCompany(){
     if(!canFile('assistant.view')||!canFile('manufacturing.view'))return false;
     return (await request('cad.aiStatus')).configured===true;
   },
   async askCompany({requestId,question,lang,context,signal}){
     const check=()=>{if(signal?.aborted||!canFile('assistant.view')||!canFile('manufacturing.view'))throw denied();};
     const result=await request('cad.ask',{requestId,question,lang,context},{assertAuthorized:check,signal});
     return result.answer;
   },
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
 page=root.WFOperations.register({id:'cad',canvasNavigation:true,title,subtitle,parent:'dashboard',onEnter:enter,onHistory:wardrobeHistory,onLanguage:()=>{
   if(instance)instance.updateLanguage(root.WFOperations.locale());else if(entryState)showEntryState(entryState);
 }});
 const resumeAuthorized=()=>{if(entryState==='locked'&&scope())enter();};
 for(const name of ['wf-cloud-session-change','wf-account-access-change'])root.addEventListener(name,resumeAuthorized);
 new MutationObserver(resumeAuthorized).observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
 const exitCopy={
  ar:['مغادرة مساحة الرسم؟','يمكنك متابعة الرسم أو العودة إلى الصفحة السابقة.','لديك تعديلات غير محفوظة. ستفقدها إذا غادرت الآن.','متابعة الرسم','مغادرة الرسم','مغادرة دون حفظ'],
  en:['Leave the drawing workspace?','Continue drawing or return to the previous page.','Your unsaved changes will be lost if you leave now.','Continue drawing','Leave drawing','Leave without saving'],
  tr:['Çizim alanından çıkılsın mı?','Çizime devam edebilir veya önceki sayfaya dönebilirsiniz.','Şimdi çıkarsanız kaydedilmemiş değişiklikler kaybolur.','Çizime devam et','Çık','Kaydetmeden çık'],
  fr:['Quitter le dessin ?','Continuez le dessin ou revenez à la page précédente.','Si vous quittez maintenant, vos modifications non enregistrées seront perdues.','Continuer le dessin','Quitter le dessin','Quitter sans enregistrer'],
  ru:['Выйти из чертежа?','Продолжите работу или вернитесь на предыдущую страницу.','При выходе несохранённые изменения будут потеряны.','Продолжить работу','Выйти','Выйти без сохранения']
 };
 const previous=root.showPage;
 let exitDialog=null;
 // One same-page entry protects the editor even when CAD was opened by a direct link.
 // Colour, shelf, station and camera changes never add browser history.
 const wardrobeEntry='wardrobe-'+Math.random().toString(36).slice(2);
 function armWardrobeBack(){
  const state=root.history.state;
  if(state?.wfWardrobe===wardrobeEntry)return;
  const base={...state,page:'cad',wfWardrobeBase:wardrobeEntry};
  delete base.wfWardrobe;
  if(state?.wfWardrobeBase!==wardrobeEntry||state.wfWardrobe)root.history.replaceState(base,'','#cad');
  root.history.pushState({...base,wfWardrobe:wardrobeEntry},'','#cad');
 }
 function wardrobeHistory(event){
  if(!instance?.wardrobeOpen?.()||!scope()||event.state?.wfWardrobeBase!==wardrobeEntry||event.state?.wfWardrobe===wardrobeEntry)return false;
  if(!instance.stepBack())return false;
  if(instance.wardrobeOpen())armWardrobeBack();
  return true;
 }
 function restoreCadHistory(){
  if(root.location.hash!=='#cad')root.history.pushState({...root.history.state,page:'cad'},'','#cad');
 }
 root.showPage=function(id,pushHistory=true){
  if(id==='cad'){
   const route=doc.querySelector('.page.active')?.id;
   if(route?.startsWith('page-')&&route!=='page-cad')drawingOrigin=route.slice(5);
   return previous.apply(this,arguments);
  }
  if(!page.page.classList.contains('active')||!instance||!scope())return previous.apply(this,arguments);
  if(exitDialog)return false;
  if(pushHistory===false&&instance.stepBack()){
   restoreCadHistory();return false;
  }
  if(pushHistory===false){id='dashboard';arguments[0]='dashboard';}
  const dirty=instance.hasUnsavedChanges();
  if(!dirty&&(toolbarExit||pushHistory===false))return previous.apply(this,arguments);
  if(id!=='dashboard'&&pushHistory!==false&&!dirty&&!toolbarExit)return previous.apply(this,arguments);
  const historyNavigation=pushHistory===false;
  const returnFocus=doc.activeElement;
  const words=exitCopy[root.WFOperations.locale()]||exitCopy.en;
  const owner=instance,actor=scope(),args=Array.from(arguments),receiver=this;
  if(dirty&&instance.requestArcLeave?.(()=>{
   if(instance!==owner||scope()!==actor||!page.page.classList.contains('active'))return;
   if(owner.hasUnsavedChanges())root.showPage.apply(receiver,args);
   else previous.apply(receiver,args);
  }))return false;
  const dialog=doc.createElement('dialog');
  if(typeof dialog.showModal!=='function'){
   if(root.confirm(words[0]+' '+words[dirty?2:1]))return previous.apply(this,args);
   if(historyNavigation)restoreCadHistory();return false;
  }
  dialog.className='cad-exit-dialog';
  dialog.setAttribute('aria-labelledby','cad-exit-heading');dialog.setAttribute('aria-describedby','cad-exit-message');
  const heading=doc.createElement('h2'),message=doc.createElement('p'),actions=doc.createElement('div');
  const face=doc.createElement('img');face.className='cad-exit-face';face.alt='';
  face.src=root.WFMarkSectionIcons?.artwork?.('cad')||new URL('assets/mark-section/cad.webp',assetBase).href;face.width=64;face.height=64;
  heading.id='cad-exit-heading';heading.textContent=words[0];
  message.id='cad-exit-message';message.textContent=words[dirty?2:1];
  actions.className='cad-exit-actions';
  const stay=doc.createElement('button'),leave=doc.createElement('button');
  stay.type=leave.type='button';stay.className='cad-button cad-primary';leave.className='cad-button';
  stay.textContent=words[3];stay.autofocus=true;leave.textContent=words[dirty?5:4];
  actions.append(stay);
  if(dirty&&owner.canDownloadExitCopy?.()){
   const copy=doc.createElement('button');copy.type='button';copy.className='cad-button';
   const downloadCopy={ar:'تنزيل نسخة المشروع',en:'Download project copy',tr:'Proje kopyasını indir',fr:'Télécharger le projet',ru:'Скачать копию проекта'};
   copy.textContent=downloadCopy[root.WFOperations.locale()]||downloadCopy.en;
   const directSave=typeof root.showSaveFilePicker==='function'&&typeof owner.saveExitFile==='function';
   if(directSave){
    const labels={ar:'حفظ ومغادرة الرسم',en:'Save and leave drawing',tr:'Kaydet ve çık',fr:'Enregistrer et quitter',ru:'Сохранить и выйти'};
    copy.textContent=labels[root.WFOperations.locale()]||labels.en;
   }
   copy.onclick=async()=>{
    if(instance!==owner||scope()!==actor)return;
    if(directSave){
     copy.disabled=leave.disabled=true;
     try{
      if(await owner.saveExitFile()&&exitDialog===dialog)finishExit(true);
     }catch(error){
      if(error.name!=='AbortError'){
       const errors={ar:'تعذّر حفظ الملف. ما زال الرسم مفتوحًا.',en:'The file could not be saved. Your drawing is still open.',tr:'Dosya kaydedilemedi. Çizim açık.',fr:'Échec de l’enregistrement. Le dessin reste ouvert.',ru:'Сохранить файл не удалось. Чертёж открыт.'};
       message.textContent=errors[root.WFOperations.locale()]||errors.en;
      }
     }finally{copy.disabled=leave.disabled=false;}
     return;
    }
    if(!owner.downloadExitCopy())return;
    copy.disabled=true;message.textContent=words[1];leave.textContent=words[4];leave.focus();
   };
   actions.append(copy);
  }
  actions.append(leave);dialog.append(face,heading,message,actions);
  function finishExit(confirmed){
   if(exitDialog!==dialog)return;
   if(dialog.open)dialog.close(confirmed?'leave':'');
   exitDialog=null;dialog.remove();
   if(instance!==owner||!page.page.classList.contains('active')||scope()!==actor)return;
   if(confirmed){
    if(historyNavigation&&root.location.hash==='#cad')args[1]=true;
    previous.apply(receiver,args);
   }else{
    if(historyNavigation)restoreCadHistory();
    if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
   }
  }
  stay.onclick=()=>finishExit(false);leave.onclick=()=>finishExit(true);
  dialog.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();finishExit(false);}
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();finishExit(false);});
  dialog.addEventListener('close',()=>finishExit(dialog.returnValue==='leave'),{once:true});
  (page.body.querySelector('.wf-cad')||page.body).append(dialog);
  exitDialog=dialog;dialog.showModal();return false;
 };
 new MutationObserver(()=>{if(!page.page.classList.contains('active')){
   entryTicket++;entryState='';
   if(instance){if(exitDialog?.open)exitDialog.close();instance.dispose();instance=null;}
 }}).observe(page.page,{attributes:true,attributeFilter:['class']});
 const beforeUnload=e=>{if(instance?.hasUnsavedChanges()){e.preventDefault();e.returnValue='';}};root.addEventListener('beforeunload',beforeUnload);
 root.addEventListener('pagehide',event=>{
  if(event.persisted)return;
  instance?.dispose();instance=null;
 });
 const updateGuard=()=>root.WFAppUpdates?.registerGuard?.('furniture-cad',()=>!!instance?.hasUnsavedChanges());
 updateGuard();root.addEventListener('load',updateGuard,{once:true});
 root.WFCad=Object.freeze({backFromWardrobe:()=>!!(page.page.classList.contains('active')&&scope()&&instance?.wardrobeOpen?.()&&instance.stepBack()),canOpen:()=>!!scope(),open:()=>root.WFOperations.open('cad'),title:lang=>title[lang]||title.en});
})(window);
