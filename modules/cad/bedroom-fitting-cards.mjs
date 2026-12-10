const ns='http://www.w3.org/2000/svg';
const drawings={
  none:'M9 23h42v29H9z M9 38h42 M13 16h34',
  joinery:'M10 18h21v23H10z M31 28h18m-5-4 6 4-6 4 M16 24a5 5 0 1 0 10 0 5 5 0 0 0-10 0z M21 22v4',
  hinge:'M14 18h15v24H14z M29 27h12l8-7v18l-8-7H29 M19 24v2m0 9v2m26-8h2',
  runner:'M8 32h44v12H8z M16 26h39v10H16z M11 38h10m12 0h15 M34 17h16m-5-4 5 4-5 4',
  shelf:'M8 20h47v9H13v22H8z M13 35h26v6H13 M23 33v10',
  check:'M7 16h46v33H7z M18 31l7 7 17-16'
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
  svg.setAttribute('viewBox','0 0 62 62');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',drawings[kind]);svg.append(path);return svg;
}

// Buttons update the existing select's change path. The native control stays
// reachable through the compact list trigger and as a fallback for AT.
export function mountWardrobeFittingCards(control,{kind,lang,profiles=[],animate=()=>{}}){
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
    title.textContent=caption;
    button.type='button';button.className='cad-button cad-wardrobe-fitting-card';button.dataset.wardrobeFittingOption=value;
    if(!profile)button.append(illustration(doc,none?'none':kind));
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
  if(lengths){
    lengths.className='cad-wardrobe-fitting-lengths';lengths.dataset.wardrobeRunnerLengths='';
    lengthTitle=node('summary');lengthValue=node('bdi');
    lengthTitle.append(illustration(doc,'runner'),node('strong',labels.samet),lengthValue);
    const sizes=node('div');sizes.className='cad-wardrobe-fitting-grid cad-wardrobe-fitting-sizes';
    for(const option of options.filter(option=>profilesById.has(option.value)))add(option,sizes);
    lengths.append(lengthTitle,node('p',labels.rail),sizes);group.insertBefore(lengths,help);
    lengths.addEventListener('toggle',()=>animate(sizes,lengths.open));
  }
  return ()=>{
    for(const {button,option} of cards){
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
