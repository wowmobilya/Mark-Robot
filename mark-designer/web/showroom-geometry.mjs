import {extendMatchingSet} from './showroom-set.mjs?v=512';
// The furniture remains in its original coordinates. Only the room grows for oversized objects.
const rooms = {
  nordic:  ['#e8e1d3','#bdb0a0','#8a9a8b','window'],
  loft:    ['#8b776a','#393738','#aa724e','brick'],
  coastal: ['#e1e8db','#779fa1','#b9b088','shutters'],
  gallery: ['#dbd6ca','#716b60','#995f42','art'],
  library: ['#78776b','#624634','#bda075','shelves'],
  japandi: ['#d8cdb9','#aa9b7b','#766946','screens'],
  studio:  ['#e9e6de','#dad5cb','#ddd8cf','plain']
};
const rgb = hex => [1,3,5].map(i => {
  const s=parseInt(hex.slice(i,i+2),16)/255;
  return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
});
export function furnishRoom(bytes, type, bounds, center, texture, setLayout) {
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
  // Only these nodes belonged to the selected design before the room and matching set were appended.
  const scene=doc.scenes[doc.scene??0];
  scene.extras={...scene.extras,markShowroomProductNodes:doc.nodes.length};
  if(setLayout?.selection){
    const frame=extendMatchingSet(doc,original,append,setLayout.selection,bounds,center);
    bounds=frame.bounds;center=frame.center;setLayout.frame=frame;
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
    if(!set.color||(type==='studio'&&!['floor','wall'].includes(name)))continue;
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
  if(type==='studio')return serialize();
  block('Skirting',0,.065,back+.014,w,.13,.028,trim);
  block('Side skirting',left+.014,.065,0,.028,.13,d,trim);
  const gallery=type==='gallery';
  const openings={
    nordic:[.43,-.18,.58,.58,2],loft:[.57,-.12,.58,.71,5],coastal:[.68,-.07,.54,.73,3],
    gallery:[.23,.32,.51,.86,4],library:[.23,.28,.58,.50,2],japandi:[.48,-.14,.54,.75,5]
  };
  const [widthShare,windowX,windowY,heightShare,mullions]=openings[type];
  const span=w*widthShare,wx=w*windowX,wy=h*windowY,winH=h*heightShare;
  block('Window reveal',wx,wy,back+.025,span+.11,winH+.11,.055,trim);
  block('Daylight',wx,wy,back+.063,span,winH,.025,'#d6e8e7',{glow:true});
  for(let i=1;i<mullions;i++)block('Window mullion',wx+span*(i/mullions-.5),wy,back+.09,.025,winH,.04,trim);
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
  const oak={surface:'wood',roughness:.68,normalScale:.24};
  if(type==='nordic'){
    block('Floating oak sideboard',sx,.64,sz,1.32,.38,.40,'#a7835c',oak);
    for(let i=0;i<22;i++)block('Fluted cabinet face',sx-.62+i*.058,.64,sz+.212,.031,.35,.026,'#aa926e');
  }else if(type==='loft'){
    for(const x of [sx-.57,sx+.57])block('Powder-coated shelving post',x,1.17,sz,.035,2.34,.22,'#504944');
    for(const y of [.49,1.05,1.61,2.15])block('Steel shelving',sx,y,sz,1.18,.035,.31,'#4b4842');
    block('Foundry lintel',0,h-.075,back+.17,w,.15,.27,'#484642');
    for(const y of [wy-winH*.24,wy+winH*.24])block('Factory crossbar',wx,y,back+.099,span,.029,.035,'#4e4b45');
  }else if(type==='coastal'){
    block('Limestone display ledge',wx,wy-winH/2-.075,back+.18,span+.26,.092,.32,'#e1d5c0');
    for(const x of [wx-span*.35,wx+span*.35])block('Ledge bracket',x,wy-winH/2-.21,back+.105,.085,.22,.16,'#d1c8b7');
  }else if(type==='library'){
    const bx=-w*.15;
    block('Walnut reading alcove',bx,1.12,back+.13,w*.54,2.24,.21,'#584a40');
    for(const x of [bx-w*.27,bx,bx+w*.27])block('Alcove stile',x,1.13,back+.22,.05,2.26,.25,'#675140',oak);
    for(const y of [.54,.98,1.42,1.86,2.26])block('Alcove shelf',bx,y,back+.24,w*.55,.042,.31,'#735845',oak);
    for(let j=0;j<3;j++)for(let i=0;i<6;i++){
      const x=bx+(j%2?-.83:.33)+i*.071,hb=.17+((i+3*j)*13%9)*.011;
      block('Clothbound volume',x,.56+j*.44+hb/2,back+.32,.05,hb,.16,['#6a7264','#9b765e','#c4b395'][i%3]);
    }
  }else if(type==='japandi'){
    for(let i=1;i<5;i++)block('Shoji lattice',wx,wy-winH/2+i*winH/5,back+.102,span,.020,.037,'#a38d66');
    block('Tokonoma display plinth',sx,.14,sz,1.12,.28,.49,'#aa997c',oak);
    block('Recessed plaster niche',sx,1.13,back+.023,1.10,1.63,.045,'#bca98d');
    block('Hanging scroll',sx,1.26,back+.053,.29,.89,.017,'#ded4b7');
    for(const y of [.80,1.72])block('Scroll dowel',sx,y,back+.073,.34,.019,.021,'#665644');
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
  const tables={
    nordic:[-.26,.56,1.48,.86],loft:[.16,.67,1.27,.60],coastal:[-.20,.63,1.43,.78],
    gallery:[-Math.min(w*.07,.52),.61,2.0,1.50],library:[.11,.63,1.50,1.02],japandi:[-.34,.55,1.22,.69]
  };
  const [tableX,gap,rugDepth,rugExtra]=tables[type],tableZ=bounds.z/2+gap;
  const rugWidth=Math.min(w-.45,Math.max(2.25,bounds.x+rugExtra));
  const rugZ=tableZ-(rugDepth-.99)*.43;
  block('Handwoven runner',0,.003,rugZ,rugWidth,.006,rugDepth,rug,{surface:'rug',roughness:.96,normalScale:.70});
  for(const sign of [-1,1]){
    block('Woven border',0,.0068,rugZ+sign*(rugDepth/2-.048),rugWidth-.10,.0012,.012,seam);
    block('Woven border',sign*(rugWidth/2-.048),.0068,rugZ,.012,.0012,rugDepth-.10,seam);
  }
  const slab=radial('Soft-edged top',type==='gallery'?'#d8cdb7':timber,
    [[0,0],[.94,0],[.985,.12],[1,.34],[1,.75],[.987,.95],[.958,1],[0,1]],.45);
  const foot=radial('Tapered pedestal',timber,[[0,0],[1,0],[1,.06],[.77,.89],[.80,1],[0,1]],.65);
  if(gallery||type==='nordic'){
    place('Oval coffee table',slab,[tableX,.323,tableZ],[.66,.042,.31],-.13);
    for(const side of [-1,1])place('Twin turned pedestal',foot,[tableX+side*.30,.008,tableZ],[.105,.316,.135]);
  }else if(type==='loft'){
    block('Oak worktable slab',tableX,.337,tableZ,1.13,.056,.52,'#907254',oak);
    for(const x of [tableX-.43,tableX+.43]){
      for(const z of [tableZ-.20,tableZ+.20])block('Black steel leg',x,.168,z,.028,.32,.028,'#3c3936');
      block('Steel sled runner',x,.02,tableZ,.036,.026,.43,'#3c3936');
    }
  }else if(type==='coastal'){
    place('Round whitewashed tray',slab,[tableX,.329,tableZ],[.47,.036,.47]);
    for(let i=0;i<12;i++){const a=i*Math.PI/6;place('Reeded drum',foot,[tableX+.205*Math.cos(a),.008,tableZ+.205*Math.sin(a)],[.058,.322,.058]);}
  }else if(type==='library'){
    block('Square library table',tableX,.343,tableZ,.87,.044,.59,'#785c45',oak);
    block('Lower book shelf',tableX,.12,tableZ,.80,.025,.51,'#614d41',oak);
    for(const x of [-.36,.36])for(const z of [-.22,.22])block('Square tapered table foot',tableX+x,.168,tableZ+z,.043,.32,.043,'#675140');
  }else{
    block('Low ash tea table',tableX,.288,tableZ,1.18,.055,.49,'#ac9775',oak);
    block('Offset stone support',tableX-.30,.131,tableZ,.21,.25,.36,'#a49d8b');
    block('Ash blade foot',tableX+.34,.131,tableZ,.082,.25,.43,'#a38c6b',oak);
  }
  const vase=radial('Stoneware bud vase',ceramic,[[0,0],[.62,0],[.82,.10],[1,.36],[.90,.57],[.41,.83],[.37,.96],[.44,1],[.28,1],[.25,.90]],.44);
  const topHeight=type==='japandi'?.3155:.365;
  place('Hand-thrown vase',vase,[tableX-.28,topHeight,tableZ],[.070,.175,.070]);
  const saucer=radial('Shallow stoneware dish',accent,[[0,0],[.60,0],[1,.75],[.995,1],[.92,1],[.52,.35],[0,.30]],.48);
  place('Low bowl',saucer,[tableX+.21,topHeight,tableZ+.04],[.108,.039,.108]);
  if(type==='nordic'||type==='loft'||type==='coastal'){
    const baked=type==='nordic'?'#dedace':type==='loft'?'#484946':'#c7ac82';
    const shade=radial('Pendant shade',baked,[[.90,.04],[.99,0],[1,.08],[.94,.33],[.71,.66],[.33,.93],[.12,1]],.65);
    const heights=type==='loft'?[1.95,2.18]:[2.04];
    heights.forEach((y,i)=>{
      const x=type==='coastal'?-.30*w:sx-.36+i*.43,z=back+.61;
      block('Pendant cord',x,(h+y+.29)/2,z,.009,Math.max(.02,h-y-.29),.009,'#554f46');
      const radius=type==='coastal'?.36:type==='nordic'?.29:.18;
      place('Suspended shade',shade,[x,y,z],[radius,.29,radius]);
      if(type==='coastal'){
        for(let j=1;j<=5;j++)place('Woven pendant band',shade,[x,y+j*.028,z],[radius*(1-.05*j),.009,radius*(1-.05*j)]);
      }
    });
  }else if(type==='japandi'){
    const lantern=radial('Washi paper lantern','#ece1c9',[[0,0],[.49,.03],[.82,.17],[1,.39],[.99,.62],[.81,.84],[.39,1],[0,1]]);
    const x=sx-.18,z=sz+.03;
    place('Paper lantern',lantern,[x,.295,z],[.19,.53,.19]);
    place('Lantern ring foot',foot,[x,.28,z],[.12,.017,.12]);
  }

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
  return serialize();
  function serialize(){
    doc.buffers[0].byteLength=length;
    const json=new TextEncoder().encode(JSON.stringify(doc)),jp=(json.byteLength+3)&~3,bp=(length+3)&~3;
    const result=new Uint8Array(28+jp+bp),out=new DataView(result.buffer);
    [0x46546c67,2,result.length,jp,0x4e4f534a].forEach((v,i)=>out.setUint32(i*4,v,true));
    result.fill(32,20,20+jp);result.set(json,20);out.setUint32(20+jp,bp,true);out.setUint32(24+jp,0x004e4942,true);
    let cursor=28+jp;for(const chunk of chunks){result.set(chunk,cursor);cursor+=chunk.length;}
    return new Blob([result],{type:'model/gltf-binary'});
  }
}
