import {el,pressed} from './sofa-ui.mjs?v=610';
import {partGlb} from './sofa-fit-glb.mjs?v=610';
import {applyKit,planFittings,preselect,alternate} from './sofa-fit-plan.mjs?v=610';
const labels={
  zoom:'قرّب القطعة|Zoom in|Yakınlaş|Agrandir|Приблизить',
  inspect:'كشف العُدّة|See through|İçini göster|Transparence|Просветить',
  fit:'على الكنبة|On sofa|Koltukta|Sur le canapé|На диване',
  close:'إخفاء المعاينة|Hide preview|Önizlemeyi gizle|Masquer|Скрыть',
  part:'القطعة|Part|Parça|Pièce|Деталь',
  preview:'موضع تقريبي|Indicative position|Tahmini konum|Position indicative|Примерное положение',
  conflict:'المكان مشغول|Position occupied|Konum dolu|Emplacement occupé|Место занято',
  partial:'المعروض من الكمية|Shown of total|Gösterilen / toplam|Affiché sur total|Показано из',
  standalone:'منفصلة · يلزم فحص الهيكل|Separate · check frame|Ayrı · iskeleti kontrol edin|À part · vérifier le cadre|Отдельно · проверьте каркас',
  clip:'يلزم هيكل بنوابض متعرّجة|Requires zigzag springs|Zigzag yay gerekli|Ressorts zigzag requis|Нужны пружины-змейки',
  bed:'يتطلّب شاسيه سرير قابل للطي|Requires bed chassis|Yatak şasisi gerekli|Châssis de lit requis|Требуется рама кровати',
  couple:'تتلامس وحدتا الزاوية وتصبح المسافة صفرًا|Aligns corner units at zero gap|Köşe modülleri sıfır aralıkla birleşir|Joint les modules sans intervalle|Угловые модули встанут без зазора',
  joint:'يلزم تلامس الوحدات|Needs touching units|Modüller temas etmeli|Contact entre modules requis|Модули должны соприкасаться',
  lift:'يلزم هيكل شاشة مستقل|Requires TV cabinet|TV ünitesi gerekir|Meuble TV requis|Нужна ТВ-тумба',
  staples:'مستهلك للتنجيد|Upholstery supply|Döşeme sarfı|Consommable|Расходный материал',
  unavailable:'تعذّر العرض|Preview unavailable|Görüntü yok|Aperçu indisponible|Нет просмотра',
  swap:'استُبدل|Replaced|Değişti|Remplacé|Заменено',
  foot:'تُضبط الأرجل على 16 سم|Sets feet to 16 cm|Ayaklar 16 cm olur|Pieds à 16 cm|Ножки 16 см',
  support:'تحتاج دعامة صلبة وقالب المصنع|Requires solid backing and factory template|Sağlam destek ve üretici şablonu gerekir|Support rigide et gabarit requis|Нужны жёсткая опора и заводской шаблон',
  notice:'معاينة تقريبية فقط. نحتاج رسم المصنع قبل الحفر.|Visual reference only. Obtain the manufacturer’s template before drilling.|Temsili önizleme. Delik için üretici şablonu gerekir.|Aperçu indicatif. Gabarit fabricant requis avant perçage.|Перед сверлением нужен заводской чертёж. Эскиз условный.'
};
export const viewLabel=(lang,key)=>labels[key].split('|')[Math.max(0,['ar','en','tr','fr','ru'].indexOf(lang))];
export function fitStatus(lang,row){
  const key=row.status==='standalone'&&labels[row.site]?row.site:row.status;
  return viewLabel(lang,key)+(row.shown?' · '+row.shown+'/'+row.qty:'')+(row.requiresSubstrate?' · '+viewLabel(lang,'support'):'');
}
export function fittingPreview({design,index,choices,button,lang,core,build}){
  const t=k=>viewLabel(lang,k),box=el('section','ss-fit-view'),stage=el('div','ss-fit-stage'),text=el('div','ss-fit-caption');
  const label=el('bdi'),info=el('span'),toggle=button('kit-view',null,()=>{
    if(context&&!closeup&&box.dataset.state==='ready'&&live?.focusFitting('fit-'+index+'-'+product.id)){
      closeup=true;toggle.lastChild.textContent=t('part');toggle.setAttribute('aria-label',t('part'));toggle.title=t('part');
      return;
    }
    context=!context;draw();
  },t('fit'));
  const close=button('kit-hide','close',()=>hide(true),t('close'),'ss-icon');
  box.hidden=true;box.dir=lang==='ar'?'rtl':'ltr';
  info.setAttribute('role','status');text.append(label,info,toggle);box.append(stage,text,close);
  let context=false,closeup=false,sequence=0,product,live,viewer,url,scene,restore,timer;
  function clear(){
    sequence++;clearTimeout(timer);
    live?.destroy();live=null;
    viewer?.removeAttribute('src');viewer?.remove();viewer=null;
    if(url)URL.revokeObjectURL(url);url=null;stage.replaceChildren();
  }
  function hide(focus=false){
    clear();context=closeup=false;box.hidden=true;product=scene=null;
    if(focus)restore?.focus({preventScroll:true});
  }
  function show(item,source,replaced,zoom=false){
    const next=JSON.parse(JSON.stringify(design)),picks={...choices};
    for(const other of Object.keys(picks))if(alternate(item.id,+other))delete picks[other];
    picks[item.id]??=preselect(design,index,item.id);
    applyKit(next,index,picks);
    let model,plan;
    try{model=build(next);plan=planFittings(next,model);}catch{model=plan=null;}
    const row=plan?.rows.find(r=>r.id===item.id&&r.unit===index+1);
    product=item;restore=source;box.hidden=false;
    scene=row?.shown?{model,plan}:null;
    if(!scene)context=false;
    else if(zoom)context=closeup=true;
    label.textContent=item.code+' / '+item.id;
    info.textContent=(replaced?t('swap')+' '+replaced+' · ':'')+(row?fitStatus(lang,row):t('standalone'));
    toggle.hidden=!scene;draw();
  }
  function draw(){
    const item=product;
    if(!context)closeup=false;
    toggle.lastChild.textContent=context?t(closeup?'part':'zoom'):t('fit');
    toggle.setAttribute('aria-label',toggle.lastChild.textContent);toggle.title=toggle.lastChild.textContent;
    pressed(toggle,context);
    if(context&&viewer||!context&&live)clear();
    const rev=++sequence;
    clearTimeout(timer);
    box.dataset.preview=String(item.id);box.dataset.context=String(context);box.dataset.state='loading';
    async function run(){
      if(context){
        const {mountSofaLive}=await import('./sofa-live.mjs?v=610');
        if(rev!==sequence)return;
        live??=mountSofaLive({host:stage,core,lang});
        const parts=item.group==='join'?scene.model.parts:scene.model.parts.filter(p=>p.furnitureUnit.id===scene.model.units[index].id);
        const ok=await live.update(parts,{room:false,raw:true,frameOnly:false,seeThrough:true,
          fittings:{...scene.plan,instances:scene.plan.instances.filter(p=>p.unit===index)},
          selectedIds:item.id===363?[]:['fit-'+index+'-'+item.id]});
        if(rev!==sequence)return;
        if(ok&&closeup)live.focusFitting('fit-'+index+'-'+item.id);
        box.dataset.state=ok?'ready':'error';
        return;
      }
      await import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js');
      if(rev!==sequence)return;
      const bytes=partGlb(item.id);
      if(!viewer){
        viewer=el('model-viewer');
        for(const [k,v] of Object.entries({'camera-controls':'','interaction-prompt':'none','shadow-intensity':'.7',
          'shadow-softness':'.95','camera-orbit':'32deg 61deg auto','tone-mapping':'aces',loading:'eager','touch-action':'pan-y'}))viewer.setAttribute(k,v);
        stage.append(viewer);
      }
      if(url)URL.revokeObjectURL(url);
      url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
      viewer.alt=item.code+' · '+(item[lang]||item.en);
      viewer.onload=()=>{if(rev===sequence){viewer.jumpCameraToGoal?.();box.dataset.state='ready';}};
      viewer.onerror=()=>{if(rev===sequence){box.dataset.state='error';info.textContent=t('unavailable');}};
      viewer.src=url;
    }
    timer=setTimeout(()=>run().catch(()=>{if(rev===sequence){info.textContent=t('unavailable');box.dataset.state='error';}}),context?50:0);
  }
  return {box,show,hide};
}
