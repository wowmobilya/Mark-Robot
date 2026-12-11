import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {defaultWardrobe,wardrobeLiftSite} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe} from '../modules/cad/bedroom-corner.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {strFromU8,unzipSync} from '../vendor/fflate/0.8.4/browser.mjs';

const fixedBay={weight:1,shelves:0,drawers:0,doors:0,rail:true};
const liftBay={...fixedBay,railAccessory:'starax-6014-g'};
const cabinet=(overrides={})=>({...defaultWardrobe(),width:1000,bays:[{...liftBay}],...overrides});
function workshop(spec){
  const parts=buildConfiguredWardrobe(spec);
  const files=unzipSync(workshopZip(core,parts,spec,'Lift'));
  const read=name=>files[name]?strFromU8(files[name]):null;
  const orders=JSON.parse(read('Purchased-accessories.json'))??[];
  return {parts,files,orders,read};
}

test('S-6014-G installation tests actual clear opening at both width boundaries and reserves 25 mm over the kit',()=>{
  for(const [width,height,expected] of [
    [885,961,'width'],[886,961,null],[1186,961,null],[1187,961,'width'],[886,960,'height']
  ]){
    const spec=cabinet({width,height});
    const site=wardrobeLiftSite(spec,0),parts=buildConfiguredWardrobe(spec);
    assert.equal(site.width,width-36);
    assert.equal(site.height,height-36);
    assert.equal(site.reason,expected);
    const installed=parts.find(p=>p.id==='bay-1-starax-lift');
    assert.equal(Boolean(installed),expected===null);
    if(installed){
      assert.equal(installed.pose.origin[2],18);
      assert.equal(height-18-installed.pose.origin[2]-installed.thickness,25);
    }
  }
  assert.equal(wardrobeLiftSite(cabinet({depth:326}),0).ok,true,'320 clear depth behind 6 mm backing');
  assert.equal(wardrobeLiftSite(cabinet({depth:325}),0).reason,'depth');
  assert.equal(wardrobeLiftSite(cabinet({bays:[{...liftBay,led:true,ledMounts:['left']}]}),0).reason,'side-light');
});

test('resizing an already selected lift keeps the choice but sends only a review for that accessory until it fits again',()=>{
  const spec=cabinet();
  assert.ok(workshop(spec).orders.some(o=>o.item==='S-6014-G'));
  spec.width=885;
  const {orders,read,parts}=workshop(spec);
  assert.deepEqual(orders,[]);
  assert.ok(!parts.some(p=>p.id.endsWith('-starax-lift')||p.id.endsWith('-rail')));
  const [review,...other]=JSON.parse(read('STARAX-lift-review.json'));
  assert.deepEqual(other,[]);
  assert.equal(review.requested,'S-6014-G');
  assert.deepEqual([review.run,review.bay,review.reason,review.ordered,review.clearWidthMm],['main',1,'width',false,849]);
  const restored=parseWardrobeDesign(read('Wardrobe.markwardrobe.json'));
  assert.equal(restored.bays[0].railAccessory,'starax-6014-g');
  restored.width=886;
  const valid=workshop(restored);
  assert.equal(valid.read('STARAX-lift-review.json'),null);
  assert.deepEqual(valid.orders.map(o=>o.item),['S-6014-G']);
});

test('corner workshop buys one entire return kit and ordinary rail sockets and screws only for the fixed rail',()=>{
  const spec=cabinet({bays:[{...fixedBay}],returnWing:{width:1186,bays:[{...liftBay}]}});
  const {parts,files,read,orders}=workshop(spec);
  const id='wing-bay-1-starax-lift',kit=parts.find(p=>p.id===id);
  assert.equal(kit.fabrication,false);
  assert.equal(kit.wardrobeRun,'return');
  assert.deepEqual(kit.pose.rotation,[0,0,-90]);
  const [order]=orders.filter(o=>o.item==='S-6014-G');
  assert.equal(orders.filter(o=>o.item==='S-6014-G').length,1);
  assert.deepEqual([order.run,order.partId,order.bay,order.quantity,order.sheetCut,order.nominalWidthMm],['return',id,1,1,false,1150]);
  assert.equal(order.retailerSku,'STMS.6014.G');
  assert.equal(order.barcode,'8699415511816');
  assert.match(order.instructions,/starax\.com\.tr.*\.pdf$/);
  const fixed=orders.filter(o=>o.partId==='bay-1-rail');
  assert.deepEqual(fixed.map(o=>o.quantity).sort((a,b)=>a-b),[1,2,4]);
  assert.equal(fixed.find(o=>o.item==='hanging-rail').quantity,1);
  assert.equal(fixed.find(o=>o.item==='rail-socket-fixing-screw').quantity,4);
  assert.equal(orders.filter(o=>o.partId===id).length,1);
  assert.ok(!Object.keys(files).some(key=>key.startsWith('CNC-Panels/')&&key.includes('starax')));
  assert.match(read('Parts.csv').split(/\r?\n/).find(r=>r.startsWith('"'+id+'"')),/"false"$/);
  assert.match(read('Panel-workcards.csv').split(/\r?\n/).find(r=>r.startsWith('"'+id+'"')),/"supply"/);
  assert.deepEqual(parseWardrobeDesign(read('Wardrobe.markwardrobe.json')),spec);
});

test('native design persists independent rod choices on primary and return and accepts earlier fixed-rail designs',()=>{
  const spec=cabinet({returnWing:{width:1000,bays:[{...fixedBay}]}});
  const saved=serializeWardrobeDesign(spec);
  assert.deepEqual(parseWardrobeDesign(saved),spec);
  assert.equal(parseWardrobeDesign(saved).returnWing.bays[0].railAccessory,undefined);
  const legacy=cabinet({bays:[{...fixedBay}]});
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(legacy)),legacy);
  const invalid=JSON.parse(saved);
  invalid.spec.bays[0].railAccessory='arbitrary-lift';
  assert.throws(()=>parseWardrobeDesign(JSON.stringify(invalid)));
});
