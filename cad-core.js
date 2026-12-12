/* Nominal furniture geometry in millimetres. The DXF subset follows Autodesk's
   HEADER, CIRCLE and LWPOLYLINE group-code reference (see docs/cad-formats.md). */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WFCadCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const limits = Object.freeze({parts:256,vertices:128,totalVertices:8192,bytes:2000000,coordinate:1000000});
  const format = 'mark-furniture-cad';
  const finishes = new Set(['melamine-white','back-starwood-beyaz','back-starwood-bej','back-starwood-antrasit-gri','back-starwood-ceviz','back-yildiz-sedef-krem','back-yildiz-sis-gri','back-yildiz-safir-mese','back-yildiz-avanos-ceviz','sw-102','sw-53','sw-72','sw-28','ye-vt-014','ye-vt-275','ye-vt-302','ye-vt-068','ye-yt-10v','raw-mdf','matte-sage','matte-rose','brushed-aluminium','smoked-glass','matte-greige','matte-ivory','matte-graphite','oak','walnut','stone','travertine','smoked-walnut','american-walnut','turkish-walnut','veined-veneer','striped-veneer','marble-veneer','plywood','foam','mirror','webbing','custom']);
  const mirrorGlassLabels=new Set(['consoleMirror','Mirror glass','زجاج المرآة','Ayna camı','Verre miroir','Зеркальное стекло']);
  function isMirrorGlass(part){
    return part.finish==='mirror'||(part.finish===undefined&&part.fabrication===false&&part.thickness===4&&
      part.type==='outline'&&part.points?.length===64&&part.furnitureUnit&&mirrorGlassLabels.has(part.material))===true;
  }
  const unitFactors = new Map([[1,25.4],[2,304.8],[4,1],[5,10],[6,1000]]);
  function fail(reason) { throw Error(reason); }
  function coordinate(n) {
    if (!Number.isFinite(n) || Math.abs(n)>limits.coordinate) fail('badGeometry');
    return n === 0 ? 0 : n;
  }
  function length(n) { if (coordinate(n) < 0.000001) fail('badGeometry'); return n; }
  function label(s, empty=false) {
    if(typeof s!=='string' || (!empty&&!s.trim()) || s.length>160 || /[\u0000-\u001f\u007f]/.test(s)) fail('invalidName');
    return s.trim();
  }
  function bounds(points) {
    const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys);
    return {x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y};
  }
  function signedArea(points) {
    let twice=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      twice+=a[0]*b[1]-b[0]*a[1];
    }
    return twice/2;
  }
  function cross(a,b,c) { return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); }
  function between(a,b,t) {
    return t>=Math.min(a,b)&&t<=Math.max(a,b);
  }
  function onSegment(a,b,p) { return !cross(a,b,p)&&between(a[0],b[0],p[0])&&between(a[1],b[1],p[1]); }
  function intersects(a,b,c,d) {
    if(onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b)) return true;
    return Math.sign(cross(a,b,c))*Math.sign(cross(a,b,d))<0 && Math.sign(cross(c,d,a))*Math.sign(cross(c,d,b))<0;
  }
  function makeOutline(points) {
    if(!Array.isArray(points)||points.length<3||points.length>limits.vertices) fail('badGeometry');
    points=points.map(p=>{
      if(!Array.isArray(p)||p.length!==2) fail('badGeometry');
      return [coordinate(p[0]),coordinate(p[1])];
    });
    const {x,y,width,height}=bounds(points);length(width);length(height);
    const pts=points.map(p=>[p[0]-x,p[1]-y]);
    const n=pts.length;
    for(let i=0;i<n;i++){
      const a=pts[i],b=pts[(i+1)%n],c=pts[(i+2)%n];
      if((a[0]===b[0]&&a[1]===b[1])||onSegment(a,b,c)||onSegment(b,c,a)) fail('badGeometry');
      for(let j=i+2;j<n;j++){
        if(i===0&&j===n-1) continue;
        if(intersects(a,b,pts[j],pts[(j+1)%n])) fail('badGeometry');
      }
    }
    if(Math.abs(signedArea(pts))<0.000001) fail('badGeometry');
    return {type:'outline',x,y,points:pts};
  }
  function constrainedEndpoint(start,target,{axis,length:distance}={}) {
    if(axis!==undefined&&axis!=='horizontal'&&axis!=='vertical')fail('badGeometry');
    if(distance!==undefined)length(distance);
    const dx=coordinate(target[0])-coordinate(start[0]),dy=coordinate(target[1])-coordinate(start[1]);
    let u=axis==='vertical'?0:dx,v=axis==='horizontal'?0:dy;
    if(axis==='horizontal'&&u===0)u=dy;
    if(axis==='vertical'&&v===0)v=dx;
    if(distance!==undefined){
      const magnitude=Math.hypot(u,v);
      if(magnitude===0)fail('sketchConflict');
      u=u/magnitude*distance;v=v/magnitude*distance;
    }
    return [coordinate(start[0]+u),coordinate(start[1]+v)];
  }
  function validateEdgeConstraints(constraints,points){
    if(!Array.isArray(constraints)||constraints.length>points.length)fail('badGeometry');
    const seen=new Set();
    return constraints.map(rule=>{
      const edge=rule?.edge;
      if(!Number.isInteger(edge)||edge<0||edge>=points.length||seen.has(edge))fail('badGeometry');
      seen.add(edge);
      const {axis,length:distance}=rule,clean={edge},a=points[edge],b=points[(edge+1)%points.length];
      if(axis!==undefined){
        if(axis!=='horizontal'&&axis!=='vertical')fail('badGeometry');
        const i=axis==='horizontal'?1:0;
        if(Math.abs(a[i]-b[i])>1e-7)fail('sketchConflict');
        clean.axis=axis;
      }
      if(distance!==undefined){
        if(Math.abs(Math.hypot(b[0]-a[0],b[1]-a[1])-length(distance))>1e-7)fail('sketchConflict');
        clean.length=distance;
      }
      if(axis===undefined&&distance===undefined)fail('badGeometry');
      return clean;
    }).sort((a,b)=>a.edge-b.edge);
  }
  // The selected edge starts at a fixed vertex. Propagate edits along connected
  // constrained edges, then verify closure before committing any geometry.
  function editSketchEdge(part,edge,rule){
    if(part.type!=='outline'||!Number.isInteger(edge)||edge<0||edge>=part.points.length)fail('badGeometry');
    const points=part.points.map(p=>p.slice()),rules=new Map((part.edgeConstraints||[]).map(r=>[r.edge,r]));
    if(rule.axis===undefined&&rule.length===undefined)rules.delete(edge);
    else rules.set(edge,{...rule,edge});
    for(let i=0;i<points.length-1;i++){
      const at=(edge+i)%points.length,next=(at+1)%points.length;
      if(!rules.has(at))break;
      points[next]=constrainedEndpoint(points[at],points[next],rules.get(at));
    }
    const shape=makeOutline(points);
    return validatePart({...part,...shape,x:part.x+shape.x,y:part.y+shape.y,edgeConstraints:[...rules.values()]});
  }
  function editSketchCorner(part,index,{point,chamfer}){
    if(!['panel','outline'].includes(part.type))fail('badGeometry');
    const points=partVertices(part).map(p=>p.slice()),n=points.length;
    if(!Number.isInteger(index)||index<0||index>=n)fail('badGeometry');
    let constraints=part.edgeConstraints;
    if(chamfer!==undefined){
      length(chamfer);
      if(n>=limits.vertices)fail('tooLarge');
      if((part.faceSketches||[]).some(s=>s.face.startsWith('side:'))||Object.keys(part.faceColors||{}).some(f=>f.startsWith('side:')))fail('cornerSketched');
      const at=points[index];
      const ends=[points[(index+n-1)%n],points[(index+1)%n]].map(neighbour=>{
        const dx=neighbour[0]-at[0],dy=neighbour[1]-at[1],span=Math.hypot(dx,dy);
        if(chamfer>=span)fail('badGeometry');
        return [at[0]+dx*chamfer/span,at[1]+dy*chamfer/span];
      });
      points.splice(index,1,...ends);
      constraints=constraints?.map(r=>({...r,edge:r.edge>=index?r.edge+1:r.edge}));
    }else points[index]=point;
    const shape=makeOutline(points);
    return validatePart({...part,...shape,x:part.x+shape.x,y:part.y+shape.y,edgeConstraints:constraints});
  }
  function chamferPoints(width,height,run,rise){
    if(![width,height,run,rise].every(Number.isFinite)||run<=0||rise<=0||2*run>=width||2*rise>=height)fail('badGeometry');
    return [[run,0],[width-run,0],[width,rise],[width,height-rise],
      [width-run,height],[run,height],[0,height-rise],[0,rise]];
  }
  const endProfiles=['dRight','dTop','dLeft','dBottom'];
  function endCap(part,samples=2){
    if(!endProfiles.includes(part.profile))return null;
    const {width:w,height:h,profile}=part;
    const vertical=profile==='dTop'||profile==='dBottom';
    const length=vertical?h:w,radius=(vertical?w:h)/2;
    if(radius>length)fail('badGeometry');
    const points=[[0,0,0]];
    for(let i=0;i<=samples;i++){
      const theta=Math.PI*(i/samples-.5);
      const x=(i===0||i===samples)?length-radius:length-radius+radius*Math.cos(theta);
      const y=i===0?0:i===samples?radius*2:i*2===samples?radius:radius+radius*Math.sin(theta);
      points.push([x,y,i===samples?0:Math.tan(Math.PI/(4*samples))]);
    }
    points.push([0,radius*2,0]);
    return points.filter(([x,y],i)=>{const next=points[(i+1)%points.length];return x!==next[0]||y!==next[1];})
      .map(([x,y,b])=>{
        if(profile==='dTop')return [w-y,x,b];
        if(profile==='dLeft')return [w-x,h-y,b];
        if(profile==='dBottom')return [y,h-x,b];
        return [x,y,b];
      });
  }
  function boardCorners(part){
    if(part.type==='panel'||part.type==='rounded')return {style:part.profile||part.type};
    if(part.type!=='outline'||part.points.length!==8)return null;
    const {width,height}=size(part),run=part.points[0][0],rise=part.points[2][1];
    if(!(run>0&&rise>0&&2*run<width&&2*rise<height))return null;
    const expected=chamferPoints(width,height,run,rise);
    if(!expected.every((p,i)=>p.every((n,j)=>Math.abs(n-part.points[i][j])<1e-7)))return null;
    return {style:'chamfer',run,angle:Math.atan2(rise,run)*180/Math.PI};
  }
  function setBoardCorners(part,{style,width,height,radius,run,angle}){
    const previous=boardCorners(part);
    if(!previous)fail('badGeometry');
    if(style!==previous.style&&((part.faceSketches||[]).some(s=>s.face.startsWith('side:'))||Object.keys(part.faceColors||{}).some(id=>id.startsWith('side:'))))fail('cornerSketched');
    const shape={...part};delete shape.profile;
    if(endProfiles.includes(style))return {...shape,type:'rounded',profile:style,width,height};
    if(style==='capsule')return {...shape,type:'rounded',profile:'capsule',width,height,radius:Math.min(width,height)/2};
    if(style==='panel'||style==='rounded')return {...shape,type:style,width,height,radius};
    if(style!=='chamfer'||!(angle>0&&angle<90))fail('badGeometry');
    const rise=run*Math.tan(angle*Math.PI/180);
    return {...shape,type:'outline',points:chamferPoints(width,height,run,rise)};
  }
  function size(p) {
    if(p.type==='circle') return {width:p.diameter,height:p.diameter};
    if(p.type==='outline'){const {width,height}=bounds(p.points);return {width,height};}
    return {width:p.width,height:p.height};
  }
  function linearPattern(project,partId,{count,axis,gap}) {
    if(!Number.isSafeInteger(count)||count<1)fail('badQuantity');
    if(project.parts.length+count>limits.parts)fail('tooLarge');
    if(!['x','y'].includes(axis)||!Number.isFinite(gap)||gap<0)fail('badGeometry');
    const part=project.parts.find(item=>item.id===partId);
    if(!part)fail('invalidProject');
    const bounds=size(part),pitch=(axis==='x'?bounds.width:bounds.height)+gap;
    // Drawing axes are local to the physical part. Keep the same edge gap
    // in the assembly after applying its X, Y, then Z rotations.
    let direction;
    if(part.pose){
      const [a,b,c]=part.pose.rotation.map(angle=>angle*Math.PI/180);
      direction=axis==='x'?[Math.cos(c)*Math.cos(b),Math.sin(c)*Math.cos(b),-Math.sin(b)]:
        [Math.cos(c)*Math.sin(b)*Math.sin(a)-Math.sin(c)*Math.cos(a),
          Math.sin(c)*Math.sin(b)*Math.sin(a)+Math.cos(c)*Math.cos(a),Math.cos(b)*Math.sin(a)];
    }
    const ids=new Set(project.parts.map(item=>item.id)),names=new Set(project.parts.map(item=>item.name));
    const parts=[...project.parts];let serial=0,ordinal=1;
    for(let i=1;i<=count;i++){
      let id,name;
      do{id='part-'+(++serial);}while(ids.has(id));
      do{const suffix=' ('+(++ordinal)+')';name=part.name.slice(0,160-suffix.length)+suffix;}while(names.has(name));
      const offset=pitch*i,copy={...part,id,name,[axis]:part[axis]+offset};
      if(direction)copy.pose={...part.pose,origin:part.pose.origin.map((value,index)=>value+offset*direction[index])};
      parts.push(copy);names.add(name);
    }
    return validateProject({...project,parts});
  }
  function area(p) {
    return outerArea(p)-(p.holes||[]).reduce((sum,h)=>sum+Math.PI*(h.diameter/2)**2,0);
  }
  function outerArea(p) {
    if(endProfiles.includes(p.profile))return p.width*p.height-(2-Math.PI/2)*p.radius**2;
    if(p.type==='circle') return Math.PI*(p.diameter/2)**2;
    if(p.type==='outline') return Math.abs(signedArea(p.points));
    return p.width*p.height-(p.type==='rounded'?(4-Math.PI)*p.radius**2:0);
  }
  function partVertices(p) {
    if(endProfiles.includes(p.profile))return endCap(p,32).map(([x,y])=>[x,y]);
    if(p.type==='outline')return p.points;
    if(p.type==='circle'){
      const r=p.diameter/2;
      return Array.from({length:64},(_,i)=>[r+r*Math.cos(i*Math.PI/32),r+r*Math.sin(i*Math.PI/32)]);
    }
    const w=p.width,h=p.height;
    if(p.type==='rounded'){
      const r=p.radius,points=[];
      for(const [x,y,start] of [[w-r,r,-Math.PI/2],[w-r,h-r,0],[r,h-r,Math.PI/2],[r,r,Math.PI]])
        for(let i=0;i<=8;i++){const a=start+i*Math.PI/16;points.push([x+r*Math.cos(a),y+r*Math.sin(a)]);}
      return points;
    }
    return [[0,0],[w,0],[w,h],[0,h]];
  }
  // X extent of the local extruded bounds after X, Y and Z rotations.
  // A curved part may use less space than its bounding box.
  function assemblyXRange(part){
    const {width,height}=size(part),thickness=part.thickness??18;
    if(!part.pose)return [part.x,part.x+width];
    const [a,b,c]=part.pose.rotation.map(n=>n*Math.PI/180);
    const dx=Math.cos(c)*Math.cos(b)*width;
    const dy=(Math.cos(c)*Math.sin(b)*Math.sin(a)-Math.sin(c)*Math.cos(a))*height;
    const dz=(Math.cos(c)*Math.sin(b)*Math.cos(a)+Math.sin(c)*Math.sin(a))*thickness;
    const x=part.pose.origin[0];
    return [x+Math.min(0,dx)+Math.min(0,dy)+Math.min(0,dz),x+Math.max(0,dx)+Math.max(0,dy)+Math.max(0,dz)];
  }
  function validateFaceSketches(sketches,part) {
    if(!Array.isArray(sketches)||sketches.length>limits.vertices)fail('tooLarge');
    const perimeter=partVertices(part);
    const scaled=size(part);
    const boundary=perimeter.map(([x,y])=>[x/scaled.width,y/scaled.height]);
    const tolerance=1e-9;
    function insideCap(point){
      let inside=false;
      for(let i=0;i<boundary.length;i++){
        const a=boundary[i],b=boundary[(i+1)%boundary.length];
        if(Math.abs(cross(a,b,point))<=tolerance&&
          point[0]>=Math.min(a[0],b[0])-tolerance&&point[0]<=Math.max(a[0],b[0])+tolerance&&
          point[1]>=Math.min(a[1],b[1])-tolerance&&point[1]<=Math.max(a[1],b[1])+tolerance)return true;
        if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<a[0]+(point[1]-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside;
      }
      return inside;
    }
    function insideOutlineSegment(a,b){
      // Test each open interval separated by an edge intersection, including
      // collinear vertices. Endpoints alone cannot validate a concave face.
      const dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy;
      if(!len2)return true;
      const stops=[0,1];
      for(let i=0;i<boundary.length;i++){
        const p=boundary[i],q=boundary[(i+1)%boundary.length],ex=q[0]-p[0],ey=q[1]-p[1],px=p[0]-a[0],py=p[1]-a[1];
        const det=dx*ey-dy*ex;
        if(Math.abs(det)<=tolerance){
          const t=(px*dx+py*dy)/len2;
          if(Math.abs(px*dy-py*dx)<=tolerance&&t>0&&t<1)stops.push(t);
        }else{
          const t=(px*ey-py*ex)/det,s=(px*dy-py*dx)/det;
          if(t>0&&t<1&&s>=-tolerance&&s<=1+tolerance)stops.push(t);
        }
      }
      if(stops.length===2)return insideCap([(a[0]+b[0])/2,(a[1]+b[1])/2]);
      stops.sort((u,v)=>u-v);
      return stops.slice(1).every((v,i)=>{
        const mid=(v+stops[i])/2;
        return insideCap([a[0]+dx*mid,a[1]+dy*mid]);
      });
    }
    let count=0;
    return sketches.map(sketch=>{
      const face=sketch?.face;
      if(face!=='top'&&face!=='bottom'&&
        !(typeof face==='string'&&/^side:(0|[1-9][0-9]{0,2})$/.test(face)&&Number(face.slice(5))<perimeter.length))fail('badGeometry');
      if(face.startsWith('side:')){
        const i=Number(face.slice(5)),a=boundary[i],b=boundary[(i+1)%boundary.length];
        if(Math.hypot(b[0]-a[0],b[1]-a[1])<=Number.EPSILON*8)fail('badGeometry');
      }
      if(!Array.isArray(sketch.points)||sketch.points.length<2)fail('badGeometry');
      count+=sketch.points.length;
      if(count>limits.totalVertices||sketch.points.length>limits.vertices)fail('tooLarge');
      const points=sketch.points.map(point=>{
        if(!Array.isArray(point)||point.length!==2||point.some(n=>!Number.isFinite(n)||n<0||n>1))fail('badGeometry');
        return [...point];
      });
      if(!points.some(p=>p[0]!==points[0][0]||p[1]!==points[0][1]))fail('badGeometry');
      if((face==='top'||face==='bottom')&&part.type!=='panel'){
        if(!points.every(insideCap))fail('badGeometry');
        if(part.type==='outline'&&!points.slice(1).every((b,i)=>insideOutlineSegment(points[i],b)))fail('badGeometry');
      }
      return {face,points};
    });
  }
  // Clear spacing is measured edge to edge. The remaining margin is shared
  // between both sides. Allowance is extra stock at each end of each strip.
  function webbingCuts(part) {
    if(!part.webbing||part.type!=='panel')return [];
    const {width,gap,axis,endAllowance}=part.webbing;
    return (axis==='both'?['x','y']:[axis]).map(direction=>{
      const span=direction==='x'?part.width:part.height;
      const across=direction==='x'?part.height:part.width;
      const count=Math.floor((across+gap)/(width+gap));
      return {direction,count,span,cutLength:span+endAllowance*2};
    });
  }
  // Clip strip centerlines to the drawn seat contour for layout preview.
  function webbingLayout(part){
    const spec=part.webbing;
    if(!spec||![spec.width,spec.gap].every(Number.isFinite)||spec.width<=0||spec.gap<0)return [];
    const points=partVertices(part),strips=[];
    for(const direction of spec.axis==='both'?['x','y']:[spec.axis]){
      const along=direction==='x'?0:1,across=1-along;
      const offsets=points.map(point=>point[across]);
      const min=Math.min(...offsets),max=Math.max(...offsets);
      const count=Math.floor((max-min+spec.gap)/(spec.width+spec.gap));
      if(count>500)return [];
      for(let i=0;i<count;i++){
        const offset=(min+max)/2+(i-(count-1)/2)*(spec.width+spec.gap);
        const crossings=[];
        points.forEach((a,index)=>{
          const b=points[(index+1)%points.length];
          if((a[across]>offset)!==(b[across]>offset)){
            const ratio=(offset-a[across])/(b[across]-a[across]);
            crossings.push(a[along]+ratio*(b[along]-a[along]));
          }
        });
        crossings.sort((a,b)=>a-b);
        for(let j=0;j+1<crossings.length;j+=2){
          const start=crossings[j],end=crossings[j+1];
          if(end-start>1e-6)strips.push({direction,offset,start,end,width:spec.width});
        }
      }
    }
    return strips;
  }
  const holeKinds=['drill','dowel','bolt'];
  const maxPartHoles=64;
  function insideClearance(p,x,y){
    if(p.type==='circle'){const r=p.diameter/2;return r-Math.hypot(x-r,y-r);}
    if(p.type==='outline'){
      let inside=false,min=Infinity;
      for(let i=0;i<p.points.length;i++){
        const [ax,ay]=p.points[i],[bx,by]=p.points[(i+1)%p.points.length],dx=bx-ax,dy=by-ay;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
        min=Math.min(min,Math.hypot(x-ax-t*dx,y-ay-t*dy));
        if((ay>y)!==(by>y)&&x<ax+(y-ay)*dx/dy)inside=!inside;
      }
      return inside?min:-min;
    }
    const {width:w,height:h}=p,r=p.radius||0;
    if(endProfiles.includes(p.profile)){
      const vertical=p.profile==='dTop'||p.profile==='dBottom',len=vertical?h:w;
      const u=({dRight:x,dLeft:w-x,dTop:y,dBottom:h-y})[p.profile],v=vertical?x:y;
      return Math.min(u,r-Math.hypot(Math.max(0,u-len+r),v-r));
    }
    const dx=Math.abs(x-w/2)-(w/2-r),dy=Math.abs(y-h/2)-(h/2-r);
    return r-Math.hypot(Math.max(0,dx),Math.max(0,dy))-Math.min(0,Math.max(dx,dy));
  }
  function validateHoles(part,holes){
    if(!Array.isArray(holes)||holes.length>maxPartHoles)fail('tooLarge');
    const accepted=[];
    for(const item of holes){
      if(!item)fail('badGeometry');
      const x=coordinate(item.x),y=coordinate(item.y),diameter=length(item.diameter),kind=item.kind??'drill',radius=diameter/2;
      if(!holeKinds.includes(kind)||insideClearance(part,x,y)<=radius)fail('badGeometry');
      if(accepted.some(h=>Math.hypot(x-h.x,y-h.y)<=(h.diameter+diameter)/2))fail('badGeometry');
      accepted.push({x,y,diameter,kind});
    }
    return accepted;
  }
  // Blind bores use panel-local XY. Top is +local Z, bottom is Z=0.
  function validateEdgeDrilling(part,ops,stock){
    if(!Array.isArray(ops)||ops.length>128)fail('badGeometry');
    if(!ops.length)return;
    if(!['panel','outline'].includes(part.type)||!part.thickness)fail('badGeometry');
    const {width,height}=size(part);
    if(stock&&(stock.width!==width||stock.height!==height||stock.thickness!==part.thickness))fail('drillingResize');
    // A traced attic jamb has one square entry edge and a continuous strip
    // of stock below BOTH ends of its slope. Never drill from its sloping edge.
    let bottomStrip;
    if(part.type==='outline'){
      const [a,b,c,d]=part.points;
      if(part.points.length!==4||a[0]!==0||a[1]!==0||b[0]!==width||b[1]!==0||
        c[0]!==width||d[0]!==0||Math.min(c[1],d[1])<=0)fail('badGeometry');
      bottomStrip=Math.min(c[1],d[1]);
    }
    const accepted=[];
    function axisBounds(h){
      if(h.edge==='xMin')return [0,h.depth,h.y,h.y];
      if(h.edge==='xMax')return [width-h.depth,width,h.y,h.y];
      if(h.edge==='yMin')return [h.x,h.x,0,h.depth];
      return [h.x,h.x,height-h.depth,height];
    }
    for(const op of ops){
      if(!op||!['yMin','yMax','xMin','xMax'].includes(op.edge))fail('badGeometry');
      const alongX=op.edge[0]==='x',key=alongX?'y':'x',transverse=coordinate(op[key]),z=coordinate(op.z);
      const diameter=length(op.diameter),depth=length(op.depth),r=diameter/2;
      if(bottomStrip!==undefined&&(op.edge!=='yMin'||depth>=bottomStrip))fail('badGeometry');
      const span=alongX?height:width,lengthAlongAxis=alongX?width:height;
      if(transverse<=r||transverse+r>=span||z<=r||z+r>=part.thickness||depth>=lengthAlongAxis)fail('badGeometry');
      const hole={edge:op.edge,[key]:transverse,z,diameter,depth,hardware:label(op.hardware),role:label(op.role)};
      const a=axisBounds(hole);
      if(accepted.some(h=>{
        const b=axisBounds(h);
        const dx=Math.max(0,b[0]-a[1],a[0]-b[1]),dy=Math.max(0,b[2]-a[3],a[2]-b[3]);
        if(h.edge[0]===op.edge[0]&&(alongX?dx:dy)>0)return false;
        return Math.hypot(dx,dy,h.z-z)<r+h.diameter/2;
      }))fail('badGeometry');
      accepted.push(hole);
    }
    part.edgeDrilling=accepted;part.drillingStock={width,height,thickness:part.thickness};
  }
  function validateDrilling(part,operations,stock){
    if(!Array.isArray(operations)||operations.length>128)fail('tooLarge');
    if(!operations.length)return;
    if(!['panel','outline'].includes(part.type)||!part.thickness)fail('badGeometry');
    const {width,height}=size(part);
    if(stock&&(stock.width!==width||stock.height!==height||stock.thickness!==part.thickness))fail('drillingResize');
    const accepted=[];
    for(const op of operations){
      if(!op||!['top','bottom'].includes(op.face))fail('badGeometry');
      const x=coordinate(op.x),y=coordinate(op.y),diameter=length(op.diameter),depth=length(op.depth);
      if(depth>=part.thickness||insideClearance(part,x,y)<=diameter/2)fail('badGeometry');
      const overlaps=h=>Math.hypot(h.x-x,h.y-y)<(diameter+h.diameter)/2;
      if(part.holes?.some(overlaps)||accepted.some(h=>overlaps(h)&&(h.face===op.face||h.depth+depth>=part.thickness)))fail('badGeometry');
      accepted.push({x,y,diameter,depth,face:op.face,hardware:label(op.hardware),role:label(op.role)});
    }
    part.drilling=accepted;
    part.drillingStock={width,height,thickness:part.thickness};
  }
  function sofaCatalogRecipe(value){
    if(!value||typeof value.id!=='string'||!/^[a-z0-9-]{1,64}$/.test(value.id)||!value.settings||
      typeof value.settings!=='object'||Array.isArray(value.settings))fail('invalidProject');
    const settings={};
    for(const [key,v] of Object.entries(value.settings)){
      if(['width','height','thickness','amount','cutWidth','offset','shape','quantity'].includes(key)){
        if((typeof v!=='number'&&typeof v!=='string')||String(v).length>24||!String(v).trim()||
          !Number.isFinite(Number(v))||Number(v)<0||Number(v)>limits.coordinate)fail('invalidProject');
      }else if(key==='mirror'){if(typeof v!=='boolean')fail('invalidProject');}
      else if(key==='profile'){if(!['original','rounded','chamfer','notch'].includes(v))fail('invalidProject');}
      else if(key==='finish'){if(!['keep','plywood','oak','walnut','foam'].includes(v))fail('invalidProject');}
      else if(key==='grade'){label(v,true);}
      else fail('invalidProject');
      settings[key]=v;
    }
    return {id:value.id,settings};
  }
  function jointAdhesive(value){
    if(!value||!['pva','pu','contact','epoxy'].includes(value.type)||![1,2].includes(value.sides))fail('invalidProject');
    function bounded(key,max,zeroAllowed){
      const n=value[key];
      if(!Number.isFinite(n)||(zeroAllowed?n<0:n<=0)||n>max)fail('badGeometry');
      return n;
    }
    const result={type:value.type,areaCm2:bounded('areaCm2',1000000,false),spreadGm2:bounded('spreadGm2',10000,false),sides:value.sides};
    for(const key of ['openMinutes','clampMinutes'])if(value[key]!==undefined)result[key]=bounded(key,10080,true);
    return result;
  }
  function validatePart(p) {
    if(!p||!['panel','rounded','circle','outline'].includes(p.type)) fail('badGeometry');
    const out={id:label(p.id),name:label(p.name),type:p.type,x:coordinate(p.x),y:coordinate(p.y),quantity:p.quantity,material:label(p.material,true)};
    if(!Number.isSafeInteger(p.quantity)||p.quantity<1||p.quantity>9999) fail('badQuantity');
    if(p.thickness !== undefined) out.thickness=length(p.thickness);
    if(p.foamLayers!==undefined){
      if(!Array.isArray(p.foamLayers)||p.foamLayers.length>32)fail('invalidProject');
      const layers=p.foamLayers.map(layer=>{
        if(!layer||!['part','rectangle','ellipse'].includes(layer.shape))fail('invalidProject');
        return {material:label(layer.material),shape:layer.shape,thickness:length(layer.thickness)};
      });
      if(layers.length)out.foamLayers=layers;
    }
    if(p.channels!==undefined){
      const n=p.channels-(String(p.id).endsWith('-skin-roll')?5:0);
      if(!/^unit-\d+-skin-(seat|roll)$/.test(p.id)||p.type!=='outline'||p.fabrication!==false||
        !Number.isInteger(p.channels)||(p.channels!==0&&(n<6||n>12)))fail('badGeometry');
      out.channels=p.channels;
    }
    if(p.webbing!==undefined){
      const w=p.webbing;
      if(!w||!['x','y','both'].includes(w.axis)||coordinate(w.gap)<0||coordinate(w.endAllowance)<0)fail('invalidProject');
      out.webbing={axis:w.axis,width:length(w.width),gap:w.gap,endAllowance:w.endAllowance};
    }
    if(p.furnitureUnit!==undefined){
      if(!p.furnitureUnit)fail('invalidProject');
      out.furnitureUnit={id:label(p.furnitureUnit.id),name:label(p.furnitureUnit.name)};
      if(p.furnitureUnit.seats!==undefined){
        if(!Number.isInteger(p.furnitureUnit.seats)||p.furnitureUnit.seats<1||p.furnitureUnit.seats>6)fail('invalidProject');
        out.furnitureUnit.seats=p.furnitureUnit.seats;
      }
    }
    if(p.fabrication!==undefined){
      if(typeof p.fabrication!=='boolean')fail('invalidProject');
      if(!p.fabrication)out.fabrication=false;
    }
    if(p.pose!==undefined){
      const triple=value=>{
        if(!Array.isArray(value)||value.length!==3)fail('badGeometry');
        return Array.from(value,coordinate);
      };
      out.pose={origin:triple(p.pose?.origin),rotation:triple(p.pose?.rotation)};
    }
    if(p.finish!==undefined){
      if(!finishes.has(p.finish))fail('invalidProject');
      out.finish=p.finish;
      if(p.finish==='webbing'){
        if(p.type!=='panel'||out.thickness===undefined)fail('badGeometry');
        out.fabrication=false;
      }
      if(p.finish==='custom'){
        const image=p.finishImage;
        if(typeof image!=='string'||image.length>256000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(image))fail('invalidProject');
        out.finishImage=image;
      }
    }
    if(p.type==='circle') out.diameter=length(p.diameter);
    else if(p.type==='outline'){
      const shape=makeOutline(p.points);
      if(shape.x!==0||shape.y!==0) fail('badGeometry');
      out.points=shape.points;
    } else {
      out.width=length(p.width);out.height=length(p.height);
      if(p.type==='rounded'){
        if(endProfiles.includes(p.profile)){
          const vertical=p.profile==='dTop'||p.profile==='dBottom';
          out.profile=p.profile;out.radius=(vertical?out.width:out.height)/2;
          if(out.radius>(vertical?out.height:out.width))fail('badGeometry');
        }else if(p.profile==='capsule'){out.profile='capsule';out.radius=Math.min(out.width,out.height)/2;}
        else out.radius=length(p.radius);
        if(!endProfiles.includes(p.profile)&&2*out.radius>Math.min(p.width,p.height))fail('badGeometry');
      }
    }
    if(p.holes!==undefined){const holes=validateHoles(out,p.holes);if(holes.length)out.holes=holes;}
    if(p.backSegment!==undefined){
      const s=p.backSegment,validNumber=n=>Number.isInteger(n)&&n>=1&&n<=6;
      if(!s||out.type!=='panel'||![4.5,8].includes(out.thickness)||![s.index,s.count,s.firstBay,s.lastBay].every(validNumber)||s.index>s.count||s.firstBay>s.lastBay||
        s.leftSupportId!=='upright-'+s.firstBay||s.rightSupportId!=='upright-'+(s.lastBay+1))fail('badGeometry');
      const leftMm=coordinate(s.leftMm),rightMm=coordinate(s.rightMm);
      if(leftMm<0||Math.abs(rightMm-leftMm-out.width)>.001)fail('badGeometry');
      out.backSegment={index:s.index,count:s.count,firstBay:s.firstBay,lastBay:s.lastBay,leftMm,rightMm,leftSupportId:s.leftSupportId,rightSupportId:s.rightSupportId};
    }
    if(p.drilling!==undefined)validateDrilling(out,p.drilling,p.drillingStock);
    if(p.edgeDrilling!==undefined)validateEdgeDrilling(out,p.edgeDrilling,p.drillingStock);
    if(p.rearRebate!==undefined||p.rearGroove!==undefined){
      if(p.rearRebate!==undefined&&p.rearGroove!==undefined)fail('badGeometry');
      const groove=p.rearGroove!==undefined,cut=groove?p.rearGroove:p.rearRebate;
      if(out.type!=='panel'||!cut||!['top','bottom'].includes(cut.face)||!['xMax','yMax'].includes(cut.edge))fail('badGeometry');
      const axis=cut.edge[0],along=axis==='x'?'y':'x',span=axis==='x'?out.width:out.height,edgeLength=along==='x'?out.width:out.height;
      const band=length(groove?cut.grooveWidthMm:cut.recessMm),depth=length(groove?cut.grooveDepthMm:cut.overlapMm),land=groove?length(cut.rearLandMm):0;
      const start=cut.startInsetMm===undefined?0:coordinate(cut.startInsetMm),end=cut.endInsetMm===undefined?0:coordinate(cut.endInsetMm);
      if(start<0||end<0||start+end>=edgeLength||(groove&&(start||end)))fail('badGeometry');
      if(band+land>=span||!out.thickness||depth>=out.thickness)fail('badGeometry');
      const rear=span-land,shoulder=rear-band,low=cut.face==='bottom'?0:out.thickness-depth,high=low+depth;
      const finish=edgeLength-end;
      const gap=(v,lo,hi)=>Math.max(lo-v,0,v-hi);
      const hitsBand=op=>Math.hypot(gap(op[axis],shoulder,rear),gap(op[along],start,finish))<=op.diameter/2;
      const hitsFace=op=>hitsBand(op)&&
        (op.face===cut.face||op.depth+depth>=out.thickness);
      if(out.holes?.some(hitsBand)||out.drilling?.some(hitsFace))fail('badGeometry');
      for(const op of out.edgeDrilling||[]){
        const axial=op.edge[0]===axis;
        const [lo,hi,total]=axial?[shoulder,rear,span]:[start,finish,edgeLength];
        const enters=op.edge.endsWith('Max')?total-op.depth<=hi:op.depth>=lo;
        const crossGap=axial?gap(op[along],start,finish):gap(op[axis],shoulder,rear);
        if(enters&&Math.hypot(crossGap,gap(op.z,low,high))<=op.diameter/2)fail('badGeometry');
      }
      if(groove)out.rearGroove={edge:cut.edge,face:cut.face,grooveWidthMm:band,grooveDepthMm:depth,rearLandMm:land};
      else out.rearRebate={edge:cut.edge,face:cut.face,recessMm:band,overlapMm:depth,
        ...(start?{startInsetMm:start}:{}),...(end?{endInsetMm:end}:{})};
    }
    if(p.shelfRole!==undefined){
      if(!['panel','outline'].includes(p.type)||!['fixed','movable','review'].includes(p.shelfRole))fail('invalidProject');
      out.shelfRole=p.shelfRole;
    }
    if(p.shelfReason!==undefined){
      if(!out.shelfRole||!['brace','bridge','divider','chosen','removable'].includes(p.shelfReason))fail('invalidProject');
      out.shelfReason=p.shelfReason;
    }
    if(p.sofaCatalog!==undefined)out.sofaCatalog=sofaCatalogRecipe(p.sofaCatalog);
    if(p.edgeConstraints!==undefined){
      if(out.type!=='outline')fail('sketchConflict');
      const rules=validateEdgeConstraints(p.edgeConstraints,out.points);
      if(rules.length)out.edgeConstraints=rules;
    }
    if(p.faceColors!==undefined){
      if(!p.faceColors||typeof p.faceColors!=='object'||Array.isArray(p.faceColors))fail('invalidProject');
      const perimeter=partVertices(out),colors={};
      for(const [face,color] of Object.entries(p.faceColors)){
        if(face!=='top'&&face!=='bottom'){
          if(!/^side:(0|[1-9][0-9]{0,2})$/.test(face))fail('badGeometry');
          const i=Number(face.slice(5)),a=perimeter[i],b=perimeter[(i+1)%perimeter.length];
          if(!a||Math.hypot(a[0]-b[0],a[1]-b[1])<1e-8)fail('badGeometry');
        }
        if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))fail('invalidProject');
        colors[face]=color.toLowerCase();
      }
      if(Object.keys(colors).length)out.faceColors=colors;
    }
    if(p.faceSketches!==undefined)out.faceSketches=validateFaceSketches(p.faceSketches,out);
    const s=size(out);coordinate(out.x+s.width);coordinate(out.y+s.height);
    return out;
  }
  function validateProject(p) {
    if(!p||p.format!==format||p.version!==1||p.units!=='mm'||!Array.isArray(p.parts)) fail('invalidProject');
    if(p.parts.length>limits.parts) fail('tooLarge');
    const ids=new Set();let vertices=0;
    const parts=p.parts.map(part=>{
      vertices+=(part?.points?.length||0);if(vertices>limits.totalVertices) fail('tooLarge');
      const value=validatePart(part);
      vertices+=(value.holes?.length||0)+(value.drilling?.length||0)+(value.edgeDrilling?.length||0);
      for(const sketch of value.faceSketches||[])vertices+=sketch.points.length;
      if(vertices>limits.totalVertices)fail('tooLarge');
      if(ids.has(value.id)) fail('invalidProject');ids.add(value.id);return value;
    });
    const validated={format,version:1,units:'mm',name:label(p.name),parts};
    if(p.joints!==undefined){
      if(!Array.isArray(p.joints)||p.joints.length>limits.parts)fail('invalidProject');
      const joints=p.joints.map(joint=>{
        if(!['minifix','zamak','dowel','adhesive'].includes(joint?.type)||(joint.type==='adhesive'&&!joint.adhesive)||!Array.isArray(joint.ends)||joint.ends.length!==2)fail('invalidProject');
        const ends=joint.ends.map(end=>{
          if(!ids.has(end?.partId)||!Array.isArray(end.local)||end.local.length!==3)fail('badGeometry');
          return {partId:end.partId,local:Array.from(end.local,coordinate)};
        });
        if(ends[0].partId===ends[1].partId)fail('badGeometry');
        return {type:joint.type,ends,...(joint.adhesive===undefined?{}:{adhesive:jointAdhesive(joint.adhesive)})};
      });
      if(joints.length)validated.joints=joints;
    }
    if(parts.some(part=>part.finishImage)&&new TextEncoder().encode(JSON.stringify(validated,null,2)).length>limits.bytes)fail('tooLarge');
    return validated;
  }
  function emptyProject(name){return {format,version:1,units:'mm',name,parts:[]};}
  function parseProject(text) {
    if(typeof text!=='string'||text.length>limits.bytes) fail('tooLarge');
    let p;try{p=JSON.parse(text);}catch{fail('invalidProject');}
    return validateProject(p);
  }
  function exportProject(p){return JSON.stringify(validateProject(p),null,2);}
  function summary(p) {
    let count=0,totalMm2=0;const rows=new Map();
    for(const part of p.parts){
      const value=area(part)*part.quantity;count+=part.quantity;totalMm2+=value;
      const row=rows.get(part.material)||{name:part.material,count:0,areaMm2:0};
      row.count+=part.quantity;row.areaMm2+=value;rows.set(part.material,row);
    }
    return {count,totalMm2,materials:[...rows.values()]};
  }
  function scopeKey(scope) {
    if(scope?.canEdit!==true||typeof scope.companyId!=='string'||!scope.companyId||typeof scope.userId!=='string'||!scope.userId) return '';
    return JSON.stringify([scope.companyId,scope.userId]);
  }
  // The assembly view uses millimetres from the top-left, with Y increasing downwards.
  function sofaFramePlan(dimensions) {
    const {width,depth,stock,rail,braces,finish='oak'}=dimensions||{};
    if(![width,depth,stock,rail].every(Number.isFinite)||width>5000||depth>2000||
      (finish==='custom'||finish==='webbing'||!finishes.has(finish))||stock<8||stock>50||rail<stock||rail>300||!Number.isInteger(braces)||braces<1||braces>10||
      width<2*stock+(braces+1)*stock)fail('badGeometry');
    const insideDepth=length(depth-2*stock);
    const clearOpening=(width-(braces+2)*stock)/(braces+1);
    const members=[
      {partId:'longRails',x:0,y:0,width,depth:stock},
      {partId:'longRails',x:0,y:depth-stock,width,depth:stock},
      {partId:'endRails',x:0,y:stock,width:stock,depth:insideDepth},
      {partId:'endRails',x:width-stock,y:stock,width:stock,depth:insideDepth}
    ];
    for(let index=1;index<=braces;index++){
      members.push({partId:'braces',x:index*(stock+clearOpening),y:stock,width:stock,depth:insideDepth});
    }
    return {width,depth,stock,rail,braces,finish,insideDepth,clearOpening,members};
  }
  // One cut occurrence per placed member. The sheet coordinates stay independent
  // of the assembly pose so editing the cutting layout cannot move the furniture.
  // Product references inform starting proportions, then the CAD validator checks the resulting template.
  const webbingGauge=2;
  function seatingSupportHeight(spec){
    return spec.seatSupport==='webbing'?2*webbingGauge:(spec.deckThickness??18);
  }
  function suggestSeatingDimensions(key,current,{availableWidth,seats}){
    const chair=key==='bergere';
    if(!Number.isFinite(availableWidth)||availableWidth<=0||(!chair&&![2,3].includes(seats)))fail('sizeGuideNoFit');
    const reference=chair?{width:820,depth:960,seatDepth:540,arm:165,seats:1}:
      {width:seats===3?2280:1900,depth:950,seatDepth:600,arm:240,seats};
    const width=Math.min(reference.width,Math.floor(availableWidth/10)*10);
    const roomPerSeat=chair?400:450;
    const margin=(width-reference.seats*roomPerSeat-(reference.seats-1)*(current.cushionGap??8))/2;
    if(margin<50)fail('sizeGuideNoFit');
    const arm=Math.min(reference.arm,Math.floor(margin/5)*5);
    const seatDepth=Math.min(reference.seatDepth,reference.depth-Math.max(140,current.stock+(current.backFoam??100)));
    const footHeight=450-current.rail-seatingSupportHeight(current)-(current.seatFoam??125);
    const limit=arm/2;
    return {...reference,width,arm,seatDepth,footHeight,leftArmRadius:Math.min(current.leftArmRadius??20,limit),
      rightArmRadius:Math.min(current.rightArmRadius??20,limit)};
  }
  function suggestTableDimensions(current,{sofaWidth,seatHeight,availableWidth,frontSpace,clearance}){
    if(![sofaWidth,seatHeight,availableWidth,frontSpace,clearance].every(Number.isFinite)||
      sofaWidth<=0||seatHeight<250||seatHeight>720||clearance<0||availableWidth<=0)fail('sizeGuideNoFit');
    const floor10=n=>Math.floor(n/10)*10;
    const roomDepth=frontSpace-clearance;
    const width=floor10(Math.min(sofaWidth*2/3,availableWidth,2200,current.shape==='circle'?roomDepth:Infinity));
    const depth=current.shape==='circle'?width:floor10(Math.min(current.depth,roomDepth,1400));
    if(width<320||depth<320)fail('sizeGuideNoFit');
    const height=Math.max(250,Math.min(700,floor10(seatHeight-20)));
    const radius=current.shape==='rounded'?Math.min(current.radius,width/2,depth/2):current.radius;
    return {width,depth,height,radius,inset:0};
  }
  function seatingAssembly(t, spec) {
    const {width,depth,seats,arm,stock,rail,opening,block,seatDepth}=spec;
    const {deckThickness:deck=18,seatFoam:pad=125,backFoam=100,frameFinish='oak',
      cushionGap:gap=8,backCushionHeight=420,seatCornerRadius=32,backCornerRadius=30,armRise=115,footHeight:feet=100}=spec;
    if(!['oak','turkish-walnut','american-walnut','plywood'].includes(frameFinish)||
      ![deck,pad,backFoam,feet].every(Number.isFinite)||feet<60||feet>200||deck<6||deck>40||pad<30||pad>250||backFoam<25||backFoam>200)fail('badGeometry');
    const span=width-2*arm,padWidth=(span-(seats-1)*gap)/seats;
    if(!Number.isFinite(gap)||gap<0||gap>50)fail('cushionDimensionsInvalid');
    if(![width,depth,arm,stock,rail,opening,block,seatDepth].every(Number.isFinite)||
      width>5000||depth>2000||!Number.isInteger(seats)||seats<1||seats>6||
      arm<50||arm>400||padWidth<300||padWidth>1400||seatDepth<300||seatDepth>depth-140||
      opening<150||opening>1000||block<35||block>160||stock<12||stock>50||rail<65||rail>280)fail('badGeometry');
    if(!spec.frameOnly&&seatDepth+backFoam+stock>depth)fail('seatBackClearance');
    if(!spec.frameOnly&&(![backCushionHeight,seatCornerRadius,backCornerRadius,armRise].every(Number.isFinite)||
      backCushionHeight<200||backCushionHeight>700||seatCornerRadius<0||seatCornerRadius>Math.min(padWidth,seatDepth)/2||
      backCornerRadius<0||backCornerRadius>Math.min(padWidth,backCushionHeight)/2||armRise<30||armRise>280))fail('cushionDimensionsInvalid');
    const braces=Math.max(1,Math.ceil((span-stock)/(opening+stock))-1);
    const plan=sofaFramePlan({width:span,depth,stock,rail,braces});
    if(2*block>plan.insideDepth||block>plan.clearOpening)fail('badGeometry');
    const support=spec.seatSupport??'plywood';
    if(!['plywood','webbing'].includes(support))fail('badGeometry');
    const pieces=[],seatZ=feet+rail+seatingSupportHeight(spec);
    const frameMaterial=frameFinish==='oak'?'frameWood':frameFinish==='plywood'?'plywoodStock':'material_'+frameFinish;
    let sheetX=0, sheetY=0, rowHeight=0;
    function add(label,w,h,thickness,origin,rotation,material=frameMaterial,extra={}){
      if(sheetX&&sheetX+w>6000){sheetX=0;sheetY+=rowHeight+40;rowHeight=0;}
      pieces.push({id:label+'-'+pieces.length,name:t(label),type:'panel',width:w,height:h,
        x:sheetX,y:sheetY,quantity:1,material:t(material),thickness,pose:{origin,rotation},
        ...(!['cushionBlank','upholsteredVolume'].includes(material)?{finish:material==='plywoodStock'?'plywood':frameFinish}:{}),
        ...extra});
      sheetX+=w+40;rowHeight=Math.max(rowHeight,h);
    }
    for(const m of plan.members){
      const along=m.partId==='longRails';
      const label=along?'sofaFrameRails':m.partId==='braces'?'sofaFrameBraces':'sofaFrameEnds';
      add(label,along?m.width:m.depth,rail,stock,[arm+m.x,m.y+(along?stock:0),feet],along?[90,0,0]:[90,0,90]);
    }
    const corners=[[arm+stock,stock,0],[width-arm-stock,stock,90],[width-arm-stock,depth-stock,180],[arm+stock,depth-stock,270]];
    for(const [x,y,angle] of corners){
      add('cornerGusset',block,block,stock,[x,y,feet+rail-stock],[0,0,angle],frameMaterial,
        {type:'outline',points:[[0,0],[block,0],[0,block]]});
    }
    // Feet sit beneath both perimeter rails. The middle supports share the
    // frame centreline on longer spans.
    const foot=60, legPositions=[arm,width-arm-foot];
    if(span>1500)legPositions.splice(1,0,(width-foot)/2);
    for(const x of legPositions)for(const y of [0,depth-foot]){
      add('sofaFoot',feet,foot,foot,[x+foot,y,0],[0,-90,0]);
    }
    if(support==='plywood'){
      add('seatDeck',span,depth,deck,[arm,0,feet+rail],[0,0,0],'plywoodStock');
    }else{
      const footprint={type:'panel',width:span,height:depth,webbing:{width:70,gap:40,axis:'both',endAllowance:0}};
      for(const strip of webbingLayout(footprint)){
        const alongX=strip.direction==='x',length=strip.end-strip.start,edge=strip.offset-strip.width/2;
        const origin=alongX?[arm+strip.start,edge,feet+rail]:[arm+edge,strip.start,feet+rail+webbingGauge];
        add('elasticWebbing',alongX?length:strip.width,alongX?strip.width:length,webbingGauge,origin,[0,0,0],'elasticWebbing',
          {finish:'webbing',fabrication:false});
      }
    }
    add('back',span,480,stock,[arm,depth,seatZ],[90,0,0]);
    if(spec.frameOnly)return {pieces,plan};
    for(const [side,x] of [['left',0],['right',width-arm]]){
      const radius=spec[side+'ArmRadius']??20;
      if(!Number.isFinite(radius)||radius<0||radius>Math.min(arm,depth)/2)fail('badGeometry');
      const shape=radius>0?{type:'rounded',radius}:{};
      add(side+'SofaArm',depth,arm,seatZ+pad+armRise,[x+arm,0,0],[0,0,90],'upholsteredVolume',{...shape,fabrication:false});
    }
    const cushion=radius=>radius?{type:'rounded',radius,finish:'foam'}:{finish:'foam'};
    for(let i=0;i<seats;i++){
      const x=arm+i*(padWidth+gap);
      add('seatPad',padWidth,seatDepth,pad,[x,0,seatZ],[0,0,0],'cushionBlank',cushion(seatCornerRadius));
      add('backPad',padWidth,backCushionHeight,backFoam,[x,depth-stock,seatZ+pad],[90,0,0],'cushionBlank',cushion(backCornerRadius));
    }
    return {pieces,plan};
  }
  const tableFields=[
    ['shelfHeight','ارتفاع الرف|shelf height|raf yüksekliği|hauteur (?:de la |de l[’\x27]|d[’\x27])?étagère|высота полки'],
    ['thickness','سماكة السطح|سمك السطح|top thickness|thickness|tabla kalınlığı|kalınlık|épaisseur du plateau|épaisseur|толщина столешницы|толщина','thick|kalınlığında|d[’\x27]épaisseur|толщиной'],
    ['radius','نصف قطر الزاوية|نصف القطر|corner radius|radius|köşe yarıçapı|yarıçap|rayon des (?:angles|coins)|rayon|радиус скругления|радиус'],
    ['inset','ازاحة الدعامات|support inset|inset|ayak mesafesi|retrait des pieds|отступ ножек|отступ'],
    ['diameter','القطر|قطر(?:ها)?|diameter|çapı|çap|diamètre|диаметр(?:ом)?','قطرا|in diameter|çapında|de diamètre|в диаметре'],
    ['width','العرض|عرض(?:ها)?|width|genişliği|genişlik|largeur|ширина|шириной','عرضا|wide|genişliğinde|de larg(?:e|eur)|в ширину'],
    ['depth','العمق|عمق(?:ها)?|depth|derinliği|derinlik|profondeur|глубина|глубиной','عمقا|deep|derinliğinde|de profondeur|в глубину'],
    ['height','الارتفاع|ارتفاع(?:ها)?|height|yüksekliği|yükseklik|hauteur|высота|высотой','ارتفاعا|(?:high|tall)|yüksekliğinde|de haut(?:eur)?|в высоту']
  ];
  const tableUnits=[
    [1,'ملليمتر|ميليمتر|مليمتر|مم|millimet(?:er|re)s?|millimètres?|milimetre|миллиметр(?:ов|а)?|мм|mm'],
    [10,'سنتيمتر|سنتمتر|سم|centimet(?:er|re)s?|centimètres?|santimetre|сантиметр(?:ов|а)?|см|cm'],
    [1000,'متر|meters?|metres?|mètres?|metre|метр(?:ов|а)?|м|m']
  ];
  const tableFinishes=[
    ['american-walnut','(?:ال)?جوز (?:ال)?امريكي|american walnut|amerikan cevizi|noyer américain|американск(?:ий орех|ого ореха)'],
    ['turkish-walnut','(?:ال)?جوز(?: (?:ال)?تركي)?|(?:turkish )?walnut|türk cevizi|ceviz|noyer(?: turc)?|турецк(?:ий орех|ого ореха)|ореха?'],
    ['plywood','كونتره|كونترة|خشب معاكس|plywood|kontrplak|contreplaqué|фанер[аы]'],
    ['oak','(?:ال)?بلوط|oak|meşe|chêne|дуба?']
  ];
  function tableCommand(description){
    if(typeof description!=='string'||description.length>500)fail('invalidTableCommand');
    let text=description.normalize('NFKC').toLowerCase().replace(/\u0307/g,'')
      .replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا')
      .replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)-(d<'۰'?1632:1776)))
      .replace(/٫/g,'.').replace(/٬(?=\d{3}(?:\D|$))/g,'').replace(/\s+/g,' ');
    const result={};
    function assign(key,value){
      if(key in result&&result[key]!==value)fail('conflictingTableCommand');
      result[key]=value;
    }
    const start='(?:^|[^\\p{L}\\d])(?:و(?=[\\u0600-\\u06ff]))?';
    const end='(?![\\p{L}\\d])';
    const words=source=>new RegExp(start+'(?:'+source+')'+end,'gu');
    function consume(source,callback){
      text=text.replace(words(source),(...args)=>{callback(...args);return ' ';});
    }
    // Remove shelf exclusions before checking for unsupported negations or alternatives.
    consume('بدون رف|بلا رف|من دون رف|without (?:a )?shelf|no shelf|rafsız|sans (?:une )?étagère|без полки',()=>assign('shelf',false));
    if(words('لا|ليس|ليست|مو|مش|بدون|بلا|او|not|without|no|or|değil|veya|sans|pas|ou|не|без|или').test(text))fail('invalidTableCommand');

    const num='([+-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+))';
    const unit='('+tableUnits.map(([,aliases])=>aliases).join('|')+')';
    function mm(value,units){
      const factor=units?tableUnits.find(([,aliases])=>new RegExp('^(?:'+aliases+')$','u').test(units))[0]:1;
      // Keep equivalent decimal measurements equal across units (e.g. 0.57 m and 570 mm).
      return Number((Number(value.replace(',','.'))*factor).toPrecision(15));
    }
    // A shared trailing unit applies to the whole triplet. Mixed units must label each value.
    const dimension=num+'\\s*'+unit+'?';
    const dimensions=new RegExp(start+dimension+'\\s*[×xх*]\\s*'+dimension+'\\s*[×xх*]\\s*'+dimension+end,'gu');
    text=text.replace(dimensions,(all,w,wu,d,du,h,hu)=>{
      if(!hu||Boolean(wu)!==Boolean(du))fail('invalidTableCommand');
      for(const [key,value,units] of [['width',w,wu],['depth',d,du],['height',h,hu]])assign(key,mm(value,units||hu));
      return ' ';
    });
    // Consume phrases from most to least specific so a shelf height or corner radius is unambiguous.
    function assignField(key,value,units){
      assign(key==='diameter'?'width':key,mm(value,units));
      if(key==='diameter')assign('shape','circle');
    }
    for(const [key,aliases,suffix] of tableFields){
      const field=new RegExp(start+'(?:ب(?=[\\u0600-\\u06ff]))?(?:'+aliases+')\\s*(?:(?:[:=]|الى|to|de|à|of)\\s*)?'+dimension+end+'(?![.,]\\d)','gu');
      text=text.replace(field,(all,value,units,offset,string)=>{
        if(!units&&/^\s*(?:inch(?:es)?|in|feet|foot|ft|yards?|yd|pouces?|pieds?|дюйм[а-я]*|фут[а-я]*|بوصة|انش|قدم|inç|["″])(?=$|[^\p{L}])/u.test(string.slice(offset+all.length)))fail('invalidTableCommand');
        assignField(key,value,units);
        return ' ';
      });
      if(suffix){
        const after=new RegExp(start+num+'\\s*'+unit+'\\s+(?:'+suffix+')'+end,'gu');
        text=text.replace(after,(all,value,units)=>{assignField(key,value,units);return ' ';});
      }
    }
    if(result.radius!==undefined)assign('shape','rounded');
    consume('مدور[ةه]? الزوايا|زوايا مدور[ةه]?|rounded corners|rounded rectangle|yuvarlatılmış köşeler|köşeleri yuvarlatılmış|(?:angles|coins) arrondis|скругл[её]нные углы|со скругл[её]нными углами',()=>assign('shape','rounded'));
    consume('دائري[ةه]?|مستدير[ةه]?|round (?:coffee |side )?table|circular|yuvarlak|dairesel|table ronde|circulaire|круглый (?:столик|стол)|круглая столешница',()=>assign('shape','circle'));
    consume('مستطيل[ةه]?|سطح مستقيم|rectangular|dikdörtgen|rectangulaire|прямоугольн(?:ый|ая)',()=>{
      if(result.shape!=='rounded')assign('shape','panel');
    });
    consume('مربع[ةه]?|square(?: top)?|kare|carré[e]?|квадратн(?:ый|ая)',()=>{
      if(result.width===undefined&&result.depth===undefined)fail('invalidTableCommand');
      if(result.shape!=='rounded')assign('shape','panel');
      assign('width',result.depth??result.width);
      assign('depth',result.width);
    });
    consume('اربع ارجل|4 ارجل|(?:four|4) legs|(?:dört|4) ayak(?:lı)?|(?:quatre|4) pieds|(?:четыре|четырьмя|4) (?:ножки|ножками)',()=>assign('baseStyle','legs'));
    consume('لوح[اي]ن جانبي[اي]ن|لوحين|قاعدة بلوحين|panel base|side panels|yan paneller|panneaux latéraux|боковые панели',()=>assign('baseStyle','panels'));
    consume('مع رف|برف|رف سفلي|with (?:a )?shelf|raflı|avec (?:une )?étagère|с полкой',()=>assign('shelf',true));
    if(result.shelfHeight!==undefined)assign('shelf',true);
    if(result.shelf)assign('baseStyle','panels');
    if(result.shape==='circle'&&result.depth!==undefined&&result.depth!==result.width)fail('conflictingTableCommand');

    const finishAliases=tableFinishes.map(([,aliases])=>aliases).join('|');
    function finish(label){
      return tableFinishes.find(([,aliases])=>new RegExp('^(?:'+aliases+')$','u').test(label))[0];
    }
    // Bind the base clause to its adjacent material only. Other materials describe the top.
    const base='خامة القاعدة|(?:ال)?قاعدة من(?: خشب)?|base (?:in|finish)|legs in|(?:taban|ayaklar)|base en|piètement en|основание из';
    consume('(?:'+base+')\\s*(?:[:=]\\s*)?('+finishAliases+')',(all,label)=>assign('baseFinish',finish(label)));
    consume('('+finishAliases+')\\s+(?:base|legs|taban|ayaklar)',(all,label)=>assign('baseFinish',finish(label)));
    if(words(base).test(text))fail('invalidTableCommand');
    consume('('+finishAliases+')',(all,label)=>assign('finish',finish(label)));
    // An unhandled leg count or a shape outside the table generator must not become a default rectangle.
    const unsupported='ارجل|قوائم|legs|ayaklı|pieds|ножки|ножек|مثلث[ةه]?|بيضاوي[ةه]?|oval[e]?|triangular|elliptical|ovale|üçgen|triangulaire|овальн(?:ый|ая)|треугольн(?:ый|ая)';
    if(/\d/u.test(text)||words(unsupported).test(text)||!Object.keys(result).length)fail('invalidTableCommand');
    return result;
  }
  function tableSupportBounds(part){
    const [x,y,z]=part.pose.origin;
    return {x:part.id.startsWith('tableSide-')?x:x-part.thickness,y,z,width:part.thickness,
      depth:part.id.startsWith('tableSide-')?part.width:part.height,
      height:part.id.startsWith('tableSide-')?part.height:part.width};
  }
  function occasionalTable(key,t,options={}){
    const side=key==='sideTable';
    const {finish='turkish-walnut',baseFinish=finish,width=side?500:1100,depth=side?460:550,height=side?520:420,
      thickness=24,shape='panel',radius=60,baseStyle='legs',supportSize=baseStyle==='legs'?55:24,inset=0,
      shelf=false,shelfHeight=140}=options;
    const planDepth=shape==='circle'?width:depth,wood=['oak','turkish-walnut','american-walnut','plywood'];
    if(!wood.includes(finish)||!wood.includes(baseFinish)||!['legs','panels'].includes(baseStyle)||typeof shelf!=='boolean'||
      !['panel','rounded','circle'].includes(shape)||![width,planDepth,height,thickness,supportSize,inset].every(Number.isFinite)||
      width<320||width>2200||planDepth<320||(shape!=='circle'&&planDepth>1400)||height<250||height>700||thickness<12||thickness>60||
      supportSize<(baseStyle==='legs'?35:15)||supportSize>(baseStyle==='legs'?100:45)||inset<0||
      (shape==='rounded'&&(!Number.isFinite(radius)||radius<=0||radius>Math.min(width,depth)/2)))fail('badGeometry');
    const length=height-thickness;
    const material=finish=>finish==='plywood'?'plywoodStock':finish==='oak'?'frameWood':'material_'+finish;
    let cutX=0;
    const panel=(id,name,w,h,d,origin,rotation=[0,0,0],surface=finish)=>{
      const part={id,name:t(name),x:cutX,y:0,width:w,height:h,thickness:d,type:'panel',
        finish:surface,material:t(material(surface)),quantity:1,pose:{origin,rotation}};
      cutX+=w+40;return part;
    };
    const top=panel('tableTop','tableSurface',width,planDepth,thickness,[0,0,length]);
    if(shape==='circle')Object.assign(top,{type:'circle',diameter:width});
    if(shape==='rounded')Object.assign(top,{type:'rounded',radius});
    const parts=[top];
    const maxInset=span=>(span-2*supportSize-100)/2;
    if(maxInset(width)<0||(baseStyle==='legs'&&maxInset(planDepth)<0))fail('tableSupportFit');
    const edge=span=>inset||Math.min(maxInset(span),shape==='panel'?35:span*.26-supportSize/2);
    let left=edge(width),front=baseStyle==='legs'?edge(planDepth):planDepth*.25;
    const footprint=baseStyle==='legs'?supportSize:planDepth*.5;
    function fits(x,y){
      if(x<0||x>maxInset(width)||y<0||(baseStyle==='legs'&&y>maxInset(planDepth)))return false;
      if(shape==='panel')return true;
      const r=shape==='circle'?width/2:radius;
      const dx=Math.max(0,r-x),dy=Math.max(0,r-y);
      return Math.hypot(dx,dy)<=r+1e-7;
    }
    if(!fits(left,front)&&!inset){
      // The outer corner moves monotonically inwards up to the minimum clear span.
      const maxX=maxInset(width),maxY=baseStyle==='legs'?maxInset(planDepth):front;
      if(fits(maxX,maxY)){
        let low=0,high=1;
        for(let i=0;i<24;i++){
          const mid=(low+high)/2;
          if(fits(left+(maxX-left)*mid,front+(maxY-front)*mid))high=mid;else low=mid;
        }
        left+=(maxX-left)*high;front+=(maxY-front)*high;
      }
    }
    if(!fits(left,front))fail('tableSupportFit');
    const right=width-left-supportSize;
    if(baseStyle==='legs'){
      const rear=planDepth-front-supportSize;
      for(const x of [left,right])for(const y of [front,rear]){
        parts.push(panel('tableLeg-'+parts.length,'tableLeg',length,supportSize,supportSize,[x+supportSize,y,0],[0,-90,0],baseFinish));
      }
    }else{
      for(const x of [left,right]){
        parts.push(panel('tableSide-'+parts.length,'tableSide',footprint,length,supportSize,[x,front,0],[90,0,90],baseFinish));
      }
    }
    if(shelf){
      const shelfThickness=18,shelfDepth=planDepth*.5;
      if(baseStyle!=='panels'||!Number.isFinite(shelfHeight)||shelfHeight<45||shelfHeight+shelfThickness>length-50)fail('tableShelfFit');
      parts.push(panel('tableShelf','tableShelf',right-left-supportSize,shelfDepth,shelfThickness,
        [left+supportSize,(planDepth-shelfDepth)/2,shelfHeight],[0,0,0],baseFinish));
    }
    return parts;
  }
  function seatingTables({width,chairWidth=880,suiteGap=120,coffeeTables=0,sideTables=0,tableClearance=400}){
    if(![0,1].includes(coffeeTables)||![0,1,2].includes(sideTables)||
      !Number.isFinite(tableClearance)||tableClearance<0||tableClearance>2000)fail('badGeometry');
    const tables=[];
    const coffeeWidth=Math.min(1100,width);
    if(coffeeTables)tables.push({name:'coffeeTable',x:chairWidth+suiteGap+(width-coffeeWidth)/2,y:-550-tableClearance,width:coffeeWidth,depth:550});
    if(sideTables)tables.push({name:'sideTable',x:(chairWidth-500)/2,y:-460-tableClearance,width:500,depth:460});
    if(sideTables===2)tables.push({name:'sideTable',x:chairWidth+width+2*suiteGap+(chairWidth-500)/2,y:-460-tableClearance,width:500,depth:460});
    return tables;
  }
  function seatingSuite(t,dimensions){
    const {chairWidth=880,suiteGap=120}=dimensions;
    if(!Number.isFinite(chairWidth)||chairWidth<650||chairWidth>1400||
      !Number.isFinite(suiteGap)||suiteGap<0||suiteGap>2000)fail('badGeometry');
    const sofa=seatingAssembly(t,dimensions).pieces;
    const chairArm=Math.min(dimensions.arm,100);
    const chairs=seatingAssembly(t,{...dimensions,width:chairWidth,arm:chairArm,seats:1,
      leftArmRadius:Math.min(dimensions.leftArmRadius??20,chairArm/2),
      rightArmRadius:Math.min(dimensions.rightArmRadius??20,chairArm/2)}).pieces;
    const placements=[{name:'bergere',pieces:chairs,x:0},{name:'sofaAssembly',pieces:sofa,x:chairWidth+suiteGap},
      {name:'bergere',pieces:chairs,x:chairWidth+dimensions.width+2*suiteGap}];
    for(const table of seatingTables(dimensions)){
      placements.push({...table,pieces:occasionalTable(table.name,t,{finish:dimensions.frameFinish,width:table.width})});
    }
    if(placements.reduce((count,unit)=>count+unit.pieces.length,0)>limits.parts)fail('tooLarge');
    let cutX=0;
    return placements.flatMap(({name,pieces,x,y=0},unit)=>{
      const offset=cutX;
      cutX+=Math.max(...pieces.map(part=>part.x+size(part).width))+100;
      return pieces.map(part=>({...part,id:unit+'-'+part.id,name:t(name)+' '+(unit+1)+' · '+part.name,x:part.x+offset,
        pose:{...part.pose,origin:[part.pose.origin[0]+x,part.pose.origin[1]+y,part.pose.origin[2]]}}));
    });
  }
  const sofaSetPresets=Object.freeze(['3321','4321','221','2211','3311','331','321','3211','1']);
  function normalizeSofaSetPreset(value){
    const text=String(value??'').trim().replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
      .replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
    if(!/^[1-4](?:(?:\s*\+\s*|\s+)?[1-4]){0,3}$/.test(text))return null;
    const key=text.replace(/[\s+]/g,'');
    return sofaSetPresets.includes(key)?key:null;
  }
  function modularSofaSet(t,{preset,units,layout='facing',gap=600,seatSupport='plywood'}={}){
    const key=normalizeSofaSetPreset(preset);
    if(!key||!Array.isArray(units)||units.length!==key.length||
       !['line','facing','cornerLeft','cornerRight','horseshoe'].includes(layout)||!Number.isFinite(gap)||gap<0||gap>3000)fail('badGeometry');
    const names=new Set(),rowX=[0,0],parts=[];
    const counts=Array.from(key,Number);
    const firstRow=layout==='horseshoe'?Math.max(1,units.length-2):
      layout==='facing'?Math.max(1,Math.floor(units.length/2)):Math.min(2,units.length);
    const rowWidth=units.slice(0,firstRow).reduce((size,unit,i)=>size+unit.width+(i?gap:0),0);
    let sideRun=0;
    let cutX=0;
    for(const [i,unit] of units.entries()){
      const name=label(unit.name),seats=counts[i],{width,depth,backCushionHeight}=unit;
      if(name.length>80||names.has(name))fail('setNames');
      names.add(name);
      const pieces=seatingAssembly(t,{width,depth,seats,backCushionHeight,seatDepth:depth-150,arm:seats===1?100:150,
        stock:30,rail:150,opening:470,block:100,seatFoam:125,backFoam:100,deckThickness:18,footHeight:100,
        seatSupport:unit.seatSupport??seatSupport}).pieces;
      if(parts.length+pieces.length>limits.parts)fail('tooLarge');
      const opposing=layout==='facing'&&i>=firstRow,row=opposing?1:0;
      let tx=rowX[row],ty=0,turn=0;
      if(opposing){tx+=width;ty=-gap;turn=180;}
      if(i>=firstRow&&['cornerLeft','cornerRight','horseshoe'].includes(layout)){
        const left=layout==='cornerLeft'||layout==='horseshoe'&&i===firstRow;
        const run=layout==='horseshoe'?0:sideRun;
        tx=left?-gap:rowWidth+gap;
        ty=left?-run-width:-run;
        turn=left?90:-90;
        sideRun+=width+gap;
      }
      const cosine=turn===0?1:turn===180?-1:0,sine=turn===90?1:turn===-90?-1:0;
      for(const [partIndex,piece] of pieces.entries()){
        const [x,y,z]=piece.pose.origin,[a,b,c]=piece.pose.rotation;
        const pose={origin:[tx+x*cosine-y*sine,ty+x*sine+y*cosine,z],rotation:[a,b,c+turn]};
        parts.push({...piece,id:'unit-'+i+'-'+piece.id,name:name+' · '+piece.name+' '+(partIndex+1),
          furnitureUnit:{id:'unit-'+i,name,seats},x:cutX+piece.x,pose});
      }
      rowX[row]+=width+gap;cutX+=Math.max(...pieces.map(p=>p.x+size(p).width))+100;
    }
    return parts;
  }
  function nestingTables(t,{tables,layout='nested',thickness=18,gap=100}={}){
    if(!Array.isArray(tables)||tables.length!==3||!['nested','separate'].includes(layout)||
       !Number.isFinite(gap)||gap<0||gap>2000||!Number.isFinite(thickness)||thickness<15||thickness>45)fail('badGeometry');
    const names=new Set(),parts=[];
    let cutX=0,spreadX=0;
    for(const [i,table] of tables.entries()){
      const name=label(table.name),{width,depth,height}=table;
      if(names.has(name)||name.length>80)fail('setNames');names.add(name);
      // Confirm the set can actually nest, even when displaying its opened layout.
      if(i){
        const outer=tables[i-1];
        if(width>outer.width-2*(thickness+1)-2 || height>outer.height-thickness-1 || depth>outer.depth)fail('setFit');
      }
      const boards=occasionalTable('sideTable',t,{width,depth,height,thickness,inset:1,supportSize:thickness,
        shape:'panel',baseStyle:'panels',finish:'american-walnut'});
      const x=layout==='nested'?(tables[0].width-width)/2:spreadX, y=(tables[0].depth-depth)/2;
      boards.forEach((board,k)=>{
        const role=k ? t('tableSide')+' '+k : t('tableSurface');
        parts.push({...board,id:'unit-'+i+'-'+board.id,name:name+' · '+role,
          furnitureUnit:{id:'unit-'+i,name},x:cutX,y:0,
          pose:{...board.pose,origin:[board.pose.origin[0]+x,board.pose.origin[1]+y,board.pose.origin[2]]}});
        cutX+=size(board).width+40;
      });
      spreadX+=width+gap;
    }
    return parts;
  }
  const storagePresets=Object.freeze({
    openBookcase:Object.freeze({width:900,depth:320,height:1800,bays:1,shelves:4}),
    mediaConsole:Object.freeze({width:1600,depth:420,height:520,bays:3,shelves:1}),
    wardrobeCarcass:Object.freeze({width:1500,depth:600,height:2100,bays:2,shelves:1})
  });
  function storageCase(key,t,options){
    const {width,depth,height,bays,shelves,thickness,backThickness,finish}={
      thickness:18,backThickness:6,finish:'plywood',...storagePresets[key],...options
    };
    if(![width,depth,height,thickness,backThickness].every(Number.isFinite)||
      Math.max(width,depth,height)>5000||thickness<6||thickness>60||backThickness<3||backThickness>30||
      !Number.isInteger(bays)||bays<1||bays>6||!Number.isInteger(shelves)||shelves<0||shelves>8||
      !['plywood','oak','turkish-walnut','american-walnut'].includes(finish))fail('badGeometry');
    const bodyDepth=depth-backThickness,insideHeight=height-2*thickness;
    const bayWidth=(width-(bays+1)*thickness)/bays,clearHeight=(insideHeight-shelves*thickness)/(shelves+1);
    if(Math.min(bodyDepth,bayWidth,clearHeight)<40)fail('badGeometry');
    const parts=[];let cutX=0;
    function add(id,label,w,h,gauge,origin,rotation,surface=finish){
      const material=surface==='plywood'?'plywoodStock':surface==='oak'?'caseOak':'material_'+surface;
      parts.push({id,name:t(label),type:'panel',x:cutX,y:0,width:w,height:h,thickness:gauge,quantity:1,
        finish:surface,material:t(material),pose:{origin,rotation}});
      cutX+=w+40;
    }
    add('back','back',width,height,backThickness,[0,depth,0],[90,0,0],'plywood');
    add('bottom','caseBottom',width,bodyDepth,thickness,[0,0,0],[0,0,0]);
    add('top','caseTop',width,bodyDepth,thickness,[0,0,height-thickness],[0,0,0]);
    for(let b=0;b<=bays;b++){
      const x=b*(bayWidth+thickness);
      add('upright-'+b,b===0||b===bays?'side':'caseDivider',bodyDepth,insideHeight,thickness,[x,0,thickness],[90,0,90]);
      if(b<bays)for(let s=1;s<=shelves;s++){
        add('shelf-'+b+'-'+s,'shelfBoard',bayWidth,bodyDepth,thickness,[x+thickness,0,s*(clearHeight+thickness)],[0,0,0]);
      }
    }
    return parts;
  }
  function entryConsole(t,{width=1400,depth=360,height=900}={}){
    const dimensions=[width,depth,height],ranges=[[600,1800],[250,650],[600,1050]];
    if(dimensions.some((v,i)=>!Number.isFinite(v)||v<ranges[i][0]||v>ranges[i][1]))fail('badGeometry');
    const slab=48,supportHeight=height-slab,span=width*.70,band=Math.min(span*.105,supportHeight*.15);
    const bearing=span*.065,supportDepth=depth*.72;
    // Each outer quadrant ends on a level bearing at the floor. Both open tips meet the underside of the slab.
    const quadrant=(right)=>Array.from({length:25},(_,i)=>{
      const a=Math.PI*(right?i+24:i)/48;
      const center=right?(span+bearing)/2:(span-bearing)/2;
      return [center-(span-bearing)/2*Math.cos(a),supportHeight*(1-Math.sin(a))];
    });
    const inner=Array.from({length:49},(_,i)=>{
      const a=Math.PI*i/48;
      return [span/2+(span/2-band)*Math.cos(a),supportHeight-(supportHeight-band)*Math.sin(a)];
    });
    const profile=makeOutline([...quadrant(false),...quadrant(true),...inner]);
    const stock={furnitureUnit:{id:'console',name:t('entryConsole')},material:t('material_turkish-walnut'),finish:'turkish-walnut',quantity:1};
    return [
      validatePart({...stock,id:'console-top',name:t('caseTop'),type:'panel',x:0,y:0,width,height:depth,thickness:slab,
        pose:{origin:[0,0,supportHeight],rotation:[0,0,0]}}),
      validatePart({...stock,id:'console-base',name:t('consoleHorseshoe'),type:'outline',points:profile.points,
        x:width+40,y:0,thickness:supportDepth,fabrication:false,
        pose:{origin:[(width-span)/2,(depth+supportDepth)/2,0],rotation:[90,0,0]}})
    ];
  }
  function wallMirror(t,{width=960,mirrorHeight=1050}={}){
    if(!Number.isFinite(width)||width<400||width>1400||!Number.isFinite(mirrorHeight)||mirrorHeight<350||mirrorHeight>1200)fail('badGeometry');
    const frame=18,front=26,parts=[];
    const unit={id:'mirror',name:t('wallMirror')};
    let cutX=0;
    function add(id,label,points,gauge,glass=false){
      const shape=makeOutline(points);
      parts.push(validatePart({id,name:t(label),type:'outline',points:shape.points,x:cutX,y:0,thickness:gauge,quantity:1,
        furnitureUnit:unit,material:t(glass?'consoleMirror':'material_turkish-walnut'),
        ...(glass?{fabrication:false,finish:'mirror'}:{finish:'turkish-walnut'}),
        pose:{origin:[shape.x,glass?front/2:front,shape.y],rotation:[90,0,0]}}));
      cutX+=size(parts.at(-1)).width+40;
    }
    function arc(start,count,inset){
      return Array.from({length:count},(_,i)=>{
        const angle=(start+i)*Math.PI/32;
        return [width/2+(width/2-inset)*Math.cos(angle),mirrorHeight/2+(mirrorHeight/2-inset)*Math.sin(angle)];
      });
    }
    for(let i=0;i<4;i++){
      add('mirror-rim-'+i,'consoleFrameRail',[...arc(i*16,17,0),...arc(i*16,17,frame).reverse()],front);
    }
    add('mirror-glass','consoleMirror',arc(0,64,frame),4,true);
    return parts;
  }
  function milanoDraft(t,{width=2400,depth=1050,radius=2150}={}){
    width=length(width);depth=length(depth);radius=length(radius);
    const half=width/2;
    if(radius<=half)fail('badGeometry');
    const edge=Math.sqrt(radius**2-half**2),sag=radius-edge;
    if(depth-sag<=620)fail('badGeometry');
    const arc=Array.from({length:49},(_,i)=>{
      const x=width*i/48;
      return [x,Math.sqrt(radius**2-(x-half)**2)-edge];
    });
    function band(id,label,from,to,z,thickness,extra={}){
      const shape=makeOutline([...arc.map(([x,y])=>[x,y+from]),...arc.toReversed().map(([x,y])=>[x,y+to])]);
      return {id,name:t(label),type:'outline',x:shape.x,y:shape.y,points:shape.points,quantity:1,
        pose:{origin:[shape.x,shape.y,z],rotation:[0,0,0]},material:'',thickness,fabrication:false,...extra};
    }
    const back=depth-sag;
    return [
      band('milano-seat','milanoSeat',0,620,259,1,{webbing:{width:70,gap:40,axis:'both',endAllowance:0},
        foamLayers:[{material:'HR38',shape:'part',thickness:140},{material:'Hyper Soft',shape:'part',thickness:30}]}),
      band('milano-base','milanoBase',0,back,50,209,{finish:'oak'}),
      band('milano-back','milanoBack',620,back,260,520,{material:'upholsteredVolume'})
    ].map(validatePart);
  }
  function template(key,t,dimensions) {
    if(key==='entryConsole')return entryConsole(t,dimensions);
    if(key==='wallMirror')return wallMirror(t,dimensions);
    if(key==='milanoDraft')return milanoDraft(t,dimensions);
    if(key==='sofaSet')return modularSofaSet(t,dimensions);
    if(key==='nestingSet')return nestingTables(t,dimensions);
    if(Object.hasOwn(storagePresets,key))return storageCase(key,t,dimensions);
    if(key==='coffeeTable'||key==='sideTable')return occasionalTable(key,t,dimensions);
    if(key==='seatingSuite')return seatingSuite(t,dimensions);
    if(key==='sofaAssembly'||key==='bergere')return seatingAssembly(t,dimensions).pieces;
    const part=(id,name,width,height,x,y,quantity=1)=>({id,name:t(name),type:'panel',width,height,x,y,quantity,material:''});
    if(key==='shelf')return [part('sides','side',280,720,0,0,2),part('shelves','shelfBoard',564,280,340,0,3)];
    if(key==='sofaFrame'){
      const {width,stock,rail,braces,finish,insideDepth}=sofaFramePlan(dimensions);
      return [
        {...part('longRails','sofaFrameRails',width,rail,0,0,2),thickness:stock,finish},
        {...part('endRails','sofaFrameEnds',insideDepth,rail,0,rail+40,2),thickness:stock,finish},
        {...part('braces','sofaFrameBraces',insideDepth,rail,0,2*(rail+40),braces),thickness:stock,finish}
      ];
    }
    if(key==='sofa'){
      const {width=2280,depth=950,arm=240,seatDepth=600,seats=3,gap=0}=dimensions||{};
      const span=width-2*arm;
      const cushionWidth=(span-(seats-1)*gap)/seats;
      if(!Number.isInteger(seats)||seats<1||seats>6||![width,depth,arm,seatDepth,gap].every(Number.isFinite)||width>5000||depth>2000||
        arm<50||gap<0||gap>50||cushionWidth<300||seatDepth<300||depth-seatDepth<80)fail('badGeometry');
      const lowerY=depth+80,armsX=span+80,cushionsX=armsX+depth+80;
      return [
        part('base','sofaBase',span,depth,0,0),
        part('rear','back',span,510,0,lowerY),
        part('arms','sofaArm',depth,arm,armsX,0,2),
        {...part('seatPads','seatPad',cushionWidth,seatDepth,cushionsX,0,seats),type:'rounded',radius:35},
        {...part('backPads','backPad',cushionWidth,460,cushionsX,seatDepth+80,seats),type:'rounded',radius:30}
      ];
    }
    if(key==='desk')return [{...part('top','deskTop',1200,650,0,0),type:'rounded',radius:45},part('ends','side',600,710,1260,0,2)];
    if(key==='cabinet')return [part('sides','side',560,720,0,0,2),part('panels','shelfBoard',764,560,620,0,2),part('back','back',800,720,1444,0)];
    fail('invalidProject');
  }
  const bulge=Math.tan(Math.PI/8);
  function rectVertices(w,h,r=0) {
    if(!r) return [[0,0,0],[w,0,0],[w,h,0],[0,h,0]];
    // A fillet at half the short dimension has adjacent arcs without a straight edge.
    return [[r,0,0],[w-r,0,bulge],[w,r,0],[w,h-r,bulge],[w-r,h,0],[r,h,bulge],[0,h-r,0],[0,r,bulge]]
      .filter((p,i,all)=>{const q=all[(i+1)%all.length];return p[0]!==q[0]||p[1]!==q[1];});
  }
  function dxfLayerTable(layers,firstHandle){
    const values=[0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',5,'2',330,'0',100,'AcDbSymbolTable',70,layers.size];
    for(const [name,color] of layers)values.push(0,'LAYER',5,(firstHandle++).toString(16).toUpperCase(),330,'2',
      100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,name,70,0,62,color,6,'CONTINUOUS');
    values.push(0,'ENDTAB',0,'ENDSEC');return values;
  }
  function exportDxf(project,{firstHandle=256}={}) {
    const p=validateProject(project);if(!p.parts.length)fail('emptyDrawing');
    if(p.parts.some(part=>part.drilling?.length||part.edgeDrilling?.length||part.rearRebate||part.rearGroove))fail('drillingSetups');
    const pairs=[];const put=(...v)=>pairs.push(...v);
    if(!Number.isSafeInteger(firstHandle)||firstHandle<256||firstHandle>0x7fffffff)fail('invalidDxf');
    let next=firstHandle;const handle=()=>(next++).toString(16).toUpperCase(),layers=new Map([['0',7]]);
    // Entity geometry is emitted once per distinct part. Quantities and material
    // assignments are preserved in the editable project, separately from CAD geometry.
    put(0,'SECTION',2,'ENTITIES');
    p.parts.forEach(part=>{
      const owner=handle(),circle=part.type==='circle';
      put(0,circle?'CIRCLE':'LWPOLYLINE',5,owner,100,'AcDbEntity',8,'0');
      if(circle) put(100,'AcDbCircle',10,part.x+part.diameter/2,20,part.y+part.diameter/2,30,0,40,part.diameter/2);
      else {
        const pts=part.type==='outline'?part.points:endCap(part)||rectVertices(part.width,part.height,part.radius);
        put(100,'AcDbPolyline',90,pts.length,70,1);
        for(const [x,y,b] of pts){put(10,x+part.x,20,y+part.y);if(b)put(42,b);}
      }
      for(const hole of part.holes||[]){
        const layer='MARK_HOLE_'+hole.kind.toUpperCase()+'_'+owner;layers.set(layer,3);
        put(0,'CIRCLE',5,handle(),100,'AcDbEntity',8,layer,100,'AcDbCircle',10,part.x+hole.x,20,part.y+hole.y,30,0,40,hole.diameter/2);
      }
    });
    put(0,'ENDSEC',0,'EOF');
    const table=layers.size>1?dxfLayerTable(layers,next):[];
    const header=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,9,'$HANDSEED',5,(next+layers.size).toString(16).toUpperCase(),0,'ENDSEC'];
    return header.concat(table,pairs).join('\r\n')+'\r\n';
  }
  const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  function num(s){if(typeof s!=='string'||!decimal.test(s)||!Number.isFinite(Number(s))) fail('badEntity');return Number(s);}
  function collectDxf(text) {
    if(typeof text!=='string'||text.length>limits.bytes) fail('tooLarge');
    if(text.includes('\x00')||text.startsWith('AutoCAD Binary DXF')) fail('binaryDxf');
    const lines=text.replace(/^\uFEFF/,'').replace(/(?:\r?\n)+$/,'').split(/\r?\n/);
    if(lines.length>250000) fail('tooLarge');
    if(lines.length%2)fail('invalidDxf');
    let section='',unit=null,ended=false,seenEntities=false,entity=null;
    const entities=[];
    for(let i=0;i<lines.length;i+=2){
      const raw=lines[i].trim(),value=lines[i+1].trim();
      if(!/^\d{1,4}$/.test(raw)||ended) fail('invalidDxf');
      const code=Number(raw);
      if(code===0&&value==='SECTION'){
        if(section||lines[i+2]?.trim()!=='2') fail('invalidDxf');
        section=lines[i+3]?.trim();i+=2;
        if(section==='ENTITIES'){if(seenEntities)fail('invalidDxf');seenEntities=true;}
      } else if(code===0&&value==='ENDSEC'){
        if(!section)fail('invalidDxf');section='';entity=null;
      } else if(code===0&&value==='EOF'){
        if(section)fail('invalidDxf');ended=true;
      } else if(section==='HEADER'&&code===9&&value==='$INSUNITS'){
        if(unit!==null||lines[i+2]?.trim()!=='70') fail('invalidDxf');
        unit=num(lines[i+3]?.trim());i+=2;
      } else if(section==='ENTITIES'){
        if(code===0){
          if(entities.length>=limits.parts+limits.totalVertices) fail('tooLarge');
          entity={type:value,groups:[]};entities.push(entity);
        } else if(entity) entity.groups.push([code,value]);
        else if(code!==999)fail('invalidDxf');
      }
    }
    if(!ended||!seenEntities) fail('invalidDxf');
    return {unit,entities};
  }
  function readEntity({type,groups},factor,i) {
    const mm=n=>factor===25.4?n*254/10:factor===304.8?n*3048/10:n*factor;
    const first=(code,fallback)=>{const rows=groups.filter(([c])=>c===code);if(rows.length>1)fail('badEntity');return rows.length?num(rows[0][1]):fallback;};
    if(type!=='CIRCLE'&&type!=='LWPOLYLINE')fail('unsupportedEntity');
    if(first(210,0)!==0||first(220,0)!==0||first(230,1)!==1||first(38,0)!==0||first(39,0)!==0||first(30,0)!==0||first(67,0)!==0)fail('nonPlanar');
    const layer=groups.find(([c])=>c===8)?.[1]||'0';
    const base={id:'d'+(i+1),name:(layer==='0'?type:layer)+' '+(i+1),quantity:1,material:''};
    if(type==='CIRCLE'){
      const r=length(mm(first(40)));
      return validatePart({...base,type:'circle',x:mm(first(10))-r,y:mm(first(20))-r,diameter:2*r});
    }
    const flags=first(70,0);
    if(!Number.isInteger(flags)||flags<0||flags>129||(flags&~129))fail('badEntity');
    if(!(flags&1)) fail('openContour');
    if(groups.some(([c,v])=>[40,41,43].includes(c)&&num(v)!==0)) fail('widePolyline');
    let cur=null;const vertices=[];
    for(const [code,value] of groups){
      if(code===10){cur=[coordinate(mm(num(value))),undefined,0];vertices.push(cur);}
      if(code===20||code===42){
        if(!cur||(code===20&&cur[1]!==undefined)||(code===42&&cur[2]!==0))fail('badEntity');
        if(code===20) cur[1]=coordinate(mm(num(value)));else cur[2]=num(value);
      }
    }
    if(first(90)!==vertices.length||vertices.length<3||vertices.some(v=>v[1]===undefined))fail('badEntity');
    if(vertices.length>limits.vertices)fail('tooLarge');
    const {x,y,width,height}=bounds(vertices);
    const pts=vertices.map(p=>[p[0]-x,p[1]-y,p[2]]);
    if(pts.some(p=>p[2]!==0)){
      if(pts.filter(p=>p[2]!==0).length===2){
        for(const profile of endProfiles){
          const vertical=profile==='dTop'||profile==='dBottom';
          if((vertical?width:height)/2>(vertical?height:width))continue;
          const expected=endCap({profile,width,height});
          if(expected.length===pts.length&&expected.some((_,start)=>pts.every((v,i)=>
            v.every((n,j)=>Math.abs(n-expected[(i+start)%expected.length][j])<1e-8))))
            return validatePart({...base,type:'rounded',profile,x,y,width,height});
        }
      }
      // Recognize exact, axis-aligned circular fillets. Reject other bulges rather
      // than replacing a real arc with a straight chord.
      const arc=pts.find(v=>v[2]!==0),j=pts.indexOf(arc),next=pts[(j+1)%pts.length];
      const radius=Math.abs(next[0]-arc[0]);
      const expected=rectVertices(width,height,radius);
      const match=expected.length===pts.length&&expected.some((_,offset)=>pts.every((v,k)=>{
        const a=expected[(k+offset)%pts.length];return v.every((n,m)=>Math.abs(a[m]-n)<1e-8);
      }));
      if(!match||!radius)fail('unsupportedCurve');
      const capsule=Math.abs(2*radius-Math.min(width,height))<1e-8;
      return validatePart({...base,type:'rounded',x,y,width,height,radius,...(capsule?{profile:'capsule'}:{})});
    }
    const shape=makeOutline(vertices.map(p=>p.slice(0,2)));
    if(pts.length===4&&pts.every((p,i)=>{
      const q=pts[(i+1)%4];return (p[0]===0||p[0]===width)&&(p[1]===0||p[1]===height)&&(p[0]===q[0]||p[1]===q[1]);
    }))return validatePart({...base,type:'panel',x,y,width,height});
    return validatePart({...base,...shape});
  }
  function importDxf(text,options={}) {
    const bad=(code,unit=null)=>({ok:false,unit,issues:[{code}],parts:[]});
    let doc;try{doc=collectDxf(text);}catch(e){return bad(e.message);}
    const unit=doc.unit || options.unit;
    if(!unit)return bad('chooseUnits');
    if(!unitFactors.has(unit))return bad('unsupportedUnits',unit);
    if(!doc.entities.length)return bad('emptyDrawing',unit);
    const issues=[],parts=[],owners=new Map(),bores=[];let points=0;
    const holeLayer=/^MARK_HOLE_(DRILL|DOWEL|BOLT)_([0-9A-F]{1,16})$/i;
    // Machine-face operations are not independent parts. Reject the complete
    // drawing rather than importing a pocket as a panel or a blind bore as a disc.
    const setupLayer=/^(?:(?:BLUM|MINIFIX)_(?:TOP|BOTTOM)_D|MESAN_(?:TOP|BOTTOM)_D\d|(?:GROOVE|REBATE)_(?:TOP|BOTTOM)_W\d)/i;
    doc.entities.forEach((entity,i)=>{
      try{
        const layer=entity.groups.find(([code])=>code===8)?.[1]||'0';
        if(setupLayer.test(layer))fail('drillingSetups');
        const p=readEntity(entity,unitFactors.get(unit),i);
        const bore=holeLayer.exec(layer);
        if(bore){
          if(p.type!=='circle')fail('badEntity');
          bores.push({p,owner:bore[2].toUpperCase(),kind:bore[1].toLowerCase()});points++;
        }else{
          if(parts.length>=limits.parts)fail('tooLarge');
          const handle=entity.groups.find(([code])=>code===5)?.[1].toUpperCase();
          if(handle)owners.set(handle,owners.has(handle)?null:p);
          parts.push(p);points+=p.points?.length||0;
        }
        if(points>limits.totalVertices)fail('tooLarge');
      }catch(e){issues.push({code:e.message,entity:entity.type.slice(0,32),index:i+1});}
    });
    if(!issues.length)try{
      for(const {p,owner,kind} of bores){
        const part=owners.get(owner);
        if(!part)fail('badEntity');
        const holes=part.holes??=[];if(holes.length>=maxPartHoles)fail('tooLarge');
        holes.push({x:p.x+p.diameter/2-part.x,y:p.y+p.diameter/2-part.y,diameter:p.diameter,kind});
      }
      for(const part of parts)if(part.holes)part.holes=validateHoles(part,part.holes);
    }catch(e){issues.push({code:e.message});}
    return {ok:issues.length===0,unit,issues,parts:issues.length?[]:parts};
  }
  return Object.freeze({limits,emptyProject,validateProject,validatePart,isMirrorGlass,webbingCuts,webbingLayout,endCap,partVertices,assemblyXRange,makeOutline,constrainedEndpoint,editSketchEdge,editSketchCorner,boardCorners,setBoardCorners,size,area,summary,linearPattern,template,storagePresets,sofaSetPresets,normalizeSofaSetPreset,suggestSeatingDimensions,suggestTableDimensions,tableCommand,tableSupportBounds,seatingTables,sofaFramePlan,seatingAssembly,scopeKey,parseProject,exportProject,importDxf,exportDxf,dxfLayerTable});
});
