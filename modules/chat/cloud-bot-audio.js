(function(root){
  'use strict';
  const rate=16000,maxSeconds=20,maxBytes=2*1024*1024;
  const decoder=()=>root.OfflineAudioContext||root.webkitOfflineAudioContext;
  const playbackContext=()=>root.AudioContext||root.webkitAudioContext;
  const canPlay=()=>typeof playbackContext()==='function'&&!!root.WFVoiceLoudness?.prepareMarkBuffer;
  function wav(channels,length){
    const bytes=new Uint8Array(44+length*2),view=new DataView(bytes.buffer);
    const word=(offset,value)=>{for(let i=0;i<value.length;i++)bytes[offset+i]=value.charCodeAt(i);};
    word(0,'RIFF');view.setUint32(4,bytes.length-8,true);word(8,'WAVE');word(12,'fmt ');
    view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
    view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);
    view.setUint16(34,16,true);word(36,'data');view.setUint32(40,length*2,true);
    for(let i=0;i<length;i++){
      let total=0;
      for(const channel of channels)total+=channel[i];
      const sample=Math.max(-1,Math.min(1,total/channels.length));
      view.setInt16(44+i*2,sample<0?sample*32768:sample*32767,true);
    }
    return bytes;
  }
  async function encode(blob,signal){
    if(signal?.aborted)throw Error('REQUEST_CANCELLED');
    const Offline=decoder();
    if(!Offline||!blob?.size||blob.size>maxBytes)throw Error('INVALID_AUDIO');
    const data=await blob.arrayBuffer();
    const decoded=await new Offline(1,1,rate).decodeAudioData(data);
    if(signal?.aborted)throw Error('REQUEST_CANCELLED');
    if(decoded.sampleRate!==rate||decoded.duration>maxSeconds||decoded.duration<0.3||decoded.numberOfChannels>8)
      throw Error('INVALID_AUDIO');
    const channels=Array.from({length:decoded.numberOfChannels},(_,index)=>decoded.getChannelData(index));
    const bytes=wav(channels,decoded.length);
    let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return root.btoa(binary);
  }
  async function playReply(fetchAudio,{signal,onStart}={}){
    if(!canPlay()||signal?.aborted)throw Error('VOICE_UNAVAILABLE');
    const volume=root.WFVoiceLoudness,prefs=volume.markPreferences();
    if(!prefs.speechEnabled||!prefs.speechVolume)throw Error('VOICE_MUTED');
    const Context=playbackContext(),context=new Context();
    const close=()=>{if(context.state!=='closed')context.close().catch(()=>{});};
    const check=()=>{if(signal?.aborted||root.document.hidden)throw Error('REQUEST_CANCELLED');};
    signal?.addEventListener('abort',close,{once:true});
    try{
      const [audio]=await Promise.all([fetchAudio(),context.resume()]);
      check();
      const data=audio?.data;
      if(audio?.mime!=='audio/mpeg'||!(/^[a-f0-9]{64}$/).test(audio.sha256)||typeof data!=='string'||!data.length||data.length>220000)throw Error('INVALID_AUDIO');
      const raw=root.atob(data);
      if(!raw.length||raw.length>160*1024)throw Error('INVALID_AUDIO');
      const bytes=Uint8Array.from(raw,char=>char.charCodeAt(0));
      const hash=await root.crypto.subtle.digest('SHA-256',bytes);
      const hex=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
      if(hex!==audio.sha256)throw Error('INVALID_AUDIO');
      check();
      const decoded=await context.decodeAudioData(bytes.buffer);
      const buffer=await volume.prepareMarkBuffer(decoded,{signal});
      check();
      const current=volume.markPreferences();
      if(!current.speechEnabled||!current.speechVolume)throw Error('VOICE_MUTED');
      await new Promise((resolve,reject)=>{
        const source=context.createBufferSource(),gain=context.createGain();
        const finish=()=>{signal?.removeEventListener('abort',finish);resolve();};
        source.buffer=buffer;source.connect(gain);gain.gain.value=current.speechVolume;gain.connect(context.destination);
        source.onended=finish;signal?.addEventListener('abort',finish,{once:true});
        try{source.start();onStart?.();}catch(error){signal?.removeEventListener('abort',finish);reject(error);}
      });
    }finally{
      signal?.removeEventListener('abort',close);
      close();
    }
  }
  root.WFChatCloudAudio=Object.freeze({encode,supported:()=>typeof decoder()==='function',canPlay,playReply});
})(globalThis);
