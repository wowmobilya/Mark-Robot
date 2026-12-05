import test from 'node:test';
import assert from 'node:assert/strict';
import {textileTools} from '../modules/cad/sofa-textile-tools.mjs';

const calculate=(id,changes={})=>{
  const tool=textileTools.find(tool=>tool.id==='textile-'+id);
  assert.ok(tool,'Tool exists: '+id);
  const defaults=Object.fromEntries(tool.inputs.map(([key,,,value])=>[key,value]));
  return tool.calculate({...defaults,...changes});
};
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} differs from ${expected}`);

test('18 independent fabric calculations expose five complete labels and positive shop inputs',()=>{
  assert.equal(textileTools.length,18);
  assert.equal(new Set(textileTools.map(tool=>tool.id)).size,18);
  for(const tool of textileTools){
    assert.ok(['m','mm','m²','pcs'].includes(tool.unit));
    for(const labels of [tool.title,...tool.inputs.map(i=>i[1])]){
      assert.equal(labels.length,5);assert.ok(labels.every(text=>typeof text==='string'&&text.trim()));
    }
    assert.ok(Number.isFinite(calculate(tool.id.slice(8))));
    for(const [key,,measure] of tool.inputs){
      assert.ok(Number.isNaN(calculate(tool.id.slice(8),{[key]:0})));
      if(measure==='pcs')assert.ok(Number.isNaN(calculate(tool.id.slice(8),{[key]:1.25})));
    }
  }
});
test('direction, repeats and measured shrinkage preserve cut direction and fabric width',()=>{
  close(calculate('nap-roll-length',{roll:1400,cutWidth:700,cutLength:800,quantity:5}),2.4);
  assert.ok(Number.isNaN(calculate('nap-roll-length',{roll:600,cutWidth:601})));
  close(calculate('repeat-row-loss',{cutLength:620,repeatY:120,rows:3}),200);
  close(calculate('repeat-row-loss',{cutLength:600,repeatY:120,rows:3}),0);
  close(calculate('repeat-columns',{roll:1500,cutWidth:410,repeatX:120}),3);
  close(calculate('center-motif',{roll:1100,cutWidth:500,repeatX:120,first:20}),10);
  assert.ok(Number.isNaN(calculate('center-motif',{roll:505,cutWidth:500,repeatX:120,first:20})));
  close(calculate('shrink-cut-length',{before:200,after:180,cutLength:900}),1000);
  assert.ok(Number.isNaN(calculate('shrink-cut-length',{before:200,after:210})));
});
test('covers, cylindrical wraps, piping and zips include only their specified allowances',()=>{
  close(calculate('box-cover-area',{width:500,depth:400,height:100,seam:10}),2*(520*420+520*120+420*120)/1e6);
  close(calculate('envelope-overlap',{depth:500,overlap:100,seam:12,hem:20}),332);
  close(calculate('bolster-wrap',{diameter:100,seam:10}),100*Math.PI+20);
  close(calculate('rounded-welt',{width:500,depth:400,radius:100,loops:2,tail:20}),(1020+200*Math.PI)*2/1000);
  assert.ok(Number.isNaN(calculate('rounded-welt',{width:80,radius:41})));
  close(calculate('welt-strip-width',{wrap:22,seam:10}),42);
  close(calculate('spliced-strips',{target:2.75,strip:1000,loss:150}),4);
  close(calculate('spliced-strips',{target:.04,strip:1000,loss:150}),1);
  close(calculate('zip-chain',{opening:400,end:15,quantity:3}),1.29);
  close(calculate('zip-tabs',{width:600,chain:500,seam:12}),74);
  assert.ok(Number.isNaN(calculate('zip-tabs',{width:300,chain:350})));
});
test('sewing and cushion arrangement use shop samples and clear dimensions',()=>{
  close(calculate('stitch-count',{line:101,pitch:4,passes:3}),78);
  close(calculate('thread-swatch',{target:2,sample:100,upper:130,lower:145}),5.5);
  close(calculate('seat-cushion-width',{bay:1830,count:3,gap:10,side:5}),600);
  assert.ok(Number.isNaN(calculate('seat-cushion-width',{bay:15,count:4,gap:10,side:5})));
  close(calculate('diamond-tufts',{full:6,rows:4}),22);
  close(calculate('diamond-tufts',{full:6,rows:5}),28);
  close(calculate('wedge-gusset',{depth:400,back:350,front:50}),500);
});
