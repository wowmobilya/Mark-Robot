import {longestFittingRunner} from './bedroom-runner-catalog.mjs?v=585';
const familyTitles={
  '46':['Full extension','فتح كامل','Tam açılım','Sortie totale','Полное выдвижение'],
  '46-soft':['Soft close','إغلاق هادئ','Yavaş kapanış','Fermeture douce','Плавное закрывание'],
  '43':['Compact full extension','فتح كامل مدمج','Kompakt tam açılım','Sortie totale compacte','Компактные полного выдвижения'],
  '35':['Slim side rails','سكة جانبية رفيعة','İnce yan ray','Coulisse latérale fine','Узкие боковые'],
  '35-soft':['Slim soft close','سكة رفيعة بإغلاق هادئ','İnce yavaş kapanış','Coulisse fine amortie','Узкие с доводчиком'],
  '27-latch':['Partial extension','فتح جزئي','Kısmi açılım','Sortie partielle','Частичное выдвижение'],
  concealed:['Hidden under drawer','مخفية تحت الدرج','Çekmece altında gizli','Invisible sous tiroir','Скрытые под ящиком']
};
const ns='http://www.w3.org/2000/svg';
const drawings={
  none:'M13 31a18 18 0 1 0 36 0 18 18 0 1 0-36 0 M22 31h18',
  // Cam face and shoulder bolt, shown separately so the drive is legible at thumbnail size.
  cam:'M4 28a12 12 0 1 0 24 0 12 12 0 1 0-24 0 M11 28h10 M16 23v10 M32 26h5v-3h4v4h14l3 3-3 3H41v4h-4v-4h-5z M47 27l-2 6m7-6-2 6',
  // The owner's three-piece connector has a plastic socket in addition to the cam and bolt.
  zikon:'M4 24a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M9 24h10 M14 19v10 M30 21h5v-3h4v5h15l3 2-3 3H39v4h-4v-4h-5z M47 23l-2 5m7-5-2 5 M21 43l7-5 12 1 1 7-7 6-12-2z M22 43l12 2 6-6 M34 45v7',
  hinge:'M5 20l12-5 11 6v16l-12 5-11-6z M10 25c0-5 10-8 13-4s-1 11-6 11-7-3-7-7z M21 27l8-2 6 6 9 2-2 7-13-4-5-6 M44 25l10 3 2 17-12-3-2-7z M48 30l2 1m-1 7 2 1',
  roller:'M5 22h48v7H12v8H5z M8 39h43v-7h6v13H8z M44 28a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M10 37a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M18 25h4m7 0h4',
  telescopic:'M4 33h31v11H4z M15 27h32v11H35 M28 21h30v11H47 M8 38h4m7 0h4m-3-7h5m12-6h5m6 0h4',
  softRail:'M4 31h34v12H4z M19 24h36v10H38 M7 36h12m5 0 3-3 4 6 4-6 3 3m6-8h7',
  hiddenRail:'M7 14l24 5 24-5v22l-24 7-24-7z M7 16l24 6 24-6 M31 22v18 M10 41l19 5m7-1 16-5',
  plasticPeg:'M7 24l9-5 13 6-8 5z M7 24v4l14 6v-4m0 4 8-5v-4 M29 19l26 8v6l-24-6v13l-6 2V24z M31 30l17 5-17 8z',
  whiteHeadedPin:'M8 24c1-5 6-8 9-7l23 10c4 2 3 8 1 12s-6 6-9 5L9 34c-4-2-3-7-1-10z M34 43c-4-2-2-9 0-12s5-5 8-3 M40 32l16 7c3 2 1 8-2 9l-18-8 M53 46c-1-2 0-5 2-7',
  shelf:'M5 10h9v43H5z M14 19h43v9H14 M14 32h10l5-4h9v6l-11 6H14 M14 34H9v4h5'
};
const local={
  en:{none:'No fitting',samet:'SAMET lengths',rail:'Full-extension side-mount runner',needed:'Minimum clear depth',pin:'Removable shelf · 4 pins',blum:'Roller runner',hinge:'Concealed wood-door hinge',cam:'Carcass connector',show:'Show fitting list',hide:'Hide fitting list'},
  ar:{none:'بدون عدة',samet:'أطوال SAMET التلسكوبية',rail:'سكة جانبية بفتح كامل',needed:'أقل عمق صافي',pin:'رف قابل للفك · ٤ دعامات',blum:'سكة رول للدرج',hinge:'مفصلة مخفية للباب الخشبي',cam:'وصلة تجميع جسم الخزانة',show:'عرض قائمة العدة',hide:'إخفاء قائمة العدة'},
  tr:{none:'Donanım yok',samet:'SAMET teleskopik ray boyları',rail:'Tam açılımlı yandan ray',needed:'En az net derinlik',pin:'Sökülebilir raf · 4 pim',blum:'Makaralı çekmece rayı',hinge:'Ahşap kapak için gizli menteşe',cam:'Dolap gövde bağlantısı',show:'Donanım listesini göster',hide:'Donanım listesini gizle'},
  fr:{none:'Sans ferrure',samet:'Longueurs SAMET',rail:'Coulisse latérale à sortie totale',needed:'Profondeur utile minimale',pin:'Tablette amovible · 4 taquets',blum:'Coulisse à galets',hinge:'Charnière invisible pour porte bois',cam:'Raccord de caisson',show:'Afficher la liste des ferrures',hide:'Masquer la liste des ferrures'},
  ru:{none:'Без фурнитуры',samet:'Длины направляющих SAMET',rail:'Боковые направляющие полного выдвижения',needed:'Минимальная полезная глубина',pin:'Съёмная полка · 4 опоры',blum:'Роликовая направляющая',hinge:'Скрытая петля для деревянной двери',cam:'Соединитель корпуса',show:'Показать список фурнитуры',hide:'Скрыть список фурнитуры'}
};

function illustration(doc,kind){
  const svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 62 62');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  const shape=kind==='hingeScrew'?drawings.hinge+' M7 19h5m-2.5-2.5v5 M14 37h5m-2.5-2.5v5':drawings[kind];
  path.setAttribute('d',shape);svg.append(path);return svg;
}

const fittingNavigation={
  en:['Choose a fitting category','Connectors','Hinges','Drawer runners','Shelf supports'],
  ar:['اختر نوع العُدّة','وصلات الجسم','المفصلات','سكك الدرج','حوامل الرفوف'],
  tr:['Donanım türünü seçin','Bağlantılar','Menteşeler','Çekmece rayları','Raf pimleri'],
  fr:['Choisir un type de ferrure','Raccords','Charnières','Coulisses','Taquets'],
  ru:['Выберите тип фурнитуры','Стяжки','Петли','Направляющие','Полкодержатели']
};

export function mountWardrobeFittingNavigator(panel,{lang}){
  const doc=panel.ownerDocument,labels=fittingNavigation[lang]||fittingNavigation.en;
  const nav=doc.createElement('nav');
  nav.className='cad-wardrobe-fitting-nav';
  nav.setAttribute('aria-label',labels[0]);
  const categories=[['joinery','cam'],['hinge','hinge'],['runner','telescopic'],['shelf','shelf']];
  for(const [index,[kind,symbol]] of categories.entries()){
    const group=panel.querySelector('[data-wardrobe-fitting-cards="'+kind+'"]');
    if(!group)continue;
    group.tabIndex=-1;
    const link=doc.createElement('button'),caption=doc.createElement('span');
    link.type='button';
    link.className='cad-button';
    link.dataset.wardrobeFittingJump=kind;
    caption.textContent=labels[index+1];
    link.append(illustration(doc,symbol),caption);
    link.addEventListener('click',()=>{
      group.focus({preventScroll:true});
      // Scroll the controls tray only. The cabinet and its camera stay in view.
      panel.scrollTop+=group.getBoundingClientRect().top-panel.getBoundingClientRect().top-8;
    });
    nav.append(link);
  }
  panel.prepend(nav);
}

// Buttons update the existing select's change path. The native control stays
// reachable through the compact list trigger and as a fallback for AT.
export function mountWardrobeFittingCards(control,{kind,lang,profiles=[],availableDepth=()=>0,animate=()=>{}}){
  const doc=control.ownerDocument,labels=local[lang]||local.en,wrapper=control.parentElement;
  const number=new Intl.NumberFormat(lang,{maximumFractionDigits:1});
  const node=(tag,caption)=>{const el=doc.createElement(tag);if(caption!==undefined)el.textContent=caption;return el;};
  const group=node('fieldset');group.className='cad-wardrobe-fitting-choice';group.dataset.wardrobeFittingCards=kind;
  const legend=node('legend',wrapper.firstElementChild.textContent),grid=node('div');
  grid.className='cad-wardrobe-fitting-grid';group.append(legend,grid);
  const help=node('details'),helpTitle=node('summary',labels.show);
  help.className='cad-wardrobe-fitting-native';help.append(helpTitle);
  help.addEventListener('toggle',()=>{helpTitle.textContent=help.open?labels.hide:labels.show;});
  group.append(help);wrapper.before(group);help.append(wrapper);
  const cards=[];
  const profilesById=new Map(profiles.map(profile=>[profile.id,profile]));
  function add(option,host){
    const value=option.value,profile=profilesById.get(value),button=node('button'),title=node('strong');
    const none=value==='none';
    let caption=option.textContent,hint=labels[{joinery:'cam',hinge:'hinge',runner:'blum',shelf:'pin'}[kind]];
    if(none){caption=labels.none;hint='';}
    if(profile){caption=number.format(profile.length)+' mm';hint=labels.needed+' '+number.format(profile.minDepth)+' mm';}
    title.textContent=caption;title.dir='auto';
    button.type='button';button.className='cad-button cad-wardrobe-fitting-card';button.dataset.wardrobeFittingOption=value;
    if(!profile){
      const peg={'ayder-a1810-white':'plasticPeg','sym-white-headed-pin':'whiteHeadedPin'};
      const symbols={joinery:value==='zikon-808'?'zikon':'cam',hinge:value==='blum-clip-110-screw'?'hingeScrew':'hinge',runner:'roller',shelf:peg[value]||'shelf'};
      button.append(illustration(doc,none?'none':symbols[kind]));
    }
    button.append(title);if(hint)button.append(node('small',hint));
    button.onclick=()=>{
      if(button.disabled||value===control.value)return;
      control.value=value;
      control.dispatchEvent(new Event('change',{bubbles:true}));
    };
    host.append(button);cards.push({button,option});
  }
  const options=Array.from(control.options);
  for(const option of options.filter(option=>!profilesById.has(option.value)))add(option,grid);
  const lengths=profiles.length?node('details'):null;
  let lengthTitle,lengthValue;
  const familyButtons=new Map();
  const families=profiles.reduce((groups,p)=>{
    if(!groups.has(p.family))groups.set(p.family,[]);
    groups.get(p.family).push(p);return groups;
  },new Map());
  if(lengths){
    const localeIndex=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
    for(const [family,variants] of families){
      const button=node('button'),symbol=family==='concealed'?'hiddenRail':family.endsWith('soft')?'softRail':'telescopic';
      button.type='button';button.className='cad-button cad-wardrobe-fitting-card';button.dataset.wardrobeRunnerFamily=family;
      button.append(illustration(doc,symbol),node('strong',familyTitles[family]?.[localeIndex]||family));
      const size=node('small');button.append(size);grid.append(button);familyButtons.set(family,{button,size,variants});
      button.onclick=()=>{
        const picked=longestFittingRunner(variants,availableDepth());
        if(button.disabled||!picked||picked.id===control.value)return;
        control.value=picked.id;control.dispatchEvent(new Event('change',{bubbles:true}));
      };
    }
    lengths.className='cad-wardrobe-fitting-lengths';lengths.dataset.wardrobeRunnerLengths='';
    lengthTitle=node('summary');lengthValue=node('bdi');
    lengthTitle.append(illustration(doc,'telescopic'),node('strong',labels.samet),lengthValue);
    const sizes=node('div');sizes.className='cad-wardrobe-fitting-grid cad-wardrobe-fitting-sizes';
    for(const option of options.filter(option=>profilesById.has(option.value)))add(option,sizes);
    lengths.append(lengthTitle,sizes);group.insertBefore(lengths,help);
    lengths.addEventListener('toggle',()=>animate(sizes,lengths.open));
  }
  return ()=>{
    const activeFamily=profilesById.get(control.value)?.family;
    const depth=lengths?availableDepth():0;
    for(const [family,{button,size,variants}] of familyButtons){
      const candidate=longestFittingRunner(variants,depth);
      button.disabled=control.disabled||!candidate;
      button.setAttribute('aria-pressed',String(activeFamily===family));
      size.textContent=candidate?number.format(candidate.length)+' mm':'—';
    }
    for(const {button,option} of cards){
      const profile=profilesById.get(option.value);
      if(profile)button.hidden=profile.family!==(activeFamily||'46');
      button.disabled=control.disabled||option.disabled;
      button.setAttribute('aria-pressed',String(option.selected));
    }
    if(lengths){
      const active=profilesById.get(control.value);
      lengthValue.textContent=active?number.format(active.length)+' mm':'';
      lengthTitle.classList.toggle('is-selected',Boolean(active));
    }
  };
}
