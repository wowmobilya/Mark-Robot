(function(root){
  'use strict';
  const rate=16000,maxSeconds=20,maxBytes=2*1024*1024;
  const decoder=()=>root.OfflineAudioContext||root.webkitOfflineAudioContext;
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
  root.WFChatCloudAudio=Object.freeze({encode,supported:()=>typeof decoder()==='function'});
})(globalThis);
