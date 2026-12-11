import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMaterialGlb} from '../cad-glb.mjs';
import core from '../cad-core.js';

const width=240,length=170,thickness=18;
const outline=[[0,0],[width,0],[width,length],[0,length]];
const painted={top:'#966322',bottom:'#228899','side:1':'#112233','side:2':'#224466'};
const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);

function readTriangles(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),size=view.getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size))),bin=28+size;
  assert.equal(view.getUint32(8,true),bytes.length);
  function buffer(id,type,components){
    const access=doc.accessors[id],part=doc.bufferViews[access.bufferView];
    return new type(bytes.buffer,bytes.byteOffset+bin+part.byteOffset+(access.byteOffset??0),access.count*components);
  }
  const result=[];
  for(const p of doc.meshes[0].primitives){
    const indices=buffer(p.indices,Uint32Array,1),coords=buffer(p.attributes.POSITION,Float32Array,3);
    const normal=buffer(p.attributes.NORMAL,Float32Array,3),uv=buffer(p.attributes.TEXCOORD_0,Float32Array,2);
    assert.ok(uv.every(Number.isFinite));
    const cadPoint=(values,i,scale)=>[values[3*i],-values[3*i+2],values[3*i+1]].map(x=>x*scale);
    for(let i=0;i<indices.length;i+=3){
      const ids=Array.from(indices.slice(i,i+3));
      assert.ok(ids.every(k=>k*3+2<coords.length));
      const [a,b,c]=ids.map(k=>cadPoint(coords,k,1000)),out=cross(subtract(b,a),subtract(c,a));
      if(Math.hypot(...out)<1e-6)continue;
      assert.ok(dot(out,cadPoint(normal,ids[0],1))>0,'triangle winding agrees with its outward normal');
      result.push({a,b,c,out,material:doc.materials[p.material].name});
    }
  }
  return result;
}

// Intersect the exported facets with a line along one CAD axis. This exercises
// the actual exterior, open stock, pocket floor and both faces of a blind bore.
function section(triangles,axis,line){
  const u=(axis+1)%3,v=(axis+2)%3;
  const result=[];
  for(const {a,b,c,out,material} of triangles){
    if(Math.abs(out[axis])<1e-7)continue;
    const area=(p,q,r)=>(q[u]-p[u])*(r[v]-p[v])-(q[v]-p[v])*(r[u]-p[u]);
    const w=[area(b,c,line),area(c,a,line),area(a,b,line)].map(n=>n/out[axis]);
    if(w.some(n=>n< -1e-6))continue;
    const at=Number((a[axis]*w[0]+b[axis]*w[1]+c[axis]*w[2]).toFixed(3));
    if(!result.some(p=>p.at===at))result.push({at,material});
  }
  return result.sort((a,b)=>a.at-b.at);
}
const hits=(at,material)=>({at,material});

for(const edge of ['xMax','yMax'])for(const face of ['top','bottom']){
  test('stopped rebate leaves the outside faces intact and cuts only the seated span: '+edge+' '+face,()=>{
    const axis=edge==='xMax'?0:1,along=1-axis,span=[width,length][axis],parallel=[width,length][along];
    const op={edge,face,recessMm:5,overlapMm:10,startInsetMm:8,endInsetMm:13};
    const tris=readTriangles(makeMaterialGlb(outline,thickness,'oak',null,[],painted,[],undefined,[],[],undefined,op));
    const ray=[0,0,face==='top'?15:2];ray[axis]=span-2;
    // Crossing the part length in the removed layer hits both actual outside
    // faces plus the two pocket end walls. Through cuts have no outside hits.
    assert.deepEqual(section(tris,along,ray).map(h=>h.at),[0,8,parallel-13,parallel]);
    for(const at of [1,7.9,parallel-12.9,parallel-.1]){
      ray[along]=at;
      assert.deepEqual(section(tris,2,ray).map(h=>h.at),[0,thickness],'solid exterior corner');
    }
    ray[along]=parallel/2;
    assert.deepEqual(section(tris,2,ray).map(h=>h.at),face==='top'?[0,8]:[10,18]);
    const volume=tris.reduce((v,{a,b,c})=>v+dot(a,cross(b,c))/6,0);
    assert.ok(Math.abs(volume-(width*length*thickness-(parallel-8-13)*5*10))<.1);
  });
}

test('native CAD retains stopped pocket limits and accepts a bore in its solid end only',()=>{
  const part={id:'base',name:'Base',type:'panel',width,height:length,thickness,quantity:1,x:0,y:0,material:'Oak'};
  const pocket={edge:'yMax',face:'top',recessMm:5,overlapMm:10,startInsetMm:8,endInsetMm:8};
  const bore={face:'top',x:4,y:length-3,diameter:2,depth:2,role:'pilot',hardware:'test'};
  const checked=core.validatePart({...part,rearRebate:pocket,drilling:[bore]});
  assert.deepEqual(checked.rearRebate,pocket);
  assert.throws(()=>core.validatePart({...part,rearRebate:pocket,drilling:[{...bore,x:10}]}));
  for(const invalid of [-2,width-8,NaN]){
    assert.throws(()=>core.validatePart({...part,rearRebate:{...pocket,startInsetMm:invalid}}));
  }
});

for(const edge of ['xMax','yMax'])for(const face of ['top','bottom']){
  test(`rear rebate exported section, paint, volume and blind bores at ${edge} on ${face}`,()=>{
    const axis=edge==='xMax'?0:1,span=axis===0?width:length,across=axis===0?length:width;
    const through={x:35,y:40,diameter:10},blind={x:80,y:65,diameter:8,depth:6,face};
    const op={edge,face,recessMm:5,overlapMm:9};
    for(const edgeBores of [[],undefined]){
      const triangles=readTriangles(makeMaterialGlb(outline,thickness,'oak',null,[],painted,[],undefined,[through],[blind],edgeBores,op));
      const exterior=hits(thickness,painted.top),bottom=hits(0,painted.bottom),ledge=hits(9,'oak');
      assert.deepEqual(section(triangles,2,[53,85,0]),[bottom,exterior]);
      const lip=[57,66,0];lip[axis]=span-2.2;
      assert.deepEqual(section(triangles,2,lip),face==='top'?[bottom,ledge]:[ledge,exterior]);
      const shoulder=[57,66,face==='top'?12:6];
      const wallHit=section(triangles,axis,shoulder).at(-1);
      assert.deepEqual(wallHit,hits(span-op.recessMm,'oak'),'open shoulder exposes the stock core');
      shoulder[2]=face==='top'?6:12;
      assert.deepEqual(section(triangles,axis,shoulder).at(-1),hits(span,painted['side:'+(axis===0?1:2)]));
      assert.deepEqual(section(triangles,2,[through.x+.1,through.y+.2,0]),[]);
      assert.deepEqual(section(triangles,2,[blind.x+.1,blind.y+.2,0]),
        face==='top'?[bottom,hits(12,'oak')]:[hits(6,'oak'),exterior]);
      const volume=triangles.reduce((v,{a,b,c})=>v+dot(a,cross(b,c))/6,0);
      const disk=(n,r)=>n*r*r*Math.sin(2*Math.PI/n)/2;
      const full=width*length*thickness;
      const nominal=full-across*op.recessMm*op.overlapMm-disk(32,4)*6-disk(32,5)*thickness;
      assert.ok(Math.abs(volume-nominal)<0.1,`measured ${volume} mm³, expected ${nominal} mm³`);
    }
    const plain=readTriangles(makeMaterialGlb(outline,thickness,'oak',null,[],painted,[],undefined,[],[],undefined,op));
    const lip=[38,77,0];lip[axis]=span-1;
    assert.deepEqual(section(plain,2,lip),face==='top'?[hits(0,painted.bottom),hits(9,'oak')]:[hits(9,'oak'),hits(thickness,painted.top)]);
    const remaining=plain.reduce((v,{a,b,c})=>v+dot(a,cross(b,c))/6,0);
    assert.ok(Math.abs(remaining-(width*length*thickness-across*5*9))<0.1);
  });
}

for(const edge of ['xMax','yMax'])for(const face of ['top','bottom']){
  test('captured back groove retains both shoulders and the painted rear lip: '+edge+' '+face,()=>{
    const axis=edge==='xMax'?0:1,span=axis===0?width:length,across=axis===0?length:width;
    const op={edge,face,grooveWidthMm:5,grooveDepthMm:10,rearLandMm:10};
    const triangles=readTriangles(makeMaterialGlb(outline,thickness,'oak',null,[],painted,[],undefined,[],[],undefined,op));
    const sample=[41,93,0],bottom=hits(0,painted.bottom),top=hits(thickness,painted.top);
    for(const delta of [2,9.9,15.1,29]){
      sample[axis]=span-delta;
      assert.deepEqual(section(triangles,2,sample),[bottom,top]);
    }
    sample[axis]=span-12.3;
    const floor=hits(face==='top'?8:10,'oak');
    assert.deepEqual(section(triangles,2,sample),face==='top'?[bottom,floor]:[floor,top]);
    sample[2]=face==='top'?12:4;
    const walls=section(triangles,axis,sample).filter(p=>p.at>0&&p.at<span);
    assert.deepEqual(walls,[hits(span-15,'oak'),hits(span-10,'oak')]);
    const volume=triangles.reduce((v,{a,b,c})=>v+dot(a,cross(b,c))/6,0);
    assert.ok(Math.abs(volume-(width*length*thickness-across*50))<0.1);
  });
}
