import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeGalleryEntries,wardrobeGallerySpec,wardrobeCatalogModels} from '../modules/cad/bedroom-showroom.mjs';
import {buildConfiguredWardrobeRuns,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {buildWardrobe,wardrobeLightMounts} from '../modules/cad/bedroom-wardrobe.mjs';
import {resolveWardrobeFittings} from '../modules/cad/bedroom-fitting-assist.mjs';
import {wardrobeSupply} from '../modules/cad/bedroom-factory-supply.mjs';
import {measureBay} from '../modules/cad/bedroom-layout-assist.mjs';

const catalogue=wardrobeGalleryEntries(wardrobeCatalogModels('ar'));
const model=id=>wardrobeGallerySpec(catalogue.find(entry=>entry.id===id));
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);

test('drawer reveals above and below a bank do not hide genuine short openings',()=>{
  for(const entry of catalogue){
    const spec=wardrobeGallerySpec(entry),{localParts}=buildConfiguredWardrobeRuns(spec);
    for(const [side,run] of [['main',spec],['return',spec.returnWing]]){
      if(!run)continue;
      run.bays.forEach((_,i)=>{
        const {tight}=measureBay(run,localParts[side],i);
        assert.ok(tight.every(gap=>gap>4),entry.id+' '+side+' '+i);
      });
    }
  }
  const spec=model('riwaq');
  assert.deepEqual(measureBay(spec,buildWardrobe(spec),1).tight,[154]);
});

test('cabinet LED selections clear cubby dividers and roof cleats across the catalogue',()=>{
  let splitCount=0,roofCount=0;
  for(const entry of catalogue){
    const design=wardrobeGallerySpec(entry);
    for(const run of [design,design.returnWing]){
      for(const bay of run?.bays??[]){
        bay.led=true;
        bay.ledMounts=['top',...Array.from({length:bay.shelves},(_,i)=>'shelf-'+(i+1))];
      }
    }
    const spec=resolveWardrobeFittings({shelfConstruction:'auto',...design});
    const {localParts,parts}=buildConfiguredWardrobeRuns(spec);
    const plan=buildConfiguredHardware(spec,parts);
    assert.deepEqual(plan.issues,[],entry.id);
    const order=wardrobeSupply(parts,spec,plan).purchased;
    for(const [side,run] of [['main',spec],['return',spec.returnWing]]){
      if(!run)continue;
      const boards=localParts[side],top=boards.find(p=>p.id==='top'),lights=top.previewLedFixtures;
      const ordered=order.filter(p=>p.run===side&&p.item==='led-aluminium-profile');
      assert.deepEqual(ordered.flatMap(p=>p.strips.map(s=>s.nominalLengthMm)).sort(),
        lights.map(f=>Math.round(f.length)).sort(),entry.id);
      run.bays.forEach((bay,i)=>{
        const options=wardrobeLightMounts(boards,i);
        for(const key of bay.ledMounts){
          const selected=lights.filter(f=>f.bay===i&&f.key===key);
          assert.ok(selected.length>0,entry.id+' '+key);
          near(options.find(m=>m.key===key).length,selected.reduce((total,f)=>total+f.length,0));
          for(const fixture of selected){
            const host=boards.find(p=>p.id===fixture.host);
            assert.ok(host.previewMountedLights.includes(fixture));
            assert.ok(fixture.length>=40);
          }
        }
      });
      for(const support of boards){
        const [x,,z]=support.pose.origin;
        if(support.id.includes('-cubby-divider-')){
          const pair=lights.filter(f=>Math.abs(f.center[2]+2-z-support.height)<.001&&
            f.host.startsWith(support.id.split('cubby-divider-')[0]));
          assert.equal(pair.length,2,entry.id+' '+support.id);
          near(pair[0].center[0]+pair[0].length/2,x-1);
          near(pair[1].center[0]-pair[1].length/2,x+support.thickness+1);
          splitCount++;
        }else if(top.pose.rotation[0]&&support.id.includes('-roof-cleat-')){
          for(const f of lights.filter(f=>f.key==='top')){
            assert.ok(f.center[0]+f.length/2<=x-.999||f.center[0]-f.length/2>=x+support.thickness+.999,entry.id);
          }
          roofCount++;
        }
      }
    }
  }
  assert.ok(splitCount>0&&roofCount>0);
});
