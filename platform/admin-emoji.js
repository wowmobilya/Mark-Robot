/* Original local Mark Admin artwork. URLs are built only from the named shapes
   below. The pictogram is decorative, the control owns its translated name. */
(()=>{
  'use strict';
  const palette={
    pearl:['#ffffff','#ecf5ff','#a8bfd8','#7592b3'],
    ice:['#eefaff','#aed6ff','#598dc6','#34577e'],
    slate:['#88aad1','#304d72','#142c4d','#0a182b'],
    mint:['#e6fff9','#94e6d1','#52ad9a','#337569'],
    amber:['#fff4d9','#ffd192','#da994e','#976332'],
    rose:['#fff0ef','#ffb6be','#de788a','#9f4d60']
  };
  const ink='#10233e',f=id=>'url(#'+id+')';
  const path=(d,c='ice')=>'<path fill="'+f(c)+'" d="'+d+'"/>';
  // Internal marks need the full stroke contrast even on a 16px button icon.
  const line=(d,c=ink,w=2.7)=>'<path fill="none" stroke="'+c+'" stroke-opacity="1" stroke-width="'+w+'" d="'+d+'"/>';
  const rect=(x,y,w,h,r=4,c='ice')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f(c)+'"/>';
  const dot=(x,y,r,c='ice')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f(c)+'"/>';
  const mirror=shape=>'<g transform="translate(32 0) scale(-1 1)">'+shape+'</g>';
  const smile=(x=16,y=14,w=4)=>line('M'+(x-w)+' '+y+'v2M'+(x+w)+' '+y+'v2',ink,3)+line('M'+(x-3.3)+' '+(y+5.5)+'q3.3 3.3 6.6 0',ink,2);
  const bubble=path('M2 14C2-2 30-2 30 14Q30 21 24 24L26 30 16 26Q2 26 2 14Z','pearl');
  const tick=line('M9.5 16.5l4.3 4.3 9-10',ink,3.6);
  const gear=path('M13 1H19L20 5 23 7 27 6 31 12 27 15V18L30 21 27 27 22 26 20 27 19 31H13L12 27 9 26 5 27 2 21 5 18V14L1 12 5 6 9 7 12 5Z','pearl')+dot(16,16,7.4,'slate')+dot(16,16,4);
  const time=dot(16,16,15)+dot(16,16,12,'pearl')+line('M16 8v8l6 3',ink,3.1);
  const bell=dot(16,26,5)+path('M13 5Q16-2 19 5 26 7 26 16L30 22Q31 25 27 25H5Q1 25 2 22L6 16Q6 7 13 5Z','pearl')+line('M11 14q0-4 4-5','#729ccd',2.3);
  const eye=path('M1 16Q16-6 31 16 16 38 1 16','pearl')+dot(16,16,8,'slate')+dot(14,14,2.5,'pearl');
  const arrow=path('M2 13H19L13 7 17 3 30 16 17 29 13 25 19 19H2Z','pearl');
  const tray=path('M2 21H7V25H25V21H30V27Q30 30 27 30H5Q2 30 2 27Z');
  const tools={
    home:path('M4 13 16 3 28 13V26Q28 30 24 30H8Q4 30 4 26Z','pearl')+path('M1 13 14 2Q16 0 18 2L31 13 28 17 16 7 4 17Z')+smile(16,16,4.5),
    companies:rect(1,11,30,19,3)+rect(6,2,20,28,3,'pearl')+line('M12 9h1M19 9h1M12 16h1M19 16h1',ink,3.8)+rect(13,22,6,8,1,'slate'),
    apps:rect(1,1,13,13)+rect(18,1,13,13,4,'pearl')+rect(1,18,13,13,4,'pearl')+dot(24.5,24.5,6.5),
    shield:path('M16 1 30 6V13Q30 24 16 31 2 24 2 13V6Z')+path('M16 5 26 9V13Q26 21 16 27 6 21 6 13V9Z','pearl')+tick,
    lock:line('M8 15V11a8 8 0 0 1 16 0v4','#83b6e9',4.8)+rect(2,12,28,18,5,'pearl')+dot(16,19,3.6,'slate')+line('M16 20v5',ink,3.2),
    key:path('M17 10 2 25V30H9V26H14V22H18L22 17Z')+dot(21,11,10,'pearl')+dot(22,10,4,'slate'),
    check:dot(16,16,15,'mint')+tick,
    warning:path('M13 4Q16 0 19 4L31 25Q32 29 27 29H5Q0 29 1 25Z','amber')+line('M16 11v7M16 24v.1',ink,3.8),
    clock:time,calendar:rect(2,5,28,25,5,'pearl')+rect(2,5,28,9,3)+line('M10 3v5M22 3v5','#446a92',3.6)+line('M9 19h1M15 19h1M21 19h1M9 25h1M15 25h1',ink,3),
    pin:path('M18 2 30 14 25 15 20 21 20 26 6 12 11 12 17 7Z','ice')+line('M12 20 4 28','#a4cdf4',3.5),
    search:path('M17 21 21 17 31 27 27 31Z')+dot(13,13,12,'pearl')+dot(13,13,8,'slate')+line('M9 13q0-4 4-4','#eaf7ff',2.5),
    filter:line('M3 7H29M3 16H29M3 25H29','#82b3e8',3.2)+dot(10,7,4.7,'pearl')+dot(23,16,4.7,'pearl')+dot(14,25,4.7,'pearl'),
    star:path('M16 1 21 10 31 12 24 20 25 30 16 25 7 30 8 20 1 12 11 10Z','pearl')+smile(16,13,3.3),
    compare:rect(1,4,13,24,4)+rect(18,4,13,24,4,'pearl')+line('M6 11h3M6 17h3M6 23h3M23 11h3M23 17h3'),
    copy:rect(1,1,20,22)+rect(10,9,21,22,4,'pearl')+line('M15 16h10M15 22h7'),
    list:rect(4,4,24,26,4,'pearl')+rect(10,1,12,7,2)+line('M10 13h12M10 19h12M10 25h7'),
    undo:path('M2 13 15 2V9Q31 9 30 29 25 17 15 17V24Z','pearl'),
    edit:rect(2,6,23,24,5,'pearl')+path('M8 24 10 16 24 2Q29 1 31 8L17 22Z')+line('M22 5l5 5M9 23l3-1'),
    save:rect(3,2,26,28,5)+rect(9,2,14,10,2,'slate')+rect(8,17,16,13,2,'pearl')+line('M12 23h8'),
    trash:path('M5 11H27L25 28Q24 31 16 31T7 28Z','rose')+rect(3,5,26,5,2,'pearl')+rect(11,2,10,4,2,'pearl')+line('M12 16v8M20 16v8'),
    plus:dot(16,16,15,'pearl')+line('M16 8v16M8 16h16',ink,3.8),
    refresh:path('M2 14A14 14 0 0 1 25 6L30 2V15H17L21 11Q13 4 7 15Z')+path('M30 18A14 14 0 0 1 7 26L2 30V17H15L11 21Q19 28 25 17Z','pearl'),
    close:dot(16,16,15,'pearl')+line('M10 10l12 12M22 10 10 22',ink,3.6),
    people:dot(24,10,6.3)+rect(14,18,17,10,5)+rect(1,18,21,12,6,'pearl')+dot(11.5,9,7,'pearl'),
    profile:rect(3,19,26,11,5.5)+dot(16,9,8,'pearl'),
    plan:rect(1,5,30,23,5,'pearl')+line('M3 12h26',ink,4.4)+rect(5,18,9,6,1)+line('M20 22h5'),
    chart:rect(2,19,7,12,2,'pearl')+rect(12,15,7,16,2)+rect(22,10,7,21,2,'pearl')+line('M3 13 11 7 17 9 27 2','#92caff',3.5),
    gear,settings:gear,bell,eye,
    eyeOff:eye+line('M4 4 28 28',ink,6)+line('M4 4 28 28','#c7e0ff',3.5),
    send:path('M1 14 30 2 22 30 14 21 9 26 9 18Z')+path('M9 18 27 5 14 21 9 26Z','pearl'),
    folder:rect(1,4,14,12)+rect(1,8,30,20)+rect(1,13,30,16,4,'pearl')+line('M7 20h8'),
    stop:dot(16,16,15,'rose')+line('M9 16H23',ink,4),
    info:dot(16,16,15)+line('M16 15v9M16 8v.3',ink,3.8),
    mail:rect(1,6,30,22,5,'pearl')+line('M4 11 16 19 27 11')+dot(26,7,5,'rose'),
    support:dot(16,15,11,'pearl')+line('M3 16V14a13 12 0 0 1 26 0v7q0 8-12 8','#81bfed',3.4)+rect(1,12,6,12,3)+rect(25,12,6,12,3)+smile(16,12),
    server:rect(1,2,30,13,4,'pearl')+rect(1,17,30,13)+line('M7 9h8M7 23h8')+dot(24,9,3,'slate')+dot(24,23,3,'slate'),
    robot:rect(1,12,30,12)+line('M16 9V4','#70b1dc')+dot(16,4,3)+rect(4,7,24,22,7,'pearl')+smile(16,14),
    money:dot(16,16,15)+dot(16,16,12,'pearl')+line('M21 10H14C8 10 8 16 14 16H18C24 16 24 22 18 22H11M16 7v18',ink,2.8),
    heart:path('M16 29C-9 13 5-5 16 8 27-5 41 13 16 29','rose')+smile(16,13),
    smile:bubble+smile(16,11,5),
    lightning:path('M17 1 3 19H14L12 31 29 12H19L23 1Z','ice'),
    phone:path('M4 3Q0 4 3 12 10 29 26 30 30 29 30 22L21 18 17 21Q12 19 10 14L14 10 9 2Z','pearl')+line('M19 4q8 0 9 9M19 10q3 0 3 3','#86baf0',3.2),
    chat:rect(1,1,22,16,6)+bubble+smile(16,11,5),
    screen:rect(1,2,30,22,4)+rect(4,5,24,16,3,'slate')+line('M10 29h12M16 24v5','#acd5fe',3),
    download:tray+path('M12 2H20V12H27L16 23 5 12H12Z','pearl'),
    upload:tray+path('M16 1 27 12H20V21H12V12H5Z','pearl'),
    play:dot(16,16,15)+path('M12 8 25 16 12 24Z','slate'),
    pause:dot(16,16,15)+line('M12 10v12M20 10v12',ink,3.8),
    sparkles:path('M13 3Q15 15 25 17 16 18 13 31 10 19 1 17 10 16 13 3')+path('M25 1 27 6 31 8 27 10 25 16 23 10 18 8 23 6Z','pearl'),
    next:arrow,previous:mirror(arrow),
    login:path('M13 2H27Q30 2 30 5V27Q30 30 27 30H13V25H25V7H13Z')+path('M1 13H11L8 10 11 7 21 16 11 25 8 22 11 19H1Z','pearl'),
    logout:path('M18 2H5Q2 2 2 5V27Q2 30 5 30H18V25H7V7H18Z')+path('M11 13H21L18 10 21 7 31 16 21 25 18 22 21 19H11Z','pearl'),
    expand:path('M2 13V2H13V7H7V13ZM19 2H30V13H25V7H19ZM30 19V30H19V25H25V19ZM13 30H2V19H7V25H13Z','pearl'),
    collapse:path('M2 8H8V2H13V13H2ZM19 2H24V8H30V13H19ZM30 24H24V30H19V19H30ZM13 30H8V24H2V19H13Z','pearl'),
    palette:path('M16 2C-2 2-4 30 15 30Q20 30 19 25C17 21 19 19 24 20C34 22 33 2 16 2Z','pearl')+dot(9,18,3,'slate')+dot(13,10,3)+dot(22,11,3,'slate'),
    more:dot(5,16,4,'pearl')+dot(16,16,4,'pearl')+dot(27,16,4,'pearl'),
    menu:rect(2,4,28,5,2.5,'pearl')+rect(2,14,28,5,2.5)+rect(2,24,28,5,2.5,'pearl'),
    notification:bell+dot(25,7,6,'rose'),
    link:line('M14 9l4-4a6.4 6.4 0 0 1 9 9l-4 4M18 23l-4 4a6.4 6.4 0 0 1-9-9l4-4','#89b9ee',4.6)+line('M11 21l10-10','#ebf4ff',4.6),
    globe:dot(16,16,15,'pearl')+line('M3 16H29M16 3Q3 16 16 29 29 16 16 3Z','#284869',2.5),
    moon:path('M16 1C-4 3-3 31 16 31Q27 31 31 20C19 24 9 13 16 1Z','pearl')+path('M24 1 26 6 31 8 26 10 24 15 22 10 17 8 22 6Z'),
    sun:dot(16,16,8,'pearl')+line('M16 2v2M16 28v2M2 16h2M28 16h2M6 6l1.5 1.5M24.5 24.5l1.5 1.5M6 26l1.5-1.5M24.5 7.5l1.5-1.5','#9acaff',3.6)
  };
  tools.redo=mirror(tools.undo);tools.back=tools.previous;tools.sliders=tools.filter;
  tools.reset=tools.refresh;tools.history=time;tools.tools=gear;
  const patterns=new Map();
  function url(key){
    if(!patterns.has(key)){
      const shape=tools[key];
      const defs=Object.entries(palette).filter(([id])=>shape.includes(f(id))).map(([id,[a,b,c,d]])=>
        '<radialGradient id="'+id+'" cx=".34" cy=".12" r=".99"><stop stop-color="'+a+'"/><stop offset=".48" stop-color="'+b+'"/><stop offset=".84" stop-color="'+c+'"/><stop offset="1" stop-color="'+d+'"/></radialGradient>').join('');
      const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs><g stroke="#122642" stroke-opacity=".62" stroke-width="1.2" paint-order="stroke">'+shape+'</g></svg>';
      patterns.set(key,'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
    }
    return patterns.get(key);
  }
  function apply(el,key,mode){
    if(el&&Object.hasOwn(tools,key)){
      el.dataset[mode]=key;
      el.style.setProperty('--ma-image',url(key));
    }
    return el;
  }
  function mark(el,key){return apply(el,key,'maIcon');}
  function art(el,key){
    if(!el||!Object.hasOwn(tools,key))return el;
    el.replaceChildren();el.setAttribute('aria-hidden','true');return apply(el,key,'maArt');
  }
  const routes={home:'home',companies:'companies',plans:'plan',calls:'phone',support:'support',settings:'settings',
    manufacturing:'tools','server-guide':'server',apps:'apps',devices:'screen',activation:'key',subscription:'calendar',usage:'chart',management:'settings',overview:'eye'};
  function route(el,id){return art(el,routes[id]);}
  // Delegation also covers controls built after the first company read.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const timers=new WeakMap();
  function clear(event){
    const control=event.target.closest?.('[data-ma-go]');
    if(!control)return;
    clearTimeout(timers.get(control));
    timers.delete(control);
    control.removeAttribute('data-ma-go');
  }
  document.addEventListener('pointerdown',clear,true);
  document.addEventListener('keydown',event=>{
    if(event.key===' '||event.key==='Enter')clear(event);
  },true);
  document.addEventListener('click',event=>{
    if(document.hidden||reduced.matches||document.documentElement.dataset.wfMotion==='reduced')return;
    const control=event.target.closest?.('button,a,summary,[role=button]');
    if(!control||control.matches(':disabled,[aria-disabled=true]')||
      (!control.dataset.maIcon&&!control.querySelector('[data-ma-art],[data-ma-icon]')))return;
    clearTimeout(timers.get(control));
    control.setAttribute('data-ma-go','');
    timers.set(control,setTimeout(()=>{
      control.removeAttribute('data-ma-go');
      timers.delete(control);
    },460));
  },true);
  window.WFAdminEmoji=Object.freeze({mark,art,route});
})();
