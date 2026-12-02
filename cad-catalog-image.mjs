import {partPose,rigidTransform} from './cad-face-sketch.mjs?v=350';
// Every image is produced on-device from the open scene.
const width=1920,height=1080;
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const png=surface=>new Promise((resolve,reject)=>surface.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed')),'image/png'));
const dataURL=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});
const assertLive=signal=>{if(signal.aborted)throw new DOMException('Cancelled','AbortError');};
function groundShadow(parts,camera,project,box){
  const mask=canvas(640,360),ctx=mask.getContext('2d');
  const scale=Math.min(mask.width/box.width,mask.height/box.height);
  ctx.setTransform(scale,0,0,scale,(mask.width-box.width*scale)/2-box.x*scale,(mask.height-box.height*scale)/2-box.y*scale);
  const solids=parts.map(p=>[0,p.depth].map(z=>p.points.map(([x,y])=>p.transform.point([x,y,z]))));
  let floor=Infinity;for(const solid of solids)for(const ring of solid)for(const v of ring)floor=Math.min(floor,v[2]);
  ctx.fillStyle='#504437';
  function polygon(points){
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
  }
  for(const solid of solids){
    const [bottom,top]=solid.map(ring=>ring.map(([x,y,z])=>project([x+.46*(z-floor),y+.27*(z-floor),floor],camera)));
    polygon(bottom);polygon(top);
    for(let i=0;i<top.length;i++){const j=(i+1)%top.length;polygon([bottom[i],bottom[j],top[j],top[i]]);}
  }
  return mask;
}
export async function sceneImage(svg,signal,parts,camera,project){
  const scene=svg.cloneNode(true);
  if(!scene.querySelector('[data-solid-face]'))throw Error('Empty view');
  const shadow=groundShadow(parts,camera,project,svg.viewBox.baseVal);
  scene.removeAttribute('style');scene.removeAttribute('class');
  scene.setAttribute('width',width);scene.setAttribute('height',height);
  scene.querySelectorAll('[data-solid-face]').forEach(face=>face.setAttribute('stroke','none'));
  const loaded=new Map();
  for(const image of scene.querySelectorAll('image')){
    const href=image.getAttribute('href')||'';
    if(/^data:image\/(jpeg|png|webp);base64,/i.test(href))continue;
    const url=new URL(href,location.href);
    if(url.origin!==location.origin||!/^https?:$/.test(url.protocol))throw Error('Unavailable material image');
    if(!loaded.has(url.href)){
      const response=await fetch(url,{signal,credentials:'same-origin',redirect:'error'});
      if(!response.ok)throw Error('Unavailable material image');
      const blob=await response.blob();
      if(!/^image\/(jpeg|png|webp)$/.test(blob.type))throw Error('Invalid material image');
      loaded.set(url.href,await dataURL(blob));
    }
    image.setAttribute('href',loaded.get(url.href));
  }
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(scene)],{type:'image/svg+xml;charset=utf-8'}));
  try{
    const model=new Image();model.src=url;await model.decode();assertLive(signal);
    const surface=canvas(width,height),ctx=surface.getContext('2d');
    const backdrop=ctx.createRadialGradient(width*.37,height*.24,0,width*.52,height*.35,width*.74);
    backdrop.addColorStop(0,'#faf8f1');backdrop.addColorStop(.64,'#ebe8df');backdrop.addColorStop(1,'#c8c4ba');
    ctx.fillStyle=backdrop;ctx.fillRect(0,0,width,height);
    ctx.save();ctx.globalAlpha=.25;ctx.filter='blur(11px)';ctx.drawImage(shadow,0,0,width,height);
    ctx.globalAlpha=.14;ctx.filter='blur(3px)';ctx.drawImage(shadow,0,0,width,height);ctx.restore();
    ctx.drawImage(model,0,0,width,height);assertLive(signal);
    return await png(surface);
  }finally{URL.revokeObjectURL(url);}
}
export function seatingImage(scene,signal,onProgress){
  if(!scene?.spec?.parts?.length)throw Error('Empty seating stage');
  assertLive(signal);
  const worker=new Worker(new URL('./mark-designer/web/studio-render.js',import.meta.url));
  return new Promise((resolve,reject)=>{
    function clean(){worker.terminate();signal.removeEventListener('abort',cancel);}
    function cancel(){clean();reject(new DOMException('Cancelled','AbortError'));}
    signal.addEventListener('abort',cancel,{once:true});
    worker.onerror=e=>{clean();reject(Error(e.message));};
    worker.onmessage=async({data})=>{
      if(Number.isFinite(data?.progress)){onProgress?.(data.progress);return;}
      clean();
      try{
        assertLive(signal);
        if(data.blob?.type==='image/png'){resolve(data.blob);return;}
        if(data.width!==width||data.height!==height||!(data.rgba instanceof Uint8ClampedArray)||data.rgba.length!==4*width*height)throw Error('Invalid image');
        const frame=canvas(width,height);frame.getContext('2d').putImageData(new ImageData(data.rgba,width,height),0,0);
        resolve(await png(frame));
      }catch(error){reject(error);}
    };
    worker.postMessage({...scene,reporting:true});
  });
}
function saveFile(blob,name){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'_');
  document.body.append(a);
  try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
}
export const savePng=(blob,name)=>saveFile(blob,(name||'Mark CAD')+'-studio-1920x1080.png');

// Designer stores an extrusion in one principal plane. Bake a CAD member's
// actual pose into the contour and shift the origin for negative extrusion.
export function designerProject(parts,core,family,name){
  if(!['armchair_frame','sofa_frame'].includes(family)||!parts?.length||parts.length>256)throw Error('Unsupported assembly');
  const bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
  const mm=v=>Math.round(v*1e6)/1e6;
  const solids=parts.map(p=>{
    const finishes={oak:'oak',plywood:'birch_plywood','turkish-walnut':'turkish_walnut','american-walnut':'american_walnut'};
    if(!finishes[p.finish]||p.fabrication===false||p.quantity!==1)throw Error('Unsupported surface');
    const tf=rigidTransform(partPose(p)),normal=tf.vector([0,0,1]);
    const axis=normal.findIndex(n=>Math.abs(Math.abs(n)-1)<1e-10);
    if(axis<0||normal.some((n,i)=>i!==axis&&Math.abs(n)>1e-10))throw Error('Oblique extrusion');
    const [u,v]=[[1,2],[0,2],[0,1]][axis],plane=['yz','xz','xy'][axis];
    const input=core.partVertices(p),base=input.map(([x,y])=>tf.point([x,y,0]).map(mm));
    const origin=[0,0,0];origin[u]=Math.min(...base.map(pt=>pt[u]));origin[v]=Math.min(...base.map(pt=>pt[v]));
    origin[axis]=mm(base[0][axis]-(normal[axis]<0?p.thickness:0));
    for(const point of base)for(let j=0;j<3;j++){
      const end=point[j]+normal[j]*p.thickness;
      bounds[0][j]=Math.min(bounds[0][j],point[j],end);bounds[1][j]=Math.max(bounds[1][j],point[j],end);
    }
    return {id:p.id,plane,origin,outline:base.map(pt=>[mm(pt[u]-origin[u]),mm(pt[v]-origin[v])]),
      thickness:p.thickness,finish:finishes[p.finish],material:p.material};
  });
  const [width,depth,height]=bounds[1].map((n,i)=>mm(n-bounds[0][i]));
  const material=[...new Set(solids.map(p=>p.material))].join(' / ').slice(0,120);
  return {format:'mark-designer-project',version:1,overrides:true,model:{name,material,parts:solids,assembly:[],hardware:[],
    parameters:{name,family,width,depth,height,thickness:solids[0].thickness,count:2,shape:'rectangular',joint:'unspecified',material}}};
}
export function saveProject(project){
  saveFile(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}),project.model.name+'.mark.json');
}
