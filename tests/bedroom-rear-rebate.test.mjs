import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {planSheets,sheetDxf,sheetRebates} from '../cad-sheet-layout.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {defaultWardrobe,wardrobeLiftSite} from '../modules/cad/bedroom-wardrobe.mjs';
import {defaultRearRebate,validRearRebate} from '../modules/cad/bedroom-rebate.mjs';
import {shapeStarts} from '../modules/cad/bedroom-shape-starts.mjs';
import {gridLayoutById} from '../modules/cad/bedroom-module-library.mjs';
import {wardrobeShopPlan} from '../modules/cad/bedroom-shop-plan.mjs';
import {printableWardrobeCutCards} from '../modules/cad/bedroom-cut-cards.mjs';
import {availableRunnerDepth} from '../modules/cad/bedroom-fitting-assist.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {drillSheetPack} from '../modules/cad/bedroom-drill-pack.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

const preset=()=>({...defaultWardrobe(),backPanel:defaultRearRebate()});
test('4.5 mm melamine rear inserts from behind and seats on four correctly handed open rebates in either run',()=>{
  for(const config of [defaultRearRebate(),{...defaultRearRebate(),recessMm:6.25,overlapMm:11}])for(const corner of [false,true]){
    const spec={...preset(),backPanel:config,baseStyle:'recessed',boardStock:'raw-mdf',joinery:'zikon-808'};
    if(corner)spec.returnWing=defaultReturnWing();
    const parts=buildConfiguredWardrobe(spec),hw=buildConfiguredHardware(spec,parts);
    assert.deepEqual(hw.issues,[]);
    const {overlapMm:seat,recessMm:recess}=config;
    for(const run of corner?['','wing-']:['']){
      const get=id=>parts.find(p=>p.id===run+id),width=run?spec.returnWing.width:spec.width,bays=run?spec.returnWing.bays:spec.bays;
      const back=get('back'),base=get('base'),top=get('top'),left=get('upright-1'),right=get('upright-'+(bays.length+1));
      const pos=p=>(p.wardrobeLocalPose??p.pose).origin;
      assert.equal(back.thickness,4.5);assert.match(back.material,/Melamine/);
      assert.equal(back.width,width-2*(18-seat));assert.equal(back.height,spec.height-65-2*(18-seat));
      assert.deepEqual(pos(back),[18-seat,spec.depth-recess+4.5,65+18-seat]);
      assert.equal(pos(back)[1]-back.thickness,spec.depth-recess);
      assert.equal(pos(back)[2]+back.height,spec.height-18+seat);
      for(const [p,edge,face] of [[base,'yMax','top'],[top,'yMax','bottom'],[left,'xMax','top'],[right,'xMax','bottom']]){
        assert.deepEqual(p.rearRebate,{edge,face,recessMm:recess,overlapMm:seat});
        assert.equal(pos(p)[1]+(edge==='yMax'?p.height:p.width),spec.depth);
      }
      for(let i=2;i<=bays.length;i++){const p=get('upright-'+i);assert.ok(pos(p)[1]+p.width<=spec.depth-recess);}
      for(const p of parts.filter(p=>p.id.startsWith(run+'bay-')&&p.id.includes('-shelf-')))assert.ok(pos(p)[1]+p.height<=spec.depth-recess);
    }
  }
});

test('backless, applied and pitched/applied are preserved and invalid retrofits do not generate guessed cuts',()=>{
  const old=defaultWardrobe(),applied=buildConfiguredWardrobe(old);
  assert.equal(applied.find(p=>p.id==='back').thickness,6);assert.ok(applied.every(p=>!p.rearRebate));
  assert.ok(!buildConfiguredWardrobe({...old,back:false}).some(p=>p.id==='back'));
  for(const props of [{atticRoof:{lowSide:'left',lowHeight:1500}},{endAngle:'left',bays:[{doors:0,rail:false,shelves:2,drawers:0}]}]){
    assert.doesNotThrow(()=>buildConfiguredWardrobe({...old,...props}));
    assert.throws(()=>buildConfiguredWardrobe({...preset(),...props}));
  }
  for(const [key,value] of [['overlapMm',18],['overlapMm',0],['recessMm',4.4],['recessMm',Infinity],['recessMm',400],['type','groove']]){
    const spec=preset();spec.backPanel[key]=value;assert.equal(validRearRebate(spec,spec.backPanel),false);
    assert.throws(()=>buildConfiguredWardrobe(spec));
  }
  assert.throws(()=>buildConfiguredWardrobe({...preset(),back:false}));
});

test('shared loft terminates at the rear shoulder and every roof or angled end preserves its applied back',()=>{
  const spec=preset();
  spec.bays=['straight-long-shelves','straight-short-hang'].map(moduleLayout=>{
    const {shelves,drawers,rail}=gridLayoutById(moduleLayout);
    return {doors:0,shelves,drawers,rail,moduleLayout};
  });
  const parts=buildConfiguredWardrobe(spec),jamb=parts.find(p=>p.id==='upright-2');
  const loft=parts.filter(p=>p.id.includes('-shelf-')).sort((a,b)=>b.width-a.width)[0];
  assert.ok(loft.width>spec.width*.9);
  assert.ok(loft.pose.origin[1]+loft.height<=spec.depth-spec.backPanel.recessMm);
  assert.ok(jamb.pose.origin[1]+jamb.width<=spec.depth-spec.backPanel.recessMm);
  assert.equal(jamb.rearRebate,undefined);
  for(const shape of shapeStarts){
    const s=shape.create(),isPitched=Boolean(s.atticRoof||s.endAngle);
    const applied=buildConfiguredWardrobe(s);
    assert.equal(applied.find(p=>p.id==='back').thickness,6);
    if(isPitched)assert.throws(()=>buildConfiguredWardrobe({...s,backPanel:defaultRearRebate()}),/backRebate/,shape.id);
    else assert.equal(buildConfiguredWardrobe({...s,backPanel:defaultRearRebate()}).filter(p=>p.rearRebate).length,s.returnWing?8:4,shape.id);
  }
});

test('rear rebates and ordinates survive native project, face-specific DXFs, workshop CSV and a nested sheet turnover',()=>{
  const spec=preset(),parts=buildConfiguredWardrobe(spec),zip=unzipSync(workshopZip(core,parts,spec,'Seat'));
  const doc=JSON.parse(strFromU8(zip['Rear-rebate.json']));
  assert.equal(doc.facePockets.length,4);assert.equal(doc.installedBackSetbackMm,.5);assert.equal(doc.blanks[0].thicknessMm,4.5);
  assert.equal(strFromU8(zip['Rear-rebate-setups.csv']).trim().split(/\r?\n/).length,5);
  const native=core.parseProject(strFromU8(zip['Wardrobe.markcad.json']));
  const cut=native.parts.filter(p=>p.rearRebate);
  assert.equal(cut.length,4);assert.throws(()=>core.exportDxf(native),/drillingSetups/);
  for(const p of cut){
    const b=p.rearRebate.face==='bottom',file='CNC-Panels/'+p.id+(b?'-back':'-front')+'.dxf';
    assert.match(strFromU8(zip[file]),new RegExp('REBATE_'+(b?'BOTTOM':'TOP')+'_W5_Z9'));
    const sheet={material:p.material,placements:[{part:p,x:60,y:35,set:1,copy:1}]};
    const op=sheetRebates(sheet,2800)[0];
    const xmin=p.rearRebate.edge==='xMax'?60+p.width-5:60,xmax=60+p.width;
    assert.equal(op.xMin,b?2800-xmax:xmin);assert.equal(op.xMax,b?2800-xmin:xmax);
    const packet=unzipSync(drillSheetPack(sheet,2800,2440,core,1));
    assert.ok(packet['rebate-pockets.csv']);
    assert.match(strFromU8(packet[b?'sheet-1-back.dxf':'sheet-1-front.dxf']),/REBATE_/);
    assert.doesNotMatch(sheetDxf(sheet,2800,2440,core,b?'top':'bottom'),/REBATE_/);
  }
  const sheets=planSheets(native.parts,{width:2800,height:2440,kerf:6,margin:10,woodOnly:true,rotateMdf:true},core);
  assert.equal(sheets.find(sheet=>sheet.placements.some(x=>x.part.id==='back')).thickness,4.5);
  assert.ok(sheets.flatMap(s=>s.placements).filter(p=>p.part.rearRebate).every(p=>!p.rotated));
});

test('real cut volumes reject intersecting bores, preserve cross-grain stock and reduce runner and lift space',()=>{
  const spec={...preset(),backPanel:{...defaultRearRebate(),recessMm:25}},base=buildConfiguredWardrobe(spec).find(p=>p.id==='base');
  const drill={x:100,y:base.height-27,diameter:5,depth:11,face:'top',hardware:'sample',role:'sample'};
  assert.throws(()=>core.validatePart({...base,drilling:[drill]}));
  const sheet={material:base.material,placements:[{part:{...base,drilling:[drill]},x:0,y:0}]};
  assert.throws(()=>sheetDxf(sheet,2800,2440,core),/badGeometry/);
  sheet.placements[0]={part:base,x:0,y:0,rotated:true};
  assert.throws(()=>sheetDxf(sheet,2800,2440,core),/badGeometry/);
  assert.doesNotThrow(()=>core.validatePart({...base,drilling:[{...drill,face:'bottom',depth:6}]}));
  const edge={edge:'yMax',x:100,z:13,diameter:5,depth:24,hardware:'sample',role:'sample'};
  assert.throws(()=>core.validatePart({...base,edgeDrilling:[edge]}));
  assert.doesNotThrow(()=>core.validatePart({...base,edgeDrilling:[{...edge,edge:'yMin'}]}));
  const single={...spec,width:1060,depth:340,bays:[{doors:0,rail:true,shelves:0,drawers:0}]};
  assert.equal(wardrobeLiftSite(single,0).ok,false);
  single.bays=[{doors:0,rail:false,shelves:0,drawers:1}];
  const p=buildConfiguredWardrobe(single),lookup=id=>p.find(part=>part.id===id);
  assert.equal(availableRunnerDepth(single.bays[0],0,lookup),340-25-lookup('bay-1-drawer-1-side-1').pose.origin[1]);
});

test('workshop cards print one dimensioned band per pocket on its own physical setup with mirrored back datums',()=>{
  const spec=preset(),parts=buildConfiguredWardrobe(spec),cards=wardrobeShopPlan(core,parts,spec);
  const profiled=cards.filter(c=>c.part.rearRebate);
  assert.equal(profiled.length,4);
  for(const card of profiled){
    const page=printableWardrobeCutCards([card],core,'Detail');
    const drawings=page.match(/<figure>.*?<\/figure>/g)||[];
    const hits=drawings.filter(figure=>figure.includes('class="shop-rebate"'));
    assert.equal(hits.length,1);
    const {face,edge}=card.part.rearRebate;
    assert.match(hits[0],face==='bottom'?/Face B · mirrored/:/Face A/);
    assert.match(hits[0],/Rear-edge rebate · Width 5 mm · Depth 9 mm/);
    const x=edge==='xMax'&&face==='top'?card.width-5:0;
    assert.ok(hits[0].includes('class="shop-rebate" x="'+x+'" y="0" width="'+(edge==='xMax'?5:card.width)+'" height="'+(edge==='xMax'?card.height:5)+'"'));
    assert.ok(drawings.every(figure=>!figure.includes('Rear-edge rebate')||figure===hits[0]));
  }
  assert.match(printableWardrobeCutCards(profiled,core,'تفصيل','ar'),/تفريز حافة الظهر/);
  assert.doesNotMatch(printableWardrobeCutCards(cards.filter(c=>!c.part.rearRebate),core,'Plain'),/class="shop-rebate"/);
});
