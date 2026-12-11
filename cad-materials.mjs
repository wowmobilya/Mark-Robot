import {supplierFinishes} from './modules/cad/bedroom-suppliers.mjs?v=555';
import {wardrobeBackDecors} from './modules/cad/bedroom-back-decors.mjs?v=591';
// Material tile dimensions describe the repeat in model millimetres.
// Keep custom images local; trusted asset paths always come from this table.
export const finishes = Object.freeze({
  ...Object.fromEntries(Object.entries(wardrobeBackDecors).map(([id,{color,texture}])=>[id,texture?
    {color,roughness:.56,tile:[380,380],file:'assets/cad-materials/wardrobe/'+id+'.jpg'}:
    {color,roughness:.56,tile:[100,100],procedural:true,solid:true}])),
  ...Object.fromEntries(Object.entries(supplierFinishes).map(([id,{color,grain}])=>[id,grain?
    {color,roughness:.56,tile:[380,380],file:'assets/cad-materials/wardrobe/'+id+'.jpg'}:
    {color,roughness:.55,tile:[100,100],procedural:true,solid:true}])),
  'raw-mdf': {color:'#c3b0a7',roughness:.89,tile:[180,180],file:'assets/cad-materials/wardrobe/raw-mdf.jpg'},
  'matte-greige': {color:'#b4a6a1',roughness:.58,tile:[100,100],procedural:true,solid:true},
  'matte-ivory': {color:'#e5e0d6',roughness:.58,tile:[100,100],procedural:true,solid:true},
  'melamine-white': {color:'#f2f2f2',roughness:.54,tile:[100,100],procedural:true,solid:true},
  'matte-graphite': {color:'#44454a',roughness:.58,tile:[100,100],procedural:true,solid:true},
  'matte-rose': {color:'#d5c2bf',roughness:.58,tile:[100,100],procedural:true,solid:true},
  'matte-sage': {color:'#becac5',roughness:.58,tile:[100,100],procedural:true,solid:true},
  'smoked-glass': {color:'#536067',metallic:0,roughness:.16,tile:[100,100],procedural:true,solid:true},
  'brushed-aluminium': {color:'#abb1b6',metallic:.8,roughness:.34,tile:[100,100],procedural:true,solid:true},
  oak: {color:'#bf9969',roughness:.62,tile:[300,300],file:'assets/cad-wood-table.jpg'},
  'smoked-walnut': {color:'#77543e',roughness:.40,tile:[380,380],file:'assets/cad-materials/wardrobe/smoked-walnut.jpg'},
  'american-walnut': {color:'#715040',roughness:.56,tile:[380,380]},
  'turkish-walnut': {color:'#8a633e',roughness:.53,tile:[380,380]},
  'veined-veneer': {color:'#ae8256',roughness:.54,tile:[330,330]},
  'striped-veneer': {color:'#ad8055',roughness:.51,tile:[300,300]},
  travertine: {color:'#c7ad93',roughness:.78,tile:[560,560]},
  'marble-veneer': {color:'#d8d5cd',roughness:.32,tile:[620,620]},
  plywood: {color:'#d5b98b',roughness:.68,tile:[50,50],procedural:true},
  webbing: {color:'#4f6459',roughness:.95,tile:[9,9],procedural:true},
  foam: {color:'#dadeae',roughness:.92,tile:[50,50],procedural:true},
  walnut: {color:'#765039',roughness:.8,tile:[50,50],procedural:true},
  stone: {color:'#b5b3b0',roughness:.8,tile:[50,50],procedural:true},
  mirror: {color:'#f4f8fb',roughness:.08,metallic:.98,tile:[1000,1000],procedural:true},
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
export function createMaterialPainter(defs, {prefix,key,image,vertices,width,height}) {
  const {tile:[w,h],color}=finishes[key];
  const master=prefix+'-tile';
  const pattern=node('pattern',{id:master,width:w,height:h,patternUnits:'userSpaceOnUse',patternContentUnits:'userSpaceOnUse'});
  pattern.append(node('rect',{width:w,height:h,fill:color}));
  if(image)pattern.append(node('image',{href:image,width:w,height:h,preserveAspectRatio:'none'}));
  else if(key==='mirror') {
    const reflectedLight=node('linearGradient',{id:prefix+'-reflection',x1:'0%',y1:'5%',x2:'100%',y2:'90%'});
    for(const [offset,shade] of [['0%','#718698'],['35%','#a5bac9'],['48%','#eaf4fa'],['64%','#d4e3eb'],['100%','#8fa4b4']]){
      reflectedLight.append(node('stop',{offset,'stop-color':shade}));
    }
    const reflectedWindow=node('path',{d:`M${w*.15} 0h${w*.32}l${w*.26} ${h}h-${w*.32}z`,fill:'#eff8fd',opacity:.48});
    pattern.append(node('rect',{width:w,height:h,fill:'url(#'+prefix+'-reflection)'}),reflectedWindow);
    defs.append(reflectedLight);
  } else if(key==='webbing') {
    pattern.append(node('path',{d:'M0 2h9 M0 6h9 M2 0v9 M6 0v9',stroke:'#a4b1a8','stroke-width':.5,opacity:.45}));
  } else if(key!=='foam'&&!finishes[key].solid) {
    const path=key==='stone'?'M0 15 17 20 32 11 50 16 M0 37 24 32 50 37':'M0 11 Q15 4 29 10T50 11 M0 30 Q14 24 30 30T50 30';
    pattern.append(node('path',{d:path,fill:'none',stroke:key==='stone'?'#77766e':key==='plywood'?'#9c744a':'#432e23','stroke-width':1.2,opacity:.58}));
  }
  defs.append(pattern);
  const lightId=prefix+'-light',gradient=node('linearGradient',{id:lightId,x1:'0%',y1:'0%',x2:'100%',y2:'100%'});
  const bright=node('stop',{offset:'0%','stop-color':'#fff'}),shade=node('stop',{offset:'100%','stop-color':'#17202a'});
  gradient.append(bright,shade);defs.append(gradient);
  const layers=new Map();
  return {
    lighting:'url(#'+lightId+')',
    setLight(value){
      bright.setAttribute('stop-opacity',value/410);
      shade.setAttribute('stop-opacity',(100-value)/260);
    },
    fill(face,depth){
      let layer=layers.get(face.id);
      if(!layer){
        const id=prefix+'-face-'+face.id.replace(':','-');
        const pattern=node('pattern',{id,href:'#'+master});
        let span=width;
        if(face.id.startsWith('side:')){
          const i=Number(face.id.slice(5)),a=vertices[i],b=vertices[(i+1)%vertices.length];
          span=Math.hypot(b[0]-a[0],b[1]-a[1]);
        }
        layer={pattern,span,fill:'url(#'+id+')'};layers.set(face.id,layer);defs.append(pattern);
      }
      const u=layer.span,v=face.id.startsWith('side:')?depth:height;
      const matrix=[face.du[0]/u,face.du[1]/u,face.dv[0]/v,face.dv[1]/v,...face.origin];
      layer.pattern.setAttribute('patternTransform','matrix('+matrix.join(' ')+')');
      return layer.fill;
    }
  };
}

// Existing release 335 tabs can load this unversioned module after deployment.
export function paintMaterialFaces(defs, options) {
  const painter=createMaterialPainter(defs,options);
  painter.setLight(options.light);
  const fills=new Map(options.faces.map(face=>[face.id,painter.fill(face,options.depth)]));
  return {fills,lighting:painter.lighting};
}
