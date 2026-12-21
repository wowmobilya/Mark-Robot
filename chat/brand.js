/* Localized labels and approved launcher artwork. Mark Robot retains its original identity. */
(function(root){
  'use strict';
  const names=Object.freeze({ar:'واو شات',en:'WOW CHAT',tr:'WOW SOHBET',fr:'WOW TCHAT',ru:'ВАУ ЧАТ'});
  function language(value){
    if(!value){
      try{value=root.WFDeviceLocale?.current()||root.localStorage?.getItem('wf_lang');}catch{}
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
    icon.src=appIcon||'/chat/icon-192.png?v=624';icon.alt='';icon.width=192;icon.height=192;icon.className=extra;
    lid.className='wow-lid';holder.append(icon);if(!appIcon||root.WFMarkChatApp)holder.append(lid);
    return holder;
  }
  // Apply only to built-in translated labels. Never rewrite messages, filenames,
  // company records, permissions, URLs or the installed application identifiers.
  const standalone=root.WFMarkChatApp===true||root.WFBusinessApp==='accounting'||
    root.WFBusinessApp==='showroom'||root.WFAndroidEdition?.management===true;

  // Read only the installed application's device preference before the login view paints.
  if(root.document?.documentElement?.dataset){
    const app=root.WFMarkChatApp===true?'chat':root.WFAndroidEdition?.management===true?'management':'';
    if(app)try{
      const tone=root.localStorage?.getItem('wf.'+app+'.tone.v1');
      if(['cad','teal','management','ocean','cobalt','forest'].includes(tone)){
        root.document.documentElement.dataset[app==='chat'?'wowChatTone':'ownerTone']=tone;
      }
    }catch{}
  }
  const appIcon=root.WFMarkChatApp===true?'/chat/icon-192.png?v=624':
    root.WFBusinessApp==='accounting'?'/accounting/icon-192.png':
    root.WFBusinessApp==='showroom'?'/showroom/icon-192.png':
    root.WFAndroidEdition?.management===true?'/management/icon-192.png':null;
  function label(value){
    if(!standalone||typeof value!=='string')return value;
    if(!/مارك|\bMark\b|Марк/.test(value))return value;
    return value.replace(/إدارة مارك/g,'إدارة واو').replace(/مارك شات|شات مارك/g,names.ar)
      .replace(/(^|[^\p{L}\p{M}])([وبلف]?)مارك(?: روبوت| ربوت)?(?![\p{L}\p{M}])/gu,'$1$2واو روبوت')
      .replace(/\bMark (?:Chat|Tchat)\b/g,names.en).replace(/\bMark Sohbet\b/g,names.tr)
      .replace(/\bMark Admin\b/g,'WOW Management').replace(/\bMark(?: Robot)?\b/g,'WOW Robot')
      .replace(/Марк Чат/g,names.ru).replace(/(^|[^\p{L}])Марк(?:а|ом|у)?(?: Робот)?(?!\p{L})/gu,'$1WOW Robot');
  }
  function localize(table){
    if(!standalone)return;
    for(const [key,row] of Object.entries(table)){
      if(typeof row==='string')table[key]=label(row);
      else if(Array.isArray(row)&&row.some(value=>/مارك|\bMark\b|Марк/.test(value)))table[key]=row.map(label);
    }
  }
  function setShellArtwork(){
    const sidebar=root.document?.getElementById?.('wfSidebarLogo');
    const collection=root.document?.getElementById?.('wowCollectionIcon');
    if(sidebar&&!sidebar.getAttribute('src'))sidebar.src=appIcon||root.WFAndroidEdition?.icon||'app-icon-192.png?v=224';
    if(collection)collection.src=appIcon||'assets/mark-face.svg';
  }
  if(root.document?.readyState==='loading')root.document.addEventListener('DOMContentLoaded',setShellArtwork,{once:true});
  else setShellArtwork();
  root.WOWChatBrand=Object.freeze({names,language,name,paint,mascot,icon:appIcon,standalone,label,localize});
})(globalThis);
