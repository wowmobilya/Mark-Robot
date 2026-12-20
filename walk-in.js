// A shared retail customer per company, created atomically with its first sale.
(function(root){
  'use strict';
  const retail='internal_retail',id='wow-walk-in-retail-v1',draft='@new-walk-in';
  const words={
    ar:['زبون عابر','بيع مفرق سريع','فاتورة مستقلة لكل عملية'],
    tr:['Geçici müşteri','Hızlı perakende satış','Her satış için ayrı fatura'],
    en:['Walk-in customer','Quick retail sale','A separate invoice for each sale'],
    fr:['Client de passage','Vente rapide au détail','Une facture par vente'],
    ru:['Разовый покупатель','Быстрая розничная продажа','Отдельный счёт на каждую продажу']
  };
  const labels=()=>words[S.lang]||words.en;
  const allowed=permission=>!root.WFAccountAccess||root.WFAccountAccess.can(permission);
  const find=()=>S.companies.find(c=>String(c.id)===id);
  function available(){
    if(!allowed('invoices.edit')||!allowed('customers.view'))return false;
    const current=find();
    return current?current.type===retail:allowed('customers.edit');
  }
  function pending(value){
    if(value!==draft||S.editInvId!=null||S.invType!==retail||find()||!available())return null;
    const name=labels()[0];
    return {id,name,buyerName:name,type:retail,country:'TR',province:'',city:'',phone:'',email:'',website:'',showrooms:0,logo:null};
  }
  function attach(select,previous){
    const btn=document.getElementById('wfWalkIn');
    if(!btn)return;
    btn.hidden=S.invType!==retail||S.editInvId!=null||!available();
    if(btn.hidden)return;
    const current=find();
    if(!current){
      const item=new Option(labels()[0],draft);
      select.add(item,1);
      if(previous===draft)select.value=draft;
    }
    btn.querySelector('span').textContent=current?.name||labels()[0];
    btn.setAttribute('aria-pressed',String(select.value===(current?id:draft)));
  }
  function choose(){
    if(S.editInvId!=null||S.invType!==retail||!available())return;
    const select=document.getElementById('invCoSel'),target=find()?id:draft;
    if(!Array.from(select.options).some(o=>o.value===target))root.populateCoSelect();
    select.value=target;
    if(select.value===target)select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function reflect(value){
    show(value);
    document.getElementById('wfWalkIn')?.setAttribute('aria-pressed',String(value===draft||value===id));
  }
  function refresh(){
    const card=document.getElementById('wfWalkInStart');
    if(!card)return;
    const [name,sale,detail]=labels();
    card.hidden=S.editInvId!=null||!available();
    card.querySelector('.ctsc-title').textContent=find()?.name||name;
    card.querySelector('.ctsc-desc').textContent=sale+' · '+detail;
  }
  function start(){
    if(!available()||S.editInvId!=null)return;
    root.selectInvTypeAndContinue(retail);
    if(document.getElementById('page-create-invoice')?.classList.contains('active'))choose();
  }
  // A sale can have a recipient, but the shared account never stores it.
  const fields={
    ar:['الدولة','المدينة','اكتب أول حرفين','الاسم والهاتف (اختياري)','اسم الزبون','الهاتف','استخدام ما كتبته','مسح'],
    en:['Country','City','Type two letters','Name and phone (optional)','Customer name','Phone','Use typed text','Clear'],
    tr:['Ülke','Şehir','İlk iki harfi yazın','Ad ve telefon (isteğe bağlı)','Müşteri adı','Telefon','Yazdığımı kullan','Temizle'],
    fr:['Pays','Ville','Tapez deux lettres','Nom et téléphone (facultatif)','Nom du client','Téléphone','Garder le texte saisi','Effacer'],
    ru:['Страна','Город','Введите две буквы','Имя и телефон (необязательно)','Имя покупателя','Телефон','Оставить введённый текст','Очистить']
  };
  const captions=()=>fields[S.lang]||fields.en;
  const byId=key=>document.getElementById(key);
  const geo=()=>root.WFTurkeyCities;
  const norm=text=>geo()?.normalize(text)??String(text??'').trim().toLowerCase();
  const clean=(text,max=100)=>typeof text==='string'?text.trim().slice(0,max):'';
  const codeOk=value=>/^[A-Z]{2}$/.test(value);
  const countryRows=()=>typeof WORLD_COUNTRIES!=='undefined'?WORLD_COUNTRIES:[];
  const visibleName=name=>name.replace(/^\p{Regional_Indicator}{2}\s*/u,'');
  function countryName(country,language=S.lang){
    const text=clean(country),row=countryRows().find(item=>item.val===text);
    return row?visibleName(row[language]||row.en||text):text;
  }
  function display(company,buyer){
    if(!company||String(company.id)!==id||!buyer)return company;
    const name=clean(buyer.name)||company.name,city=clean(buyer.city);
    return {...company,name,buyerName:name,city,province:city,country:clean(buyer.country),phone:clean(buyer.phone,40)};
  }

  let countryIndex,searchCountries,world,worldLoad;
  function countries(){
    if(!countryIndex)countryIndex=countryRows().filter(row=>codeOk(row.val)).map(row=>{
      const keys=[row.val,geo()?.dial(row.val)?.replace(/^\+/,''),...Object.keys(fields).map(lang=>visibleName(row[lang]||''))];
      const names=keys.slice(2).flatMap(value=>value.split(/\s+/));
      return {code:row.val,keys:keys.filter(Boolean).map(norm),words:names.map(norm).flatMap(word=>[word,word.replace(/^ال/,'')])};
    });
    return countryIndex;
  }
  const exactCountry=value=>{
    const key=norm(value);
    if(!key||/^\+?\d/.test(key))return '';
    const matches=countries().filter(row=>row.keys.includes(key));
    return matches.length===1?matches[0].code:'';
  };
  function loadWorld(){
    if(!worldLoad&&root.fetch&&geo()){
      worldLoad=root.fetch('/data/walk-in-cities.json?v=772',{credentials:'omit',redirect:'error'})
        .then(response=>response.ok?response.json():Promise.reject())
        .then(async rows=>{
          const buckets=new Map();
          for(let i=0;i<rows.length;i++){
            if(i&&i%400===0)await new Promise(resolve=>setTimeout(resolve,0));
            const [code,name,aliases,labels]=rows[i];
            if(!codeOk(code))continue;
            const keys=[name,...aliases.split('|'),...labels.split('|'),...(geo().cityAliases?.(code,name)||[])].filter(Boolean).map(norm);
            for(const key of [...keys])if(key.startsWith('ال'))keys.push(key.slice(2));
            const row={name,code,labels,keys};
            for(const prefix of new Set(keys.map(k=>k.slice(0,2)))){
              if(!buckets.has(prefix))buckets.set(prefix,[]);
              buckets.get(prefix).push(row);
            }
          }
          world=buckets;
        }).catch(()=>{worldLoad=null;});
    }
    return worldLoad;
  }
  function countryMatches(query){
    if(root.WFCountryPicker?.createCountrySearch){
      searchCountries??=root.WFCountryPicker.createCountrySearch(countryRows().filter(row=>codeOk(row.val))
        .map(({val})=>({code:val,dial:geo()?.dial(val)})));
      return searchCountries(query).slice(0,10);
    }
    // Older cached shells can still offer their original prefix matches.
    const q=norm(query).replace(/^(?:\+|00)/,'');
    return countries().map(row=>{
      const score=row.keys.includes(q)?0:row.keys.some(key=>key.startsWith(q))?1:row.words.some(word=>word.startsWith(q))?2:3;
      return {code:row.code,score};
    }).filter(item=>item.score<3).sort((a,b)=>a.score-b.score).slice(0,10);
  }
  function cityMatches(raw,country){
    const api=geo(),found=[],seen=new Set(),query=norm(raw);
    if(!api||query.length<2)return found;
    const add=(row,code)=>{
      const city=api.cityLabel?.(row,S.lang)||row.name;
      const region=api.regionLabel?.(row,S.lang)??row.province??'';
      const key=code+'|'+norm(city)+(country?'|'+norm(region):'');
      if(seen.has(key))return;
      seen.add(key);found.push({code,city,region});
    };
    // Keep the country picker's ordering. A district may contain the
    // province in its search text but should not outrank the province itself.
    if(country){
      const ordered=api.searchCities?.(country,raw,{limit:60});
      const rows=ordered||api.cityOptions(country).filter(row=>row.key.includes(query))
        .sort((a,b)=>Number(norm(b.name).startsWith(query))-Number(norm(a.name).startsWith(query)));
      for(const row of rows){add(row,country);if(found.length===10)break;}
      return found;
    }
    // Before a country is selected use the compact offline world index
    // plus Turkish provinces and districts already on this device.
    const filter=ui.country.input.value.trim();
    const allowed=filter?new Set(countryMatches(filter).map(row=>row.code)):null;
    const local=!allowed||allowed.has('TR')?api.searchCities?.('TR',raw,{limit:12,prefixOnly:true})||[]:[];
    const matches=world?.get(query.slice(0,2))||[];
    const full=[],prefix=[],other=[];
    for(const row of matches){
      if(allowed&&!allowed.has(row.code)||!row.keys.some(key=>key.startsWith(query)))continue;
      if(row.keys.includes(query))full.push(row);
      else if(norm(api.cityLabel?.(row,S.lang)||row.name).startsWith(query)||norm(row.name).startsWith(query))prefix.push(row);
      else other.push(row);
    }
    // The compact world list sometimes spells a Turkish district without
    // accents or a translated label. Use its matching local directory record.
    const addWorld=row=>{
      const localRow=row.code==='TR'&&local.find(item=>item.exact===norm(row.name));
      add(localRow||row,row.code);
    };
    for(const row of full)addWorld(row);
    // Reserve room for international matches on ambiguous short prefixes.
    for(const row of local.slice(0,3))add(row,'TR');
    for(const row of [...prefix,...other]){if(found.length>=10)break;addWorld(row);}
    for(const row of local.slice(3)){if(found.length>=10)break;add(row,'TR');}
    return found.slice(0,10);
  }
  const make=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  };
  function flag(code){
    const image=make('img','wf-sale-flag');
    image.alt='';image.width=25;image.height=18;
    image.src='assets/country-flags/'+code.toLowerCase()+'.svg';
    image.onerror=()=>image.hidden=true;
    return image;
  }

  let ui,ownerScope,invoiceKey,chosen='',active=null,turn=0;
  function scope(){
    const state=root.WFAccountAccess?.service?.getSnapshot?.();
    return JSON.stringify([state?.workspaceId,state?.currentAccount?.id]);
  }
  function close(){
    turn++;
    if(!active)return;
    active.list.hidden=true;active.list.replaceChildren();
    active.input.setAttribute('aria-expanded','false');active.input.removeAttribute('aria-activedescendant');
    active=null;
  }
  function sync(){
    ui.country.icon.replaceChildren(...(chosen?[flag(chosen)]:[]));
    ui.phone.placeholder=geo()?.dial(chosen)||'';
    for(const field of [ui.country,ui.city])field.clear.hidden=!field.input.value;
  }
  function chooseLocation(field,choice){
    if(field!==active)return;
    close();
    if(choice){
      if(field===ui.country&&chosen!==choice.code)ui.city.input.value='';
      chosen=choice.code;
      ui.country.input.value=countryName(chosen);
      if(choice.city)ui.city.input.value=choice.city;
      geo()?.loadCities(chosen);
    }
    sync();
    if(field===ui.country&&choice)ui.city.input.focus({preventScroll:true});
    else field.input.focus({preventScroll:true});
  }
  function renderMatches(field){
    const query=norm(field.input.value);
    close();
    if(query.length<2||ui.panel.hidden)return;
    const ticket=turn,raw=field.input.value,scopeCountry=chosen;
    let lastRows;
    active=field;
    const isCountry=field===ui.country;
    const render=()=>{
      if(ticket!==turn||active!==field||raw!==field.input.value||chosen!==scopeCountry)return;
      const matches=isCountry?countryMatches(raw):cityMatches(raw,scopeCountry);
      // A resolved cache lookup must not replace a list under the finger.
      if(lastRows&&matches.length===lastRows.length&&matches.every((row,i)=>
        row.code===lastRows[i].code&&row.city===lastRows[i].city&&row.region===lastRows[i].region))return;
      lastRows=matches;
      const list=field.list;
      list.replaceChildren();field.index=-1;field.input.removeAttribute('aria-activedescendant');
      const add=(choice,title,detail)=>{
        const item=make('button','wf-sale-item');
        item.type='button';item.tabIndex=-1;item.setAttribute('role','option');
        item.id=list.id+'-'+list.children.length;item.setAttribute('aria-selected','false');
        if(choice)item.append(flag(choice.code));
        item.append(make('bdi','',title));
        if(detail)item.append(make('bdi','wf-sale-hint',detail));
        item.addEventListener('click',()=>{if(ticket===turn&&raw===field.input.value&&chosen===scopeCountry&&item.parentNode===list)chooseLocation(field,choice);});list.append(item);
      };
      for(const choice of matches){
        const name=countryName(choice.code);
        const region=choice.region&&choice.region!==choice.city?choice.region+' · ':'';
        add(choice,choice.city||name,isCountry?geo()?.dial(choice.code):region+name);
      }
      add(null,captions()[6],clean(field.input.value));
      field.input.setAttribute('aria-expanded','true');list.hidden=false;list.scrollTop=0;
    };
    render();
    if(!isCountry){
      const loaded=chosen?geo()?.loadCities(chosen):!world&&loadWorld();
      if(loaded)loaded.then(()=>{if(field.index<0)render();});
    }
  }
  function picker(id){
    const wrap=make('div','wf-sale-field'),label=make('label','fl'),box=make('div','wf-sale-box');
    const input=make('input','fc'),icon=make('span','wf-sale-icon'),clear=make('button','wf-sale-clear','×');
    const list=make('div','wf-sale-options'),field={wrap,label,input,icon,clear,list,index:-1};
    input.id=id;input.autocomplete='off';input.maxLength=100;input.spellcheck=false;
    input.setAttribute('role','combobox');input.setAttribute('aria-expanded','false');
    input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls',id+'List');
    list.id=id+'List';list.setAttribute('role','listbox');list.hidden=true;
    label.htmlFor=id;clear.type='button';clear.hidden=true;
    box.append(icon,input,clear);wrap.append(label,box,list);
    input.addEventListener('input',event=>{
      if(field===ui.country){
        if(chosen)ui.city.input.value='';
        chosen='';
      }
      sync();
      if(!event.isComposing)renderMatches(field);
      else close();
    });
    input.addEventListener('compositionend',()=>renderMatches(field));
    input.addEventListener('keydown',event=>{
      if(active!==field||event.isComposing)return;
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return;}
      if(event.key==='Enter'){event.preventDefault();if(field.index>=0)list.children[field.index].click();else close();return;}
      if(!['ArrowUp','ArrowDown'].includes(event.key))return;
      event.preventDefault();
      list.children[field.index]?.setAttribute('aria-selected','false');
      field.index=(field.index+(event.key==='ArrowDown'?1:-1)+list.children.length)%list.children.length;
      const item=list.children[field.index];item.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',item.id);item.scrollIntoView({block:'nearest'});
    });
    list.addEventListener('mousedown',event=>event.preventDefault());
    wrap.addEventListener('focusout',event=>{
      if(wrap.contains(event.relatedTarget))return;
      if(field===ui.country&&!chosen){
        chosen=exactCountry(input.value);
        if(chosen){input.value=countryName(chosen);sync();geo()?.loadCities(chosen);}
      }
      if(active===field)close();
    });
    clear.onclick=()=>{
      input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.focus({preventScroll:true});
    };
    return field;
  }
  function mount(){
    if(ui)return;
    const anchor=byId('wfWalkIn');
    if(!anchor)return;
    const panel=make('div','wf-sale-buyer'),location=make('div','wf-sale-grid');
    const country=picker('wfWalkCountry'),city=picker('wfWalkCity');
    panel.id='wfWalkBuyer';panel.hidden=true;
    location.append(country.wrap,city.wrap);
    const details=make('details','wf-sale-details'),summary=make('summary'),contact=make('div','wf-sale-grid');
    const extra=(key,type,len)=>{
      const wrap=make('div','wf-sale-field'),label=make('label','fl'),input=make('input','fc');
      input.type=type;input.autocomplete='off';input.id=key;label.htmlFor=key;
      input.dir=type==='tel'?'ltr':'auto';input.maxLength=len;
      wrap.append(label,input);contact.append(wrap);return input;
    };
    const name=extra('wfWalkName','text',100),phone=extra('wfWalkPhone','tel',40);
    details.append(summary,contact);panel.append(location,details);anchor.after(panel);
    ui={panel,country,city,details,summary,name,phone};translate();
  }
  function translate(){
    if(!ui)return;
    const text=captions();
    [ui.country,ui.city].forEach((field,index)=>{
      field.label.textContent=text[index];field.input.placeholder=text[2];
      field.clear.setAttribute('aria-label',text[7]+' '+text[index]);
      field.list.setAttribute('aria-label',text[index]);
    });
    ui.summary.textContent=text[3];ui.name.labels[0].textContent=text[4];ui.phone.labels[0].textContent=text[5];
    if(chosen)ui.country.input.value=countryName(chosen);
    close();
  }
  function show(value){
    const selected=(value===id||value===draft)&&S.invType===retail&&available();
    if(selected)mount();
    if(!ui)return;
    if(!selected||ownerScope!==scope()||invoiceKey!==S.editInvId)reset();
    ui.panel.hidden=!selected;
    for(const key of ['invCountryField','invProvinceField'])byId(key)?.classList.toggle('wf-sale-original',selected);
    if(selected){
      ownerScope=scope();invoiceKey=S.editInvId;translate();sync();
      if(!chosen)loadWorld();
    }
  }
  function reset(){
    if(!ui)return;
    close();chosen='';ui.country.input.value='';ui.city.input.value='';
    ui.name.value='';ui.phone.value='';ui.details.open=false;sync();
  }
  function restore(buyer){
    reset();
    show(byId('invCoSel')?.value);
    if(!ui||ui.panel.hidden||!buyer)return;
    const country=clean(buyer.country);
    chosen=codeOk(country)&&countryRows().some(item=>item.val===country)?country:'';
    ui.country.input.value=countryName(country);ui.city.input.value=clean(buyer.city);
    ui.name.value=clean(buyer.name);ui.phone.value=clean(buyer.phone,40);
    ui.details.open=!!(ui.name.value||ui.phone.value);sync();
    if(chosen)geo()?.loadCities(chosen);
  }
  function read(selectedCoId=byId('invCoSel')?.value){
    if(!ui||ui.panel.hidden||ownerScope!==scope()||invoiceKey!==S.editInvId||S.invType!==retail||
        selectedCoId!==byId('invCoSel')?.value||![id,draft].includes(selectedCoId)||!available())return null;
    const country=chosen||exactCountry(ui.country.input.value)||clean(ui.country.input.value);
    const name=clean(ui.name.value),city=clean(ui.city.input.value);
    let phone=clean(ui.phone.value,40).replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16)).replace(/^00(?=\d)/,'+');
    const prefix=codeOk(country)&&geo()?.dial(country);
    if(prefix&&/^\d/.test(phone)){
      if(country==='TR')phone=phone.replace(/^0(?=\d)/,'').replace(/^90(?=\d{10}$)/,'');
      if(phone.length+prefix.length<40)phone=prefix+' '+phone;
    }
    return name||country||city||phone?{name,country,city,phone}:null;
  }
  function checkOwner(){
    if(ui&&!ui.panel.hidden&&(document.documentElement.dataset.wfAccountState==='locked'||ownerScope!==scope()))show('');
  }
  root.addEventListener('wf-account-access-change',checkOwner);
  new MutationObserver(changes=>{
    checkOwner();
    if(changes.some(change=>change.attributeName==='lang'))translate();
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});

  root.WFWalkIn=Object.freeze({pending,attach,reflect,refresh,choose,start,read,restore,reset,display,countryName});

  const card=document.getElementById('wfWalkInStart');
  if(card){
    card.addEventListener('click',start);
    document.getElementById('wfWalkIn')?.addEventListener('click',choose);
    const page=document.getElementById('page-select-invoice-type');
    new MutationObserver(()=>{if(page.classList.contains('active'))refresh();}).observe(page,{attributes:true,attributeFilter:['class']});
    if(page.classList.contains('active'))refresh();
  }
})(window);
