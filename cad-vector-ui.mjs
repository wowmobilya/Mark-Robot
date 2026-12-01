const words={
  ar:{title:'تحويل الرسم إلى محيطات',help:'اختر المحيطات المطلوبة وراجعها. قد تظهر حافتا الخط كمحيطين، والفتحات لا تُصنّف تلقائياً كقص داخلي.',loading:'جارٍ تحليل الصورة…',empty:'لم تُعثر محيطات مغلقة قابلة للتحرير.',item:'محيط',apply:'إضافة المحدد للرسم',cancel:'إلغاء',failed:'تعذّر تحليل الصورة أو إضافة المحيطات.',pick:'اختر محيطاً واحداً على الأقل.'},
  en:{title:'Convert drawing to outlines',help:'Select and review the outlines. A stroke may produce two contours; openings are not automatically classified as internal cuts.',loading:'Analyzing image…',empty:'No editable closed outlines found.',item:'Outline',apply:'Add selected to drawing',cancel:'Cancel',failed:'Could not analyze the image or add outlines.',pick:'Select at least one outline.'},
  tr:{title:'Çizimi konturlara dönüştür',help:'İstenen konturları seçip kontrol edin. Bir çizginin iki kenarı ayrı kontur olabilir; boşluklar otomatik iç kesim sayılmaz.',loading:'Görüntü inceleniyor…',empty:'Düzenlenebilir kapalı kontur bulunamadı.',item:'Kontur',apply:'Seçilenleri çizime ekle',cancel:'Vazgeç',failed:'Görüntü incelenemedi veya konturlar eklenemedi.',pick:'En az bir kontur seçin.'},
  fr:{title:'Convertir le dessin en contours',help:'Sélectionnez et vérifiez les contours. Un trait peut produire deux contours et les ouvertures ne sont pas automatiquement classées comme découpes internes.',loading:'Analyse de l’image…',empty:'Aucun contour fermé modifiable trouvé.',item:'Contour',apply:'Ajouter la sélection',cancel:'Annuler',failed:'Analyse ou ajout des contours impossible.',pick:'Sélectionnez au moins un contour.'},
  ru:{title:'Преобразовать рисунок в контуры',help:'Выберите и проверьте контуры. Линия может дать два контура, а отверстия не распознаются автоматически как внутренние вырезы.',loading:'Анализ изображения…',empty:'Замкнутые редактируемые контуры не найдены.',item:'Контур',apply:'Добавить выбранные',cancel:'Отмена',failed:'Не удалось обработать изображение или добавить контуры.',pick:'Выберите хотя бы один контур.'}
};

// The caller supplies the calibrated image scale and performs the atomic CAD commit.
export function openVectorReview({source,mmPerPixel,language='en',core,guard,onAccept}){
  if(!source||!Number.isFinite(mmPerPixel)||mmPerPixel<=0||!core||typeof guard!=='function'||typeof onAccept!=='function')throw Error('invalid input');
  const text=words[language]||words.en,owner=document.activeElement;
  const dialog=document.createElement('dialog');dialog.className='cad-photo-dialog cad-vector-dialog';dialog.dir=language==='ar'?'rtl':'ltr';
  const heading=document.createElement('h3');heading.textContent=text.title;
  const help=document.createElement('p');help.textContent=text.help;
  const canvas=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(source.width,source.height));
  canvas.width=Math.round(source.width*scale);canvas.height=Math.round(source.height*scale);
  canvas.style.cssText='display:block;max-width:100%;height:auto;max-height:38dvh;object-fit:contain';
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer;
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent=text.loading;
  const list=document.createElement('div');list.className='cad-vector-list';
  const apply=document.createElement('button'),cancel=document.createElement('button');
  apply.type=cancel.type='button';apply.className='cad-button cad-primary';cancel.className='cad-button';
  apply.textContent=text.apply;cancel.textContent=text.cancel;apply.disabled=true;
  const controls=document.createElement('div');controls.className='cad-vector-actions';controls.append(apply,cancel);
  dialog.append(heading,help,canvas,status,list,controls);document.body.append(dialog);
  let contours=[],worker=new Worker(new URL('./cad-vector-worker.js',import.meta.url)),closed=false;
  const chosen=new Set();
  function paint(){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);ctx.lineWidth=2;ctx.strokeStyle='#e03d15';
    for(const index of chosen){const contour=contours[index];ctx.beginPath();contour.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.stroke();}
  }
  worker.onmessage=event=>{
    if(closed)return;
    try{guard();}catch{dialog.close();return;}
    if(event.data.error){status.textContent=text.failed;return;}
    contours=event.data.contours;status.textContent=contours.length?'':text.empty;
    contours.forEach((contour,index)=>{
      const label=document.createElement('label'),input=document.createElement('input'),caption=document.createElement('span');
      input.type='checkbox';caption.textContent=text.item+' '+(index+1);
      input.addEventListener('change',()=>{if(input.checked)chosen.add(index);else chosen.delete(index);apply.disabled=chosen.size===0;paint();});
      label.append(input,caption);list.append(label);
    });
  };
  worker.onerror=()=>{if(!closed)status.textContent=text.failed;};
  apply.addEventListener('click',()=>{
    try{
      guard();if(!chosen.size){status.textContent=text.pick;return;}
      const sx=source.width/canvas.width*mmPerPixel,sy=source.height/canvas.height*mmPerPixel;
      const shapes=[...chosen].map(index=>({
        ...core.makeOutline(contours[index].points.map(([x,y])=>[x*sx,(canvas.height-y)*sy])),
        name:text.item+' '+(index+1)
      }));
      guard();onAccept(shapes);dialog.close();
    }catch{status.textContent=text.failed;}
  });
  cancel.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{closed=true;worker?.terminate();worker=null;dialog.remove();if(owner?.isConnected)owner.focus();},{once:true});
  dialog.showModal();worker.postMessage({width:canvas.width,height:canvas.height,pixels},[pixels]);
  return {close:()=>{if(dialog.open)dialog.close();}};
}
