import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sampleFinish,generateFinishTile,furnitureFinishes} from '../cad-furniture-finishes.mjs';

test('six finishes remain repeatable across both tile axes and produce distinct patterns',()=>{
  const signatures=new Set();
  for(const id of furnitureFinishes){
    const tile=generateFinishTile(id,32);
    assert.equal(tile.length,32*32*3);
    assert.deepEqual(generateFinishTile(id,32),tile);
    signatures.add(Buffer.from(tile).toString('base64'));
    for(const [u,v] of [[0,0],[0,.318],[.154,0],[.41,.68],[-.13,1.201]]){
      assert.deepEqual(sampleFinish(id,u,v),sampleFinish(id,u+1,v));
      assert.deepEqual(sampleFinish(id,u,v),sampleFinish(id,u,v+1));
    }
  }
  assert.equal(signatures.size,6);
  assert.throws(()=>generateFinishTile('unknown',32));
  assert.throws(()=>generateFinishTile('travertine',4096));
});

test('offline finish files are 512-square RGB JPEGs within a single mobile cache budget',async()=>{
  let total=0;
  for(const id of furnitureFinishes){
    const bytes=await readFile(new URL('../assets/cad-materials/'+id+'.jpg',import.meta.url));
    assert.equal(bytes.readUInt16BE(),0xffd8);
    assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
    const header=bytes.indexOf(Buffer.from([0xff,0xc0]));
    assert.ok(header>0);
    assert.equal(bytes.readUInt16BE(header+5),512);
    assert.equal(bytes.readUInt16BE(header+7),512);
    assert.equal(bytes[header+9],3);
    total+=bytes.length;
  }
  assert.ok(total<400*1024);
});
