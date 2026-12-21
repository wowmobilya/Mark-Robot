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
  const url='/assets/country-flags/sy.svg';
  assert.ok(entries[url],url+' missing from offline Chat assets');
  const [mime,offset,size]=entries[url];
  assert.equal(mime,'image/svg+xml');
  const asset=bytes.subarray(start+offset,start+offset+size);
  assert.ok(size>0);
  assert.deepEqual(asset,fs.readFileSync(path.join(root,url.slice(1))));
});
