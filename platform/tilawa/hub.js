// Tilawa has its own RPC, event cursor and notification preference. Never forward a
// Mark session to the public reader, the download page or the teaching application.
(() => {
  'use strict';
  const words={
    ar:['تلاوة لايف','طلبات الاعتماد','نشاط جديد','سجل النشاط','تعليم كمقروء','تنبيهات تلاوة أثناء فتح الإدارة','إيقاف التنبيهات','تشغيل التنبيهات','التنبيهات غير متاحة على هذا الجهاز','تعذّر تحديث التنبيهات','إدارة تلاوة لايف','الحسابات والحلقات والموارد','نشاط جديد في تلاوة لايف'],
    en:['Tilawa Live','Pending approvals','New activity','Activity log','Mark as read','Tilawa alerts while Admin is open','Disable alerts','Enable alerts','Device notifications unavailable','Could not update alerts','Manage Tilawa Live','Accounts, rooms and usage','New activity in Tilawa Live'],
    tr:['Tilawa Live','Onay bekleyenler','Yeni etkinlik','Etkinlik günlüğü','Okundu işaretle','Yönetim açıkken Tilawa bildirimleri','Bildirimleri kapat','Bildirimleri aç','Bu cihazda bildirimler kullanılamıyor','Bildirimler güncellenemedi','Tilawa Live yönetimi','Hesaplar, odalar ve kullanım','Tilawa Live içinde yeni etkinlik'],
    fr:['Tilawa Live','Demandes en attente','Nouveautés','Journal','Marquer comme lu','Alertes Tilawa avec la console ouverte','Désactiver les alertes','Activer les alertes','Notifications indisponibles','Actualisation impossible','Gérer Tilawa Live','Comptes, salles et utilisation','Nouvelle activité sur Tilawa Live'],
    ru:['Tilawa Live','На рассмотрении','Новые события','Журнал','Прочитано','Оповещения Tilawa в открытой панели','Выключить уведомления','Включить уведомления','Уведомления недоступны','Сбой обновления уведомлений','Управление Tilawa Live','Аккаунты, комнаты и ресурсы','Новое событие Tilawa Live']
  };
  const copy=lang=>words[lang]||words.en;
  function node(tag,cls,text=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
  }
  function entry(language){
    const t=copy(language),a=node('a','tl-entry'),label=node('strong','',t[10]),status=node('small','tl-entry-info',t[11]);
    window.WFAdminEmoji?.mark(label,'moon');
    a.href='#tilawa';a.append(label,status);
    return a;
  }
  function mount({panel,home,language,userId,request}){
    const t=copy(language),fmt=new Intl.NumberFormat(language);
    const note=node('div','tl-bulletin'),summary=node('span','tl-alert-count'),events=node('a','',t[3]);
    const read=node('button','platform-interactive',t[4]),wrap=node('div','tl-notices'),settings=node('details','tl-pref');
    const toggle=node('button','platform-interactive'),message=node('small',''),host=node('div','tl-scene');
    read.type=toggle.type='button';read.hidden=true;
    summary.setAttribute('role','status');message.setAttribute('role','status');
    events.href='#tilawa/events';window.WFAdminEmoji?.mark(events,'bell');
    settings.append(node('summary','',t[5]),toggle,message);
    note.append(summary,events,read);wrap.append(note,settings);panel.append(wrap,host);
    const storageKey='wow.platform.tilawa.notices.v1.'+userId;
    let active=true,seq=0,monitor,scene,page='',through=null,total=0,timer,previous=null,lastExternal=null,enabled=false;
    const live=()=>active&&panel.isConnected&&!document.hidden&&!panel.closest('#content[inert]');
    const visible=()=>live()&&!panel.hidden;
    const ask=(payload,check=live)=>request('tilawaAdmin',{payload},check);
    const supported=()=>window.isSecureContext&&'Notification' in window&&'serviceWorker' in navigator;
    try{enabled=supported()&&Notification.permission==='granted'&&localStorage.getItem(storageKey)==='yes';}catch{}
    function sync(){
      toggle.textContent=enabled?t[6]:t[7];toggle.setAttribute('aria-pressed',String(enabled));
      if(!supported()){toggle.hidden=true;message.textContent=t[8];}
    }
    toggle.onclick=async()=>{
      if(!visible()||!supported())return;
      toggle.disabled=true;
      try{
        const permit=enabled?false:await Notification.requestPermission()==='granted';
        if(!visible())return;
        if(!enabled&&!permit){message.textContent=t[8];return;}
        localStorage.setItem(storageKey,permit?'yes':'no');
        message.textContent='';enabled=permit;sync();
      }catch{message.textContent=t[8];}finally{toggle.disabled=false;}
    };
    sync();
    async function notify(){
      if(!enabled||!supported()||Notification.permission!=='granted')return;
      const sw=await navigator.serviceWorker.getRegistration(location.href);
      if(!live()||!enabled||sw?.scope!==new URL('./',location.href).href)return;
      await sw.showNotification(t[0],{body:t[12],tag:'wow-platform-tilawa',icon:new URL('./admin-icon-192.png',location.href).href});
    }
    function paint(counts){
      const display=counts? t[1]+' '+fmt.format(counts.pending)+' · '+t[2]+' '+fmt.format(counts.new)+(counts.new===100?'+':''):t[9];
      summary.textContent=display;
      const info=home.querySelector('.tl-entry-info');if(info)info.textContent=display;
      for(const link of document.querySelectorAll('.sh-tools-grid a[href="#tilawa"],.platform-drawer-link[href="#tilawa"]')){
        const badge=link.querySelector('.tl-badge')||node('bdi','tl-badge');
        const count=counts&&(counts.pending||counts.new);
        if(!count){badge.remove();link.removeAttribute('aria-label');continue;}
        badge.textContent=fmt.format(count)+(counts.pending===0&&count===100?'+':'');
        badge.setAttribute('aria-hidden','true');link.setAttribute('aria-label',t[0]+' · '+display);
        if(!badge.isConnected)link.append(badge);
      }
      read.hidden=!counts?.new;
    }
    async function refresh(){
      clearTimeout(timer);const token=++seq;
      if(!live())return;
      const current=()=>live()&&token===seq;
      try{
        const data=await ask({op:'alerts'},current);
        if(!current())return;
        if(![data.pending,data.new].every(n=>Number.isSafeInteger(n)&&n>=0)||!/^\d{1,18}$/.test(data.through))throw Error();
        if(previous!==null&&data.through!==previous&&(data.new>total||data.new===100&&data.external!==lastExternal))void notify().catch(()=>{message.textContent=t[8];});
        through=previous=data.through;total=data.new;lastExternal=data.external;paint(data);
      }catch{if(current()){through=null;paint(null);}}
      finally{if(current())timer=setTimeout(refresh,30000);}
    }
    read.onclick=async()=>{
      if(!through||read.disabled||!visible())return;
      read.disabled=true;
      try{await ask({op:'read',through},visible);}
      catch{summary.textContent=t[9];}
      finally{read.disabled=false;void refresh();}
    };
    function close(){
      page='';scene?.destroy();scene=null;monitor?.destroy();monitor=null;
      host.replaceChildren();settings.open=false;
    }
    function show(){
      if(panel.hidden||panel.closest('#content[inert]')){close();return;}
      const route=location.hash;
      if(scene&&page===route)return;
      close();page=route;
      const slot=node('div','tl-meter-root'),tab=route.split('/')[1]||'requests';
      const current=()=>visible()&&slot.isConnected;
      scene=window.WFTilawaConsole.mount({host,language,tab,usage:slot,
        request:payload=>ask(payload,current),onChange:refresh,
        onTab(key){
          if(!slot.isConnected)return;
          if(location.hash.split('/')[1]!==key){
            page=key==='requests'?'#tilawa':'#tilawa/'+key;
            history.replaceState(history.state,'',page);
          }
          if(key==='resources')monitor?.refresh();
        }
      });
      monitor=window.WFTilawaUsage.mount({host:slot,language,request:check=>ask({op:'usage'},()=>current()&&check())});
    }
    document.addEventListener('visibilitychange',refresh);window.addEventListener('online',refresh);
    void refresh();
    return {show,close,refresh,dispose(){
      active=false;seq++;clearTimeout(timer);close();
      document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh);
      wrap.remove();host.remove();
    }};
  }
  window.WFTilawaHub=Object.freeze({entry,mount,title:language=>copy(language)[0]});
})();
