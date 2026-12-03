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
export function openAdvisor({host,lang,dimensions,shape,active}){
 const t=words[lang]||words.en,make=(tag,txt)=>Object.assign(document.createElement(tag),{textContent:txt||''});
 const dialog=make('dialog'),heading=make('h3',t[0]),topic=make('select'),label=make('label',t[2]+' '),status=make('p'),results=make('ul'),search=make('button',t[5]),close=make('button',t[10]);
 dialog.className='cad-dialog';dialog.setAttribute('aria-label',t[0]);status.setAttribute('role','status');
 for(const [id,text] of [['nesting',t[3]],['furniture-cad',t[4]]])topic.append(Object.assign(make('option',text),{value:id}));
 topic.value=shape==='outline'?'nesting':'furniture-cad';label.append(topic);
 dialog.append(heading);if(dimensions)dialog.append(make('p',t[1]+' · '+shape+' · '+dimensions.join(' × ')+' '+t[11]));
 dialog.append(label,search,status,results,close);host.append(dialog);
 let abort;
 close.onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{abort?.abort();dialog.remove();},{once:true});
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
}
