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
    assert.ok(index[file]?.includes('771'),file);
    assert.ok(index[flag]&&fs.existsSync(path.resolve(root,flag)),flag);
    const [id,areas,places]=JSON.parse(read(file));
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
    assert.equal(reads[0],'/data/cities/FR.json?v=771');
    assert.ok(api.cityOptions('FR').some(c=>c.name==='Paris'&&c.key.includes('باريس')));
    assert.equal(await api.loadCities('TR'),true);
    assert.ok(api.cityOptions('TR').length>3800);
    assert.equal(await api.loadCities('DE'),false);
    assert.ok(api.cityOptions('DE').some(c=>c.name==='Berlin'));
  },url=>{reads.push(url);if(url.includes('DE.json'))throw Error('network');return Promise.resolve({ok:true,json:()=>JSON.parse(read(url.split('?')[0].slice(1)))});});
});
