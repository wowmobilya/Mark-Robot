import test from 'node:test';
import assert from 'node:assert/strict';
import {reconstruct} from '../mark-designer/web/camera-reconstruction-worker.mjs';
function view(angle,w,h,carve=false){
  const width=96,height=80,rgba=new Uint8Array(width*height*4),mask=new Uint8Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(Math.abs(x+.5-width/2)>=w/2||Math.abs(y+.5-height/2)>=h/2)continue;
    if(carve&&y>height/2&&Math.abs(x-width/2)<w/3)continue;
    const p=y*width+x;mask[p]=255;rgba.set([170,130,70,255],4*p);
  }
  return {angle,rgba,width,height,mask};
}
function gltf(result){
  const dv=new DataView(result.buffer);
  assert.equal(dv.getUint32(0,true),0x46546c67);assert.equal(dv.getUint32(8,true),result.buffer.byteLength);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(result.buffer,20,dv.getUint32(12,true))));
}
test('one front silhouette produces a bounded metric extrusion; visible cut-outs change the mesh',()=>{
  const item=carve=>reconstruct({views:[view(0,60,40,carve)],widthM:1.8,depthM:.72});
  const solid=item(false),legs=item(true),model=gltf(legs);
  assert.equal(legs.method,'silhouette-extrusion');assert.notEqual(legs.triangles,solid.triangles);
  assert.equal(model.accessors[0].count,legs.triangles*3);
  for(const [key,expected] of Object.entries({widthM:1.8,heightM:1.2,depthM:.72}))assert(Math.abs(legs.dimensions[key]-expected)<.05);
  assert.equal(model.accessors[2].normalized,true);
});
test('indexed perspectives constrain a continuous hull, with depth inferred from side or explicitly measured',()=>{
  const views=[view(0,64,40),view(45,70,40),view(90,29,40),view(135,65,40)];
  const inferred=reconstruct({views,widthM:1.92});assert.equal(inferred.views,4);assert.equal(inferred.method,'visual-hull');
  assert(Math.abs(inferred.dimensions.depthM-.84)<.06);assert(inferred.triangles>100&&inferred.triangles<80000);
  const measured=reconstruct({views,widthM:1.92,depthM:1.05});assert(Math.abs(measured.dimensions.depthM-1.05)<.05);
  assert.throws(()=>reconstruct({views:[views[1]],widthM:1}),/NEED_FRONT/);
  assert.throws(()=>reconstruct({views:[views[0]],widthM:1}),/NEED_DEPTH/);
  assert.throws(()=>reconstruct({views:[{...views[0],mask:new Uint8Array(96*80)}],widthM:1}),/INVALID_MASK/);
});
