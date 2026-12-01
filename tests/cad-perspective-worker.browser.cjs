'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
test('worker rectifies an image using a four-corner inverse mapping',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());const p=await browser.newPage();
 await p.route('https://fixture.invalid/**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(['cad-photo-perspective.mjs','cad-perspective-worker.js'].includes(name))return route.fulfill({path:path.join(root,name),contentType:'text/javascript'});
  return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'});
 });
 await p.goto('https://fixture.invalid/');
 const result=await p.evaluate(async()=>{
  const {rectangleTransforms}=await import('/cad-photo-perspective.mjs');
  const w=100,h=100,input=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=(y*w+x)*4;input[i]=x;input[i+1]=y;input[i+3]=255;}
  const {inverse}=rectangleTransforms([[10,10],[90,10],[90,90],[10,90]],81,81),worker=new Worker('/cad-perspective-worker.js');
  const buffer=await new Promise((resolve,reject)=>{worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data.buffer);worker.onerror=reject;worker.postMessage({buffer:input.buffer,sourceWidth:w,sourceHeight:h,width:81,height:81,inverse},[input.buffer]);});worker.terminate();
  const output=new Uint8ClampedArray(buffer);return [output[0],output[1],output[(80*81+80)*4],output[(80*81+80)*4+1]];
 });
 assert.deepEqual(result,[10,10,90,90]);
});
