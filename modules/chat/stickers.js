/* Only a complete, known text token resolves to a local WOW face. Never read markup,
   URLs or animation parameters from a message. Older clients still see the emoji. */
(function(root){
  'use strict';
  if(!root.WFStickerCatalog)return;
  const {groups,items}=root.WFStickerCatalog;
  const codes=['en','ar','tr','fr','ru'];
  const lang=value=>Math.max(0,codes.indexOf(value));
  const encode=item=>item.emoji+' [WOW]';
  const incoming=new Map(items.map(item=>[encode(item),item]));
  // Keep the original three legacy fallbacks readable after switching to neutral symbols.
  for(const [emoji,id] of [['🙅','no'],['🙇','sorry'],['🙋','hello']])
    incoming.set(emoji+' [WOW]',items.find(item=>item.id===id));
  const find=text=>incoming.get(text);
  const labels={
    tab:['Stickers','ملصقات','Çıkartmalar','Autocollants','Стикеры'],
    send:['Send','إرسال','Gönder','Envoyer','Отправить'],
    replay:['Replay','إعادة الحركة','Tekrar oynat','Rejouer','Повторить'],
    recommended:['Suggested','مقترح','Öneri','Suggestion','Совет'],
    previous:['Previous pack','المجموعة السابقة','Önceki paket','Pack précédent','Предыдущий набор'],
    next:['Next pack','المجموعة التالية','Sonraki paket','Pack suivant','Следующий набор'],
    categories:['Sticker packs','مجموعات الملصقات','Çıkartma paketleri','Packs','Наборы']
  };
  const title=(item,locale)=>labels.tab[lang(locale)]+' · '+item.labels[lang(locale)];
  const ink='#25252c',red='#fa405d',water='#36b9ec';
  const svg=(tag,parent,attrs={})=>{
    const node=parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
    parent.append(node);return node;
  };
  const group=(parent,cls,transform='')=>svg('g',parent,{class:cls,transform});
  const oval=(p,cx,cy,rx,ry,fill=ink,opacity=1)=>svg('ellipse',p,{cx,cy,rx,ry,fill,opacity});
  const line=(p,d,width=5,color=ink)=>svg('path',p,{d,fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'});
  const paint=(p,d,fill=ink)=>svg('path',p,{d,fill});
  function heart(p){
    paint(p,'M0 17C-30 -1 -13 -24 0 -11C13 -24 30 -1 0 17Z','#c6224a');
    paint(p,'M0 13C-27 -1 -13 -23 0 -11C13 -23 27 -1 0 13Z',red);
    oval(p,-8,-8,3.5,2,'white',.82);
  }
  function star(p){
    paint(p,'M0 -19L6 -7L19 -5L10 5L12 18L0 12L-12 18L-10 5L-19 -5L-6 -7Z','#ec8820');
    paint(p,'M0 -17L5 -6L17 -5L9 3L11 14L0 9L-11 14L-9 3L-17 -5L-5 -6Z','#ffc532');
    oval(p,0,-5,3,3,'#fffaad');
  }
  function drop(p,x,y,scale){
    const a=group(group(p,'',`translate(${x} ${y}) scale(${scale})`),'wf-drop');
    paint(a,'M0 -15Q20 7 6 13Q0 16 -6 13Q-19 7 0 -15Z','#0886bf');
    paint(a,'M0 -15Q17 6 5 10Q0 13 -5 10Q-16 6 0 -15Z',water);
    oval(a,-4,2,2.5,4,'white',.84);
  }
  function eye(parent,type,right){
    const side=right?1:-1;
    const socket=group(parent,'',`translate(${112+31*side} 106)`);
    const g=group(socket,'wf-eye'+(right?' right':''));
    if(type==='heart')return heart(g);
    if(type==='star')return star(g);
    if(type==='cross')return line(g,'M-10 -10L10 10M10 -10L-10 10',6);
    if(type==='sleep')return line(g,'M-13 1Q0 13 13 1',6);
    if(type==='squint'||(type==='wink'&&right))return line(g,right?'M11 -9L-10 0L10 7':'M-11 -9L10 0L-10 7',6);
    if(type==='closed')return line(g,'M-13 5Q0 -12 13 5',6);
    if(type==='glasses'){
      paint(g,'M-26 -13Q-28 17 -4 17Q23 20 26 -13Q0 -19 -26 -13Z');
      line(g,'M-17 5L-4 -8M-6 6L5 -5',4,'#758296');return;
    }
    const big=type==='big'||type==='wide',size=big?18:13.5;
    if(type==='shy'||type==='side'||type==='up'){
      oval(g,0,0,18,19,'#c7d5df');oval(g,0,-1,17,18,'#fff');
    }
    const iris=group(g,'wf-iris');
    const dx=type==='side'?6:type==='shy'?-4:0,dy=type==='up'?-6:type==='shy'?5:0;
    const rx=['side','shy','up'].includes(type)?11:size,ry=rx===11?12:type==='blink'?14:big?23:19.5;
    oval(iris,dx,dy,rx,ry,'#19181d');oval(iris,dx,dy-2,rx-.6,ry-2,'#302e32');
    oval(iris,dx-2,dy-ry*.38,rx*.76,ry*.51,'#49464b',.52);
    oval(iris,dx-4,dy-ry*.48,rx*.29,ry*.265,'#fff');
    oval(iris,dx+rx*.43,dy+ry*.39,rx*.15,rx*.15,'#fff');
    if(type==='tears')oval(g,0,15,13,5,water,.87);
    if(type==='blink')line(g,'M-15 -9H15',5);
  }
  // Both brows taper toward the temple. The inner ends carry a little more weight.
  const brows={
    happy:'M-16 1Q-7 -10 12 -5Q19 -2 13 2Q-1 -2 -14 3Z',
    sad:'M-16 4Q0 -1 10 -10Q17 -12 15 -5Q6 4 -16 6Z',
    raised:'M-16 -4Q-7 -20 12 -13Q18 -10 13 -6Q-4 -13 -15 -2Z',
    angry:'M-16 -7Q-2 -3 13 0Q19 5 13 8Q-5 5 -16 -5Z',
    flat:'M-16 0Q-7 -5 12 -4Q18 0 13 3L-16 2Z'
  };
  function mouth(p,type){
    const g=group(group(p,'','translate(112 144)'),'wf-mouth');
    switch(type){
      case 'laugh':case 'tongue':{
        paint(g,'M-25 -5Q-27 -11 -18 -9Q0 -5 18 -9Q27 -11 25 -5Q20 18 0 18Q-20 18 -25 -5Z','#391c2a');
        paint(g,'M-20 -6Q0 -2 20 -6L17 -1Q0 4 -17 -1Z','#fff');
        if(type==='laugh')paint(g,'M-14 10Q0 -1 14 10Q0 21 -14 10Z','#f66278');
        else{paint(g,'M-12 6Q0 1 12 6L12 15C12 31 -12 31 -12 15Z','#f75476');line(g,'M0 6V13',3,'#d42a52');}break;
      }
      case 'grin':case 'teeth':{
        const shape=type==='grin'?'M-24 -4Q0 0 24 -4C18 20 -18 20 -24 -4Z':'M-20 -6H20Q28 0 20 8H-20Q-28 0 -20 -6Z';
        paint(g,shape,'white');line(g,shape,4);if(type==='teeth')line(g,'M-19 1H19',2,'#b4bdc9');break;
      }
      case 'gasp':case 'wow':oval(g,0,0,type==='gasp'?8:13,type==='gasp'?10:17,'#321c29');oval(g,0,type==='gasp'?5:10,type==='gasp'?4:8,4,'#fa6176');break;
      default:line(g,({smile:'M-15 -4Q0 13 15 -4',frown:'M-16 5Q0 -13 16 5',pout:'M-12 1Q0 -5 12 1',kiss:'M-6 -8C11 -10 12 -3 0 0C13 3 7 11 -6 9',flat:'M-13 0H13',smirk:'M-10 1Q9 6 18 -8',wave:'M-19 0Q-12 -10 -5 0T7 0T20 0'})[type],6);
    }
  }
  function art(holder,item){
    const face=holder.ownerDocument.createElement('span');face.className='wf-sticker-head';holder.append(face);
    const graphic=svg('svg',face,{viewBox:'0 0 240 240','aria-hidden':true,focusable:'false'});
    const features=group(graphic,'wf-features');
    const {brow,eyes,detail}=item;
    for(const side of [-1,1]){
      if(['blush','hearts','freckles','flush'].includes(detail)||eyes==='shy'){
        const x=112+side*55;
        for(let i=0;i<5;i++)oval(features,x,131,19-i*2.6,11-i*1.5,'#f68061',detail==='flush' ? .19 : .095);
        if(detail==='freckles')for(const [dx,dy] of [[-7,0],[0,-4],[7,1]])oval(features,x+dx,130+dy,2,2,'#b8665e');
      }
      const browType=brow==='one'?(side===1?'raised':'flat'):brow;
      const frame=group(features,'',`translate(${112+side*31} 72) scale(${-side} 1)`);
      paint(group(frame,'wf-brow'),brows[browType]);
      eye(features,eyes,side===1);
    }
    if(eyes==='glasses')line(features,'M56 93H168',5);
    mouth(features,item.mouth);
    if(detail==='tear'||detail==='tears')drop(features,158,137,.81);
    if(detail==='tears')drop(features,66,135,.71);
    if(detail==='sweat')drop(features,177,78,.84);
    if(detail==='stars'||detail==='hearts'){
      const icon=detail==='hearts'?heart:star;
      for(const [x,y,k] of [[47,79,.6],[171,54,.78],[183,81,.39]]){
        icon(group(group(graphic,'',`translate(${x} ${y}) scale(${k})`),'wf-spark'));
      }
    }
  }
  // Poses use local axes: horizontal drift, lift, roll, turn, squash/stretch.
  // The features lag the shell during head turns and settle just after impact.
  const still=[0,0,0,0,1,1];
  const beats={
    nod:[[0,-4,-2,2],[0,5,4,-5,1.04,.91],[0,-3,-2,2],[0,4,3,-4,1.03,.94],[0,-1,0,1]],
    shake:[[-4,1,-8,-23],[4,-1,7,22],[-4,0,-7,-20],[3,-1,6,17],[-1,0,-3,-8]],
    jump:[[0,4,-3,1,1.11,.82],[0,-9,-8,-5,.93,1.09],[0,-14,5,5],[0,5,3,2,1.1,.85],[0,-5,-2,-2,.96,1.06],[0,2,0,0,1.03,.96]],
    wink:[[0,-2,-3,-6],[1,-5,12,15,1.06,.96],[1,-5,12,15],[0,-3,10,13],[-1,1,-4,-4]],
    laugh:[[-2,-5,-8,-8,.97,1.08],[1,2,4,4,1.08,.88],[0,-7,9,6,.95,1.07],[0,3,-6,-6,1.07,.87],[-2,-5,-7,-8],[0,3,3,4,1.05,.94]],
    dance:[[-4,1,-12,-13,1.06,.92],[-6,-8,-18,-21],[1,2,0,0,1.06,.91],[6,-8,18,22],[3,0,8,11],[-6,-6,-13,-20],[2,1,8,11]],
    shiver:[[1,0,4,4],[-2,1,-4,-6],[3,-2,5,7],[-3,-3,-6,-8],[2,-2,5,5],[-2,1,-4,-4],[2,1,3,4]],
    sigh:[[0,-4,-2,-5,.98,1.05],[0,-5,-4,-7,.98,1.06],[0,4,8,12,1.05,.91],[0,5,8,13,1.05,.92],[0,2,5,8]],
    peek:[[-3,2,-7,-19],[-4,-1,-9,-24],[-4,-1,-9,-24],[4,-5,10,19],[4,-5,9,18],[1,1,-3,-4]],
    shock:[[0,2,1,0,1.06,.89],[0,-7,-7,-9,1.08,1.11],[0,-6,-7,-9,1.08,1.1],[0,2,4,4,.99,.92],[0,-3,-1,-4]],
    kiss:[[-1,-1,-5,-10],[2,-3,8,15,1.1,1.07],[2,-4,8,15,1.1,1.07],[0,2,3,8,.97,.95],[0,-2,-1,-3]],
    tilt:[[0,-3,3,4],[3,-1,12,16],[3,-1,12,16],[2,-2,9,12],[0,1,-3,-4]]
  };
  const controls=new WeakMap();
  function animate(holder,item){
    if(!holder.isConnected||root.document.hidden||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches||
       root.document.documentElement.dataset.wfMotion==='reduced')return;
    const head=holder.firstElementChild,features=head.querySelector('.wf-features');
    if(!head.animate)return;
    for(const animation of controls.get(holder)||[])animation.cancel();
    const timeline=[still,...beats[item.motion],still,still];
    const tempo=({shiver:1.05,laugh:1.55,shake:1.3,dance:2,sigh:2.35})[item.motion]||1.85;
    const duration=tempo*(item.eyes==='sleep'?1.16:item.brow==='angry' ? .88:1);
    const transforms=timeline.map(([x,y,r,turn,w=1,h=1])=>
      `perspective(460px) translate(${x}%,${y}%) rotate(${r}deg) rotateY(${turn}deg) scale(${w},${h})`);
    const handles=[];
    // Same local Motion runtime as app navigation, with a native path for offline shells.
    if(root.Motion?.animate){
      try{handles.push(root.Motion.animate(head,{transform:transforms},{duration,ease:'easeInOut'}));}catch{}
    }
    const native=(node,values,delay=0)=>{
      if(node)handles.push(node.animate(values,{duration:duration*1000,delay,easing:'linear'}));
    };
    if(!handles.length)native(head,transforms.map(transform=>({transform,easing:'ease-in-out'})));
    native(features,timeline.map(([,y,r,turn])=>({
      transform:`translate(${turn*.47}px,${y*.64}px) rotate(${r*.2}deg)`,easing:'ease-in-out'
    })),36);
    const stretch=(selector,axis,sizes)=>{
      for(const part of head.querySelectorAll(selector))native(part,sizes.map(n=>({transform:axis+'('+n+')',easing:'ease-in-out'})));
    };
    stretch('.wf-mouth','scaleY',item.motion==='laugh'?[1,.53,1.32,.51,1.23,.65,1.24,1]:[1,.72,1.24,1,1]);
    stretch('.wf-brow','translateY',['0px','-7px','1px','-3px','0px']);
    if(['open','big','wide','blink','side','shy','tears','up'].includes(item.eyes))
      stretch('.wf-eye','scaleY',[1,1,.1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]);
    else if(item.eyes==='wink')stretch('.wf-eye.right','scaleY',[1,.25,1,.4,1,1]);
    else stretch('.wf-eye','scale',[1,.82,1.13,1,1]);
    stretch('.wf-spark','scale',[1,.55,1.18,.8,1.2,1]);
    stretch('.wf-drop','translateY',['0px','-4px','7px','11px','0px']);
    controls.set(holder,handles);
  }
  function face(doc,item,locale,play=true){
    const holder=doc.createElement('span');
    holder.className='wf-chat-sticker';holder.dataset.sticker=item.id;
    holder.setAttribute('role','img');holder.setAttribute('aria-label',title(item,locale));
    art(holder,item);
    if(play)root.requestAnimationFrame(()=>{
      if(!holder.isConnected)return;
      const r=holder.getBoundingClientRect();
      if(r.top<root.innerHeight&&r.bottom>0&&r.width)animate(holder,item);
    });
    return holder;
  }
  function append(parent,item,locale,previous){
    const doc=parent.ownerDocument;
    if(previous?.firstElementChild?.dataset.sticker===item.id&&previous.lang===locale){
      parent.classList.add('wf-sticker-bubble');parent.append(previous);
      return;
    }
    const replay=doc.createElement('button');replay.className='wf-sticker-replay';replay.type='button';replay.lang=locale;
    const picture=face(doc,item,locale);
    replay.setAttribute('aria-label',labels.replay[lang(locale)]+' · '+title(item,locale));
    replay.onclick=e=>{e.stopPropagation();animate(picture,item);};
    replay.append(picture);parent.classList.add('wf-sticker-bubble');parent.append(replay);
  }
  // Scoring is local, reads only the visible conversation and never stores text.
  const hints=[
    ['morning',/صباح|günaydın|good morning|доброе утро|bonjour/i],
    ['night',/تصبح|مساء الخير|iyi geceler|good night|спокойной ночи|bonne nuit/i],
    ['hello',/أهلا|اهلا|مرحبا|السلام عليكم|merhaba|\bhello\b|привет|salut/i],
    ['done',/خلصت|تم التنفيذ|bitti|\bdone\b|готово|terminé/i],
    ['call',/اتصل|مكالمة|\bcall\b|звони|appelle|ara beni/i],
    ['thanks',/تسلم|يعطيك العافية|مشكور|thank you|sağ ol|спасибо большое/i],
    ['laugh',/ههه|😂|🤣|haha|lol|mdr|ахах|ahah/i],['love',/بحب|حبي|قلبي|❤️|😍|love|aime|seviyo|люб/i],
    ['dance',/مبروك|عيد|🎉|🥳|تهان|bravo|congrat|happy birthday|tebrik|félicit|поздрав/i],
    ['wow',/مذهل|واو|😮|🤯|wow|incroyable|surpris|inanılmaz|ух ты/i],
    ['cry',/زعل|حزين|😭|😢|sad|üzgün|triste|груст/i],['wink',/شكرا|شكرًا|يسلم|thanks|merci|teşekkür|спасибо|😉/i],
    ['nod',/[?؟]|تمام|نعم|موافق|👍|okay|tamam|d’accord|хорошо/i]
  ];
  function suggested(text){
    const sample=String(text||'').slice(-256);
    return hints.find(([,match])=>match.test(sample))?.[0];
  }
  function shortcut(doc,locale){
    const trigger=doc.createElement('button');
    trigger.type='button';trigger.className='wf-chat-icon wf-sticker-trigger';
    trigger.title=labels.tab[lang(locale)];trigger.setAttribute('aria-label',trigger.title);
    trigger.setAttribute('aria-expanded','false');
    const icon=doc.createElement('span');icon.setAttribute('aria-hidden','true');icon.className='wf-sticker-mark';
    art(icon,items.find(item=>item.id==='wink'));trigger.append(icon);
    return trigger;
  }
  function attach({menu,group:wrapper,summary,locale,emojiLabel,send,context,trigger,loadEmoji,closeLabel,closeIcon,arrow,fitPicker}){
    const doc=menu.ownerDocument,i=lang(locale);
    const make=(name,cls,text)=>{
      const node=doc.createElement(name);node.className=cls;if(text)node.textContent=text;return node;
    };
    const button=(cls,label,action)=>{
      const node=make('button',cls,label);node.type='button';node.onclick=action;return node;
    };
    // Two modes, one fixed header. Catalog and search results scroll below the tabs.
    menu.classList.add('wf-wow-picker');
    const header=make('div','wf-sticker-header'),body=make('div','wf-wow-emoji-body');
    body.append(...menu.children);
    const close=button('wf-sticker-close','',()=>{
      wrapper.open=false;(returnTarget||summary).focus({preventScroll:true});
    });
    close.title=closeLabel;close.setAttribute('aria-label',closeLabel);close.append(closeIcon);
    const tabs=make('div','wf-sticker-switch');
    const emoji=button('',emojiLabel,()=>{toggle(false);loadEmoji();}),stickers=button('wf-sticker-tab',labels.tab[i],()=>toggle(true));
    tabs.append(emoji,stickers);header.append(tabs,close);
    const tray=make('div','wf-sticker-tray'),categories=make('div','wf-sticker-packs'),grid=make('div','wf-sticker-grid');
    categories.setAttribute('role','group');categories.setAttribute('aria-label',labels.categories[i]);
    const strip=make('div','wf-sticker-strip');
    function step(delta,label){
      const nav=button('wf-sticker-step','',()=>{
        const n=groups.findIndex(g=>g.id===current);
        const index=(n+delta+groups.length)%groups.length;
        packButtons[index].click();
      });
      nav.setAttribute('aria-label',label);nav.title=label;
      nav.append(arrow.cloneNode(true));return nav;
    }
    strip.append(step(-1,labels.previous[i]),categories,step(1,labels.next[i]));
    tray.append(strip,grid);menu.append(header,body,tray);
    categories.lang=codes[i];
    function reveal(node){
      const r=node.getBoundingClientRect(),box=categories.getBoundingClientRect();
      // Keep the active pack in view without scrolling the chat or moving focus.
      if(r.left<box.left-.5)categories.scrollLeft+=r.left-box.left;
      else if(r.right>box.right+.5)categories.scrollLeft+=r.right-box.right;
    }
    const packButtons=groups.map(({id,labels:names})=>{
      const node=button('','',()=>{
        if(current!==id)draw(id);
        reveal(node);
      });
      node.dataset.stickerGroup=id;
      node.append(make('span','wf-pack-name',names[i]));
      categories.append(node);
      return node;
    });
    let current='daily',returnTarget,previewAnimations=[];
    function stopPreview(){
      for(const animation of previewAnimations)animation.cancel();
      previewAnimations=[];
    }
    function draw(id){
      stopPreview();
      current=id;
      const hint=id==='daily'?suggested(context()):null;
      const choices=items.filter(item=>item.group===id);
      const suggestedItem=hint&&items.find(item=>item.id===hint);
      if(suggestedItem){
        const index=choices.indexOf(suggestedItem);
        if(index>=0)choices.splice(index,1);
        choices.unshift(suggestedItem);
      }
      for(const b of packButtons)b.setAttribute('aria-pressed',String(b.dataset.stickerGroup===id));
      grid.replaceChildren(...choices.map(item=>{
        const b=button('','',()=>{
          if(!wrapper.open||!b.isConnected||!send(encode(item)))return;
          wrapper.open=false;(returnTarget||summary).focus({preventScroll:true});
        });
        b.dataset.sendSticker=item.id;
        if(hint===item.id)b.dataset.suggested='';
        b.title=item.labels[i];b.setAttribute('aria-label',(hint===item.id?labels.recommended[i]+' · ':'')+labels.send[i]+' · '+b.title);
        const icon=face(doc,item,locale,false);
        // No staggered head movement while browsing. Only the focused face
        // gives a small expression cue, without moving the touch target.
        const preview=()=>{
          if(!b.isConnected||doc.hidden||doc.documentElement.dataset.wfMotion==='reduced'||
             root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
          stopPreview();
          for(const part of icon.querySelectorAll('.wf-eye,.wf-mouth')){
            const dip=part.classList.contains('wf-eye') ? .35 : 1.1;
            if(part.animate)previewAnimations.push(part.animate([{transform:'scaleY(1)'},{transform:'scaleY('+dip+')'},
              {transform:'scaleY(1)'}],{duration:320,easing:'ease-in-out'}));
          }
        };
        b.onpointerenter=e=>{if(e.pointerType==='mouse')preview();};
        b.onfocus=()=>{if(b.matches(':focus-visible'))preview();};
        b.append(icon);return b;
      }));
      grid.scrollTop=0;
    }
    function toggle(on){
      tray.hidden=!on;menu.toggleAttribute('data-stickers',on);trigger?.setAttribute('aria-expanded',String(on));
      stickers.setAttribute('aria-pressed',String(on));emoji.setAttribute('aria-pressed',String(!on));
      body.hidden=on;
      menu.setAttribute('aria-label',on?labels.tab[i]:emojiLabel);
      if(on){
        draw(current);
        reveal(packButtons.find(node=>node.dataset.stickerGroup===current));
      }
      else stopPreview();
      menu.scrollTop=0;
    }
    toggle(false);fitPicker?.();
    wrapper.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!wrapper.open||!returnTarget)return;
      event.preventDefault();event.stopPropagation();wrapper.open=false;
      returnTarget.focus({preventScroll:true});
    },true);
    wrapper.addEventListener('toggle',()=>{
      if(!wrapper.open){toggle(false);returnTarget=null;grid.replaceChildren();body.scrollTop=0;}
      else fitPicker?.();
    });
    return ()=>{
      returnTarget=trigger;
      fitPicker?.();toggle(true);stickers.focus({preventScroll:true});
    };
  }
  // Decorative, local Mark expression. Never interpreted as a sent sticker.
  function badge(doc,id,locale,play=false){
    const item=items.find(entry=>entry.id===id);
    if(!item)return null;
    const node=face(doc,item,locale,play);
    node.className='wf-prod-face';node.setAttribute('aria-hidden','true');
    node.removeAttribute('role');node.removeAttribute('aria-label');return node;
  }
  root.WFChatStickers=Object.freeze({find,append,attach,shortcut,title,suggested,badge});
})(globalThis);
