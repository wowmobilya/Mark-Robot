import './modules/gallery/exports.js';
import {sofaProductionGuide,guideLabel} from './cad-sofa-production-guide.mjs?v=524';
const locales=['ar','en','tr','fr','ru'];
const copy={
  title:['كتالوج تصنيع الطقم','Set production catalog','Takım üretim kataloğu','Catalogue de fabrication du salon','Производственный каталог комплекта'],
  save:['تنزيل PDF','Download PDF','PDF indir','Télécharger le PDF','Скачать PDF'],
  share:['مشاركة عبر…','Share via…','Paylaş…','Partager via…','Поделиться…'],
  print:['طباعة','Print','Yazdır','Imprimer','Печать'],close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
  parts:['رسومات القطع','Component drawings','Parça çizimleri','Plans des pièces','Чертежи деталей'],
  stock:['قائمة الخامات','Stock schedule','Malzeme listesi','Nomenclature des matières','Ведомость материалов'],
  qty:['العدد','Quantity','Adet','Quantité','Количество'],thick:['السماكة','Thickness','Kalınlık','Épaisseur','Толщина'],
  joint:['الوصلات واللاصق','Joints and adhesives','Bağlantılar ve yapıştırıcı','Assemblages et colles','Соединения и клей'],
  none:['غير محدد','Unspecified','Belirtilmedi','Non renseigné','Не указано'],
  prev:['السابقة','Previous','Önceki','Précédente','Назад'],next:['التالية','Next','Sonraki','Suivante','Далее'],
  scale:['المقياس على A4','Scale on A4','A4 ölçekte','Échelle sur A4','Масштаб на A4'],
  datum:['X و Y من أصل رسم القطعة بالملم','X and Y from the drawing origin in mm','X ve Y parça başlangıcından, mm','X et Y depuis l’origine du plan en mm','X и Y от начала чертежа в мм'],
  source:['ملف PDF','PDF viewer','PDF görüntüleyici','Lecteur PDF','Просмотр PDF'],
  issue:['تعذّر تجهيز الملف.','Could not prepare the file.','Dosya hazırlanamadı.','La préparation du fichier a échoué.','Не удалось подготовить файл.'],
  ready:['الملف جاهز','File ready','Dosya hazır','Fichier prêt','Файл готов'],
  preparing:['جارٍ تجهيز الصفحات…','Preparing pages…','Sayfalar hazırlanıyor…','Préparation des pages…','Подготовка страниц…'],
  stockArea:['صافي المساحة','Net area','Net alan','Surface nette','Чистая площадь'],
  materials:['تقرير الخامات','Materials report','Malzeme raporu','Rapport des matières','Отчёт по материалам'],
  textiles:['جدول تنجيد ARC 01','ARC 01 upholstery schedule','ARC 01 döşeme çizelgesi','Fiche de garniture ARC 01','Ведомость обивки ARC 01'],
  textileScope:['تسري خامة القطعة على جميع أوجهها ما عدا الأوجه التي لها تعيين خاص.','The whole-panel fabric applies except where a face has its own assignment.','Parça kumaşı, ayrı bir atama yapılan yüzler dışında tüm yüzlerde geçerlidir.','Le tissu de la pièce s’applique sauf sur les faces ayant leur propre affectation.','Ткань детали применяется ко всем сторонам, кроме сторон с отдельным назначением.'],
  textileSupplier:['الرموز تخص مكتبة المعاينة. قبل الشراء طابق اللون بعينة فعلية، وثبّت كود المورد وعرض الرول وتكرار النقشة واتجاه الوبر وسماحات الخياطة. يعتمد المتر المطلوب على باترونات القص وتوزيعها على الرول.','IDs refer to preview swatches. Before ordering, approve a physical sample, supplier code, roll width, pattern repeat, nap and seam allowances. Required length depends on cut patterns and roll layout.','Kodlar önizleme numunelerine aittir. Siparişten önce fiziksel numuneyi, tedarikçi kodunu, top enini, desen tekrarını, hav yönünü ve dikiş payını doğrulayın. Metraj kalıpların pastal yerleşimine bağlıdır.','Les codes désignent les échantillons numériques. Avant achat, valider échantillon physique, référence fournisseur, largeur du rouleau, raccord, sens du poil et marges de couture. Le métrage dépend du plan de coupe.','Коды относятся к цифровым образцам. Перед заказом согласуйте физический образец, артикул поставщика, ширину рулона, раппорт, направление ворса и припуски. Метраж определяется раскладкой лекал.'],
  baseTint:['لون الخامة الأصلي','Original swatch color','Orijinal kumaş rengi','Couleur d’origine','Исходный цвет образца'],
  supplier:['مرجع المورّد','Supplier reference','Tedarikçi referansı','Référence fournisseur','Артикул поставщика'],
  rollWidth:['عرض الرول','Roll width','Top eni','Largeur du rouleau','Ширина рулона'],
  wholePart:['القطعة كاملة','Whole part','Parçanın tamamı','Pièce entière','Вся деталь'],
  noAssignments:['لا توجد أقمشة معيّنة في هذا المشروع.','No textile assignments in this project.','Bu projede kumaş ataması yok.','Aucun tissu affecté dans ce projet.','В проекте нет назначенных тканей.'],
  dormant:['تعيين محفوظ لقطعة غير ظاهرة في التجميع الحالي','Stored assignment for a part absent from the current assembly','Mevcut montajda görünmeyen parçanın kayıtlı ataması','Affectation enregistrée pour une pièce absente du montage actuel','Сохранённое назначение детали, отсутствующей в текущей сборке'],
  volume:['صافي الحجم','Net volume','Net hacim','Volume net','Чистый объём'],
  modeled:['عناصر التمثيل والتعليق','Modeled components and suspension','Model parçaları ve süspansiyon','Composants modélisés et suspension','Моделируемые элементы и подвеска'],
  reference:['للمعاينة فقط · يُحدّد تفصيل الورشة قبل القص أو الشراء','Reference geometry only · workshop detailing is required before cutting or purchase','Yalnız referans geometri · kesim veya satın alma öncesi atölye detayı gerekir','Géométrie de référence · définir les détails en atelier avant découpe ou achat','Справочная геометрия · до раскроя или закупки требуется деталировка'],
  allowance:['الكميات صافية. راجع فاقد القص وسماحات القماش وملحقات التثبيت مع المورّد قبل الشراء.','Quantities are net. Confirm cutting waste, fabric allowances and fastening hardware before purchase.','Miktarlar nettir. Siparişten önce fireyi, kumaş paylarını ve bağlantı elemanlarını doğrulayın.','Quantités nettes. Confirmez chutes, marges de tissu et fixations avant achat.','Количество указано нетто. Перед закупкой уточните отходы, припуски ткани и крепёж.'],
  layers:['طبقات الإسفنج بالترتيب','Foam layers in order','Sıralı sünger katları','Couches de mousse dans l’ordre','Слои пены по порядку'],
  drill:['ثقب نافذ','Through bore','Geçme delik','Trou débouchant','Сквозное отверстие'],
  dowel:['وتد','Dowel','Kavela','Tourillon','Шкант'],bolt:['برغي نافذ','Bolt','Cıvata','Boulon','Болт'],
  adhesive:['لصق سطحي','Bonded joint','Yapıştırma bağlantısı','Assemblage collé','Клеевое соединение'],
  minifix:['ميني فيكس','Minifix','Minifix','Minifix','Минификс'],zamak:['زاماك','Zamak','Zamak','Zamak','ЦАМ'],
  hardware:['عدد الوصلات الميكانيكية','Mechanical joint count','Mekanik bağlantı sayısı','Nombre de liaisons mécaniques','Количество механических соединений'],
  area:['سطح اللصق','Bond area','Yapışma alanı','Surface encollée','Площадь склейки'],
  spread:['معدل الفرد','Spread rate','Sarfiyat','Grammage','Расход'],
  sides:['أوجه مطلية','Coated faces','Kaplanan yüzler','Faces encollées','Покрытые стороны'],
  open:['الزمن المفتوح','Open time','Açık süre','Temps ouvert','Открытая выдержка'],clamp:['زمن الكبس','Clamp time','Pres süresi','Temps de serrage','Время зажима']
};
const tr=(key,lang)=>copy[key][Math.max(0,locales.indexOf(lang))];
const pxPerMm=900/210,svgNS='http://www.w3.org/2000/svg';
const make=(doc,name,text)=>{const n=doc.createElement(name);if(text!==undefined)n.textContent=text;return n;};
function svgNode(doc,name,attrs){const n=doc.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
const font=(size,bold)=>[bold?'bold':'normal',size+'px','Arial, sans-serif'].join(' ');

export function catalogPages(project,lang,core,mode='catalog',textileRows){
  const measure=document.createElement('canvas').getContext('2d'),pages=[],rtl=lang==='ar',left=54,right=846;
  const f=new Intl.NumberFormat(lang,{maximumFractionDigits:3}),n=v=>f.format(v),fmt=s=>rtl?'\u2066'+s+'\u2069':s;
  let page,y;
  function start(){
    page=[];pages.push(page);y=98;
    page.push({text:tr(mode==='catalog'?'title':mode,lang),size:29,bold:true,x:rtl?right:left,y:55,rtl},
      {text:n(pages.length),size:18,x:450,y:1235,center:true});
  }
  function room(height){if(y+height>1190)start();}
  function para(value,bold=false,size=22){
    measure.font=font(size,bold);
    function line(v){room(size+9);page.push({text:v,size,bold,rtl,x:rtl?right:left,y:y+size});y+=size+9;}
    let row='';
    for(const word of String(value).split(/\s+/u)){
      if(row&&measure.measureText(row+' '+word).width>right-left){line(row);row='';}
      if(row)row+=' ';
      for(const ch of word){if(row&&measure.measureText(row+ch).width>right-left){line(row);row='';}row+=ch;}
    }
    if(row)line(row);
  }
  function heading(value){room(90);y+=10;para(value,true,26);}
  start();heading(project.name);
  if(mode==='textiles'){
    para(tr('textileScope',lang),false,19);para(tr('textileSupplier',lang),false,19);
    if(!textileRows.length)para(tr('noAssignments',lang));
    for(const row of textileRows){
      room(130);heading(row.node+' · '+row.faceLabel);
      para(row.fabricName+' · '+fmt(row.fabric),false,20);
      if(row.tint){
        const hex=row.tint.toUpperCase(),swatchX=rtl?left:right-32;
        page.push({swatch:hex,x:swatchX,y:y+4});para(fmt(hex),false,18);
      }else para(tr('baseTint',lang),false,18);
      if(row.stock){
        const {brand,collection,code,widthCm}=row.stock;
        para(tr('supplier',lang)+' · '+fmt([brand,collection,code].join(' / '))+
          (widthCm?' · '+tr('rollWidth',lang)+' '+fmt(n(widthCm)+' cm'):''),false,18);
      }
      if(row.dormant)para(tr('dormant',lang),false,16);
    }
    return pages;
  }
  const unitNames=new Map(project.parts.filter(p=>p.furnitureUnit).map(p=>[p.furnitureUnit.id,p.furnitureUnit.name]));
  if(unitNames.size)para([...unitNames.values()].join(' · '));
  if(mode!=='materials')for(const [i,stage] of sofaProductionGuide(project.parts,lang,project.joints).entries()){
    heading(n(i+1)+' · '+stage.title);para(stage.description);
    if(!stage.parts.length)para(guideLabel('operation',lang),false,18);
    if(stage.source)para(stage.source[0]+' · '+stage.source[1],false,15);
  }
  if(mode!=='materials')start();heading(tr('stock',lang));
  const stocks=new Map();
  for(const p of project.parts){
    if(p.fabrication===false)continue;
    const material=p.material||p.finish||tr('none',lang),key=JSON.stringify([material,p.thickness??null]);
    const g=stocks.get(key)||{material,t:p.thickness,qty:0,mm2:0};
    g.qty+=p.quantity;g.mm2+=core.area(p)*p.quantity;stocks.set(key,g);
  }
  for(const g of stocks.values())para(g.material+' · '+tr('thick',lang)+' '+(g.t?n(g.t)+' mm':'—')+' · ×'+n(g.qty)+' · '+tr('stockArea',lang)+' '+n(g.mm2/1e6)+' m²'+(g.t?' · '+tr('volume',lang)+' '+n(g.mm2*g.t/1e9)+' m³':''));
  para(tr('allowance',lang),false,18);
  if(mode==='materials'){
    const visual=project.parts.filter(p=>p.fabrication===false);
    if(visual.length){heading(tr('modeled',lang));para(tr('reference',lang),false,18);}
    for(const p of visual)para(p.name+' · '+(p.material||p.finish||tr('none',lang))+' · ×'+n(p.quantity),false,19);
    const layered=project.parts.filter(p=>p.foamLayers?.length);
    if(layered.length)heading(tr('layers',lang));
    for(const p of layered)for(const [i,l] of p.foamLayers.entries()){
      para(p.name+' · '+n(i+1)+' · '+l.material+' · '+n(l.thickness)+' mm · ×'+n(p.quantity),false,19);
    }
  }
  heading(tr('joint',lang));
  const byId=new Map(project.parts.map(p=>[p.id,p]));
  if(!project.joints?.length)para(tr('none',lang));
  for(const j of project.joints||[]){
    const endpoints=j.ends.map(e=>(byId.get(e.partId)?.name||e.partId)+' '+fmt('('+e.local.map(n).join(', ')+') mm'));
    para((copy[j.type]?tr(j.type,lang):j.type)+' · '+endpoints.join(' ↔ '),true);
    const a=j.adhesive;if(!a){para(guideLabel('noGlue',lang));continue;}
    para(a.type.toUpperCase()+' · '+tr('area',lang)+' '+n(a.areaCm2)+' cm² · '+tr('spread',lang)+' '+n(a.spreadGm2)+' g/m² · '+tr('sides',lang)+' '+n(a.sides));
    para(guideLabel('glue',lang)+' '+n(a.areaCm2*a.spreadGm2*a.sides/10000)+' g');
    for(const [key,prop] of [['open','openMinutes'],['clamp','clampMinutes']])if(a[prop]!==undefined)para(tr(key,lang)+' '+n(a[prop])+' min');
  }
  const hardware=new Map();
  for(const j of project.joints||[])if(j.type!=='adhesive')hardware.set(j.type,(hardware.get(j.type)||0)+1);
  if(hardware.size){heading(tr('hardware',lang));for(const [type,qty] of hardware)para((copy[type]?tr(type,lang):type)+' · ×'+n(qty));}
  const totals=new Map();
  for(const j of project.joints||[])if(j.adhesive){const a=j.adhesive;totals.set(a.type,(totals.get(a.type)||0)+a.areaCm2*a.spreadGm2*a.sides/10000);}
  if(totals.size){heading(guideLabel('glue',lang));for(const [type,g] of totals)para(type.toUpperCase()+' · '+n(g)+' g');}
  if(mode==='materials')return pages;
  start();heading(tr('parts',lang));para(tr('datum',lang),false,18);
  for(const p of project.parts){
    room(250);const {width:w,height:h}=core.size(p);
    heading(p.name+' · '+p.id);
    if(p.fabrication===false)para(tr('reference',lang),false,17);
    para(fmt(n(w)+' × '+n(h)+' mm')+' · '+tr('thick',lang)+' '+(p.thickness?n(p.thickness)+' mm':'—')+' · ×'+n(p.quantity)+' · '+(p.material||p.finish||tr('none',lang)),false,20);
    const ratio=Math.max(1,Math.ceil(Math.max(w*pxPerMm/760,h*pxPerMm/100))),s=pxPerMm/ratio;
    const x=450-w*s/2,base=y+112;
    page.push({points:core.partVertices(p).map(([u,v])=>[x+u*s,base-v*s]),
      holes:(p.holes||[]).map(h=>[x+h.x*s,base-h.y*s,h.diameter*s/2])});y+=126;
    para(tr('scale',lang)+' '+fmt('1:'+n(ratio)),false,17);
    for(const [index,hole] of (p.holes||[]).entries())para(fmt('#'+n(index+1)+'   X '+n(hole.x)+'   Y '+n(hole.y)+'   Ø '+n(hole.diameter)+' mm')+' · '+(copy[hole.kind]?tr(hole.kind,lang):hole.kind),false,18);
    if(p.foamLayers?.length){para(tr('layers',lang),true,18);for(const [i,l] of p.foamLayers.entries())para(n(i+1)+' · '+l.material+' · '+n(l.thickness)+' mm',false,18);}
  }
  return pages;
}

function paintPage(ctx,items){
  ctx.fillStyle='#fff';ctx.fillRect(0,0,900,1273);
  for(const c of items){
    if(c.swatch){ctx.strokeStyle='#516572';ctx.fillStyle=c.swatch;ctx.fillRect(c.x,c.y,32,18);ctx.strokeRect(c.x,c.y,32,18);continue;}
    if(c.text!==undefined){
      ctx.font=font(c.size,c.bold);ctx.direction=c.rtl?'rtl':'ltr';ctx.textAlign=c.center?'center':c.rtl?'right':'left';
      ctx.fillStyle=c.bold?'#24505f':'#243742';ctx.fillText(c.text,c.x,c.y);continue;
    }
    ctx.strokeStyle='#315763';ctx.fillStyle='#e0eceb';ctx.lineWidth=1.4;
    ctx.beginPath();c.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.stroke();
    for(const [x,y,r] of c.holes){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.stroke();}
  }
}
function vectorPage(doc,items){
  const svg=svgNode(doc,'svg',{viewBox:'0 0 900 1273',role:'img',style:'width:100%;display:block;background:white;color:#243742'});
  for(const c of items){
    if(c.swatch){svg.append(svgNode(doc,'rect',{x:c.x,y:c.y,width:32,height:18,fill:c.swatch,stroke:'#516572'}));continue;}
    if(c.text!==undefined){
      const text=svgNode(doc,'text',{x:c.x,y:c.y,'text-anchor':c.center?'middle':'start',direction:c.rtl?'rtl':'ltr','font-family':'Arial, sans-serif','font-size':c.size,'font-weight':c.bold?'bold':'normal',fill:c.bold?'#24505f':'#243742'});
      text.textContent=c.text;svg.append(text);
    }else{
      svg.append(svgNode(doc,'polygon',{points:c.points.map(p=>p.join(',')).join(' '),fill:'#e0eceb',stroke:'#315763','stroke-width':1.4}));
      for(const [cx,cy,r] of c.holes)svg.append(svgNode(doc,'circle',{cx,cy,r,fill:'white',stroke:'#315763','stroke-width':1.4}));
    }
  }
  return svg;
}
export async function createSofaProductionFile(pages,name,lang,active=()=>true){
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=1273;
  const ctx=canvas.getContext('2d'),jpegs=[];
  for(const page of pages){
    if(!active())return null;
    paintPage(ctx,page);
    const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.90));if(!blob)throw Error('PDF_PAGE_FAILED');
    jpegs.push(await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);}));
  }
  if(!active())return null;
  const pdf=window.WFGalleryExports.pdfBlob(jpegs);
  return new File([pdf],window.WFGalleryExports.safeName(name)+'-'+lang+'.pdf',{type:'application/pdf'});
}

export async function openArcTextilePdf(options){
  const [{fabricAssignments},{fabrics},{fabricRegionLabel},{supplierColor}]=await Promise.all([
    import('./modules/cad/arc-fabric-assignments.mjs?v=524'),import('./mark-designer/web/fabric-catalog.mjs?v=524'),
    import('./mark-designer/web/fabric-regions.mjs?v=524'),import('./mark-designer/web/fabric-suppliers.mjs?v=524')
  ]);
  const project=options.project,byId=new Map(fabrics.map(f=>[f.id,f])),rows=fabricAssignments(project.upholstery).upholstery||[];
  const textileRows=lang=>rows.map(row=>{
    const pillow=Number(row.node.match(/^Throw pillow ([1-4])$/)?.[1]),side=pillow%2===1?['U02','U04']:['U03','U05'];
    const dormant=Boolean(project.edits?.[row.node]?.hidden||pillow&&(pillow>(project.throwPillows?.count||0)||side.some(id=>project.edits?.[id]?.hidden)));
    return {...row,dormant,stock:row.supplier?supplierColor(row.supplier):null,fabricName:byId.get(row.fabric).names[lang],
      faceLabel:row.face==='all'?tr('wholePart',lang):fabricRegionLabel(row.face,lang)};
  });
  return openSofaProductionPdf({...options,mode:'textiles',textileRows});
}

export function openSofaProductionPdf({project,lang='ar',core,host=document.body,active=()=>true,mode:initial='catalog',textileRows}){
  if(!active())return;
  const doc=host.ownerDocument,dialog=make(doc,'dialog');dialog.className='cad-sheet-dialog cad-production-pdf';dialog.dataset.productionPdf='';
  dialog.style.cssText='position:fixed;inset:0;margin:auto;width:min(52rem,96vw);max-height:94dvh;overflow:auto;padding:14px;border:1px solid #b9ccd0;border-radius:16px;background:white;color:#203846';
  const head=make(doc,'header'),title=make(doc,'h2'),close=make(doc,'button'),languages=make(doc,'div'),mode=make(doc,'select');
  const controls=make(doc,'div'),prev=make(doc,'button'),next=make(doc,'button'),counter=make(doc,'output');
  const image=make(doc,'div'),actions=make(doc,'div'),save=make(doc,'button'),share=make(doc,'button'),print=make(doc,'button');
  const actual=make(doc,'details'),cap=make(doc,'summary'),status=make(doc,'p');
  for(const bar of [head,controls,actions])bar.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-block:5px';
  head.style.justifyContent='space-between';image.style.cssText='max-height:50dvh;overflow:auto;border:1px solid #c5d6d7;background:#fff';
  for(const b of [close,prev,next,save,share,print]){b.type='button';b.className='cad-button';}
  save.classList.add('cad-primary');save.dataset.productionDownload='';share.dataset.productionShare='';status.setAttribute('role','status');
  mode.dataset.productionReport='';
  const reportKinds=textileRows?['textiles']:['catalog','materials'];
  for(const kind of reportKinds){const option=make(doc,'option');option.value=kind;mode.append(option);}
  mode.value=initial;mode.hidden=reportKinds.length===1;
  image.dataset.productionPage='';actual.append(cap);controls.append(prev,counter,next);actions.append(save,share,print);
  head.append(title,close);dialog.append(head,languages,mode,controls,image,actions,status,actual);host.append(dialog);
  const native=make(doc,'select');for(const [i,l] of locales.entries())native.add(new Option(['العربية','English','Türkçe','Français','Русский'][i],l));
  native.value=lang;native.setAttribute('aria-label','Language');languages.append(native);
  let file=null,url=null,pages=[],index=0,revision=0,deadline,printFrame=null;
  const valid=()=>dialog.open&&active();
  function clearFile(){
    actual.open=false;actual.querySelector('iframe')?.remove();
    if(url)URL.revokeObjectURL(url);url=null;file=null;
  }
  function showPage(){
    if(!pages.length)return;
    const picture=vectorPage(doc,pages[index]);picture.setAttribute('aria-label',title.textContent+' · '+(index+1));
    image.replaceChildren(picture);image.scrollTop=0;counter.textContent=(index+1)+' / '+pages.length;
    prev.disabled=index===0;next.disabled=index+1===pages.length;
  }
  async function refresh(){
    const task=++revision;clearFile();save.disabled=true;share.hidden=true;actual.hidden=true;
    dialog.lang=lang;dialog.dir=lang==='ar'?'rtl':'ltr';
    for(const option of mode.options)option.textContent=tr(option.value==='catalog'?'title':option.value,lang);
    title.textContent=mode.selectedOptions[0].textContent;
    dialog.setAttribute('aria-label',title.textContent);mode.setAttribute('aria-label',title.textContent);
    close.textContent=tr('close',lang);prev.textContent=tr('prev',lang);next.textContent=tr('next',lang);
    save.textContent=tr('save',lang);share.textContent=tr('share',lang);print.textContent=tr('print',lang);cap.textContent=tr('source',lang);
    status.textContent=tr('preparing',lang);index=0;
    try{
      pages=catalogPages(project,lang,core,mode.value,textileRows?.(lang));showPage();
      const current=()=>valid()&&task===revision;
      const result=await createSofaProductionFile(pages,project.name+'-'+mode.value,lang,current);
      if(!result||!current())return;
      file=result;url=URL.createObjectURL(file);save.disabled=false;actual.hidden=false;
      try{share.hidden=!(typeof navigator.share==='function'&&navigator.canShare?.({files:[file]}));}catch{share.hidden=true;}
      status.textContent=tr('ready',lang);
    }catch{if(task===revision&&valid())status.textContent=tr('issue',lang);}
  }
  const setLanguage=l=>{if(!valid()||!locales.includes(l)||l===lang)return;lang=l;native.value=l;void refresh();};
  native.onchange=()=>setLanguage(native.value);
  import('./cad-export-language.mjs?v=524').then(({mountExportLanguage})=>{
    if(!valid())return;languages.replaceChildren();mountExportLanguage(languages,lang,setLanguage);
  }).catch(()=>{});
  actual.ontoggle=()=>{
    if(!actual.open||!valid()||!url){actual.querySelector('iframe')?.remove();return;}
    if(actual.querySelector('iframe'))return;
    const f=make(doc,'iframe');f.title=tr('source',lang);f.style.cssText='width:100%;height:50dvh;border:0';f.src=url;actual.append(f);
  };
  close.onclick=()=>dialog.close();prev.onclick=()=>{if(valid()&&index>0){index--;showPage();}};
  next.onclick=()=>{if(valid()&&index+1<pages.length){index++;showPage();}};
  mode.onchange=()=>{if(valid())void refresh();};
  save.onclick=()=>{if(valid()&&file)window.WFGalleryExports.linkDownload(file,file.name);};
  share.onclick=async()=>{
    const current=file;if(!valid()||!current)return;
    try{await navigator.share({files:[current],title:title.textContent});}
    catch(e){if(e.name!=='AbortError'&&valid()&&file===current)status.textContent=tr('issue',lang);}
  };
  print.onclick=()=>{
    if(!valid()||!pages.length)return;
    printFrame?.remove();const f=make(doc,'iframe');printFrame=f;
    f.title=title.textContent;f.style.cssText='position:fixed;width:1px;height:1px;border:0;opacity:0;pointer-events:none';dialog.append(f);
    const d=f.contentDocument,style=make(d,'style');style.textContent='@page{size:A4;margin:0}html,body{margin:0}svg{display:block;width:210mm!important;height:297mm;break-after:page}svg:last-child{break-after:auto}';
    d.head.append(style);d.title=project.name+'-'+lang;d.documentElement.lang=lang;
    for(const p of pages)d.body.append(vectorPage(d,p));
    f.contentWindow.addEventListener('afterprint',()=>{f.remove();if(printFrame===f)printFrame=null;},{once:true});f.contentWindow.focus();f.contentWindow.print();
  };
  dialog.addEventListener('close',()=>{revision++;clearInterval(deadline);clearFile();printFrame?.remove();dialog.remove();},{once:true});
  dialog.showModal();void refresh();
  deadline=setInterval(()=>{if(!active()||!dialog.isConnected){if(dialog.open)dialog.close();else clearInterval(deadline);}},450);
  return dialog;
}
