'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../workflow-core.js');

test('all six templates are valid independent editable graphs, including task-only businesses', () => {
  for (const key of ['general','hardware','sofa','kitchen','retail','bedroom']) {
    const graph = core.template(key);
    assert.deepEqual(core.validateGraph(graph), {ok:true, errors:[]});
    assert.equal(core.preview(graph).steps.at(-1).type, 'finish');
    graph.nodes[0].label = 'Changed';
    assert.notEqual(core.template(key).nodes[0].label, 'Changed');
    if (key === 'general' || key === 'retail') assert.ok(!graph.nodes.some(n => n.type === 'materialReview'));
  }
});

function branching() {
  const graph = core.template('general');
  graph.nodes = [
    {id:'s',type:'start',label:'Begin'}, {id:'d',type:'decision',label:'Check'},
    ...['review','buy','work'].map(id => ({id,type:'task',label:id,recipients:[{kind:'department',id:'workshop'},{kind:'account',id:'account-7'}]})),
    {id:'f',type:'finish',label:'Done'}
  ];
  graph.edges = [{from:'s',to:'d'}, {from:'d',to:'review',when:'materialsUnresolved'},
    {from:'d',to:'buy',when:'hasMaterials'},{from:'d',to:'work',when:'otherwise'},
    ...['review','buy','work'].map(from => ({from,to:'f'}))];
  delete graph.layout;
  return graph;
}

test('preview uses first matching branch and rejoins once, without mutating any input', () => {
  const graph = branching(), original = JSON.stringify(graph);
  for (const [facts,expected] of [[{materialsUnresolved:true,hasMaterials:true},'review'],[{materialsUnresolved:false,hasMaterials:true},'buy'],[{materialsUnresolved:false,hasMaterials:false},'work']]) {
    const preview = core.preview(graph, facts);
    assert.deepEqual(preview.steps.map(n => n.id), ['s','d',expected,'f']);
    assert.equal(core.nextNodeId(graph,'d',facts),expected);
    preview.steps[2].recipients[0].id = 'elsewhere';
  }
  assert.equal(core.nextNodeId(graph,'f',{}),null);
  assert.equal(JSON.stringify(graph),original);
  assert.equal(core.preview(graph,{hasMaterials:'true'}).ok,false);
  assert.equal(core.preview(graph,{}).ok,false);
});

test('rejects invalid execution shape, configurable arbitrary actions, invalid recipients and oversized input', () => {
  const mutations = [
    g => g.nodes.push({...g.nodes[0],id:'another'}), g => g.nodes.push({id:'lost',type:'finish',label:'Unreachable'}),
    g => g.edges.push({from:'f',to:'d'}), g => {g.edges.at(-1).to = 'd';}, g => {g.edges[0].to='missing';},
    g => {g.edges[1].when='fetch(url)';},g => {g.edges[2].when = 'materialsUnresolved';},g => {g.edges.splice(3,1);},
    g => {g.nodes[2].url='https://example.invalid';},g => {g.nodes[2].recipients=[];},
    g => {g.nodes[2].recipients=[{kind:'account',id:''}];},g => {g.nodes[2].recipients=[{kind:'owner',id:'someone'}];},
    g => {g.nodes[0].id='__proto__';},g => {g.layout={s:{x:Infinity,y:1}};},g => {g.nodes=Array(65).fill(g.nodes[0]);}
  ];
  for (const mutate of mutations) {
    const graph = branching();
    mutate(graph);
    assert.equal(core.validateGraph(graph).ok,false,String(mutate));
    assert.deepEqual(core.preview(graph).steps,[]);
  }
});

test('Edge mirror and standalone browser expose the same core', () => {
  const source = fs.readFileSync(require.resolve('../workflow-core.js'),'utf8');
  assert.equal(fs.readFileSync(require.resolve('../supabase/functions/wow-cloud/workflow-core.js'),'utf8'),source);
  const browser = {};
  vm.runInNewContext(source,browser);
  assert.deepEqual(JSON.parse(JSON.stringify(browser.WowWorkflowCore.template('general'))), core.template('general'));
});
