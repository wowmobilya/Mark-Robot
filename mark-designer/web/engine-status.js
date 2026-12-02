"use strict";
(() => {
  const words={
    ar:["حالة محرك التصميم","أوزان تصنيف الصور","محفوظة على هذا الجهاز","لم يُعثر عليها على هذا الجهاز","تشغيل WebAssembly","متاح","غير متاح","آخر تحليل لصورة المشروع","لم تُحلّل صورة","تصنيف محلي بالنموذج","مراجعة يدوية","المصدر المبلّغ عنه","اختبار الاستدلال المحلي","جارٍ اختبار النموذج بعينة اصطناعية…","نجح تشغيل النموذج على هذا الجهاز","تعذّر اختبار الاستدلال","مصدر النموذج","محرك التشغيل","تحديث الحالة","فحص الذاكرة المؤقتة غير متاح"],
    en:["Design engine status","Image classification weights","Cached on this device","Not found on this device","WebAssembly runtime","Available","Unavailable","Last project image analysis","No image analysed","On-device model classification","Manual review","Reported source","Test on-device inference","Testing the model with a synthetic sample…","Inference succeeded on this device","Inference test unavailable","Model source","Inference runtime","Refresh status","Cache inspection unavailable"],
    tr:["Tasarım motoru durumu","Görüntü sınıflandırma ağırlıkları","Bu cihazda kayıtlı","Bu cihazda bulunamadı","WebAssembly çalışma ortamı","Kullanılabilir","Kullanılamıyor","Son proje görseli analizi","Görsel analiz edilmedi","Cihazda model sınıflandırması","Elle inceleme","Bildirilen kaynak","Cihazda çıkarımı test et","Model yapay örnekle test ediliyor…","Bu cihazda çıkarım başarılı","Çıkarım testi yapılamadı","Model kaynağı","Çıkarım ortamı","Durumu yenile","Önbellek incelenemiyor"],
    fr:["État du moteur de conception","Poids du classificateur","En cache sur cet appareil","Introuvables sur cet appareil","Environnement WebAssembly","Disponible","Indisponible","Dernière analyse d’image du projet","Aucune image analysée","Classification locale par modèle","Vérification manuelle","Source déclarée","Tester l’inférence locale","Test du modèle avec un échantillon synthétique…","Inférence réussie sur cet appareil","Test d’inférence indisponible","Source du modèle","Moteur d’inférence","Actualiser","Inspection du cache indisponible"],
    ru:["Состояние движка проектирования","Веса классификатора","Сохранены на устройстве","На устройстве не найдены","Среда WebAssembly","Доступна","Недоступна","Последний анализ изображения проекта","Изображение не анализировалось","Локальная классификация моделью","Ручная проверка","Указанный источник","Проверить локальную модель","Тест модели на синтетическом образце…","Модель успешно запущена на устройстве","Проверка модели недоступна","Источник модели","Среда выполнения","Обновить","Проверка кеша недоступна"]
  };
  const $=id=>document.getElementById(id),panel=$("modelPanel");if(!panel)return;
  const el=t=>document.createElement(t),copy=()=>words[window.DesignerLanguage?.current()]||words.ar;
  const box=el("details"),title=el("summary"),list=el("dl"),refresh=el("button"),test=el("button"),result=el("p"),links=el("p"),controls=el("div");
  box.id="designerEngineStatus";controls.className="buttons";for(const b of [refresh,test]){b.type="button";b.className="secondary";}controls.append(refresh,test);
  result.setAttribute("role","status");box.append(title,list,controls,result,links);panel.append(box);
  const sourceUrls=["https://huggingface.co/Xenova/clip-vit-base-patch32/tree/6b7c523703ae26e39be4b03774966f8571c7f523","https://github.com/microsoft/onnxruntime"];
  let version=0,busy=false,lastResult=null;
  function add(name,value){const term=el("dt"),desc=el("dd");term.textContent=name;desc.textContent=value;list.append(term,desc);}
  async function draw(){
    const run=++version,w=copy();title.textContent=w[0];refresh.textContent=w[18];test.textContent=w[12];result.textContent=lastResult==null?"":w[lastResult];
    links.replaceChildren(...sourceUrls.flatMap((href,i)=>{const a=el("a");a.href=href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=w[16+i];return i?[" · ",a]:[a];}));
    const wasm=typeof WebAssembly!=="undefined"&&WebAssembly.validate(Uint8Array.of(0,97,115,109,1,0,0,0));
    let cached=false,inspect=false;
    try{inspect=Boolean(window.caches&&window.MarkDesignerLocalAI);if(inspect)cached=await MarkDesignerLocalAI.hasModel();}catch{inspect=false;}
    if(run!==version)return;list.replaceChildren();add(w[1],w[!inspect?19:cached?2:3]);add(w[4],w[wasm?5:6]);
    const rec=typeof analysis==="object"&&analysis?analysis:null,src=rec?.source;
    add(w[7],!rec?w[8]:src==="local_ai"?w[9]:src==="manual"?w[10]:w[11]+(typeof src==="string"?" · "+src.slice(0,64):""));
    test.disabled=busy||!cached||!wasm;
  }
  test.onclick=async()=>{
    if(busy)return;busy=true;lastResult=13;await draw();
    try{
      const canvas=el("canvas");canvas.width=224;canvas.height=224;
      const ctx=canvas.getContext("2d");ctx.fillStyle="#eee";ctx.fillRect(0,0,224,224);ctx.fillStyle="#594231";ctx.fillRect(28,80,168,16);ctx.fillRect(42,96,14,74);ctx.fillRect(168,96,14,74);
      const probe=await new Promise(ok=>canvas.toBlob(ok,"image/png"));if(!probe)throw Error();
      const outcome=await MarkDesignerLocalAI.classify(probe);if(outcome?.source!=="local_ai"||!Number.isFinite(outcome.score))throw Error();
      lastResult=14;
    }catch{lastResult=15;}finally{busy=false;await draw();}
  };
  refresh.onclick=draw;box.ontoggle=()=>{if(box.open)draw();};
  const observer=new MutationObserver(()=>{if(box.open&&!busy)draw();});
  for(const id of ["localAiStatus","analysis"]){if($(id))observer.observe($(id),{childList:true,characterData:true,subtree:true});}
  title.textContent=copy()[0];
})();
