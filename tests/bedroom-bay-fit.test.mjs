import test from 'node:test';
import assert from 'node:assert/strict';
import {bayFit,readBayMeasure} from '../modules/cad/bedroom-bay-fit.mjs';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {measureBay} from '../modules/cad/bedroom-layout-assist.mjs';

const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-6,value+' vs '+expected);
test('user-entered opening width preserves the envelope, interior details and native save format',()=>{
  const spec=defaultWardrobe(),fit=bayFit(spec,0,18);
  assert.equal(fit.current,576);
  const {bays,openings}=fit.propose(700);
  assert.deepEqual(openings,[700,514,514]);
  assert.deepEqual(spec,defaultWardrobe());
  const parsed=parseWardrobeDesign(serializeWardrobeDesign({...spec,bays},'demo'));
  const parts=buildWardrobe(parsed);
  openings.forEach((n,i)=>near(measureBay(parsed,parts,i).width,n));
  assert.equal(parsed.width,1800);assert.equal(parsed.bays[1].drawers,2);
  assert.deepEqual(bayFit(parsed,1,18).equal().map(b=>b.weight),[1,1,1]);
  assert.equal(readBayMeasure(' ٦٨٫٥ '),68.5);assert.equal(readBayMeasure('۶۸,۵'),68.5);
  for(const s of ['','1.1.2','١,٥.٠','1e2','--1','200cm'])assert.ok(Number.isNaN(readBayMeasure(s)));
  assert.equal(bayFit({...spec,bays:[bays[0]]},0,18),null);
});
test('calculated limits, exact divider edges and ratios agree with the modeller at every bay count',()=>{
  for(let count=2;count<=6;count++){
    const run={...defaultWardrobe(),width:count*730,bays:Array.from({length:count},(_,i)=>({
      weight:[.5,1.75,1.25,2,1,.8][i],shelves:1,rail:false,drawers:0,doors:0
    }))};
    for(let index=0;index<count;index++){
      const fit=bayFit(run,index,18);
      for(const invalid of [fit.min-.01,fit.max+.01,NaN,Infinity])assert.equal(fit.propose(invalid),null);
      for(const x of [fit.min,(fit.min+fit.max)/2,fit.current,fit.max]){
        const {bays,openings}=fit.propose(x),parts=buildWardrobe({...run,bays});
        near(measureBay({...run,bays},parts,index).width,x);
        near(openings.reduce((s,n)=>s+n,0)+18*(count+1),run.width);
        const other=index===0?1:0;
        bays.forEach((b,i)=>{
          assert.ok(b.weight>=.5&&b.weight<=2);
          if(i!==index)near(b.weight/bays[other].weight,run.bays[i].weight/run.bays[other].weight);
        });
      }
    }
  }
});
