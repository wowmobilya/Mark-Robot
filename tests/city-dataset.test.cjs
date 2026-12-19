'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const run=async(f,fetch)=>{
  const ctx=vm.createContext({fetch,AbortController,setTimeout,clearTimeout,Intl});
  for(const file of ['location-data.js','turkey-cities.js'])vm.runInContext(read(file),ctx);
  await f(ctx.WFTurkeyCities);
};
test('country files and local flag images ship offline for every destination',()=>run(api=>{
  const index=JSON.parse(read('scripts/business-local-assets.json'));
  let count=0;
  for(const code of api.countries()){
    const file='data/cities/'+code+'.json',flag='assets/country-flags/'+code.toLowerCase()+'.svg';
    assert.ok(index[file]?.includes('772'),file);
    assert.ok(index[flag]&&fs.existsSync(path.resolve(root,flag)),flag);
    const [id,areas,places,areaLabels]=JSON.parse(read(file));
    assert.equal(areaLabels.length,areas.length);
    assert.ok(places.every(row=>row[3]===undefined||typeof row[3]==='string'&&row[3].split('|').length<=5));
    assert.equal(id,code);assert.ok(places.length);
    assert.ok(places.every(([name,n,aliases])=>typeof name==='string'&&name.trim()&&typeof areas[n]==='string'&&typeof aliases==='string'));
    count+=places.length;
  }
  assert.ok(count>220000);assert.ok(api.countries().length>=245);
  assert.equal(api.list().length,81);assert.equal(api.match('٣٤').province,'İstanbul');
  assert.equal(api.match('غازي عنتاب').province,'Gaziantep');
  assert.equal(api.district('Merkez'),null);
  assert.equal(api.findAt(41.0082,28.9784).district,'Fatih');
  assert.equal(api.findAt(48.85,2.35),null);
  for(const p of api.list())for(const name of p.districts){
    const d=api.district(name,p.province);
    assert.equal(api.findAt(d.latitude,d.longitude)?.district,name);
  }
}));
test('a single country is loaded once, exact aliases are searchable and failures keep the basic list',async()=>{
  const reads=[];
  await run(async api=>{
    assert.equal(await api.loadCities('../FR'),false);
    assert.equal(await api.loadCities('OTHER'),false);
    assert.deepEqual(await Promise.all([api.loadCities('FR'),api.loadCities('fr')]),[true,true]);
    assert.equal(reads.length,1);
    assert.equal(reads[0],'/data/cities/FR.json?v=772');
    assert.ok(api.cityOptions('FR').some(c=>c.name==='Paris'&&c.key.includes('باريس')));
    assert.equal(await api.loadCities('TR'),true);
    assert.ok(api.cityOptions('TR').length>3800);
    assert.equal(await api.loadCities('DE'),false);
    assert.ok(api.cityOptions('DE').some(c=>c.name==='Berlin'));
  },url=>{reads.push(url);if(url.includes('DE.json'))throw Error('network');return Promise.resolve({ok:true,json:()=>JSON.parse(read(url.split('?')[0].slice(1)))});});
});
test('localized city and area names retain canonical values and search aliases before and after expansion',()=>run(async api=>{
  const languages=['ar','ru','tr','fr','en'];
  for(const {province} of api.list()){
    assert.match(api.provinceLabel(province,'ar'),/[ء-ي]/);
    assert.match(api.provinceLabel(province,'ru'),/[А-Я]/);
    assert.equal(api.provinceLabel(province,'tr'),province);
    assert.equal(api.match(api.provinceLabel(province,'ru')).province,province);
  }
  for(const [code,name,names] of [
    ['SY','Damascus',['دمشق','Дамаск','Şam','Damas','Damascus']],
    ['SY','Aleppo',['حلب','Халеб','Halep','Alep','Aleppo']],
    ['FR','Paris',['باريس','Париж','Paris','Paris','Paris']],
    ['GB','London',['لندن','Лондон','Londra','Londres','London']],
    ['TR','İstanbul',['إسطنبول','Стамбул','İstanbul','Istanbul','Istanbul']]
  ]){
    for(const expanded of [false,true]){
      if(expanded)assert.ok(await api.loadCities(code));
      const row=api.cityOptions(code).find(row=>row.name===name);
      assert.deepEqual(languages.map(lang=>api.cityLabel(row,lang)),names);
      assert.equal(api.cityLabel(row,'ar-SY'),names[0]);
      for(const label of names)assert.ok(row.key.includes(api.normalize(label)),label);
      assert.equal(row.name,name);
      if(expanded&&code==='SY')assert.match(api.regionLabel(row,'ar'),/محافظة/);
    }
  }
  assert.equal(api.cityLabel({name:'Free text'},'ar'),'Free text');
},url=>Promise.resolve({ok:true,json:()=>JSON.parse(read(url.split('?')[0].slice(1)))})));
