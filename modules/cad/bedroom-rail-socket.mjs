import earcut from '../../vendor/earcut/earcut.mjs';

// MESAN 105-51-04 and its matching 105-52-01 oval rail, dimensions in mm.
// The extra millimetre at each rail end is an assembly allowance in this design.
export const ovalRail=Object.freeze({
  tube:'105-52-01',socket:'105-51-04',width:15,height:30,plate:3,reach:12.5,
  socketHeight:43,holePitch:32,endClearance:1,
  drawing:'https://www.mesan.com.tr/upload/product/pdf/product_pdf_15x30mmovalboruicinmetalikidelikliflans03122025021602.pdf',
  tubeSource:'https://mesan.com.tr/Products/Detail?culture=tr&id=226'
});

export function wardrobeRailSockets(parts){
  const sockets=new Map();
  const byId=new Map(parts.map(part=>[part.id,part]));
  for(const rail of parts){
    const match=/^(wing-)?bay-(\d+)-(?:upper-)?rail$/.exec(rail.id);
    if(!match)continue;
    const bay=Number(match[2]),prefix=match[1]||'';
    const [,front,z]=(rail.wardrobeLocalPose??rail.pose).origin;
    for(const [index,face] of [[bay,'top'],[bay+1,'bottom']]){
      const panel=byId.get(prefix+'upright-'+index);
      if(!panel)continue;
      const [,panelFront,panelBottom]=(panel.wardrobeLocalPose??panel.pose).origin;
      if(!sockets.has(panel.id))sockets.set(panel.id,[]);
      sockets.get(panel.id).push({face,x:front+rail.width/2-panelFront,y:z-1-panelBottom});
    }
  }
  return sockets;
}

// Generate the local surface once. The pocket is open at the top, with a
// tapered lip around the lower half of the oval. Z is measured into the bay.
function buildSocketFaces(){
  const faces=[];
  const arc=(cx,cy,r,a,b,n)=>Array.from({length:n+1},(_,i)=>{
    const t=a+(b-a)*i/n;
    return [cx+r*Math.cos(t),cy+r*Math.sin(t)];
  });
  const outer=[...arc(0,8.5,8.5,Math.PI,2*Math.PI,18),[8.5,21],[6,30],
    ...arc(0,37.5,5.5,0,Math.PI,16),[-6,30],[-8.5,21]];
  const holes=[5.5,15.5,37.5].map(y=>arc(0,y,2,0,2*Math.PI,16).slice(0,-1));
  const outline=[outer,...holes].flat();
  const cuts=holes.map((_,i)=>outer.length+i*16);
  const triangles=earcut(outline.flat(),cuts);
  for(let i=0;i<triangles.length;i+=3){
    const tri=triangles.slice(i,i+3).map(index=>outline[index]);
    faces.push(tri.map(p=>[...p,ovalRail.plate]),tri.slice().reverse().map(p=>[...p,0]));
  }
  for(const ring of [outer,...holes.map(r=>r.slice().reverse())]){
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      faces.push([[...a,0],[...b,0],[...b,ovalRail.plate],[...a,ovalRail.plate]]);
    }
  }
  const lip=(r)=>[[-r,22],...arc(0,8.5,r,Math.PI,2*Math.PI,18),[r,22]];
  const a=lip(8.5),b=lip(7.5);
  const depth=y=>ovalRail.reach-Math.max(0,y-15)*.68;
  for(let i=0;i<a.length-1;i++){
    const j=i+1;
    faces.push([[...a[i],3],[...a[j],3],[...a[j],depth(a[j][1])],[...a[i],depth(a[i][1])]],
      [[...b[j],3],[...b[i],3],[...b[i],depth(b[i][1])],[...b[j],depth(b[j][1])]],
      [[...a[i],depth(a[i][1])],[...a[j],depth(a[j][1])],[...b[j],depth(b[j][1])],[...b[i],depth(b[i][1])]]);
  }
  for(const i of [0,a.length-1]){
    const end=[[...a[i],3],[...a[i],depth(a[i][1])],[...b[i],depth(b[i][1])],[...b[i],3]];
    faces.push(i===0?end:end.reverse());
  }
  return faces;
}
export const socketFaces=buildSocketFaces();
