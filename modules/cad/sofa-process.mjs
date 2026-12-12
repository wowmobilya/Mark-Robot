import {sofaProductionGuide} from '../../cad-sofa-production-guide.mjs?v=524';
import {planSofaLine} from './sofa-line.mjs?v=614';
import {fittingRows} from './sofa-fittings.mjs?v=608';
import {fittingArt} from './sofa-fitting-art.mjs?v=614';
import {el,pressed,dimensions} from './sofa-ui.mjs?v=614';
import {comfortFor} from './sofa-comfort.mjs?v=613';
import {sofaLabels} from './sofa-labels.mjs?v=610';
import {scrollProgressButton} from './sofa-scroll.mjs?v=608';

const words={
  title:'مراحل التصنيع|Production steps|Üretim adımları|Étapes de fabrication|Этапы производства',
  reviewed:'تمّت المراجعة|Reviewed|Kontrol edildi|Vérifié|Проверено',
  check:'تحديد كمرحلة مُراجَعة|Mark as reviewed|Kontrol edildi olarak işaretle|Marquer comme vérifié|Отметить проверку',
  session:'تُحفظ المراجعة لهذا التصميم في جلسة العمل الحالية فقط.|Reviews are saved for this design during this session only.|Kontroller yalnızca bu tasarım ve oturum için saklanır.|Suivi conservé pour ce modèle et cette session uniquement.|Отметки сохраняются только для этого проекта в текущем сеансе.',
  curve:'طابق المنحنى مع قالب بالحجم الطبيعي. وافق على العينة قبل تكرار القص.|Match the curve to a full-size template. Approve a sample before repeating cuts.|Kavisi tam boy şablonla eşleyin. Seri kesimden önce numuneyi onaylayın.|Vérifiez la courbe sur gabarit grandeur nature avant la série.|Сверьте изгиб с полноразмерным шаблоном до серийного раскроя.',
  verify:'مراجعة مخططات العُدّة|Fitting drawings|Aksesuar çizimleri|Plans des ferrures|Чертежи фурнитуры',
  noDrill:'أوقف حفر العُدّة حتى تطابق رقم القطعة وإصدار رسم المصنع ومراكز الثقوب وأقطارها وأعماقها مع العينة. لا تأخذ قياسات من المعاينة.|Hold fitting drilling until the product ID, drawing revision, hole centres, diameters and depths match the sample. Never measure from the preview.|Ürün numarası, üretici çizim revizyonu, delik merkezleri, çapları ve derinlikleri numuneyle doğrulanmadan delmeyin. Önizlemeden ölçü almayın.|Avant tout perçage, vérifiez la référence, la révision du plan, les centres, diamètres et profondeurs sur pièce. Ne mesurez pas sur l’aperçu.|До сверления сверьте артикул, редакцию чертежа, центры, диаметры и глубину отверстий с образцом. Не снимайте размеры с модели.',
  motion:'جرّب كامل حركة الآلية على الهيكل قبل إغلاق الكسوة. تحقّق من الخلوص عند الطرفين.|Check full mechanism travel on the frame before closing the cover. Verify clearance at both ends.|Kılıfı kapatmadan mekanizmanın tam hareketini ve iki uçta boşlukları kontrol edin.|Avant de fermer la housse, vérifiez la course et les jeux aux deux extrémités.|До закрытия обивки проверьте ход механизма и зазоры в крайних положениях.',
  tech:'راجع مسار الأسلاك ومناطق الحركة والوصول للصيانة مع فنيّ مؤهل.|Have a technician check cable routing, moving parts and service access.|Kablo güzergâhını, hareketli parçaları ve servis erişimini uzmanla kontrol edin.|Faites vérifier câblage, débattements et accès par un technicien.|Поручите специалисту проверку кабелей, подвижных деталей и доступа для обслуживания.',
  spring:'وجود مشابك في القائمة لا يغيّر قاعدة المقعد. راجع مخطّط النوابض قبل تركيبها.|Clips do not change the seat base. Verify a spring layout before fitting them.|Klips seçimi oturumu değiştirmez. Önce yay planını kontrol edin.|Les clips ne changent pas l’assise. Validez le plan des ressorts avant la pose.|Скобы не меняют основание. Сверьте схему пружин до установки.',
  leather:'افحص عيوب الجلد واتجاه التمدّد. وزّع الباترونات على المساحات السليمة وجرّب الدرزة على قصاصة.|Map hide defects and stretch direction. Place patterns on sound areas and test a seam on an offcut.|Deride kusur ve esneme yönünü işaretleyin. Kalıpları sağlam bölgeye yerleştirip artık parçada dikişi deneyin.|Repérez les défauts et le sens d’élasticité du cuir. Placez les patrons en zone saine et testez la couture sur une chute.|Отметьте дефекты и направление растяжения кожи. Разложите лекала на чистых участках и проверьте шов на обрезке.',
  test:'جرّب تثبيت العُدّة|Trial fit|Montaj provası|Montage d’essai|Примерка',
  fit:'طابق نقاط الارتكاز ونوع المثبّت مع تعليمات المورّد وافحص التداخل مع الحشوة.|Verify contact points and fasteners against supplier instructions. Check padding clearance.|Destek noktalarını ve bağlantıları üretici talimatıyla karşılaştırın. Dolgu ile çakışmayı kontrol edin.|Vérifiez appuis et fixations selon la notice et le dégagement du garnissage.|Сверьте опоры и крепёж с инструкцией и проверьте зазоры для набивки.',
  pack:'التغليف|Packing|Paketleme|Emballage|Упаковка',
  protect:'طابق رموز الوحدة والملحقات مع القائمة. احمِ الحواف والكسوة قبل التغليف.|Match the unit and fitting IDs to the list. Protect edges and upholstery before packing.|Modül ve aksesuar kodlarını listeyle karşılaştırın. Kenarları ve döşemeyi koruyun.|Vérifiez les codes du module et des accessoires. Protégez chants et tissu.|Сверьте коды модуля и фурнитуры. Защитите кромки и обивку.',
  hardware:'العُدّة المطلوبة للمراجعة|Fittings for review|Kontrol edilecek aksesuarlar|Accessoires à vérifier|Проверка фурнитуры',
  layout:'تجهيز قالب المنحنى|Full-size curve template|Kavis şablonu|Gabarit de courbe|Шаблон изгиба',
  arc:'طابق استمرارية القوس ونقاط ارتكاز القاعدة على القالب قبل تجميع الهيكل.|Check arc continuity and base contacts on the template before assembly.|Montajdan önce eğri sürekliliğini ve taban temaslarını şablonda kontrol edin.|Vérifiez la continuité de l’arc et les appuis au gabarit avant montage.|До сборки проверьте плавность дуги и опоры по шаблону.',
  prev:'السابق|Previous|Geri|Précédent|Назад',
  pending:'أول مرحلة متبقية|First pending step|İlk eksik adım|Première étape restante|Первый пропуск',
  guide:'مرجع التنجيد التركي|Turkish upholstery reference|Döşeme standardı|Référence turque|Турецкий стандарт',
  hide:'إلغاء المراجعة|Undo review|Kontrolü geri al|Annuler la vérification|Снять отметку'
};
function text(lang,key){
  const i=['ar','en','tr','fr','ru'].indexOf(lang);
  return words[key].split('|')[i<0?1:i];
}
export const processTitle=lang=>text(lang,'title');
const template=['MYK 11UMS0155-4','https://portal.myk.gov.tr/index.php?dl=Meslek_Standartlari%2F3688%2FSON_TASLAK_PDF_20180925_160313.pdf&fileName=11UMS0155-4+Rev+01+Mobilya+D%C3%B6%C5%9Femecisi#page=12'];
const webbing=['MYK 11UMS0155-5','https://portal.myk.gov.tr/index.php?dl=Meslek_Standartlari%2F3691%2FSON_TASLAK_PDF_20180925_160317.pdf&fileName=11UMS0155-5+Rev+01+Mobilya+D%C3%B6%C5%9Femecisi#page=17'];
const icons={design:'ruler',cut:'drawingView',verify:'details',drill:'modelTree',frame:'sofaFrame',support:'shelf',test:'modelTree',foam:'comfort',padding:'capsule',cover:'cover',finish:'sofa',inspect:'projectReview',pack:'explode'};

// Each row references this unit's existing geometry. A visual accessory must
// never become a drill operation or a fabricated part on the review route.
export function sofaProcess(design,data,index,lang='ar'){
  const u=design.units[index],unit=data.units[index];
  if(!u||!unit)throw Error('invalidProject');
  const p=data.parts.filter(part=>part.furnitureUnit?.id===unit.id);
  if(!p.length)throw Error('emptyDrawing');
  const rows=fittingRows(design).filter(row=>row.unit===index+1);
  const stages=Object.fromEntries(planSofaLine(p).stations.map(s=>[s.id,s.parts]));
  const guide=Object.fromEntries(sofaProductionGuide(p,lang).map(s=>[s.id,s]));
  const curved=data.model.contour||design.id==='curved',t=k=>text(lang,k),l=sofaLabels(lang);
  const steps=[];
  function add(id,extra={}){
    steps.push({id,icon:icons[id],parts:[],...guide[id],...extra});
  }
  add('design',{source:template});
  if(rows.length)add('verify',{title:t('verify'),description:t('noDrill'),rows});
  if(stages.cut||curved)add('cut',{
    parts:stages.cut||[],source:template,
    ...(!stages.cut?{title:t('layout'),description:t('curve')}:curved?{tip:t('curve')}:{})
  });
  if(guide.drill.parts.length)add('drill');
  add('frame',{parts:stages.frame||[],...(curved?{tip:t('arc')}:{})});
  if(rows.length){
    const tips=[];
    if(rows.some(r=>['relax','head','arm','back'].includes(r.group)||['swivel','slide','table','piston'].includes(r.art)))tips.push(t('motion'));
    if(rows.some(r=>r.group==='tech'))tips.push(t('tech'));
    if(rows.some(r=>r.art==='clip'))tips.push(t('spring'));
    add('test',{title:t('test'),description:t('fit'),tip:tips.join(' '),rows});
  }
  const {band,foam,overlay}=comfortFor(design,index);
  if(stages.deck||stages.webbing)add('support',{parts:[...stages.deck||[],...stages.webbing||[]],
    ...(band.width?{tip:band.label+' · '+band.width+' mm'}:{}),title:l(stages.webbing?'webbing':'plywood'),source:stages.webbing?webbing:template});
  if(stages.foam)add('foam',{tip:l('seatFoam')+' · '+(u.seatFoam-(overlay.id==='none'?0:20))+' mm'+(data.model.contour?' · '+foam.label+(overlay.id==='none'?'':' + '+overlay.label+' (20 mm)'):'')});
  add('padding');
  add('cover',{parts:stages.cover||[],tip:l('fabric')+' · '+l(design.fabric),
    ...(design.fabric==='leather_white'?{description:t('leather'),source:template}:{})});
  add('finish',{parts:stages.hardware||[]});
  add('inspect');
  add('pack',{title:t('pack'),description:t('protect'),parts:p,rows});
  return steps;
}

// Keep only the current CAD session's reviews. No shared account storage,
// no customer data on disk. Revisiting a revision restores its own checks.
const sessions=new WeakMap();
export function processProgress(owner,design){
  if(!sessions.has(owner))sessions.set(owner,new Map());
  const cache=sessions.get(owner),key=JSON.stringify(design);
  const state=cache.get(key)||design.units.map(()=>({step:0,done:new Set()}));
  cache.delete(key);cache.set(key,state);
  if(cache.size>20)cache.delete(cache.keys().next().value);
  return state;
}
function link(title,url){
  const a=el('a','',title+' ↗');
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  return a;
}
export function mountSofaProcess({pane,header,design,data,lang,motion,button,index=0}){
  const l=sofaLabels(lang),t=k=>text(lang,k),state=processProgress(pane.parentElement,design);
  pane.classList.add('ss-process');pane.setAttribute('aria-label',t('title'));
  const title=el('bdi','',data.model.name);
  header.append(title);
  const units=el('div','ss-filters'),body=el('div','sp-body'),rail=el('nav','sp-rail'),area=el('div','sp-content');
  const foot=el('div','ss-kit-foot'),count=el('bdi'),bar=el('progress');
  const prev=button('process-prev','browseBack',()=>select(current.step-1),t('prev'),'ss-icon');
  const next=button('process-next','next',()=>{
    const i=current.step+1<steps.length?current.step+1:steps.findIndex(s=>!current.done.has(s.id));
    if(i===current.step){review.focus();review.scrollIntoView({block:'nearest'});}
    else select(i);
  },l('next'),'ss-primary');
  let current,steps,buttons,review;
  rail.setAttribute('aria-label',t('title'));
  count.setAttribute('role','status');bar.setAttribute('aria-label',t('reviewed'));
  foot.append(prev,count,bar,next);body.append(rail,area);pane.append(header,units,body,foot);
  const selectors=design.units.map((u,i)=>{
    const b=button('process-unit',null,()=>load(i),l('unit')+' '+(i+1)+' · \u2066'+dimensions(u)+'\u2069');
    units.append(b);return b;
  });
  units.hidden=selectors.length<2;
  function update(){
    const done=current.done;
    count.textContent=done.size+' / '+steps.length;bar.max=steps.length;bar.value=done.size;
    const checked=done.has(steps[current.step].id);
    pressed(review,checked);
    review.lastElementChild.textContent=checked?'✓ '+t('reviewed'):t('check');
    review.title=checked?t('hide'):t('check');review.setAttribute('aria-label',review.title);
    buttons.forEach((b,i)=>{
      const complete=done.has(steps[i].id);
      b.lastElementChild.textContent=complete?'✓':String(i+1);
      b.setAttribute('aria-label',steps[i].title+(complete?' · '+t('reviewed'):''));
      b.classList.toggle('is-reviewed',complete);
    });
    prev.disabled=!current.step;
    const last=current.step===steps.length-1,finished=last&&done.size===steps.length;
    const label=last?t(finished?'reviewed':'pending'):l('next');
    next.disabled=finished;next.title=label;next.setAttribute('aria-label',label);next.lastElementChild.textContent=label;
  }
  function select(i){
    if(!steps[i])return;
    current.step=i;
    buttons.forEach((b,k)=>pressed(b,k===i));
    buttons[i].scrollIntoView({inline:'nearest',block:'nearest'});
    const s=steps[i],card=el('article','sp-card');
    card.dataset.stage=s.id;
    const top=el('div','ss-row');
    top.append(el('bdi','',data.model.code+' · '+dimensions(design.units[index],'mm')),el('span','',l('unit')+' '+(index+1)));
    const h=el('h2','',s.title);h.setAttribute('aria-live','polite');
    card.append(top,h,el('p','',s.description));
    if(s.tip)card.append(el('p','sp-tip',s.tip));
    if(s.rows?.length){
      const kit=el('section','sp-kit');kit.append(el('strong','',t('hardware')));
      for(const item of s.rows){
        const row=link(lang==='ar'?item.ar:lang==='tr'?item.tr:item.en,item.url);
        row.prepend(fittingArt(item.art));row.append(el('bdi','',item.code+' / '+item.id+' × '+item.qty));
        kit.append(row);
      }
      card.append(kit);
    }
    if(s.parts.length){
      const details=el('details'),amount=s.parts.reduce((n,p)=>n+p.quantity,0);
      details.append(el('summary','',l('parts')+' · '+amount));
      for(const p of s.parts){
        const row=el('div','ss-row');
        row.append(el('span','',p.name),el('bdi','',p.id+' × '+p.quantity));details.append(row);
      }
      card.append(details);
    }
    if(s.source)card.append(link(s.source===template||s.source===webbing?t('guide')+' · '+s.source[0]:s.source[0],s.source[1]));
    review=button('process-review',null,()=>{
      const done=current.done;
      if(done.has(s.id))done.delete(s.id);else done.add(s.id);
      update();motion.feedback(review.lastElementChild);
    },t('check'));
    card.append(review,el('small','ss-note',t('session')));
    area.replaceChildren(card);area.scrollTop=0;update();motion.enter(card,9);
  }
  function load(i){
    index=i;current=state[i];steps=sofaProcess(design,data,i,lang);
    selectors.forEach((b,j)=>pressed(b,i===j));
    if(!units.hidden){motion.mark(selectors[i]);selectors[i].scrollIntoView({block:'nearest',inline:'nearest'});}
    buttons=steps.map((s,k)=>{
      const b=button('process-stage',s.icon,()=>select(k),s.title);
      b.append(el('b'));return b;
    });
    rail.replaceChildren(...buttons);select(current.step);
  }
  motion.bind(pane);load(index);header.querySelector('button').focus({preventScroll:true});
  return scrollProgressButton(area,lang,motion);
}
