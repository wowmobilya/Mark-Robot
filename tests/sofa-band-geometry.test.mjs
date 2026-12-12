import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {collection,contourDefaults,contourRanges,contourParts} from '../modules/cad/sofa-contour.mjs';
import {bandTypes,estimateComfort} from '../modules/cad/sofa-comfort.mjs';
import {buildSofa,startSofa} from '../modules/cad/sofa-design.mjs';
import {buildSofaScene} from '../modules/cad/sofa-live.mjs';
import {rigidTransform} from '../cad-face-sketch.mjs';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const pose=(i=0)=>({id:'unit-'+i,x:430+i*4000,y:-270,yaw:[0,90,-90,180][i]});
function local(unit,part){
  const {point}=rigidTransform(part.pose),a=unit.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return (x=0,y=0,z=0)=>{
    const [u,v,h]=point([x,y,z]);
    return [(u-unit.x)*c+(v-unit.y)*s,(v-unit.y)*c-(u-unit.x)*s,h];
  };
}
function sectionAt(unit,part){
  const point=local(unit,part),half=part.points.length/2;
  const rails=[part.points.slice(0,half),part.points.slice(half).reverse()].map(path=>path.map(p=>point(...p)));
  return x=>rails.map(path=>{
    assert.ok(x>=path[0][0]-1e-6&&x<=path.at(-1)[0]+1e-6);
    const j=path.findIndex(p=>p[0]>=x-1e-6);
    if(j===0)return path[0][1];
    const a=path[j-1],b=path[j];
    return a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]);
  });
}
const build=(u,unit,band)=>contourParts(core,k=>k,u,unit,0,band);
function check(unit,u,parts,band){
  const part=id=>parts.find(p=>p.id===unit.id+'-core-'+id);
  const deck=part('seatDeck-0'),front=part('webRail-front'),rear=part('webRail-rear');
  const foam=part('seat-foam-0'),ribs=parts.filter(p=>p.id.includes('-core-rib-'));
  const straps=parts.filter(p=>p.finish==='webbing');
  assert.ok(deck&&!part('seatDeck-1')&&ribs.length>=2&&straps.length>=2);
  const [bottom,leading,trailing]=[deck,front,rear].map(p=>sectionAt(unit,p));
  for(const p of [deck,front,rear,...ribs]){
    assert.equal(p.fabrication,false);
    assert.equal(p.finish,'plywood');
  }
  for(const r of ribs){
    const point=local(unit,r);
    near(point()[2],deck.pose.origin[2]+deck.thickness);
    near(point(0,r.height)[2],front.pose.origin[2]);
    for(const edge of [0,r.thickness]){
      const [x,start]=point(0,0,edge),[,end]=point(r.width,0,edge);
      const [lo,hi]=bottom(x);
      assert.ok(lo<=start&&end<=hi);
      assert.ok(leading(x)[0]<=start&&start<leading(x)[1]);
      assert.ok(trailing(x)[0]<end&&end<=trailing(x)[1]);
    }
  }
  let previous=-Infinity;
  for(const strap of straps){
    const point=local(unit,strap),[x,y,z]=point();
    assert.ok(x-previous>=25-1e-6);
    previous=x+strap.width;
    assert.equal(strap.width,band.width);
    assert.equal(strap.material,band.label);
    assert.equal(strap.thickness,2);
    assert.equal(strap.fabrication,false);
    assert.deepEqual(core.webbingCuts(strap),[{direction:'y',count:1,span:strap.height,cutLength:strap.height}]);
    near(z+strap.thickness,foam.pose.origin[2]);
    near(z,u.seatHeight-u.seatFoam-2);
    for(const rail of [front,rear])near(z,rail.pose.origin[2]+rail.thickness);
    for(const dx of [0,strap.width/2,strap.width]){
      const [a,b]=leading(x+dx),[c,d]=trailing(x+dx);
      near(b-a,45);near(d-c,45);
      assert.ok(a<y&&b-y>=25-1e-6);
      assert.ok(d>y+strap.height&&y+strap.height-c>=25-1e-6);
    }
  }
}

test('individually sized webbing bears on both swept rails in every family, including rotated chairs',()=>{
  const widths=new Map(bandTypes.filter(b=>b.width).map(b=>[b.width,b]));
  assert.deepEqual([...widths.keys()],[40,50,60,70,80]);
  for(const [id,,,,,units] of collection)for(const band of widths.values()){
    const project=core.emptyProject(id);
    for(const [i,[seats,width,depth]] of units.entries()){
      const unit=pose(i),u={seats,width,depth,...contourDefaults(id,seats)};
      const parts=build(u,unit,band);
      check(unit,u,parts,band);
      project.parts.push(...parts);
    }
    core.validateProject(project);
  }
});

test('tight curves, low frames and widest Elegant set stay within CAD budgets',()=>{
  for(const [id,,,,,units] of collection)for(const wide of [false,true]){
    const project=core.emptyProject(id);
    const band=bandTypes.find(b=>b.width===(wide?40:80));
    for(const [i,[seats,width,depth]] of units.entries()){
      const unit=pose(i),u={seats,width,depth,...contourDefaults(id,seats)};
      for(const k of ['width','depth','wrap','curve','seatHeight','seatFoam','pillows']){
        const high=k==='width'?wide:k==='wrap'?!wide:k!=='seatHeight';
        u[k]=contourRanges(u)[k][high?1:0];
      }
      const parts=build(u,unit,band);
      check(unit,u,parts,band);
      project.parts.push(...parts);
    }
    assert.ok(project.parts.length<=core.limits.parts);
    core.validateProject(project);
  }
});

test('the original hard deck is unchanged and impossible bands cannot silently become plywood',()=>{
  const unit=pose(),u={seats:1,width:840,depth:810,...contourDefaults('bodrum',1)};
  const ordinary=build(u,unit);
  assert.deepEqual(build(u,unit,{id:'deck'}),ordinary);
  assert.ok(ordinary.some(p=>p.id.endsWith('core-seatDeck-1')));
  assert.ok(ordinary.every(p=>p.finish!=='webbing'));
  for(const width of [0,41,Infinity,undefined])assert.throws(()=>build(u,unit,{id:'invalid',width}),/badGeometry/);
  assert.throws(()=>build({...u,seatFoam:130},unit,bandTypes.find(b=>b.id==='sf-205')),/badGeometry/);
});

test('the comfort card changes only its own support, with matching totals and raw frame preview',()=>{
  const d=startSofa('elegant');
  d.comfort={1:{band:'sf-205',overlay:'visco50'}};
  const data=buildSofa(core,k=>k,d);
  const straps=data.parts.filter(p=>p.finish==='webbing');
  assert.ok(straps.length&&straps.every(p=>p.width===50&&p.furnitureUnit.id==='unit-1'));
  assert.equal(data.parts.filter(p=>p.id.endsWith('-core-seatDeck-1')).length,3);
  const {count,metres}=estimateComfort(d,1,data);
  assert.equal(count,straps.length);
  near(metres,straps.reduce((sum,p)=>sum+p.height,0)/1000);
  const scene=buildSofaScene(core,data.parts,{raw:true,room:false});
  assert.ok(straps.every(p=>scene.ids.includes(p.id)));
  d.comfort[1].band='deck';
  assert.equal(buildSofa(core,k=>k,d).parts.some(p=>p.finish==='webbing'),false);
});
