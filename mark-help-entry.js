/* Shared entry points for the original Mark guide and company workflow tools. */
(() => {
  'use strict';
  const words={
    ar:['اشرحلي يا مارك','نظّم سير شغل شركتك','حدّد بداية الطلب، مراحل الشغل، والمسؤول عن كل خطوة. جرّب المسار قبل تفعيله.','افتح سير العمل'],
    en:['Help from Mark','Organize your company workflow','Choose how work starts, its stages and the people responsible. Preview the path before activation.','Open workflows'],
    tr:['Mark ile yardım','Şirket iş akışınızı düzenleyin','Başlangıcı, aşamaları ve sorumluları seçin. Etkinleştirmeden önce akışı önizleyin.','İş akışlarını aç'],
    fr:['L’aide de Mark','Organisez le travail de votre entreprise','Choisissez le départ, les étapes et les responsables. Prévisualisez le parcours avant activation.','Ouvrir les parcours'],
    ru:['Помощь Марка','Организуйте работу компании','Выберите начало, этапы и ответственных. Проверьте маршрут до активации.','Открыть процессы']
  };
  const base=new URL('.',document.currentScript?.src||document.baseURI);
  const nodes=[];
  const can=page=>window.WFAccountAccess?.canRoute?.(page)===true;
  const go=page=>{if(can(page))window.showPage?.(page);};
  const offlineText={
    ar:'اتصل بالإنترنت ثم افتح مسار العمل من جديد.',en:'Reconnect to the internet, then open the workflow again.',
    tr:'İnternete yeniden bağlanıp iş akışını tekrar açın.',fr:'Reconnectez-vous à Internet, puis rouvrez le parcours.',
    ru:'Подключитесь к интернету и снова откройте рабочий процесс.'
  };
  function unavailableReason(lang){
    return navigator.onLine===false?(offlineText[lang]||offlineText.en):window.WFFlowCopy.word('unavailable',lang);
  }
  window.WFWorkflowEntry=Object.freeze({unavailableReason});
  const workflowTabs={designer:'design',recipes:'recipes',materials:'materials',inbox:'inbox'};
  function canOpenTab(tab){
    const modules=window.WFModules,session=modules?.getSession?.();
    if(!can('workflows')||!window.WFFlowWorkspace||navigator.onLine===false||
       document.documentElement.dataset.wfAccountState!=='ready'||!session?.authenticated||
       (session.mode==='local'&&!session.linkedOwner))return false;
    if(tab==='design'||tab==='recipes')return session.currentAccount?.role==='owner'&&modules.can('settings.view');
    if(tab==='materials')return modules.can('materials.view')||modules.can('manufacturing.view');
    return tab==='inbox'&&modules.can('tasks.view');
  }
  function flow(tab){
    if(canOpenTab(tab)&&window.WFFlowWorkspace.open(tab))return;
    window.WFOperations?.notify(unavailableReason(document.documentElement.lang),'in');
  }
  function openHelp(){
    const actions={};
    for(const [key,page] of Object.entries({invoices:'invoices',products:'products',chat:'chat',reports:'reports',purchasing:'purchase-planner',gallery:'gallery',finance:'finance',labels:'package-labels',files:'files',settings:'settings',translation:'settings',accounts:'settings'}))if(can(page))actions[key]=()=>go(page);
    const canOpenCad=()=>can('cad')&&window.WFCad?.canOpen?.()===true;
    if(canOpenCad())actions.cad=()=>{if(canOpenCad())window.WFCad.open();};
    for(const [key,tab] of Object.entries(workflowTabs))if(canOpenTab(tab))actions[key]=()=>flow(tab);
    window.WFMarkHelp?.open({actions});
  }
  function button(parent,index,handler,className){
    const b=document.createElement('button');b.type='button';b.className=className;b.addEventListener('click',handler);
    const img=document.createElement('img');img.src=new URL('assets/mark-face.svg',base).href;img.width=24;img.height=24;img.alt='';
    const label=document.createElement('span');b.append(img,label);parent.append(b);nodes.push({node:label,index});return b;
  }
  function translate(){const text=words[document.documentElement.lang]||words.ar;nodes.forEach(x=>x.node.textContent=text[x.index]);}
  function mount(){
    if(!window.WFMarkHelp)return;
    const mainNav=document.getElementById('wf-nav-main'),platform=document.querySelector('.platform-app-actions');
    if(mainNav&&!document.getElementById('wfMarkHelpNav')){const b=button(mainNav,0,openHelp,'nav-item wf-mark-help-entry');b.id='wfMarkHelpNav';b.setAttribute('aria-haspopup','dialog');}
    if(platform&&!document.getElementById('wfMarkHelpPlatform')){const b=button(platform,0,openHelp,'wf-mark-help-entry');b.id='wfMarkHelpPlatform';b.setAttribute('aria-haspopup','dialog');}
    const settings=document.getElementById('stab-company');
    if(settings&&!document.getElementById('wfWorkflowSettings')){
      const box=document.createElement('section');box.id='wfWorkflowSettings';box.className='wf-workflow-settings';box.dataset.wfPermission='settings.view';
      for(const [tag,index] of [['h3',1],['p',2]]){const node=document.createElement(tag);box.append(node);nodes.push({node,index});}
      const b=button(box,3,()=>flow('design'),'btn btn-s');b.dataset.page='workflows';settings.append(box);
    }
    translate();new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
