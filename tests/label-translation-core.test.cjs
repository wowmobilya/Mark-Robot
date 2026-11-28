'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {parse} = require('acorn');
const {simple} = require('acorn-walk');
const core = require('../label-translation-core.js');
const icons = require('../label-business-icons.js');
const locales = ['ar','en','tr','fr','ru'];
const settings = (patch={}) => ({domain:'general',customDomainName:'',onlineEnabled:false,glossary:[],protectedTerms:[],...patch});
const entry = (i, labels) => ({id:'43fa1084-c210-4039-a18e-'+String(i).padStart(12,'0'),labels});
const request = (domain, sourceLanguage, text) => ({settings:{domain},sourceLanguage,text,targets:locales.filter(lang => lang !== sourceLanguage)});
const source = fs.readFileSync(require.resolve('../label-translation-core.js'),'utf8');

test('Node, standalone browser and Edge package share the same isolated API', () => {
  assert.equal(fs.readFileSync(require.resolve('../supabase/functions/wow-cloud/label-translation-core.js'),'utf8'), source);
  const context = {};
  vm.runInNewContext(source, context);
  const fixture = request('furniture-hardware','en','Drawer runners');
  assert.deepEqual(JSON.parse(JSON.stringify(context.WFLabelTranslationCore.resolve(fixture))),core.resolve(fixture));
  assert.deepEqual(core.LANGUAGES, locales);
  assert.deepEqual(core.LIMITS,{maxLabelLength:80,maxGlossaryEntries:32,maxProtectedTerms:32});
});

test('all authored catalog names and aliases resolve from their own language, all target outputs round-trip', () => {
  // Inspect the data literals in the source; keep this audit independent of the internal
  // index, without adding a public API to retrieve or mutate lookup tables.
  const data = {};
  simple(parse(source,{ecmaVersion:'latest'}),{
    VariableDeclarator(node) {
      if (['vocabulary','bedroomFurniture'].includes(node.id.name)) {
        data[node.id.name] = vm.runInNewContext('('+source.slice(node.init.start,node.init.end)+')');
      }
    }
  });
  data.vocabulary['furniture-retail'].push(...data.bedroomFurniture);
  data.vocabulary['bedroom-manufacturing'].push(...data.bedroomFurniture);
  for (const [domain, rows] of Object.entries(data.vocabulary)) {
    for (const [icon,en,ar,tr,fr,ru,aliases={}] of rows) {
      const labels = {en,ar,tr,fr,ru};
      assert(icons.has(icon),icon);
      for (const lang of locales) {
        for (const word of [labels[lang],...(aliases[lang] || [])]) {
          const input = request(domain,lang,word);
          const result = core.resolve(input);
          assert.equal(core.iconForLabel(input),icon,word);
          assert.equal(core.canSendOnline(input),false,word);
          assert.deepEqual(result.unresolved,[],word);
          for (const target of input.targets) {
            assert.equal(result.labels[target],labels[target],word);
            assert.equal(result.origins[target],domain==='general'?'general-glossary':'domain-glossary');
          }
        }
      }
    }
  }
});

test('catalog fixtures cover industrial terms, unrelated companies and locale-sensitive exact matching', () => {
  const cases = [
    ['furniture-hardware','en','Drawer slide','tr','Çekmece rayları'],
    ['furniture-hardware','tr','MOBİLYA KULPLARI','en','Furniture handles'],
    ['furniture-hardware','ar','  مفصلات  ','ru','Петли'],
    ['furniture-hardware','en','  Furniture   connectors  ','ar','وصلات الأثاث'],
    ['sofa-manufacturing','en','Sofa frame','ru','Каркас дивана'],
    ['sofa-manufacturing','tr','DÖŞEMELİK   KUMAŞ','fr','Tissu d’ameublement'],
    ['sofa-manufacturing','ar','إسفنج التنجيد','en','Upholstery foam'],
    ['kitchens','fr','E\u0301vier de cuisine','tr','Mutfak evyesi'],
    ['bedroom-manufacturing','tr','YATAK BAŞLIĞI','ru','Изголовье кровати'],
    ['furniture-retail','tr','DRESUAR','en','Console table'],
    ['bedroom-manufacturing','fr','Commode','tr','Şifonyer'],
    ['general','en','Delivery','ar','توصيل'],
    ['custom','ar','خدمة العملاء','en','Customer service'],
  ];
  for (const [domain,lang,text,target,expected] of cases) {
    assert.equal(core.resolve(request(domain,lang,text)).labels[target],expected,text);
  }
  for (const domain of ['general','custom','kitchens']) {
    assert.deepEqual(core.resolve(request(domain,'en','Drawer runners')).labels,{});
  }
  assert.deepEqual(core.resolve(request('furniture-hardware','en','New drawer runners')).labels,{});
  assert.deepEqual(core.resolve(request('general','fr','Entrepot')).labels,{});
  assert.equal(core.normalize('I','tr'),'ı');
  assert.equal(core.normalize('İ','tr'),'i');
});

test('all four stable category IDs use consistent authored senses and ambiguous dresser terms stay unresolved', () => {
  const {defaults} = require('../product-categories.js');
  assert.deepEqual(defaults.map(c=>c.id),['coffee_table','dresser','side_table','tv_table']);
  for (const category of defaults) {
    const result = core.resolve(request('furniture-retail','en',category.labels.en));
    assert.deepEqual({...result.labels,en:category.labels.en},category.labels);
  }
  for (const [lang,text] of [['en','Dresser'],['en','Console'],['ar','مدخل'],['tr','Konsol']]) {
    const input = request('furniture-retail',lang,text);
    assert.deepEqual(core.resolve(input).unresolved,input.targets);
    assert.equal(core.canSendOnline(input),false,text);
  }
  assert.equal(core.resolve(request('furniture-retail','ar','خزانة ذات أدراج')).labels.en,'Chest of drawers');
});

test('console table defaults preserve legacy ID references and company language overrides', () => {
  const {all,label} = require('../product-categories.js');
  const products = [{id:'item',type:'dresser'}];
  const invoices = [{id:'invoice',items:[{type:'dresser',name:'Archived spelling'}]}];
  const settings = {productCategories:{version:1,categories:[{
    id:'dresser',name:'Tenant name',labels:{en:'Hall collection',fr:'Commode'},
    sourceLanguage:'en',origins:{en:'manual',ar:'manual'},
  }]}};
  const snapshot = structuredClone([settings,products,invoices]);
  const clean = all({},products,invoices).find(c=>c.id==='dresser');
  assert.deepEqual(clean.labels,{ar:'طاولة كونسول',en:'Console table',tr:'Dresuar',fr:'Table console',ru:'Консольный столик'});
  const saved = all(settings,products,invoices).find(c=>c.id==='dresser');
  assert.deepEqual(saved.labels,{en:'Hall collection',tr:'Dresuar',fr:'Commode',ru:'Консольный столик'});
  assert.equal(label(saved,'en'),'Hall collection');
  assert.equal(label(saved,'ar'),'Tenant name');
  assert.equal(saved.count,1);
  assert.equal(saved.references,1);
  assert.deepEqual([settings,products,invoices],snapshot);
});

test('tenant precedence, partial dictionaries, literal preservation and tenant switch use no global workspace state', () => {
  const labels = {en:'Hinge',tr:'Özel menteşe'};
  const a = settings({domain:'furniture-hardware',glossary:[entry(1,labels)]});
  const input = {...request('furniture-hardware','en','Hinge'),settings:a};
  assert.deepEqual(core.resolve(input),{labels:{tr:labels.tr},origins:{tr:'company-glossary'},unresolved:['ar','fr','ru']});
  assert.equal(core.canSendOnline(input),false);
  assert.equal(core.resolve(request('furniture-hardware','en','Hinge')).labels.tr,'Menteşeler');
  assert.deepEqual(core.resolve(request('general','tr',labels.tr)).labels,{});
  const literal = {...input,settings:{...a,protectedTerms:['HINGE','Series A-2']},text:'  Hinge  '};
  for (const lang of input.targets) {
    assert.equal(core.resolve(literal).labels[lang],literal.text);
    assert.equal(core.resolve(literal).origins[lang],'preserved');
  }
  literal.text = 'Series A-2';
  assert.equal(core.resolve(literal).labels.ru,'Series A-2');
  literal.text = 'New hinge';
  assert.deepEqual(core.resolve(literal).unresolved,literal.targets);
  assert.equal(core.canSendOnline(literal),false);
  // Custom extends any trade with a user-reviewed concept, including ambiguous source words.
  assert.equal(core.resolve({...input,settings:settings({domain:'custom',glossary:[entry(2,{en:'Frame',fr:'Cadre de vélo'})]}),text:'frame'}).labels.fr,'Cadre de vélo');
});

test('settings reject schema changes, controls, duplicate IDs and conflicting multilingual or transitive matches', () => {
  const initial = settings({glossary:[entry(1,{en:'Case',tr:'Kutu'}),entry(2,{tr:'Kutu',ru:'Футляр'})]});
  assert(core.validateSettings(initial));
  assert.equal(core.resolve({...request('general','en','Case'),settings:initial}).labels.ru,'Футляр');
  const conflict = [
    entry(1,{en:'Frame',fr:'Cadre'}), entry(2,{en:'Chassis',ru:'Рама'}), entry(3,{fr:'CADRE',ru:'Рама'}),
  ];
  for (const config of [
    {...initial,extra:1}, {...initial,domain:'inferred'}, {...initial,onlineEnabled:'false'},
    {...initial,customDomainName:'\n'}, {...initial,customDomainName:'a'.repeat(81)}, {...initial,protectedTerms:[false]},
    {...initial,protectedTerms:Array(33).fill('sample')}, {...initial,glossary:[entry(1,{xx:'Test',en:'Case'})]},
    {...initial,glossary:[entry(1,{en:'Case'})]}, {...initial,glossary:[{...entry(1,{en:'Case',tr:'Kutu'}),icon:'bad'}]},
    {...initial,glossary:[{id:'invalid',labels:{en:'Case',tr:'Kutu'}}]}, {...initial,glossary:conflict},
    {...initial,glossary:[entry(1,{en:'Case',tr:'Kutu'}),entry(1,{en:'Glass',tr:'Cam'})]},
    {...initial,glossary:[entry(1,{en:'Frame',tr:'Kasa'}),entry(2,{en:' FRame ',tr:'Çerçeve'})]},
    {...initial,glossary:Array.from({length:33},(_,i)=>entry(i,{en:'Test',fr:'Test'}))},
    {...initial,glossary:[entry(1,JSON.parse('{"__proto__":"x","en":"two"}'))]},
  ]) assert.equal(core.validateSettings(config),false,JSON.stringify(config));
  for (const malformed of [{domain:'misspelt'}, {protectedTerms:null},{glossary:conflict}]) {
    const input={...request('general','en','New material'),settings:malformed};
    assert.equal(core.canSendOnline(input),false);
    assert.deepEqual(core.resolve(input).unresolved,input.targets);
  }
});

test('strict text gate handles sensitive text, contacts, numeric values, credentials and malformed transport', () => {
  for (const value of [
    null,123,{},'',' \t ', 'Name\nNext', 'Name\u202eX','name\u2028next','A\u034fB','abc@example.test','customer.example',
    'www.example.test','https://example.test','123,456','١٢٣٤٥','Price $25','25 USD','٢٥ ريال','59 TL','20% discount',
    'sk-demo-private-key','sb_secret_synthetic_fixture','sb_publishable_synthetic_fixture','sk_live_sample','sk_test_sample','access_token DEMO','Mot de passe abc','şifre gizli','كلمة المرور مثال','пароль пример',
    'line +1 (202) 555-0182','geo 12.678, 35.123','Ticket ١٢٣٤٥٦','dummy 01234567-1111-4444-aaaa-000000000001',
    '<img>','Bank IBAN','Price EUR 8','a'.repeat(81),
  ]) {
    assert.equal(core.isSafeLabel(value),false,String(value));
    assert.equal(core.canSendOnline(request('general','en',value)),false,String(value));
  }
  for (const value of ['sb_secret_synthetic_fixture','sb_publishable_synthetic_fixture','sk_live_sample']) {
    assert.equal(core.validateSettings(settings({protectedTerms:[value]})),false);
    assert.equal(core.validateSettings(settings({glossary:[entry(1,{en:'Synthetic',tr:value})]})),false);
  }
  const input=request('general','en','Spare packaging inserts');
  for (const targets of [[], ['en'], ['tr','tr'],['zh'], ['constructor']]) {
    assert.equal(core.canSendOnline({...input,targets}),false);
    assert.deepEqual(core.resolve({...input,targets}).labels,{});
  }
});

test('outbound eligibility stays closed for ambiguous terms, models, embedded private glossary, caption and protected brands', () => {
  const scoped = settings({customDomainName:'Custom sector',glossary:[entry(1,{en:'House weave',ar:'نسيج خاص'})],protectedTerms:['Màrk','Kış']});
  for (const [lang,text] of [
    ['en','Slides'],['tr','Ray'],['fr','Coulisse'],['ar','مجرى'],['ru','Направляющая'],
    ['en','Model Atlas'],['tr','Barkod deneme'],['ru','Артикул весна'],['ar','موديل أطلس'],
    ['en','Stock A-2'],['en','SKU-ALPHA'],['en','AcmePro'],['en','Model ٤'],['en','House weave batch'],
    ['ar','منتج نسيج خاص'],['en','CustoM sector desk'],['en','Desk from Mark'],['en','K-IS cover'],
    ['en','Fullwidth Ｍàｒｋ furniture'],
  ]) {
    assert.equal(core.canSendOnline({...request('general',lang,text),settings:scoped}),false,text);
  }
  assert.equal(core.canSendOnline(request('general','en','Copper brackets')),true);
  assert.equal(core.canSendOnline(request('general','ar','طاولات اجتماعات')),true);
  assert.equal(core.canSendOnline(request('furniture-hardware','en','Rails')),false);
  assert.equal(core.canSendOnline(request('general','en','Services')),false);
});

test('shared symbol rendering has actual glyphs for every profile and distinct products, with fixed accessible fallback', () => {
  for (const domain of core.DOMAINS) assert(icons.has(core.iconForDomain(domain)),domain);
  const categories=[
    ['furniture-hardware','Hinges'],['furniture-hardware','Handles'],['furniture-hardware','Drawer slides'],['furniture-hardware','Furniture connectors'],
    ['sofa-manufacturing','Upholstery fabric'],['sofa-manufacturing','Foam'],['kitchens','Base cabinet'],['kitchens','Kitchen countertop'],
    ['bedroom-manufacturing','Wardrobe'],
  ];
  const shapes=categories.map(([domain,text])=>icons.svg(core.iconForLabel(request(domain,'en',text))));
  assert.equal(new Set(shapes).size,categories.length);
  for (const svg of shapes) assert.match(svg,/^<svg aria-hidden="true" focusable="false"[^>]*>.*<\/svg>$/);
  assert.equal(core.iconForDomain('invalid'),core.iconForDomain('general'));
  assert.equal(core.iconForLabel(request('general','en','External category')),'tag');
  for (const bad of ['constructor','__proto__','<script>']) {
    assert.equal(icons.has(bad),false);
    assert.equal(icons.svg(bad),icons.svg('tag'));
  }
});
