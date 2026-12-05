const finishes={match:null,olive:[.19,.21,.10,1],clay:[.42,.17,.095,1],charcoal:[.075,.08,.079,1]};
const sizes=[350,400,450];
export function validatePillows(value){
  if(value===undefined)return {};
  if(!value||!Number.isInteger(value.count)||value.count<0||value.count>4||
     !sizes.includes(value.size)||!Object.hasOwn(finishes,value.finish))throw Error('Invalid decorative pillows');
  return value.count?{throwPillows:{count:value.count,size:value.size,finish:value.finish}}:{};
}

// A soft sewn envelope: two lofted faces, a panoramic equatorial welt and shallow gathers.
function cushionGeometry(){
  const position=[],normal=[],indices=[],uv=[];
  const rings=36,columns=72;
  for(let j=0;j<=rings;j++){
    const lat=(j/rings-.5)*Math.PI,depth=Math.sin(lat),radius=Math.max(0,Math.cos(lat))**.56;
    for(let i=0;i<columns;i++){
      const a=i*Math.PI*2/columns,c=Math.cos(a),s=Math.sin(a);
      const edge=(c**6+s**6)**(-1/6),x=.5*edge*c,y=.5*edge*s;
      const seam=1+.018*Math.exp(-((lat/.055)**2))-.015*Math.exp(-(((Math.abs(lat)-.12)/.07)**2));
      const gathers=.045*Math.sin(a*27+.6*Math.sin(a*9))*Math.abs(Math.sin(2*a))**4*Math.exp(-(((Math.abs(lat)-.38)/.24)**2));
      position.push(x*radius*seam,y*radius*seam,.5*depth*(1-gathers)+.012*Math.sin(3*a)*radius**4*Math.abs(depth));
      normal.push(0,0,0);uv.push(x*radius+.5,y*radius+.5);
    }
  }
  function face(a,b,c){
    indices.push(a,b,c);
    const ab=[0,1,2].map(k=>position[3*b+k]-position[3*a+k]),ac=[0,1,2].map(k=>position[3*c+k]-position[3*a+k]);
    const n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
    for(const vertex of [a,b,c])for(let k=0;k<3;k++)normal[vertex*3+k]+=n[k];
  }
  for(let j=0;j<rings;j++)for(let i=0;i<columns;i++){
    const a=j*columns+i,b=j*columns+(i+1)%columns;
    face(a,b,b+columns);face(a,b+columns,a+columns);
  }
  for(let i=0;i<normal.length;i+=3){
    const length=Math.hypot(normal[i],normal[i+1],normal[i+2]);
    if(length<1e-9){normal[i]=0;normal[i+1]=0;normal[i+2]=i<3*columns?-1:1;}
    else for(let k=0;k<3;k++)normal[i+k]/=length;
  }
  return [new Float32Array(position),new Float32Array(normal),new Float32Array(uv),new Uint16Array(indices)];
}
let geometry;
function appendGeometry(gltf,offset){
  geometry??=cushionGeometry();
  const ranges=[0,1,2].map(axis=>geometry[0].filter((_,i)=>i%3===axis));
  const ids=geometry.map((array,i)=>{
    const view=gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:array.byteLength,target:i===3?34963:34962})-1;
    const stride=[3,3,2,1][i];offset+=array.byteLength;
    return gltf.accessors.push({bufferView:view,componentType:i===3?5123:5126,count:array.length/stride,
      type:['VEC3','VEC3','VEC2','SCALAR'][i],...(i===0?{min:ranges.map(v=>Math.min(...v)),max:ranges.map(v=>Math.max(...v))}:{})})-1;
  });
  gltf.buffers[0].byteLength=offset;
  return {attributes:{POSITION:ids[0],NORMAL:ids[1],TEXCOORD_0:ids[2]},indices:ids[3]};
}
function bounds(node,part){
  const {min:a,max:b}=part.bounds_mm;
  return [[a[0],a[2],-b[1]],[b[0],b[2],-a[1]]].map(corner=>corner.map((n,i)=>n/1000*(node.scale?.[i]??1)+(node.translation?.[i]??0)));
}
export function appendPillows(gltf,parts,visible,settings,byteOffset){
  if(!settings?.count)return [];
  const nodes=new Map(visible.map(i=>[gltf.nodes[i].name,gltf.nodes[i]]));
  let primitive;
  const meshes=new Map();
  for(let i=0;i<settings.count;i++){
    const left=i%2===0,side=left?1:-1,inner=i>=2;
    const seat=nodes.get(left?'U02':'U03'),back=nodes.get(left?'U04':'U05');
    if(!seat||!back)continue;
    const [low,high]=bounds(seat,parts.get(seat.name)),[,backHigh]=bounds(back,parts.get(back.name));
    const span=high[0]-low[0],depth=high[2]-low[2];
    const width=Math.min(settings.size/1000,span*.49,depth*.76)*(inner?.91:1);
    const loft=width*.35,height=width*.92,lean=-.27,yaw=side*(inner?.10:.19),roll=-side*(inner?.055:.105);
    const [a,b,c]=[lean,yaw,roll].map(r=>Math.cos(r/2)),[x,y,z]=[lean,yaw,roll].map(r=>Math.sin(r/2));
    const rotation=[x*b*c+a*y*z,a*y*c-x*b*z,a*b*z+x*y*c,a*b*c-x*y*z];
    const offset=inner?Math.min(span-width*.53,width*1.50):width*.53;
    const translation=[left?low[0]+offset:high[0]-offset,high[1]+height*.49,backHigh[2]+loft*(inner?.90:.56)];
    const materialId=gltf.meshes[back.mesh].primitives[0].material;
    if(!meshes.has(materialId)){
      let material=materialId;
      if(settings.finish!=='match'){
        const tinted=structuredClone(gltf.materials[materialId]);tinted.name='Throw pillow · '+settings.finish;
        tinted.pbrMetallicRoughness.baseColorFactor=finishes[settings.finish];
        material=gltf.materials.push(tinted)-1;
      }
      primitive??=appendGeometry(gltf,byteOffset);
      meshes.set(materialId,gltf.meshes.push({name:'Sewn throw pillow',primitives:[{...primitive,material}]})-1);
    }
    visible.push(gltf.nodes.push({name:'Throw pillow '+(i+1),mesh:meshes.get(materialId),translation,rotation,
      scale:[width,height,loft],extras:{role:'decorative-pillow',seat:seat.name}})-1);
  }
  return primitive?geometry:[];
}

const copy={
  ar:['مخدات الزينة','إضافة مخدة','إزالة مخدة','مقاس المخدة (مم)','قماش المخدات','مطابق للظهر','زيتوني','طيني','فحمي','مخدات الزينة مضافة للمعاينة. حزمة التصنيع الأصلية تخص الكنبة وحدها.'],
  en:['Throw pillows','Add pillow','Remove pillow','Pillow size (mm)','Pillow upholstery','Match back cushion','Olive','Clay','Charcoal','Throw pillows are included in the preview. The original manufacturing package covers the sofa alone.'],
  tr:['Dekoratif yastıklar','Yastık ekle','Yastığı kaldır','Yastık ölçüsü (mm)','Yastık kumaşı','Sırt minderiyle eşleştir','Zeytin','Kil','Antrasit','Dekoratif yastıklar önizlemeye eklenir. Orijinal üretim paketi yalnızca kanepeyi kapsar.'],
  fr:['Coussins décoratifs','Ajouter un coussin','Retirer un coussin','Taille du coussin (mm)','Tissu des coussins','Assorti au dossier','Olive','Argile','Anthracite','Les coussins sont inclus dans l’aperçu. Le dossier de fabrication d’origine concerne le canapé seul.'],
  ru:['Декоративные подушки','Добавить подушку','Убрать подушку','Размер подушки (мм)','Обивка подушек','В тон спинке','Оливковый','Терракотовый','Угольный','Подушки включены в просмотр. Исходный производственный комплект относится только к дивану.']
};
export const pillowIssue=lang=>(copy[lang]||copy.en)[9];
export function pillowControls(lang,make,field,initial,change){
  const t=copy[lang]||copy.en,panel=make('details','cad-arc-fields');panel.dataset.arcPillows='';
  const state={count:0,size:400,finish:'match',...initial};
  const summary=make('summary','',t[0]),actions=make('div','cad-arc-part-tools'),settings=make('div','cad-sheet-settings');
  const add=make('button','cad-button',t[1]),remove=make('button','cad-button',t[2]),number=make('output');
  number.setAttribute('aria-live','polite');add.type=remove.type='button';
  add.dataset.arcPillowAdd='';remove.dataset.arcPillowRemove='';
  function refresh(){
    add.disabled=state.count>=4;remove.disabled=state.count===0;settings.hidden=!state.count;
    number.textContent=new Intl.NumberFormat(lang).format(state.count);summary.textContent=t[0]+' · '+number.textContent;
  }
  function update(next){if(change(next)){Object.assign(state,next);}refresh();size.value=state.size;finish.value=state.finish;}
  add.onclick=()=>update({...state,count:Math.min(4,state.count+1)});remove.onclick=()=>update({...state,count:Math.max(0,state.count-1)});
  const size=field(settings,t[3],'select'),finish=field(settings,t[4],'select');
  sizes.forEach(n=>{const o=make('option','',new Intl.NumberFormat(lang).format(n));o.value=n;size.append(o);});
  Object.keys(finishes).forEach((id,i)=>{const o=make('option','',t[5+i]);o.value=id;finish.append(o);});
  size.value=state.size;finish.value=state.finish;
  size.onchange=()=>update({...state,size:Number(size.value)});finish.onchange=()=>update({...state,finish:finish.value});
  panel.addEventListener('input',e=>e.stopPropagation());actions.append(add,number,remove);panel.append(summary,actions,settings);refresh();
  return panel;
}
