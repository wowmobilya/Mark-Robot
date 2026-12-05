import {fabrics,upholsteryCollection,fabricTargets} from './fabric-catalog.mjs?v=524';
import {fabricRegions,readFabricDocument,sameFabricMaterial,activeRegionFinish} from './fabric-regions.mjs?v=524';
import {fabricFile} from './fabric-glb.mjs?v=524';
import {supplierColors} from './fabric-suppliers.mjs?v=524';
const supplierWords={ar:['عينة المورّد للطلب','بلا مرجع شراء'],en:['Order swatch','No order reference'],tr:['Sipariş kartela kodu','Sipariş referansı yok'],fr:['Échantillon à commander','Aucune référence de commande'],ru:['Образец для заказа','Без артикула для заказа']};
const words={
 ar:['مكتبة أقمشة التنجيد','الخامة المراد تنجيدها','تطبيق القماش','اختر قماشًا','جارٍ تجهيز القماش…','تعذّر تطبيق القماش على هذه الخامة.','خامة','لا توجد خامة تنجيد متاحة','الخامة تحتاج إلى إحداثيات نسيج UV قبل تطبيق القماش.'],
 en:['Upholstery fabrics','Material to upholster','Apply fabric','Choose a fabric','Preparing fabric…','Could not apply this finish.','Material','No upholstery material available','This material needs texture coordinates (UVs) before applying fabric.'],
 tr:['Döşemelik kumaşlar','Kaplanacak malzeme','Kumaşı uygula','Kumaş seçin','Kumaş hazırlanıyor…','Kumaş uygulanamadı.','Malzeme','Uygun döşemelik malzeme yok','Kumaşı uygulamak için doku koordinatları (UV) gerekiyor.'],
 fr:['Tissus d’ameublement','Matériau à recouvrir','Appliquer le tissu','Choisir un tissu','Préparation du tissu…','Impossible d’appliquer le tissu.','Matériau','Aucun matériau à recouvrir','Ce matériau nécessite des coordonnées de texture (UV).'],
 ru:['Обивочные ткани','Материал для обивки','Применить ткань','Выберите ткань','Подготовка ткани…','Не удалось применить ткань.','Материал','Нет подходящего материала','Для этой ткани материалу нужны текстурные координаты (UV).']
};
const custom={
 ar:['موضع التنجيد','صبغة مخصصة','لون القماش','مراجع الأقمشة','كتالوجات مورّدين مستقلة عن عينات المعاينة'],
 en:['Upholstery area','Custom dye','Fabric color','Textile references','Supplier catalogs, separate from preview swatches'],
 tr:['Döşeme bölgesi','Özel boya','Kumaş rengi','Kumaş kaynakları','Önizleme örneklerinden bağımsız tedarikçi katalogları'],
 fr:['Zone à recouvrir','Teinte personnalisée','Couleur du tissu','Références textiles','Catalogues fournisseurs distincts des échantillons de prévisualisation'],
 ru:['Область обивки','Свой оттенок','Цвет ткани','Каталоги тканей','Каталоги поставщиков отдельно от образцов предварительного просмотра']
};
const local=()=>words[document.documentElement.lang.split('-')[0]]?document.documentElement.lang.split('-')[0]:'ar';
const asset=(id,type)=>new URL('./fabric-library/'+id+'-'+type+'.jpg',import.meta.url);
export function mountFabrics(anchor,{applyFile,canStart,lock}){
  const panel=document.createElement('details');panel.id='model-fabrics';panel.hidden=true;anchor.after(panel);
  const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./fabric-library.css?v=524',import.meta.url);document.head.append(style);
  const add=(tag,parent)=>parent.appendChild(document.createElement(tag));
  const summary=add('summary',panel),label=add('label',panel),caption=add('span',label),select=add('select',label);
  select.dataset.fabricMaterial='';
  const areaLabel=add('label',panel),areaText=add('span',areaLabel),area=add('select',areaLabel);area.dataset.fabricArea='';
  const dyeLabel=add('label',panel),check=add('input',dyeLabel),dyeText=add('span',dyeLabel);dyeLabel.className='fabric-dye-switch';check.type='checkbox';check.dataset.fabricDye='';
  const colorLabel=add('label',panel),colorText=add('span',colorLabel),color=add('input',colorLabel);color.type='color';color.value='#baa78d';colorLabel.hidden=true;color.dataset.fabricColor='';
  const supplierLabel=add('label',panel),supplierTitle=add('span',supplierLabel),supplierSelect=add('select',supplierLabel);
  supplierSelect.dataset.fabricSupplier='';const empty=new Option('', '');supplierSelect.add(empty);
  for(const item of supplierColors){
    let group=[...supplierSelect.children].find(el=>el.tagName==='OPTGROUP'&&el.label===item.brand+' · '+item.collection);
    if(!group){group=add('optgroup',supplierSelect);group.label=item.brand+' · '+item.collection;}
    group.append(new Option(item.code+' · '+item.label,item.id));
  }
  const group=add('div',panel);group.className='fabric-choices';group.setAttribute('role','group');
  const apply=add('button',panel);apply.type='button';apply.dataset.applyFabric='';
  const status=add('output',panel);status.setAttribute('role','status');
  const references=add('details',panel),refTitle=add('summary',references),refInfo=add('p',references);
  for(const [title,href] of [['BY Anadolu Tekstil · Türkiye','https://byanadolutekstil.com/tr/kumaslar'],['Rubelli · Velours Soleil','https://pdf.rubelli.com/A17189_1'],['Kvadrat / Sahco · Safire 2','https://www.kvadrat.dk/en/sahco/products/upholstery/600657-safire-2']]){
    const a=add('a',references);a.textContent=title;a.href=href;a.target='_blank';a.rel='noopener noreferrer';
  }
  let active,targets=[],chosen=null,pending=false,sequence=0,doc=null,reading=null;
  function restoreFinish(){
    if(!doc)return;
    const info=activeRegionFinish(doc,Number(select.value),area.value||'all');
    chosen=fabrics.find(f=>f.id===info?.markUpholstery)||null;
    supplierSelect.value=info?.markSupplierColor||'';if(supplierSelect.selectedIndex<0)supplierSelect.value='';
    check.checked=!!info?.markDye;if(check.checked)color.value=info.markDye;
    colorLabel.hidden=!check.checked;
  }
  function setAreas(){
    const last=area.value,opts=fabricRegions(doc,Number(select.value),local());
    area.replaceChildren(...opts.map(o=>new Option(o.name,o.id)));
    if(opts.some(o=>o.id===last))area.value=last;
    areaLabel.hidden=opts.length<2;
  }
  async function read(){
    if(!panel.open||!active?.file||doc||reading)return;
    const item=active;reading=item;
    try{const parsed=await readFabricDocument(item.file);if(item===active){doc=parsed;setAreas();restoreFinish();sync();}}
    catch{}finally{if(reading===item)reading=null;}
  }
  const controls=new Map();
  function sync(){
    const lang=local(),w=words[lang];
    [supplierTitle.textContent,empty.textContent]=supplierWords[lang];supplierSelect.disabled=pending;
    const extra=custom[lang];areaText.textContent=extra[0];dyeText.textContent=extra[1];colorText.textContent=extra[2];refTitle.textContent=extra[3];refInfo.textContent=extra[4];
    summary.textContent=w[0];caption.textContent=w[1];apply.textContent=w[2];group.setAttribute('aria-label',w[3]);
    const previous=select.value;
    select.replaceChildren(...targets.map(t=>new Option(t.name||w[6]+' '+(t.index+1),t.index)));
    if([...select.options].some(o=>o.value===previous))select.value=previous;
    area.disabled=pending;check.disabled=pending;color.disabled=pending;select.disabled=pending;apply.disabled=pending||!chosen||!targets.length;
    for(const f of upholsteryCollection){
      const b=controls.get(f.id);if(!b)continue;
      b.lastElementChild.textContent=f.names[lang];b.setAttribute('aria-pressed',String(chosen===f));b.disabled=pending;
    }
  }
  function draw(){
    read();if(!panel.open||controls.size)return;
    for(const f of upholsteryCollection){
      const b=add('button',group);b.type='button';b.dataset.fabric=f.id;
      const img=add('img',b);img.alt='';img.width=96;img.height=66;img.loading='lazy';img.src=asset(f.id,'swatch');
      add('span',b);controls.set(f.id,b);
      b.onclick=()=>{chosen=f;status.textContent='';sync();};
    }
    sync();
  }
  panel.addEventListener('toggle',draw);
  const langWatcher=new MutationObserver(()=>{setAreas();sync();});langWatcher.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  select.onchange=()=>{area.value='all';setAreas();restoreFinish();status.textContent='';sync();};
  area.onchange=()=>{restoreFinish();sync();};check.onchange=()=>{colorLabel.hidden=!check.checked;};
  apply.onclick=async()=>{
    if(!canStart()||pending||!active||!chosen||!targets.some(t=>String(t.index)===select.value))return;
    const item=active,f=chosen,idx=Number(select.value),region=area.value||'all',tint=check.checked?color.value:null,token=++sequence,supplier=supplierSelect.value||null;
    pending=true;lock(true);sync();status.textContent=words[local()][4];
    try{
      const file=await fabricFile(item.file,idx,f,async kind=>{
        const res=await fetch(asset(f.id,kind));if(!res.ok)throw Error('asset');
        return new Uint8Array(await res.arrayBuffer());
      },{region,tint,supplier});
      if(token===sequence&&item===active){
        const sourceDoc=doc;
        const targets=sourceDoc?fabricRegions(sourceDoc,idx).filter(option=>region==='all'?/^n\d+$/.test(option.id):option.id===region):[];
        const recipe=targets.flatMap(option=>{
          const [,index,face]=/^n(\d+)(?::(\w+))?$/.exec(option.id);
          const node=sourceDoc.nodes[Number(index)],mesh=sourceDoc.meshes[node.mesh];
          const matching=mesh.primitives.filter(p=>sameFabricMaterial(sourceDoc,idx,p.material));
          const faces=face?[face]:matching.length===mesh.primitives.length?['all']:[...new Set(matching.map(p=>p.extras?.markUpholsteryFace).filter(Boolean))];
          return faces.map(face=>({node:node.name,face,fabric:f.id,tint,...(supplier?{supplier}:{})}));
        });
        await applyFile(file,item);
        if(item.projectBound&&recipe.length&&window.parent!==window&&location.origin!=='null')
          window.parent.postMessage({type:'mark-model-fabric-applied',upholstery:recipe},location.origin);
      }
    }catch(err){
      if(token===sequence)status.textContent=words[local()][err.message==='uv'?8:5];
    }finally{
      pending=false;lock(false);sync();
      if(status.textContent===words[local()][4])status.textContent='';
    }
  };
  return item=>{
    const oldTarget=select.value,oldArea=area.value;
    sequence++;active=item;chosen=null;doc=null;reading=null;status.textContent='';
    check.checked=false;colorLabel.hidden=true;supplierSelect.value='';
    targets=fabricTargets(item?.element.model?.materials||[]);panel.hidden=!targets.length;
    select.replaceChildren();sync();if(item?.editedFinish&&targets.some(t=>String(t.index)===oldTarget))select.value=oldTarget;
    setAreas();if(item?.editedFinish&&oldArea!=='all'&&oldArea)area.add(new Option(oldArea,oldArea,true,true));
    draw();
  };
}
