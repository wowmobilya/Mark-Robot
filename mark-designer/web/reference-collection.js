"use strict";
(() => {
  const ranges={
    trio:[[420,1400],[300,950],[320,850]],
    media:[[1000,3000],[260,800],[320,900]]
  };
  const defaults={trio:[580,430,550],media:[2000,350,550]};
  const round=x=>Math.round(x*1e6)/1e6;
  const rect=(w,d)=>[[0,0],[w,0],[w,d],[0,d]];
  function surface(w,d){
    // A long capsule with gently rounded ends. Keep the expressive concavity on the front only.
    const radius=Math.min(.28*w,.49*d),top=[],bottom=[];
    for(let i=0;i<=48;i++){
      const u=(1-Math.cos(Math.PI*i/48))/2,x=w*u;
      const q=x<radius?(radius-x)/radius:x>w-radius?(x-(w-radius))/radius:0;
      const envelope=Math.sqrt(Math.max(0,1-q*q));
      const waist=.19*d*Math.exp(-(((u-.53)/.135)**2))*envelope;
      top.push([round(x),round(d*(.5+.5*envelope))]);
      bottom.push([round(x),round(d*(.5-.5*envelope)+waist)]);
    }
    // Split endpoints coincide at the centreline; record each once.
    return bottom.concat(top.slice(1,-1).reverse());
  }
  function ellipse(x,y,rx,ry,n=52){
    return Array.from({length:n},(_,i)=>[round(x+rx*Math.cos(2*Math.PI*i/n)),round(y+ry*Math.sin(2*Math.PI*i/n))]);
  }
  function cycle(p,a,b,reverse=false){
    const out=[p[a]];
    while(a!==b){a=(a+(reverse?-1:1)+p.length)%p.length;out.push(p[a]);}
    return out;
  }
  function indexNear(poly,cx,cy){
    let next=0;for(let i=1;i<poly.length;i++)if(Math.hypot(poly[i][0]-cx,poly[i][1]-cy)<Math.hypot(poly[next][0]-cx,poly[next][1]-cy))next=i;
    return next;
  }
  function gable(d,h){
    // The broad side panel has a shallow S-shaped leading edge and two parallel bearing edges.
    return [[.12*d,0],[.88*d,0],[.88*d,h],[.12*d,h],[.085*d,.94*h],[.072*d,.83*h],
      [.09*d,.68*h],[.145*d,.45*h],[.16*d,.28*h],[.15*d,.14*h]].map(p=>p.map(round));
  }
  function foot(xLeft,xRight,y0,y1,rail,sideRoom,backRoom){
    const W=xRight-xLeft,D=y1-y0;
    // The centre opening sweeps up into the rear rail. Each inner table has a
    // clear rectangular travel corridor, even when its edited state is closed.
    const shoulder=Math.min(W*.26,sideRoom),sweep=Math.min(D*.44,backRoom);
    const tip=Math.min(rail*1.28,shoulder*.72),edge=Math.min(rail*.42,D*.095);
    const pts=[[0,edge]];
    function cubic(b,c,end,n=7){
      const a=pts[pts.length-1];
      for(let k=1;k<=n;k++){
        const t=k/n,u=1-t;
        pts.push([0,1].map(i=>u*u*u*a[i]+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*end[i]));
      }
    }
    cubic([0,edge*.35],[tip*.22,0],[tip*.49,0]);
    cubic([tip*.94,0],[tip,edge*.55],[tip,edge*1.45]);
    cubic([tip,D*.19],[rail,D*.26],[rail,D*.42]);
    cubic([rail,D*.62],[shoulder*.79,D-sweep],[shoulder,D-sweep]);
    const apex=W*.43;
    cubic([shoulder+(apex-shoulder)*.39,D-sweep],[apex-(apex-shoulder)*.45,D-rail],[apex,D-rail],12);
    cubic([apex+(W-shoulder-apex)*.42,D-rail],[W-shoulder-(W-shoulder-apex)*.36,D-sweep],[W-shoulder,D-sweep],14);
    cubic([W-shoulder*.73,D-sweep],[W-rail,D*.69],[W-rail,D*.48]);
    cubic([W-rail,D*.31],[W-tip,D*.20],[W-tip,edge*1.45]);
    cubic([W-tip,edge*.55],[W-tip*.94,0],[W-tip*.49,0]);
    cubic([W-tip*.22,0],[W,edge*.35],[W,edge]);
    pts.push([W,D-edge]);
    cubic([W,D-edge*.35],[W-edge*.55,D],[W-edge,D]);
    pts.push([edge,D]);cubic([edge*.36,D],[0,D-edge*.5],[0,D-edge]);
    return pts.map(([x,y])=>[round(x+xLeft),round(y+y0)]);
  }
  function build(kind,opts={}){
    if(!Object.hasOwn(ranges,kind))throw Error("اختر طقم الطاولات أو وحدة التلفزيون.");
    const media=kind==="media",state=opts.state??"closed",finish=opts.finish??"travertine";
    if(!["closed","quarter","open"].includes(state)||!["travertine","burgundy"].includes(finish))throw Error("خيار عرض غير صالح.");
    const [w,d,h]=["width","depth","height"].map((key,i)=>{
      const value=opts[key]??defaults[kind][i],[min,max]=ranges[kind][i];
      if(!Number.isFinite(value)||value<min||value>max)throw Error("المقاس خارج مجال الموديل: "+key+" "+min+"–"+max+" mm");
      return value;
    });
    const t=opts.thickness??18;
    if(!Number.isFinite(t)||t<12||t>25)throw Error("سماكة اللوح بين 12 و25 مم.");
    const parts=[];
    function add(id,plane,origin,outline,thickness,extra={}){
      const p={id,plane,origin:origin.map(round),outline:outline.map(q=>q.map(round)),thickness:round(thickness),finish:"american_walnut",grain:"longitudinal",...extra};
      parts.push(p);return p;
    }
    function top(prefix,x,y,W,D,H,inset){
      const perimeter=surface(W,D),z=H-t;
      if(!inset){add(prefix+"-Top","xy",[x,y,z],perimeter,t);return;}
      const back=round(t/3),face=t-back,rx=Math.min(.175*W,.37*D),ry=.315*D,cx=media?Math.min(.22*W,.72*D):.255*W,cy=.51*D;
      const plug=ellipse(cx,cy,rx,ry);
      // Join the two walnut cap pieces at the far left rim only. The long centre field is one continuous piece.
      const iTop=indexNear(perimeter,cx-rx*.56,0),iBottom=indexNear(perimeter,cx-rx*.56,D);
      const qTop=indexNear(plug,cx-rx*.56,cy-ry*.84),qBottom=indexNear(plug,cx-rx*.56,cy+ry*.84);
      add(prefix+"-Top-Bed","xy",[x,y,z],perimeter,back);
      const cap=cycle(perimeter,iTop,iBottom,true).concat(cycle(plug,qBottom,qTop,false));
      const main=cycle(perimeter,iTop,iBottom,false).concat(cycle(plug,qBottom,qTop,true));
      add(prefix+"-Walnut-End","xy",[x,y,z+back],cap,face);
      add(prefix+"-Walnut-Field","xy",[x,y,z+back],main,face);
      const veneer=finish==="travertine"?{finish:"travertine",grain:undefined}:{finish:"marble",finishColor:"#742c39",grain:undefined};
      add(prefix+"-Inset","xy",[x,y,z+back],plug,face,veneer);
    }
    if(!media){
      let W=w,D=d,H=h;const step=Math.max(46,2*t+10),slide=state==="closed"?0:state==="quarter"?.25:1;
      for(let row=0;row<3;row++){
        const x=(w-W)/2,y=(d-D)/2-slide*(d+32)*row,sideInset=Math.min(.105*W,.12*D),left=sideInset,right=W-sideInset-t;
        const depthFractions=[.82,.62,.46],faceDepth=D*depthFractions[row],faceY=(D-faceDepth)/2,rail=t+Math.min(6,t*.25);
        const nextW=round(W-2*(sideInset+t+8)),nextD=round(D-2*(rail+9)/.63);
        const nextSideInset=Math.min(.105*nextW,.12*nextD);
        const sideRoom=row===2?(right+t-left)*.24:t+8+nextSideInset-3;
        const backRoom=row===2?faceDepth*.42:(faceDepth-nextD*depthFractions[row+1])/2-3;
        if(W<2*(sideInset+t+8)||D<4*t+30||H<5*t)throw Error("الأبعاد لا تترك خلوصًا كافيًا للطاولات الثلاث.");
        const prefix=["Large","Middle","Small"][row];
        const lip=Math.min(5,t*.25),topHeight=H-lip,topDepth=D-t;
        top(prefix,x,y,W,topDepth,topHeight,row===0);
        // Small rear registration tabs mount on the straight back edge, clear of the inset.
        const tabW=Math.min(34,W*.085);
        for(const [name,f] of [["L",.34],["R",.66]])add(prefix+"-Rear-Tab-"+name,"xz",[x+f*W-tabW/2,y+topDepth,topHeight-t],rect(tabW,t+lip),t);
        add(prefix+"-U-Foot","xy",[x,y,0],foot(left,right+t,faceY,faceY+faceDepth,rail,sideRoom,backRoom),t);
        for(const [id,at] of [["L",left],["R",right]])add(prefix+"-Side-"+id,"yz",[x+at,y+faceY,t],gable(faceDepth,topHeight-2*t),t);
        W=nextW;D=nextD;
        H-=step;
      }
    }else{
      top("Media",0,0,w,d,h,true);
      const base=surface(w,d),inset=Math.min(.08*w,.17*d),deckZ=t+Math.max(16,Math.round(t*.85)),sideD=.67*d,sideY=(d-sideD)/2;
      add("Media-Floor-Base","xy",[0,0,0],base,t);
      const inner=w-2*(inset+t);
      add("Media-Lower-Shelf","xy",[inset+t,.19*d,deckZ],rect(inner,.62*d),t);
      // Separately model the recessed runners supporting the lower shelf. Keep the shadow line visible at its front.
      for(const [id,y] of [["F",.28*d],["B",.68*d]])add("Media-Runner-"+id,"xz",[inset+t,y,t],rect(inner,deckZ-t),t);
      for(const [id,x] of [["L",inset],["R",w-inset-t]])add("Media-Side-"+id,"yz",[x,sideY,t],gable(sideD,h-2*t),t);
      const divX=.665*w,low=deckZ+t,mid=low+(h-t-low)*.5;
      add("Media-Divider","yz",[divX,.22*d,low],rect(.56*d,h-t-low),t);
      add("Media-Right-Shelf","xy",[divX+t,.24*d,mid],rect(w-inset-t-divX-t,.52*d),t);
    }
    const name=media?"كونسول الجوز بالترصيع":"طقم الجوز المتداخل بالترصيع",family=media?"tv_console":"nested_tables";
    const assembly=media?["ثبّت الجانبين على قاعدة الأرضية ثم ركّب حاملي الرف السفلي الغاطسين.",
      "ركّب الرف السفلي والقاطع ثم الرف القصير إلى يمينه. اترك الفتحة اليسرى حرة."]:
      ["طابق قطع كل طاولة بحسب البادئة Large أو Middle أو Small.",
       "ثبّت الجانبين فوق القاعدة المفتوحة على شكل U ثم ركّب السطح. اختبر انزلاق الطاولات من الأمام قبل التثبيت النهائي."];
    assembly.push("اجمع جزأي وجه الجوز والترصيع على لوح التأسيس. اضبط الترصيع بمستوى الوجه وراجع الخلوص النهائي بعد تلبيس الحواف.");
    const material="MDF مكسوّ بقشرة جوز أمريكي",parameters={family,shape:"rounded_rectangle",name,material,joint:"minifix",width:w,depth:d,height:h,thickness:t,count:3};
    return {name,parameters,material,assembly,hardware:[],parts,referenceCollection:{kind,state:media?"closed":state,finish}};
  }
  globalThis.MarkReferenceCollection={build};
})();
