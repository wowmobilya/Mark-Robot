import {measureBoreFit,jointFitDiagram} from './cad-sofa-joint-fit.mjs?v=524';
import {mountJointAdhesive} from './cad-joint-adhesive.mjs?v=524';

const words={
  connection:['وصلة','Joint','Bağlantı','Assemblage','Соединение'],fresh:['وصلة جديدة','New joint','Yeni bağlantı','Nouvel assemblage','Новое соединение'],
  target:['القطعة المقابلة','Mating part','Eş parça','Pièce associée','Ответная деталь'],first:['ثقب القطعة','Part bore','Parça deliği','Alésage de la pièce','Отверстие детали'],
  second:['الثقب المقابل','Mating bore','Eş delik','Alésage associé','Ответное отверстие'],faceA:['وجه القطعة','Part face','Parça yüzü','Face de la pièce','Сторона детали'],
  faceB:['الوجه المقابل','Mating face','Eş yüz','Face associée','Ответная сторона'],top:['علوي','Top','Üst','Dessus','Верх'],bottom:['سفلي','Bottom','Alt','Dessous','Низ'],
  kind:['نوع الوصلة','Joint type','Bağlantı türü','Type d’assemblage','Тип соединения'],record:['حفظ الوصلة في التعديل','Keep joint in edit','Bağlantıyı düzenlemeye al','Ajouter au brouillon','Записать в черновик'],
  remove:['إزالة الوصلة','Remove joint','Bağlantıyı kaldır','Retirer l’assemblage','Удалить соединение'],need:['اختر ثقبًا في كل قطعة.','Select a bore on each part.','Her parçadan bir delik seçin.','Choisissez un alésage sur chaque pièce.','Выберите отверстие на обеих деталях.'],
  aligned:['متطابقة ضمن التفاوت','Aligned within tolerance','Tolerans içinde','Aligné dans la tolérance','Совпадает в допуске'],
  angle:['اتجاه الوجهين مختلف','Face angle mismatch','Yüz açısı uyumsuz','Angle des faces incompatible','Угол граней не совпадает'],gap:['مسافة بين الوجهين','Face separation','Yüz aralığı','Écart entre faces','Зазор граней'],offset:['انحراف المحور','Axis offset','Eksen kaçıklığı','Décalage des axes','Смещение осей'],
  diameter:['فرق القطر','Diameter difference','Çap farkı','Écart de diamètre','Разница диаметров'],duplicate:['هذه الوصلة مسجلة','Joint already recorded','Bağlantı zaten kayıtlı','Assemblage déjà enregistré','Соединение уже записано'],
  diameterKind:['وتد','Dowel','Kavela','Tourillon','Шкант'],pending:['احفظ تعديل الوصلة أو ألغِه أولًا.','Keep or cancel the joint edit first.','Önce bağlantı düzenlemesini kaydedin veya iptal edin.','Enregistrez ou annulez cet assemblage.','Сначала запишите или отмените изменение соединения.'],
  cancel:['إلغاء تعديل الوصلة','Cancel joint edit','Bağlantı düzenlemesini iptal et','Annuler cet assemblage','Отменить правку соединения']
};
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-6);
export function mountPieceJoints({core,host,project,part,lang,read,ui,onChange}){
  const {node,field,button}=ui,idx=['ar','en','tr','fr','ru'].indexOf(lang),t=k=>words[k][idx<0?1:idx];
  let joints=structuredClone(project.joints||[]),editing=-1,result=null,pending=false,unmatched=false;
  const select=(key)=>field(host,key,t(key),'select'),choice=select('connection'),mate=select('target'),left=select('first'),right=select('second'),sideA=select('faceA'),sideB=select('faceB'),type=select('kind');
  for(const face of [sideA,sideB])for(const key of ['top','bottom'])face.add(new Option(t(key),key));
  type.add(new Option(({ar:'لصق فقط',en:'Glue bond',tr:'Tutkallı bağlantı',fr:'Assemblage collé',ru:'Клеевое соединение'})[lang]||'Glue bond','adhesive'));
  for(const key of ['dowel','minifix','zamak'])type.add(new Option(key==='dowel'?t('diameterKind'):key,key));
  const ns='http://www.w3.org/2000/svg',picker=document.createElementNS(ns,'svg');
  picker.setAttribute('class','cad-mate-picker');picker.setAttribute('role','img');picker.setAttribute('aria-label',t('second'));host.append(picker);
  const shape=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
  function paintMate(other){
    picker.replaceChildren();picker.style.display=other?'':'none';if(!other)return;
    const {width,height}=core.size(other),m=Math.max(width,height)*.1;
    picker.setAttribute('viewBox',[-m,-height-m,width+2*m,height+2*m].join(' '));
    picker.append(shape('polygon',{points:core.partVertices(other).map(([x,y])=>x+','+(-y)).join(' '),class:'cad-piece-stock'}));
    const unit=Math.max((width+2*m)/Math.max(160,picker.clientWidth),(height+2*m)/132);
    other.holes.forEach((h,i)=>{
      const g=shape('g',{'data-mating-bore':i}),at={cx:h.x,cy:-h.y};
      g.append(shape('circle',{...at,r:15*unit,fill:'transparent'}),shape('circle',{...at,r:Math.max(3*unit,h.diameter/2),class:'cad-piece-marker'+(right.value===String(i)?' chosen':'')}));picker.append(g);
    });
  }
  picker.addEventListener('click',event=>{const hit=event.target.closest('[data-mating-bore]');if(hit){right.value=hit.dataset.matingBore;right.onchange();}});
  const glueHost=node('div');host.append(glueHost);
  const glue=mountJointAdhesive(glueHost,lang,()=>{pending=true;onChange();});
  const status=node('output'),diagram=node('div'),bar=node('div','cad-tools');status.setAttribute('aria-live','polite');
  host.append(status,diagram,bar);
  const record=button(bar,'saveJoint',t('record'),()=>{
    if(!result&&!unmatched)return;
    const destination=project.parts.find(p=>p.id===mate.value);
    const next={type:type.value,ends:result?[{partId:part.id,local:result.a.local},{partId:destination.id,local:result.b.local}]:structuredClone(joints[editing].ends)};
    try{const adhesive=glue.read();if(adhesive)next.adhesive=adhesive;else if(next.type==='adhesive'){const details=glueHost.querySelector('details');details.open=true;details.querySelector('select').focus();return;}}catch(error){status.textContent=error.message;return;}
    const duplicate=joints.some((j,i)=>i!==editing&&j.ends.every(e=>next.ends.some(f=>e.partId===f.partId&&same(e.local,f.local))));
    if(duplicate){status.textContent=t('duplicate');return;}
    if(editing===-1){editing=joints.length;joints.push(next);}else joints[editing]=next;
    pending=false;refreshChoices();onChange();
  });
  const remove=button(bar,'removeJoint',t('remove'),()=>{if(editing<0)return;joints.splice(editing,1);editing=-1;pending=false;refreshChoices();load();onChange();});
  button(bar,'cancelJoint',t('cancel'),()=>{pending=false;load();onChange();});
  function refreshChoices(){
    choice.replaceChildren(new Option(t('fresh'),'-1'));
    joints.forEach((j,i)=>{if(j.ends.some(e=>e.partId===part.id)){
      const other=project.parts.find(p=>p.id===j.ends.find(e=>e.partId!==part.id)?.partId);
      choice.add(new Option((i+1)+' · '+(other?.name||'')+' · '+j.type,String(i)));
    }});
    choice.value=String(editing);remove.disabled=editing<0;
  }
  for(const p of project.parts)if(p.id!==part.id&&p.holes?.length)mate.add(new Option(p.name,p.id));
  function holes(select,items){
    const old=select.value;select.replaceChildren();
    (items||[]).forEach((h,i)=>select.add(new Option((i+1)+' · Ø '+h.diameter+' · '+h.x+', '+h.y+' mm',String(i))));
    if(old&&Number(old)<select.options.length)select.value=old;
  }
  function refresh(){
    let p;try{p=read();}catch{}
    const other=project.parts.find(p=>p.id===mate.value);holes(left,p?.holes);holes(right,other?.holes);
    paintMate(other);result=null;record.disabled=!unmatched;diagram.replaceChildren();status.textContent=t('need');
    if(unmatched)return;
    if(!p?.holes?.length||!other?.holes?.length)return;
    try{
      result=measureBoreFit(p,{...p.holes[Number(left.value)],face:sideA.value},other,{...other.holes[Number(right.value)],face:sideB.value});
      const num=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
      status.textContent=t(result.status)+' · '+t('offset')+' '+num.format(result.offset)+' mm · '+t('gap')+' '+num.format(result.gap)+' mm · '+num.format(result.angle)+'° · ΔØ '+num.format(result.diameterDifference)+' mm';
      diagram.append(jointFitDiagram(result,{a:p.name,b:other.name}));record.disabled=false;
    }catch{}
  }
  function load(){
    unmatched=false;const j=joints[editing];glue.set(j?.adhesive);refresh();
    if(j){
      const a=j.ends.find(e=>e.partId===part.id),b=j.ends.find(e=>e.partId!==part.id),other=project.parts.find(p=>p.id===b.partId);
      mate.value=b.partId;type.value=j.type;refresh();
      let p;try{p=read();}catch{return;}
      const ia=(p.holes||[]).findIndex(h=>same(a.local.slice(0,2),[h.x,h.y])),ib=(other?.holes||[]).findIndex(h=>same(b.local.slice(0,2),[h.x,h.y]));
      if(ia<0||ib<0){unmatched=true;result=null;record.disabled=false;diagram.replaceChildren();status.textContent=t('need');return;}
      left.value=String(ia);right.value=String(ib);sideA.value=a.local[2]===0?'bottom':'top';sideB.value=b.local[2]===0?'bottom':'top';refresh();
    }else{
      mate.selectedIndex=0;left.selectedIndex=0;right.selectedIndex=0;
      sideA.value='top';sideB.value='bottom';type.value='dowel';refresh();
    }
  }
  choice.onchange=()=>{editing=Number(choice.value);pending=false;refreshChoices();load();onChange();};
  for(const control of [mate,left,right,sideA,sideB,type])control.onchange=()=>{if(control!==type)unmatched=false;pending=true;refresh();onChange();};
  refreshChoices();load();
  return {refresh,selectSource(i){left.value=String(i);left.onchange();},
    values(currentDepth){
      const oldDepth=part.thickness??18,newDepth=currentDepth??18;
      if(oldDepth===newDepth)return joints;
      return joints.map(j=>({...j,ends:j.ends.map(e=>e.partId===part.id&&e.local[2]===oldDepth?{...e,local:[...e.local.slice(0,2),newDepth]}:e)}));
    },pending:()=>pending,pendingMessage:()=>t('pending'),
    moveAnchor(old,next,oldDepth,newDepth){
      for(const j of joints)for(const end of j.ends)if(end.partId===part.id&&same(end.local.slice(0,2),[old.x,old.y])){
        end.local=[next.x,next.y,end.local[2]===oldDepth?newDepth:end.local[2]];
      }
    },uses:hole=>joints.some(j=>j.ends.some(e=>e.partId===part.id&&same(e.local.slice(0,2),[hole.x,hole.y])))};
}
