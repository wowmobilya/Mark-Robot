import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimateCushionFabric,fabricPurchaseLength} from '../cad-cushion-fabric.mjs';

const cushion={width:400,height:300,thickness:100,quantity:1};

test('fabric order applies the editable reserve and rounds the purchase up to a tenth of a metre',()=>{
  assert.equal(fabricPurchaseLength(2000,10),2200);
  assert.equal(fabricPurchaseLength(11100,10),12300);
  assert.equal(fabricPurchaseLength(440,0),500);
  assert.equal(fabricPurchaseLength(0,15),0);
  assert.throws(()=>fabricPurchaseLength(null,10),/badGeometry/);
  assert.throws(()=>fabricPurchaseLength(1000,51),/badGeometry/);
});

test('two faces and four boxing strips include a seam allowance on each edge',()=>{
  const estimate=estimateCushionFabric([cushion],{rollWidth:1100,seamAllowance:10});
  assert.deepEqual(estimate,{
    cushionCount:1,panelCount:6,placedPanelCount:6,rollLength:440,partialRollLength:440,shelfCount:2,
    groups:[
      {kind:'face',width:420,length:320,quantity:2},
      {kind:'lengthBoxing',width:120,length:320,quantity:2},
      {kind:'widthBoxing',width:420,length:120,quantity:2}
    ],
    unfitPanels:[],placements:[]
  });
});

test('repeat alignment advances both panel origins and the roll end as needed',()=>{
  const options={rollWidth:1100,seamAllowance:10};
  assert.equal(estimateCushionFabric([cushion],{...options,repeatLength:100}).rollLength,600);
  assert.equal(estimateCushionFabric([cushion],{...options,repeatWidth:200}).rollLength,760);
  const estimate=estimateCushionFabric([cushion],{...options,repeatWidth:200,repeatLength:100});
  assert.equal(estimate.rollLength,1000);
  assert.equal(estimate.shelfCount,3);
  assert.equal(estimate.placedPanelCount,6);
});

test('overwidth panels are reported without rotating or presenting a complete roll estimate',()=>{
  const estimate=estimateCushionFabric([{width:1000,height:200,thickness:80,quantity:2}],
    {rollWidth:1000,seamAllowance:10,repeatWidth:400});
  assert.deepEqual(estimate.unfitPanels,[
    {kind:'face',width:1020,length:220,quantity:4},
    {kind:'widthBoxing',width:1020,length:100,quantity:4}
  ]);
  assert.equal(estimate.panelCount,12);
  assert.equal(estimate.placedPanelCount,4);
  assert.equal(estimate.shelfCount,2);
  assert.equal(estimate.partialRollLength,440);
  assert.equal(estimate.rollLength,null);
});

test('preview samples true bounded placement rectangles without changing totals',()=>{
  const estimate=estimateCushionFabric([cushion],{
    rollWidth:1100,seamAllowance:10,repeatWidth:200,repeatLength:100,placementLimit:5
  });
  assert.equal(estimate.rollLength,1000);
  assert.equal(estimate.placedPanelCount,6);
  assert.deepEqual(estimate.placements,[
    {x:0,y:0,width:420,length:320,kind:'face'},
    {x:600,y:0,width:420,length:320,kind:'face'},
    {x:0,y:400,width:120,length:320,kind:'lengthBoxing'},
    {x:200,y:400,width:120,length:320,kind:'lengthBoxing'},
    {x:400,y:400,width:420,length:120,kind:'widthBoxing'}
  ]);
  assert.throws(()=>estimateCushionFabric([cushion],{placementLimit:257}),{message:'badQuantity'});
});

test('rounded cushions use their full bounding sizes and matching groups add quantities',()=>{
  const size={width:100,height:100,thickness:100};
  const estimate=estimateCushionFabric([{...size,quantity:1},{...size,radius:40,quantity:2}],
    {rollWidth:200,seamAllowance:0});
  assert.equal(estimate.cushionCount,3);
  assert.equal(estimate.panelCount,18);
  assert.equal(estimate.rollLength,900);
  assert.equal(estimate.groups.length,3);
  assert.ok(estimate.groups.every(group=>group.width===100&&group.length===100&&group.quantity===6));
});

test('a panel can exactly fit at the right edge even when its width is below the repeat',()=>{
  const estimate=estimateCushionFabric([{width:100,height:100,thickness:100,quantity:1}],
    {rollWidth:350,seamAllowance:0,repeatWidth:250});
  assert.equal(estimate.rollLength,300);
  assert.equal(estimate.placedPanelCount,6);
  assert.deepEqual(estimate.unfitPanels,[]);
});

test('empty projects and wholly unfit projects distinguish zero and indeterminate length',()=>{
  assert.deepEqual(estimateCushionFabric([]),{
    cushionCount:0,panelCount:0,placedPanelCount:0,rollLength:0,partialRollLength:0,shelfCount:0,groups:[],unfitPanels:[],placements:[]
  });
  const unfit=estimateCushionFabric([cushion],{rollWidth:50});
  assert.equal(unfit.rollLength,null);
  assert.equal(unfit.partialRollLength,0);
  assert.equal(unfit.placedPanelCount,0);
});

test('malformed measurements and quantities fail and the panel limit is checked',()=>{
  for(const options of [{rollWidth:0},{rollWidth:'1400'},{seamAllowance:-1},
    {seamAllowance:101},{repeatWidth:Infinity},{repeatLength:Number.MIN_VALUE}]){
    assert.throws(()=>estimateCushionFabric([cushion],options),{message:'badGeometry'});
  }
  for(const invalid of [{width:0},{height:NaN},{thickness:10001},{radius:151}]){
    assert.throws(()=>estimateCushionFabric([{...cushion,...invalid}]),{message:'badGeometry'});
  }
  for(const quantity of [undefined,0,1.5,Infinity]){
    assert.throws(()=>estimateCushionFabric([{...cushion,quantity}]),{message:'badQuantity'});
  }
  assert.equal(estimateCushionFabric([{...cushion,quantity:682}]).panelCount,4092);
  assert.throws(()=>estimateCushionFabric([{...cushion,quantity:683}]),{message:'tooLarge'});
  assert.throws(()=>estimateCushionFabric(Array(683)),{message:'tooLarge'});
});
