import {searchParts} from './cad-parts-catalog.mjs?v=403';
const normalize=value=>String(value).normalize('NFKD').toLowerCase().replace(/\p{M}|ـ/gu,'')
  .replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).trim();
const prefix=/^(?:(?:من فضلك|لو سمحت|اريد|انشئ|اعمل|بدي|صمم|ارسم|ابحث عن|ابحث|اضف|قطعة|please|create|design|draw|add|find|a|an)\s+)+/u;
export function resolveDesignCommand(value){
  const text=normalize(value).replace(prefix,'').trim();
  if(!text||text.length>220)return [];
  if(/^(?:طقم كنب|طقم كنبات|sofa set|seating suite)$/.test(text))return ['3321','4321'].map(preset=>({kind:'sofaSet',preset}));
  const preset=text.match(/(?:^|\s)([34])\s*\+\s*3\s*\+\s*2\s*\+\s*1(?:$|\s)/);
  if(preset){
    const rest=text.replace(preset[0],' ').trim();
    if(!/^(?:(?:طقم|كنب|كنبايات|اريكة|ارائك|صوفا|كنبات|sofa|set|seating|suite|couch)\s*)*$/u.test(rest))return [];
    return [{kind:'sofaSet',preset:preset[1]+'321'}];
  }
  if(/[\d+]/.test(text))return [];
  return searchParts(text).map(entry=>({kind:'part',entry}));
}
