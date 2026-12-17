'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const labels=['مارك ربوت','Mark Robot','Mark Robot','Mark Robot','Марк'];
test('only the four WOW editions use WOW Robot in help and local assistant labels',()=>{
  for(const flags of [{WFMarkChatApp:true},{WFBusinessApp:'accounting'},{WFBusinessApp:'showroom'},{WFAndroidEdition:{management:true}},{},{WFAndroidEdition:{management:false}}]){
    const standalone=!!(flags.WFMarkChatApp||flags.WFBusinessApp||flags.WFAndroidEdition?.management);
    const ctx=vm.createContext({...flags});ctx.window=ctx;
    vm.runInContext(script('chat/brand.js'),ctx);
    const brand=ctx.WOWChatBrand;
    assert.equal(brand.standalone,standalone);
    const table={title:[...labels],name:'دليل مارك',country:'الدنمارك',other:'Маркет',unrelated:'Marketing'};
    brand.localize(table);brand.localize(table);
    assert.deepEqual(table.title,standalone?['واو روبوت','WOW Robot','WOW Robot','WOW Robot','WOW Robot']:labels);
    assert.equal(table.name,standalone?'دليل واو روبوت':'دليل مارك');
    assert.equal(table.other,'Маркет');assert.equal(table.country,'الدنمارك');assert.equal(table.unrelated,'Marketing');
    vm.runInContext(script('workflow-copy.js'),ctx);
    assert.equal(ctx.WFFlowCopy.word('help','en'),standalone?'Ask WOW Robot':'Ask Mark');
    assert.equal(ctx.WFFlowCopy.word('help','ar'),standalone?'اشرحلي يا واو روبوت':'اشرحلي يا مارك');
  }
});
