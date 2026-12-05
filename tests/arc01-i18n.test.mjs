import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {translatedOperation} from '../cad-arc01-route-i18n.mjs';
import {editorText,partText} from '../cad-arc01-editor-i18n.mjs';
const dir=new URL('../workshop-models/MUATAZ-ARC-01/data/',import.meta.url);
const route=JSON.parse(await readFile(new URL('manufacturing_route.json',dir),'utf8'));
const parts=JSON.parse(await readFile(new URL('manifest.json',dir),'utf8')).parts;
const editor=await readFile(new URL('../cad-arc01-project.mjs',import.meta.url),'utf8');
const arabic=/\p{Script=Arabic}/u;
test('every P01 route input, output and prototype note is present in all five display locales',()=>{
 assert.equal(route.operations.length,16);
 for(const op of route.operations){
   assert.deepEqual(translatedOperation(op,'ar'),{title:op.title_ar,input:op.input_checks.map(c=>c.description_ar),output:op.output_checks.map(c=>c.description_ar),note:op.prototype_note_ar});
   for(const lang of ['en','tr','fr','ru']){
     const content=translatedOperation(op,lang),text=[content.title,...content.input,...content.output,content.note];
     assert.equal(text.length,6);assert.ok(text.every(s=>s.length>12&&!arabic.test(s)),op.operation_id+lang);
     if(lang!=='en')assert.notEqual(content.note,translatedOperation(op,'en').note);
     // Sorting source records differently must never relabel a physical check.
     assert.deepEqual(translatedOperation({...op,input_checks:[...op.input_checks].reverse()},lang).input,[...content.input].reverse());
   }
 }
});
test('all 161 original part labels and editor controls have localized displays',()=>{
 assert.equal(parts.length,161);
 for(const part of parts){
   assert.equal(partText(part.name_ar,'ar'),part.name_ar);
   for(const lang of ['en','tr','fr','ru']){
     const name=partText(part.name_ar,lang);
     assert.ok(name.length&&!arabic.test(name),part.part_id+' '+name);
   }
 }
 const calls=[...editor.matchAll(/\btr\(\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/g)];assert.ok(calls.length>=44);
 for(const [,ar,en] of calls){
   assert.equal(editorText('ar',ar,en),ar);assert.equal(editorText('en',ar,en),en);
   for(const lang of ['tr','fr','ru'])assert.notEqual(editorText(lang,ar,en),en,lang+' '+en);
 }
});
