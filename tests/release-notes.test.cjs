'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {notesFor,seenKey}=require('../release-notes.js');
const root=path.resolve(__dirname,'..');
test('both installed surfaces declare actual notes for their exact running release',()=>{
  for(const [surface,file] of [['main','index.html'],['admin','platform/index.html']]){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    const script=html.match(/<script\b[^>]*\bsrc="[^"]*release-notes\.js[^"]*"[^>]*>/i)?.[0]||'';
    const release=script.match(/data-release="(\d+)"/)?.[1];
    const running=surface==='main'?html.match(/app-updates\.js[^>]*data-release="(\d+)"/)?.[1]:html.match(/class="platform-release"[^>]*>[^<]*?·\s*v(\d+)/)?.[1];
    assert.equal(release,running);assert.match(script,new RegExp('data-surface="'+surface+'"'));
    for(const lang of ['en','ar','tr','fr','ru']){
      const notes=notesFor(release,surface,lang);assert(notes?.intro&&notes.title&&notes.version&&notes.done);
      assert(notes.items.length>0&&notes.items.every(item=>item.title&&item.body));
      assert.equal(notes.language,lang);
    }
  }
});
test('release lookup distinguishes surfaces and versions and falls back gracefully for unknown languages',()=>{
  assert.equal(notesFor('999999','admin','en'),null);assert.equal(notesFor('267','other','en'),null);
  assert.equal(notesFor('__proto__','main','en'),null);
  assert.equal(notesFor('267','main','ar-EG').language,'ar');
  assert.deepEqual(notesFor('267','admin','zz'),notesFor('267','admin','en'));
  assert.notDeepEqual(notesFor('267','main','en').items,notesFor('267','admin','en').items);
  assert.notEqual(seenKey('main','267'),seenKey('admin','267'));
  assert.notEqual(seenKey('main','266'),seenKey('main','267'));
});

test('main update indicator tracks the service worker release',()=>{
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  const version=sw.match(/wow-furniture-v(\d+)-cloud/)[1];
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const script=html.match(/<script[^>]+release-notes\.js[^>]+>/)[0];
  assert.ok(script.includes('data-release="'+version+'"'));
  assert.ok(script.includes('release-notes.js?v='+version));
  assert.ok(sw.includes('release-notes.js?v='+version));
  assert.ok(notesFor(version,'main','ar'));
});
