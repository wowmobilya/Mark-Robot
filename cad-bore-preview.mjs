import earcut from './vendor/earcut/earcut.mjs';

// All construction takes place in panel-local CAD millimetres. Surface frames use
// U × V = outward normal so the same triangulation works on all six surfaces.
const sides=32,epsilon=1e-7;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const difference=(a,b)=>a.map((n,i)=>n-b[i]);
const moved=(a,b,d)=>a.map((n,i)=>n+b[i]*d);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const plane=(n,p)=>({n,d:dot(n,p)});
const project=(face,p)=>[dot(difference(p,face.origin),face.u),dot(difference(p,face.origin),face.v)];
const bounds=points=>[0,1,2].map(i=>points.reduce(([min,max],p)=>[Math.min(min,p[i]),Math.max(max,p[i])],[Infinity,-Infinity]));
const intersects=(a,b)=>a.every(([min,max],i)=>min<b[i][1]+epsilon&&max>b[i][0]-epsilon);

function cavity(face,op,through){
  const radius=op.diameter/2,entry=op.entry,axis=face.normal.map(n=>-n);
  const rim=[],floor=[],planes=[plane(face.normal,entry),plane(axis,moved(entry,axis,op.depth))];
  for(let i=0;i<sides;i++){
    const angle=i*Math.PI*2/sides;
    const p=moved(moved(entry,face.u,Math.cos(angle)*radius),face.v,Math.sin(angle)*radius);
    rim.push(p);floor.push(moved(p,axis,op.depth));
  }
  const walls=rim.map((p,i)=>{
    const q=rim[(i+1)%sides],out=cross(difference(q,p),face.normal);
    const unit=out.map(v=>v/Math.hypot(...out));
    planes.push(plane(unit,p));
    return {polygon:[p,q,floor[(i+1)%sides],floor[i]],normal:unit.map(n=>-n)};
  });
  return {rim,floor,entry,through,face,planes,walls,bounds:bounds([...rim,...floor])};
}

// Split a convex facet by each plane of another drill volume. The portion
// inside every plane is air, e.g. the end of a stud passage inside a cam cup.
function outsideVolume(polygon,volume){
  let rest=polygon;
  const visible=[];
  for(const {n,d} of volume.planes){
    const distances=rest.map(p=>dot(n,p)-d);
    if(distances.every(value=>value<=epsilon))continue;
    if(distances.every(value=>value>=-epsilon))return [...visible,rest];
    const inside=[],outside=[];
    for(let i=0;i<rest.length;i++){
      const j=(i+1)%rest.length,p=rest[i],q=rest[j],a=distances[i],b=distances[j];
      if(a<=epsilon)inside.push(p);
      if(a>=-epsilon)outside.push(p);
      if((a>epsilon&&b< -epsilon)||(a< -epsilon&&b>epsilon)){
        const t=a/(a-b),point=p.map((v,k)=>v+(q[k]-v)*t);
        inside.push(point);outside.push(point);
      }
    }
    if(outside.length>=3)visible.push(outside);
    if(inside.length<3)return visible;
    rest=inside;
  }
  return visible;
}

export function buildDrilledPanel(points,thickness,holes,blind,edges,tile){
  const positions=[],uv=[],normals=[],indices=[],groups=[];
  function vertex(p,normal,texture){
    const [x,y,z]=p;
    positions.push(x/1000,z/1000,-y/1000);normals.push(normal[0],normal[2],-normal[1]);
    uv.push(texture[0]/tile[0],texture[1]/tile[1]);
    return positions.length/3-1;
  }
  function face(name,outline,u,v){
    return {name,outline,u,v,origin:outline[0],normal:cross(u,v),rings:[]};
  }
  const low=points.map(([x,y])=>[x,y,0]),high=points.map(([x,y])=>[x,y,thickness]);
  const bottom=face('bottom',low,[1,0,0],[0,-1,0]),top=face('top',high,[1,0,0],[0,1,0]);
  const sideFaces=low.map((a,i)=>{
    const j=(i+1)%points.length,b=low[j],ab=difference(b,a),length=Math.hypot(...ab);
    return {...face('side:'+i,[a,b,high[j],high[i]],ab.map(n=>n/length),[0,0,1]),length};
  });
  // Door pulls, hinges, glass and existing paint transforms refer to these eight
  // corner positions. Preserve their indices regardless of added bore vertices.
  for(const surface of [bottom,top]){
    surface.corners=surface.outline.map(p=>vertex(p,surface.normal,[p[0],p[1]]));
  }
  const cuts=[];
  function add(surface,op,through=false){
    if(!(op.diameter>0&&op.depth>0)||!op.entry.every(Number.isFinite))return;
    const cut=cavity(surface,op,through);
    cuts.push(cut);surface.rings.push(cut.rim);
    if(through)bottom.rings.push(cut.floor);
  }
  for(const op of holes)add(top,{...op,entry:[op.x,op.y,thickness],depth:thickness},true);
  for(const op of blind){
    const surface=op.face==='bottom'?bottom:top;
    add(surface,{...op,entry:[op.x,op.y,surface.origin[2]]});
  }
  for(const op of edges){
    const surface=sideFaces.find(s=>{
      if(dot(s.normal,op.axis)>-1+epsilon||Math.abs(dot(s.normal,difference(op.entry,s.origin)))>epsilon)return false;
      const [s0,z]=project(s,op.entry),r=op.diameter/2;
      return s0>=r-epsilon&&s0<=s.length-r+epsilon&&z>=r-epsilon&&z<=thickness-r+epsilon;
    });
    if(surface)add(surface,op);
  }
  for(const surface of [bottom,top,...sideFaces]){
    const rings=[surface.outline,...surface.rings],planePoints=[],ids=[],starts=[];
    for(const [r,ring] of rings.entries()){
      if(r)starts.push(ids.length);
      for(const [i,p] of ring.entries()){
        const xy=project(surface,p);
        planePoints.push(...xy);
        ids.push(!r&&surface.corners?surface.corners[i]:vertex(p,surface.normal,surface===top||surface===bottom?p:xy));
      }
    }
    const start=indices.length;
    for(const id of earcut(planePoints,starts))indices.push(ids[id]);
    groups.push({face:surface.name,start,count:indices.length-start});
  }
  const start=indices.length;
  for(const cut of cuts){
    const overlaps=cuts.filter(other=>other!==cut&&intersects(cut.bounds,other.bounds));
    const facets=cut.through?cut.walls:[...cut.walls,{polygon:cut.floor,normal:cut.face.normal}];
    for(const {polygon,normal} of facets){
      let pieces=[polygon];
      for(const other of overlaps){
        if(intersects(bounds(polygon),other.bounds))pieces=pieces.flatMap(p=>outsideVolume(p,other));
      }
      for(const piece of pieces){
        const ids=piece.map(p=>vertex(p,normal,project(cut.face,p)));
        for(let i=1;i<ids.length-1;i++)indices.push(ids[0],ids[i],ids[i+1]);
      }
    }
  }
  groups.push({face:'bore',start,count:indices.length-start});
  return {positions,uv,normals,indices,groups};
}
