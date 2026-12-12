import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildSofa,startSofa} from '../modules/cad/sofa-design.mjs';
import {strFromU8,unzipSync} from '../vendor/fflate/0.8.4/browser.mjs';
import {fittings,fittingRows} from '../modules/cad/sofa-fittings.mjs';
import {exportSofaLine} from '../modules/cad/sofa-line.mjs';

test('fitting identities survive duplicate DR codes, multi-seat schedules and export',async()=>{
  assert.equal(fittings.length,92);
  assert.equal(new Set(fittings.map(item=>item.id)).size,fittings.length);
  for(const f of fittings){
    assert.ok(f.ar&&f.tr&&f.en&&f.code.startsWith('DR-'));
    const url=new URL(f.url);
    assert.equal(url.origin,'https://doctorsofa.com.tr');
    assert.equal(url.searchParams.get('product_id'),String(f.id));
  }
  const design=startSofa('facing');
  const before=buildSofa(core,x=>x,design).parts;
  design.fittings={0:{303:4,304:1},1:{304:2}};
  const {parts}=buildSofa(core,x=>x,design);
  assert.deepEqual(parts,before);
  const pending=exportSofaLine({parts,core,design});
  design.fittings[0][304]=90;
  const files=unzipSync(new Uint8Array(await (await pending).arrayBuffer()));
  const {fittings:kit}=JSON.parse(strFromU8(files['manifest.json']));
  assert.equal(kit.reviewRequired,true);
  assert.deepEqual(kit.items.map(x=>[x.unit,x.id,x.code,x.qty]),[[1,303,'DR-17',4],[1,304,'DR-17',1],[2,304,'DR-17',2]]);
  const rows=strFromU8(files[kit.path]);
  assert.ok(rows.includes('product_id=303')&&rows.includes('product_id=304'));
  assert.deepEqual(fittingRows(JSON.parse(strFromU8(files['design.json']))),kit.items);
});
test('fittings reject non-catalogue IDs, invalid units, oversized amounts and partial pairs',()=>{
  const d=startSofa('city');
  for(const selection of [null,[],{1:{303:1}},{0:{33333:2}},{0:{363:1}},{0:{303:0}},{0:{303:1.5}},
      {0:{303:'1'}},{0:{303:100}},{0:{toString:1}},{'00':{303:1}}]){
    assert.throws(()=>buildSofa(core,x=>x,{...d,fittings:selection}),/invalidProject/);
  }
  assert.deepEqual(fittingRows(d),[]);
});
