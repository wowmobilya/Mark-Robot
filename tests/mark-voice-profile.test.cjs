'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),profile=require('../mark-voice-profile.js');
const source=fs.readFileSync(path.join(root,'mark-voice.js'),'utf8');
function voiceRuntime(options={}){
  const selected=Object.hasOwn(options,'profile')?options.profile:profile,requests=[];
  const window={};if(selected!==undefined)window.WFMarkVoiceProfile=selected;
  const context={window,document:{baseURI:'https://mark.test/app/',currentScript:{src:'https://mark.test/app/mark-voice.js'}},URL,TextDecoder,crypto:crypto.webcrypto,
    async fetch(input,settings){
      const url=new URL(input);requests.push(url.href);
      assert.equal(url.origin,'https://mark.test');assert.ok(url.pathname.startsWith('/app/assets/'));
      assert.equal(settings.credentials,'omit');assert.equal(settings.redirect,'error');
      const file=url.pathname.slice('/app/'.length),bytes=options.files?.get(file)||fs.readFileSync(path.join(root,file));
      return new Response(bytes);
    }};
  vm.runInNewContext(source,context);
  return {voice:window.WFMarkVoice,requests};
}
test('the installed shared profile matches every released original Mark catalog and identity sample',()=>{
  for(const name of ['mark-admin','mark-help']){
    const catalog=JSON.parse(fs.readFileSync(path.join(root,'assets',name,'metadata.json'),'utf8'));
    assert.equal(catalog.voice,profile.name);assert.equal(catalog.voiceId,profile.provider.voiceId);
    assert.equal(catalog.stability,profile.generation.voice_stability);assert.equal(catalog.voiceEffect,profile.generation.voiceEffect);
  }
  const reference=fs.readFileSync(path.join(root,profile.reference.path));
  assert.equal(crypto.createHash('sha256').update(reference).digest('hex'),profile.reference.sha256);
  assert.equal(profile.fallback,'written-text');assert.equal(profile.automaticVoiceSubstitution,false);
  for(const value of [profile,...Object.values(profile).filter(x=>x&&typeof x==='object')])assert.equal(Object.isFrozen(value),true);
});
test('both deployed shells load the same voice profile before the loudness and original voice catalog',()=>{
  const versions=[];
  for(const file of ['index.html','platform/index.html']){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    const assets=[...html.matchAll(/<script\b[^>]*\bsrc="(?:\.\.\/)?([^"?]+)\?v=(\d+)"/g)].map(m=>({name:m[1],version:m[2]}));
    const start=assets.findIndex(a=>a.name==='mark-voice-profile.js');assert.ok(start>=0,file);
    assert.ok(start<assets.findIndex(a=>a.name==='voice-loudness.js'),file);
    assert.ok(start<assets.findIndex(a=>a.name==='mark-voice.js'),file);
    const names=['mark-voice-profile.js','voice-loudness.js','mark-voice.js','voice-profile-settings.js'];
    for(const name of names)assert.equal(assets.filter(a=>a.name===name).length,1,file+' '+name);
    versions.push(names.map(name=>assets.find(a=>a.name===name).version));
  }
  assert.deepEqual(versions[0],versions[1]);
});

test('the runtime shared profile authorizes every committed original recording',async()=>{
  const {voice}=voiceRuntime();assert.equal(voice.voice,profile.name);
  const identity=JSON.parse(fs.readFileSync(path.join(root,'assets/robot-identity/metadata.json'),'utf8'));
  for(const locale of ['ar','en','tr','fr','ru']){
    const clip=voice.identity(locale);assert.equal(clip.text,identity.voices[locale].text);
    const bytes=await voice.audioBytes(clip);
    assert.equal(crypto.createHash('sha256').update(Buffer.from(bytes)).digest('hex'),identity.voices[locale].sha256);
  }
  for(const [directory,lookup] of [['mark-admin','adminClip'],['mark-help','helpClip']]){
    const catalog=JSON.parse(fs.readFileSync(path.join(root,'assets',directory,'metadata.json'),'utf8'));
    for(const [key,recorded] of Object.entries(catalog.clips)){
      const clip=await voice[lookup]('ar',key);assert.equal(clip.text,recorded.text);
      assert.equal(Buffer.from(await voice.audioBytes(clip)).length,fs.statSync(path.join(root,recorded.path)).size);
    }
  }
});

test('recording provenance must match the selected profile before any original voice can play',async()=>{
  for(const change of [
    value=>{value.name='Different voice';},value=>{value.provider.name='Different provider';},
    value=>{value.provider.modelName='Different model';},value=>{value.provider.voiceId++;},
    value=>{value.generation.voice_stability=.75;},value=>{value.generation.voiceEffect='OTHER';}
  ]){
    const selected=structuredClone(profile);change(selected);
    const {voice,requests}=voiceRuntime({profile:selected});
    assert.equal(voice.identity('ar'),null);
    assert.equal(voice.identity('en'),null);
    await assert.rejects(voice.adminClip('ar','ready'),{message:'VOICE_UNAVAILABLE'});
    await assert.rejects(voice.helpClip('ar','materials'),{message:'VOICE_UNAVAILABLE'});
    assert.ok(requests.every(url=>url.includes('metadata.json')),'a different profile cannot reach original audio bytes');
  }
});

test('missing or malformed fixed profiles leave every speech surface unavailable without fetching media',async()=>{
  const malformed=[undefined,null,{},[],...[
    value=>{delete value.provider;},value=>{value.provider.voiceId='224932';},
    value=>{value.provider.modelId=0;},value=>{value.generation.voice_stability=NaN;},
    value=>{value.generation.language='Turkish';},value=>{value.automaticVoiceSubstitution=true;},
    value=>{value.fallback='device';},value=>{value.reference.sha256='invalid';},
    value=>{value.reference.path='https://other.test/ar.mp3';},value=>{value.reference.path='assets/robot-identity/../ar.mp3';}
  ].map(change=>{const selected=structuredClone(profile);change(selected);return selected;})];
  for(const selected of malformed){
    const {voice,requests}=voiceRuntime({profile:selected});
    assert.equal(voice.identity('ar'),null);
    assert.equal(await voice.adminClip('ar','ready'),null);
    assert.equal(await voice.helpClip('ar','materials'),null);
    await assert.rejects(voice.audioBytes({url:profile.reference.path,sha256:profile.reference.sha256}),{message:'VOICE_UNAVAILABLE'});
    assert.deepEqual(requests,[]);
  }
});

test('the Arabic reference path and digest come from the profile and reject mismatched original bytes',async()=>{
  for(const [pathValue,hashValue] of [
    [profile.reference.path,'0'.repeat(64)],['assets/robot-identity/tr.mp3',profile.reference.sha256]
  ]){
    const selected=structuredClone(profile);selected.reference={path:pathValue,sha256:hashValue};
    const {voice,requests}=voiceRuntime({profile:selected}),clip=voice.identity('ar');
    assert.equal(new URL(clip.url,'https://mark.test/app/').pathname,'/app/'+pathValue);
    assert.equal(clip.sha256,hashValue);
    await assert.rejects(voice.audioBytes(clip),{message:'VOICE_INTEGRITY'});
    assert.equal(new URL(requests[0]).pathname,'/app/'+pathValue);
  }
});

test('profile authority retains pinned catalog bytes and rejects copied or altered recording data',async()=>{
  for(const [directory,lookup,key] of [['mark-admin','adminClip','ready'],['mark-help','helpClip','materials']]){
    const file='assets/'+directory+'/metadata.json',bytes=fs.readFileSync(path.join(root,file));
    const {voice}=voiceRuntime({files:new Map([[file,Buffer.concat([bytes,Buffer.from(' ')])]])});
    await assert.rejects(voice[lookup]('ar',key),{message:'VOICE_INTEGRITY'});
  }
  const {voice}=voiceRuntime({files:new Map([[profile.reference.path,Buffer.from('changed recording')]])});
  const clip=voice.identity('ar');
  await assert.rejects(voice.audioBytes({...clip}),{message:'VOICE_UNAVAILABLE'});
  await assert.rejects(voice.audioBytes(clip),{message:'VOICE_INTEGRITY'});
});
