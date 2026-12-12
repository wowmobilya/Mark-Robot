import {compileFaceMesh,projectScene,pickFace,projectPoint,partPose,rigidTransform} from './cad-face-sketch.mjs?v=350';

const webbingColor='#4f6459';
const tones={
  'matte-greige':['#b4a6a1','#918580'],
  'matte-ivory':['#e5e0d6','#bcb6ae'],
  'melamine-white':['#f2f2f2','#c2c2c2'],
  'matte-graphite':['#44454a','#343539'],
  'matte-rose':['#d5c2bf','#ad9996'],
  'matte-sage':['#becac5','#94a29c'],
  'brushed-aluminium':['#abb1b6','#878d92'],
  oak:['#bd9665','#966e46'],plywood:['#dcc390','#bd9d65'],
  'american-walnut':['#926c58','#745240'],'turkish-walnut':['#a27b57','#805d42'],
  webbing:[webbingColor,'#344b42'],foam:['#dfdfb0','#b0ba85'],upholstery:['#a8c5c4','#799e9e']
};
const rgba=(hex)=>{const n=parseInt(hex.slice(1),16);return (255<<24)|((n&255)<<16)|(n&0xff00)|(n>>16);};
for(const key of Object.keys(tones))tones[key]=tones[key].map(rgba);
function paintedTones(part){
  const color=part.faceColors?.top;
  if(!/^#[0-9a-f]{6}$/i.test(color??''))return null;
  const shade=color.slice(1).match(/../g).map(channel=>Math.round(parseInt(channel,16)*.78).toString(16).padStart(2,'0')).join('');
  return [rgba(color),rgba('#'+shade)];
}
const edgeColor=rgba('#51655e');
const filmBackground=rgba('#ffffff');

const glassEdge=rgba('#667a88');
const clamp01=value=>Math.max(0,Math.min(1,value));
const isMirror=(core,part)=>part.finish==='mirror'||core.isMirrorGlass?.(part);

// Reflect the same soft studio window in both previews. Its position
// follows the viewing direction in the glass plane, not the screen center.
function reflectedWindow({yaw,pitch},pose){
  const eye=[Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
  const transform=rigidTransform(pose);
  const dot=axis=>transform.vector(axis).reduce((sum,value,i)=>sum+value*eye[i],0);
  return [.42+.58*dot([1,0,0]),.65+.34*dot([0,1,0])];
}

export function createMirrorSvgPainter(defs,prefix){
  const node=(tag,attrs)=>{
    const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
    return element;
  };
  const gradient=(name,points,stops)=>{
    const id=prefix+'-'+name,gradient=node('linearGradient',{id,gradientUnits:'userSpaceOnUse',...points});
    gradient.append(...stops.map(([offset,color,opacity=1])=>node('stop',{offset,'stop-color':color,'stop-opacity':opacity})));
    defs.append(gradient);return 'url(#'+id+')';
  };
  const silver=gradient('silver',{x1:0,y1:0,x2:.35,y2:1},[[0,'#657986'],[.49,'#a6bac7'],[1,'#dce8eb']]);
  const soft=gradient('window',{x1:-.34,y1:0,x2:.34,y2:.04},[[0,'#eff9ff',0],[.33,'#eff9ff',.16],[.52,'#fff',.74],[.87,'#f2faff',.55],[1,'#f2faff',0]]);
  const frame=gradient('frame',{x1:0,y1:-.21,x2:0,y2:.21},[[0,'#e8f2f6',0],[.2,'#f9fcff',.64],[.83,'#fff',.74],[1,'#f9fcff',0]]);
  const pattern=node('pattern',{id:prefix,width:1,height:1,patternUnits:'userSpaceOnUse'});
  const window=node('g',{});
  pattern.append(node('rect',{width:1,height:1,fill:silver}),window);
  window.append(
    node('rect',{x:-.34,y:-.26,width:.68,height:.59,fill:soft}),
    node('rect',{x:-.19,y:-.21,width:.31,height:.42,rx:.012,fill:frame}),
    node('path',{d:'M-.045 -.21v.42m-.145 -.18h.31',fill:'none',stroke:'#92a8b4','stroke-width':.013,opacity:.56})
  );
  defs.append(pattern);
  return {
    fill(face,camera,pose){
      const [x,y]=reflectedWindow(camera,pose);
      pattern.setAttribute('patternTransform','matrix('+[...face.du,...face.dv,...face.origin].join(' ')+')');
      window.setAttribute('transform','translate('+x+' '+y+')');
      return 'url(#'+prefix+')';
    }
  };
}

function rasterReflection(face,point,scale,camera){
  const [windowX,windowY]=reflectedWindow(camera,face.piece.pose);
  const ux=face.dv[1]/(face.determinant*scale),uy=-face.dv[0]/(face.determinant*scale);
  const vx=-face.du[1]/(face.determinant*scale),vy=face.du[0]/(face.determinant*scale);
  const [u0,v0]=face.uv[0];
  const band=(value,size,softness)=>clamp01((size-Math.abs(value))/softness);
  return (x,y)=>{
    const dx=x-point.x,dy=y-point.y;
    const u=u0+dx*ux+dy*uy,v=v0+dx*vx+dy*vy;
    const wx=u-windowX,wy=v-windowY;
    const broad=.18*band(wx,.35,.22)*band(wy,.32,.18);
    const pane=band(wx+.035,.15,.023)*band(wy,.21,.034);
    const bars=Math.max(band(wx+.045,.012,.006),band(wy-.025,.012,.006));
    const tone=clamp01(.09*u+.49*v+broad+pane*(.28-.16*bars));
    const r=Math.round(101+154*tone),g=Math.round(121+134*tone),b=Math.round(134+121*tone);
    return (255<<24)|(b<<16)|(g<<8)|r;
  };
}

// A long back rail can run behind several cushions. Resolve depth at each pixel
// so its distant end cannot paint over a nearer cushion when the camera turns.
function paintFace(vertices,color,buffer,depth,width,height,shade){
  const top=Math.max(0,Math.ceil(Math.min(...vertices.map(v=>v.y))-.5));
  const bottom=Math.min(height,Math.ceil(Math.max(...vertices.map(v=>v.y))-.5));
  const intersections=[];
  for(let row=top;row<bottom;row++){
    intersections.length=0;const y=row+.5;
    for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
      const a=vertices[j],b=vertices[i];
      if((a.y>y)===(b.y>y))continue;
      const s=(y-a.y)/(b.y-a.y);
      intersections.push({x:a.x+s*(b.x-a.x),z:a.z+s*(b.z-a.z)});
    }
    intersections.sort((a,b)=>a.x-b.x);
    for(let i=0;i+1<intersections.length;i+=2){
      const a=intersections[i],b=intersections[i+1],span=b.x-a.x;
      if(span<=0)continue;
      const from=Math.max(0,Math.ceil(a.x-.5)),to=Math.min(width,Math.ceil(b.x-.5));
      const dz=(b.z-a.z)/span;let z=a.z+(from+.5-a.x)*dz;
      if(shade){
        for(let x=from,index=row*width+from;x<to;x++,index++,z+=dz){
          if(z>=depth[index]){depth[index]=z;buffer[index]=shade(x+.5,y);}
        }
      }else{
        for(let x=from,index=row*width+from;x<to;x++,index++,z+=dz){
          if(z>=depth[index]){depth[index]=z;buffer[index]=color;}
        }
      }
    }
  }
}
function paintEdges(vertices,face,screenScale,buffer,depth,width,height){
  const stroke=face.piece.mirror?glassEdge:edgeColor;
  const base=face.depthAt([0,0]),du=face.depthAt([1,0])-base,dv=face.depthAt([0,1])-base;
  const gradX=(du*face.dv[1]-dv*face.du[1])/(face.determinant*screenScale);
  const gradY=(dv*face.du[0]-du*face.dv[0])/(face.determinant*screenScale);
  for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
    const a=vertices[j],b=vertices[i],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
    for(let k=0;k<=steps;k++){
      const s=k/steps,sx=a.x+s*dx,sy=a.y+s*dy,x=Math.floor(sx),y=Math.floor(sy);
      if(x<0||y<0||x>=width||y>=height)continue;
      const idx=y*width+x;
      if(a.z+s*dz+(x+.5-sx)*gradX+(y+.5-sy)*gradY>=depth[idx]-.01)buffer[idx]=stroke;
    }
  }
}

function createPainter(element,retainProjection){
  const ctx=element.getContext('2d');if(!ctx)throw Error('previewUnavailable');
  let bitmap,pixels,depth;
  return function paint(shapes,camera,width,height,ratio,scale,panX,panY,framing){
    const px=Math.round(width*ratio),py=Math.round(height*ratio);
    if(!bitmap||element.width!==px||element.height!==py){
      element.width=px;element.height=py;bitmap=ctx.createImageData(px,py);
      pixels=new Uint32Array(bitmap.data.buffer);depth=new Float32Array(px*py);
    }
    pixels.fill(framing?filmBackground:0);depth.fill(-Infinity);
    const faces=projectScene(shapes,camera);
    if(!faces.length){retainProjection?.(null);ctx.clearRect(0,0,px,py);return;}
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    if(!framing)for(const face of faces)for(const [x,y] of face.screen){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
    const zoom=framing?.zoom??.9*scale*Math.min(width/Math.max(1,r-l),height/Math.max(1,b-t));
    const [cx,cy]=framing?projectPoint(framing.center,camera):[(l+r)/2,(t+b)/2];
    const ox=width/2+panX-cx*zoom,oy=height/2+panY-cy*zoom;
    retainProjection?.({faces,camera,zoom,ox,oy,width,height});
    const polygons=faces.map(face=>face.screen.map(([x,y],i)=>({x:(x*zoom+ox)*ratio,y:(y*zoom+oy)*ratio,
      z:face.depthAt(face.uv[i])+(face.displayDepth||0)})));
    polygons.forEach((vertices,i)=>{
      const face=faces[i],cap=face.id==='top'||face.id==='bottom';
      const shade=face.piece.mirror&&face.id==='top'?rasterReflection(face,vertices[0],zoom*ratio,camera):null;
      paintFace(vertices,face.piece.colors[cap?0:1],pixels,depth,px,py,shade);
    });
    polygons.forEach((vertices,i)=>paintEdges(vertices,faces[i],zoom*ratio,pixels,depth,px,py));ctx.putImageData(bitmap,0,0);
  };
}
export function drawFurnitureThumbnail(canvas,core,parts){
  const shapes=parts.map(part=>{
    const pose=partPose(part),mirror=isMirror(core,part);
    return {
      pose,mirror,colors:mirror?[glassEdge,glassEdge]:paintedTones(part)||(part.finish==='foam'?tones.upholstery:tones[part.finish]||tones.oak),
      project:compileFaceMesh(core.partVertices(part),part.thickness||18,pose)
    };
  });
  createPainter(canvas)(shapes,{yaw:2.65,pitch:.46},184,100,1.5,1,0,0);
  canvas.dataset.renderedParts=String(parts.length);
}

export function createSeatingPreview({element,core,enablePicking=false}){
  let projection=null;
  const paint=createPainter(element,enablePicking?value=>{projection=value;}:null),pointers=new Map();
  // The interactive guide is a sibling of the canvas. It cannot enter image
  // exports, catalog scenes or the separate turntable renderer.
  let selectionFace=null,guide=null;
  function clearGuide(){
    guide?.remove();guide=null;
  }
  function syncGuide(){
    if(!selectionFace||!projection||element.hidden||disposed)return clearGuide();
    const {camera,zoom,ox,oy,width,height}=projection;
    const points=selectionFace.map(point=>{
      const [x,y]=projectPoint(point,camera);
      return [x*zoom+ox,y*zoom+oy];
    });
    // Corners run from the bottom left across the opening, then up the
    // right jamb. A reversed winding would draw the opening through its back.
    const [[ax,ay],[bx,by],[cx,cy]]=points;
    if((bx-ax)*(cy-by)-(by-ay)*(cx-bx)<=0||
      points.every(([x])=>x<0)||points.every(([x])=>x>width)||
      points.every(([,y])=>y<0)||points.every(([,y])=>y>height))return clearGuide();
    const left=element.offsetLeft,top=element.offsetTop;
    if(!guide){
      const svg=tag=>element.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
      guide=svg('svg');guide.dataset.wardrobeCanvasGuide='';
      guide.setAttribute('aria-hidden','true');
      guide.style.cssText='position:absolute;pointer-events:none;overflow:hidden;z-index:1';
      const shade=svg('path');
      shade.setAttribute('fill','#12232f');shade.setAttribute('fill-opacity','.19');shade.setAttribute('fill-rule','evenodd');
      guide.append(shade);
      for(const [color,size] of [['white',4],['#2e7886',2]]){
        const edge=svg('polygon');
        edge.setAttribute('fill','none');edge.setAttribute('stroke-linejoin','round');
        edge.setAttribute('stroke',color);edge.setAttribute('stroke-width',size);
        guide.append(edge);
      }
      element.after(guide);
    }
    Object.assign(guide.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
    const outline=points.map(p=>p.join(',')).join(' ');
    guide.firstElementChild.setAttribute('d','M0 0H'+width+'V'+height+'H0Z M'+outline+'Z');
    guide.children[1].setAttribute('points',outline);
    guide.children[2].setAttribute('points',outline);
  }
  function setSelectionFace(points){
    if(!enablePicking||disposed)return;
    selectionFace=points;
    syncGuide();
  }
  function pickPart(clientX,clientY){
    if(!projection||disposed||element.hidden)return null;
    const rect=element.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    const {faces,zoom,ox,oy,width,height}=projection;
    const xy=[((clientX-rect.left)*width/rect.width-ox)/zoom,((clientY-rect.top)*height/rect.height-oy)/zoom];
    const hit=pickFace(faces,xy);
    if(!hit)return null;
    const face=faces.find(f=>f.id===hit.face&&f.piece===hit.piece);
    const [x,y,z]=rigidTransform(hit.piece.pose).point(face.localAt(hit.uv));
    return {part:hit.piece.part,id:hit.piece.part.id,x,y,z};
  }
  let shapes=[],frame=0,disposed=false,yaw=2.65,pitch=.46,scale=1,panX=0,panY=0,separation=0;
  function draw(){
    frame=0;
    if(disposed||element.hidden||!element.clientWidth||!element.clientHeight)return;
    paint(shapes,{yaw,pitch},element.clientWidth,element.clientHeight,Math.max(1.5,Math.min(2,window.devicePixelRatio||1)),scale,panX,panY);
    if(selectionFace)syncGuide();
    element.dataset.renderedParts=String(shapes.length);
    element.dataset.orbitAngle=String(yaw);
    element.dataset.orbitElevation=String(pitch);
  }
  function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(draw);}
  function setParts(parts,stage){
    projection=null;
    const center=[0,0,0];
    shapes=parts.map(part=>{
      const vertices=core.partVertices(part),pose=partPose(part),projectMesh=compileFaceMesh(vertices,part.thickness,pose);
      const box=core.size(part),middle=rigidTransform(pose).point([
        Math.min(...vertices.map(v=>v[0]))+box.width/2,Math.min(...vertices.map(v=>v[1]))+box.height/2,part.thickness/2]);
      for(let i=0;i<3;i++)center[i]+=middle[i]/parts.length;
      const mirror=isMirror(core,part);
      const fabric=stage===undefined||stage==='full'||stage==='cover'?paintedTones(part):null;
      const colors=mirror?[glassEdge,glassEdge]:fabric||(stage==='cover'&&part.finish==='foam'?tones.upholstery:
        tones[part.finish]||(part.fabrication===false?tones.upholstery:tones.oak));
      return {colors,mirror,part,vertices,pose,middle,center,stage,project(camera,distance=separation){
        const faces=projectMesh(camera);
        if(!stage||!distance)return faces;
        // Move each solid away from the assembly centre in display space only.
        const shift=middle.map((n,i)=>(n-center[i])*distance),[x,y]=projectPoint(shift,camera);
        const depth=(shift[0]*Math.sin(camera.yaw)+shift[1]*Math.cos(camera.yaw))*Math.cos(camera.pitch)*Math.SQRT2+
          shift[2]*Math.sin(camera.pitch)*2/Math.sqrt(3);
        for(const face of faces){
          face.screen=face.screen.map(([u,v])=>[u+x,v+y]);face.origin=[face.origin[0]+x,face.origin[1]+y];
          const near=face.depthAt;face.depthAt=uv=>near(uv)+depth;face.weight+=depth;
        }
        return faces;
      }};
    });
    element.dataset.renderedParts='0';schedule();
  }
  function setSeparation(percent){separation=Math.max(0,Math.min(100,percent))/100;schedule();}
  function zoom(factor){scale=Math.min(4,Math.max(.45,scale*factor));schedule();}
  function orbit(dx,dy){yaw+=dx;pitch=Math.max(-1.24,Math.min(1.24,pitch+dy));schedule();}
  function fit(){yaw=2.65;pitch=.46;scale=1;panX=panY=0;schedule();}
  function top(){yaw=0;pitch=Math.PI/2;scale=1;panX=panY=0;schedule();}
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function down(e){
    if(e.button!==0||pointers.size>=2)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});element.setPointerCapture(e.pointerId);
  }
  function move(e){
    const old=pointers.get(e.pointerId);if(!old)return;
    const at={x:e.clientX,y:e.clientY};
    if(pointers.size===1)orbit((at.x-old.x)*.009,(at.y-old.y)*.008);
    else{
      const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)[1];
      panX+=(at.x-old.x)/2;panY+=(at.y-old.y)/2;zoom(distance(at,other)/Math.max(1,distance(old,other)));
    }
    pointers.set(e.pointerId,at);
  }
  function end(e){pointers.delete(e.pointerId);}
  function keyboard(e){
    const keys={ArrowLeft:()=>orbit(-.16,0),ArrowRight:()=>orbit(.16,0),ArrowUp:()=>orbit(0,.14),ArrowDown:()=>orbit(0,-.14),
      '+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2),Home:fit};
    if(keys[e.key]){e.preventDefault();e.stopPropagation();keys[e.key]();}
  }
  element.addEventListener('pointerdown',down);element.addEventListener('pointermove',move);
  const ends=['pointerup','pointercancel','lostpointercapture'];ends.forEach(type=>element.addEventListener(type,end));
  element.addEventListener('keydown',keyboard);
  const observer=new ResizeObserver(schedule);observer.observe(element);
  function destroy(){
    disposed=true;cancelAnimationFrame(frame);observer.disconnect();pointers.clear();
    clearGuide();selectionFace=null;
    element.removeEventListener('pointerdown',down);element.removeEventListener('pointermove',move);
    ends.forEach(type=>element.removeEventListener(type,end));element.removeEventListener('keydown',keyboard);
  }
  function catalogScene(){
    const mirror=([x,y,z])=>[x,-y,z],cadBases=[];
    const parts=shapes.map(({part,vertices,pose,middle,center,stage})=>{
      const transform=rigidTransform(pose);
      cadBases.push([[1,0,0],[0,1,0],[0,0,1]].map(v=>mirror(transform.vector(v))));
      const paint=stage===undefined||stage==='full'||stage==='cover';
      const color=(paint&&part.faceColors?.top)||(part.finish==='webbing'&&webbingColor);
      const finish=part.finish==='webbing'?'twill':part.finish==='foam'&&(stage==='cover'||color)?'upholstery':
        part.finish||(part.fabrication===false?'upholstery':'oak');
      const origin=pose.origin.map((v,i)=>v+(stage?(middle[i]-center[i])*separation:0));
      return {id:part.id,outline:vertices,thickness:part.thickness,finish:finish.replaceAll('-','_'),
        ...(color?{finishColor:color}:{}),plane:'xy',origin:mirror(origin)};
    });
    // The studio camera is right-handed. Mirror the CAD Y axis and fit the chosen stage for print.
    const direction=Math.atan2(Math.sin(yaw-Math.PI/2),Math.cos(yaw-Math.PI/2));
    return {spec:{parts},view:{width:1920,height:1080,yaw:direction,elevation:Math.max(.07,pitch),cadBases}};
  }
  function turntableFrames(canvas){
    if(disposed||!shapes.length)throw Error('previewUnavailable');
    const start=yaw,elevation=pitch,distance=separation,paintVideo=createPainter(canvas);
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    const pieces=shapes.map(piece=>{
      const transform=rigidTransform(piece.pose);
      const shift=piece.middle.map((v,i)=>piece.stage?(v-piece.center[i])*distance:0);
      for(const [x,y] of piece.vertices)for(const z of [0,piece.part.thickness]){
        transform.point([x,y,z]).forEach((v,i)=>{min[i]=Math.min(min[i],v+shift[i]);max[i]=Math.max(max[i],v+shift[i]);});
      }
      return {...piece,project:camera=>piece.project(camera,distance)};
    });
    const center=min.map((v,i)=>(v+max[i])/2),diagonal=Math.hypot(max[0]-min[0],max[1]-min[1]);
    const w=diagonal*Math.sqrt(1.5),h=diagonal*Math.abs(Math.sin(elevation))*Math.SQRT2+(max[2]-min[2])*Math.abs(Math.cos(elevation))*2/Math.sqrt(3);
    const framing={center,zoom:.90*Math.min(canvas.width/Math.max(w,1),canvas.height/Math.max(h,1))};
    return (fraction,visible)=>paintVideo(visible?pieces.filter((_,index)=>visible.has(index)):pieces,{yaw:start+fraction*Math.PI*2,pitch:elevation},canvas.width,canvas.height,1,1,0,0,framing);
  }
  return {setParts,setSeparation,zoom,fit,top,orbit,pickPart,setSelectionFace,destroy,catalogScene,turntableFrames};
}
