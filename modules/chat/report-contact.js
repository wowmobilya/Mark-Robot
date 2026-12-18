/* Local report contact. Questions are matched on-device to issued report sections. */
(function(root){
'use strict';
const langs=['ar','en','tr','fr','ru'];
const words={
 title:['مارك ربوت','Mark Robot','Mark Robot','Mark Robot','Mark Robot'],
 role:['تقارير الشركة','Company reports','Şirket raporları','Rapports de l’entreprise','Отчёты компании'],
 summary:['ملخّص اليوم','Today’s summary','Bugünün özeti','Résumé du jour','Сводка за сегодня'],
 ask:['اسأل عن التقرير','Ask about this report','Rapora ilişkin bir soru','Question sur ce rapport','Вопрос по отчёту'],
 send:['اسأل','Ask','Sor','Demander','Спросить'],
 sales:['المبيعات','Sales','Satışlar','Ventes','Продажи'],
 payments:['الدفعات والمبالغ المعادة','Payments and refunds','Ödemeler ve iadeler','Paiements et remboursements','Платежи и возвраты'],
 balances:['أرصدة العملاء','Client balances','Müşteri bakiyeleri','Soldes des clients','Остатки клиентов'],
 overdue:['الفواتير المتأخرة','Overdue invoices','Gecikmiş faturalar','Factures échues','Просроченные счета'],
 pending:['التسليم','Delivery','Teslimat','Livraison','Доставка'],
 stock:['العملاء والمنتجات','Clients and products','Müşteriler ve ürünler','Clients et produits','Клиенты и товары'],
 cash:['الصناديق والعملات','Cashboxes and currencies','Kasalar ve para birimleri','Caisses et devises','Кассы и валюты'],
 unknown:['ما لقيت جواب لهالسؤال بالتقرير. اختار بند من البنود الظاهرة.','This report does not answer that question. Choose one of the topics shown.','Raporda bu sorunun yanıtı yok. Listeden bir konu seçin.','Le rapport ne répond pas à cette question. Choisissez un thème affiché.','В отчёте нет ответа на этот вопрос. Выберите одну из тем.'],
 unavailable:['ما في تقرير مكتمل متاح لهالحساب حاليًا.','A complete report is currently unavailable for this account.','Bu hesap için tamamlanmış rapor yok.','Aucun rapport complet disponible pour ce compte.','Для этой учётной записи пока нет полного отчёта.'],
 loading:['عم أراجع التقرير المحفوظ…','Reading the saved report…','Kaydedilen rapor okunuyor…','Lecture du rapport enregistré…','Читаем сохранённый отчёт…'],
 voice:['دليل البدء بصوت مارك الأصلي','Original Mark voice guide','Mark’ın özgün sesli rehberi','Guide avec la voix originale de Mark','Оригинальный голосовой гид Mark']
};
root.WOWChatBrand?.localize?.(words);
const sections={sales:[1],payments:[2,3],balances:[4,5],overdue:[6],pending:[7],stock:[8],cash:[9,10]};
const aliases={
 summary:['ملخص','التقرير','تقرير','summary','daily report','özet','résumé','сводка'],
 sales:['مبيعات','المبيعات','مبيعات اليوم','sales','daily sales','satışlar','ventes','продажи'],
 payments:['الدفعات','التحصيل','المبالغ المعادة','payments','refunds','collections','ödemeler','iadeler','paiements','remboursements','платежи','возвраты'],
 balances:['أرصدة العملاء','رصيد العملاء','المستحقات','ذمم العملاء','client balances','receivables','customer credits','müşteri bakiyeleri','soldes clients','остатки клиентов'],
 overdue:['الفواتير المتأخرة','الفواتير المتأخرة الاستحقاق','الفواتير غير المدفوعة','overdue invoices','unpaid invoices','gecikmiş faturalar','factures échues','просроченные счета'],
 pending:['التسليم','بانتظار التسليم','delivery','pending delivery','teslimat','livraison','доставка'],
 stock:['العملاء','المنتجات','العملاء والمنتجات','clients','products','clients and products','müşteriler','ürünler','clients et produits','клиенты','товары'],
 cash:['الصناديق','الصندوق','العملات','أرصدة الصناديق','cash','cashboxes','currencies','kasalar','caisses','валюты','кассы']
};
function normalize(q){return String(q||'').normalize('NFKC').toLocaleLowerCase().replace(/[\u064b-\u065f\u0670]/gu,'').replace(/[؟?!.،,]+/gu,' ').replace(/\s+/gu,' ').trim();}
function topic(q){
 const value=normalize(q).replace(/^(?:(?:كم|قديش|شو|ما هي|ما هو|ما عدد|ما إجمالي|اعرض|عرض|what are|what is|how much are|show me|show)\s+)?(?:(?:بلغت|كانت|قيمة|إجمالي|عدد|مجموع|the)\s+)?/u,'').replace(/\s+(?:اليوم|today)$/u,'');
 for(const [key,terms] of Object.entries(aliases))
  if([...terms,...words[key]].some(term=>normalize(term)===value))return key;
 return null;
}
function followUp(question,previous){
 const q=normalize(question).replace(/^(?:(?:يا )?(?:واو روبوت|واو ربوت|مارك))[ ،]+/u,'').replace(/^(?:لو سمحت|من فضلك)\s+/u,'');
 const direct=topic(q);if(direct)return direct;
 const phrases={
  sales:['قديش بعنا','قديش بعنا اليوم','شو بعنا اليوم','كيف كانت المبيعات اليوم'],
  payments:['قديش قبضنا','قديش قبضنا اليوم','شو قبضنا اليوم'],
  pending:['شو بعده ناطر التسليم','شو ضل للتسليم'],
  balances:['قديش النا عند الزباين','شو أرصدة الزباين'],
  overdue:['شو الفواتير اللي تأخرت','شو الفواتير المتأخرة'],
  summary:['شو صار بالشركة اليوم','خبرني عن اليوم','عطيني الزبدة','شو عندنا اليوم']
 };
 for(const [key,values] of Object.entries(phrases))if(values.includes(q))return key;
 const order=['summary',...Object.keys(sections)],i=order.indexOf(previous);
 if(i<0)return null;
 if(['عيد','عيدلي','عيدها','كرر','repeat'].includes(q))return previous;
 if(['فصل أكتر','فصل اكتر','التفاصيل','خبرني أكتر'].includes(q))return previous==='summary'?'sales':previous;
 if(['واللي بعده','شو بعده','كمل','كمّل','التالي','next','continue'].includes(q))return order[i+1]||null;
 if(['ارجع للبند السابق','السابق','previous'].includes(q))return order[i-1]||null;
 return null;
}
function answer(snapshot,key){
 if(snapshot?.reportComplete!==true||!Array.isArray(snapshot.narrationSegments))return null;
 const indexes=key==='summary'?snapshot.summarySegmentIndexes:sections[key];
 if(!Array.isArray(indexes)||!indexes.length)return null;
 const result=[];
 for(const i of [...new Set([0,...indexes])]){
  const part=snapshot.narrationSegments[i];if(!Number.isSafeInteger(i)||typeof part?.text!=='string'||!part.text.trim()||snapshot.narration?.slice(part.start,part.end)!==part.text)return null;
  result.push(part.text);
 }
 return result.join('\n');
}
function create({api,displayName,lang,dialog,el,act}){
 let panel=null,seq=0,playback=null;
 function stopGreeting(){
  const old=playback;playback=null;if(!old)return;
  old.abort.abort();old.context.close().catch(()=>{});
 }
 async function greet(view){
  const service=root.WFMarkVoice,clip=service?.reportGreeting,volume=root.WFVoiceLoudness;
  const name=String(displayName?.()||'').trim();
  if(language()!=='ar'||!/(^|\s)(حسن|hassan|hasan)(\s|$)/iu.test(name)||!clip||!volume||!root.AudioContext)return;
  const prefs=volume.markPreferences();if(!prefs.speechEnabled||!prefs.speechVolume)return;
  let context;try{context=new root.AudioContext();}catch{return;}
  let started=false;const abort=new AbortController(),job={context,abort};playback=job;
  try{
   const [bytes]=await Promise.all([service.audioBytes(clip,abort.signal),context.resume()]);
   const decoded=await context.decodeAudioData(bytes);
   const buffer=await volume.prepareMarkBuffer(decoded,{signal:abort.signal});
   if(playback!==job||panel!==view||allowed()!==view.scope||root.document.hidden)return;
   const src=context.createBufferSource(),gain=context.createGain();src.buffer=buffer;
   gain.gain.value=prefs.speechVolume;src.connect(gain);gain.connect(context.destination);
   src.onended=()=>{if(playback===job)stopGreeting();};src.start();started=true;
  }catch{}finally{if((!started||panel!==view||context.state!=='running')&&playback===job)stopGreeting();}
 }
 const language=()=>langs.includes(lang())?lang():'en';
 const t=key=>words[key][langs.indexOf(language())];
 const allowed=()=>{
  const s=api.getSession?.();
  if(!s?.authenticated||!s.userId||!s.workspaceId||s.role!=='owner'||api.isRevalidating?.()||!api.can('chat.view'))return null;
  return root.WFMarkVoice?.accountScope?.({report:true})||null;
 };
 function close(){panel?.stopMic?.();stopGreeting();seq++;const view=panel;panel=null;if(view){view.body.replaceChildren();view.d.close();}}
 function check(){if(panel&&panel.scope!==allowed())close();}
 function face(){const img=el('img');img.src=root.WOWChatBrand?.icon||'/assets/mark-face.svg';img.alt='';img.width=44;img.height=44;return img;}
 function button(beforeOpen){
  const b=act('',()=>{if(allowed()){beforeOpen?.();open();}},'wf-chat-room');b.dataset.roomId='mark:company-report';b.setAttribute('aria-label',t('title')+' · '+t('role'));
  const avatar=el('span',null,'wf-chat-avatar');avatar.append(face());
  const info=el('span',null,'wf-chat-room-label');info.append(el('strong',t('title')),el('small',t('role')));b.append(avatar,info);return b;
 }
 function open(){
  const scope=allowed();if(!scope)return false;
  close();
  const {d,body}=dialog(t('role'));panel={d,body,scope};const view=panel;void greet(view);
  d.dataset.markReportSpeech='owner';d.classList.add('wf-mark-chat-guide');d.dir=language()==='ar'?'rtl':'ltr';
  const head=el('header',null,'wf-mark-chat-intro'),name=el('div');name.append(el('strong',t('title')),el('p',t('role')));head.append(face(),name);
  const choices=el('div',null,'wf-mark-chat-topics'),result=el('article',null,'wf-mark-chat-answer');result.setAttribute('role','status');result.style.whiteSpace='pre-line';
  const form=el('form',null,'wf-mark-chat-topics'),input=el('input');input.type='text';input.maxLength=200;input.placeholder=t('ask');input.setAttribute('aria-label',t('ask'));
  const ask=el('button',t('send'));ask.type='submit';form.append(input,ask);
  const port=root.MarkReportSpeechPort;
  if(language()==='ar'&&port&&typeof port.postMessage==='function'){
   let requestId=null;
   const send=(id,action)=>port.postMessage(JSON.stringify({id,action,language:'ar-SY'}));
   const micLabel=root.WOWChatBrand?.standalone?'احكي مع واو روبوت':'احكي مع مارك';
   const mic=el('button',micLabel);mic.type='button';mic.dataset.markReportMic='';
   const feedback=el('small','');feedback.setAttribute('role','status');form.append(mic,feedback);
   const receive=event=>{
    let r;try{r=JSON.parse(event.data);}catch{return;}
    if(!requestId||r.id!==requestId||panel!==view||allowed()!==scope)return;
    if(r.status==='listening'){feedback.textContent='عم اسمعك…';return;}
    if(r.status==='result'&&typeof r.text==='string'){
     input.value=r.text.slice(0,200);feedback.textContent='راجع سؤالك واضغط «اسأل».';
    }else feedback.textContent=({denied:'الميكروفون بحاجة لإذن.',no_match:'ما التقطت السؤال. فيك تعيد أو تكتب.',cancelled:'',busy:'الميكروفون مشغول.'})[r.status]??'الإملاء المحلي غير متاح. فيك تكتب سؤالك.';
    requestId=null;mic.textContent=micLabel;
   };
   port.onmessage=receive;
   mic.onclick=()=>{
    if(panel!==view||allowed()!==scope)return;
    try{
     if(requestId){send(requestId,'cancel');return;}
     stopGreeting();requestId=root.crypto.randomUUID();mic.textContent='إلغاء الاستماع';send(requestId,'listen');
    }catch{requestId=null;mic.textContent=micLabel;feedback.textContent='فيك تكتب سؤالك.';}
   };
   view.stopMic=()=>{if(requestId){try{send(requestId,'cancel');}catch{}requestId=null;}if(port.onmessage===receive)port.onmessage=null;};
  }
  let pending=null,previousTopic=null;
  async function select(key,question){
   if(view!==panel||allowed()!==scope){close();return;}
   const ticket=++seq;
   if(pending)pending.remove();pending=null;
   for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.topic===key));
   const turn=el('section'),prompt=el('strong',question||t(key||'ask')),reply=el('p',key?t('loading'):t('unknown'));
   turn.append(prompt,reply);result.append(turn);
   while(result.children.length>6)result.firstElementChild.remove();
   if(!key)return;
   pending=turn;let snap;
   try{
    const remote=root.WFAccountAccess?.isRemote?.()===true;
    const engine=root.WFCloudSyncEngine,linked=engine?.linkedScope?.(),current=api.getSession();
    // The sync engine exposes readiness for the current local mirror, independently of report or write permissions.
    const currentMirror=!remote||(linked?.mode==='remote'&&linked.workspaceId===current.workspaceId&&
     linked.userId===current.userId&&linked.sessionVersion===current.sessionVersion&&engine.canWriteLocally?.()===true);
    if(currentMirror)snap=await root.wfBusinessOverviewSnapshot?.({locale:language()});
   }catch{}
   if(ticket!==seq||view!==panel)return;if(allowed()!==scope){close();return;}
   pending=null;const issued=answer(snap,key);reply.textContent=issued||t('unavailable');if(issued)previousTopic=key;
  }
  for(const key of ['summary',...Object.keys(sections)]){const b=act(t(key),()=>select(key));b.dataset.topic=key;choices.append(b);}
  form.onsubmit=e=>{e.preventDefault();const question=input.value.trim().slice(0,200);if(!question)return;input.value='';select(followUp(question,previousTopic),question);};
  body.replaceChildren(head,choices,result,form);
  if(language()==='ar'&&root.WFMarkHelp?.open){
   const voice=act(t('voice'),()=>{if(allowed()!==scope){close();return;}close();root.WFMarkHelp.open({topic:'onboarding'});});body.append(voice);
  }
  d.addEventListener('close',()=>{if(panel===view){view.stopMic?.();stopGreeting();panel=null;seq++;}body.replaceChildren();},{once:true});select('summary');return true;
 }
 return {button,open,allowed,check,close,matches:value=>['مارك ربوت','مارك روبوت','mark robot',t('title')].some(name=>name.toLocaleLowerCase(language()).includes(value.trim().toLocaleLowerCase(language())))};
}
root.WFCompanyReportContact={create};
if(typeof module==='object'&&module.exports)module.exports={topic,answer,followUp};
})(typeof window==='object'?window:globalThis);
