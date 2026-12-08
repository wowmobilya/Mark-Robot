/* Metres in glTF world space. Idle facial motion and cabinet hinge tracks stay
   separate; this optional clip only positions the person and articulates limbs. */
const add=(a,b)=>a.map((n,i)=>n+b[i]), sub=(a,b)=>a.map((n,i)=>n-b[i]);
const mul=(a,k)=>a.map(n=>n*k), dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
const length=v=>Math.hypot(...v), unit=v=>mul(v,1/(length(v)||1));
const mix=(a,b,t)=>add(a,mul(sub(b,a),t)), dist=(a,b)=>length(sub(a,b));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const identity=[0,0,0,1], clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const yaw=a=>[0,Math.sin(a/2),0,Math.cos(a/2)];
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
function product(a,b) {
  return [...add(add(mul(b.slice(0,3),a[3]),mul(a.slice(0,3),b[3])),cross(a,b)),a[3]*b[3]-dot(a.slice(0,3),b)];
}
function rotate(q,v) {
  const t=mul(cross(q,v),2);
  return add(add(v,mul(t,q[3])),cross(q,t));
}
function between(from,to) {
  const a=unit(from),b=unit(to),w=1+clamp(dot(a,b),-1,1);
  if(w<1e-6)return [...unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,0,1])),0];
  return unit([...cross(a,b),w]);
}
function blendQuat(a,b,t) {return unit(mix(a,dot(a,b)<0?mul(b,-1):b,t));}

function bend(start,middle,end,target,bendHint) {
  const first=sub(middle,start),second=sub(end,middle);
  const a=length(first),b=length(second),vector=sub(target,start),axis=unit(vector);
  const d=clamp(length(vector),Math.abs(a-b)+.0001,a+b-.0001);
  const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
  let side=sub(bendHint,mul(axis,dot(bendHint,axis)));
  if(length(side)<.001)side=cross(axis,[0,0,1]);
  const joint=add(start,add(mul(axis,along),mul(unit(side),height)));
  const upper=between(first,sub(joint,start)),lower=between(second,sub(add(start,mul(axis,d)),joint));
  return {upper,lower:product(inv(upper),lower),end:lower,error:Math.abs(d-length(vector))};
}

export const personDoorDuration=6.6;
const reach=1.95,contact=2.52,opened=4.00,released=4.57;
export const personDoorClip=id=>'mark-person-open-'+id;
export const personDoorFraction=time=>smooth((time-contact)/(opened-contact));

function handleGeometry(model,bin,hinge) {
  const partId=hinge.name.slice(0,-6);
  const panel=model.nodes[hinge.children[0]],mesh=model.meshes[panel.mesh];
  const pull=mesh.primitives.find(p=>p.extras?.accessory==='display-pull');
  if(!pull)return null;
  const a=model.accessors[pull.attributes.POSITION],v=model.bufferViews[a.bufferView];
  if(a.type!=='VEC3'||a.componentType!==5126||a.count!==20*16)return null;
  const xyz=new Float32Array(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*3);
  // Rings 9 and 10 bound the straight grip, each with 16 radial samples.
  const centre=[0,0,0];
  for(let i=9*16;i<11*16;i++)for(let k=0;k<3;k++)centre[k]+=xyz[i*3+k]/32;
  const world=v=>[v[0],v[1],-v[2]];
  const pivot=world(hinge.translation),closed=world(centre),arm=sub(closed,pivot);
  const outward=partId.startsWith('wing-')?[-1,0,0]:[0,0,-1];
  const right=hinge.extras?.hingeSide==='right'||partId.endsWith('-2');
  const angle=right?-Math.PI/2:Math.PI/2;
  return {partId,pivot,closed,outward,angle,
    at:f=>add(pivot,rotate(yaw(angle*f),arm))};
}

function expandedObstacles(room,margin) {
  return (room?.obstacles||[]).map(b=>({
    x0:b.minX-margin,x1:b.maxX+margin,z0:b.minZ-margin,z1:b.maxZ+margin
  }));
}
function clearLine(a,b,boxes) {
  // Slab intersection in the XZ floor plane; following an edge is allowed.
  return boxes.every(box=>{
    let lo=0,hi=1;
    for(const [axis,min,max] of [[0,box.x0+.0001,box.x1-.0001],[2,box.z0+.0001,box.z1-.0001]]){
      const d=b[axis]-a[axis];
      if(Math.abs(d)<1e-9){if(a[axis]<=min||a[axis]>=max)return true;continue;}
      const u=(min-a[axis])/d,v=(max-a[axis])/d;
      lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
      if(lo>=hi)return true;
    }
    return false;
  });
}
function route(start,end,boxes,room,margin) {
  const inside=p=>!room||(p[0]>=room.left+margin&&p[0]<=room.right-margin&&p[2]>=room.front+margin&&p[2]<=room.back-margin);
  if(!inside(end))return null;
  const nodes=[start,end];
  for(const b of boxes)for(const x of [b.x0,b.x1])for(const z of [b.z0,b.z1]){
    const p=[x,start[1],z];if(inside(p))nodes.push(p);
  }
  const cost=nodes.map(()=>Infinity),prev=[],known=new Set();cost[0]=0;
  while(known.size<nodes.length){
    let closest=-1;
    for(let i=0;i<nodes.length;i++)if(!known.has(i)&&Number.isFinite(cost[i])&&(closest<0||cost[i]<cost[closest]))closest=i;
    if(closest<0)return null;
    if(closest===1)break;
    known.add(closest);
    for(let i=0;i<nodes.length;i++){
      if(known.has(i)||!clearLine(nodes[closest],nodes[i],boxes))continue;
      const candidate=cost[closest]+dist(nodes[closest],nodes[i]);
      if(candidate<cost[i]){cost[i]=candidate;prev[i]=closest;}
    }
  }
  const path=[];for(let i=1;i!==undefined;i=prev[i])path.unshift(nodes[i]);
  return {path,distance:cost[1]};
}
function pathPoint(route,fraction) {
  const {path,distance}=route;
  let tr=clamp(fraction,0,1)*distance;
  for(let i=1;i<path.length;i++){
    const d=dist(path[i-1],path[i]);
    if(tr<=d||i===path.length-1)return d?mix(path[i-1],path[i],clamp(tr/d,0,1)):path[i];
    tr-=d;
  }
  return path[0];
}
function boardObstacles(model) {
  const result=[];
  for(const node of model.nodes[0].children){
    const mesh=model.meshes[model.nodes[node].mesh];
    if(!mesh)continue;
    const a=model.accessors[mesh.primitives[0].attributes.POSITION];
    if(a.min[1]>0.004||a.max[1]>.022||a.max[0]-a.min[0]<.15||a.max[2]-a.min[2]<.15)continue;
    result.push({minX:a.min[0],maxX:a.max[0],minZ:-a.max[2],maxZ:-a.min[2]});
  }
  return result;
}
function prepareAction(person,rig,door,boxes,room,margin,stanceAngle,canBendKnees) {
  const scale=person.scale[0],home=person.translation,normal=rotate(yaw(stanceAngle),door.outward);
  const facing=yaw(Math.atan2(-normal[0],-normal[2]));
  const handOffset=sub(rig.grip,rig.wrist);
  const wristOffset=mul(unit([0,-.35,.94]),length(handOffset));
  const handPose=between(handOffset,wristOffset);
  const armLength=dist(rig.shoulder,rig.elbow)+dist(rig.elbow,rig.wrist);
  const standingVertical=(door.closed[1]-home[1])/scale-wristOffset[1]-rig.shoulder[1];
  // A small, foot-planted knee bend lets a tall person reach a low installed pull.
  const crouch=canBendKnees?clamp(-standingVertical-armLength*.75,0,.15):0;
  const vertical=standingVertical+crouch;
  if(Math.abs(vertical)>armLength*.94)return null;
  const forward=Math.sqrt((armLength*.94)**2-vertical**2)+wristOffset[2];
  if(forward*scale<margin+.055)return null;
  const shoulder=rotate(facing,mul(rig.shoulder,scale));
  const stance=f=>{
    const grip=door.at(f);
    return [grip[0]-shoulder[0]+normal[0]*forward*scale,home[1],grip[2]-shoulder[2]+normal[2]*forward*scale];
  };
  const approach=route(home,stance(0),boxes,room,margin);
  if(!approach)return null;
  let previous=stance(0);
  for(let i=1;i<=16;i++){
    const next=stance(i/16);
    if(room&&(next[0]<room.left+margin||next[0]>room.right-margin||next[2]<room.front+margin||next[2]>room.back-margin))return null;
    if(!clearLine(previous,next,boxes))return null;
    const handle=door.at(i/16),radial=[handle[0]-door.pivot[0],0,handle[2]-door.pivot[2]];
    const offset=[next[0]-door.pivot[0],0,next[2]-door.pivot[2]];
    if(length(sub(offset,mul(radial,clamp(dot(radial,offset)/dot(radial,radial),0,1))))<margin)return null;
    previous=next;
  }
  const open=door.at(1),p=door.pivot;
  const leafBox={x0:Math.min(open[0],p[0])-margin,x1:Math.max(open[0],p[0])+margin,
    z0:Math.min(open[2],p[2])-margin,z1:Math.max(open[2],p[2])+margin};
  const retreat=route(stance(1),home,[...boxes,leafBox],room,margin);
  if(!retreat)return null;
  const easeMove=x=>{const f=clamp(x,0,1);return .65*f+.35*smooth(f);};
  function position(t){
    if(t<reach)return pathPoint(approach,easeMove(t/reach));
    if(t<released)return stance(personDoorFraction(t));
    return pathPoint(retreat,easeMove((t-released)/(personDoorDuration-released)));
  }
  function pose(t,legs){
    const doorF=personDoorFraction(t),root=position(t);
    const velocity=mul(sub(position(t+.012),position(t-.012)),1/.024),speed=length(velocity);
    let rot=facing;
    if(t<reach){
      const walkYaw=speed>.001?yaw(Math.atan2(velocity[0],velocity[2])):facing;
      rot=blendQuat(blendQuat(person.rotation,walkYaw,smooth(t/.38)),facing,smooth((t-reach+.44)/.44));
    }else if(t>released){
      const walkYaw=speed>.001?yaw(Math.atan2(velocity[0],velocity[2])):person.rotation;
      rot=blendQuat(blendQuat(facing,walkYaw,smooth((t-released)/.4)),person.rotation,smooth((t-personDoorDuration+.45)/.45));
    }
    const stanceDist=approach.distance+Math.hypot(open[0]-door.pivot[0],open[2]-door.pivot[2])*Math.PI/2*doorF;
    const travel=t<reach?approach.distance*easeMove(t/reach):stanceDist+(t<=released?0:retreat.distance*easeMove((t-released)/(personDoorDuration-released)));
    const amplitude=clamp(speed/(scale*1.1),0,1)*smooth(t/.28)*smooth((personDoorDuration-t)/.28);
    const stride=.60*scale;
    const weight=smooth((t-reach)/(contact-reach))*(1-smooth((t-opened)/(released-opened)));
    const crouched=crouch*weight,legWeight=Math.max(amplitude,crouch?weight:0);
    if(legs)root[1]-=scale*(.019*amplitude+crouched);
    const joints=new Map();
    if(legs)for(const [side,leg] of Object.entries(legs)){
      const phase=(travel/stride+(side==='R'?0:.5))%1;
      // In stance, the horizontal displacement opposes travelled distance.
      // The airborne half-cycle advances the other shoe and clears the floor.
      const forward=phase<.5?(0.25-phase)*stride:(smooth((phase-.5)*2)-.5)*stride*.5;
      const lift=phase<.5?0:Math.sin((phase-.5)*Math.PI*2)*.095;
      const local=rotate(inv(rot),mul(unit(velocity),forward/scale*amplitude));
      const ankle=add(leg.ankle,[local[0],amplitude*(.019+lift)+crouched,local[2]]);
      const bendLeg=bend(leg.hip,leg.knee,leg.ankle,ankle,[0,0,1]);
      joints.set(leg.thigh,blendQuat(identity,bendLeg.upper,legWeight));
      joints.set(leg.calf,blendQuat(identity,bendLeg.lower,legWeight));
      joints.set(leg.foot,blendQuat(identity,inv(bendLeg.end),legWeight));
    }
    let error=0;
    if(weight>0){
      const goal=rotate(inv(rot),mul(sub(door.at(doorF),root),1/scale));
      const solved=bend(rig.shoulder,rig.elbow,rig.wrist,sub(goal,wristOffset),[Math.sign(rig.shoulder[0])*.8,-.50,-.42]);
      if(t>=contact&&t<=opened)error=solved.error*scale;
      joints.set(rig.upperArm,blendQuat(identity,solved.upper,weight));
      joints.set(rig.forearm,blendQuat(identity,solved.lower,weight));
      joints.set(rig.hand,blendQuat(identity,product(inv(solved.end),handPose),weight));
    }else for(const name of [rig.upperArm,rig.forearm,rig.hand])joints.set(name,identity);
    return {root,rot,joints,error};
  }
  return {cost:approach.distance+retreat.distance+Math.abs(stanceAngle)*.25,pose};
}

// Called once when the local person GLB is merged into the assembled wardrobe.
// append() writes a typed array and returns its new bufferView index.
export function installPersonDoorActions(model,wardrobeBin,append,personIndex,armRig,room,legRig) {
  if(!armRig||!model.animations||!model.nodes[personIndex])return [];
  const person=model.nodes[personIndex],scale=person.scale[0],margin=.20*scale;
  const byName=new Map(model.nodes.map((n,i)=>[n.name,i]));
  const eligibleArms=Object.values(armRig).filter(r=>[r.upperArm,r.forearm,r.hand].every(name=>byName.has(name)));
  const legs=legRig&&['R','L'].every(s=>legRig[s]&&[legRig[s].thigh,legRig[s].calf,legRig[s].foot].every(name=>byName.has(name)))?legRig:null;
  const boxes=expandedObstacles(room?.obstacles?.length?room:{obstacles:boardObstacles(model)},margin);
  const times=[...new Set([0,reach,contact,opened,released,personDoorDuration,
    ...Array.from({length:Math.ceil(personDoorDuration*24)},(_,i)=>i/24)])].sort((a,b)=>a-b);
  function accessor(values,type,min,max){
    return model.accessors.push({bufferView:append(new Float32Array(values)),componentType:5126,
      count:values.length/({SCALAR:1,VEC3:3,VEC4:4}[type]),type,...(min?{min,max}:{})})-1;
  }
  const timeInputs=new Map(),eligible=[];
  function writeTrack(clip,node,path,values){
    const keep=values.map((value,i)=>i===0||i===values.length-1||
      !value.every((n,k)=>Math.abs(n-values[i-1][k])<1e-7&&Math.abs(n-values[i+1][k])<1e-7));
    const ticks=times.filter((_,i)=>keep[i]),key=ticks.join(',');
    if(!timeInputs.has(key))timeInputs.set(key,accessor(ticks,'SCALAR',[ticks[0]],[ticks.at(-1)]));
    const output=accessor(values.filter((_,i)=>keep[i]).flat(),path==='rotation'?'VEC4':'VEC3');
    const sampler=clip.samplers.push({input:timeInputs.get(key),output,interpolation:'LINEAR'})-1;
    clip.channels.push({target:{node,path},sampler});
  }
  for(const hinge of model.nodes.filter(n=>/^(?:wing-)?bay-\d+-door-[12]-hinge$/.test(n.name))){
    if(hinge.extras?.doorMotion==='bifold')continue;
    const door=handleGeometry(model,wardrobeBin,hinge);if(!door)continue;
    const choices=eligibleArms.flatMap(rig=>[0,-.40,.40,-.78,.78].map(angle=>({rig,action:prepareAction(person,rig,door,boxes,room,margin,angle,!!legs)}))).filter(c=>c.action);
    choices.sort((a,b)=>a.action.cost-b.action.cost);
    if(!choices.length)continue;
    const {action,rig}=choices[0],samples=times.map(t=>action.pose(t,legs));
    if(samples.some(p=>p.error>.002))continue;
    const clip={name:personDoorClip(door.partId),samplers:[],channels:[],
      extras:{partId:door.partId,hand:rig.hand,gripFromWrist:sub(rig.grip,rig.wrist),contactStart:contact,contactEnd:opened}};
    writeTrack(clip,personIndex,'translation',samples.map(p=>p.root));
    function rotations(node,values){
      for(let i=1;i<values.length;i++)if(dot(values[i-1],values[i])<0)values[i]=mul(values[i],-1);
      writeTrack(clip,node,'rotation',values);
    }
    rotations(personIndex,samples.map(p=>p.rot));
    for(const name of samples[0].joints.keys())rotations(byName.get(name),samples.map(p=>p.joints.get(name)));
    model.animations.push(clip);eligible.push(door.partId);
  }
  return eligible;
}
