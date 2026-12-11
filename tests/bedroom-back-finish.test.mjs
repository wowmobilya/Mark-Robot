import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import core from '../cad-core.js';
import {isWoodStock,sheetStockKey} from '../cad-sheet-layout.mjs';
import {defaultWardrobe,defaultWardrobeBackFinish} from '../modules/cad/bedroom-wardrobe.mjs';
import {defaultRearGroove,defaultRearRebate,resizeBackThickness,wardrobeBackThickness} from '../modules/cad/bedroom-rebate.mjs';
import {buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {backDecors} from '../modules/cad/bedroom-back-decors.mjs';
import {makeRealisticWardrobeGlb,loadWardrobeTextureSet,wardrobeWoodKeys} from '../modules/cad/bedroom-realistic.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

const isBack=p=>/^(?:wing-)?back(?:-\d+)?$/.test(p.id);
test('painted-board identities persist to native CAD and use only the selected representative local PBR maps',async t=>{
  const requests=[];
  t.mock.method(globalThis,'fetch',async url=>{
    requests.push(url.pathname.split('/').at(-1));return new Response(await readFile(url));
  });
  for(const decor of backDecors){
    const spec={...defaultWardrobe(),backFinish:decor.id,backPanel:defaultRearRebate(18,8),backThicknessMm:8,
      interiorFinish:'matte-ivory',exteriorFinish:'matte-greige'};
    const parts=buildConfiguredWardrobe(parseWardrobeDesign(serializeWardrobeDesign(spec)));
    const back=parts.find(isBack);
    assert.equal(back.finish,decor.id);assert.ok(back.material.includes(decor.label)&&isWoodStock(back));
    assert.equal(core.validatePart(back).finish,decor.id);
    const textures=new Map();requests.length=0;
    for(const key of wardrobeWoodKeys(parts))textures.set(key,await loadWardrobeTextureSet(key));
    assert.deepEqual(requests,decor.texture?[decor.id+'.jpg',decor.texture+'-orm.jpg',decor.texture+'-normal.jpg']:[]);
    const bytes=makeRealisticWardrobeGlb(parts,core,textures);
    const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
    const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
    const face=model.materials[model.meshes[parts.indexOf(back)].primitives[0].material];
    assert.equal(face.name,decor.id);assert.equal(Boolean(face.pbrMetallicRoughness.baseColorTexture),Boolean(decor.texture));
    if(decor.texture)assert.ok(face.normalTexture.scale>0&&face.normalTexture.scale<.25);
  }
});
test('both walls and all back constructions have independent finished sheet stock even against an unfinished carcass',()=>{
  const design={...defaultWardrobe(),boardStock:'raw-mdf',returnWing:defaultReturnWing(),interiorFinish:'matte-graphite'};
  for(const backPanel of [undefined,defaultRearGroove(),defaultRearRebate()]){
    for(const finish of [defaultWardrobeBackFinish,'matte-sage']){
      const spec={...design,backPanel,backFinish:finish};
      const restored=parseWardrobeDesign(serializeWardrobeDesign(spec));
      assert.equal(restored.backFinish,finish);
      const parts=buildConfiguredWardrobe(restored),sheets=parts.filter(isBack),shelf=parts.find(p=>p.id==='bay-1-shelf-1');
      assert.equal(sheets.length,backPanel?.splitMode==='auto'?5:2);assert.equal(shelf.finish,'raw-mdf');
      const files=unzipSync(workshopZip(core,parts,restored,'Back finish'));
      const read=f=>strFromU8(files[f]);
      const exported=core.parseProject(read('Wardrobe.markcad.json')).parts.filter(isBack);
      for(const part of sheets){
        assert.equal(part.finish,finish);assert.match(part.material,/Melamine-faced back panel/);
        assert.equal(exported.find(p=>p.id===part.id).finish,finish);
        assert.ok(isWoodStock(part));assert.notEqual(sheetStockKey(part),sheetStockKey(shelf));
        assert.ok(read('Parts.csv').includes('"'+part.material+'","'+finish+'"'));
      }
      if(backPanel){
        const json=JSON.parse(read(backPanel.grooveWidthMm?'Rear-groove.json':'Rear-rebate.json'));
        assert.ok(json.blanks.every(b=>b.finish===finish&&b.material.includes('Melamine-faced back panel')));
      }
    }
  }
});

test('legacy designs get the neutral finish without losing explicit choices when the back is disabled',()=>{
  const base=defaultWardrobe();
  delete base.backFinish;
  const restored=parseWardrobeDesign(serializeWardrobeDesign(base));
  assert.equal(buildConfiguredWardrobe(restored).find(isBack).finish,defaultWardrobeBackFinish);
  const roof={...base,backFinish:'matte-greige',atticRoof:{lowSide:'left',lowHeight:1400}};
  const sheet=buildConfiguredWardrobe(roof).find(isBack);
  assert.equal(sheet.type,'outline');assert.equal(sheet.finish,'matte-greige');
  const off=parseWardrobeDesign(serializeWardrobeDesign({...roof,back:false}));
  assert.equal(off.backFinish,'matte-greige');assert.ok(!buildConfiguredWardrobe(off).some(isBack));
  assert.throws(()=>serializeWardrobeDesign({...base,backFinish:'missing-decor'}));
});

test('eight millimetre sheets keep the exterior setback and captured slot play on both walls',()=>{
  const base={...defaultWardrobe(),returnWing:defaultReturnWing(),backFinish:'matte-sage'};
  for(const profile of [undefined,defaultRearRebate(),defaultRearGroove()]){
    const original={...base,backPanel:profile},spec=resizeBackThickness(original,8);
    assert.equal(wardrobeBackThickness(original),profile?4.5:6);
    assert.equal(wardrobeBackThickness(spec),8);
    assert.equal(parseWardrobeDesign(serializeWardrobeDesign(spec)).backThicknessMm,8);
    const parts=buildConfiguredWardrobe(spec),sheets=parts.filter(isBack);
    assert.ok(sheets.every(p=>p.thickness===8&&p.finish==='matte-sage'));
    const field=profile?.grooveWidthMm?'grooveWidthMm':'recessMm';
    const setback=profile?(profile.grooveWidthMm?10.5:.5):0;
    for(const sheet of sheets)assert.equal(base.depth-(sheet.wardrobeLocalPose??sheet.pose).origin[1],setback);
    for(const sheet of sheets.filter(p=>p.backSegment?.index===2)){
      const neighbour=parts.find(p=>p.id===sheet.id.replace(/2$/,'1'));
      assert.equal(sheet.backSegment.leftMm-neighbour.backSegment.rightMm,1);
    }
    if(profile){
      assert.equal(spec.backPanel[field],8.5);
      const hosts=parts.filter(p=>p.rearGroove||p.rearRebate);
      assert.equal(hosts.length,8);
      assert.ok(hosts.every(p=>(p.rearGroove??p.rearRebate)[field]===8.5));
      assert.deepEqual(resizeBackThickness(spec,4.5).backPanel,profile);
      assert.throws(()=>buildConfiguredWardrobe({...base,backPanel:profile,backThicknessMm:8}));
    }
  }
  const groove=defaultRearGroove(8);
  assert.throws(()=>buildConfiguredWardrobe({...base,backThicknessMm:8,backPanel:{...groove,grooveWidthMm:10}}));
  assert.throws(()=>resizeBackThickness(base,7));
});
