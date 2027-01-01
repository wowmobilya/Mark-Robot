'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/<script id="wf-decimal-input">([\s\S]*?)<\/script>/)[1];
const ctx={window:{},addEventListener(){}};
vm.runInNewContext(source,ctx);
const {parse}=ctx.window.WFDecimalInput;
const order=require('../purchase-planner-core.js');
test('Prices and purchase drafts preserve cents across local separators',()=>{
 for(const [raw,want] of [['1,25',125],['۱٫۲۵',125],['١٫٢٥',125],['.5',50],['3,5',350],['12,345.50',1234550],['12.345,50',1234550],['١٢٬٣٤٥٫٥٠',1234550],['1 250,05',125005],['1 250,50',125050],['0',0]]){
  assert.equal(Math.round(Number(parse(raw,'money').text)*100),want,raw);
  assert.equal(order.optionalPrice(raw),want,raw);
 }
 assert.equal(order.optionalPrice(''),null);
 assert.equal(parse('1.250','money').text,'1250');
 assert.equal(parse('1.250','rate').text,'1.250');
 assert.equal(parse('1.250','measure').choices.join('|'),'1.25|1250');
 assert.equal(parse('١٫٢٥٠','measure').text,'1.250');
});
test('A malformed value never becomes the concatenation of its digits',()=>{
 for(const raw of ['1e5','1E+5','١e٥','1 2','1,25,50','1.250.05','12..3','12..','1,2.3','1+25','1-25','-1','10abc25','100 USD','Infinity','0x10','1.00$','001;34','1/2','9007199254740993']){
  for(const kind of ['money','measure','count','rate','rate4'])assert.equal(parse(raw,kind).text,undefined,kind+' '+raw);
  assert.throws(()=>order.optionalPrice(raw),/INVALID_PRICE/,raw);
  assert.equal(order.quantity(raw),null,raw);
 }
});
test('Piece counts reject fractional input without multiplying or truncating it',()=>{
 for(const raw of ['1.25','1,25','١٫٢٥','۱٫۲۵','1.250,50','0.5']){
  assert.equal(order.quantity(raw),null);
  assert.equal(parse(raw,'count').text,undefined);
 }
 assert.equal(order.quantity('١٢٣'),123);
 assert.equal(order.quantity(4),4);
});
test('Saved cents stay exact when reading numeric and text records',()=>{
 for(let n=0;n<200;n++){
  const cents=1057*n+7;
  for(const raw of [cents/100,(cents/100).toFixed(2),(cents/100).toFixed(2).replace('.',',')]){
   assert.equal(order.optionalPrice(raw),cents);
   assert.equal(Math.round(Number(parse(raw,'money').text)*100),cents);
  }
 }
});
