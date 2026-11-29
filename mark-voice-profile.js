/* Canonical Mark voice configuration for both applications and future features. */
(function(root,factory){'use strict';const profile=factory();if(typeof module==='object'&&module.exports)module.exports=profile;if(root)root.WFMarkVoiceProfile=profile;})(typeof window==='object'?window:globalThis,function(){
  'use strict';
  return Object.freeze({
    id:'mark-original-syrian-v1',version:1,
    name:'Mark - Natural Conversations',
    provider:Object.freeze({name:'Artlist',voiceId:224932,modelId:2070,modelName:'Eleven v3'}),
    generation:Object.freeze({language:'Arabic',voice_stability:0.5,voiceEffect:'NONE'}),
    dialect:Object.freeze({locale:'ar-SY',region:'Damascus',normalizer:'WFArabicReportSpeech',numerals:'contextual-syrian',verification:'A requested style and curated lexicon; each generated recording still requires auditory review.'}),
    processing:Object.freeze({targetLufs:-13,maxGainDb:4.5,peakCeilingDb:-1.2,pitchShift:0,defaultRate:1}),
    reference:Object.freeze({path:'assets/robot-identity/ar.mp3',sha256:'890d644129456c4f77cefe9402ecdb380944a401a11ca1e9681269f1a636d0b7'}),
    fallback:'written-text',automaticVoiceSubstitution:false,
    workflow:'Keep the original provider identity, reviewed scripts and pinned hashes. Reuse this profile for all new Mark speech.'
  });
});
