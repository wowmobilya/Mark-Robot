const narration={
  ar:'هلق خلّينا نركّب الطقم، قطعة قطعة. منراجع المقاسات عالرسم، ومنجرّب الوصلات قبل الغرا. إذا في غرا، منلتزم بالكمية ووقت الكبس المكتوبين على العبوة. بعد الشاسيه منركّب دعم المقعد، وبعدين الإسفنج والكسوة. وبالآخر منتأكد من المحاذاة ومنقيس الطقم بعد التجميع.',
  en:'Let’s assemble the set, piece by piece. Check the drawing and dry-fit each joint. Where adhesive is specified, follow the product instructions for coverage and clamping time. After the frame, fit the seat support, foam and covers. Check alignment and measure the finished set.',
  tr:'Takımı parça parça birleştirelim. Çizimdeki ölçüleri kontrol edin ve bağlantıları tutkalsız deneyin. Tutkal kullanıyorsanız ürünün sarfiyat ve presleme süresine uyun. İskeleti tamamladıktan sonra oturak desteğini, süngeri ve döşemeyi takın. Son olarak hizayı ve takımın ölçülerini kontrol edin.',
  fr:'Montons cet ensemble, pièce par pièce. Vérifiez les cotes et faites un montage à blanc. Pour les assemblages collés, respectez le grammage et le temps de serrage de la fiche produit. Après la carcasse, posez la suspension, la mousse et les housses. Contrôlez l’alignement et les dimensions finales.',
  ru:'Соберём комплект по деталям. Сверьте размеры с чертежом и примерьте соединения без клея. Если нужен клей, соблюдайте расход и время прижима по инструкции производителя. После каркаса установите опоры сидений, мягкий наполнитель и обивку. Проверьте совмещение деталей и размеры готового комплекта.'
};
export const assemblyNarration=lang=>narration[lang]||narration.en;
export async function prepareAssemblyVoice(lang,signal,source){
  if(!source)return null;
  signal.throwIfAborted();
  const local=source==='local-mark',prefs=globalThis.WFVoiceLoudness?.markPreferences?.();
  if(prefs?.speechEnabled===false||prefs?.speechVolume===0)return null;
  const CTX=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!CTX)throw Error('audio-unavailable');
  const ctx=new CTX();let player,destination,disposed=false;
  function dispose(){
    if(disposed)return;disposed=true;signal.removeEventListener('abort',dispose);
    try{player?.stop();}catch{}
    player?.disconnect();destination?.stream.getTracks().forEach(track=>track.stop());void ctx.close().catch(()=>{});
  }
  signal.addEventListener('abort',dispose,{once:true});
  try{
    await ctx.resume();
    let blob=source;
    if(local){
      const engine=globalThis.WFReferenceVoice;
      if(!engine||!globalThis.WFMarkVoiceProfile||!globalThis.WFVoiceLoudness?.prepareMarkBuffer)throw Error('mark-voice-unavailable');
      const status=engine.getStatus(lang);
      if(!status.ready&&!(await engine.refresh(lang)).ready)throw Error('mark-voice-unavailable');
      signal.throwIfAborted();
      blob=await engine.synthesize(assemblyNarration(lang),{locale:lang,dialect:'sy',signal});
    }
    if(!(blob instanceof Blob)||!blob.size||blob.size>32*1024*1024)throw Error('invalid-audio');
    signal.throwIfAborted();let buffer=await ctx.decodeAudioData(await blob.arrayBuffer());
    if(!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>300)throw Error('invalid-audio');
    if(local)buffer=await globalThis.WFVoiceLoudness.prepareMarkBuffer(buffer,{signal});
    signal.throwIfAborted();player=ctx.createBufferSource();player.buffer=buffer;
    const gain=ctx.createGain();gain.gain.value=prefs?.speechVolume??1;
    destination=ctx.createMediaStreamDestination();player.connect(gain);gain.connect(destination);
    return {track:destination.stream.getAudioTracks()[0],duration:buffer.duration,start:()=>player.start(),dispose};
  }catch(e){dispose();throw e;}
}
