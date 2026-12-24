// The existing text fields and selects remain the only persisted values.
(() => {
  'use strict';
  const api=window.WFTurkeyCities;
  const by=id=>document.getElementById(id);
  const city=by('coCity'),country=by('coCountry'),province=by('coProvince'),address=by('stAddress');
  if(!api||!city||!country||!province||window.WFTurkeyAddress)return;
  const labels={
    region:['المحافظة','Province','İl','Région','Область'],
    district:['المدينة','City or district','Şehir veya ilçe','Ville ou district','Город или район'],
    city:['المدينة','City','Şehir','Ville','Город'],
    search:['ابحث بالاسم أو برقم المحافظة','Search by name or plate','Ad veya plaka ara','Nom ou code de province','Название или номер региона'],
    browse:['تصفّح المدن','Browse cities','Şehirlere göz at','Parcourir les villes','Список городов'],
    type:['ابحث عن مدينة أو اكتبها يدويًا','Search or type a city','Şehir arayın veya yazın','Rechercher ou saisir une ville','Найдите или введите город'],
    manual:['لم تجد مدينتك؟ يمكنك كتابة اسمها يدويًا.','You can also enter the city manually.','Şehri elle de yazabilirsiniz.','Vous pouvez aussi saisir la ville.','Можно ввести город вручную.'],
    loading:['جارٍ تحميل المدن…','Loading cities…','Şehirler yükleniyor…','Chargement des villes…','Загрузка городов…'],
    add:['إضافة مدينة إلى العنوان','Add a city to the address','Adrese şehir ekle','Ajouter une ville à l’adresse','Добавить город к адресу'],
    apply:['إضافة إلى العنوان','Append to address','Adrese ekle','Ajouter à l’adresse','Добавить к адресу'],
    more:['عرض المزيد','Show more','Daha fazla','Afficher plus','Показать ещё'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    empty:['لا توجد نتائج','No results','Sonuç yok','Aucun résultat','Нет результатов'],
    locate:['استخدام موقعي لهذا العميل','Use my location for this customer','Bu müşteri için konumumu kullan','Utiliser ma position pour ce client','Указать моё местоположение для клиента'],
    busy:['جارٍ تحديد الموقع…','Locating…','Konum belirleniyor…','Localisation…','Определение местоположения…'],
    failed:['تعذّر تحديد الموقع في تركيا. اختر يدويًا.','Could not locate you in Türkiye. Select manually.','Türkiye içinde konum bulunamadı. Elle seçin.','Position indisponible en Turquie. Choisissez manuellement.','Местоположение в Турции недоступно. Выберите вручную.'],
    review:['راجع موقع العميل قبل الحفظ.','Check the customer’s location before saving.','Kaydetmeden önce müşterinin konumunu kontrol edin.','Vérifiez la position du client avant d’enregistrer.','Проверьте местоположение клиента перед сохранением.']
  };
  const lang=()=>document.documentElement.lang.split('-')[0]||'ar';
  const t=key=>labels[key][['ar','en','tr','fr','ru'].indexOf(lang())]||labels[key][1];
  const el=(tag,cls,parent)=>{
    const n=document.createElement(tag);n.className=cls;
    if(tag==='button')n.type='button';
    parent.append(n);return n;
  };
  const notify=field=>{
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.dispatchEvent(new Event('change',{bubbles:true}));
  };
  function pin(){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.classList.add('wf-address-pin');
    svg.innerHTML='<path d="M20 10c0 5-5 9-8 12-3-3-8-7-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>';
    return svg;
  }
  const all=api.list();
  const isTurkey=()=>S.clientType==='internal_wholesale'||S.clientType==='internal_retail'||country.value==='TR';
  const norm=value=>api.normalize(value||'');
  const latinDigits=value=>value.replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16));
  for(const [id,type,token] of [
    ['coName','text','organization'],['buyerName','text','name'],['stCompanyName','text','organization'],
    ['coEmail','email','email'],['stEmail','email','email'],['coWebsite','url','url'],['stWebsite','url','url'],
    ['coPhone','tel','tel'],['stPhone','tel','tel'],['stAddress','text','street-address']
  ]){
    const field=by(id);if(!field)continue;
    field.type=type;field.inputMode=type;field.dir=type==='text'?'auto':'ltr';
    field.autocomplete=(id.startsWith('st')?'section-company ':'section-customer ')+token;
    field.autocapitalize=type==='text'?'words':'none';field.enterKeyHint='next';
    if(type!=='text')field.spellcheck=false;
    const label=field.closest('.fg')?.querySelector('label.fl');
    if(label)label.htmlFor=id;
  }
  const showrooms=by('coShowrooms');
  if(showrooms){
    // Native number controls discard Arabic digits before the input handler.
    showrooms.type='text';showrooms.inputMode='numeric';showrooms.dir='ltr';
    showrooms.pattern='[0-9]*';showrooms.autocomplete='off';showrooms.enterKeyHint='done';
    let previous='';
    showrooms.addEventListener('beforeinput',()=>{previous=showrooms.value;});
    showrooms.addEventListener('input',event=>{
      if(event.isComposing)return;
      const value=latinDigits(showrooms.value),at=showrooms.selectionStart;
      if(!/^\d*$/.test(value)){showrooms.value=previous;return;}
      if(value!==showrooms.value){showrooms.value=value;showrooms.setSelectionRange(at,at);}
      previous=value;
    });
  }
  const accounting=document.documentElement.dataset.markApp==='accounting';
  const phoneState=new WeakMap();
  function phoneValue(field){
    const state=phoneState.get(field);
    if(!state||field.value===state.saved)return field.value;
    const digits=field.value.replace(/[\s()-]/g,'');
    return state.prefix&&digits===state.prefix?'':field.value;
  }
  function phone(field){
    if(!field)return ()=>{};
    const state={prefix:'',saved:field.value,code:''};phoneState.set(field,state);
    field.addEventListener('input',event=>{
      if(event.isComposing)return;
      const raw=field.value,at=field.selectionStart;
      let value=latinDigits(raw);
      const {prefix,code}=state;
      // Handle copied international numbers without altering untouched customer records.
      if(accounting){
        value=value.replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').replace(/＋/g,'+');
        if(!event.inputType?.startsWith('delete')&&/^00[\s.-]*\d/.test(value.trim()))
          value='+'+value.trim().replace(/^00[\s.-]*/,'');
      }
      if(prefix&&value.trim()&&!event.inputType?.startsWith('delete')){
        const supplied=value.trim().startsWith(prefix);
        let rest=supplied?value.trim().slice(prefix.length).trim():value.trim();
        const plain=accounting&&code==='TR'&&/^[\d\s().-]+$/.test(rest)?rest.replace(/\D/g,''):'';
        if(/^(?:0|90)[1-9]\d{9}$/.test(plain))value='+90 '+plain.slice(-10);
        else if(accounting&&/^00[\s.-]*\d/.test(rest))value='+'+rest.replace(/^00[\s.-]*/,'');
        else if(/^00\d/.test(rest))value='+'+rest.slice(2);
        else if(rest.startsWith('+'))value=rest;
        else if(code==='TR'&&/^90[\s-]?\d{10}$/.test(rest))value='+90 '+rest.slice(2).trim();
        else if(code==='TR'&&/^0[1-9]/.test(rest))value='+90 '+rest.slice(1);
        else if(/^\d/.test(rest)&&!supplied&&rest!=='0'&&rest!=='00')value=prefix+' '+rest;
      }
      if(value!==raw){
        field.value=value;
        const caret=Math.max(0,at+value.length-raw.length);field.setSelectionRange(caret,caret);
      }
    });
    return (code,load=false)=>{
      if(load)state.saved=field.value;
      const replace=!field.value.trim()||(!load&&state.prefix&&field.value.trim()===state.prefix&&state.saved!==field.value);
      state.code=code;state.prefix=code&&api.dial?.(code)||'';
      if(replace)field.value=state.prefix?state.prefix+' ':'';
      if(accounting){
        if(!field.dataset.wowPhoneExample)field.dataset.wowPhoneExample=field.placeholder;
        field.placeholder=state.prefix?state.prefix+(code==='TR'?' 5xx xxx xx xx':' …'):field.dataset.wowPhoneExample;
        field.dispatchEvent(new Event('wow-dial-change'));
      }
    };
  }
  const customerPhone=phone(by('coPhone')),companyPhone=phone(by('stPhone'));
  function provinceMenu(select){
    const available=new Set(Array.from(select.options,o=>norm(o.value)));
    for(const row of all){
      if(!available.has(norm(row.province)))select.add(new Option(row.province,row.province));
    }
    if(api.provinceLabel)for(const option of select.options){
      const canonical=api.match(option.value)?.province;
      if(canonical&&norm(canonical)===norm(option.value))option.textContent=api.provinceLabel(canonical,lang());
    }
    select.setAttribute('aria-label',t('region'));
    window.WFCountryPicker?.mount(select,{label:t('region'),searchLabel:t('region'),closeLabel:t('close'),emptyLabel:t('empty')});
  }
  function setProvince(select,name){
    const value=Array.from(select.options).find(o=>norm(o.value)===norm(name))?.value;
    if(value&&select.value!==value){select.value=value;notify(select);}
  }
  const localities=all.flatMap(p=>[p.province,...p.districts].map((name,index)=>({
    name,province:p.province,exact:norm(name),region:!index,key:norm(name+' '+p.province)
  })));
  // Filter against the current country. Skip arbitrary inference for duplicated
  // district names and never replace the street text with a guessed locality.
  function suggestions(input,region,getCountry){
    input.closest('.fg')?.classList.add('wf-address-wide');
    input.autocomplete='off';input.inputMode='search';input.enterKeyHint='search';input.dir='auto';
    const host=el('div','wf-address-search',input.parentElement);
    host.append(input);
    const toggle=el('button','btn btn-s wf-address-toggle',host);
    toggle.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>';
    const notice=el('small','wf-address-notice',host);notice.setAttribute('role','status');
    const list=el('div','wf-address-list',host);list.id=input.id+'-options';list.hidden=true;
    const credit=el('small','wf-address-credit',host);credit.dir='ltr';credit.hidden=true;
    credit.id=input.id+'-credit';list.setAttribute('aria-describedby',credit.id);
    list.setAttribute('role','listbox');input.setAttribute('role','combobox');
    input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls',list.id);
    toggle.setAttribute('aria-controls',list.id);
    let index=-1,rows=[],limit=30,items=[],lastCode='',request=0,browsing=false,loading=false,wanted=false;
    function close(){
      wanted=false;notice.textContent='';credit.hidden=true;
      list.hidden=true;list.replaceChildren();index=-1;
      input.removeAttribute('aria-activedescendant');
      for(const n of [input,toggle])n.setAttribute('aria-expanded','false');
    }
    function changeCountry(){
      if(lastCode===getCountry())return;
      close();choice=null;savedName='';input.value='';
      if(region.value){region.value='';notify(region);}
    }
    function options(code){
      if(!code)return [];
      const choices=api.cityOptions?.(code);
      if(choices?.length)return choices;
      return code==='TR'?localities:(api.cities?.(code)||[]).map(name=>({name,key:norm(name)}));
    }
    // Only translate explicit selections and exact saved names. Keep typed drafts
    // intact through language changes and late loading of the full directory.
    const display=row=>api.cityLabel?.(row,lang())||row.name;
    let choice=null,savedName='',writing=false;
    const value=()=>choice&&choice.text===input.value?choice.row.name:input.value;
    function show(row,send=false){
      if(!row)return;
      choice={row,text:display(row)};
      input.value=choice.text;
      if(send){
        writing=true;
        try{notify(input);}finally{writing=false;}
      }
    }
    function relabel(){
      if(choice&&choice.text!==input.value)choice=null;
      if(choice){
        if(display(choice.row)!==choice.text)show(choice.row);
      }else if(savedName&&savedName===input.value){
        const province=getCountry()==='TR'?api.match(region.value)?.province:null;
        const found=items.find(row=>row.name===savedName&&(!province||row.province===province));
        if(found)show(found);
      }
    }
    function data(){
      const code=getCountry();
      if(lastCode!==code){
        const token=++request;
        if(choice){input.value=value();choice=null;}
        savedName='';lastCode=code;items=options(code);
        loading=!!code&&typeof api.loadCities==='function';
        if(loading)Promise.resolve().then(()=>api.loadCities(code)).catch(()=>false).then(loaded=>{
          if(token!==request||getCountry()!==code)return;
          loading=false;
          if(loaded){
            items=options(code);
            if(choice)choice.row=items.find(row=>row.name===choice.row.name&&row.province===choice.row.province&&(!choice.row.region||choice.row.region===row.region))||choice.row;
            relabel();
          }
          if(wanted)render(browsing,true);
        });
      }
      return items;
    }
    function choose(row){
      close();
      if(row.province)setProvince(region,row.province);
      show(row,true);close();input.focus({preventScroll:true});
    }
    function render(browse=false,refresh=false){
      const prior=refresh&&index>=0?rows[index]:null,scroll=refresh?list.scrollTop:0;
      close();wanted=true;browsing=browse;limit=refresh?limit:30;
      if(!getCountry())return;
      const code=getCountry(),text=input.value,query=browse?'':norm(text);
      if(query.length===1&&!/^\d$/.test(query))return;
      const selected=code==='TR'&&region.value?api.match(region.value):null;
      const source=data();
      if(query&&api.searchCities&&api.cityOptions(code)===source){
        rows=api.searchCities(code,text,{province:selected?.province});
      }else{
        // Browsing retains catalog order. Older offline directories can also
        // provide their own rows until both shared scripts have been updated.
        const match=query&&code==='TR'?api.match(text):null;
        const tokens=browse?[]:text.split(/\s+/).map(norm).filter(Boolean);
        rows=source.filter(row=>(!selected||row.province===selected.province)&&
          (match&&row.province===match.province||tokens.every(word=>row.key.includes(word))));
      }
      notice.textContent=loading?t('loading'):!rows.length?t('manual'):'';
      if(!rows.length)return;
      if(prior)index=rows.slice(0,limit).findIndex(row=>row.name===prior.name&&row.region===prior.region&&row.province===prior.province);
      const append=start=>{
        const frag=document.createDocumentFragment();
        for(let i=start;i<Math.min(rows.length,limit);i++){
          const row=rows[i],option=el('button','wf-country-picker-choice',frag);
          option.id=list.id+'-'+i;option.setAttribute('role','option');option.tabIndex=-1;
          option.append(pin());
          const place=el('span','wf-address-place',option);
          const label=display(row);
          el('bdi','wf-address-name',place).textContent=label;
          const regionName=api.regionLabel?.(row,lang())??(row.province?(row.region?'':row.province):row.region);
          const caption=[label!==row.name?row.name:'',regionName!==label?regionName:''].filter(Boolean).join(' · ');
          if(caption)el('bdi','wf-address-region',place).textContent=caption;
          if(index===i){option.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',option.id);}
          option.onclick=()=>{if(option.isConnected&&getCountry()===code&&text===input.value)choose(row);};
        }
        if(rows.length>limit){
          const more=el('button','wf-country-picker-choice',frag);more.textContent=t('more');
          more.onclick=()=>{more.remove();limit+=30;append(limit-30);};
        }
        list.append(frag);
      };
      append(0);list.hidden=false;list.scrollTop=scroll;
      credit.textContent='© GeoNames · CC BY 4.0'+(getCountry()==='TR'?' / © OpenStreetMap contributors · ODbL':'');
      credit.hidden=false;
      for(const n of [input,toggle])n.setAttribute('aria-expanded','true');
    }
    function infer(){
      if(getCountry()!=='TR'||region.value||!input.value.trim())return;
      if(input===city&&S.editCoId&&S.companies.find(c=>c.id===S.editCoId)?.city===value())return;
      const text=value().trim(),p=api.match(text)||api.district(text);
      if(p)setProvince(region,p.province);
    }
    function sync(load=false){
      close();
      if(load)choice=null;
      data();
      if(load)savedName=input.value;
      relabel();
      toggle.hidden=!getCountry();toggle.setAttribute('aria-label',t('browse'));
      const title=t(getCountry()==='TR'?'district':'city');
      input.setAttribute('aria-label',title);list.setAttribute('aria-label',title);
      const label=input===city&&input.closest('.fg').querySelector('label.fl');
      if(label){
        const caption=document.createElement('span');caption.textContent=title;
        label.htmlFor=input.id;label.replaceChildren(pin(),caption);
      }
      input.placeholder=getCountry()==='TR'?t('search'):t('type');
    }
    input.addEventListener('input',event=>{
      if(writing)return;
      choice=null;savedName='';
      if(!event.isComposing&&input.value.trim())render();else close();
    });
    input.addEventListener('compositionend',()=>{if(input.value.trim())render();});
    input.addEventListener('change',infer);
    input.addEventListener('keydown',e=>{
      if(e.isComposing)return;
      if(e.key==='Escape'&&wanted){e.stopPropagation();e.preventDefault();close();return;}
      if(e.key==='Enter'&&!list.hidden&&index>=0){e.preventDefault();choose(rows[index]);return;}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      if(list.hidden)render();
      if(list.hidden)return;
      e.preventDefault();
      if(index>=0)list.children[index].removeAttribute('aria-selected');
      index=Math.max(0,Math.min(rows.length-1,index+(e.key==='ArrowDown'?1:-1)));
      if(index>=limit)list.lastElementChild.click();
      const active=list.children[index];active.setAttribute('aria-selected','true');
      active.scrollIntoView({block:'nearest'});input.setAttribute('aria-activedescendant',active.id);
    });
    toggle.onclick=()=>{if(!wanted||!browsing){input.focus({preventScroll:true});render(true);}else close();};
    list.addEventListener('mousedown',e=>e.preventDefault());
    host.addEventListener('focusout',e=>{if(!host.contains(e.relatedTarget))close();});
    region.addEventListener('change',close);
    function detected(point){
      const row=data().find(r=>r.name===point.district&&r.province===point.province);
      show(row||{name:point.district,province:point.province},true);close();
    }
    return {sync,close,infer,detected,value,changeCountry};
  }
  const customer=suggestions(city,province,()=>isTurkey()?'TR':country.value);
  const tools=el('div','wf-address-tools',city.closest('.fg'));
  const detect=el('button','btn btn-s',tools),msg=el('small','',tools);
  detect.dataset.wowCityLocate='';msg.setAttribute('role','status');
  let generation=0;
  function cancel(){
    generation++;delete detect.dataset.locationAction;
    detect.disabled=false;detect.replaceChildren(pin(),t('locate'));msg.textContent='';
  }
  function eligible(){
    return isTurkey()&&!S.editCoId&&!city.value.trim()&&!province.value&&!city.disabled&&!province.disabled;
  }
  function changed(){cancel();detect.hidden=false;tools.hidden=!eligible();}
  detect.onclick=async event=>{
    if(!event.isTrusted||!eligible()||detect.disabled)return;
    customer.close();const request=++generation;
    detect.dataset.locationAction='capture';detect.disabled=true;
    detect.textContent=t('busy');msg.textContent='';
    try{
      const point=await api.locate();
      if(generation!==request||!eligible()||!detect.getClientRects().length)return;
      if(point?.country!=='TR'||!api.match(point.province))throw Error('UNAVAILABLE');
      setProvince(province,point.province);
      if(point.district)customer.detected(point);
      tools.hidden=false;detect.hidden=true;msg.textContent=t('review');
    }catch{if(generation===request)msg.textContent=t('failed');}
    finally{if(generation===request){delete detect.dataset.locationAction;detect.disabled=false;detect.replaceChildren(pin(),t('locate'));}}
  };
  for(const field of [city,province])field.addEventListener('input',changed);
  province.addEventListener('change',changed);
  country.addEventListener('change',()=>{customer.changeCountry();refresh();});
  const page=by('page-add-company');
  if(page)new MutationObserver(()=>{if(!page.classList.contains('active')){cancel();customer.close();}}).observe(page,{attributes:true,attributeFilter:['class']});
  window.addEventListener('wf-account-access-change',()=>{cancel();customer.close();resetCompany();});

  // Company settings store a single free-form address. Append locality only
  // on an explicit action and do not infer the company's location from a device.
  let company,resetCompany=()=>{};
  if(address){
    const details=el('details','wf-address-company',address.parentElement);
    const title=el('summary','',details),fields=el('div','wf-address-fields',details);
    const nation=el('select','fc',fields),region=el('select','fc',fields);
    const input=el('input','fc',fields);input.id='wfCompanyLocality';input.type='text';
    const picker=suggestions(input,region,()=>nation.value);
    const append=el('button','btn btn-s',fields);
    function sync(){
      region.hidden=nation.value!=='TR';
      if(region.nextElementSibling?.matches('.wf-country-picker-trigger'))region.nextElementSibling.hidden=nation.value!=='TR';
      picker.sync();
    }
    nation.onchange=()=>{picker.changeCountry();sync();companyPhone(nation.value);};
    append.onclick=()=>{
      picker.infer();
      const value=[input.value.trim(),nation.value==='TR'&&region.value?region.selectedOptions[0].text:'',nation.value? nation.selectedOptions[0].text.replace(/^\p{Regional_Indicator}{2}\s*/u,''):''];
      const text=[...new Set(value.filter(Boolean))].join(', ');
      if(!text||address.disabled||address.readOnly)return;
      if(!norm(address.value).endsWith(norm(text))){address.value=[address.value,text].filter(Boolean).join(', ');notify(address);}
      details.open=false;input.value='';region.value='';picker.close();address.focus({preventScroll:true});
    };
    resetCompany=()=>{details.open=false;input.value='';region.value='';nation.value='';picker.close();companyPhone('',true);};
    company=()=>{
      title.textContent=t('add');append.textContent=t('apply');
      if(!details.open)return;
      buildCountrySelect(nation,nation.value);buildProvinceSelect(region,region.value);
      provinceMenu(region);sync();
    };
    details.ontoggle=()=>{if(details.open)company();else picker.close();};
  }
  function refresh(load=false){
    by('coProvinceField').style.display=isTurkey()?'flex':'none';
    customerPhone(isTurkey()?'TR':country.value,load===true);
    provinceMenu(province);customer.sync(load===true);changed();company?.();
  }
  window.WFTurkeyAddress=Object.freeze({refresh,resetCompany,infer:customer.infer,cityValue:customer.value,phoneValue});
  refresh();
})();
