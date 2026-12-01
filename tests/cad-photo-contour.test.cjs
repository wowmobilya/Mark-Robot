'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
test('segmentation flags internal holes without losing the outer outline',async()=>{
  const {outlineFromMask}=await import('../cad-photo-contour.mjs');
  const width=24,height=24,mask=new Uint8Array(width*height);
  for(let y=2;y<22;y++)for(let x=2;x<22;x++)mask[y*width+x]=1;
  const plain=outlineFromMask(mask,width,height,3,3);
  assert.ok(plain.length>=3);assert.equal(plain.hasInteriorRings,false);
  for(let y=9;y<15;y++)for(let x=9;x<15;x++)mask[y*width+x]=0;
  const ring=outlineFromMask(mask,width,height,3,3);
  assert.ok(ring.length>=3);assert.equal(ring.hasInteriorRings,true);
  // An opening to the exterior is not a hole.
  for(let x=0;x<=9;x++)mask[11*width+x]=0;
  const open=outlineFromMask(mask,width,height,3,4);
  assert.equal(open.hasInteriorRings,false);
});
