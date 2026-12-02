"use strict";
(() => {
  const defaults = {stock_width_mm:2800, stock_height_mm:2100, cutter_diameter_mm:4, edge_allowance_mm:0};
  const labels = {stock_width_mm:"عرض اللوح",stock_height_mm:"طول اللوح",cutter_diameter_mm:"قطر الفريزة",edge_allowance_mm:"هامش كل حافة"};
  const round = x => Number(x.toFixed(4));
  function checked(input={}) {
    const result = {};
    for(const [key,initial] of Object.entries(defaults)){
      const value=input[key]??initial;
      if(typeof value!=="number" || !Number.isFinite(value) || value>100000 || (key==="edge_allowance_mm"?value<0:value<=0)) throw Error("راجع قيمة "+labels[key]+" بالملّيمتر.");
      result[key]=value;
    }
    if(2*result.edge_allowance_mm>=Math.min(result.stock_width_mm,result.stock_height_mm)) throw Error("الهامش يستهلك كامل مساحة اللوح.");
    return result;
  }
  function settings(){
    const input={};
    if(typeof document!=="undefined") for(const key of Object.keys(defaults)){
      const field=document.getElementById("cnc-"+key);
      if(field) input[key]=field.valueAsNumber;
    }
    return checked(input);
  }
  function analyze(model){
    const setup=checked(model.cnc), aw=setup.stock_width_mm-2*setup.edge_allowance_mm, ah=setup.stock_height_mm-2*setup.edge_allowance_mm;
    const radius=setup.cutter_diameter_mm/2;
    const parts=model.parts.map(part=>{
      const p=part.outline.slice();
      if(p.length>1 && p[0][0]===p.at(-1)[0] && p[0][1]===p.at(-1)[1]) p.pop();
      if(p.length<3 || p.some(q=>!Array.isArray(q)||q.length!==2||!q.every(Number.isFinite))) throw Error("محيط غير صالح في "+part.id);
      const edges=p.map(([x,y],i)=>{const next=p[(i+1)%p.length];return [next[0]-x,next[1]-y]});
      const twiceArea=p.reduce((sum,[x,y],i)=>sum+x*edges[i][1]-y*edges[i][0],0);
      const turns=edges.map(([bx,by],i)=>{
        const [ax,ay]=edges[(i+p.length-1)%p.length];
        return Math.atan2((ax*by-ay*bx)*Math.sign(twiceArea),ax*bx+ay*by);
      });
      const corners=[], arcCandidates=[];
      turns.forEach((a,i)=>{
        if(a>=-1e-7) return;
        const prev=(i+p.length-1)%p.length,next=(i+1)%p.length;
        // Consecutive shallow concave turns can be chords sampled from a smooth arc.
        // Keep the original vertex coordinates and distinguish inferred curvature from sharp junctions.
        const sampled=Math.abs(a)<Math.PI/6 && [turns[prev],turns[next]].some(t=>t<0 && Math.abs(t-a)<Math.abs(a)*.35);
        if(sampled){
          const chord=Math.hypot(p[prev][0]-p[next][0],p[prev][1]-p[next][1]);
          const r=chord/(2*Math.sin(Math.abs(a)));
          arcCandidates.push({vertex:i+1,estimated_radius_mm:round(r),below_cutter_radius:r<radius});
        }else corners.push({vertex:i+1,x_mm:p[i][0],y_mm:p[i][1],turn_degrees:round(Math.abs(a)*180/Math.PI),specified_internal_radius_mm:0});
      });
      const dims=[0,1].map(k=>Math.max(...p.map(q=>q[k]))-Math.min(...p.map(q=>q[k])));
      const [w,h]=dims, straight=w<=aw&&h<=ah, rotated=h<=aw&&w<=ah;
      const fit=straight?0:rotated?90:null;
      const limited=corners.length>0||arcCandidates.some(item=>item.below_cutter_radius);
      const process=fit===null?"review_stock_orientation_or_larger_sheet":limited?"review_router_relief_or_laser_trial":"router_outline_candidate";
      return {id:part.id,width_mm:round(w),height_mm:round(h),area_mm2:round(Math.abs(twiceArea)/2),perimeter_mm:round(edges.reduce((n,[x,y])=>n+Math.hypot(x,y),0)),fit_orientation_deg:fit,sharp_internal_corners:corners,sampled_internal_arcs:arcCandidates,process};
    });
    return {units:"mm",settings:setup,parts,scope:"Single-part external contours at 0 or 90 degrees. Stock nesting, grain, clamps, bit reach, hardware bores, material laser suitability, kerf and machine settings require workshop review."};
  }
  const descriptions={
    review_stock_orientation_or_larger_sheet:"لا تتّسع على هذا اللوح عند 0° أو 90°. راجع اتجاهًا آخر أو لوحًا أكبر.",
    review_router_relief_or_laser_trial:"راجع تدوير الزوايا الداخلية أو تفريغ الوصلة للفريزة. يمكن اختبار الليزر إذا سمحت مواصفة الخامة والسماكة.",
    router_outline_candidate:"المحيط مرشّح للفريزة وفق القياسات المفحوصة."
  };
  function widget(){
    const host=document.getElementById("cncReview"); if(!host)return;
    const fields=host.querySelector(".pair"),output=host.querySelector("output");
    for(const [key,value] of Object.entries(defaults)){
      const label=document.createElement("label"),input=document.createElement("input");
      label.textContent=labels[key]+" (مم)";input.type="number";input.value=value;
      input.min=key==="edge_allowance_mm"?"0":"0.001";input.max="100000";input.step="any";input.id="cnc-"+key;
      label.append(input);fields.append(label);
    }
    function show(){
      if(!host.open)return;
      try{
        const result=analyze(model());output.replaceChildren();
        for(const p of result.parts){
          const line=document.createElement("p");
          line.textContent=p.id+" · "+p.area_mm2+" مم² · محيط "+p.perimeter_mm+" مم · "+(p.fit_orientation_deg===null?"":"اتجاه "+p.fit_orientation_deg+"° · ")+(p.sharp_internal_corners.length?"زوايا داخلية حادّة "+p.sharp_internal_corners.length+" · ":"")+descriptions[p.process];output.append(line);
        }
      }catch(error){output.textContent=error.message;}
    }
    host.addEventListener("toggle",show);document.addEventListener("input",show);
    host.querySelector("button").onclick=show;
  }
  globalThis.MarkDesignerCNC={settings,analyze};
  if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",widget);
})();
