/* Scoped furniture CAD surface. Geometry and file parsing live in WFCadCore.
   Only the calling authenticated adapter can open a model recipe review. */
(function(root){
  'use strict';
  const core=root.WFCadCore,copy=root.WFCadCopy;
  if(!core||!copy||!root.document)return;
  let serial=0;
  const unitNames={1:'in',2:'ft',4:'mm',5:'cm',6:'m'};
  const homeCategories=[
    {id:'sofa',name:{ar:'كنب',en:'Sofas',tr:'Kanepeler',fr:'Canapés',ru:'Диваны'},families:['sofaAssembly'],parts:['seat-deck','front-seat-rail','rear-seat-rail','side-seat-rail','seat-crossmember','back-post','corner-gusset','arm-cheek','arm-cap-strip','sofa-plinth','leg-block','center-support-leg','webbing-rail','spring-clip-rail','seat-foam','arm-foam','back-foam','lumbar-pad','arm-cap','seat-boxing','bolster-end','shell-batting']},
    {id:'bedroom',name:{ar:'خزائن الملابس',en:'Wardrobes',tr:'Gardıroplar',fr:'Dressings',ru:'Шкафы для одежды'},families:[]},
    {id:'chairs',name:{ar:'كراسي',en:'Chairs',tr:'Sandalyeler',fr:'Chaises',ru:'Стулья'},families:['bergere'],group:'seating'},
    {id:'coffee-table',name:{ar:'طاولات وسط',en:'Coffee tables',tr:'Orta sehpalar',fr:'Tables basses',ru:'Журнальные столики'},families:['coffeeTable','sideTable','nestingSet'],parts:['corner-tabletop','table-apron','trestle-foot','pedestal-web','end-table-leg','table-crossfoot']},
    {id:'dresser',name:{ar:'درسوار',en:'Console tables',tr:'Dresuarlar',fr:'Consoles',ru:'Консоли'},families:['entryConsole','wallMirror'],parts:['console-skirt','drawer-front','drawer-bottom','mirror-crest','face-stile','cabinet-gable']},
    {id:'tv-stand',name:{ar:'طاولات تلفزيون',en:'TV stands',tr:'TV üniteleri',fr:'Meubles TV',ru:'Тумбы под ТВ'},families:['cabinet','shelf'],parts:['shelf-board','cabinet-gable','door-panel','cable-comb','plinth-return','drawer-front']}
  ];
  const dictationLocales={ar:'ar-SY',en:'en-US',tr:'tr-TR',fr:'fr-FR',ru:'ru-RU'};
  const projectReviewCopy={
    ar:{projectReview:'مراجعة المشروع',reviewSearch:'ابحث باسم القطعة أو الخامة',reviewFilter:'عرض القطع',reviewAll:'جميع القطع',
      reviewNeed:'ناقصها بيانات',reviewMaterial:'بلا خامة',reviewThickness:'بلا سماكة',reviewNone:'لا توجد قطع مطابقة.',
      reviewCompare:'مقارنة قطعتين',reviewFirst:'القطعة الأولى',reviewSecond:'القطعة الثانية',reviewPick:'اختر قطعة',reviewDelta:'الفرق',reviewThicknessLabel:'السماكة',
      reviewShow:'عرض على الرسم',reviewCopy:'نسخ القائمة المعروضة',reviewCopied:'تم نسخ القائمة.',reviewCopyError:'تعذر الوصول إلى الحافظة.',
      reviewReference:'عرض فقط',reviewScope:'الأبعاد بالمليمتر من الرسم الحالي. راجعها قبل التصنيع.'},
    en:{projectReview:'Project review',reviewSearch:'Search part name or material',reviewFilter:'Show parts',reviewAll:'All parts',
      reviewNeed:'Missing details',reviewMaterial:'No material',reviewThickness:'No thickness',reviewNone:'No matching parts.',
      reviewCompare:'Compare two parts',reviewFirst:'First part',reviewSecond:'Second part',reviewPick:'Choose a part',reviewDelta:'Difference',reviewThicknessLabel:'Thickness',
      reviewShow:'Show in drawing',reviewCopy:'Copy displayed list',reviewCopied:'List copied.',reviewCopyError:'Clipboard access failed.',
      reviewReference:'Reference only',reviewScope:'Dimensions are in millimetres from the current drawing. Review before manufacturing.'},
    tr:{projectReview:'Proje incelemesi',reviewSearch:'Parça adı veya malzeme ara',reviewFilter:'Parçaları göster',reviewAll:'Tüm parçalar',
      reviewNeed:'Eksik bilgili',reviewMaterial:'Malzemesiz',reviewThickness:'Kalınlık belirtilmemiş',reviewNone:'Eşleşen parça yok.',
      reviewCompare:'İki parçayı karşılaştır',reviewFirst:'Birinci parça',reviewSecond:'İkinci parça',reviewPick:'Bir parça seç',reviewDelta:'Fark',reviewThicknessLabel:'Kalınlık',
      reviewShow:'Çizimde göster',reviewCopy:'Görünen listeyi kopyala',reviewCopied:'Liste kopyalandı.',reviewCopyError:'Panoya erişilemedi.',
      reviewReference:'Yalnızca referans',reviewScope:'Ölçüler mevcut çizimden alınır ve milimetre cinsindendir. Üretimden önce inceleyin.'},
    fr:{projectReview:'Revue du projet',reviewSearch:'Rechercher une pièce ou un matériau',reviewFilter:'Afficher les pièces',reviewAll:'Toutes les pièces',
      reviewNeed:'Données manquantes',reviewMaterial:'Sans matériau',reviewThickness:'Sans épaisseur',reviewNone:'Aucune pièce correspondante.',
      reviewCompare:'Comparer deux pièces',reviewFirst:'Première pièce',reviewSecond:'Deuxième pièce',reviewPick:'Choisir une pièce',reviewDelta:'Écart',reviewThicknessLabel:'Épaisseur',
      reviewShow:'Voir dans le dessin',reviewCopy:'Copier la liste affichée',reviewCopied:'Liste copiée.',reviewCopyError:'Impossible d’accéder au presse-papiers.',
      reviewReference:'Référence uniquement',reviewScope:'Dimensions en millimètres, issues du dessin actuel. Vérifiez-les avant fabrication.'},
    ru:{projectReview:'Проверка проекта',reviewSearch:'Поиск детали или материала',reviewFilter:'Показать детали',reviewAll:'Все детали',
      reviewNeed:'Не хватает данных',reviewMaterial:'Без материала',reviewThickness:'Без толщины',reviewNone:'Подходящих деталей нет.',
      reviewCompare:'Сравнить две детали',reviewFirst:'Первая деталь',reviewSecond:'Вторая деталь',reviewPick:'Выбрать деталь',reviewDelta:'Разница',reviewThicknessLabel:'Толщина',
      reviewShow:'Показать на чертеже',reviewCopy:'Копировать показанный список',reviewCopied:'Список скопирован.',reviewCopyError:'Нет доступа к буферу обмена.',
      reviewReference:'Только для справки',reviewScope:'Размеры текущего чертежа указаны в миллиметрах. Проверьте их перед изготовлением.'}
  };
  const iconPaths={
    closeToolPanel:'M6 6l12 12M18 6 6 18',
    quickDrawingTools:'M13 2 4 14h7l-1 8 10-13h-8z',
    designCommand:'M3 4h18v12H9l-6 5z M7 8h10M7 12h6',
    projectReview:'M8 4H5v16h14V4h-3M8 3h8v4H8z M8 12l2 2 5-5M8 17h8',
    moveToolPanel:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4',
    resetToolPanel:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
    drawingView:'M4 4h16v16H4z M8 4v3m4-3v2m4-2v3M4 12h4m-4 4h3',
    photo3d:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5m-9 5v10',
    roomAR:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m9-9 5 3v5l-5 3-5-3v-5zm0 6 5-3m-5 3-5-3m5 3v5',
    browseBack:'M13 5l-7 7 7 7M6 12h14',
    consoleTable:'M3 7h18v3H3zm3 3v9m12-9v9m-12-3h12',
    wallMirror:'M19 11c0 5-3 9-7 9s-7-4-7-9 3-9 7-9 7 4 7 9zM9 13l6-6',
    realisticView:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    dEnd:'M3 5h10a7 7 0 0 1 0 14H3z',
    dBack:'M5 20V10a7 7 0 0 1 14 0v10z',
    capsule:'M7 6h10a6 6 0 0 1 0 12H7A6 6 0 0 1 7 6z',
    ruler:'m3 15 12-12 6 6L9 21z M8 10l3 3m1-7 3 3m-11 5 3 3',
    modelTree:'M5 3v14h5M5 8h5 M11 5h9v6h-9z M11 14h9v6h-9z',
    sketcher:'M3 20l4-1 13-13-3-3L4 16z M14 6l3 3',returnCanvas:'M9 5l-6 7 6 7M3 12h18',
    sketchPalette:'M3 6h18M3 12h18M3 18h18M8 3v6M16 9v6M10 15v6',
    sketchLastPoint:'M9 5 3 11l6 6M4 11h9q7 0 7 7',
    sketchFree:'m4 19 16-14M3 18l2 2m14-16 2 2',sketchHorizontal:'M3 12h18M3 9v6m18-6v6',
    sketchVertical:'M12 3v18M9 3h6m-6 18h6',sketchAddPoint:'M12 4v16M4 12h16',
    sketchRectangle:'M4 6h16v12H4zM2 6h4m-2-2v4m14 10h4m-2-2v4',
    photoAiAuto:'M3 7V5a2 2 0 0 1 2-2h2 M17 3h2a2 2 0 0 1 2 2v2 M21 17v2a2 2 0 0 1-2 2h-2 M7 21H5a2 2 0 0 1-2-2v-2 M7 12h10',
    photoIsolate:'M3 7V5a2 2 0 0 1 2-2h2 M17 3h2a2 2 0 0 1 2 2v2 M21 17v2a2 2 0 0 1-2 2h-2 M7 21H5a2 2 0 0 1-2-2v-2',
    photoRotate:'M16.466 7.5C15.643 4.237 13.952 2 12 2 9.239 2 7 6.477 7 12s2.239 10 5 10c.342 0 .677-.069 1-.2 m15.194 13.707 3.814 1.86-1.86 3.814 M19 15.57c-1.804.885-4.274 1.43-7 1.43-5.523 0-10-2.239-10-5s4.477-5 10-5c4.838 0 8.873 1.718 9.8 4',
    drawFace:'M3 17v4h4L20 8l-4-4z M14 6l4 4',finishSketch:'M4 12l5 5L20 6',
    photoTrace:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',panel:'M3 5h18v14H3z',rounded:'M7 5h10q4 0 4 4v6q0 4-4 4H7q-4 0-4-4V9q0-4 4-4z',
    circle:'M21 12a9 9 0 1 0-18 0a9 9 0 1 0 18 0',outline:'M3 18V7l8-4 10 8-4 10z',
    select:'m5 3 14 9-7 1-3 7z',pan:'M4 12l8-8 8 8M12 4v16m-8-8 8 8 8-8',
    fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',fullscreen:'M4 9V4h5m6 0h5v5M20 15v5h-5M9 20H4v-5',backToMain:'M19 12H5m6-6-6 6 6 6',zoomIn:'M12 5v14M5 12h14',zoomOut:'M5 12h14',
    undo:'M9 5 3 11l6 6M4 11h9q7 0 7 7',redo:'m15 5 6 6-6 6m5-6h-9q-7 0-7 7',
    save:'M4 3h14l3 3v15H3V3zM7 3v6h9V3M7 21v-8h10v8',files:'M2 6h8l2 3h10l-2 11H3z',
    homeOpenProject:'M3 17V6.5A1.5 1.5 0 0 1 4.5 5h4.1l2.2 2.4h6.7A1.5 1.5 0 0 1 19 9v1 M3 17.5l2.2-6.1A2 2 0 0 1 7.1 10H21l-2.5 7.2a2.5 2.5 0 0 1-2.4 1.8H4.7A1.7 1.7 0 0 1 3 17.5z',
    homeImportDxf:'M8 3.5h7l4.5 4.6V19a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5v-2 M14.5 4v5h4.6 M6.5 9V5A1.5 1.5 0 0 1 8 3.5 M2.5 13h10m-3.2-3.2L12.5 13l-3.2 3.2',
    desk:'M2 8h20v3H2zm3 3v9m14-9v9',shelf:'M4 3h16v18H4zM4 9h16M4 15h16',
    sofaFrame:'M3 5h18v14H3zM3 8h18M3 16h18M8 8v8m4-8v8m4-8v8',sofa:'M4 13V8q0-3 3-3h10q3 0 3 3v5M4 11H2v8h20v-8h-3v4H5v-4zM5 19v2m14-2v2',cabinet:'M3 3h18v18H3zM12 3v18M9 11v2m6-2v2',handoff:'M3 3h11v5m-3 13H3V3m5 12h13m-5-5 5 5-5 5'
  };
  const NS='http://www.w3.org/2000/svg';
  function curvedEndShape(part,nodes,x,y,sign){
    const target=([px,py])=>(x+px)+' '+(y+sign*py);
    let d='M '+target(nodes[0]);
    nodes.forEach((node,i)=>{
      const end=nodes[(i+1)%nodes.length];
      d+=(node[2]?' A '+part.radius+' '+part.radius+' 0 0 '+(sign>0?1:0)+' ':' L ')+target(end);
    });
    return svg('path',{d:d+' Z'});
  }
  function el(tag,cls,txt){
    const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;
  }
  function svg(tag,attrs={}) {
    const n=document.createElementNS(NS,tag);
    Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));return n;
  }
  function icon(k){const n=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true',class:'cad-icon'});n.append(svg('path',{d:iconPaths[k]}));return n;}
  function bindToolMotion(surface,drawer,handle,panel,close){
    if(!panel.animate)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)'),fine=window.matchMedia('(hover:hover) and (pointer:fine)');
    const enabled=()=>!reduced.matches&&document.documentElement.dataset.wfMotion!=='reduced';
    let pending=null,animation=null,layer=null,hover=null,icon=null,bounds=null;
    const clear=()=>{if(animation){animation.onfinish=animation.oncancel=null;animation.cancel();}animation=null;layer?.remove();layer=null;};
    const resetIcon=()=>{icon?.style.removeProperty('--cad-magnet-x');icon?.style.removeProperty('--cad-magnet-y');icon=null;hover=null;bounds=null;};
    function capture(event){
      if(!enabled())return;
      const escape=event.type==='keydown'&&event.key==='Escape'&&drawer.open;
      if(event.type==='keydown'&&!escape)return;
      if(!escape&&!handle.contains(event.target)&&!close.contains(event.target))return;
      pending={opening:!drawer.open,rect:(drawer.open?panel:handle).getBoundingClientRect()};
    }
    function toggle(){
      clear();resetIcon();
      const change=pending;pending=null;
      if(!enabled()||!change||change.opening!==drawer.open||!drawer.isConnected)return;
      const src=change.rect,dst=(drawer.open?panel:handle).getBoundingClientRect();
      if(!src.width||!src.height||!dst.width||!dst.height)return;
      const full=drawer.open?dst:src,small=drawer.open?src:dst;
      const compact='translate('+ (small.left-full.left)+'px,'+(small.top-full.top)+'px) scale('+small.width/full.width+','+small.height/full.height+')';
      layer=el('span','cad-tool-morph');layer.setAttribute('aria-hidden','true');layer.inert=true;
      Object.assign(layer.style,{left:full.left+'px',top:full.top+'px',width:full.width+'px',height:full.height+'px'});
      surface.append(layer);
      const frames=drawer.open?[{transform:compact,opacity:.88},{transform:'none',opacity:0}]:
        [{transform:'none',opacity:.36},{transform:compact,opacity:.68}];
      animation=layer.animate(frames,{duration:drawer.open?180:155,easing:'cubic-bezier(.2,.76,.25,1)'});
      animation.onfinish=animation.oncancel=clear;
    }
    function move(event){
      if(event.pointerType!=='mouse'||event.buttons||!fine.matches||!enabled()){if(hover)resetIcon();return;}
      const control=event.target.closest('button:not(:disabled),summary');
      if(control!==hover){
        resetIcon();if(!control)return;
        const glyph=control.querySelector('svg.cad-icon');if(!glyph)return;
        hover=control;icon=glyph;bounds=control.getBoundingClientRect();
      }
      if(!icon||!bounds?.width||!bounds.height)return;
      const offset=(p,start,size)=>Math.max(-1,Math.min(1,2*(p-start)/size-1));
      const x=offset(event.clientX,bounds.left,bounds.width),y=offset(event.clientY,bounds.top,bounds.height),scale=3/Math.max(1,Math.hypot(x,y));
      icon.style.setProperty('--cad-magnet-x',(scale*x).toFixed(1)+'px');icon.style.setProperty('--cad-magnet-y',(scale*y).toFixed(1)+'px');
    }
    drawer.addEventListener('click',capture,true);drawer.addEventListener('keydown',capture,true);drawer.addEventListener('toggle',toggle);
    drawer.addEventListener('pointermove',move,{passive:true});drawer.addEventListener('pointerleave',resetIcon);
    drawer.addEventListener('pointerdown',resetIcon,{passive:true});
    reduced.addEventListener?.('change',clear);
    return ()=>{clear();resetIcon();reduced.removeEventListener?.('change',clear);};
  }
  function mount(host,options={}){
    const adapter=options.adapter||options;
    let lang=copy[options.language]?options.language:'ar';
    const t=k=>copy[lang][k]||projectReviewCopy[lang]?.[k]||k, prefix='wf-cad-'+(++serial);
    let alive=true,epoch=0,scope='',fileToken=0,serialPart=0,project,selected='',mode='select',cam;
    let rulerPoints=[];
    let dragIncrement=0.1;
    let formDirty=false,titleDirty=false,trace=[],gesture=null,ignorePointers=false,dimensionPress=null;
    const pointers=new Map();let touchSelection='';
    let backdrop='paper',gridMode='moving';
    let history=[],future=[],saved='',pendingFile=null,recipe=null,recipeBusy=false,recipeAllowed=false,recipeGeneration=0,revision=0;
    let surface,board,inspector,takeoff,partList,status,toolsRow,traceActions,recipeBox,projectInput,info,docState,files,unitBox,homeWidth=1,viewHost,viewSwitch;
    let previewShare=54,modelFocus=false,finishCatalog,finishRequest;
    function loadDrawingFinishes(){
      if(!finishRequest)finishRequest=import(new URL('cad-materials.mjs?v=591',scriptBase))
        .then(module=>{finishCatalog=module.finishes;if(alive&&currentView===2)paint();}).catch(()=>{});
    }
    let currentView=2,viewSequence=0,planeDraftActive=false,solidCamera=null,parkedPreview=null;
    const dialogDrafts=new Map(),dialogBack=new WeakMap();
    const seatingFamilies=['sofaAssembly','bergere','sofaSet','seatingSuite','sofaFrame','sofa'];
    let pieceWorkshop=null,pieceOpening=false;
    let seatingSession=null,lastSeatingFamily='sofaAssembly',arcPage=null,arcOpening=false;
    const onCanvasRoute=!!host.closest('#page-cad');
    let syncCommandStages,syncCanvasAction,advisorDialog,unmountShortcutGuide,unmountToolMotion,cancelDockTracking;
    let observer,unsubscribe,editGeneration=0,intersectionSnap=false,drawerOpen=null,treeOpen=true,materialsOpen=!onCanvasRoute,positionOpen=false;
    let cloudBox,cloudSaveAllowed=false,cloudOpenAllowed=false,cloudOperation=null,cloudRetry=null,cloudRetryRetired=false,cloudPage=null,cloudMessage='';
    const privateCopies=adapter.privateCopies;
    let serializedRevision=-1,serializedProject='';
    function projectKey(){
      if(serializedRevision!==revision){
        serializedProject=JSON.stringify(project);
        serializedRevision=revision;
      }
      return serializedProject;
    }
    function currentScope(){
      try{
        const v=adapter.getScope?.();
        if(typeof v==='string'){
          const ws=adapter.getWorkspaceId?.();
          return v&&typeof ws==='string'&&ws?JSON.stringify([ws,v]):'';
        }
        return core.scopeKey(v);
      }catch{return '';}
    }
    function canPrepareRecipe(){
      if(typeof adapter.getRecipeChoices!=='function'||typeof adapter.onRecipeHandoff!=='function')return false;
      try{return adapter.canPrepareRecipe===undefined||adapter.canPrepareRecipe()===true;}catch{return false;}
    }
    function refreshScope(){
      if(!alive)return false;
      const key=currentScope(),mayPrepare=!!key&&canPrepareRecipe();
      const canSave=!!key&&cloudCapability('canSave'),canOpen=!!key&&cloudCapability('canOpen');
      if(key===scope&&project){
        if(canSave!==cloudSaveAllowed||canOpen!==cloudOpenAllowed){
          cloudSaveAllowed=canSave;cloudOpenAllowed=canOpen;
          if(!canOpen)cloudPage=null;
          if(cloudOperation&&!(cloudOperation.kind==='save'?canSave:canOpen))cancelCloudOperation();
          cloudMessage='';renderCloud();
        }
        if(mayPrepare!==recipeAllowed){
          recipeAllowed=mayPrepare;recipeGeneration++;recipe=null;recipeBusy=false;
          if(takeoff)renderParts();
        }
        return !!key;
      }
      cloudSaveAllowed=canSave;cloudOpenAllowed=canOpen;pieceWorkshop?.close();closeCamera?.();scope=key;epoch++;recipeGeneration++;recipeAllowed=mayPrepare;recipeBusy=false;reset(core.emptyProject(t('untitled')),true);
      build();return !!scope;
    }
    function guard(){const before=epoch;return refreshScope()&&before===epoch;}
    function token(){const n=epoch;return ()=>{if(!alive||n!==epoch||!guard())throw Error('scopeChanged');};}
    function recipeToken(){
      const checkScope=token(),generation=recipeGeneration;
      return ()=>{checkScope();if(!recipeAllowed||generation!==recipeGeneration)throw Error('scopeChanged');};
    }
    function changed(){
      return !!scope&&(arcPage?.dirty()||planeDraftActive||formDirty||titleDirty||trace.length>0||saved!==projectKey()||
        dialogDrafts.size>0||Array.from(surface?.querySelectorAll('dialog[open]')||[]).some(dialog=>dialogBack.get(dialog)?.dirty()));
    }
    function canLeave(){return !guard()||!changed()||root.confirm(t('discard'));}
    function reset(p,clean){
      rulerPoints=[];
      endSeatingSession(false);lastSeatingFamily='sofaAssembly';dialogDrafts.clear();
      treeOpen=true;materialsOpen=!onCanvasRoute;positionOpen=false;
      currentView=2;viewSequence++;planeDraftActive=false;solidCamera=null;parkedPreview=null;
      if(projectInput)projectInput.readOnly=false;
      if(dimensionPress){clearTimeout(dimensionPress.timer);dimensionPress=null;}
      cancelCloudOperation();cloudPage=null;cloudRetry=null;cloudRetryRetired=false;cloudMessage='';fileToken++;
      project=p;selected=p.parts[0]?.id||'';history=[];future=[];pendingFile=null;
      trace=[];mode='select';gesture=null;ignorePointers=false;pointers.clear();unitBox?.replaceChildren();
      recipe=null;formDirty=false;titleDirty=false;revision++;cam=null;if(clean)saved=projectKey();
    }
    function msg(key,detail=''){if(status){status.textContent=(key?t(key):'')+(detail?' '+detail:'');}}
    function handle(err){if(err?.message!=='scopeChanged')msg(copy.en[err?.message]?err.message:'failed');}
    function presentDrawing(owner,visual,leave){
      if(!visual||!owner.contains(visual))return;
      const controller=new AbortController(),opts={signal:controller.signal,capture:true};
      const path=[];
      for(let node=visual.parentElement;node&&owner.contains(node);node=node.parentElement){
        node.classList.add('cad-presentation-path');path.push(node);
      }
      const tabindex=visual.getAttribute('tabindex');
      visual.setAttribute('tabindex','0');visual.classList.add('cad-presentation-visual');
      const exit=el('button','cad-button cad-presentation-exit',t('restorePreview'));
      exit.type='button';exit.addEventListener('click',leave);
      owner.append(exit);owner.classList.add('cad-presenting');
      visual.focus({preventScroll:true});
      let touch=null;
      owner.addEventListener('pointerdown',event=>{
        if(!event.isPrimary||event.button!==0||exit.contains(event.target)){touch=null;return;}
        touch={id:event.pointerId,x:event.clientX,y:event.clientY};
      },opts);
      owner.addEventListener('pointermove',event=>{
        if(touch?.id===event.pointerId&&Math.hypot(event.clientX-touch.x,event.clientY-touch.y)>7)touch=null;
      },opts);
      owner.addEventListener('pointercancel',()=>{touch=null;},opts);
      owner.addEventListener('pointerup',event=>{
        if(touch?.id===event.pointerId)exit.classList.toggle('cad-visible');
        touch=null;
      },opts);
      owner.addEventListener('keydown',event=>{
        if(event.key==='Tab')exit.classList.add('cad-visible');
        if(event.key==='Escape'){
          event.preventDefault();event.stopImmediatePropagation();leave();
        }
      },opts);
      return ()=>{
        controller.abort();exit.remove();owner.classList.remove('cad-presenting');
        path.forEach(node=>node.classList.remove('cad-presentation-path'));
        visual.classList.remove('cad-presentation-visual');
        if(tabindex===null)visual.removeAttribute('tabindex');else visual.setAttribute('tabindex',tabindex);
      };
    }
    function btn(key,fn,{small=false,primary=false}={}){
      const b=el('button',primary?'cad-button cad-primary':'cad-button');b.type='button';b.dataset.cadAction=key;
      const owner=epoch;
      if(iconPaths[key])b.append(icon(key));if(!small)b.append(document.createTextNode(t(key)));
      b.title=t(key);b.setAttribute('aria-label',t(key));
      if(small){
        let press,tip,timer,hideTimer,suppress=false;
        function clearHint(){
          clearTimeout(timer);clearTimeout(hideTimer);press=null;tip?.remove();tip=null;
          b.removeAttribute('aria-describedby');
        }
        function showHint(){
          if(!b.isConnected||b.disabled||owner!==epoch)return clearHint();
          tip=el('div','cad-action-hint',b.getAttribute('aria-label'));tip.id=prefix+'-hint-'+key;
          tip.setAttribute('role','tooltip');(b.closest('dialog[open]')||surface).append(tip);
          const rect=b.getBoundingClientRect(),box=tip.getBoundingClientRect();
          tip.style.left=Math.max(6,Math.min(innerWidth-box.width-6,rect.left+(rect.width-box.width)/2))+'px';
          tip.style.top=(rect.top>=box.height+8?rect.top-box.height-6:Math.max(6,Math.min(innerHeight-box.height-6,rect.bottom+6)))+'px';
          b.setAttribute('aria-describedby',tip.id);
          suppress=true;
        }
        b.addEventListener('pointerdown',e=>{
          clearHint();suppress=false;
          if(!e.isPrimary||e.button!==0)return;
          press={id:e.pointerId,x:e.clientX,y:e.clientY};timer=setTimeout(showHint,520);
        });
        b.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>8)clearHint();});
        b.addEventListener('pointerleave',clearHint);
        b.addEventListener('pointercancel',clearHint);
        b.addEventListener('pointerup',()=>{
          clearTimeout(timer);press=null;
          if(tip)hideTimer=setTimeout(clearHint,1400);
        });
        b.addEventListener('contextmenu',e=>{if(press||suppress)e.preventDefault();});
        b.addEventListener('blur',clearHint);
        b.addEventListener('keydown',e=>{if(e.key==='Escape'&&tip){e.preventDefault();e.stopPropagation();clearHint();}});
        b.addEventListener('click',e=>{if(suppress&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
      }
      b.addEventListener('click',()=>{if(owner!==epoch||!b.isConnected||!guard())return;try{Promise.resolve(fn()).catch(handle);}catch(e){handle(e);}});return b;
    }
    function field(key,value,type='text',caption=t(key)){
      const label=el('label','cad-field'),input=el(type==='textarea'?'textarea':type==='select'?'select':'input');
      if(input.tagName==='INPUT')input.type=type;if(type==='number'){input.step='any';input.inputMode='decimal';}
      if(type==='text')input.maxLength=160;
      label.append(el('span','',caption),input);input.dataset.cadField=key;
      if(value!==undefined)input.value=value;
      return {label,input};
    }
    function option(value,caption){const item=el('option','',caption);item.value=value;return item;}
    // Keep unfinished form values only in the current drawing and account.
    // Explicit Cancel and Apply still use the dialog's ordinary close path.
    function rememberForm(dialog,key,actions,options={}){
      const counts=new Map(),fields=[],prior=dialogDrafts.get(key);
      for(const input of dialog.querySelectorAll('[data-cad-field]')){
        if(input.type==='file')continue;
        const name=input.dataset.cadField,index=counts.get(name)||0,id=name+':'+index;
        counts.set(name,index+1);fields.push({input,id,initial:input.value});
        if(prior?.has(id))input.value=prior.get(id);
      }
      const dirty=()=>fields.some(({input,initial})=>input.value!==initial);
      const stash=()=>{
        const values=new Map(fields.filter(({input,initial})=>input.value!==initial).map(({id,input})=>[id,input.value]));
        if(values.size)dialogDrafts.set(key,values);else dialogDrafts.delete(key);
      };
      const go=()=>{
        if(options.previousView?.())return;
        stash();dialog.close('cad-back');
      };
      dialogBack.set(dialog,{go,dirty,stash});
      dialog.addEventListener('cancel',event=>{event.preventDefault();go();});
      dialog.addEventListener('close',()=>{
        if(dialog.returnValue==='cad-back'||dialog.returnValue==='cad-family')return;
        dialogDrafts.delete(key);
        if(options.childDraft)dialogDrafts.delete(options.childDraft);
      });
      actions.prepend(btn('stepBack',go));
      return prior;
    }
    function stepBack(){
      if(!alive||!guard())return false;
      const dialog=Array.from(surface.querySelectorAll('dialog[open]')).at(-1);
      if(dialog){
        const navigation=dialogBack.get(dialog);
        if(navigation)navigation.go();
        else if(dialog.requestClose)dialog.requestClose();
        else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
        return true;
      }
      if(arcPage){arcPage.requestBack();return true;}
      if(backFromCategory?.())return true;
      const closeDetails=details=>{
        details.open=false;details.querySelector('summary')?.focus({preventScroll:true});return true;
      };
      if(mode==='ruler'){mode='select';rulerPoints=[];msg('');updateFlags();paint();return true;}
      const drawer=surface.querySelector('.cad-command-drawer[open]');
      if(drawer){
        if(cloudPage){closeCloudPage();renderCloud();return true;}
        if(!files.hidden){surface.querySelector('[data-cad-action="files"]').click();return true;}
        drawerOpen=false;return closeDetails(drawer);
      }
      if(surface.matches('.cad-inspecting,.cad-inspector-active')){
        surface.querySelector('[data-cad-action="returnCanvas"]').click();return true;
      }
      const palette=traceActions?.querySelector('[data-cad-action="sketchPalette"][aria-expanded="true"]');
      if(palette){palette.click();palette.focus({preventScroll:true});return true;}
      if(surface.classList.contains('cad-expanded')||document.fullscreenElement===surface){
        surface.querySelector('[data-cad-action="fullscreen"]').click();return true;
      }
      if(currentView!==2){
        const modelPanel=Array.from(viewHost.querySelectorAll('.cad-model-inspector details[open]')).filter(item=>item.getClientRects().length).at(-1);
        if(modelPanel)return closeDetails(modelPanel);
        // Keep the live model editor, including its uncommitted face and
        // plane geometry, until the drawing or selected part changes.
        parkedPreview={view:currentView,revision,selected};
        currentView=2;surface.dataset.view='2';viewHost.hidden=true;board.style.display='';info.hidden=false;
        info.parentElement.querySelector('.cad-empty').hidden=!!project.parts.length||mode==='outline';
        if(planeDraftActive){
          projectInput.readOnly=true;
          status.replaceChildren(btn('resumePlane',()=>previewSelectedPart(parkedPreview.view)));
        }
        syncViewNavigation();paint();board.focus({preventScroll:true});return true;
      }
      return false;
    }
    function studioImageControl(makeImage,isCurrent,name,status){
      let controller;
      const button=btn('catalogPng',async()=>{
        if(controller){controller.abort();return;}
        if(!isCurrent())return;
        const run=new AbortController();controller=run;status.textContent='';
        const label=t('catalogPending');button.textContent=label;button.title=label;button.setAttribute('aria-label',label);
        const timer=setTimeout(()=>run.abort(),90000);
        try{
          const image=await import(new URL('cad-catalog-image.mjs?v=390',scriptBase));
          if(!run.signal.aborted&&isCurrent()){
            const blob=await makeImage(image,run.signal,p=>{if(isCurrent())status.textContent=p+'%';});
            if(!run.signal.aborted&&isCurrent())image.savePng(blob,name());
          }
          if(isCurrent())status.textContent='';
        }catch{if(isCurrent())status.textContent=run.signal.aborted?'':t('catalogFailed');}
        finally{
          clearTimeout(timer);controller=null;
          const idle=t('catalogPng');button.textContent=idle;button.title=idle;button.setAttribute('aria-label',idle);
        }
      });
      const previewButton=btn('renderModel',async()=>{
        if(!isCurrent())return;
        const dialog=el('dialog','cad-render-result'),heading=el('h3','',name()||t('renderModel'));
        const rendered=el('img'),notice=el('p','cad-status',t('renderWorking')),actions=el('div','cad-photo-actions');
        dialog.setAttribute('aria-label',t('renderModel'));notice.setAttribute('role','status');rendered.alt=heading.textContent;rendered.hidden=true;
        const run=new AbortController();
        const live=()=>dialog.open&&dialog.isConnected&&isCurrent()&&!run.signal.aborted;
        let file,image;
        const download=btn('renderSave',()=>{if(live()&&file)image.savePng(file,name());});
        const share=btn('shareView',async()=>{
          if(!live()||!file)return;
          try{await navigator.share({files:[file]});}catch(e){if(live()&&e.name!=='AbortError')notice.textContent=t('renderShareFailed');}
        });
        const close=btn('closeToolPanel',()=>dialog.close());
        download.disabled=true;share.hidden=true;actions.append(download,share,close);
        dialog.append(heading,rendered,notice,actions);previewButton.parentElement.append(dialog);
        dialog.addEventListener('close',()=>{run.abort();rendered.removeAttribute('src');dialog.remove();},{once:true});
        dialog.showModal();
        const timer=setTimeout(()=>{if(live()){notice.textContent=t('catalogFailed');run.abort();}},90000);
        try{
          image=await import(new URL('cad-catalog-image.mjs?v=390',scriptBase));
          if(!live())return;
          const blob=await makeImage(image,run.signal,p=>{if(live())notice.textContent=t('renderWorking')+' '+p+'%';});
          if(!live())return;
          file=new File([blob],(name()||'Mark CAD').replace(/[\\/:*?"<>|]/g,'_')+'-studio-1920x1080.png',{type:'image/png'});
          rendered.src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);
            reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);});
          await rendered.decode();
          if(!live())return;
          rendered.hidden=false;download.disabled=false;
          share.hidden=!(typeof navigator.share==='function'&&navigator.canShare?.({files:[file]}));
          notice.dir='ltr';notice.textContent=rendered.naturalWidth+' × '+rendered.naturalHeight+' · PNG';
        }catch{if(live())notice.textContent=t('catalogFailed');}
        finally{clearTimeout(timer);}
      });
      return {button,previewButton,cancel:()=>controller?.abort()};
    }
    function getPart(){return project.parts.find(p=>p.id===selected);}
    function id(){let value;do{value='part-'+(++serialPart);}while(project.parts.some(p=>p.id===value));return value;}
    function beforeAction(){
      if(planeDraftActive||formDirty||titleDirty||mode==='outline'){msg('pendingForm');return false;}return true;
    }
    function checkpoint(){history.push({project,selected});if(history.length>35)history.shift();future=[];}
    function commit(p,next=selected,{fit=false}={}){
      const value=core.validateProject(p);
      if(JSON.stringify(value)!==projectKey()){checkpoint();project=value;revision++;recipe=null;}
      selected=next;formDirty=false;titleDirty=false;mode='select';trace=[];gesture=null;
      if(fit)fitCamera();refresh();msg('');
    }
    function undo(redo=false){
      if(!beforeAction())return;
      const stack=redo?future:history;if(!stack.length)return;
      (redo?history:future).push({project,selected});
      const state=stack.pop();project=state.project;selected=state.selected;
      recipe=null;revision++;refresh();msg('');
    }
    function updateFlags(){
      if(!toolsRow)return;
      for(const key of ['select','pan','scroll','ruler'])surface.querySelector('[data-cad-action="'+key+'"]')?.setAttribute('aria-pressed',String(mode===key));
      for(const [k,stack] of [['undo',history],['redo',future]]){const b=surface.querySelector('[data-cad-action="'+k+'"]');if(b)b.disabled=!stack.length||formDirty||titleDirty||planeDraftActive||mode==='outline';}
      surface.querySelector('[data-cad-action="sketcher"]')?.setAttribute('aria-pressed',String(mode==='outline'));
      const dirty=changed();docState.textContent=t(dirty?'unsaved':'ready');docState.dataset.dirty=String(dirty);
      surface.dataset.tool=mode;
      syncSketchPalette?.();
      surface.classList.toggle('cad-starting',!project.parts.length);
      if(!project.parts.length&&mode!=='outline'&&surface.classList.contains('cad-inspecting')){
        surface.classList.remove('cad-inspecting');syncViewNavigation();
      }
      const treeButton=surface.querySelector('.cad-quick-tools [data-cad-action="modelTree"]');
      if(treeButton)treeButton.disabled=!project.parts.length&&mode!=='outline';
      const review=recipeBox?.querySelector('[data-cad-action="review"]');
      if(review)setReviewCaption(review);
      for(const button of surface.querySelectorAll('.cad-mode-switch [data-cad-action="realisticView"]'))button.disabled=!project.parts.length;
    }
    function newShape(type){
      if(!beforeAction())return;
      const x=project.parts.length?Math.max(...project.parts.map(p=>p.x+core.size(p).width))+60:0;
      const p={id:id(),type,name:t(type)+' '+(project.parts.length+1),material:'',quantity:1,x,y:0};
      if(type==='circle')p.diameter=400;
      else if(type==='capsule'){p.type='rounded';p.profile='capsule';p.width=1200;p.height=600;p.radius=300;}
      else if(type==='dEnd'){p.type='rounded';p.profile='dRight';p.width=650;p.height=220;p.thickness=18;}
      else if(type==='dBack'){p.type='rounded';p.profile='dTop';p.width=520;p.height=460;p.thickness=18;}
      else{p.width=600;p.height=350;if(type==='rounded')p.radius=30;}
      commit({...project,parts:[...project.parts,p]},p.id,{fit:true});
    }
    let closeCamera=null;
    function photoTrace({trigger,onInsert}={}){
      if(!beforeAction())return;
      const owner=epoch;
      function restoreTrigger(){
        if(trigger?.isConnected&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
      }
      const offlinePack=import(new URL('cad-photo-pack.mjs',scriptBase).href);
      offlinePack.then(async pack=>{
        if(await pack.shouldAutoUpgradeCameraPack()&&alive&&owner===epoch&&guard())await pack.installCameraPack();
      }).catch(()=>{/* Offline tools can be retried from the photo editor. */});
      const input=el('input');input.type='file';input.accept='image/*';input.setAttribute('capture','environment');
      input.addEventListener('change',()=>openPhoto(input.files?.[0]));
      async function openPhoto(file){
        if(!file||!alive||owner!==epoch||!guard())return;
        let bitmap;
        try {
          const untypedImage=(!file.type||file.type==='application/octet-stream')&&/\.(?:jpe?g|png|webp|gif|avif|bmp|heic|heif|tiff?)$/i.test(file.name||'');
          if(!file.type.startsWith('image/')&&!untypedImage){
            const {selectTraceImage}=await import(new URL('mark-designer/web/trace-source.mjs?v=405',scriptBase));
            if(!alive||owner!==epoch||!guard())return;
            const control=new AbortController(),dismiss=()=>control.abort();closeCamera=dismiss;
            try{file=await selectTraceImage(file,{lang,host:surface,signal:control.signal});}finally{if(closeCamera===dismiss)closeCamera=null;}
            if(!file||!alive||owner!==epoch||!guard())return;
          }
          bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
        }
        catch { if(alive&&owner===epoch&&guard())msg('photoUnreadable');return; }
        if(!alive||owner!==epoch||!guard()){bitmap.close();return;}
        const dialog=el('dialog','cad-photo-dialog'),canvas=el('canvas');
        const factor=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.round(bitmap.width*factor);canvas.height=Math.round(bitmap.height*factor);
        canvas.style.cssText='display:block;width:auto;height:auto;touch-action:manipulation';
        const points=[],ctx=canvas.getContext('2d');
        let worker=null,detecting=false,pendingBoundary=[],drag=null,suppressClick=false,isolated=false,rejectDetection=null,cancelRequested=false,isolatedImage=null,detectedHoles=false;
        let perspectiveMode=false,perspectiveBusy=false,perspectiveState=null,perspectiveWorker=null,perspectiveReject=null,perspectiveToken=0;
        const perspectiveCorners=[];
        const stepIndicator=el('div','cad-photo-steps');
        const dimensions=el('output','cad-photo-measurement');
        const comparison=field('photoCompare',0,'range');
        comparison.input.min='0';comparison.input.max='100';comparison.input.step='1';
        comparison.label.hidden=true;
        const measureFormat=new Intl.NumberFormat(lang,{maximumFractionDigits:1});
        const precision=el('div','cad-photo-precision'),pointChoice=field('photoPrecisionPoint',null,'select'),position=el('output');
        const pad=el('div','cad-photo-nudge');pad.dir='ltr';precision.append(pointChoice.label,pad,position);
        const outlinePoints=()=>pendingBoundary.length?pendingBoundary:points.slice(2);
        let pointSignature='';
        function selectedPoint(){
          const key=pointChoice.input.value,index=Number(key.slice(1));
          return key[0]==='r'?points[index]:outlinePoints()[index];
        }
        function syncPrecision(){
          const refs=Math.min(2,points.length),outline=outlinePoints(),signature=refs+'/'+outline.length;
          if(signature!==pointSignature){
            pointSignature=signature;const previous=pointChoice.input.value;
            const choices=[];
            for(const [prefix,count,label] of [['r',refs,'photoReferencePoint'],['c',outline.length,'photoContourPoint']])
              for(let i=0;i<count;i++)choices.push(option(prefix+i,t(label)+' '+measureFormat.format(i+1)));
            pointChoice.input.replaceChildren(...choices);
            if(choices.some(item=>item.value===previous))pointChoice.input.value=previous;
          }
          const current=selectedPoint();precision.hidden=!current||canvas.hidden;
          if(current)position.textContent=measureFormat.format(current[0])+' × '+measureFormat.format(current[1])+' px';
        }
        function nudge(dx,dy){
          const point=selectedPoint();if(!point||detecting||perspectiveBusy||perspectiveMode||canvas.hidden)return;
          if(pointChoice.input.value.startsWith('c')&&isolatedImage){isolatedImage.close();isolatedImage=null;notice.textContent=t('photoEditedMask');}
          point[0]=Math.max(0,Math.min(canvas.width,point[0]+dx));point[1]=Math.max(0,Math.min(canvas.height,point[1]+dy));
          paintPhoto();
        }
        for(const [key,symbol,dx,dy] of [['photoPointLeft','←',-1,0],['photoPointUp','↑',0,-1],['photoPointDown','↓',0,1],['photoPointRight','→',1,0]]){
          const move=btn(key,()=>nudge(dx,dy));move.textContent=symbol;pad.append(move);
        }
        pointChoice.input.addEventListener('change',()=>paintPhoto());
        let photoFrame=0;
        const baseline=()=>points.length<2?0:Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1]);
        let minBaseline=Math.max(4,Math.min(canvas.width,canvas.height)*0.025);
        const steps=['photoStepDetect','photoStepCalibrate','photoStepReview'].map(key=>{
          const label=el('span','',t(key));label.dataset.step=measureFormat.format(stepIndicator.children.length+1);
          stepIndicator.append(label);return label;
        });
        function updatePhotoStage(){
          const hasOutline=pendingBoundary.length>=3||points.length>=5;
          const calibrated=points.length>=5&&Number(distance.input.value)>0&&baseline()>=minBaseline;
          dimensions.hidden=!calibrated;cutout.hidden=!hasOutline;
          if(calibrated){
            const contour=points.slice(2),xs=contour.map(p=>p[0]),ys=contour.map(p=>p[1]);
            const scale=Number(distance.input.value)/baseline(),format=measureFormat;
            dimensions.textContent=t('photoSize')+' '+format.format((Math.max(...xs)-Math.min(...xs))*scale)+' × '+format.format((Math.max(...ys)-Math.min(...ys))*scale)+' mm';
          }
          const approximate=!preview.hidden&&preview.dataset.geometry==='indicative';
          steps[2].textContent=t(approximate?'photoIndicativeStage':'photoStepReview');
          const index=!hasOutline?0:calibrated||approximate?2:1;
          steps.forEach((label,i)=>{label.classList.toggle('is-current',i===index);if(i===index)label.setAttribute('aria-current','step');else label.removeAttribute('aria-current');});
        }
        const paintPhoto=()=>{
          ctx.clearRect(0,0,canvas.width,canvas.height);
          const outline=pendingBoundary.length?pendingBoundary:points.slice(2);
          ctx.save();
          if(isolated&&!isolatedImage&&outline.length>=3){ctx.beginPath();outline.forEach((point,i)=>i?ctx.lineTo(...point):ctx.moveTo(...point));ctx.closePath();ctx.clip();}
          ctx.drawImage(isolated&&isolatedImage?isolatedImage:bitmap,0,0,canvas.width,canvas.height);ctx.restore();ctx.lineWidth=3;
          comparison.label.hidden=canvas.hidden||!isolated||outline.length<3;
          if(!comparison.label.hidden){
            const split=canvas.width*comparison.input.valueAsNumber/100;
            if(split>0){
              ctx.save();ctx.beginPath();ctx.rect(0,0,split,canvas.height);ctx.clip();
              ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);ctx.restore();
            }
          }
          if(points.length>=2){
            ctx.save();ctx.strokeStyle='#ffac33';ctx.lineWidth=2;ctx.setLineDash([8,5]);ctx.beginPath();
            ctx.moveTo(...points[0]);ctx.lineTo(...points[1]);ctx.stroke();ctx.restore();
          }
          points.forEach((point,index)=>{ctx.fillStyle=index<2?'#ffac33':'#00b7c8';ctx.beginPath();ctx.arc(point[0],point[1],6,0,2*Math.PI);ctx.fill();});
          if(points.length>2){ctx.strokeStyle='#00b7c8';ctx.beginPath();points.slice(2).forEach((point,i)=>i?ctx.lineTo(...point):ctx.moveTo(...point));if(points.length>=5)ctx.closePath();ctx.stroke();}
          if(pendingBoundary.length){ctx.strokeStyle='#00b7c8';ctx.beginPath();pendingBoundary.forEach((point,i)=>{if(i)ctx.lineTo(...point);else ctx.moveTo(...point);});ctx.closePath();ctx.stroke();pendingBoundary.forEach(point=>{ctx.fillStyle='#00b7c8';ctx.beginPath();ctx.arc(point[0],point[1],6,0,2*Math.PI);ctx.fill();});}
          if(perspectiveCorners.length){ctx.strokeStyle='#f38c15';ctx.fillStyle='#f38c15';ctx.lineWidth=3;ctx.beginPath();perspectiveCorners.forEach((point,i)=>{if(i)ctx.lineTo(...point);else ctx.moveTo(...point);});if(perspectiveCorners.length===4)ctx.closePath();ctx.stroke();perspectiveCorners.forEach((point,i)=>{ctx.beginPath();ctx.arc(point[0],point[1],7,0,2*Math.PI);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 12px sans-serif';ctx.fillText(String(i+1),point[0]+9,point[1]-8);ctx.fillStyle='#f38c15';});}
          syncPrecision();
          const point=selectedPoint();
          if(point&&adjust.open){
            const radius=9*canvas.width/(canvas.getBoundingClientRect().width||canvas.width);
            ctx.beginPath();ctx.arc(point[0],point[1],radius,0,2*Math.PI);ctx.lineWidth=radius/3;ctx.strokeStyle='#172a34';ctx.stroke();
            ctx.lineWidth=radius/7;ctx.strokeStyle='#fff';ctx.stroke();
          }
          updatePhotoStage();
          if(automaticPreview)void refreshPreview(false);
        };
        const photoPoint=event=>{const rect=canvas.getBoundingClientRect();return [(event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height];};
        canvas.addEventListener('pointerdown',event=>{
          if(detecting||perspectiveMode||perspectiveBusy)return;
          const target=photoPoint(event),boundary=pendingBoundary.length?pendingBoundary:points.slice(2);
          const threshold=18*canvas.width/canvas.getBoundingClientRect().width;
          let nearest=-1,best=threshold;
          boundary.forEach((point,index)=>{const d=Math.hypot(point[0]-target[0],point[1]-target[1]);if(d<best){best=d;nearest=index;}});
          if(nearest<0)return;
          drag={pointerId:event.pointerId,index:nearest,pending:!!pendingBoundary.length,start:target,moved:false};
          canvas.setPointerCapture(event.pointerId);
        });
        canvas.addEventListener('pointermove',event=>{
          if(!drag||drag.pointerId!==event.pointerId)return;
          const target=photoPoint(event);
          if(!drag.moved&&Math.hypot(target[0]-drag.start[0],target[1]-drag.start[1])<4)return;
          drag.moved=true;
          if(isolatedImage){isolatedImage.close();isolatedImage=null;notice.textContent=t('photoEditedMask');}
          const list=drag.pending?pendingBoundary:points;const index=drag.pending?drag.index:drag.index+2;
          list[index]=[Math.max(0,Math.min(canvas.width,target[0])),Math.max(0,Math.min(canvas.height,target[1]))];
          if(!photoFrame)photoFrame=requestAnimationFrame(()=>{photoFrame=0;if(dialog.open)paintPhoto();});
        });
        canvas.addEventListener('pointerup',event=>{if(drag?.pointerId===event.pointerId){suppressClick=drag.moved;drag=null;}});
        canvas.addEventListener('pointercancel',()=>{drag=null;});
        canvas.addEventListener('click',event=>{
          if(detecting||perspectiveBusy)return;
          if(perspectiveMode){if(perspectiveCorners.length<4)perspectiveCorners.push(photoPoint(event));perspectiveStatus.textContent=t('perspectiveCornerHelp')+' '+perspectiveCorners.length+'/4';paintPhoto();return;}
          if(suppressClick){suppressClick=false;return;}
          const rect=canvas.getBoundingClientRect();if(points.length>=130)return;
          if(points.length>=2&&isolatedImage){isolatedImage.close();isolatedImage=null;notice.textContent=t('photoEditedMask');}
          points.push([(event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height]);paintPhoto();
          if(points.length===2&&pendingBoundary.length){points.push(...pendingBoundary);pendingBoundary=[];paintPhoto();}
        });
        const distance=field('photoDistance','','number');distance.input.min='0';distance.input.required=true;distance.input.addEventListener('input',updatePhotoStage);
        const thickness=field('photoThickness','','number');thickness.input.min='0';thickness.input.required=true;
        const preview=svg('svg',{role:'img','aria-label':t('photo3d')});preview.style.cssText='display:block;width:100%;height:300px;background:#e8eff1;border-radius:12px';preview.hidden=true;
        const notice=el('p','cad-status');notice.setAttribute('role','status');
        const offlineStatus=el('p','cad-status');offlineStatus.setAttribute('role','status');
        const offlineButton=btn('photoOfflineInstall',async()=>{
          offlineButton.disabled=true;offlineStatus.textContent=t('photoOfflineProgress');
          try{
            const pack=await offlinePack;
            await pack.installCameraPack((done,total)=>{offlineStatus.textContent=t('photoOfflineProgress')+' '+done+'/'+total;});
            if(dialog.open){offlineStatus.textContent=t('photoOfflineReady');offlineButton.hidden=true;}
          }catch(error){if(dialog.open)offlineStatus.textContent=t(error.name==='QuotaExceededError'?'photoStorageFull':error.message==='offlineUnavailable'?'photoWaitOffline':'photoOfflineFailed');}
          finally{offlineButton.disabled=false;}
        });
        async function refreshPack(){
          try{
            const pack=await offlinePack;
            if(!dialog.open||!alive||owner!==epoch||!guard())return;
            if(await pack.isCameraPackReady()){
              offlineStatus.textContent=t('photoOfflineReady');offlineButton.hidden=true;
            }else if(await pack.shouldAutoUpgradeCameraPack()&&dialog.open&&!offlineButton.disabled){
              offlineButton.hidden=false;offlineButton.click();
            }
          }catch{/* Manual download remains available. */}
        }
        const undo=btn('photoUndo',()=>{if(isolatedImage){isolatedImage.close();isolatedImage=null;notice.textContent=t('photoEditedMask');}if(pendingBoundary.length)pendingBoundary.pop();else points.pop();paintPhoto();});
        const resetOutline=btn('photoResetOutline',()=>{isolatedImage?.close();isolatedImage=null;pendingBoundary=[];points.splice(2);detectedHoles=false;isolated=false;restore.hidden=true;isolate.hidden=true;notice.textContent=t('photoAiHelp');paintPhoto();});
        const restore=btn('photoRestore',()=>{isolated=false;restore.hidden=true;isolate.hidden=false;paintPhoto();});
        const isolate=btn('photoIsolate',()=>{isolated=true;restore.hidden=false;isolate.hidden=true;paintPhoto();});
        restore.hidden=true;isolate.hidden=true;
        let quarterTurns=0,automaticPreview=false,previewRevision=0,previewKey='';
        const previewCaption=el('p','cad-photo-estimate-note');previewCaption.hidden=true;
        function hideProjection(){
          ++previewRevision;previewKey='';preview.hidden=true;preview.style.display='none';previewCaption.hidden=true;
          rotate.hidden=true;showPhoto.hidden=true;canvas.hidden=false;canvas.style.display='block';
        }
        const showPhoto=btn('photo2d',()=>{automaticPreview=false;hideProjection();paintPhoto();});
        const show3d=btn('photo3d',()=>refreshPreview(true));
        async function refreshPreview(expand){
          const contour=outlinePoints();
          if(detectedHoles||contour.length<3){
            hideProjection();
            if(expand)applyError(detectedHoles?'photoHolesWarning':'photoInvalid');
            return;
          }
          const reference=distance.input.valueAsNumber,depth=thickness.input.valueAsNumber;
          const measured=Number.isFinite(reference)&&reference>0&&Number.isFinite(depth)&&depth>0&&baseline()>=minBaseline;
          const scale=measured?reference/baseline():1;
          const key=JSON.stringify([contour,scale,measured?depth:null,quarterTurns,expand]);
          if(key===previewKey)return;
          previewKey=key;const revision=++previewRevision;
          try{
            const shape=core.makeOutline(contour.map(([x,y])=>[x*scale,y*scale]));
            const {projectExtrusion}=await import(new URL('cad-photo-extrusion.mjs',scriptBase).href);
            if(revision!==previewRevision||!alive||owner!==epoch||!guard()||!dialog.open)return;
            const displayDepth=measured?depth:Math.max(...shape.points.flat())*.12;
            const model=projectExtrusion(shape.points,displayDepth,quarterTurns);
            if(!model)throw Error('badGeometry');
            const all=[...model.top,...model.faces.flat()],xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
            const minX=Math.min(...xs),minY=Math.min(...ys),width=Math.max(...xs)-minX,height=Math.max(...ys)-minY;
            const pad=Math.max(width,height)*0.1||1;
            preview.setAttribute('viewBox',[minX-pad,minY-pad,width+2*pad,height+2*pad].join(' '));
            preview.replaceChildren();
            for(const face of model.faces)preview.append(svg('polygon',{points:face.map(p=>p.join(',')).join(' '),fill:'#81a5a8',stroke:'#36565b','stroke-width':pad/25}));
            preview.append(svg('polygon',{points:model.top.map(p=>p.join(',')).join(' '),fill:'#cbe0dc',stroke:'#36565b','stroke-width':pad/25}));
            preview.dataset.geometry=measured?'measured':'indicative';
            preview.hidden=false;preview.style.display='block';
            preview.style.height=expand?'300px':'clamp(112px,19dvh,180px)';
            previewCaption.textContent=measured?'':t('photoIndicative');previewCaption.hidden=measured;
            rotate.hidden=false;showPhoto.hidden=false;updatePhotoStage();
            if(expand){
              automaticPreview=false;canvas.hidden=true;canvas.style.display='none';comparison.label.hidden=true;
              notice.textContent='';syncPrecision();preview.scrollIntoView({block:'nearest'});
            }
          }catch{
            if(revision!==previewRevision)return;
            hideProjection();if(expand)applyError('badGeometry');
          }
        }
        const rotate=btn('photoRotate',()=>{quarterTurns=(quarterTurns+1)%4;void refreshPreview(canvas.hidden);});
        for(const input of [distance.input,thickness.input])input.addEventListener('input',()=>{
          if(automaticPreview||!preview.hidden)void refreshPreview(canvas.hidden);
        });
        rotate.hidden=true;showPhoto.hidden=true;
        preview.style.display='none';
        async function detectOutline(automatic){
          if(detecting||perspectiveBusy||perspectiveMode)return;
          if(!automatic&&points.length!==3){notice.textContent=t('photoAiHelp');return;}
          const original=JSON.stringify([points,pendingBoundary]);
          let cancelReason='cancelled';
          const timeout=setTimeout(()=>{cancelReason='photoDetectionTimeout';cancelRequested=true;rejectDetection?.(Error(cancelReason));},25000);

          const usePageCanvas=typeof root.OffscreenCanvas==='undefined';
          dialog.classList.add('cad-detecting');detecting=true;cancelRequested=false;detect.disabled=true;detectAuto.disabled=true;stopDetection.hidden=false;notice.textContent='';
          if(canvas.hidden)showPhoto.click();detectMessage.textContent=t('photoAiLoading');detectOverlay.hidden=false;visual.setAttribute('aria-busy','true');
          try{
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            if(cancelRequested)throw Error(cancelReason);
            const seed=automatic?null:points[2];
            // Keep the full-resolution photo for review and calibration.
            // Only the copy used for inference and contour tracing is reduced.
            const detectionScale=Math.min(1,800/Math.max(canvas.width,canvas.height));
            const image=worker?null:await createImageBitmap(bitmap,{
              resizeWidth:Math.max(1,Math.round(canvas.width*detectionScale)),
              resizeHeight:Math.max(1,Math.round(canvas.height*detectionScale))
            });
            if(cancelRequested){image?.close();throw Error(cancelReason);}
            if(!alive||owner!==epoch||!guard()||!dialog.open){image?.close();return;}
            let result;
            if(usePageCanvas){
              const work=(async()=>{
                const {detectPhotoOnMain}=await import(new URL('cad-photo-main.mjs',scriptBase).href);
                if(cancelRequested)throw Error(cancelReason);
                return detectPhotoOnMain(image,{auto:automatic,x:seed?.[0]/canvas.width,y:seed?.[1]/canvas.height,
                  checkCancelled:()=>{if(cancelRequested||!alive||owner!==epoch||!dialog.open)throw Error(cancelRequested?cancelReason:'cancelled');}});
              })();
              work.finally(()=>image?.close()).catch(()=>{});
              result=await Promise.race([work,new Promise((_,reject)=>{rejectDetection=reject;})]);
            }else{
              if(!worker)worker=new Worker(new URL('cad-photo-worker.js',scriptBase));
              result=await new Promise((resolve,reject)=>{
                rejectDetection=reject;
                worker.onmessage=event=>event.data.error?reject(Error(event.data.error)):resolve(event.data);
                worker.onerror=()=>reject(Error('Worker failed'));
                worker.postMessage({image,auto:automatic,x:seed?.[0]/canvas.width,y:seed?.[1]/canvas.height},image?[image]:[]);
              });
            }
            const {boundary,width:w,height:h,isolated:detectedImage,hasInteriorRings}=result;
            if(!alive||owner!==epoch||!guard()||!dialog.open||JSON.stringify([points,pendingBoundary])!==original){detectedImage?.close();return;}
            detectedHoles=!!hasInteriorRings;automaticPreview=automatic;
            const outline=boundary.map(([x,y])=>[x*canvas.width/w,y*canvas.height/h]);
            if(points.length<2){pendingBoundary=outline;}else{pendingBoundary=[];points.splice(2,points.length-2,...outline);}
            isolatedImage?.close();isolatedImage=detectedImage||null;
            isolated=true;restore.hidden=false;isolate.hidden=true;
            notice.textContent=t(detectedHoles?'photoHolesWarning':isolatedImage?'photoAiAutoHelp':'photoMaskFallback');paintPhoto();
          }catch(error){worker?.terminate();worker=null;notice.textContent=error.message==='cancelled'?'':t(error.message==='photoDetectionTimeout'?'photoDetectionTimeout':'photoAiFailed');if(notice.textContent)notice.scrollIntoView({block:'nearest'});}
          finally{clearTimeout(timeout);dialog.classList.remove('cad-detecting');detectOverlay.hidden=true;visual.removeAttribute('aria-busy');rejectDetection=null;detecting=false;detect.disabled=false;detectAuto.disabled=false;stopDetection.hidden=true;}
        }
        const detect=btn('photoAi',()=>detectOutline(false));
        const detectAuto=btn('photoAiAuto',()=>detectOutline(true));
        const stopDetection=btn('photoCancelDetection',()=>{cancelRequested=true;worker?.terminate();worker=null;rejectDetection?.(Error('cancelled'));});
        stopDetection.hidden=true;
        function applyError(key){
          notice.textContent=t(key);notice.scrollIntoView({block:'nearest'});
        }
        const apply=btn('photoApply',()=>{
          if(owner!==epoch||!guard())return;
          if(!beforeAction()){applyError('pendingForm');return;}
          if(detectedHoles){applyError('photoHolesWarning');return;}
          const d=Number(distance.input.value),depth=Number(thickness.input.value);
          if(points.length<5||!Number.isFinite(d)||d<=0){
            applyError('photoInvalid');
            if(canvas.hidden){showPhoto.click();notice.textContent=t('photoReferenceHint');}
            if(points.length>=5)distance.input.focus();
            return;
          }
          if(!Number.isFinite(depth)||depth<=0){applyError('photoThicknessRequired');thickness.input.focus();return;}
          if(baseline()<minBaseline){applyError('photoShortRef');return;}
          const scale=d/baseline();
          if(!Number.isFinite(scale)){applyError('photoInvalid');return;}
          try{
            const shape=core.makeOutline(points.slice(2).map(([x,y])=>[x*scale,y*scale]));
            const part={...shape,x:0,y:0,id:id(),name:t('outline')+' '+(project.parts.length+1),quantity:1,material:'',thickness:depth};
            commit({...project,parts:[...project.parts,part]},part.id,{fit:true});dialog.close();onInsert?.();
          }catch{applyError('badGeometry');}
        },{primary:true});
        const cancel=btn('cancel',()=>dialog.close());
        dialog.classList.add('cad-photo-flow');
        const head=el('header','cad-photo-head');head.append(el('h3','',t('photoTrace')),cancel);
        const visual=el('div','cad-photo-visual'),detectOverlay=el('div','cad-photo-detect-overlay'),detectMessage=el('p');
        detectOverlay.hidden=true;detectMessage.setAttribute('role','status');detectOverlay.append(detectMessage,stopDetection);visual.append(canvas,preview,previewCaption);
        const detectActions=el('div','cad-photo-actions');detectActions.append(detectAuto,restore,isolate);
        const partsLife=new AbortController();
        const photoToolsActive=()=>alive&&owner===epoch&&dialog.open&&guard();
        let partsJob=null,photoSourceRevision=0;
        function analyzeParts(){
          if(partsJob?.source===bitmap)return partsJob.result;
          const job={source:bitmap,control:new AbortController()};
          const current=()=>partsJob===job&&!job.control.signal.aborted&&photoToolsActive();
          partsJob=job;
          job.result=import(new URL('modules/cad/photo-parts.mjs?v=530',scriptBase)).then(async api=>{
            if(!current())return null;
            const analysis=await api.detectPhotoParts(job.source,job.control.signal);
            if(!current())return null;
            partsCount.textContent=String(analysis.parts.length);
            return {api,analysis};
          }).catch(error=>{
            if(partsJob!==job)return null;
            partsJob=null;
            throw error;
          });
          return job.result;
        }
        function refreshPhotoSuggestions(){
          const generation=++photoSourceRevision,source=bitmap;
          partsJob?.control.abort();partsJob=null;partsCount.textContent='';
          detectActions.querySelector('[data-cad-action=photoCasework]')?.remove();
          void analyzeParts().catch(()=>{});
          const current=()=>generation===photoSourceRevision&&source===bitmap&&photoToolsActive();
          import(new URL('modules/cad/photo-casework.mjs?v=530',scriptBase)).then(({mountPhotoCasework})=>{
            if(current())mountPhotoCasework({bitmap:source,host:detectActions,language:lang,active:current,
              onChoose:proposal=>{if(!current())return;dialog.close();configureStorage('',proposal);}});
          }).catch(()=>{});
        }
        const detectParts=btn('photoParts',async()=>{
          if(detectParts.disabled)return;
          detectParts.disabled=true;
          try{
            const source=bitmap,found=await analyzeParts();
            if(!found||source!==bitmap||!photoToolsActive())return;
            if(!found.analysis.parts.length){applyError('photoPartsEmpty');return;}
            const version=revision;
            const current=()=>photoToolsActive()&&source===bitmap&&version===revision;
            found.api.reviewPhotoParts({analysis:found.analysis,host:dialog,trigger:detectParts,signal:partsLife.signal,
              t,lang,core,guard:current,onAccept(shapes){
                if(!current()||!beforeAction())throw Error('scopeChanged');
                const parts=shapes.map(shape=>({...shape,id:id()}));
                commit({...project,parts:[...project.parts,...parts]},parts[0].id,{fit:true});
                dialog.close();onInsert?.();
              }});
          }catch{if(photoToolsActive())applyError('photoAiFailed');}
          finally{detectParts.disabled=false;}
        },{primary:true});
        const partsCount=el('output');partsCount.setAttribute('aria-live','polite');detectParts.append(' ',partsCount);
        detectActions.prepend(detectParts);
        const settings=el('div','cad-photo-settings');
        const recalibrate=btn('photoRecalibrate',()=>{
          if(detecting)return;
          if(points.length>2)pendingBoundary=points.slice(2);
          points.length=0;notice.textContent=t('photoReferenceHint');paintPhoto();
        });
        const vectorize=btn('photoVector',async()=>{
          if(detecting||perspectiveBusy||perspectiveMode)return;
          const d=Number(distance.input.value),depth=Number(thickness.input.value);
          if(points.length<2||!Number.isFinite(d)||d<=0||!Number.isFinite(depth)||depth<=0){notice.textContent=t('photoInvalid');return;}
          if(baseline()<minBaseline){notice.textContent=t('photoShortRef');return;}
          const source=bitmap,version=revision,scale=d/baseline()*canvas.width/bitmap.width;
          const check=()=>{if(!alive||owner!==epoch||revision!==version||bitmap!==source||!dialog.open||!guard()||!beforeAction())throw Error('scopeChanged');};
          const {openVectorReview}=await import(new URL('cad-vector-ui.mjs',scriptBase).href);
          check();
          openVectorReview({source,mmPerPixel:scale,language:lang,core,guard:check,onAccept(shapes){
            check();
            const additions=shapes.map(shape=>({...shape,id:id(),quantity:1,material:'',thickness:depth}));
            commit({...project,parts:[...project.parts,...additions]},additions[0].id,{fit:true});dialog.close();onInsert?.();
          }});
        });
        const paperReference=field('photoReferencePreset',undefined,'select');
        paperReference.input.append(option('',t('photoReferenceCustom')),option('210','A4 · 210 mm'),option('297','A4 · 297 mm'));
        paperReference.input.addEventListener('change',()=>{
          if(!paperReference.input.value||!guard())return;
          distance.input.value=paperReference.input.value;
          notice.textContent=t('photoReferenceHint');
          updatePhotoStage();
        });
        distance.input.addEventListener('input',()=>{paperReference.input.value='';});
        settings.append(paperReference.label,distance.label,thickness.label,dimensions,recalibrate,vectorize);
        const cutout=btn('exportCutout',async()=>{
          const outline=pendingBoundary.length?pendingBoundary:points.slice(2);
          if(!isolatedImage&&outline.length<3){notice.textContent=t('photoAiHelp');return;}
          const result=el('canvas');result.width=canvas.width;result.height=canvas.height;
          const context=result.getContext('2d');
          if(!isolatedImage){
            context.beginPath();outline.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));
            context.closePath();context.clip();
          }
          context.drawImage(isolatedImage||bitmap,0,0,result.width,result.height);
          const blob=await new Promise(resolve=>result.toBlob(resolve,'image/png'));
          if(!blob||!dialog.open||!guard()||owner!==epoch)return;
          const a=el('a'),url=URL.createObjectURL(blob);a.href=url;a.download='Mark-CAD-cutout.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
        });
        const reviewActions=el('div','cad-photo-actions');reviewActions.append(show3d,rotate,showPhoto,cutout,apply);
        const adjust=el('details','cad-photo-extra');adjust.append(el('summary','',t('photoAdjust')),precision,el('p','',t('photoAiHelp')),detect,undo,resetOutline);
        const perspective=el('details','cad-photo-extra'),perspectiveWidth=field('perspectiveWidth','','number'),perspectiveHeight=field('perspectiveHeight','','number');
        perspectiveWidth.input.min='0';perspectiveHeight.input.min='0';
        const perspectiveStatus=el('p','cad-status');perspectiveStatus.setAttribute('role','status');
        const markCorners=btn('perspectiveMark',()=>{
          if(detecting||perspectiveBusy||perspectiveState)return;
          if(canvas.hidden)showPhoto.click();perspectiveCorners.splice(0);perspectiveMode=true;perspectiveStatus.textContent=t('perspectiveCornerHelp');paintPhoto();canvas.scrollIntoView({block:'nearest'});
        });
        const cancelPerspective=btn('perspectiveCancel',()=>{
          if(perspectiveBusy){perspectiveToken++;perspectiveWorker?.terminate();perspectiveReject?.(Error('cancelled'));perspectiveStatus.textContent=t('perspectiveCancelled');return;}
          perspectiveMode=false;perspectiveCorners.splice(0);perspectiveStatus.textContent='';paintPhoto();
        });
        const resetPerspective=btn('perspectiveReset',async()=>{
          if(!perspectiveState||perspectiveBusy||detecting)return;
          try{
            const {mapPoint}=await import(new URL('cad-photo-perspective.mjs',scriptBase).href);
            if(!dialog.open||!perspectiveState||owner!==epoch||!guard())return;
            const state=perspectiveState,restored=points.map(q=>mapPoint(state.inverse,q)),boundary=pendingBoundary.map(q=>mapPoint(state.inverse,q));
            if(canvas.hidden)showPhoto.click();
            bitmap.close();bitmap=state.bitmap;canvas.width=state.width;canvas.height=state.height;
            points.splice(0,points.length,...restored);pendingBoundary=boundary;minBaseline=Math.max(4,Math.min(canvas.width,canvas.height)*.025);
            perspectiveState=null;worker?.terminate();worker=null;isolatedImage?.close();isolatedImage=null;isolated=false;restore.hidden=true;isolate.hidden=points.length<5&&!pendingBoundary.length;
            markCorners.disabled=false;resetPerspective.hidden=true;perspectiveStatus.textContent=t('perspectiveRestored');paintPhoto();refreshPhotoSuggestions();
          }catch{perspectiveStatus.textContent=t('perspectiveFailed');}
        });
        resetPerspective.hidden=true;
        const applyPerspective=btn('perspectiveApply',async()=>{
          if(detecting||perspectiveBusy||!perspectiveMode||perspectiveCorners.length!==4||perspectiveState){perspectiveStatus.textContent=t('perspectiveCornerHelp');return;}
          const physicalWidth=perspectiveWidth.input.valueAsNumber,physicalHeight=perspectiveHeight.input.valueAsNumber;
          if(!Number.isFinite(physicalWidth)||physicalWidth<=0||!Number.isFinite(physicalHeight)||physicalHeight<=0){perspectiveStatus.textContent=t('perspectiveDimensionsRequired');return;}
          const request=++perspectiveToken;perspectiveBusy=true;applyPerspective.disabled=true;perspectiveStatus.textContent=t('perspectiveWorking');
          try{
            const {rectangleTransforms,mapPoint}=await import(new URL('cad-photo-perspective.mjs',scriptBase).href);
            if(request!==perspectiveToken||!dialog.open||owner!==epoch||!guard())return;
            const ratio=physicalWidth/physicalHeight,extent=Math.min(1600,Math.max(canvas.width,canvas.height));
            const w=ratio>=1?extent:Math.round((extent-1)*ratio)+1,h=ratio>=1?Math.round((extent-1)/ratio)+1:extent;
            const transforms=rectangleTransforms(perspectiveCorners,w,h);
            const mapped=points.map(q=>mapPoint(transforms.forward,q)),boundary=pendingBoundary.map(q=>mapPoint(transforms.forward,q));
            if([...mapped,...boundary].some(([x,y])=>x<-.01||y<-.01||x>w-0.99||y>h-0.99))throw Error('pointsOutside');
            const source=el('canvas');source.width=canvas.width;source.height=canvas.height;
            const sourceContext=source.getContext('2d',{willReadFrequently:true});sourceContext.drawImage(bitmap,0,0,source.width,source.height);
            const pixels=sourceContext.getImageData(0,0,source.width,source.height);
            perspectiveWorker=new Worker(new URL('cad-perspective-worker.js',scriptBase));
            const buffer=await new Promise((resolve,reject)=>{
              perspectiveReject=reject;perspectiveWorker.onmessage=event=>event.data.error?reject(Error(event.data.error)):resolve(event.data.buffer);
              perspectiveWorker.onerror=()=>reject(Error('perspectiveFailed'));
              perspectiveWorker.postMessage({buffer:pixels.data.buffer,sourceWidth:source.width,sourceHeight:source.height,width:w,height:h,inverse:transforms.inverse},[pixels.data.buffer]);
            });
            if(request!==perspectiveToken||!dialog.open||owner!==epoch||!guard())return;
            const output=el('canvas');output.width=w;output.height=h;output.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buffer),w,h),0,0);
            const corrected=await createImageBitmap(output);
            if(request!==perspectiveToken||!dialog.open||owner!==epoch||!guard()){corrected.close();return;}
            perspectiveState={bitmap,width:canvas.width,height:canvas.height,inverse:transforms.inverse};bitmap=corrected;
            canvas.width=w;canvas.height=h;points.splice(0,points.length,...mapped);pendingBoundary=boundary;minBaseline=Math.max(4,Math.min(w,h)*.025);
            worker?.terminate();worker=null;isolatedImage?.close();isolatedImage=null;isolated=false;restore.hidden=true;isolate.hidden=points.length<5&&!pendingBoundary.length;
            perspectiveMode=false;perspectiveCorners.splice(0);markCorners.disabled=true;resetPerspective.hidden=false;perspectiveStatus.textContent=t('perspectiveApplied');paintPhoto();refreshPhotoSuggestions();
          }catch(error){if(dialog.open)perspectiveStatus.textContent=t(error.message==='pointsOutside'?'perspectiveOutside':error.message==='cancelled'?'perspectiveCancelled':'perspectiveFailed');}
          finally{perspectiveWorker?.terminate();perspectiveWorker=null;perspectiveReject=null;perspectiveBusy=false;applyPerspective.disabled=false;}
        });
        perspective.append(el('summary','',t('perspectiveTitle')),el('p','cad-muted',t('perspectiveHelp')),perspectiveWidth.label,perspectiveHeight.label,markCorners,applyPerspective,cancelPerspective,resetPerspective,perspectiveStatus);
        const offline=el('details','cad-photo-extra');offline.append(el('summary','',t('photoOfflineOptions')),offlineButton,offlineStatus);
        adjust.addEventListener('toggle',()=>{if(dialog.open)paintPhoto();});
        adjust.append(el('p','cad-photo-guidance',t('photoHelp')));
        comparison.input.addEventListener('input',()=>{
          if(!photoFrame)photoFrame=requestAnimationFrame(()=>{photoFrame=0;if(dialog.open)paintPhoto();});
        });
        const workspace=el('div','cad-photo-workspace'),imagePane=el('div','cad-photo-image-pane'),tools=el('div','cad-photo-tool-pane');
        imagePane.append(visual,detectOverlay,comparison.label,notice,detectActions);
        tools.append(settings,reviewActions,adjust,perspective,offline);workspace.append(imagePane,tools);dialog.append(head,stepIndicator,workspace);
        function closePhoto(){
          if(closeCamera!==closePhoto)return;
          partsLife.abort();partsJob?.control.abort();partsJob=null;photoSourceRevision++;
          cancelAnimationFrame(photoFrame);root.removeEventListener('online',refreshPack);closeCamera=null;cancelRequested=true;worker?.terminate();worker=null;rejectDetection?.(Error('cancelled'));
          perspectiveToken++;perspectiveWorker?.terminate();perspectiveReject?.(Error('cancelled'));isolatedImage?.close();perspectiveState?.bitmap.close();bitmap.close();dialog.remove();restoreTrigger();
        }
        closeCamera?.();closeCamera=closePhoto;dialog.addEventListener('close',closePhoto,{once:true});
        surface.append(dialog);paintPhoto();dialog.showModal();root.addEventListener('online',refreshPack);refreshPack();
        refreshPhotoSuggestions();
        import(new URL('modules/cad/photo-shape-reference.mjs?v=530',scriptBase)).then(({mountPhotoReference})=>{
          if(photoToolsActive())mountPhotoReference({host:reviewActions,dialog,lang,signal:partsLife.signal,active:photoToolsActive,
            read:()=>({image:isolatedImage||bitmap,masked:Boolean(isolatedImage),outline:outlinePoints(),width:canvas.width,height:canvas.height})});
        }).catch(()=>{});
      }
      const camera=el('dialog','cad-photo-dialog cad-camera'),video=el('video'),status=el('p','cad-status');
      video.muted=true;video.autoplay=true;video.playsInline=true;
      let capturing=false;
      const shoot=btn('takePhoto',()=>{
        if(capturing||!video.videoWidth||video.readyState<2||!guard())return;
        let w=video.videoWidth,h=video.videoHeight;
        const rect=video.getBoundingClientRect();
        if(!camera.classList.contains('cad-camera-fit')&&rect.width&&rect.height){
          const ratio=rect.width/rect.height;
          if(w/h>ratio)w=h*ratio;else h=w/ratio;
        }
        const frame=el('canvas'),scale=Math.min(1,1600/Math.max(w,h));
        frame.width=Math.max(1,Math.round(w*scale));frame.height=Math.max(1,Math.round(h*scale));
        capturing=true;
        syncCapture();
        try{
          frame.getContext('2d').drawImage(video,(video.videoWidth-w)/2,(video.videoHeight-h)/2,w,h,0,0,frame.width,frame.height);
          frame.toBlob(blob=>{
            if(closed)return;
            if(!blob){captureFailed();return;}
            stop();openPhoto(blob);
          },'image/jpeg',0.95);
        }catch{captureFailed();}
      },{primary:true});
      shoot.disabled=true;let stream=null,closed=false,lightTimer;
      const meter=el('canvas');meter.width=32;meter.height=24;
      const lightContext=meter.getContext('2d',{willReadFrequently:true});
      function syncCapture(){
        shoot.disabled=closed||capturing||video.readyState<2||!video.videoWidth||!video.videoHeight;
      }
      function captureFailed(){
        capturing=false;syncCapture();status.textContent=t('photoUnreadable');
      }
      function checkExposure(){
        syncCapture();
        if(shoot.disabled||!lightContext)return;
        lightContext.drawImage(video,0,0,32,24);
        const pixels=lightContext.getImageData(0,0,32,24).data;
        let sum=0;
        for(let i=0;i<pixels.length;i+=4)sum+=(pixels[i]*0.2126+pixels[i+1]*0.7152+pixels[i+2]*0.0722);
        const mean=sum/(pixels.length/4);
        const hint=mean<42?t('cameraDark'):mean>235?t('cameraBright'):'';
        if(status.textContent!==hint)status.textContent=hint;
      }
      function stop(){
        if(closed)return;closed=true;clearInterval(lightTimer);stream?.getTracks().forEach(track=>track.stop());
        video.srcObject=null;camera.remove();document.removeEventListener('visibilitychange',hide);
        if(closeCamera===stop)closeCamera=null;restoreTrigger();
      }
      function hide(){if(document.hidden)stop();}
      closeCamera?.();closeCamera=stop;document.addEventListener('visibilitychange',hide);
      camera.addEventListener('close',stop,{once:true});
      const gallery=btn('galleryPhoto',()=>{stop();input.removeAttribute('capture');input.accept='image/*,video/*,application/pdf,.pdf,.mp4,.webm,.mov';input.click();});
      const fit=btn('cameraFit',()=>{
        fit.setAttribute('aria-pressed',String(camera.classList.toggle('cad-camera-fit')));
      });
      fit.setAttribute('aria-pressed','false');
      const top=el('header','cad-camera-top'),actions=el('div','cad-camera-actions');
      function cameraIcon(button,path){
        const glyph=svg('svg',{viewBox:'0 0 24 24',class:'cad-icon','aria-hidden':'true'});
        glyph.append(svg('path',{d:path}));button.replaceChildren(glyph);
        return button;
      }
      const close=cameraIcon(btn('cancel',stop),'M6 6l12 12M18 6 6 18');
      cameraIcon(fit,'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5');
      cameraIcon(gallery,'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 5 M15 8h1');
      const guide=el('div','cad-camera-grid');guide.setAttribute('aria-hidden','true');
      const grid=btn('cameraGrid',()=>{
        grid.setAttribute('aria-pressed',String(camera.classList.toggle('cad-camera-gridded')));
      });
      grid.setAttribute('aria-pressed','false');cameraIcon(grid,'M8 3v18M16 3v18M3 8h18M3 16h18');
      top.append(close,fit);
      actions.append(gallery,shoot,grid);
      status.setAttribute('role','status');
      camera.append(video,guide,top,status,actions);surface.append(camera);camera.showModal();
      for(const event of ['loadeddata','canplay','playing','resize','emptied'])video.addEventListener(event,syncCapture);
      (async()=>{
        try{
          stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
          if(closed||!alive||epoch!==owner||!guard()){stream.getTracks().forEach(track=>track.stop());return;}
          video.srcObject=stream;checkExposure();lightTimer=setInterval(checkExposure,750);await video.play();
          if(!closed)checkExposure();
        }catch{if(!closed)status.textContent=t('cameraFailed');}
      })();
    }
    function forCutting(part){
      if(part.fabrication===false)return false;
      // Earlier seating projects did not store the fabrication flag.
      return !Object.values(copy).some(locale=>part.material===locale.upholsteredVolume&&
        [locale.leftSofaArm,locale.rightSofaArm,locale.sofaArm].some(name=>
          name&&(part.name===name||part.name.endsWith(' · '+name))));
    }
    function sheetLayout(source,preferences={}){
      const parts=Array.isArray(source)?source:project.parts;
      if(!beforeAction()||!parts.length)return;
      const wardrobe=preferences.draftKey==='sheet:bedroom';
      const offcutLabel={ar:'قصاصات مستطيلة قابلة لإعادة الاستخدام',en:'Reusable rectangular offcuts',tr:'Yeniden kullanılabilir dikdörtgen parçalar',fr:'Chutes rectangulaires réutilisables',ru:'Пригодные прямоугольные остатки'};
      const unusedLabel={ar:'مساحة غير مستعملة',en:'Unused area',tr:'Kullanılmayan alan',fr:'Surface inutilisée',ru:'Свободная площадь'};
      const unfitLabel={ar:'القطعة أكبر من المساحة المتاحة في اللوح',en:'Part exceeds the usable sheet area',tr:'Parça kullanılabilir levha alanına sığmıyor',fr:'Pièce hors de la zone utile',ru:'Деталь не помещается в рабочую зону листа'};
      const owner=epoch,version=revision;
      const dialog=el('dialog','cad-photo-dialog'),heading=el('h3','',t('sheetLayout'));
      const sizeLabel={ar:'مقاس اللوح',en:'Sheet size',tr:'Levha ölçüsü',fr:'Format du panneau',ru:'Размер листа'};
      const swapLabel={ar:'تبديل عرض اللوح وطوله',en:'Swap sheet width and height',tr:'Levha enini ve boyunu değiştir',fr:'Permuter largeur et hauteur',ru:'Поменять ширину и высоту листа'};
      const preset=field('sheetPreset',undefined,'select',sizeLabel[lang]||sizeLabel.en);
      const sizes=[[2800,2100],[2440,1220],[2500,1250]];
      for(const [w,h] of sizes)for(const [x,y] of [[w,h],[h,w]])preset.input.append(option(x+'x'+y,x+' × '+y+' mm'));
      preset.input.dir='ltr';
      preset.input.append(option('custom',t('sheetCustomSize')));
      const sets=field('completeSets',1,'number'),scopeFilter=field('sheetScope',undefined,'select'),stock=field('sheetStockFilter',undefined,'select'),rotation=field('sheetRotation',undefined,'select');
      sets.input.min='1';sets.input.step='1';sets.input.required=true;
      scopeFilter.input.append(option('all',t('sheetAllParts')),option('wood',t('sheetWoodOnly')));scopeFilter.input.value=preferences.woodOnly?'wood':'all';
      rotation.input.append(option('grain',t('sheetKeepGrain')),option('mdf',t('sheetTurnMdf')));
      stock.input.append(option('',t('sheetAllStock')));
      const width=field('sheetWidth','2800','number'),height=field('sheetHeight','2100','number');
      if(preferences.portrait){
        preset.input.value='2100x2800';width.input.value='2100';height.input.value='2800';
      }
      const kerf=field('sheetKerf','3','number'),margin=field('sheetMargin','10','number');
      for(const f of [width,height,kerf,margin]){f.input.min='0';f.input.step='any';f.input.required=true;}
      let planRequest=0,planner=null,footprints=[];
      const cutParts=parts.filter(forCutting);
      const allowedParts=()=>cutParts.filter(part=>scopeFilter.input.value!=='wood'||planner.isWoodStock(part));
      function retainStock(key){
        // Keep the actual key in the form even when the planner has not loaded,
        // or when an edited finish or gauge is no longer in the cutting list.
        const missing=option(key,t('sheetStockFilter')+' …');
        missing.disabled=true;stock.input.prepend(missing);stock.input.selectedIndex=0;
      }
      function refreshStock(){
        if(!planner)return;
        const previous=stock.input.value,choices=new Map();
        for(const part of allowedParts()){
          const text=(part.material||t('unassigned'))+(part.thickness?' · '+pretty(part.thickness)+' mm':'');
          const materialKey='material_'+part.finish,finishLabel=t(materialKey);
          choices.set(planner.sheetStockKey(part),part.finish&&finishLabel!==materialKey&&!text.includes(finishLabel)?text+' · '+finishLabel:text);
        }
        stock.input.replaceChildren(option('',t('sheetAllStock')),...Array.from(choices,([key,label])=>option(key,label)));
        if(choices.has(previous))stock.input.value=previous;
        else if(previous)retainStock(previous);
        updateSetLimit();
      }
      function updateSetLimit(){
        if(!planner)return;
        const filtered=allowedParts().filter(part=>!stock.input.value||planner.sheetStockKey(part)===stock.input.value);
        const count=filtered.reduce((n,p)=>n+p.quantity,0);
        sets.input.max=String(count?Math.floor(planner.maxBatchPieces/count):0);
        footprints=filtered.map(part=>planner.sheetFootprint(part,rotation.input.value==='mdf',core));
        syncSize();
      }
      const cards=el('div','cad-cnc-sizes'),swap=btn('photoRotate',()=>{
        [width.input.value,height.input.value]=[height.input.value,width.input.value];
        syncSize();invalidatePlan();calculate.click();
      },{small:true});
      cards.setAttribute('role','group');cards.setAttribute('aria-label',sizeLabel[lang]||sizeLabel.en);
      swap.dataset.cadAction='swapSheetAxes';swap.title=swapLabel[lang]||swapLabel.en;swap.setAttribute('aria-label',swap.title);
      for(const [w,h] of sizes){
        const card=el('button','cad-button'),art=svg('svg',{viewBox:'0 0 40 40','aria-hidden':'true',focusable:'false'});
        const short=32*h/w;
        art.append(svg('rect',{x:4,y:20-short/2,width:32,height:short,rx:1.5,fill:'currentColor','fill-opacity':.1,stroke:'currentColor','stroke-width':1.6}),
          svg('path',{d:'M9 16h22M9 20h14M9 24h18',fill:'none',stroke:'currentColor','stroke-width':1.2}));
        card.type='button';card.append(art,el('bdi'),el('small'));
        card.addEventListener('click',()=>{
          preset.input.value=card.dataset.sheetSize;
          preset.input.dispatchEvent(new Event('change'));
        });
        cards.append(card);
      }
      const sizeWarning={ar:'لا يتّسع',en:'Too small',tr:'Sığmaz',fr:'Trop petit',ru:'Мал'};
      function syncSize(){
        const x=width.input.valueAsNumber,y=height.input.valueAsNumber;
        const portrait=Number.isFinite(x+y)&&x!==y?x<y:cards.classList.contains('is-portrait');
        cards.classList.toggle('is-portrait',portrait);
        swap.disabled=!(x>0&&y>0&&x!==y);
        const key=x+'x'+y;
        preset.input.value='custom';
        sizes.forEach(([w,h],i)=>{
          const [a,b]=portrait?[h,w]:[w,h],card=cards.children[i];
          card.dataset.sheetSize=a+'x'+b;
          const edge=margin.input.valueAsNumber,usableW=a-2*edge,usableH=b-2*edge;
          const tooSmall=edge>=0&&footprints.some(({width:w,height:h,canTurn})=>
            (w>usableW||h>usableH)&&(!canTurn||h>usableW||w>usableH));
          const warning=tooSmall?(sizeWarning[lang]||sizeWarning.en):'';
          card.children[1].textContent=a+' × '+b;
          card.lastChild.textContent=warning;
          card.setAttribute('aria-label',a+' × '+b+' mm '+warning);
          card.setAttribute('aria-pressed',String(key===card.dataset.sheetSize));
          if(key===card.dataset.sheetSize)preset.input.value=key;
        });
      }
      function invalidatePlan(){planRequest++;results.replaceChildren();notice.textContent='';}
      preset.input.addEventListener('change',()=>{
        invalidatePlan();
        if(preset.input.value==='custom'){
          for(const card of cards.children)card.setAttribute('aria-pressed','false');
          width.input.focus();width.input.select();return;
        }
        [width.input.value,height.input.value]=preset.input.value.split('x');
        syncSize();calculate.click();
      });
      for(const item of [width,height,margin])item.input.addEventListener('input',syncSize);
      scopeFilter.input.onchange=()=>{refreshStock();invalidatePlan();};
      stock.input.onchange=rotation.input.onchange=()=>{updateSetLimit();invalidatePlan();};
      sets.input.oninput=invalidatePlan;
      const notice=el('p','cad-status'),results=el('div','cad-sheet-results');
      notice.setAttribute('role','status');
      for(const f of [width,height,kerf,margin])f.input.addEventListener('input',invalidatePlan);
      const calculate=btn('sheetLayout',async()=>{
        if(owner!==epoch||version!==revision||!guard()){dialog.close();return;}
        const request=++planRequest;
        const [w,h,gap,edge]=[width,height,kerf,margin].map(f=>f.input.valueAsNumber);
        if(![w,h,gap,edge].every(Number.isFinite)||w<=2*edge||h<=2*edge||gap<0||edge<0){notice.textContent=t('sheetError');return;}
        try{
          const module=await import(new URL('cad-sheet-layout.mjs?v=593',scriptBase).href);
          if(owner!==epoch||version!==revision||!guard()||!dialog.open)return;
          if(!planner){planner=module;refreshStock();}
          if(request!==planRequest)return;
          if(!stock.input.selectedOptions.length||stock.input.selectedOptions[0].disabled){notice.textContent=t('sheetStockFilter');stock.input.focus();return;}
          const batch=sets.input.valueAsNumber;
          if(!Number.isSafeInteger(batch)||batch<1||(Number(sets.input.max)>0&&batch>Number(sets.input.max)))throw Error('badQuantity');
          const sheets=module.planSheets(cutParts,{width:w,height:h,kerf:gap,margin:edge,sets:batch,stockKey:stock.input.value,woodOnly:scopeFilter.input.value==='wood',rotateMdf:rotation.input.value==='mdf'},core);
          const count=sheets.reduce((n,sheet)=>n+sheet.placements.length,0);
          notice.textContent=sheets.length?[t('completeSets')+' '+pretty(batch),t('sheetPieceCount')+' '+pretty(count),t('sheetCount')+' '+pretty(sheets.length)].join(' · '):t('noFabricationParts');
          if(sheets.length&&cutParts.length!==parts.length)notice.textContent+=' '+t('sheetSkippedDisplay');
          const jump=el('label','cad-field cad-cnc-jump'),sheetNumber=el('select');
          jump.append(el('span','',t('sheetCount')),sheetNumber);
          if(sheets.length>1){
            sheets.forEach(({material,thickness,placements},i)=>{
              sheetNumber.append(option(String(i),[i+1+' / '+sheets.length,material||t('unassigned'),thickness?pretty(thickness)+' mm':'',t('sheetPieceCount')+' '+pretty(placements.length)].filter(Boolean).join(' · ')));
            });
            sheetNumber.addEventListener('change',()=>{
              const index=sheetNumber.selectedIndex;
              if(index<0||request!==planRequest)return;
              present(Math.floor(index/6)*6,index);
            });
          }
          function present(start=0,selected=-1){
          results.replaceChildren();
          if(sheets.length>1){sheetNumber.selectedIndex=selected<0?start:selected;results.append(jump);}
          if(sheets.length>6){
            const pageBar=el('div','cad-sheet-controls'),prev=btn('sheetBack',()=>present(start-6)),next=btn('sheetMore',()=>present(start+6));
            prev.disabled=start===0;next.disabled=start+6>=sheets.length;
            pageBar.append(prev,el('output','',pretty(start+1)+'–'+pretty(Math.min(start+6,sheets.length))+' / '+pretty(sheets.length)),next);results.append(pageBar);
          }
          sheets.slice(start,start+6).forEach((sheet,offset)=>{
            const index=start+offset;
            const used=sheet.placements.reduce((sum,item)=>sum+core.area(item.part),0);
            const waste=Math.max(0,100*(1-used/(w*h)));
            const section=el('section','cad-sheet-preview'),label=el('h4','',t('sheetLayout')+' '+(index+1)+' · '+(sheet.material||t('unassigned'))+(sheet.thickness?' · '+pretty(sheet.thickness)+' mm':'')+' · '+(wardrobe?(unusedLabel[lang]||unusedLabel.en):t('sheetWaste'))+' '+new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(waste)+'%');
            const view=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':label.textContent});
            section.dataset.sheetIndex=String(index);
            section.style.setProperty('--cad-sheet-aspect',String(w/h));
            view.style.cssText='width:100%;height:auto;background:#f6f8f8;border:1px solid currentColor;display:block';
            const geometry=svg('g',{transform:'translate(0 '+h+') scale(1 -1)'});view.append(geometry);
            const list=el('ol','cad-sheet-parts'),shapes=[],rows=[];
            const selectedInfo=el('p','cad-muted');selectedInfo.setAttribute('aria-live','polite');
            function selectPiece(index){
              shapes.forEach((shape,i)=>shape.classList.toggle('is-selected',i===index));
              rows.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
              const item=sheet.placements[index];
              const title=wardrobe?`${item.part.name} · ${item.part.id} · ${pretty(item.width)} × ${pretty(item.height)} mm`:rows[index].textContent;
              selectedInfo.textContent=title+
                ' · X '+pretty(item.x)+' mm · Y '+pretty(item.y)+' mm';
            }
            for(const [partIndex,item] of sheet.placements.entries()){
              const part=item.part;let shape;
              const cap=core.endCap(part);
              if(cap)shape=curvedEndShape(part,cap,item.x,item.y,1);
              else if(part.type==='circle')shape=svg('circle',{cx:item.x+item.width/2,cy:item.y+item.height/2,r:item.width/2});
              else if(part.type==='outline')shape=svg('polygon',{points:part.points.map(([x,y])=>(item.x+x)+','+(item.y+y)).join(' ')});
              else shape=svg('rect',{x:item.x,y:item.y,width:item.width,height:item.height,rx:part.type==='rounded'?part.radius:0});
              shape.setAttribute('fill','#cbe0dc');shape.setAttribute('stroke','#36565b');shape.setAttribute('stroke-width',String(Math.max(w,h)/500));
              const title=svg('title');title.textContent=part.name+' · '+item.width+' × '+item.height+' mm';shape.append(title);
              shape.classList.add('cad-sheet-piece');shape.addEventListener('click',()=>selectPiece(partIndex));shapes.push(shape);geometry.append(shape);
              const font=Math.min(w/45,item.width/3,item.height*.55);
              if(font>=w/120){
                const mark=svg('text',{x:item.x+item.width/2,y:h-item.y-item.height/2,
                  'text-anchor':'middle','dominant-baseline':'middle','font-size':font,'pointer-events':'none','aria-hidden':'true'});
                mark.textContent=String(partIndex+1);view.append(mark);
              }
              const batchLabel=batch>1?' · '+t('sheetBatchNumber')+' '+pretty(item.set):'';
              const row=el('li'),button=el('button','cad-button',part.name+batchLabel+' · '+pretty(item.width)+' × '+pretty(item.height)+' mm'+(item.rotated?' · 90°':''));
              button.type='button';button.setAttribute('aria-pressed','false');button.addEventListener('click',()=>selectPiece(partIndex));
              if(wardrobe){
                list.classList.add('cad-wardrobe-cut-placements');
                const glyph=svg('svg',{viewBox:[item.x,item.y,item.width,item.height].join(' '),'aria-hidden':'true',focusable:'false'});
                const outline=shape.cloneNode(false);
                outline.removeAttribute('class');outline.removeAttribute('stroke-width');
                outline.setAttribute('vector-effect','non-scaling-stroke');
                outline.setAttribute('transform','translate(0 '+(2*item.y+item.height)+') scale(1 -1)');
                glyph.append(outline);
                const name=el('strong','',part.name+batchLabel),code=el('bdi','cad-wardrobe-cut-code',part.id);
                const identity=el('span','');identity.append(name,code);
                const dimensions=el('bdi','',pretty(item.width)+' x '+pretty(item.height)+' mm'+(item.rotated?' / 90°':''));
                const position=el('bdi','cad-sheet-piece-index',String(partIndex+1));
                button.replaceChildren(position,glyph,identity,dimensions);
              }
              rows.push(button);row.append(button);list.append(row);
            }
            const exportButton=btn('exportDxf',()=>{
              if(request!==planRequest||version!==revision||!guard())return;
              try{
                const payload=module.sheetDxf(sheet,w,h,core),blob=new Blob([payload],{type:'application/dxf'});
                const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='sheet-'+(index+1)+'.dxf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
              }catch{notice.textContent=t('sheetError');}
            });
            const exportCsv=btn('sheetExportCsv',()=>{
              if(request!==planRequest||version!==revision||!guard())return;
              const safe=value=>{
                const text=String(value);
                const protectedText=typeof value==='string'&&/^[\s]*[=+@-]/.test(text)?"'"+text:text;
                return '"'+protectedText.replace(/"/g,'""')+'"';
              };
              const rows=[['Sheet','Piece','Set','Copy','Rotation (deg)','Name','Material','Thickness (mm)','Width (mm)','Height (mm)','X (mm)','Y (mm)',...(wardrobe?['Part ID']:[])],
                ...sheet.placements.map(({part,width,height,x,y,set,copy,rotated},i)=>[index+1,i+1,set,copy,rotated?90:0,part.name,part.material,part.thickness??'',width,height,x,y,...(wardrobe?[part.id]:[])])];
              const csv='\uFEFF'+rows.map(row=>row.map(safe).join(',')).join('\r\n')+'\r\n';
              const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),link=el('a');
              link.href=url;link.download='sheet-'+(index+1)+'.csv';dialog.append(link);
              try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
            });
            const exports=el('div','cad-sheet-controls');
            const bores=module.sheetDrills(sheet,w);
            if(bores.length||sheet.placements.some(p=>p.part.edgeDrilling?.length||p.part.rearRebate||p.part.rearGroove)){
              for(const op of bores){
                const point=svg('circle',{cx:op.face==='bottom'?w-op.setupX:op.setupX,cy:op.setupY,r:op.diameter/2,
                  fill:op.face==='top'?'#136bb1':'#b34225','pointer-events':'none',stroke:'currentColor','stroke-width':1});
                geometry.append(point);
              }
              const pack=btn('blumSheetPack',async()=>{
                if(pack.disabled||request!==planRequest||revision!==version||!guard())return;
                pack.disabled=true;
                try{
                  const {drillSheetPack}=await import(new URL('modules/cad/bedroom-drill-pack.mjs?v=593',scriptBase));
                  if(!dialog.open||!pack.isConnected||request!==planRequest||revision!==version||!guard())return;
                  const bytes=drillSheetPack(sheet,w,h,core,index+1);
                  const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'})),a=el('a');
                  a.href=url;a.download='sheet-'+(index+1)+(sheet.placements.some(p=>p.part.drilling?.some(o=>o.role.startsWith('minifix')||o.role==='shelf-pin'))?'-Fittings.zip':'-Blum.zip');dialog.append(a);
                  try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
                }catch{notice.textContent=t('sheetError');}
                finally{pack.disabled=false;}
              },{primary:true});
              exports.append(pack,exportCsv);
            }else exports.append(exportButton,exportCsv);
            section.append(label,view,selectedInfo);
            if(wardrobe){
              const offcuts=sheet.free.filter(rect=>Math.min(rect.w,rect.h)>=100).sort((a,b)=>b.w*b.h-a.w*a.h);
              if(offcuts.length){
                const details=el('details','cad-wardrobe-sheet-offcuts'),items=el('ul','');
                details.dataset.wardrobeSheetOffcuts='';
                details.append(el('summary','',`${offcutLabel[lang]||offcutLabel.en} (≥ 100 × 100 mm) · ${pretty(offcuts.length)} · ${pretty(offcuts.reduce((area,r)=>area+r.w*r.h,0)/1e6)} m²`),items);
                for(const r of offcuts)items.append(el('li','',`${pretty(r.w)} × ${pretty(r.h)} mm · X ${pretty(r.x)} · Y ${pretty(r.y)}`));
                section.append(details);
              }
            }
            section.append(list,exports);results.append(section);
          });
          if(sheets.length>1&&selected>=0){
            const chosen=results.querySelector('[data-sheet-index="'+selected+'"]');
            if(chosen){chosen.tabIndex=-1;chosen.focus({preventScroll:true});chosen.scrollIntoView({block:'start'});}
          }
          }
          present();
        }catch(error){if(request===planRequest){
          results.replaceChildren();
          if(wardrobe&&error.unfitPart){
            const {id,name,width,height}=error.unfitPart;
            notice.textContent=`${unfitLabel[lang]||unfitLabel.en} · ${name} (${id}) · ${pretty(width)} × ${pretty(height)} mm`;
          }else notice.textContent=['badQuantity','tooLarge'].includes(error.message)?t('sheetCountLimit')+' · '+pretty(Number(sets.input.max)||0):t('sheetError');
        }}
      },{primary:true});
      const cancel=btn('cancel',()=>dialog.close());
      const settings=el('div','cad-sheet-settings'),actions=el('div','cad-sheet-controls');
      const bar=el('header','cad-cnc-title'),sizeBar=el('div','cad-cnc-size-bar');
      const expand=btn('fullscreen',()=>{
        const full=dialog.classList.toggle('is-expanded');
        expand.title=t(full?'restorePreview':'fullscreen');expand.setAttribute('aria-label',expand.title);expand.setAttribute('aria-pressed',String(full));
      },{small:true});
      expand.dataset.cadAction='sheetFullscreen';expand.setAttribute('aria-pressed','false');
      bar.append(heading,expand);sizeBar.append(preset.label,swap);
      stock.label.classList.add('cad-cnc-stock');
      settings.append(sizeBar,cards,width.label,height.label,margin.label,kerf.label,scopeFilter.label,sets.label,stock.label,rotation.label);
      calculate.textContent=t('sheetCalculate');calculate.title=t('sheetCalculate');calculate.setAttribute('aria-label',calculate.title);
      actions.append(calculate,cancel);
      dialog.classList.add('cad-sheet-dialog','cad-cnc-dialog');
      heading.id=prefix+'-sheet-heading';dialog.setAttribute('aria-labelledby',heading.id);
      dialog.append(bar,settings,notice,actions,el('p','cad-muted',t('sheetDxfHint')),results);
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});surface.append(dialog);dialog.showModal();
      const restored=rememberForm(dialog,preferences.draftKey||'sheetLayout',actions,{previousView:()=>{
        if(!dialog.classList.contains('is-expanded'))return false;
        expand.click();return true;
      }});
      const savedStock=restored?.get('sheetStockFilter:0');
      if(savedStock)retainStock(savedStock);
      syncSize();
      calculate.click();
    }
    let openCatalogEntry,openHomeCategory,backFromCategory,leaveHomeCategory,finishCategory,cancelCategoryFlight,disposeBedroom,disposeSofa;
    function designComposer(dialog,group,select,close,example){
      const panel=el('section','cad-design-composer');
      const request=field('designRequest','','text'),results=el('div','cad-sheet-controls'),status=el('output','cad-status');
      request.input.maxLength=220;request.input.placeholder=example||t('designExample');status.setAttribute('aria-live','polite');
      const voiceStatus=el('output','cad-status');voiceStatus.setAttribute('aria-live','polite');
      const read=el('button','cad-button',t('listenDesign'));read.type='button';read.dataset.cadAction='listenDesign';read.hidden=true;
      const owner=epoch;
      read.addEventListener('click',event=>{
        if(!event.isTrusted||owner!==epoch||!panel.isConnected||!dialog.open||!guard())return;
        const text=[status.textContent,...Array.from(results.children).slice(0,3).map(item=>item.textContent)].filter(Boolean).join('. ');
        const played=root.WFProgramSpeech?.speak({text,event,locale:dictationLocales[lang]||lang,kind:'program'});
        voiceStatus.textContent=played?'':t('designVoiceUnavailable');
      });
      const preview=btn('designPreview',async()=>{
        const typed=request.input.value;
        results.replaceChildren();read.hidden=true;voiceStatus.textContent='';
        try{
          const {resolveDesignCommand}=await import(new URL('cad-design-command.mjs?v=593',scriptBase));
          if(!panel.isConnected||!dialog.open||request.input.value!==typed||!guard())return;
          const choices=resolveDesignCommand(typed,group);
          status.textContent=choices.length?t('designReview'):t('designUnmatched');
          read.hidden=false;
          for(const choice of choices){
            const button=el('button','cad-button');button.type='button';
            if(choice.kind==='template'){
              const labels={width:'sofaWidth',depth:'sofaDepth',height:'caseHeight',mirrorHeight:'consoleMirrorHeight'};
              button.textContent=[t(choice.key),...Object.entries(choice.dimensions).map(([axis,n])=>t(labels[axis])+' '+n)].join(' · ');
            }else button.textContent=choice.kind==='sofaSet'?t('sofaSet')+' '+choice.preset.split('').join(' + '):
              (choice.entry.name[lang]||choice.entry.name.en)+' · '+[choice.entry.width,choice.entry.height,choice.entry.thickness].join(' × ')+' mm';
            button.addEventListener('click',()=>{
              if(owner===epoch&&guard()&&beforeAction()&&panel.isConnected&&dialog.open)select(choice);
            });
            results.append(button);
          }
        }catch{status.textContent=t('catalogLoadError');}
      },{primary:true});
      request.input.addEventListener('input',()=>{results.replaceChildren();status.textContent='';read.hidden=true;voiceStatus.textContent='';});
      request.input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();preview.click();}});
      const Recognition=root.SpeechRecognition||root.webkitSpeechRecognition;
      const dictate=btn('dictateDesign',()=>{
        if(recognition){recognition.stop();return;}
        const r=new Recognition(),scopeEpoch=epoch;recognition=r;r.lang=dictationLocales[lang]||lang;
        const valid=()=>panel.isConnected&&dialog.open&&scopeEpoch===epoch&&guard()&&recognition===r;
        r.onresult=e=>{if(valid()){request.input.value=String(e.results[0][0].transcript).slice(0,220);request.input.dispatchEvent(new Event('input'));}};
        r.onerror=()=>{if(valid()){voiceStatus.textContent=t('designMicUnavailable');request.input.focus();}};
        r.onend=()=>{if(recognition===r){recognition=null;dictate.setAttribute('aria-pressed','false');}};
        try{r.start();voiceStatus.textContent='';dictate.setAttribute('aria-pressed','true');}catch{voiceStatus.textContent=t('designMicUnavailable');r.onend();}
      });
      let recognition=null;dictate.disabled=!Recognition;dictate.setAttribute('aria-pressed','false');
      const micNote=el('small','cad-muted',t('designMicUnavailable'));micNote.hidden=!!Recognition;
      const stop=()=>{const r=recognition;recognition=null;r?.abort();};
      const actions=el('div','cad-design-actions');
      actions.append(preview,dictate,read,btn('cancel',close));
      panel.append(request.label,actions,micNote,status,results,voiceStatus);
      panel.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&!event.isComposing){
          event.preventDefault();event.stopPropagation();close();
        }
      });
      return {panel,focus:()=>request.input.focus(),stop};
    }
    function selectDesignChoice(choice){
      if(choice.kind==='template'){
        if(choice.key==='entryConsole'||choice.key==='wallMirror')configureConsoleOrMirror(choice.key,choice.dimensions);
        else configureTable(choice.key,choice.dimensions);
        return;
      }
      if(choice.kind==='part'){openCatalogEntry(choice.entry);return;}
      openSeatingWorkbench('sofaSet');
      const preset=surface.querySelector('dialog[open] [data-cad-field="setPreset"]');
      if(preset){preset.value=choice.preset;preset.dispatchEvent(new Event('input',{bubbles:true}));}
    }
    function openDesignCommand(){
      if(!beforeAction())return;
      const dialog=el('dialog','cad-sheet-dialog cad-design-dialog'),heading=el('h3','',t('designCommand'));
      dialog.setAttribute('aria-label',t('designCommand'));
      const close=()=>dialog.close();
      const composer=designComposer(dialog,'',choice=>{close();selectDesignChoice(choice);},close);
      dialog.append(heading,composer.panel);
      dialog.addEventListener('close',()=>{composer.stop();dialog.remove();},{once:true});
      surface.append(dialog);dialog.showModal();composer.focus();
    }
    function categoryCommand(dialog,group,choose,example){
      const host=el('div','cad-category-command'),toggle=btn('designCommand',()=>{
        if(composer){collapse();return;}
        composer=designComposer(dialog,group,choice=>{collapse();choose(choice);},collapse,example);
        host.append(composer.panel);toggle.setAttribute('aria-expanded','true');composer.focus();
      });
      let composer;
      function collapse(){
        if(!composer)return;
        composer.stop();composer.panel.remove();composer=null;toggle.setAttribute('aria-expanded','false');
        if(dialog.open)toggle.focus({preventScroll:true});
      }
      toggle.setAttribute('aria-expanded','false');host.dataset.designGroup=group;host.append(toggle);
      dialog.addEventListener('close',collapse);
      return {host,collapse,dispose(){collapse();dialog.removeEventListener('close',collapse);}};
    }
    function templateMemory(update){
      if(!scope||scope!==currentScope())return [];
      try{
        const identity=adapter.getPreferenceScope?adapter.getPreferenceScope():scope;
        if(!identity)return [];
        const key='mark.cad.template-usage.v1.'+identity;
        if(update===null){localStorage.removeItem(key);return [];}
        const stored=JSON.parse(localStorage.getItem(key)||'[]');
        let records=Array.isArray(stored)?stored.filter(r=>typeof r?.id==='string'&&Number.isSafeInteger(r.count)&&r.count>0&&Number.isFinite(r.last)).slice(0,32):[];
        if(update){
          const previous=records.find(r=>r.id===update);
          records=records.filter(r=>r.id!==update);
          records.unshift({id:update,count:Math.min((previous?.count||0)+1,1000000),last:Date.now()});
          localStorage.setItem(key,JSON.stringify(records.slice(0,32)));
        }
        return records.sort((a,b)=>b.count-a.count||b.last-a.last);
      }catch{return [];}
    }
    function furnitureThumbnail(key,liveDimensions=false){
      const labels={ar:['معاينة القالب','معاينة الأبعاد الحالية'],en:['Template preview','Preview of current dimensions'],tr:['Şablon önizlemesi','Güncel ölçülerin önizlemesi'],fr:['Aperçu du modèle','Aperçu des dimensions actuelles'],ru:['Образец шаблона','Предпросмотр текущих размеров']};
      const text=(labels[lang]||labels.en)[liveDimensions?1:0];
      const figure=el('figure','cad-furniture-thumbnail'),canvas=el('canvas');
      figure.dataset.furniturePreview=key;canvas.setAttribute('aria-hidden','true');
      figure.append(canvas,el('figcaption','cad-muted',text));
      let revision=0;
      function draw(parts){
        const version=++revision;figure.hidden=true;
        if(!parts?.length)return;
        import(new URL('cad-seating-preview.mjs?v=596',scriptBase)).then(({drawFurnitureThumbnail})=>{
          if(version!==revision||!figure.isConnected)return;
          drawFurnitureThumbnail(canvas,core,parts);figure.hidden=false;
        }).catch(()=>{});
      }
      figure.hidden=true;
      return {figure,draw};
    }
    function referenceFurniture(key){
      if(key==='nestingSet')return core.template(key,t,{tables:[[580,430,550],[495,390,500],[410,350,450]].map(([width,depth,height],i)=>({name:String(i+1),width,depth,height}))});
      if(key==='sofaAssembly'||key==='bergere'){
        const chair=key==='bergere';
        return core.template(key,t,{width:chair?880:2200,depth:chair?800:880,seats:chair?1:3,arm:chair?100:150,
          seatDepth:chair?660:740,stock:30,rail:150,opening:470,block:100});
      }
      return core.template(key,t,{});
    }
    function templatePicker(templates){
      const modal=el('dialog','cad-catalog-picker'),page=el('section','cad-category-page'),title=el('h2','',t('templates'));
      page.hidden=true;page.id=prefix+'-category-page';title.tabIndex=-1;
      const background=[];let lastFamily=null;
      const hero=el('div','cad-category-hero'),heroImage=el('img');
      heroImage.alt='';heroImage.decoding='async';hero.append(heroImage);
      function photoRect(image,naturalWidth,naturalHeight){
        const rect=image.getBoundingClientRect(),style=getComputedStyle(image);
        const left=parseFloat(style.paddingLeft)||0,right=parseFloat(style.paddingRight)||0;
        const top=parseFloat(style.paddingTop)||0,bottom=parseFloat(style.paddingBottom)||0;
        const w=rect.width-left-right,h=rect.height-top-bottom;
        const scale=Math.min(w/naturalWidth,h/naturalHeight);
        if(!Number.isFinite(scale)||scale<=0)return null;
        const width=naturalWidth*scale,height=naturalHeight*scale;
        return {x:rect.left+left+(w-width)/2,y:rect.top+top+(h-height)/2,width,height};
      }
      function canMovePhoto(image){
        return image?.animate&&image.naturalWidth&&document.documentElement.dataset.wfMotion!=='reduced'&&
          !root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      }
      function flyPhoto(source,target,from,host){
        if(!from||!target)return;
        const to=photoRect(target,source.naturalWidth,source.naturalHeight);
        if(!to||Math.max(Math.abs(from.x-to.x),Math.abs(from.y-to.y),Math.abs(from.width-to.width))<3)return;
        const clone=source.cloneNode(false);
        clone.className='cad-category-flight';clone.inert=true;clone.setAttribute('aria-hidden','true');
        Object.assign(clone.style,{position:'fixed',pointerEvents:'none',margin:'0',padding:'0',
          top:to.y+'px',left:to.x+'px',width:to.width+'px',height:to.height+'px',maxWidth:'none',maxHeight:'none',
          objectFit:'contain',transformOrigin:'top left',zIndex:'10'});
        host.append(clone);
        const animation=clone.animate([
          {transform:'translate('+ (from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+from.width/to.width+')'},
          {transform:'none'}
        ],{duration:180,easing:'cubic-bezier(.18,.72,.28,1)'});
        if(host===page)page.dataset.cadEntering='';
        target.style.visibility='hidden';
        const flightEvents=new AbortController();
        const preferenceObserver=new MutationObserver(()=>{
          if(document.documentElement.dataset.wfMotion==='reduced')cancel();
        });
        const clear=()=>{
          flightEvents.abort();preferenceObserver.disconnect();
          clone.remove();target.style.removeProperty('visibility');delete page.dataset.cadEntering;
          if(cancelCategoryFlight===cancel)cancelCategoryFlight=null;
        };
        const cancel=()=>{animation.onfinish=animation.oncancel=null;animation.cancel();clear();};
        const options={signal:flightEvents.signal};
        root.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',cancel,options);
        root.addEventListener('resize',cancel,options);
        preferenceObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-motion']});
        cancelCategoryFlight=cancel;animation.onfinish=animation.oncancel=clear;
      }
      function resetItem(){
        selectedItem=null;partLoad++;partEditor=null;partToolsHost.replaceChildren();partToolsHost.hidden=true;
        configure.hidden=true;selectors.hidden=body.hidden=false;
      }
      function leaveCategory(inserted=false){
        if(!category)return false;
        if(smartSofa()){disposeSofa?.(inserted);notice.textContent='';}
        const card=originCard,target=card?.querySelector('.cad-category-art img');
        const moving=page.querySelector('.cad-category-flight');
        let from=null;
        if(!inserted&&category.id!=='sofa'&&category.id!=='bedroom'&&canMovePhoto(heroImage)){
          if(moving){
            const {left,top,width,height}=moving.getBoundingClientRect();
            if(width>0&&height>0)from={x:left,y:top,width,height};
          }else from=photoRect(heroImage,heroImage.naturalWidth,heroImage.naturalHeight);
        }
        cancelCategoryFlight?.();
        const leavingWardrobe=category.id==='bedroom',guardedCategory=leavingWardrobe||smartSofa();
        surface.removeAttribute('data-sofa-direct');
        if(leavingWardrobe)bedroomDraft=inserted?null:(bedroomStudio?.captureDraft()??bedroomDraft);
        category=null;originCard=null;lastFamily=null;
        page.hidden=true;delete page.dataset.cadCategory;delete surface.dataset.cadCategoryPage;
        for(const node of background){node.hidden=false;node.inert=false;}background.length=0;
        resetItem();moveContent(modal);
        if(guardedCategory)adapter.onWardrobeExit?.();
        if(inserted){fitCamera();paint();if(!surface.querySelector('dialog[open]'))board.focus({preventScroll:true});}
        else {
          card?.focus({preventScroll:true});
          if(from&&target){
            const clip=card.closest('.cad-empty').getBoundingClientRect(),rect=target.getBoundingClientRect();
            if(rect.top<clip.bottom&&rect.bottom>clip.top)flyPhoto(heroImage,target,from,surface);
          }
        }
        return true;
      }
      function categoryBack(){
        if(!category)return false;
        if(sofaStudio)return sofaStudio.back();
        if(category.id==='bedroom'){
          cancelBedroomEntry?.();
          if(bedroomStudio?.back()||bedroomCatalog?.back())return true;
        }
        if(selectedItem){backToList();return true;}
        return leaveCategory();
      }
      backFromCategory=categoryBack;leaveHomeCategory=leaveCategory;finishCategory=()=>leaveCategory(true);
      const header=el('header'),search=field('catalogSearch','','search',t('catalogSearch'));
      const filter=field('catalogGroup',undefined,'select',t('catalogGroup')),selectors=el('div','cad-catalog-selectors');
      const body=el('div','cad-catalog-results'),families=el('div','cad-family-buttons'),items=el('div','cad-catalog-parts');
      const seatingActions=el('div','cad-seating-entry-actions');
      seatingActions.hidden=true;
      const count=el('output'),notice=el('p','cad-status'),configure=el('section','cad-catalog-size');
      const sampleLabels={ar:'جرّب نموذجًا في غرفتك',en:'Try a model in your room',tr:'Odanızda bir model deneyin',fr:'Essayer un modèle dans votre pièce',ru:'Примерить модель в комнате'};
      const tvActions=el('div','cad-seating-entry-actions');
      const tvUrl=new URL('assets/cad-home/tv-200.markcad.json?v=531',scriptBase);
      const openTv=btn('open',async()=>{
        if(!guard()||category?.id!=='tv-stand'||openTv.disabled)return;
        const owner=epoch,section=category,attachment=originCard;
        const current=()=>alive&&epoch===owner&&category===section&&originCard===attachment&&guard();
        openTv.disabled=true;
        try{
          const response=await fetch(tvUrl,{mode:'same-origin',redirect:'error'});
          if(!response.ok)throw Error('invalidProject');
          const model=core.parseProject(await response.text());
          if(current()&&insertTemplate('templates',{},model.parts,model.name))previewSelectedPart(3);
        }catch{if(current())notice.textContent=t('invalidProject');}
        finally{openTv.disabled=false;}
      },{primary:true});
      openTv.dataset.cadAction='openTv200';openTv.textContent='TV 200 · '+t('open');
      const downloadTv=btn('save',async()=>{
        if(!guard()||category?.id!=='tv-stand'||downloadTv.disabled)return;
        const owner=epoch;
        downloadTv.disabled=true;
        try{
          const response=await fetch(tvUrl,{mode:'same-origin',redirect:'error'});
          if(!response.ok)throw Error('invalidProject');
          const source=await response.text();
          core.parseProject(source);
          if(!alive||owner!==epoch||!guard()||category?.id!=='tv-stand')return;
          const url=URL.createObjectURL(new Blob([source],{type:'application/json'}));
          const link=el('a');link.href=url;link.download='TV-200.markcad.json';
          document.body.append(link);
          try{link.click();}finally{link.remove();root.setTimeout(()=>URL.revokeObjectURL(url),1500);}
        }catch{if(guard()&&category?.id==='tv-stand')notice.textContent=t('invalidProject');}
        finally{downloadTv.disabled=false;}
      });
      downloadTv.textContent='TV 200 · '+t('save');downloadTv.dataset.cadAction='downloadTv200';
      tvActions.append(openTv,downloadTv);
      const roomSample=roomArControl(()=>referenceFurniture(category.id==='tv-stand'?'mediaConsole':category.families[0]),notice,sampleLabels[lang]||sampleLabels.en);
      roomSample.dataset.cadAction='categoryRoomAR';
      notice.setAttribute('role','status');
      const familyNames=['shelf','desk','cabinet','storageStudio','sofaAssembly','coffeeTable','sideTable','nestingSet','entryConsole','wallMirror'];
      let itemTrigger=null,listScroll=0;
      let library=null,loading=null,selectedItem=null,limit=30,scopedCommand,category=null,originCard=null;
      const commandHost=el('div','cad-catalog-command');
      const close=btn('closeToolPanel',()=>modal.close());
      const pageBack=btn('stepBack',categoryBack);pageBack.dataset.cadAction='categoryBack';
      const backGlyph=icon('browseBack');backGlyph.classList.add('cad-directional-icon');pageBack.prepend(backGlyph);
      const bedroomHost=el('div','cad-bedroom-host');
      const sofaHost=el('div','cad-sofa-studio');
      let sofaStudio=null,sofaDraft=null,sofaLoad=0;
      const smartSofa=()=>category?.id==='sofa'&&!category.templateOnly;
      const dimmed=[];
      disposeSofa=(inserted=false)=>{
        sofaLoad++;sofaHost.removeAttribute('aria-busy');
        if(inserted)sofaDraft=null;
        else if(sofaStudio)sofaDraft=sofaStudio.draft();
        sofaStudio?.destroy();sofaStudio=null;
        sofaHost.replaceChildren();sofaHost.remove();page.classList.remove('cad-sofa-active');
        for(const n of dimmed)n.inert=false;
        dimmed.length=0;
      };
      async function openSofaStudio(){
        if(!guard()||!smartSofa()||sofaStudio||sofaHost.hasAttribute('aria-busy'))return;
        const owner=epoch,token=++sofaLoad;
        const current=()=>token===sofaLoad&&alive&&owner===epoch&&smartSofa()&&guard();
        sofaHost.setAttribute('aria-busy','true');
        // Start the chooser photographs with the studio import. The shared Back
        // control remains live until the editor can take over navigation.
        const previews=el('span','cad-sofa-arrivals');
        previews.setAttribute('aria-hidden','true');
        for(const model of ['pera','bodrum','sedir']){
          const image=el('img');
          image.alt='';image.decoding='async';image.width=800;image.height=560;
          image.onerror=()=>image.remove();
          image.src=new URL('assets/cad-home/sofas/'+model+'.webp?v=606',scriptBase).href;
          previews.append(image);
        }
        notice.replaceChildren(el('span','cad-sofa-pending',t('catalogLoading')),previews);
        try{
          const cssURL=new URL('modules/cad/sofa-studio.css?v=614',scriptBase).href;
          const sheet=document.querySelector('link[href="'+cssURL+'"]')||el('link');
          const ready=sheet.sheet||new Promise((resolve,reject)=>{
            sheet.addEventListener('load',resolve,{once:true});
            sheet.addEventListener('error',()=>{sheet.remove();reject(Error('css'));},{once:true});
            // A pending screen stylesheet can block tapping Back in WebKit. Activate it at mount.
            if(!sheet.isConnected){sheet.rel='stylesheet';sheet.media='print';sheet.href=cssURL;document.head.append(sheet);}
          });
          const [{mountSofaStudio}]=await Promise.all([import(new URL('modules/cad/sofa-studio.mjs?v=614',scriptBase)),ready]);
          if(!current())return;
          sheet.media='all';notice.textContent='';
          for(const n of page.children)if(!n.inert){dimmed.push(n);n.inert=true;}
          page.classList.add('cad-sofa-active');page.append(sofaHost);
          sofaStudio=mountSofaStudio({host:sofaHost,core,t,icon,lang,guard:current,draft:sofaDraft,
            onExit:()=>{if(current())leaveCategory();},
            apply:(parts,name)=>{
              if(!current())return;
              if(project.parts.length+parts.length>core.limits.parts)throw Error('tooLarge');
              if(insertTemplate('templates',{},parts,name))previewSelectedPart(3);
            },
            cut:parts=>{if(current())sheetLayout(parts,{woodOnly:true,portrait:true,draftKey:'sheet:sofa-smart'});},
            roomControl:(parts,status,ready)=>roomArControl(parts,status,null,null,()=>current()&&ready())
          });
          sofaHost.querySelector('button')?.focus({preventScroll:true});
        }catch(error){if(current()){
          disposeSofa();notice.replaceChildren(document.createTextNode(t('catalogLoadError')),btn('open',openSofaStudio));
        }}finally{if(token===sofaLoad)sofaHost.removeAttribute('aria-busy');}
      }
      let bedroomStudio=null,bedroomCatalog=null,bedroomDraft=null,bedroomLoad=0,cancelBedroomEntry=null;
      let exportSession=new AbortController();
      function stopWardrobeExports(){
        exportSession.abort();
        exportSession=new AbortController();
      }
      disposeBedroom=()=>{
        bedroomLoad++;cancelBedroomEntry=null;
        stopWardrobeExports();
        bedroomStudio?.destroy();bedroomStudio=null;
        bedroomCatalog?.destroy();bedroomCatalog=null;
        delete bedroomHost.dataset.wardrobeScreen;
        bedroomHost.remove();
      };
      async function openBedroom(){
        const ticket=++bedroomLoad;
        const current=()=>ticket===bedroomLoad&&alive&&guard()&&category?.id==='bedroom'&&bedroomHost.isConnected;
        let editorRequest=null,entry3D=null,command=0;
        cancelBedroomEntry=()=>{command++;};
        async function loadEditor(models){
          if(bedroomStudio)return bedroomStudio;
          if(editorRequest)return editorRequest;
          editorRequest=createEditor(models);
          try{return await editorRequest;}
          finally{editorRequest=null;}
        }
        async function runEditor(models,action,trigger){
          const request=++command;
          if(trigger)trigger.setAttribute('aria-busy','true');
          try{
            const editor=await loadEditor(models);
            if(current()&&request===command&&editor){notice.textContent='';action(editor);}
          }catch{
            if(current()&&request===command)notice.textContent=t('catalogLoadError');
          }finally{trigger?.removeAttribute('aria-busy');}
        }
        async function createEditor(models){
          const {mountBedroomStudio}=await import(new URL('modules/cad/bedroom-studio.mjs?v=813',scriptBase));
          if(!current())return null;
          bedroomStudio=mountBedroomStudio({host:bedroomHost,lang,t,core,entry3D,showroom:bedroomCatalog,modelChoices:models,onLeaveEditor:stopWardrobeExports,
            apply:(parts,name)=>{if(current()&&insertTemplate('templates',{},parts,name))previewSelectedPart(3);},
            cut:parts=>{if(current())sheetLayout(parts,{woodOnly:true,portrait:true,draftKey:'sheet:bedroom'});},
            pack:async(parts,spec,name,trigger,format='zip')=>{
              if(!current()||trigger.dataset.packing)return;
              const capturedSpec=structuredClone(spec),signal=exportSession.signal;
              trigger.dataset.packing='1';trigger.setAttribute('aria-busy','true');
              try{
                const sawList=format==='saw';
                const [{prepareWorkshopExport},profiles]=await Promise.all([
                  import(new URL('modules/cad/bedroom-workshop-export.mjs?v=596',scriptBase)),
                  sawList?null:import(new URL('modules/cad/bedroom-factory-profile.mjs?v=591',scriptBase))
                ]);
                if(!current()||signal.aborted||!trigger.isConnected)return;
                const {data,filename}=await prepareWorkshopExport(core,{parts,spec:capturedSpec,name,lang,format,
                  profile:sawList?undefined:profiles.factoryProfileStore(document).getActive()},signal);
                if(!current()||signal.aborted||!trigger.isConnected)return;
                const url=URL.createObjectURL(new Blob([data],{type:sawList?'text/csv;charset=utf-8':'application/zip'}));
                const link=el('a');link.href=url;link.download=filename;document.body.append(link);
                try{link.click();}finally{link.remove();root.setTimeout(()=>URL.revokeObjectURL(url),1500);}
              }catch{if(!signal.aborted&&current())notice.textContent=t('invalidProject');}
              finally{delete trigger.dataset.packing;trigger.removeAttribute('aria-busy');}
            },
            room:(getParts,label,name,getWardrobeSpec)=>{
              const button=roomArControl(getParts,notice,label,name,current,getWardrobeSpec);
              button.dataset.cadAction='categoryRoomAR';return button;
            }});
          return bedroomStudio;
        }
        try{
          const {mountWardrobeShowroom,wardrobeCatalogModels}=await import(new URL('modules/cad/bedroom-showroom.mjs?v=596',scriptBase));
          if(!current())return;
          bedroomHost.replaceChildren();
          const models=wardrobeCatalogModels(lang);
          bedroomHost.dataset.wardrobeScreen='showroom';
          bedroomCatalog=mountWardrobeShowroom(bedroomHost,{lang,core,models,
            getDraft:()=>bedroomStudio?.getDraft()??bedroomDraft,
            onResume:event=>runEditor(models,editor=>{
              if(!editor.getDraft()&&bedroomDraft)editor.restoreDraft(bedroomDraft);
              editor.resume();
            },event.currentTarget),
            onType:trigger=>runEditor(models,editor=>editor.openType(trigger),trigger),
            onDesign:(id,finish,model,trigger)=>{
              const opening=runEditor(models,editor=>editor.openDesign(id,finish,model),trigger);
              // Design commits to 3D. Start the independent imports while the editor
              // loads, without delaying controls or overriding its drawing fallback.
              if(!bedroomStudio&&!entry3D&&!root.navigator.connection?.saveData){
                // Hand off the exact promises. WebKit may repeat a still-pending import.
                entry3D={
                  renderer:import(new URL('modules/cad/bedroom-realistic.mjs?v=596',scriptBase)).catch(()=>null),
                  engine:import(new URL('mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js',scriptBase)).catch(()=>null)
                };
              }
              return opening;
            }});
        }catch{
          if(current()){
            notice.textContent=t('catalogLoadError');
            bedroomHost.replaceChildren(btn('open',()=>{notice.textContent='';openBedroom();}));
          }
        }
      }
      function moveContent(host){
        host.append(header);
        disposeBedroom();
        if(host===page&&smartSofa()){
          for(const node of [hero,modeBar,tvActions,selectors,body,configure])node.remove();
          delete page.dataset.sofaMode;
          host.append(notice);pageBack.hidden=false;close.hidden=true;return;
        }
        if(host===page&&category?.id==='bedroom'){
          for(const node of [hero,modeBar,tvActions,selectors,body,configure])node.remove();
          host.append(bedroomHost,notice);
          pageBack.hidden=false;close.hidden=true;notice.textContent='';
          openBedroom();return;
        }
        if(host===page){hero.hidden=false;host.append(hero,modeBar);modeBar.hidden=category?.id!=='sofa';}
        tvActions.hidden=host!==page||category?.id!=='tv-stand';
        host.append(tvActions,selectors,body,configure,notice);
        pageBack.hidden=host===modal;close.hidden=host===page;
        roomSample.hidden=host===modal;
        selectors.append(roomSample);roomSample.hidden=host===modal||category?.id==='sofa';
        productInfo.hidden=galleryNav.hidden=heroTools.hidden=host!==page||category?.id!=='sofa';
      }
      function openPicker(section=null,card=null){
        if(!guard())return;
        if(!beforeAction())return;
        if(category&&!section)leaveCategory();
        const source=card?.querySelector('.cad-category-art img');
        const returning=surface.querySelector(':scope > .cad-category-flight');
        let from=null;
        if(canMovePhoto(source)){
          if(returning&&returning.src===source.src){
            const {x,y,width,height}=returning.getBoundingClientRect();
            if(width&&height)from={x,y,width,height};
          }
          from??=photoRect(source,source.naturalWidth,source.naturalHeight);
        }
        cancelCategoryFlight?.();
        category=section;originCard=card;resetItem();
        if(category){
          if(category.id!=='sofa')heroImage.src=source?.currentSrc||source?.src||new URL('assets/cad-home/'+(category.id==='bedroom'?'wardrobe-cutout':category.id)+'.webp',scriptBase).href;
          page.dataset.cadCategory=category.id;surface.dataset.cadCategoryPage=category.id;
          for(const node of surface.children){
            if(node===page||node.tagName==='DIALOG'||node.hidden)continue;
            node.hidden=true;node.inert=true;background.push(node);
          }
          moveContent(page);page.hidden=false;
          if(smartSofa()){
            surface.setAttribute('data-sofa-direct','');adapter.onWardrobeEnter?.();
            title.textContent=category.name[lang]||category.name.en;page.scrollTop=0;
            title.focus({preventScroll:true});openSofaStudio();return;
          }
          if(category.id==='bedroom')adapter.onWardrobeEnter?.();
          if(category.id==='sofa'){sofaMode='design';setProduct(0);}
        }else moveContent(modal);
        title.textContent=category?(category.name[lang]||category.name.en):t('templates');
        seatingActions.hidden=category?.id!=='sofa';
        filter.label.hidden=!!category;
        search.input.value='';filter.input.value='';limit=30;
        list();
        if(category){
          title.focus({preventScroll:true});
          if(category.id!=='sofa'&&category.id!=='bedroom')flyPhoto(source,heroImage,from,page);
        }else{
          if(!modal.open)modal.showModal();
          search.input.focus({preventScroll:true});
        }
        for(const [key,thumb] of thumbnails)if((!category||category.families.includes(key))&&!thumb.figure.querySelector('canvas').dataset.renderedParts)thumb.draw(referenceFurniture(key));
        if(library||category?.id==='bedroom')return;
        if(loading)return;
        notice.textContent=t('catalogLoading');
        loading=import(new URL('cad-parts-catalog.mjs?v=523',scriptBase)).then(module=>{
          if(!modal.isConnected)return;
          library=module;
          for(const [key,copy] of Object.entries(module.groups))filter.input.append(option(key,copy[lang]||copy.en));
          if(!smartSofa()){notice.textContent='';list();}
        }).catch(()=>{if(category?.id!=='bedroom'&&!smartSofa())notice.textContent=t('catalogLoadError');}).finally(()=>{loading=null;});
      }
      const opener=btn('templates',()=>openPicker());
      openHomeCategory=openPicker;
      openCatalogEntry=async entry=>{
        openPicker();
        if(loading)await loading;
        if(library&&modal.open&&guard())configureItem(entry);
      };
      opener.prepend(icon('shelf'));opener.setAttribute('aria-haspopup','dialog');
      title.id=prefix+'-catalog-heading';modal.setAttribute('aria-labelledby',title.id);page.setAttribute('aria-labelledby',title.id);
      search.input.placeholder=t('catalogSearch');search.input.autocomplete='off';
      filter.input.append(option('',t('catalogAll')),option('assemblies',t('catalogAssemblies')));
      header.append(pageBack,title,close);selectors.append(search.label,filter.label,roomSample);
      const dimensions=['width','height','thickness'].map((key,i)=>field('catalog-'+key,null,'number',t(i===2?'photoThickness':key)+(i===2?'':' (mm)')));
      dimensions.forEach(f=>{f.input.min='0.001';f.input.step='any';f.input.required=true;});
      const drawing=svg('svg',{class:'cad-catalog-drawing','aria-hidden':'true'});
      const shape=svg('polygon',{fill:'#b6d6ce',stroke:'#24665a','vector-effect':'non-scaling-stroke'});drawing.append(shape);
      const partToolsHost=el('div','cad-sofa-part-tools');
      partToolsHost.hidden=true;
      let partEditor=null,partLoad=0;
      function readCatalogPart(){
        const size=Object.fromEntries(['width','height','thickness'].map((k,i)=>[k,dimensions[i].input.valueAsNumber]));
        const base=library.createCatalogPart(selectedItem.id,size,lang);
        if(partToolsHost.hidden)return base;
        if(!partEditor)throw Error('catalogLoadError');
        return core.validatePart({...partEditor.apply(base),sofaCatalog:{id:selectedItem.id,settings:{...partEditor.snapshot(),...size}}});
      }
      function updateDrawing(){
        if(!library||!selectedItem)return;
        try{
          const part=readCatalogPart(),points=core.partVertices(part);
          const {width,height}=core.size(part),padding=Math.max(width,height)*.08;
          drawing.setAttribute('viewBox',[-padding,-padding,width+2*padding,height+2*padding].join(' '));
          shape.setAttribute('points',points.map(p=>p.join(',')).join(' '));add.disabled=false;notice.textContent='';
        }catch{shape.removeAttribute('points');add.disabled=true;notice.textContent=t('catalogInvalid');}
      }
      const draftKey=()=>category&&selectedItem?'catalog:'+category.id+':'+selectedItem.id:null;
      for(const f of dimensions)f.input.addEventListener('input',()=>{
        const key=draftKey();
        if(key){
          const values=dimensions.map(field=>field.input.value);
          if(['width','height','thickness'].every((k,i)=>Number(values[i])===selectedItem[k]))dialogDrafts.delete(key);
          else dialogDrafts.set(key,values);
        }
        updateDrawing();
      });
      const selectedName=el('h4'),add=btn('catalogInsert',()=>{
        if(!selectedItem||!library||!beforeAction())return;
        for(const f of dimensions)if(!f.input.reportValidity())return;
        try{
          const part=readCatalogPart();
          const id=selectedItem.id,key=draftKey();
          if(insertTemplate('templates',undefined,[part],part.name)){if(key){dialogDrafts.delete(key);dialogDrafts.delete(key+'-tools');}templateMemory('part/'+id);if(modal.open)modal.close();}
        }catch(e){notice.textContent=t(e.message==='badGeometry'?'badGeometry':'catalogInvalid');}
      },{primary:true});
      function backToList(){
        const item=itemTrigger?.isConnected?itemTrigger:selectedItem&&items.querySelector('[data-catalog-id="'+selectedItem.id+'"]');
        resetItem();hero.hidden=false;modeBar.hidden=category?.id!=='sofa';notice.textContent='';body.scrollTop=listScroll;
        (item||search.input).focus({preventScroll:true});itemTrigger=null;
      }
      const back=btn('catalogBack',backToList);
      configure.append(selectedName,drawing,...dimensions.map(f=>f.label),partToolsHost,add,back);configure.hidden=true;
      function configureItem(entry,trigger=null){
        const token=++partLoad;partEditor=null;partToolsHost.replaceChildren();
        partToolsHost.hidden=!(category?.id==='sofa'&&['seating','upholstery'].includes(entry.group));
        itemTrigger=trigger;listScroll=body.scrollTop;
        cancelCategoryFlight?.();hero.hidden=true;scopedCommand?.collapse();selectedItem=entry;selectedName.textContent=entry.name[lang]||entry.name.en;notice.textContent='';
        (dialogDrafts.get(draftKey())||[entry.width,entry.height,entry.thickness]).forEach((v,i)=>dimensions[i].input.value=v);
        configure.hidden=false;body.hidden=true;selectors.hidden=true;modeBar.hidden=true;updateDrawing();dimensions[0].input.focus();
        if(partToolsHost.hidden)return;
        const key=draftKey()+'-tools';
        const current=()=>token===partLoad&&selectedItem===entry&&configure.isConnected&&guard();
        function loadEditor(){
          partToolsHost.replaceChildren();add.disabled=true;notice.textContent=t('catalogLoading');
          import(new URL('cad-sofa-part-editor.mjs?v=523',scriptBase)).then(({mountSofaPartEditor})=>{
            if(!current())return;
            partEditor=mountSofaPartEditor({host:partToolsHost,entry,lang,core,draft:dialogDrafts.get(key),onChange:()=>{
              if(!current()||!partEditor)return;
              if(partEditor.dirty())dialogDrafts.set(key,partEditor.snapshot());else dialogDrafts.delete(key);
              updateDrawing();
            }});
            updateDrawing();
          }).catch(()=>{
            if(!current())return;
            notice.textContent=t('catalogLoadError');
            const retry=el('button','cad-button',({ar:'إعادة المحاولة',en:'Try again',tr:'Yeniden dene',fr:'Réessayer',ru:'Попробовать снова'})[lang]);
            retry.type='button';retry.onclick=()=>{if(current())loadEditor();};partToolsHost.replaceChildren(retry);
          });
        }
        loadEditor();
      }
      const thumbnails=new Map();
      const sofaProfiles=new Map();
      function sofaPartProfile(entry){
        if(!sofaProfiles.has(entry.id)){
          const part=library.createCatalogPart(entry.id),points=core.partVertices(part);
          const margin=Math.max(entry.width,entry.height)*.08;
          const profile=svg('svg',{class:'cad-sofa-part-profile','aria-hidden':'true',focusable:'false',
            viewBox:[-margin,-margin,entry.width+2*margin,entry.height+2*margin].join(' ')});
          profile.append(svg('polygon',{points:points.map(p=>p.join(',')).join(' '),'vector-effect':'non-scaling-stroke'}));
          sofaProfiles.set(entry.id,profile);
        }
        return sofaProfiles.get(entry.id).cloneNode(true);
      }

      function openSofaTool(button,pageName,selector){
        lastFamily=button;
        openSeatingWorkbench('sofaAssembly');
        const active=surface.querySelector('dialog.cad-seating-config[open]');
        if(!active)return;
        active.querySelector('[data-seating-tab="'+pageName+'"]').click();
        const control=active.querySelector(selector);
        if(control?.closest('details'))control.closest('details').open=true;
        control?.focus();
        return active;
      }
      const sizing=btn('customSeating',()=>openSofaTool(sizing,'dimensions','[data-cad-field="sofaWidth"]'));
      const smart=btn('smartSeating',()=>openSofaTool(smart,'tools','[data-cad-field="seatingVoiceCommand"]'));
      const curved=btn('arcSuite',()=>{lastFamily=curved;openCurvedSuite(curved);});
      const drawFree=btn('freeSeatingOutline',()=>{
        if(!beforeAction())return;
        leaveCategory(true);
        newOutline();
      });
      const manufacture=btn('sofaManufacturing',()=>{
        const active=openSofaTool(manufacture,'preview','[data-cad-action=seatingPreview5]');
        active?.dispatchEvent(new Event('wf-cad-seating-manufacturing'));
      });
      const arcModel=btn('arc01Model',()=>openArcPackage(arcModel,null,notice));
      // Drawn at the button's actual thumbnail scale; the neighbouring label owns its accessible name.
      function toolDiagram(key){
        const art=svg('svg',{viewBox:'0 0 64 36',class:'cad-sofa-tool-diagram','aria-hidden':'true',focusable:'false'});
        const paths={
          arcSuite:['M4 19Q31 -7 60 19L52 31Q32 16 12 31Z','M9 22Q31 3 55 22M20 10L25 23M41 10L37 23'],
          customSeating:['M9 11Q9 8 12 8H52Q55 8 55 11V21H9ZM12 21V24M52 21V24','M9 30H55M9 26V33M55 26V33M33 9V20'],
          smartSeating:['M4 5H34V18H14L8 23V18H4ZM10 10H27','M28 25Q28 22 31 22H54Q57 22 57 25V31H28ZM42 22V30M39 12H50V17M46 15L50 19L54 15'],
          freeSeatingOutline:['M8 27C14 12 25 10 36 16Q43 20 49 11','M43 25L54 7L59 10L48 28L41 32ZM52 10L57 13'],
          sofaCnc:['M8 7H54M26 7V16L30 20V24L33 20L37 16V7M27 15H36','M7 29H55V33H7ZM16 27V29M45 27V29'],
          sofaCapture:['M8 10H21L25 5H38L42 10H55V30H8ZM47 14H50','M39 20A7 7 0 1 1 25 20A7 7 0 1 1 39 20Z']
        };
        for(const d of paths[key])art.append(svg('path',{d}));
        return art;
      }
      for(const control of [curved,sizing,smart,drawFree])control.prepend(toolDiagram(control.dataset.cadAction));
      for(const [control,row] of [[arcModel,7],[manufacture,8]]){
        const thumb=el('span','cad-arc-raster');thumb.setAttribute('aria-hidden','true');
        thumb.style.setProperty('--cad-image-row',String(row));control.prepend(thumb);
      }
      const cnc=btn('sofaCnc',()=>openArcPackage(cnc,null,notice,null,'cnc'));cnc.prepend(toolDiagram('sofaCnc'));
      const capture=btn('sofaCapture',()=>photoTrace({trigger:capture,onInsert:()=>leaveCategory(true)}));
      capture.setAttribute('aria-haspopup','dialog');capture.prepend(toolDiagram('sofaCapture'));
      const copyForSofa={
        ar:['التصميم','التصنيع','قطع الكنب','الموديل السابق','الموديل التالي','تعديل الموديل','عرض في غرفتي','مدار','الكنبة المنحنية','أدوات الكنب'],
        en:['Design','Manufacturing','Sofa parts','Previous model','Next model','Edit model','View in my room','Madar','Curved sofa','Sofa tools'],
        tr:['Tasarım','Üretim','Kanepe parçaları','Önceki model','Sonraki model','Modeli düzenle','Odamda göster','Madar','Kavisli kanepe','Kanepe araçları'],
        fr:['Design','Fabrication','Pièces du canapé','Modèle précédent','Modèle suivant','Modifier le modèle','Voir dans ma pièce','Madar','Canapé courbe','Outils canapé'],
        ru:['Дизайн','Производство','Детали дивана','Предыдущая модель','Следующая модель','Изменить модель','Посмотреть в комнате','Мадар','Изогнутый диван','Инструменты дивана']
      };
      const words=copyForSofa[lang]||copyForSofa.en;
      const modes=['design','workshop','assemblies','library'],modeBar=el('nav','cad-sofa-mode-bar');
      modeBar.setAttribute('aria-label',words[9]);modeBar.hidden=true;
      let sofaMode='design',productIndex=0;
      const makeCommand=(name,glyph,go)=>{
        const button=el('button','cad-button',name);button.type='button';button.prepend(icon(glyph));
        button.onclick=()=>{if(guard())go();};return button;
      };
      modes.forEach((mode,i)=>{
        const name=mode==='assemblies'?t('catalogAssemblies'):words[mode==='library'?2:i];
        const button=makeCommand(name,['drawFace','sofaFrame','cabinet','shelf'][i],()=>{
          sofaMode=mode;search.input.value='';limit=30;list();body.scrollTop=0;
        });
        button.dataset.sofaMode=mode;modeBar.append(button);
      });
      const groups={design:[sizing,smart,drawFree],workshop:[manufacture,cnc,capture]};
      for(const [mode,buttons] of Object.entries(groups)){
        const strip=el('div','cad-sofa-action-grid');strip.dataset.sofaTools=mode;
        strip.setAttribute('role','group');strip.setAttribute('aria-label',words[modes.indexOf(mode)]);
        strip.append(...buttons);seatingActions.append(strip);
      }
      const productInfo=el('div','cad-sofa-product-info'),modelName=el('strong'),modelSub=el('span');
      productInfo.setAttribute('aria-live','polite');productInfo.setAttribute('aria-atomic','true');
      productInfo.append(modelName,modelSub);
      const productModels=[
        {name:'wow sofa',description:'MUATAZ ARC 01',image:'arc-sofa.webp',edit:arcModel},
        {name:words[7],description:words[8],image:'madar-sofa.webp',edit:curved}
      ];
      const galleryNav=el('div','cad-sofa-gallery-nav'),progress=el('span');
      const prev=makeCommand(words[3],'browseBack',()=>cycle(-1)),next=makeCommand(words[4],'browseBack',()=>cycle(1));
      for(const [button,index,label] of [[prev,'prev',words[3]],[next,'next',words[4]]]){
        button.dataset.sofaBrowse=index;button.setAttribute('aria-label',label);button.title=label;
        button.lastChild.remove();
      }
      progress.setAttribute('aria-hidden','true');galleryNav.append(prev,progress,next);
      const heroTools=el('div','cad-sofa-hero-actions');
      const productRoom=roomArControl(async()=>{
        const {buildCurvedSuite,curvedSuiteDefaults}=await import(new URL('cad-curved-suite.mjs?v=482',scriptBase));
        return buildCurvedSuite(core,t,{...curvedSuiteDefaults,scope:'three'}).parts;
      },notice,words[6],words[7],()=>category?.templateOnly&&productIndex===1);
      productRoom.dataset.cadAction='sofaRoom';const openMadar=productRoom.onclick;
      let openingArc=false,arcViewer=null;
      productRoom.onclick=async()=>{
        if(!guard())return;
        if(productIndex===1){await openMadar();return;}
        if(openingArc||arcViewer?.open)return;
        openingArc=true;
        const owner=epoch,allowed=()=>alive&&owner===epoch&&guard()&&category?.templateOnly&&productIndex===0;
        try{
          const {openCadModelStudio}=await import(new URL('cad-model-studio.mjs?v=524',scriptBase));
          const url=new URL('mark-designer/web/model-preview.html',scriptBase);url.searchParams.set('example','arc01');url.searchParams.set('lang',lang);
          if(allowed())arcViewer=openCadModelStudio({trigger:productRoom,url,allowed,title:words[6],closeLabel:t('closeToolPanel')});
        }catch{if(allowed())notice.textContent=t('previewUnavailable');}
        finally{openingArc=false;}
      };
      for(const model of productModels){
        model.edit.replaceChildren(icon('drawFace'),document.createTextNode(words[5]));
        model.edit.classList.add('cad-primary');
        model.edit.setAttribute('aria-label',words[5]+' · '+model.name);model.edit.title=model.edit.getAttribute('aria-label');
      }
      heroTools.append(arcModel,curved,productRoom);
      hero.append(productInfo,galleryNav,heroTools);
      function setProduct(i){
        productIndex=i;const model=productModels[i];hero.dataset.sofaModel=i===0?'arc01':'madar';
        heroImage.src=new URL('assets/cad-home/'+model.image,scriptBase).href;
        hero.style.setProperty('--sofa-photo','url("'+heroImage.src+'")');heroImage.alt=model.name+' · '+model.description;
        modelName.textContent=model.name;modelSub.textContent=model.description;
        progress.textContent=new Intl.NumberFormat(lang).format(i+1)+' / '+new Intl.NumberFormat(lang).format(productModels.length);
        for(const item of productModels)item.edit.hidden=item!==model;
        cnc.hidden=i!==0;
      }
      function cycle(delta){setProduct((productIndex+delta+productModels.length)%productModels.length);}
      let gesture=null;
      heroImage.draggable=false;
      hero.addEventListener('pointerdown',e=>{
        if(category?.id!=='sofa'||!e.isPrimary||e.button!==0||e.target.closest('button'))return;
        gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
        hero.setPointerCapture(e.pointerId);
      });
      hero.addEventListener('pointerup',e=>{
        if(!gesture||gesture.id!==e.pointerId)return;
        const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;
        if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.4)cycle((dx>0?1:-1)*(lang==='ar'?1:-1));
      });
      for(const event of ['pointercancel','lostpointercapture'])hero.addEventListener(event,()=>{gesture=null;});
      hero.addEventListener('keydown',e=>{
        if(category?.id!=='sofa'||!['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();cycle((e.key==='ArrowLeft'?-1:1)*(lang==='ar'?-1:1));
      });
      for(const key of [...familyNames,'bergere','wardrobeCarcass']){
        const family=btn(key==='sofaAssembly'?'seatingQuick':key,()=>{
          if(category){lastFamily=family;family.focus({preventScroll:true});}else modal.close();
          if(key==='sofaAssembly')openSeatingWorkbench(category?'sofaAssembly':lastSeatingFamily);else addTemplate(key);});
        family.dataset.cadAction=key;families.append(family);
        const glyph={entryConsole:'consoleTable',wallMirror:'wallMirror',wardrobeCarcass:'cabinet',bergere:'sofa'}[key];
        if(glyph)family.prepend(icon(glyph));
        if(['sofaAssembly','coffeeTable','sideTable','nestingSet'].includes(key)){
          const thumb=furnitureThumbnail(key);thumbnails.set(key,thumb);family.prepend(thumb.figure);
        }
      }
      const memoryLabels={ar:['قوالبك الأكثر استخدامًا','مسح سجل الاستخدام'],en:['Frequently used templates','Clear usage history'],tr:['Sık kullanılan şablonlar','Kullanım geçmişini sil'],fr:['Modèles fréquents','Effacer l’historique'],ru:['Частые шаблоны','Очистить историю']};
      const memory=el('section','cad-catalog-memory'),memoryTitle=el('h4','',(memoryLabels[lang]||memoryLabels.en)[0]);
      const memoryItems=el('div','cad-family-buttons'),clearMemory=el('button','cad-button',(memoryLabels[lang]||memoryLabels.en)[1]);
      clearMemory.type='button';clearMemory.onclick=()=>{if(guard()){templateMemory(null);list();search.input.focus();}};
      memory.append(memoryTitle,memoryItems,clearMemory);
      function listMemory(show){
        memoryItems.replaceChildren();
        if(show)for(const row of templateMemory()){
          const id=row.id.slice(row.id.indexOf('/')+1);
          const entry=row.id.startsWith('part/')?library?.catalog.find(item=>item.id===id):null;
          const family=row.id.startsWith('family/')&&familyNames.includes(id);
          if(!entry&&!family)continue;
          const b=el('button','cad-button',entry?(entry.name[lang]||entry.name.en):t(id==='sofaAssembly'?'seatingQuick':id));b.type='button';
          b.dataset.cadSuggestion=row.id;b.onclick=()=>{if(!guard())return;if(entry)configureItem(entry,b);else families.querySelector('[data-cad-action="'+id+'"]').click();};
          memoryItems.append(b);if(memoryItems.children.length===3)break;
        }
        memory.hidden=!memoryItems.children.length;
      }
      // Keep the component tools in CAD templates, separate from the sofa designer.
      const advanced=btn('sofaComponents',()=>{
        if(!modal.open||!beforeAction())return;
        modal.close();
        const drawer=surface.querySelector('.cad-command-drawer[open]');if(drawer)drawer.open=false;
        openPicker({...homeCategories.find(item=>item.id==='sofa'),templateOnly:true},surface.querySelector('.cad-category-card[data-cad-category=sofa]'));
      });
      const advancedLabel=t('seatingQuick')+' · CAD';
      advanced.dataset.cadAction='sofaTemplates';advanced.title=advancedLabel;advanced.setAttribute('aria-label',advancedLabel);
      advanced.replaceChildren(icon('sofa'),document.createTextNode(advancedLabel));
      const more=btn('catalogMore',()=>{limit+=30;list();});
      const familyHeading=el('h4','',t('catalogAssemblies')),partsHeading=el('h4','cad-sofa-parts-title',t('sofaComponents'));
      const sofaFamily=families.querySelector('[data-cad-action=sofaAssembly]');
      // The thumbnail is prepended to the button. Preserve the action's own label node.
      const sofaName=Array.from(sofaFamily.childNodes).find(node=>node.nodeType===Node.TEXT_NODE);
      function list(){
        if(category?.id==='bedroom'||smartSofa())return;
        const query=search.input.value.trim(),group=filter.input.value;
        if((scopedCommand?.host.dataset.designGroup||'')!==group){
          scopedCommand?.dispose();scopedCommand=null;commandHost.replaceChildren();
          if(library?.groups[group]){
            const sample=library.catalog.find(entry=>entry.group===group);
            scopedCommand=categoryCommand(modal,group,choice=>{
              if(choice.kind==='part'){configureItem(choice.entry);return;}
              modal.close();selectDesignChoice(choice);
            },sample?.name[lang]);
            commandHost.append(scopedCommand.host);
          }
        }
        listMemory(!category&&!query&&!group);
        advanced.hidden=!!category||!!query||!!group;
        const isSofa=category?.id==='sofa';
        const name=isSofa?t('sofaAssemblyLabel'):t('seatingQuick');
        sofaName.textContent=sofaFamily.title=name;sofaFamily.setAttribute('aria-label',name);
        const norm=s=>s.normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f]/g,'').toLowerCase();
        const browsingParts=!isSofa||sofaMode==='library',browsingFamilies=!isSofa||sofaMode==='assemblies';
        const actionCount=isSofa&&groups[sofaMode]?groups[sofaMode].length:0;
        if(isSofa){
          page.dataset.sofaMode=sofaMode;hero.tabIndex=0;
          for(const button of modeBar.children)button.setAttribute('aria-pressed',String(button.dataset.sofaMode===sofaMode));
          for(const strip of seatingActions.children)strip.hidden=strip.dataset.sofaTools!==sofaMode;
        }else{delete page.dataset.sofaMode;hero.removeAttribute('tabindex');heroImage.alt='';}
        if(!selectedItem)selectors.hidden=!(browsingParts||browsingFamilies);
        seatingActions.hidden=!actionCount;
        let familyCount=0;
        for(const b of families.children){
          const allowed=category?category.families.includes(b.dataset.cadAction):familyNames.includes(b.dataset.cadAction);
          const show=browsingFamilies&&allowed&&(!group||group==='assemblies')&&norm(b.textContent+' '+b.dataset.cadAction).includes(norm(query));
          b.hidden=!show;if(show)familyCount++;
        }
        families.hidden=familyHeading.hidden=!familyCount;
        const matches=browsingParts&&library&&group!=='assemblies'?library.searchParts(query,category?.group||group):[];
        const parts=category?.parts?matches.filter(part=>category.parts.includes(part.id)):matches;
        if(isSofa)parts.sort((a,b)=>category.parts.indexOf(a.id)-category.parts.indexOf(b.id));
        partsHeading.hidden=!isSofa||parts.length===0;
        count.hidden=isSofa&&!query;
        items.replaceChildren();
        for(const entry of parts.slice(0,limit)){
          const b=el('button','cad-button cad-catalog-item');b.type='button';b.dataset.catalogId=entry.id;
          if(isSofa)b.append(sofaPartProfile(entry));
          b.append(el('span','',entry.name[lang]||entry.name.en),el('small','',entry.width+' × '+entry.height+' × '+entry.thickness+' mm'));
          b.addEventListener('click',()=>configureItem(entry,b));items.append(b);
        }
        more.hidden=parts.length<=limit;
        count.textContent=parts.length||familyCount||actionCount?String(parts.length+familyCount+actionCount)+' · '+t('catalogMatches'):t('catalogNone');
      }
      for(const control of [filter.input,search.input])control.addEventListener(control===search.input?'input':'change',()=>{limit=30;list();body.scrollTop=0;});
      modal.addEventListener('cancel',event=>{if(selectedItem){event.preventDefault();backToList();}});
      modal.addEventListener('close',()=>{
        if(modal.open||category)return;
        if(originCard?.isConnected&&!originCard.closest('[hidden]')&&!surface.querySelector('dialog[open]'))originCard.focus({preventScroll:true});
        originCard=null;
        scopedCommand?.collapse();selectedItem=null;configure.hidden=true;selectors.hidden=body.hidden=false;
      });
      body.append(seatingActions,commandHost,memory,advanced,familyHeading,families,count,partsHeading,items,more);moveContent(modal);
      surface.addEventListener('close',()=>{
        if(category&&lastFamily&&!surface.querySelector('dialog[open]'))lastFamily.focus({preventScroll:true});
      },true);
      templates.append(opener);surface.append(modal,page);list();
    }
    function insertTemplate(key,dimensions,source=core.template(key,t,dimensions),name=t(key)){
      if(!beforeAction())return false;
      const existing=project.parts;
      const cutOffset=existing.length?Math.max(...existing.map(p=>p.x+core.size(p).width))+100:0;
      const hasAssembly=existing.some(p=>p.pose)||source.some(p=>p.pose);
      const assemblyOffset=existing.length&&hasAssembly
        ?Math.max(...existing.map(p=>core.assemblyXRange(p)[1]))+100-Math.min(...source.map(p=>core.assemblyXRange(p)[0]))
        :0;
      const groups=new Map();
      const parts=source.map(p=>{
        const placed={...p,id:id(),x:p.x+cutOffset};
        if(p.furnitureUnit){
          if(!groups.has(p.furnitureUnit.id))groups.set(p.furnitureUnit.id,placed.id);
          placed.furnitureUnit={...p.furnitureUnit,id:groups.get(p.furnitureUnit.id)};
        }
        if(hasAssembly){
          const pose=p.pose||{origin:[p.x,p.y,0],rotation:[0,0,0]};
          placed.pose={origin:[pose.origin[0]+assemblyOffset,...pose.origin.slice(1)],rotation:pose.rotation};
        }
        return placed;
      });
      commit({...project,name:existing.length?project.name:name,parts:[...existing,...parts]},parts[0].id,{fit:true});
      finishCategory?.();
      if(key!=='templates'){
        const family=seatingFamilies.includes(key)||key==='sofaSet'?'sofaAssembly':key;
        templateMemory('family/'+family);
      }
      return true;
    }
    function assemblyVideoControl(getParts,status){
      const labels={ar:'فيديو التجميع',en:'Assembly video',tr:'Montaj videosu',fr:'Vidéo de montage',ru:'Видео сборки'};
      const control=el('button','cad-button',labels[lang]||labels.en);control.type='button';control.dataset.cadAction='assemblyVideo';
      control.onclick=async()=>{
        const captured=epoch;
        const stillCurrent=()=>guard()&&captured===epoch&&control.isConnected;
        if(!stillCurrent())return;
        try{
          const [movie,geometry]=await Promise.all([import(new URL('cad-assembly-video.mjs?v=596',scriptBase)),import(new URL('cad-seating-preview.mjs?v=596',scriptBase))]);
          if(!stillCurrent())return;
          const parts=getParts().map(p=>({...p,thickness:p.thickness??18})),solid=geometry.createSeatingPreview({element:el('canvas'),core});
          try{solid.setParts(parts);movie.openAssemblyVideo({parts,title:project.name,lang,guard:stillCurrent,dispose:()=>solid.destroy(),makePainter:canvas=>{
            const draw=solid.turntableFrames(canvas);return visible=>draw(0,visible);
          }});}catch(err){solid.destroy();throw err;}
        }catch{status.textContent=t('videoFailed');}
      };
      return control;
    }
    function roomArControl(parts,status,label,modelName,isCurrent=()=>true,getWardrobeSpec){
      const language=document.documentElement.lang.split('-')[0];
      const labels={ar:['عرض في غرفتي','تعذّر تحميل عارض الغرفة.','الطقم أكبر من سعة رابط الغرفة.'],
        en:['View in my room','Room viewer unavailable.','This assembly exceeds the room link capacity.'],
        tr:['Odamda göster','Oda görünümü yüklenemedi.','Takım, oda bağlantısı için çok büyük.'],
        fr:['Voir dans ma pièce','Aperçu de la pièce indisponible.','Cet ensemble dépasse la capacité du lien.'],
        ru:['Посмотреть в комнате','Не удалось загрузить просмотр.','Комплект слишком велик для ссылки.']};
      const words=labels[language]||labels.en;
      const link=el('button','cad-button',label||words[0]);link.type='button';link.dataset.cadAction='roomAR';
      link.prepend(icon('roomAR'));
      let pending=false,viewer=null;
      link.onclick=async()=>{
        const owner=epoch;if(pending||viewer?.open||!guard())return;
        pending=true;
        try{
          const wardrobeSpec=getWardrobeSpec?structuredClone(getWardrobeSpec()):null;
          const scene=await parts();
          const [{makeCadAssemblyGlb},{openCadModelStudio},room,wardrobe]=await Promise.all([
            import(new URL('cad-assembly-glb.mjs?v=592',scriptBase)),
            import(new URL('cad-model-studio.mjs?v=556',scriptBase)),
            import(new URL('cad-room-ar.mjs?v=556',scriptBase)),
            wardrobeSpec?import(new URL('modules/cad/bedroom-room-ar.mjs?v=596',scriptBase)):null
          ]);
          const allowed=()=>guard()&&owner===epoch&&link.isConnected&&!link.closest('[hidden]')&&isCurrent();
          if(!allowed())return;
          const bytes=wardrobe?await wardrobe.wardrobeRoomGlb(scene,core):makeCadAssemblyGlb(scene,core);
          if(!allowed())return;
          const file=new File([bytes],((typeof modelName==='function'?modelName():modelName)||project.name||'Mark CAD').replace(/[\\/:*?"<>|]/g,'_')+'.glb',{type:'model/gltf-binary'});
          // Existing Android installations accept the compact, same-origin room link when opening their browser.
          let externalURL;
          try{externalURL=new URL(wardrobe?wardrobe.wardrobeRoomLink(wardrobeSpec,scriptBase):room.roomUrl(scene,core,scriptBase));}
          catch(error){if(!error.message?.startsWith('AR_'))throw error;}
          const names={ar:'فتح العارض في المتصفح',en:'Open viewer in browser',tr:'Görüntüleyiciyi tarayıcıda aç',fr:'Ouvrir la visionneuse dans le navigateur',ru:'Открыть просмотр в браузере'};
          const extraControl=externalURL&&externalURL.origin===location.origin?({dialog})=>{
            const name=names[language]||names.en;
            if(window.top===window&&typeof window.MarkDeviceFiles?.postMessage==='function'){
              const button=el('button','cad-button',name);
              button.type='button';button.dataset.cadAction='roomTrackedBrowser';
              button.onclick=event=>{
                if(event.isTrusted&&allowed()&&dialog.open&&navigator.userActivation?.isActive!==false)
                  window.MarkDeviceFiles.postMessage(JSON.stringify({action:'roomAR',url:externalURL.href}));
              };
              return button;
            }
            const external=el('a','cad-button',name);
            external.href=externalURL.href;external.target='_blank';external.rel='noopener noreferrer';
            external.dataset.cadAction='roomBrowserLink';
            return external;
          }:undefined;
          const studioURL=new URL('mark-designer/web/model-preview.html',scriptBase);studioURL.searchParams.set('lang',language);
          if(wardrobe){studioURL.searchParams.set('mode','room');studioURL.searchParams.set('placement','floor');}
          viewer=openCadModelStudio({host:document.body,trigger:link,url:studioURL,file,allowed,
            closeLabel:t('closeToolPanel'),title:words[0],extraControl});
        }catch(error){status.textContent=error.message?.startsWith('AR_')?words[2]:words[1];}
        finally{pending=false;}
      };
      return link;
    }
    function cushionFabricDetails(readParts,isDisposed){
      const element=el('details','cad-seating-stock cad-cushion-fabric');
      const body=el('div','cad-cushion-fabric-body');
      element.append(el('summary','',t('cushionFabricEstimate')),body);
      let mounted=null,loading=false;
      const isActive=()=>element.open&&element.isConnected&&!isDisposed()&&guard();
      element.addEventListener('toggle',async()=>{
        if(!isActive())return;
        if(mounted){mounted.update();return;}
        if(loading)return;
        loading=true;body.textContent=t('catalogLoading');
        try{
          const {mountCushionFabricView}=await import(new URL('cad-cushion-fabric-view.mjs?v=478',scriptBase));
          if(isActive())mounted=mountCushionFabricView({body,core,t,lang,readParts,isActive});
        }catch{if(isActive())body.textContent=t('previewUnavailable');}
        finally{loading=false;}
      });
      return {element,update:()=>mounted?.update(),settings:()=>mounted?.settings()};
    }
    function cutGeometryProject(title,parts){
      const project=core.emptyProject(title);
      if(parts.reduce((sum,part)=>sum+part.quantity,0)>core.limits.parts)throw Error('tooLarge');
      const gap=20,rowWidth=Math.max(2400,...parts.map(part=>core.size(part).width));
      let x=0,y=0,rowHeight=0;
      for(const part of parts){
        const {width,height}=core.size(part);
        for(let copy=0;copy<part.quantity;copy++){
          if(x&&x+width>rowWidth){x=0;y+=rowHeight+gap;rowHeight=0;}
          project.parts.push({...part,id:'cut-'+project.parts.length,x,y,quantity:1});
          x+=width+gap;rowHeight=Math.max(rowHeight,height);
        }
      }
      return project;
    }
    async function openCurvedSuite(opener){
      if(!beforeAction()||surface.querySelector('.cad-arc-workspace[open]'))return;
      const dialog=el('dialog','cad-sheet-dialog cad-arc-workspace');
      const title=el('h3','',t('arcSuite')),status=el('p','cad-status',t('catalogLoading'));
      title.id=prefix+'-arc-heading';dialog.setAttribute('aria-labelledby',title.id);status.setAttribute('role','status');
      const stop=btn('cancel',()=>dialog.close());
      dialog.append(title,status,stop);surface.append(dialog);dialog.showModal();
      let preview=null,redraw=0;
      dialog.addEventListener('close',()=>{
        cancelAnimationFrame(redraw);preview?.destroy();dialog.remove();
        if(opener?.getClientRects().length)opener.focus({preventScroll:true});
      },{once:true});
      try{
        const geometry=await import(new URL('cad-curved-suite.mjs?v=482',scriptBase));
        if(!dialog.open||!guard())return;
        const {curvedSuiteDefaults:defaults,buildCurvedSuite,fitCurvedRadius,curvedFloorPlan,recommendCurvedRoomFit,parseCurvedMeasure}=geometry;
        const kinds=[['three','arcThree',3],['two','arcTwo',2],['one','arcOne',1],['oneRight','arcOneRight',1]];
        const options=el('div','cad-arc-controls'),presentation=el('div','cad-arc-preview'),bar=el('div','cad-tools');
        const layout=el('div','cad-arc-body'),selectScope=field('seatingFamily',undefined,'select');
        selectScope.input.append(option('suite',t('arcAll')),...kinds.slice(0,3).map(([key,label])=>option(key,t(label))));
        selectScope.input.dataset.cadField='arcScope';
        const look=el('div','cad-sheet-settings'),groups=new Map();
        const boundedField=(key,value,min,max)=>{
          const result=field(key,value);
          result.input.required=true;result.input.inputMode='decimal';result.input.maxLength=30;
          result.input.dir='ltr';
          result.measure=()=>{
            try{
              const mm=parseCurvedMeasure(result.input.value);
              if(mm<min||mm>max)throw Error('arcInvalidDimensions');
              result.input.removeAttribute('aria-invalid');
              return mm;
            }catch(error){
              result.input.setAttribute('aria-invalid','true');
              throw error;
            }
          };
          return result;
        };
        for(const [key,label,seats] of kinds){
          const group=el('details','cad-seating-stock'),summary=el('summary','',t(label));
          const row=el('div','cad-sheet-settings');
          const width=boundedField('sofaWidth',defaults[key].width,630*seats,1350*seats);
          const depth=boundedField('sofaDepth',defaults[key].depth,730,2000);
          const radius=boundedField('arcRadius',defaults[key].radius,400,24000);
          for(const [name,item] of Object.entries({width,depth,radius}))
            item.input.dataset.cadField='arc-'+key+'-'+name;
          const fit=btn('arcFit',()=>{
            try{radius.input.value=fitCurvedRadius(width.measure(),depth.measure(),seats);draw();}
            catch(error){status.textContent=t(error.message);}
          });
          fit.dataset.arcFit=key;
          row.append(width.label,depth.label,radius.label);group.append(summary,row,fit);
          group.open=key==='three';group.dataset.arcUnit=key;groups.set(key,{group,summary,width,depth,radius});
          options.append(group);
        }
        const seat=boundedField('arcSeatHeight',defaults.seatHeight,370,550);
        const back=boundedField('arcBackHeight',defaults.backHeight,240,570);
        const foam=boundedField('seatFoam',defaults.seatFoam,80,170);
        const gap=boundedField('arcRoomGap',defaults.roomGap,250,1600);
        const orientation=field('arcRoomOrientation',undefined,'select');
        orientation.input.append(option('0',t('arcRoomAlong')),option('90',t('arcRoomQuarterTurn')));
        const chairs=field('arcChairSizes',undefined,'select');
        chairs.input.append(option('paired',t('arcChairsMatch')),option('independent',t('arcChairsSeparate')));
        options.insertBefore(chairs.label,groups.get('one').group);
        const pillows=field('throwPillowCount',undefined,'select'),fabric=field('seatingFabric',undefined,'select');
        const wood=field('timberChoice',undefined,'select');
        const fabricColor=field('arcCustomFabricColor',defaults.fabricColor,'color');
        const pillowColor=field('arcPillowColor',defaults.pillowColor,'color');
        for(let n=0;n<=4;n++)pillows.input.append(option(String(n),pretty(n)));
        for(const [value,label] of Object.entries({soft:'fabricSoftSand',woven:'fabricLinenOlive',boucle:'fabricBoucleCream',custom:'arcCustomFabric'}))
          fabric.input.append(option(value,t(label)));
        for(const name of ['turkish-walnut','american-walnut','oak'])wood.input.append(option(name,t('material_'+name)));
        pillows.input.value=String(defaults.pillows);
        look.append(seat.label,back.label,foam.label,pillows.label,pillowColor.label,fabric.label,fabricColor.label,wood.label,gap.label,orientation.label);
        options.prepend(selectScope.label,el('p','cad-muted',t('arcMeasureInput')));options.append(look,el('p','cad-muted',t('fabricPreviewNote')));
        const plan=svg('svg',{role:'img','aria-label':t('seatingTopView'),class:'cad-arc-plan'});
        const canvas=el('canvas','cad-seating-solid');canvas.tabIndex=0;canvas.hidden=true;
        canvas.setAttribute('aria-label',t('seatingOrbitKeys'));canvas.setAttribute('role','img');
        const metrics=el('p','cad-muted'),actions=el('div','cad-photo-actions');
        metrics.dir='ltr';
        const lifetime=new AbortController();
        dialog.addEventListener('close',()=>lifetime.abort(),{once:true});
        let model=null,lastPreview=null,mode=2,previewModule=null;
        const fitRoom=el('details','cad-seating-stock cad-arc-room-fit'),roomRow=el('div','cad-sheet-settings');
        const roomWidth=boundedField('arcFitRoomWidth',7200,1000,20000);
        const roomDepth=boundedField('arcFitRoomDepth',5400,1000,20000);
        const wallClearance=boundedField('arcFitWallClearance',300,0,1500);
        const roomResult=el('p','cad-status');roomResult.setAttribute('role','status');
        let proposal=null;
        const acceptFit=btn('arcFitUse',()=>{
          if(!proposal||!guard())return;
          const {settings:next}=proposal;
          for(const [key,unit] of groups){
            if(!next[key])continue;
            for(const name of ['width','depth','radius'])unit[name].input.value=String(next[key][name]);
          }
          gap.input.value=String(next.roomGap);
          orientation.input.value=String(next.layoutRotation);
          draw();
          roomResult.textContent=t('arcFitApplied');
        });
        acceptFit.hidden=true;
        function clearRoomFit(){proposal=null;acceptFit.hidden=true;roomResult.textContent='';}
        roomRow.append(roomWidth.label,roomDepth.label,wallClearance.label);
        const findFit=btn('arcFitFind',()=>{
          clearRoomFit();
          if(!model||!guard())return;
          try{
            const result=recommendCurvedRoomFit(settings(),{width:roomWidth.measure(),
              depth:roomDepth.measure(),clearance:wallClearance.measure()});
            const dimension=(width,depth)=>'\u2066'+pretty(width,0)+' × '+pretty(depth,0)+' mm\u2069';
            const area=dimension(result.occupiedWidth,result.occupiedDepth);
            const message=t({current:'arcFitCurrent',rotate:'arcFitRotate',spacing:'arcFitSpacing',compact:'arcFitCompact',unfit:'arcFitUnfit'}[result.kind]);
            const sizes=result.kind==='compact'?kinds.filter(([key])=>key!=='oneRight'||!result.settings.pairedChairs).map(([key,label])=>
              t(key==='one'&&!result.settings.pairedChairs?'arcOneLeft':label)+' '+dimension(result.settings[key].width,
                result.settings[key].depth)).join(' · '):'';
            roomResult.textContent=[message,area,sizes].filter(Boolean).join(' · ');
            if(result.fits&&result.kind!=='current'){
              proposal=result;acceptFit.hidden=false;
              roomResult.textContent+=' · '+t(result.settings.layoutRotation?'arcRoomQuarterTurn':'arcRoomAlong')
                +' · '+t('arcRoomGap')+' '+pretty(result.settings.roomGap,0);
            }
          }catch{roomResult.textContent=t('arcFitInvalid');}
          const offset=roomResult.getBoundingClientRect().bottom-options.getBoundingClientRect().bottom;
          if(offset>0)options.scrollTop+=offset+8;
        });
        const roomActions=el('div','cad-photo-actions');roomActions.append(findFit,acceptFit);
        fitRoom.append(el('summary','',t('arcFitRoom')),el('p','cad-muted',t('arcFitRoomMeasure')),roomRow,roomActions,roomResult);
        fitRoom.addEventListener('input',event=>{event.stopPropagation();clearRoomFit();});
        options.append(fitRoom);
        const fabricPanel=cushionFabricDetails(()=>model?.parts||[],()=>lifetime.signal.aborted);
        options.append(fabricPanel.element);
        function settings(){
          const scope=selectScope.input.value,pairedChairs=chairs.input.value==='paired';
          const activeUnits=[...groups].filter(([key])=>scope==='suite'?key!=='oneRight'||!pairedChairs:key===scope);
          const unit=Object.fromEntries(activeUnits.map(([key,fields])=>[key,Object.fromEntries(
            ['width','depth','radius'].map(name=>[name,fields[name].measure()]))]));
          return {...unit,scope,seatHeight:seat.measure(),backHeight:back.measure(),
            seatFoam:foam.measure(),roomGap:scope==='suite'?gap.measure():defaults.roomGap,layoutRotation:Number(orientation.input.value),
            pillows:Number(pillows.input.value),pairedChairs,
            fabric:fabric.input.value,fabricColor:fabricColor.input.value,pillowColor:pillowColor.input.value,finish:wood.input.value};
        }
        function draw(){
          cancelAnimationFrame(redraw);redraw=0;
          clearRoomFit();
          const full=selectScope.input.value==='suite',separate=full&&chairs.input.value==='independent';
          for(const [key,unit] of groups)unit.group.hidden=!full&&selectScope.input.value!==key||key==='oneRight'&&!separate;
          groups.get('one').summary.textContent=t(separate?'arcOneLeft':'arcOne');
          gap.label.hidden=chairs.label.hidden=orientation.label.hidden=fitRoom.hidden=!full;
          fabricColor.label.hidden=fabric.input.value!=='custom';
          pillowColor.label.hidden=pillows.input.value==='0';
          try{
            model=buildCurvedSuite(core,t,settings());
            const {polygons:outlines}=curvedFloorPlan(core,model.outlineParts);
            const {left,top,width,depth}=model.roomBounds;
            plan.setAttribute('viewBox',[left-50,top-50,width+100,depth+100].join(' '));
            plan.replaceChildren(...outlines.map(points=>svg('polygon',{points:points.map(pair=>pair.join(',')).join(' ')})));
            const angle=Object.values(model.units).map(unit=>pretty(unit.angle,1)+'°').join(' / ');
            lastPreview=model;metrics.dir='ltr';
            metrics.textContent=pretty(width,0)+' × '+pretty(depth,0)+' mm · '+angle;
            status.textContent='';
          }catch(error){
            model=null;
            if(lastPreview){
              metrics.textContent=t('arcLastValidPreview');
              metrics.dir=lang==='ar'?'rtl':'ltr';
            }else{
              plan.replaceChildren();metrics.textContent='';
            }
            studio.cancel();
            status.textContent=t(error.message==='arcInsufficientDepth'?'arcInsufficientDepth':'arcInvalidDimensions');
          }
          apply.disabled=!model||project.parts.length+model.parts.length>core.limits.parts;
          findFit.disabled=!model;
          save.disabled=exportFoam.disabled=booklet.disabled=!model;
          studio.button.disabled=studio.previewButton.disabled=!model;
          if(model&&apply.disabled)status.textContent=t('tooLarge');
          if(mode===3&&model)preview?.setParts(model.parts);
          fabricPanel.update();
        }
        async function show(next){
          mode=next;
          plan.toggleAttribute('hidden',next!==2);canvas.hidden=next!==3;
          topButton.setAttribute('aria-pressed',String(next===2));solidButton.setAttribute('aria-pressed',String(next===3));
          studio.button.hidden=studio.previewButton.hidden=next!==3;
          if(next===2){studio.cancel();return;}
          try{
            previewModule??=await import(new URL('cad-seating-preview.mjs?v=596',scriptBase));
            if(!dialog.open||!guard()||mode!==3||lifetime.signal.aborted)return;
            preview??=previewModule.createSeatingPreview({element:canvas,core});
            preview.setParts(lastPreview?.parts||[]);
          }catch{if(dialog.open)status.textContent=t('previewUnavailable');}
        }
        const topButton=btn('seatingTopView',()=>show(2)),solidButton=btn('seatingPreview3',()=>show(3));
        const studio=studioImageControl((output,signal,onProgress)=>output.seatingImage(preview.catalogScene(),signal,onProgress),
          ()=>dialog.open&&mode===3&&!!preview&&!!model&&guard(),()=>t('arcSuite'),status);
        const apply=btn('apply',()=>{
          if(!guard())return;
          draw();
          if(model&&insertTemplate('arcSuite',undefined,model.parts))dialog.close();
        },{primary:true});
        function saveDraft(foamOnly){
          if(!guard())return;
          draw();
          if(!model)return;
          try{
            const data=foamOnly?core.exportDxf(cutGeometryProject(t('arcSuite'),model.parts.filter(part=>part.finish==='foam'))):
              core.exportProject({...core.emptyProject(t('arcSuite')),parts:model.parts});
            const url=URL.createObjectURL(new Blob([data],{type:foamOnly?'application/dxf':'application/json'}));
            const link=el('a');link.href=url;link.download=foamOnly?'Orbit-cushions.dxf':'Orbit.markcad.json';dialog.append(link);
            try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
          }catch{status.textContent=t('tooLarge');}
        }
        const save=btn('arcSaveModel',()=>saveDraft(false)),exportFoam=btn('arcFoamDxf',()=>saveDraft(true));
        let openingBooklet=false;
        const booklet=btn('arcBooklet',async()=>{
          if(openingBooklet||!guard())return;
          draw();
          if(!model)return;
          const captured=model,values=settings(),owner=epoch;
          const parts=new Map();
          for(const part of captured.parts.filter(part=>part.finish==='foam')){
            const key=JSON.stringify([part.name,core.partVertices(part),part.thickness,part.material]);
            const row=parts.get(key);
            if(row)row.quantity+=part.quantity;
            else parts.set(key,{...part});
          }
          const summary=[];
          const measurements=value=>lang==='ar'?'\u2066'+value+'\u2069':value;
          for(const [kind,label] of kinds){
            const unit=captured.units[kind];
            if(!unit)continue;
            const count=kind==='one'&&values.scope==='suite'&&values.pairedChairs?2:1;
            summary.push(t(kind==='one'&&captured.units.oneRight?'arcOneLeft':label)+' × '+pretty(count,0)+' · '
              +measurements(pretty(unit.width,0)+' × '+pretty(unit.depth,0)+' mm')+' · '
              +t('arcRadius')+' '+pretty(unit.radius,0));
          }
          summary.push(t('arcSeatHeight')+' '+pretty(values.seatHeight,0)+' · '+t('arcBackHeight')+' '+pretty(values.backHeight,0));
          const fabricCaption=fabric.input.selectedOptions[0].textContent+(values.fabric==='custom'?' '+measurements(values.fabricColor):'');
          const pillowCaption=values.pillows>0?t('arcPillowColor')+' '+measurements(values.pillowColor):'';
          summary.push([fabricCaption,pillowCaption,wood.input.selectedOptions[0].textContent].filter(Boolean).join(' · '));
          const bookletModel={name:t('arcSuite'),parts:[...parts.values()],summary,
            plan:{...captured.roomBounds,polygons:curvedFloorPlan(core,captured.outlineParts).polygons},
            assembly:['arcWorkshopFrame','arcWorkshopFoam','arcWorkshopFabric','arcWorkshopFinish'].map(t)};
          const active=()=>dialog.open&&dialog.isConnected&&owner===epoch&&guard()&&!lifetime.signal.aborted;
          const bytes=(name,content,type)=>({name,blob:new Blob([content],{type})});
          let fabricSpec;
          try{fabricSpec=fabricPanel.settings();}catch{fabricSpec=null;}
          async function archive(pdf){
            const [{buildCushionFabricOrder,cushionFabricCsv}]=await Promise.all([
              import(new URL('cad-cushion-fabric-view.mjs?v=478',scriptBase)),
              root.WFFileCore?Promise.resolve():import('./modules/files/core.js?v=1')
            ]);
            if(!active())throw Error('scope');
            const title=t('arcSuite'),foam=captured.parts.filter(part=>part.finish==='foam');
            const entries=[
              bytes('Orbit.markcad.json',core.exportProject({...core.emptyProject(title),parts:captured.parts}),'application/json'),
              bytes('Orbit-cushions.dxf',core.exportDxf(cutGeometryProject(title,foam)),'application/dxf'),
              {name:'Orbit-workshop.pdf',blob:pdf}
            ];
            try{
              if(fabricSpec===null)throw Error('arcInvalidDimensions');
              const csv=cushionFabricCsv(buildCushionFabricOrder(foam,core,fabricSpec),t);
              entries.push(bytes('Orbit-fabric.csv',csv,'text/csv;charset=utf-8'));
            }catch(error){
              const reason=t(error.message==='cushionFabricTooWide'?'cushionFabricTooWide':'arcInvalidDimensions');
              entries.push(bytes('Orbit-fabric-review.txt',t('arcArchiveFabricReview')+'\n'+reason,'text/plain;charset=utf-8'));
            }
            const blob=await root.WFFileCore.zip(entries);
            return {blob,name:'Orbit-workshop.zip'};
          }
          openingBooklet=true;
          try{
            const {openBooklet}=await import('./modules/cad/model-booklet.mjs?v=478');
            if(active()&&model===captured)openBooklet({model:bookletModel,lang,size:core.size,host:dialog,active,archive});
          }catch{if(active())status.textContent=t('previewUnavailable');}
          finally{openingBooklet=false;}
        });
        options.addEventListener('input',event=>{
          if(!event.target.matches('[data-cad-field]'))return;
          if(event.target===selectScope.input){
            if(groups.has(selectScope.input.value))groups.get(selectScope.input.value).group.open=true;
            draw();
          }else if(event.target===chairs.input){
            if(chairs.input.value==='independent')groups.get('oneRight').group.open=true;
            draw();
          }else if(!redraw)redraw=requestAnimationFrame(draw);
        });
        bar.append(topButton,solidButton,studio.previewButton,studio.button);
        presentation.append(bar,plan,canvas,metrics);layout.append(presentation,options);
        actions.append(apply,save,exportFoam,booklet,stop);
        dialog.replaceChildren(title,el('p','cad-muted',t('arcReview')),layout,status,actions);
        dialog.addEventListener('close',()=>studio.cancel(),{once:true});
        rememberForm(dialog,'arcSuite',actions);
        draw();show(2);
      }catch{if(dialog.open){status.textContent=t('previewUnavailable');}}
    }
    async function openArcPackage(trigger,saved,notice,source,initialPanel){
      if(!beforeAction()||trigger?.disabled||arcPage||arcOpening)return;
      arcOpening=true;
      const owner=epoch,container=surface;
      const lockTrigger=trigger?.matches('button,select');
      if(lockTrigger)trigger.disabled=true;
      try{
        const {openArc01}=await import(new URL('cad-arc01.mjs?v=763',scriptBase));
        await openArc01({host:container,trigger,language:lang,saved,initialPanel,icon,
          base:new URL('workshop-models/MUATAZ-ARC-01/',scriptBase),
          allowed:()=>alive&&owner===epoch&&surface===container&&guard(),
          onEnter:page=>{source?.pause();arcPage=page;if(lockTrigger)trigger.disabled=false;},
          onHome:()=>{
            if(!alive||owner!==epoch||surface!==container||!guard())return;
            endSeatingSession(true);leaveHomeCategory?.();
            const drawer=surface.querySelector('.cad-command-drawer[open]');if(drawer)drawer.open=false;
            const home=surface.querySelector('.cad-empty:not([hidden]) .cad-category-card');
            (home||board).focus({preventScroll:true});
          },
          onLeave:restore=>{arcPage=null;if(restore&&alive&&owner===epoch&&surface===container)source?.resume();},
          labels:{close:t('closeToolPanel'),stages:t('seatingStages'),prototype:t('arc01Prototype'),
            package:t('arc01Package'),guide:t('arc01Guide'),image:t('arc01Image'),view:t('arc01View'),
            openPackage:t('arc01OpenPackage'),invalidPackage:t('arc01InvalidPackage'),
            edit:t('arc01EditProject'),invalidProject:t('invalidProject')}});
      }catch{if(guard()&&owner===epoch){if(notice)notice.textContent=t('previewUnavailable');else msg('previewUnavailable');}}
      finally{arcOpening=false;if(lockTrigger)trigger.disabled=false;}
    }
    function configureSofaSet(){
      if(!beforeAction())return;
      const dialog=el('dialog','cad-sheet-dialog cad-sofa-set'),heading=el('h3','',t('sofaSet'));
      heading.id=prefix+'-sofa-set-title';dialog.setAttribute('aria-labelledby',heading.id);
      const preset=field('setPreset',undefined,'select'),layout=field('setLayout',undefined,'select'),gap=field('setGap',600,'number');
      for(const key of core.sofaSetPresets)preset.input.append(option(key,key==='1'?t('bergere'):[...key].join(' + ')));
      const arrangements={facing:'setFacing',line:'setLine',cornerLeft:'setCornerLeft',cornerRight:'setCornerRight',horseshoe:'setHorseshoe'};
      for(const [key,label] of Object.entries(arrangements))layout.input.append(option(key,t(label)));
      const seatSupport=field('seatSupport',undefined,'select');
      seatSupport.input.append(option('plywood',t('plywoodStock')),option('webbing',t('elasticWebbing')));
      const settings=el('div','cad-sheet-settings'),rows=el('div');settings.append(preset.label,layout.label,gap.label,seatSupport.label);
      const guide=el('details','cad-seating-stock'),guideBody=el('div');
      guide.dataset.setGuide='';guide.append(el('summary','',({ar:'دليل تصنيع الطقم',en:'Set production guide',tr:'Takım üretim kılavuzu',fr:'Gamme de fabrication du salon',ru:'Маршрут изготовления комплекта'})[lang]),guideBody);
      let guideModule=null,loadingGuide=null;
      guide.addEventListener('toggle',async()=>{
        if(!guide.open||!dialog.open||!guard())return;
        try{
          loadingGuide??=import(new URL('cad-sofa-production-guide.mjs?v=524',scriptBase));
          guideModule=await loadingGuide;
          if(guide.open&&dialog.open&&guard())preview();
        }catch{loadingGuide=null;guideBody.textContent=t('catalogLoadError');}
      });
      const widthFor=n=>n===1?880:600*n+300;
      const units=[3,3,2,1].map((seats,index)=>{
        const group=el('fieldset'),grid=el('div','cad-sheet-settings'),legend=el('legend');
        const name=field('unitName',t('sofaUnit')+' '+(index+1)),width=field('sofaWidth',widthFor(seats),'number'),
          depth=field('sofaDepth',seats===1?800:880,'number'),back=field('backCushionHeight',420,'number');
        name.input.maxLength=80;group.append(legend,grid);grid.append(name.label,width.label,depth.label,back.label);rows.append(group);
        return {name,width,depth,back,legend,seats,group};
      });
      const read=()=>({preset:preset.input.value,seatSupport:seatSupport.input.value,layout:layout.input.value,gap:gap.input.valueAsNumber,
        units:units.slice(0,preset.input.value.length).map(({name,width,depth,back})=>({name:name.input.value.trim(),width:width.input.valueAsNumber,
          depth:depth.input.valueAsNumber,backCushionHeight:back.input.valueAsNumber}))});
      const drawing=svg('svg',{role:'img','aria-label':t('setLayout'),'data-set-preview':'',width:'100%',height:'144'});
      const status=el('output','cad-status'),actions=el('div','cad-photo-actions');status.setAttribute('aria-live','polite');
      const apply=btn('apply',()=>{if(insertTemplate('sofaSet',read())){finishSeating(dialog);previewSelectedPart(3);}},{primary:true});
      function preview(){
        drawing.replaceChildren();
        const counts=[...preset.input.value].map(Number);
        units.forEach((unit,i)=>{
          unit.group.hidden=i>=counts.length;
          unit.group.disabled=unit.group.hidden;
          if(unit.group.hidden)return;
          if(unit.seats!==counts[i]){
            if(unit.width.input.valueAsNumber===widthFor(unit.seats))unit.width.input.value=widthFor(counts[i]);
            if(unit.depth.input.valueAsNumber===(unit.seats===1?800:880))unit.depth.input.value=counts[i]===1?800:880;
          }
          unit.seats=counts[i];unit.legend.textContent=(i+1)+' · '+(counts[i]===1?t('bergere'):t('sofaSeats')+' '+counts[i]);
        });
        try{
          const spec=read(),pieces=core.template('sofaSet',t,spec),bounds=[Infinity,Infinity,-Infinity,-Infinity];
          if(guide.open&&guideModule)guideModule.renderSofaProductionGuide(guideBody,pieces,lang,core);
          spec.units.forEach((unit,i)=>{
            const pads=pieces.filter(p=>p.furnitureUnit.id==='unit-'+i&&p.id.includes('-seatPad-'));
            for(const pad of pads){
              const [x,y]=pad.pose.origin,angle=pad.pose.rotation[2];
              const radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
              for(const [u,v] of [[0,0],[pad.width,0],[0,pad.height],[pad.width,pad.height]]){
                const px=x+u*cos-v*sin,py=y+u*sin+v*cos;
                bounds[0]=Math.min(bounds[0],px);bounds[1]=Math.min(bounds[1],py);
                bounds[2]=Math.max(bounds[2],px);bounds[3]=Math.max(bounds[3],py);
              }
              drawing.append(svg('rect',{x:0,y:0,width:pad.width,height:pad.height,rx:25,
                transform:'translate('+x+' '+y+') rotate('+angle+')',fill:['#655043','#8a6951','#678176','#465e64'][i]}));
            }
          });
          drawing.setAttribute('viewBox',[bounds[0]-30,bounds[1]-30,bounds[2]-bounds[0]+60,bounds[3]-bounds[1]+60].join(' '));
          status.textContent=t('sofaSeats')+' '+counts.join(' + ')+' · '+t('parts')+' '+pieces.length;apply.disabled=false;
        }catch(error){guideBody.replaceChildren();status.textContent=t(error.message||'badGeometry');apply.disabled=true;}
      }
      actions.append(apply,roomArControl(()=>core.template('sofaSet',t,read()),status),assemblyVideoControl(()=>core.template('sofaSet',t,read()),status),btn('cancel',()=>finishSeating(dialog)));const fields=el('div','cad-set-scroll');const fitTools=el('details'),fitFields=el('div','cad-sheet-settings'),fitNote=el('output','cad-status');
      fitNote.setAttribute('aria-live','polite');
      const freeWidth=field('roomClearWidth','','number'),freeDepth=field('roomClearDepth','','number');
      for(const field of [freeWidth,freeDepth]){field.input.min='1';field.input.step='any';fitFields.append(field.label);}
      const fitButton=btn('fitArrangement',async()=>{
        const owner=epoch;
        try{
          const {seatingFootprint}=await import(new URL('cad-room-ar.mjs?v=499',scriptBase));
          if(!dialog.open||owner!==epoch||!guard())return;
          const width=freeWidth.input.valueAsNumber,depth=freeDepth.input.valueAsNumber;
          if(!(width>0&&depth>0)){fitNote.textContent=t('badGeometry');return;}
          const spec=read();
          const results=new Map(Object.keys(arrangements).map(candidate=>{
            const size=seatingFootprint(core.template('sofaSet',t,{...spec,layout:candidate}),core);
            return [candidate,{...size,fits:size.width<=width+1e-6&&size.depth<=depth+1e-6}];
          }));
          const suggested=[spec.layout,...results.keys()].find(candidate=>results.get(candidate).fits);
          if(suggested){layout.input.value=suggested;preview();}
          for(const item of layout.input.options){
            const result=results.get(item.value);
            item.textContent=t(arrangements[item.value])+' · '+pretty(result.width,0)+' × '+pretty(result.depth,0)+' · '+t(result.fits?'setFits':'setTooLarge');
          }
          const selected=results.get(layout.input.value);
          fitNote.textContent=suggested?t(arrangements[suggested])+' · '+t('roomFitSize')+' '+pretty(selected.width,1)+' × '+pretty(selected.depth,1):t('roomFitNone');
        }catch(e){if(dialog.open&&owner===epoch)fitNote.textContent=copy[lang][e.message]||t('badGeometry');}
      });
      dialog.addEventListener('input',event=>{
        fitNote.textContent='';
        if(event.target===layout.input)return;
        for(const item of layout.input.options)item.textContent=t(arrangements[item.value]);
      });
      fitTools.append(el('summary','',t('roomFitTools')),fitFields,fitButton,fitNote);
      const catalogPdf=el('button','cad-button',({ar:'كتالوج التصنيع PDF',en:'Production catalog (PDF)',tr:'Üretim kataloğu (PDF)',fr:'Catalogue de fabrication (PDF)',ru:'Производственный каталог (PDF)'})[lang]);catalogPdf.type='button';catalogPdf.dataset.setPdf='';
      catalogPdf.onclick=async()=>{
        if(!dialog.open||!guard())return;
        const owner=epoch;const active=()=>dialog.open&&owner===epoch&&guard();
        try{
          const {openSofaProductionPdf}=await import(new URL('cad-sofa-production-pdf.mjs?v=524',scriptBase));
          if(active()){
            const spec=read(),name=({ar:'طقم كنب',en:'Sofa set',tr:'Koltuk takımı',fr:'Salon',ru:'Комплект мебели'})[lang]+' · '+[...spec.preset].join(' + ');
            openSofaProductionPdf({project:{...core.emptyProject(name),parts:core.template('sofaSet',t,spec)},lang,core,host:dialog,active});
          }
        }catch(e){if(active())status.textContent=t(e.message==='badGeometry'?'badGeometry':'catalogLoadError');}
      };
      fields.append(drawing,settings,fitTools,guide,catalogPdf,rows);
      const header=el('header','cad-seating-header');header.append(heading);
      const previousFamily=seatingPicker(dialog,'sofaSet',header,{resume:preview});
      dialog.append(header,fields,status,actions);dialog.addEventListener('input',event=>{if(!fitTools.contains(event.target))preview();});
      surface.append(dialog);
      rememberForm(dialog,'sofaSet',actions,{previousView:previousFamily});preview();dialog.showModal();
    }
    function configureNestingSet(){
      if(!beforeAction())return;
      const dialog=el('dialog','cad-sheet-dialog cad-nesting-set'),heading=el('h3','',t('nestingSet'));
      heading.id=prefix+'-nesting-title';dialog.setAttribute('aria-labelledby',heading.id);
      const thickness=field('photoThickness',18,'number'),layout=field('setLayout',undefined,'select'),gap=field('setGap',100,'number');
      layout.input.append(option('nested',t('setNested')),option('separate',t('setSeparate')));
      const settings=el('div','cad-sheet-settings');settings.append(layout.label,thickness.label,gap.label);
      const rows=el('div'),defaults=[[580,430,550],[495,390,500],[410,350,450]],names=['setLarge','setMiddle','setSmall'];
      const inputs=defaults.map((dims,i)=>{
        const group=el('fieldset'),legend=el('legend','',t(names[i])),grid=el('div','cad-sheet-settings');
        const name=field('setUnitName',t(names[i]));name.input.maxLength=80;
        const fields=['sofaWidth','sofaDepth','tableHeight'].map((key,axis)=>field(key,dims[axis],'number'));
        grid.append(name.label,...fields.map(f=>f.label));group.append(legend,grid);rows.append(group);
        return {name,fields};
      });
      const read=()=>({thickness:thickness.input.valueAsNumber,layout:layout.input.value,gap:gap.input.disabled?100:gap.input.valueAsNumber,
        tables:inputs.map(({name,fields})=>({name:name.input.value.trim(),width:fields[0].input.valueAsNumber,
          depth:fields[1].input.valueAsNumber,height:fields[2].input.valueAsNumber}))});
      const drawing=svg('svg',{role:'img','aria-label':t('setFront'),'data-set-preview':'',width:'100%',height:'126'});
      const state=el('output','cad-status'),actions=el('div','cad-photo-actions');state.setAttribute('aria-live','polite');
      const apply=btn('apply',()=>{if(insertTemplate('nestingSet',read())){dialog.close();previewSelectedPart(3);}},{primary:true});
      const thumbnail=furnitureThumbnail('nestingSet',true);
      function preview(){
        thumbnail.draw(null);
        gap.input.disabled=layout.input.value==='nested';drawing.replaceChildren();
        try{
          const spec=read(),pieces=core.template('nestingSet',t,spec);thumbnail.draw(pieces);
          const right=Math.max(...pieces.map(p=>core.assemblyXRange(p)[1])),height=spec.tables[0].height;
          drawing.setAttribute('viewBox',[-12,-height-12,right+24,height+24].join(' '));
          for(const [i,part] of pieces.entries()){
            const [x,end]=core.assemblyXRange(part),z=part.pose.origin[2],h=i%3===0?part.thickness:part.height;
            drawing.append(svg('rect',{x,y:-z-h,width:end-x,height:h,fill:['#654a38','#947456','#c1a37f'][Math.floor(i/3)]}));
          }
          state.textContent=t('setFront')+' · '+pieces.length+' '+t('parts');apply.disabled=false;
        }catch(error){state.textContent=t(error.code||error.message||'badGeometry');apply.disabled=true;}
      }
      actions.append(apply,roomArControl(()=>core.template('nestingSet',t,read()),state),btn('cancel',()=>dialog.close()));const fields=el('div','cad-set-scroll');fields.append(thumbnail.figure,drawing,settings,rows);
      dialog.append(heading,categoryCommand(dialog,'tables',selectDesignChoice,t('nestingSet')).host,fields,state,actions);dialog.addEventListener('input',preview);
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});surface.append(dialog);
      rememberForm(dialog,'nestingSet',actions);preview();dialog.showModal();
    }
    function configureTable(key,requested={}){
      if(!beforeAction())return;
      const side=key==='sideTable',dialog=el('dialog','cad-sheet-dialog cad-sofa-dialog cad-seating-workbench cad-table-workbench');
      const heading=el('h3','',t(key));heading.id=prefix+'-table-heading';
      dialog.setAttribute('aria-labelledby',heading.id);
      const settings=el('div','cad-sheet-settings'),inputs={};
      const stock=el('details','cad-seating-stock'),stockFields=el('div','cad-sheet-settings');
      stock.append(el('summary','',t('tableBaseSettings')),stockFields);
      const defaults={width:side?500:1100,depth:side?460:550,height:side?520:420,thickness:24,radius:60,supportSize:55,inset:0,shelfHeight:140};
      const labels={width:'sofaWidth',depth:'sofaDepth',height:'tableHeight',thickness:'photoThickness',radius:'armRadius',supportSize:'tableSupportSize',inset:'tableInset',shelfHeight:'tableShelfHeight'};
      for(const [name,value] of Object.entries(defaults)){
        inputs[name]=field(labels[name],value,'number');
        (['supportSize','inset','shelfHeight'].includes(name)?stockFields:settings).append(inputs[name].label);
      }
      const shape=field('tableProfile',undefined,'select'),finish=field('previewMaterial',undefined,'select');
      for(const key of ['panel','rounded','circle'])shape.input.append(option(key,t(key)));
      for(const key of ['turkish-walnut','american-walnut','oak','plywood'])finish.input.append(option(key,t('material_'+key)));
      shape.input.value=side?'circle':'rounded';
      const baseStyle=field('tableBaseStyle',undefined,'select'),baseFinish=field('tableBaseFinish',undefined,'select');
      baseStyle.input.append(option('legs',t('tableFourLegs')),option('panels',t('tablePanelBase')));
      baseFinish.input.append(option('',t('sameAsTableTop')),...Array.from(finish.input.options,entry=>option(entry.value,entry.textContent)));
      const shelf=field('tableShelf',undefined,'select');
      shelf.input.append(option('off',t('tableNoShelf')),option('on',t('tableShelf')));
      stockFields.prepend(baseStyle.label,baseFinish.label,shelf.label);
      const preset=field('tablePresets',undefined,'select');
      const recipes={
        compact:{width:520,depth:520,height:500,shape:'circle',baseStyle:'legs',supportSize:50},
        lounge:{width:1100,depth:580,height:390,shape:'rounded',radius:110,baseStyle:'legs',supportSize:55},
        storage:{width:1050,depth:540,height:440,shape:'panel',baseStyle:'panels',supportSize:24,shelf:true}
      };
      preset.input.append(option('',t('chooseTablePreset')));
      for(const key of Object.keys(recipes))preset.input.append(option(key,t('tablePreset_'+key)));

      const figure=el('figure','cad-sofa-figure'),drawing=svg('svg',{viewBox:'0 0 460 230',role:'img','aria-label':t('tablePlan')});
      drawing.classList.add('cad-table-plan');const caption=el('figcaption','cad-muted');
      const thumbnail=furnitureThumbnail(key,true);figure.append(thumbnail.figure,caption,drawing);
      const list=el('ul','cad-sofa-cut-list'),details=el('details','cad-seating-stock'),status=el('p','cad-status');
      status.setAttribute('role','status');details.append(el('summary','',t('cutSchedule')),list);
      const spec=()=>({...Object.fromEntries(Object.entries(inputs).map(([key,value])=>[key,value.input.valueAsNumber])),
        shape:shape.input.value,finish:finish.input.value,baseFinish:baseFinish.input.value||undefined,
        baseStyle:baseStyle.input.value,shelf:shelf.input.value==='on'});
      function setSpec(values){
        for(const [name,control] of Object.entries(inputs))control.input.value=values[name];
        shape.input.value=values.shape;finish.input.value=values.finish;
        baseStyle.input.value=values.baseStyle;baseFinish.input.value=values.baseFinish||'';
        shelf.input.value=values.shelf?'on':'off';
      }
      const defaultSpec={...defaults,shape:side?'circle':'rounded',finish:'turkish-walnut',baseStyle:'legs',shelf:false};
      let lastBase='legs';
      baseStyle.input.addEventListener('change',()=>{
        if(baseStyle.input.value===lastBase)return;
        inputs.supportSize.input.value=baseStyle.input.value==='legs'?55:24;
        if(baseStyle.input.value==='legs')shelf.input.value='off';
        lastBase=baseStyle.input.value;refresh();
      });
      preset.input.onchange=()=>{
        const recipe=recipes[preset.input.value];if(!recipe)return;
        setSpec({...defaultSpec,...recipe});lastBase=baseStyle.input.value;refresh();preset.input.value='';
      };
      const roomPreset=btn('tableAutoFit',()=>{
        const current=spec();
        if(!Number.isFinite(current.width)||!Number.isFinite(current.height))return;
        inputs.inset.input.value=0;
        if(current.shape==='rounded')inputs.radius.input.value=Math.round(Math.min(current.width,current.depth)*.16);
        if(current.shelf)inputs.shelfHeight.input.value=Math.max(45,Math.round((current.height-current.thickness)*.35));
        refresh();
      });
      const add=btn('applySeating3d',()=>{
        if(insertTemplate(key,spec())){dialog.close();previewSelectedPart(3);}
      },{primary:true});
      const exportTable=btn('exportDxf',()=>{
        try{
          const model=core.emptyProject(t(key));model.parts=core.template(key,t,spec());
          const url=URL.createObjectURL(new Blob([core.exportDxf(model)],{type:'application/dxf'})),link=el('a');
          link.href=url;link.download=key+'-cuts.dxf';dialog.append(link);
          try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
        }catch{status.textContent=t('tableDimensionsInvalid');}
      });
      function downloadTable(text,extension,type){
        const link=el('a'),url=URL.createObjectURL(new Blob([text],{type}));link.href=url;
        link.download=key+extension;dialog.append(link);
        try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
      }
      const exportCsv=btn('exportCutsCsv',()=>{
        const parts=core.template(key,t,spec());
        const rows=[['Part','Material','Shape','Width (mm)','Depth (mm)','Thickness (mm)','Radius (mm)'],
          ...parts.map(p=>{const size=core.size(p);return [p.name,p.material,p.type,size.width,size.height,p.thickness,p.radius??''];})];
        downloadTable('\uFEFF'+rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n','-cuts.csv','text/csv;charset=utf-8');
      });
      const saveTable=btn('saveSeatingTemplate',()=>downloadTable(JSON.stringify({format:'markcad-table',version:1,key,dimensions:spec()},null,2),
        '.markcad-table.json','application/json'));
      const load=el('input');load.type='file';load.accept='.json';load.hidden=true;
      load.onchange=async()=>{
        const file=load.files?.[0];load.value='';
        if(!file||file.size>4096||!guard())return;
        try{
          const stored=JSON.parse(await file.text());
          if(!dialog.open||!guard())return;
          if(stored.format!=='markcad-table'||stored.version!==1||stored.key!==key)throw Error();
          const candidate={...defaultSpec,...stored.dimensions};
          core.template(key,t,candidate);
          setSpec(candidate);lastBase=baseStyle.input.value;refresh();
        }catch{if(dialog.open&&guard())status.textContent=t('invalidSeatingTemplate');}
      };
      const fileTools=el('div','cad-sheet-controls');fileTools.append(saveTable,btn('openSeatingTemplate',()=>load.click()),load);
      const cutTools=el('div','cad-sheet-controls');cutTools.append(exportTable,exportCsv);details.append(cutTools);
      const metrics=el('p','cad-muted');
      const views=el('div','cad-sheet-controls');
      const viewOptions={tableBothViews:'0 0 460 230',tablePlanOnly:'0 0 460 177',tableElevation:'0 177 460 53'};
      for(const [name,viewBox] of Object.entries(viewOptions)){
        const button=btn(name,()=>{
          drawing.setAttribute('viewBox',viewBox);
          for(const child of views.children)child.setAttribute('aria-pressed',String(child===button));
        });
        button.setAttribute('aria-pressed',String(name==='tableBothViews'));views.append(button);
      }
      function refresh(){
        const dimensions=spec();
        inputs.width.label.firstElementChild.textContent=t(dimensions.shape==='circle'?'diameter':'sofaWidth');
        inputs.depth.label.hidden=dimensions.shape==='circle';
        inputs.radius.label.hidden=dimensions.shape!=='rounded';
        shelf.label.hidden=dimensions.baseStyle!=='panels';
        inputs.shelfHeight.label.hidden=!dimensions.shelf||shelf.label.hidden;
        thumbnail.draw(null);drawing.replaceChildren();list.replaceChildren();caption.textContent='';metrics.textContent='';
        try{
          const parts=core.template(key,t,dimensions);thumbnail.draw(parts);const top=parts[0],{width,height:depth}=core.size(top);
          const shelfPart=parts.find(p=>p.id==='tableShelf');
          const legs=parts.slice(1).filter(p=>p!==shelfPart);
          const scale=Math.min(400/width,145/depth);
          const x=(460-width*scale)/2,y=(176-depth*scale)/2;
          const color={oak:'#bf9969','turkish-walnut':'#8a633e','american-walnut':'#715040',plywood:'#d5b98b'}[dimensions.finish];
          drawing.append(svg('rect',{x,y,width:width*scale,height:depth*scale,
            rx:(top.diameter?top.diameter/2:top.radius||0)*scale,fill:color,'data-table-top':''}));
          for(const part of legs){
            const support=core.tableSupportBounds(part);
            drawing.append(svg('rect',{x:x+support.x*scale,y:y+support.y*scale,width:support.width*scale,height:support.depth*scale,
              rx:2,fill:'none',stroke:'white','stroke-dasharray':'2 2','data-table-support':''}));
          }
          const frontScale=Math.min(400/width,43/dimensions.height),ground=225,frontX=(460-width*frontScale)/2;
          drawing.append(svg('path',{d:'M'+frontX+' '+ground+'h'+width*frontScale,stroke:'currentColor',opacity:.25}));
          drawing.append(svg('rect',{x:frontX,y:ground-dimensions.height*frontScale,width:width*frontScale,height:top.thickness*frontScale,fill:color}));
          const baseColor={oak:'#bf9969','turkish-walnut':'#8a633e','american-walnut':'#715040',plywood:'#d5b98b'}[dimensions.baseFinish||dimensions.finish];
          const drawn=new Set();
          for(const leg of legs){
            const support=core.tableSupportBounds(leg);
            if(drawn.has(support.x))continue;drawn.add(support.x);
            drawing.append(svg('rect',{x:frontX+support.x*frontScale,y:ground-support.height*frontScale,width:support.width*frontScale,
              height:support.height*frontScale,fill:baseColor}));
          }
          if(shelfPart){
            drawing.append(svg('rect',{x:frontX+shelfPart.pose.origin[0]*frontScale,y:ground-(shelfPart.pose.origin[2]+shelfPart.thickness)*frontScale,
              width:shelfPart.width*frontScale,height:shelfPart.thickness*frontScale,fill:baseColor,'data-table-shelf':''}));
          }
          const area=parts.reduce((sum,p)=>sum+core.area(p),0);
          metrics.textContent=t('tableMaterialArea')+' · '+pretty(area/1e6,3)+' m² · '+t('tablePartCount')+' '+pretty(parts.length);
          caption.textContent=[width,depth,dimensions.height].map(n=>pretty(n)).join(' × ')+' mm';
          const groups=[[top,1],[legs[0],legs.length]];
          if(shelfPart)groups.push([shelfPart,1]);
          for(const [part,quantity] of groups){
            const size=core.size(part);
            list.append(el('li','cad-sofa-cut-row',quantity+' × '+part.name+' · '+[size.width,size.height,part.thickness].map(n=>pretty(n)).join(' × ')+' mm'));
          }
          exportTable.disabled=exportCsv.disabled=saveTable.disabled=false;
          add.disabled=project.parts.length+parts.length>core.limits.parts;
          status.textContent=add.disabled?t('tooLarge'):'';
        }catch(error){status.textContent=t(['tableSupportFit','tableShelfFit'].includes(error.message)?error.message:'tableDimensionsInvalid');add.disabled=exportTable.disabled=exportCsv.disabled=saveTable.disabled=true;}
      }
      const instruction=field('tableInstruction',undefined,'textarea');
      instruction.input.rows=3;instruction.input.maxLength=500;
      instruction.input.placeholder=t('tableInstructionExample');
      let recognizer=null;
      const speech=btn('dictateSeating',()=>{
        if(recognizer){recognizer.stop();return;}
        const Recognition=root.SpeechRecognition||root.webkitSpeechRecognition;
        if(!Recognition)return;
        const session=new Recognition();recognizer=session;
        session.lang=dictationLocales[lang];session.interimResults=false;
        session.onresult=event=>{
          const line=event.results?.[0]?.[0]?.transcript;
          if(dialog.open&&guard()&&typeof line==='string')instruction.input.value=line.slice(0,500);
        };
        session.onerror=()=>{if(dialog.open&&guard())status.textContent=t('seatingVoiceUnavailable');};
        session.onend=()=>{recognizer=null;speech.setAttribute('aria-pressed','false');};
        try{session.start();speech.setAttribute('aria-pressed','true');}
        catch{recognizer=null;status.textContent=t('seatingVoiceUnavailable');}
      });
      speech.hidden=!(root.SpeechRecognition||root.webkitSpeechRecognition);
      speech.setAttribute('aria-pressed','false');
      dialog.addEventListener('close',()=>recognizer?.abort(),{once:true});
      const readCommand=btn('tableInterpret',()=>{
        try{
          const patch=core.tableCommand(instruction.input.value),current=spec();
          const supportSize=patch.baseStyle&&patch.baseStyle!==current.baseStyle?(patch.baseStyle==='legs'?55:24):current.supportSize;
          const proposed={...current,...patch,supportSize};
          if(patch.baseStyle==='legs'&&patch.shelf===undefined)proposed.shelf=false;
          core.template(key,t,proposed);
          setSpec(proposed);lastBase=baseStyle.input.value;refresh();
        }catch(error){
          const known=['tableSupportFit','tableShelfFit','invalidTableCommand','conflictingTableCommand'];
          status.textContent=t(known.includes(error.message)?error.message:'tableDimensionsInvalid');
        }
      });
      const command=el('details','cad-seating-stock'),commandActions=el('div','cad-sheet-controls');
      commandActions.append(speech,readCommand);
      command.classList.add('cad-written-workbench');command.append(el('summary','',t('designCommand')),instruction.label,commandActions);
      const guidance=el('details','cad-seating-stock'),guideInputs=el('div','cad-sheet-settings');
      const guideFields={};
      for(const [name,label,value] of [['sofaWidth','guideSofaWidth',2280],['seatHeight','guideSeatHeight',450],
        ['availableWidth','guideAvailableWidth',1600],['frontSpace','guideFrontSpace',1050],['clearance','tableClearance',420]]){
        const control=field(label,value,'number');control.input.min='0';guideFields[name]=control.input;guideInputs.append(control.label);
      }
      const reference=el('a','cad-muted','Pottery Barn');
      reference.href='https://www.potterybarn.com/tips-and-ideas/the-coffee-table-buying-guide/';
      reference.target='_blank';reference.rel='noopener noreferrer';
      const clearanceReference=el('a','cad-muted','West Elm');
      clearanceReference.href='https://www.westelm.com/pages/ideas-and-advice/how-to-arrange-furniture-living-room/';
      clearanceReference.target='_blank';clearanceReference.rel='noopener noreferrer';
      const refs=el('div','cad-sheet-controls');refs.append(reference,clearanceReference);
      const useGuide=btn('applyMarkGuidance',()=>{
        try{
          const current=spec(),values=Object.fromEntries(Object.entries(guideFields).map(([name,input])=>[name,input.valueAsNumber]));
          const proposal=core.suggestTableDimensions(current,values);
          const next={...current,...proposal};
          core.template(key,t,next);
          setSpec(next);refresh();
          status.textContent=t('sizeGuideApplied')+' · '+[next.width,next.depth,next.height].map(n=>pretty(n)).join(' × ')+' mm';
        }catch(error){status.textContent=t(['tableShelfFit','tableSupportFit'].includes(error.message)?error.message:'sizeGuideNoFit');}
      });
      guidance.append(el('summary','',t('markSizingGuide')),el('p','cad-muted',t('coffeeSizingHelp')),guideInputs,useGuide,refs);
      guidance.hidden=side;
      const resetTable=btn('resetTableSettings',()=>{
        setSpec(defaultSpec);lastBase=baseStyle.input.value;refresh();
      });
      const actions=el('div','cad-photo-actions');actions.append(add,btn('cancel',()=>dialog.close()));
      const body=el('div','cad-seating-body'),preview=el('section','cad-seating-preview'),configuration=el('section','cad-seating-controls');
      preview.append(figure,views);configuration.append(command,guidance,preset.label,shape.label,finish.label,settings,roomPreset,stock,metrics,details,fileTools);
      configuration.addEventListener('input',refresh);body.append(preview,configuration);
      const header=el('header','cad-seating-header');header.append(heading,resetTable);
      dialog.append(header,body,status,actions);
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      surface.append(dialog);rememberForm(dialog,key,actions);
      for(const [axis,n] of Object.entries(requested))inputs[axis].input.value=n;
      if(shape.input.value==='circle'&&requested.depth!==undefined&&Number(inputs.width.input.value)!==requested.depth)shape.input.value='rounded';
      refresh();dialog.showModal();
    }
    function endSeatingSession(keepDrafts){
      const session=seatingSession;if(!session)return;
      seatingSession=null;
      if(!keepDrafts)for(const key of seatingFamilies){dialogDrafts.delete(key);dialogDrafts.delete('sheet:'+key);}
      for(const view of session.views.values()){
        if(keepDrafts)dialogBack.get(view.dialog)?.stash();
        if(view.dialog.open)view.dialog.close('cad-back');
        view.destroy();view.dialog.remove();
      }
      session.views.clear();
    }
    function finishSeating(dialog){
      dialog.close();endSeatingSession(false);lastSeatingFamily='sofaAssembly';
    }
    function openSeatingWorkbench(key=lastSeatingFamily){
      if(!beforeAction()||!seatingFamilies.includes(key))return;
      const session=seatingSession||(seatingSession={views:new Map(),visits:[]});
      const cached=session.views.get(key);
      lastSeatingFamily=key;
      if(cached){
        if(cached.dialog.open)return;
        surface.append(cached.dialog);cached.dialog.returnValue='';cached.dialog.showModal();
        cached.resume();cached.pick.focus({preventScroll:true});return;
      }
      if(key==='sofaSet')configureSofaSet();
      else if(key==='sofa'||key==='sofaFrame')configureSeatingPlan(key);
      else configureSeating(key);
    }
    function seatingPicker(dialog,key,header,{pause=()=>{},resume=()=>{},destroy=()=>{}}={}){
      const session=seatingSession,control=field('seatingFamily',undefined,'select'),pick=control.input;
      // Changing the selector navigates between drafts. It is not a model parameter.
      delete pick.dataset.cadField;pick.dataset.seatingFamily='';
      pick.append(option('arc01','wow sofa'));
      for(const family of seatingFamilies)pick.append(option(family,t(family)));
      pick.value=key;header.append(control.label);
      if(['sofaSet','sofaFrame','sofa'].includes(key)){
        const command=categoryCommand(dialog,'seating',choice=>{
          if(choice.kind==='sofaSet'&&key!=='sofaSet'){
            session.visits.push(key);visit('sofaSet');
          }
          selectDesignChoice(choice);
        },t('designExample'));
        header.append(command.host);
      }
      session.views.set(key,{dialog,pick,resume,destroy});
      dialog.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||!dialog.open||seatingSession!==session)return;
        event.preventDefault();event.stopPropagation();dialogBack.get(dialog)?.go();
      });
      function visit(next){
        dialogBack.get(dialog).stash();pause();dialog.close('cad-family');dialog.remove();
        openSeatingWorkbench(next);session.views.get(next)?.pick.focus({preventScroll:true});
      }
      pick.addEventListener('change',()=>{
        const next=pick.value;pick.value=key;
        if(!dialog.open||seatingSession!==session||!guard()||next===key)return;
        if(next==='arc01'){
          void openArcPackage(pick,null,dialog.querySelector('.cad-status'),{
            pause:()=>{dialogBack.get(dialog)?.stash();pause();dialog.close('cad-family');},
            resume:()=>{if(seatingSession===session){dialog.showModal();resume();}}
          });
          return;
        }
        if(!seatingFamilies.includes(next))return;
        session.visits.push(key);visit(next);
      });
      return ()=>{
        if(!dialog.open||seatingSession!==session||!guard())return true;
        if(session.visits.length){visit(session.visits.pop());return true;}
        dialog.close('cad-back');endSeatingSession(true);
        const drawer=surface.querySelector('.cad-command-drawer');
        if(drawer){
          drawerOpen=true;drawer.open=true;
          const entrance=drawer.querySelector('[data-cad-action="templates"]');
          for(let group=entrance?.closest('details');group&&group!==drawer;group=group.parentElement?.closest('details'))group.open=true;
          entrance?.focus({preventScroll:true});entrance?.scrollIntoView({block:'nearest',inline:'nearest'});
        }
        return true;
      };
    }
    function configureSeating(key){
      if(!beforeAction())return;
      const suite=key==='seatingSuite',chair=key==='bergere',dialog=el('dialog','cad-sheet-dialog cad-sofa-dialog cad-seating-workbench cad-seating-config');
      const heading=el('h3','',t(key));heading.id=prefix+'-seating-heading';
      dialog.setAttribute('aria-labelledby',heading.id);
      const settings=el('div','cad-sheet-settings'),inputs={};
      const stockDetails=el('details','cad-seating-stock'),stockSettings=el('div','cad-sheet-settings');
      stockDetails.append(el('summary','',t('seatingStockTools')),stockSettings);
      const upholstery=el('details','cad-seating-stock'),upholsteryFields=el('div','cad-sheet-settings');
      const fabric=field('seatingFabric',undefined,'select');
      const fabricSwatches={standard:null,soft:'#c6a488',woven:'#87947f',boucle:'#e5d7c1'};
      for(const [value,label] of Object.entries({standard:'fabricStandard',soft:'fabricSoftSand',woven:'fabricLinenOlive',boucle:'fabricBoucleCream'}))
        fabric.input.append(option(value,t(label)));
      const pillows=field('throwPillowCount',undefined,'select');
      const maxPillows=chair?1:4;
      for(let count=0;count<=maxPillows;count++)pillows.input.append(option(String(count),pretty(count)));
      const foamTotals=el('p','cad-muted');foamTotals.setAttribute('role','status');
      upholstery.append(el('summary','',t('seatingUpholstery')),upholsteryFields,foamTotals);
      upholsteryFields.append(fabric.label,pillows.label);
      upholstery.append(el('p','cad-muted',t('fabricPreviewNote')));
      const upholsteryDefaults={cushionGap:8,backCushionHeight:420,seatCornerRadius:32,backCornerRadius:30,armRise:115};
      const upholsteryNames=new Set(['seatFoam','backFoam',...Object.keys(upholsteryDefaults)]);
      const defaults={width:chair?880:2200,depth:chair?800:880,seats:chair?1:3,arm:chair?100:150,
        seatDepth:chair?660:740,stock:30,rail:150,opening:470,block:100,deckThickness:18,footHeight:100,seatFoam:125,backFoam:100,...upholsteryDefaults,...(suite?{chairWidth:880,suiteGap:120,coffeeTables:0,sideTables:0,tableClearance:400}:{})};
      for(const [name,value] of Object.entries(defaults)){
        const label=upholsteryNames.has(name)?name:({arm:'sofaArmWidth',opening:'maxOpening',block:'gussetLeg',deckThickness:'deckThickness',footHeight:'seatingFootHeight',seatFoam:'seatFoam',backFoam:'backFoam',chairWidth:'suiteChairWidth',suiteGap:'suiteGap',coffeeTables:'coffeeTable',sideTables:'sideTable',tableClearance:'tableClearance'}[name]||'sofa'+name[0].toUpperCase()+name.slice(1));
        const isCount=name==='coffeeTables'||name==='sideTables';
        const control=field(label,isCount?undefined:value,isCount?'select':'number');control.input.required=true;control.input.min='1';
        if(isCount)for(let count=0;count<=(name==='coffeeTables'?1:2);count++)control.input.append(option(String(count),pretty(count)));
        if(name==='seats'){control.input.step='1';control.input.max='6';}
        if(['suiteGap','tableClearance','cushionGap','seatCornerRadius','backCornerRadius'].includes(name))control.input.min='0';
        inputs[name]=control.input;
        (upholsteryNames.has(name)?upholsteryFields:['stock','rail','opening','block','deckThickness','footHeight'].includes(name)?stockSettings:settings).append(control.label);
      }
      const figure=el('figure','cad-sofa-figure'),drawing=svg('svg',{viewBox:'0 0 480 210',role:'img','aria-label':t('assemblyPlan')});
      drawing.classList.add('cad-sofa-plan');const caption=el('figcaption','cad-muted');
      const previewCanvas=el('canvas','cad-seating-solid'),hint=el('p','cad-muted',t('seatingDragHelp'));
      previewCanvas.hidden=true;previewCanvas.tabIndex=0;previewCanvas.setAttribute('role','img');previewCanvas.setAttribute('aria-label',t('seatingOrbitKeys'));
      const thumbnail=furnitureThumbnail(key,true);figure.append(thumbnail.figure,drawing,previewCanvas,caption,hint);
      const list=el('ul','cad-sofa-cut-list'),statusLine=el('p','cad-status');statusLine.setAttribute('role','status');
      const details=el('details');details.append(el('summary','',t('cutSchedule')),list);
      const layers=field('assemblyParts',undefined,'select');
      layers.input.append(option('all',t('finishedSeating')),option('frame',t('sofaFrame')));
      const timber=field('timberChoice',undefined,'select');
      for(const finish of ['oak','turkish-walnut','american-walnut','plywood'])timber.input.append(option(finish,t('material_'+finish)));
      const support=field('seatSupport',undefined,'select');
      support.input.append(option('plywood',t('plywoodStock')),option('webbing',t('elasticWebbing')));
      settings.prepend(support.label);settings.append(layers.label);stockSettings.prepend(timber.label);
      const profiles=el('fieldset','cad-seating-profiles'),profileGrid=el('div','cad-sheet-settings'),arms={};
      profiles.append(el('legend','',t('armProfiles')),profileGrid);
      for(const side of ['left','right']){
        const shape=field(side+'SofaArm',undefined,'select'),radius=field('armRadius',20,'number');
        shape.input.append(option('straight',t('straightArm')),option('rounded',t('roundedArm')));
        shape.input.value='rounded';radius.input.min='0.001';
        arms[side]={shape,radius};profileGrid.append(shape.label,radius.label);
      }
      settings.append(profiles);
      function armValues(){
        upholstery.hidden=profiles.hidden=layers.input.value==='frame';
        return Object.fromEntries(Object.entries(arms).map(([side,{shape,radius}])=>{
          radius.label.hidden=shape.input.value==='straight';
          radius.input.max=Math.min(inputs.arm.valueAsNumber,inputs.depth.valueAsNumber)/2||'';
          return [side+'ArmRadius',radius.label.hidden?0:radius.input.valueAsNumber];
        }));
      }
      function spec(){
        const dimensions=Object.fromEntries(Object.entries(inputs).map(([k,input])=>[k,input.tagName==='SELECT'?Number(input.value):input.valueAsNumber]));
        // Keep the inactive plywood control intact when switching support types.
        if(support.input.value==='webbing'&&!(dimensions.deckThickness>=6&&dimensions.deckThickness<=40))dimensions.deckThickness=defaults.deckThickness;
        return {...dimensions,...armValues(),frameFinish:timber.input.value,seatSupport:support.input.value,
          fabricPreview:fabric.input.value,throwPillows:Number(pillows.input.value),frameOnly:layers.input.value==='frame'};
      }
      function furnishedParts(parts,dimensions){
        if(!Object.hasOwn(fabricSwatches,dimensions.fabricPreview)||!Number.isInteger(dimensions.throwPillows)||
           dimensions.throwPillows<0||dimensions.throwPillows>maxPillows)throw Error('badGeometry');
        if(dimensions.frameOnly)return parts;
        const fabricColor=fabricSwatches[dimensions.fabricPreview];
        const output=fabricColor?parts.map(part=>part.finish==='foam'||(part.fabrication===false&&!part.finish)?
          {...part,faceColors:{...part.faceColors,top:fabricColor,bottom:fabricColor}}:part):[...parts];
        if(!dimensions.throwPillows)return output;
        const seat=parts.find(part=>part.id.startsWith(suite?'1-seatPad-':'seatPad-'));
        if(!seat?.pose)return output;
        const span=dimensions.width-2*dimensions.arm,count=dimensions.throwPillows;
        const size=Math.min(410,dimensions.backCushionHeight,dimensions.seatDepth/2,span/count-18);
        if(size<120)throw Error('cushionDimensionsInvalid');
        const thickness=Math.min(90,size/4),back=Math.min(dimensions.seatDepth,dimensions.depth-dimensions.stock-dimensions.backFoam);
        const cutY=Math.max(...parts.map(part=>part.y+core.size(part).height))+40;
        const y=Math.max(thickness,back-16);
        for(let index=0;index<count;index++){
          const x=seat.pose.origin[0]+span*(index+.5)/count-size/2;
          output.push(core.validatePart({
            id:'decorative-pillow-'+index,name:t('throwPillow'),type:'rounded',width:size,height:size,
            radius:Math.min(48,size/5),quantity:1,material:t('cushionBlank'),thickness,finish:'foam',
            x:index*(size+40),y:cutY,pose:{origin:[x,y,seat.pose.origin[2]+seat.thickness],rotation:[90,0,0]},
            ...(fabricColor?{faceColors:{top:fabricColor,bottom:fabricColor}}:{})
          }));
        }
        return output;
      }
      const buildDraft=dimensions=>furnishedParts(core.template(key,t,dimensions),dimensions);
      function placeDraft(){
        try{const dimensions=spec();return insertTemplate(key,dimensions,buildDraft(dimensions));}
        catch{statusLine.textContent=t('sofaDimensionsInvalid');return false;}
      }
      const arrangement=svg('svg',{viewBox:'0 0 480 65',role:'img','aria-label':t('suitePlan')});
      arrangement.classList.add('cad-suite-plan');arrangement.hidden=!suite;
      if(suite)figure.append(arrangement);
      const apply=btn('apply',()=>{if(placeDraft())finishSeating(dialog);},{primary:true});
      const apply3d=btn('applySeating3d',()=>{
        if(placeDraft()){finishSeating(dialog);previewSelectedPart(3);}
      });
      let drag=null,frameRequest=0,refreshRequest=0,planScale=1,cutPieces=[];
      const bookletRefs=new Map();
      let previewMode=2,solid=null,workshop=null,previewRequest=0,expandedFromPage='';
      const previewModes=el('div','cad-seating-modes'),workshopPane=el('div','cad-seating-workshop-pane'),previewStatus=el('p','cad-status');
      const separation=field('seatingSeparation',0,'range');
      const studioImage=studioImageControl((output,signal,onProgress)=>output.seatingImage(solid.catalogScene(),signal,onProgress),
        ()=>dialog.open&&previewMode!==2&&!!solid&&guard(),()=>t(key),previewStatus);

      let videoModule,videoMime='',videoRun=null,releaseVideo=null;
      const videoButton=btn('turntableVideo',async()=>{
        if(videoRun){videoRun.abort();return;}
        if(!videoMime||!solid||!cutPieces.length)return;
        releaseVideo?.();releaseVideo=null;
        const run=new AbortController();videoRun=run;updateVideoButton();
        try{
          const report=progress=>{
            if(!dialog.open||!dialog.isConnected||!guard()){run.abort();return;}
            const text=progress+'%';if(previewStatus.textContent!==text)previewStatus.textContent=text;
          };
          let blob;
          try{blob=await videoModule.recordTurntable(solid,videoMime,run.signal,report);}
          catch(error){
            const alternate=videoModule.videoType(videoModule.extension(videoMime));
            if(error.name==='AbortError'||run.signal.aborted||!alternate||!dialog.open||!guard())throw error;
            blob=await videoModule.recordTurntable(solid,alternate,run.signal,report);
            videoMime=alternate;
          }
          if(!run.signal.aborted&&dialog.open&&dialog.isConnected&&guard()){
            releaseVideo=videoModule.downloadVideo(blob,t(key),previewStatus);
          }
        }catch(error){if(dialog.open)previewStatus.textContent=error.name==='AbortError'?'':t('videoFailed');}
        finally{if(videoRun===run){videoRun=null;updateVideoButton();}}
      });
      function updateVideoButton(){
        videoButton.hidden=!videoMime||!solid||!cutPieces.length||previewMode===2;
        const label=videoRun?t('cancelTurntable'):t('turntableVideo')+(videoMime?' · '+videoModule.extension(videoMime).toUpperCase():'');
        videoButton.textContent=label;videoButton.title=label;videoButton.setAttribute('aria-label',label);
      }
      videoButton.hidden=true;
      let transferParts=null;
      const stageFile=btn('designerStageFile',async()=>{
        const pieces=transferParts;
        const {designerProject,saveProject}=await import(new URL('cad-catalog-image.mjs?v=390',scriptBase));
        if(!pieces||pieces!==transferParts||!dialog.open||previewMode!==5||!guard())return;
        try{saveProject(designerProject(pieces,core,key==='bergere'?'armchair_frame':'sofa_frame',t(key)));previewStatus.textContent=t('designerStageHint');}
        catch{previewStatus.textContent=t('catalogFailed');}
      });
      stageFile.hidden=true;stageFile.title=t('designerStageHint');
      separation.input.min='0';separation.input.max='100';separation.input.step='5';separation.label.classList.add('cad-seating-separation');
      separation.input.addEventListener('input',()=>solid?.setSeparation(separation.input.valueAsNumber));
      previewModes.setAttribute('role','group');previewModes.setAttribute('aria-label',t('seatingPreviewGroup'));workshopPane.hidden=true;previewStatus.setAttribute('role','status');
      const modeButtons=[2,3,5].map(value=>{
        const control=btn('seatingPreview'+value,()=>{
          if(previewMode===value)setPreviewExpanded(!dialog.hasAttribute('data-preview-expanded'));
          else showMode(value);
        });
        if(value===5){control.title=t('seatingStages');control.setAttribute('aria-label',control.textContent+' · '+control.title);}
        const expandIcon=icon('fullscreen');expandIcon.classList.add('cad-mode-expand-glyph');control.append(expandIcon);
        previewModes.append(control);return control;
      });
      function syncPreviewModes(){
        const expanded=dialog.hasAttribute('data-preview-expanded');
        modeButtons.forEach((control,index)=>{
          const selected=[2,3,5][index]===previewMode;
          control.setAttribute('aria-pressed',String(selected));
          if(selected){
            const hint=t(expanded?'restorePreview':'fullscreen');
            control.title=hint;control.setAttribute('aria-description',hint);
          }else{
            control.title=t(index===2?'seatingStages':'seatingPreview'+[2,3,5][index]);
            control.removeAttribute('aria-description');
          }
        });
      }
      let clearSeatPresentation=null,seatInvoker=null;
      function setPreviewExpanded(expanded){
        if(expanded){
          seatInvoker=modeButtons[[2,3,5].indexOf(previewMode)];
          expandedFromPage=activePage;
          showPage('preview');
          dialog.setAttribute('data-preview-expanded','');
          clearSeatPresentation=presentDrawing(dialog,previewMode===2?drawing:previewCanvas,()=>setPreviewExpanded(false));
        }else{
          clearSeatPresentation?.();clearSeatPresentation=null;
          dialog.removeAttribute('data-preview-expanded');
          const restore=expandedFromPage;
          expandedFromPage='';
          if(restore)showPage(restore);
          if(seatInvoker?.isConnected)seatInvoker.focus({preventScroll:true});seatInvoker=null;
        }
        body.scrollTop=0;
        syncPreviewModes();
      }
      function updateSolid(){
        if(previewMode===5&&workshop)workshop.update(cutPieces);
        else if(previewMode===3)solid?.setParts(cutPieces);
        updateVideoButton();
      }
      async function showMode(value,startStage){
        videoRun?.abort();releaseVideo?.();releaseVideo=null;videoButton.hidden=true;
        studioImage.cancel();studioImage.previewButton.hidden=studioImage.button.hidden=value===2;
        transferParts=null;stageFile.hidden=true;
        const ticket=++previewRequest;
        previewMode=value;dialog.dataset.seatingView=String(value);
        syncPreviewModes();
        topView.hidden=value===2;
        drawing.style.display=value===2?'':'none';previewCanvas.hidden=value===2;
        if(suite)arrangement.style.display=value===2?'':'none';
        caption.hidden=value!==2;workshopPane.hidden=value!==5;previewStatus.textContent='';
        separation.label.hidden=value!==5;
        if(value===5)configuration.scrollTop=0;
        hint.textContent=t(value===2?'seatingDragHelp':'seatingOrbitKeys');
        if(value===2)return;
        const current=()=>ticket===previewRequest&&dialog.open&&guard();
        try{
          if(!solid){
            const module=await import(new URL('cad-seating-preview.mjs?v=596',scriptBase));
            if(!current())return;solid=module.createSeatingPreview({element:previewCanvas,core});
          }
          if(value===5&&!workshop){
            solid.setParts([]);
            const module=await import(new URL('cad-sofa-workshop.mjs?v=499',scriptBase));
            if(!current())return;
            workshop=module.createSofaWorkshop({document,core,lang,references:()=>bookletRefs.values(),onNest:()=>{
              if(dialog.open&&guard()&&cutPieces.length)sheetLayout(cutPieces,{woodOnly:true,draftKey:'sheet:'+key});
            },onStage:({parts,stage})=>{
              if(previewMode===5){
                solid.setParts(parts,stage);
                transferParts=!suite&&parts.length&&['frame','deck'].includes(stage)?parts:null;
                stageFile.hidden=!transferParts;
              }
            }});
            workshopPane.append(workshop.element);
          }
          if(current()){
            updateSolid();
            if(startStage&&value===5)workshop?.setStage(startStage);
          }
          if(current()&&root.MediaRecorder?.isTypeSupported&&root.HTMLCanvasElement?.prototype.captureStream){
            try{videoModule??=await import(new URL('cad-turntable.mjs?v=596',scriptBase));}catch{return;}
            if(current()){videoMime=videoModule.videoType();updateVideoButton();}
          }
        }catch{if(current())previewStatus.textContent=t('previewUnavailable');}
      }
      const cutStock=field('seatingCutStock',undefined,'select');
      cutStock.input.append(option('*',t('sheetAllStock')));
      let stockChoices='';
      const cutStockKey=piece=>JSON.stringify([piece.material,piece.thickness,piece.finish??'']);
      function updateCuts(){
        if(!details.open)return;
        const candidates=cutPieces.filter(forCutting),choices=new Map();
        for(const piece of candidates)choices.set(cutStockKey(piece),piece.material+' · '+pretty(piece.thickness)+' mm');
        const signature=JSON.stringify([...choices]);
        if(signature!==stockChoices){
          stockChoices=signature;
          const selected=cutStock.input.value;
          cutStock.input.replaceChildren(option('*',t('sheetAllStock')),
            ...Array.from(choices,([value,text])=>option(value,text)));
          cutStock.input.value=choices.has(selected)?selected:'*';
        }
        const grouped=new Map();
        for(const piece of candidates){
          if(cutStock.input.value!=='*'&&cutStockKey(piece)!==cutStock.input.value)continue;
          const {width,height}=core.size(piece);
          const dimensions=[width,height,piece.thickness].map(value=>pretty(value)).join(' × ');
          const label=piece.name+' · '+piece.material+' · '+dimensions+' mm'+(piece.radius?' · R'+pretty(piece.radius)+' mm':'');
          grouped.set(label,(grouped.get(label)||0)+piece.quantity);
        }
        list.replaceChildren(...Array.from(grouped,([label,count])=>{
          const row=el('li','cad-sofa-cut-row',count+' × '+label);
          row.dataset.quantity=String(count);
          return row;
        }));
      }
      const exportControls=el('div','cad-tools');
      cutStock.input.addEventListener('change',updateCuts);
      function fabricationParts(){
        const selected=cutStock.input.value;
        return buildDraft(spec()).filter(part=>forCutting(part)&&(!selected||selected==='*'||cutStockKey(part)===selected));
      }
      function exportCuts(format){
        let parts;
        try{parts=fabricationParts();}
        catch{statusLine.textContent=t('sofaDimensionsInvalid');return;}
        if(!parts.length)return;
        let data;
        if(format==='dxf'){
          try{data=core.exportDxf(cutGeometryProject(t(key),parts));}
          catch{statusLine.textContent=t('tooLarge');return;}
        }else{
          const rows=new Map();
          for(const part of parts){
            const {width,height}=core.size(part);
            const fields=[part.name,part.material,part.type,width,height,part.thickness,part.radius??''];
            const row=JSON.stringify([fields,part.points]);
            rows.set(row,{fields,count:(rows.get(row)?.count||0)+part.quantity});
          }
          const quote=value=>'"'+String(value).replace(/"/g,'""')+'"';
          const headers=['Part','Material','Shape','Width (mm)','Height (mm)','Thickness (mm)','Radius (mm)','Quantity'];
          data='\uFEFF'+[headers,...Array.from(rows.values(),({fields,count})=>[...fields,count])]
            .map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
        }
        const url=URL.createObjectURL(new Blob([data],{type:format==='csv'?'text/csv;charset=utf-8':'application/dxf'}));
        const link=el('a');link.href=url;link.download=key+'-cuts'+(cutStock.input.value==='*'?'':'-stock-'+cutStock.input.selectedIndex)+'.'+format;dialog.append(link);
        try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
      }
      const csv=btn('exportCutsCsv',()=>exportCuts('csv')),dxf=btn('exportDxf',()=>exportCuts('dxf'));
      exportControls.append(csv,dxf);
      details.insertBefore(cutStock.label,list);
      details.append(el('p','cad-muted',t('seatingCutExportNote')),exportControls);
      details.addEventListener('toggle',updateCuts);
      function refresh(){
        cancelAnimationFrame(refreshRequest);refreshRequest=0;
        inputs.deckThickness.disabled=support.input.value==='webbing';
        inputs.deckThickness.closest('label').hidden=inputs.deckThickness.disabled;
        const dimensions=spec();
        thumbnail.draw(null);drawing.replaceChildren();arrangement.replaceChildren();caption.textContent='';cutPieces=[];foamTotals.textContent='';
        try{
          const {pieces,plan}=core.seatingAssembly(t,dimensions);
          const {width,depth,arm}=dimensions,scale=Math.min(400/width,147/depth);
          planScale=scale;
          const x=(480-width*scale)/2,y=(210-depth*scale)/2;
          const rect=(a,b,w,h,component)=>drawing.append(svg('rect',{x:x+a*scale,y:y+b*scale,width:w*scale,height:h*scale,'data-sofa-component':component}));
          const woodColors={oak:'#bf9969','turkish-walnut':'#8a633e','american-walnut':'#715040',plywood:'#d5b98b'};
          drawing.style.setProperty('--seating-timber',woodColors[dimensions.frameFinish]);
          for(const m of plan.members)rect(arm+m.x,m.y,m.width,m.depth,'back');
          if(dimensions.frameOnly&&dimensions.seatSupport==='webbing'){
            for(const band of pieces.filter(piece=>piece.finish==='webbing')){
              const shape=svg('rect',{x:x+band.pose.origin[0]*scale,y:y+band.pose.origin[1]*scale,
                width:band.width*scale,height:band.height*scale,fill:'#786650','fill-opacity':'.78','data-sofa-component':'webbing'});
              drawing.append(shape);
            }
          }
          if(!dimensions.frameOnly){
            for(const piece of pieces.filter(p=>/^(left|right)SofaArm-/.test(p.id))){
              drawing.append(svg('rect',{x:x+(piece.pose.origin[0]-arm)*scale,y,width:piece.height*scale,
                height:piece.width*scale,rx:(piece.radius||0)*scale,'data-sofa-component':'arm'}));
            }
            for(const piece of pieces.filter(p=>p.id.startsWith('seatPad-'))){
              drawing.append(svg('rect',{x:x+piece.pose.origin[0]*scale,y,width:piece.width*scale,height:piece.height*scale,
                rx:(piece.radius||0)*scale,'data-sofa-component':'seat'}));
            }
            for(const piece of pieces.filter(p=>p.id.startsWith('backPad-'))){
              rect(piece.pose.origin[0],piece.pose.origin[1]-piece.thickness,piece.width,piece.thickness,'back-pad');
            }
          }
          const yDim=y+depth*scale+12,xDim=x+width*scale+9;
          function dimension(x1,y1,x2,y2,label,xLabel,yLabel,vertical=false){
            drawing.append(svg('line',{x1,y1,x2,y2,class:'cad-seating-dimension'}));
            const text=svg('text',{x:xLabel,y:yLabel,'text-anchor':'middle',class:'cad-seating-dimension'});
            if(vertical)text.setAttribute('transform','rotate(-90 '+xLabel+' '+yLabel+')');
            text.textContent=label+' mm';drawing.append(text);
          }
          dimension(x,yDim,x+width*scale,yDim,pretty(width),240,yDim+13);
          dimension(xDim,y,xDim,y+depth*scale,pretty(depth),xDim+13,105,true);
          for(const piece of pieces.filter(p=>p.type==='outline')){
            const [a,b]=piece.pose.origin,angle=piece.pose.rotation[2]*Math.PI/180;
            const points=piece.points.map(([u,v])=>[x+(a+u*Math.cos(angle)-v*Math.sin(angle))*scale,y+(b+u*Math.sin(angle)+v*Math.cos(angle))*scale].join(',')).join(' ');
            drawing.append(svg('polygon',{points,fill:'currentColor'}));
          }
          caption.textContent=t('assemblyPlan')+' · '+pretty(plan.braces)+' × '+t('sofaFrameBraces')+' · '+t('sofaFrameOpening')+' '+pretty(plan.clearOpening)+' mm';
          for(const [axis,hx,hy] of [['width',x+width*scale,y+depth*scale/2],['depth',240,y+depth*scale]]){
            drawing.append(svg('circle',{cx:hx,cy:hy,r:12,class:'cad-seating-grip','data-seating-axis':axis}));
          }
          cutPieces=furnishedParts(suite?core.template(key,t,dimensions):pieces,dimensions);
          const fabricColor=fabricSwatches[dimensions.fabricPreview];
          if(fabricColor){
            for(const shape of drawing.querySelectorAll('[data-sofa-component=seat],[data-sofa-component=back-pad],[data-sofa-component=arm]'))
              shape.style.fill=fabricColor;
          }
          if(!dimensions.frameOnly){
            const offset=suite?dimensions.chairWidth+dimensions.suiteGap:0;
            const common=cutPieces.filter(part=>part.id.startsWith('decorative-pillow-'));
            for(const part of common)rect(part.pose.origin[0]-offset,part.pose.origin[1]-part.thickness,part.width,part.thickness,'pillow');
          }
          thumbnail.draw(cutPieces);
          if(suite){
            const {chairWidth,suiteGap}=dimensions,total=width+2*(chairWidth+suiteGap);
            const tables=core.seatingTables(dimensions);
            const fromY=Math.min(0,...tables.map(table=>table.y));
            const fit=Math.min(440/total,44/(depth-fromY)),originX=(480-total*fit)/2;
            function marker(label,x,y,w,h,kind){
              const attributes={x:originX+x*fit,y:3+(y-fromY)*fit,width:w*fit,height:h*fit,rx:2};
              if(kind)attributes['data-suite-table']=kind;
              else attributes['data-suite-unit']='';
              const unit=svg('rect',attributes),title=svg('title');
              title.textContent=label+' · '+pretty(w)+' × '+pretty(h)+' mm';unit.append(title);arrangement.append(unit);
            }
            marker(t('bergere'),0,0,chairWidth,depth);
            marker(t('sofaAssembly'),chairWidth+suiteGap,0,width,depth);
            marker(t('bergere'),chairWidth+width+2*suiteGap,0,chairWidth,depth);
            for(const table of tables)marker(t(table.name),table.x,table.y,table.width,table.depth,table.name);
            const label=svg('text',{x:240,y:60,'text-anchor':'middle'});
            label.textContent=pretty(total)+' × '+pretty(depth-fromY)+' mm';arrangement.append(label);
          }
          const foam=cutPieces.filter(p=>p.finish==='foam');
          if(foam.length){
            const litres=foam.reduce((sum,p)=>sum+core.area(p)*p.thickness*p.quantity,0)/1e6;
            foamTotals.textContent=t('seatingFoamNet')+' · '+pretty(litres,2)+' L';
          }
          if(!drag)updateCuts();
          statusLine.textContent='';apply.disabled=project.parts.length+cutPieces.length>core.limits.parts;
          apply3d.disabled=apply.disabled;
          if(apply.disabled)statusLine.textContent=t('tooLarge');
          saveTemplate.disabled=csv.disabled=dxf.disabled=false;
        }catch(error){cutPieces=[];updateCuts();statusLine.textContent=t(['tooLarge','seatBackClearance','cushionDimensionsInvalid'].includes(error.message)?error.message:'sofaDimensionsInvalid');apply3d.disabled=apply.disabled=saveTemplate.disabled=csv.disabled=dxf.disabled=true;}
        updateSolid();
        if(!drag)syncProduction();
      }
      const suggest=btn('sofaSuggest',()=>{
        const current=spec(),span=current.width-2*current.arm;
        const seats=chair?1:Math.max(1,Math.min(6,Math.round(span/620)));
        const seatDepth=Math.min(current.depth-Math.max(140,current.stock+current.backFoam),Math.max(300,Math.round(current.depth*.76/10)*10));
        try{core.seatingAssembly(t,{...current,seats,seatDepth});}
        catch{statusLine.textContent=t('sofaDimensionsInvalid');return;}
        inputs.seats.value=seats;inputs.seatDepth.value=seatDepth;refresh();
      });
      drawing.addEventListener('pointerdown',event=>{
        const axis=event.target.dataset.seatingAxis;
        if(!axis||drag||event.button!==0)return;
        const matrix=drawing.getScreenCTM(),pixelsPerMm=planScale*(axis==='width'?matrix?.a:matrix?.d);
        if(!pixelsPerMm)return;
        drag={axis,pointer:event.pointerId,start:axis==='width'?event.clientX:event.clientY,
          initial:inputs[axis].valueAsNumber,pixelsPerMm};
        drawing.setPointerCapture(event.pointerId);
        event.preventDefault();
      });
      function applyDrag(){
        const {axis,value}=drag;
        if(value===undefined||value===inputs[axis].valueAsNumber)return;
        try{core.seatingAssembly(t,{...spec(),[axis]:value});}catch{return;}
        inputs[axis].value=value;
        refresh();
      }
      drawing.addEventListener('pointermove',event=>{
        if(event.pointerId!==drag?.pointer)return;
        const at=drag.axis==='width'?event.clientX:event.clientY;
        const proposed=drag.initial+2*(at-drag.start)/drag.pixelsPerMm;
        drag.value=Math.round(proposed/5)*5;
        if(!frameRequest)frameRequest=requestAnimationFrame(()=>{frameRequest=0;applyDrag();});
      });
      function finishDrag(event){
        if(event.pointerId!==drag?.pointer)return;
        cancelAnimationFrame(frameRequest);frameRequest=0;
        if(event.type==='pointerup')applyDrag();
        else if(inputs[drag.axis].valueAsNumber!==drag.initial){
          inputs[drag.axis].value=drag.initial;refresh();
        }
        drag=null;
      }
      for(const type of ['pointerup','pointercancel','lostpointercapture'])drawing.addEventListener(type,finishDrag);
      let view={x:0,y:0,w:480,h:210},pan=null,pinch=null;
      const viewport=el('div','cad-tools cad-seating-viewport');
      function moveView(x,y,w){
        const h=w*210/480;
        view={x:Math.max(0,Math.min(480-w,x)),y:Math.max(0,Math.min(210-h,y)),w,h};
        drawing.setAttribute('viewBox',[view.x,view.y,w,h].join(' '));
      }
      function zoomPlan(factor){
        const width=Math.max(120,Math.min(480,view.w*factor));
        moveView(view.x+(view.w-width)/2,view.y+(view.h-width*210/480)/2,width);
      }
      viewport.append(btn('zoomIn',()=>previewMode===2?zoomPlan(.8):solid?.zoom(1.25),{small:true}),btn('zoomOut',()=>previewMode===2?zoomPlan(1.25):solid?.zoom(.8),{small:true}),
        btn('fit',()=>previewMode===2?moveView(0,0,480):solid?.fit(),{small:true}));
      drawing.addEventListener('pointerdown',event=>{
        if(event.pointerType==='touch'&&view.w<480&&!event.target.dataset.seatingAxis&&!pan){
          const scale=drawing.getScreenCTM()?.a;
          if(scale>0){
            pan={pointer:event.pointerId,x:event.clientX,y:event.clientY,view,scale};
            drawing.setPointerCapture(event.pointerId);
          }
        }
      });
      drawing.addEventListener('pointermove',event=>{
        if(pinch||event.pointerId!==pan?.pointer)return;
        moveView(pan.view.x-(event.clientX-pan.x)/pan.scale,pan.view.y-(event.clientY-pan.y)/pan.scale,pan.view.w);
      });
      for(const event of ['pointerup','pointercancel','lostpointercapture'])drawing.addEventListener(event,e=>{
        if(e.pointerId===pan?.pointer)pan=null;
      });
      function touchPair(touches){
        const [a,b]=Array.from(touches);return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
          distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
      }
      drawing.addEventListener('touchstart',event=>{
        if(event.touches.length!==2)return;
        if(drag){
          inputs[drag.axis].value=drag.initial;drag=null;
          cancelAnimationFrame(frameRequest);frameRequest=0;refresh();
        }
        const pair=touchPair(event.touches),matrix=drawing.getScreenCTM();
        if(!matrix||matrix.a<=0)return;
        const point=drawing.createSVGPoint();point.x=pair.x;point.y=pair.y;
        const anchor=point.matrixTransform(matrix.inverse());
        pinch={distance:pair.distance,view,anchor};
        pan=null;event.preventDefault();
      },{passive:false});
      drawing.addEventListener('touchmove',event=>{
        if(!pinch||event.touches.length!==2)return;
        const pair=touchPair(event.touches),matrix=drawing.getScreenCTM();
        if(!matrix)return;
        const point=drawing.createSVGPoint();point.x=pair.x;point.y=pair.y;
        const location=point.matrixTransform(matrix.inverse());
        const width=Math.max(120,Math.min(480,pinch.view.w*pinch.distance/pair.distance));
        const scale=width/view.w;
        moveView(pinch.anchor.x-(location.x-view.x)*scale,pinch.anchor.y-(location.y-view.y)*scale,width);
        event.preventDefault();
      },{passive:false});
      for(const event of ['touchend','touchcancel'])drawing.addEventListener(event,e=>{if(e.touches.length<2)pinch=null;});
      for(const group of [settings,stockSettings,upholsteryFields])group.addEventListener('input',event=>{
        if(event.target.tagName==='SELECT')refresh();
        else if(!refreshRequest)refreshRequest=requestAnimationFrame(refresh);
      });
      const preset=field('armProfiles',undefined,'select');
      for(const [value,label] of [['','chooseSeatingPreset'],['0,0','straightArm'],['50,50','roundedArm'],['0,50','mixedSeating']]){
        preset.input.append(option(value,t(label)));
      }
      function setArm(side,radius){
        arms[side].shape.input.value=radius?'rounded':'straight';
        arms[side].radius.input.value=radius||20;
      }
      preset.input.append(option('walnut-bergere',t('walnutBergere')));
      preset.input.querySelector('[value="walnut-bergere"]').hidden=!chair;
      function applyModernSuite(){
        if(!guard())return;
        const modern={...defaults,width:2340,depth:930,seats:3,arm:135,seatDepth:770,chairWidth:890,suiteGap:160,
          coffeeTables:1,sideTables:2,tableClearance:400};
        const dimensions={...modern,seatSupport:support.input.value,frameFinish:'turkish-walnut',leftArmRadius:42,rightArmRadius:42,
          frameOnly:false,fabricPreview:'soft',throwPillows:2};
        try{buildDraft(dimensions);}catch{statusLine.textContent=t('sofaDimensionsInvalid');return;}
        for(const [name,value] of Object.entries(modern))inputs[name].value=value;
        timber.input.value=dimensions.frameFinish;layers.input.value='all';
        fabric.input.value=dimensions.fabricPreview;pillows.input.value=String(dimensions.throwPillows);
        setArm('left',42);setArm('right',42);preset.input.value='';refresh();
      }
      preset.input.onchange=()=>{
        if(!preset.input.value)return;
        if(preset.input.value==='walnut-bergere'&&chair){
          for(const [name,value] of Object.entries(defaults))inputs[name].value=value;
          timber.input.value='turkish-walnut';layers.input.value='all';
          setArm('left',45);setArm('right',45);
          preset.input.value='';refresh();return;
        }
        const [left,right]=preset.input.value.split(',').map(Number);
        const max=Math.min(inputs.arm.valueAsNumber,inputs.depth.valueAsNumber)/2;
        if(Number.isFinite(max)&&max>0){setArm('left',Math.min(left,max));setArm('right',Math.min(right,max));refresh();}
        preset.input.value='';
      };
      const templateFile=el('input');templateFile.type='file';templateFile.accept='.json,application/json';templateFile.hidden=true;
      templateFile.onchange=async()=>{
        const file=templateFile.files?.[0];templateFile.value='';
        if(!file||!guard())return;
        if(file.size>4096){statusLine.textContent=t('invalidSeatingTemplate');return;}
        try{
          const saved=JSON.parse(await file.text());
          if(!dialog.open||!guard())return;
          if(saved.format!=='markcad-seating'||saved.version!==1||saved.key!==key)throw Error();
          const values={seatSupport:'plywood',deckThickness:18,footHeight:100,seatFoam:125,backFoam:100,frameFinish:'oak',coffeeTables:0,sideTables:0,tableClearance:400,...upholsteryDefaults,...saved.dimensions},keys=[...Object.keys(defaults),'leftArmRadius','rightArmRadius'];
          if(!keys.every(name=>Number.isFinite(values?.[name]))||typeof values.frameOnly!=='boolean'||!['plywood','webbing'].includes(values.seatSupport))throw Error();
          values.fabricPreview??='standard';values.throwPillows??=0;
          buildDraft(values);
          for(const name of Object.keys(defaults))inputs[name].value=values[name];
          setArm('left',values.leftArmRadius);setArm('right',values.rightArmRadius);
          timber.input.value=values.frameFinish;support.input.value=values.seatSupport;
          fabric.input.value=values.fabricPreview;pillows.input.value=String(values.throwPillows);
          layers.input.value=values.frameOnly?'frame':'all';
          refresh();
        }catch{if(dialog.open&&guard())statusLine.textContent=t('invalidSeatingTemplate');}
      };
      const saveTemplate=btn('saveSeatingTemplate',()=>{
        const values=spec();
        try{buildDraft(values);}
        catch{statusLine.textContent=t('sofaDimensionsInvalid');return;}
        const data=JSON.stringify({format:'markcad-seating',version:1,key,dimensions:values},null,2);
        const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),link=el('a');
        link.href=url;link.download=key+'.markcad-seating.json';dialog.append(link);
        try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
      });
      const voiceInput=field('seatingVoiceCommand',undefined,'text');
      let recognition=null;
      function runCommand(create=false){
        const text=voiceInput.input.value.toLocaleLowerCase(lang).replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<'۰'?1632:1776))).replace(/٫/g,'.');
        const rules={
          width:/العرض|عرض|width|genişlik|largeur|ширина/,
          depth:/العمق|عمق|depth|derinlik|profondeur|глубина/,
          seats:/عدد المقاعد|المقاعد|مقاعد|seats?|oturma yeri|koltuk sayısı|places?|места?|мест/,
          suiteGap:/المسافة|مسافة|gap|aralık|mesafe|écart|espacement|зазор|расстояние/,
          coffeeTables:/طاولات الوسط|طاولة الوسط|coffee tables?|orta sehpa|tables? basses?|журнальных столиков|журнальные столики/,
          sideTables:/الطاولات الجانبية|طاولات جانبية|side tables?|yan sehpa|tables? d['’]appoint|приставных столиков|приставные столики/
        };
        const proposed={};
        for(const [axis,words] of Object.entries(rules)){
          if(!inputs[axis])continue;
          const pattern=new RegExp('(?:'+words.source+')\\s*(?:إلى|الى|to|à|до)?\\s*[:=]?\\s*(-?\\d+(?:[.,]\\d+)?)\\s*(سم|cm|см|مم|mm|мм)?','gu');
          for(const match of text.matchAll(pattern)){
            const count=['seats','coffeeTables','sideTables'].includes(axis);
            const value=Number(match[1].replace(',','.'))*(['سم','cm','см'].includes(match[2])?10:1);
            if((count&&(match[2]||!Number.isInteger(value)))||(axis in proposed&&proposed[axis]!==value)){
              statusLine.textContent=t('seatingCommandConflict');return;
            }
            proposed[axis]=value;
          }
        }
        for(const match of text.matchAll(/(?:^|[\s،,])([1-6])\s+(?:مقاعد|seats?|places?|места?|мест)(?=$|[\s،,])/gu)){
          const count=Number(match[1]);
          if('seats' in proposed&&proposed.seats!==count){statusLine.textContent=t('seatingCommandConflict');return;}
          if(inputs.seats)proposed.seats=count;
        }
        if(!Object.keys(proposed).length){statusLine.textContent=t('seatingVoiceExample');return;}
        try{core.template(key,t,{...spec(),...proposed});}
        catch{statusLine.textContent=t('sofaDimensionsInvalid');return;}
        for(const [axis,value] of Object.entries(proposed))inputs[axis].value=value;
        refresh();
        if(create&&!apply.disabled&&placeDraft()){finishSeating(dialog);previewSelectedPart(3);}
      }
      const interpret=btn('applySeatingCommand',()=>runCommand());
      const createCommand=btn('createFromSeatingCommand',()=>runCommand(true));
      voiceInput.input.placeholder=t('seatingVoiceExample');
      const voice=btn('dictateSeating',()=>{
        if(recognition){recognition.stop();return;}
        const Recognizer=root.SpeechRecognition||root.webkitSpeechRecognition;
        if(!Recognizer)return;
        const session=new Recognizer();recognition=session;
        session.lang=dictationLocales[lang];
        session.onresult=event=>{if(dialog.open&&guard())voiceInput.input.value=event.results[0][0].transcript;};
        session.onerror=()=>{if(dialog.open&&guard())statusLine.textContent=t('seatingVoiceUnavailable');};
        session.onend=()=>{recognition=null;voice.setAttribute('aria-pressed','false');};
        try{session.start();voice.setAttribute('aria-pressed','true');}
        catch{recognition=null;statusLine.textContent=t('seatingVoiceUnavailable');}
      });
      voice.hidden=!(root.SpeechRecognition||root.webkitSpeechRecognition);
      voice.setAttribute('aria-pressed','false');
      const command=el('details','cad-seating-stock');command.classList.add('cad-written-workbench');command.append(el('summary','',t('designCommand')),voiceInput.label,voice,interpret,createCommand);

      const actions=el('div','cad-photo-actions');actions.append(apply,btn('cancel',()=>finishSeating(dialog)));
      const body=el('div','cad-seating-body'),configuration=el('section','cad-seating-controls'),preview=el('section','cad-seating-preview');
      const guidance=el('details','cad-seating-stock'),guideFields=el('div','cad-sheet-settings');
      const roomWidth=field('guideAvailableWidth',chair?820:2280,'number'),count=field('guideSeatReference',undefined,'select');
      roomWidth.input.min='0';
      for(const seats of chair?[1]:[2,3])count.input.append(option(String(seats),t('sofaSeats')+' · '+pretty(seats)));
      count.input.value=String(chair?1:3);guideFields.append(roomWidth.label,count.label);
      const reference=el('a','cad-muted',chair?'IKEA STRANDMON':'IKEA KIVIK');
      reference.href=chair?'https://www.ikea.com/gb/en/p/strandmon-wing-chair-talliden-beige-brown-50628942/':
        'https://www.ikea.com/se/en/p/kivik-3-seat-sofa-tallmyra-beige-s69484769/';
      reference.target='_blank';reference.rel='noopener noreferrer';
      const useGuide=btn('applyMarkGuidance',()=>{
        try{
          const current=spec(),next=core.suggestSeatingDimensions(key,current,
            {availableWidth:roomWidth.input.valueAsNumber,seats:Number(count.input.value)});
          core.template(key,t,{...current,...next});
          for(const [name,value] of Object.entries(next))if(inputs[name])inputs[name].value=value;
          setArm('left',next.leftArmRadius);setArm('right',next.rightArmRadius);refresh();
          statusLine.textContent=t('sizeGuideApplied')+' · '+pretty(next.width)+' × '+pretty(next.depth)+' mm · '+t('guideSeatHeight')+' '+pretty(450);
        }catch(error){
          statusLine.textContent=t(['seatBackClearance','cushionDimensionsInvalid'].includes(error.message)?error.message:'sizeGuideNoFit');
        }
      });
      if(!chair)count.input.addEventListener('change',()=>{
        reference.href=count.input.value==='2'?'https://www.ikea.com/se/en/p/kivik-2-seat-sofa-tallmyra-beige-s59484760/':
          'https://www.ikea.com/se/en/p/kivik-3-seat-sofa-tallmyra-beige-s69484769/';
      });
      guidance.append(el('summary','',t('markSizingGuide')),el('p','cad-muted',t('seatingSizingHelp')),guideFields,useGuide,reference);
      const templateActions=el('div','cad-tools');
      templateActions.append(saveTemplate,btn('openSeatingTemplate',()=>templateFile.click()),templateFile);
      const sources=el('details','cad-seating-stock'),sourceStatus=el('p','cad-status');
      sources.append(el('summary','',t('seatingReferences')),sourceStatus);
      const resourceLinks=el('div','cad-tools');
      for(const [label,url] of [['Awesome Interior Design','https://github.com/mrspartak/awesome-interior-design'],['Blender · Render Animation','https://docs.blender.org/manual/en/latest/render/output/animation.html']]){
        const link=el('a','cad-button',label);link.lang='en';link.href=url;link.target='_blank';link.rel='noopener noreferrer';resourceLinks.append(link);
      }
      sources.append(resourceLinks);
      const lifetime=new AbortController();

      let loadingReferences=false;
      sources.addEventListener('toggle',async()=>{
        if(!sources.open||loadingReferences||sources.querySelector('.catalogue-lookup'))return;
        loadingReferences=true;
        try{
          await import(new URL('mark-designer/web/catalogue-lookup.js',scriptBase));
          if(dialog.open&&guard()&&!lifetime.signal.aborted){
            root.WFFurnitureCatalogue.mountSeating({library:sources,chair,language:lang,scope:prefix+'-seating',signal:lifetime.signal,onReference:entry=>bookletRefs.set(entry.id,entry)});sourceStatus.textContent='';
          }
        }catch{if(dialog.open)sourceStatus.textContent=t('previewUnavailable');}
        finally{loadingReferences=false;}
      });
      const cushionFabric=cushionFabricDetails(()=>cutPieces,()=>lifetime.signal.aborted);
      const controls=field('seatingToolbox',undefined,'select'),sections=new Map([
        ['seatingSize',settings],['seatingStockTools',stockDetails],['seatingUpholstery',upholstery],
        ['cutSchedule',details],['cushionFabricEstimate',cushionFabric.element],['seatingVoiceCommand',command],['markSizingGuide',guidance],
        ['seatingReferences',sources],['saveSeatingTemplate',templateActions]
      ]);
      controls.label.classList.add('cad-seating-jump');
      controls.input.append(option('',t('seatingToolbox')));
      for(const id of sections.keys())controls.input.append(option(id,t(id)));
      function openSection(id){
        const target=sections.get(id);
        if(!target||target.hidden)return;
        const page=target.closest('[data-seating-page]')?.dataset.seatingPage;
        if(page&&compact.matches)showPage(page);
        if(target.tagName==='DETAILS')target.open=true;
        if(target===details)updateCuts();
        (target.querySelector('summary,input:not([type=hidden]),select,button')||target).focus({preventScroll:true});
        const scroller=configuration;
        scroller.scrollTop+=target.getBoundingClientRect().top-scroller.getBoundingClientRect().top-6;
      }
      controls.input.onchange=()=>{const value=controls.input.value;controls.input.value='';openSection(value);};
      const production=el('section','cad-seating-production');
      const productionSummary=el('p','cad-muted'),productionTools=el('div','cad-tools');
      const stagesButton=btn('seatingStages',()=>{
        if(!guard())return;
        showPage('preview');if(previewMode!==5)void showMode(5,'frame');
      });
      const nestButton=btn('sheetLayout',()=>{
        if(!guard())return;
        try{sheetLayout(buildDraft(spec()),{woodOnly:true,draftKey:'sheet:'+key});}
        catch{statusLine.textContent=t('sofaDimensionsInvalid');}
      });
      const room=roomArControl(()=>buildDraft(spec()),statusLine);
      productionTools.append(stagesButton,nestButton);
      production.append(el('h4','',t('seatingProduction')),productionSummary,productionTools,details);
      function syncProduction(){
        const parts=cutPieces.filter(forCutting);
        productionSummary.textContent=parts.length?t('seatingCutCount')+' · '+pretty(parts.reduce((sum,p)=>sum+p.quantity,0)):t('sofaDimensionsInvalid');
        nestButton.disabled=stagesButton.disabled=!parts.length;
        room.disabled=!cutPieces.length;
        cushionFabric.update();
      }
      layers.input.addEventListener('change',()=>{controls.input.querySelector('[value="seatingUpholstery"]').disabled=layers.input.value==='frame';});
      const dimensions=el('section','cad-seating-page'),materials=el('section','cad-seating-page'),tools=el('section','cad-seating-page'),tabs=el('div','cad-seating-tabs');
      const previewOptions=el('section','cad-seating-page cad-seating-preview-options');
      if(suite)dimensions.append(btn('modernSofaSuite',applyModernSuite));
      dimensions.append(settings,preset.label,suggest,guidance);
      materials.append(stockDetails,upholstery,cushionFabric.element);
      tools.append(production,controls.label,command,sources,templateActions);
      previewOptions.append(workshopPane);
      configuration.append(previewOptions,dimensions,materials,tools);
      const previewBar=el('div','cad-seating-preview-bar');previewBar.append(previewModes,viewport);
      const previewTools=el('div','cad-tools cad-seating-preview-tools');
      const topView=btn('seatingTopView',()=>solid?.top(),{small:true});
      previewTools.append(room,topView,studioImage.previewButton,studioImage.button,videoButton,stageFile,apply3d);
      preview.append(previewBar,figure,separation.label,previewTools,previewStatus);
      const compact=root.matchMedia('(max-width: 740px), (max-width: 900px) and (max-height: 500px)');
      const previewToolbar=el('div','cad-seating-toolbar');
      function positionToolbar(){
        const focused=previewBar.contains(document.activeElement)?document.activeElement:null;
        if(compact.matches){
          previewToolbar.append(previewBar);
          previewOptions.append(hint,separation.label,previewTools,previewStatus);
        }else{
          preview.prepend(previewBar);
          figure.append(hint);
          preview.append(separation.label,previewTools,previewStatus);
        }
        pages.forEach(([,pane],index)=>{
          if(compact.matches){
            pane.setAttribute('role','tabpanel');
            pane.setAttribute('aria-labelledby',tabButtons[index].id);
          }else{
            pane.removeAttribute('role');
            pane.removeAttribute('aria-labelledby');
          }
        });
        focused?.focus({preventScroll:true});
      }
      tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',t('seatingToolbox'));
      const pages=[
        ['dimensions',dimensions,'previewDimensions','ruler'],
        ['materials',materials,'seatingMaterialsTab','modelTree'],
        ['tools',tools,'seatingManufacturingTab','sketchPalette'],
        ['preview',previewOptions,'seatingPreviewTab','realisticView']
      ];
      const tabButtons=pages.map(([page,pane,label,glyph])=>{
        const tab=el('button','cad-button');tab.type='button';tab.dataset.seatingTab=page;
        tab.id=prefix+'-seating-tab-'+key+'-'+page;pane.id=prefix+'-seating-page-'+key+'-'+page;
        pane.dataset.seatingPage=page;
        tab.setAttribute('role','tab');tab.setAttribute('aria-controls',pane.id);
        tab.append(icon(glyph),el('span','',t(label)));
        tab.addEventListener('click',()=>{if(guard())showPage(page);});
        tabs.append(tab);return tab;
      });
      let activePage='',openedMaterials=false;
      function showPage(page){
        if(activePage===page)return;
        if(page!=='preview'&&dialog.hasAttribute('data-preview-expanded'))setPreviewExpanded(false);
        activePage=page;dialog.dataset.seatingPageActive=page;
        tabButtons.forEach(tab=>{
          const selected=tab.dataset.seatingTab===page;
          tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;
        });
        if(page==='materials'&&!openedMaterials){stockDetails.open=true;openedMaterials=true;}
        configuration.scrollTop=0;
        body.scrollTop=0;
      }
      let paneGesture;
      configuration.addEventListener('pointerdown',event=>{
        if(!compact.matches||event.pointerType!=='touch'||!event.isPrimary||
           event.target.closest('input,select,textarea,button,a,summary,[role=slider]'))return;
        paneGesture={pointer:event.pointerId,x:event.clientX,y:event.clientY};
      });
      configuration.addEventListener('pointercancel',()=>{paneGesture=null;});
      configuration.addEventListener('pointerup',event=>{
        if(event.pointerId!==paneGesture?.pointer)return;
        const distance=event.clientX-paneGesture.x,vertical=event.clientY-paneGesture.y;
        paneGesture=null;
        if(Math.abs(distance)<48||Math.abs(distance)<Math.abs(vertical)*1.5)return;
        const from=pages.findIndex(([page])=>page===activePage);
        const step=(distance<0?1:-1)*(lang==='ar'?-1:1);
        const next=pages[from+step];
        if(!next)return;
        showPage(next[0]);
        if(root.matchMedia('(prefers-reduced-motion:no-preference)').matches&&document.documentElement.dataset.wfMotion!=='reduced')
          next[1].animate([{opacity:.7,transform:'translateX('+(distance<0?12:-12)+'px)'},{opacity:1,transform:'none'}],{duration:150,easing:'ease-out'});
      });
      tabs.addEventListener('keydown',event=>{
        const index=tabButtons.indexOf(event.target);
        if(index<0||event.altKey||event.ctrlKey||event.metaKey||!guard())return;
        if(event.key==='Tab'&&!event.shiftKey&&activePage!=='preview'){
          const first=Array.from(pages[index][1].querySelectorAll('input,select,button,textarea,summary,a[href]')).find(
            control=>!control.disabled&&control.tabIndex>=0&&control.getClientRects().length);
          if(first){event.preventDefault();first.focus();}
          return;
        }
        const shift=(event.key==='ArrowRight'?1:-1)*(lang==='ar'?-1:1);
        const next=event.key==='Home'?0:event.key==='End'?tabButtons.length-1:
          ['ArrowRight','ArrowLeft'].includes(event.key)?(index+shift+tabButtons.length)%tabButtons.length:-1;
        if(next<0)return;
        event.preventDefault();showPage(tabButtons[next].dataset.seatingTab);tabButtons[next].focus({preventScroll:true});
      });
      body.append(preview,configuration);
      const header=el('header','cad-seating-header');header.append(heading);
      dialog.append(header,tabs,previewToolbar,body,statusLine,actions);
      dialog.addEventListener('wf-cad-seating-manufacturing',()=>{
        if(!dialog.open||!guard())return;
        if(previewMode===5&&workshop)workshop.setStage('frame');
        else void showMode(5,'frame');
      });
      compact.addEventListener('change',positionToolbar,{signal:lifetime.signal});
      positionToolbar();
      function pause(){++previewRequest;recognition?.abort();studioImage.cancel();videoRun?.abort();cancelAnimationFrame(frameRequest);cancelAnimationFrame(refreshRequest);refreshRequest=0;}
      const previousFamily=seatingPicker(dialog,key,header,{pause,resume:()=>showMode(previewMode),destroy:()=>{
        pause();releaseVideo?.();lifetime.abort();workshop?.destroy();solid?.destroy();
      }});
      surface.append(dialog);refresh();
      if(rememberForm(dialog,key,actions,{childDraft:'sheet:'+key,previousView:()=>{
        if(dialog.hasAttribute('data-preview-expanded')){setPreviewExpanded(false);return true;}
        if(compact.matches&&activePage!=='preview'){
          showPage('preview');tabs.querySelector('[aria-selected=true]')?.focus({preventScroll:true});return true;
        }
        if(previewMode===2)return previousFamily();
        showMode(2);return true;
      }}))refresh();
      showPage(compact.matches?'dimensions':'preview');dialog.showModal();showMode(2);
    }
    function configureStorage(onlyFamily='',photoProposal=null){
      if(!beforeAction())return;
      const dialog=el('dialog','cad-sheet-dialog cad-sofa-dialog'),heading=el('h3','',t(onlyFamily||'storageStudio'));
      heading.id=prefix+'-storage-heading';dialog.setAttribute('aria-labelledby',heading.id);
      const family=field('storageFamily',null,'select'),finish=field('caseFinish',null,'select');
      for(const key of onlyFamily?[onlyFamily]:Object.keys(core.storagePresets))family.input.append(option(key,t(key)));
      if(onlyFamily)family.label.hidden=true;
      for(const [key,label] of [['plywood','plywoodStock'],['oak','caseOak'],['turkish-walnut','material_turkish-walnut'],['american-walnut','material_american-walnut']]){
        finish.input.append(option(key,t(label)));
      }
      const settings=el('div','cad-sheet-settings'),inputs={};
      settings.append(family.label);
      for(const [k,label] of Object.entries({width:'sofaWidth',depth:'sofaDepth',height:'caseHeight',bays:'caseBays',shelves:'caseShelves',thickness:'caseGauge',backThickness:'caseBackGauge'})){
        const f=field(k,undefined,'number',t(label));f.input.required=true;
        const range={bays:[1,6],shelves:[0,8],thickness:[6,60],backThickness:[3,30]}[k]||[1,5000];
        [f.input.min,f.input.max]=range;if(k==='bays'||k==='shelves')f.input.step='1';
        inputs[k]=f.input;settings.append(f.label);
      }
      settings.append(finish.label);
      const figure=el('figure','cad-sofa-figure'),diagram=svg('svg',{viewBox:'0 0 400 210',role:'img','aria-label':t('storageElevation')});
      const caption=el('figcaption','cad-muted'),state=el('p','cad-status');state.setAttribute('role','status');
      figure.append(diagram,caption);
      const spec=()=>({...Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.valueAsNumber])),finish:finish.input.value});
      const apply=btn('apply',()=>{if(insertTemplate(family.input.value,spec()))dialog.close();},{primary:true});
      function preview(){
        const dims=spec();diagram.replaceChildren();caption.textContent='';apply.disabled=true;
        try{
          const parts=core.template(family.input.value,t,dims);
          const scale=Math.min(384/dims.width,194/dims.height),left=(400-dims.width*scale)/2,bottom=(210+dims.height*scale)/2;
          for(const p of parts){
            const upright=p.id.startsWith('upright-'),back=p.id==='back',[x,,z]=p.pose.origin;
            const w=upright?p.thickness:p.width,h=back||upright?p.height:p.thickness;
            const rect=svg('rect',{x:left+x*scale,y:bottom-(z+h)*scale,width:w*scale,height:h*scale,fill:back?'var(--cad-paper,#fff)':'currentColor',stroke:'currentColor','stroke-width':.65});
            diagram.append(rect);
          }
          caption.textContent=t('storageElevation')+' · '+parts.length+' '+t('parts');
          state.textContent='';apply.disabled=false;
        }catch{state.textContent=t('caseInvalid');}
      }
      function loadPreset(){
        const preset={...core.storagePresets[family.input.value],thickness:18,backThickness:6};
        for(const [k,value] of Object.entries(preset))inputs[k].value=value;
        preview();
      }
      family.input.onchange=loadPreset;settings.addEventListener('input',preview);
      const actions=el('div','cad-photo-actions');actions.append(apply,btn('cancel',()=>dialog.close()));
      dialog.append(heading,categoryCommand(dialog,'storage',selectDesignChoice,t('cabinet')).host,figure,settings,state,actions);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      surface.append(dialog);
      if(photoProposal){
        family.input.value=photoProposal.ratio<.65?'mediaConsole':'openBookcase';
        family.label.hidden=true;
        loadPreset();
        inputs.bays.value=photoProposal.bays;inputs.shelves.value=photoProposal.shelves;
        inputs.width.value='';inputs.depth.value='';inputs.height.value='';
        let deriveHeight=true;
        inputs.height.addEventListener('input',()=>{deriveHeight=!inputs.height.value;});
        inputs.width.addEventListener('input',()=>{
          if(deriveHeight)inputs.height.value=inputs.width.value?Math.round(inputs.width.valueAsNumber*photoProposal.ratio):'';
        });
        heading.after(el('p','cad-muted',photoProposal.notice));
        preview();
      }else{
        loadPreset();if(rememberForm(dialog,onlyFamily||'storageStudio',actions))preview();
      }
      dialog.showModal();
      if(photoProposal)inputs.width.focus({preventScroll:true});
    }
    function configureConsoleOrMirror(key,requested={}){
      if(!beforeAction())return;
      const dialog=el('dialog','cad-sheet-dialog cad-sofa-dialog'),heading=el('h3','',t(key));
      heading.id=prefix+'-'+key+'-heading';dialog.setAttribute('aria-labelledby',heading.id);
      const settings=el('div','cad-sheet-settings'),fields={};
      const dimensions=key==='entryConsole'?[
        ['width','sofaWidth',1400,600,1800],['depth','sofaDepth',360,250,650],['height','consoleTableHeight',900,600,1050]
      ]:[['width','sofaWidth',960,400,1400],['mirrorHeight','consoleMirrorHeight',1050,350,1200]];
      for(const [dimension,label,value,min,max] of dimensions){
        const f=field(dimension,value,'number',t(label));f.input.required=true;f.input.min=min;f.input.max=max;f.input.step='any';
        fields[dimension]=f.input;settings.append(f.label);
      }
      const spec=()=>Object.fromEntries(Object.entries(fields).map(([k,input])=>[k,input.valueAsNumber]));
      const thumb=furnitureThumbnail(key,true),actions=el('div','cad-photo-actions');
      const roomStatus=el('p','cad-status');roomStatus.setAttribute('role','status');
      const room=roomArControl(()=>core.template(key,t,spec()),roomStatus);
      const apply=btn('apply',()=>{if(Object.values(fields).every(f=>f.reportValidity())&&insertTemplate(key,spec()))dialog.close();},{primary:true});
      function preview(){
        const ready=Object.values(fields).every(f=>f.validity.valid);apply.disabled=room.disabled=!ready;
        roomStatus.textContent='';
        thumb.draw(ready?core.template(key,t,spec()):[]);
      }
      actions.append(apply,room,btn('cancel',()=>dialog.close()));dialog.append(heading,thumb.figure,settings,actions,roomStatus);
      settings.addEventListener('input',preview);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      surface.append(dialog);rememberForm(dialog,key,actions);
      for(const [axis,n] of Object.entries(requested))fields[axis].value=n;
      dialog.showModal();preview();
    }
    function addTemplate(key){
      if(key==='entryConsole'||key==='wallMirror'){configureConsoleOrMirror(key);return;}
      if(key==='sofaSet'){openSeatingWorkbench(key);return;}
      if(key==='nestingSet'){configureNestingSet();return;}
      if(key==='storageStudio'||key==='wardrobeCarcass'){configureStorage(key==='storageStudio'?'':key);return;}
      if(key==='coffeeTable'||key==='sideTable'){configureTable(key);return;}
      if(seatingFamilies.includes(key)){openSeatingWorkbench(key);return;}
      insertTemplate(key);
    }
    function configureSeatingPlan(key){
      const frame=key==='sofaFrame';
      if(!beforeAction())return;
      const dialog=el('dialog','cad-sheet-dialog cad-sofa-dialog');
      const title=el('h3','',t(key));title.id=prefix+'-sofa-title';
      dialog.setAttribute('aria-labelledby',title.id);
      const settings=el('div','cad-sheet-settings'),fields={};
      for(const [name,value] of Object.entries(frame?{width:2280,depth:950,stock:18,rail:120,braces:3}:{width:2280,depth:950,arm:240,seatDepth:600,seats:3,gap:0})){
        const fieldKey=name==='arm'?'sofaArmWidth':'sofa'+name[0].toUpperCase()+name.slice(1);
        const measure=field(fieldKey,value,'number');measure.input.min=name==='gap'?'0':'1';measure.input.required=true;
        if(name==='seats'){measure.input.step='1';measure.input.max='6';measure.input.inputMode='numeric';}
        if(name==='gap')measure.input.max='50';
        if(name==='braces'){measure.input.step='1';measure.input.max='10';measure.input.inputMode='numeric';}
        fields[name]=measure.input;settings.append(measure.label);
      }
      const notice=el('p','cad-status');notice.setAttribute('role','status');
      const finish=field('frameFinish',undefined,'select',t('previewMaterial'));
      if(frame){
        for(const wood of ['oak','american-walnut','turkish-walnut','veined-veneer','striped-veneer']){
          finish.input.append(option(wood,t('material_'+wood)));
        }
        settings.append(finish.label);
      }
      const dimensions=()=>{
        const values=Object.fromEntries(Object.entries(fields).map(([name,input])=>[name,input.valueAsNumber]));
        if(frame)values.finish=finish.input.value;
        return values;
      };
      const diagram=svg('svg',{viewBox:'0 0 480 200',role:'group','aria-label':t('sofaPlan')});
      diagram.classList.add('cad-sofa-plan');
      const figure=el('figure','cad-sofa-figure'),caption=el('figcaption','cad-muted');
      const cutList=el('ul','cad-sofa-cut-list');
      figure.append(caption,diagram,cutList);cutList.hidden=!frame;
      function drawPlan(){
        const spec=dimensions();let parts;
        try{parts=core.template(key,t,spec);}catch{
          cutList.replaceChildren();
          diagram.replaceChildren();diagram.setAttribute('visibility','hidden');diagram.setAttribute('aria-label',t('sofaPlan'));
          caption.textContent=t('sofaPlan');notice.textContent=t('sofaDimensionsInvalid');return;
        }
        notice.textContent='';diagram.removeAttribute('visibility');diagram.replaceChildren();
        caption.textContent=t('sofaPlan')+' · '+pretty(spec.width)+' × '+pretty(spec.depth)+' mm';
        const scale=Math.min(376/spec.width,138/spec.depth),w=spec.width*scale,h=spec.depth*scale;
        const x=(480-w)/2,y=(200-h)/2,arm=spec.arm*scale,seat=spec.seatDepth*scale;
        // Dimension labels share the same fields as the form, including keyboard editing.
        for(const axis of ['width','depth']){
          const horizontal=axis==='width',label=pretty(spec[axis])+' mm';
          const line=svg('path',{d:horizontal?
            `M ${x} ${y+h+4} v 9 m 0 -4 H ${x+w} m 0 -5 v 9`:
            `M ${x-5} ${y} h -9 m 4 0 V ${y+h} m -4 0 h 9`,class:'cad-plan-dim-line'});
          const lx=horizontal?x+w/2:x-22,ly=horizontal?y+h+23:y+h/2;
          const dim=svg('g',{class:'cad-plan-dim-label',role:'button',tabindex:'0','aria-label':fields[axis].closest('label').textContent+' '+label,
            transform:'translate('+lx+' '+ly+')'+(horizontal?'':' rotate(-90)')});
          const hit=svg('rect',{x:-45,y:-10,width:90,height:20,rx:6});
          const value=svg('text',{'text-anchor':'middle','dominant-baseline':'central',direction:'ltr'});
          value.textContent=label;dim.append(hit,value);
          const edit=()=>{fields[axis].focus();fields[axis].select();};
          dim.addEventListener('click',edit);
          dim.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();edit();}});
          diagram.append(line,dim);
        }
        const rear=h-seat,rail=rear*.35;
        function shape(key,label,left,top,width,height,radius){
          const rect=svg('rect',{x:left,y:top,width,height,rx:radius,'data-sofa-component':key});
          const title=svg('title');title.textContent=t(label);rect.append(title);diagram.append(rect);
        }
        if(frame){
          const plan=core.sofaFramePlan(spec);
          const component={longRails:'back',endRails:'arm',braces:'seat'};
          diagram.setAttribute('aria-label',t('sofaPlan')+' · '+t('sofaFrameOpening')+' '+pretty(plan.clearOpening)+' mm');
          for(const member of plan.members){
            const label=parts.find(part=>part.id===member.partId).name;
            const rect=svg('rect',{x:x+member.x*scale,y:y+member.y*scale,
              width:member.width*scale,height:member.depth*scale,'data-sofa-component':component[member.partId]});
            const title=svg('title');title.textContent=label;rect.append(title);diagram.append(rect);
          }
          caption.textContent+=' · '+t('sofaFrameOpening')+' '+pretty(plan.clearOpening)+' mm';
          cutList.replaceChildren(...parts.map(p=>{
            const row=el('li','cad-sofa-cut-row');
            const quantity=el('strong','cad-sofa-cut-quantity',pretty(p.quantity)+' ×');
            quantity.dir='ltr';
            const label=el('span','cad-sofa-cut-name',p.name);
            const dimensions=el('bdi','cad-sofa-cut-dimensions',
              [p.width,p.height,p.thickness].map(pretty).join(' × ')+' mm');
            dimensions.dir='ltr';
            row.append(quantity,label,dimensions);
            return row;
          }));
          return;
        }
        shape('base','sofaBase',x+arm,y,w-2*arm,h,1);
        shape('back','back',x+arm,y,w-2*arm,rail,2);
        for(const left of [x,x+w-arm])shape('arm','sofaArm',left,y,arm,h,3);
        const cushion=parts.find(p=>p.id==='seatPads').width*scale;
        for(let i=0;i<spec.seats;i++){
          const left=x+arm+i*(cushion+spec.gap*scale);
          shape('back-pad','backPad',left,y+rail,cushion,rear-rail,2);
          shape('seat','seatPad',left,y+rear,cushion,seat,Math.min(4,cushion/8,seat/8));
        }
      }
      settings.addEventListener('input',drawPlan);
      const suggest=btn('sofaSuggest',()=>{
        const {width,depth,gap}=dimensions();
        if(![width,depth,gap].every(Number.isFinite)){notice.textContent=t('sofaDimensionsInvalid');return;}
        const rounded=n=>Math.round(n/10)*10;
        const arm=Math.max(50,Math.min(250,rounded(width*.09),Math.floor((width-300)/2)));
        const span=width-2*arm;
        const seats=Math.max(1,Math.min(6,Math.round(span/590),Math.floor((span+gap)/(300+gap))));
        const seatDepth=Math.min(depth-80,Math.max(300,rounded(depth*.65)));
        try{core.template('sofa',t,{width,depth,gap,arm,seats,seatDepth});}
        catch{notice.textContent=t('sofaDimensionsInvalid');return;}
        for(const [key,value] of Object.entries({arm,seats,seatDepth}))fields[key].value=value;
        drawPlan();
      });
      const actions=el('div','cad-photo-actions');
      actions.append(btn('apply',()=>{
        if(!Object.values(fields).every(input=>input.reportValidity()))return;
        try{if(insertTemplate(key,dimensions()))finishSeating(dialog);}
        catch{notice.textContent=t('sofaDimensionsInvalid');}
      },{primary:true}),btn('cancel',()=>finishSeating(dialog)));
      const header=el('header','cad-seating-header');header.append(title);const previousFamily=seatingPicker(dialog,key,header);
      dialog.classList.add('cad-plan-workbench');
      const formBody=el('div','cad-plan-settings');
      formBody.append(settings,...(frame?[]:[suggest]));
      if(frame)formBody.append(cutList);
      dialog.append(header,figure,formBody,notice,actions);drawPlan();
      surface.append(dialog);if(rememberForm(dialog,key,actions,{previousView:previousFamily}))drawPlan();dialog.showModal();
    }
    function selectPart(partId){
      if(!beforeAction())return false;
      selected=partId;refresh();return true;
    }
    function newOutline(){
      if(!beforeAction())return;
      if(currentView!==2)previewSelectedPart(2);
      editGeneration++;trace=[];traceRules=[];undonePoints=[];nextSegment={};mode='outline';recipe=null;refresh();msg('trace');
    }
    let traceRules=[],undonePoints=[],nextSegment={},solidCornerPart='',syncSketchPalette=null,sketchRectangle=false;
    function readSketchPoints(){
      const value=inspector.querySelector('[data-cad-field="vertices"]').value.trim();
      return value?parsePoints(value):[];
    }
    function undoSketchPoint(){
      const points=readSketchPoints();if(!points.length)return;
      const point=points.pop(),edge=points.length-1;
      undonePoints.push({point,rules:traceRules.filter(rule=>rule.edge>=edge)});
      trace=points;traceRules=traceRules.filter(rule=>rule.edge<edge);
      formDirty=true;renderInspector();updateFlags();paint();
    }
    function redoSketchPoint(){
      if(!undonePoints.length)return;
      const points=readSketchPoints(),next=undonePoints.pop();
      points.push(next.point);trace=points;traceRules.push(...next.rules);
      formDirty=true;renderInspector();updateFlags();paint();
    }
    function appendSketchPoint(target,exact=false){
      if(mode!=='outline')return;
      const points=readSketchPoints();
      if(points.length>=core.limits.vertices)throw Error('tooLarge');
      const start=points.at(-1),end=core.constrainedEndpoint(start||[0,0],target,start?nextSegment:{});
      if(exact&&Math.hypot(end[0]-target[0],end[1]-target[1])>1e-6)throw Error('sketchConflict');
      if(start&&Math.hypot(end[0]-start[0],end[1]-start[1])<1e-7)throw Error('badGeometry');
      if(sketchRectangle&&start){
        if(Math.min(Math.abs(start[0]-end[0]),Math.abs(start[1]-end[1]))<1e-7)throw Error('badGeometry');
        points.push([end[0],start[1]],end,[start[0],end[1]]);
        traceRules=[{edge:0,axis:'horizontal'},{edge:1,axis:'vertical'},{edge:2,axis:'horizontal'}];sketchRectangle=false;
      }else{
        if(start&&Object.keys(nextSegment).length)traceRules.push({...nextSegment,edge:points.length-1});
        points.push(end);
      }
      trace=points;undonePoints=[];formDirty=true;renderInspector();updateFlags();paint();msg('');
    }
    function segmentFields(rule={}){
      const axis=field('sketchAxis',undefined,'select'),length=field('sketchLength',rule.length??'','number');
      for(const [value,key] of [['','sketchFree'],['horizontal','sketchHorizontal'],['vertical','sketchVertical']])
        axis.input.append(option(value,t(key)));
      axis.input.value=rule.axis||'';length.input.min='0.000001';length.input.dir='ltr';
      function read(){
        const value={};
        if(axis.input.value)value.axis=axis.input.value;
        if(length.input.validity.badInput)throw Error('badGeometry');
        if(length.input.value!==''){
          if(!Number.isFinite(length.input.valueAsNumber)||length.input.valueAsNumber<=0)throw Error('badGeometry');
          value.length=length.input.valueAsNumber;
        }
        return value;
      }
      return {axis,length,read};
    }
    function createSketchPalette(intersectionButton){
      const dock=el('section','cad-trace-actions cad-sketch-palette'),bar=el('div','cad-sketch-bar');
      dock.dir=lang==='ar'?'rtl':'ltr';dock.setAttribute('aria-label',t('sketchPalette'));
      const options=el('div','cad-sketch-options');options.hidden=true;options.id=prefix+'-sketch-options';
      const toggle=btn('sketchPalette',()=>setOpen(options.hidden)),undoPoint=btn('sketchLastPoint',undoSketchPoint,{small:true});
      toggle.setAttribute('aria-controls',options.id);toggle.setAttribute('aria-expanded','false');
      function setOpen(open){
        options.hidden=!open;dock.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open));
      }
      const finish=btn('closeOutline',finishOutline,{primary:true}),cancel=btn('cancel',cancelEdit,{small:true});
      cancel.replaceChildren(svg('svg',{width:20,height:20,viewBox:'0 0 24 24','aria-hidden':'true'}));
      cancel.firstChild.append(svg('path',{d:'m6 6 12 12M18 6 6 18',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round'}));
      bar.append(toggle,undoPoint,finish,cancel);
      const axes=el('div','cad-sketch-axes');axes.setAttribute('role','group');axes.setAttribute('aria-label',t('sketchAxis'));
      function setInspectorField(key,value,event){
        const input=inspector.querySelector('[data-cad-field="'+key+'"]');
        if(input){input.value=value;input.dispatchEvent(new Event(event,{bubbles:true}));}
      }
      const axisButtons=[['','sketchFree','L'],['horizontal','sketchHorizontal','X'],['vertical','sketchVertical','Y']].map(([axis,key,shortcut])=>{
        const button=btn(key,()=>setInspectorField('sketchAxis',axis,'change'));
        button.dataset.axis=axis;button.setAttribute('aria-keyshortcuts',shortcut);button.title=t(key)+' ('+shortcut+')';axes.append(button);return button;
      });
      const rectangle=btn('sketchRectangle',()=>{
        if(trace.length>1)return;
        setInspectorField('sketchLength','','input');setInspectorField('sketchAxis','','change');
        sketchRectangle=true;syncSketchPalette();
      });
      rectangle.setAttribute('aria-keyshortcuts','R');rectangle.title=t('sketchRectangle')+' (R)';axes.append(rectangle);
      undoPoint.setAttribute('aria-keyshortcuts','Backspace Control+z Meta+z');finish.setAttribute('aria-keyshortcuts','Enter');
      const length=field('sketchPaletteLength','','number',t('sketchLength'));length.input.min='0.000001';length.input.dir='ltr';
      length.input.addEventListener('input',()=>{
        if(!guard())return;
        setInspectorField('sketchLength',length.input.value,'input');
        if(length.input.validity.badInput)nextSegment={...nextSegment,length:NaN};
      });
      const snapButton=btn('intersectionSnap',()=>intersectionButton.click());snapButton.dataset.cadAction='sketchPaletteSnap';
      const coordinates=el('div','cad-sketch-coordinates'),x=field('sketchPointX','','number'),y=field('sketchPointY','','number');
      x.input.dir=y.input.dir='ltr';x.input.required=y.input.required=true;
      const add=btn('sketchAddPoint',()=>{
        if(!x.input.reportValidity()||!y.input.reportValidity())return;
        appendSketchPoint([x.input.valueAsNumber,y.input.valueAsNumber],true);
        x.input.value=y.input.value='';x.input.focus({preventScroll:true});
      });
      for(const input of [x.input,y.input])input.addEventListener('keydown',e=>{
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();add.click();}
      });
      const redoPoint=btn('sketchRedoPoint',redoSketchPoint);
      redoPoint.setAttribute('aria-keyshortcuts','Control+Shift+z Meta+Shift+z Control+y');
      coordinates.append(x.label,y.label,add);options.append(axes,length.label,snapButton,coordinates,redoPoint);
      dock.append(bar,options);
      syncSketchPalette=()=>{
        if(mode!=='outline'){setOpen(false);sketchRectangle=false;x.input.value=y.input.value='';return;}
        if(trace.length>1)sketchRectangle=false;
        rectangle.disabled=trace.length>1;rectangle.setAttribute('aria-pressed',String(sketchRectangle));
        axisButtons.forEach(button=>button.setAttribute('aria-pressed',String(!sketchRectangle&&button.dataset.axis===(nextSegment.axis||''))));
        if(document.activeElement!==length.input)length.input.value=inspector.querySelector('[data-cad-field="sketchLength"]')?.value||'';
        undoPoint.disabled=!trace.length;redoPoint.disabled=!undonePoints.length;finish.disabled=trace.length<3;
        snapButton.setAttribute('aria-pressed',String(intersectionSnap));
      };
      return dock;
    }
    function parsePoints(value){
      if(!value.trim())throw Error('badGeometry');
      return value.trim().split(/\r?\n/).map(line=>{
        const normalized=line.trim().replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660))
          .replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x6f0)).replace(/٫/g,'.').replace(/−/g,'-');
        const pair=normalized.split(/\s*[,;،؛]\s*|\s+/);
        if(pair.length!==2||pair.some(v=>v===''||!Number.isFinite(Number(v))))throw Error('badGeometry');
        return pair.map(Number);
      });
    }
    function finishOutline(){
      const value=inspector.querySelector('textarea').value;
      const shape=core.makeOutline(parsePoints(value));
      const p={...shape,id:id(),name:t('outline')+' '+(project.parts.length+1),quantity:1,material:'',edgeConstraints:traceRules};
      commit({...project,parts:[...project.parts,p]},p.id,{fit:true});
    }
    function cancelEdit(){
      gesture=null;trace=[];mode='select';formDirty=false;titleDirty=false;projectInput.value=project.name;
      refresh();msg('');
    }
    const viewModes=[[2,'drawingView'],[3,'photo3d'],[5,'realisticView']];
    function syncViewNavigation(){
      syncCanvasAction?.();
      if(!viewSwitch||!toolsRow)return;
      const expanded=surface.classList.contains('cad-expanded')||document.fullscreenElement===surface;
      for(const [value,key] of viewModes){
        const control=viewSwitch.querySelector('[data-cad-action="'+key+'"]'),selected=value===currentView;
        control.setAttribute('aria-pressed',String(selected));
        const label=selected?t(expanded?'restorePreview':'fullscreen'):t(key);
        control.title=label;
        if(selected)control.setAttribute('aria-description',label);
        else control.removeAttribute('aria-description');
      }
      const back=toolsRow.querySelector('[data-cad-action="backToMain"]');
      if(back){
        const toolsOpen=surface.querySelector('.cad-command-drawer[open],.cad-sketch-palette:not([hidden]) [aria-expanded="true"]');
        const label=t(toolsOpen?'stepBack':surface.matches('.cad-inspecting,.cad-inspector-active')?'returnCanvas':currentView===2?'backToMain':'returnPlan');
        back.title=label;back.setAttribute('aria-label',label);
      }
    }
    function dimensionModes(current,change,expand){
      const group=el('div','cad-mode-switch cad-view-segments');
      group.setAttribute('role','group');group.setAttribute('aria-label',t('displayMode'));
      for(const [value,key] of viewModes){
        const button=btn(key,()=>{
          if(currentView===value)return expand(button);
          change(value);
          if(currentView===value){
            // Embedded hosts use a floating drawer over the preview. A view
            // change hands control to the model, while the CAD route keeps
            // its independently docked tool pane available.
            if(!onCanvasRoute&&value!==2){
              const embeddedDrawer=toolsRow.querySelector('.cad-command-drawer[open]');
              if(embeddedDrawer){embeddedDrawer.open=false;drawerOpen=false;}
            }
            (value===2?board:viewHost.querySelector('.cad-orbit-surface'))?.focus({preventScroll:true});
          }
        });
        const expandIcon=icon('fullscreen');expandIcon.classList.add('cad-mode-expand-glyph');
        button.replaceChildren(el('bdi','',value+'D'),expandIcon);
        button.setAttribute('aria-label',value+'D · '+t(key));
        button.setAttribute('aria-pressed',String(value===current));group.append(button);
      }
      const scan=btn('photoTrace',photoTrace,{small:true});
      scan.dataset.cadAction='scanFromModes';group.append(scan);
      return group;
    }
    function previewSelectedPart(initial=3,renderOnReady=false){
      if(parkedPreview&&initial!==2){
        const savedPreview=parkedPreview;
        if(revision===savedPreview.revision&&selected===savedPreview.selected&&(initial===savedPreview.view||planeDraftActive)){
          currentView=savedPreview.view;surface.dataset.view=String(currentView);info.hidden=true;
          info.parentElement.querySelector('.cad-empty').hidden=true;board.style.display='none';viewHost.hidden=false;
          projectInput.readOnly=false;parkedPreview=null;syncViewNavigation();msg('');
          (viewHost.querySelector('.cad-plane-controls:not([hidden]) textarea')||viewHost.querySelector('.cad-orbit-surface'))?.focus({preventScroll:true});return;
        }
        parkedPreview=null;
      }
      if(!beforeAction())return;
      if(initial!==5||project.parts.length)surface.dataset.view=String(initial);
      if(initial===2){
        currentView=2;viewSequence++;viewHost.hidden=true;viewHost.replaceChildren();board.style.display='';info.hidden=false;
        info.parentElement.querySelector('.cad-empty').hidden=!!project.parts.length||mode==='outline';
        syncViewNavigation();
        paint();board.focus({preventScroll:true});return;
      }
      const selectedPart=getPart()||project.parts[0];if(!selectedPart&&initial===5){msg('waiting');return;}
      const part=selectedPart||{type:'panel',x:0,y:0,width:600,height:350};
      const selectedAtOpen=selected;
      currentView=initial;
      info.parentElement.querySelector('.cad-empty').hidden=true;
      syncViewNavigation();
      board.style.display='none';info.hidden=true;viewHost.hidden=false;viewHost.replaceChildren();
      const owner=epoch,version=revision;
      let geometry,library,mirrorShader,assemblyTools,loadSequence=++viewSequence;
      const panel=el('section','cad-inline-preview'),preview=svg('svg',{role:'img','aria-label':t('photo3d')});
      preview.style.cssText='display:block;width:100%;height:300px;background:#e8eff1;border-radius:12px';
      const thickness=field('previewThickness',part.thickness??18,'number',t('photoThickness'));
      thickness.input.min='0';thickness.input.required=true;
      const note=el('p','cad-status');note.setAttribute('role','status');
      const dims=core.size(part);
      const dimensions=el('p','cad-muted',t('previewDimensions')+' '+pretty(dims.width)+' × '+pretty(dims.height)+' mm');dimensions.dir='auto';
      const appearance=el('div','cad-realistic-controls');appearance.hidden=initial!==5;
      const material=field('previewMaterial',undefined,'select',t('previewMaterial'));
      const light=field('previewLight','65','range',t('previewLight'));light.input.min='20';light.input.max='100';light.input.step='1';
      let customImage=part.finishImage||'',importToken=0;
      const swatches=el('div','cad-finish-swatches');
      swatches.setAttribute('role','radiogroup');swatches.setAttribute('aria-label',t('previewMaterial'));
      const upload=el('input');upload.type='file';upload.accept='image/jpeg,image/png,image/webp';upload.hidden=true;
      upload.dataset.cadField='finishImage';
      const importFinish=btn('importFinish',()=>upload.click());
      const applyFinish=btn('applyFinish',()=>{
        if(!library||!selectedPart||!beforeAction()||!library.finishes[material.input.value])return;
        const key=material.input.value,next={...part,finish:key};
        if(key==='custom'){if(!customImage)return;next.finishImage=customImage;}else delete next.finishImage;
        commit({...project,parts:project.parts.map(p=>p.id===part.id?next:p)});
      },{primary:true});
      function tileURL(key,image=customImage){
        const url=library?.finishTexture(key,image);
        return !url||key==='custom'?url:new URL(url,scriptBase).href;
      }
      function updateSelection(){
        importToken++;
        const key=material.input.value;
        for(const button of swatches.children){
          const active=key===button.dataset.finishKey;
          button.setAttribute('aria-checked',String(active));button.tabIndex=active?0:-1;
        }
        applyFinish.disabled=key===(part.finish||(core.isMirrorGlass?.(part)?'mirror':'oak'))&&(key!=='custom'||customImage===part.finishImage);
        render();
      }
      function buildLibrary(value){
        material.input.replaceChildren();swatches.replaceChildren();
        for(const [key,profile] of Object.entries(library.finishes)){
          if((key==='custom'&&!customImage)||(key==='webbing'&&part.finish!=='webbing'))continue;
          const label=t('material_'+key);material.input.append(option(key,label));
          const button=el('button','cad-finish-swatch');button.type='button';button.dataset.finishKey=key;
          button.setAttribute('role','radio');button.setAttribute('aria-label',label);button.title=label;
          const sample=el('span','cad-finish-sample');sample.style.backgroundColor=profile.color;
          const url=tileURL(key);
          if(url){const img=el('img');img.alt='';img.loading='lazy';img.src=url;sample.append(img);}
          button.append(sample);swatches.append(button);
          button.addEventListener('click',()=>{
            if(!guard())return;material.input.value=key;updateSelection();
          });
        }
        material.input.value=library.finishes[value]&&material.input.querySelector('option[value="'+value+'"]')?value:'oak';
        updateSelection();
      }
      swatches.addEventListener('keydown',event=>{
        const list=[...swatches.children],from=list.indexOf(event.target);if(from<0)return;
        const rtl=getComputedStyle(swatches).direction==='rtl';
        let i=from;
        switch(event.key){
          case 'ArrowRight':i+=rtl?-1:1;break;
          case 'ArrowLeft':i+=rtl?1:-1;break;
          case 'Home':i=0;break;
          case 'End':i=list.length-1;break;
          default:return;
        }
        event.preventDefault();const next=list[(i+list.length)%list.length];next.focus();next.click();
      });
      upload.addEventListener('change',async()=>{
        const file=upload.files?.[0];upload.value='';if(!file||!guard())return;
        const request=++importToken,active=()=>alive&&panel.isConnected&&loadSequence===viewSequence&&version===revision&&owner===epoch&&request===importToken&&guard();
        try{
          const {readCustomFinish}=await import(new URL('cad-custom-finish.mjs',scriptBase));
          const image=await readCustomFinish(file);
          if(!active())return;
          customImage=image;buildLibrary('custom');
          swatches.querySelector('[data-finish-key="custom"]')?.focus({preventScroll:true});
        }catch(error){if(active())note.textContent=t(error.message==='tooLarge'?'tooLarge':'invalidFinishImage');}
      });
      const finishControls=el('div','cad-finish-controls');
      finishControls.append(material.label,importFinish,applyFinish,upload);
      appearance.append(swatches,finishControls,light.label);
      const isMirror=source=>source.finish==='mirror'||core.isMirrorGlass?.(source);
      const mirrorReference=isMirror(part)?part:(part.furnitureUnit?
        project.parts.find(source=>source.furnitureUnit?.id===part.furnitureUnit.id&&isMirror(source)):null);
      const makeCamera=()=>({partId:selectedAtOpen,
        yaw:mirrorReference?Math.PI-.27-(mirrorReference.pose?.rotation[2]||0)*Math.PI/180:Math.PI/4,
        pitch:mirrorReference?.pose?.rotation[0]===90?.18:Math.PI/6,zoom:1,panX:0,panY:0});
      if(!solidCamera)solidCamera=makeCamera();
      let camera=solidCamera,isolatedPart=false;
      let visibleFaces=[],draft=null,stroke=null,frame=0;
      const paintTools=el('details','cad-face-paint'),paintFields=el('div','cad-view-controls');
      const paintTarget=field('paintTarget',undefined,'select'),paintColor=field('paintColor','#638c87','color');
      const applyColor=btn('apply',()=>saveFaceColor(paintColor.input.value),{primary:true});
      const clearColor=btn('clearFaceColor',()=>saveFaceColor(null));
      const palette=el('datalist');palette.id=prefix+'-face-colors';
      for(const value of ['#638c87','#f3ead8','#814a36','#24496c','#ba533e','#252a31'])palette.append(option(value,value));
      paintColor.input.setAttribute('list',palette.id);
      paintFields.append(paintTarget.label,paintColor.label,palette,applyColor,clearColor);
      paintTools.append(el('summary','cad-button',t('facePaint')),paintFields);paintTools.hidden=!selectedPart;
      function loadFaceColor(){
        const color=part.faceColors?.[paintTarget.input.value];
        if(color)paintColor.input.value=color;
        clearColor.disabled=!color;applyColor.disabled=!paintTarget.input.value;
      }
      paintTarget.input.addEventListener('change',loadFaceColor);
      function saveFaceColor(color){
        const face=paintTarget.input.value;
        if(!selectedPart||!face||planeDraftActive||!panel.isConnected||owner!==epoch||version!==revision||!beforeAction())return;
        const faceColors={...part.faceColors};
        if(color===faceColors[face])return;
        if(color)faceColors[face]=color;else delete faceColors[face];
        commit({...project,parts:project.parts.map(p=>p.id===part.id?{...p,faceColors}:p)},part.id);
        const controls=viewHost.querySelector('.cad-face-paint');
        if(controls){controls.dataset.preferredFace=face;controls.open=true;controls.querySelector('summary').focus({preventScroll:true});}
      }
      function faceLabel(id){return id.startsWith('side:')?t('faceSide')+' '+(Number(id.slice(5))+1):t(id==='top'?'faceTop':'faceBottom');}
      function updatePaintTargets(){
        if(!paintTools.open)return;
        const prior=paintTools.dataset.preferredFace||paintTarget.input.value;
        delete paintTools.dataset.preferredFace;
        const ids=visibleFaces.filter(face=>{
          if(face.piece!==activePiece)return false;
          if(pieces.length===1&&part.type!=='outline')return true;
          const center=face.screen.reduce(([x,y],p)=>[x+p[0]/face.screen.length,y+p[1]/face.screen.length],[0,0]);
          const samples=[center,...face.screen.map(([x,y])=>[x*.98+center[0]*.02,y*.98+center[1]*.02])];
          return samples.some(point=>{const hit=geometry.pickFace(visibleFaces,point);return hit?.piece===activePiece&&hit.face===face.id;});
        }).map(f=>f.id);
        if(ids.join(',')===paintTarget.input.dataset.faces)return;
        paintTarget.input.dataset.faces=ids.join(',');
        paintTarget.input.replaceChildren(...ids.map(id=>option(id,faceLabel(id))));
        if(ids.includes(prior))paintTarget.input.value=prior;
        else if(ids.includes('top'))paintTarget.input.value='top';
        loadFaceColor();
      }
      paintTools.addEventListener('toggle',updatePaintTargets);
      const plane=el('div','cad-plane-controls'),planeField=field('planeVertices','','textarea',t('vertices'));
      planeField.input.rows=4;planeField.input.dir='ltr';plane.hidden=true;
      const datumPlane=field('workPlane',undefined,'select');
      for(const name of ['XY','XZ','YZ'])datumPlane.input.append(option(name,name));
      const planeRotation=()=>datumPlane.input.value==='XZ'?[90,0,0]:datumPlane.input.value==='YZ'?[90,0,90]:[0,0,0];
      function projectPlane([x,y]){
        const transform=geometry.rigidTransform({origin:geometry.partPose(part).origin,rotation:planeRotation()});
        return geometry.projectPoint(transform.point([x,y,0]),camera);
      }
      function unprojectPlane([x,y]){
        const o=projectPlane([0,0]);x-=o[0];y-=o[1];
        const a=projectPlane([1,0]).map((n,i)=>n-o[i]),b=projectPlane([0,1]).map((n,i)=>n-o[i]),det=a[0]*b[1]-a[1]*b[0];
        if(Math.abs(det)<0.001)throw Error('badGeometry');
        return [(x*b[1]-y*b[0])/det,(y*a[0]-x*a[1])/det];
      }
      function planePoints(){return planeField.input.value.trim()?parsePoints(planeField.input.value):[];}
      function planeEnd(){planeDraftActive=false;plane.hidden=true;draw.hidden=false;drawFace.hidden=!selectedPart;inspector.inert=false;updateFlags();render();}
      const draw=btn('drawPlane',()=>{
        if(!beforeAction())return;
        planeDraftActive=true;plane.hidden=false;draw.hidden=true;drawFace.hidden=true;inspector.inert=true;planeField.input.value='';updateFlags();render();
      });
      const removePoint=btn('planeUndo',()=>{
        try{const points=planePoints();points.pop();planeField.input.value=points.map(p=>p.join(', ')).join('\n');render();}catch{note.textContent=t('badGeometry');}
      });
      const cancelPlane=btn('cancel',planeEnd);
      const finishPlane=btn('closeOutline',()=>{
        if(!planeDraftActive||owner!==epoch||version!==revision||selected!==selectedAtOpen||!guard())return;
        try{
          const depth=thickness.input.valueAsNumber;
          if(!Number.isFinite(depth)||depth<=0)throw Error('badGeometry');
          const shape=core.makeOutline(planePoints());
          const next={...shape,x:part.x+shape.x,y:part.y+shape.y,id:id(),name:t('outline')+' '+(project.parts.length+1),quantity:1,material:'',thickness:depth};
          if(datumPlane.input.value!=='XY'||part.pose){
            const rotation=planeRotation(),basis=geometry.rigidTransform({origin:geometry.partPose(part).origin,rotation});
            next.pose={origin:basis.point([shape.x,shape.y,0]),rotation};
          }
          const candidate=core.validateProject({...project,parts:[...project.parts,next]});
          planeDraftActive=false;inspector.inert=false;commit(candidate,next.id,{fit:true});
        }catch{note.textContent=t('badGeometry');}
      },{primary:true});
      plane.append(el('p','cad-muted',t('planeHelp')),datumPlane.label,planeField.label,removePoint,finishPlane,cancelPlane);
      datumPlane.input.addEventListener('change',render);
      planeField.input.addEventListener('input',render);
      const contour=core.partVertices(part);
      const vertices=()=>contour;
      const pieces=(selectedPart?project.parts:[part]).map((source,index)=>{
        const points=core.partVertices(source);
        return {source,index,points,mirror:isMirror(source),dims:core.size(source),depth:source.thickness??18,nodes:new Map()};
      });
      const activePiece=pieces.find(piece=>piece.source===part);
      const touchHelp=el('span','cad-muted',t('orbitHint'));
      const solidCornerTools=el('details','cad-face-paint'),cornerFields=el('div','cad-view-controls');
      const solidVertex=field('solidCorner',undefined,'select',t('angleVertex')),solidCut=field('sketchSetback','','number');
      solidCornerTools.hidden=!selectedPart||initial!==3||!['outline','panel'].includes(part.type);
      solidCornerTools.open=!solidCornerTools.hidden&&solidCornerPart===part.id;
      contour.forEach((_,i)=>solidVertex.input.append(option(i,String(i+1))));
      solidVertex.input.onchange=()=>render();
      solidCornerTools.addEventListener('toggle',()=>{
        if(!panel.isConnected)return;
        solidCornerPart=solidCornerTools.open?part.id:'';render();
      });
      const cornerLayer=svg('g',{'data-solid-corners':''});
      function saveCorner(next){
        if(!panel.isConnected||version!==revision||owner!==epoch||!guard()||!beforeAction())return;
        if(part.pose){
          const origin=geometry.rigidTransform(part.pose).point([next.x-part.x,next.y-part.y,0]);
          next={...next,pose:{...part.pose,origin}};
        }
        commit({...project,parts:project.parts.map(p=>p.id===part.id?next:p)},part.id);
      }
      cornerFields.append(solidVertex.label,solidCut.label,btn('sketchChamfer',()=>saveCorner(core.editSketchCorner(part,Number(solidVertex.input.value),{chamfer:solidCut.input.valueAsNumber}))));
      solidCornerTools.append(el('summary','cad-button',t('sketchCorners')),cornerFields);
      function drawSolidCorners(){
        cornerLayer.replaceChildren();
        if(solidCornerTools.hidden||!solidCornerTools.open||planeDraftActive)return;
        const face=visibleFaces.find(f=>f.piece===activePiece&&(f.id==='top'||f.id==='bottom'));
        if(!face)return;
        const p=contact?.cornerPreview||part,offset=[p.x-part.x,p.y-part.y];
        const screen=core.partVertices(p).map(([x,y])=>geometry.projectOnFace(face,[(x+offset[0])/dims.width,(y+offset[1])/dims.height]));
        if(contact?.cornerPreview)cornerLayer.append(svg('polygon',{points:screen.map(q=>q.join(',')).join(' '),fill:'none',stroke:'var(--cad-teal)','stroke-width':2,'stroke-dasharray':'5 3','vector-effect':'non-scaling-stroke'}));
        const unit=1/Math.max(.00001,preview.getScreenCTM()?.a||1);
        screen.forEach(([cx,cy],i)=>{
          const hit=geometry.pickFace(visibleFaces,[cx,cy]);
          if(hit&&hit.piece!==activePiece)return;
          const attrs={cx,cy,'data-solid-corner':i};
          cornerLayer.append(svg('circle',{...attrs,r:unit*14,fill:'transparent'}),svg('circle',{...attrs,r:unit*(i===Number(solidVertex.input.value)?6:4),class:'cad-grip','vector-effect':'non-scaling-stroke'}));
        });
        preview.append(cornerLayer);
      }
      function previewCorner(xy){
        if(!xy||!contact?.cornerPlane)return;
        const f=contact.cornerPlane,d=[xy[0]-contact.cornerStart[0],xy[1]-contact.cornerStart[1]];
        const du=(d[0]*f.dv[1]-d[1]*f.dv[0])/f.determinant,dv=(f.du[0]*d[1]-f.du[1]*d[0])/f.determinant;
        const a=contour[contact.cornerIndex];
        try{contact.cornerPreview=core.editSketchCorner(part,contact.cornerIndex,{point:[a[0]+snap(du*dims.width),a[1]+snap(dv*dims.height)]});}
        catch(error){contact.cornerPreview=null;handle(error);}
      }
      const sketchTools=el('div','cad-view-controls');sketchTools.hidden=true;
      const precision=el('details','cad-appearance'),precisionFields=el('div','cad-properties');
      const planeChoice=field('sketchFace',undefined,'select'),uvFields=['U','V'].map(k=>field('sketch'+k,'','number',k+' (mm)'));
      const faceSegment=segmentFields(),faceStatus=el('output','cad-muted');
      const addCoordinate=btn('sketchPoint',()=>{
        const face=visibleFaces.find(f=>f.piece===activePiece&&f.id===planeChoice.input.value);
        if(!draft||!face){faceStatus.textContent=t('sketchPick');return;}
        const scale=geometry.faceSketchScale(face),uv=uvFields.map((f,i)=>f.input.valueAsNumber/scale[i]);
        if(!uv.every(Number.isFinite)||!appendUV(draft,face,uv)){faceStatus.textContent=t('badGeometry');return;}
        render();
      });
      precisionFields.append(planeChoice.label,...uvFields.map(f=>f.label),faceSegment.axis.label,faceSegment.length.label,addCoordinate);
      precision.append(el('summary','cad-button',t('sketchPrecision')),precisionFields);
      planeChoice.input.addEventListener('change',()=>{if(draft&&!draft.points.length){draft.face=planeChoice.input.value||null;render();}});
      function clearDraft(){
        draft=null;stroke=null;planeDraftActive=false;inspector.inert=false;sketchTools.hidden=true;
        draw.hidden=initial===5;drawFace.hidden=!selectedPart;touchHelp.textContent=t('orbitHint');preview.classList.remove('is-sketching');updateFlags();
      }
      const drawFace=btn('drawFace',()=>{
        if(!geometry||!selectedPart||!beforeAction())return;
        draft={face:null,points:[]};planeDraftActive=true;inspector.inert=true;draw.hidden=true;drawFace.hidden=true;
        faceStatus.textContent=t('sketchPick');faceSegment.axis.input.value='';faceSegment.length.input.value='';
        planeChoice.input.replaceChildren(option('',t('sketchPick')),...visibleFaces.filter(f=>f.piece===activePiece).map(f=>option(f.id,faceLabel(f.id))));
        sketchTools.hidden=false;touchHelp.textContent=t('faceSketchHint');preview.classList.add('is-sketching');updateFlags();render();
        preview.focus({preventScroll:true});preview.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      });
      const finishSketch=btn('finishSketch',()=>{
        if(!draft||draft.points.length<2||owner!==epoch||version!==revision||selected!==selectedAtOpen)return;
        const next={...part,thickness:thickness.input.valueAsNumber,faceSketches:[...(part.faceSketches||[]),draft]};
        const candidate=core.validateProject({...project,parts:project.parts.map(p=>p.id===part.id?next:p)});
        clearDraft();commit(candidate,part.id);
      },{primary:true});
      sketchTools.append(faceStatus,precision,btn('planeUndo',()=>{if(draft){draft.points.pop();if(!draft.points.length)draft.face=null;render();}}),finishSketch,btn('cancel',()=>{clearDraft();render();}));
      function pendingRender(){
        if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(alive&&panel.isConnected&&loadSequence===viewSequence)render();});
      }
      function localPoint(x,y){
        const ctm=preview.getScreenCTM();if(!ctm)return null;
        const p=preview.createSVGPoint();p.x=x;p.y=y;
        const q=p.matrixTransform(ctm.inverse());return [q.x,q.y];
      }
      function addFacePoint(target,xy){
        const hit=geometry.pickFace(visibleFaces,xy);if(!hit||hit.piece!==activePiece||(target.face&&hit.face!==target.face))return false;
        const face=visibleFaces.find(f=>f.piece===activePiece&&f.id===hit.face);
        return appendUV(target,face,hit.uv);
      }
      function appendUV(target,face,uv){
        const previous=target.points.at(-1);
        if(target.points.length>=core.limits.vertices)return false;
        if(previous){
          const scale=geometry.faceSketchScale(face);
          const mm=p=>p.map((v,i)=>v*scale[i]);
          try{uv=core.constrainedEndpoint(mm(previous),mm(uv),faceSegment.read()).map((v,i)=>v/scale[i]);}
          catch{return false;}
          if(Math.hypot(uv[0]-previous[0],uv[1]-previous[1])<0.000001)return false;
        }
        if(!geometry.faceContainsSegment(face,previous||uv,uv))return false;
        target.face=face.id;target.points.push(uv);return true;
      }
      function trackFacePoint(xy){
        if(!xy)return;
        // With a locked dimension a drag previews one exact segment.
        if((draft.points.length||stroke.points.length)&&(faceSegment.axis.input.value||faceSegment.length.input.value)){
          const trial={face:stroke.face,points:draft.points.length?draft.points.slice():stroke.points.slice(0,1)};
          if(addFacePoint(trial,xy))stroke=trial;
          return;
        }
        addFacePoint(stroke,xy);
      }
      const contacts=new Map();
      let contact=null,pinch=null,blockUntilUp=false,moveMode=false,moveProxy=[];
      function clearMoveProxy(){
        for(const group of moveProxy)group.removeAttribute('transform');
        moveProxy=[];
      }
      function planarDelta(start,end){
        if(!start||!end)return null;
        const zero=geometry.projectPoint([0,0,0],camera);
        const x=geometry.projectPoint([1,0,0],camera).map((n,i)=>n-zero[i]);
        const y=geometry.projectPoint([0,1,0],camera).map((n,i)=>n-zero[i]);
        const det=x[0]*y[1]-x[1]*y[0];
        if(Math.abs(det)<.05)return null;
        const dx=end[0]-start[0],dy=end[1]-start[1];
        return [(dx*y[1]-dy*y[0])/det,(dy*x[0]-dx*x[1])/det];
      }
      function pair(){
        const [a,b]=[...contacts.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
      }
      function zoomBy(factor){camera.zoom=Math.max(.01,Math.min(1024,camera.zoom*factor));}
      function altitude(value){return Math.max(-1.55,Math.min(1.55,value));}
      preview.classList.add('cad-orbit-surface');preview.setAttribute('tabindex','0');
      preview.addEventListener('pointerdown',e=>{
        if(e.button!==0||!geometry||!guard())return;
        contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});preview.setPointerCapture(e.pointerId);e.preventDefault();
        if(contacts.size===2&&!blockUntilUp){
          clearMoveProxy();contact=null;stroke=null;const a=pair(),rect=preview.getBoundingClientRect();
          pinch={...a,scale:preview.getScreenCTM().a,zoom:camera.zoom,px:camera.panX,py:camera.panY,cx:rect.left+rect.width/2,cy:rect.top+rect.height/2};pendingRender();return;
        }
        if(contacts.size>2){pinch=null;stroke=null;contact=null;blockUntilUp=true;pendingRender();return;}
        if(blockUntilUp)return;
        contact={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:camera.yaw,pitch:camera.pitch,lastX:e.clientX,lastY:e.clientY,dragged:false};
        if(moveMode&&!draft&&!planeDraftActive&&!assemblyTools?.measuring()){
          const point=localPoint(e.clientX,e.clientY),hit=point&&geometry.pickFace(visibleFaces,point);
          if(hit){
            contact.move={piece:hit.piece,start:point};
            moveProxy=Array.from(solidLayer.children).filter(node=>node.getAttribute('data-scene-part')===hit.piece.source.id);
            return;
          }
        }
        if(e.shiftKey&&!draft&&!planeDraftActive){
          const scale=preview.getScreenCTM()?.a;
          if(scale>0){contact.pan={scale,x:camera.panX,y:camera.panY};return;}
        }
        const corner=e.target.getAttribute('data-solid-corner');
        if(corner!==null&&solidCornerTools.open&&!planeDraftActive){
          contact.cornerIndex=Number(corner);solidVertex.input.value=corner;contact.cornerStart=localPoint(e.clientX,e.clientY);
          contact.cornerPlane=visibleFaces.find(f=>f.piece===activePiece&&(f.id==='top'||f.id==='bottom'));pendingRender();return;
        }
        if(draft){stroke={face:draft.face,points:draft.points.slice()};trackFacePoint(localPoint(e.clientX,e.clientY));pendingRender();}
      });
      preview.addEventListener('pointermove',e=>{
        if(!contacts.has(e.pointerId))return;contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(pinch&&contacts.size===2){
          const a=pair();camera.zoom=pinch.zoom;zoomBy(a.d/pinch.d);
          const before=pinch.scale,after=before*camera.zoom/pinch.zoom;
          camera.panX=pinch.px+(pinch.x-pinch.cx)/before-(a.x-pinch.cx)/after;
          camera.panY=pinch.py+(pinch.y-pinch.cy)/before-(a.y-pinch.cy)/after;
        }else if(contact?.id===e.pointerId){
          const dx=e.clientX-contact.x,dy=e.clientY-contact.y;
          if(Math.hypot(dx,dy)>4)contact.dragged=true;
          if(!contact.dragged)return;
          if(contact.move){
            const point=localPoint(e.clientX,e.clientY);
            if(planarDelta(contact.move.start,point)){
              const [x,y]=point.map((n,i)=>n-contact.move.start[i]);
              for(const group of moveProxy)group.setAttribute('transform','translate('+x+' '+y+')');
            }
            return;
          }
          if(contact.pan){
            camera.panX=contact.pan.x-dx/contact.pan.scale;
            camera.panY=contact.pan.y-dy/contact.pan.scale;
          }else if(contact.cornerPlane)previewCorner(localPoint(e.clientX,e.clientY));
          else if(stroke){
            if(Math.hypot(e.clientX-contact.lastX,e.clientY-contact.lastY)<8)return;
            trackFacePoint(localPoint(e.clientX,e.clientY));contact.lastX=e.clientX;contact.lastY=e.clientY;
          }else if(!planeDraftActive){camera.yaw=contact.yaw+dx*.009;camera.pitch=altitude(contact.pitch-dy*.009);}
        }else return;
        e.preventDefault();pendingRender();
      });
      function endContact(e,cancelled){
        if(!contacts.delete(e.pointerId))return;
        clearMoveProxy();
        if(pinch){pinch=null;blockUntilUp=contacts.size>0;}
        if(contact?.id===e.pointerId&&!cancelled){
          const xy=localPoint(e.clientX,e.clientY);
          if(contact.move&&contact.dragged){
            const delta=planarDelta(contact.move.start,xy),piece=contact.move.piece;
            contact=null;
            if(delta&&guard()){
              const origin=piece.pose.origin.map((n,i)=>i<2?Math.round((n+delta[i])*10)/10:n);
              const next={...project,parts:project.parts.map(p=>p.id===piece.source.id?{...p,pose:{...piece.pose,origin}}:p)};
              if(origin.some((n,i)=>n!==piece.pose.origin[i])){
                try{commit(next,piece.source.id);return;}catch(error){handle(error);}
              }
            }
          }else if(contact.cornerPlane){
            if(contact.dragged&&xy){previewCorner(xy);const next=contact.cornerPreview;contact=null;if(next){saveCorner(next);return;}}
          }else if(draft&&stroke&&xy){
            trackFacePoint(xy);draft=stroke;
          }else if(assemblyTools?.measuring()&&!planeDraftActive&&!contact.dragged&&xy){
            assemblyTools.pick(visibleFaces,xy,7/preview.getScreenCTM().a);
          }else if(paintTools.open&&!planeDraftActive&&!contact.dragged&&xy){
            const hit=geometry.pickFace(visibleFaces,xy);
            if(hit&&hit.piece===activePiece){
              if(![...paintTarget.input.options].some(o=>o.value===hit.face)){paintTarget.input.append(option(hit.face,faceLabel(hit.face)));delete paintTarget.input.dataset.faces;}
              paintTarget.input.value=hit.face;loadFaceColor();
            }
          }else if(planeDraftActive&&!draft&&!contact.dragged&&xy){
            try{
              const points=planePoints();if(points.length>=core.limits.vertices)throw Error('tooLarge');
              points.push(unprojectPlane(xy).map(value=>Math.round(value*100)/100));planeField.input.value=points.map(p=>p.join(', ')).join('\n');
            }catch(error){note.textContent=t(error.message==='tooLarge'?'tooLarge':'badGeometry');}
          }else if(!planeDraftActive&&!contact.dragged&&xy){
            const hit=geometry.pickFace(visibleFaces,xy);
            if(hit&&hit.piece!==activePiece){selectPart(hit.piece.source.id);return;}
          }
        }
        stroke=null;contact=null;if(!contacts.size){blockUntilUp=false;updatePaintTargets();}render();
      }
      preview.addEventListener('pointerup',e=>endContact(e,false));
      preview.addEventListener('pointercancel',e=>endContact(e,true));
      preview.addEventListener('lostpointercapture',e=>endContact(e,true));
      preview.addEventListener('wheel',e=>{
        if(!geometry)return;
        e.preventDefault();
        const oldZoom=camera.zoom,matrix=preview.getScreenCTM(),rect=preview.getBoundingClientRect();
        const step=e.deltaMode===1?16:e.deltaMode===2?rect.height:1;
        zoomBy(Math.exp(Math.max(-1,Math.min(1,-e.deltaY*step*.002))));
        if(matrix?.a>0){
          const scale=matrix.a*oldZoom/paintedZoom,change=(1-oldZoom/camera.zoom)/scale;
          camera.panX+=(e.clientX-rect.left-rect.width/2)*change;
          camera.panY+=(e.clientY-rect.top-rect.height/2)*change;
        }
        pendingRender();
      },{passive:false});
      preview.addEventListener('keydown',e=>{
        if(!geometry)return;
        switch(e.key){
          case 'ArrowLeft':camera.yaw-=Math.PI/12;break;
          case 'ArrowRight':camera.yaw+=Math.PI/12;break;
          case 'ArrowUp':camera.pitch=altitude(camera.pitch+.12);break;
          case 'ArrowDown':camera.pitch=altitude(camera.pitch-.12);break;
          case '+':case '=':zoomBy(1.25);break;
          case '-':zoomBy(.8);break;
          case 'Home':Object.assign(camera,makeCamera());break;
          default:return;
        }
        e.preventDefault();e.stopPropagation();render();
      });
      // Camera events retain the mesh, texture image, and per-face SVG nodes.
      // Panning and zooming need only a new viewBox.
      const defs=svg('defs'),solidLayer=svg('g'),planeLayer=svg('g'),mirrors=new Map();
      const faceNodes=activePiece.nodes;
      let sceneCenter,frameSpan,paintedZoom=1,meshDepth=NaN,lastYaw=NaN,lastPitch=NaN,lastIsolated=false,outlinePen=1;
      let lastFinish=null,lastImage=null,lastLight=NaN,lastDraftFace=null;
      function faceGroup(id,piece=activePiece){
        let cached=piece.nodes.get(id);if(cached)return cached;
        const cap=id==='top'||id==='bottom',group=svg('g',{'data-scene-part':piece.source.id||''});
        const shape=svg('polygon',{stroke:pieces.length>1&&piece===activePiece?'var(--cad-teal)':'#36565b','data-solid-face':id,...(cap?{'data-surface':''}:{})});
        group.append(shape);
        let lighting=null;
        if(initial===5){lighting=svg('polygon',{opacity:cap?1:.13,'pointer-events':'none','data-light':''});group.append(lighting);}
        const ink=svg('g',{'pointer-events':'none'});group.append(ink);
        const lineAttrs={fill:'none',stroke:'#14636c','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round','data-face-sketch':id,'vector-effect':'non-scaling-stroke'};
        for(const sketch of piece.source.faceSketches||[]){
          if(sketch.face===id)ink.append(svg('polyline',{...lineAttrs,points:sketch.points.map(p=>p.join(',')).join(' ')}));
        }
        cached={cap,group,shape,lighting,ink,lineAttrs,line:null,dot:null};piece.nodes.set(id,cached);return cached;
      }
      function syncDraft(vw){
        const pending=stroke||draft,id=pending?.face;
        if(lastDraftFace&&lastDraftFace!==id){
          const old=faceNodes.get(lastDraftFace);
          if(old){old.line?.remove();old.dot?.remove();old.plane?.remove();old.line=null;old.dot=null;old.plane=null;}
        }
        lastDraftFace=id;
        if(draft){
          planeChoice.input.value=id||'';planeChoice.input.disabled=!!pending.points.length;
          if(!id)faceStatus.textContent=t('sketchPick');
        }
        if(!id)return;
        const item=faceGroup(id),face=visibleFaces.find(f=>f.piece===activePiece&&f.id===id);
        if(!face)return;
        if(!item.plane){
          item.plane=svg('polygon',{'data-sketch-plane':id,points:face.uv.map(p=>p.join(',')).join(' '),fill:'var(--cad-teal)','fill-opacity':'.14',stroke:'var(--cad-teal)','stroke-width':2,'stroke-dasharray':'6 4','vector-effect':'non-scaling-stroke'});
          item.ink.prepend(item.plane);
          item.ink.setAttribute('transform','matrix('+[...face.du,...face.dv,...face.origin].join(' ')+')');
        }
        const scale=geometry.faceSketchScale(face),end=pending.points.at(-1);
        faceStatus.textContent=faceLabel(id)+(end?' · U '+pretty(end[0]*scale[0])+' · V '+pretty(end[1]*scale[1])+' mm':'');
        if(!end)return;
        if(pending.points.length>1){
          if(!item.line){item.line=svg('polyline',item.lineAttrs);item.ink.append(item.line);}
          item.line.setAttribute('points',pending.points.map(p=>p.join(',')).join(' '));
        }else{item.line?.remove();item.line=null;}
        if(!item.dot){item.dot=svg('circle',{fill:'var(--cad-teal)'});item.group.append(item.dot);}
        const [cx,cy]=geometry.projectOnFace(face,pending.points.at(-1));
        item.dot.setAttribute('cx',cx);item.dot.setAttribute('cy',cy);item.dot.setAttribute('r',vw/180);
      }
      function render(){
        if(!geometry||(initial===5&&(!library||!material.input.value)))return;
        const depth=thickness.input.valueAsNumber;
        if(!Number.isFinite(depth)||depth<=0){
          note.textContent=t('previewThicknessRequired');preview.replaceChildren();visibleFaces=[];updatePaintTargets();meshDepth=NaN;return;
        }
        if(!solidLayer.parentNode)preview.append(defs,solidLayer,planeLayer);
        const newMesh=depth!==meshDepth;
        if(newMesh){
          meshDepth=depth;
          for(const piece of pieces){
            if(piece.project&&piece!==activePiece)continue;
            if(piece===activePiece)piece.depth=depth;
            piece.pose=geometry.partPose(piece.source);piece.transform=geometry.rigidTransform(piece.pose);
            piece.project=geometry.compileFaceMesh(piece.points,piece.depth,piece.pose);
          }
        }
        const visiblePieces=isolatedPart?[activePiece]:pieces,subsetChanged=lastIsolated!==isolatedPart;
        if(newMesh||subsetChanged){
          const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
          for(const piece of visiblePieces)for(const [x,y] of piece.points)for(const z of [0,piece.depth]){
            const point=piece.transform.point([x,y,z]);
            for(let axis=0;axis<3;axis++){
              min[axis]=Math.min(min[axis],point[axis]);max[axis]=Math.max(max[axis],point[axis]);
            }
          }
          sceneCenter=min.map((value,axis)=>(value+max[axis])/2);
          frameSpan=Math.max(1,Math.hypot(...max.map((value,axis)=>value-min[axis]))/.78);
          outlinePen=Math.min(dims.width+dims.height,frameSpan)*.1||1;
        }
        const poseChanged=newMesh||subsetChanged||lastYaw!==camera.yaw||lastPitch!==camera.pitch;
        if(poseChanged){
          visibleFaces=geometry.projectScene(visiblePieces,camera);if(!contacts.size)updatePaintTargets();lastYaw=camera.yaw;lastPitch=camera.pitch;lastIsolated=isolatedPart;
        }
        if(!visibleFaces.length){note.textContent=t('badGeometry');return;}
        const fitScene=pieces.length>1||!!part.pose;
        const center=fitScene?geometry.projectPoint(sceneCenter,camera):geometry.projectPoint(activePiece.transform.point([dims.width/2,dims.height/2,depth/2]),camera);
        const span=fitScene?frameSpan:Math.max(1,dims.width+dims.height,depth*2),vw=span*1.1/camera.zoom,vh=span*.78/camera.zoom;
        paintedZoom=camera.zoom;
        preview.setAttribute('viewBox',[center[0]+camera.panX-vw/2,center[1]+camera.panY-vh/2,vw,vh].join(' '));
        const key=material.input.value,image=key==='custom'?customImage:null;
        const newMaterial=initial===5&&(key!==lastFinish||lastImage!==image);
        if(newMaterial){
          defs.replaceChildren();mirrors.clear();lastFinish=key;lastImage=image;lastLight=NaN;
          for(const piece of pieces){
            const finish=piece===activePiece?key:piece.source.finish||(piece.mirror?'mirror':'oak');
            piece.painter=library.createMaterialPainter(defs,{prefix:prefix+'-realistic-'+loadSequence+'-'+piece.index,
              key:finish,image:tileURL(finish,piece===activePiece?customImage:piece.source.finishImage),
              vertices:piece.points,width:piece.dims.width,height:piece.dims.height});
          }
        }
        const level=Number(light.input.value);
        if(initial===5&&level!==lastLight){for(const piece of pieces)piece.painter.setLight(level);lastLight=level;}
        if(selectedPart&&(poseChanged||newMaterial)){
          let cursor=solidLayer.firstChild;
          for(const face of visibleFaces){
            const painter=face.piece.painter,cached=faceGroup(face.id,face.piece),points=face.screen.map(p=>p.join(',')).join(' ');
            if(cached.group!==cursor)solidLayer.insertBefore(cached.group,cursor);
            cursor=cached.group.nextSibling;
            cached.shape.setAttribute('points',points);
            const pen=pieces.length>1&&face.piece===activePiece?outlinePen/13:outlinePen/25;
            if(cached.pen!==pen){cached.shape.setAttribute('stroke-width',pen);cached.pen=pen;}
            const finish=face.piece===activePiece?key:face.piece.source.finish||(face.piece.mirror?'mirror':'oak');
            const glass=face.piece.mirror&&(initial!==5||finish==='mirror');
            const reflection=Boolean(glass&&face.id==='top'&&mirrorShader);
            let mirrorFill=glass?'#6d818e':null;
            if(reflection){
              let mirror=mirrors.get(face.piece);
              if(!mirror){
                mirror=mirrorShader.createMirrorSvgPainter(defs,prefix+'-mirror-'+loadSequence+'-'+face.piece.index);
                mirrors.set(face.piece,mirror);
              }
              mirrorFill=mirror.fill(face,camera,face.piece.pose);
            }
            if(reflection||cached.reflection){
              cached.shape.toggleAttribute('data-mirror-surface',reflection);
              cached.reflection=reflection;
            }
            // Foam's material tile is a single flat colour, so it needs no per-face UV transform.
            const fill=face.piece.source.faceColors?.[face.id]||mirrorFill||(painter&&finish==='foam'?library.finishes.foam.color:painter?.fill(face,face.piece.depth))||
              library?.finishes[face.piece.source.finish]?.color||(cached.cap?'#cbe0dc':'#81a5a8');
            if(cached.fill!==fill){cached.shape.setAttribute('fill',fill);cached.fill=fill;}
            if(cached.lighting){
              const lightFill=glass?'none':cached.cap?painter.lighting:'#132323';
              if(cached.lightFill!==lightFill){cached.lighting.setAttribute('fill',lightFill);cached.lightFill=lightFill;}
              cached.lighting.setAttribute('points',points);
            }
            if(cached.ink.childElementCount)cached.ink.setAttribute('transform','matrix('+[...face.du,...face.dv,...face.origin].join(' ')+')');
          }
          while(cursor){const next=cursor.nextSibling;cursor.remove();cursor=next;}
        }
        syncDraft(vw);finishSketch.disabled=!draft||draft.points.length<2;
        note.textContent='';
        if((planeDraftActive&&!draft)||!selectedPart){
          const corners=[[0,0],[dims.width,0],[dims.width,dims.height],[0,dims.height]].map(projectPlane);
          planeLayer.replaceChildren(svg('polygon',{points:corners.map(p=>p.join(',')).join(' '),fill:'#d6eae7','fill-opacity':'.32',stroke:'#006854','stroke-width':outlinePen/35,'stroke-dasharray':outlinePen/6+' '+outlinePen/9,'data-plane':''}));
          try{
            const points=planePoints().map(projectPlane);
            if(points.length>1)planeLayer.append(svg('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#b24919','stroke-width':outlinePen/20}));
            for(const [x,y] of points)planeLayer.append(svg('circle',{cx:x,cy:y,r:outlinePen/9,fill:'#b24919'}));
          }catch{note.textContent=t('badGeometry');}
        }else if(planeLayer.firstChild)planeLayer.replaceChildren();
        assemblyTools?.paint(camera,vw,isolatedPart?part.id:null);drawSolidCorners();
      }
      thickness.input.addEventListener('input',()=>{assemblyTools?.clear();render();});
      const saveDepth=btn('saveDepth',()=>{
        if(!selectedPart||!beforeAction()||!thickness.input.reportValidity())return;
        commit({...project,parts:project.parts.map(p=>p.id===part.id?{...p,thickness:thickness.input.valueAsNumber}:p)},part.id);
      });
      material.input.addEventListener('change',updateSelection);light.input.addEventListener('input',render);
      const rotate=btn('photoRotate',()=>{camera.yaw+=Math.PI/2;render();});
      const heading=el('h3','',t(initial===5?'realisticView':'photo3d'));
      async function selectMode(){
        const sequence=loadSequence;
        draw.hidden=initial===5;drawFace.hidden=!selectedPart||initial===5;hint.hidden=!!part.thickness;dimensions.hidden=!selectedPart;
        if(!geometry){
          try{
            [geometry,library,mirrorShader]=await Promise.all([import(new URL('cad-face-sketch.mjs?v=350',scriptBase)),
              initial===5||pieces.some(piece=>piece.source.finish)?import(new URL('cad-materials.mjs?v=591',scriptBase)):null,
              pieces.some(piece=>piece.mirror)?import(new URL('cad-seating-preview.mjs?v=596',scriptBase)):null]);
          }
          catch{if(panel.isConnected&&sequence===viewSequence){note.textContent=t('previewUnavailable');}return;}
        }
        if(!alive||!panel.isConnected||sequence!==viewSequence||owner!==epoch||version!==revision||selected!==selectedAtOpen||!guard())return;
        if(initial===5)buildLibrary(part.finish||(core.isMirrorGlass?.(part)?'mirror':'oak'));else render();
        if(renderOnReady&&preview.querySelector('[data-solid-face]')){
          renderOnReady=false;panel.querySelector('[data-cad-action=renderModel]')?.click();
        }
        if(selectedPart){
          try{
            const {mountAssemblyTools}=await import(new URL('cad-assembly-tools.mjs?v=524',scriptBase));
            if(!alive||!panel.isConnected||sequence!==viewSequence||owner!==epoch||version!==revision||!guard())return;
            assemblyTools=mountAssemblyTools({el,svg,btn,field,option,t,lang,geometry,part,pieces,project,preview,nav,
              pretty,scriptBase,render,selectPart,active:()=>panel.isConnected&&version===revision&&owner===epoch&&guard()&&beforeAction(),
              commit,projectPlane,poseCamera:(yaw,pitch)=>{Object.assign(camera,makeCamera(),{yaw,pitch});render();}});
            render();
          }catch{if(panel.isConnected&&sequence===viewSequence)note.textContent=t('previewUnavailable');}
        }
      }
      const hint=el('p','cad-muted',t('previewThicknessDefault'));
      async function exportView(share,model=false){
        if(!selectedPart||planeDraftActive||!guard())return;
        const depth=thickness.input.valueAsNumber;
        if(!Number.isFinite(depth)||depth<=0||!preview.querySelector('[data-solid-face]')){note.textContent=t('previewThicknessRequired');return;}
        let file;
        const filename=(part.name||'Mark CAD').replace(/[\\/:*?"<>|]/g,'_');
        if(model){
          const {makeMaterialGlb}=await import(new URL('cad-glb.mjs?v=592',scriptBase));
          const key=material.input.value||(core.isMirrorGlass?.(part)?'mirror':part.finish||'oak'),image=tileURL(key);let textureBytes;
          if(image){
            const response=await fetch(image);
            if(!response.ok)throw Error('failed');
            textureBytes=new Uint8Array(await response.arrayBuffer());
          }
          let edgeBores;
          if(part.edgeDrilling?.length){
            const {edgeBoreFrame}=await import(new URL('modules/cad/bedroom-joinery.mjs?v=592',scriptBase));
            edgeBores=part.edgeDrilling.map(op=>({...edgeBoreFrame(op,part),diameter:op.diameter,depth:op.depth}));
          }
          file=new File([makeMaterialGlb(vertices(),depth,key,textureBytes,part.faceSketches,part.faceColors,part.foamLayers,undefined,part.holes,part.drilling,edgeBores,part.rearGroove??part.rearRebate)],filename+'.glb',{type:'model/gltf-binary'});
        }else if(initial===5){
          const snapshot=preview.cloneNode(true);snapshot.removeAttribute('style');
          snapshot.setAttribute('width','1600');snapshot.setAttribute('height','1200');
          for(const img of snapshot.querySelectorAll('image')){
            const href=img.getAttribute('href');if(href.startsWith('data:'))continue;
            const response=await fetch(href);
            if(!response.ok)throw Error('failed');
            const blob=await response.blob();
            const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
            img.setAttribute('href',url);
          }
          file=new File([new XMLSerializer().serializeToString(snapshot)],filename+'.svg',{type:'image/svg+xml'});
        }else{
          const points=vertices().filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>1e-8);
          if(Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<1e-8)points.pop();
          const area=points.reduce((a,[x,y],i)=>{const q=points[(i+1)%points.length];return a+x*q[1]-q[0]*y;},0);
          if(area<0)points.reverse();
          const n=points.length,ids=points.map((_,i)=>i+1),lines=['# Mark CAD - units: mm','o Part'];
          for(const z of [0,depth])for(const [x,y] of points)lines.push('v '+x+' '+y+' '+z);
          lines.push('f '+[...ids].reverse().join(' '),'f '+ids.map(i=>i+n).join(' '));
          ids.forEach((a,i)=>{const b=ids[(i+1)%n];lines.push('f '+[a,b,b+n,a+n].join(' '));});
          let index=n*2;
          for(const sketch of part.faceSketches||[]){
            const projected=geometry.sketchWorldPoints(sketch,vertices(),depth),indices=[];
            for(const point of projected){lines.push('v '+point.join(' '));indices.push(++index);}
            lines.push('l '+indices.join(' '));
          }
          file=new File([lines.join('\n')+'\n'],filename+'.obj',{type:'text/plain'});
        }
        if(!alive||!guard()||owner!==epoch||version!==revision||loadSequence!==viewSequence)return;
        if(share&&navigator.canShare?.({files:[file]})){
          try{await navigator.share({files:[file],title:part.name});return;}catch(error){if(error.name==='AbortError')return;}
        }
        const url=URL.createObjectURL(file),a=el('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
      }
      const exports=el('div','cad-photo-actions');
      if(selectedPart)exports.append(roomArControl(()=>project.parts,note),assemblyVideoControl(()=>project.parts,note));
      if(selectedPart&&initial===5){
        exports.append(btn('renderDirector',async()=>{
          const active=()=>alive&&panel.isConnected&&guard()&&owner===epoch&&version===revision&&loadSequence===viewSequence;
          const {openDirector}=await import(new URL('modules/cad/render-direction.mjs?v=401',scriptBase));
          if(!active())return;
          const kind=pieces.length>1&&!isolatedPart?'assembly':['rounded','circle'].includes(part.type)?'curved':'flat';
          openDirector({host:panel,lang,kind,active,apply:shot=>{
            if(!active())return;
            Object.assign(camera,makeCamera(),{yaw:shot.yaw*Math.PI/180,pitch:shot.pitch*Math.PI/180});
            light.input.value=String(shot.light);render();
          }});
        }));
        const studio=studioImageControl((output,signal)=>output.sceneImage(preview,signal,isolatedPart?[activePiece]:pieces,camera,geometry.projectPoint),
          ()=>alive&&panel.isConnected&&guard()&&owner===epoch&&version===revision&&loadSequence===viewSequence,
          ()=>project.name||part.name,note);
        exports.append(studio.previewButton,studio.button);
      }
      if(selectedPart)exports.append(btn(initial===5?'exportLook':'exportSolid',()=>exportView(false)),btn('shareView',()=>exportView(true,initial===5)));
      if(selectedPart&&initial===5)exports.prepend(btn('exportGlb',()=>exportView(false,true)));
      const nav=el('div','cad-view-controls');
      const movePart=btn('moveAssemblyPart',()=>{
        moveMode=!moveMode;movePart.setAttribute('aria-pressed',String(moveMode));
        preview.classList.toggle('cad-moving-part',moveMode);
        note.textContent=moveMode?t('moveAssemblyHint'):'';
      });
      movePart.setAttribute('aria-pressed','false');movePart.hidden=!selectedPart;
      const isolationStatus=el('p','cad-muted');
      isolationStatus.setAttribute('role','status');isolationStatus.hidden=true;
      const isolatePart=btn('isolateAssemblyPart',()=>{
        if(!geometry||contacts.size||planeDraftActive)return;
        isolatedPart=!isolatedPart;
        camera=isolatedPart?{...solidCamera,panX:0,panY:0,zoom:1}:solidCamera;
        isolatePart.setAttribute('aria-pressed',String(isolatedPart));
        const label=t(isolatedPart?'showAssembly':'isolateAssemblyPart');
        isolatePart.replaceChildren(document.createTextNode(label));
        isolatePart.title=label;isolatePart.setAttribute('aria-label',label);
        isolationStatus.hidden=!isolatedPart;
        isolationStatus.textContent=isolatedPart?t('isolatedPartName')+' · '+part.name:'';
        render();
      });
      isolatePart.setAttribute('aria-pressed','false');isolatePart.hidden=pieces.length<2;
      nav.append(movePart,isolatePart,rotate,btn('zoomOut',()=>{zoomBy(.8);render();},{small:true}),btn('zoomIn',()=>{zoomBy(1.25);render();},{small:true}),btn('fit',()=>{Object.assign(camera,makeCamera());render();},{small:true}));
      const stage=el('div','cad-model-stage'),modelTools=el('div','cad-model-inspector');
      panel.dir=lang==='ar'?'rtl':'ltr';
      const focus=btn('focusModel',()=>{modelFocus=!modelFocus;syncFocus();});
      function syncFocus(){
        panel.classList.toggle('cad-model-focused',modelFocus);
        modelTools.hidden=modelFocus;
        const label=t(modelFocus?'showModelTools':'focusModel');
        focus.textContent=label;focus.title=label;focus.setAttribute('aria-label',label);
        focus.setAttribute('aria-pressed',String(modelFocus));
      }
      const header=el('div','cad-model-heading');header.append(heading,focus);
      const resize=field('viewportShare',String(previewShare),'range');
      resize.input.min='30';resize.input.max='75';resize.input.step='1';
      const setShare=()=>{previewShare=resize.input.valueAsNumber;panel.style.setProperty('--cad-model-share',previewShare+'%');};
      resize.input.addEventListener('input',setShare);setShare();
      const settings=el('details','cad-model-size'),sizeTitle=el('summary','cad-button',t('viewportShare'));
      settings.append(sizeTitle,resize.label);
      const cnc=btn('cncSheets',sheetLayout);cnc.disabled=!project.parts.length;
      const actions=el('div','cad-part-tools');
      actions.append(paintTools,drawFace,solidCornerTools);
      stage.append(header,preview);modelTools.append(nav,isolationStatus,dimensions,touchHelp,actions,sketchTools,appearance,plane,thickness.label,hint,note,exports,cnc,draw,settings);
      panel.append(stage,modelTools);syncFocus();
      panel.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&modelFocus){event.preventDefault();modelFocus=false;syncFocus();focus.focus();}
      });
      if(selectedPart)thickness.label.after(saveDepth);
      viewHost.append(panel);selectMode();
    }
    let cornerEditing='',cornerSelection=0;
    function outlineTools(p){
      const section=el('details','cad-appearance'),fields=el('div','cad-properties');
      section.append(el('summary','cad-button',t('sketchCorners')),fields);
      section.open=cornerEditing===p.id;
      const points=core.partVertices(p),vertex=field('sketchVertex',undefined,'select',t('angleVertex'));
      points.forEach((_,i)=>vertex.input.append(option(i,String(i+1))));
      vertex.input.value=String(Math.min(cornerSelection,points.length-1));
      const setback=field('sketchSetback','','number');setback.input.min='0.000001';
      const chamfer=btn('sketchChamfer',()=>{
        if(!beforeAction())return;
        const next=core.editSketchCorner(p,Number(vertex.input.value),{chamfer:setback.input.valueAsNumber});
        commit({...project,parts:project.parts.map(q=>q.id===p.id?next:q)});
      });
      fields.append(vertex.label,setback.label,chamfer);
      vertex.input.addEventListener('change',()=>{cornerSelection=Number(vertex.input.value);paint();});
      if(p.type==='outline'){
        const edge=field('sketchEdge',undefined,'select'),segment=segmentFields();
        points.forEach((_,i)=>edge.input.append(option(i,(i+1)+' → '+((i+1)%points.length+1))));
        function readRule(){
          const i=Number(edge.input.value),rule=p.edgeConstraints?.find(r=>r.edge===i);
          segment.axis.input.value=rule?.axis||'';segment.length.input.value=rule?.length??'';
          const a=points[i],b=points[(i+1)%points.length];
          segment.length.input.placeholder=pretty(Math.hypot(b[0]-a[0],b[1]-a[1]));
        }
        edge.input.addEventListener('change',readRule);readRule();
        fields.append(edge.label,segment.axis.label,segment.length.label,btn('sketchRule',()=>{
          if(!beforeAction())return;
          const next=core.editSketchEdge(p,Number(edge.input.value),segment.read());
          commit({...project,parts:project.parts.map(q=>q.id===p.id?next:q)});
        }));
        for(const axis of ['width','height'])fields.append(btn(axis,()=>editDimension(p.id,axis)));
      }
      section.addEventListener('toggle',()=>{
        if(!section.isConnected||getPart()?.id!==p.id)return;
        cornerEditing=section.open?p.id:'';paint();
      });
      return section;
    }
    function unitPlacementControls(part){
      const section=el('details','cad-linear-pattern cad-unit-placement'),fields=el('div','cad-properties');
      const dx=field('unitMoveX',0,'number'),dy=field('unitMoveY',0,'number'),angle=field('unitTurn',undefined,'select');
      for(const value of [0,90,-90,180])angle.input.append(option(String(value),value+'°'));
      const apply=btn('setMove',()=>{
        if(!beforeAction())return;
        const x=dx.input.valueAsNumber,y=dy.input.valueAsNumber,turn=Number(angle.input.value);
        if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('badGeometry');
        if(!x&&!y&&!turn)return;
        const unit=part.furnitureUnit.id,members=project.parts.filter(p=>p.furnitureUnit?.id===unit);
        const xs=members.map(p=>core.assemblyXRange(p)),ys=members.map(p=>{
          const [a,b,c]=p.pose.rotation;
          return core.assemblyXRange({...p,pose:{origin:[p.pose.origin[1],0,0],rotation:[a,b,c-90]}});
        });
        const mid=ranges=>(Math.min(...ranges.map(r=>r[0]))+Math.max(...ranges.map(r=>r[1])))/2;
        const cx=mid(xs),cy=mid(ys),cos=Math.round(Math.cos(turn*Math.PI/180)),sin=Math.round(Math.sin(turn*Math.PI/180));
        const shifted=project.parts.map(p=>{
          if(p.furnitureUnit?.id!==unit)return p;
          const [px,py,pz]=p.pose.origin,[a,b,c]=p.pose.rotation;
          return {...p,pose:{origin:[cx+(px-cx)*cos-(py-cy)*sin+x,cy+(px-cx)*sin+(py-cy)*cos+y,pz],
            rotation:[a,b,((c+turn)%360+360)%360]}};
        });
        commit({...project,parts:shifted});
      },{primary:true});
      fields.append(dx.label,dy.label,angle.label,apply);
      section.append(el('summary','',t('unitPlacement')+' · '+part.furnitureUnit.name),fields);return section;
    }
    function patternControls(part){
      const section=el('details','cad-linear-pattern'),heading=el('summary','',t('linearPattern'));
      const fields=el('div','cad-properties'),count=field('patternCount',1,'number'),axis=field('patternAxis',undefined,'select'),gap=field('patternGap',0,'number');
      count.input.min='1';count.input.max=String(core.limits.parts-project.parts.length);count.input.step='1';
      gap.input.min='0';for(const input of [count.input,gap.input]){input.dir='ltr';input.required=true;}
      for(const value of ['x','y'])axis.input.append(option(value,'+'+value.toUpperCase()));
      axis.input.dir='ltr';
      const create=btn('patternCreate',()=>{
        if(!beforeAction())return;
        for(const input of [count.input,gap.input])if(!input.reportValidity())return;
        const next=core.linearPattern(project,part.id,{count:count.input.valueAsNumber,axis:axis.input.value,gap:gap.input.valueAsNumber});
        commit(next,part.id,{fit:true});
        msg('patternCreated',pretty(count.input.valueAsNumber));
        inspector.querySelector('.cad-linear-pattern > summary')?.focus({preventScroll:true});
      });
      create.disabled=project.parts.length>=core.limits.parts;
      fields.append(count.label,axis.label,gap.label,create);section.append(heading,fields);
      return section;
    }
    function upholsteryEditor(part,form){
      const section=el('details','cad-upholstery'),stack=el('div','cad-foam-stack');
      const schedule=el('ol','cad-foam-schedule'),preview=svg('svg',{viewBox:'0 0 200 74','aria-hidden':'true'});
      const total=el('output'),webResult=el('div','cad-webbing-cuts'),webFields=el('div','cad-properties');
      const enabled=field('webbing',undefined,'checkbox',t('webbing'));
      enabled.input.checked=!!part.webbing;
      const spec=part.webbing||{width:50,gap:30,endAllowance:0,axis:'x'};
      const width=field('webWidth',spec.width,'number'),gap=field('webGap',spec.gap,'number'),allowance=field('webAllowance',spec.endAllowance,'number');
      const axis=field('webAxis',undefined,'select');
      for(const key of ['x','y','both'])axis.input.append(option(key,key==='both'?t('webBoth'):key.toUpperCase()));
      axis.input.value=spec.axis;
      const webPanel=el('section','cad-webbing-panel');
      const autoWebbing=btn('webMilano',()=>{
        enabled.input.checked=true;width.input.value=70;gap.input.value=40;axis.input.value='both';changed();
      },{primary:true});
      width.input.min='0.001';gap.input.min=allowance.input.min='0';
      for(const f of [width,gap,allowance,axis])webFields.append(f.label);
      const add=btn('addFoam',()=>{addRow({material:t('foamLayer'),shape:'part',thickness:20});changed();});
      function changed(){form.dispatchEvent(new Event('input',{bubbles:true}));update();}
      function addRow(layer){
        const row=el('fieldset','cad-foam-row'),heading=el('legend');
        const material=field('foamMaterial',layer.material,'text',t('material')),thick=field('foamThickness',layer.thickness,'number',t('photoThickness')),shape=field('foamShape',undefined,'select');
        material.input.required=thick.input.required=true;thick.input.min='0.000001';
        for(const [value,key] of [['part','partContour'],['rectangle','foamRectangle'],['ellipse','foamEllipse']])shape.input.append(option(value,t(key)));
        shape.input.value=layer.shape;
        const actions=el('div','cad-view-controls');
        const previous=btn('layerUp',()=>{if(row.previousElementSibling)stack.insertBefore(row,row.previousElementSibling);changed();});
        const next=btn('layerDown',()=>{if(row.nextElementSibling)stack.insertBefore(row.nextElementSibling,row);changed();});
        const remove=btn('removeFoam',()=>{row.remove();changed();});
        const samples=el('div','cad-foam-samples');
        import(new URL('modules/cad/foam-picker.mjs?v=521',scriptBase)).then(({mountFoamPicker})=>{
          mountFoamPicker(samples,{language:lang,materialInput:material.input,onChange:changed});
        }).catch(()=>{/* The material field remains editable offline without the sample library. */});
        actions.append(previous,next,remove);row.append(heading,samples,material.label,thick.label,shape.label,actions);
        stack.append(row);
      }
      for(const layer of part.foamLayers||[])addRow(layer);
      function readLayers(){
        return [...stack.children].map(row=>({material:row.querySelector('[data-cad-field=foamMaterial]').value,
          thickness:row.querySelector('[data-cad-field=foamThickness]').valueAsNumber,
          shape:row.querySelector('[data-cad-field=foamShape]').value}));
      }
      function webbing(){
        return enabled.input.checked?{width:width.input.valueAsNumber,gap:gap.input.valueAsNumber,
          endAllowance:allowance.input.valueAsNumber,axis:axis.input.value}:undefined;
      }
      function update(){
        const layers=readLayers(),sum=layers.reduce((v,l)=>v+l.thickness,0),size=core.size(part);
        add.disabled=layers.length>=32;
        total.textContent=t('foamTotal')+' · '+(Number.isFinite(sum)?pretty(sum)+' mm':'—');
        preview.replaceChildren();schedule.replaceChildren();
        preview.style.display=schedule.style.display=layers.length?'':'none';
        let top=70;
        layers.forEach((layer,i)=>{
          const row=stack.children[i];
          row.querySelector('legend').textContent=t('foamLayer')+' '+(i+1);
          row.querySelector('[data-cad-action=layerUp]').disabled=i===0;
          row.querySelector('[data-cad-action=layerDown]').disabled=i===layers.length-1;
          const height=sum>0&&layer.thickness>0?64*layer.thickness/sum:0;top-=height;
          preview.append(svg('rect',{x:4,y:top,width:192,height,fill:['#72acb0','#d8b58c','#b1afda','#94b78b'][i%4],stroke:'#fff','stroke-width':0.8}));
          schedule.append(el('li','',layer.material+' · '+t(({part:'partContour',rectangle:'foamRectangle',ellipse:'foamEllipse'})[layer.shape])+
            ' · '+[size.width,size.height,layer.thickness].map(n=>Number.isFinite(n)?pretty(n):'—').join(' × ')+' mm · '+t('quantity')+' '+part.quantity));
        });
        webFields.hidden=!enabled.input.checked;webResult.replaceChildren();
        for(const f of [width,gap,allowance,axis])f.input.disabled=!enabled.input.checked;
        const w=webbing();if(!w)return;
        if(![w.width,w.gap,w.endAllowance].every(Number.isFinite)||w.width<=0||w.gap<0||w.endAllowance<0)return;
        const strips=core.webbingLayout({...part,webbing:w});
        if(strips.length){
          const points=core.partVertices(part);
          const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
          const x=Math.min(...xs),y=Math.min(...ys),spanX=Math.max(...xs)-x,spanY=Math.max(...ys)-y;
          const sketch=svg('svg',{viewBox:[x,y,spanX,spanY].join(' '),role:'img','aria-label':t('webContourPreview')});
          sketch.style.cssText='display:block;width:100%;max-height:230px;margin-block:.65rem';
          const shape=points.map(p=>p.join(',')).join(' '),clipId=prefix+'-webbing-clip';
          const defs=svg('defs'),clip=svg('clipPath',{id:clipId}),lines=svg('g',{'clip-path':'url(#'+clipId+')'});
          clip.append(svg('polygon',{points:shape}));defs.append(clip);
          sketch.append(defs,svg('polygon',{points:shape,fill:'currentColor','fill-opacity':.08}),lines);
          for(const strip of strips){
            const horizontal=strip.direction==='x';
            lines.append(svg('line',{x1:horizontal?strip.start:strip.offset,y1:horizontal?strip.offset:strip.start,
              x2:horizontal?strip.end:strip.offset,y2:horizontal?strip.offset:strip.end,
              stroke:horizontal?'#3c8470':'#b47a3c','stroke-opacity':.68,'stroke-width':strip.width}));
          }
          webResult.append(el('div','cad-webbing-caption',t('webContourPreview')+' · '+pretty(strips.length)),sketch);
        }
        for(const cut of core.webbingCuts({...part,webbing:w}))webResult.append(el('p','',cut.direction.toUpperCase()+' · '+
          t('webCount')+' '+pretty(cut.count)+' · '+t('webSpan')+' '+pretty(cut.span)+' mm · '+t('webCut')+' '+pretty(cut.cutLength)+' mm'));
      }
      webPanel.append(el('strong','',t('webbing')),autoWebbing,enabled.label,webFields,webResult);
      const controls=el('div','cad-upholstery-stages'),framePanel=el('section','cad-webbing-panel'),foamPanel=el('section','cad-webbing-panel');
      controls.setAttribute('role','group');controls.setAttribute('aria-label',t('upholstery'));
      const points=core.partVertices(part),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
      const x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0;
      const margin=Math.max(w,h)*.035;
      const outline=svg('svg',{viewBox:[x0-margin,y0-margin,w+2*margin,h+2*margin].join(' '),
        role:'img','aria-label':t('upholsteryContour')});
      outline.style.cssText='display:block;width:100%;max-height:220px';
      outline.append(svg('polygon',{points:points.map(p=>p.join(',')).join(' '),
        fill:'currentColor','fill-opacity':.09,stroke:'currentColor','stroke-width':2,'vector-effect':'non-scaling-stroke'}));
      framePanel.append(el('strong','',t('upholsteryContour')),outline,
        el('output','',pretty(w)+' × '+pretty(h)+' mm'));
      foamPanel.append(stack,add,total,preview,el('strong','',t('foamCutList')),schedule);
      const stages=[['upholsteryContour',framePanel],['upholsteryStraps',webPanel],['upholsteryFoam',foamPanel]];
      const tabs=stages.map(([key])=>btn(key,()=>selectStage(key)));
      function selectStage(active){
        stages.forEach(([key,panel],index)=>{
          panel.hidden=key!==active;
          tabs[index].setAttribute('aria-pressed',String(key===active));
        });
      }
      controls.append(...tabs);
      selectStage(part.webbing?'upholsteryStraps':part.foamLayers?.length?'upholsteryFoam':'upholsteryContour');
      section.append(el('summary','cad-button',t('upholstery')),controls,framePanel,webPanel,foamPanel);
      section.addEventListener('input',update);form.append(section);update();
      return ()=>({foamLayers:readLayers(),webbing:webbing()});
    }
    async function editSelectedPiece(trigger){
      if(pieceWorkshop||pieceOpening||!guard()||!beforeAction())return;
      const part=getPart(),owner=epoch,revisionAtOpen=revision,source=project,container=surface;
      if(!part)return;
      const allowed=()=>alive&&owner===epoch&&revisionAtOpen===revision&&source===project&&container===surface&&guard();
      pieceOpening=true;
      let dialog,controller,closed=false;
      const close=()=>{
        if(closed)return;
        closed=true;controller?.dispose();if(dialog?.open)dialog.close();dialog?.remove();pieceWorkshop=null;
        if(trigger?.isConnected&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
      };
      const back=()=>{if(!controller?.dirty()||root.confirm(t('discard')))close();};
      try{
        const {openPieceWorkshop}=await import(new URL('cad-sofa-piece-workshop.mjs?v=525',scriptBase));
        if(!allowed())return;
        dialog=el('dialog','cad-piece-workshop');dialog.dir=surface.dir;surface.append(dialog);dialog.showModal();
        pieceWorkshop={close,dirty:()=>controller?.dirty()||false};
        dialogBack.set(dialog,{go:back,dirty:pieceWorkshop.dirty,stash:()=>{}});
        dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
        dialog.addEventListener('close',close,{once:true});
        controller=openPieceWorkshop({dialog,core,project:source,part,lang,allowed,onCancel:back,
          onApply:next=>{if(allowed()){commit(next,part.id);close();}}});
        dialog.querySelector('button')?.focus({preventScroll:true});
      }catch{close();if(alive&&owner===epoch)msg('catalogLoadError');}
      finally{pieceOpening=false;}
    }
    function renderInspector(){
      inspector.replaceChildren();
      const h=el('h3','',t(mode==='outline'?'sketcher':'properties'));inspector.append(h);
      if(mode==='outline'){
        const f=field('vertices',trace.map(v=>v.join(', ')).join('\n'),'textarea');f.input.dir='ltr';f.input.rows=5;
        f.input.addEventListener('input',()=>{if(!guard())return;formDirty=true;undonePoints=[];try{trace=parsePoints(f.input.value);}catch{trace=[];}paint();updateFlags();});
        const segment=segmentFields(nextSegment),controls=el('div','cad-properties');
        function updateRule(){sketchRectangle=false;try{nextSegment=segment.read();}catch{nextSegment={length:NaN};}syncSketchPalette?.();}
        segment.axis.input.addEventListener('change',updateRule);segment.length.input.addEventListener('input',updateRule);
        controls.append(segment.axis.label,segment.length.label,f.label);
        const undoPoint=btn('planeUndo',undoSketchPoint);
        inspector.append(controls,undoPoint,btn('sketchClear',()=>{traceRules=[];undonePoints=[];nextSegment={};renderInspector();syncSketchPalette?.();}),btn('closeOutline',finishOutline,{primary:true}),btn('cancel',cancelEdit));return;
      }
      const p=getPart();if(!p){inspector.append(el('p','cad-muted',t('waiting')));return;}
      const editGeometry=btn('editPieceWorkshop',()=>editSelectedPiece(editGeometry));
      editGeometry.dataset.cadAction='editInspectorPiece';inspector.append(editGeometry);
      const form=el('form','cad-properties'), inputs={},owner=epoch;
      const add=(key,val,type='text',caption=t(key))=>{
        const f=field(key,val,type,caption);inputs[key]=f.input;
        if(type==='number'||type==='textarea')f.input.dir='ltr';
        form.append(f.label);
      };
      add('partName',p.name);add('material',p.material);
      for(const key of ['x','y'])add(key,p[key],'number',key.toUpperCase()+' (mm)');
      const corners=core.boardCorners(p);
      if(p.type==='outline')add('vertices',p.points.map(point=>point.join(', ')).join('\n'),'textarea',t('offsets'));
      if(p.type==='circle')add('diameter',p.diameter,'number',t('diameter')+' (mm)');
      if(corners){
        const dimensions=core.size(p);
        for(const key of ['width','height'])add(key,dimensions[key],'number',t(key)+' (mm)');
        add('cornerStyle',undefined,'select');
        for(const [value,key] of [['panel','cornerSquare'],['rounded','cornerRound'],['capsule','capsule'],['dRight','dRight'],['dTop','dTop'],['dLeft','dLeft'],['dBottom','dBottom'],['chamfer','cornerChamfer']])
          inputs.cornerStyle.append(option(value,t(key)));
        inputs.cornerStyle.value=corners.style;
        const defaultCut=Math.min(30,dimensions.width/6,dimensions.height/6);
        add('radius',p.radius??defaultCut,'number',t('radius')+' (mm)');
        add('chamferRun',corners.run??defaultCut,'number');add('chamferAngle',corners.angle??45,'number');
        function showCornerFields(){
          for(const [key,style] of [['radius','rounded'],['chamferRun','chamfer'],['chamferAngle','chamfer']]){
            inputs[key].disabled=inputs.cornerStyle.value!==style;inputs[key].parentElement.hidden=inputs[key].disabled;
          }
        }
        inputs.cornerStyle.addEventListener('change',showCornerFields);showCornerFields();
      }
      add('thickness',p.thickness??'','number',t('photoThickness'));
      inputs.thickness.min='0';
      const placement=el('details','cad-face-paint'),placementFields=el('div','cad-view-controls');
      const oldPose=p.pose||{origin:[p.x,p.y,0],rotation:[0,0,0]},poseInputs={};
      for(const [kind,unit] of [['origin','mm'],['rotation','°']]){
        poseInputs[kind]=oldPose[kind].map((n,i)=>{
          const axis='XYZ'[i],control=field(kind+axis,n,'number',t(kind==='origin'?'assemblyOrigin':'assemblyRotation')+' '+axis+' ('+unit+')');
          control.input.dir='ltr';control.input.required=true;placementFields.append(control.label);return control.input;
        });
      }
      placement.append(el('summary','cad-button',t('assemblyPlacement')),placementFields);form.append(placement);
      add('quantity',p.quantity,'number');
      if(onCanvasRoute){
        const position=el('details','cad-drawing-position'),coordinates=el('div','cad-properties');
        position.open=positionOpen;
        position.addEventListener('toggle',()=>{if(position.isConnected)positionOpen=position.open;});
        position.append(el('summary','',t('drawingPosition')),coordinates);
        coordinates.append(inputs.x.parentElement,inputs.y.parentElement);
        form.prepend(inputs.partName.parentElement);
        form.append(inputs.thickness.parentElement,inputs.quantity.parentElement,inputs.material.parentElement);
        if(corners)for(const key of ['cornerStyle','radius','chamferRun','chamferAngle'])form.append(inputs[key].parentElement);
        form.append(position,placement);
      }
      const readUpholstery=upholsteryEditor(p,form);
      function apply(){
        let patch={...p,...readUpholstery(),name:inputs.partName.value,material:inputs.material.value};
        for(const [k,n] of Object.entries(inputs))if(n.type==='number'&&!n.disabled)patch[k]=n.value.trim()===''?NaN:n.valueAsNumber;
        if(inputs.thickness.value.trim()==='')delete patch.thickness;
        const rawEdited=inputs.vertices&&inputs.vertices.value!==p.points.map(point=>point.join(', ')).join('\n');
        if(corners&&!rawEdited){
          patch=core.setBoardCorners(patch,{style:inputs.cornerStyle.value,width:patch.width,height:patch.height,
            radius:patch.radius,run:patch.chamferRun,angle:patch.chamferAngle});
        }else if(p.type==='outline'){
          const shape=core.makeOutline(parsePoints(inputs.vertices.value));
          patch.points=shape.points;patch.x+=shape.x;patch.y+=shape.y;
        }
        const pose=Object.fromEntries(Object.entries(poseInputs).map(([key,fields])=>[key,fields.map(input=>input.valueAsNumber)]));
        if(p.pose||Object.keys(pose).some(key=>pose[key].some((n,i)=>n!==oldPose[key][i])))patch.pose=pose;
        commit({...project,parts:project.parts.map(q=>q.id===p.id?patch:q)});
      }
      form.addEventListener('input',()=>{if(owner===epoch&&form.isConnected&&guard()){formDirty=true;updateFlags();}});
      form.addEventListener('submit',event=>{event.preventDefault();if(owner===epoch&&form.isConnected&&guard())try{apply();}catch(e){handle(e);}});
      if(p.type==='outline'){
        const section=el('section','cad-angle-editor'),heading=el('h3','',t('editAngle'));
        const vertex=field('angleVertex',undefined,'select',t('angleVertex'));
        p.points.forEach((_,i)=>{const option=el('option','',String(i+1));option.value=String(i);vertex.input.append(option);});
        const angle=field('interiorAngle','','number',t('interiorAngle'));angle.input.min='0.01';angle.input.max='359.99';angle.input.step='any';
        const note=el('p','cad-status');note.setAttribute('role','status');
        const sketch=svg('svg',{role:'img','aria-label':t('anglePreview'),viewBox:'-10 -10 120 120'});
        sketch.style.cssText='display:block;width:100%;height:140px;background:#f2f7f7;border-radius:10px';
        function geometry(){
          const points=parsePoints(inputs.vertices.value);core.makeOutline(points);
          const index=Number(vertex.input.value),previous=points[(index+points.length-1)%points.length],at=points[index],next=points[(index+1)%points.length];
          if(!at||!previous||!next)throw Error('badGeometry');
          const area=points.reduce((sum,point,i)=>{const n=points[(i+1)%points.length];return sum+point[0]*n[1]-point[1]*n[0];},0);
          const winding=Math.sign(area),a=[previous[0]-at[0],previous[1]-at[1]],b=[next[0]-at[0],next[1]-at[1]];
          let value=Math.atan2((b[0]*a[1]-b[1]*a[0])*winding,a[0]*b[0]+a[1]*b[1])*180/Math.PI;
          if(value<0)value+=360;
          return {points,index,at,a,b,winding,value};
        }
        function show(points,index){
          const xs=points.map(q=>q[0]),ys=points.map(q=>q[1]),minX=Math.min(...xs),minY=Math.min(...ys),scale=90/Math.max(Math.max(...xs)-minX,Math.max(...ys)-minY);
          const view=points.map(([x,y])=>[(x-minX)*scale,90-(y-minY)*scale]);sketch.replaceChildren();
          sketch.append(svg('polygon',{points:view.map(q=>q.join(',')).join(' '),fill:'#d8eee4',stroke:'#176478','stroke-width':1}));
          sketch.append(svg('circle',{cx:view[index][0],cy:view[index][1],r:2.5,fill:'#cc7221'}));
        }
        function readAngle(){try{const g=geometry();angle.input.value=String(Math.round(g.value*10000)/10000);show(g.points,g.index);note.textContent='';}catch{note.textContent=t('badGeometry');}}
        vertex.input.addEventListener('change',readAngle);
        const previewAngle=btn('anglePreview',()=>{
          try{
            const g=geometry(),degrees=angle.input.valueAsNumber;
            if(!Number.isFinite(degrees)||degrees<=0||degrees>=360||Math.abs(degrees-180)<1e-8)throw Error('badGeometry');
            const radians=-g.winding*degrees*Math.PI/180,unit=Math.hypot(...g.a),edge=Math.hypot(...g.b),c=Math.cos(radians),s=Math.sin(radians);
            const direction=[(g.a[0]*c-g.a[1]*s)/unit,(g.a[0]*s+g.a[1]*c)/unit];
            const next=(g.index+1)%g.points.length;g.points[next]=[g.at[0]+edge*direction[0],g.at[1]+edge*direction[1]];
            core.makeOutline(g.points);inputs.vertices.value=g.points.map(q=>q.join(', ')).join('\n');formDirty=true;updateFlags();show(g.points,g.index);note.textContent=t('anglePreviewReady');
          }catch{note.textContent=t('badGeometry');}
        });
        section.append(heading,vertex.label,angle.label,previewAngle,note,sketch);inspector.append(form,section);readAngle();
      }
      const buttons=el('div','cad-edit-actions');
      buttons.append(btn('apply',apply,{primary:true}),btn('cancel',cancelEdit),btn('remove',()=>{
        if(!beforeAction())return;
        const parts=project.parts.filter(q=>q.id!==p.id),joints=project.joints?.filter(j=>j.ends.every(end=>end.partId!==p.id));
        commit({...project,parts,joints},parts[0]?.id||'');
        if(onCanvasRoute&&!parts.length&&currentView===2){
          surface.classList.remove('cad-inspecting');syncViewNavigation();
          surface.querySelector('.cad-category-card')?.focus();
        }
      }));
      if(p.type!=='outline')inspector.append(form);inspector.append(buttons,patternControls(p));
      if(p.furnitureUnit&&project.parts.filter(q=>q.furnitureUnit?.id===p.furnitureUnit.id).every(q=>q.pose))inspector.append(unitPlacementControls(p));
      if(p.type==='outline'||p.type==='panel')inspector.append(outlineTools(p));
    }
    const pretty=(n,d=3)=>new Intl.NumberFormat(lang,{maximumFractionDigits:d}).format(n);
    function openProjectReview(opener){
      const checkScope=token(),draft=project;
      const dialog=el('dialog','cad-photo-dialog cad-review-dialog');
      dialog.dataset.cadProjectReview='';
      const active=()=>{
        if(!dialog.isConnected||!dialog.open)return false;
        try{checkScope();}catch{return false;}
        if(draft!==project){dialog.close();return false;}
        return true;
      };
      const heading=el('h3','',t('projectReview'));heading.id=prefix+'-review-title';
      const notice=el('p','cad-muted',t('reviewScope'));notice.id=prefix+'-review-notice';
      dialog.setAttribute('aria-labelledby',heading.id);dialog.setAttribute('aria-describedby',notice.id);
      const close=btn('closeToolPanel',()=>dialog.close(),{small:true});
      const header=el('header','cad-review-header');
      header.append(heading,close);
      const search=field('reviewSearch','','search'),filter=field('reviewFilter','','select');
      search.input.autofocus=true;search.input.maxLength=160;
      const controls=el('div','cad-review-grid');controls.append(search.label,filter.label);
      const announce=el('p','cad-muted');announce.setAttribute('role','status');
      const results=el('ul','cad-review-items');results.setAttribute('aria-label',t('reviewFilter'));
      const compare=el('details','cad-review-compare');
      const first=field('reviewFirst','','select'),second=field('reviewSecond','','select');
      const compareFields=el('div','cad-review-grid');compareFields.append(first.label,second.label);
      const comparison=el('div','cad-review-table');comparison.setAttribute('aria-live','polite');
      compare.append(el('summary','',t('reviewCompare')),compareFields,comparison);
      compare.hidden=draft.parts.length<2;
      const missingMaterial=p=>!p.material?.trim(),missingThickness=p=>!(p.thickness>0);
      const checks={
        reviewAll:()=>true,
        reviewNeed:p=>p.fabrication!==false&&(missingMaterial(p)||missingThickness(p)),
        reviewMaterial:p=>p.fabrication!==false&&missingMaterial(p),
        reviewThickness:p=>p.fabrication!==false&&missingThickness(p)
      };
      const normalized=value=>value.normalize('NFC').toLocaleLowerCase(lang).normalize('NFKD').replace(/\p{M}/gu,'');
      const rows=draft.parts.map((part,index)=>({
        part,index,indexed:normalized(part.name+' '+part.material),size:core.size(part)
      }));
      for(const [key,match] of Object.entries(checks)){
        filter.input.append(option(key,t(key)+' ('+pretty(draft.parts.filter(match).length)+')'));
      }
      function rowLabel(row){return pretty(row.index+1)+' · '+row.part.name;}
      for(const field of [first,second]){
        field.input.append(option('',t('reviewPick')),...rows.map(row=>option(row.part.id,rowLabel(row))));
      }
      first.input.value=selected;
      const compareRows=new Map(rows.map(row=>[row.part.id,row]));
      const mm=n=>Number.isFinite(n)?pretty(n)+' mm':'—';
      const delta=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?Math.abs(a-b):NaN;
      function renderComparison(){
        if(!active())return;
        for(const [field,other] of [[first,second],[second,first]]){
          for(const choice of field.input.options)choice.disabled=!!choice.value&&choice.value===other.input.value;
        }
        comparison.replaceChildren();
        const a=compareRows.get(first.input.value),b=compareRows.get(second.input.value);
        if(!a||!b||a===b)return;
        const table=el('table');
        const thead=el('thead'),headRow=el('tr');
        for(const caption of ['',rowLabel(a),rowLabel(b),t('reviewDelta')]){
          const cell=el('th','',caption);cell.scope='col';headRow.append(cell);
        }
        thead.append(headRow);
        const body=el('tbody');
        for(const [label,left,right] of [
          [t('width'),a.size.width,b.size.width],[t('height'),a.size.height,b.size.height],
          [t('reviewThicknessLabel'),a.part.thickness,b.part.thickness]
        ]){
          const row=el('tr'),cell=el('th','',label);cell.scope='row';
          row.append(cell,...[left,right,delta(left,right)].map(n=>{
            const value=el('td');value.append(el('bdi','',mm(n)));return value;
          }));
          body.append(row);
        }
        table.append(thead,body);comparison.append(table);
      }
      const description=({part,size})=>[pretty(part.quantity)+' ×',mm(size.width)+' × '+mm(size.height),
        missingThickness(part)?t('reviewThickness'):t('reviewThicknessLabel')+' '+mm(part.thickness),
        missingMaterial(part)?t('reviewMaterial'):part.material,
        ...(part.fabrication===false?[t('reviewReference')]:[])];
      function matchingRows(){
        const query=normalized(search.input.value.trim());
        return rows.filter(row=>checks[filter.input.value](row.part)&&row.indexed.includes(query));
      }
      const feedback=el('p','cad-muted');feedback.setAttribute('role','status');
      let jumping=false;
      const copyList=btn('reviewCopy',async()=>{
        if(!active())return;
        const matching=matchingRows();
        if(!matching.length)return;
        const content=[draft.name,t('reviewScope'),...matching.map(row=>rowLabel(row)+' — '+description(row).join(' · '))].join('\n');
        try{
          await root.navigator.clipboard.writeText(content);
          if(active())feedback.textContent=t('reviewCopied');
        }catch{if(active())feedback.textContent=t('reviewCopyError');}
      });
      function renderResults(){
        if(!active())return;
        const matching=matchingRows();
        announce.textContent=matching.length?pretty(matching.length)+' / '+pretty(rows.length)+' · '+t('parts'):t('reviewNone');
        feedback.textContent='';copyList.disabled=matching.length===0;
        const entries=matching.map(row=>{
          const item=el('li'),label=el('div'),show=btn('reviewShow',()=>{
            if(!active())return;
            if(!selectPart(row.part.id)){feedback.textContent=t('pendingForm');return;}
            jumping=true;dialog.close();
            const drawer=opener.closest('.cad-command-drawer');
            if(drawer){drawer.open=false;drawerOpen=false;}
            surface.classList.remove('cad-inspecting','cad-inspector-active');
            if(currentView!==2)previewSelectedPart(2);
            if(cam){cam.x=row.part.x+row.size.width/2;cam.y=row.part.y+row.size.height/2;}
            syncViewNavigation();paint();board.focus({preventScroll:true});
          });
          show.setAttribute('aria-label',t('reviewShow')+' · '+rowLabel(row));
          label.append(el('bdi','',rowLabel(row)),el('small','cad-muted',description(row).join(' · ')));
          item.append(label,show);return item;
        });
        results.replaceChildren(...entries);
      }
      search.input.addEventListener('input',renderResults);filter.input.addEventListener('change',renderResults);
      first.input.addEventListener('change',renderComparison);second.input.addEventListener('change',renderComparison);
      const footer=el('footer','cad-review-footer');footer.append(copyList,feedback);
      dialog.append(header,notice,controls,announce,results,compare,footer);
      dialog.addEventListener('close',()=>{
        dialog.remove();
        if(!jumping&&opener.isConnected)opener.focus({preventScroll:true});
      },{once:true});
      surface.append(dialog);dialog.showModal();renderResults();renderComparison();
    }
    function renderParts(){
      const hadFocus=partList.contains(document.activeElement),treeScroll=partList.querySelector('.cad-tree-children')?.scrollTop||0;
      partList.replaceChildren();
      const branch=el('details','cad-model-branch'),treeHead=el('summary','cad-model-root'),children=el('div','cad-tree-children');
      treeHead.append(icon('modelTree'),el('bdi','',project.name),el('small','cad-metric',pretty(project.parts.length)));
      branch.open=treeOpen;branch.addEventListener('toggle',()=>{if(branch.isConnected)treeOpen=branch.open;});
      branch.append(treeHead,children);partList.append(branch);
      for(const p of project.parts){
        const row=el('button','cad-part-row');row.type='button';row.setAttribute('aria-pressed',String(p.id===selected));row.append(icon(p.type),el('span','',p.name),el('small','', '× '+pretty(p.quantity)));
        row.addEventListener('click',()=>{if(row.isConnected&&guard())selectPart(p.id);});children.append(row);
      }
      children.scrollTop=treeScroll;
      if(hadFocus)(children.querySelector('[aria-pressed="true"]')||treeHead).focus({preventScroll:true});
      const data=core.summary(project);takeoff.replaceChildren();
      const disclosure=el('details','cad-material-group'),header=el('summary','cad-section-heading');
      disclosure.open=materialsOpen;
      disclosure.addEventListener('toggle',()=>{if(disclosure.isConnected)materialsOpen=disclosure.open;});
      header.append(el('strong','',t('materials')),el('bdi','cad-metric',pretty(data.totalMm2/1e6,6)+' m²'));
      disclosure.append(header);takeoff.append(disclosure);
      for(const r of data.materials){
        const line=el('div','cad-material-line');line.append(el('span','',r.name||t('unassigned')),el('bdi','',pretty(r.areaMm2/1e6,6)+' m²'));disclosure.append(line);
      }
      const total=el('div','cad-material-total');total.append(el('span','',t('parts')),el('strong','',pretty(data.count)));disclosure.append(total);
      if(project.parts.length>1)disclosure.append(el('p','cad-muted',t('independent')));
      if(project.parts.length&&recipeAllowed){
        const link=btn('handoff',prepareRecipe);link.disabled=recipeBusy;takeoff.append(link);
      }
      renderRecipe();
    }
    async function prepareRecipe(){
      if(!recipeAllowed||!beforeAction()||recipeBusy)return;
      const check=recipeToken(),v=revision;recipeBusy=true;renderParts();
      try{
        const choices=await adapter.getRecipeChoices({assertAuthorized:check});check();if(v!==revision)return;
        if(!Array.isArray(choices?.models)||!Array.isArray(choices?.materials))throw Error('failed');
        recipe={choices,rows:core.summary(project).materials,version:v,model:'',materials:[]};
      }finally{if(alive&&epochScope(check)){recipeBusy=false;renderParts();}}
    }
    function epochScope(check){try{check();return true;}catch{return false;}}
    function setReviewCaption(button){
      const caption=t(changed()?'saveReview':'review');
      button.textContent=caption;button.title=caption;button.setAttribute('aria-label',caption);
    }
    function renderRecipe(){
      recipeBox.replaceChildren();if(!recipe)return;
      const draft=recipe,{rows,choices}=draft;
      function picker(key,rows,caption){
        const f=field(key,undefined,'select',caption);f.input.append(option('',t('choose')));
        rows.forEach((r,i)=>f.input.append(option(String(i),r.name||r.label||String(r.id))));recipeBox.append(f.label);return f.input;
      }
      const model=picker('model',choices.models,t('model'));
      model.value=draft.model;model.onchange=()=>{draft.model=model.value;};
      const material=rows.map((r,i)=>{
        const choice=picker('catalog',choices.materials,(r.name||t('unassigned'))+' · '+pretty(r.areaMm2/1e6,6)+' m²');
        choice.value=draft.materials[i]||'';choice.onchange=()=>{draft.materials[i]=choice.value;};return choice;
      });
      const review=btn('review',async()=>{
        if(!recipeAllowed||!beforeAction()||recipeBusy||recipe?.version!==revision)return;
        if(!model.value||material.some(n=>!n.value))throw Error('incomplete');
        const byId=new Map();
        rows.forEach((r,i)=>{
          const materialId=choices.materials[Number(material[i].value)].id;
          const merged=byId.get(materialId)||{materialId,areaMm2:0,parts:0};
          merged.areaMm2+=r.areaMm2;merged.parts+=r.count;byId.set(materialId,merged);
        });
        const lines=[...byId.values()].map(({materialId,areaMm2,parts})=>{
          const mm2=Math.ceil(areaMm2);
          if(!Number.isSafeInteger(mm2)||mm2<=0)throw Error('tooLarge');
          const digits=String(mm2).padStart(7,'0'),fraction=digits.slice(-6).replace(/0+$/,'');
          return {materialId,parts,areaM2:digits.slice(0,-6)+(fraction?'.'+fraction:'')};
        });
        const check=recipeToken(),value={projectName:project.name,modelId:choices.models[Number(model.value)].id,lines};
        recipeBusy=true;review.disabled=true;
        try{
          check();
          if(changed())download('project');
          check();await adapter.onRecipeHandoff(value,{assertAuthorized:check});check();recipe=null;
        }
        finally{if(alive&&epochScope(check)){recipeBusy=false;renderParts();}}
      },{primary:true});
      setReviewCaption(review);
      recipeBox.append(el('small','cad-muted',t('recipeArea')),review,btn('cancel',()=>{recipe=null;renderRecipe();}));
    }
    function freshFileInput(kind){
      const owner=epoch,input=el('input');input.type='file';input.hidden=true;input.dataset.file=kind;
      input.accept=kind==='dxf'?'.dxf':'.json,.markcad.json';
      input.addEventListener('change',async()=>{
        const file=input.files?.[0];input.value='';if(owner!==epoch||!input.isConnected||!file||!guard()||!beforeAction())return;
        const check=token(),own=++fileToken,v=revision;pendingFile=null;unitBox.replaceChildren();
        try{
          if(file.size>core.limits.bytes)throw Error('tooLarge');
          const text=await file.text();check();if(own!==fileToken||v!==revision||!beforeAction())return;
          if(kind==='project'){
            let parsed;
            try{parsed=JSON.parse(text);}catch{throw Error('invalidProject');}
            if(parsed?.format==='markcad-arc01'){
              await openArcPackage(surface,parsed);
              return;
            }
            const value=core.validateProject(parsed);if(changed()&&!root.confirm(t('discard')))return;
            reset(value,true);fitCamera();refresh();renderCloud();msg('opened');
          }else importText(text);
        }catch(e){if(alive&&epochScope(check)&&own===fileToken)handle(e);}
      });
      return input;
    }
    function importText(text,unit){
      const result=core.importDxf(text,{unit});unitBox.replaceChildren();pendingFile=null;
      if(!result.ok){
        if(result.issues[0].code==='chooseUnits'){
          const drawer=surface.querySelector('.cad-command-drawer');if(drawer){drawer.open=true;drawerOpen=true;}
          pendingFile=text;const f=field('unit',undefined,'select');
          f.input.append(option('',t('choose')),...Object.entries(unitNames).map(([k,v])=>option(k,v)));
          unitBox.append(f.label,btn('retry',()=>{if(pendingFile&&f.input.value&&beforeAction())importText(pendingFile,Number(f.input.value));}));
          msg('chooseUnits');return;
        }
        const counts=new Map();result.issues.forEach(i=>{const s=t(i.code)+(i.entity?' ('+i.entity+')':'');counts.set(s,(counts.get(s)||0)+1);});
        msg('',[...counts].map(([s,n])=>s+(n>1?' × '+n:'')).join(' · ')+(result.issues[0].code==='unsupportedUnits'?' '+result.unit:''));return;
      }
      const parts=result.parts.map(p=>({...p,id:id()}));
      commit({...project,parts:[...project.parts,...parts]},parts[0].id,{fit:true});msg('imported','· '+t('importedUnit')+' '+unitNames[result.unit]);
    }
    function cloudCapability(name){
      try{return privateCopies?.[name]?.()===true;}catch{return false;}
    }
    function cancelCloudOperation(){
      const previous=cloudOperation;cloudOperation=null;previous?.controller.abort();
    }
    function closeCloudPage(){
      if(cloudOperation&&cloudOperation.kind!=='save')cancelCloudOperation();
      cloudPage=null;if(!cloudOperation)cloudMessage='';renderCloud();
    }
    function cloudError(err,kind){
      const code=err?.code||err?.message;
      if(['NETWORK','OFFLINE_NOT_CACHED','DOWNLOAD_FAILED'].includes(code))return 'cloudNetwork';
      if(['ACCESS_DENIED','AUTH_REQUIRED','SESSION_EXPIRED','CANCELLED'].includes(code))return 'cloudDenied';
      if(code==='INVALID_STORAGE_QUOTA'||code==='STORAGE_LIMIT_REACHED')return 'cloudQuota';
      if(kind==='save'&&code==='IDEMPOTENCY_MISMATCH')return 'cloudRetryRetired';
      if(code==='CAD_FILE_TOO_LARGE')return 'tooLarge';
      if(code==='INVALID_CAD_FILE'||(kind==='read'&&code==='INVALID_RESPONSE'))return 'invalidProject';
      return copy.en[code]?code:'failed';
    }
    async function runCloud(kind,perform){
      if(cloudOperation||!beforeAction()||!(kind==='save'?cloudSaveAllowed:cloudOpenAllowed))return;
      if(kind==='read')fileToken++;
      const checkScope=token(),startRevision=revision,edits=editGeneration,fileVersion=fileToken;
      const op={kind,controller:new AbortController()};
      const stale=()=>revision!==startRevision||editGeneration!==edits||fileToken!==fileVersion||formDirty||titleDirty||mode==='outline'||['move','resize'].includes(gesture?.kind);
      function check(){
        checkScope();
        if(cloudOperation!==op||op.controller.signal.aborted)throw Error('scopeChanged');
        if(kind!=='save'&&stale())throw Error('cloudChanged');
      }
      cloudOperation=op;cloudMessage={list:'cloudLoading',read:'cloudReading',save:'cloudSaving'}[kind];renderCloud();
      try{
        check();if(stale())throw Error('cloudChanged');await perform({assertAuthorized:check,signal:op.controller.signal},check,stale);
      }catch(err){
        if(epochScope(checkScope)&&cloudOperation===op){
          const errorKey=cloudError(err,kind);
          if(errorKey==='cloudRetryRetired')cloudRetryRetired=true;
          if(errorKey==='cloudDenied')cloudPage=null;
          cloudMessage=kind!=='save'&&stale()?'cloudChanged':errorKey;
        }
      }finally{
        if(cloudOperation===op){cloudOperation=null;renderCloud();}
      }
    }
    function savePrivateCopy(){
      return runCloud('save',async(guard,check,stale)=>{
        const text=core.exportProject(project),name=filename('.markcad.json');
        if(new Blob([text]).size>core.limits.bytes)throw Error('tooLarge');
        if(!cloudRetry||cloudRetryRetired||cloudRetry.text!==text||cloudRetry.name!==name){
          if(cloudRetry&&!root.confirm(t(cloudRetryRetired?'cloudRetryNewCopy':'cloudNewCopy'))){cloudMessage=cloudRetryRetired?'cloudRetryRetired':'';return;}
          check();if(stale())throw Error('cloudChanged');
          cloudRetry=Object.freeze({requestId:root.crypto.randomUUID(),name,text});cloudRetryRetired=false;
        }
        await privateCopies.save(cloudRetry,guard);check();cloudRetry=null;cloudRetryRetired=false;cloudPage=null;
        if(stale()){cloudMessage='cloudSavedEarlier';return;}
        saved=projectKey();updateFlags();cloudMessage='cloudSaved';
      });
    }
    function listPrivateCopies(offset,back){
      return runCloud('list',async(guard,check)=>{
        const result=await privateCopies.list({offset},guard);check();
        cloudPage={offset,back,files:result.files,next:result.nextOffset,loaded:true};cloudMessage='';
      });
    }
    function openPrivateCopy(id){
      return runCloud('read',async(guard,check)=>{
        const file=await privateCopies.read({id},guard);check();
        if(!/\.markcad\.json$/i.test(file.name)||typeof file.text!=='string')throw Error('invalidProject');
        if(file.text.length>core.limits.bytes||new Blob([file.text]).size>core.limits.bytes)throw Error('tooLarge');
        const value=core.parseProject(file.text);
        if(changed()&&!root.confirm(t('discard'))){cloudMessage='';return;}
        check();reset(value,true);fitCamera();refresh();renderCloud();msg('opened');
      });
    }
    function renderCloud(){
      if(!cloudBox)return;
      // Retain keyboard focus as busy and paging controls change.
      const content=cloudBox.firstElementChild,note=cloudBox.lastElementChild;
      const active=cloudBox.contains(document.activeElement)?document.activeElement:null;
      const focused=active?.dataset.cadAction?{key:active.dataset.cadAction,id:active.dataset.fileId}:cloudBox.focusTarget;
      cloudBox.focusTarget=active?focused:null;
      content.replaceChildren();note.textContent=cloudMessage?t(cloudMessage):'';
      cloudBox.hidden=!cloudSaveAllowed&&!cloudOpenAllowed;if(cloudBox.hidden)return;
      const actions=el('div','cad-cloud-actions');
      if(cloudSaveAllowed){const save=btn('cloudSave',savePrivateCopy);save.disabled=!!cloudOperation;actions.append(save);}
      if(cloudOpenAllowed){
        const open=btn('cloudOpen',()=>{
          if(cloudPage){closeCloudPage();return;}
          if(!beforeAction())return;
          cloudPage={offset:0,back:[],files:[],next:null,loaded:false};return listPrivateCopies(0,[]);
        });
        open.disabled=cloudOperation?.kind==='save';open.setAttribute('aria-expanded',String(!!cloudPage));actions.append(open);
      }
      content.append(actions,el('p','cad-muted',t('cloudHint')));
      if(cloudOpenAllowed&&cloudPage){
        const page=cloudPage,panel=el('section','cad-cloud-browser'),list=el('div','cad-cloud-list'),pages=el('div','cad-cloud-pages');
        panel.setAttribute('aria-label',t('cloudCopies'));panel.append(el('h3','',t('cloudCopies')));
        for(const file of page.files){
          const row=btn('cloudOpen',()=>openPrivateCopy(file.id));row.dataset.cadAction='cloudFile';row.dataset.fileId=file.id;
          row.classList.add('cad-cloud-file');row.disabled=!!cloudOperation;row.replaceChildren(el('span','',file.name));
          const date=new Date(file.createdAt);
          if(Number.isFinite(date.getTime())){
            const when=el('time','',date.toLocaleString(lang));when.dateTime=date.toISOString();row.append(when);
          }
          row.title=row.textContent;row.removeAttribute('aria-label');list.append(row);
        }
        if(page.loaded&&!page.files.length)panel.append(el('p','cad-muted',t('cloudEmpty')));
        function pageButton(key,offset,back){
          const b=btn(key,()=>listPrivateCopies(offset,back));b.disabled=!!cloudOperation;pages.append(b);
        }
        if(page.back.length)pageButton('cloudBack',page.back.at(-1),page.back.slice(0,-1));
        if(page.next!==null)pageButton('cloudNext',page.next,[...page.back,page.offset]);
        pageButton('cloudRefresh',page.offset,page.back);panel.append(list,pages);content.append(panel);
      }
      if(active&&focused){
        const buttons=Array.from(content.querySelectorAll('button'));
        const match=buttons.find(b=>!b.disabled&&b.dataset.cadAction===focused.key&&b.dataset.fileId===focused.id);
        (match||(!cloudOperation&&buttons.find(b=>!b.disabled))||cloudBox).focus({preventScroll:true});
      }
    }
    function filename(extension){
      return (Array.from(project.name.replace(/[^\p{L}\p{N}_. -]/gu,'_')).slice(0,70).join('')||'Drawing')+extension;
    }
    function canDownloadExitCopy(){
      return alive&&guard()&&!arcPage&&!planeDraftActive&&!formDirty&&!titleDirty&&!trace.length&&mode!=='outline'&&!gesture&&
        !dialogDrafts.size&&!Array.from(surface.querySelectorAll('dialog[open]')).some(dialog=>dialogBack.get(dialog)?.dirty())&&saved!==projectKey();
    }
    async function saveExitFile(){
      if(!canDownloadExitCopy()||typeof root.showSaveFilePicker!=='function')return false;
      const snapshot=projectKey(),version=epoch,text=core.exportProject(project);
      const file=await root.showSaveFilePicker({suggestedName:filename('.markcad.json'),types:[{description:'Mark CAD',accept:{'application/json':['.json']}}]});
      const current=()=>version===epoch&&canDownloadExitCopy()&&snapshot===projectKey();
      if(!current())return false;
      const stream=await file.createWritable();
      try{
        if(!current()){await stream.abort();return false;}
        await stream.write(text);
        if(!current()){await stream.abort();return false;}
        await stream.close();
      }catch(error){try{await stream.abort();}catch{}throw error;}
      if(!current())return false;
      saved=snapshot;updateFlags();return true;
    }
    function downloadExitCopy(){
      if(!canDownloadExitCopy())return false;
      download('project');return true;
    }
    function download(kind){
      if(!beforeAction())return;
      if(kind!=='project'&&project.parts.some(part=>part.drilling?.length||part.edgeDrilling?.length||part.rearRebate||part.rearGroove)){sheetLayout(project.parts,{portrait:true});return;}
      const text=kind==='project'?core.exportProject(project):core.exportDxf(project);
      const url=URL.createObjectURL(new Blob([text],{type:kind==='project'?'application/json':'application/dxf'}));
      const a=el('a');a.href=url;a.download=filename(kind==='project'?'.markcad.json':'.dxf');
      document.body.append(a);try{a.click();}finally{a.remove();root.setTimeout(()=>URL.revokeObjectURL(url),1500);}
      if(kind==='project'){saved=projectKey();updateFlags();msg('saved');}
    }
    function dims(){return {w:Math.max(1,board?.clientWidth||640),h:Math.max(1,board?.clientHeight||410)};}
    function fitCamera(){
      const {w,h}=dims();const all=project.parts;
      let x=0,y=0,width=900,height=550;
      if(all.length){
        x=Math.min(...all.map(p=>p.x));y=Math.min(...all.map(p=>p.y));
        width=Math.max(...all.map(p=>p.x+core.size(p).width))-x;height=Math.max(...all.map(p=>p.y+core.size(p).height))-y;
      }
      homeWidth=Math.max(width/(Math.max(1,w-96)),height/(Math.max(1,h-90)),0.001);
      cam={x:x+width/2,y:y+height/2,u:homeWidth};
    }
    function zoom(factor,anchor){
      if(!cam)return;const previous=cam.u;
      cam.u=Math.min(50000,Math.max(0.00001,cam.u*factor));
      if(anchor){cam.x=anchor[0]+(cam.x-anchor[0])*cam.u/previous;cam.y=anchor[1]+(cam.y-anchor[1])*cam.u/previous;}
      paint();
    }
    function point(event){
      const ctm=board.getScreenCTM();if(!ctm)throw Error('failed');
      const p=board.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const local=p.matrixTransform(ctm.inverse());
      return [local.x,-local.y];
    }
    function textSvg(x,y,value,cls,size,anchor='middle'){
      const n=svg('text',{x,y,class:cls,'font-size':size,'text-anchor':anchor});n.textContent=value;return n;
    }
    function editDimension(partId,axis){
      if(!guard()||!beforeAction()||selected!==partId)return;
      const part=getPart(),owner=epoch,version=revision;
      if(!part)return;
      const current=core.size(part)[axis],caption=part.type==='circle'?t('diameter'):t(axis);
      const dialog=el('dialog','cad-photo-dialog cad-dimension-dialog'),form=el('form','cad-properties');
      const f=field('quickDimension',String(current),'number',caption+' (mm)');
      f.input.min='0';f.input.step='any';f.input.dir='ltr';f.input.inputMode='decimal';f.input.required=true;
      const notice=el('p','cad-status');notice.setAttribute('role','status');
      const apply=btn('apply',()=>{
        if(owner!==epoch||version!==revision||!guard()||selected!==partId||!beforeAction())return;
        const value=f.input.valueAsNumber;
        if(!Number.isFinite(value)||value<=0){notice.textContent=t('badGeometry');return;}
        try{
          const patch={...part};
          if(part.type==='circle')patch.diameter=value;
          else if(part.type==='outline'){
            const ratio=value/current;
            patch.points=part.points.map(([x,y])=>axis==='width'?[x*ratio,y]:[x,y*ratio]);
          }else{
            patch[axis]=value;
            if(part.type==='rounded')patch.radius=Math.min(part.radius,patch.width/2,patch.height/2);
          }
          commit({...project,parts:project.parts.map(p=>p.id===partId?patch:p)});dialog.close();
        }catch{notice.textContent=t('badGeometry');}
      },{primary:true});
      const cancel=btn('cancel',()=>dialog.close());
      const slider=field('quickDimensionSlider',String(current),'range',caption+' (mm)');
      slider.input.dir='ltr';slider.input.min=String(Math.min(1,current));slider.input.max=String(Math.ceil(current*2));slider.input.step='any';
      slider.input.value=String(current);
      slider.input.addEventListener('input',()=>{f.input.value=String(Math.round(slider.input.valueAsNumber*100)/100);});
      f.input.addEventListener('input',()=>{
        const value=f.input.valueAsNumber;
        if(!Number.isFinite(value)||value<=0)return;
        if(value>Number(slider.input.max))slider.input.max=String(value*2);
        if(value<Number(slider.input.min))slider.input.min=String(value);
        slider.input.value=String(value);
      });
      form.append(f.label,slider.label);form.addEventListener('submit',event=>{event.preventDefault();apply.click();});
      const title=el('h3','',caption);title.id=prefix+'-dimension-title';
      dialog.setAttribute('aria-labelledby',title.id);
      const actions=el('div','cad-dimension-actions');actions.append(cancel,apply);
      dialog.append(title,form,notice,actions);
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      surface.append(dialog);rememberForm(dialog,'dimension-'+partId+'-'+axis,actions);
      dialog.showModal();f.input.focus();f.input.select();
    }
    function dimensionTarget(x,y,axis,u,partId){
      const node=svg('rect',{x:x-34*u,y:y-22*u,width:68*u,height:44*u,fill:'transparent',
        'pointer-events':'all','data-dimension':axis,'data-dimension-part':partId,tabindex:0,role:'button',
        'aria-label':t(getPart()?.type==='circle'?'diameter':axis)+' (mm)'});
      node.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();editDimension(partId,axis);}
      });
      return node;
    }
    function paint(){
      if(!board||!scope||!alive)return;if(!cam)fitCamera();
      const {w,h}=dims(),u=cam.u,left=cam.x-w*u/2,top=-cam.y-h*u/2;
      board.setAttribute('viewBox',[left,top,w*u,h*u].join(' '));
      const fragment=document.createDocumentFragment();const step=10**Math.floor(Math.log10(u*45)),grid=step*(u*45/step>5?10:u*45/step>2?5:2);
      const defs=svg('defs'),pattern=svg('pattern',{id:prefix+'-grid',width:grid,height:grid,x:-grid/2,y:-grid/2,patternUnits:'userSpaceOnUse'});
      pattern.append(svg('circle',{cx:grid/2,cy:grid/2,r:u*0.95,fill:'#c5cfd9'}));defs.append(pattern);fragment.append(defs);
      fragment.append(svg('rect',{class:'cad-world-grid',x:left,y:top,width:w*u,height:h*u,fill:'url(#'+prefix+'-grid)'}));
      const line=(x1,y1,x2,y2,cls)=>svg('line',{x1,y1,x2,y2,class:cls,'vector-effect':'non-scaling-stroke'});
      fragment.append(line(left,0,left+w*u,0,'cad-axis'),line(0,top,0,top+h*u,'cad-axis'));
      const parts=project.parts.map(p=>gesture?.kind!=='move'&&gesture?.preview?.id===p.id?gesture.preview:p);
      for(const p of parts){
        const s=core.size(p),active=selected===p.id;
        const g=svg('g',{'data-part-id':p.id,class:'cad-part'+(active?' is-active':'')});
        let shape;
        const cap=core.endCap(p);
        if(cap)shape=curvedEndShape(p,cap,p.x,-p.y,-1);
        else if(p.type==='circle')shape=svg('circle',{cx:p.x+s.width/2,cy:-p.y-s.height/2,r:s.width/2});
        else if(p.type==='outline')shape=svg('polygon',{points:p.points.map(([x,y])=>(p.x+x)+','+(-p.y-y)).join(' ')});
        else shape=svg('rect',{x:p.x,y:-p.y-s.height,width:s.width,height:s.height,rx:p.radius||0});
        if(p.finish&&!finishCatalog)loadDrawingFinishes();
        const surfaceColor=p.faceColors?.top||finishCatalog?.[p.finish]?.color;
        if(surfaceColor){shape.setAttribute('fill',surfaceColor);g.classList.add('cad-finished-part');}
        shape.setAttribute('data-cad-shape',p.type);shape.setAttribute('vector-effect','non-scaling-stroke');g.append(shape);
        for(const h of p.holes||[])g.append(svg('circle',{cx:p.x+h.x,cy:-p.y-h.y,r:h.diameter/2,class:'cad-drawing-bore','vector-effect':'non-scaling-stroke','pointer-events':'none'}));
        if(s.width/u>75&&s.height/u>30){
          const cap=Math.max(3,Math.floor((s.width/u-14)/8)),label=p.name.length>cap?p.name.slice(0,cap-1)+'…':p.name;
          g.append(textSvg(p.x+s.width/2,-p.y-s.height/2+4*u,label,'cad-shape-label',13*u));
        }
        fragment.append(g);
      }
      const p=parts.find(p=>p.id===selected);
      if(p&&mode!=='outline'&&mode!=='ruler'){
        const {width,height}=core.size(p),x=p.x,y=-p.y-height,dy=y-14*u;
        const dim=svg('g',{class:'cad-dim','pointer-events':'none'});
        dim.append(line(x,dy,x+width,dy,'cad-measure'),line(x,dy-4*u,x,dy+5*u,'cad-measure'),line(x+width,dy-4*u,x+width,dy+5*u,'cad-measure'));
        dim.append(textSvg(x+width/2,dy-4*u,pretty(width,4)+' mm','cad-dim-label',11*u));
        if(height/u>42){
          const dx=x-16*u,mid=y+height/2;
          dim.append(line(dx,y,dx,y+height,'cad-measure'),line(dx-4*u,y,dx+4*u,y,'cad-measure'),line(dx-4*u,y+height,dx+4*u,y+height,'cad-measure'));
          const vertical=textSvg(dx-4*u,mid,pretty(height,4)+' mm','cad-dim-label',11*u);
          vertical.setAttribute('transform','rotate(-90 '+(dx-4*u)+' '+mid+')');dim.append(vertical);
        }
        fragment.append(dim);
        fragment.append(dimensionTarget(x+width/2,dy-9*u,'width',u,p.id));
        if(height/u>42)fragment.append(dimensionTarget(x-20*u,y+height/2,'height',u,p.id));
        if(p.type!=='outline'){
          fragment.append(svg('circle',{cx:x+width,cy:y,r:u*19,fill:'transparent','data-resize':p.id}));
          fragment.append(svg('circle',{cx:x+width,cy:y,r:u*8,class:'cad-grip','data-resize':p.id,'vector-effect':'non-scaling-stroke'}));
        }
        if(cornerEditing===p.id&&['outline','panel'].includes(p.type)){
          core.partVertices(p).forEach(([px,py],i)=>{
            const attrs={cx:p.x+px,cy:-p.y-py,'data-sketch-corner':i};
            fragment.append(svg('circle',{...attrs,r:u*13,fill:'transparent'}),svg('circle',{...attrs,r:u*(i===cornerSelection?6:4),class:'cad-grip','vector-effect':'non-scaling-stroke'}));
          });
        }
      }
      if(mode==='outline'&&trace.length){
        const points=trace.filter(v=>v.every(Number.isFinite));fragment.append(svg('polyline',{points:points.map(v=>v[0]+','+-v[1]).join(' '),class:'cad-trace','vector-effect':'non-scaling-stroke'}));
        points.forEach(([x,y])=>fragment.append(svg('circle',{cx:x,cy:-y,r:u*4,fill:'#00765a'})));
      }
      if(mode==='ruler'&&rulerPoints.length){
        const markers=svg('g',{'data-cad-ruler':'','pointer-events':'none'});
        if(rulerPoints.length===2){
          const [[x1,y1],[x2,y2]]=rulerPoints;
          markers.append(svg('line',{x1,y1:-y1,x2,y2:-y2,stroke:'#007f86','stroke-width':2*u}));
          const label=textSvg((x1+x2)/2,-(y1+y2)/2-9*u,pretty(Math.hypot(x2-x1,y2-y1),3)+' mm','cad-dim-label',13*u);
          label.setAttribute('paint-order','stroke');label.setAttribute('stroke','white');label.setAttribute('stroke-width',3*u);
          markers.append(label);
        }
        for(const [x,y] of rulerPoints)markers.append(svg('circle',{cx:x,cy:-y,r:4*u,fill:'white',stroke:'#007f86','stroke-width':2*u}));
        fragment.append(markers);
      }
      board.replaceChildren(fragment);info.textContent=(Math.round(homeWidth/u*100))+'% · '+pretty(grid,6)+' mm';
      if(gesture?.kind==='move'){gesture.nodes=moveNodes(gesture.part.id);paintMove();}
    }
    function rulerPoint(position,radius){
      let best=position,limit=radius**2;
      for(const part of project.parts){
        const {width:w,height:h}=core.size(part),{x,y}=part;
        if(position[0]<x-radius||position[0]>x+w+radius||position[1]<y-radius||position[1]>y+h+radius)continue;
        let anchors;
        const end=core.endCap(part);
        if(end){
          anchors=end.map(([x,y])=>[x,y]);
          end.forEach(([ax,ay,arc],i)=>{if(!arc){const [bx,by]=end[(i+1)%end.length];anchors.push([(ax+bx)/2,(ay+by)/2]);}});
        }else if(part.type==='circle'||part.type==='rounded'){
          anchors=[[w/2,h/2],[w/2,0],[w/2,h],[0,h/2],[w,h/2]];
          if(part.type==='rounded'){
            const r=part.radius;
            anchors.push([r,0],[w-r,0],[w,r],[w,h-r],[w-r,h],[r,h],[0,h-r],[0,r]);
          }
        }else{
          const vertices=core.partVertices(part);
          anchors=vertices.slice();
          vertices.forEach(([ax,ay],i)=>{
            const [bx,by]=vertices[(i+1)%vertices.length];
            anchors.push([(ax+bx)/2,(ay+by)/2]);
          });
          if(part.type==='panel')anchors.push([w/2,h/2]);
        }
        for(const [ax,ay] of anchors){
          const candidate=[x+ax,y+ay],delta=(candidate[0]-position[0])**2+(candidate[1]-position[1])**2;
          if(delta<limit){best=candidate;limit=delta;}
        }
      }
      return best;
    }
    const snap=n=>Math.round(n*10)/10;
    function intersectionAt(position){
      if(!intersectionSnap||!cam)return null;
      const radius=cam.u*12,segments=[];
      function add(a,b){
        if(position[0]>=Math.min(a[0],b[0])-radius&&position[0]<=Math.max(a[0],b[0])+radius&&
           position[1]>=Math.min(a[1],b[1])-radius&&position[1]<=Math.max(a[1],b[1])+radius)segments.push([a,b]);
      }
      for(const part of project.parts){
        if(part.type==='circle'||part.type==='rounded')continue;
        const vertices=part.type==='outline'?part.points.map(([x,y])=>[x+part.x,y+part.y]):
          [[part.x,part.y],[part.x+part.width,part.y],[part.x+part.width,part.y+part.height],[part.x,part.y+part.height]];
        for(let i=0;i<vertices.length;i++)add(vertices[i],vertices[(i+1)%vertices.length]);
      }
      for(let i=1;i<trace.length;i++)add(trace[i-1],trace[i]);
      let best=null,bestDistance=radius;
      for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
        const [a,b]=segments[i],[c,d]=segments[j],rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1];
        const cross=rx*sy-ry*sx;if(Math.abs(cross)<1e-9)continue;
        const qx=c[0]-a[0],qy=c[1]-a[1],t=(qx*sy-qy*sx)/cross,v=(qx*ry-qy*rx)/cross;
        if(t<0||t>1||v<0||v>1)continue;
        const candidate=[a[0]+t*rx,a[1]+t*ry],distance=Math.hypot(candidate[0]-position[0],candidate[1]-position[1]);
        if(distance<bestDistance){best=candidate;bestDistance=distance;}
      }
      return best;
    }
    let snapFrame=0,snapPointer=null;
    function clearIntersection(){
      cancelAnimationFrame(snapFrame);snapFrame=0;snapPointer=null;
      board?.querySelector('[data-intersection-marker]')?.remove();
    }
    function scheduleIntersection(e){
      const owner=e.currentTarget;
      snapPointer={clientX:e.clientX,clientY:e.clientY};
      if(snapFrame)return;
      snapFrame=requestAnimationFrame(()=>{
        snapFrame=0;
        const pointer=snapPointer;snapPointer=null;
        if(!pointer||!alive||owner!==board||!owner.isConnected||mode!=='outline'||!intersectionSnap||gesture?.kind==='pinch'||!guard())return;
        const found=intersectionAt(point(pointer));
        const marker=board.querySelector('[data-intersection-marker]');
        if(!found){marker?.remove();return;}
        if(marker&&Number(marker.getAttribute('cx'))===found[0]&&Number(marker.getAttribute('cy'))===-found[1])return;
        marker?.remove();
        board.append(svg('circle',{cx:found[0],cy:-found[1],r:cam.u*7,fill:'none',stroke:'#e07a16','stroke-width':cam.u*2,'pointer-events':'none','data-intersection-marker':''}));
      });
    }
    function pointerDown(e){
      if(e.currentTarget!==board||!guard()||e.button!==0||(parkedPreview&&planeDraftActive))return;
      if(mode==='scroll')return;
      if(e.pointerType==='touch'){
        if(!pointers.size)touchSelection=selected;
        pointers.set(e.pointerId,[e.clientX,e.clientY]);
        board.setPointerCapture(e.pointerId);
        if(pointers.size===2&&!ignorePointers){
          if(dimensionPress){clearTimeout(dimensionPress.timer);dimensionPress=null;}
          if(selected!==touchSelection){selected=touchSelection;renderInspector();renderParts();updateFlags();}
          const [a,b]=[...pointers.values()],center=[(a[0]+b[0])/2,(a[1]+b[1])/2];
          gesture={kind:'pinch',camera:{...cam},anchor:point({clientX:center[0],clientY:center[1]}),distance:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))};
          paint();e.preventDefault();return;
        }
        if(pointers.size>2){gesture=null;ignorePointers=true;paint();return;}
        if(ignorePointers)return;
      }
      if(dimensionPress){clearTimeout(dimensionPress.timer);dimensionPress=null;return;}
      if(mode==='ruler'){
        board.setPointerCapture(e.pointerId);
        gesture={kind:'ruler',id:e.pointerId,start:[e.clientX,e.clientY]};e.preventDefault();return;
      }
      const target=e.target.closest('[data-dimension]');
      if(target){
        if(!beforeAction())return;
        const axis=target.getAttribute('data-dimension'),partId=target.getAttribute('data-dimension-part');
        const press={id:e.pointerId,start:[e.clientX,e.clientY],axis,partId};
        press.timer=setTimeout(()=>{
          if(dimensionPress!==press)return;
          dimensionPress=null;editDimension(partId,axis);
        },550);
        dimensionPress=press;board.setPointerCapture(e.pointerId);e.preventDefault();return;
      }
      board.setPointerCapture(e.pointerId);
      if(e.pointerType!=='touch')pointers.set(e.pointerId,[e.clientX,e.clientY]);
      if(ignorePointers)return;
      if(mode!=='outline'&&(formDirty||titleDirty)){msg('pendingForm');return;}
      const xy=point(e),hit=e.target.closest('[data-part-id]')?.getAttribute('data-part-id'),handle=e.target.getAttribute('data-resize');
      if(mode==='outline'){
        if(formDirty){try{trace=readSketchPoints();}catch{msg('badGeometry');return;}}
        gesture={kind:'trace',id:e.pointerId,start:[e.clientX,e.clientY]};
      }else if(mode==='pan')gesture={kind:'pan',id:e.pointerId,start:[e.clientX,e.clientY],camera:{...cam}};
      else if(e.target.hasAttribute('data-sketch-corner')){
        cornerSelection=Number(e.target.getAttribute('data-sketch-corner'));
        inspector.querySelector('[data-cad-field="sketchVertex"]').value=String(cornerSelection);
        editGeneration++;gesture={kind:'corner',id:e.pointerId,xy,part:getPart(),index:cornerSelection};
        paint();
      }
      else if(hit||handle){
        const next=hit||handle;if(next!==selected)selectPart(next);
        editGeneration++;gesture={kind:handle?'resize':'move',id:e.pointerId,xy,part:getPart()};
        if(!handle){
          gesture.start=[e.clientX,e.clientY];gesture.matrix=board.getScreenCTM().inverse();
          gesture.nodes=moveNodes(next);
        }
      }else return;
      board.focus({preventScroll:true});e.preventDefault();
    }
    let previewFrame=0;
    function moveNodes(partId){
      return Array.from(board.children).filter(node=>node.getAttribute('data-part-id')===partId ||
        node.matches('.cad-dim,[data-dimension],[data-resize],[data-sketch-corner],.cad-grip'));
    }
    function paintMove(){
      const {part,preview,nodes}=gesture,target=preview||part;
      const transform='translate('+(target.x-part.x)+' '+(part.y-target.y)+')';
      for(const node of nodes)node.setAttribute('transform',transform);
      info.textContent='X '+pretty(target.x,4)+' mm · Y '+pretty(target.y,4)+' mm';
    }
    function schedulePreview(){
      if(previewFrame)return;
      previewFrame=requestAnimationFrame(()=>{
        previewFrame=0;if(!alive||!board||!gesture)return;
        if(gesture.kind!=='move'){paint();return;}
        paintMove();
      });
    }
    function pointerMove(e){
      if(pointers.has(e.pointerId))pointers.set(e.pointerId,[e.clientX,e.clientY]);
      if(gesture?.kind==='pinch'&&pointers.size===2&&guard()){
        const [a,b]=[...pointers.values()],rect=board.getBoundingClientRect(),{w,h}=dims();
        const x=((a[0]+b[0])/2-rect.left)*w/rect.width,y=((a[1]+b[1])/2-rect.top)*h/rect.height;
        const distance=Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]));
        cam.u=Math.min(50000,Math.max(0.00001,gesture.camera.u*gesture.distance/distance));
        cam.x=gesture.anchor[0]-(x-w/2)*cam.u;cam.y=gesture.anchor[1]+(y-h/2)*cam.u;
        schedulePreview();e.preventDefault();return;
      }
      if(dimensionPress?.id===e.pointerId){
        if(Math.hypot(e.clientX-dimensionPress.start[0],e.clientY-dimensionPress.start[1])>10){clearTimeout(dimensionPress.timer);dimensionPress=null;}
        return;
      }
      if(e.currentTarget===board&&mode==='outline'&&intersectionSnap)scheduleIntersection(e);
      if(e.currentTarget!==board||!gesture||gesture.id!==e.pointerId||!guard())return;
      const g=gesture;
      if(g.kind==='pan'){
        cam.x=g.camera.x-(e.clientX-g.start[0])*cam.u;cam.y=g.camera.y+(e.clientY-g.start[1])*cam.u;schedulePreview();return;
      }
      if(!['move','resize','corner'].includes(g.kind))return;
      if(g.kind==='move'){
        const sx=e.clientX-g.start[0],sy=e.clientY-g.start[1];
        if(!g.moved&&e.pointerType==='touch'&&Math.hypot(sx,sy)<4)return;
        g.moved=true;
        const m=g.matrix,quantize=n=>dragIncrement?Math.round(n/dragIncrement)*dragIncrement:n;
        const x=g.part.x+quantize(m.a*sx+m.c*sy),y=g.part.y+quantize(-(m.b*sx+m.d*sy));
        if(!Number.isFinite(x)||!Number.isFinite(y)||Math.max(Math.abs(x),Math.abs(y))>core.limits.coordinate)return;
        g.preview=(x===g.part.x&&y===g.part.y)?null:{...g.part,x,y};schedulePreview();return;
      }
      const xy=point(e),p=g.part,dx=xy[0]-g.xy[0],dy=xy[1]-g.xy[1];
      if(g.kind==='corner'){
        const [x,y]=core.partVertices(p)[g.index];
        if(!snap(dx)&&!snap(dy)){g.preview=null;return;}
        try{g.preview=core.editSketchCorner(p,g.index,{point:[x+snap(dx),y+snap(dy)]});msg('');}
        catch(error){g.preview=null;handle(error);}
        schedulePreview();return;
      }
      const patch={...p};
      if(p.type==='circle'){patch.diameter=Math.max(0.1,p.diameter+snap((dx+dy)/2));}
      else {patch.width=Math.max(0.1,p.width+snap(dx));patch.height=Math.max(0.1,p.height+snap(dy));if(p.type==='rounded')patch.radius=Math.min(p.radius,patch.width/2,patch.height/2);}
      try{g.preview=core.validatePart(patch);}catch{g.preview=null;}schedulePreview();
    }
    function pointerEnd(e,cancelled=false){
      if(e.currentTarget!==board)return;
      pointers.delete(e.pointerId);
      if(dimensionPress?.id===e.pointerId){
        const press=dimensionPress;clearTimeout(press.timer);dimensionPress=null;
        if(!cancelled&&Math.hypot(e.clientX-press.start[0],e.clientY-press.start[1])<=10)editDimension(press.partId,press.axis);
        return;
      }
      if(ignorePointers){if(!pointers.size)ignorePointers=false;return;}
      if(gesture?.kind==='pinch'){
        if(cancelled)cam=gesture.camera;
        gesture=null;ignorePointers=pointers.size>0;paint();return;
      }
      if(!gesture||gesture.id!==e.pointerId)return;
      if(!guard())return;
      const g=gesture;
      if(g.kind==='trace')clearIntersection();
      if(!cancelled&&['move','resize','corner'].includes(g.kind))pointerMove(e);
      gesture=null;
      if(cancelled){if(g.camera)cam=g.camera;paint();return;}
      if(g.kind==='ruler'){
        if(Math.hypot(e.clientX-g.start[0],e.clientY-g.start[1])<10){
          if(rulerPoints.length===2)rulerPoints=[];
          rulerPoints.push(rulerPoint(point(e),cam.u*(e.pointerType==='touch'?14:9)));
          if(rulerPoints.length===1)msg('rulerEnd');
          else{
            const [[ax,ay],[bx,by]]=rulerPoints,dx=bx-ax,dy=by-ay;
            msg('ruler',pretty(Math.hypot(dx,dy),3)+' mm · ΔX '+pretty(dx,3)+' mm · ΔY '+pretty(dy,3)+' mm');
          }
          paint();
        }
        return;
      }
      if(g.preview){commit({...project,parts:project.parts.map(p=>p.id===g.part.id?g.preview:p)});return;}
      if(g.kind==='trace'&&Math.hypot(e.clientX-g.start[0],e.clientY-g.start[1])<10){
        const position=point(e),target=intersectionAt(position)||position.map(snap);
        try{appendSketchPoint(target);}catch(error){handle(error);}return;
      }
      paint();
    }
    function keydown(e){
      if(e.defaultPrevented||e.isComposing||!guard()||e.target.closest('dialog,[data-arc-workspace],[contenteditable="true"]'))return;
      if(e.key==='Escape'){
        if(stepBack())e.preventDefault();
        else if(mode==='outline'&&!planeDraftActive&&!titleDirty&&!trace.length&&!inspector.querySelector('[data-cad-field="vertices"]').value.trim()){
          e.preventDefault();cancelEdit();board.focus({preventScroll:true});
        }
        return;
      }
      if(surface.hasAttribute('data-cad-category-page')||e.target.matches('input,select,textarea')||e.altKey)return;
      const key=e.key.toLowerCase();
      if(e.ctrlKey||e.metaKey){
        if((key==='z'||key==='y')&&mode==='outline'&&e.target===board){
          e.preventDefault();
          const action=key==='y'||e.shiftKey?'sketchRedoPoint':'sketchLastPoint';
          traceActions.querySelector('[data-cad-action="'+action+'"]').click();return;
        }
        if(key==='z'||key==='y'){e.preventDefault();undo(key==='y'||e.shiftKey);}
        return;
      }
      const canvasFocus=e.target===board||e.target.matches('.cad-orbit-surface');
      if(e.target===board&&mode==='outline'&&!e.shiftKey){
        const commands={x:'sketchHorizontal',y:'sketchVertical',l:'sketchFree',r:'sketchRectangle',backspace:'sketchLastPoint',enter:'closeOutline'};
        if(commands[key]){e.preventDefault();traceActions.querySelector('[data-cad-action="'+commands[key]+'"]')?.click();return;}
      }
      if(canvasFocus&&!e.shiftKey){
        const actions={v:'select',h:'pan',f:'fit',s:'sketcher','2':'drawingView','3':'photo3d','5':'realisticView'};
        if(actions[key]){
          if(currentView!==2&&['v','h'].includes(key))return;
          const element=key==='f'&&currentView!==2?viewHost.querySelector('[data-cad-action="fit"]'):surface.querySelector('[data-cad-action="'+actions[key]+'"]');
          if(element&&!element.disabled){e.preventDefault();element.click();}return;
        }
      }
      if(e.target!==board)return;
      if(e.key==='Delete'&&!e.repeat&&mode==='select'&&getPart()){
        const remove=inspector.querySelector('[data-cad-action="remove"]');
        if(remove&&!remove.disabled){e.preventDefault();remove.click();}return;
      }
      const vectors={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
      if(vectors[e.key]){
        e.preventDefault();const [dx,dy]=vectors[e.key],p=getPart();if(!beforeAction())return;
        if(mode==='pan'||!p){cam.x+=dx*cam.u*48;cam.y+=dy*cam.u*48;paint();}
        else{const step=e.shiftKey?10:1;try{commit({...project,parts:project.parts.map(v=>v.id===p.id?{...v,x:v.x+dx*step,y:v.y+dy*step}:v)});}catch(e){handle(e);}}
      }else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(0.8);}else if(e.key==='-'){e.preventDefault();zoom(1.25);}
    }
    function refresh(){
      if(!scope||!surface)return;

      surface.dataset.view=String(currentView);projectInput.value=project.name;renderInspector();renderParts();paint();updateFlags();syncCommandStages?.();syncCanvasAction?.();
      if(currentView===2&&!viewHost.hidden)previewSelectedPart(2);
      if(currentView!==2&&viewHost&&!planeDraftActive&&!formDirty&&!titleDirty&&mode!=='outline')previewSelectedPart(!project.parts.length&&currentView===5?2:currentView);
      info.parentElement.querySelector('.cad-empty').hidden=currentView!==2||!!project.parts.length||mode==='outline';
      traceActions.hidden=mode!=='outline';

    }
    function build(){
      disposeSofa?.(true);
      disposeBedroom?.();
      arcPage?.dispose();
      cancelCategoryFlight?.();
      cancelDockTracking?.();cancelDockTracking=null;
      unmountToolMotion?.();unmountToolMotion=null;
      unmountShortcutGuide?.();unmountShortcutGuide=null;
      advisorDialog?.close();advisorDialog=null;
      parkedPreview=null;
      pieceWorkshop?.close();closeCamera?.();observer?.disconnect();surface?.replaceChildren();host.replaceChildren();surface=el('section','wf-cad');surface.dir=lang==='ar'?'rtl':'ltr';surface.lang=lang;host.append(surface);
      syncCommandStages=null;syncCanvasAction=null;backFromCategory=finishCategory=null;
      board=toolsRow=viewSwitch=status=projectInput=inspector=takeoff=partList=traceActions=recipeBox=info=docState=files=unitBox=cloudBox=null;
      if(!scope){surface.append(el('p','cad-locked',t('locked')));return;}
      surface.dataset.view=String(currentView);
      surface.addEventListener('keydown',keydown);
      surface.addEventListener('input',event=>{
        if(event.currentTarget===surface&&(event.target===projectInput||inspector?.contains(event.target)))editGeneration++;
      });
      const bar=el('div','cad-head'),title=el('div','cad-title'),titleLine=el('div','cad-title-line');docState=el('span','cad-doc-state');
      titleLine.append(el('h2','',t('title')),docState);const docField=field('name',project.name);projectInput=docField.input;
      projectInput.addEventListener('input',()=>{if(guard()){titleDirty=true;updateFlags();}});
      projectInput.addEventListener('change',()=>{
        if(!guard()||!titleDirty)return;
        try{const p=core.validateProject({...project,name:projectInput.value});checkpoint();project=p;titleDirty=false;revision++;recipe=null;renderParts();updateFlags();msg('');}
        catch(e){handle(e);}
      });
      title.append(titleLine,docField.label);bar.append(title);
      const actions=el('div','cad-top-actions');files=el('div','cad-file-actions');files.hidden=true;
      const filesButton=btn('files',()=>{files.hidden=!files.hidden;if(files.hidden)closeCloudPage();filesButton.setAttribute('aria-expanded',String(!files.hidden));});
      filesButton.setAttribute('aria-expanded','false');actions.append(btn('photoTrace',photoTrace,{primary:true}),btn('save',()=>download('project'),{primary:true}),filesButton);
      const fullOwner=surface;
      let fullChanging=false,clearPresentation=null,fullInvoker=null;
      async function toggleFullscreen(invoker){
        if(fullChanging)return;
        fullChanging=true;
        try {
          if(surface.classList.contains('cad-expanded'))surface.classList.remove('cad-expanded');
          else if(document.fullscreenElement===surface)await document.exitFullscreen();
          else {
            fullInvoker=invoker;
            try { await fullOwner.requestFullscreen(); }
            catch { if(fullOwner.isConnected)fullOwner.classList.add('cad-expanded'); }
          }
        }finally{
          fullChanging=false;
          syncFull();

        }
      }
      const fullButton=btn('fullscreen',()=>toggleFullscreen(fullButton),{small:true});
      function syncFull(){
        if(fullOwner!==surface||!fullOwner.isConnected)return;
        const expanded=document.fullscreenElement===fullOwner||fullOwner.classList.contains('cad-expanded');
        if(expanded&&!clearPresentation){
          const visual=currentView===2?board:viewHost?.querySelector('.cad-model-stage > svg');
          clearPresentation=presentDrawing(fullOwner,visual,()=>toggleFullscreen(fullButton));
        }else if(!expanded&&clearPresentation){
          clearPresentation();clearPresentation=null;
          if(fullInvoker?.isConnected)fullInvoker.focus({preventScroll:true});fullInvoker=null;
        }
        fullButton.setAttribute('aria-pressed',String(expanded));
        syncViewNavigation();
      }
      surface.addEventListener('fullscreenchange',syncFull);syncFull();
      const prj=freshFileInput('project'),dxf=freshFileInput('dxf');files.append(btn('open',()=>{if(beforeAction()){fileToken++;prj.click();}}),btn('newProject',()=>{
        if(!canLeave())return;reset(core.emptyProject(t('untitled')),true);renderCloud();unitBox.replaceChildren();files.hidden=true;filesButton.setAttribute('aria-expanded','false');fitCamera();refresh();msg('');
      }),btn('importDxf',()=>{if(beforeAction()){fileToken++;dxf.click();}}),btn('exportDxf',()=>download('dxf')),el('p','cad-muted',t('dxfNote')),el('small','cad-muted',t('limits')),prj,dxf);
      files.append(btn('modelBooklet',async()=>{
        if(!beforeAction())return;
        const current=project;
        const {openBooklet}=await import('./modules/cad/model-booklet.mjs?v=478');
        if(surface.isConnected&&current===project)openBooklet({model:current,lang,size:core.size,host:surface,active:()=>surface.isConnected&&current===project});
      }));
      const projectReview=btn('projectReview',()=>openProjectReview(projectReview));
      files.prepend(projectReview);
      cloudBox=el('div','cad-cloud');cloudBox.tabIndex=-1;
      const cloudStatus=el('p','cad-cloud-status');cloudStatus.setAttribute('role','status');
      cloudBox.append(el('div','cad-cloud-content'),cloudStatus);files.append(cloudBox);renderCloud();
      unitBox=el('div','cad-units');status=el('p','cad-status');status.setAttribute('role','status');
      const kit=el('div','cad-kit'),choices=el('div','cad-tools'),templates=el('div','cad-tools');
      choices.append(el('h3','',t('draw')),...['panel','rounded','capsule','dEnd','dBack','circle'].map(k=>btn(k,()=>newShape(k))),btn('outline',newOutline),btn('sheetLayout',sheetLayout));
      templatePicker(templates);
      kit.append(choices,templates);

      const layout=el('div','cad-layout'),drawing=el('section','cad-drawing'),aside=el('aside','cad-aside');
      aside.id=prefix+'-inspector';aside.setAttribute('aria-label',t('inspectorPanel'));
      toolsRow=el('div','cad-view-tools');
      viewSwitch=dimensionModes(currentView,previewSelectedPart,toggleFullscreen);toolsRow.append(viewSwitch);syncViewNavigation();
      if(adapter.onBack)toolsRow.append(btn('backToMain',()=>{if(!stepBack())return adapter.onBack();},{small:true}));
      toolsRow.append(fullButton);
      const controls=el('div','cad-view-controls');
      const increment=field('dragIncrement','','select');
      for(const step of [0,0.1,1,5,10])increment.input.append(option(String(step),step?pretty(step,1):t('dragFree')));
      increment.input.value=String(dragIncrement);
      increment.input.onchange=()=>{dragIncrement=Number(increment.input.value);};
      controls.append(increment.label);
      controls.append(btn('ruler',()=>{
        if(!beforeAction())return;
        if(currentView!==2)previewSelectedPart(2);
        mode=mode==='ruler'?'select':'ruler';rulerPoints=[];
        drawer.open=false;drawerOpen=false;updateFlags();paint();msg(mode==='ruler'?'rulerStart':'');board.focus({preventScroll:true});
      }));
      for(const tool of ['select','pan','scroll'])controls.append(btn(tool,()=>{if(beforeAction()){mode=tool;updateFlags();paint();}}));
      controls.append(btn('fit',()=>{fitCamera();paint();}),btn('zoomOut',()=>zoom(1.25)),btn('zoomIn',()=>zoom(0.8)));
      const historyBar=el('div','cad-quick-tools');
      historyBar.setAttribute('role','group');historyBar.setAttribute('aria-label',t('drawingTools'));
      const undoButton=btn('undo',()=>undo(),{small:onCanvasRoute}),redoButton=btn('redo',()=>undo(true),{small:onCanvasRoute});
      for(const [button,shortcut] of [[undoButton,'Control+z Meta+z'],[redoButton,'Control+Shift+z Meta+Shift+z Control+y']])button.setAttribute('aria-keyshortcuts',shortcut);
      const inspectButton=btn('modelTree',()=>{
        const compact=root.matchMedia('(max-width:740px), (max-height:500px) and (max-width:950px)').matches;
        if(onCanvasRoute){
          drawer.open=false;drawerOpen=false;
          surface.classList.add('cad-inspector-active');syncViewNavigation();
        }
        if(compact||!project.parts.length){
          surface.classList.add('cad-inspecting');syncViewNavigation();
        }
        const target=mode==='outline'?inspector.querySelector('textarea'):
          aside.querySelector('.cad-model-branch[open] .cad-part-row[aria-pressed="true"]')||aside.querySelector('.cad-model-root');
        target?.focus();
      },{small:onCanvasRoute});
      inspectButton.title=t('inspectorPanel');inspectButton.setAttribute('aria-label',t('inspectorPanel'));inspectButton.setAttribute('aria-controls',aside.id);
      const sketchButton=btn('sketcher',()=>{
        newOutline();
        if(mode==='outline'){drawer.open=false;drawerOpen=false;board.focus({preventScroll:true});}
      });
      sketchButton.setAttribute('aria-keyshortcuts','s');
      const returnButton=btn('returnCanvas',()=>{
        surface.classList.remove('cad-inspecting','cad-inspector-active');syncViewNavigation();
        const canvas=currentView===2?board:viewHost.querySelector('.cad-orbit-surface')||inspectButton;
        canvas.focus({preventScroll:true});drawing.scrollIntoView({block:'start'});
      });
      if(onCanvasRoute){
        historyBar.append(sketchButton,undoButton,redoButton,inspectButton);
        for(const button of [undoButton,redoButton,inspectButton]){
          button.append(el('span','cad-quick-label',t(button.dataset.cadAction)));
        }
      }
      else {controls.append(undoButton,redoButton);choices.append(sketchButton);}
      const backdropLabel=el('label','cad-backdrop',t('backdrop'));
      const backdropSelect=el('select');
      for(const [value,key] of [['paper','backdropPaper'],['blue','backdropBlue'],['warm','backdropWarm']]){
        const option=el('option','',t(key));option.value=value;backdropSelect.append(option);
      }
      backdropSelect.value=backdrop;surface.dataset.backdrop=backdrop;
      backdropSelect.addEventListener('change',()=>{backdrop=backdropSelect.value;surface.dataset.backdrop=backdrop;});
      const appearance=el('details','cad-appearance'),appearancePanel=el('div','cad-appearance-panel'); appearance.append(el('summary','cad-button',t('drawingAppearance')),appearancePanel); backdropLabel.append(backdropSelect);appearancePanel.append(backdropLabel);controls.append(appearance);
      const gridLabel=el('label','cad-backdrop',t('gridMode')),gridSelect=el('select');
      for(const [value,key] of [['moving','gridMoving'],['fixed','gridFixed'],['clear','gridClear']]){
        const option=el('option','',t(key));option.value=value;gridSelect.append(option);
      }
      gridSelect.value=gridMode;surface.dataset.grid=gridMode;
      gridSelect.addEventListener('change',()=>{gridMode=gridSelect.value;surface.dataset.grid=gridMode;});
      gridLabel.append(gridSelect);appearancePanel.append(gridLabel);
      const intersectionButton=btn('intersectionSnap',()=>{
        intersectionSnap=!intersectionSnap;intersectionButton.setAttribute('aria-pressed',String(intersectionSnap));
        clearIntersection();
        syncSketchPalette?.();
      });
      intersectionButton.setAttribute('aria-pressed',String(intersectionSnap));controls.append(intersectionButton);
      const drawer=el('details','cad-command-drawer'),drawerPanel=el('div','cad-command-panel');
      if(drawerOpen===null)drawerOpen=!onCanvasRoute&&!root.matchMedia?.('(max-width:740px)').matches;
      drawer.open=drawerOpen;
      if(onCanvasRoute)surface.toggleAttribute('data-cad-tools-open',drawer.open);
      drawer.addEventListener('toggle',()=>{
        if(!drawer.isConnected)return;
        drawerOpen=drawer.open;
        if(onCanvasRoute)surface.toggleAttribute('data-cad-tools-open',drawer.open);
        syncViewNavigation();
      });
      drawerPanel.addEventListener('click',event=>{
        const action=event.target.closest('button[data-cad-action]')?.dataset.cadAction;
        if(['panel','rounded','capsule','dEnd','dBack','circle','outline','sketcher','shelf','desk','cabinet','storageStudio','sofa','sofaFrame','sofaAssembly','bergere','seatingSuite','coffeeTable','sideTable','nestingSet','sofaSet','select','pan','scroll','photoTrace','sheetLayout','fit','zoomIn','zoomOut','undo','redo'].includes(action)){
          drawer.open=false;drawerOpen=false;
          if(!surface.querySelector('dialog[open]'))(currentView===2?board:viewHost.querySelector('.cad-orbit-surface'))?.focus({preventScroll:true});
        }
      });
      const toolHandle=el('summary','cad-button',t('drawingTools'));
      toolHandle.addEventListener('click',event=>{
        if(drawer.open)return;
        if(onCanvasRoute&&!event.detail)requestAnimationFrame(()=>{if(drawer.open&&drawer.isConnected)closeTools.focus({preventScroll:true});});
      });
      toolHandle.title=t('drawingTools');toolHandle.setAttribute('aria-label',t('drawingTools'));
      const toolGlyph=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true',class:'cad-icon cad-tool-glyph'});
      toolGlyph.append(svg('path',{d:'M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M9 3v6m6 0v6m-9 0v6'}));
      if(host.closest('#page-cad')){
        const pref='mark-cad.tool-dock.v1';
        function positionDock(edge,ratio){
          if(!['left','right','top','bottom'].includes(edge)||!Number.isFinite(ratio))return;
          surface.dataset.toolEdge=edge;
          surface.style.setProperty('--cad-tool-position',Math.max(0,Math.min(1,ratio))*100+'%');
        }
        try{const saved=JSON.parse(localStorage.getItem(pref));if(saved)positionDock(saved.edge,saved.ratio);}catch{}
        let drag=null,snapMotion=null,ignoreDragClick=false;
        const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
        function settle(from){
          toolHandle.classList.remove('cad-dock-dragging');
          toolHandle.style.removeProperty('translate');
          if(root.matchMedia('(prefers-reduced-motion: reduce)').matches||!toolHandle.animate)return;
          const to=toolHandle.getBoundingClientRect(),dx=from.left-to.left,dy=from.top-to.top;
          if(Math.hypot(dx,dy)<1)return;
          snapMotion=toolHandle.animate([{translate:dx+'px '+dy+'px'},{translate:'0px 0px'}],
            {duration:180,easing:'cubic-bezier(.18,.72,.25,1)'});
        }
        function follow(event){
          if(!drag||drag.id!==event.pointerId)return;
          if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<8)return;
          // Translate from the handle's own anchor; the stage supplies bounds
          // even when the control's absolute positioning ancestor is different.
          const area=stage.getBoundingClientRect();
          if(!area.width||!area.height)return;
          if(!drag.moved){
            snapMotion?.cancel();snapMotion=null;
            const rest=toolHandle.getBoundingClientRect();
            drag.baseX=rest.left-area.left;drag.baseY=rest.top-area.top;
            drag.moved=true;toolHandle.classList.add('cad-dock-dragging');
          }
          const left=clamp(event.clientX-area.left-drag.grabX,0,area.width-drag.w);
          const top=clamp(event.clientY-area.top-drag.grabY,0,area.height-drag.h);
          toolHandle.style.translate=(left-drag.baseX)+'px '+(top-drag.baseY)+'px';
          const x=(left+drag.w/2),y=(top+drag.h/2);
          const distances=[x,area.width-x,y,area.height-y],side=distances.indexOf(Math.min(...distances));
          drag.edge=['left','right','top','bottom'][side];drag.ratio=side<2?y/area.height:x/area.width;
        }
        toolHandle.addEventListener('pointerdown',event=>{
          if(!event.isPrimary||event.button!==0||drag)return;
          const rect=toolHandle.getBoundingClientRect();
          ignoreDragClick=false;
          const tracking=new AbortController(),events={capture:true,signal:tracking.signal};
          drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false,w:rect.width,h:rect.height,
            grabX:event.clientX-rect.left,grabY:event.clientY-rect.top,tracking};
          // WebKit can start a native drag from the drawing beneath a moving handle.
          document.addEventListener('dragstart',event=>event.preventDefault(),events);
          root.addEventListener('blur',cancel,{signal:tracking.signal});
          toolHandle.setPointerCapture(event.pointerId);
        });
        toolHandle.addEventListener('pointermove',follow);
        function finish(event,cancelled){
          if(!drag||event.pointerId!==drag.id)return;
          if(!cancelled)follow(event);
          const completed=drag;drag=null;
          completed.tracking.abort();
          if(toolHandle.hasPointerCapture(event.pointerId))toolHandle.releasePointerCapture(event.pointerId);
          if(completed.moved){
            const from=toolHandle.getBoundingClientRect();
            ignoreDragClick=true;
            if(!cancelled){
              positionDock(completed.edge,completed.ratio);
              try{localStorage.setItem(pref,JSON.stringify({edge:completed.edge,ratio:completed.ratio}));}catch{}
            }
            settle(from);
          }
        }
        function cancel(){if(drag)finish({pointerId:drag.id},true);}
        cancelDockTracking=()=>{cancel();snapMotion?.cancel();};
        toolHandle.addEventListener('pointerup',e=>finish(e,false));
        toolHandle.addEventListener('pointercancel',e=>finish(e,true));
        toolHandle.addEventListener('lostpointercapture',e=>finish(e,true));
        toolHandle.addEventListener('click',event=>{
          if(ignoreDragClick&&event.detail!==0){ignoreDragClick=false;event.preventDefault();event.stopPropagation();}
        });
      }
      toolHandle.prepend(toolGlyph);drawer.append(toolHandle,drawerPanel);
      const drawerHeader=el('div','cad-drawer-header');
      const closeTools=btn('closeToolPanel',()=>{
        drawer.open=false;drawerOpen=false;toolHandle.focus();
      },{small:onCanvasRoute});
      drawerHeader.append(el('strong','',t('drawingTools')));
      const projectTools=el('section','cad-drawer-section');
      if(onCanvasRoute){
        const grip=el('button','cad-button cad-panel-grip'),reset=el('button','cad-button cad-panel-reset');
        grip.append(icon('moveToolPanel'));reset.append(icon('resetToolPanel'));
        for(const [control,label] of [[grip,{ar:'تحريك لوحة الأدوات',en:'Move tools panel',tr:'Araç panelini taşı',fr:'Déplacer le panneau',ru:'Переместить панель'}[lang]],[reset,{ar:'إعادة موضع اللوحة',en:'Reset panel position',tr:'Panel konumunu sıfırla',fr:'Rétablir la position',ru:'Сбросить положение панели'}[lang]]]){
          control.type='button';control.title=label;control.setAttribute('aria-label',label);
        }
        const pref='mark-cad.tools-panel.v1';let gesture=null;
        function place(x,y){
          if(!Number.isFinite(x)||!Number.isFinite(y))return;
          x=Math.max(0,Math.min(1,x));y=Math.max(0,Math.min(1,y));
          drawerPanel.classList.add('cad-panel-placed');
          drawerPanel.style.setProperty('--cad-panel-x',x);drawerPanel.style.setProperty('--cad-panel-y',y);
          return [x,y];
        }
        function persist(pos){try{localStorage.setItem(pref,JSON.stringify(pos));}catch{}}
        function placeFromViewport(left,top){
          return place((left-5)/Math.max(1,window.innerWidth-drawerPanel.offsetWidth-10),
            (top-5)/Math.max(1,window.innerHeight-drawerPanel.offsetHeight-10));
        }
        try{const saved=JSON.parse(localStorage.getItem(pref));if(Array.isArray(saved))place(...saved);}catch{}
        grip.onpointerdown=e=>{
          if(!e.isPrimary||e.button!==0)return;
          const r=drawerPanel.getBoundingClientRect();
          gesture={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};grip.setPointerCapture(e.pointerId);
        };
        grip.onpointermove=e=>{
          if(!gesture||gesture.id!==e.pointerId)return;
          gesture.pos=placeFromViewport(e.clientX-gesture.dx,e.clientY-gesture.dy);
        };
        grip.onlostpointercapture=()=>{if(gesture?.pos)persist(gesture.pos);gesture=null;};
        grip.onkeydown=e=>{
          const delta={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];
          if(!delta)return;e.preventDefault();e.stopPropagation();
          const bounds=drawerPanel.getBoundingClientRect();
          persist(placeFromViewport(bounds.left+delta[0],bounds.top+delta[1]));
        };
        reset.onclick=()=>{drawerPanel.classList.remove('cad-panel-placed');drawerPanel.style.removeProperty('--cad-panel-x');drawerPanel.style.removeProperty('--cad-panel-y');persist(null);};
        drawerHeader.append(grip,reset);
      }
      if(onCanvasRoute)drawerHeader.append(btn('quickDrawingTools',async()=>{
        const owner=epoch;
        const {quickTools}=await import(new URL('modules/cad/quick-tools.mjs?v=403',scriptBase));
        if(!alive||owner!==epoch||!guard()||!drawer.isConnected)return;
        drawer.open=false;drawerOpen=false;
        const keys=['select','pan','ruler','sketcher','panel','rounded','capsule','dEnd','dBack','circle','fit','undo','redo'];
        quickTools({surface,title:t('quickDrawingTools'),close:t('closeToolPanel'),language:lang,
          commands:keys.map(key=>surface.querySelector('[data-cad-action="'+key+'"]')),active:()=>alive&&owner===epoch&&guard()});
      },{small:true}));
      drawerHeader.append(closeTools);
      const quickCapture=actions.querySelector('[data-cad-action="photoTrace"]');
      projectTools.append(bar,actions,files,unitBox);
      kit.classList.add('cad-drawer-section');
      const viewTools=el('section','cad-drawer-section');
      const measureTools=el('section','cad-drawer-section cad-measure-tools');
      const measureControls=el('div','cad-tool-fields');
      const rulerButton=controls.querySelector('[data-cad-action=ruler]');
      measureControls.append(rulerButton,increment.label);
      measureTools.append(el('h3','',t('ruler')),measureControls);
      viewTools.append(el('h3','',t('viewToolGroup')),controls);
      const viewModesList=el('div','cad-tool-fields cad-tool-views');
      for(const [value,key] of viewModes){
        const modeButton=btn(key,()=>{
          if(currentView===value)return toggleFullscreen(modeButton);
          previewSelectedPart(value);
          for(const button of viewModesList.children)button.setAttribute('aria-pressed',String(Number(button.dataset.cadView)===currentView));
        });
        modeButton.dataset.cadAction='palette-'+key;
        modeButton.dataset.cadView=String(value);
        viewModesList.append(modeButton);
      }
      viewTools.append(viewModesList);
      const shortcuts=el('details','cad-key-guide'),shortcutList=el('dl');
      shortcuts.append(el('summary','',t('shortcutHelp')),shortcutList);
      const guidanceText=el('p','cad-muted',t('markGuideText'));
      shortcuts.append(guidanceText);
      for(const [key,topic] of [['markDrawingGuide','cad'],['markMaterialsGuide','materials']]){
        const guide=btn(key,()=>{if(guard())root.WFMarkHelp?.open({topic,domain:'furniture',sourceElement:guide});});
        if(root.WFMarkHelp)shortcuts.append(guide);
      }
      const about=el('details','cad-about'),rights=el('p','',t('cadRights'));
      about.append(el('summary','',t('aboutCad')),rights);
      const shortcutCommands=[['V','select'],['H','pan'],['F','fit'],['S','sketcher'],['2','drawingView'],['3','photo3d'],['5','realisticView'],['Ctrl / ⌘ Z','undo'],['Ctrl / ⌘ ⇧ Z','redo']]
        .map(([keys,command])=>({keys,command,label:t(command)}));
      for(const {keys,label} of shortcutCommands){
        shortcutList.append(el('dt','',keys),el('dd','',label));
      }
      const shortcutHost=el('div','cad-shortcut-browser');
      shortcutList.after(shortcutHost);
      shortcuts.addEventListener('toggle',async()=>{
        if(!shortcuts.open||!shortcuts.isConnected||unmountShortcutGuide)return;
        const owner=epoch;
        const current=()=>alive&&owner===epoch&&shortcuts.isConnected&&guard();
        try{
          const {mountGuide}=await import(new URL('modules/cad/shortcut-guide.web.mjs?v=529',scriptBase));
          if(!current()||!shortcuts.open||unmountShortcutGuide)return;
          const design=getComputedStyle(surface);
          const color=(token,fallback)=>design.getPropertyValue(token).trim()||fallback;
          unmountShortcutGuide=mountGuide(shortcutHost,{
            language:lang,commands:shortcutCommands,
            colors:{text:color('--cad-ink','#182d38'),muted:color('--cad-muted','#4d6572'),
              line:color('--cad-rule','#d4dfe3'),accent:color('--cad-teal','#006854'),surface:color('--card','#fff')},
            onReady:()=>{shortcutList.hidden=true;},
            onRun:command=>{
              if(!current()||!shortcuts.open)return;
              const drawing=currentView===2?board:viewHost.querySelector('.cad-orbit-surface');
              if(!drawing)return;
              if(currentView!==2&&['pan','select'].includes(command))previewSelectedPart(2);
              const target=command==='fit'&&currentView!==2?viewHost:surface;
              const action=target.querySelector('[data-cad-action="'+command+'"]');
              if(!action||action.disabled)return;
              drawer.open=false;drawerOpen=false;
              action.click();
              if(!surface.querySelector('dialog[open]'))(currentView===2?board:viewHost.querySelector('.cad-orbit-surface'))?.focus({preventScroll:true});
            }
          });
        }catch{/* Keep the inline localized shortcut list when the optional renderer is unavailable. */}
      });
      const toolScroll=el('div','cad-drawer-scroll');
      const stages=el('div','cad-workflow-stages'),editStage=el('section','cad-tools cad-stage-edits');
      const toolPage=el('div','cad-tool-page');
      let activeStage='draw',pageAnimation=null;
      const reducedMotion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
      function turnToolPage(){
        pageAnimation?.cancel();pageAnimation=null;
        if(!drawer.open||reducedMotion?.matches||document.documentElement.dataset.wfMotion==='reduced')return;
        pageAnimation=root.WFTurn?.enter(toolPage)||null;
      }
      const stageNames={draw:'cadStageDraw',edit:'cadStageEdit',measure:'ruler',view:'viewToolGroup',output:'cadStageOutput'};
      const stageIcons={draw:'sketcher',edit:'sketchPalette',measure:'ruler',view:'photo3d',output:'files'};
      function inspectorShortcut(key,selector){
        const b=btn(key,()=>{
          inspectButton.click();
          const target=inspector.querySelector(selector);
          if(!target)return;
          if(target.tagName==='DETAILS')target.open=true;
          (target.matches('input,select,textarea')?target:target.querySelector('summary,select,input,button'))?.focus({preventScroll:true});
          target.scrollIntoView({block:'nearest'});
        });
        b.dataset.cadAction='stage-'+key;
        return b;
      }
      function updateStage(key=activeStage,resetScroll=true){
        if(!drawer.open)return;
        const changed=key!==activeStage;
        activeStage=key;toolPage.dataset.cadPage=key;
        for(const button of viewModesList.children)button.setAttribute('aria-pressed',String(Number(button.dataset.cadView)===currentView));
        for(const b of stages.children)b.setAttribute('aria-pressed',String(b.dataset.cadStage===key));
        const selectedPart=getPart();
        editStage.replaceChildren();
        if(key==='edit'&&selectedPart){
          const dimension=selectedPart.type==='circle'?'diameter':selectedPart.type==='outline'?'vertices':'width';
          editStage.append(el('h3','',selectedPart.name),inspectorShortcut('properties','[data-cad-field='+dimension+']'),
            inspectorShortcut('upholstery','.cad-upholstery'),inspectorShortcut('linearPattern','.cad-linear-pattern:not(.cad-unit-placement)'));
          if(selectedPart.furnitureUnit)editStage.append(inspectorShortcut('unitPlacement','.cad-unit-placement'));
          if(selectedPart.type==='rounded')editStage.append(inspectorShortcut('radius','[data-cad-field=radius]'));
          if(selectedPart.type==='outline')editStage.append(inspectorShortcut('editAngle','.cad-angle-editor'));
          const measure=btn('ruler',()=>rulerButton.click());
          measure.dataset.cadAction='stage-ruler';editStage.append(measure);
        }
        if(key==='output'&&project.parts.length){
          const cut=btn('sheetLayout',()=>sheetLayout());
          const render=btn('renderModel',()=>{
            if(!beforeAction())return;
            drawer.open=false;drawerOpen=false;
            const ready=viewHost?.querySelector('[data-cad-action=renderModel]');
            if(currentView===5&&ready&&viewHost.querySelector('[data-solid-face]'))ready.click();
            else previewSelectedPart(5,true);
          });
          render.dataset.cadAction='stage-renderModel';
          cut.dataset.cadAction='stage-sheetLayout';editStage.append(render,cut);
        }
        stages.querySelector('[data-cad-stage=edit]').disabled=!selectedPart;
        for(const [item,visible] of [[quickCapture,!key||key==='draw'],[kit,!key||key==='draw'],
          [editStage,key==='edit'||(key==='output'&&project.parts.length>0)],[measureTools,!key||key==='measure'],[viewTools,!key||key==='view'],[projectTools,!key||key==='output'],[shortcuts,key==='shortcutHelp'],[about,key==='shortcutHelp']])
          item.toggleAttribute('data-stage-hidden',!visible);
        if(key==='output'&&files.hidden)filesButton.click();
        if(resetScroll)toolScroll.scrollTop=0;
        if(changed)turnToolPage();
      }
      stages.setAttribute('role','group');stages.setAttribute('aria-label',t('toolSections'));
      for(const [key,label] of Object.entries(stageNames)){
        const stage=el('button','cad-button',t(label));stage.type='button';stage.dataset.cadStage=key;
        stage.prepend(icon(stageIcons[key]));stage.title=t(label);
        stage.setAttribute('aria-pressed',String(key===activeStage));
        if(key==='edit')stage.disabled=!getPart();
        stage.addEventListener('click',()=>{
          toolSection.value='';
          if(activeStage!==key)updateStage(key);
        });
        stages.append(stage);
      }
      drawer.addEventListener('toggle',()=>{if(onCanvasRoute&&drawer.open)updateStage(activeStage==='edit'&&!getPart()?'draw':activeStage,false);else pageAnimation?.cancel();});
      const toolSection=el('select','cad-section-jump');
      const toolGroups={photoTrace:quickCapture,draw:choices,templates,ruler:measureTools,viewToolGroup:viewTools,files:projectTools,shortcutHelp:shortcuts};
      function jumpTools(key){
        if(!drawer.open)return;
        const destination={photoTrace:'draw',draw:'draw',templates:'draw',ruler:'measure',viewToolGroup:'view',files:'output',shortcutHelp:'shortcutHelp'};
        updateStage(destination[key]||'draw');
        const group=toolGroups[key];if(!group)return;
        toolSection.value=key;
        if(key==='files'&&files.hidden)filesButton.click();
        if(key==='shortcutHelp')shortcuts.open=true;
        for(const item of Object.values(toolGroups))item.classList.toggle('cad-current-tools',item===group);
        toolScroll.scrollTop+=group.getBoundingClientRect().top-toolScroll.getBoundingClientRect().top-6;
      }
      if(onCanvasRoute){
        drawerPanel.classList.add('cad-sectioned-tools');
        toolSection.setAttribute('aria-label',t('toolSections'));
        toolSection.append(option('',t('toolSections')));
        for(const key of Object.keys(toolGroups))toolSection.append(option(key,t(key)));
        toolSection.addEventListener('change',()=>jumpTools(toolSection.value));
        syncCommandStages=()=>updateStage(activeStage==='edit'&&!getPart()?'draw':activeStage,false);
        syncCommandStages();
        toolPage.append(quickCapture,kit,editStage,measureTools,viewTools,projectTools,shortcuts,about);
        toolScroll.append(stages,btn('designCommand',openDesignCommand,{primary:true}),toolPage);
        drawerPanel.append(drawerHeader,toolSection,toolScroll);
      }else drawerPanel.append(drawerHeader,quickCapture,kit,measureTools,viewTools,projectTools,shortcuts,about);
      toolsRow.append(drawer);
      if(onCanvasRoute)unmountToolMotion=bindToolMotion(surface,drawer,toolHandle,drawerPanel,closeTools);
      drawer.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&drawer.open&&!event.defaultPrevented){
          event.preventDefault();event.stopPropagation();
          stepBack();
        }
      });
      const stage=el('div','cad-stage');board=svg('svg',{class:'cad-board',tabindex:0,role:'group','aria-label':t('canvas')});
      stage.addEventListener('focusin',event=>{
        if(surface.classList.contains('cad-inspector-active')&&!event.target.closest('[data-cad-action="backToMain"]')){
          surface.classList.remove('cad-inspector-active');syncViewNavigation();
        }
      });
      board.addEventListener('pointerdown',pointerDown);board.addEventListener('pointermove',pointerMove);
      board.addEventListener('pointerleave',clearIntersection);
      board.addEventListener('pointerup',e=>pointerEnd(e));board.addEventListener('pointercancel',e=>pointerEnd(e,true));
      board.addEventListener('lostpointercapture',e=>pointerEnd(e,true));
      board.addEventListener('wheel',e=>{if(e.ctrlKey&&guard()){e.preventDefault();zoom(e.deltaY>0?1.12:1/1.12,point(e));}},{passive:false});
      info=el('span','cad-view-info');info.dir='ltr';viewHost=el('div','cad-view-preview');viewHost.hidden=true;
      const empty=el('div','cad-empty',onCanvasRoute?undefined:t('empty'));
      const cadArtwork=root.WFMarkSectionIcons?.artwork?.('cad')||new URL('assets/mark-section/cad.webp',scriptBase).href;
      const welcomeFace=el('img','cad-welcome-face');
      welcomeFace.src=cadArtwork;welcomeFace.alt='';welcomeFace.dataset.markMascot='cad';
      const welcomeBrand=el('div','cad-welcome-brand');
      const welcomeTitle=el('h2','cad-welcome-title',t('title'));
      welcomeBrand.append(welcomeFace,welcomeTitle);
      empty.prepend(welcomeBrand);
      if(onCanvasRoute){
        empty.dir=surface.dir;
        const actions=el('div','cad-category-grid');
        for(const category of homeCategories){
          const card=el('button','cad-category-card'),art=el('span','cad-category-art'),image=el('img');
          const caption=el('span','cad-category-caption'),name=el('span','cad-category-name',category.name[lang]||category.name.en);
          const arrow=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':2});
          arrow.append(svg('path',{d:'m9 5 7 7-7 7'}));
          card.type='button';card.dataset.cadCategory=category.id;card.setAttribute('aria-controls',prefix+'-category-page');
          image.src=new URL('assets/cad-home/'+(category.id==='bedroom'?'wardrobe-entry':category.id)+'.webp',scriptBase).href;image.alt='';image.decoding='async';
          art.append(image);
          if(category.id==='bedroom'){
            const measures=svg('svg',{viewBox:'0 0 624 416',class:'cad-wardrobe-entry-guides','aria-hidden':'true',focusable:'false',fill:'none',stroke:'currentColor','stroke-width':4,'stroke-linecap':'round','stroke-linejoin':'round'});
            measures.append(svg('path',{d:'M43 28v351m-9-340 9-11 9 11m-18 329 9 11 9-11M31 28h25M31 379h25M66 397h493m-482-8-11 8 11 8m471-16 11 8-11 8M66 388v18m493-18v18'}));
            const adjust=svg('svg',{viewBox:'0 0 24 24',class:'cad-wardrobe-entry-adjust','aria-hidden':'true',focusable:'false',fill:'none',stroke:'currentColor','stroke-width':1.55,'stroke-linecap':'round','stroke-linejoin':'round'});
            adjust.append(svg('path',{d:'M4 7h9m-9 10h16m-9-3v6M7 4v6m11-8 1.25 2.75L22 6l-2.75 1.25L18 10l-1.25-2.75L14 6l2.75-1.25z'}));art.append(measures,adjust);
          }
          caption.append(name,arrow);card.append(art,caption);
          card.addEventListener('click',()=>openHomeCategory(category,card));actions.append(card);
        }
        const contextAction=btn('properties',()=>{
          const p=getPart();
          if(!p){fitCamera();paint();return;}
          inspectButton.click();
          const unit=p.furnitureUnit&&inspector.querySelector('.cad-unit-placement');
          if(unit){unit.open=true;unit.querySelector('summary')?.focus();}
        });
        const editPiece=btn('editPieceWorkshop',()=>editSelectedPiece(editPiece));
        editPiece.classList.add('cad-piece-shortcut');
        contextAction.classList.add('cad-canvas-next');contextAction.dataset.cadAction='canvasNext';
        syncCanvasAction=()=>{
          const p=getPart();
          contextAction.hidden=currentView!==2||!project.parts.length||drawer.open||mode==='outline'||surface.matches('.cad-inspecting,.cad-inspector-active');
          editPiece.hidden=contextAction.hidden||!p;
          const label=t(p?.furnitureUnit?'unitPlacement':p?'properties':'fit');
          contextAction.textContent=label;contextAction.setAttribute('aria-label',label);contextAction.title=p?.name||label;
        };
        stage.append(contextAction,editPiece);
        const importTools=el('div','cad-tools');
        for(const [label,id,input] of [['open','homeOpenProject',prj],['importDxf','homeImportDxf',dxf]]){
          const action=btn(label,()=>{if(beforeAction()){fileToken++;input.click();}});
          action.dataset.cadAction=id;action.prepend(icon(id));importTools.append(action);
        }
        empty.append(importTools,actions);
      }
      stage.append(board,viewHost,info,empty);
      traceActions=createSketchPalette(intersectionButton);
      const help=el('div','cad-help'),face=el('img');
      face.src=cadArtwork;face.alt='';face.width=32;face.height=32;face.dataset.markMascot='cad';
      help.append(face,el('span','',t('moveHelp')));
      if(root.WFMarkHelp?.open)help.append(btn('askMark',()=>root.WFMarkHelp.open({topic:'cad',sourceElement:surface})));
      const advisor=el('button','cad-button',({ar:'مساعدة التصميم',en:'Design help',tr:'Tasarım yardımı',fr:'Aide à la conception',ru:'Помощь в проектировании'})[lang]||'Design help');
      advisor.type='button';advisor.dataset.cadAction='designHelp';help.append(advisor);
      const drawerAdvisor=advisor.cloneNode(true);drawerAdvisor.dataset.cadAction='stageAdvisor';
      if(onCanvasRoute)stages.after(drawerAdvisor);
      advisor.onclick=drawerAdvisor.onclick=async()=>{
        if(!guard())return;
        const owner=epoch;
        try{
          const {openAdvisor,stageSummary}=await import(new URL('modules/cad/advisor.mjs?v=422',scriptBase));
          if(owner!==epoch||!advisor.isConnected||!guard())return;
          const part=getPart(),size=part&&core.size(part);
          const dimensions=size?[size.width,size.height,part.thickness].filter(Number.isFinite):null;
          if(advisorDialog?.open)return;
          advisorDialog=openAdvisor({host:surface,lang,shape:part?.type,dimensions,context:stageSummary(project.parts,currentView,dimensions),
            canAskCompany:adapter.canAskCompany,
            askCompany:typeof adapter.askCompany==='function'?payload=>adapter.askCompany(payload):null,
            active:()=>owner===epoch&&advisor.isConnected&&guard(),
            openStage:key=>{
              if(!beforeAction())return;
              drawer.open=false;drawerOpen=false;
              if(key==='draw'){openDesignCommand();return;}
              if(key==='view'){previewSelectedPart(3);return;}
              if(key==='output'){sheetLayout();return;}
              const incomplete=p=>!(p.thickness>0)||!p.material?.trim();
              const target=part&&incomplete(part)?part:project.parts.find(incomplete);
              if(!target||!selectPart(target.id))return;
              inspectButton.click();
              inspector.querySelector('[data-cad-field="'+(target.thickness>0?'material':'thickness')+'"]')?.focus();
            }});
        }catch{msg('failed');}
      };
      inspector=el('section','cad-inspector');partList=el('div','cad-part-list');takeoff=el('section','cad-takeoff');recipeBox=el('div','cad-recipe');
      const list=el('section','cad-parts');list.append(el('h3','',t('modelTree')),partList);
      stage.append(traceActions);
      if(onCanvasRoute){stage.prepend(toolsRow);drawing.append(stage,historyBar);aside.append(returnButton);}
      else drawing.append(toolsRow,stage);
      drawing.append(help);aside.append(list,inspector,takeoff,recipeBox);layout.append(drawing,aside);
      surface.append(status,layout);syncViewNavigation();refresh();
      if(root.ResizeObserver){observer=new ResizeObserver(()=>{if(alive&&board&&guard())paint();});observer.observe(board);}
    }
    function updateLanguage(next){
      if(!alive||!copy[next]||next===lang)return;
      if((arcPage?.dirty()||pieceWorkshop?.dirty())&&!root.confirm(t('discard')))return;
      if(planeDraftActive)return;
      if(!guard()){lang=next;build();return;}
      const draft=formDirty?Array.from(inspector.querySelectorAll('[data-cad-field]'),n=>[n.dataset.cadField,n.value]):[];
      const title=titleDirty?projectInput.value:null,oldMessage=status?.textContent,waitingFile=pendingFile;
      const seatingKey=seatingSession?lastSeatingFamily:null,visits=seatingSession?.visits.slice();
      if(seatingKey)endSeatingSession(true);
      drawerOpen=surface.querySelector('.cad-command-drawer')?.open??drawerOpen;
      const showFiles=!files.hidden;lang=next;build();
      if(showFiles){files.hidden=false;surface.querySelector('[data-cad-action="files"]').setAttribute('aria-expanded','true');}
      for(const [key,value] of draft){const n=inspector.querySelector('[data-cad-field="'+key+'"]');if(n)n.value=value;}
      if(title!==null)projectInput.value=title;if(oldMessage&&mode==='outline')msg('trace');
      if(waitingFile)importText(waitingFile);
      if(seatingKey){openSeatingWorkbench(seatingKey);if(seatingSession)seatingSession.visits=visits;}
    }
    function dispose(){
      disposeSofa?.(true);
      disposeBedroom?.();
      arcPage?.dispose();
      cancelDockTracking?.();cancelDockTracking=null;
      cancelCategoryFlight?.();
      unmountToolMotion?.();unmountToolMotion=null;
      unmountShortcutGuide?.();unmountShortcutGuide=null;
      advisorDialog?.close();advisorDialog=null;
      pieceWorkshop?.close();closeCamera?.();cancelAnimationFrame(previewFrame);
      if(!alive)return;alive=false;epoch++;unsubscribe?.();observer?.disconnect();
      surface?.replaceChildren();host.replaceChildren();scope='';reset(core.emptyProject('—'),true);
      board=surface=toolsRow=status=projectInput=inspector=takeoff=partList=traceActions=recipeBox=info=docState=files=unitBox=cloudBox=null;
      root.removeEventListener('beforeunload',unload);
    }
    function unload(e){if(alive&&guard()&&changed()){e.preventDefault();e.returnValue='';}}
    refreshScope();if(typeof adapter.subscribe==='function')unsubscribe=adapter.subscribe(refreshScope);
    root.addEventListener('beforeunload',unload);
    return {dispose,updateLanguage,refreshScope,canLeave,stepBack,wardrobeOpen:()=>alive&&(surface?.dataset.cadCategoryPage==='bedroom'||surface?.hasAttribute('data-sofa-direct')),requestArcLeave:next=>{
      if(!alive||!guard()||!arcPage?.dirty())return false;
      arcPage.requestLeave(next);return true;
    },canDownloadExitCopy,downloadExitCopy,saveExitFile,hasUnsavedChanges:()=>!!(alive&&guard()&&changed())};
  }
  const scriptBase=document.currentScript?.src||document.baseURI;
  root.WFCadWorkspace=Object.freeze({mount});
})(typeof globalThis!=='undefined'?globalThis:this);
