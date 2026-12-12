// Swept upholstery shared by the physical-material viewer and catalogue
// renderer. Sections follow the paired rails of the CAD outline. Positions
// are local millimetres (before partPose), UVs use a one-metre repeat.
// A spherical scatter cushion with a shallow equatorial piping crease.
function ballMesh(diameter){
  const r=diameter/2,positions=[],normals=[],indices=[],uv=[];
  const sides=36,rings=24;
  for(let j=0;j<=rings;j++){
    const a=Math.PI*(j/rings-.5),z=Math.sin(a),ring=Math.cos(a)*(j===rings/2?.982:1);
    for(let k=0;k<=sides;k++){
      const b=2*Math.PI*k/sides,x=Math.cos(b),y=Math.sin(b);
      positions.push(r*(1+x*ring),r*(1+y*ring),r*(1+z));
      normals.push(x*Math.cos(a),y*Math.cos(a),z);
      uv.push(2*Math.PI*r*k/sides*.001,Math.PI*r*j/rings*.001);
      if(j<rings&&k<sides){
        const i=j*(sides+1)+k;
        if(j>0)indices.push(i,i+1,i+sides+1);
        if(j<rings-1)indices.push(i+1,i+sides+2,i+sides+1);
      }
    }
  }
  return {positions,indices,normals,uv};
}

export function sculptMesh(p){
  if(p.type==='outline'&&p.id?.endsWith('-throw-2'))return ballMesh(p.thickness);
  const kind=p.id?.match(/-skin-(seat|roll|ring)(?:-|$)/)?.[1];
  if(!kind||p.type!=='outline')return null;
  const seat=kind==='seat',ring=kind==='ring',half=p.points.length/2,H=p.thickness/2;
  if(half<2||!Number.isInteger(half)||!(H>0))return null;
  const elegant=Number.isInteger(p.channels)&&p.channels>=0&&p.channels<=17;
  let length=0,minimum=Infinity;
  const rails=[];
  for(let i=0;i<half;i++){
    const [a,b]=p.points[i],[c,d]=p.points.at(-1-i);
    const x=(a+c)/2,y=(b+d)/2,w=Math.hypot(c-a,d-b)/2;
    const prev=rails.at(-1);
    if(prev)length+=elegant&&seat?x-prev.x:Math.hypot(x-prev.x,y-prev.y);
    rails.push({x,y,dx:(c-a)/2,dy:(d-b)/2,s:length});
    minimum=Math.min(minimum,w);
  }
  if(!(length>0&&minimum>0))return null;
  const positions=[],indices=[],normals=[],uv=[];
  // Tufting is continuous around the front and over the crown. The spacing
  // follows the sweep, so the returns receive the same quilting as the back.
  const channels=elegant?p.channels:0;
  const pitch=channels?length/channels:0;
  const edge=elegant?Math.min(H*.88,minimum*.94,length*.17,pitch?pitch*.47:Infinity):
    Math.min(seat?60:4,H*.46,minimum*.43,length*.23);
  const r=Math.min(.49*length,1.25,minimum*.05,H*.05);
  const lip=Math.min(10,H*.35,minimum*.35);
  // Rings are real hollow, radiused metal rims, allowing the upholstered
  // faces at the two ends of the arm to remain visible.
  const loops=[];
  if(ring){
    for(let i=0;i<4;i++)for(let j=0;j<=4;j++){
      const a=Math.PI*.5*(i+j/4);
      loops.push([i===1||i===2?r+r*Math.cos(a):length-r+r*Math.cos(a),
        i<2?lip-r+r*Math.sin(a):r+r*Math.sin(a)]);
    }
    // Traverse the outside from the start to the end of the sweep.
  }else{
    const end=Array.from({length:9},(_,i)=>{
      const a=Math.PI*.5*i/8;
      return [edge*(1-Math.cos(a)),edge*(1-Math.sin(a))];
    });
    loops.push(...end);
    for(const {s} of rails)if(s>edge+.1&&s<length-edge-.1)loops.push([s,0]);
    loops.push(...end.reverse().map(([s,b])=>[length-s,b]));
    if(channels){
      for(let n=1;n<channels;n++){
        for(const f of [-.5,-.35,-.2,-.093,-.034,-.01,0,.01,.034,.093,.2,.35,.5]){
          const s=(n+f)*pitch;
          if(s>edge&&s<length-edge)loops.push([s,0]);
        }
      }
      loops.sort(([a],[b])=>a-b);
      for(let i=loops.length-1;i>0;i--)if(loops[i][0]-loops[i-1][0]<.02)loops.splice(i,1);
    }
  }
  let count=0;
  for(const [s,inset] of loops){
    let i=1;
    while(i<half-1&&rails[i].s<s)i++;
    const a=rails[i-1],b=rails[i],t=(s-a.s)/(b.s-a.s||1);
    const at=k=>a[k]+(b[k]-a[k])*t;
    const x=at('x'),y=at('y'),dx=at('dx'),dy=at('dy'),width=Math.hypot(dx,dy);
    const seam=channels&&s>=pitch/2&&s<=length-pitch/2?
      Math.min(32,H*.19,minimum*.32,pitch*.135)*(1-Math.abs(Math.sin(Math.PI*s/pitch))**.5):0;
    const w=width-inset-seam,h=H-inset;
    const radius=elegant?Math.min(w,h)*(seat?.92:.95):seat?Math.min(w*.91,h*.91,Math.max(8,H*.39-inset*.7)):Math.min(w,h)*.995;
    const row=positions.length/3;
    let arc=0;
    function add(v,z){
      if(seam)z-=seam*z/H*(seat?Math.max(0,z/H):1);
      if(seat){
        const rise=Math.min(11,H*.085)*((v/width)**2+.65*(2*s/length-1)**4);
        z-=rise*Math.max(0,z/H)**2;
      }
      const point=[x+dx*v/width,y+dy*v/width,H+z];
      if(positions.length>row*3)arc+=Math.hypot(...point.map((q,j)=>q-positions.at(j-3)));
      positions.push(...point);
      uv.push(s*.001,arc*.001);
    }
    for(let q=0;q<4;q++){
      const u=q===1||q===2?-1:1,v=q<2?1:-1;
      const steps=seat?9:14;
      for(let j=0;j<=steps;j++){
        const angle=(q+j/steps)*Math.PI/2;
        add(u*(w-radius)+radius*Math.cos(angle),v*(h-radius)+radius*Math.sin(angle));
      }
      if(seat&&q%2===0)for(let j=1;j<18;j++)add(u*(w-radius)*(1-j/9),v*h);
    }
    count=positions.length/3-row;
  }
  const rows=loops.length;
  const unit=vector=>{
    const length=Math.hypot(...vector)||1;
    return vector.map(x=>x/length);
  };
  const difference=(a,b)=>unit([0,1,2].map(k=>positions[3*a+k]-positions[3*b+k]));
  for(let i=0;i<rows;i++)for(let j=0;j<count;j++){
    const k=i*count+j,next=i*count+(j+1)%count;
    const delta=i===rows-1?(1-rows)*count:count;
    if(i<rows-1||ring)indices.push(k,next,k+delta,next,next+delta,k+delta);
    const around=difference(next,i*count+(j+count-1)%count);
    const across=difference(k+(i===rows-1&&!ring?0:delta),k-(i?count:ring?(1-rows)*count:0));
    normals.push(...unit(around.map((_,a)=>around[(a+1)%3]*across[(a+2)%3]-around[(a+2)%3]*across[(a+1)%3])));
  }
  if(!ring)for(const last of [false,true]){
    const {x,y,dx,dy}=rails.at(last?-1:0),sign=last?1:-1;
    const normal=unit([dy*sign,-dx*sign,0]),start=last?(rows-1)*count:0;
    const centre=positions.length/3;
    positions.push(x,y,H);normals.push(...normal);uv.push(0,0);
    for(let i=0;i<count;i++){
      const j=3*(i+start),k=centre+1+i,next=centre+1+(i+1)%count;
      positions.push(positions[j],positions[j+1],positions[j+2]);
      normals.push(...normal);
      uv.push(((positions[j]-x)*dx+(positions[j+1]-y)*dy)/Math.hypot(dx,dy)*.001,(positions[j+2]-H)*.001);
      if(last)indices.push(centre,k,next);else indices.push(centre,next,k);
    }
  }
  return {positions,indices,normals,uv};
}
