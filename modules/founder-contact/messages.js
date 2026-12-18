/* One authenticated owner ↔ founder thread. No room IDs, local persistence or automatic calls. */
(function(root){
  'use strict';
  const doc=root.document;
  const copy={
    ar:['مراسلة المؤسس','مراسلة صاحب الشركة','إغلاق','مكالمة صوتية','مكالمة فيديو','الرسائل السابقة','اكتب رسالة','إرسال','ابدأ المحادثة برسالة خاصة.','تعذّر عرض الرسائل.','إعادة المحاولة','لم يتأكد الإرسال. أعد المحاولة بنفس الرسالة.','هذه المحادثة غير متاحة لهذا الحساب.','جارٍ الإرسال…','تعذّر بدء المكالمة.','جارٍ التحقق من جهة الاتصال…','أحدث الرسائل'],
    en:['Contact founder','Contact company owner','Close','Audio call','Video call','Earlier messages','Write a message','Send','Start with a private message.','Messages could not be loaded.','Try again','Delivery unconfirmed. Retry with the same message.','This conversation is unavailable to this account.','Sending…','Could not start the call.','Verifying contact…','Latest messages'],
    tr:['Kurucuya yaz','Şirket sahibine yaz','Kapat','Sesli arama','Görüntülü arama','Önceki mesajlar','Mesaj yazın','Gönder','Özel bir mesajla başlayın.','Mesajlar yüklenemedi.','Yeniden dene','Gönderim doğrulanamadı. Aynı mesajı yeniden deneyin.','Bu hesap bu görüşmeye erişemez.','Gönderiliyor…','Arama başlatılamadı.','Kişi doğrulanıyor…','Son mesajlar'],
    fr:['Contacter le fondateur','Contacter le propriétaire','Fermer','Appel audio','Appel vidéo','Messages précédents','Écrire un message','Envoyer','Commencez par un message privé.','Impossible de charger les messages.','Réessayer','Envoi non confirmé. Réessayez avec le même message.','Ce compte ne peut pas accéder à cette conversation.','Envoi…','Impossible de lancer l’appel.','Vérification du contact…','Derniers messages'],
    ru:['Связаться с основателем','Связаться с владельцем','Закрыть','Аудиозвонок','Видеозвонок','Ранние сообщения','Написать сообщение','Отправить','Начните с личного сообщения.','Не удалось загрузить сообщения.','Повторить','Отправка не подтверждена. Повторите отправку того же сообщения.','Эта переписка недоступна для вашей учётной записи.','Отправка…','Не удалось начать звонок.','Проверка контакта…','Новые сообщения']
  };
  const paths={
    close:'M6 6l12 12M18 6 6 18',
    audio:'M21 16.5v3a1.5 1.5 0 0 1-1.7 1.5A19 19 0 0 1 3 4.7 1.5 1.5 0 0 1 4.5 3h3l1.3 4.8-2 1.8a15 15 0 0 0 7.6 7.6l1.8-2Z',
    video:'M3 6h12v12H3z M15 10l6-4v12l-6-4z',
    send:'M12 20V4M5 11l7-7 7 7',
    contact:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 3v-3a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2ZM8 9h8M8 13h5'
  };
  function icon(name){
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','wfm-icon');
    path.setAttribute('d',paths[name]);svg.append(path);return svg;
  }
  const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  const valid=m=>uuid(m?.id)&&typeof m.fromFounder==='boolean'&&typeof m.text==='string'&&typeof m.senderName==='string'&&Number.isFinite(Date.parse(m.createdAt));
  const label=(lang,founder)=>(copy[lang]||copy.en)[founder?1:0];
  function el(tag,cls,text){
    const node=doc.createElement(tag);node.className='wfm-'+cls;if(text!=null)node.textContent=text;return node;
  }
  function button(name,text,glyph){
    const b=el('button',name,glyph?null:text);b.type='button';
    if(glyph){b.append(icon(name));b.title=text;b.setAttribute('aria-label',text);}return b;
  }
  function mount({request,scope,lang,founder}){
    const key=scope();
    if(!key||typeof request!=='function'||typeof founder!=='boolean')return null;
    const w=copy[lang]||copy.en;
    const dates=new Intl.DateTimeFormat(copy[lang]?lang:'en',{numberingSystem:'latn',dateStyle:'short',timeStyle:'short'});
    let live=true,thread=null;
    const active=()=>live&&scope()===key;
    const calls=root.WFFounderCalls?.mount({request,scope,lang,founder,openMessages:open});
    function close(){
      const old=thread;if(!old)return;
      thread=null;clearTimeout(old.timer);
      old.dialog.close();old.dialog.remove();
      if(old.trigger?.isConnected)old.trigger.focus({preventScroll:true});
    }
    function open(workspaceId){
      if(!active()){dispose();return;}
      if(founder&&!uuid(workspaceId))return;
      const target=founder?workspaceId:null;
      if(thread&&thread.target===target){thread.read();return;}
      close();
      const dialog=el('dialog','dialog'),header=el('div','head'),who=el('div','identity'),title=el('h2','title',label(lang,founder)),company=el('span','company');
      const panel=thread={target,dialog,trigger:doc.activeElement,timer:0,read};
      const current=()=>thread===panel&&active()&&dialog.open;
      const params=body=>founder?{...body,workspaceId:target}:body;
      dialog.lang=lang;dialog.dir=lang==='ar'?'rtl':'ltr';dialog.setAttribute('aria-labelledby','wfm-title');
      title.id='wfm-title';company.dir='auto';who.append(title,company);
      const back=button('close',w[2],true),actions=el('div','actions');
      actions.append(back);back.onclick=close;header.append(who,actions);
      dialog.oncancel=e=>{e.preventDefault();close();};
      dialog.onclose=()=>{if(thread===panel)close();};
      const content=el('div','content'),older=button('older',w[5]),history=el('div','history'),empty=el('p','empty',w[15]);
      const latest=button('latest',w[16]),status=el('div','status'),notice=el('span','notice'),retry=button('retry',w[10]);
      content.tabIndex=0;content.setAttribute('role','region');content.setAttribute('aria-label',label(lang,founder));
      history.setAttribute('role','log');history.setAttribute('aria-relevant','additions');history.setAttribute('aria-live','polite');
      older.hidden=latest.hidden=retry.hidden=true;status.setAttribute('role','status');status.append(notice,retry);
      content.append(older,empty,history);
      const form=el('form','form'),input=el('textarea','input'),send=button('send',w[7],true);
      input.rows=1;input.dir='auto';input.maxLength=3000;input.placeholder=w[6];input.setAttribute('aria-label',w[6]);
      input.autocomplete='off';send.type='submit';send.disabled=input.disabled=true;form.append(input,send);
      dialog.append(header,content,latest,status,form);doc.body.append(dialog);dialog.showModal();
      back.focus({preventScroll:true});
      let next=null,verified='',reading=false,sending=false,pending=null,idle=0,blocked=false;
      const seen=new Set();
      function feedback(text='',action=null){
        notice.textContent=text;retry.hidden=!action;retry.onclick=action;
      }
      function lock(){
        blocked=true;clearTimeout(panel.timer);input.value='';input.disabled=send.disabled=true;
        actions.replaceChildren(back);history.replaceChildren();company.textContent='';
        older.hidden=latest.hidden=empty.hidden=true;feedback(w[12]);
      }
      function runner(kind,caption){
        const b=button(kind,caption,true);
        b.onclick=async()=>{
          if(!current()||!verified||blocked||b.disabled)return;
          b.disabled=true;
          try{await (founder?calls.start(kind,target):calls.start(kind));}
          catch{if(current())feedback(w[14]);}finally{b.disabled=false;}
        };
        return b;
      }
      function bottom(){content.scrollTop=content.scrollHeight;latest.hidden=true;}
      const nearEnd=()=>content.scrollHeight-content.clientHeight-content.scrollTop<52;
      latest.onclick=bottom;content.onscroll=()=>{if(nearEnd())latest.hidden=true;};
      function add(messages,before=false,force=false){
        const frag=doc.createDocumentFragment(),follow=nearEnd()||force,oldHeight=content.scrollHeight,oldTop=content.scrollTop;
        for(const m of messages){
          if(seen.has(m.id))continue;
          seen.add(m.id);
          const bubble=el('div','bubble'),text=el('p','text',m.text),stamp=el('time','time',dates.format(new Date(m.createdAt)));
          bubble.dataset.mine=String(m.fromFounder===founder);stamp.dateTime=m.createdAt;text.dir='auto';
          bubble.append(text,stamp);frag.append(bubble);
        }
        if(!frag.childElementCount)return false;
        empty.hidden=true;
        if(before){history.prepend(frag);content.scrollTop=oldTop+content.scrollHeight-oldHeight;}
        else{history.append(frag);if(follow)bottom();else latest.hidden=false;}
        return true;
      }
      function schedule(){
        clearTimeout(panel.timer);
        if(current()&&!doc.hidden&&!blocked&&!pending)
          panel.timer=setTimeout(()=>read(null,true),Math.min(20000,4000+idle*2000));
      }
      const denied=e=>['ACCESS_DENIED','AUTH_REQUIRED','APP_ACCESS_DENIED','SESSION_REVOKED','FORBIDDEN'].includes(e?.code)||e?.status===403;
      async function read(before=null,quiet=false){
        if(!current()||reading||blocked||sending||pending)return;
        reading=true;older.disabled=true;clearTimeout(panel.timer);
        if(!quiet)feedback();
        try{
          const data=await request('founder.message.list',params(before?{before}:{}));
          if(!current())return;
          if(!uuid(data?.workspaceId)||(target&&target!==data.workspaceId)||(verified&&verified!==data.workspaceId)
            ||!Array.isArray(data.messages)||!data.messages.every(valid)||(data.next!==null&&!uuid(data.next))
            ||typeof data.companyName!=='string'||typeof data.ownerName!=='string'||typeof data.founderName!=='string'){
            lock();return;
          }
          const initial=!verified;
          if(initial){
            verified=data.workspaceId;
            company.textContent=founder?[data.companyName,data.ownerName].filter(Boolean).join(' · '):data.founderName;
            if(calls)back.before(runner('audio',w[3]),runner('video',w[4]));
            input.disabled=false;
          }
          if(initial||before){next=data.next;older.hidden=!next;}
          empty.textContent=w[8];empty.hidden=seen.size>0;
          const changed=add(data.messages,!!before,initial);
          idle=changed?0:idle+1;
          if(!sending&&!pending)feedback();
        }catch(error){
          if(!current())return;
          if(denied(error)){lock();return;}
          idle++;empty.hidden=true;
          if(!sending&&!pending)feedback(w[9],()=>read(before));
        }finally{
          reading=false;older.disabled=false;
          if(current()&&verified)schedule();
        }
      }
      older.onclick=()=>{if(next)read(next);};
      function compose(){
        send.disabled=!input.value.trim()||sending||blocked||!verified;
        input.style.height='auto';input.style.height=Math.min(input.scrollHeight+2,126)+'px';
        if(pending&&pending.text!==input.value.trim()){pending=null;feedback();schedule();}
      }
      input.oninput=compose;
      input.onkeydown=e=>{
        if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();form.requestSubmit();}
      };
      async function submit(){
        const text=input.value.trim();
        if(!current()||!verified||blocked||sending||!text||text.length>3000)return;
        if(!pending||pending.text!==text)pending={requestId:root.crypto.randomUUID(),text};
        sending=input.readOnly=send.disabled=true;clearTimeout(panel.timer);feedback(w[13]);
        try{
          const result=await request('founder.message.send',params({...pending}));
          if(!current()||blocked)return;
          const m=result?.message;
          if(!valid(m)||m.fromFounder!==founder||m.text!==text||result.workspaceId!=null&&result.workspaceId!==verified)throw Error();
          pending=null;input.value='';feedback();add([m],false,true);idle=0;
        }catch(error){
          if(!current()||blocked)return;
          if(denied(error)){lock();return;}
          feedback(w[11],submit);
        }finally{
          sending=false;
          if(current()&&!blocked){input.readOnly=false;compose();schedule();}
        }
      }
      form.onsubmit=e=>{e.preventDefault();submit();};
      read();
    }
    function refresh(){
      if(!active()){dispose();return;}
      if(doc.hidden){clearTimeout(thread?.timer);calls?.refresh();return;}
      calls?.refresh();thread?.read();
    }
    function dispose(){
      if(!live)return;live=false;close();
      root.removeEventListener('wow-founder-call-open',close);
      doc.removeEventListener('visibilitychange',refresh);root.removeEventListener('online',refresh);
      calls?.dispose();
    }
    root.addEventListener('wow-founder-call-open',close);
    doc.addEventListener('visibilitychange',refresh);root.addEventListener('online',refresh);
    return {open,refresh,dispose};
  }
  root.WFFounderMessages=Object.freeze({mount,label,icon:()=>icon('contact')});
})(window);
