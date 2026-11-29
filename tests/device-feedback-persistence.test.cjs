'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {IDBFactory}=require('fake-indexeddb'),Device=require('../modules/platform/push/wow-push-device.js');
test('rotating or clearing a binding retains only device notification preferences and discards old account entries',async()=>{
 const store=Device.create(new IDBFactory());
 await store.setFeedback({sound:false,vibration:false,haptics:true,touch:true,volume:72,extra:'ignore'});
 const b={active:true,deviceId:'dev',bindingId:'12345678-0000-4000-8000-123456789abc',userId:'user',workspaceId:'office',sessionVersion:1};
 await store.replace(null,b);
 assert.deepEqual((await store.read()).feedback,{sound:false,vibration:false});
 await store.receive({...b,validUntil:new Date(Date.now()+30000).toISOString()},{kind:'chat',eventId:'synthetic'});
 await store.replace('dev',{...b,userId:'other',bindingId:'12345678-0000-4000-8000-123456789abd'});
 const next=await store.read();assert.deepEqual(next.entries,[]);assert.deepEqual(next.feedback,{sound:false,vibration:false});
 await store.replace('dev',null);assert.deepEqual((await store.read()).feedback,{sound:false,vibration:false});
});
