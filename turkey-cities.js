// Offline place lookup. Only the explicit location flow can request a position.
(function(root) {
  'use strict';
  const data=root.WFLocalityData;
  if(!data||root.WFTurkeyCities)return;
  const normalize=text=>String(text??'').trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16))
    .toLowerCase().replace(/ı/g,'i').normalize('NFD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670\s'’.-]/g,'')
    .replace(/[آأإٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
  const aliases=[
    'أضنة|أدانا','أديامان','أفيون|أفيون قره حصار','آغري','أماسيا','أنقرة','أنطاليا','أرتفين','آيدن','باليكسير|بالكسير',
    'بيله جك|بيليجيك','بينغول','بتليس','بولو','بوردور','بورصة|بورصا','جناق قلعة|تشاناكالي','تشانكيري','تشوروم','دنيزلي',
    'ديار بكر','أدرنة','إلازيغ|ألازيغ','أرزنجان','أرضروم|أرزروم','إسكي شهير','غازي عنتاب|عنتاب','غيرسون','غوموش خانة','هكاري',
    'هاتاي|أنطاكيا','إسبرطة|إسبرتا','مرسين','إسطنبول|استانبول','إزمير','قارص|كارس','قسطموني|كاستامونو','قيصري|قيصرية','قرقلر إيلي','قرشهير',
    'قوجه إيلي|كوجالي','قونية|كونيا','كوتاهيا','ملاطية','مانيسا','كهرمان مرعش|مرعش','ماردين','موغلا','موش','نوشهير|نيف شهير','نيغدة',
    'أوردو','ريزا|ريزة','سكاريا|صقاريا','سامسون','سيرت','سينوب','سيواس|سيفاس','تكيرداغ','توكات','طرابزون',
    'تونجلي','شانلي أورفا|أورفا','أوشاك','وان|فان','يوزغات','زونغولداك','أكسراي','بايبورت','كارامان|قرمان','كرك قلعة',
    'باتمان','شرناق','بارتين','أردهان','إغدير','يالوفا','كارابوك','كيليس|كلس','عثمانية|أوسمانية','دوزجه|دوزجة'
  ];
  // GeoNames cities500, admin1 and alternateNamesV2 (https://www.geonames.org/),
  // CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ . Adapted, grouped by
  // country and supplemented with common local spellings. Names never serve as HTML.
  const russian='Адана|Адыяман|Афьонкарахисар|Агры|Амасья|Анкара|Анталия|Артвин|Айдын|Балыкесир|Биледжик|Бингёл|Битлис|Болу|Бурдур|Бурса|Чанаккале|Чанкыры|Чорум|Денизли|Диярбакыр|Эдирне|Элязыг|Эрзинджан|Эрзурум|Эскишехир|Газиантеп|Гиресун|Гюмюшхане|Хаккяри|Хатай|Ыспарта|Мерсин|Стамбул|Измир|Карс|Кастамону|Кайсери|Кыркларели|Кыршехир|Коджаэли|Конья|Кютахья|Малатья|Маниса|Кахраманмараш|Мардин|Мугла|Муш|Невшехир|Нигде|Орду|Ризе|Сакарья|Самсун|Сиирт|Синоп|Сивас|Текирдаг|Токат|Трабзон|Тунджели|Шанлыурфа|Ушак|Ван|Йозгат|Зонгулдак|Аксарай|Байбурт|Караман|Кырыккале|Батман|Ширнак|Бартын|Ардахан|Ыгдыр|Ялова|Карабюк|Килис|Османие|Дюздже'.split('|');
  const districtNames=new Map(Object.entries({
    Merkez:'المركز|Центр||Centre|Center',Kadıköy:'كاديكوي|Кадыкёй',Fatih:'الفاتح|Фатих',Çankaya:'تشانكايا|Чанкая',İnegöl:'إينغول|Инегёль',
    Üsküdar:'أسكدار|Ускюдар',Beşiktaş:'بشكتاش|Бешикташ',Şişli:'شيشلي|Шишли',Beyoğlu:'بي أوغلو|Бейоглу',Esenyurt:'إسنيورت|Эсеньюрт',
    Başakşehir:'باشاك شهير|Башакшехир',Beylikdüzü:'بيليك دوزو|Бейликдюзю',Bağcılar:'باغجلار|Багджылар',Avcılar:'أفجلار|Авджылар',
    Bahçelievler:'بهتشلي إيفلر|Бахчелиэвлер',Küçükçekmece:'كوتشوك تشكمجه|Кючюкчекмедже',Pendik:'بنديك|Пендик',Ümraniye:'عمرانية|Умрание',
    Zeytinburnu:'زيتون بورنو|Зейтинбурну',Esenler:'أسنلر|Эсенлер',Sultanbeyli:'سلطان بيلي|Султанбейли',Kartal:'كارتال|Картал',
    Osmangazi:'عثمان غازي|Османгази',Nilüfer:'نيلوفر|Нилюфер',Yıldırım:'يلدريم|Йылдырым',Kestel:'كستل|Кестель',Gemlik:'غيمليك|Гемлик',
    Mudanya:'مودانيا|Муданья',Şahinbey:'شاهين بيه|Шахинбей',Şehitkamil:'شهيد كامل|Шехиткамиль',Antakya:'أنطاكيا|Антакья',
    İskenderun:'إسكندرون|Искендерун',Alanya:'ألانيا|Аланья',Bodrum:'بودروم|Бодрум',Marmaris:'مرمريس|Мармарис',İzmit:'إزميت|Измит',
    Adapazarı:'آدابازاري|Адапазары',Keçiören:'كيتشي أورن|Кечиорен',Mamak:'ماماك|Мамак',Yenimahalle:'يني محلة|Енимахалле'
  }));
  const locales=['ar','ru','tr','fr','en'];
  const language=lang=>(lang||root.document?.documentElement?.lang||'en').split('-')[0].toLowerCase();
  function localized(name,labels,lang){
    return labels?.split('|')[locales.indexOf(language(lang))]||name;
  }
  const provinceNames=new Map();
  const provinceLabel=(name,lang)=>localized(name,provinceNames.get(name),lang);
  const districtLabel=(name,lang)=>localized(name,districtNames.get(name),lang);
  const cityLabel=(row,lang)=>row.province&&row.region===true?provinceLabel(row.name,lang):localized(row.name,row.labels,lang);
  const regionLabel=(row,lang)=>row.province?(row.region?'':provinceLabel(row.province,lang)):localized(row.region||'',row.regionLabels,lang);
  const regions=new Map(),districts=new Map();
  const rows=data.provinces.map(([province,latitude,longitude,points],i)=>{
    const row=Object.freeze({province,latitude,longitude,districts:Object.freeze(points.map(p=>p[0]))});
    const latin=province==='İstanbul'?'Istanbul':province==='İzmir'?'Izmir':'';
    provinceNames.set(province,[aliases[i].split('|')[0],russian[i],'',latin,latin].join('|'));
    for(const name of [province,russian[i],String(i+1),String(i+1).padStart(2,'0'),...aliases[i].split('|')])regions.set(normalize(name),row);
    for(const [district,lat,lon] of points){
      const key=normalize(district);
      if(!districts.has(key))districts.set(key,[]);
      districts.get(key).push(Object.freeze({province,district,latitude:lat,longitude:lon}));
    }
    return row;
  });
  Object.freeze(rows);
  const match=name=>regions.get(normalize(name))||null;
  function district(name,province){
    const items=districts.get(normalize(name));
    if(!items)return null;
    if(!province)return items.length===1?items[0]:null;
    const region=match(province);
    return region&&items.find(item=>item.province===region.province)||null;
  }
  // Differential integer rings, in 1/10000 degrees. Decode only bounding box candidates.
  function inside(ring,x,y){
    let i=0,a=0,b=0,hit=false;
    function delta(){
      let value=0,shift=0,byte;
      do{byte=ring.charCodeAt(i++)-63;value|=(byte&31)<<shift;shift+=5;}while(byte>=32);
      return (value>>>1)^-(value&1);
    }
    while(i<ring.length){
      const c=a+delta(),d=b+delta();
      if(i>0&&a!==0&&(b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
      a=c;b=d;
    }
    return hit;
  }
  function findAt(lat,lon){
    if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
    for(const [province,,,points] of data.provinces){
      for(const [name,,,west,south,east,north,polygons] of points){
        if(lon<west||lon>east||lat<south||lat>north)continue;
        if(polygons.some(rings=>inside(rings[0],lon*10000,lat*10000)&&!rings.slice(1).some(r=>inside(r,lon*10000,lat*10000)))){
          return {country:'TR',...district(name,province)};
        }
      }
    }
    return null;
  }
  function locate(){
    return new Promise((resolve,reject)=>{
      const geo=root.navigator?.geolocation;
      const unavailable=()=>reject(new Error('LOCATION_UNAVAILABLE'));
      if(!geo)return unavailable();
      geo.getCurrentPosition(({coords:{latitude,longitude}})=>{
        if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)return unavailable();
        const point=findAt(latitude,longitude);
        if(point)resolve(point);
        else reject(Object.assign(new Error('OUTSIDE_TR'),{code:'OUTSIDE_TR',latitude,longitude}));
      },unavailable,{enableHighAccuracy:false,timeout:11000,maximumAge:60000});
    });
  }
  const codeOf=code=>String(code||'').toUpperCase().trim();
  const dial=code=>/^[A-Z]{2}$/.test(codeOf(code))?data.dial[codeOf(code)]||'':'';
  const initial=code=>data.countries[codeOf(code)]?.split('\n')||[];
  const cities=code=>codeOf(code)==='TR'?rows.map(p=>p.province):initial(code).map(line=>line.split('|',1)[0]);
  const supported=new Set(Object.keys(data.countries).concat(['TR','IO','TK']));
  const countries=()=>Array.from(supported);
  const expanded=new Map(),inflight=new Map();
  const local=rows.flatMap((p,i)=>[p.province,...p.districts].map((name,index)=>({
    name,province:p.province,exact:normalize(name),region:index===0,
    labels:index===0?provinceNames.get(name):districtNames.get(name),
    key:[name,p.province,aliases[i],russian[i],districtNames.get(name)].map(normalize).join(' ')
  })));
  function cityOptions(raw){
    const code=codeOf(raw);
    if(expanded.has(code))return expanded.get(code);
    return code==='TR'?local:initial(code).map(line=>{
      const [name,...labels]=line.split('|');
      return {name,labels:labels.slice(0,5).join('|'),key:normalize(line),exact:normalize(name)};
    });
  }
  async function expand(code){
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),14000);
    try{
      const response=await root.fetch('/data/cities/'+code+'.json?v=772',{credentials:'omit',redirect:'error',signal:controller.signal});
      if(!response.ok)return false;
      const [id,areas,places,areaLabels=[]]=await response.json();
      if(code!==id||!Array.isArray(areas)||!Array.isArray(places)||!places.length)return false;
      const tr=code==='TR',result=tr?local.slice():[];
      const provinces=tr?areas.map(a=>match(a.replace(/ Province$/,''))):[];
      const taken=new Map(result.map((item,n)=>[item.exact+'|'+item.province,n]));
      const areaKeys=areas.map((a,n)=>normalize(a)+' '+normalize(areaLabels[n]));
      for(let i=0;i<places.length;i++){
        if(i&&i%900===0)await new Promise(done=>setTimeout(done,0));
        const [name,area,aliases,labels]=places[i],exact=normalize(name);
        const province=provinces[area]?.province;
        if(tr&&!province)continue;
        const region=tr?false:areas[area]||'';
        const key=exact+' '+normalize(aliases)+' '+normalize(labels)+' '+areaKeys[area];
        const n=tr?taken.get(exact+'|'+province):undefined;
        if(n!==undefined){
          const base=result[n];
          result[n]={...base,key:base.key+' '+key,labels:base.labels||labels};
        }else result.push({name,key,exact,region,province,labels,regionLabels:areaLabels[area]});
      }
      if(expanded.size>=4)expanded.delete(expanded.keys().next().value);
      expanded.set(code,result);return true;
    }catch{return false;}finally{clearTimeout(timeout);}
  }
  function loadCities(raw){
    const code=codeOf(raw);
    if(!/^[A-Z]{2}$/.test(code)||!supported.has(code)||!root.fetch)return Promise.resolve(false);
    if(expanded.has(code))return Promise.resolve(true);
    if(!inflight.has(code))inflight.set(code,expand(code).finally(()=>inflight.delete(code)));
    return inflight.get(code);
  }
  root.WFTurkeyCities=Object.freeze({list:()=>rows,normalize,match,district,findAt,locate,countries,dial,cities,cityOptions,loadCities,cityLabel,regionLabel,provinceLabel,districtLabel});
  // Use the original localized choices first and fill missing destinations in the same picker.
  if(typeof WORLD_COUNTRIES!=='undefined'&&Array.isArray(WORLD_COUNTRIES)&&typeof Intl.DisplayNames==='function'){
    const present=new Set(WORLD_COUNTRIES.map(c=>c.val));
    const langs=['ar','en','tr','fr','ru'].map(lang=>[lang,new Intl.DisplayNames([lang],{type:'region'})]);
    for(const val of countries()){
      if(present.has(val))continue;
      const flag=String.fromCodePoint(...[...val].map(c=>127397+c.charCodeAt(0)));
      WORLD_COUNTRIES.push({val,...Object.fromEntries(langs.map(([lang,names])=>[lang,flag+' '+names.of(val)]))});
    }
  }
})(typeof window==='object'?window:globalThis);
