/* Exact area handoff. A drawing creates a recipe draft, never an accepted BOM. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WFCadRecipe=api;})(typeof window==='object'?window:globalThis,function(){
 'use strict';
 const areaUnit=unit=>['m²','m2','sqm'].includes(unit);
 function reject(){throw Object.assign(Error('INVALID_RECIPE'),{code:'INVALID_RECIPE'});}
 function build(drawing,products,catalog){
  if(!drawing||!Array.isArray(products)||!Array.isArray(catalog)||!products.some(p=>JSON.stringify(p.id)===JSON.stringify(drawing.modelId))||
    !Array.isArray(drawing.lines)||!drawing.lines.length||drawing.lines.length>256)reject();
  const totals=new Map();
  for(const line of drawing.lines){
   const matches=catalog.filter(m=>m.id===line?.materialId&&areaUnit(m.unit));
   if(matches.length!==1)reject();const material=matches[0],q=line.areaM2;
   if(typeof q!=='string'||!/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,6})?$/.test(q))reject();
   const [whole,fraction='']=q.split('.'),scaled=BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
   if(scaled<=0n)reject();const prior=totals.get(material.id),total=scaled+(prior?.scaled||0n);
   if(total>999999999999999999n)reject();totals.set(material.id,{material,scaled:total});
  }
  const components=[...totals.values()].map(({material,scaled},i)=>{
   const number=(scaled/1000000n).toString()+'.'+(scaled%1000000n).toString().padStart(6,'0');
   return {id:'cad-'+(i+1),catalogId:material.id,label:material.label,unit:material.unit,quantity:number.replace(/\.?0+$/,'')};
  });
  return {productId:drawing.modelId,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components};
 }
 return Object.freeze({build,areaUnit});
});
