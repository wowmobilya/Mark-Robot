"use strict";
(function(root){
  const labels={
    ar:["مكتبة أفكار الورشة","ابحث في المواد والتصنيع وملاحظاتك","دليل الورشة على GitHub","ملاحظاتي على هذا الجهاز","اكتب نتيجة تجربة أو فكرة تريد الرجوع إليها","احفظ الملاحظة لحسابي على هذا الجهاز","إزالة","استعمل الفكرة في ملاحظة","لم أجد نتيجة مطابقة.","تعذّر فتح مكتبة المراجع.","تعذّر الوصول إلى التخزين المحلي.","حُفظت الملاحظة.","أُزيلت الملاحظة.","إعادة المحاولة","أضف إلى خطوات التجميع","أُضيف المرجع إلى خطوات التجميع.","لا تتّسع خطوات التجميع لهذا المرجع.","حفظ الملاحظات متاح عند فتح المصمم من حساب مارك المصرّح له."],
    en:["Workshop idea library","Search materials, construction and your notes","Workshop guide on GitHub","My notes on this device","Write a workshop observation or idea","Save note to my account on this device","Remove","Use idea in a note","No matching results.","Could not load the reference library.","Local storage is unavailable.","Note saved.","Note removed.","Retry","Add to assembly steps","Reference added to assembly steps.","The assembly steps have no room for this reference.","Open Designer from your authorized Mark account to save notes."],
    tr:["Atölye fikir kütüphanesi","Malzeme, yapım ve notlarınızda arayın","GitHub atölye rehberi","Bu cihazdaki notlarım","Bir deneme sonucu veya fikir yazın","Notu bu cihazda hesabıma kaydet","Kaldır","Fikri bir notta kullan","Eşleşen sonuç yok.","Kaynak kütüphanesi açılamadı.","Yerel depolamaya erişilemiyor.","Not kaydedildi.","Not kaldırıldı.","Yeniden dene","Montaj adımlarına ekle","Kaynak montaj adımlarına eklendi.","Montaj adımlarında bu kaynak için yer kalmadı.","Not kaydetmek için tasarımcıyı yetkili Mark hesabınızdan açın."],
    fr:["Bibliothèque d’idées d’atelier","Rechercher dans les matériaux, la fabrication et vos notes","Guide d’atelier sur GitHub","Mes notes sur cet appareil","Consignez un essai ou une idée d’atelier","Enregistrer pour mon compte sur cet appareil","Supprimer","Reprendre l’idée dans une note","Aucun résultat correspondant.","La bibliothèque de références est inaccessible.","Stockage local inaccessible.","Note enregistrée.","Note supprimée.","Réessayer","Ajouter aux étapes de montage","Référence ajoutée aux étapes de montage.","Les étapes de montage manquent de place pour cette référence.","Ouvrez le concepteur depuis votre compte Mark autorisé pour enregistrer des notes."],
    ru:["Библиотека идей мастерской","Поиск по материалам, изготовлению и своим заметкам","Справочник мастерской на GitHub","Мои заметки на этом устройстве","Запишите результат пробы или идею","Сохранить заметку для моего аккаунта на этом устройстве","Удалить","Использовать идею в заметке","Совпадений нет.","Не удалось открыть библиотеку.","Локальное хранилище недоступно.","Заметка сохранена.","Заметка удалена.","Повторить","Добавить в этапы сборки","Источник добавлен в этапы сборки.","В этапах сборки недостаточно места для этой записи.","Откройте конструктор из своей авторизованной учётной записи Mark для сохранения заметок."]
  };
  const guide="https://github.com/wowmobilya/Mark-Robot/blob/main/docs/workshop-ideas.md";
  const chairHeading={ar:"مراجع لهيكل الكرسي الخشبي الحالي",en:"References for the current wooden armchair frame",tr:"Seçili ahşap koltuk iskeleti için kaynaklar",fr:"Références pour l’ossature en bois du fauteuil actuel",ru:"Материалы для текущего деревянного каркаса кресла"};
  const fullDraft={ar:"لا تتّسع الملاحظة للمزيد.",en:"No room left in this note.",fr:"Cette note est trop longue.",tr:"Notta yeterli yer kalmadı.",ru:"В заметке недостаточно места."};
  const chairTopics=["exposed-sawn-legs","birch-plywood-stock","seat-webbing","foam-density-ifd","curved-upholstered-arms","unidentified-recliner"];
  const locale=language=>Object.hasOwn(labels,language)?language:"ar";
  const fold=value=>String(value).normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/ı/g,"i");
  const tokens=query=>fold(query).trim().split(/\s+/).filter(Boolean);
  function searchRecords(items,query,language,family){
    const terms=tokens(query);
    const matches=items.filter(row=>{
      const text=fold([row.id,row.source.label,...row.keywords,...Object.values(row.locales).flatMap(v=>[v.title,v.note])].join(" "));
      return terms.every(term=>text.includes(term));
    });
    if(!terms.length&&family==="armchair_frame"){
      const rank=row=>chairTopics.includes(row.id)?chairTopics.indexOf(row.id):chairTopics.length;
      matches.sort((a,b)=>rank(a)-rank(b));
    }
    return matches.map(row=>({id:row.id,kind:row.kind,...row.locales[locale(language)],source:row.source}));
  }
  function noteStore(getStorage,getScope){
    function prefix(owner){
      if(!owner||owner!==getScope())throw Error("account");
      return "mark-designer.workshop-idea.v1."+encodeURIComponent(owner)+".";
    }
    function list(owner){
      const keyPrefix=prefix(owner),storage=getStorage(),notes=[];
      for(let i=0;i<storage.length;i++){
        const key=storage.key(i);
        if(!key?.startsWith(keyPrefix))continue;
        let row;try{row=JSON.parse(storage.getItem(key));}catch{continue;}
        if(row?.id!==key.slice(keyPrefix.length)||typeof row.text!=="string"||row.text.length>1600||!Number.isFinite(row.time))continue;
        notes.push(row);
      }
      return notes.sort((a,b)=>b.time-a.time);
    }
    function add(owner,text){
      const keyPrefix=prefix(owner),value=text.trim();
      if(!value||value.length>1600)throw Error("note");
      const id=root.crypto.randomUUID();
      getStorage().setItem(keyPrefix+id,JSON.stringify({id,text:value,time:Date.now()}));
    }
    function remove(owner,id){getStorage().removeItem(prefix(owner)+id);}
    return {list,add,remove};
  }
  if(typeof module==="object"&&module.exports){module.exports={searchRecords,noteStore};return;}
  // DesignerLearning also supports a standalone workshop. Private notes require an actual account.
  function account(){
    if(root===root.parent)return null;
    const id=root.DesignerLearning?.scope();
    return id||null;
  }
  const notes=noteStore(()=>root.localStorage,account);
  let catalog;
  function load(){
    if(!catalog)catalog=fetch("./workshop-ideas.json",{credentials:"omit"}).then(async response=>{
      if(!response.ok)throw Error("catalog");
      const data=await response.json();
      if(data.version!==1||!Array.isArray(data.items))throw Error("catalog");
      return data.items;
    }).catch(error=>{catalog=null;throw error;});
    return catalog;
  }
  const current=()=>locale(root.DesignerLanguage?.current());
  // This lookup returns only the shared source catalog. Private user notes stay in the local panel.
  root.MarkWorkshopIdeas=Object.freeze({async search(query="",language=current(),family){return searchRecords(await load(),query,language,family);}});
  const el=(tag,text="")=>Object.assign(document.createElement(tag),{textContent:text});
  function button(text,fn){const b=el("button",text);b.type="button";b.className="secondary";b.onclick=fn;return b;}
  function link(label,url){const a=el("a",label);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;}
  function mount(){
    const panel=document.getElementById("filesPanel");
    if(!panel||document.getElementById("workshopIdeas"))return;
    const box=el("details"),summary=el("summary"),searchLabel=el("label"),searchText=el("span"),search=el("input"),guideLink=link("",guide);
    const context=el("h4"),results=el("div"),own=el("section"),notesHeading=el("h4"),noteList=el("ul"),draftLabel=el("label"),draftText=el("span"),draft=el("textarea"),status=el("p"),scopeHint=el("p");
    let visible=account(),revision=0;
    const t=()=>labels[current()];
    const save=button("",()=>{
      if(!visible||account()!==visible){resetScope();return;}
      try{notes.add(visible,draft.value);draft.value="";render();status.textContent=t()[11];}
      catch{status.textContent=t()[10];}
    });
    box.id="workshopIdeas";box.className="studio-fold";search.type="search";search.id="workshopIdeasQuery";search.maxLength=180;
    draft.rows=4;draft.maxLength=1600;draft.id="workshopIdeaNote";status.setAttribute("role","status");
    // Enter in a library search must not submit the surrounding project-export form.
    search.onkeydown=e=>{if(e.key==="Enter")e.preventDefault();};
    // Typing in the library is independent of the parent form's design-review state.
    box.addEventListener("input",event=>event.stopPropagation());
    search.oninput=()=>{status.textContent="";render();};draft.oninput=()=>{save.disabled=!draft.value.trim();};
    searchLabel.append(searchText,search);draftLabel.append(draftText,draft);own.append(notesHeading,noteList,draftLabel,save);
    box.append(summary,guideLink,searchLabel,context,results,own,scopeHint,status);panel.append(box);
    function resetScope(){
      visible=account();revision++;draft.value="";search.value="";noteList.replaceChildren();results.replaceChildren();status.textContent="";render();
    }
    function useText(text){
      const next=(draft.value.trim()?draft.value.trim()+"\n":"")+text;
      if(next.length>draft.maxLength){status.textContent=fullDraft[current()];return;}
      draft.value=next;save.disabled=false;draft.focus();
    }
    function assembly(row){
      const steps=document.getElementById("steps");
      if(!steps)return;
      const next=[steps.value.trim(),row.note+" ("+row.source.label+")"].filter(Boolean).join("\n");
      if(next.length>Math.min(4000,steps.maxLength>0?steps.maxLength:4000)){status.textContent=t()[16];return;}
      steps.value=next;steps.dispatchEvent(new Event("input",{bubbles:true}));status.textContent=t()[15];
    }
    async function render(){
      if(account()!==visible){resetScope();return;}
      const turn=++revision,l=t(),owner=visible;
      summary.textContent=l[0];guideLink.textContent=l[2];searchText.textContent=l[1];
      draftText.textContent=l[4];notesHeading.textContent=l[3];save.textContent=l[5];save.disabled=!draft.value.trim();
      own.hidden=!owner;scopeHint.hidden=!!owner;scopeHint.textContent=l[17];noteList.replaceChildren();
      if(!box.open)return;
      if(owner){
        try{
          const words=tokens(search.value);
          for(const row of notes.list(owner)){
            if(!words.every(term=>fold(row.text).includes(term)))continue;
            const li=el("li"),content=el("p",row.text);content.dir="auto";
            const remove=button(l[6],()=>{
              if(account()!==owner){resetScope();return;}
              try{notes.remove(owner,row.id);render();status.textContent=l[12];}catch{status.textContent=l[10];}
            });
            li.append(content,remove);noteList.append(li);
          }
        }catch{status.textContent=l[10];}
      }
      try{
        const family=document.getElementById("family")?.value;
        context.hidden=Boolean(search.value.trim())||family!=="armchair_frame";
        context.textContent=context.hidden?"":chairHeading[current()];
        const rows=await root.MarkWorkshopIdeas.search(search.value,current(),family);
        if(turn!==revision||account()!==owner)return;
        results.replaceChildren();
        if(!rows.length&&!noteList.childElementCount){results.append(el("p",l[8]));return;}
        for(const row of rows){
          const item=el("details"),heading=el("summary",row.title),actions=el("div");item.className="studio-fold";actions.className="buttons";
          const fullNote=row.title+"\n"+row.note+"\n"+row.source.url;
          if(owner)actions.append(button(l[7],()=>{
            if(account()!==owner){resetScope();return;}
            useText(fullNote);
          }));
          if(document.getElementById("steps"))actions.append(button(l[14],()=>{
            if(account()===owner)assembly(row);
          }));
          item.append(heading,el("p",row.note),link(row.source.label,row.source.url),actions);results.append(item);
        }
      }catch{
        if(turn===revision)results.replaceChildren(el("p",l[9]),button(l[13],render));
      }
    }
    box.addEventListener("toggle",render);document.addEventListener("designer-scope-change",resetScope);
    document.addEventListener("designer-model-updated",()=>{if(box.open&&!search.value.trim())render();});
    document.getElementById("family")?.addEventListener("change",()=>{if(box.open&&!search.value.trim())render();});
    document.addEventListener("designer-language-change",()=>{status.textContent="";render();});
    root.addEventListener("storage",event=>{if(visible&&(!event.key||event.key.startsWith("mark-designer.workshop-idea.v1.")))render();});
    render();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})(globalThis);
