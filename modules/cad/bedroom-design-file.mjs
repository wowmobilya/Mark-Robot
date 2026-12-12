import {buildConfiguredWardrobe} from './bedroom-corner.mjs?v=595';

const maxBytes=16*1024;
const format='mark-wardrobe-design';
const captions={
  unreadable:['Could not read this file. Check that it is on this device, then choose it again.','تعذّرت قراءة الملف. تأكّد أنه على الجهاز واختره مرة ثانية.','Dosya okunamadı. Bu cihazda kayıtlı olduğundan emin olup tekrar seçin.','Fichier illisible. Vérifiez sa présence sur cet appareil puis sélectionnez-le à nouveau.','Не удалось прочитать файл. Проверьте, что он на устройстве, и выберите его снова.'],
  save:['Download design','تنزيل تصميم الخزانة','Tasarımı indir','Télécharger le projet','Скачать проект'],
  open:['Open design file','فتح ملف تصميم خزانة','Tasarım dosyasını aç','Ouvrir un projet','Открыть файл проекта'],
  invalid:['Choose a valid Mark wardrobe design file.','اختر ملف تصميم خزانة صالحًا من مارك.','Geçerli bir Mark gardırop tasarımı seçin.','Choisissez un fichier de dressing Mark valide.','Выберите корректный файл проекта шкафа Mark.'],
  size:['This file exceeds the 16 KB design limit.','حجم الملف يتجاوز حد التصميم البالغ 16 كيلوبايت.','Dosya 16 KB tasarım sınırını aşıyor.','Le fichier dépasse la limite de 16 Ko.','Размер файла превышает 16 КБ.'],
  savedError:['Check the wardrobe settings before downloading.','راجع إعدادات الخزانة قبل تنزيلها.','İndirmeden önce gardırop ayarlarını kontrol edin.','Vérifiez les réglages du dressing avant le téléchargement.','Перед скачиванием проверьте параметры шкафа.'],
  downloaded:['Design download started.','بدأ تنزيل تصميم الخزانة.','Gardırop tasarımı indiriliyor.','Téléchargement du projet lancé.','Скачивание проекта началось.'],
  restored:['Design opened.','تم فتح تصميم الخزانة.','Tasarım açıldı.','Projet ouvert.','Проект открыт.']
};
export function cleanRoomColors(value){
  if(!value||typeof value!=='object')return null;
  const valid=key=>typeof value[key]==='string'&&/^#[0-9a-f]{6}$/i.test(value[key]);
  if(!valid('wall')||!valid('floor')||(value.ceiling!==undefined&&!valid('ceiling')))return null;
  return {wall:value.wall.toLowerCase(),floor:value.floor.toLowerCase(),
    ...(valid('ceiling')?{ceiling:value.ceiling.toLowerCase()}:{})};
}
function cleanAdaptiveRoom(room){
  if(!room||!['day','night'].includes(room.period))throw Error('invalid');
  const colors=cleanRoomColors(room.colors);
  if(room.colors!==null&&!colors)throw Error('invalid');
  return {period:room.period,colors};
}
function cleanFittingModes(modes,keys){
  if(modes===undefined)return {};
  if(!modes||typeof modes!=='object'||Array.isArray(modes))throw Error('invalid');
  const selected={};
  for(const key of keys){
    if(!Object.hasOwn(modes,key))continue;
    if(!['auto','manual'].includes(modes[key]))throw Error('invalid');
    selected[key]=modes[key];
  }
  return Object.keys(selected).length?{fittingModes:selected}:{};
}
function cleanSpec(spec){
  buildConfiguredWardrobe(spec);
  const {width,height,depth,back,interiorFinish,exteriorFinish}=spec;
  let backPanel;
  if(back&&spec.backPanel){
    const {type,recessMm,overlapMm,grooveWidthMm,grooveDepthMm,rearLandMm,splitMode,segmentCount}=spec.backPanel;
    backPanel=type==='melamine-groove-4.5'?{type,grooveWidthMm,grooveDepthMm,rearLandMm}:{type,recessMm,overlapMm,
      ...(splitMode?{splitMode}:{}),...(splitMode==='manual'?{segmentCount}:{})};
  }
  return {width,height,depth,back,interiorFinish,exteriorFinish,
    ...(spec.backFinish!==undefined?{backFinish:spec.backFinish}:{}),
    ...(spec.backThicknessMm!==undefined?{backThicknessMm:spec.backThicknessMm}:{}),
    ...(backPanel?{backPanel}:{}),
    ...cleanFittingModes(spec.fittingModes,['joinery']),
    ...(spec.boardStock!==undefined?{boardStock:spec.boardStock}:{}),
    ...(spec.adaptiveRoom!==undefined?{adaptiveRoom:cleanAdaptiveRoom(spec.adaptiveRoom)}:{}),
    ...(spec.baseStyle!==undefined?{baseStyle:spec.baseStyle}:{}),
    ...(spec.atticRoof?{atticRoof:{lowSide:spec.atticRoof.lowSide,lowHeight:spec.atticRoof.lowHeight}}:{}),
    ...(spec.endAngle?{endAngle:spec.endAngle}:{}),
    ...(spec.led!==undefined?{led:spec.led}:{}),
    ...(spec.joinery!==undefined?{joinery:spec.joinery}:{}),
    ...(spec.shelfConstruction?{shelfConstruction:spec.shelfConstruction}:{}),
    ...(spec.joineryShelves===true?{joineryShelves:true}:{}),
    ...(spec.joineryPilotDepth!==undefined?{joineryPilotDepth:spec.joineryPilotDepth}:{}),
    ...(spec.returnWing?{returnWing:{width:spec.returnWing.width,bays:cleanBays(spec.returnWing.bays)}}:{}),
    bays:cleanBays(spec.bays)};
}
function cleanBays(bays){
  return bays.map(({weight=1,shelves,drawers,doors,rail,railAccessory,railSocket,hardware,fittingModes,shelfConstruction,leafMaterials,moduleLayout,led,ledMounts,ledTemperature,ledProfile,hingeSide,doorMotion,frontDetail})=>{
      const bay={weight,shelves,drawers,doors,rail,...cleanFittingModes(fittingModes,['hinge','runner','shelfSupport'])};
      if(shelfConstruction!==undefined)bay.shelfConstruction=shelfConstruction;
      if(railAccessory!==undefined&&rail)bay.railAccessory=railAccessory;
      if(railSocket!==undefined&&rail&&!railAccessory)bay.railSocket=railSocket;
      if(frontDetail!==undefined)bay.frontDetail=frontDetail;
      if(doorMotion!==undefined)bay.doorMotion=doorMotion;
      if(hingeSide!==undefined)bay.hingeSide=hingeSide;
      if(moduleLayout!==undefined)bay.moduleLayout=moduleLayout;
      if(led!==undefined)bay.led=led;
      if(ledMounts!==undefined)bay.ledMounts=[...ledMounts];
      if(ledTemperature!==undefined)bay.ledTemperature=ledTemperature;
      if(ledProfile!==undefined)bay.ledProfile=ledProfile;
      if(leafMaterials)bay.leafMaterials=[...leafMaterials];
      if(hardware){
        const selected={};
        for(const key of ['hinge','runner','runnerPilotDepth','shelfSupport'])if(hardware[key]!==undefined)selected[key]=hardware[key];
        if(Object.keys(selected).length)bay.hardware=selected;
      }
      return bay;
    });
}
function cleanName(value){
  if(value===undefined||value==='')return '';
  if(typeof value!=='string'||value.length>160||/[\u0000-\u001f\u007f]/.test(value))throw Error('invalid');
  return value.trim();
}
export function wardrobeFilename(value){
  const name=cleanName(value).replace(/[<>:"/\\|?*]/g,'_').replace(/[. ]+$/,'').slice(0,100)||'Wardrobe';
  return /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:[.]|$)/i.test(name)?'_'+name:name;
}
export function serializeWardrobeDesign(spec,name){
  return JSON.stringify({format,version:spec.returnWing?2:1,units:'mm',...(cleanName(name)?{name:cleanName(name)}:{}),spec:cleanSpec(spec)},null,2);
}
function readDocument(text){
  if(typeof text!=='string')throw Error('invalid');
  if(text.length>maxBytes||new TextEncoder().encode(text).length>maxBytes)throw Error('size');
  const file=JSON.parse(text);
  if(file?.format!==format||![1,2].includes(file.version)||file.units!=='mm'||(file.version===2)!==!!file.spec?.returnWing)throw Error('invalid');
  return {spec:cleanSpec(file.spec),name:cleanName(file.name)};
}
export function parseWardrobeDesign(text){
  return readDocument(text).spec;
}

// A newly picked file can briefly be unavailable through WebKit's file
// provider. Retry only that read, never permission failures or parsing.
export async function readWardrobeFile(file,current){
  for(let attempt=0;current();attempt++){
    try{return await file.text();}
    catch(error){
      if(attempt>=9||!['NotFoundError','NotReadableError'].includes(error?.name))throw error;
      if(!current())return;
      await new Promise(resolve=>setTimeout(resolve,Math.min(48,12*(attempt+1))));
    }
  }
}

export function mountWardrobeFiles({host,lang,getSpec,getName=()=>'',setName=()=>{},restore,isCurrent}){
  const doc=host.ownerDocument;
  const language=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const label=key=>captions[key][language];
  const save=doc.createElement('button'),open=doc.createElement('button'),input=doc.createElement('input');
  const message=doc.createElement('p');
  let generation=0,disposed=false;
  const current=()=>!disposed&&host.isConnected&&host.contains(input)&&isCurrent();
  for(const [button,key] of [[save,'save'],[open,'open']]){
    button.type='button';button.className='cad-button';button.textContent=label(key);button.dataset.wardrobeFile=key;
  }
  input.type='file';input.accept='.markwardrobe.json,application/json';input.hidden=true;
  message.className='cad-status';message.dataset.wardrobeFileStatus='';message.setAttribute('role','status');message.hidden=true;
  function status(key){
    message.textContent=key?label(key):'';
    message.hidden=!key;
  }
  save.onclick=()=>{
    if(!current())return;
    try{
      const blob=new Blob([serializeWardrobeDesign(getSpec(),getName())],{type:'application/json'});
      const url=URL.createObjectURL(blob),link=doc.createElement('a');
      try{
        link.href=url;link.download=wardrobeFilename(getName())+'.markwardrobe.json';host.append(link);link.click();
      }finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
      status('downloaded');
    }catch{status('savedError');}
  };
  open.onclick=()=>{
    if(!current())return;
    generation++;input.value='';status('');input.click();
  };
  input.onchange=async()=>{
    const id=++generation,file=input.files?.[0];
    if(!current()||!file)return;
    const startingSpec=JSON.stringify(getSpec()),startingName=getName();
    const active=()=>id===generation&&current();
    const unchanged=()=>active()&&JSON.stringify(getSpec())===startingSpec&&getName()===startingName;
    try{
      if(file.size>maxBytes){status('size');return;}
      let text;
      try{text=await readWardrobeFile(file,unchanged);}
      catch{if(unchanged())status('unreadable');return;}
      if(!unchanged()||text===undefined)return;
      const record=readDocument(text);
      restore(record.spec);setName(record.name);
      if(active())status('restored');
    }catch{if(active())status('invalid');}
    finally{if(id===generation)input.value='';}
  };
  host.append(save,open,input,message);
  return {dispose(){
    disposed=true;generation++;input.onchange=save.onclick=open.onclick=null;
    for(const el of [save,open,input,message])el.remove();
  }};
}
