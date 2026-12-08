const ns='http://www.w3.org/2000/svg';
function element(tag,attrs,text){
  const n=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));
  if(text!==undefined)n.textContent=text;
  return n;
}
function measure(mm,unit,lang){
  const cm=unit==='cm';return new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(mm/(cm?10:1))+' '+(cm?'cm':'mm');
}
function guide(svg,x1,y1,x2,y2,text){
  const vertical=x1===x2;
  const stroke={stroke:'currentColor','stroke-width':1.2,fill:'none'};
  svg.append(element('path',{...stroke,d:vertical?
    `M${x1},${y1}V${y2} M${x1-4},${y1}h8 M${x2-4},${y2}h8`:
    `M${x1},${y1}H${x2} M${x1},${y1-4}v8 M${x2},${y2-4}v8`}));
  const x=(x1+x2)/2,y=(y1+y2)/2;
  svg.append(element('text',{x,y:y-4,'text-anchor':'middle','font-size':12,fill:'currentColor',direction:'ltr',
    transform:vertical?`rotate(-90 ${x} ${y})`:''},text));
}
const palette={'matte-greige':'#b4a6a1','matte-ivory':'#e5e0d6','matte-graphite':'#44454a',oak:'#b88d60',plywood:'#d4ba92','american-walnut':'#785945','turkish-walnut':'#896949'};
function vertices(part,core){
  const [a,b,c]=part.pose.rotation.map(n=>n*Math.PI/180),[ox,oy,oz]=part.pose.origin;
  const ring=core.partVertices(part);
  return [0,part.thickness].flatMap(z=>ring.map(([x,y])=>{
    const py=y*Math.cos(a)-z*Math.sin(a),pz=y*Math.sin(a)+z*Math.cos(a);
    const px=x*Math.cos(b)+pz*Math.sin(b);
    return [ox+px*Math.cos(c)-py*Math.sin(c),oy+px*Math.sin(c)+py*Math.cos(c),oz-x*Math.sin(b)+pz*Math.cos(b)];
  }));
}
export function drawWardrobeElevation(svg,parts,core,{width,height,dimensions,unit='mm',lang='en'}){
  svg.replaceChildren();svg.setAttribute('viewBox','0 0 400 340');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  if(!(width>0&&height>0))return;
  const scale=Math.min(332/width,272/height),left=(400-width*scale)/2,bottom=(340+height*scale)/2-3;
  Object.assign(svg.dataset,{cadLeft:left,cadScale:scale,cadBottom:bottom});
  const faces=[];
  for(const p of parts.filter(p=>p.pose)){
    const v=vertices(p,core),n=v.length/2;
    const rings=[v.slice(0,n),v.slice(n),...Array.from({length:n},(_,i)=>[v[i],v[(i+1)%n],v[n+(i+1)%n],v[n+i]])];
    const bay=/^bay-(\d+)-/.exec(p.id);
    for(const r of rings){
      const area=r.reduce((sum,[x,,z],i)=>{const [tx,,tz]=r[(i+1)%r.length];return sum+x*tz-tx*z;},0);
      if(Math.abs(area)<.0001)continue;
      faces.push({r,p,bay,y:r.reduce((s,v)=>s+v[1],0)/r.length});
    }
  }
  faces.sort((a,b)=>b.y-a.y);
  for(const {r,p,bay} of faces){
    const shape=element('polygon',{points:r.map(([x,,z])=>(left+x*scale)+','+(bottom-z*scale)).join(' '),
      fill:palette[p.finish]||'#a4a8aa',stroke:'#473b30','stroke-width':.7,'stroke-linejoin':'round'});
    if(bay)shape.dataset.bedroomBay=String(Number(bay[1])-1);
    if(p.id.includes('-door-'))shape.dataset.bedroomDoor=p.id;
    svg.append(shape);
  }
  if(dimensions){
    guide(svg,left,bottom+15,left+width*scale,bottom+15,measure(width,unit,lang));
    guide(svg,left-13,bottom-height*scale,left-13,bottom,measure(height,unit,lang));
  }
}
export function drawWardrobeDimensions(svg,{width,height,depth,unit='mm',lang='en'}){
  svg.replaceChildren();svg.setAttribute('viewBox','0 0 240 100');
  if(!(width>0&&height>0&&depth>0))return;
  const scale=Math.min(94/width,61/height),w=width*scale,h=height*scale;
  const x=30,y=71;
  svg.append(element('rect',{x,y:y-h,width:w,height:h,fill:'none',stroke:'currentColor','stroke-opacity':.6}));
  guide(svg,x,y+16,x+w,y+16,measure(width,unit,lang));
  guide(svg,x-11,y-h,x-11,y,measure(height,unit,lang));
  const caption=({ar:'العمق',en:'Depth',fr:'Profondeur',tr:'Derinlik',ru:'Глубина'})[lang]||'Depth';
  svg.append(element('text',{x:172,y:47,'text-anchor':'middle','font-size':13,fill:'currentColor'},caption),
    element('text',{x:172,y:65,'text-anchor':'middle','font-size':13,fill:'currentColor',direction:'ltr'},measure(depth,unit,lang)));
}
