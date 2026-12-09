import {planWardrobeContents,wardrobeContentTypes,wardrobeContentSizes} from './bedroom-contents.mjs?v=554';
import {wardrobeCardArt} from './bedroom-card-art.mjs?v=547';
import '../gallery/exports.js';

const copy={
  en:['What fits?','Storage preview','Folded stacks','Storage boxes','Hanging garments','Section','Return wing','Sample item size (W × D × H, mm)','Illustrative arrangement. Capacity varies with the size and weight of your things.','Download PDF','Share PDF','Close','Rendering your wardrobe…','The image could not be prepared.','PDF downloaded.','Download the PDF to share it from your device.','View wardrobe'],
  ar:['ماذا يسع؟','تقرير سعة الخزانة','رزم ملابس مطوية','صناديق تخزين','قطع معلّقة','الخانة','الجناح الجانبي','أبعاد القطعة النموذجية (عرض × عمق × ارتفاع، ملم)','هذا مثال للتوزيع. السعة الفعلية تعتمد على أبعاد أغراضك ووزنها.','تنزيل PDF','مشاركة PDF','إغلاق','جارٍ تجهيز صورة خزانتك…','تعذّر تجهيز الصورة.','تم تنزيل PDF.','نزّل ملف PDF لمشاركته من جهازك.','معاينة الخزانة'],
  tr:['Neler sığar?','Depolama raporu','Katlı giysi desteleri','Saklama kutuları','Askıdaki giysiler','Bölme','Yan kol','Örnek ölçü (G × D × Y, mm)','Örnek bir yerleşimdir. Kapasite, eşyaların boyutuna ve ağırlığına bağlıdır.','PDF indir','PDF paylaş','Kapat','Dolap görseli hazırlanıyor…','Görsel hazırlanamadı.','PDF indirildi.','Cihazdan paylaşmak için PDF’yi indirin.','Dolap görünümü'],
  fr:['Que peut-on ranger ?','Rapport de rangement','Piles de vêtements','Boîtes de rangement','Vêtements suspendus','Section','Retour','Dimensions indicatives (l × p × h, mm)','Exemple de rangement. La capacité dépend de la taille et du poids de vos objets.','Télécharger le PDF','Partager le PDF','Fermer','Rendu du dressing…','Le rendu n’a pas pu être préparé.','PDF téléchargé.','Téléchargez le PDF pour le partager depuis votre appareil.','Aperçu du dressing'],
  ru:['Что поместится?','Отчёт о вместимости','Стопки одежды','Коробки','Вещи на вешалках','Секция','Боковое крыло','Габариты примера (Ш × Г × В, мм)','Пример размещения. Вместимость зависит от размера и веса ваших вещей.','Скачать PDF','Поделиться PDF','Закрыть','Создаётся изображение шкафа…','Не удалось создать изображение.','PDF загружен.','Загрузите PDF, чтобы поделиться им с устройства.','Вид шкафа']
};
const shoes={en:'Pairs of shoes',ar:'أزواج أحذية',tr:'Ayakkabı çiftleri',fr:'Paires de chaussures',ru:'Пары обуви'};

export function mountWardrobeCapacityReport(host,{lang,core,getDesign,getRoomView,getRoomPeriod,getRoomColors}){
  const doc=host.ownerDocument,win=doc.defaultView,text=copy[lang]||copy.en;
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
  footer.append(status,share,save);dialog.append(header,body,footer);host.append(dialog);
  let job,photoUrl,file;
  function reset(){
    job?.abort();job=null;
    if(photoUrl)URL.revokeObjectURL(photoUrl);
    photoUrl='';file=null;
  }
  function rowCaption(bay){
    return (bay.run==='return'?text[6]+' · ':'')+text[5]+' '+n(bay.number);
  }
  const isolate=value=>'\u2066'+value+'\u2069';
  const size=kind=>isolate(wardrobeContentSizes[kind].map(n).join(' × '));
  function drawPdf(photo,design,plan,dimensions,samples){
    const canvas=element('canvas');canvas.width=900;canvas.height=1273;
    const ctx=canvas.getContext('2d'),rtl=lang==='ar',x=rtl?844:56;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,900,1273);ctx.textAlign=rtl?'right':'left';ctx.direction=rtl?'rtl':'ltr';
    function line(value,y,size,bold=false){
      ctx.font=(bold?'700 ':'')+size+'px system-ui';ctx.fillStyle='#173e4e';ctx.fillText(value,x,y,788);
    }
    line(text[1],62,34,true);line(design.name,103,25,true);line(dimensions,131,20);
    if(photo){
      const ratio=Math.min(788/photo.naturalWidth,590/photo.naturalHeight);
      const w=photo.naturalWidth*ratio,h=photo.naturalHeight*ratio;
      ctx.drawImage(photo,(900-w)/2,155+(590-h)/2,w,h);
    }
    line(text[7],765,18);
    for(const [i,kind] of wardrobeContentTypes.entries()){
      const y=810+i*37;
      ctx.fillStyle='#eff5f5';ctx.fillRect(50,y-27,800,34);
      if(samples[i]?.naturalWidth)ctx.drawImage(samples[i],rtl?55:799,y-26,42,32);
      line(itemName(kind)+'   '+n(plan.counts[kind])+'     ·     '+size(kind),y,20,true);
    }
    plan.bays.forEach((bay,i)=>line(rowCaption(bay)+' · '+wardrobeContentTypes.map(key=>itemName(key)+' '+n(bay.counts[key])).join('   '),952+i*22,16));
    line(text[8],1241,17);
    return new File([win.WFGalleryExports.pdfBlob([canvas.toDataURL('image/jpeg',.92)])],
      win.WFGalleryExports.safeName(design.name)+'-capacity.pdf',{type:'application/pdf'});
  }
  open.onclick=async()=>{
    if(dialog.open)return;
    const design=getDesign();
    if(!design.parts.length)return;
    reset();const current=new AbortController();job=current;
    const plan=planWardrobeContents(design.parts);
    const dimensions=design.dimensions.map(([label,value])=>label+' '+isolate(n(value)+' mm')).join(' · ');
    const photo=element('img','cad-wardrobe-capacity-photo');photo.alt=text[16];photo.hidden=true;
    const figure=element('figure'),stage=element('div','cad-wardrobe-capacity-hero'),cards=element('div','cad-wardrobe-capacity-cards');
    stage.append(photo);figure.append(stage,element('figcaption','',design.name+' · '+dimensions));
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
      rows.append(row);
    }
    body.replaceChildren(figure,cards,element('p','cad-muted',text[7]),rows,element('p','cad-muted',text[8]));
    status.textContent=text[12];save.disabled=share.disabled=true;dialog.showModal();close.focus();
    try{
      const displayParts=design.parts.map(part=>({...part,previewContents:true}));
      const view=getRoomView?.(),colors=getRoomColors?.();
      let blob;
      if(view?.dataset.roomPreset==='adaptive'){
        const period=getRoomPeriod?.()||'day';
        const {studioImage,roomPhotoSettings}=await import('./bedroom-photo.mjs?v=554');
        current.signal.throwIfAborted();
        const room=roomPhotoSettings(view,'adaptive',period,colors);
        blob=await studioImage(displayParts,core,doc,current.signal,room,960,800);
      }else{
        const {renderStudioRays}=await import('./bedroom-photo-ray.mjs?v=554');
        current.signal.throwIfAborted();
        blob=await renderStudioRays(displayParts,core,doc,current.signal,()=>{});
      }
      if(current.signal.aborted)return;
      photo.src=photoUrl=URL.createObjectURL(blob);await photo.decode();
      if(current.signal.aborted)return;
      photo.hidden=false;file=drawPdf(photo,design,plan,dimensions,samples);
      status.textContent='';save.disabled=share.disabled=false;
    }catch{
      if(current.signal.aborted)return;
      status.textContent=text[13];stage.hidden=true;
      file=drawPdf(null,design,plan,dimensions,samples);save.disabled=share.disabled=false;
    }
  };
  function download(){
    if(!file)return;
    win.WFGalleryExports.linkDownload(file,file.name);status.textContent=text[14];
  }
  save.onclick=download;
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
