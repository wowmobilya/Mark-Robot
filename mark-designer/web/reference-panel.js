"use strict";
(()=>{
  const panel=document.getElementById("modelPanel");if(!panel)return;
  const strings={
    coffeeSize:["مقاس طاولة وسط 110 × 55 × 45 سم","Coffee-table size 110 × 55 × 45 cm","Sehpa ölçüsü 110 × 55 × 45 cm","Table basse 110 × 55 × 45 cm","Журнальный стол 110 × 55 × 45 см"],
    studioShot:["لقطة كتالوج للتصميم المرجعي","Reference catalogue render","Referans katalog görseli","Rendu catalogue du modèle de référence","Каталожный рендер образца"],
    title:["مجموعة الأثاث العضوي","Organic furniture collection","Organik mobilya koleksiyonu","Collection de mobilier organique","Коллекция органической мебели"],
    type:["الموديل","Model","Model","Modèle","Модель"],trio:["ثلاث طاولات متداخلة","Three nesting tables","Üçlü zigon sehpa","Trois tables gigognes","Три вложенных столика"],
    media:["وحدة تلفزيون","TV console","TV ünitesi","Meuble TV","Тумба под ТВ"],finish:["التشطيب","Finish","Kaplama","Finition","Отделка"],
    travertine:["ترافرتين","Travertine","Traverten","Travertin","Травертин"],burgundy:["خمري","Burgundy","Bordo","Bordeaux","Бордовый"],
    layout:["وضعية الطاولات","Table layout","Sehpa yerleşimi","Disposition des tables","Положение столиков"],
    closed:["مضمومة","Nested","İç içe","Emboîtées","Вложены"],quarter:["مفتوحة جزئيًا","Partly open","Kısmen açık","Partiellement ouvertes","Частично раздвинуты"],open:["ممتدة","Extended","Açılmış","Déployées","Раздвинуты"],
    dims:["أبعاد التصنيع (مم)","Fabrication dimensions (mm)","Üretim ölçüleri (mm)","Cotes de fabrication (mm)","Производственные размеры (мм)"],
    width:["العرض","Width","Genişlik","Largeur","Ширина"],depth:["العمق","Depth","Derinlik","Profondeur","Глубина"],height:["الارتفاع","Height","Yükseklik","Hauteur","Высота"],thickness:["سماكة اللوح","Panel thickness","Levha kalınlığı","Épaisseur du panneau","Толщина плиты"],
    create:["فتح هذه النسخة للتحرير","Open this version for editing","Bu sürümü düzenle","Ouvrir cette version pour modification","Открыть вариант для редактирования"],
    warn:["سيحلّ هذا التصميم محلّ الموديل المفتوح. يمكنك تنزيل نسخة من عملك أولًا.","This will replace the open model. You can download a copy of your work first.","Bu tasarım açık modelin yerine geçer. Önce çalışmanızın bir kopyasını indirebilirsiniz.","Ce choix remplacera le modèle ouvert. Vous pouvez d’abord télécharger une copie de votre travail.","Этот вариант заменит открытую модель. Сначала можно скачать копию текущей работы."],
    backup:["تنزيل عملي وفتح النسخة","Download my work and open","Çalışmamı indir ve aç","Télécharger mon travail et ouvrir","Скачать мою работу и открыть"],
    replace:["استبدال الموديل","Replace model","Modeli değiştir","Remplacer le modèle","Заменить модель"],cancel:["إلغاء","Cancel","İptal","Annuler","Отмена"],
    ready:["فُتحت النسخة للتحرير.","Version opened for editing.","Sürüm düzenlemeye açıldı.","Version ouverte pour modification.","Вариант открыт для редактирования."],
    invalid:["راجع الأبعاد المدخلة.","Check the dimensions.","Ölçüleri kontrol edin.","Vérifiez les dimensions.","Проверьте размеры."],
    preview:["معاينة المجموعة","Collection preview","Koleksiyon önizlemesi","Aperçu de la collection","Предпросмотр коллекции"]
  };
  const el=tag=>document.createElement(tag),labelled=[],opts=[],fields={},t=k=>strings[k][Math.max(0,["ar","en","tr","fr","ru"].indexOf(window.DesignerLanguage?.current?.()))];
  function name(node,k){labelled.push([node,k]);node.textContent=t(k);return node;}
  function btn(k){const b=name(el("button"),k);b.type="button";b.className="secondary";return b;}
  const fold=el("details"),summary=name(el("summary"),"title"),body=el("div"),options=el("div"),preview=el("canvas"),sizes=el("details"),grid=el("div"),actions=el("div"),confirm=el("div"),msg=el("p"),go=btn("create");
  fold.id="referenceCollection";fold.className="studio-fold";body.style.cssText="display:grid;gap:9px";options.style.cssText=grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
  preview.width=420;preview.height=250;preview.style.cssText="width:100%;border-radius:9px;background:var(--mark-input);border:1px solid var(--mark-border)";
  msg.setAttribute("role","status");go.className="primary";actions.className="buttons";confirm.hidden=true;confirm.style.cssText="padding:9px;border-inline-start:3px solid var(--action);background:var(--mark-input)";
  const backup=btn("backup"),replace=btn("replace"),cancel=btn("cancel");actions.append(backup,replace,cancel);confirm.append(name(el("p"),"warn"),actions);
  function field(parent,key,control){const l=el("label");l.append(name(el("span"),key),control);parent.append(l);return l;}
  function select(key,items){const c=el("select");c.id="reference-"+key;for(const item of items){const o=new Option(t(item),item);opts.push([o,item]);c.add(o);}field(options,key,c);return c;}
  const kind=select("type",["trio","media"]),finish=select("finish",["travertine","burgundy"]),layout=select("layout",["closed","quarter","open"]);
  for(const key of ["width","depth","height","thickness"]){const f=el("input");f.type="number";f.min="1";f.max="10000";f.step="any";f.inputMode="decimal";f.id="reference-"+key;fields[key]=f;field(grid,key,f);}
  sizes.append(name(el("summary"),"dims"),grid);body.append(options,preview,sizes,go,confirm,msg);fold.append(summary,body);panel.querySelector(".brief")?.after(fold);if(!fold.isConnected)panel.append(fold);
  const hero=el("figure"),shot=el("img"),imageLink=el("a");
  hero.style.cssText="margin:0";imageLink.target="_blank";imageLink.rel="noopener";
  shot.loading="lazy";shot.decoding="async";shot.style.cssText="width:100%;height:auto;display:block;aspect-ratio:1.6;object-fit:cover;border-radius:10px";
  imageLink.onclick=e=>{if(window.MarkGallery){e.preventDefault();MarkGallery.reference(imageLink.href,t("studioShot"));}};imageLink.append(shot);hero.append(imageLink,name(el("figcaption"),"studioShot"));body.prepend(hero);
  const coffee=btn("coffeeSize");sizes.append(coffee);
  function sample(){coffee.hidden=kind.value!=="trio";const path="./examples/collection-room-"+(kind.value==="media"?"media":"trio")+".jpg";shot.src=path;shot.alt=t("studioShot");imageLink.href=path;}
  coffee.onclick=()=>{fields.width.value=1100;fields.depth.value=550;fields.height.value=450;draw();};
  kind.addEventListener("change",sample);
  fold.addEventListener("toggle",()=>{if(fold.open)sample();});
  if(new URLSearchParams(location.search).get("collection")==="1"){
    fold.open=true;requestAnimationFrame(()=>fold.scrollIntoView({block:"start"}));
  }
  let staged=null,timer;
  function defaults(){
    const m=window.MarkReferenceCollection?.build(kind.value,{});
    const ranges=kind.value==="trio"?[[420,1400],[300,950],[320,850],[12,25]]:[[1000,3000],[260,800],[320,900],[12,25]];
    for(const [i,key] of Object.keys(fields).entries()){fields[key].min=ranges[i][0];fields[key].max=ranges[i][1];if(m)fields[key].value=m.parameters[key];}
  }
  function draft(){
    const data={state:kind.value==="trio"?layout.value:"closed",finish:finish.value};
    for(const [k,f] of Object.entries(fields)){if(!f.checkValidity()||!Number.isFinite(f.valueAsNumber))throw Error(t("invalid"));data[k]=f.valueAsNumber;}
    return MarkReferenceCollection.build(kind.value,data);
  }
  function draw(){
    clearTimeout(timer);staged=null;go.disabled=true;confirm.hidden=true;msg.textContent="";layout.parentElement.hidden=kind.value!=="trio";
    const ctx=preview.getContext("2d");ctx.clearRect(0,0,preview.width,preview.height);
    try{
      const m=draft(),mesh=orbitMesh(m),view={basis:orbitBasis(-.95,.49),scale:[.64,1.08],explode:0};
      const shadow=el("canvas"),stage=el("canvas");for(const c of [shadow,stage]){c.width=preview.width;c.height=preview.height;}
      orbitShadowCanvas(shadow,mesh,view);orbitSoftware(stage)(mesh,view,orbitFinish(m.material));ctx.drawImage(shadow,0,0);ctx.drawImage(stage,0,0);
      staged=m;go.disabled=false;
    }catch(e){msg.textContent=e.message||t("invalid");}
  }
  fold.addEventListener("input",e=>{e.stopPropagation();go.disabled=true;confirm.hidden=true;clearTimeout(timer);timer=setTimeout(draw,100);});
  fold.addEventListener("change",e=>{e.stopPropagation();if(e.target===kind)defaults();draw();});
  fold.ontoggle=()=>{if(fold.open){if(!fields.width.value)defaults();draw();}};
  go.onclick=()=>{draw();if(staged){confirm.hidden=false;backup.focus();}};
  cancel.onclick=()=>{confirm.hidden=true;go.focus();};
  async function accept(save){
    const candidate=staged;if(!candidate||confirm.hidden)return;
    backup.disabled=replace.disabled=true;
    try{if(save)await MarkDesignerProjects.downloadCurrent();await MarkDesignerProjects.openModel(candidate);confirm.hidden=true;msg.textContent=t("ready");}
    catch(e){msg.textContent=e.message;}finally{backup.disabled=replace.disabled=false;}
  }
  replace.onclick=()=>accept(false);backup.onclick=()=>accept(true);
  function localize(){for(const [node,k] of [...labelled,...opts])node.textContent=t(k);preview.setAttribute("aria-label",t("preview"));}
  window.addEventListener("designer-language-change",localize);document.addEventListener("designer-language-change",localize);localize();
})();
