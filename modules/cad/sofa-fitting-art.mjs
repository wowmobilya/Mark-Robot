import {svg} from './sofa-ui.mjs?v=613';

// Original category illustrations, not dimensioned supplier drawings. The card
// owns the translated name and focus, so the miniature is purely decorative.
let serial=0;
export function fittingArt(kind){
  const art=svg('svg',{class:'ss-fitting-art','data-fitting-art':kind,viewBox:'0 0 96 68',
    width:70,height:50,'aria-hidden':'true',focusable:'false','pointer-events':'none',
    fill:'none',stroke:'#293e48','stroke-width':1.5,'stroke-linejoin':'round','stroke-linecap':'round'});
  const defs=svg('defs',{}),prefix='ss-metal-'+(++serial)+'-';
  art.append(defs);
  function gradient(key,colors){
    const id=prefix+key;
    const g=svg('linearGradient',{id,x1:0,y1:0,x2:1,y2:.35});
    colors.forEach((color,i)=>g.append(svg('stop',{offset:i/(colors.length-1),'stop-color':color})));
    defs.append(g);
    return 'url(#'+id+')';
  }
  const bright='#f4fafb',ink='#293e48',shade='#526771',gold='#f3c377',teal='var(--ss-key,#397488)';
  const steel=gradient('s',['#748d99','#edf6f7','#a0b2ba','#cddce0']);
  const graphite=gradient('g',['#293e48','#617b85','#2f464f']);
  function shape(type,attrs,fill,stroke,width){
    const element=svg(type,attrs);
    if(fill)element.setAttribute('fill',fill);
    if(stroke)element.setAttribute('stroke',stroke);
    if(width)element.setAttribute('stroke-width',width);
    art.append(element);
    return element;
  }
  const path=(d,...style)=>shape('path',{d},...style);
  const line=(d,color=ink,w=1.5)=>path(d,'none',color,w);
  const oval=(cx,cy,rx,ry,...style)=>shape('ellipse',{cx,cy,rx,ry},...style);
  const pin=(x,y,r=3)=>oval(x,y,r,r,gold,ink,1.25);
  const slot=(x,y)=>oval(x,y,2.5,1.5,ink,bright,.85);
  function bar(d,w=7,color=steel){
    line(d,ink,w+2.5);
    // A solid stroke keeps horizontal and vertical rails visible even when
    // their SVG object bounding box has zero width or height.
    line(d,color===steel?'#b3c6cc':color,w);
    line(d,color===steel?bright:'#c8e7ec',.9).setAttribute('transform','translate(0 -1)');
  }
  function plate(x,y,w,h){
    const a=w/2,b=h/2;
    path(`M${x-a} ${y}l${a} ${b} ${a} -${b}v5l-${a} ${b} -${a} -${b}Z`,graphite);
    path(`M${x-a} ${y}l${a} -${b} ${a} ${b} -${a} ${b}Z`,steel);
    for(const side of [-1,1]){
      slot(x+side*a*.68,y);slot(x,y+side*b*.68);
    }
  }
  function disc(x,y,r,fill=steel,h=6){
    const b=r*.36;
    path(`M${x-r} ${y}v${h}a${r} ${b} 0 0 0 ${r*2} 0v-${h}Z`,graphite);
    oval(x,y,r,b,fill);
  }
  function arrow(d,tip){
    line(d,teal,2.7);path(tip,teal,teal);
  }
  oval(49,58,31,4,'#223d49','none').setAttribute('opacity','.12');
  switch(kind){
    case 'leg':
      disc(48,52,14,graphite,4);
      path('M41 34v18q7 5 14 0V34Z',steel);
      line('M42 44l12-2m-12 6 12-2m-12 6 12-2',shade);
      path('M37 17v22q11 7 22 0V17Z',graphite);
      path('M37 34q11 7 22 0v5q-11 7-22 0Z',gold);
      plate(48,15,58,23);
      break;
    case 'spider':
      bar('M19 37l29-13 30 12M48 24L12 49M48 24l35 25',6,shade);
      path('M43 14h10l4 21-9 7-9-7Z',steel);
      path('M8 56l31-26 9 5 9-5 31 26v4l-9-1-31-16-31 16-9 1Z',graphite);
      line('M14 55l34-18 34 18',gold);
      plate(48,14,49,20);
      break;
    case 'plate':
      plate(47,38,78,34);
      disc(47,30,21,teal,7);
      plate(47,24,78,34);
      oval(47,24,12,5,graphite);oval(47,24,7,3,gold);
      break;
    case 'bracket':
      path('M12 44V18L48 5v26L84 44 47 59Z',steel);
      path('M12 44l36-13V5L12 18Z',graphite);
      path('M12 44l35 15 37-15v5L47 64 12 49Z',shade);
      path('M31 37V20l21 25-4 2Z',teal);
      pin(20,26);pin(40,18);slot(43,51);slot(68,43);
      break;
    case 'joint':
      path('M8 35l7-16 30-11 37 13 6 8-35 14Z',steel);
      path('M8 35l9-3 3 4 6-6 4 4 6-6 4 4 6-6 4 4 7-6 5 4 19-7 7 8-35 16Z',graphite);
      path('M8 35l26 1 12 5 21-8 13 8-30 15-35-12Z',steel);
      path('M15 44l35 12 30-15v5L50 61 15 49Z',shade);
      line('M25 21l18-7 21 7',teal,3);
      slot(42,20);slot(36,43);slot(53,46);pin(72,29,4);
      break;
    case 'lock':
      path('M8 43V30l44-17 21 9v13L28 55Z',graphite);
      path('M8 30l43-17 22 9-45 20Z',steel);
      line('M28 42v13');
      path('M18 33l30-12 13 5-32 14Z',teal);
      bar('M26 35l37-23 17 7-1 8-12 6',4);
      pin(28,35);pin(63,25);
      path('M61 43l19-9 10 4-19 10Z',steel);slot(76,41);
      break;
    case 'head':
      bar('M25 55V33L17 18M60 61V39L52 24',6);
      path('M9 10l52 6 7 16-52-6Z',graphite);
      line('M14 14l44 5','#cce1e3');
      bar('M25 33l35 6',4,teal);
      for(const [x,y] of [[25,33],[60,39]]){
        oval(x,y,6,6,steel);pin(x,y,2.8);
      }
      arrow('M71 11Q83 15 82 29','M77 26l9-1-4 8Z');
      break;
    case 'back':
      path('M13 20L61 7l3 8-48 14Z',steel);
      bar('M22 55l-8-32L61 10l9 32',6,shade);
      bar('M37 60l-7-33L77 14l9 32',6);
      path('M16 49l14-4 13 8-16 5ZM62 37l14-4 13 8-15 4Z',teal);
      pin(22,48);pin(37,53);pin(71,37);pin(84,41);
      break;
    case 'arm':
      path('M9 47l49-8 22 9-50 11Z',steel);
      path('M9 47l21 12 50-11v4L30 64 9 52Z',shade);
      bar('M26 45L48 14l30-4',9,teal);
      bar('M31 46l21-27 28-5',5);
      oval(28,45,10,9,graphite);pin(28,45,4);
      slot(50,50);pin(52,18);
      arrow('M69 24q9 2 12 12','M76 35l9-3-2 8Z');
      break;
    case 'slide':
      for(const [x,y] of [[8,32],[21,53]]){
        path(`M${x} ${y}v-10l40-14 9 4v10l-40 14Z`,steel);
        path(`M${x} ${y}l39-14v-10L${x} ${y-10}Z`,graphite);
        bar(`M${x+19} ${y-8}l45-16`,5);
        bar(`M${x+27} ${y-5}l38-13`,3,teal);
        pin(x+7,y-7,2);
      }
      break;
    case 'swivel':
      disc(47,47,31,graphite);
      disc(47,40,23,steel);
      path('M39 23v16q8 6 16 0V23Z',teal);
      disc(47,20,27,steel,4);
      oval(47,20,9,4,graphite);slot(28,20);slot(66,20);
      arrow('M12 26C-2 3 76-4 85 20','M80 19l8-3-2 8Z');
      break;
    case 'spring':{
      let wire='M7 41v-8';
      for(let i=0;i<4;i++)wire+='q0-10 5-10t5 10v11q0 10 5 10t5-10V33';
      bar(wire+'v-7',4);
      line('M7 41v-5m80-8v-5',teal,6);
      break;
    }
    case 'clip':
      path('M10 38l39-16 39 15v6L49 59 10 44Z',graphite);
      path('M10 38l39-16 39 15-39 16Z',steel);
      path('M25 33V22c0-10 13-16 21-10l22 9c11 3 10 19 2 23l-10-5-25-1Z',steel);
      path('M25 33V22c0-11 21-13 21 1v18l-5-2V24c0-7-10-6-10 0v11Z',teal);
      bar('M18 24l44 18',5,gold);
      slot(49,46);slot(79,37);
      break;
    case 'profile':
      path('M10 33L63 9l23 7v17L33 59 10 51Z',graphite);
      path('M10 33L63 9l6 2-53 24Zm17 6 53-25 6 2-53 25Z',steel);
      path('M16 35l53-24v9L16 46Z',shade);
      path('M16 46l53-26 11 4-53 27Z',gold);
      path('M10 33l6 2v9l11 4v-9l6 2v18l-23-8Z',steel);
      break;
    case 'recline':
      bar('M20 54l8-12 47-8 8 12-63 8',5,shade);
      bar('M9 12l16 26 26-12 19 13 18-11M28 49l13-18 12 11 24-16',5);
      bar('M18 36l55-13 11 5',6,teal);
      for(const [x,y] of [[18,36],[41,31],[53,43],[73,23],[70,39]])pin(x,y);
      break;
    case 'bed':
      path('M7 34l29-16 22 6 31 16-30 17-52-15Z',graphite);
      path('M7 34l29-16 13 4-28 16Zm16 5 28-16 14 5-28 15Zm17 5 28-15 18 7-28 15Z',steel);
      line('M15 39v11m41 3v10m28-20v10',shade,5);
      bar('M23 45l9-10 12 15',3,teal);
      pin(23,45);pin(44,50);
      arrow('M56 14h23','M77 10l7 4-7 4Z');
      break;
    case 'piston':
      bar('M14 53l68-40',6);
      bar('M23 48l31-18',14,shade);
      bar('M48 23l10 17',4,gold);
      path('M20 42l20-12-7-12q-3-4-9 0l-9 6q-5 3-2 8Z',graphite);
      line('M17 34l18-11M20 39l18-11',bright,1);
      oval(12,54,7,7,steel);oval(84,12,7,7,steel);
      oval(12,54,3,3,ink);oval(84,12,3,3,ink);
      break;
    case 'table':
      plate(31,50,40,15);
      bar('M31 50V34l31-10V16',6,shade);
      disc(61,15,28,steel,5);
      pin(32,34);
      arrow('M48 42q31 8 36-9','M80 33l7-5v9Z');
      break;
    case 'cup':
      path('M24 20l4 32c3 11 37 11 40 0l4-32Z',graphite);
      line('M31 26l3 24m5-22 2 24','#b9cacf',1.2);
      disc(48,18,31,steel,4);
      oval(48,18,23,8,ink);
      path('M29 20q20-8 38 0-18 9-38 0Z',shade);
      break;
    case 'power':
      disc(47,36,36,steel,8);
      disc(47,28,34,graphite,8);
      oval(47,28,27,9,'none','#9fe6e4',1.4);
      path('M50 19L35 30h10l-2 7 16-12H48Z',gold,'none');
      line('M35 50h9m8 0h7',bright,2);
      break;
    case 'light':
      disc(44,53,18);
      bar('M45 53C25 12 35 7 62 17',5,shade);
      path('M49 20l8-8q3-3 9 0l14 13-32 3Z',graphite);
      oval(64,26,16,5,'#ffe6ac');
      line('M54 36l-5 7m15-6v9m10-10 5 7','#cd8935',2.7);
      break;
    case 'sound':
      path('M10 21L76 10l10 7v30L20 58 10 51Z',steel);
      path('M20 28l66-11v30L20 58Z',graphite);
      for(const x of [34,72]){
        const y=x===34?40:34;
        oval(x,y,10,11,ink,'#c4d4df');oval(x,y,5,6,shade);pin(x,y,2.5);
      }
      line('M48 43v-9m5 8V30m5 11v-7','#a2eeed',2);
      break;
    case 'massage':
      line('M18 27q0 25 32 7t28 13L60 55',shade,3);
      for(const [x,y] of [[28,20],[62,33]]){
        disc(x,y,18,graphite,10);
        oval(x,y,11,4,teal,bright);pin(x,y,2);
      }
      path('M25 48l20-5 15 7v8l-22 6-13-8Z',steel);
      line('M31 50l11 7 12-4',teal,3);
      break;
    case 'footrest':
      bar('M12 54l34-31 20 25M19 27l21 23 30-29M18 55l44-7',5,shade);
      bar('M12 20l27 29 25-20M12 54l27-28 20 19',5);
      path('M7 16l39-6 7 10-39 7Z',graphite);
      path('M52 23l22-4 15 18-23 5Z',teal);
      line('M58 25l13-2 11 12',bright);
      pin(12,54);pin(39,49);pin(39,26);pin(26,39);
      break;
    default:
      plate(48,32,68,32);
  }
  return art;
}
