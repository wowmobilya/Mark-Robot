// The furniture remains in its original coordinates. Only the room grows for oversized objects.
const rooms = {
  nordic:  ['#e8e1d3','#bdb0a0','#8a9a8b','window'],
  loft:    ['#8b776a','#393738','#aa724e','brick'],
  coastal: ['#e1e8db','#779fa1','#b9b088','shutters'],
  gallery: ['#dbd6ca','#716b60','#995f42','art'],
  library: ['#78776b','#624634','#bda075','shelves'],
  japandi: ['#d8cdb9','#aa9b7b','#766946','screens']
};
const rgb = hex => [1,3,5].map(i => {
  const s=parseInt(hex.slice(i,i+2),16)/255;
  return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
});
export function furnishRoom(bytes, type, bounds, center, texture) {
  const palette=rooms[type];
  if(!palette) throw Error('Unknown room');
  const input=new DataView(bytes);
  const jsonSize=input.getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,jsonSize)));
  const binStart=20+jsonSize+8;
  const original=new Uint8Array(bytes,binStart,doc.buffers[0].byteLength);
  const chunks=[original]; let length=original.length;
  for(const key of ['bufferViews','accessors','meshes','nodes','materials','textures','images']) doc[key]??=[];
  function append(array){
    const pad=(4-length%4)%4;
    chunks.push(new Uint8Array(pad));length+=pad;
    const index=doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:array.byteLength})-1;
    chunks.push(new Uint8Array(array.buffer,array.byteOffset,array.byteLength));length+=array.byteLength;
    return index;
  }
  function attribute(values,size){
    const data=new Float32Array(values),lo=Array(size).fill(Infinity),hi=Array(size).fill(-Infinity);
    data.forEach((v,i)=>{const axis=i%size;lo[axis]=Math.min(lo[axis],v);hi[axis]=Math.max(hi[axis],v);});
    return doc.accessors.push({bufferView:append(data),componentType:5126,count:data.length/size,type:'VEC'+size,min:lo,max:hi})-1;
  }
  const pos=[],norm=[],uv=[];
  function face(normal,right,up) {
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      pos.push(...normal.map((n,i)=>n*.5+(u-.5)*right[i]+(v-.5)*up[i]));
      norm.push(...normal);uv.push(u,v);
    }
  }
  for(const sign of [-1,1]){
    face([sign,0,0],[0,0,-sign],[0,1,0]);face([0,sign,0],[1,0,0],[0,0,-sign]);face([0,0,sign],[sign,0,0],[0,1,0]);
  }
  const cube={POSITION:attribute(pos,3),NORMAL:attribute(norm,3),TEXCOORD_0:attribute(uv,2)};
  function embedTexture(bytes){
    return doc.textures.push({source:doc.images.push({mimeType:'image/jpeg',bufferView:append(bytes)})-1})-1;
  }
  const maps={};
  for(const [name,set] of Object.entries(texture.floor?texture:{floor:texture})){
    if(!set.color)continue;
    maps[name]={color:embedTexture(set.color),normal:set.normal?embedTexture(set.normal):undefined,
      arm:set.arm?embedTexture(set.arm):undefined,repeat:set.repeat??[2,2]};
  }
  // Project each face in metres. A surface keeps its weave, veins and grain at any room size.
  function metreUV(x,y,z,w,h,d,repeat,offset){
    const result=[];
    for(let k=0;k<pos.length;k+=3){
      const X=pos[k]*w+x,Y=pos[k+1]*h+y,Z=pos[k+2]*d+z;
      const [nx,ny,nz]=norm.slice(k,k+3);
      const u=nx?-nx*Z:ny?X:nz*X;
      const v=ny?-ny*Z:Y;
      result.push(u/repeat[0]+offset[0],v/repeat[1]+offset[1]);
    }
    return attribute(result,2);
  }
  const root={name:'Mark showroom · '+type,children:[],translation:[center.x,center.y-bounds.y/2,center.z]};
  const roomId=doc.nodes.push(root)-1;
  doc.scenes[doc.scene??0].nodes.push(roomId);
  const meshes=new Map(),materials=new Map();
  function block(name,x,y,z,w,h,d,color,options={}){
    const {surface,roughness=.78,normalScale=.55,tint,offset=[0,0]}=options;
    const map=maps[surface];
    const key=[color,surface,roughness,normalScale,tint,!!options.glow].join('/');
    if(!materials.has(key)){
      const albedo=map?(tint??[1,1,1]):rgb(color);
      const pbr={baseColorFactor:[...albedo,1],roughnessFactor:roughness,metallicFactor:0};
      const material={name:'Room · '+name,pbrMetallicRoughness:pbr};
      if(map){
        pbr.baseColorTexture={index:map.color};
        if(map.normal!==undefined)material.normalTexture={index:map.normal,scale:normalScale};
        if(map.arm!==undefined){
          pbr.metallicRoughnessTexture={index:map.arm};
          material.occlusionTexture={index:map.arm,strength:surface==='floor'?.12:.45};
        }
      }
      if(options.glow)material.emissiveFactor=rgb(color).map(c=>c*.65);
      materials.set(key,doc.materials.push(material)-1);
    }
    const meshKey=map?[key,x,y,z,w,h,d,...offset].join('/'):key;
    if(!meshes.has(meshKey)){
      const attributes=map?{...cube,TEXCOORD_0:metreUV(x,y,z,w,h,d,map.repeat,offset)}:cube;
      meshes.set(meshKey,doc.meshes.push({primitives:[{attributes,material:materials.get(key)}]})-1);
    }
    root.children.push(doc.nodes.push({name,mesh:meshes.get(meshKey),translation:[x,y,z],scale:[w,h,d]})-1);
  }
  const [wall,trim,accent,feature]=palette;
  const w=Math.max(5.4,bounds.x+2.3),d=Math.max(4.4,bounds.z+2.4),h=Math.max(2.85,bounds.y+.68);
  const back=-d/2,left=-w/2;
  block('Subfloor',0,-.08,0,w,.14,d,'#938e86');
  const rows=Math.min(12,Math.ceil(d/.95)),columns=Math.min(12,Math.ceil(w/1.45));
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
    block('Floor',left+(c+.5)*w/columns,-.008,back+(r+.5)*d/rows,w/columns-.002,.016,d/rows-.002,'#dfdcd6',
      {surface:'floor',roughness:.28,normalScale:.07,offset:[(c*7+r*3)%11/11,(r*5+c*2)%7/7]});
  }
  const plaster={surface:'wall',roughness:.94,normalScale:.58,tint:rgb(wall).map(c=>.32+.68*c)};
  block('Plaster',0,h/2,back-.055,w,h,.11,wall,plaster);
  block('Side wall',left-.055,h/2,0,.11,h,d,wall,plaster);
  block('Skirting',0,.065,back+.014,w,.13,.028,trim);
  block('Side skirting',left+.014,.065,0,.028,.13,d,trim);
  const gallery=type==='gallery';
  const span=w*(gallery?.23:.44),wx=w*(gallery?.32:-.19),wy=h*(gallery?.51:.60),winH=h*(gallery?.86:.49);
  block('Window reveal',wx,wy,back+.025,span+.11,winH+.11,.055,trim);
  block('Daylight',wx,wy,back+.063,span,winH,.025,'#d6e8e7',{glow:true});
  for(let i=1;i<4;i++)block('Window mullion',wx+span*(i/4-.5),wy,back+.09,.025,winH,.04,trim);
  block('Transom',wx,wy+.09,back+.09,span,.025,.04,trim);
  block('Window sill',wx,wy-winH/2-.05,back+.10,span+.20,.07,.24,trim);
  if(feature==='brick'){
    for(let j=0;j<15;j++)for(let i=0;i<9;i++)block('Brick',left+.016,(j+.5)*h/15,back+(i+.5+(j%2)*.22)*d/9,.034,h/15-.018,d/9-.026,j%3?'#9a7967':'#927260');
  }else if(feature==='screens'||feature==='shutters'){
    for(let i=0;i<23;i++)block('Timber screen',left+.06,h*.51,back+.1+i*d/24,.08,h*.89,.037,trim);
  }else if(feature==='shelves'){
    for(let j=0;j<5;j++){
      const sy=.36+j*.48;
      block('Library shelf',left+.18,sy,0,.36,.055,d*.83,trim,{surface:'wood',roughness:.65,normalScale:.36});
      for(let i=0;i<22;i++){const bh=.18+(i*17%9)*.018;block('Book',left+.16,sy+.028+bh/2,-d*.36+i*d*.032,.23,bh,.04+(i%4)*.006,[accent,'#7a6659','#a59c87','#596768'][i%4]);}
    }
  }else {
    for(let i=0;i<3;i++){
      const z=(i-1)*d*.23;
      block('Oak frame',left+.035,h*.61,z,.07,h*.38,d*.17,trim);
      block('Art mat',left+.074,h*.61,z,.012,h*.35,d*.15,'#eee7dc');
      block('Artwork',left+.082,h*(.60+i*.012),z,.013,h*(.17+i*.022),d*.085,[accent,'#a98665','#797f74'][i]);
    }
  }
  // Place furniture accents behind and to the side of the original product footprint.
  const sx=w*.32,sz=back+.30;
  if(!gallery){
  block('Console top',sx,.77,sz,w*.22,.07,.42,trim,{surface:'wood',roughness:.65,normalScale:.36});
  for(const f of [-1,1])block('Console leg',sx+f*w*.088,.375,sz,.045,.75,.32,trim);
  block('Lamp base',sx,.84,sz,.19,.075,.18,accent);
  block('Lamp stem',sx,1.02,sz,.026,.34,.026,trim);
  block('Linen shade',sx,1.26,sz,.37,.30,.29,'#e4d8c2',{glow:true});
  block('Wall panel',sx,h*.67,back+.028,w*.21,h*.35,.052,trim);
  block('Wall panel linen',sx,h*.67,back+.061,w*.20,h*.33,.016,accent);
  }
  // Furnish the clear strips around the product. All dimensions below are metres.
  const furnishingMeshes=new Map(), furnishingMaterials=new Map();
  function furnishingMesh(key,color,positions,normals,roughness=.8){
    const materialKey=color+'/'+roughness;
    if(!furnishingMaterials.has(materialKey)){
      furnishingMaterials.set(materialKey,doc.materials.push({name:'Showroom · '+key,doubleSided:true,
        pbrMetallicRoughness:{baseColorFactor:[...rgb(color),1],metallicFactor:0,roughnessFactor:roughness}})-1);
    }
    return doc.meshes.push({name:key,primitives:[{attributes:{POSITION:attribute(positions,3),NORMAL:attribute(normals,3)},
      material:furnishingMaterials.get(materialKey)}]})-1;
  }
  function curved(key,color,point,normal,steps,rings,roughness){
    const id=key+color;
    if(furnishingMeshes.has(id))return furnishingMeshes.get(id);
    const p=[],n=[];
    for(let i=0;i<steps;i++)for(let j=0;j<rings;j++){
      for(const [a,b] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]]){
        const s=(i+a)/steps,v=(j+b)/rings;
        p.push(...point(s,v));n.push(...normal(s,v,j));
      }
    }
    const mesh=furnishingMesh(key,color,p,n,roughness);
    furnishingMeshes.set(id,mesh);return mesh;
  }
  function radial(key,color,profile,roughness){
    const at=v=>profile[Math.round(v*(profile.length-1))];
    return curved(key,color,(s,v)=>{
      const [radius,y]=at(v),a=s*Math.PI*2;return [radius*Math.cos(a),y,radius*Math.sin(a)];
    },(s,_v,j)=>{
      const [r0,y0]=profile[j],[r1,y1]=profile[j+1],dy=y1-y0,dr=r1-r0,len=Math.hypot(dy,dr);
      return [dy*Math.cos(s*2*Math.PI)/len,-dr/len,dy*Math.sin(s*2*Math.PI)/len];
    },32,profile.length-1,roughness);
  }
  function place(name,mesh,translation,scale=[1,1,1],turn=0,parent=root){
    const node={name,mesh,translation,scale};
    if(turn)node.rotation=[0,Math.sin(turn/2),0,Math.cos(turn/2)];
    parent.children.push(doc.nodes.push(node)-1);
  }
  const pale=['nordic','coastal','japandi'].includes(type);
  const ceramic=pale?'#ded7c6':'#9d7c67', timber=pale?'#916e4d':'#584235';
  const rug=gallery?'#d0c7b7':pale?'#c5b69b':'#938a7c',seam=gallery?'#bcb5a8':pale?'#a79a85':'#786e64';
  const tableZ=bounds.z/2+.61,tableX=-Math.min(w*.07,.52);
  const rugWidth=Math.min(w-.45,Math.max(2.25,bounds.x+(gallery?1.5:.38))),rugDepth=gallery?2.0:.99;
  const rugZ=gallery?tableZ-.42:tableZ;
  block('Handwoven runner',0,.003,rugZ,rugWidth,.006,rugDepth,rug,{surface:'rug',roughness:.96,normalScale:.70});
  for(const sign of [-1,1]){
    block('Woven border',0,.0068,rugZ+sign*(rugDepth/2-.048),rugWidth-.10,.0012,.012,seam);
    block('Woven border',sign*(rugWidth/2-.048),.0068,rugZ,.012,.0012,rugDepth-.10,seam);
  }
  const slab=radial('Soft-edged top',type==='gallery'?'#d8cdb7':timber,
    [[0,0],[.94,0],[.985,.12],[1,.34],[1,.75],[.987,.95],[.958,1],[0,1]],.45);
  const foot=radial('Tapered pedestal',timber,[[0,0],[1,0],[1,.06],[.77,.89],[.80,1],[0,1]],.65);
  place('Oval coffee table',slab,[tableX,.323,tableZ],[.66,.042,.31],-.13);
  for(const side of [-1,1])place('Twin turned pedestal',foot,[tableX+side*.30,.008,tableZ],[.105,.316,.135]);
  const vase=radial('Stoneware bud vase',ceramic,[[0,0],[.62,0],[.82,.10],[1,.36],[.90,.57],[.41,.83],[.37,.96],[.44,1],[.28,1],[.25,.90]],.44);
  place('Hand-thrown vase',vase,[tableX-.31,.365,tableZ],[.070,.175,.070]);
  const saucer=radial('Shallow stoneware dish',accent,[[0,0],[.60,0],[1,.75],[.995,1],[.92,1],[.52,.35],[0,.30]],.48);
  place('Low bowl',saucer,[tableX+.21,.365,tableZ+.04],[.108,.039,.108]);

  const pot=radial('Planter',ceramic,[[0,0],[.70,0],[.78,.035],[1,.94],[1,1],[.91,1],[.88,.88]],.77);
  const plantX=left+.48,plantZ=back+.49;
  place('Floor planter',pot,[plantX,0,plantZ],[.18,.35,.18]);
  const stem=radial('Botanical stem','#695846',[[0,0],[1,0],[.58,1],[0,1]]);
  place('Indoor tree stem',stem,[plantX,.29,plantZ],[.011,.86,.011]);
  for(let i=0;i<22;i++){
    const tint=['#4f6947','#647d53','#71865d','#61774b'][i%4];
    const leaf=curved('Arching leaf',tint,(s,v)=>{
      const side=2*v-1,spread=Math.sin(s*Math.PI);
      return [side*.068*spread,.14*Math.sin(s*Math.PI)-.059*s-.018*Math.abs(side)*spread,.34*s];
    },(_s,v)=>{const a=(v-.5)*.80;return [Math.sin(a),Math.cos(a),0];},10,2);
    const scale=.72+(i%5)*.10,angle=i*2.39996;
    place('Leaf',leaf,[plantX,.40+i*.034,plantZ],[scale,scale,scale],angle);
  }
  if(gallery||['nordic','coastal','japandi'].includes(type)){
    const folds=curved('Linen drapery','#e4ddcf',(s,v)=>{
      const wave=Math.cos(s*Math.PI*10);
      return [(s-.5)*(.85+.15*(1-v)),v+.007*(1-v)*wave,.050*wave+.008*Math.sin(v*Math.PI)];
    },s=>{const nx=.050*Math.PI*10*Math.sin(s*Math.PI*10),l=Math.hypot(nx,1);return [nx/l,0,1/l];},36,4);
    for(const side of [-1,1])place('Window linen',folds,[wx+side*(span/2-.01),.13,back+.21],[gallery?.53:.35,h*(gallery?.91:.79),1]);
  }
  if(gallery){
    const charcoal='#34312e',oiledOak='#8e7157',warmLED='#ffe4b4';
    const cabinetX=-.07*w,cabinetWidth=w*.45,z=back+.17;
    block('Smoked oak library',cabinetX,h*.44,z,cabinetWidth,h*.87,.18,charcoal);
    for(const side of [-1,1])block('Library upright',cabinetX+side*cabinetWidth*.49,h*.44,z+.09,.045,h*.87,.20,charcoal);
    for(let i=0;i<4;i++){
      const level=.82+i*.41;
      block('Smoked oak shelf',cabinetX,level,z+.14,cabinetWidth-.05,.045,.29,charcoal);
      block('Shelf light',cabinetX,level-.032,z+.122,cabinetWidth-.15,.013,.014,warmLED,{glow:true});
      if(i!==1)place('Gallery vessel',vase,[cabinetX+(i%2?.36:-.39),level+.024,z+.15],[.058,.17,.058]);
    }
    for(let i=0;i<3;i++)block('Walnut credenza front',cabinetX+(i-1)*cabinetWidth/3,.31,z+.14,cabinetWidth/3-.009,.59,.22,oiledOak,{surface:'wood',roughness:.65,normalScale:.36});
    block('Ceiling perimeter',0,h-.05,back+.13,w,.095,.38,oiledOak);
    block('Cove light',0,h-.10,back+.22,w-.07,.015,.018,warmLED,{glow:true});
    const roundTop=radial('Dark nest table','#493c32',[[0,0],[.95,0],[1,.25],[1,.75],[.97,1],[0,1]],.38);
    place('Round nesting table',roundTop,[tableX+.76,.403,tableZ-.07],[.325,.030,.325]);
    place('Nest table stem',foot,[tableX+.76,.027,tableZ-.07],[.034,.376,.034]);
    place('Nest table base',roundTop,[tableX+.76,.006,tableZ-.07],[.16,.023,.16]);
    function monograph(x,y,z,width,depth,cloth){
      block('Book lower cover',x,y+.0015,z,width,.003,depth,cloth);
      block('Fine paper pages',x,y+.012,z,width-.005,.018,depth-.004,'#e6dfce');
      block('Book upper cover',x,y+.023,z,width,.004,depth,cloth);
      block('Bound book spine',x-width/2+.004,y+.012,z,.008,.024,depth,cloth);
    }
    monograph(tableX+.026,.365,tableZ-.035,.234,.144,'#9f8561');
    monograph(tableX+.012,.390,tableZ-.029,.199,.119,'#625d55');
    monograph(cabinetX-.43,1.662,z+.155,.222,.136,'#917563');
    monograph(cabinetX-.40,1.687,z+.15,.18,.12,'#d8cdb7');
    const tumbler=radial('Cut glass tumbler','#bdd0ce',[[0,0],[.82,0],[.90,.09],[1,.94],[.98,1],[.90,1],[.82,.18],[0,.16]],.14);
    const glass=doc.materials[doc.meshes[tumbler].primitives[0].material];
    glass.alphaMode='BLEND';glass.pbrMetallicRoughness.baseColorFactor[3]=.36;
    place('Water glass',tumbler,[tableX+.68,.434,tableZ-.095],[.038,.092,.038]);
    for(let i=0;i<3;i++){
      const fruit=radial('Fresh stone fruit',['#a03e37','#dba552','#ca653b'][i],[[0,0],[.62,.06],[.94,.29],[1,.58],[.79,.86],[.34,1],[0,.92]],.50);
      place('Fresh plum',fruit,[tableX+.19+(i%2)*.062,.384+(i===2?.015:0),tableZ+.021+(i===2?.058:0)],[.034,.056,.035]);
    }
  }
  doc.buffers[0].byteLength=length;
  const json=new TextEncoder().encode(JSON.stringify(doc)),jp=(json.byteLength+3)&~3,bp=(length+3)&~3;
  const result=new Uint8Array(28+jp+bp),out=new DataView(result.buffer);
  [0x46546c67,2,result.length,jp,0x4e4f534a].forEach((v,i)=>out.setUint32(i*4,v,true));
  result.fill(32,20,20+jp);result.set(json,20);out.setUint32(20+jp,bp,true);out.setUint32(24+jp,0x004e4942,true);
  let cursor=28+jp;for(const chunk of chunks){result.set(chunk,cursor);cursor+=chunk.length;}
  return new Blob([result],{type:'model/gltf-binary'});
}
