'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {searchRecords,noteStore}=require('../mark-designer/web/workshop-ideas.js');
const catalog=require('../mark-designer/web/workshop-ideas.json');
const root=path.resolve(__dirname,'..');

test('published idea records are unique, translated, searchable and linked in the repository guide',()=>{
  assert.equal(catalog.version,1);
  const guide=fs.readFileSync(path.join(root,'docs/workshop-ideas.md'),'utf8');
  for(const match of guide.matchAll(/\]\((\.\.?\/[^)]+)\)/g))assert.ok(fs.existsSync(path.resolve(root,'docs',match[1])),match[1]);
  assert.equal(new Set(catalog.items.map(r=>r.id)).size,catalog.items.length);
  for(const row of catalog.items){
    assert.equal(new URL(row.source.url).protocol,'https:');
    assert.ok(guide.includes(row.source.url));
    for(const lang of ['ar','en','fr','tr','ru']){
      const results=searchRecords(catalog.items,row.locales[lang].title,lang);
      assert.ok(results.some(r=>r.id===row.id&&r.note===row.locales[lang].note));
    }
  }
  assert.equal(searchRecords(catalog.items,'إسفنج IFD','ar')[0].id,'foam-density-ifd');
  assert.equal(searchRecords(catalog.items,'','en','armchair_frame')[0].id,'exposed-sawn-legs');
  assert.deepEqual(searchRecords(catalog.items,'nonexistent','en'),[]);
});

test('notes persist per authorized account and workspace; stale actions cannot cross identities',()=>{
  const data=new Map(),storage={get length(){return data.size;},key:i=>[...data.keys()][i],getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const alice=JSON.stringify(['shop1','a']),bob=JSON.stringify(['shop1','b']),otherShop=JSON.stringify(['shop2','a']);
  let owner=alice;
  const open=()=>noteStore(()=>storage,()=>owner);
  open().add(alice,'  trial frame A  ');
  const saved=open().list(alice);assert.equal(saved[0].text,'trial frame A');
  for(owner of [bob,otherShop,null]){
    if(owner)assert.deepEqual(open().list(owner),[]);
    assert.throws(()=>open().remove(alice,saved[0].id));
    assert.throws(()=>open().add(alice,'wrong account'));
    assert.throws(()=>open().list(alice));
  }
  owner=alice;open().remove(alice,saved[0].id);assert.deepEqual(open().list(alice),[]);
});
