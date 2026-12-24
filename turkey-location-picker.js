(function(root){
  'use strict';
  const words={
    province:['الولاية','Province','İl','Région','Провинция'],
    district:['المدينة','City','Şehir','Ville','Город'],
    search:['ابحث بالاسم','Search by name','Ada göre ara','Rechercher par nom','Поиск по названию'],
    empty:['لا توجد نتائج','No matches','Sonuç yok','Aucun résultat','Нет результатов'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    pick:['اختر الولاية','Choose a province','İl seçin','Choisir une province','Выберите провинцию'],
    center:['مركز الولاية','Province center','İl merkezi','Centre de la province','Центр провинции'],
    detect:['استخدام موقعي','Use my location','Konumumu kullan','Utiliser ma position','Моё местоположение'],
    busy:['جارٍ تحديد الموقع…','Finding your location…','Konum belirleniyor…','Localisation en cours…','Определяем местоположение…'],
    denied:['إذن الموقع مرفوض. اختر الولاية والمدينة يدويًا.','Location permission denied. Choose the province and city manually.','Konum izni reddedildi. İl ve şehri elle seçin.','Accès à la position refusé. Sélectionnez la province et la ville.','Доступ к геолокации запрещён. Выберите провинцию и город вручную.'],
    failed:['تعذّر تحديد الموقع. اختر الولاية والمدينة يدويًا.','Location unavailable. Choose a province and city manually.','Konum bulunamadı. İl ve şehri elle seçin.','Localisation indisponible. Sélectionnez la province et la ville.','Местоположение недоступно. Выберите провинцию и город вручную.']
  };
  const compare=new Intl.Collator('tr',{sensitivity:'base'}).compare;
  const paths={
    province:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
    district:'M3 21h18M5 21V7l9-4v18m0-11h5v11M9 9h1m-1 4h1m-1 4h1',
    locate:'M12 2v4m0 12v4M2 12h4m12 0h4M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0'
  };
  function icon(id){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');
    path.setAttribute('d',paths[id]);svg.append(path);return svg;
  }
  const t=key=>words[key][['ar','en','tr','fr','ru'].indexOf(document.documentElement.lang.split('-')[0])]||words[key][1];
  const name=record=>[root.WFTurkeyCities?.districtLabel(record?.district),root.WFTurkeyCities?.provinceLabel(record?.province)].filter(Boolean).join(', ');
  function resolve(value){
    const api=root.WFTurkeyCities;
    const province=value?.province&&api?.match(value.province);
    if(!province)return null;
    const point=value.district?api.district(value.district,province.province):province;
    if(!point||point.province!==province.province||!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude))return null;
    return {province:point.province,district:point.district||'',latitude:point.latitude,longitude:point.longitude};
  }
  function create({initial,active,onSelect,foreign}){
    const api=root.WFTurkeyCities;
    if(!api)return null;
    const host=document.createElement('div'),button=document.createElement('button'),status=document.createElement('small');
    const province=document.createElement('select'),district=document.createElement('select');
    host.className='wf-tr-place';
    button.type='button';button.dataset.wowCityLocate='';
    const action=document.createElement('span'),menus=new Map();
    button.append(icon('locate'),action);
    status.setAttribute('role','status');
    let generation=0;
    for(const [select,key] of [[province,'province'],[district,'district']]){
      select.dataset.cityField=key;
      const label=document.createElement('label'),caption=document.createElement('span');
      caption.append(icon(key),document.createElement('span'));
      label.append(caption,select);host.append(label);
    }
    host.append(button,status);
    province.add(new Option('',''));province.options[0].disabled=true;
    for(const city of api.list().map(row=>row.province).sort(compare))province.add(new Option(city,city));
    function translate(){
      province.options[0].textContent=t('pick');district.options[0].textContent=t('center');
      for(const select of [province,district]){
        const label=t(select.dataset.cityField);
        const display=select===province?api.provinceLabel:api.districtLabel;
        for(const option of select.options)if(option.value)option.textContent=display(option.value);
        select.previousElementSibling.lastElementChild.textContent=label;
        if(select.isConnected&&root.WFCountryPicker?.mount){
          menus.set(select,root.WFCountryPicker.mount(select,{label,searchLabel:t('search'),emptyLabel:t('empty'),closeLabel:t('close')}));
        }
      }
      action.textContent=t(button.disabled?'busy':'detect');
      if(status.textContent)status.textContent=t(status.dataset.reason||'failed');
    }
    function idle(){
      button.disabled=false;button.removeAttribute('aria-busy');delete button.dataset.locationAction;action.textContent=t('detect');
    }
    function set(value){
      generation++;idle();status.textContent='';
      const place=resolve(value);
      province.value=place?.province||'';
      district.replaceChildren(new Option('',''));
      for(const item of (place?[...api.match(place.province).districts].sort(compare):[]))district.add(new Option(item,item));
      district.disabled=!place;district.value=place?.district||'';
      translate();
    }
    set(initial);
    function select(){
      const point=resolve({province:province.value,district:this===province?'':district.value});
      set(point);
      if(point&&active())onSelect(point,false);
    }
    province.onchange=district.onchange=select;
    async function locate(auto){
      if(!active()||button.disabled)return;
      const current=++generation;
      if(auto){
        try{
          const permission=await navigator.permissions?.query({name:'geolocation'});
          if(permission?.state!=='granted'||current!==generation||!active()||document.hidden)return;
        }catch{return;}
      }
      button.disabled=true;button.setAttribute('aria-busy','true');button.dataset.locationAction='capture';action.textContent=t('busy');status.textContent='';
      try{
        const detected=await api.locate();
        if(current!==generation||!active())return;
        const point=resolve(detected);
        if(!point)throw Error('UNAVAILABLE');
        set(point);
        // Weather receives only public district center coordinates. Prayer
        // calculations may use the device coordinates locally.
        onSelect(point,true,detected);
      }catch(error){
        if(current!==generation||!active())return;
        if(foreign&&error?.code==='OUTSIDE_TR'&&Number.isFinite(error.latitude)&&Number.isFinite(error.longitude)){
          set(null);foreign(error);return;
        }
        if(!auto){
          let denied=error?.code===1;
          try{denied=denied||(await navigator.permissions?.query({name:'geolocation'}))?.state==='denied';}catch{}
          if(current!==generation||!active())return;
          status.dataset.reason=denied?'denied':'failed';
          status.textContent=t(status.dataset.reason);
        }
      }finally{
        if(current===generation)idle();
      }
    }
    button.onclick=event=>{if(event.isTrusted)locate(false);};
    function cancel(){
      generation++;idle();
      for(const menu of menus.values())menu?.dispose();
      menus.clear();
    }
    return {host,button,set,translate,auto:()=>locate(true),cancel};
  }
  root.WFTurkeyLocationPicker=Object.freeze({create,resolve,name});
})(window);
