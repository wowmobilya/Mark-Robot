"use strict";
/* Workshop files for a joinery plan (docs/designer/joinery-contract.md): drilling DXF per setup, tables and
   dimensioned sheets. Pure and DOM free. engine/export.py builds the same files; the tests compare both byte by byte.

   Setup A shows the outline exactly as drawn, setup B is the other face, mirrored about the vertical centre line.
   xy and yz frames are right-handed, so the drawing is seen from `top`; xz is left-handed and seen from `bottom`. */
(function(root){
  const DRAWN_FACE={xy:"top",yz:"top",xz:"bottom"};
  const FACE_AR={xy:{top:"الوجه الأعلى",bottom:"الوجه الأسفل"},xz:{top:"الوجه الخلفي",bottom:"الوجه الأمامي"},yz:{top:"الوجه الأيمن",bottom:"الوجه الأيسر"}};
  const SIDE_AR={left:"اليسار",right:"اليمين",bottom:"الأسفل",top:"الأعلى",slanted:"حافة مائلة"};
  const SYSTEMS=["minifix","insert_m6","screws","dowels","miter45","unspecified"];
  const LIMITS={joints:5000,bores:20000,miters:1000,hardware:200,warnings:20000};
  const ROLE_AR={cam:"كامة","bolt-passage":"ممر البرغي","bolt-pilot":"تثبيت البرغي",insert:"لبوس M6",dowel:"وتد","screw-clearance":"مرور البرغي","screw-pilot":"تثبيت البرغي","miter-dowel":"وتد زاوية 45"};
  // Samet catalogue 2020, p. 116, "Mounting Steps" (workshop-skills.json, samfix-order).
  const CAM_STEPS=["احفر الكامة وممر البرغي في لوح، وثقب التثبيت في اللوح الآخر.","ركّب اللبوس في ثقبه إن وُجد، ثم لف البرغي في مكانه.","ضع الكامة في ثقبها والسهم نحو البرغي.","أدخل رأس البرغي في الكامة حتى يلتصق اللوحان.","لف الكامة نحو علامة القفل. غطاؤها يُطلب منفصلاً."];
  const TOL=0.02;
  const NOTE="مواضع الحفر محسوبة من أبعاد القطع، وملفاتها في مجلد drilling. جرّب على قطعة تالفة قبل تشغيل الكمية.";

  const fail=detail=>{throw Error("بيانات الوصل غير صالحة: "+detail);};
  const isObject=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
  const other=face=>face==="top"?"bottom":"top";
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#x27;"})[c]);
  function fmt(n,places=4){
    let s=n.toFixed(places);
    if(s.includes("."))s=s.replace(/0+$/,"").replace(/\.$/,"");
    return s==="-0"?"0":s;
  }
  const csvText=v=>{const s=String(v??"");return '"'+(/^[=+\-@]/.test(s.trimStart())?"'":"")+s.replace(/"/g,'""')+'"';};
  // Numbers are produced here, never typed by a user, so a negative coordinate stays a number.
  const csv=rows=>"\ufeff"+rows.map(row=>row.map(v=>typeof v==="number"?fmt(v):csvText(v)).join(",")).join("\r\n")+"\r\n";

  // ---- geometry -------------------------------------------------------------------------------------------
  function outlineOf(part){
    const p=part.outline.map(v=>v.slice());
    if(p.length>1&&p[0][0]===p[p.length-1][0]&&p[0][1]===p[p.length-1][1])p.pop();
    const area=p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0);
    return area<0?p.reverse():p;
  }
  function edgesOf(poly){
    return poly.map((a,i)=>{
      const b=poly[(i+1)%poly.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/len,(b[1]-a[1])/len];
      return {a,b,len,d,n:[-d[1],d[0]]};
    });
  }
  function boxOf(poly){
    const us=poly.map(p=>p[0]),vs=poly.map(p=>p[1]);
    return [Math.min(...us),Math.min(...vs),Math.max(...us),Math.max(...vs)];
  }
  function inside(poly,u,v){
    let hit=false;
    poly.forEach((a,i)=>{
      const b=poly[(i+1)%poly.length];
      if((a[1]>v)!==(b[1]>v)&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])hit=!hit;
    });
    return hit;
  }
  function edgeDistance(e,u,v){
    const s=Math.max(0,Math.min(e.len,(u-e.a[0])*e.d[0]+(v-e.a[1])*e.d[1]));
    return Math.hypot(u-e.a[0]-s*e.d[0],v-e.a[1]-s*e.d[1]);
  }
  function side(e){
    if(Math.abs(e.n[0])>0.9999)return e.n[0]>0?"left":"right";
    if(Math.abs(e.n[1])>0.9999)return e.n[1]>0?"bottom":"top";
    return "slanted";
  }
  // Measured from the left corner, or from the lower corner of a vertical edge, as seen in setup A.
  function along(e,u,v){
    const s=(u-e.a[0])*e.d[0]+(v-e.a[1])*e.d[1];
    return e.d[0]>1e-6||(Math.abs(e.d[0])<=1e-6&&e.d[1]>0)?s:e.len-s;
  }
  function segmentHitsBox(p,q,l0,l1,r){
    // Clips p-q against the open box l0..l1 x -r..r (Liang-Barsky).
    let lo=0,hi=1;
    for(const [s,d,min,max] of [[p[0],q[0]-p[0],l0,l1],[p[1],q[1]-p[1],-r,r]]){
      if(Math.abs(d)<1e-12){if(s<=min||s>=max)return false;continue;}
      const t1=(min-s)/d,t2=(max-s)/d;
      lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
    }
    return hi-lo>1e-9;
  }

  /* A mitred board runs to the outer corner, so its cut size can exceed the designed outline by one thickness. */
  function finishOutline(p){
    const [u0,v0,u1,v1]=p.box,area=p.poly.reduce((s,a,i)=>{const b=p.poly[(i+1)%p.poly.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
    if(Math.abs(area-(u1-u0)*(v1-v0))>TOL*Math.max(u1-u0,v1-v0))fail("mitred part "+p.index+" is not rectangular");
    const box=[u0,v0,u1,v1];
    for(const {what,edge:[a,b]} of p.cuts){
      const k=Math.abs(a[0]-b[0])<=TOL?0:Math.abs(a[1]-b[1])<=TOL?1:-1;
      if(k<0)fail(what+" is not an edge of its part");
      const low=Math.abs(a[k]-p.box[k])<Math.abs(a[k]-p.box[k+2]),growth=low?p.box[k]-a[k]:a[k]-p.box[k+2];
      if(Math.abs(growth)>TOL&&Math.abs(growth-p.t)>TOL)fail(what+" is not an edge of its part");
      if(Math.abs(growth)>TOL)box[low?k:k+2]=a[k];
    }
    p.box=box;p.poly=[[box[0],box[1]],[box[2],box[1]],[box[2],box[3]],[box[0],box[3]]];p.edges=edgesOf(p.poly);
  }

  // ---- strict validation ----------------------------------------------------------------------------------
  function text(v,what,required){
    if(v===null||v===undefined||v===""){if(required)fail(what+" is missing");return;}
    if(typeof v!=="string"||v.length>500)fail(what+" must be a short text");
  }
  function num(v,what,min,max){
    if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)fail(what+" is not a number between "+fmt(min)+" and "+fmt(max));
    return v;
  }
  function pair(v,what){
    if(!Array.isArray(v)||v.length!==2)fail(what+" needs two coordinates");
    return v.map(n=>num(n,what,-1e7,1e7));
  }
  /* Returns null when the design has no joinery, otherwise {plan,parts} with resolved geometry. */
  function validate(spec){
    const plan=spec.joinery;
    if(plan===null||plan===undefined)return null;
    if(!isObject(plan)||plan.schema!==1)fail("schema 1 expected");
    if(!SYSTEMS.includes(plan.system))fail("unknown system");
    const list=key=>{
      const rows=plan[key]??[];
      if(!Array.isArray(rows)||rows.length>LIMITS[key]||rows.some(r=>!isObject(r)))fail(key+" must be a list of at most "+LIMITS[key]);
      return rows;
    };
    const parts=new Map(spec.parts.map((part,i)=>{
      const poly=outlineOf(part);
      return [part.id,{part,index:i+1,poly,edges:edgesOf(poly),box:boxOf(poly),t:part.thickness,drawn:DRAWN_FACE[part.plane],bores:[],miters:[],cuts:[]}];
    }));
    const partOf=(id,what)=>{const p=typeof id==="string"?parts.get(id):null;if(!p)fail(what+" names an unknown part");return p;};
    const joints=new Map();
    for(const j of list("joints")){
      text(j.id,"joint id",true);
      if(joints.has(j.id))fail("duplicate joint "+j.id);
      if(j.status!=="ok"&&j.status!=="skipped")fail("joint "+j.id+" status");
      text(j.reason,"joint "+j.id+" reason",false);
      partOf(j.facePart,"joint "+j.id);partOf(j.edgePart,"joint "+j.id);
      joints.set(j.id,j);
    }
    const jointOf=(id,what)=>{const j=typeof id==="string"?joints.get(id):null;if(!j||j.status!=="ok")fail(what+" needs an accepted joint");};
    for(const [i,m] of list("miters").entries()){
      const what="miter "+(i+1),p=partOf(m.part,what);
      jointOf(m.joint,what);
      if(m.angle!==45)fail(what+" angle must be 45");
      if(m.longFace!=="top"&&m.longFace!=="bottom")fail(what+" long face");
      if(!Array.isArray(m.edge)||m.edge.length!==2)fail(what+" edge");
      p.cuts.push({what,m,edge:m.edge.map(v=>pair(v,what))});
    }
    for(const p of parts.values())if(p.cuts.length)finishOutline(p);
    for(const p of parts.values())for(const {what,m,edge:[a,b]} of p.cuts){
      const near=(p1,p2)=>Math.hypot(p1[0]-p2[0],p1[1]-p2[1])<=TOL;
      const k=p.edges.findIndex(e=>(near(e.a,a)&&near(e.b,b))||(near(e.a,b)&&near(e.b,a)));
      if(k<0)fail(what+" is not an edge of its part");
      if(p.miters.some(o=>o.k===k))fail(what+" repeats an edge");
      p.miters.push({k,e:p.edges[k],joint:m.joint,longFace:m.longFace});
    }
    const seen=new Set();
    for(const b of list("bores")){
      text(b.id,"bore id",true);
      if(seen.has(b.id))fail("duplicate bore "+b.id);
      seen.add(b.id);
      const what="bore "+b.id,p=partOf(b.part,what);
      jointOf(b.joint,what);text(b.hardware,what+" hardware",false);text(b.role,what+" role",false);
      const u=num(b.u,what+" u",-1e7,1e7),v=num(b.v,what+" v",-1e7,1e7),w=num(b.w,what+" w",-TOL,p.t+TOL);
      const r=num(b.diameter,what+" diameter",0.5,100)/2,depth=num(b.depth,what+" depth",0.1,5000);
      if(!Array.isArray(b.axis)||b.axis.length!==3)fail(what+" axis");
      const axis=b.axis.map(n=>num(n,what+" axis",-1.001,1.001));
      if(typeof b.through!=="boolean")fail(what+" through must be true or false");
      const row={bore:b,u,v,w,axis,diameter:b.diameter,depth,through:b.through,edge:null,miter:null};
      if(b.face==="top"||b.face==="bottom"){
        if(Math.abs(w-(b.face==="top"?p.t:0))>TOL||axis[2]*(b.face==="top"?-1:1)<0.9999)fail(what+" does not enter its face squarely");
        if(b.through?Math.abs(depth-p.t)>TOL:depth>p.t-0.5)fail(what+" depth does not fit the board");
        if(!inside(p.poly,u,v)||p.edges.some(e=>edgeDistance(e,u,v)<r-TOL))fail(what+" leaves the outline");
      }else if(b.face==="edge"){
        if(b.through)fail(what+" cannot pass through from an edge");
        for(const [k,e] of p.edges.entries()){
          const m=p.miters.find(o=>o.k===k)||null,up=m?(m.longFace==="top"?1:-1):0,q=m?Math.SQRT1_2:1;
          const inset=m?(m.longFace==="top"?p.t-w:w):0,s=(u-e.a[0])*e.d[0]+(v-e.a[1])*e.d[1];
          if(s<0||s>e.len||Math.abs((u-e.a[0])*e.n[0]+(v-e.a[1])*e.n[1]-inset)>TOL)continue;
          if(q*(axis[0]*e.n[0]+axis[1]*e.n[1]+axis[2]*up)<0.9999)continue;
          row.edge=k;row.miter=m;break;
        }
        if(row.edge===null)fail(what+" does not enter an edge squarely");
        const flat=Math.hypot(axis[0],axis[1]),d=[axis[0]/flat,axis[1]/flat],end=r*Math.abs(axis[2]);
        const reach=p.poly.map(([x,y])=>[(x-u)*d[0]+(y-v)*d[1],(y-v)*d[0]-(x-u)*d[1]]);
        const l0=TOL-end,l1=depth*flat+end-TOL;
        if(reach.some((a,i)=>segmentHitsBox(a,reach[(i+1)%reach.length],l0,l1,r-TOL)))fail(what+" leaves the outline");
        if(!inside(p.poly,u+d[0]*(l0+l1)/2,v+d[1]*(l0+l1)/2))fail(what+" leaves the outline");
        const spread=r*flat,w1=w+depth*axis[2];
        if(Math.min(w,w1)-spread<-TOL||Math.max(w,w1)+spread>p.t+TOL)fail(what+" leaves the board thickness");
      }else fail(what+" face");
      // The bevel removes a wedge that the plain outline test cannot see.
      for(const m of p.miters){
        const s=(u-m.e.a[0])*m.e.d[0]+(v-m.e.a[1])*m.e.d[1];
        if(s<-r||s>m.e.len+r)continue;
        const up=m.longFace==="top"?1:-1,n=[m.e.n[0]*Math.SQRT1_2,m.e.n[1]*Math.SQRT1_2,up*Math.SQRT1_2];
        const at=(x,y,z)=>(x-m.e.a[0])*n[0]+(y-m.e.a[1])*n[1]+(z-(up>0?p.t:0))*n[2];
        const tilt=n[0]*axis[0]+n[1]*axis[1]+n[2]*axis[2],spread=r*Math.sqrt(Math.max(0,1-tilt*tilt));
        const first=at(u,v,w),last=first+depth*tilt;
        if(Math.min(first,last)-spread<-TOL)fail(what+" breaks through the 45 degree cut");
      }
      p.bores.push(row);
    }
    for(const [i,h] of list("hardware").entries()){
      const what="hardware "+(i+1);
      text(h.sku,what+" sku",false);text(h.label,what+" label",true);text(h.source,what+" source",false);
      num(h.quantity,what+" quantity",0,1e6);
    }
    for(const m of list("warnings")){text(m.code,"warning code",false);text(m.text_ar,"warning text",false);text(m.text_en,"warning text",false);}
    const weight=plan.weight;
    if(weight!==null&&weight!==undefined){
      if(!isObject(weight)||!Array.isArray(weight.parts)||weight.parts.length>256)fail("weight");
      num(weight.total_kg,"total weight",0,1e6);num(weight.density_kg_m3,"density",1,30000);text(weight.density_source,"density source",false);
      let sum=0;
      for(const row of weight.parts){
        if(!isObject(row))fail("weight");
        partOf(row.part,"weight");num(row.area_m2,"weight area",0,1e6);num(row.volume_m3,"weight volume",0,1e6);sum+=num(row.kg,"part weight",0,1e6);
        if(row.density_kg_m3!==undefined&&row.density_kg_m3!==null)num(row.density_kg_m3,"density",1,30000);
      }
      if(Math.abs(sum-weight.total_kg)>0.01*Math.max(1,weight.parts.length))fail("total weight differs from its parts");
    }
    return {plan,parts:[...parts.values()]};
  }
  const active=checked=>!!checked&&checked.parts.some(p=>p.bores.length||p.miters.length);
  const hasBores=checked=>!!checked&&checked.parts.some(p=>p.bores.length);

  // ---- setups ---------------------------------------------------------------------------------------------
  function setups(p){
    const [u0,,u1]=p.box,pad=String(p.index).padStart(4,"0"),rows=[];
    for(const [name,face] of [["A",p.drawn],["B",other(p.drawn)]]){
      const flip=name==="B",at=(u,v)=>[flip?u0+u1-u:u,v];
      const holes=p.bores.filter(b=>b.bore.face===face).map(b=>{const [x,y]=at(b.u,b.v);return {...b,x,y};});
      if(flip&&!holes.length)continue;
      const file="drilling/"+pad+"-"+name+"-"+face+"-up"+(flip?"-mirrored":"")+".dxf";
      rows.push({name,face,file,at,holes,outline:p.poly.map(v=>at(v[0],v[1]))});
    }
    return rows;
  }
  const machined=checked=>checked.parts.filter(p=>p.bores.length||p.miters.length);
  const layerNumber=n=>fmt(n,3).replace(".","_");
  const layerName=h=>"DRILL_"+h.bore.face.toUpperCase()+"_D"+layerNumber(h.diameter)+"_Z"+layerNumber(h.depth)+(h.through?"_THRU":"");

  // ---- DXF, AutoCAD 2000 with every table, unique handles -------------------------------------------------
  function dxf(p,setup){
    let next=1;
    const h=()=>(next++).toString(16).toUpperCase(),out=[],[x0,y0,x1,y1]=p.box;
    const put=(...tags)=>{for(let i=0;i<tags.length;i+=2)out.push(String(tags[i]),typeof tags[i+1]==="number"?fmt(tags[i+1]):tags[i+1]);};
    const outline=setup.name==="A"?"CUT":"OUTLINE_REF",layers=[["0",7],[outline,7],["INFO",8]];
    if(p.miters.length)layers.push(["MITER45_REF",6]);
    for(const hole of setup.holes){const name=layerName(hole);if(!layers.some(l=>l[0]===name))layers.push([name,1+(layers.length-2)%5]);}
    const title="PART "+String(p.index).padStart(4,"0")+" SETUP "+setup.name+" "+setup.face.toUpperCase()+" FACE UP"+(setup.name==="B"?" MIRRORED":"")+" MM";
    const table=(name,entries,extra)=>{
      const id=h();
      put(0,"TABLE",2,name,5,id,330,"0",100,"AcDbSymbolTable",70,entries.length);
      if(extra)put(100,extra);
      for(const [record,tags,code] of entries)put(0,name,code||5,h(),330,id,100,"AcDbSymbolTableRecord",100,record,...tags);
      put(0,"ENDTAB");
    };
    put(999,"Mark Designer "+title,0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1015",9,"$DWGCODEPAGE",3,"ANSI_1252",9,"$HANDSEED",5,"FFFFF",
      9,"$INSUNITS",70,4,9,"$MEASUREMENT",70,1,9,"$EXTMIN",10,x0,20,y0,30,0,9,"$EXTMAX",10,x1,20,y1,30,0,0,"ENDSEC",0,"SECTION",2,"CLASSES",0,"ENDSEC",0,"SECTION",2,"TABLES");
    const size=Math.max(x1-x0,y1-y0);
    table("VPORT",[["AcDbViewportTableRecord",[2,"*Active",70,0,10,0,20,0,11,1,21,1,12,(x0+x1)/2,22,(y0+y1)/2,13,0,23,0,14,10,24,10,15,10,25,10,16,0,26,0,36,1,17,0,27,0,37,0,40,size*1.1,41,1.5,42,50,43,0,44,0,50,0,51,0,71,0,72,1000,73,1,74,3,75,0,76,0,77,0,78,0]]]);
    table("LTYPE",["ByBlock","ByLayer","Continuous"].map(n=>["AcDbLinetypeTableRecord",[2,n,70,0,3,"",72,65,73,0,40,0]]));
    table("LAYER",layers.map(([n,color])=>["AcDbLayerTableRecord",[2,n,70,0,62,color,6,"Continuous"]]));
    table("STYLE",[["AcDbTextStyleTableRecord",[2,"Standard",70,0,40,0,41,1,50,0,71,0,42,2.5,3,"txt",4,""]]]);
    table("VIEW",[]);table("UCS",[]);
    table("APPID",[["AcDbRegAppTableRecord",[2,"ACAD",70,0]]]);
    table("DIMSTYLE",[["AcDbDimStyleTableRecord",[2,"Standard",70,0],105]],"AcDbDimStyleTable");
    const blocks=next+1,model=blocks.toString(16).toUpperCase(),paper=(blocks+1).toString(16).toUpperCase();
    table("BLOCK_RECORD",["*Model_Space","*Paper_Space"].map(n=>["AcDbBlockTableRecord",[2,n,340,"0"]]));
    put(0,"ENDSEC",0,"SECTION",2,"BLOCKS");
    for(const [n,owner] of [["*Model_Space",model],["*Paper_Space",paper]]){
      put(0,"BLOCK",5,h(),330,owner,100,"AcDbEntity",8,"0",100,"AcDbBlockBegin",2,n,70,0,10,0,20,0,30,0,3,n,1,"");
      put(0,"ENDBLK",5,h(),330,owner,100,"AcDbEntity",8,"0",100,"AcDbBlockEnd");
    }
    put(0,"ENDSEC",0,"SECTION",2,"ENTITIES");
    const entity=(type,layer)=>put(0,type,5,h(),330,model,100,"AcDbEntity",8,layer);
    entity("LWPOLYLINE",outline);put(100,"AcDbPolyline",90,setup.outline.length,70,1);
    for(const [x,y] of setup.outline)put(10,x,20,y);
    for(const m of p.miters){
      const a=setup.at(...m.e.a),b=setup.at(...m.e.b);
      entity("LINE","MITER45_REF");put(100,"AcDbLine",10,a[0],20,a[1],30,0,11,b[0],21,b[1],31,0);
    }
    for(const hole of setup.holes){entity("CIRCLE",layerName(hole));put(100,"AcDbCircle",10,hole.x,20,hole.y,30,0,40,hole.diameter/2);}
    // The label stays inside the part box, so the drawing extents remain the blank itself.
    const height=Math.min(12,(x1-x0)/(title.length*1.1),(y1-y0)/3);
    entity("TEXT","INFO");put(100,"AcDbText",10,x0+height,20,(y0+y1)/2,30,0,40,height,1,title,100,"AcDbText");
    put(0,"ENDSEC",0,"SECTION",2,"OBJECTS");
    const rootDictionary=h(),groups=h();
    put(0,"DICTIONARY",5,rootDictionary,330,"0",100,"AcDbDictionary",281,1,3,"ACAD_GROUP",350,groups);
    put(0,"DICTIONARY",5,groups,330,rootDictionary,100,"AcDbDictionary",281,1);
    put(0,"ENDSEC",0,"EOF");
    return out.join("\r\n")+"\r\n";
  }

  // ---- tables ---------------------------------------------------------------------------------------------
  function edgeRow(p,b){
    const e=p.edges[b.edge],up=p.drawn==="top"?p.t-b.w:b.w;
    return {side:side(e),along:along(e,b.u,b.v),length:e.len,fromDrawn:up,fromOther:p.t-up,angle:b.miter?45:90,number:b.edge+1};
  }
  function drillingCsv(checked){
    const rows=[["part","bore","joint","face","setup_file","x_mm","y_mm","from_left_mm","from_bottom_mm","u_mm","v_mm","w_mm","axis_u","axis_v","axis_w","diameter_mm","depth_mm","through","hardware","role"]];
    for(const p of machined(checked)){
      const files=setups(p);
      for(const b of p.bores){
        const setup=files.find(s=>s.face===b.bore.face),at=setup?setup.at(b.u,b.v):null;
        rows.push([p.part.id,b.bore.id,b.bore.joint,b.bore.face,setup?setup.file:"drilling/edge-bores.csv",...(at?[at[0],at[1],at[0]-p.box[0],at[1]-p.box[1]]:["","","",""]),
          b.u,b.v,b.w,...b.axis,b.diameter,b.depth,b.through?"yes":"no",b.bore.hardware,b.bore.role]);
      }
    }
    return csv(rows);
  }
  function edgeCsv(checked){
    const rows=[["part","bore","joint","edge_number","edge_side_seen_in_setup_a","edge_length_mm","along_edge_mm","measured_from","from_setup_a_face_mm","from_opposite_face_mm","setup_a_face","angle_to_edge_deg","diameter_mm","depth_mm","hardware","role"]];
    for(const p of machined(checked))for(const b of p.bores){
      if(b.edge===null)continue;
      const e=edgeRow(p,b);
      rows.push([p.part.id,b.bore.id,b.bore.joint,e.number,e.side,e.length,e.along,e.side==="left"||e.side==="right"?"lower corner":"left corner",e.fromDrawn,e.fromOther,p.drawn,e.angle,b.diameter,b.depth,b.bore.hardware,b.bore.role]);
    }
    return csv(rows);
  }
  function miterCsv(checked){
    const rows=[["part","joint","edge_side_seen_in_setup_a","edge_length_mm","angle_deg","long_face","short_face_set_back_mm","thickness_mm","start_u_mm","start_v_mm","end_u_mm","end_v_mm"]];
    for(const p of checked.parts)for(const m of p.miters)rows.push([p.part.id,m.joint,side(m.e),m.e.len,45,m.longFace,p.t,p.t,...m.e.a,...m.e.b]);
    return csv(rows);
  }
  const hardwareCsv=plan=>csv([["sku","hardware","quantity","source"],...(plan.hardware||[]).map(h=>[h.sku,h.label,h.quantity,h.source])]);
  const weightCsv=weight=>csv([["part","area_m2","volume_m3","density_kg_m3","weight_before_drilling_kg"],...weight.parts.map(r=>[r.part,fmt(r.area_m2),fmt(r.volume_m3,7),fmt(r.density_kg_m3??weight.density_kg_m3),fmt(r.kg,3)]),
    ["TOTAL","","","",fmt(weight.total_kg,3)],["density_source",weight.density_source,"","",""]]);

  // ---- dimensioned sheets ---------------------------------------------------------------------------------
  function spread(values,step){
    const pos=[];
    values.forEach((v,i)=>pos.push(i?Math.max(v,pos[i-1]+step):v));
    let limit=Math.max(values[values.length-1],values[0]+(values.length-1)*step);
    for(let i=pos.length-1;i>=0;i--){pos[i]=Math.min(pos[i],limit);limit=pos[i]-step;}
    return pos;
  }
  const unique=values=>values.map(v=>Number(fmt(v,2))).sort((a,b)=>a-b).filter((v,i,all)=>!i||v!==all[i-1]);
  function drawing(p,setup){
    const [x0,y0,x1,y1]=p.box,W=x1-x0,H=y1-y0,fs=Math.max(W,H)/48,f=n=>fmt(n,2);
    const X=x=>x-x0,Y=y=>y1-y,line=(cls,a,b,c,d)=>'<line class="'+cls+'" x1="'+f(a)+'" y1="'+f(b)+'" x2="'+f(c)+'" y2="'+f(d)+'"/>';
    const out=['<polygon class="part" points="'+setup.outline.map(([x,y])=>f(X(x))+","+f(Y(y))).join(" ")+'"/>'];
    for(const m of p.miters){
      const a=setup.at(...m.e.a),b=setup.at(...m.e.b),k=setup.name==="B"?-1:1;
      const n=[m.e.n[0]*k*p.t,m.e.n[1]*p.t];
      out.push(line("miter",X(a[0]),Y(a[1]),X(b[0]),Y(b[1])));
      out.push(line(m.longFace===setup.face?"hidden":"bevel",X(a[0]+n[0]),Y(a[1]+n[1]),X(b[0]+n[0]),Y(b[1]+n[1])));
    }
    for(const b of p.bores){
      if(b.edge===null)continue;
      const r=b.diameter/2,flat=Math.hypot(b.axis[0],b.axis[1]),side=[-b.axis[1]/flat*r,b.axis[0]/flat*r],end=[b.u+b.axis[0]*b.depth,b.v+b.axis[1]*b.depth];
      const ring=[[b.u+side[0],b.v+side[1]],[end[0]+side[0],end[1]+side[1]],[end[0]-side[0],end[1]-side[1]],[b.u-side[0],b.v-side[1]]].map(q=>setup.at(...q));
      out.push('<polygon class="hidden" points="'+ring.map(([x,y])=>f(X(x))+","+f(Y(y))).join(" ")+'"/>');
      if(setup.name==="A"){
        // Right and top edges are labelled outside, away from the face holes; the dimensions use the other two sides.
        const dx=b.axis[0]/flat,dy=b.axis[1]/flat,out1=dx<-0.7||dy<-0.7,inset=b.miter?(b.miter.longFace==="top"?p.t-b.w:b.w):0,from=out1?[b.u-dx*inset,b.v-dy*inset]:end,gap=out1?-1:1;
        out.push('<text class="edge" text-anchor="middle" x="'+f(X(from[0])+gap*dx*fs*1.6)+'" y="'+f(Y(from[1])-gap*dy*fs*0.9+fs*0.35)+'">'+esc(b.bore.id)+"</text>");
      }
    }
    const xs=unique([0,W,...setup.holes.map(h=>h.x-x0)]),ys=unique([0,H,...setup.holes.map(h=>h.y-y0)]);
    const xl=spread(xs,fs*1.15),yl=spread(ys,fs*1.15),drop=fs*2;
    xs.forEach((x,i)=>{
      const top=Math.min(H,...setup.holes.filter(h=>Number(fmt(h.x-x0,2))===x).map(h=>Y(h.y)));
      out.push(line("dim",x,top,x,H+fs*0.6),line("dim",x,H+fs*0.6,xl[i],H+drop));
      out.push('<text class="d" text-anchor="end" transform="translate('+f(xl[i]+fs*0.35)+" "+f(H+drop+fs*0.3)+') rotate(-90)">'+f(x)+"</text>");
    });
    ys.forEach((y,i)=>{
      const right=Math.max(0,...setup.holes.filter(h=>Number(fmt(h.y-y0,2))===y).map(h=>X(h.x)));
      out.push(line("dim",right,H-y,-fs*0.6,H-y),line("dim",-fs*0.6,H-y,-drop,H-yl[i]));
      out.push('<text class="d" text-anchor="end" x="'+f(-drop-fs*0.3)+'" y="'+f(H-yl[i]+fs*0.35)+'">'+f(y)+"</text>");
    });
    for(const h of setup.holes){
      const x=X(h.x),y=Y(h.y),r=h.diameter/2;
      out.push('<circle class="'+(h.through?"thru":"hole")+'" cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(r)+'"/>');
      out.push('<text x="'+f(x+r+fs*0.25)+'" y="'+f(y-r*0.5-fs*0.2)+'">'+esc(h.bore.id)+"</text>");
    }
    const left=-drop-fs*5,right=Math.max(W,xl[xl.length-1])+fs*3,top=Math.min(0,H-yl[yl.length-1])-fs*1.5,bottom=H+drop+fs*5;
    return '<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" viewBox="'+[left,top,right-left,bottom-top].map(f).join(" ")+'" style="font-size:'+f(fs)+'px">'+out.join("")+"</svg>";
  }
  const grid=(head,rows)=>"<table><thead><tr>"+head.map(v=>"<th>"+esc(v)+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+r.map(v=>'<td><bdi>'+esc(v)+"</bdi></td>").join("")+"</tr>").join("")+"</tbody></table>";
  const reasons=(plan,j)=>(plan.warnings||[]).filter(w=>w.joint===j.id&&w.text_ar).map(w=>w.text_ar).join(" ")||j.reason||"";
  function summary(checked){
    const plan=checked.plan,out=[],f=n=>fmt(n,2);
    if((plan.hardware||[]).length)out.push("<h2>إكسسوارات الوصل</h2>"+grid(["الرمز","القطعة","العدد","المصدر"],plan.hardware.map(h=>[h.sku,h.label,fmt(h.quantity),h.source])));
    if(checked.parts.some(p=>p.bores.some(b=>b.bore.role==="cam")))out.push("<h2>ترتيب تركيب الكامات</h2><ol>"+CAM_STEPS.map(v=>"<li>"+esc(v)+"</li>").join("")+"</ol>");
    const miters=checked.parts.flatMap(p=>p.miters.map(m=>[p.part.id,SIDE_AR[side(m.e)],f(m.e.len),"45°",FACE_AR[p.part.plane][m.longFace],f(p.t)]));
    if(miters.length)out.push("<h2>قص 45 درجة</h2>"+grid(["القطعة","الحافة كما في الرسم أ","الطول (مم)","الزاوية","الوجه الطويل","تراجع الوجه القصير (مم)"],miters)+"<p>قص المحيط أولاً على المقاس المذكور، وهو يصل إلى الزاوية الخارجية، ثم اقطع الحافة بزاوية 45 درجة.</p>");
    if(plan.weight)out.push("<h2>الوزن قبل الحفر وبدون إكسسوارات</h2>"+grid(["القطعة","الوزن (كغ)"],[...plan.weight.parts.map(r=>[r.part,fmt(r.kg,2)]),["المجموع",fmt(plan.weight.total_kg,2)]])+"<p>الكثافة المستخدمة <bdi>"+esc(fmt(plan.weight.density_kg_m3))+" kg/m³</bdi> "+esc(plan.weight.density_source)+"</p>");
    const skipped=(plan.joints||[]).filter(j=>j.status==="skipped");
    if(skipped.length)out.push("<h2>وصلات بدون حفر</h2>"+grid(["الوصلة","القطعتان","السبب"],skipped.map(j=>[j.id,j.facePart+" · "+j.edgePart,reasons(plan,j)])));
    const quiet=new Set(skipped.map(j=>j.id)),notes=new Map();
    for(const w of plan.warnings||[])if(w.text_ar&&!quiet.has(w.joint)){const at=notes.get(w.text_ar)||[];if(w.joint||w.part)at.push(w.joint||w.part);notes.set(w.text_ar,at);}
    if(notes.size)out.push("<h2>راجع قبل التصنيع</h2>"+grid(["الملاحظة","الموضع"],[...notes].map(([note,at])=>[note,at.join(", ")])));
    return out.join("");
  }
  function sheets(spec,checked){
    const f=n=>fmt(n,2),pages=[];
    for(const p of machined(checked)){
      const names=FACE_AR[p.part.plane],size=f(p.box[2]-p.box[0])+" × "+f(p.box[3]-p.box[1])+" × "+f(p.t);
      for(const s of setups(p)){
        let page='<section><h2><bdi>'+esc(p.part.id)+"</bdi></h2><p><bdi>"+size+" mm</bdi> · الرسم "+(s.name==="A"?"أ":"ب")+" · نحو الأعلى: "+names[s.face]+" · <bdi>"+esc(s.file)+"</bdi></p>";
        if(s.name==="B")page+="<p>اقلب القطعة من اليمين إلى اليسار. الحافة السفلية تبقى في مكانها.</p>";
        page+=drawing(p,s);
        if(s.holes.length)page+="<h3>ثقوب الوجه</h3>"+grid(["الثقب","القطر","العمق","من اليسار","من الأسفل","الغرض","الرمز","الوصلة"],s.holes.map(h=>[h.bore.id,"Ø"+f(h.diameter),h.through?"نافذ":f(h.depth),f(h.x-p.box[0]),f(h.y-p.box[1]),ROLE_AR[h.bore.role]||h.bore.role,h.bore.hardware,h.bore.joint]));
        const edge=s.name==="A"?p.bores.filter(b=>b.edge!==null):[];
        if(edge.length)page+="<h3>ثقوب الحافة</h3>"+grid(["الثقب","الحافة","على طول الحافة","من "+names[p.drawn],"القطر","العمق","الزاوية","الغرض","الوصلة"],edge.map(b=>{const e=edgeRow(p,b);return [b.bore.id,SIDE_AR[e.side],f(e.along),f(e.fromDrawn),"Ø"+f(b.diameter),f(b.depth),e.angle+"°",ROLE_AR[b.bore.role]||b.bore.role,b.bore.joint];}));
        pages.push(page+"</section>");
      }
    }
    const style="@page{size:A4;margin:12mm}body{font:14px/1.6 system-ui;color:#222;max-width:900px;margin:0 auto;padding:16px}h1{font-size:22px;margin:0}h2{font-size:17px;margin:18px 0 4px}h3{font-size:14px;margin:12px 0 2px}h2,h3{break-after:avoid}table{border-collapse:collapse;width:100%}td{overflow-wrap:anywhere}th,td{border-bottom:1px solid #ddd;padding:3px 6px;text-align:start;font-variant-numeric:tabular-nums}tr{break-inside:avoid}thead{display:table-header-group}section{break-before:page;margin-top:40px}svg{display:block;width:100%;height:auto;max-height:150mm;margin:8px 0}svg *{vector-effect:non-scaling-stroke}.part{fill:#f7f5f1;stroke:#222;stroke-width:1.6}.hole{fill:#fff;stroke:#0b57a4;stroke-width:1.4}.thru{fill:#0b57a4;fill-opacity:.25;stroke:#0b57a4;stroke-width:1.4}.hidden{fill:none;stroke:#777;stroke-width:1;stroke-dasharray:5 3}.miter{stroke:#b3261e;stroke-width:3}.bevel{stroke:#b3261e;stroke-width:1}.dim{stroke:#9a9a9a;stroke-width:.6}text{fill:#0b57a4}.d{fill:#222}.edge{fill:#666}@media print{body{padding:0;max-width:none}section{margin:0}}";
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+esc(spec.name)+"</title><style>"+style+"</style></head><body><h1>"+esc(spec.name)+"</h1><p>"+
      (hasBores(checked)?NOTE:"")+" القياسات بالملّيمتر من الزاوية السفلية اليسرى لكل رسم. الخط المتقطع ثقب داخل الحافة، والخط الأحمر قص 45 درجة.</p>"+summary(checked)+pages.join("")+"</body></html>";
  }

  /* Every joinery file of the bundle except STEP, as [path, text]. */
  function files(spec,checked){
    const out=[];
    for(const p of machined(checked))for(const s of setups(p))out.push([s.file,dxf(p,s)]);
    if(hasBores(checked)){out.push(["drilling.csv",drillingCsv(checked)]);if(checked.parts.some(p=>p.bores.some(b=>b.edge!==null)))out.push(["drilling/edge-bores.csv",edgeCsv(checked)]);}
    if(checked.parts.some(p=>p.miters.length))out.push(["miter-cuts.csv",miterCsv(checked)]);
    if((checked.plan.hardware||[]).length)out.push(["joinery-hardware.csv",hardwareCsv(checked.plan)]);
    if(checked.plan.weight)out.push(["weight.csv",weightCsv(checked.plan.weight)]);
    out.push(["drilling-sheets.html",sheets(spec,checked)]);
    return out;
  }
  /* The design with mitred boards at their cut size, for outlines and the cut list. */
  const cutSpec=(spec,checked)=>({...spec,parts:spec.parts.map((part,i)=>checked.parts[i].miters.length?{...part,outline:checked.parts[i].poly.map(v=>v.slice())}:part)});
  function locations(checked){
    return checked.parts.flatMap(p=>{const files=setups(p);return p.bores.map(b=>({bore:b.bore.id,part:p.part.id,face:b.bore.face,u:b.u,v:b.v,w:b.w,diameter_mm:b.diameter,depth_mm:b.depth,file:(files.find(s=>s.face===b.bore.face)||{file:"drilling/edge-bores.csv"}).file}));});
  }
  root.MarkJoineryExport={validate,active,hasBores,files,summary,locations,setups,cutSpec,NOTE};
})(globalThis);
