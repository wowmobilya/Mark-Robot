/* Bounded, deterministic workflow planning. This core never dispatches an action. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WowWorkflowCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const triggers = Object.freeze(['manual','invoiceTicket','galleryAcceptance']);
  const nodeTypes = Object.freeze(['start','task','materialReview','notify','decision','finish']);
  const conditions = Object.freeze(['materialsUnresolved','hasMaterials','otherwise']);
  const assigned = new Set(['task','materialReview','notify']);
  const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const fields = (value, allowed) => plain(value) && Object.keys(value).every(key => allowed.includes(key));
  const validId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value) &&
    !['__proto__','constructor','prototype'].includes(value);
  const validLabel = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 160;
  function validRecipients(list) {
    if (!Array.isArray(list) || !list.length || list.length > 32) return false;
    const seen = new Set();
    for (const selector of list) {
      if (!plain(selector)) return false;
      if (selector.kind === 'owner') {
        if (!fields(selector,['kind'])) return false;
      } else if (!['account','department'].includes(selector.kind) || !fields(selector,['kind','id']) || !validId(selector.id)) return false;
      const key = JSON.stringify([selector.kind,selector.id]);
      if (seen.has(key)) return false;
      seen.add(key);
    }
    return true;
  }

  function validateGraph(graph) {
    const errors = [];
    const report = (code, nodeId) => errors.push(validId(nodeId) ? {code,nodeId} : {code});
    if (!fields(graph,['trigger','nodes','edges','layout']) || !triggers.includes(graph.trigger)) report('INVALID_GRAPH');
    if (!Array.isArray(graph?.nodes) || graph.nodes.length < 2 || graph.nodes.length > 64 ||
        !Array.isArray(graph?.edges) || graph.edges.length > 128) {
      report('GRAPH_SIZE');
      return {ok:false, errors};
    }
    const nodes = new Map(), outgoing = new Map(), indegree = new Map(), starts = [];
    for (const node of graph.nodes) {
      if (!fields(node,['id','type','label','recipients']) || !validId(node.id) || !nodeTypes.includes(node.type) || !validLabel(node.label)) {
        report('INVALID_NODE',node?.id);
        continue;
      }
      if (nodes.has(node.id)) {report('DUPLICATE_NODE',node.id); continue;}
      if (assigned.has(node.type) ? !validRecipients(node.recipients) : node.recipients !== undefined) report('INVALID_RECIPIENTS',node.id);
      if (node.type === 'start') starts.push(node.id);
      nodes.set(node.id,node);
      outgoing.set(node.id,[]);
      indegree.set(node.id,0);
    }
    if (starts.length !== 1) report('START_COUNT');
    if (!Array.from(nodes.values()).some(node => node.type === 'finish')) report('FINISH_REQUIRED');
    if (graph.layout !== undefined) {
      if (!plain(graph.layout) || Object.keys(graph.layout).length > 64) report('INVALID_LAYOUT');
      else for (const [id,point] of Object.entries(graph.layout)) {
        if (!nodes.has(id) || !fields(point,['x','y']) ||
            ![point.x,point.y].every(value => Number.isFinite(value) && Math.abs(value) <= 100000)) report('INVALID_LAYOUT',id);
      }
    }
    for (const edge of graph.edges) {
      if (!fields(edge,['from','to','when']) || !nodes.has(edge.from) || !nodes.has(edge.to)) {
        report('INVALID_EDGE',edge?.from);
        continue;
      }
      outgoing.get(edge.from).push(edge);
      indegree.set(edge.to,indegree.get(edge.to)+1);
    }
    for (const [id,node] of nodes) {
      const edges = outgoing.get(id);
      if (node.type === 'start' && indegree.get(id)) report('START_HAS_INPUT',id);
      if (node.type === 'decision') {
        const guards = edges.map(edge => edge.when);
        if (guards.length < 2 || guards.at(-1) !== 'otherwise' || !guards.every(guard => conditions.includes(guard)) ||
            new Set(guards).size !== guards.length) report('INVALID_BRANCHES',id);
      } else if (edges.length !== (node.type === 'finish' ? 0 : 1) || edges.some(edge => edge.when !== undefined)) {
        report('INVALID_OUTPUT',id);
      }
    }
    // Reachability and cycle checks are independent, including for disconnected cycles.
    const reachable = new Set(), pending = starts.slice();
    while (pending.length) {
      const id = pending.pop();
      if (reachable.has(id)) continue;
      reachable.add(id);
      for (const edge of outgoing.get(id)) pending.push(edge.to);
    }
    for (const id of nodes.keys()) if (!reachable.has(id)) report('UNREACHABLE',id);
    const ready = [...nodes.keys()].filter(id => indegree.get(id) === 0);
    let visited = 0;
    while (ready.length) {
      const id = ready.pop();
      visited++;
      for (const edge of outgoing.get(id)) {
        const count = indegree.get(edge.to)-1;
        indegree.set(edge.to,count);
        if (count === 0) ready.push(edge.to);
      }
    }
    if (visited !== nodes.size) report('CYCLE');
    return {ok:errors.length === 0, errors};
  }

  function successor(graph,node,facts) {
    if (node.type === 'finish') return null;
    const edges = graph.edges.filter(edge => edge.from === node.id);
    if (node.type !== 'decision') return edges[0].to;
    for (const edge of edges) {
      if (edge.when === 'otherwise') return edge.to;
      if (!plain(facts) || typeof facts[edge.when] !== 'boolean') throw Error('MISSING_BRANCH_FACT');
      if (facts[edge.when]) return edge.to;
    }
  }
  function nextNodeId(graph,id,facts = {}) {
    const validation = validateGraph(graph);
    if (!validation.ok) throw Error(validation.errors[0].code);
    const node = graph.nodes.find(node => node.id === id);
    if (!node) throw Error('UNKNOWN_NODE');
    return successor(graph,node,facts);
  }
  function preview(graph,facts = {}) {
    const check = validateGraph(graph);
    if (!check.ok) return {...check,steps:[]};
    const nodes = new Map(graph.nodes.map(node => [node.id,node])), steps = [];
    let node = graph.nodes.find(node => node.type === 'start');
    while (node) {
      const recipients = (node.recipients || []).map(selector => ({...selector}));
      steps.push({id:node.id,type:node.type,label:node.label,recipients});
      try { node = nodes.get(successor(graph,node,facts)); }
      catch (error) { return {ok:false, errors:[{code:error.message,nodeId:node.id}], steps:[]}; }
    }
    return {ok:true,errors:[],steps};
  }

  const presets = {
    general:[['task','Process request']],
    hardware:[['materialReview','Check hardware requirements'],['task','Prepare hardware'],['task','Assemble and inspect']],
    sofa:[['materialReview','Review fabric, timber and hardware'],['task','Build frame'],['task','Upholster and inspect']],
    kitchen:[['materialReview','Review panels and fittings'],['task','Cut cabinets'],['task','Assemble and inspect']],
    retail:[['task','Prepare order'],['task','Arrange handover']],
    bedroom:[['materialReview','Review timber and fittings'],['task','Build bedroom set'],['task','Finish and inspect']]
  };
  const templateKeys = Object.freeze(Object.keys(presets));
  function template(key = 'general',labels = {}) {
    if (!templateKeys.includes(key)) throw Error('UNKNOWN_TEMPLATE');
    const stages = [['start','Order received'],...presets[key],['notify','Notify owner'],['finish','Complete']];
    const nodes = stages.map(([type,label],index) => {
      const id = type === 'task' ? 'task-'+index : type;
      const node = {id,type,label:validLabel(labels?.[id]) ? labels[id] : label};
      if (assigned.has(type)) node.recipients = [{kind:'owner'}];
      return node;
    });
    const edges = nodes.slice(1).map((node,index) => ({from:nodes[index].id,to:node.id}));
    return {trigger:'manual',nodes,edges};
  }
  return Object.freeze({triggers,nodeTypes,conditions,templateKeys,validateGraph,nextNodeId,preview,template});
});
