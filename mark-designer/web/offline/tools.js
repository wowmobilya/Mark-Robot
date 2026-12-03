"use strict";
(function(root){
  const digits=s=>s.toLowerCase().replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/٫/g,".").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[\u064b-\u065fـ]/g,"");
  function brief(text){
    const s=digits(String(text||"")),dims={},notes=[];
    const number="([0-9]+(?:[.,][0-9]+)?)",unit="(سنتيمتر|سنتيمترات|سنتي|سانتي|ميليمتر|مليمتر|ملليمتر|ملم|مم|سم|متر|mm|cm|m)?";
    const read=(key,n,u)=>{if(!u){notes.push("حدّد وحدة القياس للعدد "+n);return;}const v=Number(n.replace(",","."))*(["متر","m"].includes(u)?1000:/^(سم|سنت|سان|cm)/.test(u)?10:1);if(v>0&&v<=50000)dims[key]=v;};
    const labels={width:"عرض|طول|width|length",depth:"عمق|depth",height:"ارتفاع|علو|height",thickness:"سماكه|سماكه|سمك|ثخانه|thickness"};
    if(/طول|length/.test(s)&&/عرض|width/.test(s)&&!/عمق|depth/.test(s)){labels.width="طول|length";labels.depth="عرض|width";}
    for(const [k,label] of Object.entries(labels)){const m=s.match(new RegExp("(?:"+label+")(?:ها|ه|و)?\\s*[:=]?\\s*"+number+"\\s*"+unit));if(m)read(k,m[1],m[2]);}
    const component=number+"\\s*"+unit,sep="\\s*(?:[×x*]|على|علي|في|ب)\\s*";
    const triple=s.match(new RegExp(component+sep+component+sep+component));
    if(triple){["width","depth","height"].forEach((k,i)=>read(k,triple[1+i*2],triple[2+i*2]||triple[6]));}
    else{const pair=s.match(new RegExp(component+sep+component));if(pair){read("width",pair[1],pair[2]||pair[4]);read("depth",pair[3],pair[4]||pair[2]);}}
    const map=[[ /متداخل|تعشيق|زيكون|zikon|nested/,"nested_tables"],[/تلفزيون|تي في|tv console/,"tv_console"],[/كومود|nightstand/,"nightstand"],[/ادراج|تسريحه|dresser/,"dresser"],[/ملابس|دولاب|wardrobe/,"wardrobe"],[/سرير|تخت|bed/,"bed"],[/كرسي|برجيه|برجي|بيرجي|برجر|armchair|berjer/,"armchair_frame"],[/كنب|sofa/,"sofa_frame"],[/طاوله (?:ال)?وسط|coffee table/,"coffee_table"],[/جانبي|side table/,"side_table"],[/كونسول|console/,"console"],[/خزانه|مكتبه|cabinet/,"cabinet"],[/طاوله|طاولات|table/,"table"]];
    const family=map.find(([r])=>r.test(s))?.[1]||null;
    const material=(s.match(/جوز امريكي|جوز|ترافنتين|ترافنت|بلوط|mdf/i)||[])[0]||null;
    const assembly=[[/مينيفكس|منيفكس|مينفكس|minifix/,"Minifix"],[/اوتاد|وتد|dowel/,"Dowel"],[/براغي|مسامير|screw/,"براغي"]].filter(([r])=>r.test(s)).map(([,v])=>v);
    const shape=(/بيضاوي|oval/.test(s)?"oval":/دائري|مدور|round table/.test(s)?"round":/مستطيل|rectang/.test(s)?"rectangular":null);
    const qty=s.match(/(\d+)\s*(?:طاولات|قطع|tables)/);
    return {dimensions_mm:dims,family,shape,material,assembly,notes:[...new Set(notes)],quantity:qty?Number(qty[1]):null};
  }
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const axes={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]};
  function svg(spec){
    const faces=[],mins=[Infinity,Infinity],maxs=[-Infinity,-Infinity];
    for(const p of spec.parts){
      const a=axes[p.plane],rings=[0,p.thickness].map(t=>p.outline.map(([u,v])=>{const world=[...p.origin];[u,v,t].forEach((n,i)=>world[a[i]]+=n);return world;}));
      const surfaces=[rings[0],rings[1],...rings[0].map((v,i)=>{const j=(i+1)%rings[0].length;return [v,rings[0][j],rings[1][j],rings[1][i]];})];
      for(const surface of surfaces){
        const pts=surface.map(([x,y,z])=>[(x+y)*.8660254,(x-y)*.5-z]);
        for(const pt of pts)for(let j=0;j<2;j++){mins[j]=Math.min(mins[j],pt[j]);maxs[j]=Math.max(maxs[j],pt[j]);}
        const depth=surface.reduce((n,[x,y,z])=>n+x-y+z,0)/surface.length;
        const top=surface.every(p=>p[2]===surface[0][2]),front=surface.every(p=>p[1]===surface[0][1]);
        const tint=p.finishColor,shade=top?1:(front?0.72:0.86);
        const color=/^#[0-9a-f]{6}$/i.test(tint||"")?"#"+[1,3,5].map(index=>
          Math.round(parseInt(tint.slice(index,index+2),16)*shade).toString(16).padStart(2,"0")).join(""):
          top?"#bf976d":front?"#8f6345":"#a77b54";
        faces.push({depth,text:'<polygon fill="'+color+'" points="'+pts.map(pt=>pt.map(n=>n.toFixed(2)).join(",")).join(" ")+'"/>'});
      }
    }
    const w=maxs[0]-mins[0],h=maxs[1]-mins[1],pad=Math.max(w,h,1)*.055;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[mins[0]-pad,mins[1]-pad,w+2*pad,h+2*pad].join(" ")+'"><title>'+esc(spec.name)+'</title>'+faces.sort((a,b)=>a.depth-b.depth).map(p=>p.text).join("")+'</svg>';
  }
  function validate(m){
    if(!m||!String(m.name||"").trim()||!Array.isArray(m.parts)||!m.parts.length||m.parts.length>256)throw Error("تحقق من اسم الموديل وعدد قطعه.");
    const ids=new Set();
    for(const p of m.parts){
      if(!p||!p.id||ids.has(p.id)||!axes[p.plane]||!Number.isFinite(p.thickness)||p.thickness<=0||!Array.isArray(p.origin)||p.origin.length!==3||!p.origin.every(Number.isFinite))throw Error("تحقق من أسماء القطع واتجاهاتها وسماكتها.");
      ids.add(p.id);if(!Array.isArray(p.outline)||p.outline.length<3||p.outline.length>512||p.outline.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)))throw Error("تحقق من نقاط حدود القطعة "+p.id);
      if(Object.keys(p).some(k=>["holes","bores","pockets","cutouts","rotation"].includes(k)))throw Error("تحتاج عمليات التفريز الخاصة إلى محرك ورشة يدعمها.");
      const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      const pts=p.outline,area=pts.reduce((n,pt,i)=>{const q=pts[(i+1)%pts.length];return n+pt[0]*q[1]-q[0]*pt[1];},0);
      if(Math.abs(area)<1e-8||new Set(pts.map(pt=>pt.join(","))).size!==pts.length)throw Error("محيط غير صالح في "+p.id);
      for(let i=0;i<pts.length;i++)for(let j=i+2;j<pts.length;j++){
        if(!i&&j===pts.length-1)continue;
        const a=pts[i],b=pts[(i+1)%pts.length],c=pts[j],d=pts[(j+1)%pts.length];
        if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.max(c[k],d[k])<Math.min(a[k],b[k])))continue;
        if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)throw Error("حواف متقاطعة في "+p.id);
      }
    }
    return m;
  }
  root.DesignerOfflineTools={brief,svg,esc,validate};
})(globalThis);
