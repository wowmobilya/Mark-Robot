"use strict";
const specialFurniture = {
  coffee_table:{label:"طاولة وسط",size:[1200,600,450],table:true,steps:["ثبّت اللوحين الجانبيين أسفل السطح حسب المنظور.","افحص استواء السطح وثبات الطاولة."]},
  side_table:{label:"طاولة جانبية",size:[500,400,550],table:true,steps:["ثبّت الجانبين أسفل سطح الطاولة الجانبية.","افحص استقرار القاعدة واتجاه عرض العروق."]},
  tv_console:{label:"وحدة تلفزيون",size:[2000,350,550],steps:["ركّب الجانبين والقواطع فوق القاعدة حسب المنظور.","ثبّت السطح العلوي وافحص فتحات مرور الأسلاك المطلوبة قبل التصنيع."]},
  bed:{label:"هيكل سرير",size:[1640,2040,900],steps:["اربط لوحي الرأس والقدم بالجانبين.","ثبّت حاملَي الشرائح والجسر الوسطي ثم وزّع الشرائح.","قارن المساحة الداخلية مع قياس المرتبة وراجع قدرة التحميل."]},
  nightstand:{label:"كومودينو بفتحة ورف",size:[500,400,520],steps:["ثبّت جانبي الكومودينو بين القاعدة والسطح.","ركّب الرف داخل الفتحة ثم ثبّت الظهر."]},
  dresser:{label:"خزانة بثلاثة أدراج",size:[900,450,800],steps:["جمّع الهيكل ثم ثبّت الظهر.","ركّب صندوق كل درج وأضف واجهته.","راجع خلوص السكة الفعلي من مواصفة الإكسسوار قبل تفريز الصناديق."]},
  wardrobe:{label:"خزانة ملابس ببابين",size:[1200,600,2100],steps:["ركّب الهيكل والقاطع الوسطي ثم الرفين.","ثبّت الظهر واضبط البابين وفق قالب المفصلة والخلوص المطلوب."]},
  sofa_frame:{label:"هيكل كنبة خشبي",size:[2000,800,780],steps:["اربط الجانبين بالظهر والعارضة الأمامية.","ركّب العارضة الخلفية والدعامة الوسطى ثم سطح المقعد.","راجع دعامات الحمل وسماكات الإسفنج قبل التنجيد."]}
};
function makeCaseParts(f,w,d,h,t){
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
