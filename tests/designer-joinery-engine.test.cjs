'use strict';
// The checks below rebuild every bore as a solid in world space. They share no code with the engine.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const web=join(__dirname,'..','mark-designer','web');
const text=name=>readFileSync(join(web,name),'utf8');
require(join(web,'joinery-engine.js'));
const plan=(spec,options)=>globalThis.MarkJoineryEngine.plan(spec,options);

// The app's own generator, cut from app.js so the test follows the real geometry.
const app=text('app.js'),from=app.indexOf('const rect=(w,d)'),to=app.indexOf('function instructions(');
assert.ok(from>0&&to>from);
const context=vm.createContext({console});
vm.runInContext(text('furniture.js')+'\n'+app.slice(from,to)+'\nglobalThis.makeParts=geometry;globalThis.sizeOf=furnitureTemplateSize;',context);
const sofa=text('sofa-project.js'),arcFrom=sofa.indexOf('  function arcSize('),arcTo=sofa.indexOf('  stock.value =');
assert.ok(arcFrom>0&&arcTo>arcFrom);
vm.runInContext('globalThis.MarkSofaProject=(()=>{'+sofa.slice(arcFrom,arcTo)+'\nreturn {curvedFrame,supportFrame};})();',context);
const families=['cabinet','console','nightstand','dresser','wardrobe','tv_console','bed','coffee_table','side_table','nested_tables','sofa_frame','armchair_frame'];
const systems=['minifix','insert_m6','screws','dowels','miter45'];
function specOf(family,extra={}){
  const [width,depth,height]=context.sizeOf(family);
  const parameters={family,shape:'rectangular',width,depth,height,thickness:18,count:3,joint:'minifix',...extra};
  return {material:'MDF',parameters,parts:JSON.parse(JSON.stringify(context.makeParts(parameters)))};
}
const board=(id,plane,origin,a,b,thickness=18,extra={})=>({id,plane,origin,thickness,outline:[[0,0],[a,0],[a,b],[0,b]],...extra});
const corner=(t=18,length=400)=>[board('Floor','xy',[0,0,0],600,length,t),board('Wall','yz',[0,0,t],length,500,t)];

// ---- independent geometry
const toWorld={xy:([u,v,w])=>[u,v,w],xz:([u,v,w])=>[u,w,v],yz:([u,v,w])=>[w,u,v]};
const place=(part,p)=>toWorld[part.plane](p).map((n,i)=>n+part.origin[i]);
const turn=(part,p)=>toWorld[part.plane](p);
const minus=(a,b)=>a.map((n,i)=>n-b[i]),inner=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0),size=a=>Math.hypot(...a);
const reach=(p,axis,s)=>p.map((n,i)=>n+axis[i]*s);
function contains(poly,[x,y]){
  let odd=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;
  }
  return odd;
}
function toEdge(poly,p){
  return Math.min(...poly.map((a,i)=>{
    const b=poly[(i+1)%poly.length],d=minus(b,a),t=Math.max(0,Math.min(1,inner(minus(p,a),d)/inner(d,d)));
    return size(minus(p,reach(a,d,t)));
  }));
}
// Solid of a part; when mitred, the finished blank cut back by 45 degrees from its long face.
function solid(part,miters){
  const mine=miters.filter(m=>m.part===part.id);
  if(!mine.length)return (p,slack)=>p[2]>-slack&&p[2]<part.thickness+slack&&(contains(part.outline,p)||toEdge(part.outline,p)<slack);
  const f=mine[0].finished;
  return (p,slack)=>{
    if(!(p[2]>-slack&&p[2]<part.thickness+slack))return false;
    if(p[0]<f.u[0]-slack||p[0]>f.u[1]+slack||p[1]<f.v[0]-slack||p[1]>f.v[1]+slack)return false;
    return mine.every(m=>{
      const k=m.edge[0][0]===m.edge[1][0]?0:1,fromEdge=Math.abs(p[k]-m.edge[0][k]);
      return fromEdge>=(m.longFace==='bottom'?p[2]:part.thickness-p[2])-slack;
    });
  };
}
function ring(b){
  const pick=Math.abs(b.axis[0])<.9?[1,0,0]:[0,1,0];
  const cross=(a,c)=>[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]];
  const x0=cross(b.axis,pick),x=x0.map(n=>n/size(x0)),y=cross(b.axis,x);
  return Array.from({length:16},(_,i)=>{const a=i*Math.PI/8;return x.map((n,k)=>(n*Math.cos(a)+y[k]*Math.sin(a))*b.diameter/2);});
}
const deepIn=(b,p)=>{const d=minus(p,[b.u,b.v,b.w]),s=inner(d,b.axis);return s>1e-6&&s<b.depth-1e-6&&size(minus(d,b.axis.map(n=>n*s)))<b.diameter/2-1e-6;};

function verify(spec,result,label){
  const byId=new Map(spec.parts.map(p=>[p.id,p])),jointOf=new Map(result.joints.map(j=>[j.id,j]));
  const solids=new Map(spec.parts.map(p=>[p.id,solid(p,result.miters)]));
  const at=new Map(),lines=[];
  for(const b of result.bores){
    const part=byId.get(b.part),name=label+' '+b.id+' '+b.part+' '+b.role;
    assert.ok([b.u,b.v,b.w,b.depth,b.diameter,...b.axis].every(Number.isFinite),name);
    assert.ok(Math.abs(size(b.axis)-1)<1e-9,name+' unit axis');
    assert.equal(jointOf.get(b.joint).status,'ok',name);
    if(b.face!=='edge'){
      assert.ok(Math.abs(b.w-(b.face==='top'?part.thickness:0))<1e-6,name+' starts on its face');
      assert.equal(b.axis[2],b.face==='top'?-1:1,name+' points in');
      assert.ok(toEdge(part.outline,[b.u,b.v])>=(b.diameter===8?9:Math.max(6,1.5*b.diameter))-1e-5,name+' edge distance');
    }else if(b.role!=='miter-dowel'){
      // Only the edge it enters by may be nearer than the margin.
      const need=b.diameter===8?9:Math.max(6,1.5*b.diameter);
      for(let i=0;i<=20;i++){
        const s=b.depth*i/20,near=toEdge(part.outline,reach([b.u,b.v],b.axis,s));
        assert.ok(near>=Math.min(s,need)-1e-5&&(i||near<1e-5),name+' edge distance along the bore');
      }
    }
    // The bore envelope stays in the board, and its end leaves material behind it.
    const inside=solids.get(b.part);
    for(const r of ring(b))for(const s of [.02,.25,.5,.75,1]){
      const p=reach([b.u,b.v,b.w],b.axis,b.depth*s).map((n,i)=>n+r[i]);
      assert.ok(inside(p,1e-5),name+' leaves the board at '+p);
    }
    const beyond=reach([b.u,b.v,b.w],b.axis,b.depth+1);
    assert.equal(inside(beyond,-1e-3),!b.through,name+(b.through?' must open':' breaks through'));
    if(!at.has(b.part))at.set(b.part,[]);
    at.get(b.part).push(b);
    lines.push({b,start:place(part,[b.u,b.v,b.w]),axis:turn(part,b.axis)});
  }
  // Bores of one board never meet, except a cam with the passage that feeds it.
  for(const [id,list] of at)for(const a of list)for(const b of list){
    if(a===b)continue;
    const roles=[a.role,b.role].sort().join();
    if(a.joint===b.joint&&roles==='bolt-passage,cam'&&(deepIn(a,centre(b))||deepIn(b,centre(a))||touches(a,b)))continue;
    assert.ok(!touches(a,b),label+' '+id+' '+a.id+' meets '+b.id);
  }
  // Every bore but the cam has exactly one coaxial partner in the other board, meeting at the interface.
  for(const x of lines){
    if(x.b.role==='cam')continue;
    const mates=lines.filter(y=>y.b.part!==x.b.part&&y.b.joint===x.b.joint&&
      size(minus(minus(y.start,x.start),x.axis.map(n=>n*inner(minus(y.start,x.start),x.axis))))<1e-5);
    assert.equal(mates.length,1,label+' '+x.b.id+' partner');
    const y=mates[0],opposed=inner(x.axis,y.axis);
    assert.ok(Math.abs(Math.abs(opposed)-1)<1e-9);
    const mouth=z=>z.b.through?reach(z.start,z.axis,z.b.depth):z.start;
    assert.ok(size(minus(mouth(x),mouth(y)))<=.05001,label+' '+x.b.id+' meets its partner');
    assert.equal(Math.sign(opposed),x.b.through||y.b.through?1:-1);
    const j=jointOf.get(x.b.joint);
    assert.deepEqual([x.b.part,y.b.part].sort(),[j.facePart,j.edgePart].sort());
  }
  for(const cam of lines.filter(l=>l.b.role==='cam')){
    const fed=lines.filter(l=>l.b.role==='bolt-passage'&&l.b.part===cam.b.part&&l.b.joint===cam.b.joint).filter(l=>{
      const tip=reach([l.b.u,l.b.v,l.b.w],l.b.axis,l.b.depth);
      return Math.hypot(tip[0]-cam.b.u,tip[1]-cam.b.v)<1e-5&&Math.abs(tip[2]-cam.b.w)<cam.b.depth;
    });
    assert.equal(fed.length,1,label+' cam reached by one passage');
    assert.ok(Math.abs(Math.abs(fed[0].b.w-cam.b.w)-9)<1e-6,'bolt axis 9 mm from the cam face');
  }
  const need={cam:'1080019','bolt-pilot':'10800231',insert:'108401','screw-pilot':'015.31.880'};
  for(const [role,sku] of Object.entries(need)){
    const n=result.bores.filter(b=>b.role===role).length;
    assert.equal(result.hardware.find(h=>h.sku===sku)?.quantity||0,n,label+' '+sku);
  }
  if(result.system==='insert_m6')assert.equal(result.hardware.find(h=>h.sku==='10800211')?.quantity||0,result.bores.filter(b=>b.role==='insert').length,label+' one M6 bolt for each insert');
  const dowels=result.bores.filter(b=>/dowel/.test(b.role)).length;
  assert.equal(result.hardware.filter(h=>/^dowel/.test(h.sku)).reduce((n,h)=>n+h.quantity,0)*2,dowels);
  for(const j of result.joints){
    assert.equal(j.reason===null,j.status==='ok');
    assert.ok(j.length>0);
    if(j.status==='skipped'){assert.equal(j.fittings,0);assert.ok(!result.bores.some(b=>b.joint===j.id));}
    else if(j.type==='butt')assert.ok(j.fittings>0,label+' ok joint without a fitting');
  }
  for(const w of result.warnings)assert.ok(w.code&&w.text_ar&&w.text_en);
}
function centre(b){return reach([b.u,b.v,b.w],b.axis,b.depth/2);}
function touches(a,b){
  if(size(minus(centre(a),centre(b)))>(a.depth+b.depth+a.diameter+b.diameter)/2)return false;
  const spokes=ring(a);
  for(let i=0;i<=12;i++){
    const p=reach([a.u,a.v,a.w],a.axis,a.depth*i/12);
    if(deepIn(b,p)||spokes.some(r=>deepIn(b,p.map((n,k)=>n+r[k]))))return true;
  }
  return false;
}
const reasons=r=>[...new Set(r.joints.map(j=>j.reason).filter(Boolean))].sort();
const codes=r=>new Set(r.warnings.map(w=>w.code));
const okPairs=r=>r.joints.filter(j=>j.status==='ok').map(j=>j.edgePart+'>'+j.facePart).sort();

test('every family, system, size and thickness gives only sound bores',t=>{
  let runs=0,bores=0,refused=0;
  for(const family of families)for(const thickness of [8,16,18,25,30])for(const scale of [.75,1,1.3]){
    const [w,d,h]=context.sizeOf(family).map(n=>Math.round(n*scale));let spec;
    try{spec=specOf(family,{width:w,depth:d,height:h,thickness});}catch{refused++;continue;} // the app itself refuses it
    const before=JSON.stringify(spec);
    for(const system of systems){
      const result=plan(spec,{system});
      verify(spec,result,[family,thickness,scale,system].join('/'));
      assert.equal(JSON.stringify(spec),before,'the design is untouched');
      runs++;bores+=result.bores.length;
    }
  }
  t.diagnostic(runs+' plans, '+bores+' bores checked, '+refused+' sizes refused by the app generator');
  assert.ok(runs>500&&bores>10000);
});
test('curved tops and suspended or curved sofa frames stay sound',()=>{
  for(const family of ['coffee_table','side_table','nested_tables'])for(const shape of ['oval','round','rounded_rectangle'])for(const thickness of [16,18,25]){
    const [width,depth]=context.sizeOf(family);
    const spec=specOf(family,{shape,thickness,...(shape==='round'?{width:Math.max(width,depth),depth:Math.max(width,depth)}:{})});
    for(const system of systems)verify(spec,plan(spec,{system}),[family,shape,thickness,system].join('/'));
  }
  for(const thickness of [16,18,25])for(const extra of [{seatSupport:'webbing'},{sofaCurve:{radius:2200,modules:3}},{sofaCurve:{radius:2200,modules:3},seatSupport:'pocket'}]){
    const spec=specOf('sofa_frame',{thickness,...extra});
    for(const system of systems)verify(spec,plan(spec,{system}),['sofa',thickness,JSON.stringify(extra),system].join('/'));
  }
});
test('joint counts per family at the template size',t=>{
  for(const family of families){
    const row=systems.map(system=>{
      const r=plan(specOf(family),{system}),ok=r.joints.filter(j=>j.status==='ok').length,why={};
      for(const j of r.joints)if(j.reason)why[j.reason]=(why[j.reason]||0)+1;
      return system+' '+ok+'/'+r.joints.length+' ('+r.bores.length+' bores) '+JSON.stringify(why);
    });
    t.diagnostic(family+': '+row.join(' | '));
  }
  const cabinet=['Shelf-1>Side-L-1','Shelf-1>Side-R-1','Side-L-1>Base-1','Side-L-1>Top-1','Side-R-1>Base-1','Side-R-1>Top-1'];
  assert.deepEqual(okPairs(plan(specOf('cabinet'),{system:'minifix'})),cabinet);
  assert.deepEqual(okPairs(plan(specOf('cabinet'),{system:'screws'})),cabinet);
  assert.deepEqual(okPairs(plan(specOf('coffee_table'),{system:'dowels'})),['Side-L-1>Top-1','Side-R-1>Top-1']);
});
test('engine hardware figures equal the recorded ones',()=>{
  const set=JSON.parse(text('turkish-boards.json')).drill_sets.find(x=>x.id==='samet-18-euro'),d=set.drill_mm;
  assert.equal(set.drill_complete,true);
  const r=plan({parts:corner()},{system:'minifix'}),one=role=>r.bores.find(b=>b.role===role);
  assert.equal(one('cam').diameter,d.cam_bore_diameter);assert.equal(one('cam').depth,d.cam_bore_depth);
  assert.equal(one('cam').v,d.cam_center_to_edge);assert.equal(one('bolt-passage').w,one('cam').w?18-d.bolt_axis_from_drilled_face:d.bolt_axis_from_drilled_face);
  assert.equal(one('bolt-passage').diameter,d.edge_bore_diameter);assert.equal(one('bolt-passage').depth,d.edge_bore_depth);
  assert.equal(one('bolt-pilot').diameter,d.pilot_diameter);assert.equal(one('bolt-pilot').depth,d.pilot_depth);
  for(const sku of [set.cam_id,set.bolt_id])assert.equal(r.hardware.find(h=>'samet-'+h.sku===sku).source,set.source_url);
  assert.ok(codes(r).has('TEST_PIECE_FIRST')&&!codes(r).has('HARDWARE_NOT_RELEASED'));
  assert.ok(codes(plan({parts:corner()},{system:'screws'})).has('HARDWARE_NOT_RELEASED'));
});
test('insert_m6 uses only the published Samet set, and the figures agree with it',()=>{
  const data=JSON.parse(text('turkish-boards.json')),set=data.drill_sets.find(x=>x.id==='samet-18-m6-zamak'),d=set.drill_mm;
  const r=plan({parts:corner()},{system:'insert_m6'}),one=role=>r.bores.find(b=>b.role===role),insert=one('insert');
  assert.deepEqual([one('cam').diameter,one('cam').depth,one('cam').v],[d.cam_bore_diameter,d.cam_bore_depth,d.cam_center_to_edge]);
  assert.deepEqual([one('bolt-passage').diameter,one('bolt-passage').depth],[d.edge_bore_diameter,d.edge_bore_depth]);
  assert.deepEqual([insert.part,insert.face,insert.diameter,insert.depth,insert.through],['Floor','top',d.pilot_diameter,d.pilot_depth,false]);
  // Flush corner of 18 mm boards: the insert sits on the centre line of the wall, 9 mm from the floor's edge.
  assert.equal(insert.u,9);
  for(const id of [set.cam_id,set.bolt_id,set.insert_id])assert.equal(r.hardware.find(h=>'samet-'+h.sku===id).source,set.source_url);
  assert.ok(!r.hardware.some(h=>h.sku==='10800231')&&!r.bores.some(b=>b.role==='bolt-pilot'));
  assert.ok(codes(r).has('TEST_PIECE_FIRST')&&codes(r).has('INSERT_FLANGE'));
});
test('insert_m6 cabinet: every fitting lines up in the assembled cabinet',()=>{
  const spec=specOf('cabinet'),r=plan(spec,{system:'insert_m6'}),part=id=>spec.parts.find(p=>p.id===id);
  assert.deepEqual(okPairs(r),okPairs(plan(spec,{system:'minifix'})));
  let checked=0;
  for(const insert of r.bores.filter(b=>b.role==='insert')){
    const mouth=place(part(insert.part),[insert.u,insert.v,insert.w]),into=turn(part(insert.part),insert.axis);
    const same=b=>b.joint===insert.joint;
    const passage=r.bores.filter(b=>same(b)&&b.role==='bolt-passage').find(b=>size(minus(place(part(b.part),[b.u,b.v,b.w]),mouth))<1e-6);
    assert.ok(passage,insert.id+' has a bolt passage at the same point');
    assert.ok(size(turn(part(passage.part),passage.axis).map((n,i)=>n+into[i]))<1e-9,'one straight line');
    // The bolt is 34 mm from the joint to the centre of the cam.
    const head=reach(mouth,into,-34);
    const cam=r.bores.filter(b=>same(b)&&b.role==='cam').find(b=>{
      const at=place(part(b.part),[b.u,b.v,b.w]),axis=turn(part(b.part),b.axis),d=minus(head,at);
      return Math.abs(inner(d,axis)-9)<1e-6&&size(minus(d,axis.map(n=>n*9)))<1e-6;
    });
    assert.ok(cam,insert.id+' ends at a cam');checked++;
  }
  assert.equal(checked,r.hardware.find(h=>h.sku==='108401').quantity);assert.ok(checked>=12);
});
test('a known corner puts screws where a hand drawing would',()=>{
  const r=plan({parts:corner()},{system:'screws'});
  assert.deepEqual(r.joints,[{id:'J1',type:'butt',facePart:'Floor',edgePart:'Wall',length:400,fittings:2,status:'ok',reason:null}]);
  const [clearance,pilot]=r.bores;
  assert.deepEqual([clearance.part,clearance.face,clearance.u,clearance.v,clearance.w,clearance.depth,clearance.through],['Floor','bottom',9,50,0,18,true]);
  assert.deepEqual([pilot.part,pilot.face,pilot.u,pilot.v,pilot.w,pilot.depth],['Wall','edge',50,0,9,22]);
});
test('thickness limits reject instead of drilling',()=>{
  const why=(t,system)=>plan({parts:corner(t)},{system}).joints[0].reason;
  assert.equal(why(16,'minifix'),'CAM_BOARD_TOO_THIN');assert.equal(why(18,'minifix'),null);
  assert.equal(why(16,'insert_m6'),'CAM_BOARD_TOO_THIN');assert.equal(why(18,'insert_m6'),null);
  // 13 mm of insert needs 4 mm of wood behind it.
  const under=t=>plan({parts:[board('Floor','xy',[0,0,0],600,400,t),board('Wall','yz',[100,0,t],400,500)]},{system:'insert_m6'}).joints[0].reason;
  assert.equal(under(16),'FACE_BOARD_TOO_THIN');assert.equal(under(17),null);
  assert.equal(why(8,'screws'),'EDGE_BOARD_TOO_THIN');assert.equal(why(16,'screws'),null);
  assert.equal(why(25,'screws'),'SCREW_TOO_SHORT');
  assert.equal(why(8,'dowels'),'EDGE_BOARD_TOO_THIN');
  // Flush corner: a Ø8 dowel sits on the centre line of an 18 mm board (9 mm); 16 mm leaves too little.
  assert.equal(why(18,'dowels'),null);assert.equal(why(16,'dowels'),'EDGE_DISTANCE');assert.equal(why(25,'dowels'),null);
  const cabinet=plan(specOf('cabinet',{thickness:16}),{system:'minifix'});
  assert.equal(cabinet.bores.length,0);assert.deepEqual(reasons(cabinet),['CAM_BOARD_TOO_THIN']);
  assert.ok(codes(cabinet).has('UNJOINED_PART'));
  assert.equal(plan({parts:corner()},{system:'screws',edgeMargin:20}).joints[0].reason,'EDGE_DISTANCE');
});
test('tiny parts are refused or stay sound',()=>{
  for(const length of [5,12,20,30,45,60])for(const system of systems){
    const spec={parts:[board('Floor','xy',[0,0,0],80,length),board('Wall','yz',[0,0,18],length,20)]};
    const r=plan(spec,{system});verify(spec,r,'tiny '+length+system);
    if(length<=12&&system!=='miter45')assert.equal(r.joints[0].reason,'CONTACT_TOO_SHORT');
    if(['minifix','insert_m6'].includes(system))assert.equal(r.bores.length,0);
  }
});
test('winding and outline offset do not move a bore in the world',()=>{
  const base=corner(20),moved=base.map((p,i)=>({...p,origin:turn(p,[-70-i,35,0]).map((n,k)=>n+p.origin[k]),
    outline:p.outline.map(([u,v])=>[u+70+i,v-35]).reverse()}));
  const points=(parts,r)=>r.bores.map(b=>[...place(parts.find(p=>p.id===b.part),[b.u,b.v,b.w]),b.diameter,b.depth].map(n=>n.toFixed(5)).join()).sort();
  for(const system of systems){
    const a=plan({parts:base},{system}),b=plan({parts:moved},{system});
    verify({parts:moved},b,'offset '+system);
    assert.ok(a.bores.length);assert.deepEqual(points(moved,b),points(base,a));
    assert.equal(a.weight.total_kg,b.weight.total_kg);
  }
});
test('contact under an oval top is clipped to the real outline',()=>{
  const oval=Array.from({length:64},(_,i)=>[500+500*Math.cos(i*Math.PI/32),300+300*Math.sin(i*Math.PI/32)]);
  // The rail runs past the oval at both ends: chord at y=409 is about 931 mm of its 1000 mm.
  const spec={parts:[{id:'Top',plane:'xy',origin:[0,0,400],outline:oval,thickness:18},board('Rail','xz',[0,391,0],1000,400)]};
  for(const system of ['minifix','insert_m6','screws','dowels']){
    const r=plan(spec,{system}),j=r.joints[0];
    verify(spec,r,'oval '+system);
    const chord=2*500*Math.sqrt(1-(109/300)**2);
    assert.ok(j.status==='ok'&&Math.abs(j.length-chord)<3,j.length+' against '+chord);
  }
});
test('a rail over a notch never gets a fitting in the opening',()=>{
  const u=[[0,0],[600,0],[600,300],[400,300],[400,100],[200,100],[200,300],[0,300]];
  const spec={parts:[{id:'Plate',plane:'xy',origin:[0,0,0],outline:u,thickness:18},board('Rail','xz',[0,200,18],600,200)]};
  for(const system of ['minifix','insert_m6','screws','dowels']){
    const r=plan(spec,{system});verify(spec,r,'notch '+system);
    assert.equal(r.joints[0].length,400);assert.ok(r.joints[0].fittings>=2);
  }
});
test('faces, loose parts, edges and overhangs warn without fake fittings',()=>{
  const flat=plan({parts:[board('A','xy',[0,0,0],300,300),board('B','xy',[0,0,18],300,300)]},{system:'screws'});
  assert.ok(codes(flat).has('FACE_TO_FACE'));assert.equal(flat.joints.length+flat.bores.length,0);
  const apart=plan({parts:[board('A','xy',[0,0,0],300,300),board('B','xy',[0,0,18.2],300,300)]},{system:'screws'});
  assert.equal(apart.warnings.filter(w=>w.code==='NO_CONTACT').length,2);
  const row=plan({parts:[board('A','xy',[0,0,0],300,300),board('B','xy',[300,0,0],300,300)]},{system:'dowels'});
  assert.ok(codes(row).has('EDGE_TO_EDGE'));assert.equal(row.bores.length,0);
  const half=plan({parts:[board('A','xy',[0,0,0],300,300),board('B','yz',[-9,0,18],300,300)]},{system:'screws'});
  assert.equal(half.joints[0].reason,'PARTIAL_CONTACT');
  const lift=z=>plan({parts:[board('A','xy',[0,0,0],300,300),board('B','yz',[100,0,z],300,300)]},{system:'screws'}).joints.length;
  assert.equal(lift(18.04),1);assert.equal(lift(18.2),0);
});
test('doors and drawers stay free while a drawer box holds together',()=>{
  for(const system of systems){
    const w=plan(specOf('wardrobe'),{system});
    const doors=w.joints.filter(j=>/^Door/.test(j.facePart+j.edgePart)||/^Door/.test(j.edgePart));
    assert.ok(doors.length&&doors.every(j=>j.reason==='MOVING_PART'));
    const d=plan(specOf('dresser'),{system}),drawer=id=>/^(?:Front|Drawer-\w+)-(\d)$/.exec(id)?.[1];
    for(const j of d.joints.filter(j=>j.status==='ok'))assert.equal(drawer(j.facePart),drawer(j.edgePart));
    assert.ok(d.joints.some(j=>j.status==='ok'&&drawer(j.facePart)==='2'),system);
  }
  // A sofa's Front-support is a frame member, not a drawer front.
  assert.ok(okPairs(plan(specOf('sofa_frame'),{system:'screws'})).some(p=>p.includes('Front-support')));
});
test('raked legs, gussets and bent boards are skipped with a reason',()=>{
  for(const system of systems){
    const r=plan(specOf('armchair_frame'),{system});
    const leg=r.joints.filter(j=>/leg|gusset/.test(j.edgePart));
    assert.ok(leg.length&&leg.every(j=>j.reason==='ACUTE_CORNER'));
    assert.ok(!r.bores.some(b=>/leg|gusset/i.test(b.part)));
  }
  const parts=corner();parts[1].bend={angleDeg:90};
  assert.equal(plan({parts},{system:'screws'}).joints[0].reason,'BENT_PART');
});
test('two shelves on one divider: staggered pilots, and no blocked screw',()=>{
  const spec={parts:[board('Divider','yz',[300,0,0],500,800),board('Left','xy',[0,0,400],300,500),board('Right','xy',[318,0,400],300,500)]};
  const cams=plan(spec,{system:'minifix'});verify(spec,cams,'opposed');
  assert.ok(cams.joints.every(j=>j.status==='ok'));
  const screws=plan(spec,{system:'screws'});verify(spec,screws,'opposed screws');
  assert.deepEqual(screws.joints.map(j=>j.reason),[null,'SCREW_ACCESS_BLOCKED']);
});
test('45 degree box: finished long sides form the full outer box',()=>{
  const t=25,spec={parts:[board('Base','xy',[0,0,0],800,300,t),board('Top','xy',[0,0,575],800,300,t),
    board('L','yz',[0,0,t],300,550,t),board('R','yz',[775,0,t],300,550,t),board('Mid','yz',[400,0,t],300,550,t)]};
  const r=plan(spec,{system:'miter45'});verify(spec,r,'box');
  assert.equal(r.miters.length,8);
  assert.equal(r.joints.filter(j=>j.type==='miter45'&&j.status==='ok').length,4);
  assert.deepEqual(reasons(r),['NOT_L_CORNER']);
  const L=r.miters.filter(m=>m.part==='L');
  assert.ok(L.every(m=>m.longFace==='bottom'&&m.angle===45&&m.extend_mm===25&&m.finished.width===300&&m.finished.height===600));
  assert.deepEqual(L.map(m=>m.edge[0][1]).sort((a,b)=>a-b),[-25,575]);
  const R=r.miters.find(m=>m.part==='R'),base=r.miters.find(m=>m.part==='Base');
  assert.equal(R.longFace,'top');assert.deepEqual([base.extend_mm,base.finished.width,base.longFace],[0,800,'bottom']);
  // Paired long edges are the same line in the world.
  for(const j of r.joints.filter(j=>j.status==='ok')){
    const [a,b]=r.miters.filter(m=>m.joint===j.id).map(m=>{
      const p=spec.parts.find(p=>p.id===m.part),w=m.longFace==='top'?p.thickness:0;
      return m.edge.map(e=>place(p,[...e,w]).join()).sort();
    });
    assert.deepEqual(a,b);
  }
  assert.ok(r.bores.length&&r.bores.every(b=>b.role==='miter-dowel'&&b.diameter===6));
});
test('45 degree limits: thin boards glue only, unequal boards are skipped',()=>{
  const thin=plan({parts:corner(18)},{system:'miter45'});
  assert.equal(thin.joints[0].status,'ok');assert.equal(thin.bores.length,0);assert.ok(codes(thin).has('MITER_GLUE_ONLY'));
  const parts=corner(18);parts[1].thickness=16;
  assert.equal(plan({parts},{system:'miter45'}).joints[0].reason,'MITER_THICKNESS_MISMATCH');
  const short=corner(18);short[1].outline=[[0,0],[300,0],[300,500],[0,500]];
  assert.equal(plan({parts:short},{system:'miter45'}).joints[0].reason,'MITER_LENGTH_MISMATCH');
});
test('mass matches a hand calculation',()=>{
  // Floor 0.6 x 0.4 x 0.018 and wall 0.4 x 0.5 x 0.018 m: 0.00792 m3, at 750 kg/m3 = 5.94 kg.
  const a=plan({parts:corner(),material:'MDF'}).weight;
  assert.equal(a.total_kg,5.94);assert.equal(a.density_kg_m3,750);assert.match(a.density_source,/default assumption/);
  const b=plan({parts:corner(),material:'MDF'},{board:{density_kg_m3:600}}).weight;
  assert.equal(b.total_kg,4.752);assert.equal(b.density_source,'options.board.density_kg_m3');
  // L shape 0.03 m2 and triangle 0.02 m2, 10 mm thick, at 1000 kg/m3: 0.3 + 0.2 kg.
  const shapes=[{id:'L',plane:'xy',origin:[0,0,0],thickness:10,outline:[[5,5],[5,205],[105,205],[105,105],[205,105],[205,5]]},
    {id:'T',plane:'xy',origin:[0,0,50],thickness:10,outline:[[0,0],[200,0],[0,200]]}];
  const c=plan({parts:shapes},{board:{density_kg_m3:1000}}).weight;
  assert.deepEqual(c.parts.map(p=>[p.area_m2,p.kg]),[[.03,.3],[.02,.2]]);
  assert.match(plan({parts:corner(),material:'xyz'}).weight.density_source,/not recognised/);
  assert.equal(plan({parts:[board('G','xy',[0,0,0],1000,1000,10,{material:'Birch plywood'})],material:'MDF'}).weight.total_kg,6.8);
});
test('plan is deterministic, plain data, and safe on bad input',()=>{
  const spec=specOf('dresser'),a=plan(spec);
  assert.equal(a.system,'minifix');assert.deepEqual(a,plan(spec));assert.deepEqual(JSON.parse(JSON.stringify(a)),a);
  for(const s of [undefined,null,{},{parts:[]},{parts:'x'}])assert.equal(plan(s).bores.length,0);
  const none=plan(specOf('cabinet',{joint:'unspecified'}));
  assert.ok(none.joints.length===6&&none.joints.every(j=>j.reason==='SYSTEM_UNSPECIFIED'));assert.equal(none.bores.length,0);
  const bad=plan({parts:[...corner(),null,{id:'x'},board('nan','xy',[0,NaN,0],10,10),{...board('bow','xy',[0,0,900],1,1),outline:[[0,0],[50,60],[50,0],[0,50]]}]},{system:'screws'});
  assert.equal(bad.warnings.filter(w=>w.code==='INVALID_PART').length,4);assert.equal(bad.joints[0].status,'ok');
  assert.ok(codes(plan({parts:corner()},{system:'nails'})).has('UNKNOWN_SYSTEM'));
});
