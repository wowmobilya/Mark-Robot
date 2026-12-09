import {planWardrobeContents,wardrobeContentTypes,wardrobeContentSizes} from './bedroom-contents.mjs?v=555';
import {wardrobeCardArt} from './bedroom-card-art.mjs?v=555';
import '../gallery/exports.js';

const copy={
  en:['What fits?','Storage preview','Folded stacks','Storage boxes','Hanging garments','Section','Return wing','Sample item size (W × D × H, mm)','Illustrative arrangement. Capacity varies with the size and weight of your things.','Download PDF','Share PDF','Close','Rendering your wardrobe…','The image could not be prepared.','PDF downloaded.','Download the PDF to share it from your device.','View wardrobe'],
  ar:['ماذا يسع؟','تقرير سعة الخزانة','رزم ملابس مطوية','صناديق تخزين','قطع معلّقة','الخانة','الجناح الجانبي','أبعاد القطعة النموذجية (عرض × عمق × ارتفاع، ملم)','هذا مثال للتوزيع. السعة الفعلية تعتمد على أبعاد أغراضك ووزنها.','تنزيل PDF','مشاركة PDF','إغلاق','جارٍ تجهيز صورة خزانتك…','تعذّر تجهيز الصورة.','تم تنزيل PDF.','نزّل ملف PDF لمشاركته من جهازك.','معاينة الخزانة'],
  tr:['Neler sığar?','Depolama raporu','Katlı giysi desteleri','Saklama kutuları','Askıdaki giysiler','Bölme','Yan kol','Örnek ölçü (G × D × Y, mm)','Örnek bir yerleşimdir. Kapasite, eşyaların boyutuna ve ağırlığına bağlıdır.','PDF indir','PDF paylaş','Kapat','Dolap görseli hazırlanıyor…','Görsel hazırlanamadı.','PDF indirildi.','Cihazdan paylaşmak için PDF’yi indirin.','Dolap görünümü'],
  fr:['Que peut-on ranger ?','Rapport de rangement','Piles de vêtements','Boîtes de rangement','Vêtements suspendus','Section','Retour','Dimensions indicatives (l × p × h, mm)','Exemple de rangement. La capacité dépend de la taille et du poids de vos objets.','Télécharger le PDF','Partager le PDF','Fermer','Rendu du dressing…','Le rendu n’a pas pu être préparé.','PDF téléchargé.','Téléchargez le PDF pour le partager depuis votre appareil.','Aperçu du dressing'],
  ru:['Что поместится?','Отчёт о вместимости','Стопки одежды','Коробки','Вещи на вешалках','Секция','Боковое крыло','Габариты примера (Ш × Г × В, мм)','Пример размещения. Вместимость зависит от размера и веса ваших вещей.','Скачать PDF','Поделиться PDF','Закрыть','Создаётся изображение шкафа…','Не удалось создать изображение.','PDF загружен.','Загрузите PDF, чтобы поделиться им с устройства.','Вид шкафа']
};
const shoes={en:'Pairs of shoes',ar:'أزواج أحذية',tr:'Ayakkabı çiftleri',fr:'Paires de chaussures',ru:'Пары обуви'};

const garmentCopy={
  en:['Shirts','Knitted sweaters','Trousers','Share summary','Summary copied','Copy the selected summary','Retry room photo'],
  ar:['قمصان','كنزات محبوكة','بناطيل','مشاركة الملخص','تم نسخ الملخص','انسخ نص الملخص المحدّد','إعادة تصوير الغرفة'],
  tr:['Gömlek','Kazak','Pantolon','Özeti paylaş','Özet kopyalandı','Seçili özeti kopyalayın','Oda fotoğrafını yeniden çek'],
  fr:['Chemises','Pulls en maille','Pantalons','Partager le résumé','Résumé copié','Copiez le résumé sélectionné','Reprendre la photo'],
  ru:['Рубашки','Свитеры','Брюки','Поделиться сводкой','Сводка скопирована','Скопируйте выделенную сводку','Повторить снимок']
};
const garmentStyles=['shirt','knit','trousers'];

export function mountWardrobeCapacityReport(host,{lang,core,getDesign,getRoomView,getReportRoomPreset,getRoomPeriod,getRoomColors}){
  const doc=host.ownerDocument,win=doc.defaultView,text=copy[lang]||copy.en;
  const garments=garmentCopy[lang]||garmentCopy.en;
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
  const retry=element('button','cad-button',garments[6]);retry.type='button';retry.hidden=true;retry.dataset.wardrobeCapacityRetry='';
  footer.append(status,retry,shareSummary,share,save);dialog.append(header,body,footer);host.append(dialog);
  let job,photoUrl,file,summary;
  function reset(){
    job?.abort();job=null;
    if(photoUrl)URL.revokeObjectURL(photoUrl);
    photoUrl='';file=null;summary='';retry.onclick=null;retry.hidden=true;
  }
  function rowCaption(bay){
    return (bay.run==='return'?text[6]+' · ':'')+text[5]+' '+n(bay.number);
  }
  const isolate=value=>'\u2066'+value+'\u2069';
  const size=kind=>isolate(wardrobeContentSizes[kind].map(n).join(' × '));
  function entries(bay){
    return wardrobeContentTypes.filter(kind=>bay.counts[kind]).map(kind=>itemName(kind)+' '+n(bay.counts[kind]));
  }
  const garmentLabel=(style,count)=>garments[garmentStyles.indexOf(style)]+' '+n(count);
  function drawPdf(photo,design,plan,dimensions,samples){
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
      if(samples[i]?.naturalWidth)ctx.drawImage(samples[i],rtl?55:799,y-26,42,32);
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
    return new File([win.WFGalleryExports.pdfBlob(pages)],
      win.WFGalleryExports.safeName(design.name)+'-capacity.pdf',{type:'application/pdf'});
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
    stage.append(photo);figure.append(stage,element('figcaption','',design.name+' · '+dimensions));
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
      for(const kind of wardrobeContentTypes){
        if(bay.counts[kind])badges.append(element('span','',itemName(kind)+' '+n(bay.counts[kind])));
      }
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
    body.replaceChildren(figure,cards,element('p','cad-muted',text[7]),rows,element('p','cad-muted',text[8]));
    status.textContent=text[12];save.disabled=share.disabled=true;dialog.showModal();close.focus();
    const displayParts=design.parts.map(part=>({...part,previewContents:true}));
    const view=getRoomView?.(),key=getReportRoomPreset?.()||view?.dataset.roomPreset||'adaptive';
    const period=getRoomPeriod?.()||'day',colors=getRoomColors?.();
    async function captureRoom(){
      retry.hidden=true;status.textContent=text[12];
      const capture=new AbortController();
      const cancel=()=>capture.abort();
      current.signal.addEventListener('abort',cancel,{once:true});
      const timeout=setTimeout(cancel,90000);
      try{
        const {studioImage,roomPhotoSettings}=await import('./bedroom-photo.mjs?v=556');
        capture.signal.throwIfAborted();
        const room=view?.dataset.roomPreset===key?roomPhotoSettings(view,key,period,colors):{key,period,colors,lighting:{},fov:38};
        const blob=await studioImage(displayParts,core,doc,capture.signal,room,960,800);
        capture.signal.throwIfAborted();
        if(photoUrl)URL.revokeObjectURL(photoUrl);
        photo.src=photoUrl=URL.createObjectURL(blob);await photo.decode();
        capture.signal.throwIfAborted();
        await Promise.all(samples.map(img=>img.decode().catch(()=>{})));
        capture.signal.throwIfAborted();
        file=drawPdf(photo,design,plan,dimensions,samples);
        photo.hidden=false;stage.hidden=false;status.textContent='';
        save.disabled=share.disabled=false;
      }catch{
        if(current.signal.aborted)return;
        status.textContent=text[13];stage.hidden=true;retry.hidden=false;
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
    const data={files:[file],title:text[1]};
    try{
      if(win.navigator.canShare?.(data)){await win.navigator.share(data);return;}
      download();status.textContent=text[15];
    }catch(error){if(error.name!=='AbortError')status.textContent=text[15];}
  };
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    reset();if(open.isConnected)open.focus({preventScroll:true});
  });
  return {open,destroy(){reset();dialog.remove();}};
}
