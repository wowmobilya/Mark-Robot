// Region keys refer to actual scene nodes. ARC face rules use its documented local
// Y-up mesh orientation. Unregistered models only expose their named mesh pieces.
const labels={
  all:['كامل الخامة','Entire material','Tüm malzeme','Tout le matériau','Весь материал'],
  inner:['الوجه الداخلي','Inner face','İç yüz','Face intérieure','Внутренняя сторона'],outer:['الوجه الخارجي','Outer face','Dış yüz','Face extérieure','Наружная сторона'],
  edge:['الحواف','Edge band','Kenar bandı','Bande périphérique','Боковина'],top:['الوجه العلوي','Top face','Üst yüz','Face supérieure','Верхняя сторона'],
  bottom:['الوجه السفلي','Bottom face','Alt yüz','Face inférieure','Нижняя сторона'],front:['واجهة المسند','Front face','Ön yüz','Face avant','Передняя сторона'],
  back:['خلف المسند','Rear face','Arka yüz','Face arrière','Задняя сторона'],
  U01:['غلاف الذراعين والظهر','Arm and back shell','Kol ve sırt gövdesi','Coque dossier et accoudoirs','Корпус спинки и подлокотников'],
  seat:['وسادة الجلوس','Seat cushion','Oturma minderi','Coussin d’assise','Подушка сиденья'],
  cushion:['وسادة الظهر','Back cushion','Sırt minderi','Coussin de dossier','Подушка спинки'],
  pillow:['مخدة زينة','Throw pillow','Dekoratif yastık','Coussin décoratif','Декоративная подушка'],
  U06:['اللوح الأمامي','Front apron','Ön döşeme paneli','Bandeau avant','Передняя панель']
};
const langs=['ar','en','tr','fr','ru'];
function tr(k,lang){return labels[k]?.[Math.max(0,langs.indexOf(lang))]||k;}
export {tr as fabricRegionLabel};
export async function readFabricDocument(file){
  const header=new DataView(await file.slice(0,20).arrayBuffer());
  const len=header.getUint32(12,true);
  if(header.getUint32(0,true)!==0x46546c67||len>file.size-20||len>32*1024*1024)throw Error('material');
  return JSON.parse(await file.slice(20,20+len).text());
}
export function sameFabricMaterial(doc,source,index){
  return index===source||doc.materials[index]?.extras?.markFabricBase===source;
}
export function fabricRegions(doc,index,lang='en'){
  const choices=[{id:'all',name:tr('all',lang)}];
  if(!doc)return choices;
  const names=new Set(doc.nodes.map(n=>n.name)),arc=['B01','B02','N03','T01','U01','U02','U03','U04','U05','U06'].every(id=>names.has(id));
  const active=new Set();
  function visit(i){if(active.has(i))return;active.add(i);for(const j of doc.nodes[i]?.children||[])visit(j);}
  for(const i of doc.scenes?.[doc.scene||0]?.nodes||[])visit(i);
  for(const i of active){
    const n=doc.nodes[i],m=doc.meshes?.[n.mesh];if(!m||!n.name||!m.primitives.some(p=>sameFabricMaterial(doc,index,p.material)))continue;
    const code=n.name,faces=arc&&code==='U01'?['inner','outer','edge']:arc&&/^U0[23]$/.test(code)?['top','bottom','edge']:arc&&/^U0[45]$/.test(code)?['front','back','edge']:[];
    let name=code;
    if(arc&&code==='U01'||arc&&code==='U06')name=tr(code,lang);
    else if(arc&&/^U0[23]$/.test(code))name=tr('seat',lang)+' '+(Number(code.slice(-1))-1);
    else if(arc&&/^U0[45]$/.test(code))name=tr('cushion',lang)+' '+(Number(code.slice(-1))-3);
    else if(n.extras?.role==='decorative-pillow')name=tr('pillow',lang)+' '+(code.match(/\d+$/)?.[0]||'');
    choices.push({id:'n'+i,name});
    for(const face of faces)if(m.primitives.some(p=>sameFabricMaterial(doc,index,p.material)&&(!p.extras?.markUpholsteryFace||p.extras.markUpholsteryFace===face)))
      choices.push({id:'n'+i+':'+face,name:name+' · '+tr(face,lang)});
  }
  return choices;
}
function classify(code,normal,center,seatCenter){
  const [nx,ny,nz]=normal;
  if(code==='U01'){
    if(Math.abs(ny)>.68)return 'edge';
    const dx=seatCenter[0]-center[0],dz=seatCenter[2]-center[2];
    return nx*dx+nz*dz>0?'inner':'outer';
  }
  if(/^U0[23]$/.test(code))return ny>.63?'top':ny<-.63?'bottom':'edge';
  return nz>.63?'front':nz<-.63?'back':'edge';
}
export function partitionArcFaces(doc,primitive,node,data,append,vectors){
  if(primitive.mode!==undefined&&primitive.mode!==4||primitive.extensions||primitive.targets)throw Error('uv');
  const positions=vectors(primitive.attributes.POSITION),acc=doc.accessors[primitive.indices],view=doc.bufferViews[acc?.bufferView];
  if(!acc||!view||view.buffer!==0||acc.sparse||view.extensions||![5121,5123,5125].includes(acc.componentType)||acc.count%3)throw Error('uv');
  const viewData=new DataView(data.buffer,data.byteOffset,data.byteLength),start=(view.byteOffset||0)+(acc.byteOffset||0),
    bytes=acc.componentType===5125?4:acc.componentType===5123?2:1;
  const at=i=>bytes===1?viewData.getUint8(start+i):bytes===2?viewData.getUint16(start+2*i,true):viewData.getUint32(start+4*i,true);
  const bounds=doc.accessors[primitive.attributes.POSITION],seatCenter=bounds.min.map((v,j)=>(v+bounds.max[j])/2);
  const buckets=new Map(),pt=i=>[0,1,2].map(axis=>positions.read(i,axis));
  for(let i=0;i<acc.count;i+=3){
    const tri=[at(i),at(i+1),at(i+2)],a=pt(tri[0]),b=pt(tri[1]),c=pt(tri[2]),u=b.map((n,j)=>n-a[j]),v=c.map((n,j)=>n-a[j]);
    const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...normal)||1;
    const key=classify(node.name,normal.map(n=>n/length),a.map((n,j)=>(n+b[j]+c[j])/3),seatCenter);
    if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(...tri);
  }
  return Array.from(buckets,([key,indices])=>{
    const Typed=bytes===4?Uint32Array:bytes===2?Uint16Array:Uint8Array,arr=new Typed(indices);
    const bufferView=append(new Uint8Array(arr.buffer));doc.bufferViews[bufferView].target=34963;
    const id=doc.accessors.push({bufferView,componentType:acc.componentType,count:indices.length,type:'SCALAR'})-1;
    return {...primitive,indices:id,extras:{...primitive.extras,markUpholsteryFace:key}};
  });
}

export function activeRegionFinish(doc,index,region='all'){
  if(!doc?.materials[index])return null;
  const nodeMatch=/^n(\d+)(?::(\w+))?$/.exec(region);
  const items=nodeMatch?[doc.nodes[Number(nodeMatch[1])]]:fabricRegions(doc,index).filter(r=>/^n\d+$/.test(r.id)).map(r=>doc.nodes[Number(r.id.slice(1))]);
  const used=new Set();
  for(const node of items){
    for(const p of doc.meshes[node?.mesh]?.primitives||[]){
      if(!sameFabricMaterial(doc,index,p.material)||nodeMatch?.[2]&&p.extras?.markUpholsteryFace&&p.extras.markUpholsteryFace!==nodeMatch[2])continue;
      used.add(p.material);
    }
  }
  if(!used.size)return null;
  const extras=Array.from(used,i=>doc.materials[i].extras||{}),first=extras[0];
  return extras.every(e=>e.markUpholstery===first.markUpholstery&&e.markDye===first.markDye&&e.markSupplierColor===first.markSupplierColor)?first:null;
}
