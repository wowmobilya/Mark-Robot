/* AP214 planar B-rep. Each physical panel has oriented shared edges and a closed shell. */
(function(root){
  "use strict";
  const sub=(a,b)=>a.map((n,i)=>n-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=v=>{const len=Math.hypot(...v);if(!len)throw Error("Degenerate STEP edge");return v.map(n=>n/len);};
  const nums=v=>v.map(n=>{if(!Number.isFinite(n))throw Error("Invalid coordinate");return n.toExponential(13).replace("e","E");}).join(",");
  const name=s=>"'"+String(s).replace(/[^ -~]|\\/g,c=>"\\X2\\"+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,"0")+"\\X0\\").replace(/'/g,"''")+"'";
  function* steps(spec){
    const rows=[];
    function add(body){const id="#"+(rows.length+1);rows.push(id+"="+body+";");return id;}
    const point=v=>add("CARTESIAN_POINT('',("+nums(v)+"))");
    const dir=v=>add("DIRECTION('',("+nums(unit(v))+"))");
    const axis=(p,n,r)=>add("AXIS2_PLACEMENT_3D('',"+p+","+dir(n)+","+dir(r)+")");
    const app=add("APPLICATION_CONTEXT('automotive_design')");
    add("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,"+app+")");
    const pc=add("PRODUCT_CONTEXT('',"+app+",'mechanical')");
    const prod=add("PRODUCT('Mark Designer',"+name(spec.name)+",'',("+pc+"))");
    const form=add("PRODUCT_DEFINITION_FORMATION('1','',"+prod+")");
    const ctx=add("PRODUCT_DEFINITION_CONTEXT('part definition',"+app+",'design')");
    const pd=add("PRODUCT_DEFINITION('design','',"+form+","+ctx+")");
    const pds=add("PRODUCT_DEFINITION_SHAPE('','',"+pd+")");
    const mm=add("(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))");
    const rad=add("(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))");
    const sr=add("(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())");
    const unc=add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-7),"+mm+",'distance_accuracy_value','')");
    const dim=add("(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(("+unc+")) GLOBAL_UNIT_ASSIGNED_CONTEXT(("+[mm,rad,sr]+")) REPRESENTATION_CONTEXT('','3D'))");
    const bodies=[axis(point([0,0,0]),[0,0,1],[1,0,0])];
    for(const [i,part] of spec.parts.entries()){
      yield Math.round(15+45*i/spec.parts.length);
      let poly=part.outline.slice(); const n=poly.length;
      const area=poly.reduce((s,[x,y],i)=>s+x*poly[(i+1)%n][1]-y*poly[(i+1)%n][0],0);
      if(area<0)poly.reverse();
      const order={xy:[0,1,2],xz:[0,2,1],yz:[1,2,0]}[part.plane];
      const coords=[0,part.thickness].flatMap(t=>poly.map(([x,y])=>{
        if(part.basis)return part.origin.map((n,i)=>n+x*part.basis[0][i]+y*part.basis[1][i]+t*part.basis[2][i]);
        const p=part.origin.slice();[x,y,t].forEach((v,i)=>p[order[i]]+=v);return p;
      }));
      const points=coords.map(point),verts=points.map(p=>add("VERTEX_POINT('',"+p+")"));
      const edges=new Map();
      function oriented(a,b){
        const lo=Math.min(a,b),hi=Math.max(a,b),key=lo+","+hi;
        if(!edges.has(key)){
          const v=add("VECTOR('',"+dir(sub(coords[hi],coords[lo]))+",1.)");
          const line=add("LINE('',"+points[lo]+","+v+")");
          edges.set(key,add("EDGE_CURVE('',"+[verts[lo],verts[hi],line]+",.T.)"));
        }
        return add("ORIENTED_EDGE('',*,*,"+edges.get(key)+","+(a===lo?".T.":".F.")+")");
      }
      const base=Array.from({length:n},(_,i)=>i);
      const loops=[base.slice().reverse(),base.map(i=>i+n),...base.map(i=>[i,(i+1)%n,(i+1)%n+n,i+n])];
      const faces=loops.map(indices=>{
        if(part.plane==="xz")indices.reverse();
        const xyz=indices.map(i=>coords[i]);
        // Newell normal also handles concave polygons and collinear leading vertices.
        const normal=[0,0,0];
        xyz.forEach((v,i)=>{const w=xyz[(i+1)%xyz.length];cross(v,w).forEach((x,j)=>normal[j]+=x);});
        const frame=axis(points[indices[0]],normal,sub(xyz[1],xyz[0]));
        const plane=add("PLANE('',"+frame+")");
        const loop=add("EDGE_LOOP('',("+indices.map((a,i)=>oriented(a,indices[(i+1)%indices.length]))+"))");
        const bound=add("FACE_OUTER_BOUND('',"+loop+",.T.)");
        return add("ADVANCED_FACE('',("+bound+"),"+plane+",.T.)");
      });
      const shell=add("CLOSED_SHELL('',("+faces+"))");
      bodies.push(add("MANIFOLD_SOLID_BREP("+name(part.id)+","+shell+")"));
    }
    const rep=add("ADVANCED_BREP_SHAPE_REPRESENTATION('',("+bodies+"),"+dim+")");
    add("SHAPE_DEFINITION_REPRESENTATION("+pds+","+rep+")");
    return ["ISO-10303-21;","HEADER;","FILE_DESCRIPTION(('Mark Designer solids'),'2;1');","FILE_NAME('model.step','"+new Date().toISOString().slice(0,19)+"',('Mark Designer'),('WOW Furniture'),'Mark Designer','Mark Designer','');","FILE_SCHEMA(('AUTOMOTIVE_DESIGN'));","ENDSEC;","DATA;",...rows,"ENDSEC;","END-ISO-10303-21;",""].join("\n");
  }
  root.MarkDesignerStep=spec=>{const it=steps(spec);let item;do{item=it.next();}while(!item.done);return item.value;};
  root.MarkDesignerStepStages=steps;
})(globalThis);
