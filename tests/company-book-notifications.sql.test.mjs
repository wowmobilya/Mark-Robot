import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';

const read=file=>readFile(new URL('../supabase/'+file,import.meta.url),'utf8');
test('second-company notification privacy, delivery and independent cursors',async t=>{
 const db=await createProviderTestDatabase();
 t.after(()=>db.close());
 const file='modules/company-book-notifications.sql';
 for(const name of JSON.parse(await read('release.json')).migrations.slice(1))if(name!=='modules/company-books-offline.sql'&&name!==file)await db.exec(await read(name));
 const query=async(sql,...values)=>(await db.query(sql,values)).rows[0];
 const value=async(sql,...values)=>(await query('select (select '+sql+') as val',...values)).val;
 const here=uuid(),there=uuid(),day='2026-12-19';
 await query("insert into wow_workspaces(id,name) values($1,'Main'),($2,'Different')",here,there);
 async function login(userId){
   const sessionId=uuid();
   await query('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
   await query('insert into wow_sessions(session_id,account_id,session_version) select $1,id,session_version from wow_accounts where id=$2',sessionId,userId);
   return {userId,sessionId};
 }
 async function account(role,permissions=[],w=here){
   const userId=uuid(),email=userId+'@fixture.invalid';
   await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',userId,email);
   await query('insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',
    userId,w,email,'test_'+userId.slice(0,8),role,permissions);
   return login(userId);
 }
 const owner=await account('owner'),outside=await account('owner',[],there),staff=await account('manager',['finance.view','finance.edit']),
       observer=await account('custom',['finance.view']);
 const call=(actor,action='read',data={})=>value('public.wow_books_service($1,$2::jsonb)','books.'+action,JSON.stringify({...actor,...data}));
 const save=(actor,action,data)=>call(actor,action,{commandId:uuid(),...data});
 const denied=fn=>assert.rejects(fn,/ACCESS_DENIED/);
 const company={name:'WOW SEHPA',logo:'',hidden:false};
 const box=(actor,name,currency='TRY')=>save(actor,'box',{name,currency});
 const transfer=(actor,data)=>save(actor,'transfer',{day,note:'private',amount:'1.00',...data});
 const first='main:TRY';
 const latest=async actor=>(await call(owner)).members.find(m=>m.id===actor.userId);
 const grant=async(actor,access,writeSecond=false,transfer=false)=>save(owner,'grant',
   {accountId:actor.userId,access,writeSecond,transfer,version:(await latest(actor))?.version??1});
 const alert=(actor,action='alerts',data={})=>value('public.wow_book_alerts_service($1,$2::jsonb)','books.'+action,JSON.stringify({...actor,...data}));
 const seen=(actor,through)=>alert(actor,'seen',{through});
 const mute=(actor,muted)=>alert(actor,'mute',{muted});
 const badge=actor=>alert(actor,'badge');
 const wrong=fn=>assert.rejects(fn,/INVALID_FINANCE_INPUT/);
 const other=(await save(outside,'create',{...company,name:'Other private ledger'})).company;
 let book,a,b,z,second,both;
 await db.exec(await read(file));
 await db.exec(await read(file));
 for(let i=0;i<2;i++)await db.exec(await read('modules/company-books-offline.sql'));
 await t.test('service grants only and no backfill or first-ledger access',async()=>{
   for(const role of ['anon','authenticated','service_role']){
     assert.equal(await value("has_function_privilege($1,'public.wow_book_alerts_service(text,jsonb)','execute')",role),role==='service_role');
     assert.equal(await value("has_function_privilege($1,'wow_books.record_alert()','execute')",role),false);
     assert.equal(await value("has_schema_privilege($1,'wow_books','usage')",role),false);
     for(const table of ['alert_heads','alert_events','alert_preferences']){
       assert.equal(await value("has_table_privilege($1,$2,'select,insert,update,delete')",role,'wow_books.'+table),false);
       assert.equal(await value('relrowsecurity from pg_class where oid=$1::regclass','wow_books.'+table),true);
     }
   }
   await denied(()=>alert(owner));
   assert.deepEqual(await alert(outside),{companyId:other.id,name:other.name,unread:0,muted:false,latest:'0',items:[]});
   const creation={...company,commandId:uuid()};
   book=(await save(owner,'create',creation)).company;
   await save(owner,'create',creation);
   await denied(()=>save(owner,'box',{name:'Wrong company',currency:'TRY',expectedCompanyId:other.id}));
   await denied(()=>alert(owner,'mute',{muted:true,expectedCompanyId:other.id}));
   await alert(owner,'mute',{muted:false,expectedCompanyId:book.id});
   assert.deepEqual((await call(owner)).boxes,[]);
   const initial=await alert(owner);
   assert.equal(initial.latest,'1');
   assert.equal(initial.items[0].action,'books.create');
   assert.equal(initial.unread,1);
   await denied(()=>alert(staff));
   await denied(()=>mute(observer,true));
   await denied(()=>seen(observer,'1'));
   await denied(()=>badge(observer));
   const customer=await account('customer');
   await denied(()=>alert(customer));
   await grant(staff,'second');
   await grant(observer,'both');
   second=await login(staff.userId);
   both=await login(observer.userId);
   await assert.rejects(alert(staff),/SESSION_REVOKED/);
   await assert.rejects(alert(second,'alerts',{expectedSessionVersion:1}),/SESSION_REVOKED/);
   assert.deepEqual(await alert(second),initial);
   assert.deepEqual(await alert(both),initial);
   await db.exec('set role service_role');
   try{assert.deepEqual(await alert(second),initial);}finally{await db.exec('reset role');}
 });
 await t.test('concurrently submitted commands and users have separate book-local event IDs and read cursors',async()=>{
   // PGlite executes these concurrent JavaScript requests on one PostgreSQL connection.
   const [book1,book2]=await Promise.all([box(owner,'Private box A'),box(outside,'Other box')]);
   a=book1.boxes[0].id;
   z=book2.boxes[0].id;
   b=(await box(owner,'Private box B')).boxes[1].id;
   await Promise.all([save(owner,'sale',{commandId:uuid(),box:a,amount:'300.15',day,note:'Confidential sale'}),
                      save(outside,'sale',{commandId:uuid(),box:z,amount:'10.00',day,note:'Other sale'})]);
   const [left,right]=await Promise.all([alert(second),alert(outside)]);
   assert.equal(left.companyId,book.id);
   assert.equal(right.companyId,other.id);
   assert.equal(left.unread,4);
   assert.equal(right.unread,2);
   assert.equal(left.latest,'4');
   assert.equal(right.latest,'2');
   assert.deepEqual(left.items.map(e=>e.id),['4','3','2','1']);
   assert.deepEqual(right.items.map(e=>e.id),['2','1']);
   assert.doesNotMatch(JSON.stringify(left),/Private box|Other|Confidential|300[.]15|test_|Main/);
   for(const item of left.items){
     assert.deepEqual(Object.keys(item).sort(),['action','at','id','trade']);
     assert.ok(Number.isFinite(Date.parse(item.at)));
   }
   await wrong(()=>seen(outside,'4'));
   const states=await Promise.all([seen(second,'4'),seen(both,'2'),seen(outside,'1'),badge(owner)]);
   assert.deepEqual(states.map(row=>row.unread),[0,2,1,4]);
   assert.deepEqual(states.map(row=>row.latest),['4','4','2','4']);
   assert.deepEqual(states[3].items,[]);
   assert.equal((await seen(second,'1')).unread,0);
   assert.equal((await seen(second,'0')).unread,0);
   assert.equal((await mute(second,true)).unread,0);
   const same=await login(staff.userId);
   assert.equal((await badge(same)).muted,true);
   assert.equal((await badge(both)).muted,false);
   assert.equal((await badge(outside)).muted,false);
   assert.equal((await badge(owner)).muted,false);
   await Promise.all([seen(same,'3'),mute(second,false)]);
   assert.equal((await badge(second)).unread,0);
   assert.equal((await badge(second)).muted,false);
 });
 await t.test('one event per completed operation including two-leg transfers and commercial trades',async()=>{
   const local={day,commandId:uuid(),amount:'2.21',fromBook:'second',toBook:'second',fromBox:a,toBox:b};
   const paid={...local,commandId:uuid(),toBook:'first',toBox:first,trade:true,amount:'23.23'};
   await transfer(owner,local);
   await transfer(owner,local);
   assert.equal((await badge(owner)).latest,'5');
   await assert.rejects(transfer(owner,{...paid,amount:'9999.99'}),/INVALID_INSUFFICIENT_BALANCE/);
   assert.equal((await badge(owner)).latest,'5');
   await transfer(owner,paid);
   await transfer(owner,paid);
   await assert.rejects(transfer(owner,{...paid,trade:false}),/IDEMPOTENCY_MISMATCH/);
   assert.equal((await badge(owner)).latest,'6');
   const delta=await alert(second,'alerts',{after:'4'});
   assert.equal(delta.unread,2);
   assert.deepEqual(delta.items.map(e=>[e.id,e.action,e.trade]),[['6','books.transfer',true],['5','books.transfer',false]]);
   assert.deepEqual((await alert(owner,'alerts',{after:'6'})).items,[]);
   assert.equal((await badge(outside)).latest,'2');
   assert.equal((await badge(outside)).unread,1);
   await save(owner,'purchase',{box:a,day,amount:'0.01'});
   assert.equal((await alert(owner)).items[0].action,'books.purchase');
   assert.equal((await badge(second)).unread,3);
   await db.exec(await read(file));
   assert.equal((await badge(second)).unread,3);
 });
 await t.test('old signed-in members lose visibility immediately on hide, revoke, or app restriction',async()=>{
   await save(owner,'profile',{...company,version:1,hidden:true});
   for(const registered of [second,both]){
     await denied(()=>alert(registered));
     await denied(()=>badge(registered));
     await denied(()=>seen(registered,'1'));
     await denied(()=>mute(registered,true));
   }
   const admin=await alert(owner);
   assert.equal(admin.items[0].action,'books.profile');
   await save(owner,'profile',{...company,version:2,name:'Independent'});
   assert.equal((await badge(second)).name,'Independent');
   await grant(observer,'first');
   await assert.rejects(alert(both),/SESSION_REVOKED/);
   const revoked=await login(observer.userId);
   await denied(()=>badge(revoked));
   await query("insert into wow_apps.access(workspace_id,app_id,enabled,blocked_roles,revision,changed_at) values($1,'accounting',false,'{}',1,now())",here);
   await denied(()=>badge(owner));
   await denied(()=>alert(second));
   assert.equal((await badge(outside)).unread,1);
   await query("delete from wow_apps.access where workspace_id=$1 and app_id='accounting'",here);
 });
 await t.test('strict cursor and mute typing, bounded history and exact unread across old records',async()=>{
   for(const key of [null,'',-1,'01','-1','1.0',true,'9223372036854775808','99999999999999999999']){
     await wrong(()=>seen(owner,key));
     await wrong(()=>alert(owner,'alerts',{after:key}));
   }
   await wrong(()=>alert(owner,'seen'));
   await wrong(()=>mute(owner,'false'));
   await wrong(()=>alert(owner,'delete'));
   await mute(second,true);
   for(let i=0;i<55;i++)await save(owner,'sale',{box:a,amount:'1',day});
   const page=await alert(second);
   assert.equal(page.items.length,50);
   assert.equal(page.latest,'64');
   assert.equal(page.unread,60);
   assert.equal(page.muted,true);
   assert.equal(page.items.at(-1).id,'15');
   assert.equal((await seen(second,page.latest)).unread,0);
   assert.equal((await badge(owner)).unread,64);
   assert.equal((await badge(outside)).unread,1);
 });
});
