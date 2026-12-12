import {modernWardrobes} from './bedroom-modern-models.mjs?v=555';
import {defaultWardrobe} from './bedroom-wardrobe.mjs?v=595';
import {startWithFittedBack} from './bedroom-rebate.mjs?v=592';
import {isRightHinged} from './bedroom-hinge-side.mjs?v=538';
import {openBifoldPair} from './bedroom-bifold.mjs?v=538';

// Outside dimensions in millimetres. Each starting model is a normal editable design.
function model(id,names,width,height,depth,finish,bays,options={}){
  const [ar,en,tr,fr,ru]=names;
  return {id,name:{ar,en,tr,fr,ru},spec:startWithFittedBack({...defaultWardrobe(),width,height,depth,exteriorFinish:finish,
    ...options,bays})};
}
function bay(shelves,drawers,doors,rail,weight=1){
  return {shelves,drawers,doors,rail,weight};
}
export const wardrobeModels=[
  model('linen',['عمود الرفوف','Linen tower','Raf kulesi','Colonne de linge','Бельевая колонна'],590,2200,450,'plywood',[
    bay(5,1,1,false)
  ]),
  model('open',['وحدة مفتوحة','Open shelving','Açık raf','Étagères ouvertes','Открытый стеллаж'],590,2200,400,'oak',[
    bay(5,0,0,false)
  ]),
  model('entry',['خزانة معاطف','Coat closet','Portmanto','Penderie à manteaux','Шкаф для пальто'],490,2350,590,'american-walnut',[
    bay(1,0,1,true)
  ]),
  model('twin',['خزانة مزدوجة','Double wardrobe','Çift gardırop','Dressing double','Двойной шкаф'],1240,2550,700,'turkish-walnut',[
    bay(1,0,1,true),bay(3,2,1,false)
  ]),
  model('compact-100',['خزانة مدمجة 100','Compact 100','Kompakt 100','Compact 100','Компакт 100'],1000,2000,600,'oak',[
    bay(1,0,1,true),bay(3,2,1,false)
  ]),
  model('everyday-150',['خزانة يومية 150','Everyday 150','Günlük 150','Quotidien 150','Повседневный 150'],1500,2000,600,'turkish-walnut',[
    bay(1,0,1,true),bay(4,0,1,false),bay(2,2,1,false)
  ]),
  model('family-200',['خزانة عائلية 200','Family 200','Aile 200','Famille 200','Семейный 200'],2000,2000,600,'oak',[
    bay(1,0,2,true,2),bay(3,2,1,false),bay(4,0,1,false)
  ]),
  model('wall-260',['خزانة جدارية 260','Wall wardrobe 260','Duvar dolabı 260','Armoire murale 260','Шкаф 260'],2600,2300,500,'american-walnut',[
    bay(2,0,2,true,2),bay(3,2,1,false),bay(5,0,1,false),bay(2,0,1,true)
  ]),
  model('walkin-400',['غرفة ملابس مفتوحة 400','Open dressing wall 400','Açık giyinme dolabı 400','Dressing ouvert 400','Открытая гардеробная 400'],4000,2750,500,'plywood',[
    bay(2,0,0,true),bay(5,0,0,false),bay(3,3,0,false),bay(2,0,0,true),bay(5,0,0,false),bay(3,2,0,false)
  ]),
  {...model('riwaq',['رِواق · خزانة الجوز','Riwaq · walnut wardrobe','Riwaq · ceviz gardırop','Riwaq · dressing en noyer','Ривак · ореховый шкаф'],2400,2360,600,'smoked-walnut',
    Array.from({length:4},(_,i)=>({
      ...bay(i%2?4:1,i%2?2:0,1,i%2===0),moduleLayout:i%2?'riwaq-store':'riwaq-hang',
      hingeSide:i%2?'right':'left',leafMaterials:[i===1||i===2?'smoked-glass':'wood'],
      frontDetail:i===0||i===3?'ribbed':'plain',led:true,ledMounts:['left']
     })),{interiorFinish:'smoked-walnut',baseStyle:'recessed',led:true}),signatureFinish:'smoked-walnut'},
  model('display',['رفوف عريضة','Wide shelving','Geniş raflar','Rangements larges','Широкий стеллаж'],1510,2300,400,'oak',[
    bay(4,0,0,false),bay(3,2,0,false,1.25),bay(4,0,0,false)
  ]),
  ...modernWardrobes.map(({id,number,names,width,height,depth,bays})=>({
    ...model(id,names,width,height,depth,'matte-greige',bays,{interiorFinish:'turkish-walnut',baseStyle:'recessed'}),
    showroomNumber:number
  }))
];

/** Preview poses use the front edge as the hinge axis. The manufacturing model stays assembled. */
export function inspectBay(parts,bayIndex,{doors=false,drawers=false}={}){
  if(!doors&&!drawers)return parts;
  const prefix='bay-'+(bayIndex+1)+'-';
  const bottom=parts.find(part=>part.id===prefix+'drawer-1-bottom');
  const travel=bottom?.previewDrawerTravel??(bottom?bottom.height*0.7:0);
  const lead=doors&&parts.find(p=>p.id===prefix+'door-1'&&p.doorMotion==='bifold');
  const follower=lead&&parts.find(p=>p.id===prefix+'door-2'&&p.doorMotion==='bifold');
  const folded=follower?openBifoldPair(lead,follower):null;
  return parts.map(part=>{
    if(!part.id.startsWith(prefix))return part;
    if(folded?.has(part.id))return folded.get(part.id);
    const [x,y,z]=part.pose.origin;
    if(drawers&&part.id.startsWith(prefix+'drawer-'+(drawers===true?'':drawers+'-'))){
      return {...part,previewDrawerExtension:travel,pose:{...part.pose,origin:[x,y-travel,z]}};
    }
    if(!doors||!part.id.startsWith(prefix+'door-'))return part;
    const right=isRightHinged(part);
    const hingeX=right?x+part.width:x,hingeY=y-part.thickness;
    const dx=x-hingeX,dy=y-hingeY;
    const turn=right?1:-1;
    return {...part,pose:{origin:[hingeX-turn*dy,hingeY+turn*dx,z],rotation:[90,0,90*turn]}};
  });
}
