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
      context ||= new (window.AudioContext||window.webkitAudioContext)();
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
  window.MarkDesignerVoice=Object.freeze({play,stop,hasStatusAudio:!!reviewed.working && !!reviewed.ready});
})();

