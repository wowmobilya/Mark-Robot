import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {bayLayout,matchBayLighting,measureBay,readBayTemplates,writeBayTemplates} from '../modules/cad/bedroom-layout-assist.mjs';

test('clear dimensions follow the boards, back, base and rail instead of outside dimensions', () => {
  const spec = {...defaultWardrobe(),width:1800,height:2200,depth:600,back:true,baseStyle:'recessed'};
  const parts = buildWardrobe(spec), bay = measureBay(spec,parts,0);
  assert.equal(bay.width,576);
  assert.equal(bay.depth,574);
  assert.equal(bay.height,2099);
  const rail = parts.find(part => part.id === 'bay-1-rail');
  assert.equal(bay.hanging[0],rail.pose.origin[2] - 83);
  assert.deepEqual(bay.tight,[]);
});

test('shelf and angle advice is based on minimum usable space', () => {
  const spec = {...defaultWardrobe(),width:600,height:1200,depth:600,
    bays:[{shelves:8,drawers:0,rail:false,doors:0}],endAngle:'left'};
  const bay = measureBay(spec,buildWardrobe(spec),0);
  assert.ok(bay.depth < spec.depth - 250);
  assert.equal(bay.tight.length,9);
  assert.ok(Math.max(...bay.tight) < 180);
});

test('templates store layout only and tolerate unavailable storage', () => {
  let data;
  const storage = () => ({getItem:() => data,setItem:(_,value) => {data=value;}});
  const layout = bayLayout({shelves:2,drawers:1,rail:true,doors:2,led:true,weight:2});
  assert.ok(writeBayTemplates(storage,[{name:'Tall',layout},{name:'Invalid',layout:{...layout,shelves:99}}]));
  assert.deepEqual(readBayTemplates(storage),[{name:'Tall',layout:{shelves:2,drawers:1,rail:true}}]);
  assert.deepEqual(readBayTemplates(() => {throw new Error('denied');}),[]);
  assert.equal(writeBayTemplates(() => {throw new Error('denied');},[]),false);
});

test('batch lighting applies only mounting positions present on the target', () => {
  const mounts = ['top','shelf-1'].map(key => ({key}));
  assert.deepEqual(matchBayLighting(['top','shelf-3'],mounts),{led:true,ledMounts:['top']});
  assert.equal(matchBayLighting(['shelf-3'],mounts),null);
  assert.deepEqual(matchBayLighting([],mounts),{led:false});
});
