import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';
import {shapeStarts} from '../modules/cad/bedroom-shape-starts.mjs';
import {buildConfiguredWardrobe,validateConfiguredPartCount} from '../modules/cad/bedroom-corner.mjs';
import {buildWardrobeHardware} from '../modules/cad/bedroom-hardware.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';

const starter=id=>shapeStarts.find(item=>item.id==='attic-low-'+id);

test('sloped bookcases and dressing wardrobes mirror bays as well as their outer roof',()=>{
  for(const family of ['library','dressing']){
    const left=starter('left-'+family).create(),right=starter('right-'+family).create();
    assert.deepEqual(left.bays.toReversed(),right.bays);
    assert.equal(left.atticRoof.lowSide,'left');
    assert.equal(right.atticRoof.lowSide,'right');
    if(family==='library')assert.deepEqual(left.bays.map(b=>b.shelves),[3,4,5]);
    else {
      assert.equal(left.bays[0].drawers,2);
      assert.equal(left.bays[0].doors,0);
      assert.equal(left.bays[2].rail,true);
    }
  }
});

test('six illustrated attic starts round-trip, use buildable hardware and export their own cut profile',()=>{
  for(const id of ['left-library','right-library','left-dressing','right-dressing','back','front']){
    const entry=starter(id),spec=entry.create();
    assert.equal(entry.names.length,5);
    for(const bay of spec.bays){
      if(!bay.doors&&!bay.drawers)continue;
      bay.hardware={...(bay.doors?{hinge:'blum-clip-110-inserta'}:{}),
        ...(bay.drawers?{runner:'blum-230m4500',runnerPilotDepth:10}:{})};
    }
    assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
    const parts=buildConfiguredWardrobe(spec),hardware=buildWardrobeHardware(spec,parts);
    assert.equal(parts.length,validateConfiguredPartCount(spec));
    assert.deepEqual(hardware.issues,[],id);
    if(spec.bays.some(b=>b.doors||b.drawers))assert.ok(hardware.operations.length>0,id);
    const zip=unzipSync(workshopZip(core,parts,spec,entry.names[0]));
    const assembly=JSON.parse(strFromU8(zip['Attic-assembly.json']));
    assert.equal(assembly.lowSide,spec.atticRoof.lowSide);
    assert.ok(assembly.capBlankLength>0);
    const exported=core.parseProject(strFromU8(zip['Wardrobe.markcad.json']));
    assert.ok(exported.parts.some(part=>part.type==='outline'));
  }
});
