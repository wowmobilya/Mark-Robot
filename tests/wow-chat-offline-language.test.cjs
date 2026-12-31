'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');

test('WOW Chat can render the sign-in language flag directly from its offline Android pack',async()=>{
  const root=path.resolve(__dirname,'..');
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const bytes=buildBusinessStartup(root,true);
  const start=4+bytes.readUInt32BE(0);
  const entries=JSON.parse(bytes.toString('utf8',4,start));
  // An offline payroll page must resolve exactly the URL requested by the live loader.
  const loader=fs.readFileSync(path.join(root,'modules/finance/entry.js'),'utf8');
  const workspace=loader.match(/['"](workspace\.js\?v=\d+)['"]/);
  assert.ok(workspace,'expected a versioned finance entry');
  const payroll='/modules/finance/'+workspace[1];
  assert.ok(entries[payroll],payroll+' missing from offline assets');
  const [,at,length]=entries[payroll];
  assert.deepEqual(bytes.subarray(start+at,start+at+length),fs.readFileSync(path.join(root,'modules/finance/workspace.js')));
  const url='/assets/country-flags/sy.svg';
  assert.ok(entries[url],url+' missing from offline Chat assets');
  const [mime,offset,size]=entries[url];
  assert.equal(mime,'image/svg+xml');
  const asset=bytes.subarray(start+offset,start+offset+size);
  assert.ok(size>0);
  assert.deepEqual(asset,fs.readFileSync(path.join(root,url.slice(1))));
});
