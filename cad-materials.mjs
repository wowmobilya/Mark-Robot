// Material tile dimensions describe the repeat in model millimetres.
// Keep custom images local; trusted asset paths always come from this table.
export const finishes = Object.freeze({
  oak: {color:'#bf9969',roughness:.62,tile:[300,300],file:'assets/cad-wood-table.jpg'},
  'american-walnut': {color:'#715040',roughness:.56,tile:[380,380]},
  'turkish-walnut': {color:'#8a633e',roughness:.53,tile:[380,380]},
  'veined-veneer': {color:'#ae8256',roughness:.54,tile:[330,330]},
  'striped-veneer': {color:'#ad8055',roughness:.51,tile:[300,300]},
  travertine: {color:'#c7ad93',roughness:.78,tile:[560,560]},
  'marble-veneer': {color:'#d8d5cd',roughness:.32,tile:[620,620]},
  walnut: {color:'#765039',roughness:.8,tile:[50,50],procedural:true},
  stone: {color:'#b5b3b0',roughness:.8,tile:[50,50],procedural:true},
  custom: {color:'#ada9a3',roughness:.62,tile:[350,350]}
});

export function finishTexture(key, customImage) {
  const profile=finishes[key];
  if(!profile||profile.procedural)return null;
  if(key==='custom')return customImage||null;
  return profile.file||('assets/cad-materials/'+key+'.jpg');
}

const svgNS='http://www.w3.org/2000/svg';
function node(tag,attrs) {
  const element=document.createElementNS(svgNS,tag);
  for(const [name,value] of Object.entries(attrs))element.setAttribute(name,String(value));
  return element;
}

// Each plane has its own UV-to-screen affine map, so the grain stays on
// the furniture when the camera rotates or crosses to the opposite side.
export function paintMaterialFaces(defs, {prefix,key,image,vertices,width,height,depth,faces,light}) {
  const {tile:[w,h],color}=finishes[key];
  const master=prefix+'-tile';
  const pattern=node('pattern',{id:master,width:w,height:h,patternUnits:'userSpaceOnUse',patternContentUnits:'userSpaceOnUse'});
  pattern.append(node('rect',{width:w,height:h,fill:color}));
  if(image)pattern.append(node('image',{href:image,width:w,height:h,preserveAspectRatio:'none'}));
  else {
    const path=key==='stone'?'M0 15 17 20 32 11 50 16 M0 37 24 32 50 37':'M0 11 Q15 4 29 10T50 11 M0 30 Q14 24 30 30T50 30';
    pattern.append(node('path',{d:path,fill:'none',stroke:key==='stone'?'#77766e':'#432e23','stroke-width':1.2,opacity:.58}));
  }
  defs.append(pattern);
  const lightId=prefix+'-light',gradient=node('linearGradient',{id:lightId,x1:'0%',y1:'0%',x2:'100%',y2:'100%'});
  gradient.append(node('stop',{offset:'0%','stop-color':'#fff','stop-opacity':light/410}),
    node('stop',{offset:'100%','stop-color':'#17202a','stop-opacity':(100-light)/260}));
  defs.append(gradient);
  const fills=new Map();
  for(const face of faces){
    let u=width,v=height;
    if(face.id.startsWith('side:')){
      const i=Number(face.id.slice(5)),a=vertices[i],b=vertices[(i+1)%vertices.length];
      u=Math.hypot(b[0]-a[0],b[1]-a[1]);v=depth;
    }
    if(!u||!v)continue;
    const [tx,ty]=face.origin;
    const matrix=[face.du[0]/u,face.du[1]/u,face.dv[0]/v,face.dv[1]/v,tx,ty];
    const id=prefix+'-face-'+face.id.replace(':','-');
    defs.append(node('pattern',{id,href:'#'+master,patternTransform:'matrix('+matrix.join(' ')+')'}));
    fills.set(face.id,'url(#'+id+')');
  }
  return {fills,lighting:'url(#'+lightId+')'};
}
