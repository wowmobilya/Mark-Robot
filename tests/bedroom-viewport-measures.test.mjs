import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {defaultWardrobe,buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {inspectBay} from '../modules/cad/bedroom-models.mjs';
import {drawWardrobeElevation,drawWardrobeDimensions,wardrobeClearDimensions,formatWardrobeMeasure} from '../modules/cad/bedroom-viewport.mjs';

class Svg {
  constructor(tag){this.tag=tag;this.attrs={};this.dataset={};this.children=[];this.textContent='';}
  setAttribute(k,v){this.attrs[k]=String(v);}
  append(...v){this.children.push(...v);}
  replaceChildren(){this.children=[];}
  all(tag){return this.children.flatMap(n=>[...(n.tag===tag?[n]:[]),...n.all(tag)]);}
}
test('bay clear widths, shelf openings and usable drawer heights use actual panel datums',()=>{
  const spec=defaultWardrobe(),parts=buildWardrobe(spec),bays=wardrobeClearDimensions(parts);
  assert.equal(bays.length,3);assert.deepEqual(bays.map(b=>b.mm),[576,576,576]);
  const shelves=parts.filter(p=>p.id.startsWith('bay-2-shelf-'));
  const drawer=parts.find(p=>p.id==='bay-2-drawer-2-front');
  const inside=bays[1].openings;
  assert.deepEqual(inside.map(r=>r.kind),['drawerInside','drawerInside','opening','opening','opening','opening']);
  assert.equal(inside[0].mm,115);
  assert.equal(inside[2].low,drawer.pose.origin[2]+drawer.height);
  assert.equal(inside[2].high,shelves[0].pose.origin[2]);
  assert.equal(inside[3].low,shelves[0].pose.origin[2]+shelves[0].thickness);
  assert.equal(inside.at(-1).high,spec.height-18);
  const rail=parts.find(p=>p.id==='bay-1-rail'),hanging=bays[0].openings[0];
  assert.deepEqual([hanging.low,hanging.high],[18,rail.pose.origin[2]]);
  assert.equal(bays[0].openings[1].low,rail.pose.origin[2]+25);
  spec.bays[1].weight=1.6;
  const bars=wardrobeClearDimensions(buildWardrobe(spec));
  assert.ok(Math.abs(bars[1].mm/bars[0].mm-1.6)<1e-12);
});
test('physical dimensions use exact conversion factors for cm, mm and inch',()=>{
  assert.equal(formatWardrobeMeasure(25.4,'in','en'),'1 in');
  assert.equal(formatWardrobeMeasure(304.8,'inch','en'),'12 in');
  assert.equal(formatWardrobeMeasure(127,'cm','en'),'12.7 cm');
  assert.equal(formatWardrobeMeasure(127,'mm','en'),'127 mm');
});
test('dense elevations keep all selected clearances legible and preserve CAD hit tests',()=>{
  const old=globalThis.document;globalThis.document={createElementNS:(_,tag)=>new Svg(tag)};
  try{
    const spec={...defaultWardrobe(),width:4200,height:2240,bays:Array.from({length:6},()=>({weight:1,doors:2,shelves:8,drawers:4,rail:false}))};
    const parts=buildWardrobe(spec),display=inspectBay(parts,4,{doors:true,drawers:true});
    const svg=new Svg('svg'),opts={...spec,selectedBay:4,measurementParts:parts,dimensions:true,unit:'in',lang:'en'};
    drawWardrobeElevation(svg,display,core,opts);
    const dims=svg.all('g').filter(g=>g.attrs['data-wardrobe-measure']);
    assert.equal(dims.filter(g=>g.attrs['data-wardrobe-measure']==='bayWidth').length,6);
    const heights=dims.filter(g=>g.attrs['data-wardrobe-measure']!=='bayWidth');
    assert.equal(heights.length,13);
    assert.ok(heights.every(g=>g.attrs['data-bay-index']==='4'));
    const labels=heights.map(g=>g.all('text')[0]);assert.ok(labels.every(n=>n.textContent.endsWith(' in')));
    for(let i=1;i<labels.length;i++)assert.ok(Number(labels[i].attrs.y)-Number(labels[i-1].attrs.y)>=16.99);
    assert.ok(svg.all('g').some(g=>g.attrs['data-wardrobe-guides']===''&&g.attrs['pointer-events']==='none'));
    assert.ok(svg.all('polygon').some(p=>p.dataset.bedroomDoor==='bay-5-door-2'&&p.dataset.bedroomBay==='4'));
    assert.ok(svg.all('desc')[0].textContent.includes('Inside drawer height'));
    drawWardrobeElevation(svg,parts,core,{...opts,dimensions:false});assert.equal(svg.all('g').length,0);
    drawWardrobeDimensions(svg,{width:254,height:508,depth:127,unit:'in',lang:'en'});
    assert.ok(svg.all('text').some(t=>t.textContent==='5 in'));
  }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});
