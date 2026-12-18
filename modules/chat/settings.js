/* Full-page navigation for existing chat settings. Forms keep their real save APIs. */
(function(root){
  'use strict';
  function create({host,covered=[],title,back,groups,renderHome,icon,signal}){
    const doc=host.ownerDocument;
    let page=null,content=null,heading=null,backButton=null,detail=null,previousFocus=null,cleanupHome=null,disposed=false;
    let openingItem='',returnItem='',returnScroll=0;
    const el=(tag,text,cls)=>{const node=doc.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
    function closeDetail(){
      const old=detail;detail=null;
      if(old){old.open=false;old.dispatchEvent(new Event('close'));old.remove();}
    }
    function unmountHome(){
      cleanupHome?.();cleanupHome=null;
    }
    function close(transition){
      if(!page)return;
      unmountHome();closeDetail();page.remove();page=null;content=null;heading=null;backButton=null;
      returnItem='';returnScroll=0;
      for(const node of covered)node.inert=false;
      if(!transition?.switchTab&&previousFocus?.isConnected&&previousFocus!==doc.activeElement)previousFocus.focus({preventScroll:true});previousFocus=null;
    }
    function home(fresh=false){
      if(!page)return;
      const returning=!!detail,itemToRestore=returnItem,scrollToRestore=returnScroll;
      unmountHome();closeDetail();page.dataset.settingsView='home';heading.textContent=title();page.setAttribute('aria-label',title());
      backButton.setAttribute('aria-label',back());content.replaceChildren();
      returnItem='';returnScroll=0;
      if(renderHome){cleanupHome=renderHome(content);if(!fresh)content.scrollTop=0;return;}
      for(const group of groups()){
        const section=el('section',null,'wf-chat-settings-group');
        if(group.title)section.append(el('h2',group.title));
        const list=el('div',null,'wf-chat-settings-list');
        const items=group.items.filter(Boolean);
        // Only the chat preferences group, never a shared work/detail panel.
        if(root.WFMarkChatApp&&items.some(item=>item.id==='chats')){
          const language=root.WOWLanguage;
          if(language)items.unshift({id:'language',title:language.title(),description:language.name(),
            onSelect:()=>language.mount(dialog(language.title(),'language').body,false)});
          const subscription=root.WFSubscriptionWorkspace?.chatItem();
          if(subscription)items.unshift(subscription);
        }
        for(const item of items){
          const row=el('button',null,'wf-chat-settings-row');row.type='button';row.dataset.setting=item.id;
          const mark=el('span',null,'wf-chat-settings-symbol');
          if(item.id==='language'&&root.WOWLanguage)mark.append(root.WOWLanguage.flag());
          else if(icon)mark.append(icon(item.icon||'more'));
          const text=el('span',null,'wf-chat-settings-row-text');text.append(el('strong',item.title));
          if(item.description)text.append(el('small',item.description));
          row.append(mark,text);const arrow=el('span',null,'wf-chat-settings-chevron');arrow.setAttribute('aria-hidden','true');if(icon)arrow.append(icon('back'));row.append(arrow);
          row.onclick=()=>{
            if(!page||disposed)return;
            openingItem=item.id;
            try{item.onSelect();}finally{openingItem='';}
          };list.append(row);
        }
        section.append(list);content.append(section);
      }
      if(!fresh)content.scrollTop=returning?scrollToRestore:0;
      if(returning){
        const row=[...content.querySelectorAll('[data-setting]')].find(node=>node.dataset.setting===itemToRestore);
        (row||backButton).focus({preventScroll:true});
      }
    }
    function open(){
      if(disposed)return;if(page){home();return;}
      previousFocus=doc.activeElement===doc.body?host.querySelector('.wf-chat-dock [data-tab=rooms]'):doc.activeElement;for(const node of covered)node.inert=true;
      page=el('section',null,'wf-chat-settings-page');page.setAttribute('role','region');page.setAttribute('aria-label',title());
      const header=el('header',null,'wf-chat-settings-header');
      backButton=el('button',null,'wf-chat-settings-back');backButton.type='button';
      if(icon)backButton.append(icon('back'));backButton.onclick=()=>detail?home():close();
      heading=el('h1',title());heading.tabIndex=-1;
      header.append(backButton,heading);
      if(root.WFMarkChatApp)root.WFSubscriptionWorkspace?.attachOwnerBadge?.(header);
      content=el('div',null,'wf-chat-settings-content');page.append(header,content);host.append(page);
      page.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();detail?home():close();}});
      home(true);backButton.focus({preventScroll:true});
    }
    function dialog(caption,id='detail'){
      if(!page)open();
      if(!detail){returnItem=openingItem;returnScroll=content.scrollTop;}
      unmountHome();closeDetail();page.dataset.settingsView=id;heading.textContent=caption;page.setAttribute('aria-label',caption);
      backButton.setAttribute('aria-label',title());content.replaceChildren();
      const d=el('section',null,'wf-chat-settings-panel'),body=el('div',null,'wf-chat-settings-form');d.open=true;d.setAttribute('aria-label',caption);
      d.close=()=>{if(detail===d)home();};d.append(body);detail=d;content.append(d);content.scrollTop=0;heading.focus({preventScroll:true});
      return {d,body};
    }
    const dispose=()=>{disposed=true;close();};signal?.addEventListener('abort',dispose,{once:true});
    return Object.freeze({open,close,dialog,home,isOpen:()=>!!page,updateLanguage(){
      if(!page)return;
      if(detail){
        backButton.setAttribute('aria-label',title());
        if(page.dataset.settingsView==='language'&&root.WOWLanguage){
          heading.textContent=root.WOWLanguage.title();
          page.setAttribute('aria-label',heading.textContent);detail.setAttribute('aria-label',heading.textContent);
        }
      }
      else home();
    },dispose});
  }
  root.WFChatSettings=Object.freeze({create});
})(globalThis);
