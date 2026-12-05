const languages=['ar','en','tr','fr','ru'];
const words={
  title:['غراء الوصلة','Joint adhesive','Bağlantı tutkalı','Colle de l’assemblage','Клей соединения'],
  type:['نوع الغراء','Adhesive type','Tutkal türü','Type de colle','Тип клея'],
  none:['بدون غراء','No adhesive','Tutkalsız','Sans colle','Без клея'],
  pva:['غراء خشب PVA','PVA wood glue','PVA ahşap tutkalı','Colle à bois PVA','Столярный клей ПВА'],
  pu:['بولي يوريثان','Polyurethane','Poliüretan','Polyuréthane','Полиуретановый'],
  contact:['غراء تلامسي','Contact adhesive','Kontakt yapıştırıcı','Colle contact','Контактный'],
  epoxy:['إيبوكسي','Epoxy','Epoksi','Époxy','Эпоксидный'],
  areaCm2:['مساحة التلامس (سم²)','Contact area (cm²)','Temas alanı (cm²)','Surface de contact (cm²)','Площадь контакта (см²)'],
  spreadGm2:['معدل الفرد لكل وجه (غ/م²)','Spread per coated face (g/m²)','Her yüz için sarfiyat (g/m²)','Grammage par face encollée (g/m²)','Расход на одну сторону (г/м²)'],
  sides:['عدد الأوجه المطلية','Coated faces','Tutkal sürülen yüz sayısı','Faces encollées','Число промазываемых сторон'],
  openMinutes:['وقت التجميع المفتوح (دقيقة)','Open assembly time (min)','Açık bekleme süresi (dk)','Temps ouvert (min)','Открытое время (мин)'],
  clampMinutes:['مدة الكبس (دقيقة)','Clamping time (min)','Pres süresi (dk)','Durée de serrage (min)','Время прижима (мин)'],
  hint:['أدخل معدل الفرد والأوقات من نشرة الغراء المستخدم. الكمية المحسوبة للوصلة الواحدة قبل الهدر.','Enter spread and times from the product sheet. The estimate is for one joint before waste.','Sarfiyat ve süreleri ürün föyünden girin. Miktar tek bağlantı içindir; fire hariçtir.','Saisissez le grammage et les temps de la fiche produit. Quantité par assemblage hors pertes.','Укажите расход и время по инструкции производителя. Масса на одно соединение без потерь.'],
  grams:['كمية الغراء التقديرية','Estimated adhesive','Tahmini tutkal','Quantité estimée','Расчётная масса'],
  invalid:['تحقق من مساحة التلامس ومعدل الفرد والأوقات.','Check the contact area, spread and times.','Temas alanı, sarfiyat ve süreleri kontrol edin.','Vérifiez la surface, le grammage et les temps.','Проверьте площадь, расход и время.']
};
const types=['pva','pu','contact','epoxy'];
const getWord=(key,lang)=>words[key][Math.max(0,languages.indexOf(lang))];
export function adhesiveMassGrams(v){return v.areaCm2*v.spreadGm2*v.sides/10000;}
export function adhesiveSummary(v,lang){
  if(!v)return '';
  return getWord(v.type,lang)+' · '+new Intl.NumberFormat(lang,{maximumFractionDigits:3}).format(adhesiveMassGrams(v))+' g';
}
export function mountJointAdhesive(host,lang='ar',onChange=()=>{}){
  const el=tag=>document.createElement(tag),t=key=>getWord(key,lang);
  const details=el('details'),summary=el('summary'),fields=el('div'),extras=el('div'),hint=el('p'),estimate=el('output');
  details.className='cad-appearance';fields.className=extras.className='cad-sheet-settings';summary.textContent=t('title');
  hint.className='cad-muted';hint.textContent=t('hint');estimate.setAttribute('aria-live','polite');
  const inputs={};
  function add(key,input,parent){
    const label=el('label'),span=el('span');span.textContent=t(key);label.className='cad-field';input.dataset.adhesive=key;
    label.append(span,input);parent.append(label);inputs[key]=input;return input;
  }
  const type=add('type',el('select'),fields);
  for(const value of ['none',...types])type.add(new Option(t(value),value));
  for(const [key,max] of [['areaCm2',1e6],['spreadGm2',10000],['openMinutes',10080],['clampMinutes',10080]]){
    const input=add(key,el('input'),extras);input.type='number';input.min='0';input.max=max;input.step='any';input.inputMode='decimal';
  }
  const sides=add('sides',el('select'),extras);
  for(const n of [1,2])sides.add(new Option(new Intl.NumberFormat(lang).format(n),String(n)));
  extras.append(hint,estimate);fields.append(extras);details.append(summary,fields);host.append(details);
  function read(){
    if(type.value==='none')return undefined;
    const v={type:type.value,sides:Number(sides.value)};
    for(const key of ['areaCm2','spreadGm2','openMinutes','clampMinutes']){
      const input=inputs[key];if(key.endsWith('Minutes')&&!input.value&&!input.validity.badInput)continue;
      if(!Number.isFinite(input.valueAsNumber)||!input.validity.valid||(!key.endsWith('Minutes')&&input.valueAsNumber<=0))throw Error(t('invalid'));
      v[key]=input.valueAsNumber;
    }
    return v;
  }
  function render(){
    extras.hidden=type.value==='none';
    try{const v=read();estimate.textContent=v?t('grams')+' · '+adhesiveSummary(v,lang):'';}
    catch{estimate.textContent=t('invalid');}
  }
  function set(v){
    type.value=v?.type||'none';sides.value=String(v?.sides||1);
    for(const key of ['areaCm2','spreadGm2','openMinutes','clampMinutes'])inputs[key].value=v?.[key]??'';
    render();
  }
  fields.addEventListener('input',()=>{render();onChange();});set();
  return {read,set};
}
