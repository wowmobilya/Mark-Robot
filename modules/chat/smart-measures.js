(function(root,factory){
  'use strict';
  const measures=factory();
  if(typeof module==='object'&&module.exports)module.exports=measures;
  else root.WOWChatMeasures=measures;
})(globalThis,function(){
  'use strict';
  // Exponents relative to millimetres. Require a shared trailing unit or repeat it on every axis.
  const units=[
    [0,/^(?:mm|مم|ملم|ملليمتر|مليمتر|ميليمتر|миллиметр(?:а|ов)?|мм|millimet(?:ers?|res?)|millimètres?|milimetre)$/u],
    [1,/^(?:cm|سم|سنتيمتر|سنتيمترات|см|сантиметр(?:а|ов)?|centimet(?:ers?|res?)|centimètres?|santimetre)$/u],
    [3,/^(?:m|م|متر|امتار|أمتار|м|метр(?:а|ов)?|met(?:ers?|res?)|mètres?)$/u]
  ];
  const preceding=/(?:^| )(?:x|id|sku|رقم|موعد|الموعد|موعدنا|انتهاء|ساعة|الساعة|الساعه|وقت|سالب|minus|eksi|moins|минус|saat|at|à|в|price|سعر|السعر|مبلغ|amount|code|كود)[: ]*$/u;
  const currency=/(?:^|[ :])(usd|eur|try|tl|gbp|dollars?|pounds?|دولار|ليرة|ريال|جنيه)(?!\p{L})/u;
  const compound=/^(?:مربع|مكعب|لكل|square|cubed|per\b|kare|küp|carré|куб|кв\.|بتوقيت|مساء|صباح|ago\b|later\b)/u;
  const unitType=word=>units.find(([,pattern])=>pattern.test(word))?.[0];
  const labels={ar:['مم','سم',null,'م'],ru:['мм','см',null,'м'],en:['mm','cm',null,'m']};
  // Accept at most three decimal places. Integer thousandths avoid binary fraction drift.
  function format(n,places){
    const digits=String(n).padStart(places+1,'0');
    const tail=digits.slice(-places).replace(/0+$/u,'');
    return digits.slice(0,-places)+(tail?'.'+tail:'');
  }
  function convert(text,lang){
    if(typeof text!=='string'||text.length>512||/[\x00-\x08\x0b\x0c\x0e-\x1f\p{Cf}\p{Sc}№<>@#_%\/\\^²³±≈~]/u.test(text))return '';
    const value=text.normalize('NFC').toLowerCase().replace(/[٠-٩۰-۹]/gu,d=>String(d.charCodeAt(0)&15))
      .replace(/[\u0640\u064b-\u065f]/gu,'').replace(/\s+/gu,' ').trim()
      .replace(/(سنتي|ملي|ميلي) متر/gu,'$1متر').replace(/(\p{L})x(?= *\d)/gu,'$1 ×');
    const start=value.search(/\d/u);
    if(start<0||start>0&&!/[ (:]$/u.test(value.slice(0,start)))return '';
    const prefix=value.slice(0,start).trim();
    if(/\p{N}|[\p{Pd}−+×*]$/u.test(prefix)||preceding.test(prefix)||currency.test(prefix))return '';
    let rest=value.slice(start);
    const axes=[],types=[];
    for(;;){
      const match=/^(0|[1-9]\d{0,5})(?:([.,٫])(\d{1,3}))?(?: *(?!x(?: |\d))(\p{L}+))?/u.exec(rest);
      if(!match||axes.length===3)return '';
      const [,whole,separator,part='',unit]=match;
      // "1,200" and "1.200" could each mean a decimal or a grouped integer.
      if(whole!=='0'&&part.length===3&&separator!=='٫')return '';
      const n=Number(whole+part.padEnd(3,'0'));
      if(!n)return '';
      axes.push(n);
      const type=unitType(unit);
      if(unit&&type===undefined)return '';
      types.push(type);
      rest=rest.slice(match[0].length).trimStart();
      if(!/^[×*x]/u.test(rest))break;
      rest=rest.slice(1).trimStart();
    }
    const source=types.at(-1);
    if(source===undefined||!(types.every(t=>t===source)||types.slice(0,-1).every(t=>t===undefined)))return '';
    if(/[\p{N}\p{Pd}−+×*=]/u.test(rest)||compound.test(rest)||currency.test(rest))return '';
    if(rest.split(/[^\p{L}]+/u).some(word=>unitType(word)!==undefined))return '';
    const target=source===0?1:0;
    const names=lang==='ar'?labels.ar:lang==='ru'?labels.ru:labels.en;
    const mm=axes.map(n=>n*10**source);
    // Workshop scale: 0.1 millimetre through 100 metres, held in thousandths of a millimetre.
    if(mm.some(n=>n<100||n>100000000))return '';
    return [source,target].map(type=>mm.map(n=>format(n,3+type)).join(' × ')+' '+names[type]).join(' = ');
  }
  return Object.freeze({convert});
});
