import test from 'node:test';
import assert from 'node:assert/strict';
import {findVisibleParts} from '../modules/cad/photo-parts-worker.mjs';

function maskImage(width=160,height=100){
  const pixels=new Uint8ClampedArray(width*height*4).fill(255);
  function paint(x,y,w,h,color){
    for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++)pixels.set([...color,255],4*(row*width+col));
  }
  return {paint,read:()=>findVisibleParts(pixels,width,height)};
}

test('flat separated boards and touching contrasting regions yield individual closed contour candidates',()=>{
  for(const gap of [0,5]){
    const image=maskImage();
    image.paint(10,15,45,50,[20,30,40]);
    image.paint(55+gap,15,65,34,[130,140,160]);
    const parts=image.read();
    assert.equal(parts.length,2);
    assert.ok(parts.every(part=>part.points.length>=4));
    assert.deepEqual(parts.map(p=>p.area).sort((a,b)=>a-b),[65*34,45*50]);
  }
});

test('the detector excludes frame-clipped and perforated pieces rather than filling missing cuts',()=>{
  const image=maskImage();
  image.paint(0,3,20,25,[5,8,10]);
  image.paint(55,15,70,65,[7,13,20]);
  image.paint(65,25,40,35,[255,255,255]);
  assert.deepEqual(image.read(),[]);
  assert.deepEqual(maskImage().read(),[]);
});

test('a transparent margin allows extraction of opaque dark parts in a PNG',()=>{
  const width=90,height=80,pixels=new Uint8ClampedArray(width*height*4);
  for(let y=20;y<60;y++)for(let x=25;x<70;x++) pixels.set([0,0,0,255],4*(y*width+x));
  const candidates=findVisibleParts(pixels,width,height);
  assert.equal(candidates.length,1);
  assert.equal(candidates[0].area,45*40);
});
