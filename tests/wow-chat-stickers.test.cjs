'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=relative=>fs.readFileSync(path.resolve(__dirname,'..',relative),'utf8');
const scope=vm.createContext({});
for(const file of ['sticker-catalog','stickers'])vm.runInContext(read('modules/chat/'+file+'.js'),scope);
const {WFStickerCatalog:{groups,items},WFChatStickers:faces}=scope;
test('WOW stickers are unique in motion, still art, and exact backward-compatible messages',()=>{
  assert.equal(groups.length,9);assert.equal(items.length,108);
  assert.equal(new Set(items.map(item=>item.id)).size,items.length);
  assert.equal(new Set(items.map(item=>[item.eyes,item.brow,item.mouth,item.detail].join('/'))).size,items.length);
  assert.equal(new Set(items.map(item=>item.motion)).size,12);
  for(const group of groups)assert.equal(items.filter(item=>item.group===group.id).length,12);
  for(const item of items){
    assert.match(item.id,/^[a-z0-9]+$/);
    assert.equal(item.labels.length,5);
    const text=item.emoji+' [WOW]';
    assert.equal(faces.find(text),item);
    assert.equal(faces.find('text '+text),undefined);
    assert.equal(faces.find(text+'!'),undefined);
    for(const lang of ['en','ar','tr','fr','ru'])assert(!faces.title(item,lang).includes('undefined'));
  }
  for(const [symbol,id] of [['🙅','no'],['🙇','sorry'],['🙋','hello']]){
    const item=faces.find(symbol+' [WOW]');
    assert.equal(item.id,id);
    assert.notEqual(item.emoji,symbol);
  }
  assert.equal(faces.find('🧩 [WOW]'),undefined);
  assert.equal(faces.find('<script> [WOW]'),undefined);
});
test('Suggestions work without network, browser storage or third-party calls',()=>{
  for(const [sample,expected] of [['صباح الخير','morning'],['مبروك','dance'],['Merci !','wink'],['Günaydın','morning'],['Привет','hello'],['thank you','thanks'],['😂','laugh']])
    assert.equal(faces.suggested(sample),expected);
  assert.equal(faces.suggested(''),undefined);
});
test('WOW and Mark load the same local sticker catalog before composing, including offline',()=>{
  const shell=read('index.html'),sw=read('sw.js');
  let prev=0;
  for(const asset of ['sticker-catalog.js','stickers.js','emoji-picker.js','workspace.js','stickers.css']){
    const start=shell.indexOf('modules/chat/'+asset+'?v=');
    assert(start>prev,asset);prev=start;
    const url=shell.slice(start,shell.indexOf('"',start));
    assert(sw.includes("'./"+url+"'"),url);
  }
  assert(sw.includes("'./modules/chat/sticker-shell.svg?v=1'"));
  assert(read('modules/chat/stickers.css').includes('./sticker-shell.svg?v=1'));
  assert.doesNotMatch(read('modules/chat/sticker-shell.svg'),/<script|<image|<foreignObject/i);
});
