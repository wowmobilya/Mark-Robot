"use strict";
(function(root){
  const languages=["ar","en","tr","fr","ru"];
  const copy={
    title:["خطة قصّ أعواد هيكل الكرسي","Armchair timber cutting plan","Koltuk iskeleti kereste kesim planı","Débit des barres du fauteuil","Раскрой брусков для кресла"],
    stock:["طول العود المتاح بعد تسوية الأطراف (مم)","Usable stock length after trimming ends (mm)","Uçları düzeltildikten sonra kullanılabilir boy (mm)","Longueur utile après dressage des bouts (mm)","Полезная длина после торцовки (мм)"],
    kerf:["عرض شق المنشار (مم)","Saw kerf (mm)","Testere kesim payı (mm)","Largeur du trait de scie (mm)","Ширина пропила (мм)"],
    refresh:["حدّث الخطة من القطع الحالية","Update from current parts","Güncel parçalardan hesapla","Actualiser depuis les pièces","Обновить по текущим деталям"],
    family:["اختر هيكل الكرسي الخشبي لعرض خطة أعواده.","Select the wooden armchair frame to plan its timber.","Kereste planı için ahşap koltuk iskeletini seçin.","Choisissez l’ossature en bois du fauteuil pour établir le débit.","Выберите деревянный каркас кресла для расчёта раскроя."],
    invalid:["أدخل طولاً موجباً وعرض شق بين الصفر وطول العود.","Enter a positive stock length and a kerf between zero and that length.","Pozitif boy girin. Kesim payı sıfır ile bu boy arasında olmalı.","Saisissez une longueur positive et un trait compris entre zéro et cette longueur.","Введите положительную длину. Ширина пропила должна находиться в пределах от нуля до этой длины."],
    model:["راجع الموديل وثبّت تعديلات القطع أولاً.","Check the model and apply pending part edits first.","Modeli kontrol edin ve bekleyen parça düzenlemelerini uygulayın.","Vérifiez le modèle et validez les modifications des pièces.","Проверьте модель и примените изменения деталей."],
    convention:["تُحسب الأطوال مع اتجاه العود. يحجز كل فصل عرض شق واحد، ويُحسب شق أخير عند فصل الباقي. تستخدم القطعة المطابقة لنهاية العود الطرف الجاهز.","Lengths follow the stock axis. Each separation uses one kerf, including the cut that releases an offcut. A blank ending exactly at the stock end uses the prepared end.","Boylar kereste eksenindedir. Artanı ayıran kesim dahil her ayırmada bir kesim payı kullanılır. Tam boya ulaşan parça hazır ucu kullanır.","Les longueurs suivent l’axe de la barre. Chaque séparation consomme un trait, y compris la coupe qui libère une chute. Une pièce arrivant en bout utilise le bout dressé.","Длины измеряются вдоль бруска. На каждое разделение приходится пропил, в том числе при отделении остатка. Если деталь доходит точно до конца бруска, используется готовый торец."],
    section:["الخامة والمقطع (عرض × سماكة، مم)","Material and section (width × thickness, mm)","Malzeme ve kesit (en × kalınlık, mm)","Matériau et section (largeur × épaisseur, mm)","Материал и сечение (ширина × толщина, мм)"],
    count:["عدد الأعواد","Stock lengths required","Gerekli kereste adedi","Barres nécessaires","Число брусков"],
    cuts:["القطع وأطوالها (مم)","Parts and lengths (mm)","Parçalar ve boyları (mm)","Pièces et longueurs (mm)","Детали и длины (мм)"],
    loss:["فاقد المنشار (مم)","Saw loss (mm)","Kesim kaybı (mm)","Perte de sciage (mm)","Потери на пропил (мм)"],
    remainder:["الباقي بعد الفصل (مم)","Remaining offcut (mm)","Ayrılan kalan parça (mm)","Chute disponible (mm)","Остаток после реза (мм)"],
    excluded:["قطع خارج خطة الأعواد","Parts outside the stock plan","Kereste planı dışında","Pièces hors débit des barres","Детали вне плана раскроя"],
    oversize:["أطول من العود المتاح","Longer than available stock","Mevcut keresteden uzun","Dépasse la longueur utile","Длиннее заготовки"],
    sheet:["قطعة لوح","Sheet stock","Levha parçası","Pièce en panneau","Листовая деталь"],
    untagged:["قطعة بروفيل أو خامة غير مصنّفة كعود مستقيم","Profile or stock not designated as straight timber","Profil veya düz kereste olarak tanımlanmamış parça","Profil ou pièce non désignée comme barre droite","Профиль или заготовка без маркировки прямого бруска"],
    geometry:["المحيط أو المقاس يحتاج إلى مراجعة","Review contour or dimensions","Konturu veya ölçüleri kontrol edin","Contour ou cotes à vérifier","Проверьте контур или размеры"],
    grain:["راجع محور العود واتجاه الألياف","Check stock axis and grain","Kereste ekseni ve lif yönünü kontrol edin","Vérifier l’axe et le fil du bois","Проверьте ось заготовки и волокна"],
    material:["حدّد خامة العود","Specify stock material","Kereste malzemesini belirtin","Préciser le matériau de la barre","Укажите материал бруска"]
  };
  const positive=value=>Number.isFinite(value)&&value>0;
  const sheetName=/(?:\b(?:mdf|hdf|osb|plywood|chipboard|particleboard|multiplex|kontrplak|sunta)\b|contreplaqu|агломерирован|фанер|мдф|дсп|كونتر|ابلكاج|أبلكاج|خشب (?:معاكس|مضغوط))/iu;
  function rectangle(outline){
    if(!Array.isArray(outline)||outline.length!==4||outline.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
    const u=[...new Set(outline.map(p=>p[0]))],v=[...new Set(outline.map(p=>p[1]))];
    if(u.length!==2||v.length!==2||new Set(outline.map(p=>p.join(","))).size!==4)return null;
    for(let i=0;i<4;i++){
      const a=outline[i],b=outline[(i+1)%4];
      if(a[0]!==b[0]&&a[1]!==b[1])return null;
    }
    return [Math.abs(u[0]-u[1]),Math.abs(v[0]-v[1])];
  }
  function inspect(part,modelMaterial){
    const material=String(part.material??modelMaterial??"").trim();
    if(part.stockType==="sheet"||sheetName.test(material))return {reason:"sheet"};
    if(part.stockType!=="straight_timber")return {reason:"untagged"};
    if(!material)return {reason:"material"};
    if(!["u","v"].includes(part.stockAxis)||(part.grain&&part.grain!=="longitudinal"))return {reason:"grain"};
    const spans=rectangle(part.outline);
    if(part.bend||!spans||!positive(part.thickness)||!spans.every(positive))return {reason:"geometry"};
    const along=part.stockAxis==="u"?0:1;
    return {material,length:spans[along],section:[spans[1-along],part.thickness]};
  }
  function timberPlan(spec,stockLength,kerf){
    if(!positive(stockLength)||!Number.isFinite(kerf)||kerf<0||kerf>stockLength)throw Error("invalid");
    if(spec?.parameters?.family!=="armchair_frame")throw Error("family");
    if(!Array.isArray(spec.parts))throw Error("model");
    const bySection=new Map(),excluded=[];
    for(const part of spec.parts){
      const cut=inspect(part,spec.material);
      if(cut.reason||cut.length>stockLength){
        excluded.push({id:part.id,reason:cut.reason||"oversize",...(cut.length?{length:cut.length}:{})});
        continue;
      }
      // Keep the labelled face width and thickness. Do not rotate stock or mix material designations.
      const key=JSON.stringify([cut.material,...cut.section]);
      if(!bySection.has(key))bySection.set(key,{material:cut.material,section:cut.section,cuts:[],boards:[]});
      bySection.get(key).cuts.push({id:part.id,length:cut.length});
    }
    const groups=[...bySection.values()];
    for(const group of groups){
      const ordered=group.cuts.sort((a,b)=>b.length-a.length);
      for(const cut of ordered){
        const tolerance=8*Number.EPSILON*stockLength;
        let board=group.boards.find(b=>b.used+kerf+cut.length<=stockLength+tolerance);
        if(!board){board={cuts:[],used:0};group.boards.push(board);}
        board.used+=cut.length+(board.cuts.length?kerf:0);board.cuts.push(cut);
      }
      for(const board of group.boards){
        const tail=Math.max(0,stockLength-board.used),endLoss=Math.min(tail,kerf);
        board.loss=(board.cuts.length-1)*kerf+endLoss;
        board.remainder=tail-endLoss;
        delete board.used;
      }
      delete group.cuts;
    }
    return {stockLength,kerf,groups,excluded,count:groups.reduce((n,g)=>n+g.boards.length,0)};
  }
  if(typeof module==="object"&&module.exports){module.exports={timberPlan};return;}
  root.MarkTimberPlan=Object.freeze({build:timberPlan});
  const el=(tag,txt="")=>Object.assign(document.createElement(tag),{textContent:txt});
  function mount(){
    const host=document.getElementById("filesPanel");if(!host||document.getElementById("timberPlan"))return;
    const fold=el("details"),heading=el("summary"),method=el("p"),fields=el("div"),status=el("p"),report=el("div"),refresh=el("button");
    fold.id="timberPlan";fold.className="studio-fold";fields.className="pair";
    function numeric(id,value){
      const label=el("label"),name=el("span"),input=el("input");input.id=id;input.type="number";input.min="0";input.step="any";input.value=value;
      // The surrounding form submits manufacturing exports. These controls belong to the stock report.
      input.setAttribute("form","timberPlanControls");input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();render();}};
      input.oninput=render;label.append(name,input);fields.append(label);return {name,input};
    }
    const stock=numeric("timberStockLength",2400),kerf=numeric("timberSawKerf",3);
    refresh.type="button";refresh.className="secondary";refresh.onclick=render;status.setAttribute("role","status");
    fold.addEventListener("input",event=>event.stopPropagation());
    fold.append(heading,method,fields,refresh,status,report);host.append(fold);
    function render(){
      const index=Math.max(0,languages.indexOf(root.DesignerLanguage?.current())),t=key=>copy[key][index];
      const fmt=value=>new Intl.NumberFormat(languages[index],{maximumFractionDigits:6,useGrouping:false}).format(value);
      heading.textContent=t("title");method.textContent=t("convention");stock.name.textContent=t("stock");kerf.name.textContent=t("kerf");refresh.textContent=t("refresh");
      report.replaceChildren();status.textContent="";
      if(!fold.open)return;
      try{
        if(typeof pieceDirty!=="undefined"&&pieceDirty)throw Error("model");
        const plan=timberPlan(model(),stock.input.valueAsNumber,kerf.input.valueAsNumber);
        status.textContent=t("count")+" · "+fmt(plan.count);
        for(const group of plan.groups){
          const title=el("h4",t("section")+" · "+group.material+" · "+group.section.map(fmt).join(" × ")),boards=el("ol");
          for(const board of group.boards){
            const li=el("li"),cuts=el("ul");
            for(const cut of board.cuts)cuts.append(el("li",cut.id+" · "+fmt(cut.length)));
            li.append(el("strong",t("cuts")),cuts,el("p",t("loss")+" · "+fmt(board.loss)+" / "+t("remainder")+" · "+fmt(board.remainder)));
            boards.append(li);
          }
          report.append(title,boards);
        }
        if(plan.excluded.length){
          const list=el("ul");
          for(const row of plan.excluded)list.append(el("li",row.id+" · "+t(row.reason)+(row.length?" · "+fmt(row.length)+" mm":"")));
          report.append(el("h4",t("excluded")),list);
        }
      }catch(error){status.textContent=t(["invalid","model","family"].includes(error.message)?error.message:"model");}
    }
    fold.ontoggle=render;document.addEventListener("designer-language-change",render);
    document.addEventListener("designer-scope-change",()=>{fold.open=false;report.replaceChildren();status.textContent="";});
    document.addEventListener("designer-model-updated",render);
    document.addEventListener("designer-render-ready",()=>{if(fold.open)render();});
    document.getElementById("design")?.addEventListener("input",event=>{
      if(fold.open&&!fold.contains(event.target))render();
    });
    render();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})(globalThis);
