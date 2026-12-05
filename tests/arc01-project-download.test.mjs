import test from 'node:test';
import assert from 'node:assert/strict';
import {downloadArcProject} from '../cad-arc01-project.mjs';

test('Android project download waits for native acknowledgement and sends the exact JSON',async()=>{
 const file=new File(['{"name":"ARC"}'],'MUATAZ-ARC-01.markcad.json',{type:'application/json'});
 let finish,complete=false;
 const host={MarkModelFiles:{},MarkModelAttachments:{async copyNative(folder,received,check){
   assert.equal(folder,'MUATAZ ARC 01');assert.equal(received,file);check();
   await new Promise(resolve=>{finish=resolve;});
 }}};
 const result=downloadArcProject(file,host,null,()=>{}).then(value=>{complete=value;});
 await Promise.resolve();assert.equal(complete,false);
 finish();await result;assert.equal(complete,true);
 host.MarkModelAttachments.copyNative=async()=>{throw Error('Storage full');};
 await assert.rejects(downloadArcProject(file,host,null,()=>{}),/Storage full/);
 await assert.rejects(downloadArcProject(file,host,null,()=>{throw Error('Account changed');}),/Account changed/);
});
