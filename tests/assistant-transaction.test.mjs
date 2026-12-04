import test from 'node:test';
import assert from 'node:assert/strict';
import {createDecipheriv, randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createAssistantActions} from '../supabase/functions/wow-cloud/modules/assistant.mjs';
import {createAssistantProvider} from '../supabase/functions/wow-cloud/modules/assistant-provider.mjs';
import {createIndependentBot} from '../supabase/functions/wow-cloud/modules/assistant-independent-provider.mjs';
import {createChatActions} from '../supabase/functions/wow-cloud/modules/chat.mjs';

test('a monthly assistant report aggregates every cash group before UI pagination and preserves currency and workspace boundaries',async(t)=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  for(const name of ['finance','chat','assistant'])await db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  const w=randomUUID(),other=randomUUID(),userId=randomUUID(),sessionId=randomUUID();
  await db.query('insert into public.wow_workspaces(id,name) values($1,$2),($3,$4)',[w,'Monthly report',other,'Other']);
  await db.query('insert into auth.users(id) values($1)',[userId]);
  await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,'report@example.test','report','Report','owner','{}')",[userId,w]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
  await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
  async function cash(workspace,id,day,type,currency,units){
    const record='cashbox-entry/'+id;
    await db.query("insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,'settings',$2::jsonb,$3::jsonb,1,$4)",
      [workspace,JSON.stringify(record),JSON.stringify({id:record,date:day,type,legs:[{currency,units}]}),userId]);
  }
  for(let n=0;n<52;n++)await cash(w,'group-'+n,'2026-11-15','group-'+n,'USD','100');
  await cash(w,'eur','2026-11-30','expense','EUR','-200');
  await cash(w,'past','2026-10-31','past','USD','90000');
  await cash(w,'future','2026-12-01','future','USD','90000');
  await cash(other,'elsewhere','2026-11-15','other','USD','90000');
  const ctx={workspaceId:w,account:{role:'owner',permissions:[]}};
  const page=await db.query("select * from wow_fin.query_rows($1,$2::jsonb,'finance',$3::jsonb)",
    [w,JSON.stringify(ctx),JSON.stringify({tab:'reports',from:'2026-11-01',to:'2026-11-30'})]);
  assert.equal(page.rows.length,51,'the fixture exceeds the ordinary UI page and look-ahead row');
  const actions=createAssistantActions({moduleRpc:async(fn,action,data)=>(await db.query('select public.'+fn+'($1,$2::jsonb) v',[action,JSON.stringify(data)])).rows[0].v,
    provider:createAssistantProvider()});
  const report=await actions['assistant.inspect']({actor:{userId,sessionId},body:{mode:'report',month:'2026-11'}});
  assert.equal(report.more,false);assert.equal(report.rows.length,2);
  const usd=report.rows.find(row=>row.currency==='USD'),eur=report.rows.find(row=>row.currency==='EUR');
  assert.equal(Number(usd.inflow),52);assert.equal(Number(usd.outflow),0);assert.equal(Number(usd.net),52);assert.equal(usd.entries,'52');
  assert.equal(Number(eur.inflow),0);assert.equal(Number(eur.outflow),2);assert.equal(Number(eur.net),-2);assert.equal(eur.entries,'1');
});

test('personal questions, photos and audio use isolated inputs, durable receipts and live permission checks',async(t)=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  for(const name of ['finance','chat','assistant'])await db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  const workspace=randomUUID(),otherWorkspace=randomUUID();
  await db.query('insert into public.wow_workspaces(id,name) values($1,$2),($3,$4)',[workspace,'Company',otherWorkspace,'Separate company']);
  async function user(name,w,permissions){
    const userId=randomUUID(),sessionId=randomUUID();
    await db.query('insert into auth.users(id) values($1)',[userId]);
    await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,'custom',$5)",
      [userId,w,name+'@example.test',name,permissions]);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
    await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    return {userId,sessionId};
  }
  const allowed=['assistant.view','chat.view'];
  const employee=await user('employee',workspace,allowed),colleague=await user('colleague',workspace,allowed);
  const guest=await user('guest',workspace,['assistant.view']),other=await user('other',otherWorkspace,allowed);
  const moduleRpc=async(fn,action,data)=>(await db.query('select public.'+fn+'($1,$2::jsonb) v',[action,JSON.stringify(data)])).rows[0].v;
  const sent=[];
  let beforeReply=async()=>{};
  const provider=createAssistantProvider({apiKey:'test-fixture-fake-credential',model:'fixture-model',receiptKey:'ad'.repeat(32),
    webSearchEnabled:true,transcribeModel:'gpt-transcribe',fetch:async(url,options)=>{
      if(url.endsWith('/audio/transcriptions')){
        const audio=options.body.get('file');
        assert.equal(audio.type,'audio/wav');assert.equal(audio.size,6444);
        assert.equal(options.body.get('model'),'gpt-transcribe');assert.deepEqual(options.body.getAll('languages[]'),['ar']);
        assert.equal(options.body.has('prompt'),false);sent.push({audio:true});
        return Response.json({text:'كيف أنظّم وقتي؟',languages:[{code:'ar'}]});
      }
      const request=JSON.parse(options.body);
      sent.push({input:JSON.parse(request.input[0].content[0].text),tools:request.tools});
      await beforeReply();
      const web=request.tools.length>0;
      return Response.json({status:'completed',output:[...(web?[{type:'web_search_call',status:'completed'}]:[]),
        {type:'message',role:'assistant',content:[{type:'output_text',text:'Start with a plan.',annotations:web?[
          {type:'url_citation',url:'https://www.example.com/',title:'Public source',start_index:0,end_index:17}
        ]:[]}]}]});
    }});
  const actions=createAssistantActions({moduleRpc,provider});
  const call=(action,actor,body={})=>actions['assistant.'+action]({actor,body});
  const rejects=(promise,code)=>assert.rejects(promise,error=>error.message===code);
  await rejects(call('botStatus',guest),'ACCESS_DENIED');
  const initial=await call('botStatus',employee);
  assert.deepEqual(initial,{dailyLimit:12,usedToday:0,provider:{configured:true,webSearchConfigured:true,transcriptionConfigured:true,lastSuccessAt:null}});
  const draft={requestId:randomUUID(),lang:'en',message:'How can I plan my day?',history:[{role:'user',text:'earlier example'}]};
  await rejects(call('botReply',guest,draft),'ACCESS_DENIED');
  await rejects(call('botReply',employee,{...draft,roomId:randomUUID()}),'INVALID_ASSISTANT_INPUT');
  assert.equal(sent.length,0);
  const first=await call('botReply',employee,draft);
  assert.equal(first.cached,false);assert.match(first.answer.text,/^Start/);assert.deepEqual(first.answer.references,[]);
  assert.deepEqual(sent[0],{input:{question:draft.message,turns:draft.history},tools:[]});
  assert.equal((await call('botReply',employee,draft)).cached,true);
  assert.equal(sent.length,1);
  await rejects(call('botReply',employee,{...draft,message:'Different prompt'}),'IDEMPOTENCY_MISMATCH');
  // Even a matching UUID cannot return a different actor's or tenant's cached reply.
  assert.equal((await call('botReply',other,draft)).cached,false);
  assert.equal(sent.length,2);
  const web=await call('botReply',employee,{...draft,requestId:randomUUID(),webSearch:true,message:'General guidance, password: secret123'});
  assert.equal(web.answer.webSearched,true);assert.equal(web.answer.references[0].url,'https://www.example.com/');
  assert.deepEqual(sent[2].input,{question:'General guidance, [redacted]'});
  const wave=Buffer.alloc(6444);
  wave.write('RIFF');wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);wave.writeUInt32LE(16,16);
  wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);wave.writeUInt32LE(16000,24);wave.writeUInt32LE(32000,28);
  wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(wave.length-44,40);
  const voice={requestId:randomUUID(),lang:'ar',audio:wave.toString('base64')};
  const invalidWave=Buffer.from(wave);invalidWave.writeUInt32LE(44100,24);
  await rejects(call('botTranscribe',employee,{...voice,audio:invalidWave.toString('base64')}),'INVALID_ASSISTANT_INPUT');
  const transcribed=await call('botTranscribe',employee,voice);
  assert.deepEqual(transcribed,{requestId:voice.requestId,text:'كيف أنظّم وقتي؟',cached:false});
  assert.equal((await call('botTranscribe',employee,voice)).cached,true);
  assert.deepEqual(sent[3],{audio:true});assert.equal(sent.length,4);
  await rejects(call('botReply',employee,{...draft,requestId:voice.requestId}),'IDEMPOTENCY_MISMATCH');
  const status=await call('botStatus',employee);assert.equal(status.usedToday,3);assert.ok(status.provider.lastSuccessAt);
  const records=(await db.query('select mode,request_hash,sealed from wow_assist.requests join wow_assist.answers using(workspace,actor,request_id) where actor=$1',[employee.userId])).rows;
  assert.equal(records.length,3);assert(records.some(record=>record.mode==='bot-transcribe'));
  assert(records.every(record=>/^[a-f0-9]{64}$/.test(record.request_hash)&&!record.sealed.includes('وقت')&&!record.sealed.includes('plan')));
  beforeReply=()=>db.query("update public.wow_accounts set permissions=array['chat.view'] where id=$1",[colleague.userId]);
  await rejects(call('botReply',colleague,{...draft,requestId:randomUUID()}),'SESSION_REVOKED');
  assert.equal(sent.length,5);

  const receiptOnly=createAssistantProvider({receiptKey:'ad'.repeat(32)});
  const googleRequests=[];
  let providerFailed=false;
  const independentBot=createIndependentBot({enabled:true,geminiKey:'fixture-free-key-not-real',receipts:receiptOnly,imageEnabled:true,
    privateAudioKey:'fixture-private-audio-key',transcribeEnabled:true,variantEnabled:true,variantKey:'fixture-variant-key-only',
    fetch:async(url,options)=>{
      const request=JSON.parse(options.body);googleRequests.push(request);
      if(request.model==='gemini-3.1-flash-lite-image'){
        assert.equal(options.headers['x-goog-api-key'],'fixture-variant-key-only');
        assert.deepEqual(Object.keys(request).sort(),['input','model','response_format','store','stream']);
        assert.equal(request.store,false);
        assert.deepEqual(request.input[0],{type:'image',mime_type:image.mimeType,data:image.data});
        assert.deepEqual(request.response_format,{type:'image',mime_type:'image/jpeg',image_size:'1K'});
        return Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'image',mime_type:image.mimeType,data:image.data}]}]});
      }
      if(url.endsWith('/interactions')){
        assert.equal(options.headers['x-goog-api-key'],'fixture-private-audio-key');
        assert.deepEqual(request.input,[{type:'audio',mime_type:'audio/wav',data:voice.audio}]);
        return Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:'شلون رتّب وقتي؟'}]}]});
      }
      if(providerFailed)return new Response(null,{status:429});
      return new Response('data: '+JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:'Google fixture'}]}}]})+'\n\n',
        {headers:{'Content-Type':'text/event-stream'}});
    }});
  const isolated=createAssistantActions({moduleRpc,provider:receiptOnly,independentBot});
  const ask=(body)=>isolated['assistant.botReply']({actor:employee,body});
  const switched={...draft,requestId:randomUUID(),modelKey:'gemini-hydrogen'};
  await rejects(isolated['assistant.botReply']({actor:guest,body:switched}),'ACCESS_DENIED');
  await rejects(ask({...switched,app_state:{screen:'payroll'}}),'INVALID_ASSISTANT_INPUT');
  await rejects(ask({...switched,modelKey:'llama'}),'INVALID_ASSISTANT_INPUT');
  await rejects(ask({...switched,webSearch:true}),'AI_WEB_SEARCH_NOT_CONFIGURED');
  assert.equal(googleRequests.length,0);
  assert.equal((await ask(switched)).answer.text,'Google fixture');
  assert.equal((await ask(switched)).cached,true);
  await rejects(ask({...switched,modelKey:'gemini-flash-lite'}),'IDEMPOTENCY_MISMATCH');
  assert.equal(googleRequests.length,1);
  const bytes=await readFile(new URL('../assets/cad-materials/veined-veneer.jpg',import.meta.url));
  const image={mimeType:'image/jpeg',data:bytes.toString('base64')};
  const photo={...switched,requestId:randomUUID(),message:'Describe this photo',image};
  const oversizedFrame=Buffer.from(bytes);
  oversizedFrame.writeUInt16BE(3000,oversizedFrame.indexOf(Buffer.from([0xff,0xc0]))+7);
  const privateMetadata=Buffer.concat([bytes.subarray(0,2),Buffer.from([0xff,0xe1,0,6,69,120,105,102]),bytes.subarray(2)]);
  for(const data of ['!','/9j//9k=',oversizedFrame.toString('base64'),privateMetadata.toString('base64')]){
    await rejects(ask({...photo,image:{...image,data}}),'INVALID_ASSISTANT_INPUT');
  }
  await rejects(ask({...photo,image:{...image,ownerId:employee.userId}}),'INVALID_ASSISTANT_INPUT');
  await rejects(ask({...photo,webSearch:true}),'INVALID_ASSISTANT_INPUT');
  await rejects(call('botReply',employee,{...draft,requestId:randomUUID(),image}),'INVALID_ASSISTANT_INPUT');
  await rejects(isolated['assistant.botReply']({actor:guest,body:photo}),'ACCESS_DENIED');
  assert.equal(googleRequests.length,1);
  assert.equal((await ask(photo)).cached,false);
  assert.equal((await ask(photo)).cached,true);
  await rejects(ask({...photo,image:undefined}),'INVALID_ASSISTANT_INPUT');
  await rejects(ask({...switched,requestId:photo.requestId,message:photo.message}),'IDEMPOTENCY_MISMATCH');
  assert.deepEqual(googleRequests[1].contents,[
    {role:'user',parts:[{text:'earlier example'}]},
    {role:'user',parts:[{text:photo.message},{inlineData:image}]}
  ]);
  assert.deepEqual(Object.keys(googleRequests[1]).sort(),['contents','generationConfig','systemInstruction']);
  const variant={requestId:randomUUID(),lang:'ar',message:'صورة شبيهة',image};
  const createVariant=(actor,body)=>isolated['assistant.botVariant']({actor,body});
  await rejects(createVariant(guest,variant),'ACCESS_DENIED');
  await rejects(createVariant(employee,{...variant,history:[]}),'INVALID_ASSISTANT_INPUT');
  assert.deepEqual((await createVariant(employee,variant)).answer,image);
  assert.equal((await createVariant(employee,variant)).cached,true);
  await rejects(createVariant(employee,{...variant,message:'غيّر اللون'}),'IDEMPOTENCY_MISMATCH');
  await createVariant(employee,{...variant,requestId:randomUUID()});
  await rejects(createVariant(employee,{...variant,requestId:randomUUID()}),'AI_DAILY_LIMIT');
  const voiced={...voice,requestId:randomUUID()};
  const voiceAction=(actor,body)=>isolated['assistant.botTranscribe']({actor,body});
  await rejects(voiceAction(guest,voiced),'ACCESS_DENIED');
  await rejects(voiceAction(employee,{...voiced,chatId:randomUUID()}),'INVALID_ASSISTANT_INPUT');
  assert.deepEqual(await voiceAction(employee,voiced),{requestId:voiced.requestId,text:'شلون رتّب وقتي؟',cached:false});
  assert.equal((await voiceAction(employee,voiced)).cached,true);
  assert.equal(googleRequests.length,5);
  const personalStatus=await isolated['assistant.botStatus']({actor:employee});
  assert.equal(personalStatus.usedToday,8);
  assert.equal(personalStatus.provider.variantConfigured,true);
  assert.equal(personalStatus.provider.defaultModelKey,'gemini-flash-lite');
  assert.equal(personalStatus.provider.imageConfigured,true);
  assert.equal(personalStatus.provider.transcriptionVendor,'google');
  assert.equal((await moduleRpc('wow_assistant_service','status',employee)).usedToday,0);
  providerFailed=true;
  for(let attempt=0;attempt<3;attempt++)await rejects(ask({...switched,requestId:randomUUID()}),'AI_PROVIDER_UNAVAILABLE');
  await rejects(ask({...switched,requestId:randomUUID()}),'AI_CIRCUIT_OPEN');
  assert.equal(googleRequests.length,8);
  await db.query("update public.wow_accounts set permissions=array['assistant.view','chat.view','products.view'] where id=$1",[employee.userId]);
  const replacement=randomUUID();
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[replacement,employee.userId]);
  const epoch=(await db.query('select session_version from public.wow_accounts where id=$1',[employee.userId])).rows[0].session_version;
  await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,$3)',[replacement,employee.userId,epoch]);
  const actor={...employee,sessionId:replacement};
  await db.query("insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,'products','1',$2,1,$3)",
    [workspace,JSON.stringify({id:1,name:'Fixture object'}),employee.userId]);
  const spec={mode:'search',source:'products',query:'Fixture'};
  const work=await call('inspect',actor,spec);
  const reservation=await moduleRpc('wow_assistant_service','reserve',{...actor,spec,requestId:randomUUID(),
    requestHash:'f'.repeat(64),fingerprint:work.fingerprint,selected:[1],model:'work-fixture'});
  assert.equal(reservation.state,'reserved');
});

test('PostgreSQL scopes evidence, computes exact reports and enforces metering, receipts, revocation and visibility',async(t)=>{
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const read=name=>readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8');
  for(const name of ['finance','chat','assistant','assistant'])await db.exec(await read(name));
  const moduleRpc=async(fn,action,b)=>(await db.query('select public.'+fn+'($1,$2::jsonb) v',[action,JSON.stringify(b)])).rows[0].v;
  const w=randomUUID(),other=randomUUID();
  await db.query('insert into public.wow_workspaces(id,name) values($1,$2),($3,$4)',[w,'WOW',other,'Other']);
  let onGenerate=async()=>{},calls=0,lastInput;
  const receiptKey=Buffer.alloc(32,0xab);
  const provider=createAssistantProvider({apiKey:'test-fixture-fake-credential',model:'fixture-model',receiptKey:receiptKey.toString('hex'),
    async fetch(url,options){
      calls++;
      const envelope=JSON.parse(options.body);lastInput=JSON.parse(envelope.input[0].content[0].text);
      await onGenerate();
      const ref=lastInput.evidence[0].ref;
      const notes=lastInput.task==='chat'?[{refs:[ref],summary:'The speaker asks about a delivery.'}]:[{ref}];
      return Response.json({status:'completed',usage:{input_tokens:31,output_tokens:9},output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({notes})}]}]});
    }
  });
  const actions={...createChatActions({moduleRpc,storage:{}}),...createAssistantActions({moduleRpc,provider})};
  async function account(name,workspace=w,permissions=['assistant.view'],role='custom'){
    const userId=randomUUID(),sessionId=randomUUID();
    await db.query('insert into auth.users(id) values($1)',[userId]);
    await db.query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6)',[userId,workspace,name+'@invalid.test',name,role,permissions]);
    await db.query('insert into auth.sessions(id,user_id) values ($1,$2)',[sessionId,userId]);
    await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
    return {userId,sessionId,call:(action,body={})=>actions[action]({actor:{userId,sessionId},body})};
  }
  const owner=await account('owner',w,[],'owner'),outsider=await account('other',other,[],'owner');
  const viewer=await account('viewer',w,['assistant.view','products.view','chat.view']),basic=await account('basic');
  const none=await account('none',w,['products.view']);
  const store=async(workspace,writer,store,payload)=>db.query('insert into public.wow_records(workspace_id,updated_by,store,record_id,payload,revision) values($1,$2,$3,$4::jsonb,$5::jsonb,1)',[workspace,writer.userId,store,JSON.stringify(payload.id),JSON.stringify(payload)]);
  await store(w,owner,'products',{id:7,name:'Showroom oak',type:'Table',barcode:'X72',costing:{supplier:'secret-price-912'},password:'test-pass'});
  await store(w,owner,'products',{id:'p2',name:'Oak companion',type:'Chair',barcode:'X72'});
  await store(w,owner,'products',{id:'nested',name:{secret:'nestedprivate'},privateNote:'secret-price-912'});
  await store(w,owner,'products',{id:'arch',name:'Tombstone',isDeleted:true});
  await store(w,owner,'companies',{id:'VIP',name:'Private client',iban:'secret-price-912',buyerBank:'Private bank'});
  await store(w,owner,'invoices',{id:'i',invNo:'I-11',companyName:'Private client',notes:'secret-price-912'});
  await store(other,outsider,'products',{id:1,name:'Elsewhere oak'});
  await store(w,owner,'settings',{id:'cashbox-entry/test',date:'2026-11-20',type:'test',legs:[
    {currency:'USD',units:'999999999999999'},{currency:'USD',units:'-1'},{currency:'EUR',units:'-42'}],note:'secret-price-912'});
  const reject=(promise,code)=>assert.rejects(promise,e=>e.message===code);
  const cadUser=await account('cadworker',w,['manufacturing.view','assistant.view']);
  let cadCalls=0;
  const cadOptions={apiKey:'company-test-only-fixture',model:'company-model',receiptKey:receiptKey.toString('hex'),
    company:{org:'org-example',project:'proj_workshop'},fetch:async(url,options)=>{
      cadCalls++;assert.equal(url,'https://api.openai.com/v1/responses');
      assert.equal(options.headers['OpenAI-Organization'],'org-example');assert.equal(options.headers['OpenAI-Project'],'proj_workshop');
      const input=JSON.parse(options.body);assert.equal(input.store,false);assert.equal(input.model,'company-model');
      return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'{"answer":"Choose a furniture template."}'}]}]});
    }};
  const cadProvider=createAssistantProvider(cadOptions);
  const cadActions=createAssistantActions({moduleRpc,provider,cadProvider,companyWorkspace:w});
  const cadBody={requestId:randomUUID(),question:'Where do I begin?',lang:'en',
    context:{stage:'draw',partCount:0,missingMaterial:0,missingThickness:0,view:2,selectedDimensionsMm:null}};
  const ask=(actor,body=cadBody)=>cadActions['cad.ask']({actor,body});
  await reject(ask(outsider),'ACCESS_DENIED');await reject(ask(basic),'ACCESS_DENIED');
  await reject(ask(cadUser,{...cadBody,workspaceId:other}),'INVALID_ASSISTANT_INPUT');
  await reject(ask(cadUser,{...cadBody,context:{...cadBody.context,names:['private']}}),'INVALID_ASSISTANT_INPUT');
  assert.equal(cadCalls,0);
  assert.equal((await ask(cadUser)).answer,'Choose a furniture template.');
  assert.equal((await ask(cadUser)).answer,'Choose a furniture template.');assert.equal(cadCalls,1);
  await reject(ask(cadUser,{...cadBody,question:'Another question?'}),'IDEMPOTENCY_MISMATCH');
  const unbound=createAssistantActions({moduleRpc,provider,cadProvider:createAssistantProvider({...cadOptions,company:{project:'proj_workshop'}}),companyWorkspace:w});
  await reject(unbound['cad.ask']({actor:cadUser,body:cadBody}),'AI_NOT_CONFIGURED');
  assert.equal(cadCalls,1);
  const search={mode:'search',source:'all',query:'oak'};
  await reject(none.call('assistant.status'),'ACCESS_DENIED');
  const noRights=await basic.call('assistant.status');assert(Object.values(noRights.sources).every(v=>v===false));
  await reject(basic.call('assistant.inspect',search),'ACCESS_DENIED');
  await reject(viewer.call('assistant.inspect',{...search,source:'customers',userId:owner.userId}),'ACCESS_DENIED');
  const visible=await viewer.call('assistant.inspect',{...search,userId:owner.userId,workspaceId:other});
  assert.deepEqual(visible.rows.map(r=>r.title),['Oak companion','Showroom oak']);
  for(const query of ['secret-price-912','nestedprivate','Private client','Elsewhere','Tombstone','%_']){
    assert.deepEqual((await viewer.call('assistant.inspect',{...search,query})).rows,[]);
  }
  assert.equal((await owner.call('assistant.inspect',{...search,query:'secret-price-912'})).rows.length,0);
  const checks=await viewer.call('assistant.inspect',{mode:'checks',source:'products'});
  assert.equal(checks.rows.filter(r=>r.finding==='duplicateBarcode').length,2);
  assert(checks.rows.some(r=>r.finding==='missingName'&&r.record==='nested'));
  assert.equal((await outsider.call('assistant.inspect',search)).rows.length,1);
  const report={mode:'report',month:'2026-11'};
  await reject(viewer.call('assistant.inspect',report),'ACCESS_DENIED');
  const reported=await owner.call('assistant.inspect',report),usd=reported.rows.find(r=>r.currency==='USD'),eur=reported.rows.find(r=>r.currency==='EUR');
  assert.match(usd.net,/^9999999999999\.980*$/);assert.equal(usd.finding,'netIn');
  assert.match(eur.net,/^-0\.420*$/);assert.equal(eur.finding,'netOut');
  assert.equal((await owner.call('assistant.inspect',{...report,month:'2026-10'})).rows.length,0);
  const generate=(spec,preview,extra={})=>({...spec,fingerprint:preview.fingerprint,refs:[preview.rows[0].ref],lang:'ar',focus:'',requestId:randomUUID(),...extra});
  const req=generate(search,visible);
  let first=await viewer.call('assistant.generate',req);assert.equal(first.cached,false);assert.deepEqual(first.answer.notes,[{ref:'E1'}]);assert.equal(calls,1);
  assert((await viewer.call('assistant.generate',req)).cached);assert.equal(calls,1);
  await reject(viewer.call('assistant.generate',{...req,focus:'different'}),'IDEMPOTENCY_MISMATCH');
  await reject(viewer.call('assistant.generate',{...req,requestId:randomUUID(),refs:['E12']}),'INVALID_ASSISTANT_INPUT');assert.equal(calls,1);
  const status=await viewer.call('assistant.status');assert.equal(status.usedToday,1);assert(status.provider.lastSuccessAt);
  let ledger=(await db.query('select row_to_json(r)::text text from wow_assist.requests r where actor=$1',[viewer.userId])).rows;
  assert.equal(ledger.length,1);assert.doesNotMatch(ledger[0].text,/oak|secret-price|Showroom|Private client|"notes"/i);
  const {rows:[receipt]}=await db.query(`select a.sealed,r.request_hash from wow_assist.answers a
    join wow_assist.requests r using(workspace,actor,request_id)
    where a.workspace=$1 and a.actor=$2 and a.request_id=$3`,[w,viewer.userId,req.requestId]);
  assert.match(receipt.sealed,/^[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]+={0,2}$/);
  const [iv,encrypted]=receipt.sealed.split('.').map(part=>Buffer.from(part,'base64'));
  const plaintext=Buffer.from(JSON.stringify(first.answer));
  assert.equal(iv.length,12);
  assert.equal(encrypted.length,plaintext.length+16);
  function decryptReceipt(key,actor){
    const binding=JSON.stringify([1,actor.userId,actor.sessionId,req.requestId,receipt.request_hash,req.fingerprint]);
    const decipher=createDecipheriv('aes-256-gcm',key,iv);
    decipher.setAAD(Buffer.from(binding));
    decipher.setAuthTag(encrypted.subarray(-16));
    return Buffer.concat([decipher.update(encrypted.subarray(0,-16)),decipher.final()]);
  }
  assert.deepEqual(decryptReceipt(receiptKey,viewer),plaintext);
  assert.throws(()=>decryptReceipt(Buffer.alloc(32,0xcd),viewer));
  assert.throws(()=>decryptReceipt(receiptKey,outsider));
  assert.deepEqual(lastInput.evidence.map(e=>e.ref),['E1']);assert(!JSON.stringify(lastInput).includes('recordType')&&!JSON.stringify(lastInput).includes('p2'));
  await db.query("update public.wow_records set payload=jsonb_set(payload,'{name}','\"Changed oak\"') where workspace_id=$1 and store='products' and record_id='7'",[w]);
  await reject(viewer.call('assistant.generate',req),'AI_EVIDENCE_CHANGED');assert.equal(calls,1);
  const noProvider=createAssistantActions({moduleRpc,provider:createAssistantProvider()});
  await reject(noProvider['assistant.generate']({actor:basic,body:{}}),'AI_NOT_CONFIGURED');
  await reject(noProvider['assistant.generate']({actor:none,body:{}}),'ACCESS_DENIED');
  const chatActor=await account('chatreader',w,['assistant.view','chat.view']);
  const {roomId}=await owner.call('chat.group',{name:'Delivery room',members:[chatActor.userId]});
  const msg=await owner.call('chat.send',{roomId,requestId:randomUUID(),text:'Where is the delivery? sk-secretfixturekey123456'});
  await owner.call('chat.draft',{roomId,text:'Private draft only'});
  const chat={mode:'chat',roomId};
  assert.deepEqual((await chatActor.call('assistant.rooms')).rooms.map(r=>Object.keys(r).sort()),[['id','kind','name']]);
  await reject(viewer.call('assistant.inspect',chat),'ACCESS_DENIED');
  await reject(outsider.call('assistant.inspect',{...chat,sessionId:owner.sessionId}),'ACCESS_DENIED');
  const messages=await chatActor.call('assistant.inspect',chat),chatReq=generate(chat,messages);
  assert.match(messages.rows[0].text,/\[redacted\]/);
  assert(!JSON.stringify(messages).includes('Private draft'));
  onGenerate=async()=>{await chatActor.call('chat.hide',{roomId,messageId:msg.id});};
  await reject(chatActor.call('assistant.generate',chatReq),'AI_EVIDENCE_CHANGED');
  assert.deepEqual(Object.keys(lastInput.evidence[0]).sort(),['excerpt','ref']);
  assert(!JSON.stringify(lastInput).includes(owner.userId));
  assert.equal((await chatActor.call('assistant.inspect',chat)).rows.length,0);
  const second=await owner.call('chat.send',{roomId,requestId:randomUUID(),text:'Can it ship today?'});
  const secondReq=generate(chat,await chatActor.call('assistant.inspect',chat));
  onGenerate=async()=>{await owner.call('chat.member',{roomId,targetId:chatActor.userId,operation:'ban'});};
  await reject(chatActor.call('assistant.generate',secondReq),'ACCESS_DENIED');
  assert.equal((await chatActor.call('assistant.rooms')).rooms.length,0);
  assert.equal(second.id!==msg.id,true);
  onGenerate=async()=>{await db.query("update public.wow_sessions set closed_at=now() where session_id=$1",[viewer.sessionId]);};
  const fresh=await viewer.call('assistant.inspect',search);
  await reject(viewer.call('assistant.generate',generate(search,fresh)),'SESSION_REVOKED');
  assert.equal((await db.query("select count(*)::int n from wow_assist.requests where actor=$1 and state='done'",[viewer.userId])).rows[0].n,2);
  onGenerate=async()=>{};
  const ownerReq=generate(report,reported);let unblock,entered;
  const started=new Promise(resolve=>{entered=resolve;});
  onGenerate=()=>{entered();return new Promise(resolve=>{unblock=resolve;});};
  const inFlight=owner.call('assistant.generate',ownerReq);await started;
  await reject(owner.call('assistant.generate',ownerReq),'AI_IN_PROGRESS');
  await reject(owner.call('assistant.generate',{...ownerReq,requestId:randomUUID()}),'AI_BUSY');
  unblock();await inFlight;onGenerate=async()=>{};
  await db.query("update wow_assist.answers set expires_at=now()-interval '1 second' where request_id=$1",[ownerReq.requestId]);
  const count=calls;await reject(owner.call('assistant.generate',ownerReq),'AI_RECEIPT_EXPIRED');assert.equal(calls,count);
  await db.exec('select wow_assist.prune()');assert.equal((await db.query('select count(*)::int n from wow_assist.answers where request_id=$1',[ownerReq.requestId])).rows[0].n,0);
  // Real reservations from all concurrent callers count against the same hard workspace and per-account ceilings.
  onGenerate=async()=>{throw Error('upstream text and key must not escape');};
  for(let n=0;n<3;n++){await reject(owner.call('assistant.generate',{...ownerReq,requestId:randomUUID()}),'AI_PROVIDER_UNAVAILABLE');}
  await reject(owner.call('assistant.generate',{...ownerReq,requestId:randomUUID()}),'AI_CIRCUIT_OPEN');
  await db.query("update wow_assist.requests set finished_at=now()-interval '6 minutes' where state='failed'");
  onGenerate=async()=>{};
  let remaining=12-(await owner.call('assistant.status')).usedToday;
  for(let n=0;n<remaining;n++)await owner.call('assistant.generate',{...ownerReq,requestId:randomUUID()});
  await reject(owner.call('assistant.generate',{...ownerReq,requestId:randomUUID()}),'AI_DAILY_LIMIT');
  const otherPreview=await outsider.call('assistant.inspect',search);
  const timedRequest=generate(search,otherPreview);
  let timedCalls=0;
  const timedActions=createAssistantActions({moduleRpc,provider:createAssistantProvider({apiKey:'fixture-check-timeout',model:'fixture-model',receiptKey:'ab'.repeat(32),timeoutMs:5,
    fetch:(_url,{signal})=>new Promise((_resolve,rejectPromise)=>{timedCalls++;signal.addEventListener('abort',()=>rejectPromise(Error('cancelled')),{once:true});})
  })});
  const timed=()=>timedActions['assistant.generate']({actor:outsider,body:timedRequest});
  await reject(timed(),'AI_PROVIDER_TIMEOUT');await reject(timed(),'AI_PROVIDER_TIMEOUT');assert.equal(timedCalls,1);
  const {rows:timedMeta}=await db.query('select error_code,input_tokens from wow_assist.requests where request_id=$1',[timedRequest.requestId]);
  assert.deepEqual(timedMeta,[{error_code:'AI_PROVIDER_TIMEOUT',input_tokens:null}]);

  // Four sessions on the same workspace cannot race through the three-slot limit.
  const members=[outsider];
  for(const name of ['membera','memberb','memberc'])members.push(await account(name,other,['assistant.view','products.view']));
  const releases=[];onGenerate=()=>new Promise(release=>{releases.push(release);});
  const running=members.slice(0,3).map(m=>m.call('assistant.generate',generate(search,otherPreview)));
  for(let n=0;n<200&&releases.length<3;n++)await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(releases.length,3);
  await reject(members[3].call('assistant.generate',generate(search,otherPreview)),'AI_BUSY');
  for(const release of releases)release();await Promise.all(running);onGenerate=async()=>{};
  // Populate historical metadata to exercise the tenant-wide day boundary independently of the caller's quota.
  const used=(await db.query('select count(*)::int n from wow_assist.requests where workspace=$1',[other])).rows[0].n;
  await db.query(`insert into wow_assist.requests(workspace,actor,request_id,session_id,epoch,request_hash,evidence_hash,mode,model,state)
    select $1,$2,gen_random_uuid(),$3,1,repeat('a',64),repeat('a',64),'checks','fixture-model','done' from generate_series(1,$4::integer)`,
    [other,outsider.userId,outsider.sessionId,60-used]);
  await reject(members[3].call('assistant.generate',generate(search,otherPreview)),'AI_DAILY_LIMIT');
  await db.query(`update wow_assist.requests set started_at=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'-interval '1 second'
    where workspace=$1 and model='fixture-model' and mode='checks'`,[other]);
  assert.equal((await members[3].call('assistant.generate',generate(search,otherPreview))).cached,false);
  assert.deepEqual((await db.query("select relname from pg_class where relnamespace='wow_assist'::regnamespace and relkind='r' and not relrowsecurity")).rows,[]);
  const perms=await db.query("select has_function_privilege('authenticated','public.wow_assistant_service(text,jsonb)','execute') a,has_function_privilege('anon','public.wow_assistant_service(text,jsonb)','execute') b,has_table_privilege('authenticated','wow_assist.answers','select') c,has_schema_privilege('anon','wow_assist','usage') d,has_function_privilege('service_role','public.wow_assistant_service(text,jsonb)','execute') e");
  assert.deepEqual(perms.rows[0],{a:false,b:false,c:false,d:false,e:true});
});
