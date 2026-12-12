import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {startSofa,models,buildSofa,supportsCenterFeet} from '../modules/cad/sofa-design.mjs';
import {fittings} from '../modules/cad/sofa-fittings.mjs';
import {planFittings,applyKit,alternate,preselect,site} from '../modules/cad/sofa-fit-plan.mjs';
import {partGlb,addFittingNodes} from '../modules/cad/sofa-fit-glb.mjs';
import {exportSofaLine} from '../modules/cad/sofa-line.mjs';
import {strFromU8,unzipSync} from '../vendor/fflate/0.8.4/browser.mjs';
const build=d=>buildSofa(core,k=>k,d);

test('catalog GLBs are independently readable and never manufacture drill templates',()=>{
  assert.equal(fittings.length,92);
  for(const {id} of fittings){
    assert.ok(site(id));
    const bytes=Buffer.from(partGlb(id));
    assert.equal(bytes.toString('ascii',0,4),'glTF');
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    const model=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    assert.equal(model.asset.version,'2.0');
    assert.ok(model.meshes[0].primitives.length);
    assert.ok(model.nodes[1].scale.every(x=>x>0));
    for(const a of model.bufferViews)assert.ok(a.byteOffset+a.byteLength<=model.buffers[0].byteLength);
  }
});

test('placements follow the active unit and dimensions, never mutate CAD or exceed a unit',()=>{
  for(const model of models){
    const design=startSofa(model.id),data=build(design);
    const before=JSON.stringify(data.parts);
    for(const [i,unit] of data.units.entries())for(const {id} of fittings){
      if(id===363&&!supportsCenterFeet(design,i))continue;
      const d=structuredClone(design),qty=preselect(d,i,id);
      applyKit(d,i,{[id]:qty});
      const local=[363,364,367,368].includes(id)||site(id)==='joint'?build(d):data;
      const {rows,instances,hidden}=planFittings(d,local);
      const label=model.id+' '+i+' '+id,r=rows[0];
      assert.equal(r.drilling,'no-template');
      assert.ok(r.shown<=qty&&r.unit===i+1,label);
      assert.equal(r.shown,id===363?2:instances.length,label);
      assert.ok(hidden.every(key=>local.parts.some(p=>p.id===key)));
      for(const p of instances){
        const [x,y,z]=p.at,u=local.units[i];
        assert.ok(p.size.every(s=>s>0&&Number.isFinite(s))&&Number.isFinite(p.angle)&&Number.isFinite(y),label);
        assert.ok(x>=u.left&&x<=u.right&&z>=u.bottom&&z<=u.top&&y>=0,label);
        assert.equal(p.unit,i);
      }
    }
    assert.equal(JSON.stringify(data.parts),before);
  }
});

test('joints straddle only the contact edge of contiguous corners, with no duplicate seat',()=>{
  for(const id of ['left','right','u']){
    const d=startSofa(id);
    applyKit(d,0,{343:6});
    applyKit(d,1,{344:2});
    const data=build(d),plan=planFittings(d,data);
    assert.equal(plan.instances.length,id==='u'?4:2);
    assert.equal(plan.rows[1].shown,0);
    for(const p of plan.instances){
      const wing=data.units[p.seam];
      assert.equal(p.at[2],wing.top);assert.equal(wing.top,data.units[0].bottom);
      assert.ok(p.at[0]>wing.left&&p.at[0]<wing.right);
    }
    d.gap=30;
    assert.equal(planFittings(d,build(d)).instances.length,0);
  }
});

test('each duplicate product can be selected on its own unit, identical copies share their mesh',()=>{
  const d=startSofa('facing');
  assert.ok(alternate(358,351)&&alternate(359,360)&&!alternate(363,351));
  for(const i of [0,1])applyKit(d,i,{351:4});
  const plan=planFittings(d,build(d)),ids=[];
  const glb={materials:[],nodes:[{children:[]}],meshes:[],accessors:[]};
  addFittingNodes(glb,()=>0,plan.instances,[0,0,0],ids,[]);
  assert.deepEqual(ids,['fit-0-351','fit-1-351']);
  assert.ok(plan.rows.every(r=>r.status==='partial'&&r.shown===2));
  assert.equal(glb.nodes.length,5);
});

test('ZIP captures the original selection and review states, excluding synthetic machining',async()=>{
  const d=startSofa('city');
  applyKit(d,0,{364:4,358:1,376:3});
  const route=[[1,1,'design','الهيكل','تحقق','','reviewed','']];
  const job=exportSofaLine({design:d,core,parts:build(d).parts,name:'test',route});
  delete d.fittings;route[0][6]='pending';
  const files=unzipSync(new Uint8Array(await (await job).arrayBuffer()));
  const read=name=>strFromU8(files[name]);
  const manifest=JSON.parse(read('manifest.json'));
  assert.deepEqual(manifest.fittings.drillTemplates,[]);
  assert.equal(manifest.fittings.substitutionsForReview.length,4);
  assert.match(read('technical-request-tr.txt'),/product_id=358/);
  assert.match(read('fit-review.csv'),/standalone/);
  assert.match(read('process-review.csv'),/reviewed/);
  assert.doesNotMatch(read('process-review.csv'),/pending/);
});

test('zoom targets match the reflected GLB assembly axes for both native feet and accessories',async()=>{
  const {buildSofaScene}=await import('../modules/cad/sofa-live.mjs');
  const d=startSofa('city');applyKit(d,0,{363:2,351:1});
  const data=build(d),kit=planFittings(d,data);
  const {targets}=buildSofaScene(core,data.parts,{raw:true,seeThrough:true,fittings:kit});
  const [x,h,z]=kit.instances[0].at;
  const expected=[(d.units[0].width/2-x)/1000,h/1000,(z-d.units[0].depth/2)/1000];
  assert.ok(targets['fit-0-351'].at.every((v,k)=>Math.abs(v-expected[k])<.001));
  assert.ok(targets['fit-0-363'].at[1]>0&&targets['fit-0-363'].at[1]<d.units[0].footHeight/1000);
});

test('rolled arm placements track the real metal rim, turn and crest across mirrored suites',()=>{
  for(const m of models.filter(m=>m.contour)){
    const d=startSofa(m.id),data=build(d);
    for(const [i,u] of data.units.entries()){
      const shell=data.parts.find(p=>p.id===u.id+'-skin-roll');
      const [x,y,floor]=shell.pose.origin;
      const yaw=u.yaw*Math.PI/180,c=Math.round(Math.cos(yaw)),s=Math.round(Math.sin(yaw));
      const [diameter]=shell.points[0],end=shell.points[1][1];
      for(const id of [351,358,359,360]){
        d.fittings={[i]:{[id]:3}};
        const out=planFittings(d,data);
        assert.equal(out.rows[0].status,'partial');
        assert.equal(out.rows[0].requiresSubstrate,true);
        assert.equal(out.rows[0].drilling,'no-template');
        assert.equal(out.instances.length,2);
        const xs=[];
        for(const p of out.instances){
          const [a,b,z]=p.at,[w,h,depth]=p.size;
          const localDepth=(z-y)*c-(a-x)*s;
          assert.ok(localDepth-depth/2>5&&localDepth+depth/2<end);
          assert.ok(w<=diameter);
          assert.equal(b+h/2,floor+shell.thickness+3);
          xs.push((a-u.x)*c+(z-u.y)*s);
        }
        assert.ok(Math.abs(xs[0]+xs[1]-u.width)<.001);
        assert.ok(Math.abs(xs[1]-(u.seats===1?17:4)-diameter/2)<.001);
      }
    }
  }
});

test('short tangents, missing substrates and existing fittings prevent unsupported placements',()=>{
  const d=startSofa('pera');
  d.fittings={0:{351:2}};
  const data=build(d);
  assert.equal(planFittings(d,{...data,parts:data.parts.filter(p=>!p.id.endsWith('-core-back-shell'))}).rows[0].shown,0);
  d.fittings={0:{351:2,358:1}};
  assert.equal(planFittings(d,data).rows[1].status,'conflict');
  Object.assign(d.units[0],{depth:850,curve:170,wrap:225});
  d.fittings={0:{355:1}};
  assert.equal(planFittings(d,build(d)).rows[0].status,'standalone');
});

test('back hardware follows the swept core and trim is on the seat and underside',()=>{
  const d=startSofa('venezia'),data=build(d);
  d.fittings={0:{293:3,374:1,375:1}};
  const {instances}=planFittings(d,data);
  const [left,center,right,button,strip]=instances;
  assert.ok(left.angle>0&&right.angle<0);
  assert.ok(Math.abs(left.at[2]-right.at[2])<.01);
  assert.ok(center.at[2]>left.at[2]);
  assert.ok(Math.abs(center.at[2]-(d.units[0].depth-d.units[0].wrap/2))<.01);
  assert.equal(button.at[1]-button.size[1]/2,d.units[0].seatHeight);
  const deck=data.parts.find(p=>p.id.endsWith('-core-seatDeck-0'));
  assert.equal(strip.at[1]+strip.size[1]/2,deck.pose.origin[2]);
});
