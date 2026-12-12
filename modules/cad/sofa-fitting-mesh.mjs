import earcut from '../../vendor/earcut/earcut.mjs';

// Preview only. Original silhouettes interpreted from Doctor Sofa's public
// reference photos (product_id 287–378, category 478). Numbers describe
// display envelopes in mm, NOT measured sizes, tooling or bolt patterns.
// Keep independent from the manufacturing model and drilling data.
const sizes=[
  [1450,215,930],[510,320,480],[540,335,520],[460,290,170],[545,165,600], // 287
  [117,124,23],[91,167,30],[41,170,16],[39,158,28],[198,48,80], // 292
  [51,245,51],[138,104,52],[148,67,45],[40,83,39],[55,179,42],
  [100,120,119],[220,175,55],[240,160,58],[240,168,57],[94,225,50], // 302
  [62,230,46],[42,225,43],[49,238,44],[106,134,35],[53,190,23],
  [42,184,21],[167,56,14],[170,22,170],[170,33,170],[255,27,255], // 312
  [215,19,220],[195,120,210],[86,148,40],[42,172,16],[104,50,50],
  [284,134,62],[93,52,82],[118,32,110],[58,125,74],[62,139,74], // 322
  [67,169,83],[312,130,98],[349,144,102],[310,52,325],[395,186,129],
  [355,151,117],[193,160,195],[330,133,82],[34,117,141],[39,100,148], // 332
  [148,93,149],[72,185,92],[391,143,292],[455,152,122],[464,206,254],
  [310,360,90],[82,22,38],[63,7,42],[89,4,44],[119,18,52], // 342
  [105,24,45],[106,18,49],[141,17,48],[41,9,88],[95,70,95],
  [49,164,181],[53,190,95],[178,9,170],[228,65,28],[217,68,46], // 352
  [131,99,39],[83,50,83],[83,18,83],[89,16,89],[145,83,25],
  [295,450,104],[65,161,65],[55,160,115],[508,41,508],[559,286,559], // 362
  [270,160,26],[54,160,125],[552,209,552],[275,63,53],[247,330,247],
  [511,222,537],[560,186,599],[32,3,32],[279,9,13],[24,21,9], // 372
  [27,19,29],[240,48,115]
];
export function fittingSize(id){
  const size=sizes[Number(id)-287];
  if(!size)throw new RangeError('Unknown Doctor Sofa product');
  return [...size];
}

const sides=[-1,1], tau=2*Math.PI;
const dark='#33373d',black='#171a20',silver='#b6bec3',zinc='#8997a2',gold='#b19060',poly='#23252a',light='#ede8de';
const add=(a,b,s=1)=>a.map((v,k)=>v+b[k]*s);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const unit=a=>a.map(v=>v/Math.hypot(...a));
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const circle=(n,r,x=0,y=0)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(tau*i/n),y+r*Math.sin(tau*i/n)]);
const corners=(w,h,r)=>sides.flatMap(x=>sides.map(y=>[x*w*.35,y*h*.35,r]));

// Batch by finish. Positions are normalized as a unit box at the origin,
// Y up and +Z toward the sitter. Each result owns its transferable arrays.
export function fittingMesh(productId){
  const id=Number(productId),[w,h,d]=fittingSize(id),batches=new Map();
  function batch(color){
    if(!batches.has(color)){
      const matte=[poly,light,'#8e5933','#8b3824','#53c3cd'].includes(color);
      batches.set(color,{color,metallic:matte?.06:.79,roughness:matte?.56:.33,positions:[],normals:[],indices:[]});
    }
    return batches.get(color);
  }
  function quad(m,a,b,c,d,n1,n2){
    const n=n1||unit(cross(add(b,a,-1),add(c,a,-1))),k=m.positions.length/3;
    m.positions.push(...a,...b,...c,...d);
    m.normals.push(...n,...(n2||n),...(n2||n),...n);
    m.indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  function beam(c,a,b,width,thick=width,face=Z){
    const m=batch(c),axis=unit(add(b,a,-1));
    const u=unit(cross(axis,Math.hypot(...cross(axis,face))<.001?X:face)),v=cross(axis,u);
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(add(p,u,width*i/2),v,thick*j/2));
    const p=ring(a),q=ring(b);
    quad(m,...q);quad(m,...p.slice().reverse());
    p.forEach((a,i)=>quad(m,a,p[(i+1)%4],q[(i+1)%4],q[i]));
  }
  const box=(c,x,y,z,a,b,e)=>beam(c,[x,y-b/2,z],[x,y+b/2,z],a,e);
  function tube(c,a,b,r,inner=0,n=12){
    const m=batch(c),axis=unit(add(b,a,-1)),u=unit(cross(axis,Math.abs(axis[2])>.95?X:Z)),v=cross(axis,u);
    const radial=circle(n,1).map(([x,y])=>add(add([0,0,0],u,x),v,y));
    for(let i=0;i<n;i++){
      const p=radial[i],q=radial[(i+1)%n];
      quad(m,add(a,p,r),add(a,q,r),add(b,q,r),add(b,p,r),p,q);
      if(inner){
        quad(m,add(a,q,inner),add(a,p,inner),add(b,p,inner),add(b,q,inner),q.map(x=>-x),p.map(x=>-x));
        quad(m,add(b,p,r),add(b,q,r),add(b,q,inner),add(b,p,inner));
        quad(m,add(a,q,r),add(a,p,r),add(a,p,inner),add(a,q,inner));
      }
    }
    if(!inner){
      for(const [origin,s] of [[a,-1],[b,1]]){
        const k=m.positions.length/3;
        for(const p of radial){
          m.positions.push(...add(origin,p,r));m.normals.push(...axis.map(x=>x*s));
        }
        for(let i=1;i<n-1;i++)m.indices.push(k,k+i+(s<0?1:0),k+i+(s>0?1:0));
      }
    }
  }
  const disk=(c,x,y,z,r,t,hole=0,n=16)=>tube(c,[x,y-t/2,z],[x,y+t/2,z],r,hole,n);
  const boss=(c,x,y,z,r,t,hole=0,n=12)=>tube(c,[x,y,z-t/2],[x,y,z+t/2],r,hole,n);
  function bolt(x,y,z,r=5,flat=false){
    const stud=flat?disk:boss;
    stud(silver,x,y,z,r,r*.6,0,8);
    stud(black,x,y+(flat?r*.35:0),z+(flat?0:r*.35),r*.44,r*.14,0,6);
  }
  // Extrude a pierced plate with rendered inner edges, including the back.
  function plate(c,x,y,z,width,height,t,holes=[],flat=false,outline){
    const m=batch(c),a=width/2,b=height/2,r=Math.min(4,a*.2,b*.2);
    const rings=[outline||[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]],
      ...holes.map(([u,v,r,stretch=0])=>circle(8,r,u,v).map(([x,y])=>[x,y+(y>v?stretch:y<v?-stretch:0)]).reverse())];
    const points=rings.flat(),tri=earcut(points.flat(),holes.map((_,i)=>rings[0].length+8*i));
    const point=([u,v],s)=>flat?[x+u,y+t*s/2,z-v]:[x+u,y+v,z+t*s/2];
    for(const s of sides){
      const k=m.positions.length/3;
      for(const p of points){
        m.positions.push(...point(p,s));m.normals.push(0,flat?s:0,flat?0:s);
      }
      for(const i of s>0?tri:tri.slice().reverse())m.indices.push(k+i);
    }
    for(const ring of rings)ring.forEach((p,i)=>{
      const q=ring[(i+1)%ring.length];
      quad(m,point(p,-1),point(q,-1),point(q,1),point(p,1));
    });
  }
  const base=(c,x,y,z,a,b,t,r=3)=>plate(c,x,y,z,a,b,t,corners(a,b,r),true);
  const axle=(x,y,z,r=12)=>{boss(zinc,x,y,z,r,10);boss(silver,x,y,z+5,r*.74,3);bolt(x,y,z+7,r*.39);};
  const rail=(c,x,y,z,a,b,e)=>beam(c,[x,y,z-a/2],[x,y,z+a/2],b,e,Y);
  const join=(c,points,r)=>points.slice(1).forEach((p,i)=>tube(c,points[i],p,r,0,8));

  function railPair(span,rise,travel,c=dark){
    for(const s of sides){
      const x=s*span/2;
      base(c,x,0,0,27,82,4);
      for(const k of [-17,17]){
        beam(c,[x,5,k],[x,rise,k-travel],13,5,X);
        tube(silver,[x-6,6,k],[x+6,6,k],4,0,8);
      }
      base(silver,x,rise,-travel,29,60,4);
      if(id===329||id===331)plate(silver,x,rise+21,-travel-18,29,44,4,corners(29,44,3));
    }
    box(black,0,6,15,span,12,15);
  }
  function chair(){
    if(id===287){
      for(const s of sides){
        rail(dark,s*w*.48,0,0,d,32,43);
        rail(silver,s*w*.455,69,10,d*.85,30,22);
        for(const k of sides)beam(zinc,[s*w*.473,0,k*305],[s*w*.46,95,k*265],28,14,X);
      }
      for(let j=-4;j<=4;j++)box(j===4?dark:zinc,0,90,j*98,w*.94,23,j===4?68:39);
      return;
    }
    if(id===288||id===289){
      disk(black,0,-40,0,239,13,228,32);
      for(const s of sides)for(const t of sides)beam(black,[0,-40,0],[s*168,-40,t*168],19,12,Y);
      for(const z of sides)box(dark,0,23,z*58,w*.81,19,20);
      disk(dark,0,-13,0,58,53,20);
      base(black,0,17,0,166,166,8,6);
    }
    const span=w*.82,L=d*.66;
    for(const s of sides){
      const x=s*span*.5;
      rail(black,x,33,0,L,31,16);
      base(dark,x,21,0,46,L,4,5);
      for(const j of sides){
        const at=L*j*.32;
        beam(dark,[x,39,at],[x,h*.46,at-51],25,7,X);
        beam(black,[x+7,39,at-62],[x+7,h*.46,at],23,6,X);
        tube(silver,[x-10,39,at],[x+14,39,at],7,0,8);
      }
      rail(black,x,h*.46,-45,L,30,17);
      if(id!==288){
        const rise=id===290?40:h*.75;
        beam(dark,[x,h*.46,-L*.44],[x,rise,-L*.6],38,12,X);
        beam(black,[x,41,L*.33],[x,h*.7,L*.65],22,8,X);
      }
    }
    for(const j of sides)box(dark,0,35,j*L*.33,span,16,21);
    box(black,0,h*.46,-L*.41,span,24,18);
    if([289,291,373].includes(id)){
      tube(zinc,[0,34,-L*.33],[0,34,L*.33],17);
      box(poly,0,36,-L*.25,112,57,61);
    }
    if(id===290)box(zinc,0,h*.71,L*.55,span,21,12);
    if(id===290||id===373)base(dark,0,h*.7,L*.65,span,68,5,6);
  }
  function hinge(){
    if(id===335||id===336){
      const bars=id===335?
        [[[0,0],[6,102]],[[0,0],[127,0]],[[62,0],[5,87]],[[58,17],[126,17]]]:
        [[[0,23],[69,33]],[[12,24],[42,77]],[[50,28],[80,81]],[[42,77],[132,91]],[[57,25],[110,34]],[[85,36],[116,87]]];
      for(const [[y,z],[v,p]] of bars){
        beam(black,[0,y,z],[0,v,p],14,9,X);
        tube(zinc,[-6,y,z],[6,y,z],4,1.8,8);
      }
      for(const [y,z] of (id===335?[[127,0],[0,102]]:[[132,91],[110,34]]))tube(silver,[-5,y,z],[5,y,z],5,2,8);
      return;
    }
    const finish=id===312?black:([300,301].includes(id)?gold:silver);
    if([297,306,307,308,309].includes(id)){
      disk(silver,0,0,0,5,h);
      disk(zinc,0,-6,0,10,66,5);
      disk(silver,0,27,0,16,4,6);
      if(id===308)box(zinc,0,0,0,29,38,20);
      if(id===297||id===309)for(let i=1;i<5;i++)disk(dark,0,36+i*13,0,5.3,1.6);
      if(id===307)base(silver,0,17,0,w,25,3);
      if(id===306){join(silver,[[0,h*.48,0],[50,h*.48,0],[72,62,0]],6);axle(51,h*.48,0);}
      base(dark,0,-h/2,0,38,34,4);
      return;
    }
    if([293,298,301,310,319].includes(id)){
      join(silver,[[0,-h*.69,0],[0,-22,0],[41,-8,0],[41,0,0]],5);
      disk(silver,0,-h*.68,0,15,4,5);
      if(id===301){disk(zinc,0,-76,0,12,28,6);disk(gold,0,-53,0,19,3,7);}
      if(id===298||id===310)base(zinc,0,-h*.69,0,43,33,4);
      beam(zinc,[41,0,0],[49,42,0],21,5);
      plate(silver,49,59,0,id===298?61:28,53,5,corners(id===298?61:28,53,3));
      axle(41,0,0);return;
    }
    if([294,295,320,311,312].includes(id)){
      const bend={294:-17,295:28,320:-32,311:19,312:26}[id];
      plate(finish,0,-41,-3,25,99,5,[-77,-53,-27].map(y=>[0,y+41,3]));
      beam(finish,[0,0,4],[bend,73,4],23,5);
      for(const a of [.42,.67,.86])bolt(bend*a,73*a,7,3.5);
      if(id===295)boss(poly,0,0,-10,19,10);
      axle(0,0,2,id===320?16:13);return;
    }
    const lower=id===299?47:82,reach=id===292?93:71;
    plate(finish,0,-lower*.47,-4,25,lower,5,[[0,-lower*.31,3],[0,0,3]]);
    if(id===300||id===323)base(finish,0,-lower*.97,18,35,46,5);
    if(id!==300){
      plate(finish,reach*.47,0,2,reach,23,5,[[reach*.24,0,3],[4,0,3]]);
      if(id===323)beam(finish,[0,-lower*.9,-1],[reach*.72,0,-1],12,5);
      if(id===292)for(let j=0;j<6;j++)boss(zinc,15*Math.cos(j*.52),15*Math.sin(j*.52),0,3,7,0,8);
      axle(0,0,2,id===292?16:12);
    }
  }

  function basePlate(){
    if(id===317){
      for(let i=0;i<3;i++){
        const a=tau*i/3;
        beam(silver,[0,0,0],[90*Math.sin(a),0,90*Math.cos(a)],35,10,Y);
        bolt(78*Math.sin(a),6,78*Math.cos(a),6,true);
      }
      box(dark,0,9,0,17,8,139);return;
    }
    if(id===321){
      base(silver,0,0,0,102,34,4);
      plate(zinc,0,23,-4,63,46,5,corners(63,46,3));
      disk(silver,0,19,7,6,37);
      for(let j=0;j<5;j++)disk(dark,0,7+5*j,7,10,3,7,10);
      return;
    }
    if(id===365){
      disk(black,0,0,0,248,13,235,32);
      for(const s of sides)for(const t of sides)beam(black,[s*57,0,t*57],[s*171,0,t*171],18,12,Y);
    }
    const k=id===365?150:w*.77;
    if(id===314||id===316){
      plate(black,0,-h*.34,0,k,k,6,[[0,.54*k,k*.029],[0,-.54*k,k*.029],[.54*k,0,k*.029],[-.54*k,0,k*.029]],
        true,[[0,-.635*k],[.635*k,0],[0,.635*k],[-.635*k,0]]);
    }else base(black,0,-h*.34,0,k,k,6,k*.036);
    disk(zinc,0,0,0,k*.42,h*.61,k*.35,20);
    disk(dark,0,0,0,k*.2,h*.72,k*.08);
    if(id===318)for(const s of sides)beam(dark,[s*60,-39,0],[-s*60,53,0],26,8);
    if(id===324)disk(black,0,h*.34,0,k*.58,8,8,24);
    if(id!==324)base(dark,0,h*.34,0,k,k,6,k*.036);
    disk(id===316?dark:black,0,h*.34+4,0,k*.46,5,k*.28,24);
    bolt(0,h*.34+4,0,k*.07,true);
    if(id===324)disk(zinc,0,h*.34,0,k*.14,6,0,12);
    if(id===315)disk(gold,0,h*.34+4,0,29,6,26,16);
    if(id===324)for(let i=0;i<6;i++)bolt(35*Math.cos(i*tau/6),h*.34+8,35*Math.sin(i*tau/6),4,true);
  }
  function leg(){
    if(id===366||id===369){
      const count=id===366?3:4,c=count===3?dark:silver;
      base(c,0,h,0,126,113,8,6);
      disk(c,0,h*.75,0,25,h*.5);
      for(let i=0;i<count;i++){
        const a=tau*(i/count+.125),x=Math.sin(a)*w*.5,z=Math.cos(a)*w*.5;
        beam(c,[0,id===366?h*.9:h*.55,0],[x,15,z],18,15,Y);
        disk(poly,x,9,z,11,16,0,8);
      }
    }else if(id===367){
      box(gold,0,0,0,266,20,13);box(gold,0,h*.47,0,31,h*.96,13);
      base(gold,0,h*.95,0,73,28,4);
    }else if(id===363){
      base(black,0,h,0,62,62,5);
      disk(black,0,h*.69,0,18,h*.61);disk(dark,0,h*.27,0,14,h*.49);
      disk(poly,0,5,0,17,10);
      for(let i=0;i<4;i++)disk(zinc,0,43+i*4,0,14.5,2);
    }else{
      const c=id===364?'#785746':gold;
      base(c,0,h,-d*.45,w,d,5);
      const top=Array.from({length:13},(_,i)=>[w*.5*Math.cos(Math.PI*i/12),h*.48+13*Math.sin(Math.PI*i/12)]);
      plate(c,0,h/2,4,w,h,9,[],false,[[-w/2,-h/2],[w/2,-h/2],...top]);
      beam(c,[0,h-43,-3],[0,h-5,-d*.64],7,10,X);
      box(poly,0,0,4,w-4,4,9);
    }
  }

  function slider(){
    if([303,304,305].includes(id)){
      const c=id===303?'#8e5933':id===304?silver:black;
      base(c,0,0,0,65,49,6);
      for(const s of sides){
        beam(c,[s*17,0,0],[s*w*.45,h,0],id===303?21:14,20);
        plate(id===305?black:zinc,s*w*.45,h,-11,44,37,5,corners(44,37,3));
        bolt(s*w*.45,h,12,5);
      }
    }else if(id===296){
      box(black,0,0,0,w,4,67);
      for(const s of sides)base(dark,s*81,20,0,43,80,5);
      for(const s of sides)box(dark,s*96,10,0,5,23,61);
    }else if([302,325,326,327,338,352].includes(id)){
      const reach=id===352?139:id===302?47:14;
      for(const j of [0,1])base(id===352?zinc:dark,0,j*h,-j*reach,w,d*.46,6);
      for(const s of sides){
        const x=s*w*.27,c=[326,327,338].includes(id)?silver:black;
        let prev=[x,5,0];
        for(let k=1;k<=5;k++){
          const b=k/5,p=[x,6+(h-12)*b,-reach*b+(id===352?0:Math.sin(Math.PI*b)*(id===325?-20:16))];
          beam(c,prev,p,Math.min(w*.28,16),7,X);prev=p;
        }
        for(const t of [0,1]){
          const z=-t*reach,level=t?h-7:7;
          box(black,x,level,z,11,15,30);
          tube(zinc,[x-8,level,z],[x+8,level,z],5,0,8);
        }
      }
    }else if(id===330||id===333){
      for(const s of sides){
        base(dark,0,0,s*d*.35,w,32,5);
        rail(black,s*w*.4,12,0,d,27,18);
        for(const a of sides)bolt(s*w*.4,23,a*d*.35,5,true);
      }
      if(id===333){
        for(const s of sides)box(dark,s*44,h/2,0,11,h,61);
        base(black,0,11,0,124,155,7);
        base(dark,0,h,0,116,80,5);
      }else for(const s of sides){
        rail(dark,s*78,39,0,199,18,21);
        for(const a of sides)beam(black,[s*78,41,a*97],[s*78,8,a*120],12,12,X);
      }
    }else if(id===342){
      for(const s of sides)box(dark,s*133,88,0,14,186,13);
      for(const k of [0,43,181])box(dark,0,k,0,268,12,14);
      for(let x=-122;x<=122;x+=12)box(black,x,90,0,3,173,3);
      for(let k=13;k<=177;k+=12)box(black,0,k,1,259,3,3);
      join(zinc,[[0,0,0],[0,-71,0],[0,-151,65]],13);
      base(black,0,-151,65,89,44,6);
    }else{
      railPair(w-34,h*.65,id===332?0:d*.26,id===339?silver:dark);
      if(id===341){
        for(const k of [0,1,2])box(black,0,h*.65-19+k*29,-d*.26,w,27,10);
        for(const k of sides)rail(black,k*(w-34)/2,0,21,d*.7,22,16);
        box(dark,0,0,d*.4,w,19,17);
      }else if(id===329||id===331)box(zinc,0,7,-19,w-34,11,13);
      else if(id===334||id===340)box(dark,0,5,-25,w-34,9,11);
      else if(id===339)for(const s of sides)rail(silver,s*(w-33)/2,1,0,d,24,13);
    }
  }
  function connector(){
    if(id===343){
      base(zinc,-15,0,0,49,31,3);
      join(silver,[[-19,4,0],[21,17,0],[41,17,0],[41,2,0],[19,2,0]],3);
      tube(zinc,[-20,5,-14],[-20,5,14],5,2);
      base(zinc,33,0,0,21,32,4,2);
    }else if(id===344){
      box(silver,0,0,0,37,3,29);
      for(const s of sides)for(const t of sides)plate(zinc,s*17,2,t*15,27,12,4,[[s,0,2]],true);
    }else if(id===345){
      plate(black,0,0,0,89,44,4,[[-34,11,4],[-19,5,4],[19,5,4],[34,11,4]],true,
        [[-44,20],[-31,-16],[-27,-20],[27,-20],[31,-16],[44,20],[9,20],[9,-9],[-9,-9],[-9,20]]);
      for(const s of sides)box(zinc,s*9,3,-5,4,7,28);
    }else if(id===347){
      for(const s of sides)base(zinc,s*26,0,0,50,44,4);
      for(let i=-1;i<=1;i++)tube(silver,[0,3,i*13-6],[0,3,i*13+6],7,3,10);
    }else if(id===350){
      for(const s of sides)plate(dark,0,0,s*23,40,39,4,[[0,13,2.7],[0,-13,2.7],[0,0,5]],true);
      disk(silver,0,5,-23,3,12);disk(zinc,0,12,-23,6,4);
    }else if(id===313){
      for(let i=-3;i<=3;i++){
        const y=-i*i*4;
        plate(silver,22*i,y,0,26,17,6,[[0,0,3]]);
        if(i<3)beam(zinc,[22*i,y,-4],[22*(i+1),-((i+1)**2)*4,-4],12,5);
      }
    }else{
      const c=id===346?poly:silver;
      base(c,-w*.37,0,0,w*.27,d,4,2.8);
      for(const s of sides){
        beam(c,[-w*.34,5,s*6],[w*.44,5,s*14],12,7,Y);
        for(let k=0;k<6;k++)box(c,(k-2)*w*.08,5,s*(5+k*.88),4,6,7);
      }
      disk(zinc,-w*.35,8,0,8,6,0,12);
      if(id===348)bolt(-w*.35,12,0,5,true);
      if(id===349)base(c,w*.44,0,0,22,d*.79,4,2.4);
    }
  }
  function tech(){
    if(id===351){
      disk(poly,0,0,0,42,65,38,24);disk(black,0,33,0,48,5,38,24);
      disk(poly,0,-32,0,39,4,0,24);
      disk(dark,0,36,0,44,1.5,42,24);
    }else if(id===353){
      box(black,0,93,0,15,190,15);
      base(black,0,0,31,43,86,6);base(zinc,0,187,0,53,64,3);
    }else if(id===354){
      base(dark,0,-4,0,w,d,4);
      box(poly,0,0,0,w-6,5,d-6);
      for(const s of sides){box(light,s*72,3,0,3,1,133);box(light,0,3,s*66,145,1,3);}
      disk(zinc,0,3,0,18,1,15,18);
    }else if(id===355){
      join(light,[[-75,0,0],[-106,7,0],[-113,26,0],[-96,48,0],[-65,57,0],[19,57,0]],4);
      box(silver,-61,0,0,29,8,14);
      box(light,65,57,0,94,11,28);
      box('#53c3cd',65,51,0,75,2,19);
    }else if(id===356||id===357){
      box(poly,0,0,0,w,h,d*.87);
      box(id===356?zinc:black,0,0,d*.42,w-5,h-5,4);
      box(dark,0,0,d*.49,w*.71,h*.64,3);
      for(let k=0;k<7;k++)box('#53c3cd',k*10-30,3,d*.53,4,6+(k*7)%14,1);
      for(let k=-2;k<=2;k++)boss(silver,k*16,-h*.22,d*.55,3,2,0,8);
    }else if([358,359,360,378].includes(id)){
      const speaker=(x,r)=>{
        disk(poly,x,0,0,r,h*.88,0,20);disk(dark,x,h*.44,0,r*1.13,5,r*.91,24);
        for(let i=-4;i<=4;i++)box(black,x+i*r/5,h*.45,0,2,1,1.71*Math.sqrt(r*r-(i*r/5)**2));
      };
      if(id===358)speaker(0,38);
      else if(id===378){speaker(0,48);speaker(-89,26);speaker(89,26);}
      else{
        disk(poly,0,0,0,w*.47,14,0,24);
        disk(dark,0,7,0,w*.5,3,0,24);
        if(id===359)box(black,0,9,0,16,1.5,6);
        else disk(poly,0,9,0,10,1.5);
        for(let i=1;i<4;i++)for(const s of sides){
          const r=11+i*6;
          for(let k=-2;k<2;k++)beam(id===359?poly:silver,[s*r*Math.cos(k*.28),9,r*Math.sin(k*.28)],[s*r*Math.cos((k+1)*.28),9,r*Math.sin((k+1)*.28)],2,1,Y);
        }
      }
    }else if(id===361){
      box(poly,0,0,0,35,75,23);
      for(const s of sides){
        for(const j of sides){
          box(black,s*55,j*22,0,27,30,22);
          join(j===1?'#8b3824':gold,[[s*17,j*10,0],[s*36,j*7,0],[s*44,j*20,0]],1.5);
        }
        boss(s===1?'#53c3cd':'#8b3824',0,s*17,12,6,3);
      }
    }else if(id===362){
      plate(black,0,198,0,286,402,8,[...corners(286,402,5),...corners(194,272,5)]);
      for(const s of sides)box(dark,s*125,197,-16,22,395,28);
      box(poly,0,-24,-18,212,56,56);
      base(black,0,-54,0,232,98,6,6);base(dark,0,399,-13,293,49,6,5);
    }else if(id===370){
      tube(light,[-88,0,0],[68,0,0],14);tube(zinc,[68,0,0],[127,0,0],8);
      box(poly,-95,0,0,48,39,46);
      disk(black,-95,-23,0,17,37);
      boss(dark,130,0,0,12,13,5);
    }else if(id===371){
      disk(black,0,0,0,120,15,0,24);
      disk(zinc,0,155,0,22,311,0,18);
      plate(silver,0,116,0,240,240,8,circle(6,77).map(([x,y])=>[x,y,33]),true,circle(32,118));
      base(black,0,312,0,96,96,6,5);
    }
  }
  function trim(){
    if(id===374)disk(poly,0,0,0,16,3,2,24);
    if(id===375){
      box(poly,0,0,0,w,3,13);
      for(const s of sides)box(black,0,4,s*5,w,6,3);
    }
    if(id===376){
      for(let j=-2;j<=2;j++){
        box(zinc,0,0,j*1.8,24,2,1.7);
        for(const s of sides)box(silver,s*11,-9,j*1.8,2,20,1.7);
      }
    }
    if(id===377){
      const c='#8b3824';
      plate(c,0,0,0,27,29,2,[[-6,-1,2.7,5],[6,-1,2.7,5]],true);
      box(c,0,10,-13,27,18,2);
      tube(c,[-14,18,-10],[14,18,-10],5,3);
    }
  }
  if(id<=291||id===372||id===373)chair();
  else if([313,343,344,345,346,347,348,349,350].includes(id))connector();
  else if([314,315,316,317,318,321,324,337,365].includes(id))basePlate();
  else if([363,364,366,367,368,369].includes(id))leg();
  else if([296,302,303,304,305,322,325,326,327,328,329,330,331,332,333,334,338,339,340,341,342,352].includes(id))slider();
  else if(id<=336)hinge();
  else if(id>=374&&id<=377)trim();
  else tech();

  const primitives=[...batches.values()],lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  for(const {positions} of primitives)for(let i=0;i<positions.length;i++){
    const k=i%3;
    lo[k]=Math.min(lo[k],positions[i]);hi[k]=Math.max(hi[k],positions[i]);
  }
  const span=hi.map((x,i)=>x-lo[i]);
  return primitives.map(({positions,normals,indices,...m})=>{
    for(let i=0;i<positions.length;i+=3){
      const length=Math.hypot(normals[i]*span[0],normals[i+1]*span[1],normals[i+2]*span[2]);
      for(let k=0;k<3;k++){
        positions[i+k]=(positions[i+k]-lo[k])/span[k]-.5;
        normals[i+k]*=span[k]/length;
      }
    }
    return {...m,positions:new Float32Array(positions),normals:new Float32Array(normals),indices:new Uint32Array(indices)};
  });
}
