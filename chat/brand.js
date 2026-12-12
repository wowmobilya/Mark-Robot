/* Product names only. The embedded chat keeps its Mark identity. */
(function(root){
  'use strict';
  const names=Object.freeze({ar:'واو شات',en:'WOW CHAT',tr:'WOW SOHBET',fr:'WOW TCHAT',ru:'ВАУ ЧАТ'});
  function language(value){
    if(!value){
      try{value=root.localStorage?.getItem('wf_lang');}catch{}
    }
    const key=String(value||root.navigator?.language||'en').toLowerCase().split(/[-_]/)[0];
    return Object.prototype.hasOwnProperty.call(names,key)?key:'en';
  }
  const name=value=>names[language(value)];
  function paint(node,value){
    const lang=language(value);
    if(!node||node.lang===lang&&node.classList.contains('wow-wordmark')&&node.textContent===names[lang])return;
    node.lang=lang;node.dir=lang==='ar'?'rtl':'ltr';node.classList.add('wow-wordmark');
    const first=node.ownerDocument.createElement('span'),[start,end]=names[lang].split(' ');
    first.textContent=start;
    node.replaceChildren(first,' '+end);
  }
  function mascot(doc,extra=''){
    const holder=doc.createElement('span'),icon=doc.createElement('img'),lid=doc.createElement('span');
    holder.className='wow-mascot';holder.setAttribute('aria-hidden','true');
    icon.src='/chat/icon-192.png?v=624';icon.alt='';icon.width=192;icon.height=192;icon.className=extra;
    lid.className='wow-lid';holder.append(icon,lid);
    return holder;
  }
  root.WOWChatBrand=Object.freeze({names,language,name,paint,mascot});
})(globalThis);
