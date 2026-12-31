'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.join(__dirname,'../mark-designer'),read=f=>fs.readFileSync(path.join(app,f),'utf8');
const context=vm.createContext({localStorage:{getItem:()=>null}});context.window=context.parent=context;
for(const f of ['language.js','offline/tools.js'])vm.runInContext(read('web/'+f),context);
const brief=t=>JSON.parse(JSON.stringify(context.DesignerOfflineTools.brief(context.DesignerLanguage.normalize(t))));
// The Python parser reads the same file in mark-designer/tests/test_brief.py.
const cases=JSON.parse(read('tests/brief_cases.json'));

test('realistic Arabic, Turkish and other briefs read as written',()=>{
  assert.ok(cases.length>=50);
  for(const c of cases){
    assert.equal(context.DesignerLanguage.normalize(c.text),c.normalized??c.text);
    assert.deepEqual(brief(c.text),c.expect,c.text);
  }
});
test('45 degree and M6 insert joints are heard in the five languages',()=>{
  const said={
    miter45:['طاولة وصلة ٤٥ درجة','طاولة زوايا ٤٥','خزانة مقصوصة غونيه','masa 45 derece birleşim','gönyeburun dolap','table with 45 degree joints','mitred cabinet','table assemblage à 45°','table avec coupe d’onglet','стол соединение 45 градусов','стол запил под 45 градусов'],
    insert_m6:['طاولة مع لبوس M6','خزانة بلبوس زمك','M6 dübel ile masa','metal dübel dolap','table with threaded inserts','cabinet with M6 insert nuts','table avec inserts filetés','table avec insert M6','стол с резьбовой втулкой M6','шкаф футорка М6']
  };
  for(const [joint,list] of Object.entries(said))for(const t of list)assert.equal(brief(t).joint,joint,t);
  // A size, a tilt or a plain dowel is none of these.
  for(const t of ['طاولة ارتفاع ٤٥ سم','رجل مائلة ٤٥ درجة','masa 45 cm','table 45 x 45 cm'])assert.equal(brief(t).joint,null,t);
  assert.equal(brief('masa kavela').joint,'dowels');
  assert.equal(brief('masa vida').joint,'screws');
});
test('an unclear brief leaves the field empty and says why',()=>{
  for(const t of ['طاولة ١٢٠ ب ٦٠','خزانة طول ١٨٠ سم','طاولة ١٢٠ سم ٦٠ سم ٧٥ سم','خزانة ٨٠ سم']){
    const p=brief(t);assert.deepEqual(p.dimensions_mm,{},t);assert.ok(p.notes.length,t);
  }
  const two=brief('كونسول مينيفكس ووصلة ٤٥ درجة');assert.equal(two.joint,null);assert.match(two.notes[0],/أكثر من طريقة ربط/);
});
