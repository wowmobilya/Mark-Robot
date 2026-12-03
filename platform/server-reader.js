(() => {
  'use strict';
  const copy={
    ar:['قارئ الملفات','ورق','واجهة التطبيق','شكل القراءة','الخط','خط الواجهة','نسخ','خط بسيط','تكبير','تصغير','الحجم الأصلي','إغلاق','اتباع قراءة مارك','إذا تعذّر عرض PDF في المتصفح، نزّل الملف لفتحه بقارئ الجهاز.','تنزيل PDF','إعدادات القراءة'],
    en:['Document reader','Paper','App theme','Reading surface','Typeface','Interface','Serif','Sans serif','Zoom in','Zoom out','Actual size','Close','Follow Mark’s reading','If your browser cannot preview this PDF, download it for your device’s PDF reader.','Download PDF','Reading settings'],
    tr:['Belge okuyucu','Kâğıt','Uygulama teması','Okuma görünümü','Yazı tipi','Arayüz','Serif','Sans serif','Büyüt','Küçült','Gerçek boyut','Kapat','Mark’ın okumasını takip et','Tarayıcınız PDF önizlemesini desteklemiyorsa dosyayı indirip cihazınızda açın.','PDF indir','Okuma ayarları'],
    fr:['Lecteur de documents','Papier','Thème de l’application','Affichage','Police','Interface','À empattements','Sans empattements','Agrandir','Réduire','Taille réelle','Fermer','Suivre la lecture de Mark','Si le navigateur ne peut pas afficher ce PDF, téléchargez-le pour l’ouvrir sur votre appareil.','Télécharger le PDF','Réglages de lecture'],
    ru:['Чтение документов','Бумага','Тема приложения','Вид страницы','Шрифт','Интерфейс','С засечками','Без засечек','Увеличить','Уменьшить','Исходный размер','Закрыть','Следить за чтением Марка','Если браузер не показывает PDF, скачайте его и откройте в приложении на устройстве.','Скачать PDF','Настройки чтения']
  };
  const readingCopy={
    ar:['وضع التركيز','تباعد الأسطر','متقارب','متوازن','واسع','تقدّم القراءة','انتقل إلى قسم'],
    en:['Focus mode','Line spacing','Tight','Balanced','Spacious','Reading progress','Jump to section'],
    tr:['Odak modu','Satır aralığı','Dar','Dengeli','Geniş','Okuma ilerlemesi','Bölüme git'],
    fr:['Mode concentration','Interligne','Serré','Équilibré','Aéré','Progression de lecture','Aller à une section'],
    ru:['Режим фокусировки','Межстрочный интервал','Узкий','Средний','Широкий','Прогресс чтения','Перейти к разделу']
  };
  const textTags=new Set('MAIN ARTICLE SECTION HEADER FOOTER ASIDE DIV P H1 H2 H3 H4 H5 H6 UL OL LI TABLE THEAD TBODY TFOOT TR TH TD B STRONG I EM SMALL SPAN BDI BR HR A BLOCKQUOTE PRE CODE'.split(' '));
  const sourceLinks=new Set(['https://supabase.com/pricing','https://developers.cloudflare.com/realtime/sfu/platform/pricing/']);
  const surfaces=['paper','screen'],faces=['interface','serif','sans'],spacing=['tight','balanced','spacious'],key='wow.platform.document-reader.v1';
  const articleNodes=new Set('TITLE HEAD STYLE SCRIPT NOSCRIPT TEMPLATE SVG MATH IFRAME FORM OBJECT EMBED'.split(' '));
  function node(tag,text){
    const out=document.createElement(tag);
    if(text!=null)out.textContent=text;
    return out;
  }
  function clampZoom(n){return Number.isFinite(n)?Math.max(80,Math.min(200,Math.round(n/10)*10)):100;}
  function preferences(){
    let raw;try{raw=JSON.parse(localStorage.getItem(key));}catch{}
    return {surface:surfaces.includes(raw?.surface)?raw.surface:'paper',face:faces.includes(raw?.face)?raw.face:'interface',spacing:spacing.includes(raw?.spacing)?raw.spacing:'balanced',zoom:clampZoom(raw?.zoom),follow:raw?.follow!==false};
  }
  function save(p){try{localStorage.setItem(key,JSON.stringify(p));}catch{}}
  function report(documentText){
    // A detached template is inert even for images. Only fresh text and allowed semantic elements reach the page.
    const input=node('template');input.innerHTML=documentText;
    const root=node('article');
    function append(parent,source,depth){
      if(source.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(source.data));return;}
      if(source.nodeType!==Node.ELEMENT_NODE||depth>40||articleNodes.has(source.tagName))return;
      let into=parent;
      if(textTags.has(source.tagName)){
        into=node(source.tagName.toLowerCase());parent.append(into);
        const href=source.getAttribute('href');
        if(source.tagName==='A'&&sourceLinks.has(href)){into.href=href;into.target='_blank';into.rel='noopener noreferrer';into.referrerPolicy='no-referrer';}
        const dir=source.getAttribute('dir');if(['ltr','rtl','auto'].includes(dir))into.dir=dir;
      }
      for(const child of source.childNodes)append(into,child,depth+1);
    }
    for(const child of (input.content.querySelector('main,article')||input.content).childNodes)append(root,child,0);
    return root;
  }
  const chunks=new Set('P DIV ASIDE BLOCKQUOTE LI TD TH H1 H2 H3 H4 H5 H6 HEADER FOOTER'.split(' '));
  function narration(body,locale){
    const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT),runs=[];
    let group,block='';
    const entries=[];
    const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(locale,{granularity:'sentence'}):null;
    function flush(){
      if(!block.trim()){runs.length=0;block='';return;}
      let i=0;
      const pieces=segmenter?segmenter.segment(block):block.matchAll(/[^.!?؟。\n]+[.!?؟。]*\s*|\s+/gu);
      for(const piece of pieces){
        const raw=piece.segment??piece[0],phrase=raw.trim();if(!phrase)continue;
        const start=piece.index+raw.indexOf(phrase),end=start+phrase.length;
        while(i+1<runs.length&&runs[i+1].start<=start)i++;
        let j=i;while(j+1<runs.length&&runs[j+1].start<end)j++;
        entries.push({phrase,first:runs[i].node,last:runs[j].node,from:start-runs[i].start,to:end-runs[j].start});
        i=j;
      }
      runs.length=0;block='';
    }
    while(walker.nextNode()){
      const text=walker.currentNode;let owner=text.parentElement;
      while(owner!==body&&owner&&!chunks.has(owner.tagName))owner=owner.parentElement;
      if(owner!==group){flush();group=owner;}
      runs.push({node:text,start:block.length});block+=text.data;
    }
    flush();return entries;
  }
  function open(preview,{filename,language,kind,bytes,onClose}){
    if(!(bytes instanceof Uint8Array)||bytes.length>1048576||!['pdf','html','text'].includes(kind))throw Error('INVALID_GUIDE_FILE');
    preview.WFGuideActiveReader?.close();
    const lang=Object.hasOwn(copy,language)?language:'en',t=copy[lang],reading=readingCopy[lang],p=preferences(),pdf=kind==='pdf';
    const root=node('section'),bar=node('div'),title=node('h3',filename),panel=node('div'),sheet=node('div'),isText=!pdf;
    root.className='wf-guide-reader';root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';root.setAttribute('aria-label',t[0]);
    bar.className='wf-guide-reader-tools';bar.setAttribute('role','group');bar.setAttribute('aria-label',t[15]);
    panel.className='wf-guide-reader-panel';panel.tabIndex=0;sheet.className='wf-guide-reader-sheet';panel.append(sheet);
    const button=(text,fn)=>{const b=node('button',text);b.type='button';b.onclick=fn;bar.append(b);return b;};
    const choice=(title,values,labels,selected,cb)=>{
      const label=node('label',title),s=node('select');s.setAttribute('aria-label',title);
      for(let i=0;i<values.length;i++){const option=node('option',labels[i]);option.value=values[i];s.append(option);}
      s.value=selected;s.onchange=()=>{cb(s.value);apply();};label.append(s);bar.append(label);
      label.classList.add('wf-reader-style');
    };
    let frame,url,body,entries,active=-1,cleanupMark=()=>{},closed=false,resizeObserver,progressFrame=0,progress;
    if(isText){
      choice(t[3],surfaces,[t[1],t[2]],p.surface,v=>p.surface=v);
      choice(t[4],faces,t.slice(5,8),p.face,v=>p.face=v);
      choice(reading[1],spacing,reading.slice(2,5),p.spacing,v=>p.spacing=v);
      const value=new TextDecoder('utf-8').decode(bytes);
      if(kind==='html')body=report(value);
      else{body=node('article');body.className='wf-guide-reader-text';body.dir='auto';body.append(document.createTextNode(value));}
      sheet.append(body);
      const headings=[...body.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(heading=>heading.textContent.trim()).slice(0,120);
      if(headings.length>1){
        const jump=node('select');jump.setAttribute('aria-label',reading[6]);
        const placeholder=node('option',reading[6]);placeholder.value='';jump.append(placeholder);
        headings.forEach((heading,index)=>{const option=node('option',heading.textContent.trim().slice(0,150));option.value=String(index);jump.append(option);});
        jump.onchange=()=>{
          const heading=jump.value!==''&&headings[Number(jump.value)];if(!heading)return;
          manual();panel.scrollBy({top:heading.getBoundingClientRect().top-panel.getBoundingClientRect().top-12,behavior:'instant'});
          heading.tabIndex=-1;heading.focus({preventScroll:true});jump.value='';
        };
        bar.append(jump);
      }
      const focus=button(reading[0],()=>{
        const enabled=root.toggleAttribute('data-focus');focus.setAttribute('aria-pressed',String(enabled));queueProgress();
      });
      focus.setAttribute('aria-pressed','false');
      progress=node('progress');progress.className='wf-reader-progress';progress.max=100;progress.value=0;progress.setAttribute('aria-label',reading[5]);
    }else{
      url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));frame=node('iframe');frame.title=filename;frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';sheet.append(frame);
      const note=node('p',t[13]),download=node('a',t[14]);download.href=url;download.download=filename;note.append(' ',download);sheet.append(note);
    }
    const minus=button('−',()=>{p.zoom=clampZoom(p.zoom-10);apply();});minus.setAttribute('aria-label',t[9]);
    const amount=node('output');bar.append(amount);
    const plus=button('+',()=>{p.zoom=clampZoom(p.zoom+10);apply();});plus.setAttribute('aria-label',t[8]);
    button(t[10],()=>{p.zoom=100;apply();});
    let follow;
    if(isText){const label=node('label'),box=node('input');follow=box;box.type='checkbox';box.checked=p.follow;box.onchange=()=>{p.follow=box.checked;save(p);};label.append(box,' '+t[12]);bar.append(label);}
    const sharing={
      ar:['مشاركة التقرير','يمكنك تنزيل الملف ومشاركته من جهازك.','تنزيل الملف'],
      en:['Share report','Download the file to share it from your device.','Download file'],
      tr:['Raporu paylaş','Cihazınızdan paylaşmak için dosyayı indirin.','Dosyayı indir'],
      fr:['Partager le rapport','Téléchargez le fichier pour le partager depuis votre appareil.','Télécharger le fichier'],
      ru:['Поделиться отчётом','Скачайте файл, чтобы поделиться им с устройства.','Скачать файл']
    }[lang];
    const shareStatus=node('span'),localCopy=node('a',sharing[2]);
    shareStatus.setAttribute('role','status');localCopy.download=filename;localCopy.hidden=true;
    let shareUrl;
    const shareButton=button(sharing[0],async()=>{
      if(closed||shareButton.disabled)return;
      const type=pdf?'application/pdf':kind==='html'?'text/html':'text/plain';
      const blob=new Blob([bytes],{type});
      function fallback(){
        if(closed)return;
        localCopy.href=shareUrl??=URL.createObjectURL(blob);localCopy.hidden=false;shareStatus.textContent=sharing[1];
      }
      try{
        if(typeof navigator.share!=='function'||typeof navigator.canShare!=='function'||typeof File!=='function'){fallback();return;}
        const files=[new File([blob],filename,{type})];
        if(!navigator.canShare({files})){fallback();return;}
        shareButton.disabled=true;shareStatus.textContent='';localCopy.hidden=true;
        await navigator.share({files,title:filename});
      }catch(e){if(e?.name!=='AbortError')fallback();}
      finally{if(!closed)shareButton.disabled=false;}
    });
    bar.append(shareStatus,localCopy);
    button(t[11],()=>{handle.close();onClose?.();});
    function apply(){
      root.dataset.surface=p.surface;root.dataset.face=p.face;root.dataset.spacing=p.spacing;root.style.setProperty('--wf-reader-size',p.zoom/100+'rem');
      amount.textContent=new Intl.NumberFormat(lang,{style:'percent'}).format(p.zoom/100);
      minus.disabled=p.zoom<=80;plus.disabled=p.zoom>=200;if(pdf)frame.src=url+'#zoom='+p.zoom;
      save(p);queueProgress();
    }
    function queueProgress(){
      if(!progress||closed||progressFrame)return;
      progressFrame=requestAnimationFrame(()=>{
        progressFrame=0;const remaining=panel.scrollHeight-panel.clientHeight;
        progress.value=remaining>0?Math.min(100,Math.max(0,Math.round(panel.scrollTop*100/remaining))):100;
      });
    }
    function manual(){if(follow&&p.follow){p.follow=false;follow.checked=false;save(p);}}
    panel.addEventListener('wheel',manual,{passive:true});panel.addEventListener('touchmove',manual,{passive:true});
    panel.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))manual();});
    function clear(){cleanupMark();cleanupMark=()=>{};active=-1;}
    function getEntries(){return isText?(entries??=narration(body,lang)):[];}
    function setActiveSegment(index,{scroll=true}={}){
      if(closed||active===index)return;
      clear();const segment=getEntries()[index];if(!segment)return;
      active=index;const range=document.createRange();
      range.setStart(segment.first,segment.from);range.setEnd(segment.last,segment.to);
      const first=range.startContainer;
      if(window.CSS?.highlights&&typeof Highlight==='function'){
        const marks=CSS.highlights;marks.set('wf-guide-active-sentence',new Highlight(range));
        cleanupMark=()=>marks.delete('wf-guide-active-sentence');
      }else{
        // Keep original text-node identities across highlights, including sentences that span inline elements.
        const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT),undo=[];
        walker.currentNode=first;
        do{
          const original=walker.currentNode,from=original===first?segment.from:0,to=original===segment.last?segment.to:original.length;
          if(to>from)undo.push({original,from,to});
          if(original===segment.last)break;
        }while(walker.nextNode());
        for(const item of undo){const {original,from,to}=item,mark=node('mark',original.data.slice(from,to));item.nodes=[document.createTextNode(original.data.slice(0,from)),mark,document.createTextNode(original.data.slice(to))];original.replaceWith(...item.nodes);}
        cleanupMark=()=>{for(const {original,nodes} of undo){nodes[0].replaceWith(original);nodes[1].remove();nodes[2].remove();}};
        if(scroll&&p.follow)undo[0]?.nodes[1].scrollIntoView({block:'nearest',behavior:'instant'});
        return;
      }
      if(scroll&&p.follow){
        const part=range.getBoundingClientRect(),bounds=panel.getBoundingClientRect();
        if(part.top<bounds.top||part.bottom>bounds.bottom)panel.scrollBy({top:part.top-bounds.top-panel.clientHeight/3,behavior:'instant'});
      }
    }
    const handle={getNarrationSegments:()=>closed?[]:getEntries().map(e=>e.phrase),setActiveSegment,clearActiveSegment:clear,close(){
      if(closed)return;closed=true;clear();entries=null;
      resizeObserver?.disconnect();if(progressFrame)cancelAnimationFrame(progressFrame);
      if(url){frame.remove();URL.revokeObjectURL(url);}if(shareUrl)URL.revokeObjectURL(shareUrl);root.remove();
      if(preview.WFGuideActiveReader===handle)delete preview.WFGuideActiveReader;
      preview.dispatchEvent(new CustomEvent('wf-guide-reader-closed',{bubbles:true}));
    }};
    root.append(title,bar);if(progress)root.append(progress);root.append(panel);preview.append(root);apply();
    if(progress){
      panel.addEventListener('scroll',queueProgress,{passive:true});
      if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(queueProgress);resizeObserver.observe(panel);resizeObserver.observe(sheet);}
    }
    preview.WFGuideActiveReader=handle;
    preview.dispatchEvent(new CustomEvent('wf-guide-reader-opened',{bubbles:true,detail:{reader:handle}}));
    return handle;
  }
  window.WFPlatformGuideReader=Object.freeze({open});
})();
