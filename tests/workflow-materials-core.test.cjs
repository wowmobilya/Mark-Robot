'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../workflow-materials-core.js');
const catalog = [{id:'fabric',label:'Fabric',unit:'m',unitPrice:100}];
const line = (lineId,productId,quantity) => ({lineId,productId,variantKey:'base',quantity,unit:'pc',label:'Model'});
const recipe = (productId,quantity,opts={}) => ({
  workspaceId:'w',productId,variantKey:'base',revision:1,yieldQuantity:'1',yieldUnit:'pc',
  components:[{id:'local-row',catalogId:'fabric',label:'Fabric',quantity,unit:'m',unitPrice:10}],...opts
});
const order = (opts={}) => ({workspaceId:'w',sourceKind:'manual',sourceId:'request-A',sourceRevision:1,
  lines:[line('A',7,'2'),line('B','7','1')],recipes:[recipe(7,'6.5'),recipe('7','8')],catalog,...opts});
const snap = options => core.snapshotOrder(order(options));
const codes = snapshot => snapshot.unresolved.map(row => row.code);

test('typed A/B models combine 2 × 6.5 m + 1 × 8 m = 21 m with per-model and order traceability', () => {
  const result = snap();
  assert.deepEqual(result.unresolved,[]);
  assert.deepEqual(result.requirements.map(row => [row.lineId,row.productId,row.quantity]),[['A',7,'13'],['B','7','8']]);
  const aggregate = core.aggregateOrders([result,result]);
  assert.equal(aggregate.availability,'unknown');
  assert.deepEqual(aggregate.totals.map(row => [row.catalogId,row.unit,row.quantity]),[['fabric','m','21']]);
  assert.deepEqual(aggregate.totals[0].sources.map(row => row.lineId),['A','B']);
  assert.ok(!JSON.stringify([result,aggregate]).includes('unitPrice'));
});

test('uses exact decimal strings and rounds only a nonterminating line-component requirement upward at 6 places', () => {
  const quantities = [
    ['0.3','0.1','1','0.03'],['1','1','3','0.333334'],
    ['999999999999999999','0.000001','1','999999999999.999999'],
    ['0.000001','0.000001','1','0.000001']
  ];
  for (const [planned,component,yieldQuantity,expected] of quantities) {
    const result=snap({lines:[line('A',7,planned)],recipes:[recipe(7,component,{yieldQuantity})]});
    assert.equal(result.requirements[0].quantity,expected);
  }
  for (const value of [0.1,'0','1e-2','0.0000001','1000000000000000000','-1']) {
    assert.equal(core.validateRecipe(recipe(7,value),catalog).ok,false);
  }
});

test('acceptance checks catalog attachment, exact units, stable distinct component identities and yields', () => {
  assert.equal(core.validateRecipe(recipe(7,'1'),catalog).ok,true);
  for (const change of [
    r=>{r.yieldQuantity='';},r=>{r.components[0].catalogId='';},r=>{r.components[0].unit='cm';},
    r=>{r.components.push({...r.components[0]});},r=>{r.components[0].catalogId=r.components[0].id;},
    r=>{r.variantKey='';},r=>{r.components=[];}
  ]) {
    const input=recipe(7,'1');
    change(input);
    assert.equal(core.validateRecipe(input,catalog).ok,false);
    const result=snap({lines:[line('A',7,'1')],recipes:[input]});
    assert.ok(result.unresolved.length);
    assert.deepEqual(result.requirements,[]);
  }
  assert.equal(core.validateRecipe(recipe(7,'1'),[...catalog,...catalog]).ok,false);
});

test('exact variants, scoped versions, overrides and price-free detached historical snapshots', () => {
  const data=order(), original=data.recipes[0], override=recipe(7,'2');
  override.components[0].secret='private';
  data.lines.push({...line('C',7,'1'),variantKey:'red'});
  data.recipes.push(recipe(7,'3',{variantKey:'red'}),recipe(7,'999',{workspaceId:'other',revision:10}));
  data.overrides=[{lineId:'A',recipe:override}];
  const result=core.snapshotOrder(data);
  assert.deepEqual(result.requirements.map(r=>r.quantity),['4','8','3']);
  assert.equal(result.lines[0].override,true);
  assert.ok(!JSON.stringify(result).includes('private'));
  original.components[0].quantity='99';
  override.components[0].quantity='99';
  data.recipes.push(recipe('7','90',{revision:2}));
  assert.equal(result.lines[0].recipe.components[0].quantity,'2');
  assert.equal(result.lines[1].recipe.revision,1);
  assert.equal(core.aggregateOrders([result]).totals[0].quantity,'15');
  assert.equal(core.snapshotOrder(data).lines[1].recipe.revision,2);
});

test('partial mapping stays visible; same display material with incompatible units never merges', () => {
  const a=snap();
  const alternate=recipe(7,'1');
  alternate.components[0].unit='roll';
  alternate.components.push({id:'unlinked',catalogId:null,label:'Fabric',quantity:'6',unit:'roll'});
  const b=snap({sourceId:'request-B',lines:[line('X',7,'4')],recipes:[alternate],catalog:[{id:'fabric',unit:'roll',label:'Fabric'}]});
  assert.deepEqual(b.requirements.map(r=>r.quantity),['4']);
  assert.ok(b.unresolved.some(r => r.lineId==='X' && r.componentId==='unlinked'));
  const total=core.aggregateOrders([a,b]);
  assert.deepEqual(total.totals.map(r=>[r.unit,r.quantity]),[['m','21'],['roll','4']]);
  assert.ok(total.unresolved.some(r => r.sourceId==='request-B'));
});

test('conflicting duplicate identities are visible and excluded, newer revisions replace superseded demand', () => {
  const repeated=snap({lines:[line('A',7,'1'),line('A','7','2')]});
  assert.ok(codes(repeated).includes('DUPLICATE_LINE'));
  assert.deepEqual(repeated.requirements,[]);
  const ambiguous=snap({recipes:[recipe(7,'3'),recipe(7,'9')]});
  assert.ok(codes(ambiguous).includes('AMBIGUOUS_RECIPE'));
  assert.equal(ambiguous.requirements.length,0);
  const a=snap(), b=snap({lines:[line('A',7,'3')]});
  assert.deepEqual(core.aggregateOrders([a,b]).totals,[]);
  assert.ok(codes(core.aggregateOrders([a,b])).includes('SOURCE_REVISION_CONFLICT'));
  const newer=snap({sourceRevision:2,lines:[line('A',7,'4')]});
  assert.equal(core.aggregateOrders([newer,a,b,newer]).totals[0].quantity,'26');
  assert.throws(()=>core.aggregateOrders([a,snap({workspaceId:'other'})]),/MIXED_WORKSPACES/);
  assert.deepEqual(core.aggregateOrders([snap({lines:[]})]).totals,[]);
});

test('costing is only a price-free seed: a local row ID never becomes a catalog link; confirmation is required', () => {
  const product={id:7,costing:{materials:[{id:'fabric',name:'Legacy',unit:'m',quantity:6.5,unitPrice:90}]}};
  const draft=core.seedRecipe(product);
  assert.equal(draft.components[0].id,'fabric');
  assert.equal(draft.components[0].catalogId,null);
  assert.equal(draft.components[0].quantity,'6.5');
  assert.ok(!JSON.stringify(draft).includes('unitPrice'));
  assert.equal(core.validateRecipe(draft,catalog).ok,false);
});

test('browser and Edge copies run identical decimal calculations without a DOM', () => {
  const source=fs.readFileSync(require.resolve('../workflow-materials-core.js'),'utf8');
  assert.equal(fs.readFileSync(require.resolve('../supabase/functions/wow-cloud/workflow-materials-core.js'),'utf8'),source);
  const browser={};
  vm.runInNewContext(source,browser);
  assert.deepEqual(JSON.parse(JSON.stringify(browser.WowWorkflowMaterialsCore.snapshotOrder(order()))),snap());
});

test('malformed persisted components and repeated activations cannot inflate a selected total', () => {
  let result=snap();
  result.requirements.push({...result.requirements[0],quantity:'200'});
  let aggregate=core.aggregateOrders([result]);
  assert.equal(aggregate.totals[0].quantity,'8');
  assert.ok(codes(aggregate).includes('DUPLICATE_REQUIREMENT'));
  result=snap();
  result.requirements[0].quantity='1.0000001';
  aggregate=core.aggregateOrders([result]);
  assert.equal(aggregate.totals[0].quantity,'8');
  assert.ok(codes(aggregate).includes('INVALID_REQUIREMENT'));
});

test('source identifiers keep their types, snapshot identity survives JSON key order, and failed links never contribute demand', () => {
  const a=snap({sourceId:7});
  const b={...a,sourceId:'7'};
  const reordered=Object.fromEntries(Object.entries(a).reverse());
  assert.equal(core.aggregateOrders([a,b,reordered]).totals[0].quantity,'42');
  const mismatch=snap({lines:[{...line('A',7,'1'),unit:'pair'}]});
  assert.deepEqual(mismatch.requirements,[]);
  assert.ok(codes(mismatch).includes('INCOMPATIBLE_YIELD_UNIT'));
  const invalidOverride=snap({overrides:[{lineId:'A',recipe:recipe('7','10')}]});
  assert.ok(codes(invalidOverride).includes('OVERRIDE_MISMATCH'));
  assert.equal(invalidOverride.requirements.length,1);
  const ambiguous=snap({catalog:[...catalog,...catalog]});
  assert.ok(codes(ambiguous).includes('AMBIGUOUS_CATALOG_LINK'));
  assert.deepEqual(ambiguous.requirements,[]);
});

test('opaque business record IDs follow the cloud UTF-16 bounds while malformed sources stay unresolved',()=>{
  const exact=' '+'😀'.repeat(89)+' ';
  for(const id of [exact,' 7 ','7',7,Number.MAX_SAFE_INTEGER])assert.equal(core.isRecordId(id),true);
  for(const id of [exact+'x','A\nB','',null,{},1.25,Number.MAX_SAFE_INTEGER+1])assert.equal(core.isRecordId(id),false);
  const valid=snap({sourceId:exact,lines:[line('A',exact,'2')],recipes:[recipe(exact,'6.5')]});
  const bad={...valid,sourceId:exact+'x',requirements:[{unexpected:'private'}]};
  const broken={...valid,sourceId:'bad-packet',requirements:null};
  const report=core.aggregateOrders([bad,valid,broken]);
  assert.equal(report.totals.length,1);assert.equal(report.totals[0].quantity,'13');
  assert.equal(report.totals[0].sources[0].sourceId,exact);assert.equal(report.totals[0].sources[0].productId,exact);
  assert.deepEqual(report.unresolved,[{code:'INVALID_SOURCE'},{sourceId:'bad-packet',sourceKind:'manual',sourceRevision:1,code:'INVALID_SNAPSHOT'}]);
  assert.throws(()=>core.aggregateOrders([{...bad,workspaceId:'elsewhere'},valid]),/MIXED_WORKSPACES/);
});
