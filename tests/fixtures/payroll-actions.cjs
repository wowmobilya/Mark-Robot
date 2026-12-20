'use strict';
const assert=require('node:assert/strict');

// Open the same disclosure a user sees. Never click an invisible command.
async function reveal(toggle){
 await toggle.waitFor();
 if(await toggle.getAttribute('aria-expanded')==='false')await toggle.tap();
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 assert.deepEqual(await toggle.evaluate(button=>button.getAttribute('aria-controls').split(' ').filter(id=>{
  const item=document.getElementById(id);
  return !item||item.parentElement!==button.parentElement||item.hidden||!item.getClientRects().length;
 })),[]);
}
async function tools(page){
 await reveal(page.locator('.wf-fin-actions button[data-fin-tools]'));
}
async function rowAction(row,key){
 await row.waitFor();
 const toggle=row.locator('button[data-fin-actions]');
 if(await row.locator('button:not([data-fin-actions])').count()>1)await reveal(toggle);
 else assert.equal(await toggle.count(),0);
 await row.locator('button[data-pay-action="'+key+'"]').tap();
}
module.exports={tools,rowAction};
