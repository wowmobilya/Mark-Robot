'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {webcrypto:{subtle}}=require('node:crypto');
const {inboxKey,devicePins}=require('../modules/chat/core.js');
const workspaceId='60000000-0000-4000-8000-000000000068';
const userId='b50c7170-2922-423a-bdeb-7c3eddfd7c40';
const id='00000000-0000-4000-8000-000000000002',other=id.replace(/2$/,'3');
const store=()=>{
  const data=new Map();
  return {data,getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
};
test('inbox lookup folds Arabic marks, alef, tatweel, both numeral sets and locale case',()=>{
  assert.equal(inboxKey('إبْرَاهـيم  ١٢٣ ۴۵۶','ar'),'ابراهيم 123 456');
  assert.equal(inboxKey('ÇELİK','tr'),'celik');
  assert.equal(inboxKey('Éloïse','fr'),'eloise');
  assert.equal(inboxKey('МЕБЕЛЬ','ru'),'мебель');
});
test('device pins persist on this account only and never supply unauthorized rows',async()=>{
  const storage=store(),mount=(state={workspaceId,userId})=>devicePins(state,()=>true,storage,subtle);
  const a=mount();
  assert.equal(await a.set(id,true),true);
  for(const token of [workspaceId,userId,id])assert.ok(!JSON.stringify([...storage.data]).includes(token));
  for(const state of [{workspaceId,userId:other},{workspaceId:other,userId}]){
    const b=mount(state);await b.load(new Set([id]));assert.equal(b.has(id),false);
  }
  const same=mount();await same.load(new Set([id,other]));assert.ok(same.has(id));assert.ok(!same.has(other));
  await same.load(new Set([other]));assert.ok(!same.has(id));
  await same.set(id,false);assert.equal(storage.data.size,0);
});
test('session changes and write failures cannot create a successful pin',async()=>{
  const storage=store();let allowed=true;
  const pins=devicePins({workspaceId,userId},()=>allowed,storage,subtle);
  const pending=pins.set(id,true);allowed=false;assert.equal(await pending,false);
  assert.equal(storage.data.size,0);allowed=true;
  storage.setItem=()=>{throw Error('full');};
  await assert.rejects(pins.set(id,true),/full/);
  assert.ok(!pins.has(id));
  assert.equal(await pins.set('invalid',true),false);
  assert.equal(devicePins({workspaceId},()=>true,storage,subtle),null);
});
