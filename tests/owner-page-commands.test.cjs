'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {command}=require('../management/guide.js');
test('Only whole, explicit owner commands resolve to known pages',()=>{
  for(const [phrase,id] of Object.entries({
    'افتح الموظفين':'team','افتحلي بروفرما':'proforma','افتح الأجهزة':'devices','افتح السلة':'cart',
    'ممكن تفتح الرواتب؟':'payroll','افتح لي صفحة الفواتير':'invoices','لو سمحت افتح قسم المنتجات':'products',
    'Open Products':'products','Ouvre le panier':'cart','Ouvre les salaires':'payroll',
    'Maaşları aç':'payroll','Sepeti aç':'cart','Открой настройки':'settings','Открой корзину':'cart',
    'أرسل للموظف افتح الأجهزة':'','احذف الفواتير':'','افتح الفواتير واحذفها':'',
    'ما معنى افتح الرواتب؟':'','افتح الرابط':'','Open admin':'','open settings and delete':''
  }))assert.equal(command(phrase),id,phrase);
});
