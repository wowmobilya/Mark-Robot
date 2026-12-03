const shots={
  catalog: {yaw:35,pitch:24,light:72},
  silhouette: {yaw:10,pitch:12,light:83},
  surface: {yaw:18,pitch:67,light:74},
  joinery: {yaw:55,pitch:34,light:88}
};
const rules=[
  ['joinery',/مفصل|وصلة|تعشيق|منفكس|برغي|join|joint|hardware|assemblage|birleşim|bağlantı|соедин|стык/iu],
  ['surface',/سطح|عروق|قشرة|أعلى|اعلى|grain|veneer|overhead|top view|dessus|veinage|damar|üstten|сверху|текстур/iu],
  ['silhouette',/منحنى|منحني|قوس|انحناء|جانبي|أمامي|profile|curve|silhouette|front|profil|eğri|kavis|профил|изгиб/iu],
  ['catalog',/كتالو|للبيع|كتالوج|catalog|catalogue|katalog|каталог/iu]
];
const codes=Object.keys(shots);
const schema={type:'object',properties:{shot:{type:'string',enum:codes}},required:['shot'],additionalProperties:false};
export async function suggestShot(brief,kind,signal,model=globalThis.LanguageModel){
  const text=brief.trim().slice(0,160);
  if(!['flat','curved','assembly'].includes(kind))throw Error('Invalid model category');
  const fallback=rules.find(([,expression])=>expression.test(text))?.[0]||
    ({flat:'surface',curved:'silhouette',assembly:'catalog'}[kind]);
  let session;
  try{
    signal.throwIfAborted();
    // A missing model stays offline. The render workflow does not install an AI model.
    if(text&&model&&await model.availability()==='available'){
      signal.throwIfAborted();
      session=await model.create({signal});
      const prompt='Choose one product photography shot. catalog: balanced three-quarter; silhouette: show curved side profile; surface: elevated grain view; joinery: show connections. Furniture category: '+kind+'. Photographer request: '+JSON.stringify(text);
      const value=JSON.parse(await session.prompt(prompt,{responseConstraint:schema,signal}));
      if(value&&Object.keys(value).length===1&&typeof value.shot==='string'&&Object.hasOwn(shots,value.shot)){
        signal.throwIfAborted();
        return {code:value.shot,...shots[value.shot],engine:'device'};
      }
    }
  }catch(error){if(signal.aborted)throw error;}
  finally{try{session?.destroy();}catch{/* The browser may already have disposed an aborted session. */}}
  signal.throwIfAborted();
  return {code:fallback,...shots[fallback],engine:'preset'};
}

const labels={
  en:['Render direction','Describe the shot','Suggest settings','Apply to preview','Close','On-device AI','Local preset','Camera','Light','Catalog three-quarter','Side profile','Surface detail','Assembly detail'],
  ar:['مساعد تصوير الموديل','صف اللقطة المطلوبة','اقترح إعدادات','تطبيق على المعاينة','إغلاق','ذكاء الجهاز','اقتراح محلي','الكاميرا','الإضاءة','لقطة كتالوج مائلة','لقطة جانبية','تفاصيل السطح','تفاصيل التجميع'],
  tr:['Çekim danışmanı','Çekimi tarif edin','Ayar öner','Önizlemeye uygula','Kapat','Cihaz yapay zekâsı','Yerel ön ayar','Kamera','Işık','Katalog açısı','Yan profil','Yüzey detayı','Birleşim detayı'],
  fr:['Direction photo','Décrivez la prise de vue','Suggérer des réglages','Appliquer à l’aperçu','Fermer','IA sur appareil','Préréglage local','Caméra','Lumière','Trois quarts catalogue','Profil','Détail de surface','Détail d’assemblage'],
  ru:['Помощник съёмки','Опишите нужный кадр','Подобрать настройки','Применить к просмотру','Закрыть','ИИ на устройстве','Локальный пресет','Камера','Свет','Ракурс для каталога','Профиль','Поверхность','Соединения']
};
export function openDirector({host,lang,kind,active,apply}){
  const t=labels[lang]||labels.en;
  const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||''});
  const dialog=el('dialog'),heading=el('h3',t[0]),field=el('label',t[1]),brief=el('textarea');
  const actions=el('div'),suggest=el('button',t[2]),use=el('button',t[3]),close=el('button',t[4]),out=el('p');
  dialog.className='cad-photo-dialog cad-dimension-dialog';dialog.setAttribute('aria-label',t[0]);
  dialog.dataset.renderDirector='';field.className='cad-field';brief.maxLength=160;brief.rows=2;brief.dir='auto';
  field.append(brief);actions.className='cad-photo-actions';out.setAttribute('role','status');
  for(const b of [suggest,use,close]){b.type='button';b.className='cad-button';}
  actions.append(suggest,use,close);use.disabled=true;
  let candidate,controller;
  function clear(){controller?.abort();controller=null;candidate=null;out.textContent='';use.disabled=true;suggest.disabled=false;}
  brief.oninput=clear;
  close.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{clear();dialog.remove();},{once:true});
  suggest.onclick=async()=>{
    if(!active()){dialog.close();return;}
    clear();const run=new AbortController();controller=run;suggest.disabled=true;out.textContent='…';
    const timer=setTimeout(()=>run.abort(),7500);
    try{
      let result;
      try{
        result=await Promise.race([
          suggestShot(brief.value,kind,run.signal),
          new Promise((_,reject)=>run.signal.addEventListener('abort',()=>reject(run.signal.reason),{once:true}))
        ]);
      }
      catch(error){
        if(run!==controller||!dialog.open)return;
        if(!run.signal.aborted)throw error;
        result=await suggestShot(brief.value,kind,new AbortController().signal,null);
      }
      if(run!==controller||!dialog.open||!active())return;
      candidate=result;use.disabled=false;
      out.textContent=t[result.engine==='device'?5:6]+' · '+t[9+codes.indexOf(result.code)]+' · '+t[7]+' '+result.yaw+'° / '+result.pitch+'° · '+t[8]+' '+result.light+'%';
    }finally{clearTimeout(timer);if(run===controller)suggest.disabled=false;}
  };
  use.onclick=()=>{if(candidate&&active())apply(candidate);dialog.close();};
  dialog.append(heading,field,out,actions);host.append(dialog);dialog.showModal();brief.focus();
}
