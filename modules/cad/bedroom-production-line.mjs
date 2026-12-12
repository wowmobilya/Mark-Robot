import {factoryRouteRows,isSawRectangle,factoryHandoffRows} from './bedroom-factory-route.mjs?v=595';
import {exportFactoryProfile} from './bedroom-factory-profile.mjs?v=591';
import {factorySupplyCards} from './bedroom-factory-supply.mjs?v=595';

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
    files['Uretim/Fabrika-rotasi.csv']=turkishCsv(factoryRouteRows(batches,factoryProfile));
    files['Uretim/Istasyon-teslim.csv']=turkishCsv(factoryHandoffRows(batches,factoryProfile));
  }
  return files;
}
