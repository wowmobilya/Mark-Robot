'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const {timberPlan}=require('../mark-designer/web/timber-plan.js');
const frame=parts=>({parameters:{family:'armchair_frame'},material:'Oak',parts});
const blank=(id,length,width=50,thickness=30,extra={})=>({id,outline:[[10,20],[10+length,20],[10+length,20+width],[10,20+width]],thickness,stockType:'straight_timber',stockAxis:'u',...extra});

test('accounts for full separation kerfs, usable offcuts and exact terminal fits',()=>{
  for(const [lengths,stock,kerf,count,loss,rem] of [
    [[1000],1000,3,1,0,0],[[500,497],1000,3,1,3,0],
    [[500,500],1000,3,2,3,497],[[997],1000,3,1,3,0],
    [[999],1000,3,1,1,0],[[500,500],1000,0,1,0,0],
    [[498.25,498.25],1000,3.5,1,3.5,0]
  ]){
    const r=timberPlan(frame(lengths.map((length,i)=>blank(String(i),length))),stock,kerf);
    assert.equal(r.count,count);assert.equal(r.groups[0].boards[0].loss,loss);assert.equal(r.groups[0].boards[0].remainder,rem);
    for(const b of r.groups[0].boards)assert.equal(b.loss+b.remainder+b.cuts.reduce((n,c)=>n+c.length,0),stock);
  }
});

test('preserves material, section, stock axis and actual edited part geometry',()=>{
  const plan=timberPlan(frame([
    blank('oak',600),blank('ash',600,50,30,{material:'Ash'}),blank('thin',600,50,28),
    blank('arm',50,555,30,{stockAxis:'v'}),blank('raked',500,50,30,{outline:[[0,0],[500,3],[500,53],[0,50]]}),
    blank('crossed',200,50,30,{outline:[[0,0],[50,50],[0,50],[50,0]]}),blank('bend',400,50,30,{bend:{radius:20}}),
    blank('gusset',200,50,18,{material:'Birch plywood'}),blank('leg',500,50,30,{stockType:undefined}),
    blank('direction?',300,50,30,{stockAxis:undefined}),blank('crossgrain',400,50,30,{grain:'transverse'}),
    blank('long',2401)
  ]),2400,3);
  assert.equal(plan.count,3);assert.equal(plan.groups.length,3);
  assert.deepEqual(plan.groups[0].boards[0].cuts,[{id:'oak',length:600},{id:'arm',length:555}]);
  assert.deepEqual(Object.fromEntries(plan.excluded.map(row=>[row.id,row.reason])),{raked:'geometry',crossed:'geometry',bend:'geometry',gusset:'sheet',leg:'untagged','direction?':'grain',crossgrain:'grain',long:'oversize'});
  assert.equal(plan.excluded.at(-1).length,2401);
});

test('generated armchair tags identify its eight straight blanks and keep all shaped stock out',()=>{
  const context=vm.createContext({});
  const file=require.resolve('../mark-designer/web/furniture.js');
  vm.runInContext(readFileSync(file,'utf8'),context);
  const parts=JSON.parse(JSON.stringify(vm.runInContext('armchairFrame(720,760,830,18)',context)));
  const plan=timberPlan(frame(parts),2400,3);
  const cuts=plan.groups.flatMap(g=>g.boards.flatMap(b=>b.cuts));
  assert.equal(cuts.length,8);assert.equal(plan.excluded.length,10);
  assert.ok(Math.abs(cuts.find(c=>c.id==='Armrest-L').length-600.4)<1e-8);
  assert.equal(plan.excluded.filter(r=>r.reason==='sheet').length,4);
  assert.equal(plan.excluded.filter(r=>r.reason==='untagged').length,6);
  for(const bad of [[0,3],[-1,0],[NaN,0],[100,-1],[100,101],[100,Infinity]])assert.throws(()=>timberPlan(frame([]),...bad),/invalid/);
  assert.throws(()=>timberPlan({parameters:{family:'cabinet'},parts:[]},100,3),/family/);
});
