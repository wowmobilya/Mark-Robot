import {partPose,rigidTransform} from './cad-face-sketch.mjs?v=350';

function boreFace(part,bore){
  if(!part||!bore||!['top','bottom'].includes(bore.face)||![bore.x,bore.y,bore.diameter].every(Number.isFinite)||bore.diameter<=0)
    throw Error('Invalid bore face');
  const thickness=part.thickness??18;
  if(!Number.isFinite(thickness)||thickness<=0)throw Error('Invalid thickness');
  const transform=rigidTransform(partPose(part)),sign=bore.face==='top'?1:-1;
  const local=[bore.x,bore.y,sign===1?thickness:0],point=transform.point(local),normal=transform.vector([0,0,sign]);
  if(!point.every(Number.isFinite)||!normal.every(Number.isFinite))throw Error('Invalid part pose');
  return {point,normal,local,diameter:bore.diameter};
}
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
export function measureBoreFit(partA,boreA,partB,boreB,{tolerance=.5,angleTolerance=1}={}){
  if(!partA?.id||!partB?.id||partA.id===partB.id||!Number.isFinite(tolerance)||tolerance<0||
     !Number.isFinite(angleTolerance)||angleTolerance<0||angleTolerance>=90)throw Error('Invalid fit selection');
  const a=boreFace(partA,boreA),b=boreFace(partB,boreB);
  const delta=b.point.map((v,i)=>v-a.point[i]),gap=dot(delta,a.normal);
  const offset=Math.hypot(...delta.map((v,i)=>v-gap*a.normal[i]));
  // Opposed face normals are the mating orientation. Parallel outward normals alone do not form a joint.
  const angle=Math.acos(Math.max(-1,Math.min(1,-dot(a.normal,b.normal))))*180/Math.PI;
  const diameterDifference=Math.abs(a.diameter-b.diameter);
  const status=angle>angleTolerance?'angle':offset>tolerance?'offset':Math.abs(gap)>tolerance?'gap':
    diameterDifference>tolerance?'diameter':'aligned';
  return {status,gap,offset,angle,diameterDifference,a,b};
}

// Front and plan are independent projections of the same assembled millimetre coordinates.
export function jointFitDiagram(result,{a='A',b='B',plan='XY',front='XZ'}={}){
  const ns='http://www.w3.org/2000/svg';
  function element(tag,attrs={},text){
    const node=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
    if(text!==undefined)node.textContent=text;return node;
  }
  const svg=element('svg',{viewBox:'0 0 420 116',role:'img',width:'100%',height:'116',direction:'ltr'});
  svg.setAttribute('aria-label',[a,b,plan,front].join(' · '));
  const arms=Math.max(result.a.diameter,result.b.diameter,12)*1.6;
  const endpoints=[result.a,result.b].map(end=>({center:end.point,axis:end.point.map((v,i)=>v+arms*end.normal[i])}));
  const step=Math.max(arms*2.5,...[0,1,2].map(i=>Math.abs(result.a.point[i]-result.b.point[i])+arms*2.15));
  const scale=73/step,middle=result.a.point.map((v,i)=>(v+result.b.point[i])/2);
  [[1,105,plan],[2,315,front]].forEach(([axis,cx,label])=>{
    const project=p=>[cx+(p[0]-middle[0])*scale,50-(p[axis]-middle[axis])*scale];
    const points=endpoints.map(end=>project(end.center));
    const line=(p,q,attrs)=>svg.append(element('line',{x1:p[0],y1:p[1],x2:q[0],y2:q[1],...attrs}));
    line(points[0],points[1],{stroke:'currentColor','stroke-dasharray':'3 3'});
    endpoints.forEach((end,i)=>{
      const pt=points[i],ink=i?'currentColor':'var(--cad-accent,currentColor)';
      line(pt,project(end.axis),{stroke:ink,'stroke-width':2,'stroke-dasharray':i?'4 2':'none'});
      const marker=i?element('path',{d:'M '+pt[0]+' '+(pt[1]-4)+' l 4 4 -4 4 -4 -4 z',fill:ink}):
        element('circle',{cx:pt[0],cy:pt[1],r:7,fill:'none',stroke:ink,'stroke-width':2});
      marker.append(element('title',{},i?b:a));svg.append(marker);
    });
    svg.append(element('text',{x:cx,y:102,'text-anchor':'middle',fill:'currentColor','font-size':12},label));
  });
  svg.append(element('path',{d:'M210 12v89',stroke:'currentColor',opacity:.18}));
  return svg;
}
