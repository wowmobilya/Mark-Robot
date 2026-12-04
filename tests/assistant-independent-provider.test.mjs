import test from 'node:test';
import assert from 'node:assert/strict';
import {createAssistantProvider} from '../supabase/functions/wow-cloud/modules/assistant-provider.mjs';
import {createIndependentBot} from '../supabase/functions/wow-cloud/modules/assistant-independent-provider.mjs';

const receipts=createAssistantProvider({receiptKey:'51'.repeat(32)});
const geminiKey='fixture-free-key-only';
const privateAudioKey='fixture-private-audio-only';
const candidate=(text,finishReason)=>({candidates:[{content:{parts:[{text}]},finishReason}]});
const event=data=>'data: '+JSON.stringify(data)+'\r\n\r\n';
function stream(frames){
  const bytes=new TextEncoder().encode(frames.join(''));
  let offset=0;
  return new Response(new ReadableStream({pull(controller){
    if(offset>=bytes.length){controller.close();return;}
    controller.enqueue(bytes.slice(offset,offset+=7));
  }}),{headers:{'Content-Type':'text/event-stream; charset=utf-8'}});
}

test('independent catalog and split UTF-8 events work across the five app language routes',async()=>{
  const cases={ar:['Arabic','أهلاً'],en:['English','Hello'],tr:['Turkish','Merhaba'],fr:['French','Salut'],ru:['Russian','Привет']};
  let expected=null,attempts=0;
  const bot=createIndependentBot({enabled:true,geminiKey,receipts,async fetch(url,options){
    attempts++;
    const body=JSON.parse(options.body);
    assert.equal(options.headers['x-goog-api-key'],geminiKey);
    assert.equal(new URL(url).hostname,'generativelanguage.googleapis.com');
    assert.equal(new URL(url).search,'?alt=sse');
    assert.equal(options.redirect,'error');
    assert.match(url,expected.advanced?/gemini-4-hydrogen:/u:/gemini-3\.5-flash-lite:/u);
    assert.match(body.systemInstruction.parts[0].text,new RegExp(expected.language));
    assert.equal(body.generationConfig.thinkingConfig.thinkingLevel,expected.advanced?'LOW':'MINIMAL');
    assert.equal(Object.hasOwn(body,'tools'),false);
    assert.deepEqual(Object.keys(body).sort(),['contents','generationConfig','systemInstruction']);
    assert.deepEqual(body.contents,[{role:'user',parts:[{text:'Question'}]}]);
    return stream([event(candidate(expected.reply)),event({candidates:[{finishReason:'STOP'}],
      usageMetadata:{promptTokenCount:9,candidatesTokenCount:4,thoughtsTokenCount:2}})]);
  }});
  assert.equal(receipts.configured,false);
  assert.equal(bot.configured,true);
  assert.deepEqual(bot.models.map(model=>[model.key,model.vendor]),[['gemini-flash-lite','google'],['gemini-hydrogen','google']]);
  assert.equal(bot.webSearchConfigured,false);
  assert.equal(bot.transcriptionConfigured,false);
  for(const [lang,[language,reply]] of Object.entries(cases)){
    expected={language,reply,advanced:lang==='ru'};
    const result=await bot.reply({lang,message:'Question',history:[],modelKey:expected.advanced?'gemini-hydrogen':undefined});
    assert.deepEqual(result,{answer:{text:reply,webSearched:false,references:[]},usage:{inputTokens:9,outputTokens:6}});
  }
  for(const modelKey of ['llama','meta','mistral-small','some-unknown-model']){
    await assert.rejects(bot.reply({modelKey,lang:'en',message:'unused',history:[]}),{code:'INVALID_ASSISTANT_INPUT'});
  }
  assert.equal(attempts,5);
  const encrypted=await receipts.seal({text:'Private'},'employee and request');
  assert.deepEqual(await receipts.open(encrypted,'employee and request'),{text:'Private'});
  await assert.rejects(receipts.open(encrypted,'other employee'),{code:'AI_RESULT_UNAVAILABLE'});
});

test('no retries or completed reply on transport error, a refusal or a truncated stream',async()=>{
  const frames=[
    [()=>new Response('unavailable',{status:429}),'AI_PROVIDER_UNAVAILABLE'],
    [()=>stream([event(candidate('Unfinished'))]),'AI_PROVIDER_OUTPUT'],
    [()=>stream([event({promptFeedback:{blockReason:'SAFETY'}})]),'AI_PROVIDER_REFUSAL']
  ];
  for(const [response,code] of frames){
    let calls=0;
    const bot=createIndependentBot({enabled:true,geminiKey,receipts,fetch:async()=>{calls++;return response();}});
    await assert.rejects(bot.reply({lang:'en',message:'Question',history:[]}),{code});
    assert.equal(calls,1);
  }
  const bot=createIndependentBot({enabled:true,geminiKey,receipts,timeoutMs:10,
    fetch:async(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)))});
  await assert.rejects(bot.reply({lang:'en',message:'Question',history:[]}),{code:'AI_PROVIDER_TIMEOUT'});
});

test('speech is separately enabled with a distinct key and sends only the clip and language',async()=>{
  assert.equal(createIndependentBot({enabled:false,geminiKey,receipts}),undefined);
  assert.equal(createIndependentBot({enabled:true,geminiKey}).configured,false);
  const withoutPrivateProject=createIndependentBot({enabled:true,geminiKey,receipts,transcribeEnabled:true,privateAudioKey:geminiKey});
  assert.equal(withoutPrivateProject.transcriptionConfigured,false);
  let returned='وين أقرب محطة؟';
  const bytes=new Uint8Array(6444);
  const bot=createIndependentBot({enabled:true,geminiKey,privateAudioKey,receipts,transcribeEnabled:true,
    async fetch(url,options){
      assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/interactions');
      assert.equal(options.headers['x-goog-api-key'],privateAudioKey);
      assert.equal(options.headers['Api-Revision'],'2026-05-20');
      const {input,...body}=JSON.parse(options.body);
      assert.deepEqual(body,{model:'gemini-3.5-transcribe',store:false,stream:false,
        generation_config:{transcription_config:{language_codes:[],mode:{type:'verbatim'}}}});
      assert.equal(input.length,1);
      assert.equal(input[0].mime_type,'audio/wav');
      assert.equal(atob(input[0].data).length,bytes.length);
      return Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:returned}]}]});
    }});
  assert.equal(bot.transcriptionConfigured,true);
  assert.deepEqual((await bot.transcribe({lang:'ar',bytes})).answer,{text:returned});
  returned='';
  assert.deepEqual((await bot.transcribe({lang:'ar',bytes})).answer,{text:''});
});
