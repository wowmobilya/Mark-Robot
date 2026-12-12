import {sofaProductionGuide} from './cad-sofa-production-guide.mjs?v=524';
import {recordTurntable,videoType,extension,downloadVideo} from './cad-turntable.mjs?v=596';

const copy={
  ar:['فيديو التجميع','الخطوة','أعلى','أسفل','تصدير الفيديو','إغلاق','هذا الجهاز لا يدعم تسجيل الفيديو.','تعذّر إنشاء الفيديو.','إلغاء التسجيل'],
  en:['Assembly video','Step','Up','Down','Export video','Close','Video recording is unavailable on this device.','Video export failed.','Cancel recording'],
  tr:['Montaj videosu','Adım','Yukarı','Aşağı','Videoyu dışa aktar','Kapat','Bu cihaz video kaydını desteklemiyor.','Video oluşturulamadı.','Kaydı iptal et'],
  fr:['Vidéo de montage','Étape','Monter','Descendre','Exporter la vidéo','Fermer','Enregistrement vidéo indisponible sur cet appareil.','Échec de l’export vidéo.','Annuler l’enregistrement'],
  ru:['Видео сборки','Шаг','Выше','Ниже','Экспорт видео','Закрыть','На этом устройстве запись видео недоступна.','Ошибка экспорта видео.','Отменить запись']
};
const languages={ar:'العربية',en:'English',tr:'Türkçe',fr:'Français',ru:'Русский'};
const audioCopy={
  ar:['لغة الفيديو','التعليق الصوتي المحلي (اختياري)','نص على الشاشة فقط','سيُدمج التعليق الصوتي','لغة الخطوات واسم الملف الصوتي'],
  en:['Video language','Local narration file (optional)','On-screen captions only','Narration will be included','Step language and voice file'],
  tr:['Video dili','Yerel seslendirme dosyası (isteğe bağlı)','Yalnızca ekranda altyazı','Seslendirme eklenecek','Adım dili ve ses dosyası'],
  fr:['Langue de la vidéo','Fichier de narration local (facultatif)','Sous-titres à l’écran uniquement','Narration incluse','Langue des étapes et piste vocale'],
  ru:['Язык видео','Локальный файл озвучки (по желанию)','Только экранные подписи','Озвучивание будет включено','Язык шагов и звуковой файл']
};
const narrationCopy={
  ar:['التعليق الصوتي','صوت مارك المحلي المحفوظ','ملف صوتي من الجهاز','يتطلب حزمة صوت مارك على هذا الجهاز.','تعذّر تحميل التعليق المحدد. اختر النص فقط أو غيّر مصدر الصوت ثم أعد التصدير.'],
  en:['Narration','Saved local Mark voice','Audio file from this device','Requires the Mark voice pack on this device.','The selected narration could not load. Choose captions only or change the audio source, then export again.'],
  tr:['Seslendirme','Kayıtlı yerel Mark sesi','Cihazdan ses dosyası','Bu cihazda Mark ses paketinin kurulu olması gerekir.','Seçilen ses yüklenemedi. Yalnızca altyazıyı veya başka bir ses kaynağını seçip yeniden aktarın.'],
  fr:['Narration','Voix locale de Mark enregistrée','Fichier audio de cet appareil','Le pack vocal de Mark doit être installé sur cet appareil.','La narration sélectionnée est indisponible. Choisissez les sous-titres seuls ou une autre source, puis réessayez.'],
  ru:['Озвучивание','Сохранённый локальный голос Марка','Аудиофайл с устройства','На устройстве требуется голосовой пакет Марка.','Не удалось загрузить выбранный голос. Выберите только субтитры или другой источник и повторите экспорт.']
};
const resultCopy={ar:['مشاركة الفيديو…','حفظ الفيديو','معاينة الفيديو المصدّر'],en:['Share video…','Save video','Exported video preview'],
  tr:['Videoyu paylaş…','Videoyu kaydet','Dışa aktarılan video'],fr:['Partager la vidéo…','Enregistrer la vidéo','Aperçu de la vidéo exportée'],
  ru:['Поделиться видео…','Сохранить видео','Просмотр готового видео']};
export function assemblyTitle(lang){return (copy[lang]||copy.en)[0];}
export function assemblySteps(parts){
  const byName=new Map();
  parts.forEach((p,i)=>{
    let label=String(p.name||p.label||p.id||i+1);
    const prefix=p.furnitureUnit?.name+' · ';
    if(/^unit-\d+-/.test(p.id)&&p.furnitureUnit?.seats&&label.startsWith(prefix))
      label=label.slice(prefix.length).replace(/ \d+$/,'');
    if(!byName.has(label))byName.set(label,{label,indices:[]});
    byName.get(label).indices.push(i);
  });
  return [...byName.values()];
}
const operation={ar:'عملية ورشة',en:'Workshop operation',tr:'Atölye işlemi',fr:'Opération en atelier',ru:'Операция в мастерской'};
function setMovieSteps(parts,lang){
  if(!parts.length||!parts.every(p=>p.furnitureUnit?.seats))return assemblySteps(parts);
  const guide=Object.fromEntries(Object.keys(languages).map(code=>[code,sofaProductionGuide(parts,code)]));
  const all=parts.map((_,i)=>i),byPart=new Map(parts.map((part,i)=>[part,i])),assembled=new Set();
  return guide[lang].map((stage,i)=>{
    const ids=stage.parts.map(part=>byPart.get(part));
    const structural=['frame','support','foam','padding','cover','finish'].includes(stage.id);
    if(structural)for(const id of ids)assembled.add(id);
    const active=structural?[...assembled]:ids;
    return {label:stage.title,stage:stage.id,workshop:!ids.length,indices:active.length?active:all,
      captions:Object.fromEntries(Object.keys(languages).map(l=>[l,guide[l][i].title])),
      notes:Object.fromEntries(Object.keys(languages).map(l=>[l,guide[l][i].description]))};
  });
}
export function openAssemblyVideo({parts,makePainter,title,lang='en',guard=()=>true,dispose=()=>{},save}){
  const words=copy[lang]||copy.en,steps=setMovieSteps(parts,copy[lang]?lang:'en');
  if(!steps.length||!guard()){dispose();return;}
  const elem=(tag,text)=>Object.assign(document.createElement(tag),text==null?{}:{textContent:text});
  const dialog=elem('dialog'),heading=elem('h3',words[0]),canvas=elem('canvas'),select=elem('select'),label=elem('input'),status=elem('p');
  dialog.className='mark-assembly-video';dialog.dir=lang==='ar'?'rtl':'ltr';dialog.style.cssText='width:min(92vw,640px);max-height:90dvh;overflow:auto;padding:1rem;box-sizing:border-box;background:#fff;color:#172b35;color-scheme:light';
  const button=(text,click)=>{const b=elem('button',text);b.type='button';b.onclick=click;return b;};
  canvas.width=640;canvas.height=360;canvas.style.cssText='width:100%;display:block;aspect-ratio:16/9;background:#fff';
  select.setAttribute('aria-label',words[1]);label.setAttribute('aria-label',words[1]);label.maxLength=120;status.setAttribute('role','status');
  const bar=elem('div');bar.style.cssText='display:flex;align-items:center;gap:.5rem;flex-wrap:wrap';select.style.maxWidth=label.style.maxWidth='100%';
  const text=audioCopy[lang]||audioCopy.en,locale=elem('select'),audioInput=elem('input'),voiceNote=elem('p');
  const outputLanguage=elem('label',text[0]+' '),audioLabel=elem('label',text[1]+' ');
  const narrationFiles=new Map();let exportLang=Object.hasOwn(languages,lang)?lang:'en';
  locale.dataset.assemblyLanguage='';select.dataset.assemblyStep='';label.dataset.assemblyCaption='';
  locale.setAttribute('aria-label',text[0]);audioInput.type='file';audioInput.accept='audio/*';audioInput.style.maxWidth='100%';audioInput.dataset.assemblyAudio='';
  Object.entries(languages).forEach(([key,name])=>locale.add(new Option(name,key)));locale.value=exportLang;
  const voiceText=narrationCopy[lang]||narrationCopy.en,voiceMode=elem('select'),voiceLabel=elem('label',voiceText[0]+' ');
  voiceMode.dataset.assemblyVoice='';voiceMode.setAttribute('aria-label',voiceText[0]);
  for(const [value,name] of [['captions',text[2]],['local-mark',voiceText[1]],['file',voiceText[2]]])voiceMode.add(new Option(name,value));
  voiceLabel.append(voiceMode);audioLabel.hidden=true;
  outputLanguage.append(locale);audioLabel.append(audioInput);voiceNote.setAttribute('role','note');voiceNote.textContent=text[2];
  for(const s of steps){
    s.captions??={};
    s.copyKey=Object.entries(globalThis.WFCadCopy?.[lang]||{}).find(([,value])=>value===s.label)?.[0];
  }
  const caption=s=>s.captions[exportLang]||globalThis.WFCadCopy?.[exportLang]?.[s.copyKey]||s.label;
  let index=0,run,release,eventTimer,preview,mime=videoType('',false,true);
  const stage=(i)=>new Set(steps[i].stage?steps[i].indices:steps.slice(0,i+1).flatMap(s=>s.indices));
  function scenePainter(destination){
    const geometry=document.createElement('canvas');geometry.width=destination.width;
    geometry.height=Math.max(1,Math.floor(destination.height*(steps[0].stage ? .77 : .82)));
    const paint=makePainter(geometry),context=destination.getContext('2d');
    return visible=>{paint(visible);context.fillStyle='#fff';context.fillRect(0,0,destination.width,destination.height);context.drawImage(geometry,0,0);};
  }
  function frame(target,draw,i){
    draw(stage(i));
    const ctx=target.getContext('2d'),w=target.width,h=target.height;
    const fmt=new Intl.NumberFormat(exportLang),rtl=exportLang==='ar',x=rtl?w*.96:w*.04,line=steps[i];
    const guide=Boolean(line.notes);
    ctx.fillStyle='#fff';ctx.fillRect(0,h*(guide?.77:.82),w,h*(guide?.23:.18));
    ctx.fillStyle='#cad6d7';ctx.fillRect(w*.04,h*(guide?.77:.82),w*.92,Math.max(1,h*.0016));
    ctx.direction=rtl?'rtl':'ltr';ctx.textAlign='start';
    ctx.fillStyle='#315963';ctx.font='600 '+Math.round(h*.027)+'px sans-serif';
    ctx.fillText(copy[exportLang][1]+' '+fmt.format(i+1)+' / '+fmt.format(steps.length)+(line.workshop?' · '+operation[exportLang]:''),x,h*(guide?.812:.88),w*.92);
    ctx.fillStyle='#172b35';ctx.font='bold '+Math.round(h*.046)+'px sans-serif';ctx.fillText(caption(line),x,h*(guide?.874:.951),w*.92);
    if(guide){
      ctx.font=Math.round(h*.027)+'px sans-serif';let row='',y=h*.919;
      for(const word of line.notes[exportLang].split(/\s+/)){
        const next=row?row+' '+word:word;
        if(row&&ctx.measureText(next).width>w*.92){ctx.fillText(row,x,y,w*.92);y+=h*.036;row=word;}else row=next;
      }
      if(row)ctx.fillText(row,x,y,w*.92);
    }
  }
  const outputText=resultCopy[lang]||resultCopy.en,result=elem('section'),player=elem('video');
  player.controls=true;player.playsInline=true;player.preload='metadata';player.style.width='100%';player.setAttribute('aria-label',outputText[2]);
  let readyFile=null,playbackURL='';
  const share=button(outputText[0],async()=>{
    const file=readyFile;if(!guard()||!file||!dialog.open)return;
    try{
      if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:file.name});return;}
      await saveReady(file);
    }catch(e){if(e.name!=='AbortError'&&dialog.open)status.textContent=words[7];}
  });
  async function saveReady(file){
    if(save){await save(file,file.name);return;}
    const link=elem('a');link.href=playbackURL;link.download=file.name;dialog.append(link);link.click();link.remove();
  }
  result.append(player,share);result.hidden=true;
  function clearDownload(){
    if(release){release();release=null;}
    if(playbackURL){player.pause();player.removeAttribute('src');player.load();URL.revokeObjectURL(playbackURL);playbackURL='';}
    result.hidden=true;readyFile=null;if(!run&&mime)status.textContent='';
  }
  function refresh(){
    select.replaceChildren(...steps.map((s,i)=>new Option((i+1)+'. '+caption(s),i)));select.value=index;label.value=caption(steps[index]);
    up.disabled=index===0;down.disabled=index===steps.length-1;frame(canvas,preview,index);
  }
  function shift(delta){const next=index+delta;if(next<0||next>=steps.length)return;[steps[index],steps[next]]=[steps[next],steps[index]];index=next;clearDownload();refresh();}
  const up=button(words[2],()=>shift(-1)),down=button(words[3],()=>shift(1)),close=button(words[5],()=>dialog.close());
  const start=button(words[4],async()=>{
    if(run){run.abort();return;} if(!guard())return dialog.close();
    clearDownload();const controller=new AbortController();run=controller;
    bar.inert=true;start.textContent=words[8];
    const recording={turntableFrames(destination){
      const draw=scenePainter(destination);let previous=-1;
      return fraction=>{const i=Math.min(steps.length-1,Math.floor(fraction*steps.length));if(i!==previous){frame(destination,draw,i);previous=i;}
        else{const ctx=destination.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,destination.height-1,1,1);}
      };
    }};
    try{
      const report=p=>{if(!guard()||!dialog.open)controller.abort();else status.textContent=p+'%';};
      let prepare=null;
      if(voiceMode.value!=='captions'){
        try{({prepareAssemblyVoice:prepare}=await import('./cad-assembly-voice.mjs?v=524'));}catch{/* Show the unavailable voice status below. */}
      }
      const capture=async(excluded='')=>{
        controller.signal.throwIfAborted();
        const voiceSource=voiceMode.value==='local-mark'?'local-mark':narrationFiles.get(exportLang);
        let voice=null;
        if(voiceSource&&prepare)try{voice=await prepare(exportLang,controller.signal,voiceSource);}catch(error){
          if(controller.signal.aborted)throw error;
          throw Object.assign(Error(voiceText[4]),{name:'NarrationUnavailable'});
        }
        if(!voice&&voiceMode.value!=='captions')throw Object.assign(Error(voiceText[4]),{name:'NarrationUnavailable'});
        try{
          controller.signal.throwIfAborted();
          voiceNote.textContent=voice?text[3]:text[2];
          const type=videoType(excluded,Boolean(voice),true);if(!type)throw Error('videoFailed');
          mime=type;
          return await recordTurntable(recording,type,controller.signal,report,Math.max(steps.length*(steps[0].stage?3200:1200),Math.ceil((voice?.duration||0)*1000)+300),
            {width:1920,height:1080,audio:voice});
        }finally{voice?.dispose();}
      };
      let blob;try{blob=await capture();}
      catch(err){if(err.name==='NarrationUnavailable'||!videoType(extension(mime),false,true)||controller.signal.aborted||err.name==='AbortError')throw err;
        blob=await capture(extension(mime));}
      if(guard()&&dialog.open){
        const base=(title||'Mark CAD').replace(/[\\/:*?"<>|]/g,'_');
        readyFile=new File([blob],base+'-'+exportLang+'-assembly.'+extension(blob.type),{type:blob.type});
        playbackURL=URL.createObjectURL(readyFile);player.src=playbackURL;result.hidden=false;
        share.textContent=navigator.canShare?.({files:[readyFile]})&&navigator.share?outputText[0]:outputText[1];
        if(save){await saveReady(readyFile);if(dialog.open)status.textContent='100%';}
        else release=downloadVideo(readyFile,base+'-'+exportLang,status,'assembly','1920 × 1080');

      }
    }catch(e){if(dialog.open)status.textContent=e.name==='AbortError'?'':e.name==='NarrationUnavailable'?voiceText[4]:words[7];}
    finally{run=null;bar.inert=false;start.textContent=words[4]+' · 1080p';}
  });
  select.onchange=()=>{index=Number(select.value);refresh();};label.oninput=()=>{const value=label.value.trim();if(value){clearDownload();steps[index].captions[exportLang]=value;select.options[index].text=(index+1)+'. '+value;frame(canvas,preview,index);}};
  const splitLabel={ar:'فصل القطع المتكررة',en:'Separate repeated parts',tr:'Tekrarlanan parçaları ayır',fr:'Séparer les pièces répétées',ru:'Разделить повторяющиеся детали'};
  const split=button(splitLabel[lang]||splitLabel.en,()=>{
    const expanded=steps.flatMap(s=>s.indices.length===1?[s]:s.indices.map((id,n)=>({label:s.label+' ('+(n+1)+')',indices:[id],captions:Object.fromEntries(Object.keys(languages).map(code=>[code,(s.captions[code]||globalThis.WFCadCopy?.[code]?.[s.copyKey]||s.label)+' ('+(n+1)+')']))})));
    steps.splice(0,steps.length,...expanded);index=0;split.hidden=true;clearDownload();refresh();
  });split.hidden=Boolean(steps[0].stage)||!steps.some(s=>s.indices.length>1);
  const audioState=()=>{audioLabel.hidden=voiceMode.value!=='file';
    voiceNote.textContent=voiceMode.value==='local-mark'?voiceText[3]:voiceMode.value==='file'?(narrationFiles.get(exportLang)?.name||text[1]):text[2];};
  voiceMode.onchange=()=>{clearDownload();audioState();};
  let picker=null;
  function changeLanguage(value){
    if(!Object.hasOwn(languages,value)||value===exportLang)return;
    exportLang=value;locale.value=value;audioInput.value='';audioState();clearDownload();refresh();
  }
  locale.onchange=()=>{changeLanguage(locale.value);picker?.set(locale.value);};
  audioInput.onchange=()=>{const file=audioInput.files[0];if(file)narrationFiles.set(exportLang,file);else narrationFiles.delete(exportLang);
    voiceNote.textContent=file?.name||text[2];clearDownload();};
  bar.append(select,label,up,down,split,outputLanguage,voiceLabel,audioLabel,voiceNote);dialog.append(heading,canvas,bar,start,close,status,result);document.body.append(dialog);
  import('./cad-export-language.mjs?v=524').then(({mountExportLanguage})=>{
    if(!dialog.open)return;
    const group=elem('div');group.style.width='100%';outputLanguage.after(group);
    picker=mountExportLanguage(group,exportLang,changeLanguage);outputLanguage.hidden=true;
  }).catch(()=>{/* Native language selector also works from an older offline cache. */});
  dialog.addEventListener('close',()=>{run?.abort();clearDownload();clearInterval(eventTimer);dispose();dialog.remove();},{once:true});
  try{preview=scenePainter(canvas);refresh();dialog.showModal();}catch(error){dispose();dialog.remove();throw error;}
  start.disabled=!mime;if(mime)start.textContent+=' · 1080p';else status.textContent=words[6];
  eventTimer=setInterval(()=>{if(!guard())dialog.close();},250);
  return dialog;
}
