const locales = {
  ar:['العربية','sy','لغة الملف'],
  en:['English','gb','File language'],
  tr:['Türkçe','tr','Dosya dili'],
  fr:['Français','fr','Langue du fichier'],
  ru:['Русский','ru','Язык файла']
};
let sequence=0;
export function mountExportLanguage(host,current,onChange=()=>{}){
  const doc=host.ownerDocument;
  if(!doc.getElementById('cad-export-language-style')){
    const style=doc.createElement('style');style.id='cad-export-language-style';
    style.textContent=`
    .cad-export-language{padding:0;border:0;margin:.5rem 0;min-inline-size:0;color:inherit}
    .cad-export-language legend{padding:0;margin-block-end:.35rem;font-weight:650}
    .cad-export-language-options{display:flex;flex-wrap:wrap;gap:.35rem}
    .cad-export-language-options label{display:inline-flex;align-items:center;justify-content:center;position:relative;gap:.35rem;min-height:44px;min-width:64px;flex:1 1 72px;padding:.2rem .42rem;box-sizing:border-box;color:inherit;background:transparent;border:1px solid currentColor;border-radius:.7rem;font:inherit;cursor:pointer}
    .cad-export-language-options input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
    .cad-export-language-options label:has(:checked){background:var(--cad-accent,#326780);color:white}
    .cad-export-language-options label:focus-within{outline:2px solid currentColor;outline-offset:2px}
    .cad-export-language-options img{width:22px;height:16px;object-fit:cover;border-radius:3px;box-shadow:0 0 0 1px #8885}
    `;doc.head.append(style);
  }
  const field=doc.createElement('fieldset'),legend=doc.createElement('legend'),row=doc.createElement('div');
  field.className='cad-export-language';row.className='cad-export-language-options';field.append(legend,row);
  let value=Object.hasOwn(locales,current)?current:'en';legend.textContent=locales[value][2];
  const name='cad-export-locale-'+(++sequence),controls=new Map();
  for(const [key,[native,flag]] of Object.entries(locales)){
    const label=doc.createElement('label'),radio=doc.createElement('input'),img=doc.createElement('img'),text=doc.createElement('span');
    radio.type='radio';radio.name=name;radio.value=key;radio.checked=key===value;
    img.src=new URL('./assets/country-flags/'+flag+'.svg',import.meta.url).href;img.alt='';
    text.textContent=native;text.lang=key;label.append(radio,img,text);row.append(label);controls.set(key,radio);
    radio.onchange=()=>{if(radio.checked){value=key;onChange(key);}};
  }
  host.append(field);
  return {element:field,get value(){return value;},set(key){if(controls.has(key)){value=key;controls.get(key).checked=true;}}};
}
