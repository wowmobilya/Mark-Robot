/* Local Mark Admin expressions. Original 32-unit pictograms, no fonts or remote emoji.
   Only named artwork is allowed in the image URL. Never interpolate account data. */
(()=>{
  'use strict';
  const palette={
    ice:['#ecfdff','#8ecafa','#487fae'],pearl:['#fff','#e0edfb','#90abc5'],
    mint:['#cdfff4','#6bd6bc','#259c97'],amber:['#fff2be','#ffcb73','#df873c'],
    rose:['#ffe2de','#ff99a7','#d45d76'],slate:['#9ec7ed','#487399','#183459']
  };
  const ink='#102946',f=c=>'url(#'+c+')';
  const path=(d,c='ice')=>'<path fill="'+f(c)+'" d="'+d+'"/>';
  const line=(d,c=ink,w=2.3)=>'<path fill="none" stroke="'+c+'" stroke-width="'+w+'" d="'+d+'"/>';
  const rect=(x,y,w,h,r=4,c='ice')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f(c)+'"/>';
  const dot=(x,y,r,c='ice')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f(c)+'"/>';
  const eyes=(x=16,y=15,w=4)=>line('M'+(x-w)+' '+y+'v1.7M'+(x+w)+' '+y+'v1.7',ink,2.7);
  const smile=(x=16,y=15,w=4)=>eyes(x,y,w)+line('M'+(x-2.8)+' '+(y+5)+'q2.8 2.6 5.6 0',ink,1.8);
  const bubble=(tone='pearl')=>path('M4 13C4 0 31 0 31 15Q31 21 25 24L27 30 17 26C8 26 4 21 4 13Z',tone);
  const tick=(x=16,y=16)=>line('M'+(x-6)+' '+y+'l4 4 8-9',ink,3.2);
  const gear=path('M13 2H19L20 6 24 7 27 6 30 11 27 15V18L30 21 27 26 22 25 20 26 19 30H13L12 26 9 25 5 26 2 21 5 18V14L2 11 5 6 9 7 12 6Z')+dot(16,16,7,'slate')+dot(16,16,4,'pearl');
  const archive=rect(5,4,22,26,4,'pearl')+rect(10,2,12,6,2)+line('M10 13h12M10 18h12M10 23h7');
  const person=rect(3,18,26,12,6)+dot(16,10,8,'pearl')+smile(16,8,3);
  const building=rect(2,11,28,18,3,'ice')+rect(7,3,18,26,3,'pearl')+line('M12 9h1M19 9h1M12 15h1M19 15h1M16 23v5',ink,3.2);
  const time=dot(16,16,14,'ice')+dot(16,16,11,'pearl')+line('M16 8v8l6 3',ink,2.9)+dot(16,16,1.8,'slate');
  const tools={
    home:path('M5 13 16 3 27 13V26Q27 29 24 29H8Q5 29 5 26Z','pearl')+line('M3 15 16 4 29 15','#6aaee9',4.5)+smile(16,17),
    companies:building,apps:rect(2,2,13,13)+rect(17,2,13,13,5,'pearl')+rect(2,17,13,13,5,'pearl')+rect(17,17,13,13,6,'mint'),
    shield:path('M16 2 29 7V13Q29 24 16 31 3 24 3 13V7Z')+tick(),
    lock:line('M8 15V11a8 8 0 0 1 16 0v4','#a0cefa',4)+rect(3,12,26,18,5,'pearl')+dot(16,20,3,'slate')+line('M16 20v5'),
    key:line('M15 17 5 27M10 22l3 3M6 26l2 2','#ffc76d',4)+dot(21,11,9,'amber')+dot(22,10,3.5,'slate'),
    check:dot(16,16,14,'mint')+tick(),warning:path('M13 5Q16 0 19 5L30 24Q32 29 26 29H6Q0 29 2 24Z','amber')+eyes(16,15,3.8)+line('M13 23q3-3 6 0'),
    clock:time,calendar:rect(2,5,28,25,5,'pearl')+rect(2,5,28,9,3,'ice')+line('M10 4v5M22 4v5','#305479',3.6)+line('M9 19h1M15 19h1M21 19h1M9 24h1M15 24h1',ink,3),
    pin:path('M18 2 30 14 25 15 20 21 20 26 6 12 11 12 17 7Z','rose')+line('M12 20 4 28','#9fcafb',3),
    search:line('M20 20 29 29','#76aeda',5)+dot(13,13,11,'pearl')+dot(13,13,8)+line('M8 13q0-5 5-5','#fff'),
    filter:line('M3 8H29M3 16H29M3 24H29','#87c6f8',2.6)+dot(10,8,4,'pearl')+dot(23,16,4,'mint')+dot(14,24,4,'pearl'),
    star:path('M16 1 21 10 31 12 24 20 25 30 16 25 7 30 8 20 1 12 11 10Z','amber')+smile(16,14,3),
    compare:rect(2,4,12,24,4)+rect(18,4,12,24,4,'pearl')+line('M6 11h4M6 16h4M6 21h4M22 11h4M22 16h4'),
    copy:rect(2,2,20,23)+rect(10,9,20,21,4,'pearl')+line('M15 16h10M15 21h7'),list:archive,
    undo:path('M3 13 15 2V9Q31 9 29 28 25 17 15 17V24Z'),
    edit:rect(2,5,23,25,5,'pearl')+path('M10 23 12 16 25 2Q29 1 31 7L17 21Z','amber')+line('M23 6l4 4M10 23l3-1'),
    save:rect(3,3,26,26,5)+rect(9,3,14,9,2,'slate')+rect(8,17,16,12,2,'pearl')+line('M12 22h8'),
    trash:path('M5 9H27L25 28Q22 31 7 28Z','rose')+rect(3,5,26,5,2,'pearl')+rect(11,2,10,4,2,'pearl')+line('M12 15v8M20 15v8'),
    plus:dot(16,16,14)+line('M16 9v14M9 16h14',ink,3.6),
    refresh:path('M3 14A13 13 0 0 1 25 7L29 3V15H17L21 11Q13 4 7 15Z')+path('M29 18A13 13 0 0 1 7 25L3 29V17H15L11 21Q19 28 25 17Z','pearl'),
    close:dot(16,16,14,'pearl')+line('M10 10l12 12M22 10 10 22',ink,3),
    people:dot(23,10,6)+rect(14,17,17,11,5)+rect(1,16,21,14,6,'pearl')+dot(11,9,7,'pearl')+eyes(11,8,2.7),profile:person,
    plan:rect(2,6,28,22,5)+line('M4 13h24',ink,4)+rect(6,19,8,5,1,'amber')+line('M20 22h5'),
    chart:rect(2,18,7,12,2,'pearl')+rect(12,13,7,17,2)+rect(22,8,7,22,2,'mint')+line('M3 12 10 6 16 8 26 2','#88e3d8',2.8),
    gear,settings:gear,bell:dot(16,26,5,'amber')+path('M16 2Q27 3 27 16L30 22Q30 26 16 26T2 22L5 16Q5 3 16 2','amber')+smile(16,12),
    eye:path('M1 16Q16-6 31 16 16 38 1 16','pearl')+dot(16,16,9)+dot(16,16,6,'slate')+dot(14,14,2,'pearl'),
    send:path('M1 14 30 2 22 30 14 21 9 26 9 18Z')+path('M9 18 27 5 14 21 9 26Z','pearl'),
    folder:rect(2,4,14,13,4)+rect(2,8,28,21,4)+rect(2,13,28,16,4,'pearl')+smile(16,18),
    stop:dot(16,16,14,'rose')+line('M9 16H23',ink,4),info:dot(16,16,14)+line('M16 15v8M16 9v.3',ink,3.5),
    mail:rect(2,6,28,21,5,'pearl')+line('M5 10 16 18 27 10','#45688b')+dot(26,7,5,'rose'),
    support:dot(16,16,12,'pearl')+line('M3 16V14a13 12 0 0 1 26 0v7q0 7-11 7','#81bfed',3)+rect(0,12,6,12,3)+rect(26,12,6,12,3)+smile(16,13),
    server:rect(2,3,28,12,4,'pearl')+rect(2,17,28,12)+line('M8 9h7M8 23h7')+dot(24,9,3,'mint')+dot(24,23,3,'mint'),
    robot:rect(1,12,30,12)+line('M16 9V4','#70b1dc')+dot(16,4,3,'amber')+rect(4,7,24,21,7,'pearl')+smile(16,14),
    money:dot(16,16,14,'amber')+line('M21 10H14C8 10 8 16 14 16H18C24 16 24 22 18 22H11M16 7v18','#855128',2.8),
    heart:path('M16 29C-9 13 5-5 16 8 27-5 41 13 16 29','rose')+smile(16,13),
    smile:bubble()+smile(17,12,5),
    lightning:path('M18 1 4 19H14L12 31 29 12H19L22 1Z','amber'),
    phone:path('M4 3Q0 4 3 12 10 29 26 30 30 29 30 22L21 18 17 21Q12 19 10 14L14 10 9 2Z','mint'),
    chat:rect(1,2,20,17,6)+bubble()+smile(17,12,5),
    screen:rect(1,3,30,22,4)+rect(4,6,24,16,3,'slate')+line('M10 29h12M16 24v5','#b2d9fe',3),
    download:rect(2,21,28,9,4)+path('M12 2H20V12H27L16 23 5 12H12Z','pearl'),
    play:dot(16,16,14)+path('M12 8 24 16 12 24Z','slate'),
    pause:dot(16,16,14)+line('M12 10v12M20 10v12',ink,3.2),
    sparkles:path('M13 3Q15 15 25 17 16 18 13 31 10 19 1 17 10 16 13 3','amber')+path('M25 1 27 6 32 8 27 10 25 16 23 10 18 8 23 6Z','pearl')
  };
  tools.redo='<g transform="translate(32 0) scale(-1 1)">'+tools.undo+'</g>';
  tools.reset=tools.refresh;tools.history=time;tools.tools=gear;
  const patterns=new Map();
  function url(key){
    if(!patterns.has(key)){
      const shape=tools[key];
      const defs=Object.entries(palette).filter(([id])=>shape.includes(f(id))).map(([id,[a,b,c]])=>
        '<radialGradient id="'+id+'" cx=".36" cy=".16" r=".93"><stop stop-color="'+a+'"/><stop offset=".62" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></radialGradient>').join('');
      const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 34 35" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs><g stroke="#234566" stroke-opacity=".26" stroke-width=".8">'+shape+'</g></svg>';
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
  const clear=event=>event.target.closest?.('[data-ma-go]')?.removeAttribute('data-ma-go');
  document.addEventListener('pointerdown',clear,true);
  document.addEventListener('click',event=>{
    if(document.hidden||reduced.matches||document.documentElement.dataset.wfMotion==='reduced')return;
    const control=event.target.closest?.('button,a,summary,[role=button]');
    if(!control||(!control.dataset.maIcon&&!control.querySelector('[data-ma-art]')))return;
    control.setAttribute('data-ma-go','');
    setTimeout(()=>control.removeAttribute('data-ma-go'),490);
  },true);
  window.WFAdminEmoji=Object.freeze({mark,art,route});
})();
