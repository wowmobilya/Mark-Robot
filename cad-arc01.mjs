import {translatedOperation} from './cad-arc01-route-i18n.mjs';
import {editorText} from './cad-arc01-editor-i18n.mjs?v=524';
// The P01 package is millimetre-based. Its preview images come from the released CAD model.
const stageAssets = {
  '00_design': ['01_hero_front.png', [0, 1, 2]],
  '01_wood_parts': ['11_exploded_wood.png', [3, 4, 5, 6, 7, 8]],
  '02_frame': ['06_frame.png', [3, 4, 5]],
  '03_webbing': ['07_webbing.png', [9]],
  '04_foam': ['08_foam.png', [10]],
  '05_padding': ['09_padding.png', [10, 11]],
  '06_finished': ['10_finished.png', [11, 12, 13]]
};
const files = [
  'deliverables/MUATAZ-ARC-01-overall-dimensions.pdf',
  'cad/MUATAZ_ARC_01_COMPLETE.step',
  'deliverables/MUATAZ-ARC-01-catalogue.pdf',
  'cad/MUATAZ_ARC_01_WOOD_FRAME.step',
  'deliverables/MUATAZ-ARC-01-part-drawings.pdf',
  'data/wood_cutlist.csv',
  'drawings/dxf/ARM_INNER_RIB_PLY18.dxf',
  'drawings/dxf/ARM_OUTER_RIB_PLY18.dxf',
  'drawings/dxf/REAR_CURVED_BRIDGE_PLY18.dxf',
  'data/bom.csv',
  'docs/material-estimate.json',
  'docs/patterns/pattern-index.json',
  'docs/sewing-panel-register.csv',
  'deliverables/MUATAZ-ARC-01-manufacturing-guide.pdf'
];
const stageNames = {
  ar: ['التصميم', 'قصّ الخشب', 'تجميع الهيكل', 'التعليق', 'الإسفنج', 'التبطين', 'الكسوة'],
  en: ['Design', 'Wood cutting', 'Frame assembly', 'Webbing', 'Foam', 'Padding', 'Upholstery'],
  tr: ['Tasarım', 'Ahşap kesimi', 'İskelet montajı', 'Kolonlar', 'Sünger', 'Dolgu', 'Döşeme'],
  fr: ['Conception', 'Débit', 'Ossature', 'Sangles', 'Mousse', 'Garnissage', 'Tapisserie'],
  ru: ['Проект', 'Раскрой', 'Каркас', 'Ленты', 'Пена', 'Набивка', 'Обивка']
};

const archiveName='MUATAZ-ARC-01-complete-package.zip';
const archiveSize=95926744;
const archiveFingerprint='5391b1c8b0fd1d386d19d4f154f5f61f899ca233f12c996cc7f92a2e25c982d8';
async function matchesArchive(file){
  if(file.size!==archiveSize || !file.name.toLowerCase().endsWith('.zip') || !crypto.subtle)return false;
  // Recognize the published archive without extracting or running any of its contents.
  const sample=new Blob([file.slice(0,65536),file.slice(-65536)]);
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await sample.arrayBuffer()));
  return Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('')===archiveFingerprint;
}

const browserArchive='https://wowmobilya.github.io/Mark-Robot/workshop-models/MUATAZ-ARC-01/'+archiveName;
const downloadCopy={
  ar:['جارٍ تنزيل الحزمة','حفظ الملف','جارٍ الحفظ على الجهاز','تم الحفظ في التنزيلات','تعذّر إتمام التنزيل. أعد المحاولة.','إعادة المحاولة','فتح التنزيل في المتصفح'],
  en:['Downloading package','Save file','Saving to device','Saved in Downloads','Download could not finish. Try again.','Retry','Open download in browser'],
  tr:['Paket indiriliyor','Dosyayı kaydet','Cihaza kaydediliyor','İndirilenlere kaydedildi','İndirme tamamlanamadı.','Tekrar dene','Tarayıcıda aç'],
  fr:['Téléchargement du dossier','Enregistrer le fichier','Enregistrement en cours','Enregistré dans Téléchargements','Téléchargement interrompu.','Réessayer','Ouvrir dans le navigateur'],
  ru:['Загрузка комплекта','Сохранить файл','Сохранение на устройстве','Сохранено в загрузках','Загрузка не завершена.','Повторить','Открыть в браузере']
};

function openDownload({host,trigger,base,language,labels,allowed,make}){
  if(host.querySelector('.cad-arc01-download[open]'))return;
  const [loading,saveLabel,saving,saved,failed,retryLabel,browserLabel]=downloadCopy[language]||downloadCopy.en;
  const dialog=make('dialog','cad-sheet-dialog cad-arc01-download');
  dialog.setAttribute('aria-label',labels.package);
  const progress=make('progress');progress.max=archiveSize;progress.value=0;
  progress.style.width='100%';progress.setAttribute('aria-label',labels.package);
  const status=make('p','cad-status',loading);status.setAttribute('role','status');
  const counter=make('output');counter.dir='ltr';
  const formatter=new Intl.NumberFormat(language,{maximumFractionDigits:1});
  const cancel=make('button','cad-button',labels.close);
  const save=make('button','cad-button',saveLabel);save.hidden=true;
  const retry=make('button','cad-button',retryLabel);retry.hidden=true;
  const direct=make('a','cad-button',browserLabel);direct.href=browserArchive;
  const tools=make('div','cad-tools');tools.append(cancel,save,retry,direct);
  dialog.append(make('h3','',labels.package),status,progress,counter,tools);
  let controller,file,fileURL;
  function check(){
    if(controller.signal.aborted||!dialog.open||!allowed())throw Error('Download cancelled');
  }
  function report(bytes){
    progress.value=bytes;
    counter.textContent=formatter.format(bytes/1e6)+' / '+formatter.format(archiveSize/1e6)+' MB · '+Math.floor(bytes/archiveSize*100)+'%';
  }
  async function start(){
    controller=new AbortController();
    retry.hidden=save.hidden=true;
    status.textContent=loading;report(0);
    let reader;
    try{
      const response=await fetch(new URL(archiveName,base),{signal:controller.signal});
      check();if(!response.ok||!response.body)throw Error('Download unavailable');
      const chunks=[];let bytes=0;
      reader=response.body.getReader();
      try{
        for(;;){
          const {value,done}=await reader.read();check();
          if(done)break;
          bytes+=value.byteLength;if(bytes>archiveSize)throw Error('Unexpected size');
          chunks.push(value);report(bytes);
        }
      }catch(error){void reader.cancel().catch(()=>{});throw error;}
      finally{reader.releaseLock();}
      if(bytes!==archiveSize)throw Error('Incomplete download');
      file=new File(chunks,archiveName,{type:'application/zip'});
      if(window.MarkDeviceFiles&&!window.MarkModelFiles){status.textContent=browserLabel;return;}
      status.textContent=saveLabel;save.hidden=false;
    }catch{if(dialog.open&&allowed()){status.textContent=failed;retry.hidden=false;}}
  }
  save.onclick=async()=>{
    if(!file||save.disabled||!allowed())return;
    if(window.MarkModelFiles&&window.MarkModelAttachments?.copyNative){
      save.disabled=true;status.textContent=saving;report(0);
      try{
        await window.MarkModelAttachments.copyNative('MUATAZ ARC 01',file,check,report);
        if(dialog.open&&allowed()){status.textContent=saved;save.hidden=true;}
      }catch{if(dialog.open&&allowed())status.textContent=failed;}
      finally{save.disabled=false;}
    }else{
      fileURL??=URL.createObjectURL(file);
      const anchor=make('a');anchor.href=fileURL;anchor.download=archiveName;
      dialog.append(anchor);anchor.click();anchor.remove();
    }
  };
  cancel.onclick=()=>dialog.close();
  retry.onclick=start;
  dialog.addEventListener('close',()=>{
    controller?.abort();
    if(fileURL) setTimeout(()=>URL.revokeObjectURL(fileURL),30000);
    dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true});
  },{once:true});
  host.append(dialog);dialog.showModal();void start();
}

export async function openArc01({host,trigger,base,language,labels,allowed,saved,onEnter,onLeave,onHome,initialPanel,icon}) {
  async function read(path) {
    const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('ARC-01 file unavailable');
    return response.json();
  }
  const [model,route]=await Promise.all([read('data/manifest.json'),read('data/manufacturing_route.json')]);
  if(!allowed()||host.querySelector('[data-arc-workspace]')||!trigger?.isConnected||(!saved&&!trigger.getClientRects().length))return;
  if(model.revision!=='P01'||route.revision!==model.revision||
    !Array.isArray(model.stages)||model.stages.length!==Object.keys(stageAssets).length||
    model.stages.some(stage=>!Object.hasOwn(stageAssets,stage.id))||
    !Array.isArray(route.operations)||route.operations.length!==16)throw Error('Invalid ARC-01 package');
  function make(tag,className='',value=''){
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(value)node.textContent=value;
    return node;
  }
  function download(path,label=path.split('/').at(-1)){
    const a=make('a','cad-button',label);
    a.href=new URL(path,base).href;a.download='';
    return a;
  }
  const workspace=make('section','cad-arc01-workspace');
  workspace.dataset.arcWorkspace='';workspace.setAttribute('aria-label','wow sofa');
  workspace.lang=language;workspace.dir=language==='ar'?'rtl':'ltr';
  const title=make('h2','','wow sofa');title.tabIndex=-1;
  const back={ar:'رجوع',en:'Back',tr:'Geri',fr:'Retour',ru:'Назад'};
  const close=make('button','cad-button',back[language]||back.en);
  close.type='button';close.dataset.arcBack='';
  const header=make('header');header.append(title,close);
  const size=model.nominal_dimensions_mm;
  const dimensions=make('p','cad-muted',`P01 · ${size.width} × ${size.depth} × ${size.height} mm`);dimensions.dir='ltr';
  const status=make('p','cad-muted',labels.prototype);
  const words=({
    ar:['عمليات المرحلة','عرض المسار الكامل','ملفات وصورة المرحلة الأصلية · P01','إعادة تحميل المجسّم'],
    en:['Stage operations','Show full route','Original stage files and image · P01','Reload model'],
    tr:['Aşama işlemleri','Tüm işlemler','Orijinal aşama dosyaları ve görseli · P01','Modeli yeniden yükle'],
    fr:['Opérations de l’étape','Afficher la gamme complète','Fichiers et image d’origine · P01','Recharger le modèle'],
    ru:['Операции этапа','Весь маршрут','Исходные файлы и изображение этапа · P01','Загрузить модель снова']
  })[language]||['Stage operations','Show full route','Original stage files and image · P01','Reload model'];
  const order=Object.keys(stageAssets);
  const stages={current:saved?.stage||order[0]};
  const active=()=>workspace.isConnected&&allowed();
  function dispose(restore=false){
    if(!workspace.isConnected)return;
    for(const child of workspace.querySelectorAll('dialog[open]'))child.close();
    workspace.dispatchEvent(new Event('arc-workspace-leave'));
    workspace.remove();delete host.dataset.arcWorkspaceActive;
    onLeave?.(restore);
    if(restore&&trigger.isConnected){trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest'});}
  }
  const exitCopy={
    ar:['تغييرات غير محفوظة','حفظ والعودة إلى مارك كاد','خروج دون حفظ','متابعة التعديل','بقي المشروع مفتوحًا. تحقق من قيم المشروع واكتمال التنزيل.'],
    en:['Unsaved changes','Save and return to CAD home','Leave without saving','Continue editing','The project is still open. Check the values and that the download completed.'],
    tr:['Kaydedilmemiş değişiklikler','Kaydet ve CAD ana sayfasına dön','Kaydetmeden çık','Düzenlemeye devam et','Proje açık. Değerleri ve indirmenin tamamlandığını kontrol edin.'],
    fr:['Modifications non enregistrées','Enregistrer et revenir à l’accueil CAO','Quitter sans enregistrer','Continuer la modification','Le projet reste ouvert. Vérifiez les valeurs et le téléchargement.'],
    ru:['Несохранённые изменения','Сохранить и перейти на главную CAD','Выйти без сохранения','Продолжить редактирование','Проект открыт. Проверьте значения и завершение загрузки.']
  }[language]||['Unsaved changes','Save and return to CAD home','Leave without saving','Continue editing','Check the values and download.'];
  function finishExit(home){
    dispose(!home||!onHome);
    if(home)onHome?.();
  }
  function requestExit(home,after){
    if(!active())return;
    const previous=workspace.querySelector('[data-arc-exit]');
    if(previous?.open)return;
    // close() clears open immediately but queues the close event. A rapid
    // second route must own a fresh prompt and the only title with this id.
    previous?.remove();
    if(stages.leaveExpanded?.()&&!after)return;
    if(!stages.dirty?.()){if(after){dispose(false);after();}else finishExit(home);return;}
    const dialog=make('dialog','cad-exit-dialog cad-arc-exit-dialog'),heading=make('h3','',exitCopy[0]);
    heading.id='cad-arc-exit-title';dialog.dataset.arcExit='';dialog.setAttribute('aria-labelledby',heading.id);
    const projectName=make('p','cad-arc-exit-project',title.textContent),head=make('div','cad-arc-exit-head');
    if(icon)head.append(icon('projectReview'));head.append(projectName,heading);
    const row=make('div','cad-arc-exit-actions'),feedback=make('p','cad-muted');feedback.setAttribute('role','status');
    const actionLabels=exitCopy.slice(1,4);
    if(after)actionLabels[0]=({ar:'حفظ ومغادرة المشروع',en:'Save and leave project',tr:'Kaydet ve projeden çık',fr:'Enregistrer et quitter le projet',ru:'Сохранить и выйти из проекта'})[language]||'Save and leave project';
    const [save,discard,stay]=actionLabels.map((label,index)=>{
      const b=make('button',index===0?'cad-button cad-primary':'cad-button',label);
      b.type='button';b.dataset.arcExitAction=['save','discard','stay'][index];
      if(icon)b.prepend(icon(['save','browseBack','sketcher'][index]));row.append(b);return b;
    });
    dialog.append(head,row,feedback);workspace.append(dialog);
    // Keep the prompt inside the visible viewport when a mobile keyboard resizes or pans it.
    const visible=window.visualViewport;
    function position(){
      if(!visible)return;
      for(const [key,value] of Object.entries({top:visible.offsetTop,left:visible.offsetLeft,width:visible.width,height:visible.height}))
        dialog.style.setProperty('--arc-visible-'+key,value+'px');
    }
    position();visible?.addEventListener('resize',position);visible?.addEventListener('scroll',position);
    function leave(toHome){
      if(!active()||!dialog.open||!dialog.isConnected)return;
      dialog.close();
      if(after){dispose(false);after();}else finishExit(toHome);
    }
    let busy=false;
    dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
    dialog.addEventListener('close',()=>{
      visible?.removeEventListener('resize',position);visible?.removeEventListener('scroll',position);dialog.remove();
    },{once:true});
    stay.onclick=()=>dialog.close();
    discard.onclick=()=>leave(home);
    save.onclick=async()=>{
      busy=true;save.disabled=discard.disabled=stay.disabled=true;
      try{
        if(active()&&await stages.save?.()&&active()){leave(true);return;}
      }catch{ /* Keep the editable project open and show the localized retry message. */ }finally{busy=false;save.disabled=discard.disabled=stay.disabled=false;}
      feedback.textContent=exitCopy[4];
    };
    dialog.showModal();stay.focus();
  }
  const requestBack=()=>requestExit(false);
  close.onclick=requestBack;
  workspace.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||event.target.closest('dialog'))return;
    event.preventDefault();event.stopPropagation();requestBack();
  });
  if(!order.includes(stages.current))throw Error('Invalid ARC-01 stage');
  const nav=make('div','cad-arc-stage-list');nav.setAttribute('role','group');nav.setAttribute('aria-label',labels.stages);
  const stageTitle=make('h4');
  const navigation=make('div','cad-arc-navigation'),support=make('div','cad-arc-support');
  navigation.append(nav,stageTitle);
  const editorHost=make('div','cad-arc-editor-host');
  const figure=make('figure','cad-sofa-figure');
  const image=make('img');image.loading='lazy';image.decoding='async';image.style.width='100%';image.style.maxHeight='55dvh';image.style.objectFit='contain';
  const caption=make('figcaption','cad-muted');
  figure.append(image,caption);
  const links=make('div','cad-tools');
  const reference=make('details','cad-seating-stock');
  reference.append(make('summary','',words[2]),figure,links);
  const operations=make('section');
  operations.dataset.arcRoute='';
  const routeList=make('details','cad-seating-stock');
  const routeHeading=make('summary');
  const allOperations=make('button','cad-button',words[1]);allOperations.type='button';allOperations.dataset.arcAllOperations='';
  allOperations.setAttribute('aria-pressed','false');
  const rows=make('div');
  rows.lang=language;rows.dir=language==='ar'?'rtl':'ltr';
  routeList.append(routeHeading,allOperations,rows);
  function showOperations(){
    const full=allOperations.getAttribute('aria-pressed')==='true';
    const applicable=route.operations.filter(op=>full||op.related_stage_ids.includes(stages.current));
    routeHeading.textContent=(full?words[1]:words[0])+' · '+applicable.length;
    rows.replaceChildren(...applicable.map(operation=>{
      const item=make('details','cad-seating-stock');
      const {title,input,output,note}=translatedOperation(operation,language);
      item.append(make('summary','',operation.operation_id+' · '+title));
      for(const [heading,checks] of [[editorText(language,'قبل التنفيذ','Before starting'),input],
        [editorText(language,'بعد التنفيذ','After completion'),output]]){
        const list=make('ul');
        for(const text of checks)list.append(make('li','',text));
        item.append(make('h5','',heading),list);
      }
      item.append(make('p','cad-muted',note));
      return item;
    }));
  }
  allOperations.onclick=()=>{
    allOperations.setAttribute('aria-pressed',String(allOperations.getAttribute('aria-pressed')!=='true'));
    showOperations();
  };
  operations.append(routeList);
  const numbers=new Intl.NumberFormat(language==='ar'?'ar-u-nu-latn':language);
  for(const [index,id] of order.entries()){
    const stage=model.stages.find(stage=>stage.id===id);
    if(!stage)throw Error('Incomplete ARC-01 stages');
    const label=language==='ar'?stage.title_ar:(stageNames[language]||stageNames.en)[index];
    const number=numbers.format(index+1),name=(stageNames[language]||stageNames.en)[index];
    const button=make('button','cad-button');
    const thumb=make('span','cad-arc-raster');thumb.setAttribute('aria-hidden','true');
    thumb.style.setProperty('--cad-image-row',String(order.indexOf(id)));
    button.append(make('span','cad-arc-step-number',number),thumb,make('span','cad-arc-step-name',name));
    button.type='button';button.dataset.arcStage=id;button.setAttribute('aria-label',number+' · '+label);button.title=label;
    button.onclick=()=>{
      if(!allowed()||id===stages.current||stages.beforeChange?.()===false)return;
      stages.current=id;selectStage();stages.afterChange?.();
    };
    nav.append(button);
  }
  function revealStep(){
    const button=nav.querySelector('[aria-current=step]');
    if(!button?.isConnected||nav.scrollWidth<=nav.clientWidth)return;
    const bounds=nav.getBoundingClientRect(),step=button.getBoundingClientRect();
    const delta=step.left<bounds.left?step.left-bounds.left:Math.max(0,step.right-bounds.right);
    if(delta)nav.scrollLeft+=delta;
  }
  function selectStage(){
    const [preview,indices]=stageAssets[stages.current];
    for(const button of nav.children){
      const selected=button.dataset.arcStage===stages.current;
      button.setAttribute('aria-pressed',String(selected));
      if(selected)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
    }
    revealStep();
    const label=nav.querySelector('[aria-current=step]').getAttribute('aria-label');
    stageTitle.textContent=label;
    image.alt=label;
    image.src=new URL('renders/'+preview,base).href;
    caption.textContent=label;
    links.replaceChildren(...indices.map(index=>download(files[index])),download('renders/'+preview,labels.image));
    showOperations();
  }
  selectStage();
  const primaryFiles=make('div','cad-tools');
  const view=make('a','cad-button',labels.view+' · P01');
  view.href=new URL('../../mark-designer/web/model-preview.html?example=arc01',base).href;
  view.onclick=async event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    try{
      const {openCadModelStudio}=await import('./cad-model-studio.mjs?v=524');
      if(!active())return;
      const target=new URL(view.href);target.searchParams.set('lang',language);
      openCadModelStudio({host:workspace,trigger:view,url:target,allowed:active,title:view.textContent,closeLabel:labels.close});
    }catch{if(active())packageStatus.textContent=editorText(language,'تعذّر تحميل هندسة ARC 01.','Could not load the ARC 01 geometry.');}
  };
  const packageButton=make('button','cad-button',labels.package);
  packageButton.type='button';packageButton.dataset.arcDownload='';
  packageButton.onclick=()=>openDownload({host:workspace,base,language,labels,allowed:active,make,trigger:packageButton});
  const retryModel=make('button','cad-button',words[3]);retryModel.type='button';retryModel.hidden=true;

  // Keep the stage buttons in their final scroll pane before any async model
  // work. Reparenting the navigation can redirect an in-flight tap to the 3D view.
  const panel=make('section','cad-seating-production'),slot=make('div','cad-arc-model-field');
  panel.dataset.arcEditor='';
  const progress=editorText(language,'جارٍ تجهيز قطع النموذج…','Loading model parts…');
  const loading=make('p','cad-muted',progress);
  loading.setAttribute('role','status');slot.append(loading,retryModel);
  const scroll=make('div','cad-arc-tool-pane');scroll.tabIndex=0;
  scroll.setAttribute('role','region');scroll.setAttribute('aria-label',labels.stages);
  scroll.append(navigation,support);
  panel.append(slot,scroll);editorHost.append(panel);
  let loadingModel=false;
  async function editProject(){
    if(!active()||loadingModel)return;
    if(!slot.isConnected){nav.querySelector('[aria-pressed=true]').focus();return;}
    if(document.activeElement===retryModel)nav.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    loadingModel=true;retryModel.hidden=true;loading.textContent=progress;
    try{
      const {editArc01}=await import('./cad-arc01-project.mjs?v=763');
      if(active())await editArc01({workspace,base,model,stages,slot,support,editorHost,dimensions,make,allowed:active,language,saved});
      if(initialPanel==='cnc'&&active()){
        const machining=workspace.querySelector('[data-arc-manufacturing]');
        if(machining){machining.open=true;machining.querySelector('summary').focus();initialPanel=null;}
      }
    }catch{if(active()){
      loading.textContent=saved?labels.invalidProject:editorText(language,'تعذّر تحميل هندسة ARC 01.','Could not load the ARC 01 geometry.');
      retryModel.hidden=false;
    }}
    finally{loadingModel=false;}
  }
  retryModel.onclick=()=>void editProject();
  const openPackage=make('button','cad-button',labels.openPackage);
  openPackage.type='button';
  const local=make('input');local.type='file';local.accept='.zip,application/zip';local.hidden=true;local.dataset.arcPackage='';
  const packageStatus=make('p','cad-status');packageStatus.setAttribute('role','status');
  openPackage.onclick=()=>{if(allowed())local.click();};
  local.onchange=async()=>{
    const file=local.files?.[0];local.value='';
    if(!file||!allowed())return;
    openPackage.disabled=true;packageStatus.textContent='';
    try{
      const recognized=await matchesArchive(file);
      if(!active())return;
      if(recognized)await editProject();
      else packageStatus.textContent=labels.invalidPackage;
    }catch{if(active())packageStatus.textContent=labels.invalidPackage;}
    finally{openPackage.disabled=false;}
  };
  reference.append(view,download('preview/muataz-arc-01.glb','GLB · wow sofa · P01'));
  primaryFiles.append(packageButton,openPackage,download(files[13],labels.guide+' · P01'));
  header.append(local);

  support.append(packageStatus,operations,reference,primaryFiles,status);
  workspace.append(header,dimensions,editorHost);
  onEnter?.({requestBack,requestHome:()=>requestExit(true),requestLeave:next=>requestExit(false,next),dispose,dirty:()=>Boolean(stages.dirty?.())});
  host.dataset.arcWorkspaceActive='';host.append(workspace);
  title.focus({preventScroll:true});workspace.scrollIntoView({block:'start'});
  revealStep();
  await editProject();
}
