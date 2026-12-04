"use strict";
(() => {
  const host = $("modelPanel");
  if (!host) return;
  function element(tag, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function action(text, run, kind = "secondary") {
    const button = element("button", text);
    button.type = "button";
    button.className = kind;
    button.onclick = run;
    return button;
  }
  const panel = element("details"), summary = element("summary", "مشروع كنبة");
  const setup = element("div"), fields = element("div"), stages = element("ol"), status = element("p");
  panel.className = "studio-fold";
  panel.id = "sofaProject";
  fields.className = "pair";
  status.setAttribute("role", "status");
  const defs = [
    ["width", "عرض الهيكل (مم)", 2000],
    ["depth", "عمق الهيكل (مم)", 800],
    ["height", "ارتفاع الهيكل (مم)", 780],
    ["thickness", "سماكة الخشب (مم)", 18]
  ];
  const inputs = new Map();
  for (const [key, caption, value] of defs) {
    const label = element("label", caption), input = element("input");
    input.type = "number";
    input.min = "1";
    input.max = "100000";
    input.step = "any";
    input.value = value;
    input.setAttribute("form", "sofaProjectMeasurements");
    label.append(input);
    fields.append(label);
    inputs.set(key, input);
  }
  let checkpoint = null;
  let referenceGuard = null;
  let busy = false;
  let draftPreview = false, drawingStage = 0;
  const stock = element("input"), joint = element("select");
  const layout = element("select"), radius = element("input"), modules = element("input");
  const curveFields = element("div"); curveFields.className = "pair";
  layout.add(new Option("مستقيم","straight")); layout.add(new Option("منحني بوحدات قوسية","arc"));
  const layoutLabel = element("label","مسار الكنبة"); layoutLabel.append(layout); fields.prepend(layoutLabel);
  radius.type = modules.type = "number"; radius.min = "1"; radius.max = "100000"; radius.step = "any"; radius.value = "2200";
  modules.min = "1"; modules.max = "6"; modules.step = "1"; modules.value = "3";
  for (const [input,title] of [[radius,"نصف قطر الحافة الخلفية (مم)"],[modules,"عدد الوحدات القوسية"]]) {
    input.setAttribute("form","sofaProjectMeasurements");
    const label = element("label",title); label.append(input); curveFields.append(label);
  }
  layout.onchange = () => { curveFields.hidden = layout.value !== "arc"; };
  layout.onchange(); let activeCurve = null,activeSupport="board";
  function arcSize(p) {
    const { radius:R, modules:n } = p.sofaCurve || {};
    const { width:w, depth:d, thickness:t } = p;
    if (!Number.isFinite(R) || R > 100000 || R <= w/2 || !Number.isInteger(n) || n < 1 || n > 6)
      throw Error("اختر بين وحدة وست وحدات، ونصف قطر أكبر من نصف وتر العرض.");
    const half = Math.asin(w/(2*R)), r = (R-d)/Math.cos(half);
    if (half*2 > Math.PI*.85 || r <= 3*t || R-r <= 10*t || 2*r*Math.sin(half/n) <= 8*t || p.height <= 10*t)
      throw Error("راجع العمق ونصف القطر والسماكة؛ لا تتّسع الوحدات القوسية للدعامات بهذه المقاسات.");
    return {R,r,half,n};
  }
  function sector(p, from, to, inner, outer) {
    const {r,half} = arcSize(p), segments = Math.max(4,Math.ceil((to-from)/(.05)));
    const point = (a,rad) => [p.width/2 + rad*Math.sin(a), rad*Math.cos(a) - r*Math.cos(half)];
    const points = [];
    for(let i=0;i<=segments;i++)points.push(point(from+(to-from)*i/segments,outer));
    for(let i=segments;i>=0;i--)points.push(point(from+(to-from)*i/segments,inner));
    return points;
  }
  function curvedFrame(p) {
    const { R,r,half,n } = arcSize(p), t=p.thickness, deck=p.height*.43, parts=[];
    for(let i=0;i<n;i++) {
      const a=-half+2*half*i/n,b=-half+2*half*(i+1)/n;
      const id="Arc-"+(i+1)+"-";
      function panel(name,inside,outside,z) {
        parts.push({id:id+name,plane:"xy",origin:[0,0,z],outline:sector(p,a,b,inside,outside),thickness:t});
      }
      panel("Base",r,R,0); panel("Deck",r,R,deck-t); panel("Back-rail",R-3*t,R,p.height-t);
      // Each web is a flat YZ board. Fit its full thickness between the
      // two arcs and radial end faces, including off-centre modules.
      for(const [index,fraction] of [.24,.76].entries()) {
        const theta=a+(b-a)*fraction,x=r*Math.sin(theta),xx=[x-t/2,x+t/2];
        const lower=Math.max(...xx.map(v=>Math.sqrt(Math.max(0,r*r-v*v))));
        const upper=Math.min(...xx.map(v=>Math.sqrt(Math.max(0,R*R-v*v))));
        const rayY=(v,angle)=>v/Math.tan(angle);
        let low=lower,high=upper;
        for(const v of xx) {
          if(a>0)high=Math.min(high,rayY(v,a));
          if(a<0)low=Math.max(low,rayY(v,a));
          if(b>0)low=Math.max(low,rayY(v,b));
          if(b<0)high=Math.min(high,rayY(v,b));
        }
        const webY=low-r*Math.cos(half), span=high-low;
        if(span<4*t)throw Error("الوحدة ضيقة لقَطع دعامات الهيكل. زِد عرضها أو عدّل القوس.");
        parts.push({id:id+"Web-"+index,plane:"yz",origin:[p.width/2+x-t/2,webY,t],outline:rect(span,deck-2*t),thickness:t});
      }
      // Locate the two rear uprights on the back rail itself (their
      // X positions are independent of the shorter inner arc).
      for(const [index,fraction] of [.25,.75].entries()) {
        const theta=a+(b-a)*fraction, x=(R-1.5*t)*Math.sin(theta), y=(R-1.5*t)*Math.cos(theta)-r*Math.cos(half);
        parts.push({id:id+"Back-post-"+index,plane:"xz",origin:[p.width/2+x-t/2,y-t/2,deck],outline:rect(t,p.height-t-deck),thickness:t});
      }
    }
    return parts;
  }
  function supportFrame(parts,p){
    if(!p.seatSupport||p.seatSupport==="board")return parts;
    if(!["webbing","sinuous","pocket"].includes(p.seatSupport))throw Error("نوع التعليق غير معروف.");
    const rim=p.thickness*2;
    return parts.flatMap(part=>{
      if(part.id==="Seat-deck"){
        const w=p.width-2*p.thickness,d=p.depth-p.thickness;
        return [[0,0,w,rim],[0,d-rim,w,rim],[0,rim,rim,d-2*rim],[w-rim,rim,rim,d-2*rim]].map(([x,y,len,dep],i)=>({
          ...part,id:"Seat-rim-"+i,origin:[part.origin[0]+x,part.origin[1]+y,part.origin[2]],outline:rect(len,dep)}));
      }
      if(!/^Arc-\d+-Deck$/.test(part.id))return [part];
      const i=Number(part.id.split("-")[1])-1,{half,n,r,R}=arcSize(p),a=-half+2*half*i/n,b=a+2*half/n,angle=rim/r;
      return [[a,b,r,r+rim],[a,b,R-rim,R],[a,a+angle,r+rim,R-rim],[b-angle,b,r+rim,R-rim]]
        .map(([from,to,inner,outer],j)=>({...part,id:part.id.replace("Deck","Seat-rim-"+j),outline:sector(p,from,to,inner,outer)}));
    });
  }
  stock.value = "Birch plywood"; stock.maxLength = 120;
  for (const [value, label] of Object.entries(joints)) joint.add(new Option(label, value));
  joint.value = "unspecified";
  for (const [control, title] of [[stock,"خشب الهيكل"], [joint,"طريقة ربط الهيكل"]]) {
    const label = element("label", title);
    label.append(control); fields.append(label);
  }
  const undo = action("استرجاع المشروع السابق", async () => {
    if (!checkpoint || busy) return;
    busy = true;
    try {
      await MarkDesignerProjects.restoreSnapshot(checkpoint);
      checkpoint = null;
      undo.hidden = true;
      status.textContent = "استُرجع المشروع السابق.";
    } catch (error) { status.textContent = error.message; }
    finally { busy = false; }
  });
  undo.hidden = true;
  const build = action("إنشاء هيكل الكنبة", async () => {
    if (busy) return;
    busy = true;
    build.disabled = true;
    try {
      const guard = referenceGuard || (() => true);
      if (!guard()) throw Error("اختَر الصورة الحالية من جديد.");
      const dimensions = Object.fromEntries([...inputs].map(([key, input]) => [key, input.valueAsNumber]));
      if ([...inputs.values()].some(input => !input.value || !input.checkValidity()) || !stock.value.trim()) throw Error("أدخل مقاسات الهيكل والخامة الفعلية.");
      const p = { ...dimensions, name: "مشروع كنبة", family: "sofa_frame", shape: "rectangular", count: 2, material: stock.value.trim(), joint: joint.value };
      if (layout.value === "arc") p.sofaCurve = {radius:radius.valueAsNumber,modules:modules.valueAsNumber};
      const configuration=buildUp.snapshot();if(configuration.support!=="board")p.seatSupport=configuration.support;
      if(p.sofaCurve?.modules===1)p.name="برجيه بوحدة قوسية";
      const parts = geometry(p);
      const spec = { name: p.name, parameters: p, material: p.material, parts, assembly: instructions(p).split("\n"), hardware: [], cnc: MarkDesignerCNC.settings() };
      spec.sofaBuildUp=configuration;
      if (p.sofaCurve) spec.assembly = ["رقّم الوحدات القوسية وتحقق من تطابق القاعدة والسطح لكل وحدة على القالب.",
        "جمّع كل قاعدة مع دعامتيها ثم سطح الجلوس. جفّف التجميع وقارن الوتر وعمق القوس بالمخطط.",
        "ركّب قوائم الظهر والعارضة القوسية. تعتمد الورشة ربط الوحدات والدعامات حسب الحمل والخامة.",
        "خذ قوالب الإسفنج والقماش عن الوضعية المجمّعة واختبر وحدة واحدة قبل تكرار العمل."];
      if(p.seatSupport)spec.assembly.push("يحل إطار تعليق مفتوح محل لوح الجلسة. راجع مقاطع حواف التحميل وطريقة تثبيت التعليق مع الورشة ومورّد النظام.");
      const previous = await MarkDesignerProjects.captureCurrent();
      if (referenceGuard) await MarkDesignerProjects.openPhotoTemplate(spec, guard);
      else await MarkDesignerProjects.openModel(spec, { parametric: true });
      draftPreview = false; renderDrawing();
      checkpoint = previous;
      undo.hidden = false;
      referenceGuard = null;
      status.textContent = "تولّد الهيكل المبدئي. راجع أبعاده وقطعه قبل تجهيز الملفات.";
    } catch (error) { status.textContent = error.message; }
    finally { busy = false; build.disabled = false; }
  }, "primary");

  function stage(title, body, button) {
    const item = element("li");
    const advanced=body&&!button;
    const container = advanced ? element("details") : item;
    container.append(element(advanced ? "summary" : "strong", title));
    if(body)container.append(element("p",body));
    if(advanced){container.className="studio-fold";item.append(container);}
    if (button) container.append(button);
    stages.append(item);
    return container;
  }
  const describe = element("label","صف الكنبة أو التعديل"), description = element("textarea");
  description.rows=2; description.maxLength=1000; description.placeholder="كنبة هلالية عرض ٣٠٠ سم بثلاث وحدات";
  describe.append(description);
  const salonLink=element("a","عرض طقم ٢ + ٢ + ١ في الصالون");
  salonLink.hidden=true;
  const loopback=["127.0.0.1","localhost","[::1]"].includes(location.hostname);
  function suggestSet(text){
    const digits=text.replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c));
    salonLink.hidden=!/(?:^|[^\d+])2\s*\+\s*2\s*\+\s*1(?!\s*\+|\d)/.test(digits);
    if(salonLink.hidden)return false;
    const url=loopback&&location.pathname.split("/").length<=2?
      new URL("/mark-designer/web/room-ar.html","https://markrobot.wowfurniture.com.tr"):new URL("./room-ar.html",location.href);
    url.search=new URLSearchParams({salon:"facing",set:"221"});salonLink.href=url.href;
    panel.open=true;return true;
  }
  let request = 0, interpretationRequest;
  function propose(text, parsed) {
    const plain = text.toLowerCase().replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/[أإآ]/g,"ا").replace(/[ً-ْ]/g,"");
    const single=/برجي[هر]|بيرجي[هر]|برجر|lounge chair|accent chair/.test(plain);
    const curved = single||/هلال|منحن|قوس|curved|crescent|arc sofa/.test(plain), straight = /مستقيم|straight/.test(plain);
    if (!curved && !straight && /زاوي|ركن|حرف|corner|sectional/.test(plain))
      throw Error("اختر قوسًا أو خطًا مستقيمًا لهذا القالب. يمكن تعديل قطع الهيكل بعد فتحها في محرّر القطع.");
    const matches = Object.entries(parsed.dimensions_mm||{}).filter(([key,value])=>inputs.has(key)&&Number.isFinite(value)&&value>0&&value<=100000);
    if (!curved && !straight && !matches.length && !parsed.material) throw Error("حدّد مسار الكنبة أو بُعدًا مع وحدته، مثل «عمق ٩٠ سم».");
    if (parsed.notes?.some(note=>/وحدة/.test(note)))throw Error(parsed.notes.join(" "));
    const radiusMatch = plain.match(/(?:نصف\s*قطر|radius)\s*[:=]?\s*([\d.]+)\s*(مم|سم|متر|mm|cm|m)\b/i) ||
      plain.match(/نصف\s*قطر\s*[:=]?\s*([\d.]+)\s*(مم|سم|متر)/);
    if (/نصف\s*قطر|radius/.test(plain)&&!radiusMatch)throw Error("أدخل نصف القطر مع وحدة القياس.");
    const countText=plain.match(/(\d+|ثلاث(?:ة)?|اربع(?:ة)?|خمس(?:ة)?|ست(?:ة)?|وحدتين)\s*(?:وحدات|وحده|وحدة|modules)/);
    const count=countText?(Number(countText[1])||({ث:3,ا:4,خ:5,س:6})[countText[1][0]]):/وحدتين/.test(plain)?2:null;
    if(count!=null && !(count>=1&&count<=6))throw Error("يدعم هذا القالب من وحدة إلى ست وحدات.");
    if(single)chair.click();
    if (straight||curved)layout.value=curved?"arc":"straight";
    layout.onchange();
    for(const [key,value] of matches)inputs.get(key).value=value;
    if(parsed.material)stock.value=String(parsed.material).slice(0,120);
    if(radiusMatch)radius.value=Number(radiusMatch[1])*(/^(سم|cm)$/.test(radiusMatch[2])?10:/^(متر|m)$/.test(radiusMatch[2])?1000:1);
    if(count)modules.value=count;
    if(curved && matches.some(([key])=>key==="width") && !radiusMatch && !activeCurve){
      // Preserve useful seating depth when a wider chord is requested.
      const w=inputs.get("width").valueAsNumber,d=inputs.get("depth").valueAsNumber, rise=d*.22;
      radius.value=Math.round(w*w/(8*rise)+rise/2);
    }
    drawingStage=0;draftPreview=true;panel.open=true;renderDrawing();
    return "معاينة قابلة للتعديل. راجع المقاسات المتبقية ثم أنشئ الهيكل.";
  }
  const suggest = action("معاينة الوصف",async()=>{
    const text=description.value.trim(), sequence=++request;
    if(suggestSet(text)){status.textContent="يتكوّن الطقم من كنبتين ثنائيتين ومقعد مفرد. افتح عرض الصالون لمراجعة ترتيبه.";return;}
    if(!text){status.textContent="اكتب شكل الكنبة ومقاسًا مع وحدته.";return;}
    suggest.disabled=true;
    try {
      const normalized=DesignerLanguage.normalize(text).replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)-(c<"۰"?0x660:0x6f0));
      const local=DesignerOfflineTools.brief(normalized);
      let parsed=local, source="قُرئ الوصف بقواعد القياس المحلية.";
      if(loopback){
        try {
          interpretationRequest=new AbortController();
          const signal=AbortSignal.any([interpretationRequest.signal,AbortSignal.timeout(33000)]);
          const response=await(await api("brief",{...jsonPost({text:normalized}),signal,redirect:"error"})).json();
          if(response?.dimensions_mm){
            parsed={...local,...response,dimensions_mm:{...local.dimensions_mm,...response.dimensions_mm}};
            if(["workshop_qwen","ollama_local"].includes(response.interpretation?.engine))source="فسّر نموذج الورشة المحلي الوصف.";
          }
        } catch {}
      }
      if(request===sequence && text===description.value.trim())status.textContent=source+" "+propose(text,parsed);
    } catch(error){if(request===sequence)status.textContent=error.message;}
    finally{interpretationRequest=null;suggest.disabled=false;}
  });
  const diagram = element("figure"), diagramImage = element("img"), caption = element("figcaption");
  diagram.style.margin="12px 0"; diagramImage.style.cssText="display:block;width:100%;height:185px;object-fit:contain";
  const stageNames=["مسار القاعدة","الدعامات","الهيكل المركّب","قوالب وسائد المقعد","معاينة القماش والتجميع"];
  const navigation=element("div"); navigation.className="buttons";
  const prev=action("السابق",()=>{drawingStage--;renderDrawing();}), next=action("التالي",()=>{drawingStage++;renderDrawing();});
  let exploded=false;
  const separate=action("فصل القطع",()=>{
    exploded=!exploded;separate.textContent=exploded?"جمع القطع":"فصل القطع";
    separate.setAttribute("aria-pressed",String(exploded));renderDrawing();
  });
  separate.setAttribute("aria-pressed","false");
  navigation.append(prev,next,separate);diagram.append(diagramImage,caption,navigation);
  function drawSpec() {
    if(!draftPreview && $("family").value==="sofa_frame")return model();
    const dims=Object.fromEntries([...inputs].map(([key,i])=>[key,i.valueAsNumber]));
    const p={...dims,family:"sofa_frame",shape:"rectangular",...(layout.value==="arc"?{sofaCurve:{radius:radius.valueAsNumber,modules:modules.valueAsNumber}}:{})};
    const support=buildUp.snapshot().support;if(support!=="board")p.seatSupport=support;
    return {parameters:p,parts:geometry(p)};
  }
  function upholsteryEnvelope(parts,seats,fabric,color) {
    const covers=[],covered=new Set();
    function skin(source,id,origin,outline,thickness) {
      if(!(thickness>0))return;
      covers.push({id:"Cover-"+id,plane:source.plane,origin,outline,thickness,
        finish:fabric,material:fabric,finishColor:color,catalogSoft:true,sofaCoverVisual:true});
    }
    // Interpolate on the measured, sampled module boundary to keep the shell
    // inside its existing footprint, including where adjacent modules meet.
    const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
    const arcs=seats.filter(s=>/^Arc-\d+-Deck$/.test(s.id));
    for(const [i,deck] of arcs.entries()){
      const key=deck.id.slice(0,-4),base=parts.find(p=>p.id===key+"Base"),rail=parts.find(p=>p.id===key+"Back-rail");
      if(!base||!rail||base.outline.length%2)continue;
      const z=base.origin[2],seatTop=deck.origin[2]+deck.thickness,top=rail.origin[2]+rail.thickness;
      const outer=base.outline.slice(0,base.outline.length/2),inner=base.outline.slice(base.outline.length/2).reverse();
      const line=f=>inner.map((point,j)=>mix(point,outer[j],f));
      const band=(f,g)=>[...line(g),...line(f).reverse()];
      const depth=Math.hypot(outer[0][0]-inner[0][0],outer[0][1]-inner[0][1]);
      if(!depth)continue;
      const padding=Math.min(.2,Math.max(.09,rail.thickness*4/depth));
      const org=[...base.origin],end=(name,j,k)=>{
        const short=(a,b)=>mix(a,b,.55);
        skin(base,key+name,org,[inner[j],outer[j],short(outer[j],outer[k]),short(inner[j],inner[k])],seatTop-z);
      };
      skin(base,key+"Front",org,band(0,.08),seatTop-z);
      skin(base,key+"Back",org,band(1-padding,1),top-z);
      if(i===0)end("Left",0,1);
      if(i===arcs.length-1)end("Right",inner.length-1,inner.length-2);
      skin(deck,key+"Liner",[...deck.origin],deck.outline,deck.thickness);
      for(const part of parts)if(part.id.startsWith(key))covered.add(part);
    }
    const deck=seats.find(s=>s.id==="Seat-deck");
    if(deck){
      const extent=axis=>{const values=deck.outline.map(q=>q[axis]);return Math.max(...values)-Math.min(...values);};
      for(const part of parts){
        const back=part.id==="Back-frame",arm=/^Arm-[LR]$/.test(part.id),front=part.id==="Front-support";
        if(!back&&!arm&&!front)continue;
        const org=[...part.origin],g=part.thickness,axis=arm?0:1;
        const gauge=Math.max(g,Math.min(g*(back?5:4),extent(arm?0:1)*(arm?.1:.17)));
        if(back||part.id==="Arm-R")org[axis]-=gauge-g;
        skin(part,part.id,org,part.outline,gauge);covered.add(part);
      }
      skin(deck,"Liner",[...deck.origin],deck.outline,deck.thickness);
      for(const part of parts)if(/^(Seat-(deck|rim-\d+)|Centre-support|Rear-support)$/.test(part.id))covered.add(part);
    }
    return {covers,covered};
  }
  function stageGeometry(spec,drawingStage,craft,saved,appearance={}){
      const arc=!!spec.parameters.sofaCurve, parts=spec.parts;
      const rectDeck=p=>p.plane==="xy" && (p.id==="Seat-deck"||/^Arc-\d+-Deck$/.test(p.id));
      const seat=(spec.parameters.seatSupport?geometry({...spec.parameters,seatSupport:undefined}):parts).filter(rectDeck);
      const lower=parts.filter(p=>arc?/-Base$/.test(p.id):/^(Front|Rear)-support$/.test(p.id));
      let shown=drawingStage===0?lower:drawingStage===1?parts.filter(p=>!seat.includes(p)&&!/Back-(rail|frame)$/.test(p.id)):parts;
      const suspension=spec.parameters.seatSupport && drawingStage>=1?MarkSofaLayers.drawSupport(seat,spec.parameters.seatSupport):[];
      if(suspension.length)shown=[...shown,...suspension];
      const measured=Number(saved?.height), height=measured>0?measured:90;
      let fitted=false;
      if(drawingStage>=3){
        let foam=seat.map(p=>({...p,id:p.id+"-cushion",origin:[p.origin[0],p.origin[1],p.origin[2]+p.thickness],thickness:height}));
        if(saved && seat.length){
          try {
            const data=cuts(spec,saved),raw=drawingStage===3;
            if(data.curved && seat.length===data.pattern.q){
              const v=data.pattern,{half}=arcSize(spec.parameters),angle=raw?v.foamAngle:v.angle;
              foam=foam.map((part,i)=>{
                const mid=-half+(i+.5)*2*half/v.q;
                return {...part,outline:sector(spec.parameters,mid-angle/2,mid+angle/2,raw?v.ri:v.inner,raw?v.ro:v.outer),thickness:raw?v.foamHeight:data.values.height};
              });
            }else if(!data.curved && seat.length===1){
              const {quantity,clearWidth,gap}=data.values,spacing=gap/(quantity+1),deck=seat[0];
              const xs=deck.outline.map(pt=>pt[0]),ys=deck.outline.map(pt=>pt[1]),deckWidth=Math.max(...xs)-Math.min(...xs);
              const offset=deck.origin[0]+Math.min(...xs)+(deckWidth-clearWidth)/2+spacing;
              const [w,d,h]=raw?data.rows[0][2]:data.finished;
              foam=Array.from({length:quantity},(_,i)=>({...foam[0],id:"Cushion-"+i,
                origin:[offset+i*(data.finished[0]+spacing)+(data.finished[0]-w)/2,deck.origin[1]+Math.min(...ys),deck.origin[2]+deck.thickness],outline:rect(w,d),thickness:h}));
            }else throw Error("تغيّر عدد سطوح الجلوس.");
            fitted=true;
          } catch { /* A partially entered worksheet still has a deck-based illustration. */ }
        }
        foam=foam.flatMap(part=>{
          const layers=craft.layers.filter(layer=>layer.thickness>0);
          if(!layers.length)return [{...part,finishColor:drawingStage===3?"#e5be77":"#648a80"}];
          let z=part.origin[2];
          if(drawingStage===4)return [{...part,thickness:layers.reduce((sum,l)=>sum+l.thickness,0),finishColor:"#648a80"}];
          return layers.map((layer,i)=>{const out={...part,id:part.id+"-L"+i,origin:[part.origin[0],part.origin[1],z],thickness:layer.thickness,
            finishColor:MarkSofaLayers.colors[layer.type]};z+=layer.thickness;return out;});
        });
        const fabric=appearance.fabric||craft.fabric||"linen",color=appearance.fabricColor||craft.fabricColor||"#648a80";
        if(drawingStage===4)foam=foam.map(part=>({...part,finish:fabric,material:fabric,finishColor:color,catalogSoft:true}));
        const pillows=drawingStage===4?MarkSofaLayers.drawPillows(craft,spec.parameters,foam).map(part=>({...part,finish:fabric,material:fabric,
          finishColor:appearance.pillowColor||craft.pillowColor||part.finishColor,catalogSoft:true})):[];
        if(drawingStage===4 && craft.frameCover!=="exposed"){
          const {covers,covered}=upholsteryEnvelope(parts,seat,fabric,color);
          shown=[...parts.filter(part=>appearance.showStructure||!covered.has(part)),...covers,...foam,...pillows];
          if(appearance.showStructure)shown.push(...suspension);
        }else shown=drawingStage===3?foam:[...parts,...suspension,...foam,...pillows];
      }
      if(!shown.length)throw Error("تغيّر النموذج، راجع رسم القطع في المنظور.");
      return {shown,measured,height,fitted,suspension};
  }
  function catalogModel(spec,appearance={}){
    if(spec?.parameters?.family!=="sofa_frame"||spec.sofaVisualOnly)return spec;
    const craft=spec.sofaBuildUp||{layers:[],pillows:[]};
    const {shown}=stageGeometry(spec,4,craft,spec.sofaMeasurements,appearance);
    if(shown.length>256)throw Error("يتجاوز عدد أجزاء العرض حدّ المصمّم.");
    return {...spec,parts:shown,sofaVisualOnly:true};
  }
  function renderDrawing() {
    if (!panel.open)return;
    try {
      const spec=drawSpec(),craft=buildUp.snapshot();
      const scene=stageGeometry(spec,drawingStage,craft,draftPreview?null:window.MarkSofaProject?.measurements(),{showStructure:exploded});
      const {measured,height,fitted,suspension}=scene;let shown=scene.shown;
      if(exploded){
        const axes={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]},p=spec.parameters;
        shown=shown.map(part=>{
          const pos=[...part.origin],basis=axes[part.plane];
          for(const i of [0,1]){const vals=part.outline.map(pt=>pt[i]);pos[basis[i]]+=(Math.min(...vals)+Math.max(...vals))/2;}
          pos[basis[2]]+=part.thickness/2;
          return {...part,origin:part.origin.map((x,i)=>x+(pos[i]-[p.width,p.depth,p.height][i]/2)*[.38,.38,1.25][i])};
        });
      }
      diagramImage.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(DesignerOfflineTools.svg({parts:shown}));
      diagramImage.hidden=false;diagramImage.alt=stageNames[drawingStage];
      let note=(draftPreview?"مسودة • ":"")+stageNames[drawingStage]+" ("+(drawingStage+1)+"/"+stageNames.length+")"+(exploded?" • القطع مفصولة للعرض":"");
      if(drawingStage===4 && craft.frameCover!=="exposed")note+=" • كسوة تصوّرية تتبع حدود الهيكل؛ تؤخذ قوالب التنجيد من القطعة.";
      if(drawingStage===1 && suspension.length)note+=" • توزيع توضيحي؛ يؤخذ التباعد من مواصفات التعليق.";
      if(drawingStage>=3){
        const stacked=craft.layers.reduce((sum,l)=>sum+(l.thickness||0),0);
        note+=stacked?" • مجموع الحشوات قبل الضغط "+number(stacked)+" مم.":fitted?" • بأبعاد ورقة الورشة.":" • "+(measured>0?"ارتفاع الوسادة "+number(height)+" مم":"ارتفاع توضيحي ٩٠ مم")+"؛ يتبع الرسم سطح الجلوس. تُراجع الحواف على القالب.";
      }
      caption.textContent=note;
    } catch(error){diagramImage.hidden=true;diagramImage.removeAttribute("src");caption.textContent=error.message;}
    prev.disabled=drawingStage===0;next.disabled=drawingStage===stageNames.length-1;
  }
  for(const entry of [fields,curveFields])entry.addEventListener("input",()=>{request++;interpretationRequest?.abort();draftPreview=true;renderDrawing();updateSheet();});
  description.addEventListener("input",()=>{request++;interpretationRequest?.abort();salonLink.hidden=true;});
  const chair=action("معاينة برجيه مفرد",()=>{
    for(const [key,value] of [["width",850],["depth",810],["height",820],["thickness",18]])inputs.get(key).value=value;
    layout.value="arc";radius.value=1300;modules.value=1;layout.onchange();
    draftPreview=true;drawingStage=0;renderDrawing();
    status.textContent="برجيه بقوس واحد • مقاسات أولية قابلة للتعديل قبل إنشاء الهيكل.";
  });
  const buildUp=MarkSofaLayers.mount(key=>{
    if(key==="support")draftPreview=true;
    clearApproval();renderDrawing();updateSheet();
  });
  setup.append(describe,suggest,salonLink,chair,element("p", "أدخل العرض الكلي والعمق الكلي للهيكل. يقاس عرض الكنبة المنحنية بوتر مستقيم بين طرفَيها."), fields, curveFields, buildUp.host,diagram, build, undo);
  stage("مقاسات الهيكل", "").append(setup);
  stage("مراجعة القطع والوصلات", "راجع مساند الذراع والظهر وارتفاع المقعد. حدّد نوع الخشب والوصلات والدعامات حسب الحمل المتوقع.",
    action("فتح محرّر القطع", () => {
      $("hardwareTool").click();
      $("pieceEditor").closest("details").open = true;
    }));
  const upholstery = stage("قوالب الإسفنج والتنجيد", "بعد التجميع الجاف وتحديد حشوة الذراع والظهر، قِس الفراغ الصافي. تُحسب وسائد متساوية بغطاء صندوقي وسحّاب خلفي.");
  const deck = element("p");
  setup.append(deck);
  const worksheet = element("div"), worksheetFields = element("div"), result = element("p");
  worksheetFields.className = "pair";
  const definitions = [
    ["clearWidth","عرض فتحة الجلوس المقاس (مم)",1,100000],
    ["depth","عمق الوسادة النهائي المقاس (مم)",1,100000],
    ["quantity","عدد الوسائد المتساوية",1,12],
    ["gap","مجموع الفراغات بين الوسائد وعند الطرفين (مم)",0,100000],
    ["height","ارتفاع الوسادة النهائي (مم)",1,100000],
    ["foamWidth","تعديل عرض الإسفنج عن الغطاء (مم)",-10000,10000],
    ["foamDepth","تعديل عمق الإسفنج عن الغطاء (مم)",-10000,10000],
    ["foamHeight","تعديل ارتفاع الإسفنج عن الغطاء (مم)",-10000,10000],
    ["seam","بدل الخياطة لكل حافة (مم)",0,1000],
    ["zip","بدل ثنية السحّاب لكل نصف خلفي (مم)",0,1000],
    ["inner","نصف قطر الحافة الداخلية النهائي لوحدة (مم)",1,100000],
    ["outer","نصف قطر الحافة الخارجية النهائي لوحدة (مم)",1,100000],
    ["sweep","زاوية وسادة واحدة بين الجانبين (درجة)",0.1,150],
    ["innerDelta","تعديل نصف القطر الداخلي للإسفنج (مم)",-10000,10000],
    ["outerDelta","تعديل نصف القطر الخارجي للإسفنج (مم)",-10000,10000],
    ["angleDelta","تعديل زاوية الإسفنج عن الغطاء (درجة)",-90,90]
  ];
  const measurements = new Map();
  for (const [key, title, min, max] of definitions) {
    const label = element("label", title), input = element("input");
    input.type = "number"; input.min = min; input.max = max; input.step = key === "quantity" ? "1" : "any";
    input.id = "sofa-shop-" + key; input.setAttribute("form","sofaProjectMeasurements");
    label.append(input); worksheetFields.append(label); measurements.set(key,input);
  }
  const approved = element("input"), approval = element("label");
  approved.type = "checkbox"; approval.className = "check";
  approval.append(approved,document.createTextNode("راجعت الفتحة بعد التجميع وجرّبت بدلات الإسفنج والخياطة والسحّاب على عينة."));
  const number = value => String(Number(value.toFixed(3)));
  const sharedKeys=["height","foamHeight","seam","zip"],arcKeys=definitions.slice(10).map(d=>d[0]);
  const applies=(key,curved)=>sharedKeys.includes(key)||arcKeys.includes(key)===curved;
  function cuts(spec,saved=null) {
    const values = {},curve=spec.parameters.sofaCurve;
    for (const [key,title,min,max] of definitions) {
      if(!applies(key,!!curve))continue;
      const input = measurements.get(key);
      const value=saved?saved[key]:input.valueAsNumber;
      if (!Number.isFinite(value) || value<min || value>max || (key==="quantity"&&!Number.isInteger(value))) throw Error("أدخل قيمة صالحة لحقل «" + title + "».");
      values[key] = value;
    }
    if(curve){
      const {inner,outer,sweep,innerDelta,outerDelta,angleDelta,height,foamHeight,seam,zip}=values;
      const angle=sweep*Math.PI/180,foamAngle=(sweep+angleDelta)*Math.PI/180,ri=inner+innerDelta,ro=outer+outerDelta;
      if(outer<=inner||ri<=0||ro<=ri||inner-seam<=seam || foamAngle<=0||foamAngle>Math.PI*.85 || height+foamHeight<=0 ||
        angle/2+Math.asin(seam/(inner-seam))>=Math.PI/2)
        throw Error("راجع أنصاف الأقطار والزوايا والبدلات على قالب وسادة قوسية واحدة.");
      if(sweep*curve.modules>2*arcSize(spec.parameters).half*180/Math.PI+0.1)
        throw Error("يتجاوز مجموع زوايا الوسائد قوس الهيكل. أدخل زاوية وسادة واحدة بعد احتساب الفراغ.");
      const q=curve.modules;
      return {values,curved:true,rows:[["شريط الحافة الداخلية",q,[inner*angle+2*seam,height+2*seam]],
        ["جانبان مستقيمان",2*q,[outer-inner+2*seam,height+2*seam]],
        ["نصفا الحافة الخارجية للسحّاب",2*q,[outer*angle+2*seam,height/2+seam+zip]]],
        pattern:{inner,outer,angle,seam,ri,ro,foamAngle,q,foamHeight:height+foamHeight}};
    }
    const { clearWidth, depth, quantity, gap, height, foamWidth, foamDepth, foamHeight, seam, zip } = values;
    const width = (clearWidth - gap) / quantity;
    if (width <= 0 || Math.min(width + foamWidth, depth + foamDepth, height + foamHeight) <= 0)
      throw Error("راجع الفراغات وتعديلات الإسفنج؛ يجب أن تبقى كل أبعاد القص موجبة.");
    if (clearWidth > spec.parameters.width || depth > spec.parameters.depth)
      throw Error("تتجاوز القياسات المدخلة عرض الهيكل أو عمقه. راجع قياس الفتحة الفعلي.");
    const rows = [
      ["إسفنج المقعد",quantity,[width + foamWidth, depth + foamDepth, height + foamHeight]],
      ["وجها الغطاء العلوي والسفلي",2 * quantity,[width + 2 * seam, depth + 2 * seam]],
      ["جانب أمامي",quantity,[width + 2 * seam, height + 2 * seam]],
      ["جانبان طرفيان",2 * quantity,[depth + 2 * seam, height + 2 * seam]],
      ["نصفا الجانب الخلفي للسحّاب",2 * quantity,[width + 2 * seam, height / 2 + seam + zip]]
    ];
    return { rows, values, finished: [width, depth, height] };
  }
  function geometryKey(spec) {
    return JSON.stringify([spec.parameters,spec.parts,spec.hardware,spec.assembly]);
  }
  let reviewedModel = "";
  function clearApproval() { approved.checked = false; reviewedModel = ""; }
  function updateSheet() {
    const isSofa = $("family").value === "sofa_frame";
    worksheet.hidden = !isSofa;
    downloadSheet.disabled = true;
    patternButton.hidden = !isSofa || !activeCurve; patternButton.disabled=true;
    for(const [key,input] of measurements)input.parentElement.hidden=!applies(key,!!activeCurve);
    if (!isSofa) { clearApproval(); return; }
    try {
      const spec = model(), p=spec.parameters;
      if(draftPreview && ([...inputs].some(([key,input])=>input.valueAsNumber!==p[key]) ||
        stock.value.trim()!==p.material || joint.value!==p.joint || buildUp.snapshot().support!==(p.seatSupport||"board") || (layout.value==="arc")!==!!p.sofaCurve ||
        (p.sofaCurve && (p.sofaCurve.radius!==radius.valueAsNumber || p.sofaCurve.modules!==modules.valueAsNumber))))
        throw Error("تختلف مسودة الهيكل عن الموديل الحالي. أنشئ الهيكل بالمقاسات الجديدة ثم راجع القوالب.");
      const data = cuts(spec), stamp = geometryKey(spec);
      MarkSofaLayers.ready(buildUp.snapshot(),data.values.height+data.values.foamHeight,p);
      if (reviewedModel !== stamp) clearApproval();
      result.textContent = data.curved ? "قالب قطاع قوسي واحد • "+data.pattern.q+" وسائد. لكل وسادة وجها قماش وقطعة إسفنج." :
        "المقاس النهائي لكل وسادة (عرض × عمق × ارتفاع): " + data.finished.map(number).join(" × ") + " مم.";
      downloadSheet.disabled = !approved.checked;
      patternButton.disabled = !data.curved||!approved.checked;
    } catch (error) { clearApproval(); result.textContent = error.message; }
  }
  approved.onchange = () => {
    if (approved.checked) { try { reviewedModel = geometryKey(model()); } catch { clearApproval(); } }
    updateSheet();
  };
  worksheetFields.addEventListener("input", () => { clearApproval(); updateSheet(); if(drawingStage>=3)renderDrawing(); });
  const patternButton=action("تنزيل قالب القوس بالحجم الحقيقي SVG",async()=>{
    try{
      updateSheet();if(patternButton.disabled)return;
      const spec=model(),{pattern:v}=cuts(spec);
      // Intersect offset side lines with both offset concentric circles.
      // Their angles differ at each radius; a single angular allowance distorts the seams.
      function piece(inner,outer,angle,s) {
        const r=inner-s,R=outer+s,ai=angle/2+Math.asin(s/r),ao=angle/2+Math.asin(s/R);
        const x=R*Math.sin(ao),y=R*Math.cos(ao),u=r*Math.sin(ai),w=r*Math.cos(ai);
        return {half:x,top:R,depth:R-w,path:`M${-x},${-y} A${R},${R} 0 0 1 ${x},${-y} L${u},${-w} A${r},${r} 0 0 0 ${-u},${-w} Z`};
      }
      const cover=piece(v.inner,v.outer,v.angle,v.seam),stitch=piece(v.inner,v.outer,v.angle,0),foam=piece(v.ri,v.ro,v.foamAngle,0);
      const layerCount=buildUp.snapshot().layers.length;
      const foamLabel=layerCount ? `FOAM × ${v.q} per layer | ${layerCount} layers | see workshop sheet` : `FOAM × ${v.q} | ${number(v.foamHeight)} mm`;
      const W=Math.max(150,cover.half*2,foam.half*2)+40,H=cover.depth+foam.depth+125;
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}"><g fill="none" stroke-width=".5">
      <g transform="translate(${W/2} ${cover.top+25})"><path d="${cover.path}" stroke="black"/><path d="${stitch.path}" stroke="#497468" stroke-dasharray="4 3"/></g>
      <g transform="translate(${W/2} ${cover.depth+foam.top+65})"><path d="${foam.path}" stroke="black"/></g></g>
      <g font-family="sans-serif" font-size="6" text-anchor="middle"><text x="${W/2}" y="13">FABRIC × ${2*v.q} | dashed = seam line</text><text x="${W/2}" y="${cover.depth+54}">${foamLabel}</text><text x="70" y="${H-16}">100 mm | print at 100%</text></g><path d="M20 ${H-10}h100" fill="none" stroke="black"/></svg>`;
      await saveCard(svg,"image/svg+xml","curved-cushion-pattern.svg",spec.name);
    }catch(error){status.textContent=error.message;}
  });
  async function saveCard(content,type,filename,name) {
    const blob=new Blob([content],{type}), link=element("a");
    link.href=URL.createObjectURL(blob);link.download=filename;setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    await downloadLink(link,name,blob);
  }
  const downloadSheet = action("تنزيل بطاقة الورشة", async () => {
    try {
      updateSheet();
      if (downloadSheet.disabled) return;
      const spec = model(), { rows,values,finished,pattern } = cuts(spec);
      const lines = [spec.name,"بطاقة الهيكل ووسائد المقعد • جميع الأبعاد بالملّيمتر",
        "خشب الهيكل: " + spec.material, "نظام الربط: " + joints[spec.parameters.joint],
        "قطع النموذج • راجع حدود القطعة على الرسم واتجاه العروق قبل التشغيل"];
      for (const part of spec.parts) {
        const span = [0,1].map(axis => { const coords = part.outline.map(p => p[axis]); return Math.max(...coords) - Math.min(...coords); });
        lines.push(part.id + " | " + [...span,part.thickness].map(number).join(" × "));
      }
      lines.push("", "قياسات الورشة المدخلة", ...definitions.filter(([k])=>k in values).map(([key,title]) => title + ": " + number(values[key])),
        pattern?"قالب القوس SVG بالحجم الحقيقي • وجها قماش لكل وسادة. استخدم محيط الإسفنج لكل طبقة وفق البطاقة؛ إجمالي سماكة الحشوة "+number(pattern.foamHeight)+" مم":"مقاس الوسادة بعد الخياطة: " + finished.map(number).join(" × "), "", "قائمة أجزاء وسائد المقعد");
      const layers=buildUp.snapshot();
      for (const [name,count,size] of rows) {
        if(name==="إسفنج المقعد"&&layers.layers.length){
          layers.layers.forEach((layer,i)=>lines.push("قص طبقة "+(i+1)+" | العدد "+count+" | "+[...size.slice(0,2),layer.thickness].map(number).join(" × ")));
        }else lines.push(name + " | العدد " + count + " | " + size.map(number).join(" × "));
      }
      lines.push(...MarkSofaLayers.bill(layers,pattern?pattern.q:values.quantity));
      lines.push("", "التجميع والفحص", ...spec.assembly, "راجع الوصلات والدعامات والثبات حسب الحمل المطلوب.",
        "طابق اتجاه وبرة القماش وزخرفته. ركّب السحّاب بين النصفين الخلفيين ثم اجمع الجوانب مع الوجهين.",
        "جرّب غطاء وسادة واحدة ثم افحص انطباق الحواف وإغلاق السحّاب وتوزيع الفراغ قبل تكرار القص.",
        "قِس غطاء الهيكل الثابت والذراع والظهر على قوالبها الفعلية.");
      await saveCard("\ufeff"+lines.join("\r\n"),"text/plain;charset=utf-8","sofa-workshop.txt",spec.name);
    } catch (error) { status.textContent = error.message; }
  });
  worksheet.append(worksheetFields, result, approval, downloadSheet,patternButton); upholstery.append(worksheet);
  stage("مراجعة التصنيع والتصدير", "راجع تداخل القطع ومسارات CNC، ثم اعتمد المقاسات وصدّر الملفات من تبويب الملفات.",
    action("فتح ملفات التصنيع", () => $("filesTool").click()));
  panel.append(summary, stages, status);
  host.prepend(panel);
  function refresh() {
    deck.textContent = "";
    renderDrawing();
    updateSheet();
    if ($("family").value !== "sofa_frame") return;
    try {
      if(activeCurve){
        const p=model().parameters,{half,n}=arcSize(p);
        deck.textContent="قوس الهيكل "+number(half*360/Math.PI)+"° • "+n+" وحدات. الحد المرسوم لكل وسادة مرجع للقياس بعد التركيب.";
        return;
      }
      const seat = model().parts.find(part => part.id === "Seat-deck");
      if (!seat || seat.plane !== "xy") return;
      const span = axis => Math.max(...seat.outline.map(p => p[axis])) - Math.min(...seat.outline.map(p => p[axis]));
      deck.textContent = "سطح المقعد في الموديل الحالي: " + [span(0), span(1)].map(n => Number(n.toFixed(2))).join(" × ") + " مم.";
    } catch {}
  }
  panel.addEventListener("toggle", refresh);
  document.addEventListener("designer-model-updated", refresh);
  $("design").addEventListener("input", event => {
    if (!panel.contains(event.target) && panel.open) refresh();
  });
  document.addEventListener("designer-scope-change", () => {
    request++;interpretationRequest?.abort();salonLink.hidden=true;description.value="";draftPreview=false;drawingStage=0;
    referenceGuard = checkpoint = null;
    undo.hidden = true;
    status.textContent = "";
    restoreMeasurements();
  });
  function restoreMeasurements(saved = {}, curve = null, p = null, details = null) {
    request++;interpretationRequest?.abort();
    activeCurve = curve ? {radius:curve.radius,modules:curve.modules} : null;
    activeSupport=p?.seatSupport||"board";buildUp.restore(details);if(buildUp.snapshot().support!==activeSupport)buildUp.restore({...buildUp.snapshot(),support:activeSupport});
    layout.value = curve ? "arc" : "straight"; layout.onchange();
    if(curve){radius.value=curve.radius;modules.value=curve.modules;}
    if(p?.family==="sofa_frame"){
      for(const [key,input] of inputs)input.value=p[key];
      stock.value=p.material;joint.value=p.joint;
    }
    draftPreview=false;
    for (const [key,input] of measurements) input.value = Number.isFinite(saved?.[key]) ? saved[key] : "";
    clearApproval();
  }
  window.MarkSofaProject = {
    curvedFrame,supportFrame,catalogModel, activeCurve: () => activeCurve ? {...activeCurve} : null,
    activeSupport:()=>activeSupport, buildUp:p=>({...buildUp.snapshot(),support:p.seatSupport||"board"}),
    drawingParameters:()=>drawSpec().parameters,
    measurements() {
      const entries = [...measurements].filter(([,input]) => Number.isFinite(input.valueAsNumber) && input.checkValidity());
      return entries.length ? Object.fromEntries(entries.map(([key,input]) => [key,input.valueAsNumber])) : undefined;
    },
    verify(saved) {
      if (saved === undefined) return;
      if (!saved || typeof saved !== "object" || Array.isArray(saved) ||
        Object.keys(saved).some(key => !measurements.has(key)) ||
        definitions.some(([key,,min,max]) => key in saved && (!Number.isFinite(saved[key]) || saved[key] < min || saved[key] > max || (key === "quantity" && !Number.isInteger(saved[key])))))
        throw Error("تعذّرت قراءة قياسات ورشة التنجيد في المشروع.");
    },
    restoreMeasurements,
    propose,suggestSet,
    fromPhoto(active) {
      if (!active()) return;
      referenceGuard = active;
      $("modelTool").click();
      panel.open = true;
      status.textContent = "ستبقى الصورة مرجعًا للمشروع. أدخل المقاسات الحقيقية قبل إنشاء الهيكل.";
      inputs.get("width").focus();
    }
  };
  $("family").addEventListener("input",()=>restoreMeasurements(),true);
  function openRequestedProject() {
    if(location.hash!=="#sofaProject")return;
    $("modelTool").click();panel.open=true;
    if(!userEditedModel && !activeCurve && new URLSearchParams(location.search).get("preset")==="crescent"){
      layout.value="arc";layout.onchange();draftPreview=true;drawingStage=0;renderDrawing();
    }
  }
  window.addEventListener("hashchange",openRequestedProject);
  openRequestedProject();
  refresh();
})();
