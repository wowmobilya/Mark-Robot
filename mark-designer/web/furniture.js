"use strict";
const specialFurniture = {
  armchair_frame:{label:"هيكل كرسي مفرد بمسندين خشبيين",size:[720,760,830],steps:[]},
  coffee_table:{label:"طاولة وسط",size:[1200,600,450],table:true,steps:["ثبّت اللوحين الجانبيين أسفل السطح حسب المنظور.","افحص استواء السطح وثبات الطاولة."]},
  side_table:{label:"طاولة جانبية",size:[500,400,550],table:true,steps:["ثبّت الجانبين أسفل سطح الطاولة الجانبية.","افحص استقرار القاعدة واتجاه عرض العروق."]},
  tv_console:{label:"وحدة تلفزيون",size:[2000,350,550],steps:["ركّب الجانبين والقواطع فوق القاعدة حسب المنظور.","ثبّت السطح العلوي وافحص فتحات مرور الأسلاك المطلوبة قبل التصنيع."]},
  bed:{label:"هيكل سرير",size:[1640,2040,900],steps:["اربط لوحي الرأس والقدم بالجانبين.","ثبّت حاملَي الشرائح والجسر الوسطي ثم وزّع الشرائح.","قارن المساحة الداخلية مع قياس المرتبة وراجع قدرة التحميل."]},
  nightstand:{label:"كومودينو بفتحة ورف",size:[500,400,520],steps:["ثبّت جانبي الكومودينو بين القاعدة والسطح.","ركّب الرف داخل الفتحة ثم ثبّت الظهر."]},
  dresser:{label:"خزانة بثلاثة أدراج",size:[900,450,800],steps:["جمّع الهيكل ثم ثبّت الظهر.","ركّب صندوق كل درج وأضف واجهته.","راجع خلوص السكة الفعلي من مواصفة الإكسسوار قبل تفريز الصناديق."]},
  wardrobe:{label:"خزانة ملابس ببابين",size:[1200,600,2100],steps:["ركّب الهيكل والقاطع الوسطي ثم الرفين.","ثبّت الظهر واضبط البابين وفق قالب المفصلة والخلوص المطلوب."]},
  sofa_frame:{label:"هيكل كنبة خشبي",size:[2000,800,780],steps:["اربط الجانبين بالظهر والعارضة الأمامية.","ركّب العارضة الخلفية والدعامة الوسطى ثم سطح المقعد.","راجع دعامات الحمل وسماكات الإسفنج قبل التنجيد."]}
};
function furnitureTemplateSize(family){
  return specialFurniture[family]?.size||{table:[1200,600,450],nested_tables:[850,560,550],cabinet:[850,400,1100],console:[1450,380,780]}[family];
}
function makeCaseParts(f,w,d,h,t){
  if(f==="armchair_frame")return armchairFrame(w,d,h,t);
  if(Math.min(w,d,h)<=8*t)throw Error("تحتاج هذه البنية إلى أبعاد أكبر مقارنة بسماكة اللوح.");
  const parts=[];
  function plate(id,plane,x,y,z,a,b,th=t){
    if(Math.min(a,b,th)<=0)throw Error("لا تكفي المساحة الداخلية لهذه القطعة.");
    parts.push({id,plane,origin:[x,y,z],outline:[[0,0],[a,0],[a,b],[0,b]],thickness:th});
  }
  if(f==="bed"){
    const rail=Math.min(h*.45,360), deck=rail-t, span=d-2*t, inner=w-2*t;
    plate("Headboard","xz",0,d-t,0,w,h);plate("Footboard","xz",0,0,0,w,rail);
    plate("Rail-L","yz",0,t,0,span,rail);plate("Rail-R","yz",w-t,t,0,span,rail);
    plate("Ledge-L","yz",t,t,deck-2*t,span,2*t);plate("Ledge-R","yz",w-2*t,t,deck-2*t,span,2*t);
    plate("Central-support","yz",(w-t)/2,t,0,span,deck);
    const n=Math.max(3,Math.ceil(span/115)),pitch=span/n;
    for(let i=0;i<n;i++)plate("Slat-"+(i+1),"xy",t,t+i*pitch+pitch*.15,deck,inner,pitch*.7);
    return parts;
  }
  if(f==="sofa_frame"){
    const seat=h*.43, arm=h*.74, inner=w-2*t;
    plate("Back-frame","xz",0,d-t,0,w,h);plate("Arm-L","yz",0,0,0,d-t,arm);plate("Arm-R","yz",w-t,0,0,d-t,arm);
    plate("Front-support","xz",t,0,0,inner,seat-t);plate("Rear-support","xz",t,d-2*t,0,inner,seat-t);
    plate("Centre-support","yz",(w-t)/2,t,0,d-3*t,seat-t);plate("Seat-deck","xy",t,0,seat-t,inner,d-t);
    return parts;
  }
  const y0=f==="wardrobe"?t:0,back=f==="tv_console"?0:t;
  const carcassD=d-y0-back,inner=w-2*t;
  plate("Base","xy",0,y0,0,w,carcassD);plate("Top","xy",0,y0,h-t,w,carcassD);
  plate("Side-L","yz",0,y0,t,carcassD,h-2*t);plate("Side-R","yz",w-t,y0,t,carcassD,h-2*t);
  if(back)plate("Back","xz",0,d-t,0,w,h);
  if(f==="tv_console"){ for(const fraction of [1/3,2/3])plate("Divider-"+Math.round(fraction*3),"yz",w*fraction-t/2,0,t,carcassD,h-2*t);}
  if(f==="nightstand")plate("Open-shelf","xy",t,y0,h*.45,inner,carcassD);
  if(f==="wardrobe"){
    const half=(inner-t)/2,gap=2;
    plate("Divider","yz",(w-t)/2,y0,t,carcassD,h-2*t);
    plate("Shelf-L","xy",t,y0,h*.73,half,carcassD);plate("Shelf-R","xy",(w+t)/2,y0,h*.73,half,carcassD);
    for(let i=0;i<2;i++)plate("Door-"+(i+1),"xz",i*w/2+gap/2,0,gap/2,w/2-gap,h-gap);
  }
  if(f==="dresser"){
    const gap=2,runnerGap=13, bay=(h-2*t)/3,boxWidth=inner-2*runnerGap,boxDepth=(carcassD-t)*.88,sideHeight=bay*.65;
    for(let i=0;i<3;i++){
      const z=t+bay*i+gap, bx=t+runnerGap,by=t,baseZ=z+t;
      plate("Front-"+(i+1),"xz",t+gap/2,0,z,inner-gap,bay-2*gap);
      plate("Drawer-base-"+(i+1),"xy",bx,by,baseZ,boxWidth,boxDepth);
      plate("Drawer-left-"+(i+1),"yz",bx,by,baseZ+t,boxDepth,sideHeight);
      plate("Drawer-right-"+(i+1),"yz",w-bx-t,by,baseZ+t,boxDepth,sideHeight);
      plate("Drawer-back-"+(i+1),"xz",bx+t,by+boxDepth-t,baseZ+t,boxWidth-2*t,sideHeight);
    }
  }
  return parts;
}

// Y runs from the front feet to the back. Each sawn profile stays in its
// cutting plane, so the very same outline can be used for DXF and assembly.
function armchairFrame(w,d,h,t){
  if(![w,d,h,t].every(Number.isFinite)||t<=0||Math.min(w,d,h)<12*t)throw Error(armchairWords("fit"));
  const parts=[],armWidth=w*.105,post=Math.min(2*t,armWidth*.78),outside=(armWidth-post)/2;
  const railX=outside+post,side=t*2,front=d*.08,rear=d*.79,seat=h*.39,railHeight=h*.092;
  const armZ=h*.685,cap=Math.min(t*1.5,h*.05);
  function cut(id,plane,origin,outline,thickness,material){
    parts.push({id,plane,origin,outline,thickness,...(material?{material}:{})});
  }
  const rect=(a,b)=>[[0,0],[a,0],[a,b],[0,b]];
  for(const [suffix,x] of [["L",outside],["R",w-outside-post]]){
    const left=suffix==="L",rx=left?railX:w-railX-side;
    cut("Front-leg-"+suffix,"yz",[x,0,0],[[0,0],[d*.073,0],[d*.47,armZ],[d*.393,armZ]],post);
    cut("Rear-leg-"+suffix,"yz",[x,0,0],[[d*.89,0],[d*.963,0],[d*.547,armZ],[d*.47,armZ]],post);
    cut("Armrest-"+suffix,"xy",[left?0:w-armWidth,d*.065,armZ],rect(armWidth,d*.79),cap);
    cut("Seat-side-"+suffix,"yz",[rx,front,seat-railHeight],rect(rear+side-front,railHeight),side);
    // Back uprights sit inboard of the seat rails and above their top edges.
    cut("Back-upright-"+suffix,"yz",[rx,0,seat],[[rear-d*.05,0],[rear+side,0],[d,h-seat],[d-d*.075,h-seat]],side);
  }
  const innerX=railX+side,span=w-2*innerX;
  cut("Seat-front","xz",[innerX,front,seat-railHeight],rect(span,railHeight),side);
  cut("Seat-rear","xz",[innerX,rear,seat-railHeight],rect(span,railHeight),side);
  cut("Back-top","xz",[innerX,d-d*.065,h-railHeight*.67],rect(span,railHeight*.67),Math.min(t*1.5,d*.034));
  cut("Back-lower","xz",[innerX,rear,seat],rect(span,railHeight*.64),Math.min(t*1.5,d*.034));
  const corner=Math.min(span*.20,(rear-front-side)*.22);
  for(const [end,y,dy] of [["front",front+side,1],["rear",rear,-1]]){
    for(const [sideName,x,dx] of [["L",innerX,1],["R",w-innerX,-1]]){
      cut("Ply-gusset-"+end+"-"+sideName,"xy",[x,y,seat-railHeight],[[0,0],[dx*corner,0],[0,dy*corner]],t,"Birch plywood");
    }
  }
  for(const part of parts){
    if(part.id.startsWith("Armrest-")){part.stockType="straight_timber";part.stockAxis="v";}
    else if(part.id.startsWith("Seat-")||["Back-top","Back-lower"].includes(part.id)){
      part.stockType="straight_timber";part.stockAxis="u";
    }
  }
  return parts;
}

function armchairWords(key){
  const i=["ar","en","tr","fr","ru"].indexOf(globalThis.DesignerLanguage?.current?.());
  const words={
    example:["مثال الكرسي المفرد قبل التنجيد وبعده","Armchair construction and upholstery example","Berjer iskeleti ve döşeme örneği","Exemple de fauteuil avant et après garnissage","Пример каркаса кресла и обивки"],
    layers:["الهيكل والأحزمة والإسفنج والكونترا","Frame, webbing, foam and plywood","İskelet, kolan, sünger ve kontrplak","Ossature, sangles, mousse et contreplaqué","Каркас, ленты, пена и фанера"],
    finish:["مثال منجّد · رندر Blender","Upholstered example · Blender render","Döşenmiş örnek · Blender renderı","Exemple garni · rendu Blender","Пример с обивкой · рендер Blender"],
    download:["تنزيل قالب الهيكل · 720 × 760 × 830 مم","Download frame template · 720 × 760 × 830 mm","İskelet şablonunu indir · 720 × 760 × 830 mm","Télécharger le gabarit · 720 × 760 × 830 mm","Скачать шаблон каркаса · 720 × 760 × 830 мм"],
    wood:["جوز","Walnut","Ceviz","Noyer","Орех"],
    fit:["لا تكفي الأبعاد لهذه المقاطع. راجع سماكة اللوح والأبعاد.","These sections need more space. Check stock thickness and dimensions.","Bu kesitler için ölçüler yetersiz. Kalınlığı ve ölçüleri kontrol edin.","Vérifiez les dimensions et l’épaisseur des sections.","Проверьте размеры и толщину заготовок."],
    steps:["جمّع الجانبين والعارضتين، ثم راجع التعامد.\nركّب مدعّمات الكونترا والظهر المائل ومسنَدي الذراع.\nالقالب للهيكل الخشبي. حدّد نوع أحزمة المقعد وشدّها من مورّدها، وكثافة الإسفنج وصلابته من عيّنة الورشة قبل التنجيد.",
      "Assemble the sides and seat rails and check squareness.\nFit the plywood gussets, raked back and armrests.\nThis template covers the wooden frame. Specify webbing and tension with its supplier and confirm foam density and firmness from the workshop sample.",
      "Yanları ve oturma kayıtlarını birleştirip gönyeyi kontrol edin.\nKontrplak köşebentleri, eğimli sırtı ve kolçakları takın.\nBu şablon ahşap iskelet içindir. Kolan gerginliğini tedarikçiden, sünger yoğunluğu ve sertliğini atölye numunesinden doğrulayın.",
      "Assemblez les côtés et les traverses et vérifiez l’équerrage.\nPosez les goussets en contreplaqué, le dossier incliné et les accoudoirs.\nCe gabarit décrit la structure en bois. Vérifiez les sangles et leur tension avec le fournisseur, puis la densité et la fermeté de la mousse sur échantillon.",
      "Соберите боковины и царги, проверьте диагонали.\nЗакрепите фанерные косынки, наклонную спинку и подлокотники.\nШаблон описывает деревянный каркас. Уточните у поставщика тип и натяжение лент, а плотность и жёсткость пены проверьте по образцу."]
  };
  return words[key][Math.max(0,i)];
}

globalThis.document?.addEventListener("DOMContentLoaded",()=>{
  const host=document.getElementById("modelPanel");
  if(!host)return;
  const box=document.createElement("details"),title=document.createElement("summary"),link=document.createElement("a");
  box.className="studio-fold";box.id="armchairExample";box.append(title);
  const figures=["finished","layers"].map((asset,i)=>{
    const figure=document.createElement("figure"),img=document.createElement("img"),caption=document.createElement("figcaption");
    figure.style.margin="0 0 .75rem";img.width=960;img.height=864;img.style.cssText="width:100%;height:auto;border-radius:var(--radius,10px)";
    img.loading="lazy";figure.append(img,caption);box.append(figure);
    return {img,caption,key:i?"layers":"finish",url:"./examples/berjer-"+asset+".webp"};
  });
  link.href="./examples/berjer-frame.mark.json";link.download="Berjer-720.mark.json";box.append(link);host.append(box);
  function refresh(){
    box.hidden=document.getElementById("family").value!=="armchair_frame";
    title.textContent=armchairWords("example");link.textContent=armchairWords("download");
    for(const f of figures){
      f.caption.textContent=f.img.alt=armchairWords(f.key);
      if(box.open&&!box.hidden&&!f.img.hasAttribute("src"))f.img.src=f.url;
    }
  }
  for(const event of ["designer-language-change","designer-model-updated"])document.addEventListener(event,refresh);
  document.getElementById("family").addEventListener("input",refresh);box.addEventListener("toggle",refresh);refresh();
});
