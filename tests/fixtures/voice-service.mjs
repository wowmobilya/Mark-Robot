import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../../supabase/testing/provider-fixtures.mjs';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
export async function voiceServiceFixture(){
 const db=await createProviderTestDatabase();
 // Supabase Realtime owns these in production; minimal PGlite auth fixture.
 // The shared local provider fixture models Supabase Realtime metadata.
 await db.exec(await read('../../supabase/modules/files.sql'));
 await db.exec(await read('../../supabase/modules/chat.sql'));
 await db.exec(await read('../../supabase/modules/voice-calls.sql'));
 await db.exec(await read('../../supabase/modules/voice-calls.sql'));
 const workspace=randomUUID(),otherWorkspace=randomUUID(),people={};
 await db.query("insert into public.wow_workspaces(id,name) values($1,'WOW'),($2,'OTHER')",[workspace,otherWorkspace]);
 for(const [username,role,wid] of [['owner','owner',workspace],['customer','customer',workspace],
 ['worker','sales',workspace],['third','sales',workspace],['outside','owner',otherWorkspace]]){
  const id=randomUUID(),sid=randomUUID(),email=username+'@example.com',permissions=role==='owner'?[]:['chat.view','chat.edit'];
  people[username]={id,sid};
  await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,email]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,id]);
  await db.query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',
    [id,wid,email,username,role,permissions]);
  await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sid,id]);
 }
 const direct=(await db.query('select wow_collab.direct_room($1,$2,$3) id',
  [workspace,people.owner.id,people.customer.id])).rows[0].id;
 const group=randomUUID();
 await db.query("insert into wow_collab.rooms(id,workspace_id,kind,title,creator) values($1,$2,'group','Team',$3)",
  [group,workspace,people.owner.id]);
 for(const name of ['owner','worker','third']){
  await db.query('insert into wow_collab.members(room_id,account_id,role) values($1,$2,$3)',
    [group,people[name].id,name==='owner'?'owner':'member']);
 }
 const request=async(who,action,data={})=>(await db.query(
  'select public.wow_voice_service($1,$2::jsonb) result',
  [action,JSON.stringify({...data,userId:people[who].id,sessionId:people[who].sid})])).rows[0].result;
 return {db,workspace,people,direct,group,request};
}
