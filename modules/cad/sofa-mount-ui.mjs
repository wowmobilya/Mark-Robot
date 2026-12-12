import {el,svg,pressed} from './sofa-ui.mjs?v=614';
import {mountSpecs,availableHeights,plateShape} from './sofa-mounts.mjs?v=614';

const labels={
  title:'أرجل الوحدة|Module legs|Modül ayakları|Pieds du module|Ножки модуля',
  original:'الأصلية|Original|Orijinal|Origine|Исходные',
  height:'ارتفاع الرجل|Leg height|Ayak yüksekliği|Hauteur du pied|Высота ножки',
  hint:'المتاح حسب ارتفاع الجلسة وسماكة الإسفنج.|Options depend on seat height and foam thickness.|Oturum yüksekliği ve sünger kalınlığına göre.|Selon la hauteur et la mousse de l’assise.|По высоте сиденья и толщине пены.',
  show:'قرّب على التثبيت|Inspect mount|Bağlantıya yaklaş|Voir la fixation|Увеличить крепление',
  holes:'فتحات القاعدة|Mounting holes|Ayak delikleri|Alésages du pied|Отверстия опоры',
  source:'رسم المصنع|Factory drawing|Teknik çizim|Plan du fabricant|Чертёж',
  limit:'ارفع الجلسة أو خفّف سماكة الإسفنج لاختيار هذه الرجل.|Raise the seat or use thinner foam to fit this leg.|Ayağı takmak için oturumu yükseltin veya süngeri inceltin.|Relevez l’assise ou réduisez la mousse.|Поднимите сиденье или уменьшите толщину пены.',
  review:'المقاسات لفتحات الرجل. مواضعها مقترحة وتحتاج تجربة قبل حفر الخشب.|Fitting holes only. Test placement before drilling wood.|Ölçüler ayağa aittir. Ahşabı delmeden önce yerleşimi deneyin.|Trous du pied uniquement. Tester avant de percer le bois.|Размеры отверстий ножки. Проверьте расположение до сверления дерева.',
  other:'رسومات للمراجعة فقط|Reference drawings only|Referans çizimleri|Plans de référence|Справочные чертежи',
  link:'وصلة الوحدات|Module connector|Modül bağlantısı|Liaison des modules|Соединитель модулей',
  back:'حركة الظهر|Backrest movement|Sırt hareketi|Dossier mobile|Механизм спинки',
  centre:'رجل وسط متغيّرة|Adjustable support|Ayarlı orta ayak|Appui réglable|Регулируемая опора',
  bed:'سرير سحّاب|Pull-out bed|Yatak mekanizması|Lit coulissant|Выдвижная кровать'
};
const sources=[
  ['link','Erhun SMC01','https://www.erhun.com.tr/pdf/smc-01.pdf'],
  ['back','Erhun DSS','https://www.erhun.com.tr/pdf/dss.pdf'],
  ['centre','Erhun','https://www.erhun.com.tr/pdf/ayarli-orta-ayak.pdf'],
  ['bed','Batın BG-DM235','https://www.batingroup.com.tr/assets/img/products/bg-dm235-dwg.png']
];
function illustration(spec){
  const pic=svg('svg',{viewBox:'0 0 88 48',width:84,height:46,'aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linejoin':'round'});
  if(!spec){
    pic.append(svg('path',{d:'M14 12v-1q0-6 6-6h48q6 0 6 6v7H14ZM19 18v12q0 5 5 5h40q5 0 5-5V18M24 35v6h8v-6m24 0v6h8v-6'}));
    return pic;
  }
  const profile=spec.round?'M4 6h18l7 34h-9ZM18 40h13v3H18ZM9 6l13 32M14 6l10 32M18 6l8 32':'M5 5h26v3H5ZM14 8h8v32h-8ZM13 40h10v3H13Z';
  pic.append(svg('path',{d:profile}),spec.round?svg('circle',{cx:62,cy:24,r:18}):svg('rect',{x:44,y:6,width:36,height:36,rx:3}));
  for(const h of plateShape(spec).holes)pic.append(svg('circle',{cx:44+36*h.x/spec.width,cy:6+36*h.y/spec.width,r:2,fill:'currentColor',stroke:'none'}));
  return pic;
}
function link(text,href){
  const a=el('a','ss-tech-link',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
}
export function mountLegCards({c,design,data,unit,lang,button,change,focus,open}){
  const index=['ar','en','tr','fr','ru'].indexOf(lang);
  const l=k=>labels[k].split('|')[index<0?1:index];
  const active=design.mounts?.[unit],u=design.units[unit];
  const group=el('section','ss-group ss-mount-group'),cards=el('div','ss-leg-cards');
  group.append(el('strong','',l('title')),cards);
  let blocked=false;
  for(const code of ['',...Object.keys(mountSpecs)]){
    const s=mountSpecs[code],heights=s?availableHeights(u,code):[];
    const card=button('mount-'+(code||'original'),null,()=>change(d=>{
      if(!s){
        if(d.mounts)delete d.mounts[unit];
        if(!Object.keys(d.mounts??{}).length)delete d.mounts;
      }else (d.mounts??={})[unit]={code,height:heights.includes(active?.height)?active.height:heights[0]};
    }),s?s.name:l('original'));
    card.prepend(illustration(s));
    if(s){
      card.append(el('small','',code));
      card.setAttribute('aria-label',s.name+' '+code);
      if(!heights.length){card.disabled=true;blocked=true;}
    }
    cards.append(pressed(card,(active?.code||'')===code));
  }
  if(active){
    const {code,height}=active,s=mountSpecs[code],row=el('div','ss-mount-sizes');
    const plates=data.parts.filter(p=>p.id.startsWith(data.units[unit].id+'-hardware-emaks-plate-'));
    for(const h of availableHeights(u,code)){
      row.append(pressed(button('leg-'+h,null,()=>change(d=>d.mounts[unit].height=h),h+' mm'),h===height));
    }
    const stats=el('div','ss-row'),pattern=el('bdi','',plates.length+' × '+s.name+'   ·   4 × Ø'+s.diameter+'   ·   '+s.pitch+' × '+s.pitch+' mm');
    pattern.dir='ltr';stats.append(pattern);
    const tools=el('div','ss-row');
    tools.append(button('mount-focus','zoomIn',()=>focus(plates[0].id),l('show')),
      button('mount-holes','ruler',()=>open(plates[0],s,l),l('holes')));
    group.append(el('span','ss-note',l('height')),row,stats,tools,el('div','ss-note',l('review')));
  }else if(!blocked)group.append(el('div','ss-note',l('hint')));
  if(blocked)group.append(el('div','ss-note',l('limit')));
  const refs=el('details','ss-mount-sources');
  refs.append(el('summary','',l('other')));
  for(const [key,name,url] of sources)refs.append(link(l(key)+' · '+name+' ↗',url));
  group.append(refs);c.append(group);
}

// The 3D fitting can be covered by a leg or a bearer. Inspect its actual
// pierced face independently, keeping the editor camera and selection intact.
export function showPlate({host,plate,s,l,core}){
  const area=el('div','ss-plate-view'),diagram=svg('svg',{viewBox:'0 0 240 230','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.4});
  const dimension=(x,y,text)=>{
    const label=svg('text',{x,y,'text-anchor':'middle','font-size':12,stroke:'none',fill:'currentColor',direction:'ltr'});
    label.textContent=text;diagram.append(label);
  };
  const scale=146/s.width;
  diagram.append(s.round?svg('circle',{cx:120,cy:112,r:73}):svg('rect',{x:47,y:39,width:146,height:146,rx:2}));
  for(const h of plate.holes){
    const cx=47+h.x*scale,cy=39+h.y*scale;
    diagram.append(svg('circle',{cx,cy,r:scale*h.diameter/2,fill:'var(--ss-tint)'}),
      svg('path',{d:'M'+(cx-4)+' '+cy+'h8m-4 -4v8','stroke-width':.8}));
  }
  const half=scale*s.pitch/2;
  diagram.append(svg('path',{d:'M47 197h146M47 192v10M193 192v10M'+(120-half)+' 24h'+2*half+
    'M'+(120-half)+' 20v'+(92-half)+'M'+(120+half)+' 20v'+(92-half),'stroke-width':.9}));
  dimension(120,16,s.pitch+' mm');dimension(120,115,'4 × Ø'+s.diameter);
  dimension(120,215,s.width+' mm');
  const notice=el('div','ss-note',l('review')),source=link(l('source')+' · EMAKS ↗',s.source);
  area.append(diagram);host.append(area,notice,source);
  let url,viewer,disposed=false;
  Promise.all([import('../../cad-assembly-glb.mjs?v=592'),import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js')])
    .then(([{makeCadAssemblyGlb}])=>{
      if(disposed||!host.isConnected)return;
      const bytes=makeCadAssemblyGlb([{...plate,pose:{origin:[0,0,0],rotation:[0,0,0]}}],core);
      url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
      viewer=el('model-viewer');viewer.alt=l('holes')+' · '+s.name;viewer.setAttribute('camera-controls','');
      viewer.setAttribute('interaction-prompt','none');viewer.setAttribute('camera-orbit','22deg 32deg auto');
      viewer.addEventListener('error',()=>viewer.remove(),{once:true});
      area.prepend(viewer);viewer.src=url;
    }).catch(()=>viewer?.remove());
  return ()=>{disposed=true;viewer?.remove();if(url)URL.revokeObjectURL(url);};
}
