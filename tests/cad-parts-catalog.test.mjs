import { test } from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import { catalog, groups, searchParts, createCatalogPart } from '../cad-parts-catalog.mjs';

test('catalog entries validate at listed and edited sizes and retain geometry in CAD files and DXF',()=>{
  assert.ok(catalog.length>100);
  assert.equal(new Set(catalog.map(entry=>entry.id)).size,catalog.length);
  for(const group of Object.keys(groups))assert.ok(searchParts('',group).length);
  assert.ok(searchParts('برجير').some(p=>p.id==='wing-panel'));
  assert.ok(searchParts('corner gusset','seating').some(p=>p.id==='corner-gusset'));
  const project=core.emptyProject('Catalog cuts');
  for(const entry of catalog){
    const original=core.validatePart(createCatalogPart(entry.id));
    const dims={width:entry.width*.8,height:entry.height*1.25,thickness:entry.thickness+2};
    const edited=core.validatePart(createCatalogPart(entry.id,dims,'en'));
    const size=core.size(edited);
    assert.ok(Math.abs(size.width-dims.width)<0.00001,entry.id);
    assert.ok(Math.abs(size.height-dims.height)<0.00001,entry.id);
    assert.equal(edited.thickness,dims.thickness);
    assert.equal(original.name,entry.name.ar);
    project.parts.push(edited);
  }
  const saved=core.parseProject(core.exportProject(project));
  assert.deepEqual(saved.parts,project.parts);
  assert.match(core.exportDxf(saved),/ENTITIES/);
});

test('every part and group can be found by its localized workshop name', () => {
  for (const entry of catalog) {
    for (const lang of ['ar', 'en', 'tr', 'fr', 'ru']) {
      const name = entry.name[lang];
      const group = groups[entry.group][lang];
      assert.ok(name && group, entry.id + '/' + lang);
      assert.ok(searchParts(name, entry.group).includes(entry));
      assert.ok(searchParts(group, entry.group).includes(entry));
      assert.equal(createCatalogPart(entry.id, {}, lang).name, name);
    }
  }
});
