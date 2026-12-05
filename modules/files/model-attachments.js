/* Device copies of files attached to a furniture model. Product records stay small. */
(() => {
  'use strict';
  if (window.MarkModelAttachments) return;
  const source=document.currentScript?.src || location.href;
  const ui={
    title:['ملفات الموديل على هذا الجهاز','Model files on this device','Bu cihazdaki model dosyaları','Fichiers du modèle sur cet appareil','Файлы модели на этом устройстве'],
    empty:['لا توجد ملفات لهذا الموديل على هذا الجهاز','No files for this model on this device','Bu cihazda bu modele ait dosya yok','Aucun fichier de ce modèle sur cet appareil','На устройстве нет файлов этой модели'],
    download:['تنزيل','Download','İndir','Télécharger','Скачать'],
    remove:['إزالة','Remove','Kaldır','Retirer','Убрать'],
    add:['إرفاق ملفات','Attach files','Dosya ekle','Joindre des fichiers','Прикрепить файлы'],
    pending:['بانتظار حفظ الموديل','Pending model save','Model kaydı bekleniyor','En attente de sauvegarde du modèle','Ожидает сохранения модели'],
    browse:['اختيار مجلد الحفظ','Choose a save folder','Kayıt klasörü seç','Choisir le dossier','Выбрать папку'],
    retry:['حفظ في مجلد الهاتف','Save to device folder','Cihaz klasörüne kaydet','Enregistrer dans le dossier','Сохранить в папку устройства'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    local:['محفوظ داخل التطبيق','Saved in the app','Uygulamada kayıtlı','Enregistré dans l’application','Сохранено в приложении'],
    failed:['تعذّر حفظ النسخة في المجلد','Folder copy failed','Klasöre kaydedilemedi','Échec de la copie vers le dossier','Не удалось сохранить копию в папке'],
    choose:['سيُحفظ داخل مجلد Mark Robot عند حفظ الموديل.','The Mark Robot folder will be used when saving a model.','Model kaydedildiğinde Mark Robot klasörü kullanılacak.','Le dossier Mark Robot sera utilisé pour ce modèle.','Для модели будет использована папка Mark Robot.'],
    format:['المعاينة غير متاحة لهذه الصيغة','No preview for this format','Bu biçim için önizleme yok','Aucun aperçu pour ce format','Для этого формата нет предпросмотра']
  };
  const language=()=>document.documentElement.lang.toLowerCase().split('-')[0];
  const t=k=>ui[k][Math.max(0,['ar','en','tr','fr','ru'].indexOf(language()))];
  const error=code=>Object.assign(new Error(code),{code});
  const clean=value=>String(value||'').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,'_').replace(/^[. ]+|[. ]+$/g,'').slice(0,140);
  const isPdf=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name||'');
  const isVideo=f=>f.type.startsWith('video/')||/\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name||'');
  function scope(permission){
    const access=window.WFAccountAccess;
    if(['locked','checking'].includes(document.documentElement.dataset.wfAccountState) || (access && !access.can(permission)))throw error('ACCESS_DENIED');
    const cloud=window.WFCloud?.getSnapshot?.(),account=access?.service?.getSnapshot?.()?.currentAccount || cloud?.currentAccount;
    return JSON.stringify([cloud?.workspaceId || 'device',account?.id || 'local']);
  }
  function current(key,permission){if(scope(permission)!==key)throw error('SCOPE_CHANGED');}
  let opened;
  function db(){
    return opened ||= new Promise((ok,fail)=>{
      const req=indexedDB.open('MarkRobotModelAttachments',1);
      req.onupgradeneeded=()=>{
        const store=req.result.createObjectStore('files',{keyPath:'id'});store.createIndex('product',['scope','productId']);store.createIndex('model',['scope','model']);
        req.result.createObjectStore('folders');
      };
      req.onerror=()=>fail(req.error);req.onblocked=()=>fail(error('STORAGE_BLOCKED'));
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opened=null;};ok(db);};
    }).catch(ex=>{opened=null;throw ex;});
  }
  async function operation(store,mode,run){
    const database=await db();
    return new Promise((ok,fail)=>{
      const tx=database.transaction(store,mode),req=run(tx.objectStore(store));let result;
      req.onsuccess=()=>{result=req.result;};tx.oncomplete=()=>ok(result);tx.onabort=()=>fail(tx.error||req.error);tx.onerror=()=>{};
    });
  }
  const read=id=>operation('files','readonly',s=>s.get(id));
  const put=row=>operation('files','readwrite',s=>s.put(row));
  const folder=key=>operation('folders','readonly',s=>s.get(key));
  const actions=new Map();
  let activePort;
  function sendNative(port,request,requestId=crypto.randomUUID()){
    if(activePort!==port){
      activePort=port;
      port.onmessage=e=>{try{const result=JSON.parse(e.data);actions.get(result.requestId)?.(result);}catch{}};
    }
    return new Promise((ok,fail)=>{
      const timer=setTimeout(()=>{actions.delete(requestId);fail(error('SAVE_TIMEOUT'));},120000);
      actions.set(requestId,result=>{
        clearTimeout(timer);actions.delete(requestId);
        if(result.ok)ok(result);
        else fail(error(result.error||'SAVE_FAILED'));
      });
      try{port.postMessage(JSON.stringify({...request,requestId}));}catch(ex){clearTimeout(timer);actions.delete(requestId);fail(ex);}
    });
  }
  async function base64(blob){
    return new Promise((ok,fail)=>{
      const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=()=>fail(reader.error);reader.readAsDataURL(blob);
    });
  }
  async function fingerprint(attachment){
    // Hash constant-size slices so large videos never enter RAM in a single allocation.
    const chunkSize=2*1024*1024,parts=[];
    for(let pos=0;pos<attachment.size;pos+=chunkSize){
      const data=await attachment.slice(pos,pos+chunkSize).arrayBuffer();
      parts.push(await crypto.subtle.digest('SHA-256',data));
    }
    const digest=await crypto.subtle.digest('SHA-256',await new Blob(parts).arrayBuffer());
    return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function copyNative(model, file, check, onProgress=()=>{}){
    const port=window.MarkModelFiles;
    if(!port)throw error('SAVE_FAILED');
    const meta={model:clean(model),name:clean(file.name)||'file',type:file.type||'application/octet-stream'};
    let result;
    if(file.size<=18*1024*1024){
      const bytes=await base64(file);check();
      result=await sendNative(port,{action:'save',...meta,bytes});
    }else{
      const id=crypto.randomUUID();check();
      try{
        await sendNative(port,{action:'begin',...meta,size:file.size},id);
        const size=384*1024;
        for(let pos=0;pos<file.size;pos+=size){
          const part=file.slice(pos,pos+size),bytes=await base64(part);check();
          const ack=await sendNative(port,{action:'chunk',offset:pos,bytes},id);
          if(ack.offset!==pos+part.size)throw error('OFFSET_MISMATCH');
          onProgress(ack.offset);
        }
        check();result=await sendNative(port,{action:'finish'},id);
      }catch(ex){try{port.postMessage(JSON.stringify({action:'cancel',requestId:id}));}catch{}throw ex;}
    }
    if(typeof result.path!=='string'||!result.path)throw error('SAVE_FAILED');
    onProgress(file.size);return result.path;
  }
  async function copy(row,permission){
    if(window.MarkModelFiles)return copyNative(row.model,row.file,()=>current(row.scope,permission));
    const root=await folder(row.scope);current(row.scope,permission);if(!root)return '';
    if(await root.queryPermission({mode:'readwrite'})!=='granted')throw error('FOLDER_PERMISSION');
    let dir=root;
    for(const name of ['Mark Robot','Models',clean(row.model)])dir=await dir.getDirectoryHandle(name,{create:true});
    const original=clean(row.file.name)||'file',split=original.lastIndexOf('.');
    let actual=original,i=1;
    for(;;){try{await dir.getFileHandle(actual);}catch(ex){if(ex.name==='NotFoundError')break;throw ex;}
      const suffix=split>0?original.slice(split):'';actual=(split>0?original.slice(0,split):original)+' ('+(++i)+')'+suffix;
    }
    current(row.scope,permission);
    const handle=await dir.getFileHandle(actual,{create:true});const stream=await handle.createWritable();
    try{await stream.write(row.file);current(row.scope,permission);await stream.close();}catch(ex){try{await stream.abort();}catch{}throw ex;}
    return [root.name,'Mark Robot','Models',clean(row.model),actual].join('/');
  }
  let queue=Promise.resolve();
  async function file(modelName,attachment,options={}){
    if(!(attachment instanceof Blob)||!attachment.name||!clean(modelName))throw error('INVALID_ATTACHMENT');
    const permission=options.productId!=null?'products.edit':'@route:cad',key=scope(permission);
    const run=async()=>{
      current(key,permission);
      const digest=await fingerprint(attachment);
      const name=String(modelName).trim();
      const id=JSON.stringify([key,options.productId==null?'designer':String(options.productId),name,attachment.name,digest]);
      const save=async()=>{
        current(key,permission);
        let row=await read(id);
        if(!row){row={id,scope:key,model:name,productId:options.productId??null,file:attachment,created:Date.now(),path:''};await put(row);}
        if(!row.path){
          try{current(key,permission);row.path=await copy(row,permission);if(row.path)await put(row);}
          catch(ex){throw Object.assign(ex,{localSaved:true});}
        }
        return {external:Boolean(row.path),path:row.path,localSaved:true};
      };
      return navigator.locks?.request?navigator.locks.request('mark-model-files:'+key,save):save();
    };
    const task=queue.then(run);queue=task.catch(()=>{});return task;
  }
  let pdfLoader;
  async function pdf(){
    if(window.WFPrivatePdf)return window.WFPrivatePdf;
    return pdfLoader ||= new Promise((ok,fail)=>{
      const script=document.createElement('script');
      script.src=new URL('../chat/private-pdf.js?v=300',source).href;
      script.onload=()=>window.WFPrivatePdf?ok(window.WFPrivatePdf):fail(error('PDF_UNAVAILABLE'));
      script.onerror=()=>fail(error('PDF_UNAVAILABLE'));document.head.append(script);
    }).catch(ex=>{pdfLoader=null;throw ex;});
  }
  async function render(container,f,signal){
    if(signal.aborted)return;
    if(isPdf(f)){
      const viewer=await pdf();if(!signal.aborted)await viewer.render({container,blob:f,signal,lang:language(),title:f.name});return;
    }
    const tag=isVideo(f)?'video':f.type.startsWith('audio/')?'audio':/^image\/(png|jpe?g|gif|webp|avif)$/.test(f.type)?'img':'';
    if(!tag){container.textContent=t('format');return;}
    const el=document.createElement(tag),url=URL.createObjectURL(f);el.src=url;
    if(tag==='img')el.alt=f.name;else{el.controls=true;el.preload='metadata';el.playsInline=true;}
    el.style.cssText='display:block;max-width:100%;max-height:65dvh;margin:auto';
    container.replaceChildren(el);
    signal.addEventListener('abort',()=>{el.removeAttribute('src');el.load?.();URL.revokeObjectURL(url);},{once:true});
  }
  const card=document.querySelector('#modelAttachmentCard');
  let active=null,stage=[],revision=0;
  const button=(title,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn btn-s btn-sm';b.textContent=title;b.onclick=fn;return b;};
  async function rowsFor(key,model){
    const [byId,byName]=await Promise.all([
      operation('files','readonly',s=>s.index('product').getAll([key,model.id])),
      operation('files','readonly',s=>s.index('model').getAll([key,model.name]))
    ]);
    return [...byId,...byName.filter(r=>r.productId==null)].sort((a,b)=>a.created-b.created);
  }
  function open(f,guard=()=>{}){
    const d=document.createElement('dialog'),title=document.createElement('h3'),media=document.createElement('section'),stop=new AbortController();
    d.className='wf-collab-dialog';d.style.padding='1rem';title.textContent=f.name;d.append(title,media,button(t('download'),()=>{
      guard();const a=document.createElement('a'),url=URL.createObjectURL(f);a.download=f.name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }),button(t('close'),()=>d.close()));
    d.onclose=()=>{stop.abort();d.remove();};document.body.append(d);d.showModal();
    render(media,f,stop.signal).catch(ex=>{if(!stop.signal.aborted)media.textContent=ex.message;});
  }
  function describe(node,filename,detail){const text=document.createElement('bdi');text.textContent=filename;const hint=document.createElement('small');hint.textContent=detail;node.append(text,' · ',hint);}
  async function draw(){
    if(!card)return;const ticket=++revision,model=active;
    const list=card.querySelector('[data-list]');list.replaceChildren();
    for(const f of stage){
      const row=document.createElement('p');describe(row,f.name,t('pending'));
      row.append(' ',button(t('remove'),()=>{stage=stage.filter(item=>item!==f);draw().catch(()=>{});}));list.append(row);
    }
    if(!model)return;
    const key=scope('products.edit');
    const rows=await rowsFor(key,model);
    if(ticket!==revision || scope('products.edit')!==key)return;
    for(const row of rows){
      const line=document.createElement('p');line.append(button(row.file.name,()=>{current(key,'products.edit');open(row.file,()=>current(key,'products.edit'));}),' · ',row.path||t('local'));
      if(!row.path && (window.MarkModelFiles||window.showDirectoryPicker))line.append(' ',button(t('retry'),async e=>{
        e.currentTarget.disabled=true;
        try{const receipt=await file(row.model,row.file,{productId:row.productId});if(!receipt.external)card.querySelector('[role=status]').textContent=t('choose');}
        catch(ex){card.querySelector('[role=status]').textContent=t('failed')+' · '+ex.message;}finally{draw().catch(()=>{});}
      }));
      list.append(line);
    }
  }
  function reset(model=null){active=model;stage=[];revision++;
    const cover=document.getElementById('prImgInput');if(cover)cover.value='';
    if(card){card.querySelector('[role=status]').textContent='';draw().catch(()=>{});}
  }
  function prepare(cover){
    const files=stage.slice();if(cover)files.push(cover);return {files,scope:files.length?scope('products.edit'):null};
  }
  async function commit(model,selection){
    const files=selection.files;
    const errors=[];
    for(const f of files){try{current(selection.scope,'products.edit');await file(model.name,f,{productId:model.id});}catch(ex){errors.push(f.name+' · '+ex.message);}}
    if(errors.length){try{current(selection.scope,'products.edit');active=model;await draw();}catch{}}
    return errors.join(', ');
  }
  if(card){
    const input=document.createElement('input');input.type='file';input.multiple=true;input.hidden=true;
    input.onchange=()=>{stage.push(...input.files);input.value='';draw().catch(()=>{});};
    card.querySelector('h3').textContent=t('title');
    const controls=card.querySelector('[data-actions]');controls.append(button(t('add'),()=>input.click()),input);
    if(window.showDirectoryPicker&&!window.MarkModelFiles)controls.append(button(t('browse'),async()=>{
      try{
        const key=scope('products.edit'),selected=await window.showDirectoryPicker({mode:'readwrite',id:'mark-model-files'});
        current(key,'products.edit');await operation('folders','readwrite',s=>s.put(selected,key));card.querySelector('[role=status]').textContent=t('choose');
      }catch(ex){if(ex.name!=='AbortError')card.querySelector('[role=status]').textContent=ex.message;}
    }));
  }
  function mountProduct(actions,model){
    if(actions.querySelector('[data-model-files]') || !model)return;
    const link=button(t('title'),async event=>{
      event.stopPropagation();
      let key;try{key=scope('products.view');}catch{return;}
      const d=document.createElement('dialog'),h=document.createElement('h3'),list=document.createElement('div');
      d.className='wf-collab-dialog';d.style.padding='1rem';h.textContent=model.name;
      d.append(h,list,button(t('close'),()=>d.close()));document.body.append(d);d.showModal();
      d.onclose=()=>d.remove();
      try{
        const rows=await rowsFor(key,model);current(key,'products.view');if(!d.open)return;
        if(!rows.length)list.textContent=t('empty');
        for(const row of rows){
          const entry=document.createElement('p');
          entry.append(button(row.file.name,()=>{current(key,'products.view');open(row.file,()=>current(key,'products.view'));}),' · ',row.path||t('local'));
          list.append(entry);
        }
      }catch(ex){if(d.open)list.textContent=ex.message;}
    });
    link.dataset.modelFiles='';actions.append(link);
  }
  window.MarkModelAttachments=Object.freeze({file,render,copyNative,mountProduct,supportedPreview:f=>isPdf(f)||isVideo(f),reset,prepare,commit});
})();
