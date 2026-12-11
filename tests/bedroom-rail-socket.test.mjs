import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {gridLayoutById} from '../modules/cad/bedroom-module-library.mjs';
import {hafeleRailSocket,hafeleSocketFaces,ovalRail,wardrobeRailSockets,socketFaces} from '../modules/cad/bedroom-rail-socket.mjs';
import {fittingInspectionTargets} from '../modules/cad/bedroom-fitting-inspection.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';

const grid=gridLayoutById('grid-double-hang');
const bay={weight:1,doors:0,shelves:grid.shelves,drawers:grid.drawers,rail:grid.rail,moduleLayout:grid.id};
const simple={...defaultWardrobe(),width:860,bays:[bay],interiorFinish:'matte-ivory',exteriorFinish:'matte-ivory'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);

test('Häfele pinned sockets fit both fixed tube ends, retain mixed returns in GLB and round-trip the active choices',()=>{
  const pinned={...bay,railSocket:hafeleRailSocket.id};
  const spec={...simple,bays:[pinned],returnWing:{...defaultReturnWing(),width:720,bays:[bay]}};
  const parts=buildConfiguredWardrobe(spec),mounts=wardrobeRailSockets(parts);
  const defaultMain=buildConfiguredWardrobe(simple).find(p=>p.id==='bay-1-rail');
  assert.equal(parseWardrobeDesign(serializeWardrobeDesign(spec)).bays[0].railSocket,hafeleRailSocket.id);
  for(const rail of parts.filter(p=>p.id.endsWith('-rail')&&p.wardrobeRun!=='return')){
    assert.equal(rail.railSocket,hafeleRailSocket.id);
    close(rail.thickness,defaultMain.thickness+2*(ovalRail.plate-hafeleRailSocket.plate));
  }
  const coords=hafeleSocketFaces.flat();
  for(const [i,lo,hi] of [[0,-8.5,8.5],[1,0,42],[2,-7,9]]){
    close(Math.min(...coords.map(p=>p[i])),lo);close(Math.max(...coords.map(p=>p[i])),hi);
  }
  assert.equal([...mounts.values()].flat().filter(m=>m.railSocket).length,4);
  const bytes=makeRealisticWardrobeGlb(parts.map(p=>({...p,previewHardware:true,previewRailSockets:mounts.get(p.id)})),core,new Map());
  const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true))));
  const all=model.meshes.flatMap(m=>m.primitives);
  assert.equal(all.filter(p=>p.extras?.accessory==='hafele-pinned-rail-sockets').length,2);
  assert.equal(all.filter(p=>p.extras?.accessory==='mesan-rail-sockets').length,2);
  const inactive={...simple,bays:[{weight:1,doors:0,shelves:0,drawers:0,rail:false,railSocket:pinned.railSocket}]};
  assert.equal(wardrobeRailSockets(buildConfiguredWardrobe(inactive)).size,0);
  assert.equal(parseWardrobeDesign(serializeWardrobeDesign(inactive)).bays[0].railSocket,undefined);
});

test('two metal sockets support every oval tube at its real side faces through resizing, plinths and returns',()=>{
  for(const spec of [simple,{...simple,width:1175,baseStyle:'recessed'},{...simple,endAngle:'left'},
    {...simple,returnWing:{...defaultReturnWing(),width:720,bays:[bay]}}]){
    const parts=buildConfiguredWardrobe(spec),mounts=wardrobeRailSockets(parts);
    const rails=parts.filter(p=>p.id.endsWith('-rail'));
    assert.equal(rails.length,spec.returnWing?4:2);
    assert.equal([...mounts.values()].flat().length,rails.length*2);
    for(const rail of rails){
      const prefix=rail.wardrobeRun==='return'?'wing-':'',upper=rail.id.endsWith('upper-rail')?1:0;
      const pose=rigidTransform(rail.pose);
      for(const [i,name] of ['upright-1','upright-2'].entries()){
        const board=parts.find(p=>p.id===prefix+name),m=mounts.get(board.id)[upper];
        const contact=rigidTransform(board.pose).point([m.x,m.y+1+ovalRail.height/2,m.face==='top'?board.thickness:0]);
        const end=pose.point([rail.width/2,rail.height/2,i?rail.thickness:0]);
        close(Math.hypot(...end.map((v,k)=>v-contact[k])),ovalRail.plate+ovalRail.endClearance);
        close(end[2],contact[2]);
        assert.ok(m.y>=0&&m.y+ovalRail.socketHeight<=board.height);
        assert.ok(m.x>=8.5&&m.x<=board.width-8.5);
      }
    }
  }
});

test('mounted and detached GLBs preserve the socket mesh, fixing direction and visibility',()=>{
  const parts=buildConfiguredWardrobe(simple),mounts=wardrobeRailSockets(parts);
  const faces=socketFaces.flat();
  close(Math.max(...faces.map(p=>p[1])),43);close(Math.min(...faces.map(p=>p[1])),0);
  close(Math.max(...faces.map(p=>p[2])),12.5);
  const render=(visible,exploded)=>{
    const bytes=makeRealisticWardrobeGlb(parts.map(p=>({...p,previewHardware:visible,previewExplodedBores:exploded,
      previewRailSockets:mounts.get(p.id)})),core,new Map());
    const size=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
    const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)));
    return model.meshes.flatMap(mesh=>mesh.primitives.filter(p=>p.extras?.accessory==='mesan-rail-sockets').map(p=>model.accessors[p.attributes.POSITION]));
  };
  const mounted=render(true,false),split=render(true,true);
  assert.equal(mounted.length,2);assert.equal(split.length,2);assert.equal(render(false,false).length,0);
  for(const [i,a] of mounted.entries()){
    assert.equal(a.count,split[i].count);
    for(const limit of ['min','max']){
      close(split[i][limit][0]-a[limit][0],i===0?.024:-.024);
      close(a[limit][1],split[i][limit][1]);close(a[limit][2],split[i][limit][2]);
    }
  }
});

test('inspection targets the installed socket on the chosen wing and omits bays without a fixed rail',()=>{
  const spec={...simple,returnWing:{...defaultReturnWing(),width:720,bays:[{...bay,railSocket:hafeleRailSocket.id}]}};
  const parts=buildConfiguredWardrobe(spec),mounts=wardrobeRailSockets(parts);
  const targets=(run,model=parts)=>fittingInspectionTargets(model,{issues:[],operations:[]},new Map(),run,0);
  for(const [run,id,height,code] of [['main','upright-1',ovalRail.socketHeight,ovalRail.socket],['return','wing-upright-1',hafeleRailSocket.height,hafeleRailSocket.socket]]){
    const panel=parts.find(p=>p.id===id),socket=mounts.get(id)[0];
    const focus=targets(run).railSocket;
    assert.ok(focus.code.endsWith(code));
    assert.deepEqual(focus.position,rigidTransform(panel.pose).point([socket.x,socket.y+height/2,panel.thickness]));
  }
  assert.equal(targets('main',parts.filter(p=>!p.id.endsWith('-rail'))).railSocket,undefined);
});
