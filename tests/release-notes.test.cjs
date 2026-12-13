'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {notesFor,seenKey}=require('../release-notes.js');
const root=path.resolve(__dirname,'..');
test('both installed surfaces declare actual notes for their exact running release',()=>{
  for(const [surface,file] of [['main','index.html'],['admin','platform/index.html']]){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    const script=html.match(/<script\b[^>]*\bsrc="[^"]*release-notes(?:-browser)?\.js[^"]*"[^>]*>/i)?.[0]||'';
    const release=script.match(/data-release="(\d+)"/)?.[1];
    const running=surface==='main'?html.match(/app-updates\.js[^>]*data-release="(\d+)"/)?.[1]:html.match(/class="platform-release"[^>]*>[^<]*?·\s*v(\d+)/)?.[1];
    assert.equal(release,running);assert.match(script,new RegExp('data-surface="'+surface+'"'));
    for(const lang of ['en','ar','tr','fr','ru']){
      const notes=notesFor(release,surface,lang);assert(notes?.intro&&notes.title&&notes.version&&notes.done);
      assert(notes.items.length>0&&notes.items.every(item=>item.title&&item.body));
      assert.equal(notes.language,lang);
      if(script.includes('release-notes-browser.js')){
        const current=require('../release-notes-browser.js');
        assert.deepEqual(current.notesFor(release,surface,lang),notes);
        assert.equal(current.notesFor('267',surface,lang),null);
      }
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
  const script=html.match(/<script[^>]+release-notes(?:-browser)?\.js[^>]+>/)[0];
  assert.ok(script.includes('data-release="'+version+'"'));
  const asset=script.match(/release-notes(?:-browser)?\.js/)[0];
  assert.ok(script.includes(asset+'?v='+version));
  assert.ok(sw.includes(asset+'?v='+version));
  assert.ok(notesFor(version,'main','ar'));
});

test('a shared shell update preserves the right standalone notes in each language',()=>{
  const runtime=require('../release-notes-browser.js');
  const version=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/app-updates\.js[^>]*data-release="(\d+)"/)[1];
  assert.deepEqual(runtime.standaloneReleases,require('../release-notes.js').standaloneReleases);
  for(const app of ['chat','showroom','accounting']){
    const pinned=runtime.standaloneReleases[app];
    assert.ok(Number(pinned)<=Number(version));
    assert.equal(runtime.releaseForApp(version,app),pinned);
    assert.equal(runtime.releaseForApp(String(Number(version)+1),app),pinned);
    for(const lang of ['en','ar','tr','fr','ru']){
      assert.deepEqual(runtime.notesFor(pinned,'main',lang),notesFor(pinned,'main',lang));
    }
  }
  assert.equal(runtime.releaseForApp('602','chat'),'602');
  assert.equal(runtime.releaseForApp(version,'__proto__'),version);
  assert.equal(runtime.notesFor('__proto__','main','en'),null);
});

test('admin assets stay available offline without replacing the chat shell version',async()=>{
  const {withAdminAssets}=await import('../scripts/build-release-notes.mjs');
  const sw="['./release-notes-browser.js?v=10','./platform/index.html','./platform/dashboard.js?v=9',]";
  const html='<script src="dashboard.js?v=11"></script><script src="../release-notes-browser.js?v=11"></script>'+
    '<link href="new-controls.css?v=3"><script src="https://other.invalid/bundle.js?v=11"></script>';
  const generated=withAdminAssets(sw,html);
  assert.ok(generated.includes("'./platform/dashboard.js?v=11'")&&!generated.includes('dashboard.js?v=9'));
  assert.ok(generated.includes("'./platform/new-controls.css?v=3'")&&!generated.includes('other.invalid'));
  for(const v of [10,11])assert.ok(generated.includes("'./release-notes-browser.js?v="+v+"'"));
  assert.equal(withAdminAssets(generated,html),generated);
  assert.throws(()=>withAdminAssets(sw,html+'<script src="dashboard.js?v=12"></script>'),/Conflicting/);
  const actual=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  assert.equal(withAdminAssets(actual,fs.readFileSync(path.join(root,'platform/index.html'),'utf8')),actual);
});
