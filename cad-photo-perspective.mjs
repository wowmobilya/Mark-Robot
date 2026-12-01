/* Four-point planar homography and inverse image sampling. Coordinates are pixels. */
function solve(matrix, values){
  const n=values.length, rows=matrix.map((row,i)=>[...row,values[i]]);
  for(let col=0;col<n;col++){
    let pivot=col;
    for(let r=col+1;r<n;r++)if(Math.abs(rows[r][col])>Math.abs(rows[pivot][col]))pivot=r;
    if(Math.abs(rows[pivot][col])<1e-10)throw Error('invalidPerspective');
    [rows[col],rows[pivot]]=[rows[pivot],rows[col]];
    const divisor=rows[col][col];for(let c=col;c<=n;c++)rows[col][c]/=divisor;
    for(let r=0;r<n;r++)if(r!==col){const factor=rows[r][col];for(let c=col;c<=n;c++)rows[r][c]-=factor*rows[col][c];}
  }
  return rows.map(row=>row[n]);
}
export function homography(from,to){
  if(!Array.isArray(from)||!Array.isArray(to)||from.length!==4||to.length!==4)throw Error('invalidPerspective');
  const rows=[],values=[];
  for(let i=0;i<4;i++){
    const [x,y]=from[i],[u,v]=to[i];
    if(![x,y,u,v].every(Number.isFinite))throw Error('invalidPerspective');
    rows.push([x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]);values.push(u,v);
  }
  return [...solve(rows,values),1];
}
export function mapPoint(m,[x,y]){
  const d=m[6]*x+m[7]*y+m[8];if(!Number.isFinite(d)||Math.abs(d)<1e-10)throw Error('invalidPerspective');
  const point=[(m[0]*x+m[1]*y+m[2])/d,(m[3]*x+m[4]*y+m[5])/d];
  if(!point.every(Number.isFinite))throw Error('invalidPerspective');return point;
}
export function rectangleTransforms(corners,width,height){
  if(!Array.isArray(corners)||corners.length!==4||!Number.isInteger(width)||!Number.isInteger(height)||width<16||height<16||width>1600||height>1600)throw Error('invalidPerspective');
  let sign=0;
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4],c=corners[(i+2)%4];
    if(![a,b,c].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))throw Error('invalidPerspective');
    const turn=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    if(Math.abs(turn)<1||sign&&Math.sign(turn)!==sign)throw Error('invalidPerspective');sign=Math.sign(turn);
  }
  if(sign<0)throw Error('invalidPerspective');
  const target=[[0,0],[width-1,0],[width-1,height-1],[0,height-1]];
  return {forward:homography(corners,target),inverse:homography(target,corners)};
}
export function warpPixels(source,sourceWidth,sourceHeight,width,height,inverse){
  if(source.length!==sourceWidth*sourceHeight*4)throw Error('invalidPerspective');
  const result=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const denominator=inverse[6]*x+inverse[7]*y+inverse[8];
    if(!Number.isFinite(denominator)||Math.abs(denominator)<1e-10)throw Error('invalidPerspective');
    const sx=(inverse[0]*x+inverse[1]*y+inverse[2])/denominator;
    const sy=(inverse[3]*x+inverse[4]*y+inverse[5])/denominator;
    if(!Number.isFinite(sx)||!Number.isFinite(sy))throw Error('invalidPerspective');
    const p=(y*width+x)*4;
    if(sx<0||sy<0||sx>sourceWidth-1||sy>sourceHeight-1)continue;
    const x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(x0+1,sourceWidth-1),y1=Math.min(y0+1,sourceHeight-1),fx=sx-x0,fy=sy-y0;
    for(let c=0;c<4;c++){
      const a=source[(y0*sourceWidth+x0)*4+c]*(1-fx)+source[(y0*sourceWidth+x1)*4+c]*fx;
      const b=source[(y1*sourceWidth+x0)*4+c]*(1-fx)+source[(y1*sourceWidth+x1)*4+c]*fx;
      result[p+c]=Math.round(a*(1-fy)+b*fy);
    }
  }
  return result;
}
