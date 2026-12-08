import test from 'node:test';
import assert from 'node:assert/strict';
import {inferCasework} from '../modules/cad/photo-casework.mjs';
import core from '../cad-core.js';

function facade(repeat=true){
  const width=160,height=150,data=new Uint8ClampedArray(width*height*4).fill(252);
  for(let y=15;y<=135;y++)for(let x=20;x<=140;x++){
    const board=[20,138,...(repeat?[79]:[])].some(at=>x>=at&&x<at+3)
      ||[15,133,...(repeat?[54,94]:[])].some(at=>y>=at&&y<at+3);
    if(board)data.fill(40,4*(y*width+x),4*(y*width+x)+3);
  }
  return {data,width,height};
}

test('frontal photograph separates bays and shelf rows for an editable carcass',()=>{
  const p=inferCasework(facade());
  assert.equal(p.bays,2);assert.equal(p.shelves,2);assert.ok(Math.abs(p.ratio-1)<.04);
  const panels=core.template('openBookcase',key=>key,{width:900,height:900,depth:380,thickness:18,backThickness:6,bays:p.bays,shelves:p.shelves});
  assert.equal(panels.filter(panel=>panel.id.startsWith('shelf-')).length,4);
  assert.ok(panels.every(panel=>panel.width>0 && panel.height>0 && panel.pose));
});
test('single silhouette offers no invented shelves',()=>assert.equal(inferCasework(facade(false)),null));
