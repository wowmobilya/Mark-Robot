import test from 'node:test';
import assert from 'node:assert/strict';
import {quickWardrobeModels} from '../modules/cad/bedroom-showroom.mjs';
import {wardrobeModels} from '../modules/cad/bedroom-models.mjs';
import {buildConfiguredWardrobe,validateConfiguredPartCount,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {wardrobeClearDimensions} from '../modules/cad/bedroom-viewport.mjs';
import {wardrobeLightMounts} from '../modules/cad/bedroom-wardrobe.mjs';
import core from '../cad-core.js';
import {planSheets} from '../cad-sheet-layout.mjs';

const starts=quickWardrobeModels(wardrobeModels);
test('all fifteen catalog quick starts produce native editable solids that fit configured sheets',()=>{
  assert.equal(starts.length,15);
  for(const {spec,title} of starts){
    const restored=parseWardrobeDesign(serializeWardrobeDesign(spec,title));
    const parts=buildConfiguredWardrobe(restored);assert.equal(validateConfiguredPartCount(restored),parts.length,title);
    assert.equal(new Set(parts.map(p=>p.id)).size,parts.length,title);
    const layout=planSheets(parts,{width:2070,height:2800,kerf:5,margin:10,woodOnly:true},core);
    assert.deepEqual(layout.flatMap(s=>s.placements.map(p=>p.part.id)).sort(),parts.filter(p=>p.fabrication!==false).map(p=>p.id).sort(),title);
  }
});
test('split and raised storage use separate cut parts, accurate clear heights, and actual Minifix mates',()=>{
  const shape=id=>structuredClone(starts.find(s=>s.id===id).spec);
  const v2=buildConfiguredWardrobe(shape('v2')),dividers=v2.filter(p=>p.id.includes('cubby-divider'));
  assert.equal(dividers.length,2);
  for(const d of dividers){
    const a=d.pose.origin[2],b=a+d.height,boards=v2.filter(p=>p.id.startsWith('bay-2-shelf-'));
    assert.ok(boards.some(p=>Math.abs(a-p.pose.origin[2]-p.thickness)<.001));
    assert.ok(boards.some(p=>Math.abs(b-p.pose.origin[2])<.001));
  }
  for(const reverse of [false,true]){
    const spec=shape('v3');spec.joinery='minifix-15';spec.joineryPilotDepth=11;
    if(reverse)spec.bays.reverse();
    const parts=buildConfiguredWardrobe(spec),board=parts.find(p=>p.id==='bay-1-shelf-'+spec.bays[0].shelves);
    const post=parts.find(p=>p.id==='upright-2');assert.ok(board.width>940);
    assert.equal(post.pose.origin[2]+post.height,board.pose.origin[2]);
    const hardware=buildConfiguredHardware(spec,parts);assert.deepEqual(hardware.issues,[]);
    assert.equal(hardware.operations.filter(h=>h.partId===board.id&&h.role==='minifix-pilot').length,2);
    const levels=wardrobeClearDimensions(parts).map(b=>b.openings.at(-1).mm);
    assert.equal(levels[0],levels[1]);assert.equal(validateConfiguredPartCount(spec),parts.length);
  }
});

test('shared loft accepts separate LED strips on both sides, including mirrored layouts',()=>{
  for(const id of ['v3','v4'])for(const reversed of [false,true]){
    const spec=structuredClone(starts.find(start=>start.id===id).spec);
    if(reversed)spec.bays.reverse();
    spec.bays.forEach(bay=>{bay.led=true;bay.ledMounts=['shelf-'+bay.shelves];});
    const parts=buildConfiguredWardrobe(spec);
    const loft=parts.find(part=>part.id==='bay-1-shelf-'+spec.bays[0].shelves);
    const {previewLedFixtures:fixtures}=parts.find(part=>part.id==='top');
    assert.equal(fixtures.length,2);
    const bays=wardrobeClearDimensions(parts);
    for(const [index,bay] of spec.bays.entries()){
      const shelves=wardrobeLightMounts(parts,index).filter(mount=>mount.key.startsWith('shelf-'));
      assert.equal(shelves.length,bay.shelves);
      const fixture=fixtures[index],bounds=bays[index];
      assert.equal(fixture.bay,index);
      assert.equal(fixture.center[2],loft.pose.origin[2]-2);
      assert.ok(fixture.center[0]-fixture.length/2>=bounds.start+8.999);
      assert.ok(fixture.center[0]+fixture.length/2<=bounds.end-8.999);
    }
  }
});
