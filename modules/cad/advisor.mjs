const words={
 ar:['مساعدة التصميم','القطعة المحددة','موضوع البحث','توزيع القطع على الألواح','تصميم الأثاث','إرسال الموضوع فقط والبحث في المراجع','جارٍ البحث…','تعذّر الاتصال بالمراجع.','المراجع المتاحة','لم يُرجع البحث مراجع.','إغلاق','مم'],
 en:['Design help','Selected part','Research topic','Panel nesting','Furniture CAD','Send topic only and search references','Searching…','Could not reach the reference service.','Available references','No references returned.','Close','mm'],
 tr:['Tasarım yardımı','Seçili parça','Araştırma konusu','Levha yerleşimi','Mobilya CAD','Yalnızca konuyu gönder ve kaynakları ara','Aranıyor…','Kaynak hizmetine ulaşılamadı.','Mevcut kaynaklar','Kaynak bulunamadı.','Kapat','mm'],
 fr:['Aide à la conception','Pièce sélectionnée','Sujet de recherche','Imbrication des panneaux','CAO de mobilier','Envoyer uniquement le sujet et chercher des références','Recherche…','Service de références inaccessible.','Références disponibles','Aucune référence trouvée.','Fermer','mm'],
 ru:['Помощь в проектировании','Выбранная деталь','Тема поиска','Раскрой листов','Проектирование мебели','Отправить только тему и найти источники','Поиск…','Сервис источников недоступен.','Доступные источники','Источники не найдены.','Закрыть','мм']
};
export function requestTopic(topic,key,signal,send=fetch){
 if(!['nesting','furniture-cad'].includes(topic)||!key)throw Error('Invalid topic or unavailable service');
 return send('https://sldthbnigivpsqixccah.supabase.co/functions/v1/mark-designer-advisor?topic='+topic,{
  headers:{apikey:key,Authorization:'Bearer '+key},referrerPolicy:'no-referrer',credentials:'omit',signal
 }).then(async response=>{
  if(!response.ok)throw Error('Source unavailable');
  const result=await response.json();
  if(result.topic!==topic||!['ok','no_matches'].includes(result.research?.status)||!Array.isArray(result.research.items))throw Error('Source unavailable');
  return result.research.items.filter(item=>{try{return typeof item.title==='string'&&new URL(item.url).origin==='https://doi.org';}catch{return false;}}).slice(0,3);
 });
}
const guideCopy={
 ar:['مساعد مراحل التصميم','ابدأ برسم قطعة أو اختر قالب أثاث.','أكمل سماكة القطع وخاماتها قبل تجهيز قائمة القص.','راجع وضع القطع وأبعادها في المعاينة الثلاثية.','راجع توزيع القطع على الألواح قبل التصدير.','فتح أمر التصميم','فتح خصائص القطعة','عرض المجسّم','فتح توزيع الألواح','قطع الرسم','دون سماكة محددة','دون خامة','اسأل ذكاء الشركة عن الرسم','يُرسل سؤالك وملخص الأبعاد والأعداد الظاهر إلى ذكاء الشركة.','إرسال السؤال','جارٍ تحليل الرسم…','تعذّر الحصول على إجابة من ذكاء الشركة.','ذكاء الشركة غير متاح في هذه الجلسة.'],
 en:['Design stage assistant','Start with a part or a furniture template.','Fill in part thicknesses and materials before preparing a cut list.','Review part positions and dimensions in 3D.','Review the panel layout before export.','Open design command','Open part properties','View in 3D','Open sheet layout','Parts','No explicit thickness','No material','Ask company AI about the drawing','Your question and the displayed dimension and count summary go to company AI.','Send question','Analyzing the drawing…','Company AI could not return an answer.','Company AI is unavailable in this session.'],
 tr:['Tasarım aşaması asistanı','Bir parça veya mobilya şablonuyla başlayın.','Kesim listesi için kalınlıkları ve malzemeleri tamamlayın.','Parça konumlarını ve ölçülerini 3B görünümde inceleyin.','Dışa aktarmadan önce levha yerleşimini inceleyin.','Tasarım komutunu aç','Parça özelliklerini aç','3B görüntüle','Levha yerleşimini aç','Parçalar','Kalınlığı belirtilmemiş','Malzemesiz','Çizimi şirket yapay zekâsına sor','Sorunuz ve görünen ölçü ve sayı özeti şirket yapay zekâsına gönderilir.','Soruyu gönder','Çizim inceleniyor…','Şirket yapay zekâsı yanıt veremedi.','Şirket yapay zekâsı bu oturumda kullanılamıyor.'],
 fr:['Assistant de conception','Commencez par une pièce ou un modèle de meuble.','Renseignez les épaisseurs et matériaux avant la fiche de débit.','Vérifiez les positions et les dimensions en 3D.','Vérifiez le calepinage avant l’export.','Ouvrir la commande de conception','Ouvrir les propriétés','Voir en 3D','Ouvrir le calepinage','Pièces','Sans épaisseur explicite','Sans matériau','Interroger l’IA de l’entreprise','Votre question et le résumé affiché des dimensions et quantités sont transmis à l’IA de l’entreprise.','Envoyer la question','Analyse du dessin…','L’IA de l’entreprise n’a pas pu répondre.','L’IA de l’entreprise est indisponible dans cette session.'],
 ru:['Помощник по этапам проектирования','Начните с детали или шаблона мебели.','Укажите толщину и материалы деталей перед подготовкой карты раскроя.','Проверьте положения и размеры деталей в 3D.','Перед экспортом проверьте карту раскроя.','Открыть команду проектирования','Открыть свойства детали','Посмотреть в 3D','Открыть карту раскроя','Детали','Без указанной толщины','Без материала','Спросить ИИ компании о чертеже','В ИИ компании будут отправлены ваш вопрос, указанные размеры и количество деталей.','Отправить вопрос','Анализ чертежа…','ИИ компании не смог ответить.','ИИ компании недоступен в этом сеансе.']
};

export function stageSummary(parts,view,dimensions=null){
 const missingThickness=parts.filter(part=>!(part.thickness>0)).length;
 const missingMaterial=parts.filter(part=>!part.material?.trim()).length;
 let stage='draw';
 if(parts.length){
   if(missingThickness||missingMaterial)stage='edit';
   else stage=view===2?'view':'output';
 }
 return {stage,partCount:parts.length,missingThickness,missingMaterial,selectedDimensionsMm:dimensions,view};
}

export function openAdvisor({host,lang,dimensions,shape,active,context,openStage,askCompany,canAskCompany}){
 const t=words[lang]||words.en,make=(tag,txt)=>Object.assign(document.createElement(tag),{textContent:txt||''});
 const g=guideCopy[lang]||guideCopy.en;
 const dialog=make('dialog'),heading=make('h3',t[0]),topic=make('select'),label=make('label',t[2]+' '),status=make('p'),results=make('ul'),search=make('button',t[5]),close=make('button',t[10]);
 dialog.className='cad-photo-dialog';dialog.setAttribute('aria-label',g[0]);heading.textContent=g[0];status.setAttribute('role','status');
 for(const [id,text] of [['nesting',t[3]],['furniture-cad',t[4]]])topic.append(Object.assign(make('option',text),{value:id}));
 topic.value=shape==='outline'?'nesting':'furniture-cad';label.append(topic);
 dialog.append(heading);
 const index=['draw','edit','view','output'].indexOf(context.stage);
 dialog.append(make('p',g[1+index]),make('p',[g[9]+' '+context.partCount,g[10]+' '+context.missingThickness,g[11]+' '+context.missingMaterial].join(' · ')));
 if(dimensions)dialog.append(make('p',t[1]+' · '+dimensions.join(' × ')+' '+t[11]));
 const next=make('button',g[5+index]);
 next.className='cad-button';next.type='button';next.dataset.cadAction='advisor-next';
 next.onclick=()=>{dialog.close();if(active())openStage(context.stage);};dialog.append(next);
 const form=make('form'),question=make('textarea'),questionLabel=make('label'),submit=make('button',g[14]),answer=make('p');
 question.maxLength=240;question.rows=2;question.required=true;
 questionLabel.className='cad-field';questionLabel.append(make('span',g[12]),question);
 submit.className='cad-button';submit.type='submit';submit.disabled=true;
 let available=!!askCompany&&!canAskCompany,previousQuestion='',requestId='';
 question.disabled=!available;question.addEventListener('input',()=>{submit.disabled=!available||!question.value.trim();});
 answer.setAttribute('role','status');answer.dir='auto';
 const availability=make('p',available?g[13]:canAskCompany?'…':g[17]);
 form.append(questionLabel,availability,submit,answer);dialog.append(form);
 const references=make('details');references.append(make('summary',t[2]),label,search,status,results);
 dialog.append(references,close);host.append(dialog);
 for(const button of [close,search]){button.type='button';button.className='cad-button';}
 let abort,analysis;
 form.onsubmit=async event=>{
   event.preventDefault();const value=question.value.trim();
   if(!available||!value||!active()||analysis)return;
   if(previousQuestion!==value){requestId=crypto.randomUUID();previousQuestion=value;}
   analysis=new AbortController();const timer=setTimeout(()=>analysis?.abort(),30000);
   submit.disabled=question.disabled=true;answer.textContent=g[15];
   try{
     const reply=await askCompany({requestId,question:value,lang,context,signal:analysis.signal});
     if(dialog.open&&active())answer.textContent=typeof reply==='string'&&reply.trim()?reply:g[16];
   }catch{if(dialog.open&&active())answer.textContent=g[16];}
   finally{clearTimeout(timer);analysis=null;question.disabled=false;submit.disabled=!question.value.trim();}
 };
 close.onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{abort?.abort();analysis?.abort();dialog.remove();},{once:true});
 search.onclick=async()=>{
  if(!active())return dialog.close();
  const selected=topic.value;results.replaceChildren();search.disabled=true;topic.disabled=true;status.textContent=t[6];abort=new AbortController();
  const timeout=setTimeout(()=>abort.abort(),15000);
  try{
   await import('../../mark-designer/web/advisor-public.js');
   const papers=await requestTopic(selected,globalThis.MarkAdvisorPublicKey,abort.signal);
   if(!dialog.open||!active())return;
   status.textContent=papers.length?t[8]:t[9];
   for(const paper of papers){const link=Object.assign(make('a',paper.title),{href:paper.url,target:'_blank',rel:'noopener noreferrer'}),li=make('li');li.append(link);results.append(li);}
  }catch{if(dialog.open&&active())status.textContent=t[7];}
  finally{clearTimeout(timeout);search.disabled=false;topic.disabled=false;}
 };
 dialog.showModal();
 if(canAskCompany&&askCompany)Promise.resolve().then(()=>canAskCompany()).catch(()=>false).then(allowed=>{
   if(!dialog.open||!active())return;
   available=allowed===true;question.disabled=!available;availability.textContent=available?g[13]:g[17];
 });
 return dialog;
}
