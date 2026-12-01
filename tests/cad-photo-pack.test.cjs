'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
test('offline pack hashes match normalized files served by deployment',()=>{
  const manifest=fs.readFileSync(path.join(root,'cad-photo-pack.mjs'),'utf8');
  const entries=[...manifest.matchAll(/\['([^']+)',\s*'([0-9a-f]{64})'\]/g)];
  assert.equal(entries.length,9);
  for(const [,name,expected] of entries){
    const bytes=fs.readFileSync(path.join(root,name));
    const normalized=/\.(?:js|mjs)$/.test(name)?Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n')):bytes;
    assert.equal(crypto.createHash('sha256').update(normalized).digest('hex'),expected,name);
  }
});
