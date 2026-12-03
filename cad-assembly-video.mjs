import {recordTurntable,videoType,extension,downloadVideo} from './cad-turntable.mjs?v=405';

const copy={
  ar:['فيديو التجميع','الخطوة','أعلى','أسفل','تصدير الفيديو','إغلاق','هذا الجهاز لا يدعم تسجيل الفيديو.','تعذّر إنشاء الفيديو.','إلغاء التسجيل'],
  en:['Assembly video','Step','Up','Down','Export video','Close','Video recording is unavailable on this device.','Video export failed.','Cancel recording'],
  tr:['Montaj videosu','Adım','Yukarı','Aşağı','Videoyu dışa aktar','Kapat','Bu cihaz video kaydını desteklemiyor.','Video oluşturulamadı.','Kaydı iptal et'],
  fr:['Vidéo de montage','Étape','Monter','Descendre','Exporter la vidéo','Fermer','Enregistrement vidéo indisponible sur cet appareil.','Échec de l’export vidéo.','Annuler l’enregistrement'],
  ru:['Видео сборки','Шаг','Выше','Ниже','Экспорт видео','Закрыть','На этом устройстве запись видео недоступна.','Ошибка экспорта видео.','Отменить запись']
};
export function assemblyTitle(lang){return (copy[lang]||copy.en)[0];}
export function assemblySteps(parts){
  const byName=new Map();
  parts.forEach((p,i)=>{
    const label=String(p.name||p.label||p.id||i+1);
    if(!byName.has(label))byName.set(label,{label,indices:[]});
    byName.get(label).indices.push(i);
  });
  return [...byName.values()];
}
export function openAssemblyVideo({parts,makePainter,title,lang='en',guard=()=>true,dispose=()=>{},save}){
  const words=copy[lang]||copy.en,steps=assemblySteps(parts);
  if(!steps.length||!guard()){dispose();return;}
  const elem=(tag,text)=>Object.assign(document.createElement(tag),text==null?{}:{textContent:text});
  const dialog=elem('dialog'),heading=elem('h3',words[0]),canvas=elem('canvas'),select=elem('select'),label=elem('input'),status=elem('p');
  dialog.className='mark-assembly-video';dialog.dir=lang==='ar'?'rtl':'ltr';dialog.style.cssText='width:min(92vw,640px);max-height:90dvh;overflow:auto;padding:1rem;box-sizing:border-box';
  const button=(text,click)=>{const b=elem('button',text);b.type='button';b.onclick=click;return b;};
  canvas.width=640;canvas.height=360;canvas.style.cssText='width:100%;display:block;aspect-ratio:16/9;background:#f3f1eb';
  select.setAttribute('aria-label',words[1]);label.setAttribute('aria-label',words[1]);label.maxLength=120;status.setAttribute('role','status');
  const bar=elem('div');bar.style.cssText='display:flex;align-items:center;gap:.5rem;flex-wrap:wrap';select.style.maxWidth=label.style.maxWidth='100%';
  let index=0,run,release,eventTimer,preview,mime=videoType();
  const stage=(i)=>new Set(steps.slice(0,i+1).flatMap(s=>s.indices));
  function frame(target,draw,i){
    draw(stage(i));
    const ctx=target.getContext('2d'),w=target.width,h=target.height;
    ctx.fillStyle='#172124';ctx.fillRect(0,h*.84,w,h*.16);ctx.fillStyle='white';ctx.font='bold '+Math.round(h*.052)+'px sans-serif';
    ctx.direction=lang==='ar'?'rtl':'ltr';ctx.textAlign='start';ctx.fillText((i+1)+' / '+steps.length+'   '+steps[i].label,lang==='ar'?w*.96:w*.04,h*.942,w*.92);
  }
  function clearDownload(){if(release){release();release=null;}if(!run&&mime)status.textContent='';}
  function refresh(){
    select.replaceChildren(...steps.map((s,i)=>new Option((i+1)+'. '+s.label,i)));select.value=index;label.value=steps[index].label;
    up.disabled=index===0;down.disabled=index===steps.length-1;frame(canvas,preview,index);
  }
  function shift(delta){const next=index+delta;if(next<0||next>=steps.length)return;[steps[index],steps[next]]=[steps[next],steps[index]];index=next;clearDownload();refresh();}
  const up=button(words[2],()=>shift(-1)),down=button(words[3],()=>shift(1)),close=button(words[5],()=>dialog.close());
  const start=button(words[4],async()=>{
    if(run){run.abort();return;} if(!guard())return dialog.close();
    release?.();release=null;const controller=new AbortController();run=controller;
    bar.inert=true;start.textContent=words[8];const ms=steps.length*1200;
    const recording={turntableFrames(destination){
      const draw=makePainter(destination);let previous=-1;
      return fraction=>{const i=Math.min(steps.length-1,Math.floor(fraction*steps.length));if(i!==previous){frame(destination,draw,i);previous=i;}
        else{const ctx=destination.getContext('2d');ctx.fillStyle='#172124';ctx.fillRect(0,destination.height-1,1,1);}
      };
    }};
    try{
      let blob;const report=p=>{if(!guard()||!dialog.open)controller.abort();else status.textContent=p+'%';};
      try{blob=await recordTurntable(recording,mime,controller.signal,report,ms);}
      catch(err){const alternate=videoType(extension(mime));if(!alternate||controller.signal.aborted||err.name==='AbortError')throw err;
        mime=alternate;blob=await recordTurntable(recording,mime,controller.signal,report,ms);}
      if(guard()&&dialog.open){
        if(save){await save(blob,(title||'Mark Designer').replace(/[\\/:*?"<>|]/g,'_')+'-assembly.'+extension(blob.type));if(dialog.open)status.textContent='100%';}
        else release=downloadVideo(blob,title,status,'assembly');
      }
    }catch(e){if(dialog.open)status.textContent=e.name==='AbortError'?'':words[7];}
    finally{run=null;bar.inert=false;start.textContent=words[4]+' · '+extension(mime).toUpperCase();}
  });
  select.onchange=()=>{index=Number(select.value);refresh();};label.oninput=()=>{const value=label.value.trim();if(value){clearDownload();steps[index].label=value;select.options[index].text=(index+1)+'. '+value;frame(canvas,preview,index);}};
  const splitLabel={ar:'فصل القطع المتكررة',en:'Separate repeated parts',tr:'Tekrarlanan parçaları ayır',fr:'Séparer les pièces répétées',ru:'Разделить повторяющиеся детали'};
  const split=button(splitLabel[lang]||splitLabel.en,()=>{
    const expanded=steps.flatMap(s=>s.indices.length===1?[s]:s.indices.map((id,n)=>({label:s.label+' ('+(n+1)+')',indices:[id]})));
    steps.splice(0,steps.length,...expanded);index=0;split.hidden=true;clearDownload();refresh();
  });split.hidden=!steps.some(s=>s.indices.length>1);
  bar.append(select,label,up,down,split);dialog.append(heading,canvas,bar,start,close,status);document.body.append(dialog);
  dialog.addEventListener('close',()=>{run?.abort();release?.();clearInterval(eventTimer);dispose();dialog.remove();},{once:true});
  try{preview=makePainter(canvas);refresh();dialog.showModal();}catch(error){dispose();dialog.remove();throw error;}
  start.disabled=!mime;if(mime)start.textContent+=' · '+extension(mime).toUpperCase();else status.textContent=words[6];
  eventTimer=setInterval(()=>{if(!guard())dialog.close();},250);
  return dialog;
}
