import assert from 'node:assert/strict';
import test from 'node:test';
import core from '../cad-core.js';
import {defaultWardrobe,buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {defaultRearGroove,defaultRearRebate,startWithFittedBack} from '../modules/cad/bedroom-rebate.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {wardrobeCatalogModels,wardrobeGalleryEntries} from '../modules/cad/bedroom-showroom.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';

test('new stock-compatible catalogue starts include the fitted back and existing surface or groove designs retain their choice',()=>{
  for(const {spec,code} of wardrobeGalleryEntries(wardrobeCatalogModels('en'))){
    assert.equal(spec.backThicknessMm,4.5,code);
    if(spec.atticRoof||spec.endAngle)assert.equal(spec.backPanel,undefined,code);
    else assert.deepEqual(spec.backPanel,defaultRearRebate(),code);
  }
  const existing={...defaultWardrobe(),backThicknessMm:8};
  assert.equal(parseWardrobeDesign(serializeWardrobeDesign(existing)).backPanel,undefined);
  assert.deepEqual(startWithFittedBack(existing).backPanel,defaultRearRebate(18,8));
  assert.equal(startWithFittedBack({...existing,depth:280}).backPanel,undefined);
  const grooved={...existing,backPanel:defaultRearGroove(8)};
  assert.equal(startWithFittedBack(grooved),grooved);
  const backless={...existing,back:false};assert.equal(startWithFittedBack(backless),backless);
});

test('actual assembled GLB backs respect the top, plinth and rear face at both sheet gauges in all three mountings',()=>{
  const mm=(asset,mesh,limit,axis)=>{
    const position=mesh.primitives[0].attributes.POSITION;
    return Math.round(asset.accessors[position][limit][axis]*100000)/100;
  };
  for(const baseStyle of ['straight','recessed'])for(const gauge of [4.5,8]){
    for(const profile of [undefined,defaultRearRebate(18,gauge),defaultRearGroove(gauge)]){
      const spec={...defaultWardrobe(),baseStyle,backPanel:profile,backThicknessMm:gauge,interiorFinish:'matte-ivory'};
      const parts=buildWardrobe(spec);
      const glb=makeRealisticWardrobeGlb(parts,core,new Map(),true);
      const size=new DataView(glb.buffer,glb.byteOffset).getUint32(12,true);
      const model=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+size)));
      const meshFor=p=>model.meshes[parts.indexOf(p)];
      const top=meshFor(parts.find(p=>p.id==='top'));
      assert.equal(mm(model,top,'max',1),2200);
      for(const part of parts.filter(p=>/^back(?:-\d+)?$/.test(p.id))){
        const back=meshFor(part),rim=profile?8:0;
        assert.equal(mm(model,back,'max',1),2200-rim);
        assert.equal(mm(model,back,'min',1),(baseStyle==='recessed'?65:0)+rim);
        assert.equal(mm(model,back,'max',2)-mm(model,back,'min',2),gauge);
        // Mesh coordinates are centered on this 600 mm cabinet. The rear
        // plane is -300 before the export root's handedness correction.
        const inset=profile?(profile.rearLandMm??0)+.5:0;
        assert.equal(mm(model,back,'min',2),-300+inset);
      }
    }
  }
});
