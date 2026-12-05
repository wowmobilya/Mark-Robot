import test from 'node:test';
import assert from 'node:assert/strict';
import {frameTools} from '../modules/cad/sofa-frame-tools.mjs';
const byId=new Map(frameTools.map(t=>[t.id.slice(6),t]));
test('18 frame worksheets share the multilingual renderer contract and reject invalid entries',()=>{
  assert.equal(byId.size,18);
  for(const t of frameTools){
    assert.equal(t.title.length,5);assert.ok(t.inputs.every(([,labels])=>labels.length===5));
    const defaults=Object.fromEntries(t.inputs.map(([key,,,value])=>[key,value]));
    assert.ok(Number.isFinite(t.calculate(defaults)),t.id);
    for(const [key,,unit] of t.inputs){
      for(const invalid of [NaN,Infinity,-1,...(unit==='pcs'?[0,1.5]:[])])
        assert.ok(Number.isNaN(t.calculate({...defaults,[key]:invalid})),t.id+' '+key);
    }
  }
});
test('reference frame, layout, curve and stock calculations',()=>{
 const rows=[
 ['rail',{width:2000,post:45},1910],['tenon-blank',{span:300,tenon:20},340],
 ['grooved-panel',{span:100,groove:10,play:2},116],['slat-gap',{span:280,slats:3,slat:60},25],
 ['dowel-pitch',{length:500,margin:40,holes:4},140],['dowel-bore',{dowel:40,end:2},22],
 ['diagonal',{width:300,depth:400},500],['splay',{rise:125,setback:125},45],
 ['arc-radius',{chord:200,rise:100},100],['arc-length',{radius:100,angle:180},100*Math.PI],
 ['polygon-miter',{sides:6},30],['taper',{length:10,top:30,foot:10},45],
 ['rail-yield',{stock:302,piece:100,kerf:1},3],['sheet-grid',{width:203,depth:123,a:60,b:100,kerf:3},4],
 ['linear-use',{stock:250,parts:2,piece:100,kerf:3},80],
 ['lamination',{final:40,loss:1,layer:4},11],['edge-band',{width:500,depth:300,parts:2,trim:0},3.2],
 ['timber-volume',{length:1000,face:100,thick:50,parts:2},.01]
 ];
 for(const [id,values,result] of rows)assert.ok(Math.abs(byId.get(id).calculate(values)-result)<1e-8,id);
});
test('impossible fits, joints and angles are rejected',()=>{
 for(const [id,values] of [
 ['rail',{width:80,post:45}],['grooved-panel',{span:100,groove:5,play:5}],
 ['linear-use',{stock:200,parts:2,piece:100,kerf:3}],['sheet-grid',{width:110,depth:80,a:120,b:90,kerf:3}],
 ['dowel-pitch',{length:100,margin:50,holes:1}],['arc-radius',{chord:100,rise:51}],['arc-length',{radius:15,angle:370}]]){
  assert.ok(Number.isNaN(byId.get(id).calculate(values)),id);
 }
});
