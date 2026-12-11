import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {wardrobeAssemblyOrder,assemblyOrderText} from '../modules/cad/bedroom-assembly-order.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {shapeStarts} from '../modules/cad/bedroom-shape-starts.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

const bay=overrides=>({weight:1,shelves:0,drawers:0,doors:0,rail:false,...overrides});
const cabinet=bays=>({...defaultWardrobe(),width:1000,height:2200,depth:600,bays});
function guide(spec,lang='en'){
  const parts=buildConfiguredWardrobe(spec,lang),plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  return {parts,plan,rows:wardrobeAssemblyOrder(parts,spec,plan,lang)};
}
test('empty open bay in five languages emits only the actual frame steps and the same downloadable text',()=>{
  const spec={...cabinet([bay()]),back:false};
  const languages=new Set();
  for(const lang of ['en','ar','tr','fr','ru']){
    const {parts,rows}=guide(spec,lang);
    assert.deepEqual(rows.map(r=>r.key),['body','square']);
    const text=assemblyOrderText(rows);
    assert.equal(strFromU8(unzipSync(workshopZip(core,parts,spec,'Assembly',lang))['Assembly-order.txt']),text);
    languages.add(text);
  }
  assert.equal(languages.size,5);
});
test('corner sequence uses scoped actual supports, sockets, lighting and frame fixings without cross-counting',()=>{
  const spec={...cabinet([bay({shelves:1,rail:true,railSocket:'hafele-803-05-640',led:true,ledTemperature:4000,
    shelfConstruction:'movable',hardware:{shelfSupport:'ayder-a1810-white'}})]),joinery:'zikon-808'};
  spec.returnWing={width:900,bays:[bay({shelves:2,shelfConstruction:'fixed'})]};
  const {parts,plan,rows}=guide(spec);
  const row=key=>rows.find(r=>r.key===key);
  assert.match(row('movable').body,/4 × A1810/);assert.equal(row('movable-return'),undefined);
  assert.match(row('body-return').body,/2 × fixed shelves/);
  assert.match(row('body-return').body,/plastic sleeves/);
  for(const [key,run] of [['body','main'],['body-return','return']]){
    assert.ok(row(key).body.startsWith(plan.joints.filter(j=>j.run===run).length+' × cam joints'));
  }
  assert.match(row('rail').body,/2 × 803.05.640/);assert.equal(row('rail-return'),undefined);
  assert.equal(row('lift'),undefined);assert.equal(row('drawers'),undefined);
  assert.ok(row('light').body.includes(parts.find(p=>p.id==='top').previewLedFixtures.length+' × 4000 K'));
  assert.ok(rows.indexOf(row('corner'))>rows.indexOf(row('square-return')));
  assert.ok(rows.indexOf(row('corner'))<rows.indexOf(row('rail')));
});
test('separates unsupported lift, manually assigned hardware, and valid runner pairs',()=>{
  const narrow=cabinet([bay({rail:true,railAccessory:'starax-6014-g'})]);narrow.width=690;
  const rejected=guide(narrow).rows.map(r=>r.key);
  assert.ok(rejected.includes('liftReview'));assert.ok(!rejected.includes('lift')&&!rejected.includes('rail'));
  const fitted=cabinet([bay({drawers:2,hardware:{runner:'samet-so-class-46-400'}})]);
  assert.match(guide(fitted).rows.find(r=>r.key==='drawers').body,/2 × \d+/);
  delete fitted.bays[0].hardware;
  assert.match(guide(fitted).rows.find(r=>r.key==='drawers').body,/unassigned drawer/);
  const hinged={...cabinet([bay({doors:1,hardware:{hinge:'blum-clip-110-inserta'}})]),width:600};
  const {plan,rows}=guide(hinged);
  const hingeCount=plan.operations.filter(op=>op.role==='hinge-cup').length;
  assert.ok(hingeCount>0);assert.ok(rows.find(r=>r.key==='doors').body.includes(hingeCount+' × hinges'));
  const lift=cabinet([bay({rail:true,railAccessory:'starax-6014-g'})]);
  const liftRows=guide(lift).rows;
  assert.match(liftRows.find(r=>r.key==='lift').body,/1 × S-6014-G/);assert.ok(!liftRows.some(r=>r.key==='rail'));
});
test('sloped ceiling requires an on-site template first; conflicting drilling cannot produce install steps',()=>{
  const spec=shapeStarts.find(e=>e.id==='attic-low-left').create();
  const {parts,plan,rows}=guide(spec);
  assert.equal(rows[0].key,'roof');assert.match(rows[0].body,/on site/);
  assert.deepEqual(wardrobeAssemblyOrder(parts,spec,{...plan,issues:[{code:'drillConflict'}]}).map(r=>r.key),['review']);
});
