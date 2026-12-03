import {groups,searchParts} from './cad-parts-catalog.mjs?v=406';

const normalize=value=>String(value).toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu,'')
  .replace(/ı/g,'i').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
  .replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/٫/g,'.').trim();

const prefix=/^(?:(?:من فضلك|لو سمحت|اريد|انشئ|اعمل|بدي|صمم|ارسم|ابحث عن|ابحث|اضف|قطعة|please|create|design|draw|add|find|a|an|lütfen|lutfen|ciz|ekle|bul|tasarla|olustur|dessine|ajoute|cherche|cree|un|une|le|la|нарисуй|добавь|найди|создай)\s+)+/u;
const sofaNames=new Set(['طقم كنب','طقم كنبات','طقم كنبايات','كنب','ارائك','اريكة','صوفا','sofa set','seating suite','sofa','couch','koltuk takimi','ensemble de canapes','комплект диванов','диванный гарнитур']);
const units={mm:1,'مم':1,'ملم':1,'мм':1,cm:10,'سم':10,'см':10,m:1000,'م':1000,'м':1000};
const length='(\\d+(?:[.,]\\d+)?)\\s*(mm|cm|м[м]?|см|ملم|مم|سم|م|m)?';
const layout=new RegExp('\\s+(?:(?:'+['بمقاس','بقياس','مقاس','قياس','size','dimensions','ölçü','olcu','размер'].join('|')+')\\s+)?'+length+'\\s*[×xх*]\\s*'+length+'(?:\\s*[×xх*]\\s*'+length+')?\\s*$','u');

function readDimensions(match){
  const components=[[match[1],match[2]],[match[3],match[4]]];
  if(match[5])components.push([match[5],match[6]]);
  const suffix=components.at(-1)[1];
  const sharedUnit=components.slice(0,-1).every(([,unit])=>!unit);
  if(!sharedUnit&&components.some(([,unit])=>!unit))return null;
  const values=components.map(([number,unit])=>Number(number.replace(',','.'))*(units[unit||suffix]||1));
  if(values.some(value=>!Number.isFinite(value)||value<=0||value>100000))return null;
  const [width,height,thickness]=values;
  return thickness===undefined?{width,height}:{width,height,thickness};
}

export function resolveDesignCommand(value,selectedGroup=''){
  if(typeof value!=='string'||value.length>220||(selectedGroup&&!Object.hasOwn(groups,selectedGroup)))return [];
  let text=normalize(value).replace(prefix,'').trim();
  if(!text)return [];
  const preset=text.match(/(?:^|\s)([34])(?:\s*\+\s*|\s+)3(?:\s*\+\s*|\s+)2(?:\s*\+\s*|\s+)1$/u);
  if(preset||sofaNames.has(text)){
    if(selectedGroup&&selectedGroup!=='seating')return [];
    const name=preset?text.slice(0,preset.index).trim():text;
    if(name&&!sofaNames.has(name))return [];
    return (preset?[preset[1]+'321']:['3321','4321']).map(preset=>({kind:'sofaSet',preset}));
  }
  const match=text.match(layout);
  const dimensions=match?readDimensions(match):undefined;
  if(match){
    if(!dimensions)return [];
    text=text.slice(0,match.index).trim();
  }
  if(!text||/[\d+]/u.test(text))return [];
  if(text===selectedGroup)text='';
  return searchParts(text,selectedGroup).map(entry=>({kind:'part',entry:dimensions?{...entry,...dimensions}:entry}));
}
