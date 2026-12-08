import {defaultWardrobe} from './bedroom-wardrobe.mjs?v=532';

// Outside dimensions in millimetres. Each starting model is a normal editable design.
function model(id,names,width,height,depth,finish,bays){
  const [ar,en,tr,fr,ru]=names;
  return {id,name:{ar,en,tr,fr,ru},spec:{...defaultWardrobe(),width,height,depth,exteriorFinish:finish,bays}};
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
  model('display',['رفوف عريضة','Wide shelving','Geniş raflar','Rangements larges','Широкий стеллаж'],1510,2300,400,'oak',[
    bay(4,0,0,false),bay(3,2,0,false,1.25),bay(4,0,0,false)
  ])
];

/** Preview poses use the front edge as the hinge axis. The manufacturing model stays assembled. */
export function inspectBay(parts,bayIndex,{doors=false,drawers=false}={}){
  if(!doors&&!drawers)return parts;
  const prefix='bay-'+(bayIndex+1)+'-';
  const bottom=parts.find(part=>part.id===prefix+'drawer-1-bottom');
  const travel=bottom?bottom.height*0.7:0;
  return parts.map(part=>{
    if(!part.id.startsWith(prefix))return part;
    const [x,y,z]=part.pose.origin;
    if(drawers&&part.id.startsWith(prefix+'drawer-')){
      return {...part,pose:{...part.pose,origin:[x,y-travel,z]}};
    }
    if(!doors||!part.id.startsWith(prefix+'door-'))return part;
    const right=part.id===prefix+'door-2';
    const hingeX=right?x+part.width:x,hingeY=y-part.thickness;
    const dx=x-hingeX,dy=y-hingeY;
    const turn=right?1:-1;
    return {...part,pose:{origin:[hingeX-turn*dy,hingeY+turn*dx,z],rotation:[90,0,90*turn]}};
  });
}
