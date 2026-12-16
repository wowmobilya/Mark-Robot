'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../modules/chat/status-transport.js'),'utf8');
const id='94cf84b9-813e-40a8-a0c0-958e3d894321',projectUrl='https://fixture.invalid';
function setup(){
 const state={authenticated:true,userId:'staff',workspaceId:'a',sessionVersion:1,currentAccount:{role:'user'}};
 const window={WFMarkChatApp:true,WOW_CLOUD_CONFIG:{projectUrl},WFAccountAccess:{can:k=>['chat.edit','chat.view'].includes(k)},
   WFCloud:{getSnapshot:()=>state}};
 vm.runInNewContext(source,{window,URL});
 return {state,window,request:window.WOWStatusTransport.request};
}
test('feedback transmits only a bounded reaction/comment, then revalidates the sender',async()=>{
 const {state,window,request}=setup();let calls=0;
 window.WFCloud.request=(action,payload,options)=>{
   calls++;options.assertAuthorized();
   assert.equal(action,'chat.status.feedback');
   assert.deepEqual({...payload},{id,reaction:'like',comment:'👏'.repeat(500)});state.sessionVersion++;
   return {ok:true};
 };
 await assert.rejects(request('feedback',{id,reaction:'like',comment:'👏'.repeat(500),workspaceId:'other'}),/ACCESS_DENIED/);
 await assert.rejects(request('feedback',{id,reaction:'invalid',comment:''}),/ACCESS_DENIED/);
 await assert.rejects(request('feedback',{id,reaction:null,comment:'a'.repeat(501)}),/ACCESS_DENIED/);
 window.WFAccountAccess.can=k=>k==='chat.view';
 await assert.rejects(request('feedback',{id,reaction:null,comment:''}),/ACCESS_DENIED/);
 assert.equal(calls,1);
});
test('changing statuses can abort pending media and mismatched media is never rendered',async()=>{
 const {window,request}=setup(),controller=new AbortController();
 window.WFCloud.request=(action,data,options)=>{
   assert.equal(action,'chat.status.media');assert.equal(options.signal,controller.signal);
   assert.deepEqual(Object.keys(data),['id']);
   return {url:projectUrl+'/storage/v1/object/sign/wow-chat-status/status/'+id+'.mp4?token=fixture'};
 };
 assert.ok((await request('media',{id},{signal:controller.signal})).url.startsWith(projectUrl));
 await assert.rejects(request('media',{id:'another'},{signal:controller.signal}),/ACCESS_DENIED/);
});
