import '../gallery/exports.js';

const languages=['en','ar','tr','fr','ru'];
const labels={
  title:['Model instruction booklet','كتيّب تعليمات الموديل','Model talimat kitapçığı','Livret du modèle','Инструкция к модели'],
  parts:['Parts and drawing dimensions','القطع وأبعاد الرسم','Parçalar ve çizim ölçüleri','Pièces et cotes du dessin','Детали и размеры чертежа'],
  assembly:['Model assembly notes','ملاحظات التجميع في الموديل','Model montaj notları','Notes de montage du modèle','Примечания по сборке модели'],
  notes:['Manufacturing instructions entered by you','تعليمات التصنيع التي تدخلها','Girdiğiniz üretim talimatları','Vos consignes de fabrication','Ваши производственные указания'],
  download:['Download PDF','تنزيل PDF','PDF indir','Télécharger le PDF','Скачать PDF'],
  archive:['Download workshop ZIP','تنزيل حزمة الورشة ZIP','Atölye ZIP dosyasını indir','Télécharger le ZIP d’atelier','Скачать ZIP мастерской'],
  archiveHelp:['The ZIP includes the editable model, cushion DXF, booklet, and fabric order or fit report.','تضم الحزمة النموذج القابل للتعديل، وملف DXF للمخدات، والكتيّب، وبطاقة القماش أو تنبيه المقاس.','ZIP; düzenlenebilir modeli, minder DXF dosyasını, kitapçığı ve kumaş siparişini veya uyum raporunu içerir.','Le ZIP contient le modèle modifiable, le DXF des coussins, le livret et la fiche ou le contrôle de tissu.','В ZIP входят редактируемая модель, DXF подушек, руководство и ведомость ткани или отчёт о проверке.'],
  close:['Close','إغلاق','Kapat','Fermer','Закрыть'],
  thickness:['Thickness','السماكة','Kalınlık','Épaisseur','Толщина'],
  quantity:['Quantity','الكمية','Adet','Quantité','Количество'],
  dimensions:['Profile dimensions','أبعاد المسقط','Profil ölçüleri','Dimensions du profil','Размеры профиля'],
  material:['Material','الخامة','Malzeme','Matériau','Материал'],
  plan:['Top view','المسقط العلوي','Üst görünüş','Vue de dessus','Вид сверху'],
  error:['Could not save the PDF','تعذّر حفظ ملف PDF','PDF kaydedilemedi','Échec de l’enregistrement du PDF','Не удалось сохранить PDF'],
  archiveError:['Could not save the ZIP','تعذّر حفظ حزمة ZIP','ZIP kaydedilemedi','Échec de l’enregistrement du ZIP','Не удалось сохранить ZIP']
};
const strings=lang=>Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,v[Math.max(0,languages.indexOf(lang))]]));
export function bookletTitle(lang){return strings(lang).title;}
export function extractParts(model,size){
  return (model.parts||[]).map(part=>{
    let width,height;
    if(size)({width,height}=size(part));
    else if(part.outline?.length){
      const xs=part.outline.map(p=>p[0]),ys=part.outline.map(p=>p[1]);
      width=Math.max(...xs)-Math.min(...xs);height=Math.max(...ys)-Math.min(...ys);
    }
    return {name:part.name||part.id,width,height,thickness:part.thickness,quantity:part.quantity,material:part.material||model.material};
  });
}
export async function createBooklet({model,lang='en',size,notes=''}) {
  const t=strings(lang),rtl=lang==='ar',nf=new Intl.NumberFormat(lang,{maximumFractionDigits:3});
  const measurements=value=>rtl?'\u2066'+value+'\u2069':value;
  const pages=[],canvas=document.createElement('canvas');canvas.width=900;canvas.height=1273;
  const g=canvas.getContext('2d'),edge=rtl?842:58;
  let y=0;
  const font=(bold=false)=>{g.font=(bold?'bold ':'')+'24px Arial, sans-serif';};
  function start(){
    g.fillStyle='#fff';g.fillRect(0,0,900,1273);g.direction=rtl?'rtl':'ltr';g.textAlign=rtl?'right':'left';
    g.fillStyle='#254c56';font(true);g.fillText(t.title,edge,66);
    g.fillStyle='#34434a';font();g.fillText(String(pages.length+1),edge,1220);y=118;
  }
  function finish(){pages.push(canvas.toDataURL('image/jpeg',0.94));}
  function line(value,bold){
    if(y>1150){finish();start();}
    font(bold);g.fillStyle=bold?'#214e5a':'#192e37';g.fillText(value,edge,y);y+=37;
  }
  function paragraph(value,bold=false){
    for(const para of String(value).split(/\r?\n/)){
      font(bold);let row='';
      for(const word of para.split(/\s+/)){
        const candidate=row?row+' '+word:word;
        if(row&&g.measureText(candidate).width>780){line(row,bold);row='';}
        if(row)row+=' ';
        for(const char of word){if(row&&g.measureText(row+char).width>780){line(row,bold);row='';}row+=char;}
      }
      if(row)line(row,bold);
    }
  }
  function topView({polygons,left,top,width,depth}){
    if(!(width>0&&depth>0&&polygons.length))return;
    const scale=Math.min(740/width,290/depth),height=depth*scale;
    if(y+height+90>1150){finish();start();}
    paragraph(t.plan,true);
    const originX=(900-width*scale)/2;
    g.strokeStyle='#a8bbc0';g.lineWidth=2;
    g.strokeRect(originX,y,width*scale,height);
    for(const shape of polygons){
      g.beginPath();
      shape.forEach(([x,py],i)=>g[i?'lineTo':'moveTo'](originX+(x-left)*scale,y+(py-top)*scale));
      g.closePath();g.fillStyle='#e4eeed';g.fill();g.strokeStyle='#315764';g.stroke();
    }
    y+=height+33;
    paragraph(measurements(nf.format(width)+' × '+nf.format(depth)+' mm'));
  }
  start();paragraph(model.name,true);
  if(model.plan)topView(model.plan);
  if(model.summary?.length)for(const item of model.summary)paragraph(item);
  const parts=extractParts(model,size);
  if(parts.length){y+=12;paragraph(t.parts,true);}
  for(const part of parts){
    paragraph(part.name,true);
    if(Number.isFinite(part.width)&&Number.isFinite(part.height))paragraph(t.dimensions+' · '+measurements(nf.format(part.width)+' × '+nf.format(part.height)+' mm'));
    if(Number.isFinite(part.thickness))paragraph(t.thickness+' · '+measurements(nf.format(part.thickness)+' mm'));
    if(Number.isFinite(part.quantity))paragraph(t.quantity+' · '+nf.format(part.quantity));
    if(part.material)paragraph(t.material+' · '+part.material);
    y+=10;
  }
  if(model.assembly?.length){paragraph(t.assembly,true);for(const step of model.assembly)paragraph(step);}
  if(notes.trim()){paragraph(t.notes,true);paragraph(notes);}
  finish();return window.WFGalleryExports.pdfBlob(pages);
}
export function openBooklet({model,lang='en',size,host=document.body,active=()=>true,archive}){
  const t=strings(lang),dialog=document.createElement('dialog');dialog.dir=lang==='ar'?'rtl':'ltr';dialog.dataset.modelBooklet='';
  dialog.style.cssText='max-width:min(32rem,90vw);padding:1.4rem;border:1px solid #789099;border-radius:16px;color:CanvasText;background:Canvas;font:inherit';
  const header=document.createElement('h2');header.textContent=t.title;dialog.setAttribute('aria-label',t.title);
  const name=document.createElement('p');name.translate=false;name.textContent=model.name;
  const label=document.createElement('label');label.textContent=t.notes;
  const notes=document.createElement('textarea');notes.rows=5;notes.maxLength=16000;notes.style.cssText='display:block;width:100%;box-sizing:border-box;margin:.5rem 0 1rem;font:inherit';label.append(notes);
  const save=document.createElement('button'),zip=document.createElement('button'),close=document.createElement('button'),status=document.createElement('p');status.setAttribute('role','status');
  save.type=close.type='button';save.textContent=t.download;close.textContent=t.close;close.onclick=()=>dialog.close();
  zip.type='button';zip.textContent=t.archive;
  const current=()=>dialog.open&&active();
  async function download(includeArchive){
    if(!current())return;
    save.disabled=zip.disabled=true;status.textContent='';
    try{
      const pdf=await createBooklet({model,lang,size,notes:notes.value});
      if(!current())return;
      const file=includeArchive?await archive(pdf):{blob:pdf,name:model.name+' - '+t.title+'.pdf'};
      if(current()){
        window.WFGalleryExports.linkDownload(file.blob,file.name);
        dialog.close();
      }
    }catch{if(current())status.textContent=includeArchive?t.archiveError:t.error;}
    finally{save.disabled=zip.disabled=false;}
  }
  save.onclick=()=>download(false);
  zip.onclick=()=>download(true);
  dialog.append(header,name,label);
  if(archive){
    const contents=document.createElement('p');contents.textContent=t.archiveHelp;
    dialog.append(contents);
  }
  dialog.append(save);
  if(archive)dialog.append(zip);
  dialog.append(close,status);dialog.addEventListener('close',()=>dialog.remove(),{once:true});host.append(dialog);dialog.showModal();
}
