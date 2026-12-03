/* Only signed-off, hash-pinned recordings can enter the status playback path. */
(() => {
  "use strict";
  const reviewed = Object.freeze({}); // Licensed status recordings are added after download and listening review.
  let context, source, revision = 0;
  function stop() { revision++; if (source) { try { source.stop(); } catch {} source=null; } }
  async function play(cue) {
    stop();
    const run=revision;
    try {
      const host=window.parent, voice=host.WFMarkVoice, loud=host.WFVoiceLoudness;
      const scope=voice?.accountScope();
      if (!scope || !loud?.markPreferences().speechEnabled) return false;
      if (cue!=="guide" && !reviewed[cue]) return false;
      context ||= new (host.AudioContext||host.webkitAudioContext)();
      await context.resume();
      let bytes;
      if (cue==="guide") {
        const clip=await voice.helpClip(window.DesignerLanguage?.current()||"ar","cad");
        if (!clip) return false;
        bytes=await voice.audioBytes(clip);
      } else {
        const clip=reviewed[cue], response=await fetch(clip.path,{redirect:"error"});
        if (!response.ok) return false;
        bytes=await response.arrayBuffer();
        const actual=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
        if (actual!==clip.sha256) return false;
      }
      const buffer=await context.decodeAudioData(bytes);
      const sound=await loud.prepareMarkBuffer(buffer,{locale:"ar"});
      const pref=loud.markPreferences();
      if (!pref.speechEnabled || run!==revision || voice.accountScope()!==scope) return false;
      const gain=context.createGain(); gain.gain.value=pref.speechVolume; gain.connect(context.destination);
      source=context.createBufferSource(); source.buffer=sound; source.connect(gain);
      const active=source; active.onended=()=>{gain.disconnect(); if(source===active || !source) window.dispatchEvent(new Event("mark-designer-voice-end"));}; active.start(); window.dispatchEvent(new Event("mark-designer-voice-start")); return true;
    } catch {return false;}
  }
  window.addEventListener("pagehide",stop);
  // The hosted standalone Designer serves the same signed recordings as its parent shell.
  let loading;
  async function guide(topic){
    if(!["cad","materials"].includes(topic))return false;
    try{
      const host=window.parent;
      if(host.WFMarkHelp)return host.WFMarkHelp.open({topic,domain:'furniture'});
      if(!location.pathname.startsWith("/mark-designer/web/"))return false;
      if(!loading)loading=(async()=>{
        const css=document.createElement("link");css.rel="stylesheet";css.href="/mark-help.css?v=270";document.head.append(css);
        for(const [key,url] of [["WFMarkVoiceProfile","mark-voice-profile.js?v=270"],["WFMarkVoice","mark-voice.js?v=295"],["WFVoiceLoudness","voice-loudness.js?v=270"],["WFMarkHelpCopy","mark-help-copy.js?v=326"],["WFMarkHelp","mark-help.js?v=271"]]){
          if(window[key])continue;
          await new Promise((resolve,reject)=>{const el=document.createElement("script");el.src="/"+url;el.onload=resolve;el.onerror=reject;document.head.append(el);});
        }
      })().catch(error=>{loading=null;throw error;});
      await loading;
      return !document.hidden&&window.WFMarkHelp?.open({topic,domain:'furniture'});
    }catch{return false;}
  }
  window.MarkDesignerVoice=Object.freeze({play,stop,guide,hasStatusAudio:!!reviewed.working && !!reviewed.ready});
})();

