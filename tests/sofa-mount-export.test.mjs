import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {strFromU8,unzipSync} from '../vendor/fflate/0.8.4/browser.mjs';
import {buildSofa,startSofa} from '../modules/cad/sofa-design.mjs';
import {exportSofaLine} from '../modules/cad/sofa-line.mjs';

const build=design=>buildSofa(core,key=>'ترجمة '+key,design).parts;
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,`${a} != ${b}`);
const review=(design,parts=build(design))=>exportSofaLine({core,design,parts,name:'مراجعة'});
async function unpack(blob){
  const files=unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const text=path=>strFromU8(files[path]);
  return {text,manifest:JSON.parse(text('manifest.json'))};
}

test('EMAKS review follows rotated decks, preserving local apertures separately from wood operations',async()=>{
  const d=startSofa('sedir');
  d.mounts={1:{code:'EYS.1390',height:140},2:{code:'EYS.3510',height:160}};
  const parts=build(d),result=review(d,parts);
  delete d.mounts;
  const {manifest,text}=await unpack(await result);
  const {path,items,reviewRequired,woodDrilling}=manifest.mounts;
  assert.equal(reviewRequired,true);
  assert.equal(woodDrilling,null);
  assert.deepEqual(items.map(i=>[i.unit,i.yaw]),[['unit-1',180],['unit-2',90]]);
  assert.ok(manifest.profiles.every(p=>!p.path.startsWith('review/')&&!text(p.path).includes('REF_APERTURE')));
  const [, ...rows]=text(path).trim().split('\r\n').map(row=>row.slice(1,-1).split('";"'));
  assert.equal(rows.length,items.reduce((s,i)=>s+i.quantity*4,0));
  for(const item of items){
    const deck=parts.find(p=>p.id===item.deck),miranda=item.code==='EYS.1390',drawing=text(item.drawing);
    assert.equal(deck.holes,undefined);
    assert.deepEqual(item.origin,deck.pose.origin);
    assert.equal(item.source,'https://emaks.com.tr/emaks2023.pdf#page='+(miranda?37:33));
    assert.ok(manifest.sources.includes(item.source));
    assert.match(drawing,/\$INSUNITS\r\n70\r\n4\r\n/);
    assert.ok(drawing.endsWith('0\r\nEOF\r\n'));
    const marks=[...drawing.matchAll(/8\r\nREF_APERTURE_NO_DRILL\r\n100\r\nAcDbCircle\r\n10\r\n([^\r]+)\r\n20\r\n([^\r]+)\r\n30\r\n0\r\n40\r\n([^\r]+)/g)];
    const refs=rows.filter(r=>r[0]===item.unit);
    assert.equal(refs.length,item.quantity*4);
    assert.equal(marks.length,refs.length);
    for(const [j,r] of refs.entries()){
      const [unit,deckId,code,,height,qty,plateId,index,x,y,wx,wy,yaw,diameter,pilot,depth,source]=r;
      assert.deepEqual([unit,deckId,code,+height,+qty,+yaw,source],[item.unit,item.deck,item.code,item.height,item.quantity,item.yaw,item.source]);
      assert.deepEqual([+diameter,pilot,depth],[miranda?6:5,'','']);
      const plate=parts.find(p=>p.id===plateId),hole=plate.holes[index-1];
      const [px,py]=plate.pose.origin,[ox,oy]=deck.pose.origin;
      near(+wx,miranda?px-hole.x:px-hole.y);
      near(+wy,miranda?py-hole.y:py+hole.x);
      near(+x,miranda?ox-wx:wy-oy);
      near(+y,miranda?oy-wy:ox-wx);
      assert.deepEqual(marks[j].slice(1).map(Number),[+x,+y,+diameter/2]);
    }
  }
});

test('no mount references for stock feet, and stale, missing or shifted mounts stop export',async()=>{
  const d=startSofa('pera'),stock=build(d);
  assert.equal((await unpack(await review(d,stock))).manifest.mounts,undefined);
  d.mounts={0:{code:'EYS.1390',height:140}};
  await assert.rejects(review(d,stock),/invalidProject/);
  const parts=build(d);
  await assert.rejects(review(startSofa('pera'),parts),/invalidProject/);
  parts.find(p=>p.id.includes('-hardware-emaks-plate-')).pose.origin[0]+=1;
  await assert.rejects(review(d,parts),/invalidProject/);
});
