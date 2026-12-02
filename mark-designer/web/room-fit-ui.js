/* Read-only room-fit tool. No model edits, uploads, storage or external requests. */
(()=>{
  "use strict";
  const anchor=document.getElementById("sizeReferences");
  if(!anchor||!window.MarkRoomFit)return;
  const words={
    ar:["تخطيط مساحة الغرفة","عرض الغرفة (مم)","عمق الغرفة (مم)","المسافة من اليسار (مم)","المسافة من الأعلى (مم)","الخلوص المطلوب (مم)","الدوران","افحص الموديل الحالي","أدخل قياسات الغرفة وافحص الموديل.","الموديل خارج حدود الغرفة.","الموديل داخل الغرفة؛ الخلوص المطلوب غير متحقق.","الموديل داخل الغرفة والخلوص المختار متحقق.","الأبعاد الفعلية على المسقط","أقل خلوص","المخطط يبيّن حدود القطع المسقطة؛ لا يتحقق من الأبواب أو مسارات الحركة.","تعذّر الحساب. راجع الموديل وحقول القياسات.","مخطط الغرفة","أعد الفحص بعد تعديل الموديل."],
    en:["Room fit planner","Room width (mm)","Room depth (mm)","Left offset (mm)","Top offset (mm)","Required clearance (mm)","Rotation","Check current model","Enter room measurements and check the model.","The model extends outside the room.","The model fits; requested clearance is not met.","The model fits and meets the selected clearance.","Actual projected size","Minimum clearance","Projected part envelopes only; doors and circulation paths are not checked.","Cannot calculate. Check the model and measurement fields.","Room plan","Check again after changing the model."],
    tr:["Oda yerleşim kontrolü","Oda genişliği (mm)","Oda derinliği (mm)","Soldan mesafe (mm)","Üstten mesafe (mm)","Gerekli boşluk (mm)","Döndürme","Güncel modeli kontrol et","Oda ölçülerini girip modeli kontrol edin.","Model oda sınırlarını aşıyor.","Model sığıyor; istenen boşluk sağlanmıyor.","Model sığıyor ve seçilen boşluğu sağlıyor.","Gerçek izdüşüm ölçüsü","En az boşluk","Yalnızca izdüşüm sınırları; kapılar ve geçiş yolları kontrol edilmez.","Hesaplanamadı. Modeli ve ölçüleri kontrol edin.","Oda planı","Model değişince tekrar kontrol edin."],
    fr:["Vérification de l’espace","Largeur de la pièce (mm)","Profondeur de la pièce (mm)","Distance à gauche (mm)","Distance en haut (mm)","Dégagement requis (mm)","Rotation","Vérifier le modèle actuel","Saisissez les mesures de la pièce.","Le modèle dépasse les limites de la pièce.","Le modèle tient, mais le dégagement est insuffisant.","Le modèle tient et le dégagement choisi est respecté.","Dimensions projetées réelles","Dégagement minimum","Enveloppes projetées uniquement ; portes et circulation non vérifiées.","Calcul impossible. Vérifiez le modèle et les mesures.","Plan de la pièce","Revérifiez après modification du modèle."],
    ru:["Проверка размещения в комнате","Ширина комнаты (мм)","Глубина комнаты (мм)","Отступ слева (мм)","Отступ сверху (мм)","Необходимый зазор (мм)","Поворот","Проверить текущую модель","Введите размеры комнаты и проверьте модель.","Модель выходит за границы комнаты.","Модель помещается, но зазор недостаточен.","Модель помещается с выбранным зазором.","Фактический размер проекции","Минимальный зазор","Только габариты проекций; двери и пути движения не проверяются.","Не удалось рассчитать. Проверьте модель и размеры.","План комнаты","Повторите проверку после изменения модели."]
  };
  const lang=()=>window.DesignerLanguage?.current?.()||document.documentElement.lang||"ar";
  const t=i=>(words[lang()]||words.en)[i];
  const extras={
    ar:["توسيط الأثاث","أفضل اتجاه وخلوص","يسار","أعلى","يمين","أسفل","حدود القطع المسقطة تقريب محافظ، وليست فحصًا للأبواب أو مسارات الحركة."],
    en:["Center furniture","Best orientation and clearance","Left","Top","Right","Bottom","Projected part hulls are conservative; doors and circulation paths are not checked."],
    tr:["Mobilyayı ortala","En uygun yön ve boşluk","Sol","Üst","Sağ","Alt","İzdüşüm sınırları yaklaşık; kapılar ve geçiş yolları kontrol edilmez."],
    fr:["Centrer le mobilier","Meilleure orientation et dégagement","Gauche","Haut","Droite","Bas","Enveloppes projetées conservatrices ; portes et circulation non vérifiées."],
    ru:["Центрировать мебель","Лучший поворот и зазор","Слева","Сверху","Справа","Снизу","Консервативные проекции; двери и пути движения не проверяются."]
  };
  const extra=i=>(extras[lang()]||extras.en)[i];
  const el=(tag)=>document.createElement(tag);
  const panel=el("details");panel.id="designerRoomFit";
  const summary=el("summary"),note=el("p"),status=el("p"),action=el("button"),svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  panel.append(summary);
  const fields=[],labels=[];
  function field(i,id,value,select=false){
    const label=el("label"),caption=el("span"),input=el(select?"select":"input");
    input.id=id;
    if(select){for(const angle of [0,90,180,270])input.add(new Option(angle+"°",angle));}
    else{input.type="text";input.inputMode="decimal";input.autocomplete="off";input.maxLength=12;input.value=value;}
    label.append(caption,input);labels.push([caption,i]);fields.push(input);return label;
  }
  const definitions=[[1,"roomFitWidth","4000"],[2,"roomFitDepth","3500"],[3,"roomFitX","600"],[4,"roomFitY","600"],[5,"roomFitClearance","600"],[6,"roomFitRotation","0",true]];
  for(let i=0;i<definitions.length;i+=2){const pair=el("div");pair.className="pair";pair.append(field(...definitions[i]),field(...definitions[i+1]));panel.append(pair);}
  action.type="button";action.className="secondary";action.id="roomFitCheck";
  const center=el("button"),best=el("button"),commands=el("div"),margins=el("p");
  commands.className="buttons";
  for(const [button,id] of [[center,"roomFitCenter"],[best,"roomFitBest"]]){button.type="button";button.className="secondary";button.id=id;}
  commands.append(action,center,best);margins.id="roomFitMargins";
  status.id="roomFitStatus";status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  svg.id="roomFitPlan";svg.setAttribute("width","100%");svg.setAttribute("height","220");svg.setAttribute("role","img");svg.setAttribute("dir","ltr");svg.hidden=true;svg.style.display="none";
  panel.append(commands,status,margins,svg,note);anchor.after(panel);
  const inputStamp=()=>JSON.stringify(fields.map(input=>input.value));
  let result=null,state=8,lastInputs=inputStamp();
  function rect(x,y,w,h,fill,stroke,dashed=false){
    const node=document.createElementNS(svg.namespaceURI,"rect");
    for(const [key,v] of Object.entries({x,y,width:w,height:h,fill,stroke,"stroke-width":1.5,"vector-effect":"non-scaling-stroke"}))node.setAttribute(key,String(v));
    if(dashed)node.setAttribute("stroke-dasharray","4 3");svg.append(node);
  }
  function paint(){
    summary.textContent=t(0);action.textContent=t(7);center.textContent=extra(0);best.textContent=extra(1);note.textContent=extra(6);svg.setAttribute("aria-label",t(16));
    for(const [node,i] of labels)node.textContent=t(i);
    svg.replaceChildren();
    svg.hidden=!result;svg.style.display=result?"block":"none";
    margins.hidden=!result;margins.textContent='';
    if(!result){status.textContent=t(state);return;}
    const n=new Intl.NumberFormat(lang(),{maximumFractionDigits:2});
    status.textContent=t(!result.fits?9:result.clearanceOk?11:10)+" "+t(12)+": "+n.format(result.width)+" × "+n.format(result.depth)+" mm. "+t(13)+": "+n.format(result.minimum)+" mm.";
    margins.textContent=Object.values(result.margins).map((v,i)=>extra(i+2)+": "+n.format(v)+" mm").join(" · ");
    const {room,x,y,width,depth,boxes,polygons}=result,extentX=Math.max(room.width,x+width),extentY=Math.max(room.depth,y+depth),pad=Math.max(extentX,extentY)*.04;
    svg.setAttribute("viewBox",[-pad,-pad,extentX+2*pad,extentY+2*pad].join(" "));
    rect(0,0,room.width,room.depth,"#e5e7eb","#64748b");
    if(polygons.length)for(const poly of polygons){
      const node=document.createElementNS(svg.namespaceURI,"polygon");
      node.setAttribute("points",poly.map(p=>p.join(",")).join(" "));
      node.setAttribute("fill","#b69b79");node.setAttribute("fill-opacity",".65");
      node.setAttribute("stroke","#765940");node.setAttribute("vector-effect","non-scaling-stroke");
      node.dataset.roomPart="true";svg.append(node);
    }else for(const b of boxes)rect(b.x,b.y,b.width,b.depth,"#b69b79","#765940");
    rect(x,y,width,depth,"none",result.fits?"#176b52":"#b91c1c",true);
  }
  function reset(next=17){result=null;state=next;lastInputs=inputStamp();paint();}
  function number(input){return MarkRoomFit.parseNumber(input.value);}
  function check(mode="manual"){
    try{
      // Use the exact committed assembly, not the nominal size fields or un-applied JSON.
      const mesh=orbitMesh(model());
      const shape=MarkRoomFit.footprint(mesh);
      const [width,depth,x,y,clearance,rotation]=fields.map(number);
      const room={width,depth,x,y,clearance,rotation};
      result=mode==="manual"?MarkRoomFit.layout(shape,room):MarkRoomFit.centered(shape,room,mode==="best");
      if(mode!=="manual"){
        fields[2].value=String(result.x);fields[3].value=String(result.y);fields[5].value=String(result.rotation);
      }
    }catch{result=null;state=15;}
    lastInputs=inputStamp();paint();
  }
  action.addEventListener("click",()=>check());
  center.addEventListener("click",()=>check("center"));
  best.addEventListener("click",()=>check("best"));
  function roomInput(event){
    if(!fields.includes(event.target))return;
    // The room panel belongs to the design form visually, but its inputs must
    // not clear the manufacturing review or trigger design edits.
    event.stopPropagation();
    // WebKit can emit a late change when a text field loses focus on a button
    // press. Do not repaint that button or discard a calculation for identical values.
    if(inputStamp()!==lastInputs)reset(8);
  }
  panel.addEventListener("input",roomInput);
  panel.addEventListener("change",roomInput);
  panel.addEventListener("keydown",event=>{
    if(event.key==="Enter"&&fields.includes(event.target)&&event.target.tagName==="INPUT"&&!event.isComposing){
      event.preventDefault();event.stopPropagation();check();
    }
  });
  document.getElementById("design")?.addEventListener("input",e=>{if(!panel.contains(e.target)&&result)reset();});
  document.getElementById("design")?.addEventListener("change",e=>{if(!panel.contains(e.target)&&result)reset();});
  document.addEventListener("designer-model-updated",()=>{if(result)reset();});
  document.addEventListener("designer-scope-change",()=>{for(let i=0;i<fields.length;i++)fields[i].value=definitions[i][2];reset(8);});
  document.addEventListener("designer-language-change",paint);
  paint();
})();
