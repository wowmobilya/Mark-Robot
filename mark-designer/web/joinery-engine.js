/* Joinery planner for flat boards. Specification: docs/designer/joinery-contract.md.
   Pure and deterministic. It reads spec.parts and never changes them. */
(function(root) {
  "use strict";
  const TOUCH=.05;                       // largest gap or lap still read as contact, mm
  // World axis carried by local u, v, w. Every frame is an axis permutation.
  const AXES={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]};
  const HAFELE="https://files.hafele.co.uk/catalogfiles/www/";
  // Figures recorded in technical-hardware.json (the test compares them).
  // Turkish set samet-18-euro in turkish-boards.json: every bore figure is published by Samet for 18 mm.
  const SAMET="https://www.samet.com.tr/uploads/katalog/files/1599208994418c.pdf";
  const CAM={sku:"1080019",label:"Samet Samfix cam 15 x 13, 18 mm board",source:SAMET,diameter:15,depth:13.5,axis:9,minBoard:18};
  const BOLT={sku:"10800231",label:"Samet Samfix Euro bolt 6.3 x 34",source:SAMET,setback:34,passage:8,pilot:5,pilotDepth:12};
  // Set samet-18-m6-zamak: the same cam, a bolt with an M6 thread and a zamak insert in the face board.
  const BOLT_M6={sku:"10800211",label:"Samet Samfix M6 bolt, 34 mm",source:SAMET,setback:34,passage:8};
  const INSERT={sku:"108401",label:"Samet zamak threaded insert M6, 8 x 13",source:SAMET,diameter:8,depth:13};
  const SCREW={sku:"015.31.880",label:"Häfele Hospa countersunk screw 4 x 40",source:HAFELE+"14CFC389.pdf",length:40,head:8,clearance:4,pilot:3,minBoard:15};
  // Dowels have no catalogue record in this project, and say so.
  const GENERIC="generic wooden dowel; no supplier record in technical-hardware.json";
  const DOWEL={sku:"dowel-8x30",label:"Wooden dowel 8 x 30",source:GENERIC,diameter:8,length:30};
  const MITER_DOWELS=[30,20].map(length=>({sku:"dowel-6x"+length,label:"Wooden dowel 6 x "+length,source:GENERIC,diameter:6,length}));
  // Engine rules, not catalogue figures.
  const RULE={
    edgeMargin:6,                        // floor under the 1.5 x diameter rule
    dowelEdge:9,                         // Ø8 dowel axis: the centre line of an 18 mm board
    spacing:300,                         // default largest pitch along a joint
    endInset:50,                         // preferred distance of the first fitting
    skin:4,                              // wall between an edge bore and a broad face
    floor:3,                             // material left under a blind face bore
    gap:2,                               // material between two separate bores
    dowelRoom:1,                         // total extra depth for glue
    minDowel:8,                          // least dowel depth in the face board
    insertCover:4,                       // wood left behind an insert: workshop-skills.json, top-stays-closed
    minGrip:20,                          // least screw length in the edge board
    minAngle:80                          // sharper board ends are not bored
  };
  const TEXT={
    MOVING_PART:["قطعة متحركة لا تُثبَّت بالهيكل. تحتاج مفصلات أو سكة.","Moving part: not fixed to the carcass. It needs hinges or runners."],
    SYSTEM_UNSPECIFIED:["لم تُحدَّد طريقة الربط.","No joinery system has been chosen."],
    BENT_PART:["قطعة مثنية. لا تُحسب ثقوبها هنا.","Bent part: its bores are not planned here."],
    ACUTE_CORNER:["طرف مائل أو زاوية حادة قد تنكسر. لم يوضع فيه ثقب.","Raked end or sharp corner that could break; it is not bored."],
    PARTIAL_CONTACT:["حافة اللوح لا ترتكز بكامل سماكتها.","The board edge is not supported over its full thickness."],
    CONTACT_TOO_SHORT:["خط التلامس قصير على هذه الوصلة.","The contact is too short for this fitting."],
    CAM_BOARD_TOO_THIN:["كامة المينيفكس تحتاج لوحاً بسماكة 18 مم على الأقل.","The minifix cam needs a board of at least 18 mm."],
    EDGE_BOARD_TOO_THIN:["حافة اللوح رقيقة على هذا الثقب.","The board edge is too thin for this bore."],
    FACE_BOARD_TOO_THIN:["اللوح المقابل رقيق والثقب قد ينفذ منه.","The face board is too thin; the bore would break through."],
    SCREW_TOO_SHORT:["برغي 40 مم لا يدخل مسافة كافية بعد هذه السماكة.","A 40 mm screw does not grip far enough past this board."],
    EDGE_DISTANCE:["الثقب قريب جداً من حافة اللوح.","The bore would be too close to a board edge."],
    BORE_COLLISION:["لا يوجد موضع خالٍ من ثقوب أخرى.","No position is clear of other bores."],
    CAM_COVERED:["قطعة أخرى تغطي مكان الكامة.","Another part covers the cam position."],
    SCREW_ACCESS_BLOCKED:["قطعة مثبتة من الجهة الأخرى تمنع إدخال البرغي.","A part fixed on the other side blocks the screw."],
    NOT_L_CORNER:["ليست زاوية صندوق خارجية، فلا تُقص بزاوية 45.","Not an outer box corner, so it cannot be mitred."],
    MITER_NOT_RECTANGULAR:["قص 45 هنا للألواح المستطيلة فقط.","Mitres are planned for rectangular boards only."],
    MITER_THICKNESS_MISMATCH:["سماكة اللوحين مختلفة، فلا يلتقيان بزاوية 45.","The boards differ in thickness and cannot meet at 45 degrees."],
    MITER_LENGTH_MISMATCH:["طول الحافتين مختلف عند الزاوية.","The two mitred edges differ in length."],
    MITER_FACE_CONFLICT:["الحافة أو الوجه الخارجي مستخدم في زاوية أخرى.","The edge or outer face is already committed to another corner."],
    NO_CONTACT:["القطعة لا تلامس أي قطعة أخرى بسطح مستوٍ.","The part has no flat contact with any other part."],
    FACE_TO_FACE:["تلامس وجه لوجه. لا توضع له وصلات هنا.","Face-to-face contact; no fittings are planned for it."],
    EDGE_TO_EDGE:["تلامس حافة بحافة. لا توضع له وصلات هنا.","Edge-to-edge contact; no fittings are planned for it."],
    UNJOINED_PART:["لم تُحسب أي وصلة صالحة لهذه القطعة.","No valid joint was found for this part."],
    SINGLE_FITTING:["وصلة واحدة فقط، وقد تدور القطعة حولها.","Only one fitting fits, so the part could rotate on it."],
    FITTINGS_REDUCED:["حُذفت مواضع لا تتسع لها القطعة.","Some positions were dropped because they do not fit."],
    DOWEL_OMITTED:["حُذف وتد التوجيه لأنه قريب من الحافة أو من ثقب آخر.","Locating dowel left out: too close to an edge or another bore."],
    SCREW_COVERED:["قطعة أخرى ستغطي رأس البرغي، فثبّته قبلها.","Another part will cover the screw head; drive it first."],
    SCREW_HEAD_VISIBLE:["رأس البرغي سيظهر على واجهة الدرج.","The screw head will show on the drawer front."],
    MITER_GLUE_ONLY:["الوتد لا يتسع داخل هذه السماكة. الزاوية بالغراء فقط.","No dowel stays inside this thickness; the mitre is glue only."],
    TEST_PIECE_FIRST:["الكتالوج لا يذكر سماحات الثقب. جرّب الطقم على قطعة أولاً.","The catalogue gives no bore tolerances. Drill a test piece first."],
    HARDWARE_NOT_RELEASED:["سجل الإكسسوار غير معتمد للحفر بعد. راجعه قبل التشغيل.","The hardware record is not released for drilling; check it before machining."],
    INVALID_PART:["بيانات القطعة غير صالحة، فلم تُحسب.","The part geometry is invalid and was left out."],
    INSERT_FLANGE:["للبوس M6 شفة لا يذكر الكتالوج مقاسها. جرّبه على قطعة تالفة حتى يستوي مع الوجه ويلتصق اللوحان.","The M6 insert has a flange whose size the catalogue does not give. Try one on scrap until it sits flush and the boards close."],
    UNKNOWN_SYSTEM:["طريقة ربط غير معروفة.","Unknown joinery system."]
  };
  const DENSITIES=[
    [/plywood|ply\b|kontra?plak|contreplaqu|фанер|كونترا|أبلكاش|ابلكاش/i,"plywood",680],
    [/mdf|мдф/i,"MDF",750],
    [/chipboard|particle|sunta|yonga|suntalam|дсп|شيبورد|سونتا/i,"particleboard",650],
    [/walnut|ceviz|noyer|орех|جوز/i,"walnut",640],
    [/beech|kay[ıi]n|hêtre|бук|زان/i,"beech",720],
    [/\boak\b|me[şs]e|chêne|дуб|بلوط|سنديان/i,"oak",710],
    [/pine|çam|\bpin\b|сосн|صنوبر/i,"pine",510]
  ];
  const clean=n=>{const r=Math.round(n*1e6)/1e6;return r===0?0:r;};
  const sub=(a,b)=>a.map((n,i)=>n-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
  const positive=n=>Number.isFinite(n)&&n>0;

  function signedArea(p){
    return p.reduce((sum,[x,y],i)=>{const q=p[(i+1)%p.length];return sum+x*q[1]-q[0]*y;},0)/2;
  }
  // Shortest distance between two segments, in 2D or 3D.
  function segmentDistance(p,q,r,s){
    const a=sub(q,p),b=sub(s,r),c=sub(p,r),aa=dot(a,a),bb=dot(b,b),ab=dot(a,b),ac=dot(a,c),bc=dot(b,c);
    const unit=n=>Math.max(0,Math.min(1,n)),den=aa*bb-ab*ab;
    let x=den>1e-9*aa*bb?unit((ab*bc-ac*bb)/den):0;
    const y=bb?unit((ab*x+bc)/bb):0;
    x=aa?unit((ab*y-ac)/aa):0;
    return Math.hypot(...c.map((n,i)=>n+a[i]*x-b[i]*y));
  }
  const pointDistance=(p,a,b)=>segmentDistance(p,p,a,b);
  const edgesOf=p=>p.map((pt,i)=>[pt,p[(i+1)%p.length]]);
  // Intervals of the polygon along axis `along` on the line axis `across` = value.
  function cut(poly,along,value){
    const across=1-along,hits=[];
    for(const [a,b] of edgesOf(poly)){
      if((a[across]>value)===(b[across]>value))continue;
      hits.push(a[along]+(value-a[across])*(b[along]-a[along])/(b[across]-a[across]));
    }
    hits.sort((a,b)=>a-b);
    const out=[];
    for(let i=0;i+1<hits.length;i+=2)out.push([hits[i],hits[i+1]]);
    return out;
  }
  function overlap(a,b){
    const out=[];
    for(const [p,q] of a)for(const [r,s] of b)if(Math.min(q,s)>Math.max(p,r))out.push([Math.max(p,r),Math.min(q,s)]);
    return out;
  }
  const total=list=>list.reduce((n,[a,b])=>n+b-a,0);
  function inside([x,y],poly){return cut(poly,0,y).some(([a,b])=>x>a&&x<b);}
  function overlapArea(p,q){
    const levels=[...p,...q].map(pt=>pt[1]);
    for(const [a,b] of edgesOf(p))for(const [c,d] of edgesOf(q)){
      const r=sub(b,a),s=sub(d,c),den=r[0]*s[1]-r[1]*s[0];
      if(Math.abs(den)<1e-12)continue;
      const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den;
      if(t>0&&t<1)levels.push(a[1]+t*r[1]);
    }
    levels.sort((a,b)=>a-b);
    let area=0;
    for(let i=1;i<levels.length;i++){
      const height=levels[i]-levels[i-1],mid=(levels[i]+levels[i-1])/2;
      if(height>1e-9)area+=height*total(overlap(cut(p,0,mid),cut(q,0,mid)));
    }
    return area;
  }
  // Counter-clockwise, without repeated or collinear vertices.
  function tidy(outline){
    let p=outline.map(([u,v])=>[u,v]);
    if(signedArea(p)<0)p.reverse();
    for(let changed=true;changed&&p.length>3;){
      changed=false;
      for(let i=0;i<p.length;i++){
        const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length];
        if(Math.hypot(...sub(b,a))<1e-4||pointDistance(b,a,c)<1e-6){p.splice(i,1);changed=true;break;}
      }
    }
    return p;
  }
  function crossesItself(p){
    const e=edgesOf(p),n=e.length;
    for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue;
      if(segmentDistance(...e[i],...e[j])<1e-6)return true;
    }
    return false;
  }
  function read(part,index){
    const o=part?.outline;
    if(!part||!Object.hasOwn(AXES,part.plane)||!positive(part.thickness)||!Array.isArray(part.origin)||part.origin.length!==3||
       !part.origin.every(Number.isFinite)||!Array.isArray(o)||o.length<3||
       !o.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(Number.isFinite)))return null;
    const poly=tidy(o),area=signedArea(poly);
    if(!(area>1e-6)||crossesItself(poly))return null;
    const axes=AXES[part.plane],id=String(part.id),lo=[],hi=[];
    for(const i of [0,1]){lo[i]=Math.min(...poly.map(p=>p[i]));hi[i]=Math.max(...poly.map(p=>p[i]));}
    lo[2]=0;hi[2]=part.thickness;
    const box=[];axes.forEach((axis,i)=>{box[axis]=[part.origin[axis]+lo[i],part.origin[axis]+hi[i]];});
    // Front-support or Front-leg belong to a frame; only numbered fronts are drawers.
    const drawer=/^(?:front|drawer(?:-.+)?)-(\d+)$/i.exec(id);
    const moving=/^door\b/i.test(id)?"door:"+id:drawer?"drawer:"+drawer[1]:null;
    const edges=edgesOf(poly).map(([a,b],i)=>{
      const d=sub(b,a),length=Math.hypot(...d),normal=[d[1]/length,-d[0]/length];
      const angle=k=>{ // interior angle at vertex k
        const p=poly[(k+poly.length-1)%poly.length],q=poly[k%poly.length],r=poly[(k+1)%poly.length];
        const x=sub(r,q),y=sub(p,q);
        const turn=Math.atan2(x[0]*y[1]-x[1]*y[0],dot(x,y))*180/Math.PI;
        return turn<0?turn+360:turn;
      };
      const across=Math.abs(d[0])<1e-4?0:Math.abs(d[1])<1e-4?1:-1;
      return {a,b,length,normal,across,sharp:Math.min(angle(i),angle(i+1))};
    });
    return {index,id,plane:part.plane,origin:part.origin,t:part.thickness,poly,area,axes,box,moving,edges,bend:!!part.bend,
      material:part.material,rectangular:poly.length===4&&edges.every(e=>e.across>=0),lo,hi,bores:[],covers:{top:[],bottom:[]}};
  }
  const world=(p,axis,local)=>p.origin[axis]+local;
  function planEdge(e,edge,f){ // edge of e lying on a broad face of f
    if(edge.across<0||e.axes[edge.across]!==f.axes[2])return null;
    const k=edge.across,along=1-k,outward=Math.sign(edge.normal[k]);
    const position=world(e,f.axes[2],edge.a[k]),face=outward<0?"top":"bottom";
    if(Math.abs(position-world(f,f.axes[2],face==="top"?f.t:0))>TOUCH)return null;
    const worldAlong=e.axes[along],fAlong=f.axes.indexOf(worldAlong),fAcross=1-fAlong;
    const shift=e.origin[worldAlong]-f.origin[worldAlong];           // e along + shift = f along
    const base=e.origin[e.axes[2]]-f.origin[e.axes[2]];              // e w + base = f across
    const range=[Math.min(edge.a[along],edge.b[along]),Math.max(edge.a[along],edge.b[along])];
    const lines=[base+TOUCH,base+e.t-TOUCH];
    for(const pt of f.poly)if(pt[fAcross]>lines[0]&&pt[fAcross]<lines[1])lines.push(pt[fAcross]-1e-6,pt[fAcross]+1e-6);
    const mine=[[range[0]+shift,range[1]+shift]];
    let runs=mine,touching=0;
    for(const line of lines){
      const hit=overlap(mine,cut(f.poly,fAlong,line));
      touching=Math.max(touching,total(hit));runs=overlap(runs,hit);
    }
    if(touching<=TOUCH)return null;
    runs=runs.map(([a,b])=>[a-shift,b-shift]).filter(([a,b])=>b-a>TOUCH);
    const strip=[[range[0]+shift,base],[range[1]+shift,base],[range[1]+shift,base+e.t],[range[0]+shift,base+e.t]];
    f.covers[face].push({part:e,poly:fAlong===0?strip:strip.map(([a,b])=>[b,a])});
    return {e,edge,f,face,k,along,outward,fAlong,fAcross,shift,base,range,runs,length:total(runs)||touching};
  }
  function facesTouch(a,b){
    if(a.plane!==b.plane)return false;
    const axis=a.axes[2],i=a.axes[0],j=a.axes[1],pa=world(a,axis,0),pb=world(b,axis,0);
    const face=Math.abs(pa+a.t-pb)<=TOUCH?"top":Math.abs(pb+b.t-pa)<=TOUCH?"bottom":null;
    if(!face)return false;
    const move=(p,from,to)=>p.poly.map(([u,v])=>[u+from.origin[i]-to.origin[i],v+from.origin[j]-to.origin[j]]);
    if(overlapArea(a.poly,move(b,b,a))<=1)return false;
    a.covers[face].push({part:b,poly:move(b,b,a)});
    b.covers[face==="top"?"bottom":"top"].push({part:a,poly:move(a,a,b)});
    return true;
  }
  function edgesTouch(a,b){
    const solid=(p,edge)=>{
      const point=[0,0,0],s=[0,0,0],n=[0,0,0],w=[0,0,0];
      p.axes.forEach((axis,i)=>{
        point[axis]=p.origin[axis]+(i<2?edge.a[i]:0);
        if(i<2){s[axis]=(edge.b[i]-edge.a[i])/edge.length;n[axis]=edge.normal[i];}else w[axis]=1;
      });
      return {point,s,n,w};
    };
    for(const x of a.edges)for(const y of b.edges){
      const p=solid(a,x),q=solid(b,y),between=sub(q.point,p.point);
      if(dot(p.n,q.n)>-.999999||Math.abs(dot(between,p.n))>TOUCH)continue;
      if(Math.abs(Math.abs(dot(p.s,q.s))-.5)<.499)continue; // rectangles must share their axes
      const shared=[[p.s,x.length],[p.w,a.t]].every(([axis,size])=>{
        const start=dot(between,axis),ends=[start,start+dot(q.s,axis)*y.length,start+dot(q.w,axis)*b.t,start+dot(q.s,axis)*y.length+dot(q.w,axis)*b.t];
        return Math.min(size,Math.max(...ends))-Math.max(0,Math.min(...ends))>TOUCH;
      });
      if(shared)return true;
    }
    return false;
  }
  function weigh(spec,parts,board){
    const pick=name=>DENSITIES.find(([pattern])=>pattern.test(String(name||"")));
    const given=positive(board?.density_kg_m3)?board.density_kg_m3:null,main=pick(spec.material);
    const density=given??main?.[2]??750;
    const source=given?"options.board.density_kg_m3":main?"default assumption for "+main[1]+"; not a supplier figure":
      "default assumption: material not recognised, MDF used; not a supplier figure";
    const rows=parts.map(p=>{
      const own=p.material&&p.material!==spec.material?pick(p.material):null;
      const volume=p.area*p.t/1e9,used=own?own[2]:density;
      return {part:p.id,area_m2:clean(p.area/1e6),volume_m3:Math.round(volume*1e9)/1e9,kg:clean(volume*used),
        ...(own?{density_kg_m3:used,density_source:"default assumption for "+own[1]+"; not a supplier figure"}:{})};
    });
    return {total_kg:clean(rows.reduce((n,r)=>n+r.kg,0)),density_kg_m3:density,density_source:source,parts:rows};
  }

  function plan(spec,options={}){
    spec=spec||{};options=options||{};
    let system=options.system??spec.parameters?.joint??"unspecified";
    const warnings=[],joints=[],bores=[],miters=[],used=new Map();
    const warn=(code,where={},extra="")=>{
      const [ar,en]=TEXT[code];
      warnings.push({code,...where,text_ar:ar+(extra?" ("+extra+")":""),text_en:en+(extra?" ("+extra+")":"")});
    };
    if(!["minifix","insert_m6","screws","dowels","miter45","unspecified"].includes(system)){warn("UNKNOWN_SYSTEM",{},String(system));system="unspecified";}
    const spacing=positive(options.screwSpacingMax)?options.screwSpacingMax:RULE.spacing;
    const edgeMargin=Number.isFinite(options.edgeMargin)&&options.edgeMargin>=0?options.edgeMargin:RULE.edgeMargin;
    const margin=diameter=>Math.max(edgeMargin,diameter===DOWEL.diameter?RULE.dowelEdge:1.5*diameter);
    const parts=[];
    (Array.isArray(spec.parts)?spec.parts:[]).forEach((raw,i)=>{
      const part=read(raw,i);
      if(part)parts.push(part);else warn("INVALID_PART",{part:String(raw?.id??i)});
    });
    const count=(item,n=1)=>{const row=used.get(item.sku)||{sku:item.sku,label:item.label,quantity:0,source:item.source};row.quantity+=n;used.set(item.sku,row);};

    // ---- contacts
    const near=(a,b)=>a.box.every(([lo,hi],i)=>lo<=b.box[i][1]+TOUCH&&b.box[i][0]<=hi+TOUCH);
    const contacts=[],touched=new Set(),group=parts.map((_,i)=>i),find=i=>group[i]===i?i:(group[i]=find(group[i]));
    const slot=new Map(parts.map((p,i)=>[p,i]));
    const flat=[];
    for(const e of parts)for(const edge of e.edges)for(const f of parts){
      if(e===f||!near(e,f))continue;
      const contact=planEdge(e,edge,f);
      if(contact)contacts.push(contact);
    }
    const paired=new Set(contacts.flatMap(c=>[c.e.index+":"+c.f.index,c.f.index+":"+c.e.index]));
    for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
      const a=parts[i],b=parts[j];
      if(!near(a,b))continue;
      if(facesTouch(a,b))flat.push(["FACE_TO_FACE",a,b]);
      else if(!paired.has(a.index+":"+b.index)&&edgesTouch(a,b))flat.push(["EDGE_TO_EDGE",a,b]);
    }
    for(const c of contacts){
      touched.add(c.e);touched.add(c.f);
      if(c.e.moving===c.f.moving)group[find(slot.get(c.e))]=find(slot.get(c.f));
    }
    for(const [code,a,b] of flat){touched.add(a);touched.add(b);warn(code,{part:a.id},a.id+" / "+b.id);}
    for(const p of parts)if(!touched.has(p))warn("NO_CONTACT",{part:p.id});
    const centre=new Map();
    for(const p of parts){
      const key=find(slot.get(p)),box=centre.get(key)||[0,1,2].map(()=>[Infinity,-Infinity]);
      p.box.forEach(([lo,hi],i)=>{box[i]=[Math.min(box[i][0],lo),Math.max(box[i][1],hi)];});centre.set(key,box);
    }

    // ---- bore checks. A candidate is {p, face, at:[u,v,w], axis, d, depth, ...}
    const end=b=>b.at.map((n,i)=>n+b.axis[i]*b.depth);
    function collides(b,mates){
      return b.p.bores.some(o=>!mates.includes(o)&&segmentDistance(b.at,end(b),o.at,end(o))<(b.d+o.d)/2+RULE.gap);
    }
    function reject(b){
      const need=margin(b.d)-1e-6,uv=b.at.slice(0,2),tip=end(b).slice(0,2);
      if(b.face==="edge"){
        if(Math.min(b.at[2],b.p.t-b.at[2])-b.d/2<RULE.skin-1e-6)return "EDGE_BOARD_TOO_THIN";
        for(const edge of b.p.edges){
          if(pointDistance(uv,edge.a,edge.b)<1e-5)continue; // the edge it enters by
          if(segmentDistance(uv,tip,edge.a,edge.b)<need)return "EDGE_DISTANCE";
        }
      }else{
        if(!b.through&&b.p.t-b.depth<RULE.floor-1e-6)return "FACE_BOARD_TOO_THIN";
        if(!inside(uv,b.p.poly)||b.p.edges.some(edge=>pointDistance(uv,edge.a,edge.b)<need))return "EDGE_DISTANCE";
      }
      return null;
    }
    const covering=(p,face,uv,radius)=>p.covers[face].filter(c=>!c.part.moving&&
      (inside(uv,c.poly)||edgesOf(c.poly).some(([a,b])=>pointDistance(uv,a,b)<radius))).map(c=>c.part);

    // ---- bores of one fitting at distance s along the edge board
    const uv=(axis,a,b)=>axis===0?[a,b]:[b,a];
    function edgeBore(c,s,w,d,depth,role,item){
      const at=uv(c.k,c.edge.a[c.k],s),axis=uv(c.k,-c.outward,0);
      return {p:c.e,face:"edge",at:[...at,w],axis:[...axis,0],d,depth,through:false,role,item};
    }
    function faceBore(c,s,w,d,depth,role,item,through=false){
      const at=uv(c.fAcross,c.base+w,s+c.shift),face=through?(c.face==="top"?"bottom":"top"):c.face;
      return {p:c.f,face,at:[...at,face==="top"?c.f.t:0],axis:[0,0,face==="top"?-1:1],d,depth,through,role,item};
    }
    const dowelDepth=c=>Math.min(DOWEL.length/2,c.f.t-RULE.floor);
    function dowel(c,s,w){
      const depth=dowelDepth(c);
      return [faceBore(c,s,w,DOWEL.diameter,depth,"dowel",DOWEL),edgeBore(c,s,w,DOWEL.diameter,DOWEL.length-depth+RULE.dowelRoom,"dowel",DOWEL)];
    }
    const camFace=c=>{
      const axis=c.e.axes[2],box=centre.get(find(slot.get(c.e)))[axis];
      if(axis===2)return "bottom"; // underside of a level board
      return (box[0]+box[1])/2-(world(c.e,axis,c.e.t/2))>.5?"top":"bottom";
    };
    function tryFitting(c,make,s,limits,others){
      // The wanted place first, then the nearest free one along the same contact.
      let first=null;
      for(let step=0;step<=60;step+=4)for(const side of step?[1,-1]:[1]){
        const at=s+side*step;
        if(at<limits[0]-1e-6||at>limits[1]+1e-6)continue;
        const set=make(at);
        let reason=null;
        for(const b of set)reason=reason||reject(b);
        for(const b of set){
          if(reason)break;
          if(b.role==="cam"&&covering(b.p,b.face,b.at.slice(0,2),b.d/2).length)reason="CAM_COVERED";
          else if(b.role==="screw-clearance"&&covering(b.p,b.face,b.at.slice(0,2),SCREW.head/2)
            .some(p=>others.some(j=>j.c.e===p&&j.c.f===c.f)))reason="SCREW_ACCESS_BLOCKED";
          else if(collides(b,set))reason="BORE_COLLISION";
        }
        if(!reason){for(const b of set)b.p.bores.push(b);return {set,at};}
        first=first||reason;
      }
      return {reason:first||"CONTACT_TOO_SHORT"};
    }
    const accepted=[],cams=system==="minifix"||system==="insert_m6";
    function fitButt(c){
      const {e,f}=c,mid=e.t/2;let make,widest,pitch;
      if(cams){
        const insert=system==="insert_m6",bolt=insert?BOLT_M6:BOLT;
        if(e.t<CAM.minBoard)return {reason:"CAM_BOARD_TOO_THIN"};
        if(insert?f.t-INSERT.depth<RULE.insertCover:f.t-BOLT.pilotDepth<RULE.floor)return {reason:"FACE_BOARD_TOO_THIN"};
        const face=camFace(c);
        c.w=face==="top"?e.t-CAM.axis:CAM.axis;widest=CAM.diameter;pitch=64;
        make=s=>{
          const at=uv(c.k,c.edge.a[c.k]-c.outward*bolt.setback,s);
          return [{p:e,face,at:[...at,face==="top"?e.t:0],axis:[0,0,face==="top"?-1:1],d:CAM.diameter,depth:CAM.depth,through:false,role:"cam",item:CAM},
            edgeBore(c,s,c.w,bolt.passage,bolt.setback,"bolt-passage",bolt),
            insert?faceBore(c,s,c.w,INSERT.diameter,INSERT.depth,"insert",INSERT):faceBore(c,s,c.w,BOLT.pilot,BOLT.pilotDepth,"bolt-pilot",BOLT)];
        };
      }else if(system==="screws"){
        if(e.t<SCREW.minBoard)return {reason:"EDGE_BOARD_TOO_THIN"};
        const grip=SCREW.length-f.t;
        if(grip<RULE.minGrip)return {reason:"SCREW_TOO_SHORT"};
        widest=SCREW.head;pitch=32;
        make=s=>[faceBore(c,s,mid,SCREW.clearance,f.t,"screw-clearance",SCREW,true),edgeBore(c,s,mid,SCREW.pilot,grip,"screw-pilot",SCREW)];
      }else{
        if(e.t<DOWEL.diameter+2*RULE.skin)return {reason:"EDGE_BOARD_TOO_THIN"};
        if(dowelDepth(c)<RULE.minDowel)return {reason:"FACE_BOARD_TOO_THIN"};
        widest=DOWEL.diameter;pitch=32;
        // At a flush corner a thick board can move the row inwards to keep its edge distance.
        const room=mid-DOWEL.diameter/2-RULE.skin,across=f.poly.map(p=>p[c.fAcross]);
        const low=margin(DOWEL.diameter)-(c.base+mid-Math.min(...across)),high=margin(DOWEL.diameter)-(Math.max(...across)-c.base-mid);
        const move=low>0?low:high>0?-high:0,w=Math.abs(move)<=room+1e-9?mid+move:mid;
        make=s=>dowel(c,s,w);
      }
      const need=margin(widest),stations=[],placed=[];let reason=null;
      for(const [a,b] of c.runs){
        const length=b-a;
        if(length<2*need-1e-6)continue;
        const inset=Math.min(length/2,Math.max(need,Math.min(RULE.endInset,length/4))),span=length-2*inset;
        const n=span<pitch?1:Math.ceil(span/spacing-1e-9)+1;
        for(let i=0;i<n;i++)stations.push({s:n===1?(a+b)/2:a+inset+span*i/(n-1),limits:[a+need,b-need]});
      }
      if(!stations.length)return {reason:"CONTACT_TOO_SHORT"};
      for(const st of stations){
        const result=tryFitting(c,make,st.s,st.limits,accepted);
        if(result.set)placed.push({...result,limits:st.limits});else reason=reason||result.reason;
      }
      if(!placed.length)return {reason};
      const sets=placed.map(p=>p.set),notes=[];
      if(cams){
        let wanted=0,made=0;
        const spots=[];
        placed.forEach((p,i)=>{const next=placed[i+1];if(next&&next.limits[0]===p.limits[0]&&next.at>p.at)spots.push([(p.at+next.at)/2,p.limits]);});
        if(!spots.length)for(const side of [-32,32])spots.push([placed[0].at+side,placed[0].limits]);
        for(const [s,limits] of spots){
          if(s<limits[0]||s>limits[1])continue;
          wanted++;
          if(dowelDepth(c)<RULE.minDowel)continue;
          const result=tryFitting(c,at=>dowel(c,at,c.w),s,limits,accepted);
          if(result.set){sets.push(result.set);made++;}
        }
        if(made<wanted||!wanted)notes.push(["DOWEL_OMITTED"]);
      }
      if(sets.length===1)notes.push(["SINGLE_FITTING"]);
      if(placed.length<stations.length)notes.push(["FITTINGS_REDUCED",placed.length+" / "+stations.length]);
      if(system==="screws"){
        const hidden=new Set(sets.flatMap(set=>covering(f,set[0].face,set[0].at.slice(0,2),SCREW.head/2)).map(p=>p.id));
        if(hidden.size)notes.push(["SCREW_COVERED",[...hidden].join(", ")]);
        if(/^front-\d+$/i.test(f.id))notes.push(["SCREW_HEAD_VISIBLE"]);
      }
      return {sets,notes};
    }

    // ---- 45 degree corners
    function corner(c){
      const {e,f}=c;
      if(!e.rectangular||!f.rectangular)return {reason:"MITER_NOT_RECTANGULAR"};
      const low=Math.abs(c.base-f.lo[c.fAcross])<=TOUCH,high=Math.abs(c.base+e.t-f.hi[c.fAcross])<=TOUCH;
      if(low===high)return {reason:"NOT_L_CORNER"};
      if(Math.abs(e.t-f.t)>TOUCH)return {reason:"MITER_THICKNESS_MISMATCH",corner:true};
      const flip=face=>face==="top"?"bottom":"top";
      return {corner:true,sides:[
        {p:e,k:c.k,outward:c.outward,extend:f.t,face:low?"bottom":"top"},
        {p:f,k:c.fAcross,outward:low?-1:1,extend:0,face:flip(c.face)}]};
    }
    function finished(corners){
      const size=new Map(parts.map(p=>[p,{lo:p.lo.slice(0,2),hi:p.hi.slice(0,2)}]));
      for(const m of corners){const s=m.sides[0],box=size.get(s.p);if(s.outward>0)box.hi[s.k]+=s.extend;else box.lo[s.k]-=s.extend;}
      return size;
    }
    const rangeOf=(size,side)=>{
      const box=size.get(side.p),i=1-side.k,axis=side.p.axes[i];
      return [side.p.origin[axis]+box.lo[i],side.p.origin[axis]+box.hi[i]];
    };
    function settleCorners(list){
      const face=new Map(),edge=new Set(),raw=finished([]);let live=[];
      for(const m of list){
        // Neighbouring mitres can only move an end by one board thickness.
        const [a,b]=m.sides.map(s=>rangeOf(raw,s)),t=m.sides[0].p.t;
        if([0,1].some(i=>{const gap=Math.abs(a[i]-b[i]);return gap>TOUCH&&Math.abs(gap-t)>TOUCH;})){m.reason="MITER_LENGTH_MISMATCH";continue;}
        if(m.sides.some(s=>(face.has(s.p)&&face.get(s.p)!==s.face)||edge.has(s.p.index+":"+s.k+":"+s.outward))){m.reason="MITER_FACE_CONFLICT";continue;}
        for(const s of m.sides){face.set(s.p,s.face);edge.add(s.p.index+":"+s.k+":"+s.outward);}
        live.push(m);
      }
      for(;;){ // dropping one corner can shorten a neighbour, so repeat until steady
        const size=finished(live),bad=live.filter(m=>{
          const [a,b]=m.sides.map(s=>rangeOf(size,s));
          return Math.abs(a[0]-b[0])>TOUCH||Math.abs(a[1]-b[1])>TOUCH;
        });
        if(!bad.length)return {live,size};
        for(const m of bad)m.reason="MITER_LENGTH_MISMATCH";
        live=live.filter(m=>!bad.includes(m));
      }
    }
    function fitMiter(m,size){
      const t=m.sides[0].p.t,need=margin(6),range=rangeOf(size,m.sides[0]);
      m.length=range[1]-range[0];
      // Point `a` in from both outer faces; the dowel runs square to the 45 degree cut.
      const a=t-need/Math.SQRT2,room=(a-RULE.floor)*Math.SQRT2-3;
      const item=MITER_DOWELS.find(d=>d.length/2+RULE.dowelRoom/2<=room+1e-9);
      if(!item||a*Math.SQRT2<need)return [];
      const depth=item.length/2+RULE.dowelRoom/2,limits=[range[0]+t+need,range[1]-t-need];
      if(m.sides.some(s=>{const box=size.get(s.p);return box.hi[s.k]-box.lo[s.k]<a+depth/Math.SQRT2+t+need;}))return [];
      const make=x=>m.sides.map(s=>{
        const box=size.get(s.p),toe=s.outward>0?box.hi[s.k]:box.lo[s.k],i=1-s.k,inward=s.face==="bottom"?1:-1;
        return {p:s.p,face:"edge",at:[...uv(s.k,toe-s.outward*a,x-s.p.origin[s.p.axes[i]]),(inward>0?0:s.p.t)+inward*a],
          axis:[...uv(s.k,-s.outward*Math.SQRT1_2,0),-inward*Math.SQRT1_2],d:6,depth,through:false,role:"miter-dowel",item};
      });
      const span0=limits[1]-limits[0];
      if(span0<0)return [];
      const inset=Math.min(span0/2,Math.max(0,RULE.endInset-t-need)),span=span0-2*inset,n=span<32?1:Math.ceil(span/spacing-1e-9)+1,sets=[];
      for(let i=0;i<n;i++){
        const at=n===1?(limits[0]+limits[1])/2:limits[0]+inset+span*i/(n-1);
        for(const step of [0,8,-8,16,-16,24,-24]){
          if(at+step<limits[0]-1e-6||at+step>limits[1]+1e-6)continue;
          const set=make(at+step);
          if(set.some(b=>collides(b,set)))continue;
          for(const b of set)b.p.bores.push(b);
          sets.push(set);break;
        }
      }
      return sets;
    }

    // ---- joints
    const rows=contacts.map((c,i)=>{
      const row={c,id:"J"+(i+1),type:"butt",reason:null,sets:[],notes:[],length:c.length};
      if(c.e.moving!==c.f.moving)row.reason="MOVING_PART";
      else if(system==="unspecified")row.reason="SYSTEM_UNSPECIFIED";
      else if(c.e.bend||c.f.bend)row.reason="BENT_PART";
      else if(c.edge.sharp<RULE.minAngle)row.reason="ACUTE_CORNER";
      else if(!c.runs.length)row.reason="PARTIAL_CONTACT";
      return row;
    });
    if(system==="miter45"){
      const list=[];
      for(const row of rows){
        if(row.reason)continue;
        const result=corner(row.c);
        if(result.corner)row.type="miter45";
        if(result.reason)row.reason=result.reason;else list.push({row,sides:result.sides,reason:null});
      }
      const {live,size}=settleCorners(list);
      for(const m of list)m.row.reason=m.reason;
      for(const m of live){
        m.row.sets=fitMiter(m,size);m.row.length=m.length;
        if(!m.row.sets.length)m.row.notes.push(["MITER_GLUE_ONLY"]);
        for(const s of m.sides){
          const {lo,hi}=size.get(s.p),i=1-s.k,toe=s.outward>0?hi[s.k]:lo[s.k];
          miters.push({joint:m.row.id,part:s.p.id,edge:[uv(s.k,toe,lo[i]),uv(s.k,toe,hi[i])].map(p=>p.map(clean)),angle:45,longFace:s.face,
            extend_mm:clean(s.extend),finished:{u:[lo[0],hi[0]].map(clean),v:[lo[1],hi[1]].map(clean),width:clean(hi[0]-lo[0]),height:clean(hi[1]-lo[1])}});
        }
      }
    }else for(const row of rows){
      if(row.reason)continue;
      const result=fitButt(row.c);
      if(result.reason)row.reason=result.reason;
      else{row.sets=result.sets;row.notes=result.notes;accepted.push(row);}
    }
    for(const row of rows){
      joints.push({id:row.id,type:row.type,facePart:row.c.f.id,edgePart:row.c.e.id,length:clean(row.length),fittings:row.sets.length,
        status:row.reason?"skipped":"ok",reason:row.reason});
      for(const [code,extra] of row.notes)warn(code,{joint:row.id},extra);
      for(const set of row.sets){
        for(const item of new Set(set.map(b=>b.item)))count(item);
        for(const b of set)bores.push({id:"B"+(bores.length+1),joint:row.id,part:b.p.id,face:b.face,u:clean(b.at[0]),v:clean(b.at[1]),w:clean(b.at[2]),
          axis:b.axis.map(n=>Math.abs(Math.abs(n)-Math.SQRT1_2)<1e-9?n:clean(n)),diameter:b.d,depth:clean(b.depth),through:b.through,hardware:b.item.sku,role:b.role});
      }
    }
    for(const row of rows)if(row.reason&&row.reason!=="SYSTEM_UNSPECIFIED")warn(row.reason,{joint:row.id},row.c.e.id+" / "+row.c.f.id);
    if(system==="unspecified")warn("SYSTEM_UNSPECIFIED");
    else{
      const held=new Set(rows.filter(r=>!r.reason).flatMap(r=>[r.c.e,r.c.f]));
      for(const p of parts)if(touched.has(p)&&!held.has(p)&&!p.moving?.startsWith("door"))warn("UNJOINED_PART",{part:p.id});
    }
    if(used.has(CAM.sku))warn("TEST_PIECE_FIRST");
    if(used.has(INSERT.sku))warn("INSERT_FLANGE");
    if(used.has(SCREW.sku))warn("HARDWARE_NOT_RELEASED");
    return {schema:1,system,joints,bores,miters,hardware:[...used.values()],weight:weigh(spec,parts,options.board),warnings};
  }
  root.MarkJoineryEngine={plan};
})(globalThis);
