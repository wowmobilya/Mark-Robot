'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
test('perspective maps corners and interior points both ways and resamples pixels',async()=>{
 const {rectangleTransforms,mapPoint,warpPixels}=await import('../cad-photo-perspective.mjs');
 const corners=[[10,10],[100,20],[90,100],[20,90]],{forward,inverse}=rectangleTransforms(corners,201,101);
 const targets=[[0,0],[200,0],[200,100],[0,100]];
 for(let i=0;i<4;i++){const v=mapPoint(forward,corners[i]);assert.ok(Math.hypot(v[0]-targets[i][0],v[1]-targets[i][1])<1e-6);}
 for(const point of [[35,40],[60,70]]){const back=mapPoint(inverse,mapPoint(forward,point));assert.ok(Math.hypot(back[0]-point[0],back[1]-point[1])<1e-6);}
 const image=new Uint8ClampedArray(20*20*4);for(let i=0;i<image.length;i+=4){image[i]=80;image[i+3]=255;}
 const identity=rectangleTransforms([[0,0],[19,0],[19,19],[0,19]],20,20);
 assert.deepEqual(warpPixels(image,20,20,20,20,identity.inverse),image);
 assert.throws(()=>rectangleTransforms([[0,0],[10,10],[0,10],[10,0]],20,20),/invalidPerspective/);
 assert.throws(()=>rectangleTransforms([[0,0],[0,10],[10,10],[10,0]],20,20),/invalidPerspective/);
 assert.throws(()=>rectangleTransforms([[0,0],[1,0],[2,0],[0,1]],20,20),/invalidPerspective/);
});
