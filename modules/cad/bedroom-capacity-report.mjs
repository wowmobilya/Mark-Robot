import {planWardrobeContents,wardrobeContentTypes,wardrobeContentSizes} from './bedroom-contents.mjs?v=590';
import {wardrobeCardArt} from './bedroom-card-art.mjs?v=555';
import '../gallery/exports.js?v=557';

const copy={
  en:['What fits?','Storage preview','Folded stacks','Storage boxes','Hanging garments','Section','Return wing','Sample item size (W × D × H, mm)','Illustrative arrangement. Capacity varies with the size and weight of your things.','Download PDF','Share PDF','Close','Rendering your wardrobe…','The image could not be prepared.','PDF downloaded.','Download the PDF to share it from your device.','View wardrobe'],
  ar:['ماذا يسع؟','تقرير سعة الخزانة','رزم ملابس مطوية','صناديق تخزين','قطع معلّقة','الخانة','الجناح الجانبي','أبعاد القطعة النموذجية (عرض × عمق × ارتفاع، ملم)','هذا مثال للتوزيع. السعة الفعلية تعتمد على أبعاد أغراضك ووزنها.','تنزيل PDF','مشاركة PDF','إغلاق','جارٍ تجهيز صورة خزانتك…','تعذّر تجهيز الصورة.','تم تنزيل PDF.','نزّل ملف PDF لمشاركته من جهازك.','معاينة الخزانة'],
  tr:['Neler sığar?','Depolama raporu','Katlı giysi desteleri','Saklama kutuları','Askıdaki giysiler','Bölme','Yan kol','Örnek ölçü (G × D × Y, mm)','Örnek bir yerleşimdir. Kapasite, eşyaların boyutuna ve ağırlığına bağlıdır.','PDF indir','PDF paylaş','Kapat','Dolap görseli hazırlanıyor…','Görsel hazırlanamadı.','PDF indirildi.','Cihazdan paylaşmak için PDF’yi indirin.','Dolap görünümü'],
  fr:['Que peut-on ranger ?','Rapport de rangement','Piles de vêtements','Boîtes de rangement','Vêtements suspendus','Section','Retour','Dimensions indicatives (l × p × h, mm)','Exemple de rangement. La capacité dépend de la taille et du poids de vos objets.','Télécharger le PDF','Partager le PDF','Fermer','Rendu du dressing…','Le rendu n’a pas pu être préparé.','PDF téléchargé.','Téléchargez le PDF pour le partager depuis votre appareil.','Aperçu du dressing'],
  ru:['Что поместится?','Отчёт о вместимости','Стопки одежды','Коробки','Вещи на вешалках','Секция','Боковое крыло','Габариты примера (Ш × Г × В, мм)','Пример размещения. Вместимость зависит от размера и веса ваших вещей.','Скачать PDF','Поделиться PDF','Закрыть','Создаётся изображение шкафа…','Не удалось создать изображение.','PDF загружен.','Загрузите PDF, чтобы поделиться им с устройства.','Вид шкафа']
};
const shoes={en:'Pairs of shoes',ar:'أزواج أحذية',tr:'Ayakkabı çiftleri',fr:'Paires de chaussures',ru:'Пары обуви'};
const liftClearance={en:'Clear height under raised lift',ar:'الارتفاع الصافي تحت الرافعة المرفوعة',tr:'Kalkık askının altında net yükseklik',fr:'Hauteur libre sous la penderie relevée',ru:'Просвет под поднятой штангой'};
const hangerDepthNotice={en:'Insufficient space for the 420 mm sample hanger',ar:'العمق المتاح لا يتّسع للعلاقة النموذجية بعرض 420 مم',tr:'420 mm örnek askı için derinlik yetersiz',fr:'Profondeur insuffisante pour le cintre de 420 mm',ru:'Недостаточно глубины для плечиков шириной 420 мм'};

const garmentCopy={
  en:['Shirts','Knitted sweaters','Trousers','Share summary','Summary copied','Copy the selected summary','Retry room photo'],
  ar:['قمصان','كنزات محبوكة','بناطيل','مشاركة الملخص','تم نسخ الملخص','انسخ نص الملخص المحدّد','إعادة تصوير الغرفة'],
  tr:['Gömlek','Kazak','Pantolon','Özeti paylaş','Özet kopyalandı','Seçili özeti kopyalayın','Oda fotoğrafını yeniden çek'],
  fr:['Chemises','Pulls en maille','Pantalons','Partager le résumé','Résumé copié','Copiez le résumé sélectionné','Reprendre la photo'],
  ru:['Рубашки','Свитеры','Брюки','Поделиться сводкой','Сводка скопирована','Скопируйте выделенную сводку','Повторить снимок']
};
const garmentStyles=['shirt','knit','trousers'];
const imageCopy={
  en:['Room view','Inside the wardrobe','Main wing','Sections','Storage close-ups','Preparing interior views','Enlarge','Retry images'],
  ar:['منظر الغرفة','داخل الخزانة','الجناح الرئيسي','الخانات','تفاصيل التخزين','جارٍ تجهيز صور الداخل','تكبير','إعادة تجهيز الصور'],
  tr:['Oda görünümü','Dolabın içi','Ana kol','Bölmeler','Depolama ayrıntıları','İç görseller hazırlanıyor','Büyüt','Görselleri yeniden hazırla'],
  fr:['Vue de la pièce','Intérieur du dressing','Module principal','Sections','Détails du rangement','Préparation des vues intérieures','Agrandir','Réessayer les images'],
  ru:['Вид в комнате','Шкаф изнутри','Основное крыло','Секции','Детали хранения','Подготовка видов шкафа','Увеличить','Повторить снимки']
};

export function mountWardrobeCapacityReport(host,{lang,core,getDesign,getRoomView,getReportRoomPreset,getRoomPeriod,getRoomColors}){
  const doc=host.ownerDocument,win=doc.defaultView,text=copy[lang]||copy.en;
  const garments=garmentCopy[lang]||garmentCopy.en;
  const imageText=imageCopy[lang]||imageCopy.en;
  const number=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
  const n=value=>number.format(value);
  const itemName=kind=>kind==='shoes'?(shoes[lang]||shoes.en):text[wardrobeContentTypes.indexOf(kind)+2];
  const element=(tag,cls='',caption='')=>{
    const el=doc.createElement(tag);if(cls)el.className=cls;if(caption)el.textContent=caption;return el;
  };
  const open=element('button','cad-button cad-wardrobe-report-open',text[0]);open.type='button';
  open.prepend(wardrobeCardArt(doc,'action',{action:'report'}));
  open.dataset.wardrobeCapacityOpen='';
  const dialog=element('dialog','cad-wardrobe-capacity-dialog');dialog.dataset.wardrobeCapacityReport='';
  dialog.dir=lang==='ar'?'rtl':'ltr';dialog.setAttribute('aria-label',text[1]);
  const header=element('header'),title=element('h3','',text[1]),close=element('button','cad-button',text[11]);
  close.prepend(wardrobeCardArt(doc,'action',{action:'close'}));
  close.type='button';close.onclick=()=>dialog.close();header.append(title,close);
  const body=element('div','cad-wardrobe-capacity-body'),footer=element('footer'),status=element('p','cad-muted');
  status.setAttribute('role','status');
  const save=element('button','cad-button cad-primary',text[9]),share=element('button','cad-button',text[10]);
  save.prepend(wardrobeCardArt(doc,'action',{action:'save'}));share.prepend(wardrobeCardArt(doc,'action',{action:'share'}));
  save.type=share.type='button';save.dataset.wardrobeCapacityPdf='';share.dataset.wardrobeCapacityShare='';
  const shareSummary=element('button','cad-button',garments[3]);shareSummary.type='button';
  shareSummary.prepend(wardrobeCardArt(doc,'action',{action:'share'}));shareSummary.dataset.wardrobeCapacitySummary='';
  const retry=element('button','cad-button',imageText[7]);retry.type='button';retry.hidden=true;retry.dataset.wardrobeCapacityRetry='';
  footer.append(status,retry,shareSummary,share,save);dialog.append(header,body,footer);host.append(dialog);
  const zoom=element('dialog','cad-wardrobe-report-zoom'),zoomCaption=element('h3'),zoomPhoto=element('img'),zoomClose=element('button','cad-button',text[11]);
  zoom.dir=dialog.dir;zoom.setAttribute('aria-label',imageText[6]);zoomClose.type='button';zoomClose.onclick=()=>zoom.close();
  const zoomHead=element('header');zoomHead.append(zoomCaption,zoomClose);zoom.append(zoomHead,zoomPhoto);dialog.append(zoom);
  zoom.addEventListener('close',()=>{if(!zoom.open)zoomPhoto.removeAttribute('src');});
  let job,file,summary;
  const urls=new Set();
  function urlFor(blob){const url=URL.createObjectURL(blob);urls.add(url);return url;}
  function reset(){
    job?.abort();job=null;
    if(zoom.open)zoom.close();
    for(const url of urls)URL.revokeObjectURL(url);
    urls.clear();file=null;summary='';retry.onclick=null;retry.hidden=true;body.replaceChildren();
  }
  function rowCaption(bay){
    const caption=(bay.run==='return'?text[6]+' · ':'')+text[5]+' '+n(bay.number);
    return Number.isFinite(bay.liftClearanceMm)?caption+' · '+(liftClearance[lang]||liftClearance.en)+' '+n(bay.liftClearanceMm)+' mm':caption;
  }
  const isolate=value=>'\u2066'+value+'\u2069';
  const size=kind=>isolate(wardrobeContentSizes[kind].map(n).join(' × '));
  function entries(bay){
    const counts=wardrobeContentTypes.filter(kind=>bay.counts[kind]).map(kind=>itemName(kind)+' '+n(bay.counts[kind]));
    if(bay.liftHangerFitsDepth===false)counts.push(hangerDepthNotice[lang]||hangerDepthNotice.en);
    return counts;
  }
  const garmentLabel=(style,count)=>garments[garmentStyles.indexOf(style)]+' '+n(count);
  function summaryPages(photo,design,plan,dimensions,samples){
    const canvas=element('canvas');canvas.width=900;canvas.height=1273;
    const ctx=canvas.getContext('2d'),rtl=lang==='ar',x=rtl?844:56;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,900,1273);ctx.textAlign=rtl?'right':'left';ctx.direction=rtl?'rtl':'ltr';
    function line(value,y,size,bold=false){
      ctx.font=(bold?'700 ':'')+size+'px system-ui';ctx.fillStyle='#173e4e';ctx.fillText(value,x,y,788);
    }
    line(text[1],62,34,true);line(design.name,103,25,true);line(dimensions,131,20);
    if(!photo.naturalWidth||!photo.naturalHeight)throw Error('REPORT_ROOM_PHOTO');
    const ratio=Math.min(788/photo.naturalWidth,560/photo.naturalHeight);
    const w=photo.naturalWidth*ratio,h=photo.naturalHeight*ratio;
    ctx.drawImage(photo,(900-w)/2,155+(560-h)/2,w,h);
    if(design.surfaces?.length)line(design.surfaces.join('   |   '),735,15);
    line(text[7],765,18);
    for(const [i,kind] of wardrobeContentTypes.entries()){
      const y=810+i*37;
      ctx.fillStyle='#eff5f5';ctx.fillRect(50,y-27,800,34);
      if(samples[i]?.complete&&samples[i].naturalWidth)ctx.drawImage(samples[i],rtl?55:799,y-26,42,32);
      line(itemName(kind)+'   '+n(plan.counts[kind])+'     ·     '+size(kind),y,20,true);
    }
    const pages=[];
    function finish(){
      line(text[8],1230,16);
      line(n(pages.length+1),1256,14);
      pages.push(canvas.toDataURL('image/jpeg',.92));
    }
    let y=966;
    for(const bay of plan.bays){
      const styles=Object.entries(bay.garments);
      if(y+(styles.length?52:28)>1195){
        finish();
        ctx.fillStyle='#fff';ctx.fillRect(0,0,900,1273);
        line(text[1],62,34,true);line(design.name,103,25,true);line(dimensions,131,20);y=185;
      }
      line(rowCaption(bay),y,20,true);y+=24;
      line(entries(bay).join('   ·   ')||'—',y,17);y+=23;
      if(styles.length){line(styles.map(([style,count])=>garmentLabel(style,count)).join('   ·   '),y,16);y+=23;}
      y+=10;
    }
    finish();
    return pages;
  }
  // Keep the actual 1600-pixel photograph in the PDF, with a caption outside the image.
  async function imagePage(blob,caption,subtitle,signal){
    const bitmap=await win.createImageBitmap(blob);
    const canvas=element('canvas');
    try{
      signal.throwIfAborted();
      canvas.height=bitmap.height+208;
      // Keep narrow two-bay views on a printable portrait sheet with legible captions.
      canvas.width=Math.max(bitmap.width+96,Math.ceil(canvas.height/Math.SQRT2));
      const usable=canvas.width-96,ctx=canvas.getContext('2d'),rtl=lang==='ar',x=rtl?canvas.width-48:48;
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.direction=rtl?'rtl':'ltr';ctx.textAlign=rtl?'right':'left';
      ctx.fillStyle='#173e4e';ctx.font='bold 42px system-ui';ctx.fillText(caption,x,66,usable);
      ctx.font='28px system-ui';ctx.fillText(subtitle,x,119,usable);
      ctx.drawImage(bitmap,(canvas.width-bitmap.width)/2,160);
      const jpeg=await new Promise((resolve,reject)=>canvas.toBlob(data=>data?resolve(data):reject(Error('REPORT_PHOTO_PAGE')),'image/jpeg',.93));
      signal.throwIfAborted();
      return {width:canvas.width,height:canvas.height,photoWidth:bitmap.width,photoHeight:bitmap.height,jpeg:new Uint8Array(await jpeg.arrayBuffer())};
    }finally{bitmap.close();canvas.width=canvas.height=0;}
  }
  open.onclick=async()=>{
    if(dialog.open)return;
    const design=getDesign();
    if(!design.parts.length)return;
    reset();const current=new AbortController();job=current;
    const plan=planWardrobeContents(design.parts);
    const dimensions=design.dimensions.map(([label,value])=>label+' '+isolate(n(value)+' mm')).join(' · ');
    const byBay=new Map(plan.bays.map(b=>[b.run+':'+b.number,b]));
    for(const bay of plan.bays)bay.garments={};
    for(const item of plan.items){
      if(item.kind!=='hanging')continue;
      const counts=byBay.get(item.run+':'+item.bay).garments;
      const key=item.variant||'shirt';counts[key]=(counts[key]||0)+1;
    }
    summary=[design.name,dimensions,...(design.surfaces||[]),entries(plan).join(' · '),...plan.bays.map(bay=>
      [rowCaption(bay),...entries(bay),...Object.entries(bay.garments).map(([style,count])=>garmentLabel(style,count))].join(' · ')),text[8]].join('\n');
    const photo=element('img','cad-wardrobe-capacity-photo');photo.alt=text[16];photo.hidden=true;
    const figure=element('figure'),stage=element('div','cad-wardrobe-capacity-hero'),cards=element('div','cad-wardrobe-capacity-cards');
    stage.append(photo);figure.append(element('h4','cad-report-section-title',imageText[0]),stage,element('figcaption','',design.name+' · '+dimensions));
    if(design.surfaces?.length)figure.append(element('p','cad-muted',design.surfaces.join('   |   ')));
    const samples=wardrobeContentTypes.map(kind=>{
      const card=element('section','cad-wardrobe-capacity-item');
      const image=element('img','cad-wardrobe-capacity-sample');image.alt='';
      image.src=new URL('../../assets/cad-home/wardrobe-contents/'+kind+'.webp?v=552',import.meta.url).href;
      image.onerror=()=>image.replaceWith(wardrobeCardArt(doc,'storageItem',{kind}));
      card.append(image,element('h4','',itemName(kind)),
        element('strong','',n(plan.counts[kind])),element('small','',size(kind)+' mm'));
      cards.append(card);
      return image;
    });
    const rows=element('ul','cad-wardrobe-capacity-bays');
    for(const bay of plan.bays){
      const row=element('li'),badges=element('div','cad-wardrobe-capacity-breakdown');
      for(const entry of entries(bay))badges.append(element('span','',entry));
      row.append(element('b','',rowCaption(bay)),badges);
      const styles=Object.entries(bay.garments);
      if(styles.length){
        const list=element('div','cad-wardrobe-capacity-breakdown');list.dataset.wardrobeCapacityGarments='';
        for(const [style,count] of styles){
          const badge=element('span','',garmentLabel(style,count));badge.dataset.wardrobeGarmentStyle=style;list.append(badge);
        }
        row.append(list);
      }
      rows.append(row);
    }
    const views=element('div','cad-report-interiors'),runs=design.interiorRuns||[],represented=new Set();
    const photoSets=runs.map(run=>{
      const wing=run.run==='return'?text[6]:imageText[2];
      const section=element('section','cad-report-wing'),heading=element('h4','cad-report-section-title',
        runs.length===1?imageText[1]:imageText[1]+' · '+wing);
      heading.prepend(wardrobeCardArt(doc,'doors',{count:0}));
      const gallery=element('div','cad-report-photo-grid');section.append(heading,gallery);views.append(section);
      const photos=[];
      function add(type,label,region){
        const caption=runs.length===1?label:wing+' · '+label;
        photos.push({type,label,caption,region:{run:run.run,...region}});
      }
      add('overview',imageText[1],{});
      if(run.bayCount>2||run.width>=1800&&run.bayCount>1){
        const boundaries=new Map(run.parts.filter(p=>/^upright-\d+$/.test(p.id))
          .map(p=>[Number(p.id.slice(8)),p.pose.origin[0]]));
        for(let i=1;i<=run.bayCount;){
          const pairWidth=boundaries.get(i+2)-boundaries.get(i);
          const pair=run.bayCount>2&&i<run.bayCount&&pairWidth<=1350;
          const j=pair?i+1:i;
          const label=i===j?text[5]+' '+n(i):imageText[3]+' '+isolate(n(i)+'–'+n(j));
          add('bays',label,{firstBay:i,lastBay:j});
          i=j+1;
        }
      }
      for(const kind of wardrobeContentTypes){
        if(represented.has(kind))continue;
        const item=plan.items.find(item=>item.run===run.run&&item.kind===kind);
        if(!item)continue;
        represented.add(kind);
        add('item',itemName(kind)+' · '+text[5]+' '+n(item.bay),{bay:item.bay,item,kind});
      }
      section.hidden=true;
      return {run,section,gallery,photos};
    });
    function showInterior(set,shot,blob,width,height){
      const url=urlFor(blob),img=element('img'),control=element('button','cad-report-photo-view');
      img.alt='';img.width=width;img.height=height;img.decoding='async';img.loading='lazy';img.src=url;
      control.type='button';control.dataset.wardrobeReportPhoto=shot.type;control.dataset.reportWing=set.run.run;
      if(shot.region.firstBay){control.dataset.reportFirst=shot.region.firstBay;control.dataset.reportLast=shot.region.lastBay;}
      if(shot.region.kind)control.dataset.reportItem=shot.region.kind;
      control.setAttribute('aria-label',imageText[6]+' · '+shot.caption);
      control.onclick=()=>{
        zoomCaption.textContent=shot.caption;zoomPhoto.alt=shot.caption;zoomPhoto.src=url;
        zoom.showModal();zoomClose.focus();
      };
      const label=element('span','cad-report-shot-caption',shot.label);
      label.prepend(shot.type==='item'?wardrobeCardArt(doc,'storageItem',{kind:shot.region.kind}):wardrobeCardArt(doc,'doors',{count:0}));
      control.append(img,label);set.gallery.append(control);set.section.hidden=false;
    }
    body.replaceChildren(figure,views,cards,element('p','cad-muted',text[7]),rows,element('p','cad-muted',text[8]));
    status.textContent=text[12];save.disabled=share.disabled=true;dialog.showModal();close.focus();
    const displayParts=design.parts.map(part=>({...part,previewContents:true}));
    const view=getRoomView?.(),key=getReportRoomPreset?.()||view?.dataset.roomPreset||'adaptive';
    const period=getRoomPeriod?.()||'day',colors=getRoomColors?.();
    async function captureRoom(){
      retry.hidden=true;status.textContent=text[12];
      const capture=new AbortController();
      const cancel=()=>capture.abort();
      current.signal.addEventListener('abort',cancel,{once:true});
      let timeout;
      const armTimeout=()=>{clearTimeout(timeout);timeout=setTimeout(cancel,120000);};
      armTimeout();
      try{
        const {studioImage,roomPhotoSettings,renderWardrobeDetails}=await import('./bedroom-photo.mjs?v=590');
        capture.signal.throwIfAborted();
        const room=view?.dataset.roomPreset===key?roomPhotoSettings(view,key,period,colors):{key,period,colors,lighting:{},fov:38};
        if(photo.hidden){
          const blob=await studioImage(displayParts,core,doc,capture.signal,room,960,800);
          capture.signal.throwIfAborted();
          photo.src=urlFor(blob);await photo.decode();capture.signal.throwIfAborted();
          photo.hidden=false;stage.hidden=false;
        }
        const total=photoSets.reduce((sum,set)=>sum+set.photos.length,0);
        let done=photoSets.reduce((sum,set)=>sum+set.photos.filter(s=>s.page).length,0);
        const progress=()=>{status.textContent=imageText[5]+' · '+n(done)+' / '+n(total);};
        for(const set of photoSets){
          const pending=set.photos.filter(s=>!s.page);if(!pending.length)continue;
          armTimeout();progress();
          await renderWardrobeDetails(set.run.parts,core,doc,capture.signal,room,pending.map(shot=>shot.region),{
            width:1600,height:1600,contentRun:set.run.run,
            async onPhoto(blob,index){
              armTimeout();
              const shot=pending[index];
              const page=await imagePage(blob,shot.caption,design.name+' · '+dimensions,capture.signal);
              capture.signal.throwIfAborted();
              showInterior(set,shot,blob,page.photoWidth,page.photoHeight);
              shot.page=page;
              done++;
              progress();
            }
          });
        }
        capture.signal.throwIfAborted();
        const pages=summaryPages(photo,design,plan,dimensions,samples);
        for(const set of photoSets)for(const shot of set.photos)pages.push(shot.page);
        file=new File([win.WFGalleryExports.pdfBlob(pages)],win.WFGalleryExports.safeName(design.name)+'-capacity.pdf',{type:'application/pdf'});
        for(const set of photoSets)for(const shot of set.photos)delete shot.page;
        status.textContent='';
        save.disabled=share.disabled=false;
      }catch{
        if(current.signal.aborted)return;
        status.textContent=text[13];stage.hidden=photo.hidden;retry.hidden=false;
      }finally{
        clearTimeout(timeout);current.signal.removeEventListener('abort',cancel);
      }
    }
    retry.onclick=captureRoom;
    await captureRoom();
  };
  function download(){
    if(!file)return;
    win.WFGalleryExports.linkDownload(file,file.name);status.textContent=text[14];
  }
  save.onclick=download;
  shareSummary.onclick=async()=>{
    if(!summary)return;
    const current=job,data={title:text[1],text:summary};
    try{
      if(win.navigator.share&&(!win.navigator.canShare||win.navigator.canShare(data))){
        await win.navigator.share(data);return;
      }
    }catch(error){if(error.name==='AbortError'||current!==job)return;}
    try{
      await win.navigator.clipboard.writeText(data.text);
      if(current===job)status.textContent=garments[4];
    }catch{
      if(current!==job)return;
      let field=body.querySelector('[data-wardrobe-summary-text]');
      if(!field){
        field=element('textarea','cad-field');field.dataset.wardrobeSummaryText='';
        field.readOnly=true;field.rows=5;field.setAttribute('aria-label',garments[3]);body.append(field);
      }
      field.value=data.text;field.focus();field.select();status.textContent=garments[5];
    }
  };
  share.onclick=async()=>{
    if(!file)return;
    const current=job,data={files:[file],title:text[1]};
    try{
      if(win.navigator.canShare?.(data)){await win.navigator.share(data);return;}
      download();status.textContent=text[15];
    }catch(error){if(error.name!=='AbortError'&&current===job)status.textContent=text[15];}
  };
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    reset();if(open.isConnected)open.focus({preventScroll:true});
  });
  return {open,destroy(){reset();dialog.remove();}};
}
