// Add visual companions only for the two authored two-seat assemblies. All lengths are metres.
// Each new seat uses the original cushion, back, feet and finish. Only the central rails and
// upholstered shell change span; the arms, trim outside the seat span and the source stay intact.
const arcParts='B01 B02 B03 B04 B05 B06 N01 N02 N03 T01 T02 T03 U01 U02 U03 U04 U05 U06 U07'.split(' ');
const clean=name=>String(name||'').replaceAll('_',' ').replace(/\./g,'').toLowerCase();
export function matchingFamily(doc){
  if(!doc?.nodes || doc.skins?.length || doc.animations?.length)return '';
  const nodes=doc.nodes.filter(n=>Number.isInteger(n.mesh));
  if(nodes.length===19&&arcParts.every(id=>nodes.some(n=>n.name===id)))return 'arc';
  return nodes.length===22&&['angled back cushion','curved arm','loose seat cushion','upholstered base','back rail','recessed walnut rail','tapered walnut foot'].every(name=>nodes.some(n=>clean(n.name)===name))?'linen':'';
}
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function simpleGroup(n){
  return n.mesh!==undefined||(!n.translation&&!n.rotation&&!n.scale&&(!n.matrix||n.matrix.every((v,i)=>Math.abs(v-identity[i])<1e-6)));
}
function sourceX(n){return n.matrix?.[12]??n.translation?.[0]??0;}
function floatView(doc,bytes,index){
  const a=doc.accessors[index],view=doc.bufferViews[a.bufferView];
  if(a.componentType!==5126||a.type!=='VEC3'||a.sparse||!view)throw Error('Unsupported seat geometry');
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),offset=(view.byteOffset||0)+(a.byteOffset||0),stride=view.byteStride||12;
  const result=new Float32Array(a.count*3);
  for(let i=0;i<a.count;i++)for(let k=0;k<3;k++)result[3*i+k]=data.getFloat32(offset+i*stride+4*k,true);
  return result;
}
export function extendMatchingSet(doc,bytes,append,selection,bounds,center){
  if(!['chair','triple','both'].includes(selection))return {bounds,center};
  const family=matchingFamily(doc);
  if(!family||!doc.nodes.every(simpleGroup))throw Error('Unsupported companion model');
  const original=doc.nodes.filter(n=>Number.isInteger(n.mesh));
  const root=doc.scenes[doc.scene??0].nodes;
  function limits(n){
    const primitive=doc.meshes[n.mesh].primitives[0],a=doc.accessors[primitive.attributes.POSITION];
    return [a.min[0]+sourceX(n),a.max[0]+sourceX(n)];
  }
  function mid(n){const [l,r]=limits(n);return (l+r)/2;}
  const seats=original.filter(n=>family==='arc'?['U02','U03'].includes(n.name):/^loose seat cushion(?:001)?$/.test(clean(n.name))).sort((a,b)=>mid(a)-mid(b));
  if(seats.length!==2)throw Error('Expected two removable seat cushions');
  const pitch=mid(seats[1])-mid(seats[0]),originX=(mid(seats[1])+mid(seats[0]))/2;
  if(!(pitch>.22&&pitch<2.4))throw Error('Unsupported seat span');
  const dims={minX:center.x-bounds.x/2,maxX:center.x+bounds.x/2,minZ:center.z-bounds.z/2,maxZ:center.z+bounds.z/2};
  function group(name,children,translation,rotation){
    const node={name,children,translation};if(rotation)node.rotation=rotation;
    return doc.nodes.push(node)-1;
  }
  function copyNode(n,mesh=n.mesh){
    const {children,...copy}=n;return doc.nodes.push({...copy,mesh})-1;
  }
  function vec3(array){
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<array.length;i++){const j=i%3;min[j]=Math.min(min[j],array[i]);max[j]=Math.max(max[j],array[i]);}
    return doc.accessors.push({bufferView:append(array),componentType:5126,type:'VEC3',count:array.length/3,min,max})-1;
  }
  function spanMesh(n,delta){
    // All span-bearing authored meshes use unrotated, unit local axes.
    if(n.rotation||n.scale?.some(v=>Math.abs(v-1)>1e-6)||n.matrix?.slice(0,12).some((v,i)=>Math.abs(v-identity[i])>1e-6))throw Error('Unsupported rail transform');
    const mesh=doc.meshes[n.mesh];
    const primitives=mesh.primitives.map(p=>{
      const positions=floatView(doc,bytes,p.attributes.POSITION),normals=p.attributes.NORMAL===undefined?null:floatView(doc,bytes,p.attributes.NORMAL);
      for(let i=0;i<positions.length;i+=3){
        const x=positions[i]+sourceX(n)-originX;
        positions[i]+=delta*Math.max(-.5,Math.min(.5,x/(2*pitch)));
        if(normals&&Math.abs(x)<pitch){
          const nx=normals[i]/(1+delta/(2*pitch)),len=Math.hypot(nx,normals[i+1],normals[i+2])||1;
          normals[i]=nx/len;normals[i+1]/=len;normals[i+2]/=len;
        }
      }
      const attributes={...p.attributes,POSITION:vec3(positions)};
      if(normals)attributes.NORMAL=vec3(normals);
      return {...p,attributes};
    });
    return doc.meshes.push({...mesh,primitives})-1;
  }
  for(const count of selection==='both'?[1,3]:selection==='chair'?[1]:[3]){
    const delta=(count-2)*pitch,children=[];
    for(const n of original){
      const name=clean(n.name),x=mid(n);
      const cushion=family==='arc'?/^u0[2-5]$/.test(name):/^(loose seat cushion|angled back cushion)/.test(name);
      const sidePart=family==='arc'?/^(b0[1-6]|t0[23])$/.test(name):/^(curved arm|tapered walnut foot)/.test(name);
      if(cushion){
        // Keep the right cushion's own geometry and finish on the third seat.
        for(let i=0;i<count;i++){
          if((x>originX)!==(count===3&&i===2))continue;
          children.push(group('Seat module '+(i+1),[copyNode(n)],[originX+(i-(count-1)/2)*pitch-x,0,0]));
        }
      }else if(sidePart){
        const central=Math.abs(x-originX)<pitch*.12;
        if(count===1&&central)continue;
        children.push(group('Repositioned end',[copyNode(n)],[central?0:Math.sign(x-originX)*delta/2,0,0]));
      }else children.push(copyNode(n,spanMesh(n,delta)));
    }
    const side=count===1?1:-1;
    const ax=center.x+side*(bounds.x/2+.65+bounds.z/2),az=center.z+.15;
    const w=bounds.x+delta;
    // Turn companions inward. Translate the source centre to the origin before rotating.
    const pivot=group('Seat frame',children,[-center.x,0,-center.z]);
    root.push(group(count===1?'Matching armchair':'Matching three-seater',[pivot],[ax,0,az],[0,-side*Math.SQRT1_2,0,Math.SQRT1_2]));
    dims.minX=Math.min(dims.minX,ax-bounds.z/2);dims.maxX=Math.max(dims.maxX,ax+bounds.z/2);
    dims.minZ=Math.min(dims.minZ,az-w/2);dims.maxZ=Math.max(dims.maxZ,az+w/2);
  }
  return {bounds:{x:dims.maxX-dims.minX,y:bounds.y,z:dims.maxZ-dims.minZ},center:{x:(dims.maxX+dims.minX)/2,y:center.y,z:(dims.maxZ+dims.minZ)/2}};
}

const words={
  ar:['تكوين طقم العرض','الموديل وحده','إضافة كرسي مفرد مطابق','إضافة كنبة ثلاثية مطابقة','إضافة الثلاثية والكرسي المفرد'],
  en:['Showroom seating set','Original model only','Add matching armchair','Add matching three-seater','Add three-seater and armchair'],
  tr:['Sergi oturma takımı','Yalnızca orijinal model','Uyumlu berjer ekle','Uyumlu üçlü kanepe ekle','Üçlü kanepe ve berjer ekle'],
  fr:['Composition du salon','Modèle d’origine seul','Ajouter le fauteuil assorti','Ajouter le canapé trois places','Ajouter le trois places et le fauteuil'],
  ru:['Комплект для комнаты','Только исходная модель','Добавить кресло той же серии','Добавить трёхместный диван','Добавить диван и кресло']
};
export function mountMatchingSet(picker,refresh){
  const wrap=document.createElement('label'),select=document.createElement('select'),copy=words[document.documentElement.lang]||words.ar;
  wrap.textContent=copy[0];wrap.hidden=true;select.id='showroom-set';wrap.htmlFor=select.id;
  for(const [i,value] of ['','chair','triple','both'].entries())select.add(new Option(copy[i+1],value));
  wrap.append(select);picker.after(wrap);
  const guest=new URL(location.href).searchParams.get('guest')==='1';
  select.addEventListener('change',()=>{if(!wrap.hidden&&picker.value)void refresh();});
  return {
    reset(){wrap.hidden=true;select.value='';},
    update(viewer){wrap.hidden=guest||!matchingFamily(viewer?.originalGltfJson);if(wrap.hidden)select.value='';},
    get value(){return wrap.hidden?'':select.value;}
  };
}
