/* Founder manufacturing workspace. Every operation names its company and actor. */
(function(root){
 'use strict';
 const doc=root.document;if(!doc)return;
 const assetBase=doc.currentScript?.src||doc.baseURI;
 const COPY={
  title:['إدارة التصنيع','Manufacturing control','Üretim yönetimi','Pilotage de fabrication','Управление производством'],
  intro:['اختار الشركة، ورتّب مسارها بإيدك. مارك بيربط الطلبية بالمسؤول والمواد والخطوة الجاية.','Choose a company and arrange its route by touch. Mark connects orders, people, materials and the next action.','Şirketi seçin ve akışını dokunarak düzenleyin. Mark siparişi, sorumluyu, malzemeyi ve sonraki adımı birleştirir.','Choisissez une société et organisez son parcours au toucher. Mark relie commandes, responsables, matières et prochaine étape.','Выберите компанию и настройте процесс касанием. Mark связывает заказы, исполнителей, материалы и следующий шаг.'],
  company:['الشركة','Company','Şirket','Société','Компания'],choose:['اختار الشركة','Choose a company','Şirket seçin','Choisir une société','Выберите компанию'],
  workflow:['المسارات والتصنيع','Workflows & production','Akışlar ve üretim','Parcours et production','Процессы и производство'],
  cad:['مارك كاد','Mark CAD','Mark CAD','Mark CAD','Mark CAD'],
  empty:['اختار الشركة لتفتح لوحة العمل الخاصة فيها.','Choose a company to open its workspace.','Çalışma alanını açmak için şirket seçin.','Choisissez une société pour ouvrir son espace.','Выберите компанию, чтобы открыть рабочую область.'],
  loading:['عم نجهّز مساحة الشركة…','Opening the company workspace…','Şirket alanı açılıyor…','Ouverture de l’espace société…','Открытие рабочей области…'],
  error:['تعذّر فتح مساحة الشركة. جرّب مرة تانية بعد التحقق من الاتصال والصلاحية.','Could not open this workspace. Check the connection and your access, then retry.','Alan açılamadı. Bağlantıyı ve yetkinizi kontrol edip tekrar deneyin.','Impossible d’ouvrir cet espace. Vérifiez la connexion et vos droits puis réessayez.','Не удалось открыть область. Проверьте подключение и права, затем повторите.'],
  locked:['انتهت صلاحية مساحة الإدارة. سجّل الدخول لنكمل.','Administration access ended. Sign in to continue.','Yönetim erişimi sona erdi. Devam etmek için giriş yapın.','L’accès administrateur a expiré. Reconnectez-vous.','Доступ администратора завершён. Войдите снова.'],
  retry:['إعادة المحاولة','Retry','Yeniden dene','Réessayer','Повторить'],more:['شركات إضافية','More companies','Diğer şirketler','Autres sociétés','Другие компании'],
  unavailable:['القسم يحتاج تحميل التحديث. احفظ شغلك ثم أعد فتح التطبيق.','This section needs the update. Save your work, then reopen the app.','Bu bölüm için güncelleme gerekli. Çalışmanızı kaydedip uygulamayı yeniden açın.','Ce module nécessite la mise à jour. Enregistrez puis rouvrez l’application.','Для раздела нужно обновление. Сохраните работу и откройте приложение снова.'],
  recipe:['راجع المواد والكميات ثم اعتمد الوصفة للموديل.','Review the materials and quantities, then accept the model recipe.','Malzeme ve miktarları inceleyip model reçetesini onaylayın.','Vérifiez les matières et quantités puis validez la nomenclature du modèle.','Проверьте материалы и количество, затем утвердите спецификацию модели.'],
  invalidRecipe:['اختار موديل ومواد مساحتها بالمتر المربع، وراجع الكميات الموجبة.','Choose a model and materials measured in square metres, with valid positive quantities.','Modeli ve metrekare cinsinden malzemeleri pozitif miktarlarla seçin.','Choisissez un modèle et des matières en mètres carrés avec des quantités positives valides.','Выберите модель и материалы в квадратных метрах с корректным положительным количеством.']
 };
 const languages=['ar','en','tr','fr','ru'],el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const fail=code=>Object.assign(Error(code),{code});
 const idOK=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
 function mount({host,request,getScope,companies=[],language='ar',initialCompanyId='',initialMode='workflow'}={}){
  if(!host||typeof request!=='function'||typeof getScope!=='function')return null;
  let live=true,serial=0,viewSerial=0,viewCounter=0,stagingSerial=null,pendingView=null,contextReady=false,transitionBusy=false,selected=null,current=null,products=[],mode=initialMode==='cad'?'cad':'workflow',scope=getScope(),companyRows=[],offset=0;
  const shell=el('section','pm-control'),head=el('header','pm-head'),face=el('img','pm-face'),copy=el('div'),title=el('h3'),intro=el('p'),toolbar=el('div','pm-toolbar'),label=el('label','pm-company'),labelText=el('span'),select=el('select'),more=el('button','pm-button'),modes=el('div','pm-modes'),body=el('div','pm-body'),note=el('p','pm-note');
  face.src='../assets/mark-face.svg';face.alt='';face.width=54;face.height=54;copy.append(title,intro);head.append(face,copy);
  label.append(labelText,select);toolbar.append(label,more);shell.append(head,toolbar,modes,note,body);host.replaceChildren(shell);note.setAttribute('role','status');more.type='button';
  const w=key=>COPY[key]?.[Math.max(0,languages.indexOf(language))]||key;
  const text=key=>{note.textContent=key?w(key):'';};
  const allowed=()=>live&&shell.isConnected&&!!scope&&getScope()===scope;
  const valid=(ticket,wid)=>allowed()&&ticket===serial&&selected?.id===wid;
  function assert(ticket,wid){if(!valid(ticket,wid))throw fail('ACCESS_DENIED');}
  function leave(){return !current||(typeof current.canLeave==='function'?current.canLeave()===true:!current.hasUnsavedChanges?.());}
  function clearView(){viewSerial=++viewCounter;stagingSerial=null;pendingView?.dispose?.();pendingView=null;transitionBusy=false;contextReady=false;current?.dispose?.();current=null;body.replaceChildren();products=[];}
  function lock(){serial++;clearView();selected=null;companyRows=[];select.replaceChildren();select.disabled=true;more.disabled=true;text('locked');}
  function labels(){
   shell.lang=language;shell.dir=language==='ar'?'rtl':'ltr';title.textContent=w('title');intro.textContent=w('intro');labelText.textContent=w('company');select.setAttribute('aria-label',w('company'));more.textContent=w('more');
   const choice=select.value;select.replaceChildren();const none=el('option','',w('choose'));none.value='';select.append(none);
   for(const company of companyRows){const option=el('option','',company.name);option.value=company.id;select.append(option);}select.value=choice||selected?.id||'';
   select.disabled=!allowed()||transitionBusy;
   modes.replaceChildren();for(const key of ['workflow','cad']){const button=el('button','pm-button',w(key));button.type='button';button.disabled=!contextReady||transitionBusy;button.setAttribute('aria-pressed',String(mode===key));button.onclick=()=>{if(contextReady&&!transitionBusy&&key!==mode&&leave()){mode=key;mountView();labels();}};modes.append(button);}
   if(!selected){body.replaceChildren(el('p','pm-empty',w('empty')));}current?.updateLanguage?.(language);
  }
  function addCompanies(rows){for(const c of rows||[])if(idOK(c?.id)&&typeof c.name==='string'&&c.status!=='suspended'&&!companyRows.some(x=>x.id===c.id))companyRows.push({id:c.id,name:c.name.slice(0,160)});}
  async function denyTarget(ticket,wid){
   if(!valid(ticket,wid))return;
   serial++;clearView();selected=null;companyRows=companyRows.filter(c=>c.id!==wid);labels();text('error');
   // A target may have been suspended. The separate founder check decides
   // whether the whole administration session must also be released.
   try{const data=await request('company.list',{offset:0});if(allowed()){addCompanies(data.companies);labels();}}
   catch{if(!allowed())lock();}
  }
  async function send(ticket,wid,action,payload={},options={}){
   assert(ticket,wid);options.assertAuthorized?.();
   if(!/^workflow\.[A-Za-z.]+$/.test(action))throw fail('INVALID_REQUEST');
   let result;
   try{result=await request(action,{...payload,workspaceId:wid});}
   catch(error){
    const code=error?.code||error?.publicCode;
    if(code==='ACCESS_DENIED'||code==='NOT_FOUND'&&action==='workflow.context')await denyTarget(ticket,wid);
    else if(code==='NOT_FOUND'&&valid(ticket,wid)){
     // A concurrently deleted product/run is not a revoked company session.
     // Retain the editor unless an independent context read rejects the target.
     try{await request('workflow.context',{workspaceId:wid,offset:0});}
     catch(contextError){if(['ACCESS_DENIED','NOT_FOUND'].includes(contextError?.code||contextError?.publicCode))await denyTarget(ticket,wid);}
    }
    throw error;
   }
   assert(ticket,wid);options.assertAuthorized?.();return result;
  }
  function adapter(ticket,wid,view){
   const currentView=()=>valid(ticket,wid)&&contextReady&&(view===viewSerial||view===stagingSerial);
   const guardView=()=>{if(!currentView())throw fail('ACCESS_DENIED');};
   const requestView=(action,payload={},options={})=>send(ticket,wid,action,payload,{assertAuthorized(){guardView();options.assertAuthorized?.();}});
   return {
   getScope:()=>currentView()?scope+'/'+wid+'/'+view:'',getWorkspaceId:()=>wid,getProducts:()=>currentView()?products:[],getTickets:()=>[],
   request:requestView,
   getRecipeChoices:async()=>{const data=await requestView('workflow.recipes');return {models:products.map(p=>({id:p.id,name:p.name})),materials:(data.catalog||[]).filter(m=>['m²','m2','sqm'].includes(m.unit)).map(m=>({id:m.id,name:m.label,unit:m.unit}))};},
   onRecipeHandoff:async(drawing,guard={})=>{
    guardView();guard.assertAuthorized?.();
    const data=await requestView('workflow.recipes');guard.assertAuthorized?.();
    const recipe=root.WFCadRecipe.build(drawing,products,data.catalog||[]);
    if(transitionBusy)throw fail('CANCELLED');guardView();
    const stage=el('div','pm-workspace');stage.hidden=true;body.append(stage);
    const stagedId=++viewCounter;stagingSerial=stagedId;transitionBusy=true;labels();
    const staged=root.WFFlowWorkspace?.mount(stage,{initialTab:'recipes',adapter:adapter(ticket,wid,stagedId)});pendingView=staged;
    try{
     if(!staged||await staged.ready!==true)throw fail('SERVICE_UNAVAILABLE');
     guardView();guard.assertAuthorized?.();
     if(!staged.openRecipeDraft?.(recipe))throw fail('SERVICE_UNAVAILABLE');
     if(!leave())throw fail('CANCELLED');guardView();
     const previous=current;current=staged;pendingView=null;viewSerial=stagedId;stagingSerial=null;
     previous?.dispose?.();body.replaceChildren(stage);stage.hidden=false;mode='workflow';text('recipe');
    }catch(error){staged?.dispose?.();stage.remove();if(pendingView===staged)pendingView=null;throw error;}
    finally{if(stagingSerial===stagedId)stagingSerial=null;transitionBusy=false;if(allowed())labels();}
   }
  };}
  function mountView(){
   viewSerial=++viewCounter;current?.dispose?.();current=null;body.replaceChildren();if(!selected||!contextReady)return;
   const ticket=serial,wid=selected.id;if(!valid(ticket,wid)){lock();return;}
   const area=el('div','pm-workspace');body.append(area);const view=viewSerial,bridge=adapter(ticket,wid,view);
   const cadRuntime=document.getElementById('cad-runtime-scripts');
   const cadStyles=cadRuntime?.content.querySelector('link[rel=stylesheet]');
   const cadReady=root.WFCadWorkspace&&root.WFCadRecipe&&root.WFCadCore&&root.WFCadCopy&&
     (!cadStyles||cadRuntime.dataset.cadRuntimeReady==='true');
   if(mode==='cad'&&!cadReady){
     const stillCurrent=()=>valid(ticket,wid)&&view===viewSerial&&mode==='cad'&&area.isConnected;
     const status=el('p','pm-empty',w('loading'));status.setAttribute('role','status');
     const retry=el('button','pm-button',w('retry'));retry.type='button';retry.hidden=true;
     retry.onclick=()=>{if(stillCurrent())mountView();};
     area.append(status,retry);
     current={updateLanguage(){status.textContent=w(retry.hidden?'loading':'error');retry.textContent=w('retry');}};
     import(new URL('../modules/cad/runtime-loader.mjs?v=813',assetBase))
       .then(module=>{if(stillCurrent())return module.loadCadRuntime();})
       .then(()=>{if(stillCurrent())current=root.WFCadWorkspace.mount(area,{language,adapter:bridge});})
       .catch(()=>{if(stillCurrent()){status.textContent=w('error');retry.hidden=false;}});
     return;
   }
   current=mode==='cad'?root.WFCadWorkspace.mount(area,{language,adapter:bridge}):root.WFFlowWorkspace?.mount(area,{initialTab:'work',adapter:bridge});
   if(!current)area.append(el('p','pm-empty',w('unavailable')));
  }
  async function choose(wid){
   if(!allowed()){lock();return;}if(transitionBusy){select.value=selected?.id||'';return;}if(wid===selected?.id)return;
   if(!leave()){select.value=selected?.id||'';return;}
   serial++;clearView();selected=null;text('');if(!wid){labels();return;}
   const ticket=serial,known=companyRows.find(c=>c.id===wid);selected=known||{id:wid,name:''};labels();text('loading');
   try{
    let contextOffset=0,data,allProducts=[];
    do{
     data=await send(ticket,wid,'workflow.context',{offset:contextOffset});
     if(data.workspaceId!==wid||typeof data.name!=='string'||!Array.isArray(data.products)||data.products.length>200)throw fail('INVALID_CONTEXT');
     allProducts.push(...data.products);contextOffset+=200;
     if(data.hasMore&&contextOffset>10000)throw fail('CONTEXT_TOO_LARGE');
    }while(data.hasMore);
    selected={id:wid,name:data.name.slice(0,160)};addCompanies([{...selected,status:'active'}]);products=allProducts;contextReady=true;
    text('');labels();mountView();
   }catch(error){if(!allowed()){lock();return;}if(ticket!==serial)return;text('error');body.replaceChildren();const retry=el('button','pm-button',w('retry'));retry.type='button';retry.onclick=()=>{selected=null;choose(wid);};body.append(retry);}
  }
  select.onchange=()=>{void choose(select.value);};
  more.onclick=async()=>{if(!allowed()){lock();return;}const active=scope;more.disabled=true;try{const r=await request('company.list',{offset});if(!allowed()||active!==scope)return;addCompanies(r.companies);offset+=(r.companies||[]).length;labels();more.hidden=offset>=r.total;}catch{text('error');}finally{more.disabled=!allowed();}};
  addCompanies(companies);labels();if(!scope)lock();else if(idOK(initialCompanyId))void choose(initialCompanyId);
  const beforeUnload=e=>{if(current?.hasUnsavedChanges?.()){e.preventDefault();e.returnValue='';}};root.addEventListener('beforeunload',beforeUnload);
  return {
   dispose(){if(!live)return;live=false;serial++;clearView();companyRows=[];selected=null;scope='';root.removeEventListener('beforeunload',beforeUnload);shell.remove();},
   updateLanguage(value){if(languages.includes(value))language=value;labels();},
   hasUnsavedChanges:()=>!!current?.hasUnsavedChanges?.(),canLeave:leave,
   refreshScope(){if(!allowed())lock();},selectCompany:choose,
   async revalidate(){
    if(!allowed()){lock();return false;}
    const parentScope=scope,companies=await request('company.list',{offset:0});
    if(!allowed()||parentScope!==scope){lock();return false;}
    addCompanies(companies.companies);
    if(selected){const ticket=serial,wid=selected.id;await send(ticket,wid,'workflow.context',{offset:0});}
    labels();text('');return true;
   }
  };
 }
 root.WFPlatformManufacturing=Object.freeze({mount,title:language=>COPY.title[Math.max(0,languages.indexOf(language))]});
})(window);
