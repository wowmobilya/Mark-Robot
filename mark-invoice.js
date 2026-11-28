(function(root){
  'use strict';
  const words={
    ar:['أرسل عبر مارك','البريد','واتساب','جارٍ تجهيز الفاتورة…','بانتظار الإرسال','جارٍ الإرسال','قبلها مزوّد الإرسال','غير مهيّأ','بيانات المشتري ناقصة','تعذّر الإرسال','تعذّر تأكيد الإرسال','أُلغي الإرسال','زامن الفاتورة وبيانات المشتري ثم اضغط مجددًا.','اتصل بالإنترنت وسجّل الدخول للإرسال.','تعذّر التحقق من الحالة. اضغط مجددًا للتحقق.','تجاوزت حد الإرسال اليومي.','جاهز','لا تملك صلاحية الإرسال.','تعذّر إعداد الملف. راجع بيانات الفاتورة.','تحقق من حالة الإرسال'],
    en:['Send with Mark','Email','WhatsApp','Preparing invoice…','Queued','Sending','Accepted by provider','Not configured','Buyer contact missing','Failed','Confirmation unavailable','Cancelled','Sync the invoice and buyer, then tap again.','Connect and sign in to send.','Could not confirm the status. Tap again to check.','Daily sending limit reached.','Ready','You do not have permission to send.','Could not prepare the PDF. Check the invoice details.','Check delivery status'],
    tr:['Mark ile gönder','E-posta','WhatsApp','Fatura hazırlanıyor…','Sırada','Gönderiliyor','Sağlayıcı kabul etti','Yapılandırılmadı','Alıcı bilgisi eksik','Başarısız','Gönderim doğrulanamadı','İptal edildi','Faturayı ve alıcıyı eşitleyip tekrar dokunun.','Göndermek için bağlanın ve oturum açın.','Durum doğrulanamadı. Kontrol etmek için tekrar dokunun.','Günlük gönderim sınırına ulaşıldı.','Hazır','Gönderme izniniz yok.','PDF hazırlanamadı. Fatura bilgilerini kontrol edin.','Gönderim durumunu kontrol et'],
    fr:['Envoyer avec Mark','E-mail','WhatsApp','Préparation de la facture…','En attente','Envoi en cours','Accepté par le prestataire','Non configuré','Coordonnées manquantes','Échec','Envoi non confirmé','Annulé','Synchronisez la facture et le client, puis réessayez.','Connectez-vous pour envoyer.','État inconnu. Appuyez de nouveau pour vérifier.','Limite quotidienne atteinte.','Prêt','Vous n’avez pas le droit d’envoyer.','Impossible de préparer le PDF. Vérifiez la facture.','Vérifier l’envoi'],
    ru:['Отправить через Марка','Почта','WhatsApp','Готовим счёт…','В очереди','Отправляется','Принято провайдером','Не настроено','Нет контакта покупателя','Сбой отправки','Отправка не подтверждена','Отменено','Синхронизируйте счёт и покупателя и нажмите ещё раз.','Для отправки подключитесь к сети и войдите.','Статус неизвестен. Нажмите ещё раз для проверки.','Достигнут суточный лимит.','Готово','У вас нет права на отправку.','Не удалось подготовить PDF. Проверьте данные счёта.','Проверить отправку']
  };
  const grants=['invoices.view','invoices.export','customers.view','communications.edit','communications.export'];
  const statuses={queued:4,sending:5,accepted:6,unconfigured:7,missing:8,failed:9,uncertain:10,cancelled:11,ready:16,prepare_failed:18};
  const pending=channels=>channels&&Object.values(channels).some(s=>s==='sending'||s==='queued');
  const local=()=>grants.every(k=>root.WFAccountAccess?.can(k)===true);
  const cloud=()=>root.WFCloud?.getSnapshot();
  const allowed=()=>local()&&cloud()?.authenticated&&grants.every(k=>root.WFCloud.can(k));
  const scope=()=>{const s=cloud();return JSON.stringify([s?.authenticated,s?.workspaceId,s?.userId,s?.authGeneration,s?.sessionVersion]);};
  const invoiceProof=i=>JSON.stringify([i.invNo,i.companyId,i.companyName,i.buyerName,i.regDate,i.date,i.printLang,i.currency,i.usdTry,i.usdEur,
    i.subtotalUSD,i.discountUSD,i.kdvAmtUSD,i.grandTotal,i.depositUSD,i.totalPaidUSD,i.remainingUSD,!!i.archived,i.items?.map(row=>[row.name,row.color,row.dimensions,row.qty,row.priceUSD,row.totalUSD])]);
  const buyerProof=c=>JSON.stringify([c.id,c.name,c.buyerName,c.email,c.phone]);
  let current='',views=new Map(),records=new Map();
  function clear(){for(const row of records.values())clearTimeout(row.timer);records.clear();for(const view of views.values())view.box.remove();views.clear();}
  function resetScope(){const next=scope();if(next!==current||!local()){clear();current=next;}}
  root.addEventListener('wf-cloud-session-change',resetScope);
  function show(key){
    const view=views.get(key);if(!view)return;
    const row=records.get(key),L=view.words;
    view.button.disabled=!!row?.busy;view.button.textContent=L[row?.checkOnly?19:0];
    view.status.replaceChildren();
    if(row?.note!=null)view.status.textContent=L[row.note];
    else if(row?.channels){for(const [channel,index] of [['email',1],['whatsapp',2]]){
      const span=root.document.createElement('span');span.textContent=L[index]+' · '+L[statuses[row.channels[channel]]??10];view.status.append(span);
    }}
    view.status.hidden=!view.status.textContent;
  }
  function mount(container,invoices,companies,language){
    resetScope();views.clear();if(!local())return;
    const L=words[language]||words.ar,cards=container.querySelectorAll('.inv-card[data-invoice-id]');
    cards.forEach((card,index)=>{
      const inv=invoices[index];if(!inv||inv.archived||inv.deleted||inv.isDeleted||inv.cancelled||inv.canceled||inv.voided||
        ['draft','void','cancelled','canceled'].includes(String(inv.status||'').toLowerCase())||String(inv.id)!==card.dataset.invoiceId)return;
      card.querySelector('.wf-mark-invoice')?.remove();
      const buyer=companies.get(inv.companyId),key=JSON.stringify(inv.id);
      const box=root.document.createElement('div'),button=root.document.createElement('button'),status=root.document.createElement('div');
      box.className='wf-mark-invoice';box.dir=language==='ar'?'rtl':'ltr';button.className='btn btn-s';button.type='button';button.textContent=L[0];
      status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
      box.append(button,status);box.addEventListener('click',event=>event.stopPropagation());
      (card.querySelector('.inv-card-body')||card).append(box);views.set(key,{box,button,status,words:L});
      button.addEventListener('click',()=>send(key,inv,buyer));show(key);
    });
  }
  async function send(key,inv,buyer){
    const prior=records.get(key);if(prior?.busy)return;
    clearTimeout(prior?.timer);
    const row={busy:true,checkOnly:prior?.checkOnly,note:prior?.checkOnly?19:3},initial=scope(),live=()=>initial===scope()&&allowed()&&records.get(key)===row;
    records.set(key,row);show(key);
    try{
      if(!allowed()||root.navigator.onLine===false){row.note=13;return;}
      const guard=()=>{if(!live())throw Error('SESSION_CHANGED');};guard();
      const identity={workspaceId:cloud().workspaceId,invoiceId:inv.id};
      let reply;
      if(row.checkOnly){
        reply=await root.WFCloud.request('markInvoice.status',identity,{assertAuthorized:guard});
      }else{
        if(!buyer||!root.WFCloudSyncEngine?.confirmedRevisions){row.note=12;return;}
        const invoiceExpected=invoiceProof(inv),buyerExpected=buyerProof(buyer);
        const [invoiceRevision,companyRevision]=await root.WFCloudSyncEngine.confirmedRevisions([
          {store:'invoices',id:inv.id,matches:value=>invoiceProof(value)===invoiceExpected},
          {store:'companies',id:buyer.id,matches:value=>buyerProof(value)===buyerExpected}
        ]);
        guard();
        reply=await root.WFCloud.request('markInvoice.send',{...identity,invoiceRevision,companyRevision,number:inv.invNo,companyId:buyer.id,total:inv.grandTotal},{assertAuthorized:guard});
      }
      guard();row.channels=reply.channels;row.note=null;row.checkOnly=pending(row.channels);
      const expires=Date.now()+120000;
      async function check(){
        if(!live()||!views.get(key)?.button.isConnected||!pending(row.channels)||Date.now()>expires)return;
        try{const updated=await root.WFCloud.request('markInvoice.status',identity,{assertAuthorized:guard});guard();row.channels=updated.channels;row.checkOnly=pending(row.channels);show(key);}
        catch{if(!live())return;}
        if(pending(row.channels))row.timer=setTimeout(check,4000);
      }
      if(pending(row.channels))row.timer=setTimeout(check,1000);
    }catch(e){
      if(initial!==scope()||records.get(key)!==row)return;
      row.note=['CONFLICT','SYNC_REQUIRED','INVALID_RECIPIENT','INVALID_INVOICE'].includes(e.code)?12:
        e.code==='ACCESS_DENIED'?17:e.code==='RATE_LIMITED'?15:14;
      if(row.note===14)row.checkOnly=true;
    }finally{row.busy=false;if(initial===scope()&&records.get(key)===row)show(key);}
  }
  root.WFMarkInvoice=Object.freeze({mount});
})(window);
