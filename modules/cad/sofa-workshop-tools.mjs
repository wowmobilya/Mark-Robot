import {frameTools} from './sofa-frame-tools.mjs';
import {textileTools} from './sofa-textile-tools.mjs';
import {paddingTools} from './sofa-padding-tools.mjs';
export const groups=[frameTools,textileTools,paddingTools];
export function formatWorkshopNumber(value,language){
 const options=value!==0&&Math.abs(value)<0.0001?{maximumSignificantDigits:4}:{maximumFractionDigits:4};
 return new Intl.NumberFormat(language,options).format(value);
}
export function workshopTools(language){
 const index=Math.max(0,['ar','en','tr','fr','ru'].indexOf(language));
 const t=s=>s.split('|')[index];
 const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||''});
 const section=node('details');section.className='cad-seating-production';
 section.append(node('summary',t('حاسبات الورشة|Workshop calculators|Atölye hesapları|Calculs d’atelier|Мастерская — расчёты')));
 const group=node('select'),tool=node('select'),fields=node('div'),output=node('output');
 fields.className='cad-arc-fields';
 function addSelect(label,select){const l=node('label',t(label));l.append(select);section.append(l);}
 addSelect('القسم|Category|Kategori|Catégorie|Категория',group);
 addSelect('الحساب|Calculation|Hesap|Calcul|Расчёт',tool);
 ['الهيكل والوصلات|Frame and joints|İskelet ve bağlantılar|Structure et assemblages|Каркас и соединения','القماش والخياطة|Fabric and sewing|Kumaş ve dikiş|Tissu et couture|Ткань и шитьё','الحشوة والتعليق والإنتاج|Padding, suspension and production|Dolgu, süspansiyon ve üretim|Rembourrage, suspension et production|Наполнение, подвеска и производство'].forEach(s=>group.add(new Option(t(s))));
 const drafts=new Map(),lastTool=new Map();
 function choose(){
  const item=groups[group.selectedIndex][tool.selectedIndex];lastTool.set(group.selectedIndex,tool.selectedIndex);
  const draft=drafts.get(item.id);fields.replaceChildren();
  const inputs=item.inputs.map(([key,title,unit,value])=>{const l=node('label',title[index]+' ('+unit+')');const i=node('input');i.type='number';i.step=unit==='pcs'?'1':'any';i.min='0';i.value=draft?.[key]??value;l.append(i);fields.append(l);return [key,i];});
  function compute(){const res=item.calculate(Object.fromEntries(inputs.map(([k,i])=>[k,i.valueAsNumber])));output.textContent=Number.isFinite(res)?formatWorkshopNumber(res,language)+' '+item.unit:t('راجع القيم|Check inputs|Değerleri kontrol edin|Vérifiez les valeurs|Проверьте значения');}
  fields.oninput=()=>{drafts.set(item.id,Object.fromEntries(inputs.map(([key,i])=>[key,i.value])));compute();};compute();
 }
 function category(){tool.replaceChildren(...groups[group.selectedIndex].map(i=>new Option(i.title[index])));tool.selectedIndex=lastTool.get(group.selectedIndex)??0;choose();}
 group.onchange=category;tool.onchange=choose;section.append(fields,output);category();return section;
}
