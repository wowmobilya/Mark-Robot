import {buildWardrobe, defaultWardrobe, wardrobeLimits, wardrobeFinishes} from './bedroom-wardrobe.mjs?v=532';
import {mountWardrobeFiles} from './bedroom-design-file.mjs?v=532';
import {createSeatingPreview} from '../../cad-seating-preview.mjs?v=524';

const captions = {
  title: ['Wardrobe designer','مصمّم خزائن الملابس','Gardırop tasarımcısı','Créateur de dressing','Конструктор шкафов'],
  dimensions: ['Size','المقاسات','Ölçüler','Dimensions','Размеры'],
  layout: ['Compartments','الخانات','Bölmeler','Compartiments','Секции'],
  finishes: ['Finishes','الخامات','Malzemeler','Finitions','Отделка'],
  width: ['W','عرض','G','L','Ш'],
  height: ['H','ارتفاع','Y','H','В'],
  depth: ['D','عمق','D','P','Г'],
  review: ['Parts list','قائمة القطع','Parça listesi','Liste des pièces','Список деталей'],
  preset: ['Auto-layout by use','توزيع تلقائي حسب الاستخدام','Kullanıma göre otomatik düzen','Agencement automatique par usage','Автопланировка по назначению'],
  mixed: ['Mixed storage','توزيع متنوّع','Karma','Mixte','Смешанная'],
  shelves: ['Shelves','رفوف','Raflar','Étagères','Полки'],
  hanging: ['Hanging space','مساحة تعليق','Askılık','Penderie','Для плечиков'],
  bay: ['Compartment','الخانة','Bölme','Compartiment','Секция'],
  weight: ['Relative width','نسبة عرض الخانة','Genişlik oranı','Largeur relative','Доля ширины'],
  drawers: ['Drawers','أدراج','Çekmeceler','Tiroirs','Ящики'],
  doors: ['Doors','أبواب','Kapaklar','Portes','Двери'],
  rail: ['Hanging rail','علاقة ملابس','Askı borusu','Tringle','Штанга'],
  interiorFinish: ['Interior finish','خامة الداخل','İç malzeme','Finition intérieure','Внутренняя отделка'],
  exteriorFinish: ['Exterior finish','خامة الخارج','Dış malzeme','Finition extérieure','Внешняя отделка'],
  interior: ['Interior','من الداخل','İç görünüm','Intérieur','Внутри'],
  exterior: ['Exterior','من الخارج','Dış görünüm','Extérieur','Снаружи'],
  separate: ['Exploded view','عرض مفكّك','Patlatılmış görünüm','Vue éclatée','Разнесённый вид'],
  apply: ['Open in Mark CAD','افتح في مارك كاد','Mark CAD’de aç','Ouvrir dans Mark CAD','Открыть в Mark CAD'],
  cut: ['CNC sheet layout','توزيع على ألواح CNC','CNC levha yerleşimi','Calepinage CNC','Раскрой ЧПУ'],
  pack: ['Workshop ZIP','حزمة الورشة ZIP','Atölye ZIP paketi','Archive ZIP atelier','ZIP для мастерской'],
  room: ['Try in your room','جرّبها في غرفتك','Odanda dene','Voir dans votre pièce','Посмотреть в комнате'],
  bayWidth: ['Increase the wardrobe width or widen the narrow compartment.','زِد عرض الخزانة أو وسّع الخانة الضيقة.','Dolabı veya dar bölmeyi genişletin.','Élargissez le dressing ou le compartiment étroit.','Увеличьте ширину шкафа или узкой секции.'],
  bayHeight: ['Increase the height or remove fittings from the compartment.','زِد الارتفاع أو خفّف تجهيزات الخانة.','Yüksekliği artırın veya bölmedeki donanımı azaltın.','Augmentez la hauteur ou retirez des éléments du compartiment.','Увеличьте высоту или уберите элементы секции.'],
  size: ['Check the dimensions and compartment settings.','راجع المقاسات وإعدادات الخانات.','Ölçüleri ve bölme ayarlarını kontrol edin.','Vérifiez les dimensions et les compartiments.','Проверьте размеры и параметры секций.']
};
const stages=['dimensions','layout','finishes','review'];
const finishKeys={plywood:'plywoodStock', oak:'caseOak','turkish-walnut':'material_turkish-walnut','american-walnut':'material_american-walnut'};
let sequence=0;

function node(tag, cls, text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
}
function button(label, action){
  const el=node('button','cad-button',label);
  el.type='button';
  el.addEventListener('click',action);
  return el;
}

export function mountBedroomStudio({host,lang,t,core,apply,room,cut,pack}){
  const index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const label=key=>captions[key][index];
  const format=new Intl.NumberFormat(lang,{maximumFractionDigits:3,useGrouping:false});
  const uid='cad-wardrobe-'+(++sequence);
  const spec=defaultWardrobe();
  let alive=true, selected=0, active='dimensions', view='interior', exploded=false, parts=[], preset='';
  const root=node('div','cad-wardrobe-studio');
  root.dataset.wardrobeStudio='';
  const stage=node('section','cad-wardrobe-stage'), toolbar=node('div','cad-wardrobe-toolbar');
  const title=node('h3','',label('title'));
  stage.append(title);
  const canvas=node('canvas','cad-wardrobe-preview');
  canvas.dataset.wardrobePreview='';canvas.tabIndex=0;
  canvas.setAttribute('aria-label',label('title')+' · '+t('orbitHint'));
  const summary=node('output','cad-wardrobe-summary');
  const views=new Map();
  for(const key of ['interior','exterior']){
    const control=button(label(key),()=>{view=key;draw();});
    control.dataset.wardrobeView=key;views.set(key,control);toolbar.append(control);
  }
  const split=button(label('separate'),()=>{exploded=!exploded;draw();});
  toolbar.append(split);
  stage.append(canvas,summary,toolbar);
  const preview=createSeatingPreview({element:canvas,core});
  const navigation=node('div','cad-wardrobe-toolbar');
  for(const [key,glyph,action] of [['zoomOut','−',()=>preview.zoom(1/1.2)],['zoomIn','+',()=>preview.zoom(1.2)],['fit','⤢',()=>preview.fit()]]){
    const control=button(glyph,action);control.title=t(key);control.setAttribute('aria-label',t(key));navigation.append(control);
  }
  stage.append(navigation);
  const controls=node('div','cad-wardrobe-controls'),tabs=node('div','cad-wardrobe-tabs');
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',label('title'));
  const panels=new Map(),tabButtons=new Map(),fields={};
  function selectStage(key,focus=false){
    active=key;
    for(const item of stages){
      const current=item===key,tab=tabButtons.get(item);
      panels.get(item).hidden=!current;
      tab.setAttribute('aria-selected',String(current));tab.tabIndex=current?0:-1;
    }
    if(key==='review')showReview();
    if(focus)tabButtons.get(key).focus();
  }
  controls.append(tabs);
  for(const [i,key] of stages.entries()){
    const tab=button(label(key),()=>selectStage(key));
    const panel=node('section','cad-wardrobe-panel');
    tab.id=uid+'-tab-'+key;tab.dataset.wardrobeTab=key;tab.setAttribute('role','tab');
    panel.id=uid+'-'+key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);
    tab.setAttribute('aria-controls',panel.id);
    tab.addEventListener('keydown',event=>{
      const delta=(lang==='ar'?-1:1)*(event.key==='ArrowLeft'?-1:1);
      const next=event.key==='Home'?0:event.key==='End'?stages.length-1:
        ['ArrowRight','ArrowLeft'].includes(event.key)?(i+delta+stages.length)%stages.length:-1;
      if(next>=0){event.preventDefault();selectStage(stages[next],true);}
    });
    tabs.append(tab);controls.append(panel);panels.set(key,panel);tabButtons.set(key,tab);
  }
  function field(panel,key,caption,type,onChange){
    const wrapper=node('label','cad-field'),input=node(type==='select'?'select':'input');
    if(type!=='select')input.type=type;
    input.dataset.wardrobeField=key;
    wrapper.append(node('span','',caption),input);panels.get(panel).append(wrapper);
    input.addEventListener(type==='number'?'input':'change',()=>{
      const value=type==='number'?input.valueAsNumber:type==='checkbox'?input.checked:input.value;
      onChange(value);
      refresh();
    });
    fields[key]=input;return input;
  }
  function choice(input,value,text){
    const opt=node('option','',text);opt.value=String(value);input.append(opt);
  }
  function numberSelect(key,caption,options,onChange){
    const input=field('layout',key,caption,'select',value=>onChange(Number(value)));
    for(const value of options)choice(input,value,value);
    return input;
  }
  function range(key){
    const [min,max]=wardrobeLimits[key];return Array.from({length:max-min+1},(_,i)=>i+min);
  }
  const presetTray=node('div','cad-wardrobe-presets');
  const presetTitle=node('h4','',label('preset'));panels.get('dimensions').append(presetTitle,presetTray);
  const presetButtons=new Map();
  for(const key of ['mixed','shelves','hanging']){
    const trigger=button(label(key),()=>{
      // Choose wider hanging sections and closer support for folded storage.
      const span=key==='hanging'?800:key==='shelves'?520:650;
      const count=Math.max(1,Math.min(wardrobeLimits.bays[1],Math.round(spec.width/span)));
      const bays=Array.from({length:count},(_,i)=>{
        const wantsRail=key==='hanging'||(key==='mixed'&&i%2===0);
        const rail=wantsRail&&spec.height>=900&&spec.depth>=400;
        const drawers=key==='mixed'&&(!rail||count===1)&&spec.height>=1200?Math.min(2,Math.floor(spec.height/900)):0;
        const freeHeight=spec.height-36-160*drawers-(rail?700:0);
        const shelves=Math.max(0,Math.min(wardrobeLimits.shelves[1],Math.floor(freeHeight/(rail?630:350))));
        return {shelves,drawers,rail,weight:1,doors:spec.width/count>760?2:1};
      });
      spec.bays=bays;selected=Math.min(selected,count-1);fields.bays.value=String(count);
      preset=key;syncBay();refresh();
    });
    trigger.dataset.wardrobePreset=key;presetTray.append(trigger);presetButtons.set(key,trigger);
  }
  for(const [key,caption] of [['width','sofaWidth'],['height','caseHeight'],['depth','sofaDepth']]){
    const input=field('dimensions',key,t(caption),'number',value=>{spec[key]=value;preset='';});
    [input.min,input.max]=wardrobeLimits[key];input.step='any';input.required=true;input.setAttribute('aria-describedby',uid+'-status');input.value=spec[key];
  }
  function setBayCount(count){
    const old=spec.bays.length;
    if(count<old)spec.bays.length=count;
    else while(spec.bays.length<count)spec.bays.push({...defaultWardrobe().bays[0]});
    selected=Math.min(selected,count-1);preset='';syncBay();
  }
  const bayCount=field('dimensions','bays',t('caseBays'),'select',value=>setBayCount(Number(value)));
  range('bays').forEach(n=>choice(bayCount,n,n));bayCount.value=String(spec.bays.length);
  const back=field('dimensions','back',t('back'),'checkbox',value=>{spec.back=value;});back.checked=spec.back;
  field('layout','bay',label('bay'),'select',value=>{selected=Number(value);syncBay();});
  const changeBay=(key,value)=>{spec.bays[selected][key]=value;preset='';};
  numberSelect('weight',label('weight'),[.5,.75,1,1.25,1.5,1.75,2],value=>changeBay('weight',value));
  for(const key of ['shelves','drawers','doors'])numberSelect(key,label(key),range(key),value=>changeBay(key,value));
  field('layout','rail',label('rail'),'checkbox',value=>changeBay('rail',value));
  function syncBay(){
    fields.bay.replaceChildren();
    spec.bays.forEach((_,i)=>choice(fields.bay,i,label('bay')+' '+(i+1)));
    fields.bay.value=String(selected);
    const weight=spec.bays[selected].weight??1;
    for(const opt of fields.weight.querySelectorAll('[data-custom]'))opt.remove();
    if(!Array.from(fields.weight.options).some(option=>option.value===String(weight))){
      choice(fields.weight,weight,format.format(weight));fields.weight.lastElementChild.dataset.custom='';
    }
    for(const key of ['weight','shelves','drawers','doors'])fields[key].value=String(spec.bays[selected][key]??1);
    fields.rail.checked=spec.bays[selected].rail;
  }
  for(const key of ['interiorFinish','exteriorFinish']){
    const input=field('finishes',key,label(key),'select',value=>{spec[key]=value;});
    for(const finish of wardrobeFinishes)choice(input,finish,t(finishKeys[finish]));
    input.value=spec[key];
  }
  const review=panels.get('review'),list=node('ul','cad-wardrobe-list');
  const fileActions=node('div','cad-wardrobe-files'), workshop=node('div','cad-wardrobe-files');
  const nesting=button(label('cut'),()=>{if(parts.length)cut(parts);});
  const bundle=button(label('pack'),()=>{if(parts.length)pack(parts,spec,label('title'),bundle);});
  nesting.dataset.cadAction='wardrobeCnc';bundle.dataset.cadAction='wardrobePack';
  workshop.append(nesting,bundle);review.append(fileActions,workshop,list);
  const fileTools=mountWardrobeFiles({host:fileActions,lang,getSpec:()=>spec,
    isCurrent:()=>alive&&root.isConnected&&active==='review',
    restore:saved=>{
      Object.assign(spec,saved);
      for(const key of ['width','depth','height','interiorFinish','exteriorFinish'])fields[key].value=spec[key];
      fields.bays.value=String(spec.bays.length);fields.back.checked=spec.back;
      selected=0;preset='';view='interior';exploded=false;syncBay();preview.fit();refresh();
    }
  });
  function showReview(){
    const rows=parts.map(part=>{
      const row=node('li'),dims=core.size(part);
      row.append(node('span','',part.name),node('bdi','', [dims.width,dims.height,part.thickness].map(value=>format.format(value)).join(' × ')+' mm'));
      return row;
    });
    list.replaceChildren(...rows);
  }
  const actions=node('div','cad-wardrobe-actions'),status=node('p','cad-status');
  status.id=uid+'-status';status.setAttribute('role','status');
  const open=button(label('apply'),()=>{if(parts.length)apply(parts,label('title'));});
  open.classList.add('cad-primary');open.dataset.cadAction='applyWardrobe';
  const roomButton=room(()=>parts,label('room'),label('title'));actions.append(open,roomButton);
  controls.append(status,actions);
  root.append(stage,controls);host.replaceChildren(root);
  function draw(){
    for(const [key,control] of views)control.setAttribute('aria-pressed',String(key===view));
    split.setAttribute('aria-pressed',String(exploded));
    preview.setParts(view==='exterior'?parts:parts.filter(part=>!/^bay-\d+-door-/.test(part.id)),'full');
    preview.setSeparation(exploded?55:0);
  }
  function refresh(){
    const dimensions=['width','height','depth'];
    for(const dim of dimensions){
      const [min,max]=wardrobeLimits[dim],n=spec[dim];
      fields[dim].setAttribute('aria-invalid',String(!Number.isFinite(n)||n<min||n>max));
    }
    for(const [key,control] of presetButtons){
      control.setAttribute('aria-pressed',String(preset===key));
      control.disabled=dimensions.some(dim=>fields[dim].getAttribute('aria-invalid')==='true');
    }
    try{
      parts=buildWardrobe(spec,lang);
      summary.textContent=dimensions.map(dim=>label(dim)+' '+format.format(spec[dim])).join(' × ')+' mm · '+format.format(parts.length)+' '+t('parts');
      status.textContent='';
    }catch(error){
      if(!(error instanceof RangeError))throw error;
      parts=[];summary.textContent='';status.textContent=label(['bayWidth','bayHeight'].includes(error.code)?error.code:'size');
    }
    nesting.disabled=bundle.disabled=open.disabled=roomButton.disabled=!parts.length;
    if(active==='review')showReview();
    draw();
  }
  syncBay();selectStage('dimensions');refresh();
  return {destroy(){alive=false;fileTools?.dispose?.();preview.destroy();root.remove();}};
}

