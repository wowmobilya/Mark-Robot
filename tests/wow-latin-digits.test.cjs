'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const core=require('../account-statement-core.js');
const finance=require('../modules/finance/core.js');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8').replaceAll('\r\n','\n');
function invoiceFunction(name){
  const start=html.indexOf('function '+name+'(');
  assert.notEqual(start,-1);
  return vm.runInNewContext('('+html.slice(start,html.indexOf('\n}',start)+2)+')');
}
test('statement dates accept legacy Arabic and Persian digits without guessing ambiguous local dates',()=>{
  for(const s of ['١٨‏/١٢‏/٢٠٢٦','۱۸/۱۲/۲۰۲۶','2026-12-18'])assert.equal(core.day(s),'2026-12-18');
  assert.equal(core.day('٠٣/٠٤/٢٠٢٦'),null);
  assert.equal(core.day('٣١/٠٢/٢٠٢٦'),null);
});
test('Arabic finance uses Latin digits and keeps negative and fractional amounts',()=>{
  for(const n of [1234.5,-100.04,0])assert.equal(finance.amount(n,'ar'),finance.amount(n,'en'));
});
test('PDF date and numeric export leave stored user values and identifier columns intact',()=>{
  const inv=Object.freeze({date:'١٨‏/١٢‏/٢٠٢٦'});
  const orderDate=invoiceFunction('wfInvoiceOrderDate'),excel=invoiceFunction('wfExcelNumeric');
  assert.equal(orderDate(inv,'ar'),'18/12/2026');
  assert.equal(orderDate({regDate:'2024-02-29'},'en'),'29 Feb 2024');
  assert.equal(excel('$١٬٢٣٤٫٥٠').value,1234.5);
  assert.equal(excel('-۱۲٫۵۰',true).value,-12.5);
  assert.equal(excel('٠٠١٢').value,'٠٠١٢');
  assert.equal(excel('طلب ١٢',true).value,'طلب ١٢');
});
