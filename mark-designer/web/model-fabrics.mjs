import {fabrics,fabricTargets} from './fabric-catalog.mjs';
import {fabricFile} from './fabric-glb.mjs';
const words={
 ar:['مكتبة أقمشة التنجيد','الخامة المراد تنجيدها','تطبيق القماش','اختر قماشًا','جارٍ تجهيز القماش…','تعذّر تطبيق القماش على هذه الخامة.','خامة','لا توجد خامة تنجيد متاحة','الخامة تحتاج إلى إحداثيات نسيج UV قبل تطبيق القماش.'],
 en:['Upholstery fabrics','Material to upholster','Apply fabric','Choose a fabric','Preparing fabric…','Could not apply this finish.','Material','No upholstery material available','This material needs texture coordinates (UVs) before applying fabric.'],
 tr:['Döşemelik kumaşlar','Kaplanacak malzeme','Kumaşı uygula','Kumaş seçin','Kumaş hazırlanıyor…','Kumaş uygulanamadı.','Malzeme','Uygun döşemelik malzeme yok','Kumaşı uygulamak için doku koordinatları (UV) gerekiyor.'],
 fr:['Tissus d’ameublement','Matériau à recouvrir','Appliquer le tissu','Choisir un tissu','Préparation du tissu…','Impossible d’appliquer le tissu.','Matériau','Aucun matériau à recouvrir','Ce matériau nécessite des coordonnées de texture (UV).'],
 ru:['Обивочные ткани','Материал для обивки','Применить ткань','Выберите ткань','Подготовка ткани…','Не удалось применить ткань.','Материал','Нет подходящего материала','Для этой ткани материалу нужны текстурные координаты (UV).']
};
const local=()=>words[document.documentElement.lang.split('-')[0]]?document.documentElement.lang.split('-')[0]:'ar';
const asset=(id,type)=>new URL('./fabric-library/'+id+'-'+type+'.jpg',import.meta.url);
export function mountFabrics(anchor,{applyFile,canStart,lock}){
  const panel=document.createElement('details');panel.id='model-fabrics';panel.hidden=true;anchor.after(panel);
  const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./fabric-library.css',import.meta.url);document.head.append(style);
  const add=(tag,parent)=>parent.appendChild(document.createElement(tag));
  const summary=add('summary',panel),label=add('label',panel),caption=add('span',label),select=add('select',label);
  const group=add('div',panel);group.className='fabric-choices';group.setAttribute('role','group');
  const apply=add('button',panel);apply.type='button';apply.dataset.applyFabric='';
  const status=add('output',panel);status.setAttribute('role','status');
  let active,targets=[],chosen=null,pending=false,sequence=0;
  const controls=new Map();
  function sync(){
    const lang=local(),w=words[lang];
    summary.textContent=w[0];caption.textContent=w[1];apply.textContent=w[2];group.setAttribute('aria-label',w[3]);
    const previous=select.value;
    select.replaceChildren(...targets.map(t=>new Option(t.name||w[6]+' '+(t.index+1),t.index)));
    if([...select.options].some(o=>o.value===previous))select.value=previous;
    select.disabled=pending;apply.disabled=pending||!chosen||!targets.length;
    for(const f of fabrics){
      const b=controls.get(f.id);if(!b)continue;
      b.lastElementChild.textContent=f.names[lang];b.setAttribute('aria-pressed',String(chosen===f));b.disabled=pending;
    }
  }
  function draw(){
    if(!panel.open||controls.size)return;
    for(const f of fabrics){
      const b=add('button',group);b.type='button';b.dataset.fabric=f.id;
      const img=add('img',b);img.alt='';img.width=96;img.height=66;img.loading='lazy';img.src=asset(f.id,'swatch');
      add('span',b);controls.set(f.id,b);
      b.onclick=()=>{chosen=f;status.textContent='';sync();};
    }
    sync();
  }
  panel.addEventListener('toggle',draw);
  const langWatcher=new MutationObserver(sync);langWatcher.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  select.onchange=()=>{status.textContent='';};
  apply.onclick=async()=>{
    if(!canStart()||pending||!active||!chosen||!targets.some(t=>String(t.index)===select.value))return;
    const item=active,f=chosen,idx=Number(select.value),token=++sequence;
    pending=true;lock(true);sync();status.textContent=words[local()][4];
    try{
      const file=await fabricFile(item.file,idx,f,async kind=>{
        const res=await fetch(asset(f.id,kind));if(!res.ok)throw Error('asset');
        return new Uint8Array(await res.arrayBuffer());
      });
      if(token===sequence&&item===active)await applyFile(file,item);
    }catch(err){
      if(token===sequence)status.textContent=words[local()][err.message==='uv'?8:5];
    }finally{
      pending=false;lock(false);sync();
      if(status.textContent===words[local()][4])status.textContent='';
    }
  };
  return item=>{
    sequence++;active=item;chosen=null;status.textContent='';
    targets=fabricTargets(item?.element.model?.materials||[]);panel.hidden=!targets.length;
    select.replaceChildren();sync();draw();
  };
}
