'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const acorn=require('acorn'),walk=require('acorn-walk');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),functions=new Map(),initializers=new Map();
for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
 if(!match[1].trim())continue;
 const source=match[1],tree=acorn.parse(source,{ecmaVersion:'latest'});
 walk.simple(tree,{FunctionDeclaration(node){functions.set(node.id.name,source.slice(node.start,node.end));},VariableDeclarator(node){if(node.id.type==='Identifier'&&node.init)initializers.set(node.id.name,{source:source.slice(node.init.start,node.init.end),node:node.init,script:source});}});
}
function defaults(){const state=initializers.get('S'),settings=state.node.properties.find(p=>p.key.name==='settings').value;return vm.runInNewContext('('+state.script.slice(settings.start,settings.end)+')');}
function context(settings={}){
 const c=vm.createContext({S:{settings,lang:'en'},document:{documentElement:{lang:'en'}},wfUiText:text=>text,console});
 for(const key of ['DEFAULT_WOW_LOGO','DEFAULT_COMPANY_PLACEHOLDER'])c[key]=vm.runInNewContext(initializers.get(key).source);
 for(const key of ['wfEsc','wfImageSource','wfCompanyLogo','normalizeImageSrc','renderSafeImg','safeExcelFileName','wf11Lang','wf11Logo','wf11Atom','wf11NoticePage'])vm.runInContext(functions.get(key),c);
 return c;
}
test('fresh companies contain no inherited seller, contact, bank, person, delivery terms or logo',()=>{
 const value=defaults();
 for(const key of ['companyName','address','phone','email','website','mersis','bankName','beneficiary','ibanUSD','ibanTRY','ibanEUR','swift','accountNo','authPerson','defaultNotes','logo'])assert.equal(value[key],'',key);
 assert.equal(value.prefixExt,'A');assert.equal(value.nextNoExt,5000,'generic numbering remains available');
 const c=context(value);assert.equal(c.wfCompanyLogo(value.logo),c.DEFAULT_COMPANY_PLACEHOLDER);assert.notEqual(c.wfCompanyLogo(value.logo),c.DEFAULT_WOW_LOGO);
 assert.ok(!c.renderSafeImg('', 'Company logo','').includes(c.DEFAULT_WOW_LOGO));
 for(const invalid of [null,'','   ','javascript:alert(1)','data:text/html,unsafe'])assert.equal(c.wfCompanyLogo(invalid),c.DEFAULT_COMPANY_PLACEHOLDER);
 assert.equal(c.safeExcelFileName('A-5001'),'A-5001.xlsx');
});
test('saved WOW tenant details and real uploaded logos survive settings merges and document creation',()=>{
 const {mergeSettings,sectionChanges}=require('../company-identity.js');
 const stored={id:'main',companyName:'WOW Furniture',phone:'+905386263700',bankName:'Saved bank',beneficiary:'Saved legal entity',ibanUSD:'Saved IBAN',authPerson:'Saved person',defaultNotes:'Saved agreed terms',logo:'data:image/png;base64,dGVuYW50',branding:{logoShape:'circle'}};
 const before=JSON.stringify(stored),next=mergeSettings({...defaults(),...stored},{taxNumber:'0018'});
 for(const [key,value]of Object.entries(stored))assert.deepEqual(next[key],value,key);
 assert.equal(JSON.stringify(stored),before);
 const c=context(next);assert.equal(c.wfCompanyLogo(stored.logo),stored.logo);
 assert.equal(c.wfCompanyLogo('https://top4top.io/p_3861refg81.png'),c.DEFAULT_WOW_LOGO,'explicit legacy tenant logo retains its original image');
 assert.deepEqual(sectionChanges('logo',{logo:stored.logo},{logo:''}),{logo:''},'remove is a real explicit empty value, never a hidden reset to WOW');
 const notice=c.wf11NoticePage({lang:'en',invNo:'A-5001'});
 assert.ok(notice.atoms.some(a=>a.value==='WOW Furniture'));
 assert.equal(notice.images[0].uri,stored.logo);
 assert.equal(JSON.stringify(stored),before);
});
test('new-tenant Excel cover does not inherit another business and named tenants retain their own seller',()=>{
 for(const settings of [{},{companyName:'North & Sons',logo:'data:image/png;base64,bm9ydGg='}]){
  const c=context(settings),page=c.wf11NoticePage({lang:'en',invNo:'A-5001'}),text=page.atoms.map(a=>a.value).join('\n');
  assert.ok(!/WOW|wowmobilya|MUTEZ|ZİRAAT/.test(text));
  assert.ok(text.includes('MARK ROBOT DOCUMENT ENGINE'),'software attribution is distinct from the seller');
  assert.ok(text.includes('seller shown on the invoice'));
  if(settings.companyName){assert.ok(page.atoms.some(a=>a.value===settings.companyName));assert.equal(page.images[0].uri,settings.logo);}else assert.equal(page.images.length,0);
 }
});
test('gallery exports use saved company or personal profile, never platform identity as seller',()=>{
 const gallery=require('../modules/gallery/exports.js');
 const oldOps=global.WFOperations,oldIdentity=global.WFAppIdentity;
 try{
  global.WFAppIdentity={current:()=>({name:'Mark Robot'})};delete global.WFOperations;
  assert.equal(gallery.makeDocument([],{lang:'en'}).company,'');
  global.WFOperations={state:()=>({settings:{companyName:'WOW Furniture'}})};
  assert.equal(gallery.makeDocument([],{lang:'en'}).company,'WOW Furniture');
  assert.equal(gallery.makeDocument([],{lang:'en',companyName:'North & Sons'}).company,'North & Sons');
  assert.equal(gallery.makeDocument([],{lang:'en',personal:true,profile:{name:'My Shop'}}).company,'My Shop');
  assert.equal(gallery.makeDocument([],{lang:'en',personal:true,profile:{}}).company,'');
 }finally{oldOps===undefined?delete global.WFOperations:global.WFOperations=oldOps;oldIdentity===undefined?delete global.WFAppIdentity:global.WFAppIdentity=oldIdentity;}
});
test('built-in correspondence is neutral in five languages and preserves customer or saved template names',()=>{
 const core=require('../modules/communications/core.js');
 for(const lang of core.locales){const templates=core.templates(lang);assert.equal(templates.length,4);assert.ok(templates.every(x=>!x.subject.includes('WOW')&&!x.body.includes('WOW')));}
 assert.equal(core.render('Dear {{company}} — WOW Furniture',{company:'WOW Client'}),'Dear WOW Client — WOW Furniture');
});
