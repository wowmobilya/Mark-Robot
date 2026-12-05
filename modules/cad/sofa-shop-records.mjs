const checks={
 brief:'متطلبات الاستخدام ومرجع الرسم|Intended use and drawing revision|Kullanım amacı ve çizim revizyonu|Usage prévu et indice de plan|Назначение и редакция чертежа',
 swatch:'عينة القماش والدفعة واتجاه النقشة|Swatch, dye lot and pattern direction|Kumaş numunesi, boya partisi ve desen yönü|Échantillon, bain et sens du motif|Образец, партия и направление рисунка',
 prototype:'قياسات العينة ونتيجة اختبار التركيب|Prototype measurements and fit test|Prototip ölçüleri ve montaj testi|Mesures du prototype et essai de montage|Замеры прототипа и проверка сборки',
 retest:'التصحيح وإعادة الاختبار واسم المراجع|Correction, retest and reviewer|Düzeltme, tekrar test ve kontrol eden|Correction, nouvel essai et responsable|Исправление, повторная проверка и ответственный'
};
export function normalizeRecords(raw){
 if(raw===undefined)return {};
 if(!raw||Object.getPrototypeOf(raw)!==Object.prototype)throw Error('Invalid workshop records');
 const records={};
 for(const [k,v] of Object.entries(raw)){
  if(!Object.hasOwn(checks,k)||typeof v!=='string'||v.length>1500)throw Error('Invalid workshop record');
  if(v.trim())records[k]=v.trim();
 }
 return Object.keys(records).length?{shopRecords:records}:{};
}
export function shopRecords(language,initial,onChange){
 const index=Math.max(0,['ar','en','tr','fr','ru'].indexOf(language)),t=s=>s.split('|')[index];
 const section=document.createElement('details');section.className='cad-arc-fields';
 const summary=document.createElement('summary');summary.textContent=t('سجل فحص الورشة|Workshop inspection record|Atölye kontrol kaydı|Fiche de contrôle atelier|Журнал контроля мастерской');section.append(summary);
 const records={...initial};
 for(const [key,label] of Object.entries(checks)){
  const l=document.createElement('label'),i=document.createElement('textarea');l.textContent=t(label);i.maxLength=1500;i.rows=2;i.value=records[key]||'';
  i.oninput=()=>{records[key]=i.value;onChange({...records});};l.append(i);section.append(l);
 }
 return section;
}
