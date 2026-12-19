(function(root){
  'use strict';
  function applyDelta(previous,response){
    if(!response?._delta)return response;
    const d=response._delta;
    if(d.field==='items'){
      const old=previous?._deltaState,width=8;
      if(!old||old.width!==width||!old.revision||old.revision!==d.base||!Array.isArray(previous.items))throw Error('STALE_DELTA');
      if(d.unchanged===true)return previous;
      const state=response._deltaState;
      if(state?.width!==width||!state.rows||!state.revision||!Number.isInteger(d.count)||d.count<0||d.count>100||
         !d.changed||(!d.meta&&old.meta!==state.meta))throw Error('STALE_DELTA');
      const items=[];
      for(let i=0;i*width<d.count;i++){
        const start=i*width,end=Math.min(d.count,start+width),different=state.rows[i]!==old.rows[i];
        const part=different?d.changed[i]:previous.items.slice(start,end);
        if(!state.rows[i]||!Array.isArray(part)||part.length!==end-start)throw Error('STALE_DELTA');
        items.push(...part);
      }
      // Replace metadata as a unit so removed fields (e.g. payroll permissions) cannot linger.
      return {...(d.meta||previous),...(response.ok===true?{ok:true}:{}),items,_deltaState:state};
    }
    if(!['rooms','messages','files'].includes(d.field)||previous?._deltaState?.revision!==d.base)throw Error('STALE_DELTA');
    if(d.unchanged)return previous;
    const rows=new Map(previous[d.field].map(row=>[String(row.id),row]));for(const key of d.removed)rows.delete(key);
    for(const row of d.upsert)rows.set(String(row.id),row);
    const order=d.order||previous[d.field].map(row=>String(row.id));const page=order.map(id=>rows.get(id));
    if(page.some(row=>!row)||page.length!==rows.size)throw Error('STALE_DELTA');
    return {...previous,...d.meta,[d.field]:page,_deltaState:response._deltaState};
  }
  const api=Object.freeze({applyDelta,pageBlocks:1});root.WFModuleDelta=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
