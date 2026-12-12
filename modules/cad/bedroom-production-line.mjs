import {factoryRouteRows,isSawRectangle,factoryHandoffRows,factoryStations} from './bedroom-factory-route.mjs?v=596';
import {exportFactoryProfile} from './bedroom-factory-profile.mjs?v=591';
import {factorySupplyCards} from './bedroom-factory-supply.mjs?v=595';
import {sheetGrooves,sheetRebates} from '../../cad-sheet-layout.mjs?v=593';

const delimiter=';';
const formatMm=new Intl.NumberFormat('tr-TR',{useGrouping:false,maximumFractionDigits:6});
function turkishCsv(rows){
  function cell(value){
    let text=typeof value==='number'?formatMm.format(value):String(value??'');
    if(typeof value==='string'&&/^\s*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }
  return '\uFEFF'+rows.map(row=>row.map(cell).join(delimiter)).join('\r\n')+'\r\n';
}
function grainDirection(part){
  if(part.grainAxis==='x')return 'X (en)';
  if(part.grainAxis==='y')return 'Y (boy)';
  return 'Belirtilmedi · levha/desen kontrolü';
}
const edgeNames=['Y−','X+','Y+','X−'];
const groupNames={base:'Taban ve baza',case:'Gövde',back:'Arkalık',interior:'İç donanım',drawers:'Çekmeceler',doors:'Kapaklar'};

export function productionSawCsv(cards){
  const rows=[['Parça ID','Duvar','Parça','Malzeme','Dekor','Adet','En X (mm)','Boy Y (mm)','Levha (mm)','Damar yönü','Bantlanan kenarlar','Ölçü türü']];
  for(const {part,cut,width,height,quantity,bands,run} of cards){
    if(!cut||!isSawRectangle(part))continue;
    rows.push([part.id,run==='return'?'Dönüş':'Ana',part.name,part.material,part.finish,quantity,width,height,part.thickness,grainDirection(part),
      bands.map(b=>edgeNames[b.index]).join(' / '),'Bitmiş nominal · testere/bant payı hariç']);
  }
  return turkishCsv(rows);
}

const stationRoot='Uretim/Istasyonlar/';
const stockHeaders=['Duvar','Damar yönü','Parça türü'];
function stockFields(card){
  return [card.purchaseOnly?'':card.run==='return'?'Dönüş':'Ana',card.cut?grainDirection(card.part):'',card.part.type];
}
const setupHeaders={
  drill:['İç eksen X','İç eksen Y','İç eksen Z','Yüz DXF (ZIP kökü)'],
  edge:['CAD kenarı','Yerel başlangıç X (mm)','Yerel başlangıç Y (mm)','Yerel bitiş X (mm)','Yerel bitiş Y (mm)'],
  router:['Yerel arka kenar','Arka pay (mm)','Bağlama X min (mm)','Bağlama Y min (mm)','Bağlama X max (mm)','Bağlama Y max (mm)','Bağlama tablosu (ZIP kökü)']
};
function setupFields(id,{part,width},job,references){
  if(id==='drill'){
    // Horizontal bores use the local panel frame, never a face DXF.
    const face=job.setup==='A'?'front':job.setup==='B'?'back':'';
    const drawing=face?'CNC-Panels/'+part.id+'-'+face+'.dxf':'';
    if(drawing)references.add(drawing);
    return [...(job.axis??['','','']),drawing];
  }
  if(job.band){
    const {index,x,y,nextX,nextY}=job.band;
    return ['side:'+index,x,y,nextX,nextY];
  }
  if(job.pocket){
    // Share the exact registered view used by Rear-*-setups.csv, including the B mirror.
    const pockets=part.rearRebate?sheetRebates:sheetGrooves;
    const [r]=pockets({placements:[{part,x:0,y:0}]},width);
    const table=part.rearRebate?'Rear-rebate-setups.csv':'Rear-groove-setups.csv';
    references.add(table);
    return [r.edge,r.rearLandMm??0,r.xMin,r.yMin,r.xMax,r.yMax,table];
  }
  return Array(setupHeaders[id]?.length??0).fill('');
}

// Group the original hand-offs and operations by validated station ID, never
// by a translated label, a shop name or the machine suggested for one part.
function dispatchFiles(files,cards,profile){
  const bins=new Map(profile.stations.map(s=>[s.id,{parts:[],jobs:[],references:new Set(),pieces:0,operations:0,
    checks:{within:0,outside:0,unverified:0,na:0}}]));
  const handoffs=factoryHandoffRows(cards,profile,({station,card,fit,jobCount,row})=>{
    const bin=bins.get(station.id),{part,width,height,quantity}=card;
    const drawing=card.cut?'CNC-Panels/'+part.id+'-front.dxf':'';
    if(drawing)bin.references.add(drawing);
    bin.parts.push([...row,...stockFields(card),part.code,part.material,part.finish,width||'',height||'',part.thickness,drawing]);
    bin.pieces+=quantity;
    bin.operations+=quantity*jobCount;
    bin.checks[fit.status]++;
  });
  const routes=factoryRouteRows(cards,profile,({station,card,job,row})=>{
    const bin=bins.get(station.id);
    bin.references.add(job.file);
    bin.jobs.push([...row,...stockFields(card),...setupFields(station.id,card,job,bin.references)]);
  });
  files['Uretim/Fabrika-rotasi.csv']=turkishCsv(routes);
  files['Uretim/Istasyon-teslim.csv']=turkishCsv(handoffs);
  const overview=[['Atölye','İstasyon','المحطة','Uygulama','Atanan makine / yüklenici','Atama durumu','Parti sayısı',
    'Parça adedi','Toplam işlem','Katalog dışı parti','Kontrol gereken parti','İstasyon dosyası (ZIP kökü)']];
  for(const {id,machine,mode} of profile.stations){
    const {parts,jobs,references,pieces,operations,checks}=bins.get(id);
    if(!parts.length)continue;
    if(id==='router'||id==='drill')references.add('CNC-Panels/Setup.txt');
    const folder=stationRoot+id+'/',[,ar,tr]=factoryStations[id].labels;
    const service=mode==='external'?'Dış hizmet / خارجي':'Fabrika içi / داخلي';
    const assignment=machine?'Atandı / مسند':'Atama bekliyor / بانتظار التعيين';
    overview.push([profile.name,tr,ar,service,machine,assignment,parts.length,pieces,operations,checks.outside,checks.unverified,folder+'manifest.json']);
    files[folder+'Parcalar.csv']=turkishCsv([[...handoffs[0],...stockHeaders,'Ürün kodu','Malzeme','Dekor','Bitmiş en X (mm)',
      'Bitmiş boy Y (mm)','Kalınlık veya profil boyu (mm)','Kontur DXF (ZIP kökü)'],...parts]);
    files[folder+'Islemler.csv']=turkishCsv([[...routes[0],...stockHeaders,...(setupHeaders[id]??[])],...jobs]);
    files[folder+'manifest.json']=JSON.stringify({
      station:id,labels:{tr,ar},workshop:profile.name,mode,assignedMachineOrVendor:machine||null,
      assignment:machine?'assigned':'pending',units:'mm',requiresShopReview:true,
      batches:parts.length,pieces,operations,capacityByBatch:checks,
      files:['Parcalar.csv','Islemler.csv','OKU-TR-AR.txt'].map(file=>folder+file),referencesFromZipRoot:[...references]
    },null,2);
    files[folder+'OKU-TR-AR.txt']=[
      tr+' / '+ar+' · '+profile.name,
      [service,machine,assignment].filter(Boolean).join(' · '),
      'Parça / عدد القطع '+pieces+' · İşlem / عدد العمليات '+operations,
      'Katalog dışı / دفعات خارج حدود الكتالوج '+checks.outside+' · Doğrulanmamış / دفعات غير متحققة '+checks.unverified,
      'Parcalar.csv her parti için tek satırdır. Islemler.csv tek parça içindir, tekrar eden adetleri toplamayın. Öneri atama değildir.',
      'في Parcalar.csv سطر واحد لكل دفعة. يعرض Islemler.csv عمليات القطعة الواحدة. لا تجمع الكمية المتكررة ولا تعامل الاقتراح كتعيين.',
      'Dosya yolları ZIP kökünden başlar. Bitmiş ölçüler mm, kesim ve bant payı hariç. B yüzü zaten aynalıdır. Kenar delikleri yerel eksenlerdedir.',
      'تبدأ المسارات من جذر الحزمة. المقاسات النهائية بالملليمتر دون بدل القص والتلبيس. الوجه B معكوس مسبقًا وثقوب الحواف بالمحاور المحلية.',
      'Katalog dışı veya doğrulanmamış partiler için Parcalar.csv içindeki kontrol nedenini inceleyin.',
      'راجع سبب التحذير في Parcalar.csv لكل دفعة تتجاوز الحدود أو تحتاج إلى التحقق.',
      'Bu liste makine programı değildir. Kapasiteyi, damarı, bağlamayı ve ilk parçayı atölyede doğrulayın.',
      'هذه خطة عمل تتطلب مراجعة المشغل. تحقّق من سعة المعدّة واتجاه العروق والتثبيت وأول قطعة قبل اعتماد الدفعة.'
    ].join('\r\n')+'\r\n';
  }
  files[stationRoot+'Plan.csv']=turkishCsv(overview);
}

export function wardrobeProductionFiles(cards,parts,spec,plan,accessories,factoryProfile,inventory){
  const cnc=[['Parça ID','Duvar','Parça','Adet','İşlem','Bağlama','Adet / parça','Referans (ZIP kökü)']];
  const routes=[['Parça ID','Duvar','Parça','Adet','Montaj grubu','Önerilen işlem sırası','Kontrol']];
  for(const card of cards){
    const {part,cut,quantity,operations,bands,stage,run}=card;
    const wall=run==='return'?'Dönüş':'Ana';
    const steps=[];
    const id=part.id;
    const profile=part.rearGroove??part.rearRebate;
    function job(action,setup,count,file){cnc.push([id,wall,part.name,quantity,action,setup,count,file]);}
    if(cut){
      const front='CNC-Panels/'+id+'-front.dxf',back='CNC-Panels/'+id+'-back.dxf';
      if(isSawRectangle(part)){
        steps.push('Ebatlama');
      }else{
        job('Şekilli dış kontur','A',1,front);
        steps.push('CNC kontur');
      }
      if(profile){
        const face=profile.face==='bottom'?'B':'A';
        const op=part.rearGroove?'Arkalık kanalı':'Arkalık lambası';
        job(op,face,1,face==='B'?back:front);
        steps.push(op);
      }
      if(bands.length)steps.push('Kenar bantlama');
      const countBySetup={front:0,back:0,edge:0};
      for(const op of operations)countBySetup[op.setup]++;
      for(const [setup,face,file] of [['front','A',front],['back','B',back],['edge','Kenar','Machining-setups.csv']]){
        if(!countBySetup[setup])continue;
        job('Delik',face,countBySetup[setup],file);
        steps.push('Delik ('+face+')');
      }
    }else steps.push('Satın alma ve teslim kontrolü');
    steps.push('Montaj','Son kontrol');
    routes.push([id,wall,part.name,quantity,groupNames[stage],steps.join(' → '),
      cut?'Ölçü / geometri · Cut-inspection.csv':'Tür, adet ve montaj uyumu']);
  }
  const supply=[['Ürün / kod','Parça ID','Adet','Nominal en veya boy (mm)','Nominal yükseklik (mm)']];
  if(accessories){
    for(const row of accessories)supply.push(row);
  }else{
    const purchasedIds=new Set(cards.filter(c=>!c.cut).map(c=>c.part.id));
    for(const part of parts)if(purchasedIds.has(part.id))supply.push([part.name,part.id,part.quantity??1,'','']);
    for(const item of plan.items)supply.push([item.code,'',item.quantity,'','']);
  }
  const files={
    'Uretim/Ebatlama.csv':productionSawCsv(cards),
    'Uretim/CNC-isleri.csv':turkishCsv(cnc),
    'Uretim/Satin-alma.csv':turkishCsv(supply),
    'Uretim/Parca-rotalari.csv':turkishCsv(routes),
    'Uretim/OKU-TR-AR.txt':[
      'Çoklu kesim / ebatlama ve üretim rotası',
      'Excel: UTF-8 BOM, noktalı virgül ayırıcı, ondalık virgül, milimetre. ZIP köküne göre dosya yolları kullanılır.',
      'Ebatlama.csv: dikdörtgen levha parçalarının bitmiş ölçüleri. X en, Y boy; değerleri büyüklüğe göre sıralamayın. X−/X+ ve Y−/Y+ yerel eksenlerin düşük/yüksek kenarlarıdır.',
      'Atölye, gerçek bant kalınlığı ve ön frezeleme ile ham kesim en/boyunu belirler; levha ebatı, trim, testere kalınlığı, damar ve döndürme izinlerini optimizasyona girer. Damar belirtilmemişse parçayı döndürmeden önce doğrulayın.',
      'CNC-isleri.csv: geometrik kontur, kanal/lamba ve yüz/kenar deliklerinin iş listesi. Şekilli parçanın çevreleyen dikdörtgenini bitmiş parça gibi kesmeyin. Yüz B çizimi aynalanmıştır. Kenar deliklerinin ekseni için Machining-setups.csv kullanılır.',
      'Parca-rotalari.csv her parçanın önerilen istasyonlarını gösterir. Makine, referans kenarı ve banttan önce/sonra delik bağlama düzenine göre sıra atölyede belirlenir. Montaj sırasını Assembly-order.txt ile kontrol edin.',
      'İçe aktarmadan önce makinenin alan eşlemesini ve bir deneme parçasını doğrulayın. Bu dosyalar tescilli makine komutu içermez.',
      ...(factoryProfile?[
        'Fabrika-profili.json seçilen atölyenin taşınabilir ayarlarıdır. Fabrika-rotasi.csv her parçanın sırasını, tezgâhı, dış hizmeti ve tek parçaya ait işlemleri gösterir. Her işlem satırının parti adedi Parça adedi sütunundadır; aynı parça için satırları adet olarak toplamayın.',
        'Istasyon-teslim.csv tezgâh bazında iş listesidir. Her parçanın adedini istasyonda bir kez sayın. Önceki ve sonraki istasyonu, dış hizmeti ve kontrol nedenini izleyin.',
        'يعرض ملف Istasyon-teslim.csv كمية كل قطعة مرة واحدة في كل محطة، والجهة التي تتسلّمها بعدها، وأسباب مراجعة المقاسات.',
        'Istasyonlar/Plan.csv ile başlayın. Her etkin istasyonun klasöründe parça listesi, işlemler ve gerekli dosyaların yolları bulunur.',
        'ابدأ من Istasyonlar/Plan.csv. يضم مجلد كل محطة مستخدمة قائمة قطعها وعملياتها ومسارات الرسومات والجداول المطلوبة.',
        'Şekilli parçalar bantlama ve delikten önce kontur referansını kazanır. Katalog kontrolü tek başına makine programı veya bağlama onayı değildir.'
      ]:[]),
      ...(spec.backPanel?['Arkalık profilinin ölçülerini ve işlenen yüzü ilgili Rear-rebate.json veya Rear-groove.json dosyasında doğrulayın.']:[]),
      ...(parts.some(p=>p.rearRebate?.startInsetMm||p.rearRebate?.endInsetMm)?[
        'Sınırlı lambanın iki uç payını DXF ve Rear-rebate-setups.csv üzerinden kontrol edin. Kesicinin yarıçapına göre arkalık köşe uyumunu numunede doğrulayın.',
        'اترك الخشب عند طرفَي الفرزة حسب حدود DXF وجدول Rear-rebate-setups.csv. افحص تطابق زاوية الظهر مع نصف قطر أداة التفريز على عيّنة.'
      ]:[]),
      '',
      'الإبعاد ومسار الإنتاج',
      'ملف Ebatlama.csv للألواح المستطيلة. أبعاده بالملليمتر بعد التشطيب، والمحور X للعرض وY للطول. تضبط الورشة قياس الخام وفق سماكة الشريط والفريزة، وتدخل عرض نصل المنشار وتشذيب اللوح واتجاه العروق في برنامج الإبعاد.',
      'ملف CNC-isleri.csv يربط القطع المشكلة والتفريز والثقوب بملف العملية. القطع المشتراة لها قائمة مستقلة. يراجع المشغّل ترتيب المحطات والوجه والمرجع وملاءمة استيراد الأعمدة وبرنامج الماكينة على عينة.',
      ...(factoryProfile?['ملف Fabrika-rotasi.csv يربط كل عملية بالقطعة والماكينة أو المتعهّد. كمية القطع تتكرّر لكل عملية على القطعة نفسها. يحتوي Fabrika-profili.json على إعدادات المعمل للاستيراد في المصمّم.']:[]),
      'Teslim kontrolü / فحص الخزانة قبل التسليم',
      'İlk parçayı kendi çizimiyle karşılaştırın. Ön montajda projedeki menteşe ve rayların hareketini deneyin. Koliyi kapatırken parça etiketlerini ve donanım adedini siparişle eşleştirin.',
      'قارن أول قطعة من كل نوع برسمها. في التجميع التجريبي افحص حركة المفصلات والسكك المحددة في الطلب. عند التغليف طابق ملصقات القطع وكميات أكياس العُدّة مع قائمة الخزانة.',
      '',
      'Kaynaklar / المراجع',
      'MEB · Mobilya ve İç Mekân · Panel Ebatlama Süreci: https://meslek.meb.gov.tr/upload/dersmateryali/pdf/MIT2024BKM1102.pdf#page=131',
      'Cover Star · Kesim listesi, CSV/Excel ve tezgâha özel post: https://www.coverstar.com.tr/urun/cover-star-cnc-ebatlama',
      'Seger Orman Ürünleri · Mobilya imalatı: https://segerorman.com.tr/urunler/mobilya-imalati/',
      'ÇSGB · Mobilya sektörü, üretim aşamaları: https://www.csgb.gov.tr/Media/tahbdso3/mobilya-sektoru-kkd-rehberi-revizyon_061124.pdf#page=8',
      'Omar Wood · Malzeme girişi, ilk parça kontrolü, ön montaj ve sevkiyat: https://omarwood.com/tr/imalat/',
      'Turanlar Makina · Ebatlama ve kenar bantlama: https://turanlar.com/urunler',
      'AES · SUPER NOVA CNC freze: https://aesgroup.com.tr/super-nova',
      'AES · SIRIUS delik makinesi: https://aesgroup.com.tr/sirius'
    ].join('\r\n')+'\r\n'
  };
  if(factoryProfile){
    files['Uretim/Fabrika-profili.json']=exportFactoryProfile(factoryProfile);
    const batches=factorySupplyCards(cards,parts,spec,plan,inventory);
    dispatchFiles(files,batches,JSON.parse(files['Uretim/Fabrika-profili.json']).profile);
  }
  return files;
}
