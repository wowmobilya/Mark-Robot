import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {voiceServiceFixture} from './fixtures/voice-service.mjs';

test('last seen is scoped to eligible direct participants and both privacy settings',async t=>{
 const x=await voiceServiceFixture();t.after(()=>x.db.close());
 await x.db.exec(await readFile(new URL('../supabase/modules/chat-presence.sql',import.meta.url),'utf8'));
 const presence=async(who,action,data={})=>(await x.db.query(
  'select public.wow_chat_presence_service($1,$2::jsonb) result',
  [action,JSON.stringify({...data,userId:x.people[who].id,sessionId:x.people[who].sid})])).rows[0].result;
 assert.equal((await presence('owner','status',{roomId:x.direct})).lastSeenAt,null);
 await presence('customer','status');
 assert.ok((await presence('owner','status',{roomId:x.direct})).lastSeenAt);
 assert.equal((await presence('worker','status',{roomId:x.direct})).lastSeenAt,null);
 assert.equal((await presence('outside','status',{roomId:x.direct})).lastSeenAt,null);
 await presence('customer','privacy',{enabled:false});
 assert.equal((await presence('owner','status',{roomId:x.direct})).lastSeenAt,null);
 await presence('customer','privacy',{enabled:true});
 await presence('owner','privacy',{enabled:false});
 assert.equal((await presence('owner','status',{roomId:x.direct})).lastSeenAt,null);
 await assert.rejects(presence('owner','privacy',{enabled:'true'}),/INVALID_INPUT/);
 await x.db.query('delete from public.wow_sessions where session_id=$1',[x.people.owner.sid]);
 await assert.rejects(presence('owner','status'),/SESSION/);
});
