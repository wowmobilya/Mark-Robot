import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {planSheets,sheetDxf} from '../cad-sheet-layout.mjs';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {gridLayoutById} from '../modules/cad/bedroom-module-library.mjs';
import {endSetback} from '../modules/cad/bedroom-end-angle.mjs';
import {buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {makeCadAssemblyGlb} from '../cad-assembly-glb.mjs';

function endModel(endAngle,width=500,depth=600){
  const {shelves,rail,drawers,id}=gridLayoutById('grid-hang-shoe');
  return {...defaultWardrobe(),width,depth,endAngle,bays:[{doors:0,weight:1,shelves,rail,drawers,moduleLayout:id}]};
}
test('mirrored tapered ends have a diagonal front on every horizontal panel in model, native project and sheet DXF',()=>{
  for(const hand of ['left','right'])for(const [width,depth] of [[500,600],[380,950]]){
    const spec=endModel(hand,width,depth),parts=buildWardrobe(spec),find=id=>parts.find(p=>p.id===id);
    assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
    const glb=makeCadAssemblyGlb(parts,core),view=new DataView(glb.buffer,glb.byteOffset,glb.byteLength);
    const len=view.getUint32(12,true),model=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+len)));
    const mesh=model.meshes[parts.findIndex(p=>p.id==='base')],pos=model.accessors[mesh.primitives[0].attributes.POSITION];
    const offset=model.bufferViews[pos.bufferView].byteOffset+(pos.byteOffset||0);
    const vertices=new Float32Array(glb.buffer,glb.byteOffset+28+len+offset,pos.count*3);
    const byX=new Map();
    for(let i=0;i<vertices.length;i+=3){
      const x=vertices[i].toFixed(5);byX.set(x,Math.max(byX.get(x)??-Infinity,vertices[i+2]));
    }
    const front=[...byX].sort(([a],[b])=>Number(a)-Number(b)).map(([,z])=>z);
    assert.ok(Math.abs((front.at(-1)-front[0])-(hand==='right'?1:-1)*endSetback(spec)/1000)<1e-5);
    const project=core.parseProject(core.exportProject({...core.emptyProject('End'),parts}));
    const horizontal=project.parts.filter(p=>p.id==='top'||p.id==='base'||p.id.includes('-shelf-'));
    assert.equal(horizontal.length,4);
    for(const p of horizontal){
      assert.equal(p.type,'outline');assert.equal(p.points.length,4);
      const [[x1,y1],[x2,y2]]=p.points;
      assert.ok(Math.abs((y2-y1)/(x2-x1)-(hand==='left'?1:-1)*endSetback(spec)/width)<1e-8);
      assert.ok(core.area(p)<core.size(p).width*core.size(p).height);
    }
    const rear=spec.depth-6,short=find(hand==='right'?'upright-1':'upright-2'),long=find(hand==='right'?'upright-2':'upright-1');
    assert.ok(short.width<long.width);assert.ok(Math.abs(short.width+short.pose.origin[1]-rear)<1e-8);
    assert.ok(find('bay-1-rail').pose.origin[1]>short.pose.origin[1]);
    const sheets=planSheets(parts,{width:2800,height:2440,kerf:6,margin:10,woodOnly:true},core);
    const profiles=sheets.flatMap(sheet=>{
      const parsed=core.importDxf(sheetDxf(sheet,2800,2440,core));
      assert.equal(parsed.ok,true);return parsed.parts;
    });
    const tapered=profiles.filter(p=>p.type==='outline'&&p.points.some(([x,y],i,all)=>{
      const [nx,ny]=all[(i+1)%all.length];return Math.abs(nx-x)>.01&&Math.abs(ny-y)>.01;
    }));
    assert.equal(tapered.length,4);
  }
});
test('rejects mixed dimensional and stock setups that cannot use an open end profile',()=>{
  for(const mutate of [s=>s.endAngle='unknown',s=>s.bays[0].doors=1,s=>s.bays[0].drawers=1,s=>s.bays.push({...s.bays[0]}),s=>s.returnWing=defaultReturnWing(),s=>s.joinery='minifix-15']){
    const spec=endModel('right');mutate(spec);assert.throws(()=>buildConfiguredWardrobe(spec),e=>e instanceof RangeError);
  }
});
