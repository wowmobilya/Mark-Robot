// Orthographic, level views around one vertical rotation axis. GLB coordinates are metres, Y up.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const allowedAngles=[0,45,90,135];
function distance(mask,w,h,foreground){
  const d=new Float32Array(mask.length),diag=Math.SQRT2;
  for(let i=0;i<d.length;i++)d[i]=Boolean(mask[i])===foreground?0:1e4;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x;let v=d[i];
    if(x)v=Math.min(v,d[i-1]+1);
    if(y){v=Math.min(v,d[i-w]+1);if(x)v=Math.min(v,d[i-w-1]+diag);if(x+1<w)v=Math.min(v,d[i-w+1]+diag);}
    d[i]=v;
  }
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){
    const i=y*w+x;let v=d[i];
    if(x+1<w)v=Math.min(v,d[i+1]+1);
    if(y+1<h){v=Math.min(v,d[i+w]+1);if(x)v=Math.min(v,d[i+w-1]+diag);if(x+1<w)v=Math.min(v,d[i+w+1]+diag);}
    d[i]=v;
  }
  return d;
}
function prepare(view){
  const {width:w,height:h,mask,rgba,angle}=view;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<8||h<8||w>256||h>256||mask?.length!==w*h||rgba?.length!==w*h*4||!allowedAngles.includes(angle))throw Error('INVALID_VIEW');
  let x0=w,y0=h,x1=-1,y1=-1,count=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){count++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  if(count<25||count>.985*w*h||x1-x0<3||y1-y0<3)throw Error('INVALID_MASK');
  const toOutside=distance(mask,w,h,false),toInside=distance(mask,w,h,true);
  for(let i=0;i<mask.length;i++)toOutside[i]=mask[i]?toOutside[i]-.5:.5-toInside[i];
  const rad=angle*Math.PI/180;
  return {...view,field:toOutside,cs:Math.cos(rad),sn:Math.sin(rad),cx:(x0+x1)/2,bottom:y1+.5,bw:x1-x0+1,bh:y1-y0+1};
}
function distanceAt(v,x,y,z){
  const u=v.cx+(x*v.cs-z*v.sn)/v.sx,t=v.bottom-y/v.scale,w=v.width,h=v.height;
  if(u<0||u>w-1||t<0||t>h-1)return -v.scale*(.5+Math.max(-u,u-w+1,-t,t-h+1));
  const a=Math.min(w-2,Math.floor(u)),b=Math.min(h-2,Math.floor(t)),i=b*w+a,f=u-a,g=t-b,d=v.field;
  return v.scale*((1-g)*((1-f)*d[i]+f*d[i+1])+g*((1-f)*d[i+w]+f*d[i+w+1]));
}
function encode(positions,normals,colors,min,max,scaleMode){
  const xyz=new Float32Array(positions),nrm=new Float32Array(normals),rgb=new Uint8Array(colors);
  const arrays=[xyz,nrm,rgb];let length=0;
  const bufferViews=arrays.map(a=>{const offset=length;length+=a.byteLength;return {buffer:0,byteOffset:offset,byteLength:a.byteLength,target:34962};});
  const count=xyz.length/3;
  const gltf={asset:{version:'2.0',generator:'Mark Designer silhouette reconstruction',extras:{scaleMode}},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},material:0}]}],materials:[{pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.9}}],
    accessors:[{bufferView:0,componentType:5126,count,type:'VEC3',min,max},{bufferView:1,componentType:5126,count,type:'VEC3'},{bufferView:2,componentType:5121,normalized:true,count,type:'VEC4'}],
    bufferViews,buffers:[{byteLength:length}]};
  const json=new TextEncoder().encode(JSON.stringify(gltf)),j=(json.length+3)&~3,total=28+j+length;
  const bytes=new Uint8Array(total),dv=new DataView(bytes.buffer);
  [0x46546c67,2,total,j,0x4e4f534a].forEach((v,i)=>dv.setUint32(4*i,v,true));
  bytes.fill(32,20,20+j);bytes.set(json,20);dv.setUint32(20+j,length,true);dv.setUint32(24+j,0x004e4942,true);
  arrays.forEach((a,i)=>bytes.set(new Uint8Array(a.buffer),28+j+bufferViews[i].byteOffset));return bytes.buffer;
}
// Split crossing grid cells into six tetrahedra sharing the same cube diagonal.
const offsets=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const tetrahedra=[[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6],[0,5,1,6]];
export function reconstruct({views,widthM,depthM,estimate=false},progress=()=>{}){
  if(!Array.isArray(views)||views.length<1||views.length>4||new Set(views.map(v=>v.angle)).size!==views.length||!Number.isFinite(widthM)||widthM<.01||widthM>15)throw Error('INVALID_VIEW');
  const cameras=views.map(prepare),front=cameras.find(v=>v.angle===0),side=cameras.find(v=>v.angle===90);
  if(!front)throw Error('NEED_FRONT');
  const height=front.bh*widthM/front.bw;
  for(const cam of cameras)cam.sx=cam.scale=height/cam.bh;
  const depth=depthM??(side?side.bw*side.scale:estimate?Math.max(.01,Math.min(height*.65,widthM*.55)):null);
  if(!Number.isFinite(depth)||depth<.01||depth>15||height<.005||height>15)throw Error('NEED_DEPTH');
  if(side)side.sx=depth/side.bw;
  const step=Math.max(widthM,height,depth)/56;
  const shape=[widthM,height,depth],start=[-widthM/2-step,-step,-depth/2-step];
  const [nx,ny,nz]=shape.map(s=>Math.ceil(s/step)+3),slice=nx*ny,field=new Float32Array(slice*nz);
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=start[0]+i*step,y=start[1]+j*step,z=start[2]+k*step;
    let d=Math.min(widthM/2-Math.abs(x),depth/2-Math.abs(z),y,height-y);
    for(const cam of cameras)d=Math.min(d,distanceAt(cam,x,y,z));
    field[i+j*nx+k*slice]=d;
  }
  progress(35);
  const positions=[],normals=[],colors=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const delta=offsets.map(([x,y,z])=>x+y*nx+z*slice);
  const lerp=(a,b,fa,fb)=>a.map((v,i)=>v+(b[i]-v)*fa/(fa-fb));
  function face(a,b,c,outward){
    if(positions.length>=9*80000)throw Error('COMPLEX_MASK');
    const ab=b.map((v,i)=>v-a[i]),ac=c.map((v,i)=>v-a[i]);
    let n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
    const len=Math.hypot(...n);if(len<1e-12)return;
    if(n.reduce((s,v,i)=>s+v*outward[i],0)<0){[b,c]=[c,b];n=n.map(v=>-v);}
    n=n.map(v=>v/len);
    const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
    let rgb=[174,157,134],best=-Infinity;
    for(const cam of cameras){
      const u=clamp(Math.round(cam.cx+(x*cam.cs-z*cam.sn)/cam.sx),0,cam.width-1),v=clamp(Math.round(cam.bottom-y/cam.scale),0,cam.height-1),q=u+v*cam.width;
      const weight=n[0]*cam.sn+n[2]*cam.cs;
      if(cam.mask[q]&&weight>best){best=weight;rgb=cam.rgba.subarray(q*4,q*4+3);}
    }
    for(const p of [a,b,c]){
      positions.push(...p);normals.push(...n);colors.push(rgb[0],rgb[1],rgb[2],255);
      for(let q=0;q<3;q++){min[q]=Math.min(min[q],p[q]);max[q]=Math.max(max[q],p[q]);}
    }
  }
  for(let k=0;k<nz-1;k++){
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const base=i+j*nx+k*slice,d=delta.map(off=>field[base+off]);
      if(d.every(v=>v<=0)||d.every(v=>v>0))continue;
      const pts=offsets.map(([u,v,w])=>[start[0]+(i+u)*step,start[1]+(j+v)*step,start[2]+(k+w)*step]);
      for(const tet of tetrahedra){
        const inside=tet.filter(q=>d[q]>0),outside=tet.filter(q=>d[q]<=0);if(!inside.length||!outside.length)continue;
        const out=pts[outside[0]].map((v,q)=>v-pts[inside[0]][q]);
        const edge=(u,v)=>lerp(pts[u],pts[v],d[u],d[v]);
        if(inside.length===2){
          const [a,b]=inside,[c,f]=outside,p=edge(a,c),q=edge(a,f),r=edge(b,c),s=edge(b,f);
          face(p,q,s,out);face(p,s,r,out);
        }else{
          const [single,...rest]=inside.length===1?[...inside,...outside]:[...outside,...inside];
          face(...rest.map(v=>edge(single,v)),out);
        }
      }
    }
    if(k%8===0)progress(35+Math.round(60*k/nz));
  }
  if(!positions.length)throw Error('EMPTY_HULL');
  return {buffer:encode(positions,normals,colors,min,max,estimate?'uncalibrated-preview':'user-scaled'),dimensions:{widthM:max[0]-min[0],heightM:max[1]-min[1],depthM:max[2]-min[2]},
    triangles:positions.length/9,method:views.length===1?'silhouette-extrusion':'visual-hull',views:views.length};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  self.onmessage=e=>{try{const result=reconstruct(e.data,value=>self.postMessage({progress:value}));self.postMessage(result,[result.buffer]);}catch(error){self.postMessage({error:error.message});}};
}
