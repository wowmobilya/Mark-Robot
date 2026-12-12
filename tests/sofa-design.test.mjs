import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';
import {models,startSofa,ranges,adjustSofa,buildSofa,isCloth,isPillow} from '../modules/cad/sofa-design.mjs';
import {buildSofaScene} from '../modules/cad/sofa-live.mjs';
import {planSofaLine,exportSofaLine} from '../modules/cad/sofa-line.mjs';

const build=design=>buildSofa(core,k=>k,design);
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<.001,label+' '+a+' / '+b);
function extents(parts){
  const vertices=parts.flatMap(p=>{
    const pose=rigidTransform(p.pose);
    return core.partVertices(p).flatMap(v=>[pose.point([...v,0]),pose.point([...v,p.thickness])]);
  });
  return [0,1,2].map(i=>{
    const axis=vertices.map(v=>v[i]);
    return [Math.min(...axis),Math.max(...axis)];
  });
}

test('catalogue CAD solids match unit footprints, handedness, contacts and the live GLB in millimetres',()=>{
  assert.ok(models.length>=18);
  assert.equal(new Set(models.map(m=>m.code)).size,models.length);
  assert.equal(new Set(models.map(m=>m.id)).size,models.length);
  for(const m of models){
    const d=startSofa(m.id),before=structuredClone(d);
    const {units,parts,bounds}=build(d);
    assert.deepEqual(d,before);
    assert.equal(new Set(parts.map(p=>p.id)).size,parts.length);
    assert.equal(units.length,m.units.length);
    for(const [i,u] of units.entries()){
      const pieces=parts.filter(p=>p.furnitureUnit.id===u.id);
      assert.deepEqual([u.seats,u.width,u.depth],m.units[i]);
      assert.equal(pieces.filter(isPillow).length,d.units[i].pillows);
      assert.equal(pieces.filter(p=>/seatPad-|seat-foam-/.test(p.id)).length,u.seats);
      assert.ok(pieces.every(p=>p.furnitureUnit.seats===u.seats));
      const [[x0,x1],[y0,y1],[z0]]=extents(pieces);
      near(z0,0,m.id+' floor');
      // The arc is inset from its nominal clearance rectangle.
      assert.ok(x0>=u.left-.001&&x1<=u.right+.001&&y0>=u.bottom-.001&&y1<=u.top+.001,m.id);
      for(const other of units.slice(i+1)){
        assert.ok(u.right<=other.left||u.left>=other.right||u.bottom>=other.top||u.top<=other.bottom,m.id);
      }
    }
    if(m.id==='left')assert.equal(units[1].right,-d.gap);
    if(m.id==='right')assert.equal(units[1].left,units[0].right+d.gap);
    const scene=buildSofaScene(core,parts,d);
    assert.deepEqual(scene.ids,parts.filter(p=>!m.contour||!p.id.includes('-core-')).map(p=>p.id));
    assert.equal(scene.bounds.footprints.length,units.length);
    const [[x0,x1],[y0,y1],[,z1]]=extents(parts);
    const box=scene.bounds.cabinet;
    near(1000*(box.maxX-box.minX),x1-x0,m.id+' render width');
    near(1000*(box.maxZ-box.minZ),y1-y0,m.id+' render depth');
    near(1000*box.height,z1,m.id+' render height');
    if(m.family!=='arc'){
      near(bounds.width,x1-x0,m.id+' layout width');
      near(bounds.depth,y1-y0,m.id+' layout depth');
    }
  }
});

test('continuous upholstery, rolled back, metal collars and raised chair supports follow the design',()=>{
  const d=startSofa('pera'),u=d.units[0];
  assert.deepEqual([u.width,u.depth,u.seatHeight+u.backHeight],[2350,900,700]);
  const make=()=>build(d).parts,seat=()=>make().find(p=>p.id.endsWith('-skin-seat'));
  const mid=()=>seat().points[23][1];
  near(mid(),72,'front return');
  adjustSofa(d,0,'curve',120);
  near(mid(),120,'new return');
  adjustSofa(d,0,'depth',850);adjustSofa(d,0,'curve',450);
  near(mid(),170,'minimum seat depth');
  u.metal='bronze';
  const parts=make(),rings=parts.filter(p=>p.id.includes('-skin-ring-'));
  assert.equal(rings.length,2);assert.ok(rings.every(p=>p.faceColors.top==='#865739'));
  const line=planSofaLine(parts);
  assert.equal(line.stations.find(s=>s.id==='cover').count,u.pillows+2);
  assert.ok(rings.every(p=>line.stations.find(s=>s.id==='hardware').parts.includes(p)));
  assert.ok(line.stations.find(s=>s.id==='cut').parts.every(p=>p.finish==='plywood'));
  const chair=build(startSofa('bodrum')).parts;
  const posts=chair.filter(p=>p.id.includes('-foot-'));
  assert.equal(posts.length,4);
  assert.ok(posts.every(p=>p.pose.origin[2]===0&&p.thickness>chair.find(p=>p.id.endsWith('-skin-roll')).pose.origin[2]));
  u.metal='unknown';assert.throws(make,/badGeometry/);
});

test('each catalogue design round-trips through the workshop archive with every physical unit and its original pose',async()=>{
  for(const m of models){
    const design=startSofa(m.id);
    const {parts}=build(design);
    const plan=planSofaLine(parts);
    const file=await exportSofaLine({parts,design,core,name:m.name,lang:'tr'});
    const files=unzipSync(new Uint8Array(await file.arrayBuffer()));
    const read=path=>strFromU8(files[path]);
    const manifest=JSON.parse(read('manifest.json'));
    assert.equal(manifest.reviewRequired,true);
    assert.equal(manifest.count,plan.count);
    assert.equal(manifest.projects.length,design.units.length);
    assert.deepEqual(manifest.stations.map(s=>s.id),plan.stations.map(s=>s.id));
    assert.deepEqual(build(JSON.parse(read('design.json'))).parts,parts);
    assert.deepEqual(manifest.projects.flatMap(u=>core.parseProject(read(u.path)).parts),parts.map(core.validatePart));
    const expected=plan.stations.filter(s=>s.id==='cut'||s.id==='foam').flatMap(s=>s.parts.filter(p=>p.fabrication!==false).map(p=>p.id));
    assert.deepEqual(manifest.profiles.flatMap(p=>p.parts.map(x=>x.id)).sort(),expected.sort(),m.id);
  }
});

test('a selected cushion retains its own dye across structural changes in an asymmetric set',()=>{
  const d=startSofa('right');
  const chosen=build(d).parts.find(p=>p.id.startsWith('unit-1-seatPad-'));
  d.accents[chosen.id]='#eb8433';
  adjustSofa(d,1,'width',2750);
  d.units[1].seatSupport='webbing';
  adjustSofa(d,1,'opening',250);
  adjustSofa(d,1,'seats',4);
  adjustSofa(d,1,'pillows',3);
  const {parts,units}=build(d);
  const selected=parts.filter(p=>p.faceColors?.top==='#eb8433');
  assert.equal(selected.length,1);
  assert.equal(selected[0].id,chosen.id);
  assert.equal(selected[0].pose.origin[1],chosen.pose.origin[1]);
  assert.equal(units[1].bottom,-2750);
  assert.equal(units[1].seats,4);
  assert.ok(parts.filter(p=>p.finish==='webbing').every(p=>p.furnitureUnit.id===units[1].id));
  assert.ok(parts.some(p=>p.finish==='webbing'));
  assert.ok(parts.filter(isPillow).every(p=>p.faceColors.top===d.pillowColor));
  assert.ok(parts.filter(p=>isCloth(p)&&!isPillow(p)&&p.id!==chosen.id).every(p=>p.faceColors.top===d.color));
  const seat=selected[0];
  near(seat.pose.origin[2]+seat.thickness,units[1].seatHeight,'webbing support');
  near(seat.width*4+3*d.units[1].cushionGap+2*d.units[1].arm,2750,'seat span');
});

test('back cushions reach the support and revised foam blanks do not overlap the flat layout',()=>{
  const d=startSofa('u');
  adjustSofa(d,0,'seatFoam',190);
  adjustSofa(d,1,'width',1600);
  adjustSofa(d,1,'arm',ranges(d,1).arm[0]);
  d.units[2].seatSupport='webbing';
  const {parts,units}=build(d);
  for(const [i,u] of units.entries()){
    const own=parts.filter(p=>p.furnitureUnit.id===u.id);
    const seating=own.find(p=>p.id.includes('seatPad-'));
    const backs=own.filter(p=>p.id.includes('backPad-'));
    assert.equal(backs.length,u.seats);
    for(const p of backs){
      const [low,high]=extents([p])[2];
      near(low,seating.pose.origin[2],'contact');
      near(high,u.seatHeight+d.units[i].backCushionHeight,'top');
      for(const q of parts){
        if(q===p)continue;
        const {width,height}=core.size(q);
        assert.ok(p.x+p.width<=q.x||q.x+width<=p.x||p.y+p.height<=q.y||q.y+height<=p.y,p.id+' / '+q.id);
      }
    }
  }
});

test('ranges allow both endpoints, brace count remains valid as width grows, and curved radii refit',()=>{
  for(const m of models){
    const d=startSofa(m.id);
    for(const [key,range] of Object.entries(ranges(d,0)))for(const value of range){
      const next=structuredClone(d);
      adjustSofa(next,0,key,value);
      assert.doesNotThrow(()=>build(next),m.id+' '+key+' '+value);
    }
  }
  const wide=startSofa('grand');
  adjustSofa(wide,0,'opening',200);
  adjustSofa(wide,0,'width',5000);
  assert.equal(wide.units[0].width,5000);
  assert.ok(build(wide).parts.filter(p=>p.id.includes('sofaFrameBraces')).length<=10);
  const d=startSofa('curved');
  for(const [key,value] of [['width',4050],['depth',900],['width',1890],['depth',1650]]){
    adjustSofa(d,0,key,value);
    const {width,depth,radius}=d.units[0],usable=depth-radius+Math.sqrt(radius**2-(width/2)**2);
    assert.ok(usable>=660&&usable<=1300);
    assert.equal(build(d).units[0][key],value);
  }
});

test('malformed and oversized imported designs fail before entering the renderer',()=>{
  assert.throws(()=>startSofa('unknown'));
  const bad=[
    d=>d.schema='other',d=>d.units.pop(),d=>d.accents={a:'red'},d=>d.color='#abcd',
    d=>d.units[0].width=NaN,d=>d.units[0].seats=2.2,d=>d.units[0].seatSupport='unknown',
    d=>d.units[0].frameOnly=true,d=>d.fabric='../../missing',d=>d.gap=-1
  ];
  for(const mutate of bad){const d=startSofa('duo');mutate(d);assert.throws(()=>build(d));}
  const large=startSofa('trio');
  for(const [i,u] of large.units.entries()){
    u.seatSupport='webbing';
    adjustSofa(large,i,'seats',6);
    adjustSofa(large,i,'width',5000);
    adjustSofa(large,i,'depth',1400);
  }
  assert.throws(()=>build(large),/tooLarge/);
});
