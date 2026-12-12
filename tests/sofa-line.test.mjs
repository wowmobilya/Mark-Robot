import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildCurvedSuite,curvedSuiteDefaults} from '../cad-curved-suite.mjs';
import {strFromU8,unzipSync} from '../vendor/fflate/0.8.4/browser.mjs';
import {planSofaLine,exportSofaLine} from '../modules/cad/sofa-line.mjs';

const t=key=>key;
const spec={width:2200,depth:880,seats:3,arm:150,seatDepth:740,stock:30,rail:150,opening:470,block:100,frameFinish:'oak'};
const sofa=(unit=0,patch={})=>core.seatingAssembly(t,{...spec,...patch}).pieces.map(p=>({
  ...p,id:'unit-'+unit+'-'+p.id,furnitureUnit:{id:'unit-'+unit,name:'Sofa '+unit,seats:spec.seats}
}));

async function archive(parts,options={}){
  const blob=await exportSofaLine({parts,core,lang:'ar',name:'كنبة',design:spec,...options});
  assert.equal(blob.type,'application/zip');
  const files=unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const text=path=>strFromU8(files[path]);
  return {text,manifest:JSON.parse(text('manifest.json')),files};
}

test('posed parts stay linked to the selected unit, support and quantities',()=>{
  const parts=sofa(0,{seatSupport:'webbing'});
  parts[0].quantity=2;
  const plan=planSofaLine(parts);
  assert.equal(plan.count,parts.length+1);
  const station=id=>plan.stations.find(s=>s.id===id);
  assert.deepEqual(plan.stations.map(s=>s.id),['cut','frame','deck','hardware','webbing','foam','cover','assembly','inspect','pack']);
  assert.ok(station('webbing').count>0);
  assert.equal(station('deck').count,1);
  assert.equal(station('hardware').count,6);
  assert.ok(station('hardware').parts.every(p=>p.id.includes('sofaFoot')));
  assert.equal(station('cover').count,8);
  assert.equal(station('foam').count,6);
  assert.equal(station('frame').parts[0],parts[0]);
  assert.equal(station('assembly').count,plan.count);
  assert.equal(station('pack').count,plan.count);
  assert.ok(!planSofaLine(sofa(1,{frameOnly:true})).stations.some(s=>['cover','webbing','foam'].includes(s.id)));
});

test('wood and foam DXFs round-trip actual outlines and quantities with workshop handoffs',async()=>{
  const parts=[...sofa(),...sofa(1,{seatSupport:'webbing'})];
  parts.find(p=>p.type==='outline').quantity=3;
  parts[0].name='=UNTRUSTED';
  const before=structuredClone(parts);
  const result=archive(parts,{machines:{cut:'Turanlar T-PE 434'},lang:'tr'});
  parts[1].width+=100;
  const {manifest,text}=await result;
  assert.deepEqual(JSON.parse(text('design.json')),spec);
  assert.equal(manifest.reviewRequired,true);
  assert.equal(manifest.projects.length,2);
  assert.deepEqual(manifest.projects.flatMap(p=>core.parseProject(text(p.path)).parts),before.map(core.validatePart));
  assert.ok(manifest.profiles.some(p=>p.stage==='frame'));
  assert.ok(manifest.profiles.some(p=>p.stage==='foam'));
  assert.ok(manifest.profiles.some(p=>p.stage==='deck'));
  for(const batch of manifest.profiles){
    const drawing=core.importDxf(text(batch.path));
    assert.equal(drawing.ok,true);
    assert.equal(drawing.unit,4);
    assert.equal(drawing.parts.length,batch.count);
    const expected=batch.parts.flatMap(row=>Array(row.quantity).fill(before.find(p=>p.id===row.id)));
    assert.equal(expected.length,batch.count);
    drawing.parts.forEach((p,i)=>{
      assert.equal(batch.thickness,expected[i].thickness);
      assert.ok(Math.abs(core.area(p)-core.area(expected[i]))<1e-5);
      assert.ok(!p.pose);
    });
  }
  for(const [i,s] of manifest.stations.entries()){
    assert.ok(s.task.length>20);
    assert.equal(s.next,manifest.stations[i+1]?.id||'');
    assert.match(text(s.path),/العدد \/ Adet/);
  }
  const cut=text(manifest.stations[0].path);
  assert.match(cut,/requires-profile/);
  assert.match(cut,/'=UNTRUSTED/);
  assert.doesNotMatch(cut,/sofaFoot|elasticWebbing|seatPad/);
  assert.match(text('route.csv'),/Turanlar T-PE 434/);
  assert.match(text('materials.csv'),/webbing/);
  assert.equal(manifest.cushions.batches[0].panelCount,72);
});

test('curved pieces keep exact foam contours, no timber cuts from display solids',async()=>{
  const parts=buildCurvedSuite(core,t,{...curvedSuiteDefaults,scope:'three'}).parts;
  const {manifest,text}=await archive(parts);
  assert.equal(manifest.stations.find(s=>s.id==='hardware').count,4);
  assert.ok(!manifest.stations.some(s=>s.id==='cut'));
  assert.ok(manifest.profiles.length>0);
  for(const batch of manifest.profiles){
    assert.equal(batch.stage,'foam');
    const drawing=core.importDxf(text(batch.path));
    assert.equal(drawing.parts.length,batch.count);
    for(const [i,p] of drawing.parts.entries()){
      const source=parts.find(item=>item.id===batch.parts[i].id);
      assert.ok(Math.abs(core.area(source)-core.area(p))<1e-5);
    }
  }
  assert.ok(manifest.cushions.batches.every(b=>b.parts.every(id=>id.includes('throw'))));
  assert.doesNotMatch(text('materials.csv'),/timber/);
});

test('unfit upholstery is explicit, invalid geometry and repeated IDs are rejected',async()=>{
  const parts=sofa();
  const {text,manifest}=await archive(parts,{fabric:{rollWidth:200}});
  assert.equal(manifest.cushions.batches[0].rollLength,null);
  assert.match(text('cushion-blanks.csv'),/Hayır/);
  assert.throws(()=>planSofaLine([parts[0],parts[0]]),/invalidProject/);
  assert.throws(()=>planSofaLine([{...parts[0],quantity:0}]),/badQuantity/);
  await assert.rejects(archive([{...parts[0],width:NaN}]),/badGeometry/);
  await assert.rejects(archive([]),/emptyDrawing/);
});

test('shop-selected stock produces gauge-separated plywood layouts and complete rough cushion markers',async()=>{
  const parts=sofa(0,{frameFinish:'plywood'});
  const stock={width:2800,height:2070,margin:10,kerf:4};
  const {manifest,text}=await archive(parts,{stock});
  assert.deepEqual(manifest.plywood.setup,stock);
  assert.equal(manifest.plywood.unfit.length,0);
  const nested=manifest.plywood.sheets.flatMap(sheet=>{
    const drawing=core.importDxf(text(sheet.path));
    assert.equal(drawing.ok,true);
    assert.equal(drawing.parts.length,sheet.ids.length+1);
    assert.ok(sheet.ids.every(id=>parts.find(p=>p.id===id).thickness===sheet.thickness));
    return sheet.ids;
  });
  assert.deepEqual(nested.sort(),planSofaLine(parts).stations[0].parts.map(p=>p.id).sort());
  for(const batch of manifest.cushions.batches)assert.equal(text(batch.path).match(/<rect /g).length,batch.panelCount);
  const narrow=await archive(parts,{stock:{...stock,width:700}});
  assert.ok(narrow.manifest.plywood.unfit.length>0);
  assert.equal(narrow.manifest.plywood.sheets.length,0);
  assert.match(narrow.text('plywood/UNFIT.csv'),/seatDeck/);
});
