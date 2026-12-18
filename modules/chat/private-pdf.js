/* Render private PDF bytes locally. Only the renderer and its public support files have URLs. */
(function(root) {
  'use strict';
  const base = new URL('../../vendor/pdfjs/', document.currentScript.src);
  const labels = {
    ar:['السابق','التالي','تكبير','تصغير','تعذّر عرض الملف','هذا الملف محمي بكلمة مرور'],
    en:['Previous','Next','Zoom in','Zoom out','Cannot display this file','This file is password protected'],
    tr:['Önceki','Sonraki','Yakınlaştır','Uzaklaştır','Dosya görüntülenemedi','Dosya parola korumalı'],
    fr:['Précédent','Suivant','Agrandir','Réduire','Impossible d’afficher ce fichier','Ce fichier est protégé par un mot de passe'],
    ru:['Назад','Далее','Увеличить','Уменьшить','Не удалось открыть файл','Файл защищён паролем']
  };
  async function render({container,blob,signal,lang,title}) {
    if(signal.aborted)return;
    const words=labels[lang]||labels.en;
    const doc=container.ownerDocument, toolbar=doc.createElement('div'), frame=doc.createElement('div');
    toolbar.style.cssText='display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px';
    frame.style.cssText='overflow:auto;max-height:65dvh;min-width:0;text-align:center';
    const count=doc.createElement('span'), canvas=doc.createElement('canvas');
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label',title);frame.append(canvas);
    let task, pdf,painting,serial=0,page=1,zoom=1;
    const controls=words.slice(0,4).map((name,i)=>{
      const b=doc.createElement('button');b.type='button';b.textContent=name;b.disabled=true;
      b.onclick=()=>{if(!pdf||signal.aborted)return;
        if(i===0)page--;else if(i===1)page++;else zoom=Math.max(1,Math.min(2.5,zoom+(i===2?.5:-.5)));
        void paint();
      };
      toolbar.append(b);return b;
    });
    toolbar.insertBefore(count,controls[1]);container.append(toolbar,frame);
    const stop=()=>{serial++;painting?.cancel();if(task)void task.destroy().catch(()=>{});canvas.width=canvas.height=0;toolbar.remove();frame.remove();};
    signal.addEventListener('abort',stop,{once:true});
    function error(e){if(signal.aborted)return;frame.textContent=words[e?.name==='PasswordException'?5:4];}
    async function paint(){
      const ticket=++serial,number=page,previous=painting;previous?.cancel();
      controls[0].disabled=number<=1;controls[1].disabled=number>=pdf.numPages;
      controls[2].disabled=zoom>=2.5;controls[3].disabled=zoom<=1;
      const fmt=new Intl.NumberFormat(lang||'en',{numberingSystem:'latn'});
      count.textContent=fmt.format(number)+' / '+fmt.format(pdf.numPages);
      try{
        if(previous)await previous.promise.catch(()=>{});
        if(ticket!==serial)return;
        const sheet=await pdf.getPage(number);if(ticket!==serial)return;
        const original=sheet.getViewport({scale:1}),width=Math.max(160,frame.clientWidth||320)*zoom;
        const viewport=sheet.getViewport({scale:width/original.width});
        const ratio=Math.min(root.devicePixelRatio||1,2,Math.sqrt(4000000/(viewport.width*viewport.height)));
        canvas.width=Math.max(1,Math.floor(viewport.width*ratio));canvas.height=Math.max(1,Math.floor(viewport.height*ratio));
        canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
        painting=sheet.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0]});await painting.promise;
      }catch(e){if(ticket===serial)error(e);}
    }
    try{
      const [lib,data]=await Promise.all([import(new URL('pdf.min.mjs',base).href),blob.arrayBuffer()]);
      if(signal.aborted)return;
      lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',base).href;
      task=lib.getDocument({data:new Uint8Array(data),isEvalSupported:false,enableXfa:false,
        cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,
        wasmUrl:new URL('wasm/',base).href});
      pdf=await task.promise;if(!signal.aborted)await paint();
    }catch(e){error(e);}
  }
  root.WFPrivatePdf=Object.freeze({render});
})(window);
