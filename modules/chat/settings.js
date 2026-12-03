/* Full-page navigation for existing chat settings. Forms keep their real save APIs. */
(function(root){
  'use strict';
  function create({host,covered=[],title,back,groups,renderHome,icon,signal}){
    const doc=host.ownerDocument;
    let page=null,content=null,heading=null,detail=null,previousFocus=null,cleanupHome=null,disposed=false;
    const el=(tag,text,cls)=>{const node=doc.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
    function closeDetail(){
      const old=detail;detail=null;
      if(old){old.open=false;old.dispatchEvent(new Event('close'));old.remove();}
    }
    function unmountHome(){
      cleanupHome?.();cleanupHome=null;
    }
    function close(){
      if(!page)return;
      unmountHome();closeDetail();page?.remove();page=null;content=null;heading=null;
      for(const node of covered)node.inert=false;
      if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});previousFocus=null;
    }
    function home(){
      if(!page)return;unmountHome();closeDetail();page.dataset.settingsView='home';heading.textContent=title();page.setAttribute('aria-label',title());content.replaceChildren();
      if(renderHome){cleanupHome=renderHome(content);content.scrollTop=0;return;}
      for(const group of groups()){
        const section=el('section',null,'wf-chat-settings-group');
        if(group.title)section.append(el('h2',group.title));
        const list=el('div',null,'wf-chat-settings-list');
        for(const item of group.items.filter(Boolean)){
          const row=el('button',null,'wf-chat-settings-row');row.type='button';row.dataset.setting=item.id;
          const mark=el('span',null,'wf-chat-settings-symbol');if(icon)mark.append(icon(item.icon||'more'));
          const text=el('span',null,'wf-chat-settings-row-text');text.append(el('strong',item.title));
          if(item.description)text.append(el('small',item.description));
          row.append(mark,text);const arrow=el('span',null,'wf-chat-settings-chevron');arrow.setAttribute('aria-hidden','true');if(icon)arrow.append(icon('back'));row.append(arrow);
          row.onclick=()=>{if(page&&!disposed)item.onSelect();};list.append(row);
        }
        section.append(list);content.append(section);
      }
      content.scrollTop=0;
    }
    function open(){
      if(disposed)return;if(page){home();return;}
      previousFocus=doc.activeElement;for(const node of covered)node.inert=true;
      page=el('section',null,'wf-chat-settings-page');page.setAttribute('role','region');page.setAttribute('aria-label',title());
      const header=el('header',null,'wf-chat-settings-header'),button=el('button',null,'wf-chat-settings-back');button.type='button';button.setAttribute('aria-label',back());
      if(icon)button.append(icon('back'));button.onclick=()=>detail?home():close();
      heading=el('h1',title());header.append(button,heading);content=el('div',null,'wf-chat-settings-content');page.append(header,content);host.append(page);
      page.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();detail?home():close();}});
      home();button.focus({preventScroll:true});
    }
    function dialog(caption,id='detail'){
      if(!page)open();unmountHome();closeDetail();page.dataset.settingsView=id;heading.textContent=caption;content.replaceChildren();
      const d=el('section',null,'wf-chat-settings-panel'),body=el('div',null,'wf-chat-settings-form');d.open=true;d.setAttribute('aria-label',caption);
      d.close=()=>{if(detail===d)home();};d.append(body);detail=d;content.append(d);content.scrollTop=0;
      return {d,body};
    }
    const dispose=()=>{disposed=true;close();};signal?.addEventListener('abort',dispose,{once:true});
    return Object.freeze({open,close,dialog,home,isOpen:()=>!!page,updateLanguage(){if(page)home();},dispose});
  }
  root.WFChatSettings=Object.freeze({create});
})(globalThis);
