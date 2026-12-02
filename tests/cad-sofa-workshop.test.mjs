import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {sofaTakeoff,stageParts,stageCutProject,sofaCost} from '../cad-sofa-workshop.mjs';

const dimensions={width:2200,depth:880,seats:3,arm:150,seatDepth:740,stock:30,rail:150,opening:470,block:100,frameFinish:'oak'};
const template=(key,overrides={})=>core.template(key,key=>key,{...dimensions,...overrides});
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-10,JSON.stringify({value,expected}));

test('original posed frame, deck, foam and finished surfaces follow manufacturing order for the sofa and suite',()=>{
  for(const parts of [template('sofaAssembly'),template('seatingSuite',{coffeeTables:1,sideTables:2})]){
    const model=sofaTakeoff(parts,core);
    assert.deepEqual(model.stages,['frame','deck','foam','cover']);
    assert.deepEqual(new Set(stageParts(model,'cover')),new Set(parts));
    assert.deepEqual(stageParts(model,'foam',true),parts.filter(p=>p.finish==='foam'));
    assert.deepEqual(new Set(stageParts(model,'cover',true)),new Set(parts.filter(p=>p.finish==='foam'||p.fabrication===false)));
    assert.ok(stageParts(model,'deck',true).some(p=>/seatDeck/.test(p.id)));
    assert.ok(!stageParts(model,'frame').some(p=>/seatDeck/.test(p.id)));
    assert.ok(model.rows.some(row=>row.key==='timber:oak'&&row.unit==='m³'));
  }
  const frame=sofaTakeoff(template('sofaAssembly',{frameOnly:true}),core);
  assert.deepEqual(frame.stages,['frame','deck']);
  assert.ok(!frame.rows.some(row=>row.unit==='L'||row.key==='fabric'));
  assert.deepEqual(stageParts(frame,'cover'),[]);
});

test('rounded foam, closed fabric surfaces, gusset area and stock gauge use native units and real quantities',()=>{
  const pieces=[
    {id:'seatPad-1',type:'rounded',width:500,height:400,radius:30,quantity:2,thickness:100,finish:'foam'},
    {id:'cornerGusset-1',type:'outline',points:[[0,0],[100,0],[0,100]],quantity:4,thickness:24,finish:'plywood',material:'Birch'},
    {id:'seatDeck-2',type:'panel',width:1000,height:500,quantity:1,thickness:18,finish:'plywood',material:'Birch'}
  ];
  const rows=sofaTakeoff(pieces,core).rows;
  const value=key=>rows.find(row=>row.key===key).amount;
  const area=500*400-(4-Math.PI)*900,perimeter=2*(500+400)-8*30+2*Math.PI*30;
  near(value('foam:100'),area*100*2/1e6);
  near(value('fabric'),(2*area+perimeter*100)*2/1e6);
  near(value('plywood:24'),0.02);near(value('plywood:18'),0.5);
});

test('CAM exports unmodified closed profiles in mm, including repeats and a separate drawing for a selected stock gauge',()=>{
  const source=template('sofaAssembly'),gusset=source.find(p=>p.type==='outline');
  gusset.quantity=3;
  const model=sofaTakeoff(source,core),cut=stageCutProject(model,'frame',core),drawing=core.importDxf(core.exportDxf(cut));
  assert.equal(drawing.ok,true);assert.equal(drawing.unit,4);
  assert.equal(drawing.parts.length,model.layers.frame.reduce((sum,p)=>sum+p.quantity,0));
  assert.equal(drawing.parts.filter(p=>p.type==='outline').length,6);
  assert.ok(cut.parts.every(p=>!p.pose&&p.quantity===1));
  for(let i=0;i<cut.parts.length;i++)for(const b of cut.parts.slice(i+1)){
    const a=cut.parts[i],as=core.size(a),bs=core.size(b);
    assert.ok(a.x+as.width<b.x||b.x+bs.width<a.x||a.y+as.height<b.y||b.y+bs.height<a.y);
  }
  const chosen=JSON.stringify([gusset.finish,gusset.material,gusset.thickness]);
  const batch=stageCutProject(model,'frame',core,chosen);
  assert.ok(batch.parts.length<cut.parts.length);assert.ok(batch.parts.every(p=>p.thickness===gusset.thickness));
  assert.throws(()=>stageCutProject(model,'foam',core),/emptyDrawing/);
  assert.throws(()=>stageCutProject(model,'cover',core),/emptyDrawing/);
  assert.throws(()=>stageCutProject(model,'frame',core,'missing'),/emptyDrawing/);
  gusset.quantity=core.limits.parts+1;assert.throws(()=>stageCutProject(model,'frame',core),/tooLarge/);
});

test('unsupplied rates stay unpriced; explicit zero counts; partial estimates and invalid amounts stay distinct',()=>{
  const rows=[{key:'wood',amount:.03},{key:'ply',amount:1.25}];
  assert.deepEqual(sofaCost(rows,new Map()),{invalid:false,priced:0,total:null,complete:false});
  assert.deepEqual(sofaCost(rows,new Map([['wood',100]])),{invalid:false,priced:1,total:3,complete:false});
  assert.deepEqual(sofaCost(rows,new Map([['wood',0],['ply',4]])),{invalid:false,priced:2,total:5,complete:true});
  for(const rate of [-1,Infinity,NaN])assert.equal(sofaCost(rows,new Map([['wood',rate]])).invalid,true);
});
