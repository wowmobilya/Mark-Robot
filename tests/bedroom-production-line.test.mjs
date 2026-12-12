import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {defaultReturnWing,buildConfiguredWardrobe,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {defaultRearRebate,defaultRearGroove} from '../modules/cad/bedroom-rebate.mjs';
import {shapeStarts} from '../modules/cad/bedroom-shape-starts.mjs';
import {wardrobeShopPlan} from '../modules/cad/bedroom-shop-plan.mjs';
import {wardrobeProductionFiles} from '../modules/cad/bedroom-production-line.mjs';

function project(spec){
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  return {spec,parts,plan,cards:wardrobeShopPlan(core,parts,spec,plan.joints)};
}
function rows(files,name){
  const text=files['Uretim/'+name+'.csv'];
  assert.equal(text.charCodeAt(0),0xfeff);
  return text.slice(1).trimEnd().split('\r\n').slice(1).map(line=>line.slice(1,-1).split('";"').map(s=>s.replaceAll('""','"')));
}
test('Turkish production sheets follow actual jobs on both walls, including the rear seat, secondary setup, and supplied hardware',()=>{
  const spec={...defaultWardrobe(),returnWing:defaultReturnWing(),backThicknessMm:8,backPanel:defaultRearRebate(18,8)};
  const {parts,plan,cards}=project(spec);
  const supply=[['Set "A"; B','wing-bay-1',2,500.5,'']];
  const files=wardrobeProductionFiles(cards,parts,spec,plan,supply);
  const saw=rows(files,'Ebatlama'),cnc=rows(files,'CNC-isleri'),routes=rows(files,'Parca-rotalari');
  assert.deepEqual(new Set(saw.map(r=>r[0])),new Set(cards.filter(c=>c.cut&&c.part.type==='panel').map(c=>c.part.id)));
  assert.equal(routes.length,cards.length);
  assert.equal(saw.find(r=>r[0]==='back-1')[8],'8');
  assert.ok(saw.find(r=>r[0]==='base')[10].includes('Y−'));
  assert.ok(saw.some(r=>r[1]==='Dönüş'));
  assert.ok(cnc.some(r=>r[0]==='top'&&r[4]==='Arkalık lambası'&&r[5]==='B'&&r[7]==='CNC-Panels/top-back.dxf'));
  assert.ok(cnc.some(r=>r[0]==='wing-base'&&r[5]==='A'&&r[7]==='CNC-Panels/wing-base-front.dxf'));
  const purchased=cards.find(c=>!c.cut);
  assert.ok(!saw.some(r=>r[0]===purchased.part.id)&&!cnc.some(r=>r[0]===purchased.part.id));
  assert.match(routes.find(r=>r[0]===purchased.part.id)[5],/Satın alma/);
  assert.deepEqual(rows(files,'Satin-alma'),[['Set "A"; B','wing-bay-1','2','500,5','']]);
  for(const p of Object.keys(files))assert.ok(!/\.(?:nc|gcode)$/i.test(p));
});
test('shaped sloping panels route to their individual CAD profile and never to rectangular ebatlama',()=>{
  const {cards,parts,plan,spec}=project(shapeStarts.find(s=>s.id==='attic-low-left').create());
  const files=wardrobeProductionFiles(cards,parts,spec,plan);
  const shaped=cards.filter(c=>c.cut&&c.part.type==='outline');
  assert.ok(shaped.length);
  for(const c of shaped){
    assert.ok(!rows(files,'Ebatlama').some(r=>r[0]===c.part.id));
    assert.ok(rows(files,'CNC-isleri').some(r=>r[0]===c.part.id&&r[4]==='Şekilli dış kontur'&&r[7]==='CNC-Panels/'+c.part.id+'-front.dxf'));
  }
});
test('grooves, grain choice and explicit setup counts preserve local datums and guard spreadsheet formulas',()=>{
  const spec={...defaultWardrobe(),backPanel:defaultRearGroove()};
  const {parts,plan,cards}=project(spec);
  const card=cards.find(c=>c.part.id==='base');
  const marked={...card,part:{...card.part,name:'=FORMULA()',grainAxis:'y'},operations:[
    {setup:'front'},{setup:'edge'},{setup:'edge'},{setup:'back'}]};
  const files=wardrobeProductionFiles([marked],parts,spec,plan,[]);
  const [record]=rows(files,'Ebatlama');
  assert.equal(record[2],"'=FORMULA()");assert.equal(record[9],'Y (boy)');
  const cnc=rows(files,'CNC-isleri');
  assert.ok(cnc.some(r=>r[4]==='Arkalık kanalı'));
  assert.deepEqual(cnc.filter(r=>r[4]==='Delik').map(r=>r.slice(5)),[
    ['A','1','CNC-Panels/base-front.dxf'],['B','1','CNC-Panels/base-back.dxf'],['Kenar','2','Machining-setups.csv']
  ]);
});
import {factoryProfileStore,importFactoryProfile} from '../modules/cad/bedroom-factory-profile.mjs';
import {routeForCard} from '../modules/cad/bedroom-factory-route.mjs';
import {factorySupplyCards} from '../modules/cad/bedroom-factory-supply.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

test('saved workshop dispatch goes in the ZIP with per-bore and rebate setup, selected machines, and capacity source',()=>{
  const spec={...defaultWardrobe(),returnWing:defaultReturnWing(),backThicknessMm:8,backPanel:defaultRearRebate(18,8),joinery:'minifix-15',joineryPilotDepth:11,led:true};
  const {parts,cards,plan}=project(spec);
  const store=factoryProfileStore({}),profile=store.create('=Özel atölye');
  const drill=profile.stations.find(s=>s.id==='drill');drill.machine='AES SIRIUS';drill.mode='external';
  const router=profile.stations.find(s=>s.id==='router');router.machine='=Tezgah-A';
  const first=unzipSync(workshopZip(core,parts,spec,'Wardrobe','tr',store.save(profile)));
  const profilePath='Uretim/Fabrika-profili.json',routePath='Uretim/Fabrika-rotasi.csv';
  assert.deepEqual(importFactoryProfile(strFromU8(first[profilePath])),profile);
  const dispatch=rows({[routePath]:Buffer.from(first[routePath]).toString('utf8')},'Fabrika-rotasi');
  const handoffs=rows({'Uretim/Istasyon-teslim.csv':Buffer.from(first['Uretim/Istasyon-teslim.csv']).toString('utf8')},'Istasyon-teslim');
  const drillTop=handoffs.filter(r=>r[4]==='top'&&r[2]==='AES SIRIUS');
  assert.equal(drillTop.length,1);
  assert.equal(drillTop[0][3],'Dış hizmet');
  assert.equal(drillTop[0][8],'Montaj');
  assert.equal(+drillTop[0][11],cards.find(c=>c.part.id==='top').operations.length);
  assert.ok(handoffs.some(r=>r[4]==='top'&&r[9]==='AES SIRIUS'&&r[10]==='Dış hizmet'&&r[2]==="'=Tezgah-A"));
  assert.ok(handoffs.every(r=>r[0]==="'=Özel atölye"));
  const boreRows=dispatch.filter(r=>r[13]==='Delik');
  assert.ok(boreRows.some(r=>r[14].startsWith('Kenar')&&r[15]==='7'&&r[16]==='34'));
  assert.ok(boreRows.some(r=>r[14]==='B'&&r[15]==='15'&&r[16]==='13,5'));
  const top=dispatch.find(r=>r[0]==='top'&&r[13]==='Arkalık lambası');
  assert.deepEqual([top[3],top[6],top[14],top[16],top[17],top[24],top[25]],["'=Tezgah-A","'=Özel atölye",'B','10','8,5','CNC-Panels/top-back.dxf','Kapasite doğrulanmalı']);
  for(const card of cards){
    const holes=dispatch.filter(r=>r[0]===card.part.id&&r[13]==='Delik');
    assert.equal(holes.length,card.operations.length);
    assert.ok(holes.every(r=>r[3]==='AES SIRIUS'&&r[4]==='Dış hizmet'&&r[15]&&r[16]&&r[24]==='Machining-setups.csv'&&r[26]==='https://www.glade-cnc.de/cnc-maschine/sirius.html'));
  }
  assert.ok(dispatch.some(r=>r[0]==='wing-top'&&r[13]==='Arkalık lambası'));
  const bought=cards.find(c=>!c.cut);
  assert.deepEqual(dispatch.filter(r=>r[0]===bought.part.id).map(r=>r[13]),['Hazır parça kabulü','Montaj','Tedarik ve montaj kontrolü','Etiketleme ve paketleme']);
  const display=factorySupplyCards(cards,parts,spec,plan);
  for(const [sku,expected] of [['110-42-25',plan.rearSeamMounts.length],['262.26.034',28],['105-51-04',6],['rail-socket-fixing-screw',12],['warm-led-strip',2],['DL1616',5]]){
    const inventoryCard=display.filter(c=>c.part.code===sku);
    assert.equal(inventoryCard.length,1);assert.equal(inventoryCard[0].quantity,expected);
    const line=dispatch.filter(r=>r[27]===sku);
    assert.deepEqual(line.map(r=>r[13]),['Hazır parça kabulü','Montaj','Tedarik ve montaj kontrolü','Etiketleme ve paketleme']);
    assert.ok(line.every(r=>Number(r[5])===expected&&first[r[24]]&&!r[24].endsWith('.dxf')));
  }
  const rails=display.filter(c=>c.part.id.endsWith('-rail'));
  assert.equal(rails.length,3);assert.ok(rails.every(c=>c.part.code&&!c.purchaseOnly));
  assert.ok(!display.some(c=>c.purchaseOnly&&c.part.code===rails[0].part.code));
  const secondProfile=store.create('Diğer fabrika');
  const second=unzipSync(workshopZip(core,parts,spec,'Wardrobe','tr',secondProfile));
  const secondDispatch=rows({[routePath]:Buffer.from(second[routePath]).toString('utf8')},'Fabrika-rotasi');
  assert.ok(secondDispatch.every(row=>row[3]===''));
  assert.ok(secondDispatch.some(row=>row[28]==='AES SIRIUS'));
  assert.deepEqual(first['Uretim/Ebatlama.csv'],second['Uretim/Ebatlama.csv']);
  const legacy=unzipSync(workshopZip(core,parts,spec,'Wardrobe','tr'));
  assert.ok(!legacy[profilePath]&&!legacy[routePath]);
  assert.deepEqual(legacy['Uretim/CNC-isleri.csv'],first['Uretim/CNC-isleri.csv']);
});

test('shop order supports varying finish datums and cuts shaped pieces before their edges and bores',()=>{
  const {cards}=project(shapeStarts.find(s=>s.id==='attic-low-left').create());
  const shaped=cards.find(c=>c.cut&&c.part.type==='outline'&&c.bands.length);
  assert.ok(shaped);
  const profile=factoryProfileStore({}).getActive();
  [profile.stations[3],profile.stations[4]]=[profile.stations[4],profile.stations[3]];
  const route=routeForCard(shaped,profile).map(s=>s.id);
  assert.ok(!route.includes('saw')&&route.indexOf('router')<route.indexOf('edge'));
  if(route.includes('drill'))assert.ok(route.indexOf('router')<route.indexOf('drill'));
  assert.equal(profile.stations[4].id,'router');
  const straight=project({...defaultWardrobe(),backPanel:defaultRearRebate()});
  const rect=straight.cards.find(c=>c.cut&&c.part.type==='panel'&&c.bands.length&&c.part.rearRebate);
  assert.ok(rect);
  const steps=routeForCard(rect,profile).map(s=>s.id);
  assert.ok(steps.includes('saw')&&steps.indexOf('edge')<steps.indexOf('router'));
});
