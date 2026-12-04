"use strict";
(() => {
  const supports={board:"سطح خشبي",webbing:"أشرطة مطاطية (لاستيك)",sinuous:"نوابض متعرجة (زمبلاك)",pocket:"وحدة نوابض جيبية"};
  const foams={pu:"إسفنج بولي يوريثان PU",hr:"إسفنج عالي المرونة HR",visco:"إسفنج لزج مرن",latex:"لاتكس",batting:"لباد بوليستر"};
  const colors={pu:"#dfc372",hr:"#81ae9a",visco:"#a5afcd",latex:"#dfcfa4",batting:"#eadfcd"};
  const mechanisms={fixed:"ثابت",recliner:"آلية استرخاء",sleeper:"آلية سرير"};
  const fabrics={linen:"كتان",boucle:"بوكلية",velvet:"مخمل",leather:"جلد",upholstery:"قماش تنجيد"};
  const defaults=()=>({support:"board",supportRef:"",mechanism:"fixed",model:"",mountWidth:null,mountHeight:null,closed:null,travel:null,clearance:null,checked:false,layers:[],pillows:[],fabric:"linen",fabricColor:"#648a80",pillowColor:"#bf886e",frameCover:"wrapped"});
  const el=(tag,text="")=>Object.assign(document.createElement(tag),{textContent:text});
  function mount(onChange){
    let data=defaults();
    const host=el("details");host.className="studio-fold";host.id="sofaBuildUp";
    const title=el("summary","التعليق والحشوات والوسائد");host.append(title);
    const form=el("div"), layerList=el("div"), pillowList=el("div"), mechanismFields=el("div"), msg=el("p");
    msg.setAttribute("role","status");
    function button(label,fn){const b=el("button",label);b.type="button";b.className="secondary";b.style.minHeight="44px";b.onclick=fn;return b;}
    function select(values,selected,fn){
      const s=el("select");Object.entries(values).forEach(([key,v])=>s.add(new Option(v,key)));s.value=selected;
      s.onchange=()=>fn(s.value);return s;
    }
    function field(label,control,group){const parent=el("label",label);control.setAttribute("aria-label",label);parent.append(control);group.append(parent);return control;}
    function input(value,set,{min=0,max=10000,text=false}={}){
      const i=el("input");i.type=text?"text":"number";i.setAttribute("form","sofaProjectMeasurements");
      if(text)i.maxLength=120;else{i.step="any";i.min=min;i.max=max;}
      i.value=value??"";i.oninput=()=>set(text?i.value:(i.value!==""&&i.checkValidity()?i.valueAsNumber:null));return i;
    }
    function update(key,value){data[key]=value;onChange(key);}
    function render(){
      form.replaceChildren();form.className="pair";
      field("تعليق المقعد فوق الكاسة (القاعدة)",select(supports,data.support,v=>{update("support",v);render();}),form);
      if(data.support!=="board")field("مرجع خامة التعليق وطريقة التثبيت",input(data.supportRef,v=>update("supportRef",v),{text:true}),form);
      field("الميكانيزما",select(mechanisms,data.mechanism,v=>{data.checked=false;update("mechanism",v);render();}),form);
      field("قماش التنجيد",select(fabrics,data.fabric,v=>update("fabric",v)),form);
      field("مظهر الهيكل في التجميع",select({wrapped:"كسوة الهيكل والظهر",exposed:"هيكل ظاهر"},data.frameCover,v=>update("frameCover",v)),form);
      for(const [key,label] of [["fabricColor","لون قماش المقعد"],["pillowColor","لون الوسائد"]]){
        const color=el("input");color.type="color";color.value=data[key];color.oninput=()=>update(key,color.value);field(label,color,form);
      }
      mechanismFields.replaceChildren();mechanismFields.hidden=data.mechanism==="fixed";mechanismFields.className="pair";
      if(!mechanismFields.hidden){
        for(const [key,label] of [["model","الشركة ورمز الآلية"],["mountWidth","عرض الآلية مغلقة (مم)"],["mountHeight","ارتفاع الآلية مغلقة (مم)"],["closed","عمق الآلية مغلقة (مم)"],["travel","مشوار الفتح (مم)"],["clearance","الخلوص المتاح للفتح (مم)"]])
          field(label,input(data[key],v=>{data.checked=false;check.checked=false;update(key,v);},{text:key==="model"}),mechanismFields);
        const check=el("input");check.type="checkbox";check.checked=data.checked;
        check.onchange=()=>update("checked",check.checked);field("طابقت المقاسات والحركة مع مخطط المورّد",check,mechanismFields);
      }
      layerList.replaceChildren();
      for(const [i,layer] of data.layers.entries()){
        const row=el("fieldset"), fields=el("div"),actions=el("div");row.append(el("legend","طبقة "+(i+1)+" من الأسفل"));fields.className="pair";actions.className="buttons";
        const change=(key,v)=>{layer[key]=v;onChange("layers");};
        field("نوع الحشوة",select(foams,layer.type,v=>change("type",v)),fields);
        field("سماكة الطبقة (مم)",input(layer.thickness,v=>change("thickness",v),{min:.1,max:2000}),fields);
        field("الكثافة من بطاقة الخامة (كغ/م³، اختياري)",input(layer.density,v=>change("density",v),{min:.1,max:2000}),fields);
        const move=(delta)=>{[data.layers[i],data.layers[i+delta]]=[data.layers[i+delta],layer];render();onChange("layers");
          layerList.children[i+delta]?.querySelector("select")?.focus({preventScroll:true});};
        const up=button("نقل للأعلى",()=>move(1)),down=button("نقل للأسفل",()=>move(-1));
        up.disabled=i===data.layers.length-1;down.disabled=i===0;
        actions.append(up,down,button("حذف الطبقة",()=>{data.layers.splice(i,1);render();onChange("layers");}));
        row.append(fields,actions);layerList.append(row);
      }
      pillowList.replaceChildren();
      for(const [i,p] of data.pillows.entries()){
        const row=el("fieldset"),fields=el("div");fields.className="pair";row.append(el("legend","وسادة "+(i+1)));
        const change=(key,v)=>{p[key]=v;onChange("pillows");};
        field("الوظيفة",select({back:"وسادة ظهر",throw:"وسادة زينة"},p.kind,v=>change("kind",v)),fields);
        for(const [key,label,max] of [["width","عرض الوسادة (مم)",5000],["height","ارتفاع الوسادة (مم)",5000],["thickness","سماكة الوسادة (مم)",1000],
          ["position","موضع المركز من اليسار (%)",100],["depth","موضع المركز من الأمام (%)",100]])
          field(label,input(p[key],v=>change(key,v),{min:["position","depth"].includes(key)?0:.1,max}),fields);
        row.append(fields,button("حذف الوسادة",()=>{data.pillows.splice(i,1);render();onChange("pillows");}));pillowList.append(row);
      }
    }
    host.append(form,mechanismFields,el("p","يُختار تعليق واحد للمقعد. خذ الشدّ والتباعد ونقاط التثبيت من بطاقة المنتج."),
      el("h4","طبقات وسادة الجلوس"),layerList,button("إضافة طبقة",()=>{
        if(data.layers.length>=12)return;data.layers.push({type:"pu",thickness:null,density:null});render();onChange("layers");}),
      el("h4","وسائد الظهر والزينة"),pillowList,button("إضافة وسادة",()=>{
        if(data.pillows.length>=16)return;data.pillows.push({kind:"back",width:null,height:null,thickness:null,position:50,depth:80});render();onChange("pillows");}),
      button("رتّب الوسائد",()=>{
        const p=window.MarkSofaProject?.drawingParameters(),w=p?.width,entered=Number(document.getElementById("sofa-shop-clearWidth")?.value);
        if(!(w>0)||!data.pillows.length||data.pillows.some(item=>!(item.width>0))){msg.textContent="أدخل عرض الهيكل وعرض كل وسادة أولًا.";return;}
        const available=!p.sofaCurve&&entered>0&&entered<=w?entered:w-2*p.thickness;
        const gap=(available-data.pillows.reduce((sum,item)=>sum+item.width,0))/(data.pillows.length+1);
        if(gap<0){msg.textContent="يتجاوز مجموع عروض الوسائد المساحة المتاحة.";return;}
        let x=(w-available)/2+gap;for(const item of data.pillows){item.position=(x+item.width/2)*100/w;x+=item.width+gap;}
        msg.textContent="وُزّعت الوسائد بفراغ متساوٍ قدره "+Number(gap.toFixed(1))+" مم على العرض.";render();onChange("pillows");
      }),msg);
    render();
    return {host,snapshot:()=>structuredClone(data),restore(value){data={...defaults(),...structuredClone(value||{})};msg.textContent="";render();}};
  }
  function verify(v){
    if(v===undefined)return;
    const number=(x,min,max)=>x===null||Number.isFinite(x)&&x>=min&&x<=max;
    const str=x=>typeof x==="string"&&x.length<=120;
    if(!v||!Object.hasOwn(supports,v.support)||!Object.hasOwn(mechanisms,v.mechanism)||!str(v.supportRef)||!str(v.model)||
      (v.frameCover!==undefined&&!["wrapped","exposed"].includes(v.frameCover))||(v.fabric!==undefined&&!Object.hasOwn(fabrics,v.fabric))||["fabricColor","pillowColor"].some(k=>v[k]!==undefined&&!/^#[a-f\d]{6}$/i.test(v[k]))||
      typeof v.checked!=="boolean"||!["closed","mountWidth","mountHeight","travel","clearance"].every(k=>number(v[k],0,10000))||
      !Array.isArray(v.layers)||v.layers.length>12||v.layers.some(l=>!l||!Object.hasOwn(foams,l.type)||!number(l.thickness,.1,2000)||!number(l.density,.1,2000))||
      !Array.isArray(v.pillows)||v.pillows.length>16||v.pillows.some(p=>!p||!["back","throw"].includes(p.kind)||!number(p.width,.1,5000)||!number(p.height,.1,5000)||
        !number(p.thickness,.1,1000)||!number(p.position,0,100)||!number(p.depth,0,100)))throw Error("بيانات التعليق أو الحشوات في الملف غير صالحة.");
  }
  function ready(v,target,p){
    if(v.layers.length&&(v.layers.some(l=>!l.thickness)||Math.abs(v.layers.reduce((s,l)=>s+l.thickness,0)-target)>.01))
      throw Error("يجب أن يساوي مجموع سماكات الطبقات سماكة الحشوة المطلوبة، بما فيها تعديل الإسفنج.");
    if(v.support!=="board"&&!v.supportRef.trim())throw Error("أدخل مرجع التعليق المستخدم قبل تجهيز بطاقة الورشة.");
    if(v.mechanism!=="fixed"&&(!v.model.trim()||!v.closed||!v.mountWidth||!v.mountHeight||v.closed>p.depth||
      v.mountWidth>p.width||v.mountHeight>p.height||!v.travel||v.clearance<v.travel||!v.checked))
      throw Error("راجع رمز الآلية ومقاسها المغلق ومشوارها والخلوص المتاح مع مخطط المورّد.");
    if(v.pillows.some(p=>![p.width,p.height,p.thickness].every(x=>x>0)||p.position===null||p.depth===null))
      throw Error("أكمل مقاسات وسائد الظهر والزينة ومواضعها.");
  }
  function bill(v,quantity){
    const lines=["تعليق المقعد: "+supports[v.support]+(v.supportRef?" • "+v.supportRef:""),"الميكانيزما: "+mechanisms[v.mechanism],
      "قماش المقعد: "+fabrics[v.fabric]+" "+v.fabricColor+" • لون الوسائد "+v.pillowColor];
    if(v.mechanism!=="fixed")lines.push([v.model,"العرض × العمق × الارتفاع مغلقة "+[v.mountWidth,v.closed,v.mountHeight].join(" × "),"مشوار الفتح "+v.travel,"الخلوص "+v.clearance].join(" • ")+" مم");
    v.layers.forEach((l,i)=>lines.push("طبقة "+(i+1)+" من الأسفل | "+foams[l.type]+" | "+l.thickness+" مم | العدد "+quantity+
      (l.density?" | "+l.density+" كغ/م³":" | الكثافة غير مدخلة")));
    v.pillows.forEach((p,i)=>lines.push((p.kind==="back"?"وسادة ظهر ":"وسادة زينة ")+(i+1)+" | "+[p.width,p.height,p.thickness].join(" × ")+" مم | مركز "+Math.round(p.position)+"% عرض، "+Math.round(p.depth)+"% عمق"));
    return lines;
  }
  function drawSupport(decks,mode){
    return decks.flatMap(deck=>{
      const points=deck.outline,arc=/^Arc-/.test(deck.id),n=points.length/2-1;
      function point(u,v){
        if(!arc)return [points[0][0]+(points[1][0]-points[0][0])*u,points[0][1]+(points[2][1]-points[0][1])*v];
        const a=Math.min(n-1,Math.floor(u*n)),f=u*n-a;
        return [0,1].map(axis=>{
          const line=j=>points[points.length-1-j][axis]*(1-v)+points[j][axis]*v;
          return line(a)*(1-f)+line(a+1)*f;
        });
      }
      const parts=[],add=(name,outline,color,h=3)=>parts.push({id:deck.id+"-"+name,plane:"xy",origin:[...deck.origin.slice(0,2),deck.origin[2]+deck.thickness],outline,thickness:h,finishColor:color});
      if(mode==="pocket"){
        for(const u of [.22,.5,.78])for(const v of [.3,.7])
          add("pocket-"+u+"-"+v,Array.from({length:16},(_,i)=>point(u+.07*Math.cos(i*Math.PI/8),v+.11*Math.sin(i*Math.PI/8))),"#aba79c",14);
      }else{
        for(const u of [.22,.5,.78]){
          const line=Array.from({length:11},(_,i)=>[u+(mode==="sinuous"?((i%2)*2-1)*.045:0),.06+.088*i]);
          const edge=mode==="sinuous"?.004:.027;
          add("long-"+u,[...line.map(([x,y])=>point(x-edge,y)),...line.reverse().map(([x,y])=>point(x+edge,y))],mode==="sinuous"?"#858b91":"#ae7854");
        }
        if(mode==="webbing")for(const v of [.3,.7]){
          const u=Array.from({length:11},(_,i)=>.04+i*.092);
          add("cross-"+v,[...u.map(x=>point(x,v-.035)),...u.reverse().map(x=>point(x,v+.035))],"#bd936b");
        }
      }
      return parts;
    });
  }
  function drawPillows(v,p,foam){
    const z=foam.length?Math.max(...foam.map(piece=>piece.origin[2]+piece.thickness)):p.height*.43;
    return v.pillows.flatMap((item,i)=>{
      if(![item.width,item.height,item.thickness].every(x=>x>0)||item.position===null||item.depth===null)return [];
      return [{id:"Pillow-"+i,plane:"xz",origin:[item.position*p.width/100-item.width/2,item.depth*p.depth/100-item.thickness/2,z],
        outline:outline(item.width,item.height,"rounded_rectangle"),thickness:item.thickness,finishColor:item.kind==="throw"?"#bf886e":"#78988b"}];
    });
  }
  window.MarkSofaLayers={mount,verify,ready,bill,colors,drawSupport,drawPillows};
})();
