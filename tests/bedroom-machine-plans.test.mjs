import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {defaultReturnWing,buildConfiguredWardrobe,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {defaultRearRebate,defaultRearGroove} from '../modules/cad/bedroom-rebate.mjs';
import {shapeStarts} from '../modules/cad/bedroom-shape-starts.mjs';
import {wardrobeShopPlan} from '../modules/cad/bedroom-shop-plan.mjs';
import {factoryProfileStore} from '../modules/cad/bedroom-factory-profile.mjs';
import {factorySupplyCards} from '../modules/cad/bedroom-factory-supply.mjs';
import {routeForCard,stationJobs} from '../modules/cad/bedroom-factory-route.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

const root='Uretim/Istasyonlar/';
const mm=value=>Number(value.replace(',','.'));
function exportPlan(spec,configure=()=>{}){
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  const profile=factoryProfileStore({}).create('=Örnek / ورشة');
  configure(profile,parts);
  const cards=factorySupplyCards(wardrobeShopPlan(core,parts,spec,plan.joints),parts,spec,plan);
  const zip=unzipSync(workshopZip(core,parts,spec,'Wardrobe','tr',profile));
  const read=file=>strFromU8(zip[root+file]);
  const manifest=id=>JSON.parse(read(id+'/manifest.json'));
  function csv(path){
    const [header,...rows]=read(path+'.csv').trim().split('\r\n').map(line=>line.slice(1,-1).split('";"').map(cell=>cell.replaceAll('""','"')));
    return rows.map(row=>{
      assert.equal(row.length,header.length,path);
      return Object.fromEntries(header.map((key,i)=>[key,row[i]]));
    });
  }
  return {cards,profile,zip,read,manifest,csv};
}

test('straight wardrobe dispatch keeps station folders stable, assignments separate from candidates and registered groove offsets intact',()=>{
  const spec={...defaultWardrobe(),backPanel:defaultRearGroove()};
  const {csv,manifest,zip,cards}=exportPlan(spec,(profile,parts)=>{
    Object.assign(profile.stations.find(s=>s.id==='router'),{mode:'external',machine:'@Usta/../ورشة'});
    parts.find(p=>p.id==='base').grainAxis='x';
  });
  assert.ok(Object.keys(zip).every(path=>!path.includes('..')&&!path.includes('Usta')&&!/\.(nc|gcode)$/i.test(path)));
  const saw=csv('saw/Islemler').find(r=>r['Parça ID']==='base');
  assert.equal(saw['Damar yönü'],'X (en)');
  assert.equal(saw['Makine / tezgâh'],'');
  assert.ok(saw['Önerilen makine (atanmamış)']);
  assert.equal(manifest('saw').assignment,'pending');
  assert.equal(manifest('saw').assignedMachineOrVendor,null);
  const vendor=manifest('router');
  assert.equal(vendor.mode,'external');
  assert.equal(vendor.assignedMachineOrVendor,'@Usta/../ورشة');
  assert.equal(vendor.capacityByBatch.unverified,vendor.batches);
  const jobs=csv('router/Islemler');
  assert.ok(jobs.every(r=>r['Makine / tezgâh']==="'@Usta/../ورشة"&&r['Atölye']==="'=Örnek / ورشة"&&!r['Önerilen makine (atanmamış)']));
  const reverse=jobs.find(r=>r['Parça ID']==='upright-4');
  assert.equal(reverse['Kaynak dosya'],'CNC-Panels/upright-4-back.dxf');
  assert.equal(reverse['Bağlama tablosu (ZIP kökü)'],'Rear-groove-setups.csv');
  assert.deepEqual(['Arka pay (mm)','Bağlama X min (mm)','Bağlama X max (mm)'].map(key=>mm(reverse[key])),[10,10,15]);
  const edge=csv('edge/Islemler').find(r=>r['Parça ID']==='base'&&r['CAD kenarı']==='side:0');
  assert.equal(mm(edge['Yerel başlangıç X (mm)']),0);
  assert.equal(mm(edge['Yerel bitiş X (mm)']),cards.find(c=>c.part.id==='base').width);
  assert.equal(edge['Bant boyu (mm)'],edge['Yerel bitiş X (mm)']);
});

test('return wing station manifests balance physical pieces and operations, including supply, stopped recesses and separate bore frames',()=>{
  const spec={...defaultWardrobe(),returnWing:defaultReturnWing(),backThicknessMm:8,backPanel:defaultRearRebate(18,8),
    joinery:'minifix-15',joineryPilotDepth:11,led:true};
  const {cards,profile,zip,read,manifest,csv}=exportPlan(spec,profile=>{
    profile.stations.find(s=>s.id==='drill').machine='AES SIRIUS';
    [profile.stations[2],profile.stations[4]]=[profile.stations[4],profile.stations[2]];
  });
  const overview=csv('Plan');
  assert.deepEqual(overview.map(r=>r['İstasyon dosyası (ZIP kökü)']),profile.stations.map(s=>root+s.id+'/manifest.json'));
  for(const {id} of profile.stations){
    const expected=cards.filter(c=>routeForCard(c,profile).some(s=>s.id===id));
    const m=manifest(id),parts=csv(id+'/Parcalar'),jobs=csv(id+'/Islemler');
    assert.ok(m.requiresShopReview);
    assert.equal(m.batches,expected.length);
    assert.equal(m.pieces,expected.reduce((sum,c)=>sum+c.quantity,0));
    assert.equal(m.operations,expected.reduce((sum,c)=>sum+c.quantity*stationJobs(id,c).length,0));
    assert.deepEqual(parts.map(r=>r['Parça ID']),expected.map(c=>c.part.id));
    assert.deepEqual(jobs.map(r=>r['Parça ID']),expected.flatMap(c=>stationJobs(id,c).map(()=>c.part.id)));
    for(const file of [...m.files,...m.referencesFromZipRoot])assert.ok(zip[file],file);
    assert.match(read(id+'/OKU-TR-AR.txt'),/Parça.*عدد القطع/);
    for(const [i,c] of expected.entries()){
      if(!c.cut)continue;
      const row=parts[i];
      assert.deepEqual(['Bitmiş en X (mm)','Bitmiş boy Y (mm)','Kalınlık veya profil boyu (mm)'].map(key=>mm(row[key])),
        [c.width,c.height,c.part.thickness].map(v=>Number(v.toFixed(6))));
      assert.equal(row.Duvar,c.run==='return'?'Dönüş':'Ana');
    }
  }
  const recess=csv('router/Islemler').find(r=>r['Parça ID']==='wing-top');
  assert.equal(recess['Kaynak dosya'],'CNC-Panels/wing-top-back.dxf');
  assert.deepEqual(['Yerel başlangıçta kalan pay (mm)','Yerel bitişte kalan pay (mm)','Frezeleme eni (mm)','İşleme derinliği (mm)']
    .map(key=>mm(recess[key])),[8,8,8.5,10]);
  const bores=csv('drill/Islemler');
  assert.ok(bores.some(r=>r['Yüz DXF (ZIP kökü)'].endsWith('-back.dxf')));
  assert.ok(bores.some(r=>r['Bağlama / kenar'].startsWith('Kenar')&&!r['Yüz DXF (ZIP kökü)']));
  const operations=cards.flatMap(c=>c.operations);
  for(const [index,row] of bores.entries()){
    const op=operations[index];
    assert.equal(row['Makine / tezgâh'],'AES SIRIUS');
    assert.deepEqual(['Giriş X (mm)','Giriş Y (mm)','Giriş Z (mm)','İç eksen X','İç eksen Y','İç eksen Z','Delik çapı (mm)','İşleme derinliği (mm)']
      .map(key=>mm(row[key])),[...op.entry,...op.axis,op.diameter,op.depth].map(v=>Number(v.toFixed(6))));
  }
});

test('shaped panels skip the saw, and stations with no applicable operations do not get work folders',()=>{
  const {cards,csv}=exportPlan(shapeStarts.find(s=>s.id==='attic-low-left').create());
  const shaped=cards.find(c=>c.cut&&c.part.type==='outline');
  assert.ok(!csv('saw/Parcalar').some(row=>row['Parça ID']===shaped.part.id));
  assert.ok(csv('router/Islemler').some(row=>row['Parça ID']===shaped.part.id&&row['İşlem']==='Şekilli dış kontur'));
  const plain=exportPlan({...defaultWardrobe(),back:false,backPanel:undefined});
  assert.ok(!Object.keys(plain.zip).some(path=>path.startsWith(root+'router/')));
  assert.ok(!plain.csv('Plan').some(row=>row['İstasyon dosyası (ZIP kökü)'].includes('/router/')));
});

test('a saved saw with a short table flags oversized batches without silently changing the assignment',()=>{
  const {csv,manifest}=exportPlan({...defaultWardrobe(),width:3100},profile=>{
    profile.stations.find(s=>s.id==='saw').machine='Turanlar T-PE 433 · 2800 mm';
  });
  const flagged=csv('saw/Parcalar').filter(r=>r['Ölçü kontrolü']==='Katalog sınırı dışında');
  assert.ok(flagged.some(r=>r['Parça ID']==='base'&&r['Kontrol nedeni']==='Çalışma alanı'));
  assert.equal(manifest('saw').capacityByBatch.outside,flagged.length);
  const summary=csv('Plan').find(r=>r['İstasyon']==='Ebatlama');
  assert.equal(Number(summary['Katalog dışı parti']),flagged.length);
  assert.equal(summary['Atanan makine / yüklenici'],'Turanlar T-PE 433 · 2800 mm');
  assert.ok(csv('saw/Islemler').every(r=>!r['Önerilen makine (atanmamış)']));
});
