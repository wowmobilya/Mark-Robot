/* Device-local interface language. Shared by personal, company and WOW Chat settings. */
(function(root){
  'use strict';
  const doc=root.document;
  const languages={
    ar:['العربية','لغة التطبيق','sy'], tr:['Türkçe','Uygulama dili','tr'],
    en:['English','App language','gb'], fr:['Français','Langue de l’application','fr'],
    ru:['Русский','Язык приложения','ru']
  };
  const current=()=>Object.hasOwn(languages,doc.documentElement.lang)?doc.documentElement.lang:'en';
  const title=()=>languages[current()][1];
  function flag(code){
    const source=doc.querySelector('#stab-language [data-language="'+code+'"] .wf-flag');
    const node=source?.cloneNode(true)||doc.createElement('img');
    if(!source){node.src='/assets/country-flags/'+languages[code][2]+'.svg';node.alt='';}
    node.removeAttribute('aria-label');node.removeAttribute('data-wf-ui-aria-label');
    node.setAttribute('aria-hidden','true');node.classList.add('wow-language-flag');
    return node;
  }
  function decorate(list){
    list.classList.add('wow-language-list');
    list.setAttribute('role','group');
    for(const button of list.querySelectorAll('button[data-language]')){
      const code=button.dataset.language;
      if(!Object.hasOwn(languages,code))continue;
      const text=button.querySelector('span');text.lang=code;text.dir=code==='ar'?'rtl':'ltr';
      text.translate=false;
      button.querySelector('.wf-flag')?.classList.add('wow-language-flag');
    }
    refresh();
  }
  function refresh(){
    for(const heading of doc.querySelectorAll('.wow-language-title'))heading.textContent=title();
    for(const list of doc.querySelectorAll('.wow-language-list')){
      list.setAttribute('aria-label',title());
      for(const button of list.querySelectorAll('button[data-language]')){
        button.setAttribute('aria-pressed',String(button.dataset.language===current()));
      }
    }
  }
  function mount(host,withHeading=true,onChange){
    if(withHeading){
      const heading=doc.createElement('h2');heading.className='wow-language-title';heading.textContent=title();host.append(heading);
    }
    const list=doc.createElement('div');
    for(const [code,[name]] of Object.entries(languages)){
      const button=doc.createElement('button'),text=doc.createElement('span');
      button.type='button';button.dataset.language=code;text.textContent=name;
      button.append(flag(code),text);
      button.addEventListener('click',()=>{
        if(code===current()||!button.isConnected||typeof root.setLang!=='function')return;
        const access=root.WFAccountAccess;
        if(doc.documentElement.dataset.wfAccountState!=='ready'||access?.isRevalidating?.()||
           access?.service?.getSnapshot?.()?.currentAccount?.status!=='active')return;
        root.setLang(code);
        if(current()===code)onChange?.();
      });
      list.append(button);
    }
    host.append(list);decorate(list);
  }
  const company=doc.querySelector('#stab-language .wf-language-grid');
  if(company)decorate(company);
  new MutationObserver(refresh).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
  root.WOWLanguage=Object.freeze({mount,title,flag:()=>flag(current()),name:()=>languages[current()][0]});
})(globalThis);
