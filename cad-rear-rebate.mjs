// Machine a strip on the inside face. A groove retains stock behind the strip.
// Existing vertices retain their indices: part placement and grain anchors refer to them.
export function cutRearRebate(mesh,outline,thickness,op,tile){
  const {positions,normals,uv,indices}=mesh;
  const {edge,face}=op;
  const groove=Object.hasOwn(op,'grooveWidthMm');
  const recessMm=groove?op.grooveWidthMm:op.recessMm;
  const overlapMm=groove?op.grooveDepthMm:op.overlapMm;
  const landMm=groove?op.rearLandMm:0;
  const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
  const lo=[Math.min(...xs),0,-Math.max(...ys)].map(n=>n/1000);
  const hi=[Math.max(...xs),thickness,-Math.min(...ys)].map(n=>n/1000);
  const axis=edge==='xMax'?0:2,sign=axis===0?1:-1,top=face==='top';
  const other=2-axis;
  const startInset=op.startInsetMm===undefined?0:op.startInsetMm,endInset=op.endInsetMm===undefined?0:op.endInsetMm;
  if(!['xMax','yMax'].includes(edge)||!['top','bottom'].includes(face)||
    ![startInset,endInset].every(n=>Number.isFinite(n)&&n>=0)||(groove&&(startInset||endInset))||
    (startInset+endInset)/1000>=hi[other]-lo[other]||
    !Number.isFinite(overlapMm)||overlapMm<=0||overlapMm>=thickness||
    !Number.isFinite(landMm)||(groove&&landMm<=0)||
    !Number.isFinite(recessMm)||recessMm<=0||(landMm+recessMm)/1000>=hi[axis]-lo[axis])throw Error('INVALID_REAR_REBATE');
  const edgeAt=sign===1?hi[axis]:lo[axis];
  const rear=edgeAt-sign*landMm/1000,shoulder=rear-sign*recessMm/1000;
  const surface=top?hi[1]:0,seat=surface+(top?-1:1)*overlapMm/1000;
  const across=i=>sign*(positions[i*3+axis]-shoulder),deep=i=>(top?1:-1)*(positions[i*3+1]-seat);
  const withinRear=i=>sign*(rear-positions[i*3+axis]);
  // CAD Y increases toward negative glTF Z. Preserve the meaning of local
  // start/end even when the pocket runs along a part's Y axis.
  const lowerInset=other===0?startInset:endInset,upperInset=other===0?endInset:startInset;
  const lower=lo[other]+lowerInset/1000,upper=hi[other]-upperInset/1000;
  const planes=[across];
  if(groove)planes.push(withinRear);
  if(lowerInset)planes.push(i=>positions[i*3+other]-lower);
  if(upperInset)planes.push(i=>upper-positions[i*3+other]);
  planes.push(deep);
  const output=[],offsets=[];
  function intersection(a,b,t){
    if(t<1e-9)return a;
    if(t>1-1e-9)return b;
    const id=positions.length/3;
    for(const [array,size] of [[positions,3],[normals,3],[uv,2]]){
      for(let k=0;k<size;k++)array.push(array[a*size+k]+(array[b*size+k]-array[a*size+k])*t);
    }
    return id;
  }
  function clip(polygon,distance,keep){
    const clipped=[];
    for(let i=0;i<polygon.length;i++){
      const a=polygon[i],b=polygon[(i+1)%polygon.length];
      const p=distance(a)*keep,q=distance(b)*keep;
      if(p>=0)clipped.push(a);
      if((p>0&&q<0)||(p<0&&q>0))clipped.push(intersection(a,b,p/(p-q)));
    }
    return clipped;
  }
  function fan(poly){
    for(let j=1;j+1<poly.length;j++)output.push(poly[0],poly[j],poly[j+1]);
  }
  for(let i=0;i<indices.length;i+=3){
    offsets.push(output.length);
    const triangle=indices.slice(i,i+3);
    if(planes.some(plane=>triangle.every(j=>plane(j)<=0))){
      output.push(...triangle);continue;
    }
    if(planes.every(plane=>triangle.every(j=>plane(j)>=0)))continue;
    let strip=triangle;
    for(const plane of planes){
      if(strip.every(j=>plane(j)>=0))continue;
      fan(clip(strip,plane,-1));
      strip=clip(strip,plane,1);
      if(strip.length<3)break;
    }
  }
  offsets.push(output.length);
  // Mill the floor and front shoulder; a captured groove also has a rear shoulder.
  function quad(a,b,c,d,normal){
    const corners=[a,b,c,d],start=positions.length/3;
    for(const p of corners){
      positions.push(...p);normals.push(...normal);
      uv.push(p[normal[other]?axis:other]*1000/tile[0],(normal[1]?p[axis]:p[1])*1000/tile[1]);
    }
    const u=b.map((n,i)=>n-a[i]),v=c.map((n,i)=>n-a[i]);
    const winding=(u[1]*v[2]-u[2]*v[1])*normal[0]+(u[2]*v[0]-u[0]*v[2])*normal[1]+(u[0]*v[1]-u[1]*v[0])*normal[2];
    for(const i of winding>0?[0,1,2,0,2,3]:[0,2,1,0,3,2])output.push(start+i);
  }
  function point(at,height,far){
    const p=[0,height,0];p[axis]=at;p[other]=far?upper:lower;return p;
  }
  const side=[0,0,0];side[axis]=sign;
  quad(point(shoulder,seat,false),point(shoulder,seat,true),point(shoulder,surface,true),point(shoulder,surface,false),side);
  quad(point(shoulder,seat,false),point(rear,seat,false),point(rear,seat,true),point(shoulder,seat,true),[0,top?1:-1,0]);
  if(groove){
    side[axis]=-sign;
    quad(point(rear,seat,false),point(rear,seat,true),point(rear,surface,true),point(rear,surface,false),side);
  }
  for(const [far,inset] of [[false,lowerInset],[true,upperInset]]){
    if(!inset)continue;
    const endWall=[0,0,0];endWall[other]=far?-1:1;
    quad(point(shoulder,seat,far),point(shoulder,surface,far),point(rear,surface,far),point(rear,seat,far),endWall);
  }
  return {indices:output,offsets};
}
