import test from 'node:test';
import assert from 'node:assert/strict';
import {buildConfiguredWardrobe,buildConfiguredHardware,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {defaultRearRebate,resizeBackThickness} from '../modules/cad/bedroom-rebate.mjs';
import {wardrobeBackDrawings} from '../modules/cad/bedroom-back-drawing.mjs';

const main='Arkalik/01-main-rear.svg',wing='Arkalik/02-return-rear.svg';
const polygon=(svg,id)=>svg.split('data-part-id="'+id+'"')[1].match(/<polygon points="([^"]+)"/)[1].split(' ').map(s=>s.split(',').map(Number));
test('dimensioned rear views segregate the rotated wing, stock and verified seam centres',()=>{
  for(const t of [4.5,8]){
    const spec=resizeBackThickness({...defaultWardrobe(),backPanel:defaultRearRebate(),returnWing:defaultReturnWing()},t);
    const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
    assert.deepEqual(plan.issues,[]);
    const files=wardrobeBackDrawings(parts,plan,'tr');
    assert.deepEqual(Object.keys(files),[main,wing]);
    for(const [run,file,width] of [['main',main,'1784'],['return',wing,'984']]){
      const svg=files[file],marks=plan.rearSeamMounts.filter(m=>m.run===run);
      assert.match(svg,/Arkadan görünüş/);assert.ok(svg.includes(width+' mm'));
      assert.ok(svg.includes('2184 mm'));assert.ok(svg.includes('data-thickness-mm="'+t+'"'));
      assert.match(svg,/Birleşim aralığı · 1 mm/);
      assert.equal((svg.match(/data-support=/g)||[]).length,marks.length);
      for(const m of marks){
        const [x,,z]=m.centerInRunMm;
        assert.ok(svg.includes('data-support="'+m.supportId+'" data-x-mm="'+x+'" data-z-mm="'+z+'"'));
      }
      const id=(run==='main'?'':'wing-')+'back-';
      assert.ok(polygon(svg,id+'1')[0][0]>polygon(svg,id+'2')[0][0]);
    }
    assert.doesNotMatch(files[main],/wing-back-/);
    assert.doesNotMatch(wardrobeBackDrawings(parts,{...plan,issues:['review']})[main],/data-support=/);
  }
});
test('rear sheet follows measured asymmetric slope and mirrors the front datum',()=>{
  for(const lowSide of ['left','right']){
    const parts=buildConfiguredWardrobe({...defaultWardrobe(),atticRoof:{lowSide,lowHeight:1500}});
    const p=parts.find(p=>p.id==='back'),svg=wardrobeBackDrawings(parts,{})[main],pixels=polygon(svg,'back');
    assert.equal(pixels.length,p.points.length);
    const k=Number(svg.match(/Scale 1:(\d+)/)[1]);
    for(let i=0;i<pixels.length;i++)for(let axis=0;axis<2;axis++){
      assert.ok(Math.abs((pixels[i][axis]-pixels[0][axis])*k+p.points[i][axis]-p.points[0][axis])<.025);
    }
  }
});
test('no rear sheet yields no elevation; a one-piece backing has no inferred screws or joints',()=>{
  const spec=defaultWardrobe();
  assert.deepEqual(wardrobeBackDrawings(buildConfiguredWardrobe({...spec,back:false}),{}),{});
  const svg=wardrobeBackDrawings(buildConfiguredWardrobe(spec),{},'ar')[main];
  assert.match(svg,/واجهة خلفية/);assert.doesNotMatch(svg,/تكبير الوصلة|data-support=/);
});
