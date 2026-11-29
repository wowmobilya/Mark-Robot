'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),profile=require('../mark-voice-profile.js');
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
  for(const file of ['index.html','platform/index.html']){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    const start=html.indexOf('mark-voice-profile.js?v=270');assert.ok(start>=0,file);
    assert.ok(start<html.indexOf('voice-loudness.js?v=270'),file);
    assert.ok(start<html.indexOf('mark-voice.js?v=270'),file);
    assert.ok(html.includes('voice-profile-settings.js?v=270'),file);
  }
});
