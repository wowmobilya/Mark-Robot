// The WhatsApp link opens a draft only. PDFs stay local until the user
// explicitly chooses a file and destination in the OS share sheet.
(function(root){
  'use strict';
  const copy={
    ar:['مراسلة عبر واتساب','مرحبًا، نتواصل معكم بخصوص البروفورما رقم','تفتح مسودة نصية. لإرفاق الملف، اختر نسخة PDF ثم حدّد واتساب والزبون، أو احفظها وأرفقها بالمحادثة.','أضف مفتاح الدولة إلى رقم الزبون لفتح واتساب.','تغيّرت بيانات الزبون أو صلاحياتك. افتح السجل من جديد.','حفظ PDF لإرفاقه بالمحادثة','افتح واتساب'],
    en:['Message on WhatsApp','Hello, we are contacting you about pro forma invoice','Opens a text draft. Choose a PDF below and select WhatsApp and the customer, or save it and attach it in the chat.','Enter an international phone number including the country code.','Contact or access changed. Reopen the record.','Save a PDF to attach in the chat','Open WhatsApp'],
    tr:['WhatsApp ile yaz','Merhaba, şu numaralı proforma hakkında yazıyoruz','Yalnızca mesaj taslağı açılır. PDF’yi seçip WhatsApp’ta müşteriyi belirleyin veya dosyayı kaydedip sohbete ekleyin.','Müşteri numarasına ülke kodunu ekleyin.','Kişi veya erişim değişti. Kaydı yeniden açın.','Sohbete eklemek için PDF kaydet','WhatsApp’ı aç'],
    fr:['Écrire sur WhatsApp','Bonjour, nous vous contactons au sujet de la facture pro forma n°','Ouvre un brouillon. Sélectionnez le PDF puis WhatsApp et le client, ou enregistrez le fichier pour le joindre à la conversation.','Ajoutez l’indicatif du pays au numéro du client.','Contact ou accès modifié. Rouvrez la fiche.','Enregistrer le PDF pour le joindre à la discussion','Ouvrir WhatsApp'],
    ru:['Написать в WhatsApp','Здравствуйте! Пишем вам по поводу счёта-проформы №','Откроется черновик сообщения. Выберите PDF, затем WhatsApp и клиента или сохраните файл и прикрепите его в чате.','Укажите номер клиента с кодом страны.','Контакт или права изменились. Откройте запись заново.','Сохранить PDF, чтобы прикрепить его в чате','Открыть WhatsApp']
  };
  const words=lang=>Object.hasOwn(copy,lang)?copy[lang]:copy.en;
  function number(raw){
    const phone=String(raw??'').trim().replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)%16))
      .replace(/[\s().\-\u200e\u200f\u061c]/g,'').replace(/^00/,'+');
    // Never guess the country from the interface language or the seller's address.
    return /^\+[1-9]\d{7,14}$/.test(phone)?phone:'';
  }
  function scope(){
    const actor=root.WFAccountAccess?.actor?.(),cloud=root.WFCloud?.getSnapshot?.();
    return JSON.stringify([actor?.id,cloud?.workspaceId,cloud?.userId,cloud?.sessionVersion,cloud?.authGeneration]);
  }
  function permitted(invoice){
    const keys=['customers.view','communications.view','communications.edit','communications.export'];
    if(invoice)keys.push('invoices.view','invoices.export');
    const cloud=root.WFCloud?.getSnapshot?.();
    return keys.every(key=>root.WFAccountAccess?.can?.(key)===true&&
      (!cloud?.authenticated||root.WFCloud.can?.(key)===true));
  }
  function lookup(id){
    if(id==null||id===''||typeof S==='undefined')return null;
    const matches=S.companies.filter(c=>String(c.id)===String(id));
    return matches.length===1?matches[0]:null;
  }
  function button(buyer,lang,initial,inv,stillOpen){
    const labels=words(lang),phone=number(buyer.phone),id=buyer.id,name=buyer.name;
    const btn=document.createElement('button');
    btn.type='button';btn.className='btn wf-wa-action';
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('aria-hidden','true');icon.setAttribute('viewBox','0 0 24 24');
    const path=document.createElementNS(icon.namespaceURI,'path');
    path.setAttribute('d','M5 17a9 9 0 1 1 3 3l-5 1 2-4ZM8 10h8m-8 4h5');
    icon.append(path);btn.append(icon,document.createTextNode(inv?labels[6]:lang==='ar'?'واتساب':'WhatsApp'));
    if(!inv)btn.setAttribute('aria-label',labels[0]);
    if(inv&&phone){
      const bdi=document.createElement('bdi');bdi.dir='ltr';bdi.textContent=phone;btn.append(bdi);
    }
    btn.addEventListener('click',e=>{
      e.stopPropagation();
      const current=lookup(id);
      if(!btn.isConnected||!current||!permitted(inv)||initial!==scope()||name!==current.name||
        number(current.phone)!==phone||(inv&&!stillOpen()))return root.showToast?.(labels[4],'er');
      if(!phone)return root.showToast?.(labels[3],'in');
      const reference=String(inv?.invNo??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim();
      const message=reference?words(inv.printLang||lang)[1]+' '+reference:'';
      const url=root.WFCommunicationsCore.shareURL({channel:'whatsapp',recipient:{phone},body:message});
      const a=document.createElement('a');
      a.href=url;a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
      // Native shells require a main-frame link inside the original user gesture.
      if(!root.WFAndroidEdition&&!/Android|iPhone|iPad|; wv/i.test(navigator.userAgent))a.target='_blank';
      document.body.append(a);a.click();a.remove();
    });
    return btn;
  }
  function customers(grid,rows,lang){
    if(!rows.length||!permitted(false))return;
    const initial=scope();
    const actions=grid.querySelectorAll('.co-card-actions');
    rows.forEach((c,i)=>{
      const first=actions[i]?.querySelector('[data-wf-statement-client]');
      if(first&&first.dataset.wfStatementClient===encodeURIComponent(String(c.id))&&String(c.phone??'').trim()){
        first.after(button(c,lang,initial));
      }
    });
  }
  function invoice(holder,inv,lang,stillOpen){
    if(!permitted(true))return;
    const buyer=lookup(inv.companyId);
    if(!buyer||!String(buyer.phone??'').trim())return;
    const row=document.createElement('div'),note=document.createElement('div');
    row.className='wf-wa-row';note.className='wf-wa-note';
    note.textContent=words(lang)[number(buyer.phone)?2:3];
    if(number(buyer.phone))row.append(button(buyer,lang,scope(),inv,stillOpen));
    row.append(note);holder.prepend(row);
  }
  root.WFWhatsApp=Object.freeze({customers,invoice,scope,downloadLabel:lang=>words(lang)[5]});
})(window);
