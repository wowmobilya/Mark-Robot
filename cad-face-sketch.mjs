// Orthographic camera; yaw and pitch are expressed in radians.
export function projectPoint([x, y, z], {yaw, pitch}) {
  const right = x * Math.cos(yaw) - y * Math.sin(yaw);
  const forward = x * Math.sin(yaw) + y * Math.cos(yaw);
  return [right * Math.sqrt(1.5), forward * Math.sin(pitch) * Math.SQRT2 - z * Math.cos(pitch) * 2 / Math.sqrt(3)];
}

function bounds(vertices) {
  const xs = vertices.map(p => p[0]), ys = vertices.map(p => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function localPoint(id, [u, v], vertices, depth, box) {
  if (id === 'top' || id === 'bottom') {
    const [x, y, maxX, maxY] = box;
    return [x + u * (maxX - x), y + v * (maxY - y), id === 'top' ? depth : 0];
  }
  const i = Number(id.slice(5)), a = vertices[i], b = vertices[(i + 1) % vertices.length];
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, v * depth];
}

export function projectSketch(id, uv, vertices, depth, camera) {
  return projectPoint(localPoint(id, uv, vertices, depth, bounds(vertices)), camera);
}

export function projectOnFace({origin,du,dv},[u,v]) {
  return [origin[0]+u*du[0]+v*dv[0], origin[1]+u*du[1]+v*dv[1]];
}

export function sketchWorldPoints(sketch, vertices, depth) {
  const box = bounds(vertices);
  return sketch.points.map(uv => localPoint(sketch.face, uv, vertices, depth, box));
}

const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const epsilon = 1e-9;
function contains(poly, p) {
  let inside = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i+1)%poly.length], d = sub(b,a), q = sub(p,a);
    if (Math.abs(cross(d,q)) < epsilon && q[0]*(p[0]-b[0])+q[1]*(p[1]-b[1]) <= epsilon) return true;
    if ((a[1]>p[1]) !== (b[1]>p[1]) && p[0] < a[0] + (p[1]-a[1])*d[0]/d[1]) inside = !inside;
  }
  return inside;
}

export function faceContainsSegment(face, a, b) {
  const poly = face.uv;
  if (!contains(poly,a) || !contains(poly,b)) return false;
  const d = sub(b,a), stops = [0,1];
  const length2 = d[0]**2 + d[1]**2;
  if (!length2) return true;
  for (let i=0;i<poly.length;i++) {
    const v = poly[i], edge = sub(poly[(i+1)%poly.length],v), offset = sub(v,a);
    const det = cross(d,edge);
    if (Math.abs(det)<epsilon) {
      if (Math.abs(cross(offset,d))<epsilon) stops.push(Math.min(1,Math.max(0,(offset[0]*d[0]+offset[1]*d[1])/length2)));
      continue;
    }
    const t = cross(offset,edge)/det, s = cross(offset,d)/det;
    if(t>0 && t<1 && s>=-epsilon && s<=1+epsilon) stops.push(t);
  }
  stops.sort((a,b)=>a-b);
  return stops.slice(1).every((t,i)=>{
    const mid=(t+stops[i])/2;
    return contains(poly,[a[0]+d[0]*mid,a[1]+d[1]*mid]);
  });
}

// The outline and depth stay fixed while the camera moves. Compile the
// vertex bases and edge normals once; orbiting only reprojects visible faces.
export function compileFaceMesh(vertices,depth) {
  const box=bounds(vertices),w=box[2]-box[0],h=box[3]-box[1];
  const cap=vertices.map(([x,y])=>[(x-box[0])/w,(y-box[1])/h]);
  const square=[[0,0],[1,0],[1,1],[0,1]];
  const winding=Math.sign(vertices.reduce((sum,a,i)=>sum+cross(a,vertices[(i+1)%vertices.length]),0));
  function makeFace(id,uv,origin,u,v){
    const center=uv.reduce(([x,y],[px,py])=>[x+px,y+py],[0,0]).map(n=>n/uv.length);
    return {id,uv,origin,u,v,center};
  }
  const walls=vertices.map((a,i)=>{
    const [dx,dy]=sub(vertices[(i+1)%vertices.length],a);
    return {nx:winding*dy,ny:-winding*dx,face:makeFace('side:'+i,square,[...a,0],[dx,dy,0],[0,0,depth])};
  });
  const top=makeFace('top',cap,[box[0],box[1],depth],[w,0,0],[0,h,0]);
  const bottom=makeFace('bottom',cap,[box[0],box[1],0],[w,0,0],[0,h,0]);
  return function project(camera){
    const sy=Math.sin(camera.yaw),cy=Math.cos(camera.yaw),sp=Math.sin(camera.pitch),cp=Math.cos(camera.pitch);
    const xScale=Math.sqrt(1.5),zScale=2/Math.sqrt(3),faces=[];
    const screen=([x,y,z])=>[(x*cy-y*sy)*xScale,(x*sy+y*cy)*sp*Math.SQRT2-z*cp*zScale];
    const near=([x,y,z])=>(x*sy+y*cy)*cp*Math.SQRT2+z*sp*zScale;
    function append(mesh){
      const origin=screen(mesh.origin),du=screen(mesh.u),dv=screen(mesh.v),determinant=cross(du,dv);
      if(Math.abs(determinant)<1e-12)return;
      const distance=near(mesh.origin),depthU=near(mesh.u),depthV=near(mesh.v);
      const depthAt=([u,v])=>distance+u*depthU+v*depthV;
      const face={id:mesh.id,uv:mesh.uv,origin,du,dv,determinant,depthAt,weight:depthAt(mesh.center)};
      face.screen=mesh.uv.map(uv=>projectOnFace(face,uv));faces.push(face);
    }
    for(const wall of walls)if((wall.nx*sy+wall.ny*cy)*cp>1e-12)append(wall.face);
    faces.sort((a,b)=>a.weight-b.weight);
    if(Math.abs(sp)>epsilon)append(sp>0?top:bottom);
    return faces;
  };
}

export function buildFaces(vertices,depth,camera){
  return compileFaceMesh(vertices,depth)(camera);
}

// Project all cutters in a common coordinate system while retaining face ownership.
export function projectScene(pieces,camera) {
  const faces=pieces.flatMap(piece=>piece.project(camera).map(face=>({...face,piece})));
  if(pieces.length>1)faces.sort((a,b)=>a.weight-b.weight);
  return faces;
}

export function pickFace(faces, screenPoint) {
  let hit=null, nearest=-Infinity;
  for (const f of faces) {
    const d=sub(screenPoint,f.origin);
    const uv=[cross(d,f.dv)/f.determinant,cross(f.du,d)/f.determinant];
    if(!contains(f.uv,uv)) continue;
    const distance=f.depthAt(uv);
    if(distance<nearest-epsilon) continue;
    nearest=distance;
    hit={face:f.id,...(f.piece?{piece:f.piece}:{}),uv:uv.map(n=>Math.min(1,Math.max(0,n)))};
  }
  return hit;
}
