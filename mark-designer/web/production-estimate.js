/* Time and cost for a selected model. All shop inputs stay in this page. */
(() => {
  const host = document.querySelector('[data-production-estimate]');
  if (!host) return;
  const phases = ['الهيكل', 'دعم المقعد', 'الإسفنج', 'التنجيد', 'التجميع والفحص'];
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'تقدير وقت التصنيع وتكلفته · 5D';
  const controls = document.createElement('div');
  controls.className = 'estimate-rates';
  function field(label, host, value = '') {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.maxLength = 10;
    input.value = value;
    wrapper.append(input); host.append(wrapper);
    return input;
  }
  const rate = field('أجر ساعة العمل', controls);
  const currency = document.createElement('select');
  currency.setAttribute('aria-label','العملة');
  for (const code of ['TRY','USD','EUR','SYP','SAR','AED']) currency.add(new Option(code,code));
  controls.append(currency);
  const grid = document.createElement('div');
  grid.className='estimate-phases';
  const items = phases.map(phase => {
    const row=document.createElement('fieldset'),legend=document.createElement('legend');
    legend.textContent=phase; row.append(legend); grid.append(row);
    return {hours:field('ساعات العمل',row),materials:field('تكلفة المواد',row)};
  });
  const output=document.createElement('output');
  output.setAttribute('aria-live','polite');
  const countFormat=new Intl.NumberFormat('ar',{maximumFractionDigits:2});
  const number=value=>{
    const normalized=value.trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/[٫,]/g,'.');
    return /^\d+(?:\.\d{1,4})?$/.test(normalized)?Number(normalized):NaN;
  };
  function total(){
    const fields=[rate,...items.flatMap(i=>[i.hours,i.materials])];
    if(fields.some(i=>i.value.trim()&&!Number.isFinite(number(i.value)))){
      output.textContent='راجع القيم. استخدم أرقامًا موجبة أو صفرًا.';return;
    }
    const used=items.filter(i=>i.hours.value.trim()||i.materials.value.trim());
    if(!used.length){output.textContent='أدخل وقت ومواد المراحل المطلوبة لحساب التقدير.';return;}
    if(used.some(i=>!i.hours.value.trim()||!i.materials.value.trim())||!rate.value.trim()){
      output.textContent='أكمل أجر الساعة وساعات ومواد كل مرحلة اخترتها. يمكنك إدخال صفر.';return;
    }
    const hours=used.reduce((sum,i)=>sum+number(i.hours.value),0);
    const materials=used.reduce((sum,i)=>sum+number(i.materials.value),0);
    const money=new Intl.NumberFormat('ar',{style:'currency',currency:currency.value,maximumFractionDigits:2});
    output.textContent='للمراحل المدخلة ('+countFormat.format(used.length)+' من ٥) · '+countFormat.format(hours)+' ساعة · مواد '+money.format(materials)+' · أجور '+money.format(hours*number(rate.value))+' · المجموع '+money.format(materials+hours*number(rate.value));
  }
  details.append(summary,controls,grid,output);
  details.addEventListener('input',total);
  host.append(details);
  function reset(){
    details.open=false;
    for(const input of host.querySelectorAll('input'))input.value='';
    total();
  }
  document.addEventListener('mark-preview-model-changed',reset);
  window.addEventListener('mark-scan-model-ready',()=>{reset();host.hidden=false;});
  window.addEventListener('mark-scan-model-clear',()=>{reset();host.hidden=true;});
  total();
})();
