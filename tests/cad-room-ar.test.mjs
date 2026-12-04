import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import core from '../cad-core.js';
import room from '../mark-designer/web/room-ar.js';
import {partPose,rigidTransform} from '../cad-face-sketch.mjs';
import {roomUrl} from '../cad-room-ar.mjs';

const orbit=vm.createContext({});
vm.runInContext(readFileSync(new URL('../mark-designer/web/orbit.js',import.meta.url),'utf8'),orbit);
const base='https://markrobot.wowfurniture.com.tr/cad-workspace.js';
for(const preset of core.sofaSetPresets)for(const layout of ['facing','line','cornerLeft','cornerRight','horseshoe']){
  test('CAD room preserves complete '+preset+' '+layout+' seating assembly at real scale',()=>{
    const units=[...preset].map((s,i)=>({name:'Sofa '+i,width:600*Number(s)+300,depth:880,backCushionHeight:420}));
    const parts=core.template('sofaSet',s=>s,{preset,layout,gap:600,units});
    const url=new URL(roomUrl(parts,core,base)),decoded=room.readHandoff(url.hash);
    assert.deepEqual([...new Map(parts.map(p=>[p.furnitureUnit.id,p.furnitureUnit.seats])).values()],[...preset].map(Number));
    assert.equal(url.pathname,'/mark-designer/web/room-ar.html');assert(url.href.length<65536);
    assert.equal(decoded.parts.length,parts.length);assert.equal(decoded.cadBases.length,parts.length);
    const mesh=orbit.orbitMesh(decoded,decoded.cadBases),world=room.sceneParts(mesh);
    const allMin=[Infinity,Infinity,Infinity],allMax=[-Infinity,-Infinity,-Infinity];
    const envelopes=new Map();
    parts.forEach((p,i)=>{
      const pose=rigidTransform(partPose(p)),outline=core.partVertices(p);
      assert.deepEqual(decoded.parts[i].outline,outline);
      const wantMin=[Infinity,Infinity,Infinity],wantMax=[-Infinity,-Infinity,-Infinity];
      for(const [x,y] of outline)for(const z of [0,p.thickness]){
        const point=pose.point([x,y,z]);for(let j=0;j<3;j++){wantMin[j]=Math.min(wantMin[j],point[j]);wantMax[j]=Math.max(wantMax[j],point[j]);}
      }
      const id=p.furnitureUnit.id, fits=envelopes.get(id)||[Infinity,Infinity,-Infinity,-Infinity];
      fits[0]=Math.min(fits[0],wantMin[0]);fits[1]=Math.min(fits[1],wantMin[1]);
      fits[2]=Math.max(fits[2],wantMax[0]);fits[3]=Math.max(fits[3],wantMax[1]);
      envelopes.set(id,fits);
      const gotMin=[Infinity,Infinity,Infinity],gotMax=[-Infinity,-Infinity,-Infinity],v=world[i].vertices;
      for(let k=0;k<v.length;k+=6){
        const backToCAD=[v[k]*1000+mesh.center[0],v[k+2]*1000-mesh.center[1],v[k+1]*1000+mesh.floor];
        backToCAD.forEach((x,j)=>{gotMin[j]=Math.min(gotMin[j],x);gotMax[j]=Math.max(gotMax[j],x);});
      }
      for(let j=0;j<3;j++){assert(Math.abs(wantMin[j]-gotMin[j])<.002);assert(Math.abs(wantMax[j]-gotMax[j])<.002);
        allMin[j]=Math.min(allMin[j],gotMin[j]);allMax[j]=Math.max(allMax[j],gotMax[j]);}
    });
    const beds=[...envelopes.values()];
    for(const [i,a] of beds.entries())for(const b of beds.slice(i+1)){
      assert(a[2]<=b[0]+.002||b[2]<=a[0]+.002||a[3]<=b[1]+.002||b[3]<=a[1]+.002,'furniture units do not intersect');
    }
    assert(Math.abs(allMin[2]-mesh.floor)<.002);assert(allMax[0]-allMin[0]>=units[0].width-.002);
  });
}
test('CAD room round trips rounded contours and existing Designer links',()=>{
  const rounded={id:'panel',type:'rounded',width:1000,height:650,radius:82,x:350,y:600,thickness:20};
  const [p]=room.readHandoff(new URL(roomUrl([rounded],core,base)).hash).parts;
  assert(p.outline.length>8);assert.deepEqual(p.outline,core.partVertices(rounded));
  const spec={parts:[{...p,id:'table'}]};assert.equal(room.readHandoff(new URL(room.handoff(spec,base)).hash).parts.length,1);
});
test('foam plies keep their own contour, incline and thickness above the base',()=>{
  const board={id:'foam',type:'rounded',width:800,height:500,radius:50,x:0,y:0,thickness:18,
    pose:{origin:[900,350,70],rotation:[15,10,45]},foamLayers:[
      {material:'HR',shape:'part',thickness:45},{material:'Soft',shape:'ellipse',thickness:12.5}]};
  const spec=room.readHandoff(new URL(roomUrl([board],core,base)).hash);
  assert.equal(spec.parts.length,3);assert.deepEqual(spec.parts.map(p=>p.thickness),[18,45,12.5]);
  assert.deepEqual(spec.parts[0].outline,spec.parts[1].outline);assert.equal(spec.parts[2].outline.length,64);
  const top=rigidTransform(board.pose).point([0,0,63]);
  assert.deepEqual(spec.parts[2].origin,[top[0],-top[1],top[2]]);
  assert.equal(room.sceneParts(orbit.orbitMesh(spec,spec.cadBases)).length,3);
});

test('tracked room retains wood grain coordinates and recognizes CAD finish keys',()=>{
  const model={parts:[{id:'leg',plane:'xy',origin:[0,0,0],outline:[[0,0],[300,0],[300,100],[0,100]],thickness:18,finish:'turkish-walnut'}]};
  const world=room.sceneParts(orbit.orbitMesh(model))[0];
  assert.equal(world.finish.kind,'turkish_walnut');
  assert.equal(world.grain.length,world.vertices.length/2);
  assert.ok(world.grain.some(v=>v>10));
});

test('Quick Look USDZ and tracked placement share floor zero and physical meter dimensions',async()=>{
  const spec={parts:[{id:'measured',origin:[345,-120,250],plane:'xy',finish:'oak',
    outline:[[0,0],[2125.5,0],[2125.5,920],[0,920]],thickness:740}]};
  const [part]=room.sceneParts(orbit.orbitMesh(spec));
  const blob=room.usdz([part]),bytes=Buffer.from(await blob.arrayBuffer());
  const offset=30+bytes.readUInt16LE(26)+bytes.readUInt16LE(28);
  assert.equal(offset%64,0);
  const usda=bytes.subarray(offset,offset+bytes.readUInt32LE(18)).toString('utf8');
  assert.match(usda,/metersPerUnit = 1/);assert.match(usda,/upAxis = "Y"/);
  const positions=usda.split('point3f[] points = [')[1].split(']')[0];
  const points=Array.from(positions.matchAll(/\(([^)]+)\)/g),m=>m[1].split(',').map(Number));
  assert.equal(points.length,part.vertices.length/6);
  const base=[1,0,0,0,0,1,0,0,0,0,1,0,4,2,9,1],yaw=.7;
  const pose=room.adjustedPose(base,{yaw,x:.2,z:-.44});
  const placed=points.map(([x,y,z])=>[0,1,2].map(j=>pose[j]*x+pose[4+j]*y+pose[8+j]*z+pose[12+j]));
  for(const [index,want] of [2.1255,.740,.920].entries()){
    const axis=points.map(p=>p[index]);assert(Math.abs(Math.max(...axis)-Math.min(...axis)-want)<1e-6);
  }
  assert.equal(Math.min(...points.map(p=>p[1])),0);
  for(let i=0;i<points.length;i++){
    const original=Math.hypot(...points[i].map((x,k)=>x-points[0][k]));
    const rotated=Math.hypot(...placed[i].map((x,k)=>x-placed[0][k]));
    assert(Math.abs(original-rotated)<1e-6);
  }
});
test('elastic support keeps its textile appearance on the phone and in GLB', async()=>{
  const {makeMaterialGlb}=await import('../cad-glb.mjs');
  const strip={id:'strap',type:'panel',width:600,height:70,thickness:2,finish:'webbing',
    quantity:1,fabrication:false,pose:{origin:[0,0,120],rotation:[0,0,0]}};
  const solid=room.readHandoff(new URL(roomUrl([strip],core,base)).hash).parts[0];
  assert.equal(solid.finish,'upholstery');
  assert.equal(solid.finishColor,'#4f6459');
  const bytes=Buffer.from(makeMaterialGlb(core.partVertices(strip),2,'webbing'));
  const file=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  const {baseColorFactor:color,roughnessFactor:rough}=file.materials[0].pbrMetallicRoughness;
  assert.ok(color[1]>color[0]&&color[1]>color[2]);assert.equal(rough,.95);
});
