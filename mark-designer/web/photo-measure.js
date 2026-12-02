"use strict";
(() => {
  const w={
    ar:["قياسات الصورة","ارسم نفس الصورة","اختر صورة أمامية لوجه مستوٍ. اختر نقطتين بينهما مسافة معروفة على هذا الوجه. القياسات تقريبية عند وجود منظور أو تشوّه.","معايرة","قياس نقطتين","تتبّع الحد","استخراج المحيط","تراجع عن نقطة","طول المرجع","تثبيت المقياس","سماكة القطعة (مم)","إنشاء قطعة قابلة للتعديل","قطعة مستقلة","إضافة إلى المشروع","تعديل قطعة محددة","اختر قطعة","اختر الصورة أولاً","اختر نقطتي المرجع وأدخل الطول الحقيقي.","راجع الحد فوق الصورة، ثم أدخل السماكة.","أضف ثلاث نقاط على الأقل وارسم محيطًا بسيطًا.","أدخل سماكة مقاسة.","محيط الصورة","حُفظت القطعة والقياسات.","المسافات المقاسة","المقياس","يحتاج النموذج المعدّل إلى إضافة القطعة أو اختيار قطعة بعينها.","تأكيد استبدال محيط هذه القطعة","إنشاء","أغلق","حدّد وجهًا واحدًا موازيًا للكاميرا. العمق والثقوب المخفية تحتاج قياسًا منفصلًا.","تتبّع يدوي","محيط آلي","تحديد نقطة جديدة يبدأ معايرة جديدة ويمسح القياسات القديمة.","طول","معلومات الصورة"],
    en:["Photo measurements","Trace this photo","Use a front-on view of a flat face. Pick two points a known distance apart on that face. Perspective and lens distortion reduce accuracy.","Calibrate","Measure two points","Trace outline","Detect outline","Undo point","Reference length","Set scale","Measured thickness (mm)","Create editable panel","Standalone panel","Append to project","Replace selected outline","Choose part","Choose an image first","Pick both reference points and enter their actual distance.","Review the outline on the image and enter the thickness.","Draw a simple outline with at least three points.","Enter the measured thickness.","Photo outline","Panel and measurements saved.","Measured distances","Scale","Append to this edited design or explicitly select a part.","Confirm outline replacement","Create","Close","Choose a face parallel to the camera. Depth and hidden holes require separate measurements.","Manual trace","Detected silhouette","A new calibration clears old distances.","Length","Photo reference"],
    tr:["Fotoğraf ölçüleri","Fotoğrafı çiz","Düz bir yüzün karşıdan fotoğrafında arası bilinen iki nokta seçin. Perspektif ve mercek ölçümü etkiler.","Kalibrasyon","İki nokta ölç","Kontur çiz","Konturu bul","Son noktayı al","Referans uzunluğu","Ölçeği ayarla","Ölçülen kalınlık (mm)","Düzenlenebilir parça","Bağımsız parça","Projeye ekle","Seçili konturu değiştir","Parça seç","Önce görsel seçin","İki noktayı seçin ve mesafeyi girin.","Konturu inceleyip kalınlığı girin.","En az üç noktalı basit kontur çizin.","Ölçülen kalınlığı girin.","Fotoğraf konturu","Parça ve ölçüler kaydedildi.","Ölçülen mesafeler","Ölçek","Düzenlenen modele ekleyin veya parça seçin.","Kontur değişimini onayla","Oluştur","Kapat","Kameraya paralel yüz seçin. Derinlik ve gizli delikler ayrıca ölçülür.","Elle çizim","Otomatik kontur","Yeni kalibrasyon eski mesafeleri temizler.","Uzunluk","Fotoğraf referansı"],
    fr:["Mesures photo","Tracer cette photo","Photographiez de face une surface plane. Sélectionnez deux points de distance connue. La perspective et la distorsion affectent les mesures.","Étalonner","Mesurer deux points","Tracer le contour","Détecter le contour","Annuler le point","Longueur de référence","Valider l’échelle","Épaisseur mesurée (mm)","Créer un panneau modifiable","Panneau indépendant","Ajouter au projet","Remplacer le contour choisi","Choisir une pièce","Choisissez une image","Sélectionnez deux points et entrez la distance réelle.","Vérifiez le contour puis entrez l’épaisseur.","Tracez au moins trois points sans croisement.","Entrez l’épaisseur mesurée.","Contour photo","Panneau et mesures enregistrés.","Distances mesurées","Échelle","Ajoutez au projet modifié ou sélectionnez une pièce.","Confirmer le remplacement","Créer","Fermer","La face doit être parallèle à la caméra. Profondeur et trous cachés se mesurent séparément.","Tracé manuel","Contour détecté","Un nouvel étalonnage efface les anciennes mesures.","Longueur","Référence photo"],
    ru:["Размеры по фото","Обвести фото","Снимите плоскую грань прямо и выберите две точки с известным расстоянием. Перспектива и объектив влияют на точность.","Калибровка","Измерить две точки","Обвести контур","Найти контур","Убрать точку","Длина эталона","Применить масштаб","Измеренная толщина (мм)","Создать деталь","Отдельная деталь","Добавить в проект","Заменить выбранный контур","Выберите деталь","Выберите изображение","Выберите две точки и задайте реальное расстояние.","Проверьте контур и укажите толщину.","Задайте простой контур из трёх точек или более.","Введите измеренную толщину.","Контур по фото","Деталь и размеры сохранены.","Измеренные расстояния","Масштаб","Добавьте к проекту или выберите деталь.","Подтвердить замену контура","Создать","Закрыть","Плоскость параллельна камере. Глубину и скрытые отверстия измеряют отдельно.","Ручная обводка","Найденный контур","Новая калибровка очищает старые размеры.","Длина","Исходное фото"]
  };
  const t=i=>(w[window.DesignerLanguage?.current?.()]||w.ar)[i], el=(tag)=>document.createElement(tag);
  const photo=document.getElementById("photo"),pane=document.getElementById("photoPane");
  if(!photo||!pane)return;
  const toggle=el("button"),panel=el("section"),canvas=el("canvas"),status=el("p"),stats=el("p"),distances=el("ol");
  const actions=el("div"),form=el("div"),operation=el("select"),target=el("select"),unit=el("select"),targetLabel=el("label");
  const title=el("h3"),intro=el("p"),note=el("p");status.setAttribute("role","status");canvas.setAttribute("role","img");
  const staticLabels=[],buttons={};
  function label(node,index){staticLabels.push([node,index]);node.textContent=t(index);return node;}
  function button(parent,index,fn){const b=label(el("button"),index);b.type="button";b.className="secondary";parent.append(b);b.onclick=fn;buttons[index]=b;return b;}
  function field(parent,index,type){const wrap=el("label"),span=label(el("span"),index),input=el("input");input.type=type;input.min=".001";input.max="100000";input.step="any";wrap.append(span,input);parent.append(wrap);return input;}
  for(const [dict,field,id,index] of [[families,"family","photo_panel",12],[shapes,"shape","photo_outline",21],[joints,"joint","single_panel",12]]){
    dict[id]=t(index);const entry=new Option(t(index),id);entry.hidden=true;document.getElementById(field).add(entry);staticLabels.push([entry,index]);
  }
  let state,source="",mode="cal",pending=[],wanted=false,open=false,restored=null,drawRequested=false;
  const fresh=()=>({version:1,image:[photo.naturalWidth,photo.naturalHeight],filename:typeof sourceImage!=="undefined"?sourceImage?.name||"":"",reference:[],referenceMM:null,outline:[],method:"manual",measures:[]});
  const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const scale=()=>state?.reference?.length===2&&state.referenceMM>0?state.referenceMM/distance(...state.reference):0;
  const dims=()=>({width:photo.naturalWidth,height:photo.naturalHeight});
  function validState(x){
    const {width,height}=dims(),p=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&a[0]>=0&&a[1]>=0&&a[0]<=width&&a[1]<=height;
    return x?.version===1 && typeof x.filename==="string" && x.filename.length<=255 && ["manual","detected"].includes(x.method) && x.image?.[0]===width && x.image?.[1]===height && Array.isArray(x.reference)&&x.reference.length<=2&&x.reference.every(p)&&
      (x.referenceMM==null||(x.reference.length===2&&distance(...x.reference)>0&&Number.isFinite(x.referenceMM)&&x.referenceMM>0&&x.referenceMM<=100000))&&
      Array.isArray(x.outline)&&x.outline.length<=512&&x.outline.every(p)&&Array.isArray(x.measures)&&x.measures.length<=100&&x.measures.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(p));
  }
  function resync(){
    const src=photo.getAttribute("src")||"";
    if(!photo.complete||!photo.naturalWidth||!src)return false;
    if(source!==src||!state){
      source=src;state=fresh();if(restored?.src===src&&validState(restored.value))state=structuredClone(restored.value);
      restored=null;mode=scale()?"measure":"cal";pending=[];length.value=state.referenceMM||"";unit.value="mm";thickness.value="";status.textContent="";operation.value="new";
    }
    return true;
  }
  function targets(){
    const selected=target.value;target.replaceChildren(new Option(t(15),""));
    try{for(const p of model().parts)target.add(new Option(p.id,p.id));}catch{}
    target.value=selected;targetLabel.hidden=operation.value!=="replace";
  }
  const sourced=()=>source && source===photo.getAttribute("src") && state && photo.complete && photo.naturalWidth;
  function snapshot(){return sourced()&&(state.reference.length||state.outline.length||state.measures.length)?structuredClone(state):null;}
  function prepare(){wanted=true;tab(false);if(!resync()){status.textContent=t(16);document.getElementById("file").click();return t(16);}
    open=true;panel.hidden=false;targets();draw();panel.scrollIntoView({block:"nearest"});return t(17);}
  function detectOutline(){
    const points=window.MarkAutoOutline.fromImage(photo);
    state.outline=points.map(([x,y])=>[x*photo.naturalWidth,y*photo.naturalHeight]);
    state.method="detected";
  }
  function drawPhoto(){
    drawRequested=true;
    const message=prepare();
    if(!sourced())return message;
    if(!state.outline.length){
      try{detectOutline();}catch{state.method="manual";}
    }
    operation.value="new";
    mode=scale()?"trace":"cal";tip(scale()?18:17);draw();return status.textContent;
  }
  function box(rect){const {width,height}=dims(),s=Math.min(rect.width/width,rect.height/height);return {s,x:(rect.width-width*s)/2,y:(rect.height-height*s)/2};}
  function draw(){
    if(!open||!resync())return;
    const rect=canvas.getBoundingClientRect();if(rect.width<=0||rect.height<=0)return;
    const dpr=Math.min(devicePixelRatio||1,3),ctx=canvas.getContext("2d"),{x,y,s}=box(rect);
    canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);ctx.scale(dpr,dpr);
    ctx.drawImage(photo,x,y,photo.naturalWidth*s,photo.naturalHeight*s);
    function line(points,color,close=false){
      if(!points.length)return;ctx.beginPath();points.forEach(([a,b],i)=>ctx[i?"lineTo":"moveTo"](x+a*s,y+b*s));if(close)ctx.closePath();
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();if(close){ctx.fillStyle=color+"22";ctx.fill();}
      ctx.fillStyle=color;for(const [a,b] of points){ctx.beginPath();ctx.arc(x+a*s,y+b*s,3.5,0,2*Math.PI);ctx.fill();}
    }
    line(state.outline,"#39dbc9",state.outline.length>=3);line(state.reference,"#ffba54");state.measures.forEach(p=>line(p,"#90adff"));line(pending,"#eeeeff");
    stats.textContent=scale()?t(24)+" · "+(+scale().toFixed(5))+" mm/px":"";
    if(scale()&&state.outline.length>=3){
      const extent=i=>{const values=state.outline.map(p=>p[i]);return +((Math.max(...values)-Math.min(...values))*scale()).toFixed(2);};
      stats.textContent+=' · '+extent(0)+' × '+extent(1)+' mm';
    }
    distances.replaceChildren(...state.measures.map(pair=>{const li=el("li");li.textContent=(+(distance(...pair)*scale()).toFixed(3))+" mm";return li;}));
    for(const [idx,key] of [[3,"cal"],[4,"measure"],[5,"trace"]])buttons[idx].setAttribute("aria-pressed",String(mode===key));
    buttons[4].disabled=buttons[5].disabled=buttons[6].disabled=!scale();buttons[9].disabled=state.reference.length!==2;buttons[27].disabled=!(scale()&&state.outline.length>=3);
  }
  function setMode(value){if(!resync())return;mode=value;pending=[];status.textContent=value==="cal"?t(32):value==="trace"?t(19):t(4);draw();}
  function tip(i){status.textContent=t(i);}
  function capture(event){
    if(!sourced()||!open)return;
    const rect=canvas.getBoundingClientRect(),{x,y,s}=box(rect),point=[(event.clientX-rect.left-x)/s,(event.clientY-rect.top-y)/s];
    if(point[0]<0||point[1]<0||point[0]>photo.naturalWidth||point[1]>photo.naturalHeight)return;
    if(mode==="trace"&&scale()){
      const nearest=state.outline.map(p=>distance(p,point)*s);
      const index=nearest.indexOf(Math.min(...nearest));
      if(index>=0&&nearest[index]<=12){
        const original=state.outline[index].slice(),owner=state,method=state.method;
        const pointer=event.pointerId;
        canvas.setPointerCapture(pointer);
        const move=e=>{
          if(e.pointerId!==pointer||state!==owner||!sourced())return;
          const rect=canvas.getBoundingClientRect(),v=box(rect);
          owner.outline[index]=[Math.max(0,Math.min(photo.naturalWidth,(e.clientX-rect.left-v.x)/v.s)),Math.max(0,Math.min(photo.naturalHeight,(e.clientY-rect.top-v.y)/v.s))];
          owner.method="manual";draw();
        };
        const finish=e=>{
          if(e.pointerId!==pointer)return;
          canvas.removeEventListener("pointermove",move);canvas.removeEventListener("lostpointercapture",finish);
          canvas.removeEventListener("pointerup",finish);canvas.removeEventListener("pointercancel",finish);
          if(e.type!=="pointerup"&&state===owner){owner.outline[index]=original;owner.method=method;draw();}
          canvas.onpointerdown=capture;
        };
        canvas.onpointerdown=null;canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",finish);canvas.addEventListener("pointercancel",finish);canvas.addEventListener("lostpointercapture",finish);return;
      }
    }
    if(mode==="cal"){
      if(state.reference.length===2){state.reference=[];state.referenceMM=null;state.measures=[];length.value="";}
      if(!state.reference.length||distance(state.reference[0],point)>.01)state.reference.push(point);
    }else if(mode==="measure"&&scale()){
      if(state.measures.length>=100)return;pending.push(point);if(pending.length===2){state.measures.push(pending);pending=[];}
    }else if(mode==="trace"&&state.outline.length<512){state.outline.push(point);state.method="manual";}
    draw();
  }
  function apply(){
    if(!sourced())return tip(16);
    const mm=thickness.valueAsNumber,k=scale(),a=state.outline;
    if(!Number.isFinite(mm)||mm<=0||mm>100000)return tip(20);
    if(!k||a.length<3)return tip(19);
    const minX=Math.min(...a.map(p=>p[0])),maxY=Math.max(...a.map(p=>p[1]));
    const outline=a.map(([x,y])=>[(x-minX)*k,(maxY-y)*k]);
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const overlap=(a,b,c,d)=>[0,1].every(j=>Math.max(a[j],b[j])>=Math.min(c[j],d[j])&&Math.max(c[j],d[j])>=Math.min(a[j],b[j]));
    const n=a.length,area=outline.reduce((v,p,i)=>v+cross([0,0],p,outline[(i+1)%n]),0);
    if(Math.abs(area)<.00001||outline.some((p,i)=>distance(p,outline[(i+1)%n])<.00001))return tip(19);
    for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;const p=a[i],q=a[(i+1)%n],r=a[j],z=a[(j+1)%n];if(overlap(p,q,r,z)&&cross(p,q,r)*cross(p,q,z)<=0&&cross(r,z,p)*cross(r,z,q)<=0)return tip(19);}
    if(outline.some(p=>p.some(v=>!Number.isFinite(v)||v>100000)))return tip(19);
    const before=model(),parts=structuredClone(before.parts),standalone=operation.value==="new";
    if(standalone&&(customParts||userEditedModel)){
      if(!drawRequested){tip(25);return;}
      const prompts={ar:"استبدال الموديل المفتوح بالقطعة المرسومة من الصورة؟",en:"Replace the open model with the part traced from this photo?",tr:"Açık model fotoğraftan çizilen parçayla değiştirilsin mi?",fr:"Remplacer le modèle ouvert par la pièce tracée sur cette photo ?",ru:"Заменить открытую модель деталью, обведённой по фото?"};
      if(!confirm(prompts[window.DesignerLanguage?.current?.()]||prompts.ar))return;
    }
    let part,edited=standalone?[]:parts;
    if(operation.value==="replace"){
      part=edited.find(p=>p.id===target.value);if(!part)return tip(15);
      if(!window.confirm(t(26)+" · "+part.id))return;
      const ox=Math.min(...part.outline.map(p=>p[0])),oy=Math.min(...part.outline.map(p=>p[1]));
      for(const p of outline){p[0]+=ox;p[1]+=oy;}
    }else{let id="Photo-Panel",i=2;while(edited.some(p=>p.id===id))id="Photo-Panel-"+i++;part={id,origin:[0,0,0],plane:"xy"};edited.push(part);}
    Object.assign(part,{outline,thickness:mm,photoReference:snapshot()});
    const oldSteps=document.getElementById("steps").value;
    if(standalone){document.getElementById("family").value="photo_panel";document.getElementById("shape").value="photo_outline";document.getElementById("joint").value="single_panel";document.getElementById("name").value=state.filename.replace(/\.[^.]+$/,"").slice(0,75)||t(21);
      for(const [key,val] of [["width",Math.max(...outline.map(p=>p[0]))],["depth",Math.max(...outline.map(p=>p[1]))],["height",mm],["thickness",mm]])document.getElementById(key).value=val;}
    customParts=edited;userEditedModel=true;updateGeometry(true);
    document.getElementById("steps").value=standalone?"":oldSteps;listPieces(edited,part.id);
    document.getElementById("review").checked=false;tip(22);document.dispatchEvent(new Event("designer-model-updated"));targets();draw();
    document.dispatchEvent(new Event("designer-photo-applied"));
    if(drawRequested){drawRequested=false;tab(true);}
  }
  function matches(v){return /(?:نفس|متل|مثل|مطابق(?:ة)?|طبق الأصل|طبق الاصل)\s+(?:ه[يذ][هيه]?\s+)?(?:هال|ال)?صور[ةه]|(?:ارسم|رسم|صمم|قلد|انسخ|حو[ّلل]+|حول).{0,42}(?:الصو[رهة]|صور[ةه]|الصور[ةه]|طبق.{0,5}الأصل)|(?:draw|trace|copy|recreate).{0,36}(?:photo|image|picture)|(?:dessin|trac|reprodui).{0,36}(?:photo|image)|(?:fotoğraf|fotoğrafı|resmi).{0,24}(?:çiz|kopyala)|(?:обвед|нарису|повтори).{0,30}(?:фото|снимок|изображение)/iu.test(String(v));}
  toggle.type="button";toggle.id="photoMeasureToggle";toggle.className="secondary";label(toggle,0);toggle.onclick=prepare;pane.prepend(toggle);
  panel.id="photoMeasurePanel";panel.className="pm-panel";panel.hidden=true;canvas.id="photoMeasureCanvas";canvas.setAttribute("aria-label",t(34));canvas.onpointerdown=capture;
  label(title,1);label(intro,2);label(note,29);panel.append(title,intro,canvas,actions,stats,distances,form,note,status);
  toggle.after(panel);actions.className=form.className="pm-actions";
  button(actions,3,()=>setMode("cal"));button(actions,4,()=>setMode("measure"));button(actions,5,()=>setMode("trace"));
  button(actions,6,()=>{if(!sourced()||!scale())return;try{detectOutline();mode="trace";tip(18);draw();}catch{tip(19);}});
  button(actions,7,()=>{if(mode==="trace")state.outline.pop();if(mode==="measure"){if(pending.length)pending=[];else state.measures.pop();}if(mode==="cal"){state.reference.pop();state.referenceMM=null;state.measures=[];}draw();});
  const length=field(form,8,"number");length.id="photoRefLength";unit.add(new Option("mm","mm"));unit.add(new Option("cm","cm"));form.append(unit);unit.setAttribute("aria-label","mm / cm");
  button(form,9,()=>{const n=length.valueAsNumber*(unit.value==="cm"?10:1);if(!sourced()||state.reference.length!==2||!Number.isFinite(n)||n<=0||n>100000)return tip(17);state.referenceMM=n;mode="measure";tip(18);draw();});
  const thickness=field(form,10,"number");thickness.id="photoPanelThickness";const kind=el("label");kind.append(label(el("span"),11),operation);form.append(kind);operation.id="photoPanelAction";for(const [id,index] of [["new",12],["append",13],["replace",14]]){const op=new Option(t(index),id);staticLabels.push([op,index]);operation.add(op);}
  operation.onchange=targets;targetLabel.append(label(el("span"),15),target);form.append(targetLabel);
  button(form,27,apply);button(form,28,()=>{panel.hidden=true;wanted=open=drawRequested=false;});
  new ResizeObserver(draw).observe(canvas);
  photo.addEventListener("load",()=>{if(drawRequested)drawPhoto();else if(wanted){open=true;panel.hidden=false;resync();targets();draw();}else resync();});
  document.addEventListener("designer-language-change",()=>{staticLabels.forEach(([node,index])=>node.textContent=t(index));if(open){targets();draw();}});
  window.addEventListener("click",e=>{
    if(!e.target.closest?.("#applyBrief"))return;
    const brief=document.getElementById("brief").value;
    const suggest=sourceImage&&/(اقتراح|اقترح|موديلات|suggest|recommend|öner|propos|предлож)/iu.test(brief)&&/(صور|photo|image|foto|resim|фото)/iu.test(brief);
    if(!suggest&&!matches(brief)&&!(sourceImage&&/(ارسمها|ارسمل[يى]|ارسم\s+(?:لي\s+)?(?:هال)?ال?قطعة|draw (?:it|this part))/iu.test(brief)))return;
    e.stopImmediatePropagation();e.preventDefault();
    if(suggest){
      const matches=document.getElementById("matches"),fold=matches.closest("details");
      if(fold)fold.open=true;tab(false);
      if(!matches.children.length)analyze();matches.scrollIntoView({block:"center"});
    }else document.getElementById("briefStatus").textContent=drawPhoto();
  },true);
  window.MarkPhotoMeasure={activate:prepare,drawPhoto,matches,snapshot,restore(value){drawRequested=false;restored={value,src:photo.getAttribute("src")};source="";state=null;if(photo.complete&&photo.naturalWidth)resync();if(open)draw();},guided:()=>wanted};
})();
