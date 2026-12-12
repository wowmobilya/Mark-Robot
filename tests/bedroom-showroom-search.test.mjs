import assert from 'node:assert/strict';
import test from 'node:test';
import {
  wardrobeCatalogModels,wardrobeGalleryEntries,wardrobeGalleryEnvelope,
  wardrobeGalleryLimit,wardrobeGalleryTerm
} from '../modules/cad/bedroom-showroom.mjs';

test('showroom limits match both outside walls for asymmetric corners and the original body for other forms',()=>{
  const gallery=wardrobeGalleryEntries(wardrobeCatalogModels('ar'));
  const model=code=>wardrobeGalleryEnvelope(gallery.find(entry=>entry.code===code).spec);
  assert.deepEqual(model('SH-01'),{width:1665,height:2200,depth:1665});
  assert.deepEqual(model('SH-02'),{width:2165,height:2200,depth:1415});
  for(const {code,spec} of gallery){
    const {width,height,depth}=spec;
    if(!spec.returnWing)assert.deepEqual(wardrobeGalleryEnvelope(spec),{width,height,depth},code);
  }
});

test('showroom accepts decimal centimetres in local numerals and rejects ambiguous or invalid input',()=>{
  for(const input of ['١٦٦٫٥','۱۶۶,۵','166.5',' 166,5 '])assert.equal(wardrobeGalleryLimit(input),1665);
  assert.equal(wardrobeGalleryLimit('  '),Infinity);
  for(const input of ['-10','0','0x40','1e2','3,1.5','.', '٥٠ سم'])assert.ok(Number.isNaN(wardrobeGalleryLimit(input)),input);
});

test('showroom search normalizes model codes and localized accents',()=>{
  for(const [left,right] of [['MK-01','mk ٠١'],['مُخَصَّصة','مخصصة'],['ألـوان','الوان'],['İç ışık','ic isik'],['Étagères','etageres'],['УГЛОВОЙ','угловой']]){
    assert.equal(wardrobeGalleryTerm(left),wardrobeGalleryTerm(right));
  }
});
