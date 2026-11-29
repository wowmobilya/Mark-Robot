(function(root){
  'use strict';
  const locales=['en','ar','tr','fr','ru'];
  const copy={
    pick:['Production order','طلب تصنيع','Üretim siparişi','Commande de fabrication','Производственный заказ'],
    number:['Order number','رقم الطلب','Sipariş numarası','Numéro de commande','Номер заказа'],
    order:['Order','طلب','Sipariş','Commande','Заказ'],
    line:['Order line','بند من الطلب','Sipariş satırı','Ligne de commande','Позиция заказа'],
    search:['Search','بحث','Ara','Rechercher','Найти'],
    empty:['No matching production orders.','ما في طلبات تصنيع مطابقة.','Eşleşen üretim siparişi yok.','Aucune commande de fabrication correspondante.','Подходящих производственных заказов нет.'],
    unnamed:['Unnumbered order','طلب بدون رقم','Numarasız sipariş','Commande sans numéro','Заказ без номера'],
    model:['Model','الموديل','Model','Modèle','Модель'],
    qty:['Qty','الكمية','Adet','Qté','Кол-во'],
    status:['Status','الحالة','Durum','État','Статус'],
    pending:['Pending','بانتظار البدء','Bekliyor','En attente','Ожидает'],
    in_progress:['In production','قيد التصنيع','Üretimde','En fabrication','В работе'],
    completed:['Completed','مكتمل','Tamamlandı','Terminé','Готово'],
    all:['All lines','كل البنود','Tüm satırlar','Toutes les lignes','Все позиции'],
    noLines:['No lines at this stage.','ما في بنود بهالحالة.','Bu aşamada satır yok.','Aucune ligne à ce stade.','На этом этапе позиций нет.'],
    filter:['Filter by line status','تصفية حسب حالة البند','Satır durumuna göre filtrele','Filtrer par état de ligne','Фильтр по статусу позиции'],
    summary:['Mark’s line summary','ملخّص مارك للبنود','Mark’ın satır özeti','Résumé des lignes par Mark','Сводка Марка по позициям'],
    follow:['Follow up on','تابع تصنيع','Üretimini takip et','Fabrication à suivre','Проверить ход работы'],
    start:['Waiting to start','بانتظار بدء تصنيع','Başlaması bekleniyor','En attente de démarrage','Ожидает начала'],
    finished:['Every listed line is complete.','كل البنود المعروضة خلصت.','Listelenen tüm satırlar tamamlandı.','Toutes les lignes affichées sont terminées.','Все перечисленные позиции готовы.'],
    addOrder:['Attach whole order','إرفاق الطلب كامل','Tüm siparişi ekle','Joindre toute la commande','Прикрепить весь заказ'],
    addLine:['Attach line','إرفاق البند','Satırı ekle','Joindre la ligne','Прикрепить позицию'],
    chooseLine:['Choose line','اختيار بند','Satır seç','Choisir la ligne','Выбрать позицию'],
    previous:['Previous orders','الطلبات السابقة','Önceki siparişler','Commandes précédentes','Предыдущие заказы'],
    more:['More orders','طلبات إضافية','Diğer siparişler','Autres commandes','Ещё заказы'],
    back:['Back to orders','الرجوع للطلبات','Siparişlere dön','Retour aux commandes','К заказам'],
    unavailable:['Production details unavailable.','تفاصيل التصنيع غير متاحة.','Üretim ayrıntıları kullanılamıyor.','Détails de fabrication indisponibles.','Данные производства недоступны.'],
    staleDraft:['The order is unavailable. Your draft is here. Remove the attachment or choose a current order.','الطلب ما عاد متاح. مسودتك لسه هون. احذف المرفق أو اختار طلب حالي.','Sipariş artık kullanılamıyor. Taslağınız burada. Eki kaldırın veya güncel bir sipariş seçin.','La commande est indisponible. Votre brouillon est conservé. Retirez la pièce jointe ou choisissez une commande active.','Заказ недоступен. Черновик сохранён. Удалите вложение или выберите актуальный заказ.'],
    offlineDraft:['Connect to send this order. Your draft is here.','اتصل بالإنترنت لتبعت الطلب. مسودتك لسه هون.','Siparişi göndermek için internete bağlanın. Taslağınız burada.','Connectez-vous pour envoyer la commande. Votre brouillon est conservé.','Подключитесь к сети, чтобы отправить заказ. Черновик сохранён.'],
    groupType:['Group purpose','غرض المجموعة','Grubun amacı','Objet du groupe','Назначение группы'],
    general:['General conversation','محادثة عامة','Genel sohbet','Discussion générale','Общее обсуждение'],
    manufacturing:['Manufacturing','التصنيع','Üretim','Fabrication','Производство'],
    retry:['Retry','إعادة المحاولة','Yeniden dene','Réessayer','Повторить'],
    loading:['Loading…','عم يتم التحميل…','Yükleniyor…','Chargement…','Загрузка…']
  };
  const states=['completed','in_progress','pending'];

  function create({api,lang,room,me,roomNow,dialog,el,act,stage}){
    let alive=true,active=null,refreshPicker=null;
    const filters=new Map();
    const tr=key=>copy[key][Math.max(0,locales.indexOf(lang()))];
    const count=n=>new Intl.NumberFormat(lang(),{useGrouping:false}).format(n);
    const allowed=r=>alive&&r?.productionAllowed===true&&roomNow(r.id)&&api.can('chat.edit')&&api.can('manufacturing.view');
    const visible=r=>alive&&r?.productionAllowed===true&&api.can('manufacturing.view');
    const title=(state,number)=>tr(state==='line'?'line':'order')+' · '+(number||tr('unnamed'));
    function select(options,label){
      const node=el('select');node.setAttribute('aria-label',label);
      for(const key of options){const option=el('option',tr(key));option.value=key;node.append(option);}
      return node;
    }
    function summary(lines){
      const box=el('div',null,'wf-production-summary'),heading=el('strong'),face=el('img');
      face.src='assets/mark-face.svg';face.alt='';face.width=22;face.height=22;heading.append(face,el('span',tr('summary')));
      const totals=Object.fromEntries(states.map(s=>[s,0]));for(const line of lines)totals[line.status]++;
      const counts=el('ul');for(const s of states){const item=el('li');item.append(el('span',tr(s)),el('b',count(totals[s])));counts.append(item);}
      const next=lines.find(l=>l.status==='in_progress')||lines.find(l=>l.status==='pending');
      const note=el('p',next?tr(next.status==='in_progress'?'follow':'start')+' · '+(next.model||'—'):tr('finished'));
      box.append(heading,counts,note);return box;
    }
    function table(lines,{attach,initial='all',onFilter}={}){
      const panel=el('div',null,'wf-production-lines'),filter=select(['all',...states],tr('filter'));
      filter.value=initial;
      const grid=el('table'),head=el('thead'),heading=el('tr'),body=el('tbody');
      for(const key of ['model','qty','status',...(attach?['chooseLine']:[])]){
        const cell=el('th',tr(key));cell.scope='col';heading.append(cell);
      }
      head.append(heading);grid.append(head,body);panel.append(filter,grid);
      function draw(){
        body.replaceChildren();
        for(const line of lines){
          if(filter.value!=='all'&&filter.value!==line.status)continue;
          const row=el('tr'),model=el('td',line.model||'—'),status=el('td');
          model.dir='auto';const state=el('span',tr(line.status),'wf-production-state');state.dataset.state=line.status;status.append(state);
          row.append(model,el('td',count(line.qty)),status);
          if(attach){const cell=el('td'),button=act(tr('addLine'),()=>attach(line));button.setAttribute('aria-label',tr('addLine')+' · '+(line.model||'—'));cell.append(button);row.append(cell);}
          body.append(row);
        }
        if(!body.children.length){const row=el('tr'),cell=el('td',tr('noLines'));cell.colSpan=heading.children.length;row.append(cell);body.append(row);}
      }
      filter.onchange=()=>{onFilter?.(filter.value);draw();};draw();return panel;
    }
    function render(message){
      if(!message?.production)return null;
      const card=el('section',null,'wf-production-card'),live=message.production;
      if(!visible(room())||!roomNow(message.roomId)||!live.available||!Array.isArray(live.lines)||!live.lines.length){
        card.append(el('p',tr('unavailable')));return card;
      }
      const key=message.roomId+'/'+message.id;
      card.append(el('strong',title(live.scope,live.number)),summary(live.lines),table(live.lines,{
        initial:filters.get(key)||'all',onFilter:value=>{
          if(filters.size>=100&&!filters.has(key))filters.delete(filters.keys().next().value);
          filters.set(key,value);
        }
      }));return card;
    }

    async function validateStaged(roomId,descriptor){
      if(!roomNow(roomId)||!allowed(room())||!descriptor?.ref)return {valid:false};
      try{
        if(root.navigator?.onLine===false||api.getConnection?.()?.offlineVerified)return {unknown:true};
        const ref=descriptor.ref,data=await api.request('chat.production.order',{roomId,ref});
        if(!roomNow(roomId)||!allowed(room())||!data?.available)return {valid:false};
        if(root.navigator?.onLine===false)return {unknown:true};
        if(ref.lineId===undefined)return {valid:true,label:title('order',data.number)};
        const line=data.lines?.find(item=>item.id===ref.lineId);
        return line?{valid:true,label:title('line',data.number)+' · '+(line.model||'—')}:{valid:false};
      }catch(error){
        return [401,403].includes(error?.status)||['INVALID_PRODUCTION_UNAVAILABLE','ACCESS_DENIED','PERMISSION_DENIED','AUTH_REQUIRED','SESSION_REVOKED','SESSION_EXPIRED'].includes(error?.code)
          ?{valid:false}:{unknown:true};
      }
    }
    function refresh({online=true}={}){return refreshPicker?.(online&&root.navigator?.onLine!==false);}
    const offline=()=>refresh({online:false});
    root.addEventListener('offline',offline);
    root.addEventListener('pagehide',offline);
    function open(r){
      if(!allowed(r))return;
      active?.close();const {d,body}=dialog(tr('pick'));active=d;d.classList.add('wf-production-picker');
      let sequence=0,query='',offset=0,selected=null,signature=null,results=null,loading=false;
      const current=()=>alive&&d.open&&active===d&&roomNow(r.id)&&allowed(room());
      d.addEventListener('close',()=>{
        sequence++;if(active===d){active=null;refreshPicker=null;}
        selected=null;signature=null;body.replaceChildren();
      },{once:true});
      function report(){
        signature=null;results=null;body.replaceChildren(el('p',tr('unavailable')),act(tr('retry'),()=>list()));
      }
      async function choose(ref){
        if(!current())return;
        const seq=++sequence;loading=true;signature=null;body.replaceChildren(el('p',tr('loading')));
        const check=await validateStaged(r.id,{ref});
        if(seq!==sequence||!current())return;
        loading=false;
        if(!check.valid){report();return;}
        d.close();stage({ref,label:check.label});
      }
      async function detail(ref,background=false){
        if(!current())return;
        const seq=++sequence;loading=true;selected=ref;results=null;
        const filter=background?body.querySelector('select')?.value:'all';
        if(!background){signature=null;body.replaceChildren(el('p',tr('loading')));}
        try{
          const result=await api.request('chat.production.order',{roomId:r.id,ref});
          if(!current()||seq!==sequence)return;
          if(!result?.available||!result.lines?.length){report();return;}
          const stamp=JSON.stringify(result);if(signature===stamp)return;signature=stamp;
          const attach=line=>choose({...ref,lineId:line.id});
          body.replaceChildren(act(tr('back'),()=>list()),el('h4',title('order',result.number)),summary(result.lines),table(result.lines,{attach,initial:filter||'all'}),
            act(tr('addOrder'),()=>choose(ref),'wf-collab-primary'));
        }catch{if(current()&&seq===sequence)report();}
        finally{if(seq===sequence)loading=false;}
      }
      async function list(background=false){
        if(!current())return;
        const seq=++sequence;loading=true;selected=null;
        if(!background||!results){
          signature=null;
          const form=el('form',null,'wf-production-search'),input=el('input'),submit=el('button',tr('search'));
          input.type='search';input.maxLength=100;input.placeholder=tr('number');input.setAttribute('aria-label',tr('number'));input.value=query;
          submit.type='submit';form.append(input,submit);
          form.onsubmit=e=>{e.preventDefault();query=input.value.trim();offset=0;list();};
          results=el('div',null,'wf-production-orders');body.replaceChildren(form,results);results.append(el('p',tr('loading')));
        }
        try{
          const data=await api.request('chat.production.orders',{roomId:r.id,query,offset});
          if(!current()||seq!==sequence)return;
          const stamp=JSON.stringify(data);if(signature===stamp)return;signature=stamp;
          results.replaceChildren();
          for(const row of data.orders)results.append(act(row.number||tr('unnamed'),()=>detail(row.ref)));
          if(!data.orders.length)results.append(el('p',tr('empty')));
          const pager=el('div',null,'wf-production-pager');
          if(offset>0)pager.append(act(tr('previous'),()=>{offset=Math.max(0,offset-25);return list();}));
          if(data.more)pager.append(act(tr('more'),()=>{offset+=25;return list();}));
          if(pager.children.length)results.append(pager);
        }catch{if(current()&&seq===sequence)report();}
        finally{if(seq===sequence)loading=false;}
      }
      refreshPicker=online=>{
        if(!d.open||active!==d)return;
        if(!current()){d.close();return;}
        if(!online){sequence++;loading=false;report();return;}
        if(!loading)return selected?detail(selected,true):list(true);
      };
      refresh();
    }
    function configureGroup(body,existing){
      if(existing&&existing.kind!=='group'||!(me()?.owner===true||me()?.role==='owner')||!api.can('chat.edit'))return ()=>({});
      const label=el('label',null,'wf-collab-field'),input=select(['general','manufacturing'],tr('groupType'));
      input.value=existing?.groupType||'general';label.append(el('span',tr('groupType')),input);body.append(label);
      return ()=>({groupType:input.value});
    }
    function sendError(error){
      if(error?.code==='INVALID_PRODUCTION_UNAVAILABLE')return tr('staleDraft');
      return error?.code==='NETWORK'||error?.code==='OFFLINE_NOT_CACHED'?tr('offlineDraft'):'';
    }
    return {render,configureGroup,sendError,refresh,validateStaged,unavailableLabel:()=>tr('unavailable'),choice:r=>allowed(r)?act(tr('pick'),()=>open(r)):null,
      permissionsChanged(){active?.close();filters.clear();},dispose(){alive=false;active?.close();active=null;refreshPicker=null;filters.clear();root.removeEventListener('offline',offline);root.removeEventListener('pagehide',offline);}};
  }
  root.WFChatProduction=Object.freeze({create});
})(typeof window==='object'?window:globalThis);
