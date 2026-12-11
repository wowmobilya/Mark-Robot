import {groups,searchParts} from './cad-parts-catalog.mjs?v=523';

const normalize=value=>String(value).toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu,'')
  .replace(/ı/g,'i').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
  .replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/٫/g,'.').trim();

// The editor already loads CAD core as a classic script. Standalone clients
// (including Node) load that same geometry registry only when needed.
const core=globalThis.WFCadCore||(await import('./cad-core.js?v=589')).default||globalThis.WFCadCore;
const chairNames=new Set(['كرسي مفرد','كرسي برجير','برجير','برجر','armchair','single armchair','berjer','fauteuil','кресло']);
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

const furnitureRequests=[
  {key:'entryConsole',group:'storage',names:['درسوار','دريسوار','دريزوار','كونسول','walnut u-shaped console table','walnut u console','walnut console table','console table','entry console','dresuar','console','консоль']},
  {key:'wallMirror',group:'entry',names:['مراية حائط','مراية','مرآة حائط','مرآة','wall mirror','mirror','duvar aynası','miroir mural','настенное зеркало']},
  {key:'coffeeTable',group:'tables',names:['طاولة وسط','طاولة قهوة','coffee table','orta sehpa','table basse','журнальный столик']},
  {key:'sideTable',group:'tables',names:['طاولة جانبية','طاولة جنب','side table','yan sehpa','table d’appoint','table d\'appoint','приставной столик']}
].map(item=>({...item,names:item.names.map(normalize)}));
const axisName={طول:'width',بطول:'width',الطول:'width',عرض:'width',بعرض:'width',العرض:'width',width:'width',عمق:'depth',بعمق:'depth',العمق:'depth',depth:'depth',ارتفاع:'height',بارتفاع:'height',الارتفاع:'height',height:'height'};
function furnitureRequest(text,group){
  for(const {key,group:familyGroup,names} of furnitureRequests){
    if(group&&group!==familyGroup)continue;
    const name=names.find(name=>text===name||text.startsWith(name+' '));
    if(!name)continue;
    let rest=text.slice(name.length).trim(),dimensions={};
    if(key==='entryConsole'){
      rest=rest.replace(/^(?:(?:جوزي|جوز|خشب الجوز|على شكل u|شكل u|walnut|u-shaped|u)\b\s*)+/iu,'').trim();
      rest=rest.replace(/^(?:(?:جوزي|جوز|خشب الجوز|على شكل u|شكل u)(?=\s|$)\s*)+/u,'').trim();
    }
    if(key==='wallMirror')rest=rest.replace(/^(?:مستقلة|لحالها|منفصلة|مستقل|لحال|independent|separate)(?:\s+|$)/u,'').trim();
    if(rest){
      const match=(' '+rest).match(layout);
      if(match&&match.index===0){
        const parsed=readDimensions(match);if(!parsed)return [];
        if(key==='wallMirror'&&parsed.thickness!==undefined)return [];
        dimensions=parsed.thickness===undefined?{width:parsed.width,height:parsed.height}:{width:parsed.width,depth:parsed.height,height:parsed.thickness};
      }else{
        const axisPattern=new RegExp('^(?:و\\s*|and\\s+)?('+Object.keys(axisName).join('|')+')\\s*[:=]?\\s*'+length,'u');
        const named=[];
        while(rest){
          const m=rest.match(axisPattern);if(!m)return null;
          const axis=axisName[m[1]],number=Number(m[2].replace(',','.'));
          if(!number||named.some(item=>item.axis===axis)||(axis==='depth'&&key==='wallMirror'))return [];
          named.push({axis,number,scale:units[m[3]]});rest=rest.slice(m[0].length).trim();
        }
        const scales=new Set(named.map(item=>item.scale).filter(Boolean));
        if(scales.size>1&&named.some(item=>!item.scale))return [];
        const shared=scales.values().next().value||1;
        for(const {axis,number,scale} of named)dimensions[axis]=number*(scale||shared);
      }
    }
    if(key==='wallMirror'&&dimensions.height!==undefined){dimensions.mirrorHeight=dimensions.height;delete dimensions.height;}
    const ranges=key==='entryConsole'?{width:[600,1800],depth:[250,650],height:[600,1050]}:key==='wallMirror'?{width:[400,1400],mirrorHeight:[350,1200]}:null;
    if(Object.entries(dimensions).some(([axis,n])=>n<=0||n>100000||(ranges&&(n<ranges[axis][0]||n>ranges[axis][1]))))return [];
    return [{kind:'template',key,dimensions}];
  }
  return null;
}

export function resolveDesignCommand(value,selectedGroup=''){
  if(typeof value!=='string'||value.length>220||(selectedGroup&&!Object.hasOwn(groups,selectedGroup)))return [];
  let text=normalize(value).replace(prefix,'').trim();
  if(!text)return [];
  const suffix=text.match(/(?:^|\s)([1-4][\d\s+]*?)$/u);
  const prefixName=suffix?text.slice(0,suffix.index).trim():'';
  const preset=suffix&&(!prefixName||sofaNames.has(prefixName))&&core.normalizeSofaSetPreset(suffix[1]);
  const chair=chairNames.has(text);
  if(preset||chair||sofaNames.has(text)){
    if(selectedGroup&&selectedGroup!=='seating')return [];
    const choices=chair?['1']:preset?[preset]:core.sofaSetPresets;
    return choices.map(preset=>({kind:'sofaSet',preset}));
  }
  const furniture=furnitureRequest(text,selectedGroup);if(furniture)return furniture;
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
