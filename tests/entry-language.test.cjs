'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const boot=page=>read(page+'index.html').match(/<script id="wf-device-locale">([\s\S]*?)<\/script>/)[1].replaceAll('\r','');
function device({languages=['de','fr-CA','ar'],saved,search='',hash='',pathname='/showroom/',pending,blocked=false}={}){
 const changes=[],removed=[];
 const documentElement={lang:'ar',dir:'rtl'};
 const context={document:{documentElement},navigator:{languages,language:languages[0]},location:{search,hash,pathname},
  history:{replaceState:(_,__,url)=>removed.push(url)},__wowPortalLanguage:pending,__wowPortalRequest:pending?'demo-key':undefined,
  localStorage:{
    getItem:key=>{if(blocked)throw Error('disabled');return key==='wf_lang'?saved:null;},
    setItem:(key,value)=>{if(blocked)throw Error('disabled');assert.equal(key,'wf_lang');saved=value;}
  },
  CustomEvent:class {constructor(_,data){this.detail=data.detail;}},
  dispatchEvent:e=>changes.push(e.detail)
 };
 context.window=context;
 const run=()=>vm.runInNewContext(boot(''),context);
 run();
 return {context,html:documentElement,stored:()=>saved,changes,removed,run};
}
test('all standalone entries share one locale contract across document replacement',()=>{
 for(const name of ['chat/','accounting/','showroom/'])assert.equal(boot(name),boot(''));
 const auto=device();
 assert.equal(auto.html.lang,'fr');assert.equal(auto.stored(),undefined);
 assert.equal(device({languages:['zh-Hans','TR_tr']}).html.lang,'tr');
 assert.equal(device({languages:['xx']}).html.dir,'rtl');
 assert.equal(device({saved:'en'}).html.lang,'en');
 assert.equal(device({saved:'bogus',blocked:true}).html.lang,'fr');
});
test('portal choice is consumed once, manual changes and duplicate hints are stable',()=>{
 const d=device({pending:'tr',saved:'ar'}),w=d.context;
 assert.equal(w.__wowConsumedPortalRequest,'demo-key');assert.equal(w.__wowPortalLanguage,undefined);
 assert.equal(d.stored(),'tr');assert.equal(d.html.lang,'tr');assert.equal(d.html.dir,'ltr');
 w.WFDeviceLocale.remember('ru');d.run();assert.equal(d.html.lang,'ru');
 w.__wowPortalRequest='warm-key';
 assert.equal(w.WFDeviceLocale.receive('ar'),true);assert.equal(w.__wowConsumedPortalRequest,'warm-key');
 w.WFDeviceLocale.receive('ar');assert.deepEqual(d.changes,['ar']);assert.equal(d.html.dir,'rtl');
 assert.equal(w.WFDeviceLocale.receive('unknown'),false);assert.equal(d.stored(),'ar');
});
test('only the standalone public website routes accept an isolated supported language',()=>{
 for(const pathname of ['/accounting/','/showroom/','/chat/']){
  const d=device({pathname,search:'?lang=en'});assert.equal(d.stored(),'en');assert.deepEqual(d.removed,[pathname]);
 }
 for(const opts of [{pathname:'/team/'},{pathname:'/'},{hash:'#other'},{search:'?lang=en&lang=fr'},{search:'?lang=no'}]){
  const d=device({search:'?lang=en',...opts});assert.equal(d.stored(),undefined);assert.deepEqual(d.removed,[]);
 }
});
test('reviewed opening hours and official media refer only to existing fair records',()=>{
 const script=read('modules/business-apps/furniture-fairs.js');
 const hours=JSON.parse(read('modules/business-apps/fair-hours-2027.json'));
 const photos=JSON.parse(read('modules/business-apps/fair-media-2027.json'));
 for(const row of hours.events){
  assert(script.includes(row.id));assert(script.includes(row.source));
  assert(row.start<row.daily&&row.start<row.final);assert(row.from<=row.until);
 }
 for(const [id,entry] of Object.entries(photos)){
  assert(script.includes(id),id);
  for(const url of [entry.source,entry.photo].filter(Boolean))assert.equal(new URL(url).protocol,'https:');
 }
});
