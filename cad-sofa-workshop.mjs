/* Stage visibility and net material takeoff for the posed solids from MarkCAD's seating generator. */
const phases=['frame','deck','webbing','foam','cover'];
const locales=['en','ar','tr','fr','ru'];
const copy={
  references:["Design references","مراجع التصميم","Tasarım kaynakları","Références de conception","Источники дизайна"],
  booklet:['Assembly booklet','كتيّب التجميع','Montaj kitapçığı','Livret de montage','Сборочная карта'],
  downloadBook:['Download assembly booklet','تنزيل كتيّب التجميع','Montaj kitapçığını indir','Télécharger le livret de montage','Скачать сборочную карту'],
  profile:['Part footprint (mm)','أبعاد مسقط القطعة (مم)','Parça ölçüsü (mm)','Encombrement de la pièce (mm)','Габариты детали (мм)'],
  directions:[
    ['Identify rails and braces by their dimensions and place them in the frame before joining.','طابق أبعاد العوارض والدعامات ورتّبها في الهيكل قبل التثبيت.','Kayıt ve kuşakları ölçülerine göre eşleştirip birleştirmeden önce yerleştirin.','Repérez traverses et renforts par leurs cotes avant assemblage.','Разложите перемычки и распорки каркаса по указанным размерам перед соединением.'],
    ['Position the support panels on the assembled frame and check their bearing surfaces.','ضع ألواح الدعم على الهيكل المجمّع وتحقّق من مواضع ارتكازها.','Destek panellerini iskelete yerleştirin ve oturma yüzeylerini kontrol edin.','Posez les panneaux de support et vérifiez leurs appuis.','Разместите опорные панели на собранном каркасе и проверьте опоры.'],
    ['Check strip spacing on the seat frame. Net lengths exclude fastening allowances.','تحقّق من تباعد الأشرطة على الهيكل. الأطوال الصافية لا تشمل بدل التثبيت.','Şerit aralıklarını kontrol edin. Net boylara bağlantı payları dahil değildir.','Vérifiez l’espacement des sangles. Les longueurs nettes excluent les réserves de fixation.','Проверьте шаг лент. Чистая длина указана без припусков на крепление.'],
    ['Match the seat and back foam blanks to the model. Verify fit before covering.','طابق قصّات إسفنج المقعد والظهر مع الموديل وجرّب تركيبها قبل التلبيس.','Oturum ve sırt süngerlerini modele göre kontrol edip kaplamadan önce deneyin.','Vérifiez les mousses d’assise et de dossier avant garnissage.','Сверьте заготовки наполнителя сиденья и спинки до обивки.'],
    ['Test the cover on the cushions. Include seam allowances and pattern repeat when laying out the fabric.','جرّب الغطاء على الوسائد وأضف بدل الخياطة وتكرار النقشة عند فرش القماش.','Kılıfı minderlerde deneyin. Kumaşı sererken dikiş ve desen paylarını ekleyin.','Essayez la housse et prévoyez les marges de couture et les raccords de motifs.','Примерьте чехол и учтите припуски на швы и совмещение рисунка.']
  ],
  stages:['Manufacturing stages','مراحل التصنيع','Üretim aşamaları','Étapes de fabrication','Этапы изготовления'],
  frame:['Assemble the frame','تجميع الهيكل','İskeleti birleştir','Assembler le cadre','Сборка каркаса'],
  deck:['Fit support panels','تركيب ألواح الدعم','Destek panellerini tak','Poser les panneaux de support','Монтаж опорных панелей'],
  webbing:['Elastic seat webbing','أشرطة المقعد المطاطية','Elastik koltuk kolonları','Sangles élastiques d’assise','Эластичные ленты сиденья'],
  foam:['Shape the cushions','قصّ إسفنج الوسائد','Minder süngerini kes','Découper les mousses','Раскрой наполнителя'],
  cover:['Fit the upholstery','تركيب التنجيد','Döşemeyi kapla','Poser le revêtement','Установка обивки'],
  isolate:['Show only this layer','عرض هذه الطبقة فقط','Yalnız bu katmanı göster','Isoler cette couche','Только этот слой'],
  cnc:['CNC profiles for this stage','مخططات CNC لهذه المرحلة','Bu aşamanın CNC profilleri','Profils CNC de cette étape','Контуры ЧПУ для этапа'],
  nest:['Nest complete sets on stock sheets','توزيع الأطقم الكاملة على الألواح','Tam takımları levhalara yerleştir','Imbriquer des ensembles complets sur panneaux','Разложить комплекты по листам'],
  stock:['Stock and thickness','الخامة والسماكة','Malzeme ve kalınlık','Matériau et épaisseur','Материал и толщина'],
  allStock:['All stock sizes','جميع الخامات والسماكات','Tüm malzeme ölçüleri','Tous les matériaux','Все заготовки'],
  exportDxf:['Download DXF outlines (mm)','تنزيل حدود القطع بصيغة DXF (مم)','DXF konturlarını indir (mm)','Télécharger les contours DXF (mm)','Скачать контуры DXF (мм)'],
  cncNote:['One closed profile per physical part, spaced apart in millimetres. Set up nesting, tools and G-code in your CAM software.','محيط مغلق لكل قطعة فعلية مع تباعد بالملليمتر. اضبط توزيع القص والأدوات وبرنامج G-code في برنامج CAM.','Her fiziksel parça için milimetre cinsinden aralıklı kapalı bir kontur. Yerleşimi, takımları ve G kodunu CAM yazılımında hazırlayın.','Un contour fermé par pièce physique, avec espacement en millimètres. Préparez l’imbrication, les outils et le G-code dans votre logiciel FAO.','Для каждой детали создаётся замкнутый контур с промежутком в миллиметрах. Подготовьте раскладку, инструмент и G-код в CAM.'],
  rigidStages:['Select the frame or support-panel stage for rigid cutting profiles.','اختر مرحلة الهيكل أو ألواح الدعم لعرض حدود قص القطع الصلبة.','Sert parça profilleri için iskelet veya destek paneli aşamasını seçin.','Choisissez le cadre ou les panneaux pour obtenir les profils de découpe des pièces rigides.','Выберите этап каркаса или опорных панелей для раскроя жёстких деталей.'],
  cncError:['Could not prepare the outlines for this stock.','تعذّر إعداد حدود القطع لهذه الخامة.','Bu malzeme için konturlar hazırlanamadı.','Impossible de préparer les contours de ce matériau.','Не удалось подготовить контуры для этого материала.'],
  quantities:['Materials for the full assembly','مواد التجميع الكامل','Tüm takımın malzemeleri','Matériaux de l’ensemble','Материалы всего комплекта'],
  parts:['Components','مكونات','Parçalar','Composants','Детали'],
  material:['Material','الخامة','Malzeme','Matériau','Материал'],
  net:['Net quantity','الكمية الصافية','Net miktar','Quantité nette','Чистое количество'],
  price:['Unit price','سعر الوحدة','Birim fiyat','Prix unitaire','Цена за единицу'],
  currency:['Pricing currency','عملة التسعير','Fiyat para birimi','Devise des prix','Валюта цен'],
  costs:['Estimate material cost','تقدير تكلفة الخامات','Malzeme maliyetini hesapla','Chiffrer les matériaux','Оценить стоимость материалов'],
  foamMaterial:['Cushion foam','إسفنج الوسائد','Minder süngeri','Mousse de coussin','Поролон подушек'],
  fabric:['Upholstery fabric','قماش التنجيد','Döşemelik kumaş','Tissu de revêtement','Обивочная ткань'],
  total:['Estimated material total','إجمالي تكلفة الخامات التقديرية','Tahmini malzeme toplamı','Coût total estimé des matériaux','Оценка общей стоимости материалов'],
  subtotal:['Subtotal of priced materials','المجموع الجزئي للخامات المسعّرة','Fiyatı girilen malzemelerin ara toplamı','Sous-total des matériaux chiffrés','Подытог по указанным ценам'],
  noRates:['Enter a unit price to estimate cost.','أدخل سعر وحدة لحساب التكلفة.','Maliyeti hesaplamak için birim fiyat girin.','Saisissez un prix unitaire pour estimer le coût.','Укажите цену за единицу для расчёта стоимости.'],
  invalidRate:['Enter a valid nonnegative price.','أدخل سعراً صالحاً لا يقل عن صفر.','Sıfır veya pozitif bir fiyat girin.','Saisissez un prix positif ou nul.','Введите корректную неотрицательную цену.'],
  empty:['Enter valid dimensions to see the assembly.','أدخل أبعاداً صالحة لعرض التجميع.','Takımı görmek için geçerli ölçüleri girin.','Saisissez des dimensions valides pour afficher l’ensemble.','Введите корректные размеры для просмотра сборки.'],
  allowance:['Fabric uses the closed surfaces of the cushions and arms. Add seam, cutting and pattern allowances before ordering.','يُقدّر القماش من مساحة أسطح الوسائد والأذرع كاملة. أضف بدلات الخياطة والقص ومطابقة النقشة قبل الطلب.','Kumaş, minderlerin ve kolların tüm yüzeylerinden hesaplanır. Siparişten önce dikiş, kesim ve desen paylarını ekleyin.','Le tissu couvre toutes les faces des coussins et accoudoirs. Ajoutez les marges de couture, de coupe et de raccord avant de commander.','Расход ткани рассчитан по всем граням подушек и подлокотников. Перед заказом добавьте припуски на швы, раскрой и совмещение рисунка.'],
  scope:['Net model quantities. Add stock waste, fittings, labour and taxes separately.','الكميات صافية من النموذج. أضف هدر الخامات والإكسسوارات وأجور العمل والضرائب بصورة منفصلة.','Miktarlar net model ölçüleridir. Fire, bağlantı elemanları, işçilik ve vergileri ayrıca ekleyin.','Quantités nettes du modèle. Ajoutez séparément les chutes, la quincaillerie, la main-d’œuvre et les taxes.','Указан чистый расход по модели. Отдельно учтите отходы, фурнитуру, труд и налоги.'],
  preview:['For a material and lighting preview, add the assembly to 3D and open Materials and lighting.','لمعاينة الخامات والإضاءة، أضف التجميع إلى العرض الثلاثي ثم افتح «الخامات والإضاءة».','Malzeme ve ışık önizlemesi için takımı 3B’ye ekleyip Malzeme ve ışık görünümünü açın.','Pour prévisualiser les matériaux et l’éclairage, ajoutez l’ensemble en 3D et ouvrez Matières et éclairage.','Для просмотра материалов и освещения добавьте сборку в 3D и откройте «Материалы и освещение».']
};

function stageOf(part){
  if(part.finish==='webbing')return 'webbing';
  if(part.finish==='foam')return 'foam';
  if(part.fabrication===false)return 'cover';
  if(/(?:^|-)(?:seatDeck|back|tableTop|tableShelf)(?:-|$)/.test(part.id))return 'deck';
  return 'frame';
}

function perimeter(part,core){
  if(part.type==='circle')return Math.PI*part.diameter;
  if(part.type==='outline'){
    const points=core.partVertices(part);
    return points.reduce((length,[x,y],i)=>{
      const [nextX,nextY]=points[(i+1)%points.length];
      return length+Math.hypot(nextX-x,nextY-y);
    },0);
  }
  const radius=part.type==='rounded'?part.radius:0;
  return 2*(part.width+part.height)-(8-2*Math.PI)*radius;
}

/** Area is in mm² in MarkCAD. Each unit here also identifies its rate input. */
export function sofaTakeoff(parts,core){
  const layers=Object.fromEntries(phases.map(phase=>[phase,[]])),rows=new Map();
  function add(key,material,unit,quantity,count,gauge,stripWidth){
    const row=rows.get(key)||{key,material,unit,amount:0,count:0,gauge,...(stripWidth?{stripWidth}:{})};
    row.amount+=quantity;row.count+=count;rows.set(key,row);
  }
  for(const part of parts){
    const phase=stageOf(part),count=part.quantity,area=core.area(part);
    layers[phase].push(part);
    if(phase==='webbing'){
      const width=Math.min(part.width,part.height),length=Math.max(part.width,part.height);
      const stock='webbing:'+JSON.stringify([part.material,width,part.thickness]);
      add(stock,part.material,'m',length*count/1000,count,part.thickness,width);
    }else if(phase==='cover'||phase==='foam'){
      const surface=2*area+perimeter(part,core)*part.thickness;
      add('fabric','fabric','m²',surface*count/1e6,count);
      if(phase==='foam')add('foam:'+part.thickness,'foamMaterial','L',area*part.thickness*count/1e6,count,part.thickness);
    }else if(part.finish==='plywood'){
      add('plywood:'+part.thickness,part.material,'m²',area*count/1e6,count,part.thickness);
    }else{
      add('timber:'+part.finish,part.material,'m³',area*part.thickness*count/1e9,count);
    }
  }
  // Covers are estimates on existing solids. Their visible layer also includes the cushion surfaces.
  const covers=layers.cover.length||layers.foam.length;
  const stages=phases.filter(phase=>phase==='cover'?covers:layers[phase].length);
  return {rows:[...rows.values()],stages,layers};
}

export function stageParts(model,stage,isolated=false){
  if(!model.stages.includes(stage))return [];
  if(isolated)return stage==='cover'?[...model.layers.foam,...model.layers.cover]:model.layers[stage].slice();
  return phases.slice(0,phases.indexOf(stage)+1).flatMap(phase=>model.layers[phase]);
}

function rigidStocks(model,stage){
  const stocks=new Map();
  if(stage!=='frame'&&stage!=='deck')return stocks;
  for(const part of model.layers[stage]){
    if(part.fabrication===false||part.finish==='foam')continue;
    const key=JSON.stringify([part.finish,part.material,part.thickness]);
    if(!stocks.has(key))stocks.set(key,[]);
    stocks.get(key).push(part);
  }
  return stocks;
}

/** CAM profiles preserve original outlines. Layout is an unbounded drawing, independent of a stock sheet or cutter. */
export function stageCutProject(model,stage,core,stock='*'){
  const project=core.emptyProject('MarkCAD '+stage),stocks=rigidStocks(model,stage);
  const batches=[...stocks].filter(([key])=>stock==='*'||key===stock).map(([,parts])=>parts);
  if(!batches.length)throw Error('emptyDrawing');
  const count=batches.flat().reduce((total,part)=>total+part.quantity,0);
  if(count>core.limits.parts)throw Error('tooLarge');
  const gap=20,rowWidth=Math.max(2400,...batches.flat().map(part=>core.size(part).width));
  let y=0;
  for(const batch of batches){
    let x=0,rowHeight=0;
    for(const part of batch){
      const {width,height}=core.size(part);
      for(let n=0;n<part.quantity;n++){
        if(x&&x+width>rowWidth){x=0;y+=rowHeight+gap;rowHeight=0;}
        const {pose,...outline}=part;
        project.parts.push({...outline,id:'cut-'+(project.parts.length+1),quantity:1,x,y});
        x+=width+gap;rowHeight=Math.max(rowHeight,height);
      }
    }
    y+=rowHeight+gap;
  }
  return project;
}

export function sofaCost(rows,rates){
  let total=0,priced=0;
  for(const row of rows){
    const rate=rates.get(row.key);
    if(rate==null||rate==='')continue;
    if(!Number.isFinite(rate)||rate<0||!Number.isFinite(total+rate*row.amount))return {invalid:true,priced,total:null,complete:false};
    total+=rate*row.amount;priced++;
  }
  return {invalid:false,priced,total:priced?total:null,complete:priced>0&&priced===rows.length};
}

export function createSofaWorkshop({document,core,lang,onStage,onNest,references=()=>[]}){
  const language=()=>{const code=typeof lang==='function'?lang():lang;return locales.includes(code)?code:'en';};
  const t=key=>copy[key][locales.indexOf(language())];
  const el=(tag,cls='',text='')=>{
    const node=document.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node;
  };
  const element=el('section','cad-sofa-workshop'),empty=el('p','cad-muted'),content=el('div','cad-workshop-content');
  const heading=el('h4'),stageList=el('ol','cad-workshop-stages'),isolateLabel=el('label','cad-workshop-isolate');
  const isolate=el('input'),isolateText=el('span'),componentCount=el('output','cad-muted');
  isolate.type='checkbox';isolateLabel.append(isolate,isolateText);componentCount.setAttribute('aria-live','polite');
  const materialHeading=el('h4'),table=el('table','cad-workshop-takeoff'),tableHead=el('thead'),tableBody=el('tbody');
  const cnc=el('details','cad-workshop-cnc'),cncTitle=el('summary'),stockLabel=el('label','cad-workshop-stock');
  const stockText=el('span'),stock=el('select'),download=el('button'),cncNote=el('p','cad-muted');
  download.type='button';download.dataset.workshopExport='dxf';cncNote.setAttribute('role','status');
  stockLabel.append(stockText,stock);cnc.append(cncTitle,stockLabel,download,cncNote);
  const costs=el('details','cad-workshop-costs'),costHeading=el('summary'),currencyLabel=el('label','cad-workshop-currency');
  const currencyText=el('span'),currency=el('select'),priceFields=el('div','cad-workshop-prices'),total=el('output','cad-workshop-total');
  const fabricNote=el('p','cad-muted'),scope=el('p','cad-muted'),preview=el('p','cad-muted');
  for(const value of ['TRY','USD','EUR','GBP','SAR','AED','RUB']){
    const option=el('option','',value);option.value=value;currency.append(option);
  }
  currencyLabel.append(currencyText,currency);total.setAttribute('aria-live','polite');
  costs.append(costHeading,currencyLabel,priceFields,total,scope);table.append(tableHead,tableBody);
  const nest=el('button');nest.type='button';nest.dataset.workshopNest='';nest.hidden=typeof onNest!=='function';
  nest.onclick=()=>{if(!destroyed&&model?.stages.length)onNest?.();};
  const booklet=el('button');booklet.type='button';booklet.dataset.workshopBooklet='';
  booklet.onclick=()=>{
    if(destroyed||!model?.stages.length)return;
    const doc=document.implementation.createHTMLDocument(t('booklet')),code=language();
    doc.documentElement.lang=code;doc.documentElement.dir=code==='ar'?'rtl':'ltr';
    const charset=doc.createElement('meta');charset.setAttribute('charset','utf-8');doc.head.prepend(charset);
    const viewport=doc.createElement('meta');viewport.name='viewport';viewport.content='width=device-width, initial-scale=1';doc.head.append(viewport);
    const style=doc.createElement('style');
    style.textContent='body{font:16px/1.5 system-ui,sans-serif;color:#163834;max-width:58rem;margin:auto;padding:1.5rem}h1,h2{line-height:1.2}table{border-collapse:collapse;width:100%}th,td{text-align:start;border-bottom:1px solid #cddbd7;padding:.4rem;overflow-wrap:anywhere}th{font-weight:650}th svg{vertical-align:middle;margin-inline-end:.5rem}small{color:#435c55}@page{size:A4;margin:15mm}@media print{body{padding:0}tr{break-inside:avoid}section{break-before:page}section:first-of-type{break-before:auto}thead{display:table-header-group}}';
    doc.head.append(style);doc.body.append(el('small','','Mark Robot · MarkCAD'),el('h1','',t('booklet')));
    for(const id of model.stages){
      const section=el('section'),parts=model.layers[id],i=phases.indexOf(id);
      section.append(el('h2','',number(model.stages.indexOf(id)+1)+' · '+t(id)),el('p','',copy.directions[i][locales.indexOf(code)]));
      const list=el('table'),head=el('thead'),headRow=el('tr'),body=el('tbody');
      for(const label of ['parts','material','profile'])headRow.append(el('th','',t(label)));
      head.append(headRow);list.append(head,body);
      for(const part of parts){
        const row=el('tr'),size=core.size(part);
        const outline=core.partVertices(part),xs=outline.map(pt=>pt[0]),ys=outline.map(pt=>pt[1]);
        const ns='http://www.w3.org/2000/svg',figure=document.createElementNS(ns,'svg'),polygon=document.createElementNS(ns,'polygon');
        const padding=Math.max(size.width,size.height)*.04;
        figure.setAttribute('viewBox',[Math.min(...xs)-padding,Math.min(...ys)-padding,size.width+2*padding,size.height+2*padding].join(' '));
        figure.setAttribute('aria-hidden','true');figure.setAttribute('width','52');figure.setAttribute('height','34');
        polygon.setAttribute('points',outline.map(([x,y])=>x+','+y).join(' '));polygon.setAttribute('fill','#d9e9e2');polygon.setAttribute('stroke','#216857');
        polygon.setAttribute('stroke-width','1.3');polygon.setAttribute('vector-effect','non-scaling-stroke');figure.append(polygon);
        row.append(el('th','',number(part.quantity)+' × '+part.name),el('td','',part.material),el('td','',[size.width,size.height,part.thickness].map(v=>number(v)).join(' × ')));row.cells[0].prepend(figure);body.append(row);
      }
      if(parts.length)section.append(list);
      if(id==='cover')section.append(el('p','',t('allowance')));
      doc.body.append(section);
    }
    doc.body.append(el('h2','',t('quantities')),table.cloneNode(true));
    const cited=Array.from(references());
    if(cited.length){
      const sources=el('ul');
      for(const record of cited){
        const item=el('li'),link=el('a','',record.title+' · '+record.accession);
        link.href=record.url;item.append(link,el('small','',' · V&A · '+new Intl.DateTimeFormat(code).format(record.at)));sources.append(item);
      }
      doc.body.append(el('h2','',t('references')),sources);
    }
    const url=URL.createObjectURL(new Blob(['<!doctype html>',doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
    const link=el('a');link.download='MarkCAD-assembly-'+code+'.html';link.href=url;element.append(link);
    try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  };
  content.append(heading,stageList,isolateLabel,componentCount,booklet,nest,cnc,materialHeading,table,fabricNote,costs,preview);
  element.append(empty,content);
  let model,stage='cover',destroyed=false;
  const byCurrency=new Map();
  function rates(){
    if(!byCurrency.has(currency.value))byCurrency.set(currency.value,new Map());
    return byCurrency.get(currency.value);
  }
  function number(value,digits=3){return new Intl.NumberFormat(language(),{maximumFractionDigits:digits}).format(value);}
  function name(row){
    const material=['fabric','foamMaterial'].includes(row.material)?t(row.material):row.material;
    if(row.stripWidth)return material+' · '+number(row.stripWidth)+' × '+number(row.gauge)+' mm';
    return material+(row.gauge?' · '+number(row.gauge)+' mm':'');
  }
  function refreshCost(){
    const result=sofaCost(model.rows,rates());
    if(result.invalid){total.textContent=t('invalidRate');return;}
    if(result.total===null){total.textContent=t('noRates');return;}
    const value=new Intl.NumberFormat(language(),{style:'currency',currency:currency.value}).format(result.total);
    total.textContent=t(result.complete?'total':'subtotal')+' · '+value;
  }
  function priceInputs(){
    const fields=[];
    for(const row of model.rows){
      const label=el('label','cad-workshop-price'),input=el('input');
      const descriptor=name(row)+' ('+currency.value+' / '+row.unit+')';
      input.type='number';input.min='0';input.step='any';input.inputMode='decimal';
      input.dataset.materialRate=row.key;input.value=rates().get(row.key)??'';
      input.setAttribute('aria-label',t('price')+' · '+descriptor);
      input.oninput=()=>{
        rates().set(row.key,input.validity.badInput?NaN:input.value===''?null:input.valueAsNumber);
        refreshCost();
      };
      label.append(el('span','',descriptor),input);fields.push(label);
    }
    priceFields.replaceChildren(...fields);refreshCost();
  }
  function refreshCnc(){
    const available=rigidStocks(model,stage),previous=stock.value;
    const option=(value,label)=>{const item=el('option','',label);item.value=value;return item;};
    stock.replaceChildren(option('*',t('allStock')),...[...available].map(([key,parts])=>
      option(key,parts[0].material+' · '+number(parts[0].thickness)+' mm')));
    if(available.has(previous))stock.value=previous;
    stockLabel.hidden=available.size<=1;download.disabled=!available.size;
    cncTitle.textContent=t('cnc');stockText.textContent=t('stock');
    download.textContent=t('exportDxf');cncNote.textContent=t(available.size?'cncNote':'rigidStages');
  }
  download.onclick=()=>{
    if(destroyed||!model||download.disabled)return;
    try{
      const drawing=stageCutProject(model,stage,core,stock.value);
      const url=URL.createObjectURL(new Blob([core.exportDxf(drawing)],{type:'application/dxf'}));
      const link=el('a');link.download='markcad-'+stage+'-profiles-mm.dxf';link.href=url;cnc.append(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
    }catch{cncNote.textContent=t('cncError');}
  };
  function select(value){
    if(destroyed||!model?.stages.includes(value))return;
    stage=value;refreshCnc();
    for(const button of stageList.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.stage===stage));
    const visible=stageParts(model,stage,isolate.checked);
    componentCount.textContent=t('parts')+' · '+number(visible.reduce((count,p)=>count+p.quantity,0));
    onStage?.({stage,parts:visible,isolated:isolate.checked});
  }
  isolate.onchange=()=>select(stage);currency.onchange=priceInputs;
  function update(parts){
    if(destroyed)return;
    model=sofaTakeoff(parts,core);content.hidden=!parts.length;empty.hidden=!!parts.length;
    if(!parts.length){empty.textContent=t('empty');onStage?.({stage:null,parts:[],isolated:false});return;}
    heading.textContent=t('stages');stageList.setAttribute('aria-label',t('stages'));isolateText.textContent=t('isolate');
    booklet.textContent=t('downloadBook');nest.textContent=t('nest');materialHeading.textContent=t('quantities');table.setAttribute('aria-label',t('quantities'));
    currencyText.textContent=t('currency');costHeading.textContent=t('costs');
    fabricNote.hidden=!model.stages.includes('cover');fabricNote.textContent=t('allowance');
    scope.textContent=t('scope');preview.textContent=t('preview');
    stageList.replaceChildren(...model.stages.map((id,i)=>{
      const li=el('li'),button=el('button','',number(i+1)+' · '+t(id));
      button.type='button';button.dataset.stage=id;button.onclick=()=>select(id);li.append(button);return li;
    }));
    const head=el('tr');for(const key of ['material','parts','net']){const cell=el('th','',t(key));cell.scope='col';head.append(cell);}
    tableHead.replaceChildren(head);
    tableBody.replaceChildren(...model.rows.map(row=>{
      const tr=el('tr'),label=el('th','',name(row));label.scope='row';
      tr.append(label,el('td','',number(row.count)),el('td','',number(row.amount,row.unit==='m³'?5:3)+' '+row.unit));
      return tr;
    }));
    priceInputs();select(model.stages.includes(stage)?stage:model.stages.at(-1));
  }
  function destroy(){destroyed=true;model=null;byCurrency.clear();element.remove();}
  update([]);
  return {element,update,setStage:select,destroy};
}
