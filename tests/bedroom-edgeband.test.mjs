import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {endSetback} from '../modules/cad/bedroom-end-angle.mjs';
import {wardrobeEdgeBands,wardrobeEdgeBandCsv} from '../modules/cad/bedroom-edgeband.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';
import {supplierFinishes} from '../modules/cad/bedroom-suppliers.mjs';

test('uses the actual tapered cut contour, multiplies copies and reports net metres',()=>{
  const spec={...defaultWardrobe(),width:620,depth:480,endAngle:'right',bays:[{shelves:3,rail:false,doors:0,drawers:0,weight:1}]};
  const base=buildWardrobe(spec).find(p=>p.id==='base');base.quantity=2;
  const edges=wardrobeEdgeBands(core,[base],spec);
  const front=edges.find(e=>e.side==='front');
  assert.equal(front.index,0);
  assert.ok(Math.abs(front.length-Math.hypot(spec.width,endSetback(spec)))<1e-8);
  assert.deepEqual(edges.map(e=>e.side),['front','left end','right end']);
  assert.match(wardrobeEdgeBandCsv(core,[base],spec),new RegExp((edges.reduce((s,e)=>s+e.length,0)*2/1000).toFixed(5)));
});

test('bands open drawer rims and doors; excludes raw MDF, glazing, concealed supports and backing',()=>{
  const spec={...defaultWardrobe(),baseStyle:'recessed'},decor=Object.keys(supplierFinishes)[0];
  spec.bays[0].leafMaterials=['smoked-glass'];spec.exteriorFinish=decor;
  const parts=buildWardrobe(spec,'tr'),edges=wardrobeEdgeBands(core,parts,spec);
  assert.ok(edges.some(e=>e.finish===decor));
  assert.equal(edges.filter(e=>e.id==='bay-2-door-1').length,4);
  assert.equal(edges.filter(e=>e.id==='bay-2-drawer-1-side-1')[0].side,'top rim');
  assert.ok(edges.every(e=>!['bay-1-door-1','back','plinth-support-1','bay-2-drawer-1-bottom'].includes(e.id)));
  assert.equal(wardrobeEdgeBands(core,buildWardrobe({...spec,boardStock:'raw-mdf'}),spec).length,0);
});

test('takeoff includes both runs without internal corner ends and exports workshop CSV',()=>{
  const spec={...defaultWardrobe(),returnWing:defaultReturnWing(),back:false};
  const parts=buildConfiguredWardrobe(spec),edges=wardrobeEdgeBands(core,parts,spec);
  assert.deepEqual(edges.filter(e=>e.id==='top').map(e=>e.side),['front','left end','rear']);
  assert.deepEqual(edges.filter(e=>e.id==='wing-top').map(e=>e.side),['front','right end','rear']);
  assert.ok(edges.some(e=>e.id==='wing-upright-1'&&e.side==='rear'));
  const files=unzipSync(workshopZip(core,parts,spec,'Corner'));
  assert.ok(strFromU8(files['Edge-banding.csv']).includes('"subtotal"'));
  assert.ok(strFromU8(files['Edge-banding-notes.txt']).includes('romabant.com'));
});

test('pitched top between jambs uses its true length, jambs expose their top and cleats their lower slope',()=>{
  const spec={...defaultWardrobe(),width:1600,atticRoof:{lowSide:'left',lowHeight:1350},bays:[{shelves:2,rail:false,doors:0,drawers:0,weight:1}]};
  const parts=buildWardrobe(spec),edges=wardrobeEdgeBands(core,parts,spec);
  const top=edges.filter(e=>e.id==='top');assert.equal(top.length,1);
  assert.ok(top[0].length>spec.width);assert.equal(top[0].length,parts.find(p=>p.id==='top').width);
  assert.ok(edges.some(e=>e.id==='upright-1'&&e.side==='top'));
  assert.ok(edges.some(e=>e.id==='bay-1-roof-cleat-1'&&e.length>1500&&e.index===0));
});
