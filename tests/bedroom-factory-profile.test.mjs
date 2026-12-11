import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryProfileStore,exportFactoryProfile,importFactoryProfile,factoryStationIds} from '../modules/cad/bedroom-factory-profile.mjs';

function fixture(memory=new Map()){
  let permission=true,workspaceId='factory-A',userId='owner',authenticated=true,endpoint='https://cloud.example.test/app',blocked=false;
  const doc={defaultView:{
    WFCloud:{getConfig:()=>({endpoint})},
    WFModules:{can:p=>permission&&p==='manufacturing.view',getSession:()=>({authenticated,workspaceId,userId,currentAccount:{id:userId,status:'active'}})},
    localStorage:{getItem:k=>{if(blocked)throw Error('blocked');return memory.get(k)??null;},setItem:(k,v)=>{if(blocked)throw Error('blocked');memory.set(k,v);}}
  }};
  return {doc,memory,user:v=>userId=v,workspace:v=>workspaceId=v,permission:v=>permission=v,endpoint:v=>endpoint=v,auth:v=>authenticated=v,block:()=>blocked=true};
}
test('the active dedicated production route and machine labels survive reload only for the same endpoint, workspace and account',()=>{
  const f=fixture(),s=factoryProfileStore(f.doc);
  assert.deepEqual(s.getActive().stations.map(x=>x.id),factoryStationIds);
  const p=s.create('مصنع ألواح');[p.stations[2],p.stations[4]]=[p.stations[4],p.stations[2]];p.stations[0].machine='Press A';p.stations[0].mode='external';
  s.save(p);p.stations[0].machine='Changed clone';assert.equal(s.getActive().stations[0].machine,'Press A');
  const other=fixture(f.memory);assert.deepEqual(factoryProfileStore(other.doc).getActive(),s.getActive());
  for(const set of [()=>f.user('other'),()=>f.workspace('A2'),()=>f.endpoint('https://other.example.test')]){
    const before=factoryProfileStore(f.doc);set();assert.throws(()=>before.list(),/factorySessionChanged/);
    assert.equal(factoryProfileStore(f.doc).list().length,1);
  }
});
test('session-only drafts never leak on account change, including denied access or blocked storage',()=>{
  const f=fixture();f.permission(false);let s=factoryProfileStore(f.doc);s.create('Draft');
  assert.equal(f.memory.size,0);assert.equal(factoryProfileStore(f.doc).getActive().name,'Draft');
  f.user('another');assert.throws(()=>s.save(s.getActive()),/factorySessionChanged/);
  assert.equal(factoryProfileStore(f.doc).getActive().name,'Factory 1');
  f.permission(true);f.block();s=factoryProfileStore(f.doc);s.create('Private');
  assert.equal(factoryProfileStore(f.doc).getActive().name,'Private');assert.equal(f.memory.size,0);
  f.auth(false);assert.throws(()=>s.list(),/factorySessionChanged/);
  assert.equal(factoryProfileStore(f.doc).list().length,1);
});
test('portable factory transfer validates full ordered station set, names, sizes and mode; selection and deletion stay valid',()=>{
  const f=fixture(),s=factoryProfileStore(f.doc),p=s.create('Atölye'),parsed=importFactoryProfile(exportFactoryProfile(p));
  assert.deepEqual(parsed,p);
  s.select('factory-default');s.save({...parsed,name:'Line B'});assert.equal(s.getActive().name,'Line B');
  for(const bad of [{...p,stations:p.stations.slice(1)},{...p,stations:p.stations.map(()=>p.stations[0])},{...p,name:'<img>'},
    {...p,stations:p.stations.map(st=>({...st,mode:'untracked'}))},{...p,id:'../../other'}])assert.throws(()=>s.save(bad));
  for(const raw of ['{}','x'.repeat(20000),exportFactoryProfile(p).replace('"version": 1','"version": 2')])assert.throws(()=>importFactoryProfile(raw));
  const reversed={...p,stations:p.stations.toReversed()};
  assert.throws(()=>s.save(reversed),/factoryStationOrder/);
  assert.throws(()=>importFactoryProfile(JSON.stringify({format:'mark-robot.factory-profile',version:1,profile:reversed})),/factoryStationOrder/);
  assert.equal(s.delete(p.id).id,'factory-default');assert.throws(()=>s.delete('factory-default'));
  assert.throws(()=>s.select('unknown'));
});
