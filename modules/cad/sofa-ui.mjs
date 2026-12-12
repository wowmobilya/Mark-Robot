import {isCloth} from './sofa-design.mjs?v=613';
const paths={
  check:'M5 12l4 4L19 6',
  day:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  night:'M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15Z',
  room:'M3 10l9-7 9 7v10h-6v-7H9v7H3z',
  cover:'M3 5h12l3 4-4 7H6L3 12zM7 16l2 4h11V9h-2M7 9h5m-3 3h2',
  explode:'m12 2 9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5',
  comfort:'M5 4q7 2 14 0 3 0 1 4-1 4 0 8 2 5-2 4-6-2-12 0-4 1-2-4 1-4 0-8-2-4 1-4zM8 8l-1 3m10 2-1 3',
  details:'M5 3h10l4 4v14H5zM8 10h8M8 14h8m-8 4h4M14 3v5h5',
  floor:'M2 21V9l6 4V9l6 4 1-10h4l2 18zM6 17h1m4 0h1m4 0h1',
  share:'M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12-7a3 3 0 1 1-6 0 3 3 0 1 1 6 0m0 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 11l6-5M9 13l6 5',
  layouts:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  images:'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M17 9h.1',
  video:'M3 5h12v14H3zM15 10l6-4v12l-6-4',
  close:'M5 5l14 14M5 19L19 5',next:'m9 5 7 7-7 7',hide:'m5 9 7 7 7-7',show:'m5 15 7-7 7 7',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6z',
  palette:'M12 2a10 10 0 0 0 0 20c3 0 1-5 4-5h2c6 0 5-15-6-15zM7 10h.1M11 6h.1M16 8h.1M7 15h.1',
  arrow:'M4 12h16m-6-6 6 6-6 6',
};
export const el=(tag,c='',text)=>{
  const node=document.createElement(tag);if(c)node.className=c;if(text!==undefined)node.textContent=text;return node;
};
export function svg(tag,attrs){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  return node;
}
export function symbol(icon,key){
  const node=icon(paths[key]?'sofa':key);
  if(paths[key])node.firstChild.setAttribute('d',paths[key]);
  if(['next','arrow','browseBack'].includes(key))node.classList.add('cad-directional-icon');
  return node;
}
export function pressed(button,on){button.setAttribute('aria-pressed',String(!!on));return button;}
export function createButtons(icon,l,guard){
  return (id,key,run,label=l(id),cls='')=>{
    const b=el('button','ss-btn '+cls);b.type='button';b.dataset.sofaAction=id;
    b.setAttribute('aria-label',label);b.title=label;
    if(key)b.append(symbol(icon,key));
    if(!cls.includes('ss-icon')||id==='plan')b.append(el('span','',label));
    b.onclick=()=>{if(guard())run(b);};return b;
  };
}
export const cm=n=>Number((n/10).toFixed(1));
export function measure(n,metric='cm'){return (metric==='cm'?cm(n):Number(n.toFixed(1)))+' '+metric;}
export const dimensions=({width,depth},metric='cm')=>(metric==='cm'?cm(width):width)+' × '+measure(depth,metric);
export const cardUrl=id=>new URL('../../assets/cad-home/sofas/'+id+'.webp?v='+(id.startsWith('elegant')?610:606),import.meta.url).href;

export function sofaPlan(data,d,active,metric='cm',onPick){
  const {left,bottom,top,width,depth}=data.bounds;
  const font=Math.max(width,depth)/24,pad=font*2.4;
  const root=svg('svg',{viewBox:[left-pad,-top-pad,width+pad*2,depth+pad*2].join(' '),class:'ss-plan',dir:'ltr'});
  const ink='#354955',accent='#36798c';
  data.units.forEach((u,i)=>{
    const {x,y,yaw,width:w,depth:h,seats}=u;
    const g=svg('g',{transform:'translate('+x+' '+(-y)+') rotate('+(-yaw)+')',fill:d.tones?.[i]??d.color,
      stroke:i===active?accent:ink,'stroke-width':font*(i===active?.092:.045)});
    const a=d.units[i].arm;
    if(data.model.contour){
      // Project the same cover outlines as the 3D model, undoing the unit yaw before the SVG group transform.
      const cos=Math.round(Math.cos(yaw*Math.PI/180)),sin=Math.round(Math.sin(yaw*Math.PI/180));
      for(const p of data.parts.filter(p=>p.furnitureUnit.id===u.id&&/-skin-(seat|roll)$/.test(p.id))){
        const [px,py]=p.pose.origin,dx=(px-x)*cos+(py-y)*sin,dy=(py-y)*cos-(px-x)*sin;
        g.append(svg('polygon',{points:p.points.map(([a,b])=>(a+dx)+','+(-dy-b)).join(' '),fill:p.faceColors?.top??d.color}));
      }
    }else if(d.id==='curved'){
      const base=data.parts.find(p=>p.id.endsWith('-base'));
      for(const p of [base,...data.parts.filter(p=>p.id.includes('seat-foam'))]){
        const [px,py]=p.pose.origin;
        g.append(svg('polygon',{points:p.points.map(([a,b])=>(a+px-x)+','+(-py-b)).join(' ')}));
      }
    }else{
      const rect=(x,y,width,height,fill=d.tones?.[i]??d.color)=>g.append(svg('rect',{x,y,width,height,rx:Math.min(31,width/4),fill}));
      rect(0,-h,w,h);const sw=(w-a*2)/seats;
      for(let s=0;s<seats;s++){rect(a+s*sw,-h,sw,h);rect(a+s*sw,-h,sw,d.units[i].backFoam);}
      rect(0,-h,a,h);rect(w-a,-h,a,h);
    }
    if(onPick){g.style.cursor='pointer';g.onclick=()=>onPick(i);}
    root.append(g);
    if(data.units.length>1){
      const cx=(u.left+u.right)/2,cy=-(u.bottom+u.top)/2;
      const dot=svg('circle',{cx,cy,r:font*.82,fill:i===active?accent:ink,'pointer-events':'none'});
      const label=svg('text',{x:cx,y:cy+font*.32,'font-size':font,fill:'#fff','text-anchor':'middle','pointer-events':'none'});
      label.textContent=i+1;root.append(dot,label);
    }
  });
  function line(x,y,len,angle){
    const g=svg('g',{transform:'translate('+x+' '+y+') rotate('+angle+')'});
    const tick=font*.26;g.append(svg('path',{d:'M0 0h'+len+'M0 '+(-tick)+'v'+tick*2+'M'+len+' '+(-tick)+'v'+tick*2,stroke:ink,'stroke-width':font*.05}));
    const t=svg('text',{x:len/2,y:-font*.24,fill:ink,'text-anchor':'middle','font-size':font});
    t.textContent=measure(len,metric);g.append(t);root.append(g);
  }
  line(left,-bottom+font*1.73,width,0);line(left-font*.7,-bottom,depth,-90);
  return root;
}
export function visibleName(p,l){
  return (p.furnitureUnit?.name??'')+' · '+(p.name||l(isCloth(p)?'cover':'frame'));
}
