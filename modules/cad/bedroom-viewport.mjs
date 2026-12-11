import {supplierFinishes} from './bedroom-suppliers.mjs?v=555';
import {wardrobeBackDecors} from './bedroom-back-decors.mjs?v=591';
import {wardrobeHangingBar} from './bedroom-rail-space.mjs?v=585';
import {staraxLiftLayout} from './bedroom-starax-lift.mjs?v=585';
const ns='http://www.w3.org/2000/svg';
function element(tag,attrs,text){
  const n=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));
  if(text!==undefined)n.textContent=text;
  return n;
}
const numberFormats=new Map();
function numberFormat(lang,digits){
  const key=lang+'-'+digits;
  if(!numberFormats.has(key))numberFormats.set(key,new Intl.NumberFormat(lang,{maximumFractionDigits:digits}));
  return numberFormats.get(key);
}
export function formatWardrobeMeasure(mm,unit='mm',lang='en'){
  const inches=['in','inch','inches'].includes(unit),cm=unit==='cm';
  return numberFormat(lang,2).format(mm/(inches?25.4:cm?10:1))+' '+(inches?'in':cm?'cm':'mm');
}
function guide(svg,x1,y1,x2,y2,text){
  const vertical=x1===x2;
  const stroke={'pointer-events':'none',stroke:'currentColor','stroke-width':1.2,fill:'none'};
  svg.append(element('path',{...stroke,d:vertical?
    `M${x1},${y1}V${y2} M${x1-4},${y1}h8 M${x2-4},${y2}h8`:
    `M${x1},${y1}H${x2} M${x1},${y1-4}v8 M${x2},${y2-4}v8`}));
  const x=(x1+x2)/2,y=(y1+y2)/2;
  svg.append(element('text',{'pointer-events':'none',x,y:y-4,'text-anchor':'middle','font-size':12,fill:'currentColor',direction:'ltr',
    transform:vertical?`rotate(-90 ${x} ${y})`:''},text));
}
const palette={'melamine-white':'#f2f2f2','raw-mdf':'#c3b0a7','smoked-walnut':'#77543e','matte-rose':'#d5c2bf','matte-sage':'#becac5','brushed-aluminium':'#abb1b6','smoked-glass':'#566268','matte-greige':'#b4a6a1','matte-ivory':'#e5e0d6','matte-graphite':'#44454a',oak:'#b88d60',plywood:'#d4ba92','american-walnut':'#785945','turkish-walnut':'#896949'};
function vertices(part,core){
  const [a,b,c]=part.pose.rotation.map(n=>n*Math.PI/180),[ox,oy,oz]=part.pose.origin;
  const ring=core.partVertices(part);
  return [0,part.thickness].flatMap(z=>ring.map(([x,y])=>{
    const py=y*Math.cos(a)-z*Math.sin(a),pz=y*Math.sin(a)+z*Math.cos(a);
    const px=x*Math.cos(b)+pz*Math.sin(b);
    return [ox+px*Math.cos(c)-py*Math.sin(c),oy+px*Math.sin(c)+py*Math.cos(c),oz-x*Math.sin(b)+pz*Math.cos(b)];
  }));
}
// Measurements use the assembled panel datums; preview poses can be exploded or open.
export function wardrobeClearDimensions(parts){
  const byId=new Map(parts.map(p=>[p.id,p])),base=byId.get('base'),top=byId.get('top');
  const bays=[];
  if(!base||!top)return bays;
  for(let index=0;;index++){
    const left=byId.get('upright-'+(index+1)),right=byId.get('upright-'+(index+2));
    if(!left||!right)break;
    const prefix='bay-'+(index+1)+'-',openings=[];
    const start=left.pose.origin[0]+left.thickness,end=right.pose.origin[0];
    let floor=base.pose.origin[2]+base.thickness;
    function range(kind,low,high){
      if(high>low+.00001)openings.push({kind,low,high,mm:high-low});
    }
    const fittings=[];
    for(let i=1;byId.has(prefix+'drawer-'+i+'-bottom');i++){
      const id=prefix+'drawer-'+i+'-',bottom=byId.get(id+'bottom'),side=byId.get(id+'side-1'),front=byId.get(id+'front');
      fittings.push({kind:'drawerInside',low:front.pose.origin[2],high:front.pose.origin[2]+front.height,
        insideLow:bottom.pose.origin[2]+bottom.thickness,insideHigh:side.pose.origin[2]+side.height});
    }
    const center=(start+end)/2;
    for(const shelf of byId.values()){
      if(!/^bay-\d+-shelf-\d+$/.test(shelf.id)||shelf.pose.origin[0]>center||shelf.pose.origin[0]+shelf.width<center)continue;
      const low=shelf.pose.origin[2];
      fittings.push({kind:'shelf',low,high:low+shelf.thickness});
    }
    for(const id of ['rail','upper-rail','starax-lift']){
      const rail=byId.get(prefix+id);
      if(rail){
        const {low,high}=wardrobeHangingBar(rail);
        fittings.push({kind:'rail',low,high});
      }
    }
    let previous='';
    for(const fit of fittings.sort((a,b)=>a.low-b.low)){
      if(fit.low-floor>4.001)range(fit.kind==='rail'?'hanging':previous==='rail'?'aboveRail':'opening',floor,fit.low);
      if(fit.kind==='drawerInside')range('drawerInside',fit.insideLow,fit.insideHigh);
      floor=Math.max(floor,fit.high);previous=fit.kind;
    }
    range(previous==='rail'?'aboveRail':'opening',floor,(byId.get(prefix+'roof-cleat-1')||top).pose.origin[2]);
    bays.push({index,start,end,mm:end-start,openings});
  }
  return bays;
}
const words={
  bay:['Bay','خانة','Bölme','Module','Секция'],
  bayWidth:['Clear width','العرض الصافي','Net genişlik','Largeur utile','Ширина проёма'],
  opening:['Clear height','الارتفاع الصافي','Net yükseklik','Hauteur utile','Высота проёма'],
  drawerInside:['Inside drawer height','ارتفاع الدرج الداخلي','Çekmece iç yüksekliği','Hauteur intérieure du tiroir','Высота внутри ящика'],
  hanging:['Clearance below rail','الخلوص أسفل قضيب التعليق','Askı altı boşluğu','Hauteur sous tringle','Просвет под штангой'],
  aboveRail:['Clearance above rail','الخلوص فوق القضيب','Askı üstü boşluğu','Hauteur au-dessus de la tringle','Просвет над штангой']
};
const badgeWidth=label=>Math.ceil(Array.from(label).length*6.4+12);
function measureLine(group,d){
  for(const [stroke,size] of [['#fff',2.7],['#243741',1.15]]){
    group.append(element('path',{d,fill:'none',stroke,'stroke-width':size,'stroke-linecap':'round'}));
  }
}
function badge(group,x,y,label){
  const width=badgeWidth(label);
  group.append(element('rect',{x:x-width/2,y:y-7.4,width,height:14.8,rx:4,fill:'#243741'}),
    element('text',{x,y:y+.2,fill:'#fff','font-size':10.8,'font-weight':600,'text-anchor':'middle','dominant-baseline':'middle',direction:'ltr'},label));
}
function dimensionOverlay(svg,bays,selected,layout,unit,lang){
  if(!bays.length)return;
  const {scale,left,bottom,top,gutter,width}=layout;
  const g=element('g',{'pointer-events':'none','data-wardrobe-guides':''}),descriptions=[];
  const language=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang)),word=k=>words[k][language];
  const labels=numberFormat(lang,0),value=n=>formatWardrobeMeasure(n,unit,lang);
  const x=mm=>left+mm*scale,y=mm=>bottom-mm*scale;
  function group(kind,bay,mm){
    const label=word('bay')+' '+labels.format(bay.index+1)+' · '+word(kind)+' · '+value(mm);
    const row=element('g',{'data-wardrobe-measure':kind,'data-bay-index':bay.index,'data-mm':mm});
    row.append(element('title',{},label));descriptions.push(label);g.append(row);
    return row;
  }
  const selectedBay=bays[selected]??bays[0],occupied=[],widthLines=element('g',{});
  g.append(widthLines);
  // Show as many bay widths as will fit. Selected bay's badge has priority on narrow drawings.
  for(const bay of [selectedBay,...bays.filter(b=>b!==selectedBay)]){
    const row=group('bayWidth',bay,bay.mm);
    const a=x(bay.start),b=x(bay.end),cy=top-10,label=value(bay.mm),half=badgeWidth(label)/2;
    measureLine(widthLines,`M${a} ${cy-3}v6 M${a} ${cy}H${b} M${b} ${cy-3}v6`);
    const cx=Math.max(half+4,Math.min(396-half,(a+b)/2));
    if(!occupied.some(([l,r])=>cx+half+2>l&&cx-half-2<r)){
      badge(row,cx,cy,label);occupied.push([cx-half,cx+half]);
    }
  }
  const ranges=selectedBay.openings.slice().reverse();
  const centers=ranges.map(r=>y((r.low+r.high)/2));
  if(gutter&&centers.length){
    // A leader fan keeps even a stack of small drawers individually readable on a phone.
    centers[0]=Math.max(24,centers[0]);
    for(let i=1;i<centers.length;i++)centers[i]=Math.max(centers[i],centers[i-1]+17);
    centers[centers.length-1]=Math.min(311,centers.at(-1));
    for(let i=centers.length-2;i>=0;i--)centers[i]=Math.min(centers[i],centers[i+1]-17);
  }
  for(const [i,r] of ranges.entries()){
    const row=group(r.kind,selectedBay,r.mm),label=value(r.mm);
    const x1=x(selectedBay.start),x2=x(selectedBay.end),cy=y((r.low+r.high)/2);
    const zx=gutter?x2-Math.min(5,(x2-x1)*.2):x1+4;
    measureLine(row,`M${zx-2.4} ${y(r.high)}h4.8 M${zx} ${y(r.high)}V${y(r.low)} M${zx-2.4} ${y(r.low)}h4.8`);
    const cx=gutter?356:(x1+x2)/2+2;
    const labY=gutter?centers[i]:cy;
    if(gutter)measureLine(row,`M${zx} ${cy}H${x(width)+2}L${cx-badgeWidth(label)/2-3} ${labY}`);
    badge(row,cx,labY,label);
  }
  svg.append(element('desc',{},descriptions.join('. ')),g);
}
export function drawWardrobeElevation(svg,parts,core,{width,height,dimensions,unit='mm',lang='en',selectedBay=0,measurementParts=parts}){
  svg.replaceChildren();svg.setAttribute('viewBox','0 0 400 340');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  if(!(width>0&&height>0))return;
  const bays=dimensions?wardrobeClearDimensions(measurementParts):[],bay=bays[selectedBay]??bays[0];
  const initialScale=Math.min(332/width,272/height);
  const gutter=bay&&bay.openings.some((r,i)=>bay.mm*initialScale<badgeWidth(formatWardrobeMeasure(r.mm,unit,lang))+12||
    (i>0&&(r.low+r.high-bay.openings[i-1].high-bay.openings[i-1].low)*initialScale/2<17));
  const available=gutter?266:332,scale=Math.min(available/width,272/height);
  const left=gutter?34+(available-width*scale)/2:(400-width*scale)/2,bottom=(340+height*scale)/2-3;
  Object.assign(svg.dataset,{cadLeft:left,cadScale:scale,cadBottom:bottom});
  const faces=[];
  for(const p of parts.filter(p=>p.pose)){
    const bay=/^bay-(\d+)-/.exec(p.id);
    if(p.id.endsWith('-starax-lift')){
      const layout=staraxLiftLayout(p.width);
      faces.push({p,bay,y:p.pose.origin[1]+layout.pull.end[1],lift:layout});
      continue;
    }
    const v=vertices(p,core),n=v.length/2;
    const rings=[v.slice(0,n),v.slice(n),...Array.from({length:n},(_,i)=>[v[i],v[(i+1)%n],v[n+(i+1)%n],v[n+i]])];
    for(const r of rings){
      const area=r.reduce((sum,[x,,z],i)=>{const [tx,,tz]=r[(i+1)%r.length];return sum+x*tz-tx*z;},0);
      if(Math.abs(area)<.0001)continue;
      faces.push({r,p,bay,y:r.reduce((s,v)=>s+v[1],0)/r.length});
    }
  }
  faces.sort((a,b)=>b.y-a.y);
  for(const {r,p,bay,lift} of faces){
    if(lift){
      const [ox,,oz]=p.pose.origin;
      const x=value=>left+(ox+value)*scale,y=value=>bottom-(oz+value)*scale;
      const group=element('g',{'data-wardrobe-lift':p.id});
      if(bay)group.dataset.bedroomBay=String(Number(bay[1])-1);
      function member(a,b,width,color){
        group.append(element('line',{x1:x(a[0]),y1:y(a[2]),x2:x(b[0]),y2:y(b[2]),stroke:color,
          'stroke-width':Math.max(.8,width*scale),'stroke-linecap':'round'}));
      }
      const {arm,rail,pull,housing}=lift;
      const housingBottom=Math.min(...housing.map(point=>point[1])),housingTop=Math.max(...housing.map(point=>point[1]));
      const mirror=point=>[p.width-point[0],point[1],point[2]];
      for(const flip of [false,true]){
        const point=v=>flip?mirror(v):v;
        group.append(element('rect',{x:x(flip?p.width-arm.pivot[0]:0),y:y(housingTop),
          width:arm.pivot[0]*scale,height:(housingTop-housingBottom)*scale,rx:Math.min(2,4*scale),fill:'#566166'}));
        member(point(arm.pivot),point(arm.top),16,'#78848a');
        const pivot=point(arm.pivot);
        group.append(element('circle',{cx:x(pivot[0]),cy:y(pivot[2]),r:Math.max(1.3,20*scale),fill:'#4c575c'}));
      }
      member(rail.start,rail.end,rail.radius*2,'#8b969a');
      member(pull.start,pull.end,12,'#566166');
      svg.append(group);
      continue;
    }
    const shape=element('polygon',{points:r.map(([x,,z])=>(left+x*scale)+','+(bottom-z*scale)).join(' '),
      fill:wardrobeBackDecors[p.finish]?.color||supplierFinishes[p.finish]?.color||palette[p.finish]||'#a4a8aa',stroke:'#473b30','stroke-width':.7,'stroke-linejoin':'round'});
    if(bay)shape.dataset.bedroomBay=String(Number(bay[1])-1);
    if(p.id.includes('-door-'))shape.dataset.bedroomDoor=p.id;
    svg.append(shape);
  }
  if(dimensions){
    dimensionOverlay(svg,bays,selectedBay,{width,scale,left,bottom,top:bottom-height*scale,gutter},unit,lang);
    guide(svg,left,bottom+15,left+width*scale,bottom+15,formatWardrobeMeasure(width,unit,lang));
    guide(svg,left-13,bottom-height*scale,left-13,bottom,formatWardrobeMeasure(height,unit,lang));
  }
}
export function drawWardrobeDimensions(svg,{width,height,depth,unit='mm',lang='en'}){
  svg.replaceChildren();svg.setAttribute('viewBox','0 0 240 100');
  if(!(width>0&&height>0&&depth>0))return;
  const scale=Math.min(94/width,61/height),w=width*scale,h=height*scale;
  const x=30,y=71;
  svg.append(element('rect',{x,y:y-h,width:w,height:h,fill:'none',stroke:'currentColor','stroke-opacity':.6}));
  guide(svg,x,y+16,x+w,y+16,formatWardrobeMeasure(width,unit,lang));
  guide(svg,x-11,y-h,x-11,y,formatWardrobeMeasure(height,unit,lang));
  const caption=({ar:'العمق',en:'Depth',fr:'Profondeur',tr:'Derinlik',ru:'Глубина'})[lang]||'Depth';
  svg.append(element('text',{x:172,y:47,'text-anchor':'middle','font-size':13,fill:'currentColor'},caption),
    element('text',{x:172,y:65,'text-anchor':'middle','font-size':13,fill:'currentColor',direction:'ltr'},formatWardrobeMeasure(depth,unit,lang)));
}
