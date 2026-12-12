import {scrollProgressButton} from './sofa-scroll.mjs?v=608';
import {planSofaLine} from './sofa-line.mjs?v=610';
import {mountSofaLive} from './sofa-live.mjs?v=610';
import {createSofaMotion} from './sofa-motion.mjs?v=608';
import {factoryStations} from './bedroom-factory-route.mjs?v=596';
import {assessFactoryPart,isSawRectangle} from './bedroom-factory-fit.mjs?v=595';
import {sofaProductionGuide} from '../../cad-sofa-production-guide.mjs?v=524';
import {createSeatingPreview} from '../../cad-seating-preview.mjs?v=536';

const copy={
  title:['Sofa production','خط إنتاج الكنب','Koltuk üretim hattı','Fabrication du canapé','Производство диванов'],
  close:['Back','رجوع','Geri','Retour','Назад'],
  floor:['Workshop tour','جولة المعمل','Atölye turu','Visite d’atelier','Обзор цеха'],
  model:['Your parts','قطع الموديل','Model parçaları','Vos pièces','Детали модели'],
  tourNote:['Illustrative workshop','معمل توضيحي','Temsili atölye','Atelier indicatif','Пример цеха'],
  play:['Play stages','تشغيل المراحل','Başlat','Lecture','Запустить'],
  pause:['Pause','إيقاف مؤقت','Duraklat','Pause','Пауза'],
  previous:['Previous','السابق','Önceki','Précédent','Назад'],
  next:['Next','التالي','Sonraki','Suivant','Далее'],
  machine:['Machine or workstation','الماكينة أو محطة العمل','Makine veya istasyon','Machine ou poste','Станок или пост'],
  manual:['Manual bench','طاولة عمل يدوية','El tezgâhı','Établi manuel','Ручная сборка'],
  outside:['Subcontractor','تنفيذ خارجي','Fason üretim','Sous-traitance','Подрядчик'],
  custom:['Enter machine name','اسم ماكينة المعمل','Makine adını girin','Nom de machine','Название станка'],
  verify:['Check tooling and setup on a sample.','تحقّق من الأدوات والضبط على عيّنة.','Takım ve ayarları numunede doğrulayın.','Vérifiez les outils sur un échantillon.','Проверьте оснастку на образце.'],
  check:['Check dimensions or profile','راجع المقاس أو شكل القص','Ölçü veya kesim şeklini kontrol edin','Vérifiez les cotes ou le profil','Проверьте размер или профиль'],
  source:['Manufacturer','مرجع الماكينة','Üretici','Fabricant','Изготовитель'],
  cut:['Cutting','القص','Kesim','Débit','Раскрой'],
  frame:['Frame','الهيكل','İskelet','Structure','Каркас'],
  hardware:['Feet & fittings','الأرجل والملحقات','Ayak ve bağlantılar','Pieds et ferrures','Ножки и крепёж'],
  deck:['Supports','ألواح الدعم','Taşıyıcı paneller','Supports','Опоры'],
  webbing:['Webbing','الأشرطة','Kolonlar','Sangles','Ленты'],
  foam:['Foam','الإسفنج','Sünger','Mousse','Поролон'],
  cover:['Upholstery','التنجيد','Döşeme','Garnissage','Обивка'],
  assembly:['Assembly','التجميع','Montaj','Montage','Сборка'],
  inspect:['Inspection','الفحص','Kontrol','Contrôle','Проверка'],
  pack:['Packing','التغليف','Paketleme','Emballage','Упаковка'],
  packTip:['Group by unit and protect fabric and corners.','افرز القطع حسب الوحدة واحمِ القماش والزوايا.','Modüle göre ayırın, kumaşı ve köşeleri koruyun.','Triez par module, protégez tissus et angles.','Разложите по модулям, защитите ткань и углы.'],
  pcs:['pieces','قطعة','parça','pièces','дет.'],
  stock:['Plywood nesting','توزيع ألواح الخشب المعاكس','Kontrplak yerleşimi','Calepinage contreplaqué','Раскладка фанеры'],
  width:['Width','العرض','En','Largeur','Ширина'],
  height:['Length','الطول','Boy','Longueur','Длина'],
  kerf:['Kerf','عرض القص','Kesim payı','Trait de scie','Пропил'],
  margin:['Margin','الهامش','Kenar payı','Marge','Отступ'],
  fit:['Apply sheet','اعتماد اللوح','Levha seç','Appliquer','Применить'],
  saved:['Sheet selected','تم اختيار اللوح','Levha seçildi','Panneau sélectionné','Лист выбран'],
  loading:['Loading preview…','جارٍ تجهيز العرض…','Önizleme yükleniyor…','Chargement…','Загрузка…'],
  expand:['Expand','تكبير','Büyüt','Agrandir','Развернуть'],
  restore:['Restore','تصغير','Küçült','Réduire','Свернуть']
};
const art={cut:'drawingView',frame:'sofaFrame',hardware:'modelTree',deck:'shelf',webbing:'sketchPalette',foam:'capsule',cover:'sketcher',assembly:'sofa',inspect:'projectReview',pack:'photo3d'};
const stationMap={frame:'frame',cut:'cut',deck:'support',hardware:'finish',webbing:'support',foam:'foam',cover:'cover',assembly:'finish',inspect:'inspect'};
const machineSources={
  'İNOTEK SOFTCUT-1320':'https://s.makinaturkiye.com/ProductCatolog/221919/inotek_s2_5716p.pdf#page=8',
  'JUKI DNU-1541':'https://www.juki.co.jp/industrial_e/download_e/catalog_e/dnu1541.pdf'
};
const asset=ext=>new URL('../../assets/cad-factory/wardrobe-line.'+ext+'?v=596',import.meta.url).href;

export function mountSofaFloor({host,lang='ar',parts,core,icon,onClose,onMachines,machines={},stock,onStock,options={}}){
  const d=host.ownerDocument,win=d.defaultView;
  const ix=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang)),t=k=>copy[k][ix];
  const {stations}=planSofaLine(parts);
  if(!stations.length)throw Error('emptyDrawing');
  const guide=sofaProductionGuide(parts,lang);
  const chosen={...machines},motion=createSofaMotion(d),life=new AbortController();
  let sheet=stock,active=0,playing=false,expanded=false,shop=false,disposed=false,viewer,live,fallback,timer,selected='';
  if(!d.querySelector('link[data-sofa-floor]')){
    const css=d.createElement('link');css.rel='stylesheet';css.dataset.sofaFloor='';
    css.href=new URL('./sofa-floor.css?v=604',import.meta.url).href;d.head.append(css);
  }
  const el=(tag,cls,text)=>{
    const node=d.createElement(tag);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  };
  const button=(key,action,glyph,compact=false)=>{
    const b=el('button','cad-button');b.type='button';b.title=t(key);b.setAttribute('aria-label',t(key));
    if(glyph)b.append(icon(glyph));
    if(!compact)b.append(el('span','',t(key)));
    b.onclick=action;return b;
  };
  const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on));
  const root=el('section','ss-floor'),head=el('header'),body=el('div','sf-body'),side=el('section','sf-side'),scene=el('section','sf-scene');
  root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';root.setAttribute('aria-label',t('title'));motion.bind(root);
  const close=button('close',()=>expanded?expand():onClose(),'browseBack',true);
  const modelBtn=button('model',()=>view(false),'sofa'),tourBtn=button('floor',()=>view(true),'photo3d');
  const modes=el('div','sf-modes');modes.append(modelBtn,tourBtn);
  head.append(close,el('h2','',t('title')),modes);
  const box=el('div','sf-box'),stage=el('div','sf-stage'),tour=el('div','sf-tour'),poster=el('img'),status=el('span','sf-loading');
  poster.src=asset('jpg');poster.alt=t('tourNote');tour.hidden=true;tour.append(poster,el('span','sf-note',t('tourNote')));
  const full=button('expand',expand,'fullscreen',true);full.classList.add('sf-full');
  box.append(stage,tour,status,full);
  const controls=el('div','sf-controls'),step=el('output'),play=button('play',()=>run(!playing),null);
  const previous=button('previous',()=>choose(active-1),'browseBack',true);
  const next=button('next',()=>choose(active+1),'browseBack',true);
  previous.classList.add('sf-prev');next.classList.add('sf-next');
  play.classList.add('cad-primary');controls.append(previous,step,next,play);
  const rail=el('nav','sf-rail');rail.setAttribute('aria-label',t('title'));
  const tabs=stations.map(({id,count},i)=>{
    const b=button(id,()=>choose(i),art[id]);
    b.append(el('small','',String(count)));b.setAttribute('aria-label',t(id)+' · '+count+' '+t('pcs'));
    b.dataset.station=id;rail.append(b);return b;
  });
  scene.append(box,controls,rail);body.append(scene,side);root.append(head,body);host.append(root);

  function expand(){
    expanded=!expanded;root.toggleAttribute('data-expanded',expanded);
    full.setAttribute('aria-expanded',String(expanded));full.title=t(expanded?'restore':'expand');full.setAttribute('aria-label',full.title);
    full.replaceChildren(icon(expanded?'closeToolPanel':'fullscreen'));
    full.focus({preventScroll:true});
  }
  function animateCrew(){
    if(!viewer?.loaded||!viewer.availableAnimations.includes('work-cycle'))return;
    if(playing&&shop&&motion.enabled())viewer.play();else viewer.pause();
  }
  function focusCamera(){
    if(!viewer)return;
    const id=stations[active].id;
    const station=id==='cut'?(chosen.cut?.startsWith('Turanlar')?'saw':'router'):
      id==='inspect'?'quality':id==='pack'?'pack':['foam','cover','webbing'].includes(id)?null:'assembly';
    const [x,y,z]=station?factoryStations[station].position:[0,1,0];
    viewer.cameraTarget=x+'m '+y+'m '+z+'m';
    viewer.cameraOrbit=station?'19deg 60deg 8.2m':'15deg 36deg 33m';
    if(!motion.enabled())viewer.jumpCameraToGoal?.();
  }
  async function workshop(){
    if(viewer){focusCamera();return;}
    try{
      if(!win.customElements.get('model-viewer'))await import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js');
      if(disposed||viewer||!shop)return;
      viewer=el('model-viewer');viewer.dir='ltr';viewer.alt=t('tourNote');viewer.setAttribute('camera-controls','');
      viewer.setAttribute('interaction-prompt','none');viewer.setAttribute('min-camera-orbit','auto 10deg 1m');
      viewer.setAttribute('max-camera-orbit','auto 87deg 100m');viewer.setAttribute('shadow-intensity','.75');
      viewer.addEventListener('load',()=>{
        if(disposed)return;
        poster.hidden=true;viewer.animationName='work-cycle';focusCamera();animateCrew();
      },{signal:life.signal});
      viewer.addEventListener('error',()=>{poster.hidden=false;viewer.remove();viewer=null;},{signal:life.signal});
      viewer.src=asset('glb');tour.prepend(viewer);
    }catch{poster.hidden=false;}
  }
  function model(){
    const {parts:items,id}=stations[active];
    if(fallback){fallback.setParts(items);return;}
    live??=mountSofaLive({host:stage,core,lang,onSelect:selectPart,onStatus:state=>{
      if(disposed)return;
      status.textContent=t('loading');status.hidden=shop||state!=='loading';
      if(state==='error'&&!fallback){
        live?.destroy();live=null;
        const canvas=el('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label',t('model'));stage.append(canvas);
        fallback=createSeatingPreview({element:canvas,core});
        fallback.setParts(stations[active].parts);
      }
    }});
    const raw=!['cover','assembly','inspect','pack'].includes(id);
    live.update(items,{...options,seeThrough:false,fittings:['assembly','inspect','pack'].includes(id)?options.fittings:null,room:false,raw,frameOnly:false,explode:0,selectedIds:selected?[selected]:[]});
  }
  function view(nextShop){
    shop=nextShop;pressed(tourBtn,shop);pressed(modelBtn,!shop);
    stage.hidden=shop;tour.hidden=!shop;status.hidden=true;
    if(shop)workshop();else model();
    animateCrew();
  }
  function selectPart(id){
    run(false);selected=id||'';
    if(shop)view(false);
    live?.select(selected?[selected]:[]);
    for(const b of side.querySelectorAll('[data-piece]'))pressed(b,b.dataset.piece===selected);
    if(fallback)fallback.setParts(selected?stations[active].parts.filter(p=>p.id===selected):stations[active].parts);
  }
  function equipment(id,items){
    const wrap=el('div','sf-equipment'),label=el('label'),select=el('select'),custom=el('input'),note=el('small'),link=el('a','',t('source'));
    const stageModels=id==='cut'?[...factoryStations.router.models,...factoryStations.saw.models]:
      id==='foam'?[Object.keys(machineSources)[0]]:id==='cover'?[Object.keys(machineSources)[1]]:[];
    const add=(v,name)=>{const opt=el('option','',name);opt.value=v;select.append(opt);};
    add('','—');for(const name of stageModels)add(name,name);
    add('manual',t('manual'));add('outside',t('outside'));add('custom',t('custom'));
    const value=chosen[id]||'';
    select.value=value;custom.maxLength=120;custom.placeholder=t('custom');custom.setAttribute('aria-label',t('custom'));
    if(select.selectedIndex<0){select.value='custom';custom.value=value;}
    label.append(el('span','',t('machine')),select);
    link.target='_blank';link.rel='noopener noreferrer';
    function assess(){
      const name=chosen[id]||'';
      let review=0,source=machineSources[name];
      if(id==='cut'&&stageModels.includes(name)){
        const kind=name.startsWith('AES ')?'router':'saw';
        for(const p of items){
          const result=assessFactoryPart(kind,name,{part:p,cut:true,...core.size(p)});
          if(result.status!=='within'||kind==='saw'&&!isSawRectangle(p))review+=p.quantity;
          source=result.source;
        }
      }
      custom.hidden=select.value!=='custom';
      note.textContent=review?t('check')+' · '+review:t('verify');note.classList.toggle('sf-warn',!!review);
      link.hidden=typeof source!=='string';if(!link.hidden)link.href=source;
    }
    function save(){
      run(false);
      const value=select.value==='custom'?custom.value.trim():select.value;
      if(value)chosen[id]=value;else delete chosen[id];
      assess();if(shop)focusCamera();onMachines({...chosen});
    }
    select.onchange=()=>{save();if(!custom.hidden)custom.focus();};custom.oninput=save;
    wrap.append(label,custom,note,link);assess();return wrap;
  }
  function plywood(items){
    const panel=el('details','sf-sheet'),form=el('form'),message=el('output');
    const values=sheet||{width:2800,height:2070,kerf:4,margin:10};
    panel.append(el('summary','',t('stock')+' · mm'),form);
    for(const name of ['width','height','kerf','margin']){
      const field=el('label','',t(name)),input=el('input');
      input.type='number';input.required=true;input.inputMode='decimal';input.name=name;
      input.min=name==='kerf'||name==='margin'?'0':'1';input.max='100000';input.step='any';input.value=values[name];
      field.append(input);form.append(field);
    }
    const apply=button('fit',null,'drawingView');apply.type='submit';form.append(apply,message);
    form.onsubmit=e=>{
      e.preventDefault();run(false);
      const setup=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,Number(v)]));
      const count=items.filter(p=>{const {width,height}=core.size(p);return width>setup.width-2*setup.margin||height>setup.height-2*setup.margin;}).length;
      message.textContent=count?t('check')+' · '+count:t('saved');message.classList.toggle('sf-warn',!!count);
      if(!count){sheet=setup;onStock(setup);}
    };
    return panel;
  }
  function details(){
    const {id,count,parts:items}=stations[active];
    const title=el('h3','',t(id)+' · '+count+' '+t('pcs'));
    const task=guide.find(s=>s.id===stationMap[id])?.description||t('packTip');
    side.replaceChildren(title,el('p','',task),equipment(id,items));side.scrollTop=0;
    const wood=items.filter(p=>p.finish==='plywood');
    if(id==='cut'&&wood.length&&onStock)side.append(plywood(wood));
    const list=el('div','sf-pieces');
    for(const p of items){
      const b=el('button','cad-button'),canvas=el('canvas'),text=el('span','',p.name),dim=el('small'),{width,height}=core.size(p);
      b.type='button';b.dataset.piece=p.id;pressed(b,false);
      dim.dir='ltr';dim.textContent=[width,height,p.thickness].map(v=>Number(v.toFixed(2))).join(' × ')+' mm';
      canvas.width=112;canvas.height=74;canvas.setAttribute('aria-hidden','true');
      const ctx=canvas.getContext('2d'),scale=Math.min(104/width,66/height);
      ctx.translate(56-width*scale/2,37-height*scale/2);ctx.scale(scale,scale);ctx.lineWidth=2/scale;
      ctx.fillStyle=p.faceColors?.top||(p.finish==='foam'?'#dfd7c2':'#ccab85');ctx.strokeStyle='#755d49';
      ctx.beginPath();for(const [x,y] of core.partVertices(p))ctx.lineTo(x,y);ctx.closePath();ctx.fill();ctx.stroke();
      text.append(dim);b.append(canvas,text,el('b','','×'+p.quantity));
      b.onclick=()=>selectPart(selected===p.id?'':p.id);list.append(b);
    }
    side.append(list);motion.reveal([title,...list.children]);
  }
  function sync(){
    clearTimeout(timer);
    const key=playing?'pause':'play';
    play.title=t(key);play.setAttribute('aria-label',t(key));
    play.replaceChildren(el('b','',playing?'Ⅱ':'▶'),el('span','',t(key)));
    animateCrew();
    if(playing&&!d.hidden)timer=setTimeout(()=>active===stations.length-1?run(false):choose(active+1,true),4500);
  }
  function run(value){
    if(value&&active===stations.length-1)choose(0);
    playing=value;sync();
  }
  function choose(index,auto=false){
    if(index<0||index>=stations.length)return;
    if(!auto)playing=false;
    selected='';active=index;const station=stations[active];
    tabs.forEach((b,i)=>pressed(b,i===index));motion.mark(tabs[index]);
    previous.disabled=!index;next.disabled=index===stations.length-1;
    step.textContent=(index+1)+' / '+stations.length+' · '+t(station.id);
    details();view(shop);sync();
    tabs[index].scrollIntoView({inline:'nearest',block:'nearest',behavior:'instant'});
  }
  root.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(expanded)expand();else onClose();}
  });
  side.addEventListener('focusin',()=>{if(playing)run(false);});
  side.addEventListener('pointerdown',()=>{if(playing)run(false);});
  d.addEventListener('visibilitychange',sync,{signal:life.signal});
  const endScroll=scrollProgressButton(side,lang,motion);
  choose(0);motion.revealIcons(rail);close.focus({preventScroll:true});
  return {destroy(){
    endScroll();disposed=true;life.abort();clearTimeout(timer);viewer?.pause();live?.destroy();fallback?.destroy();
    motion.destroy();root.remove();
  }};
}
