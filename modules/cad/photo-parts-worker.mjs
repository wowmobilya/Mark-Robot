import {outlineFromMask} from '../../cad-photo-contour.mjs';

// Planar parts should be fully in frame on a contrasting background. A small
// raster bounds memory and keeps the review interactive on mobile devices.
export function findVisibleParts(pixels,width,height){
  const count=width*height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||count>512*512||pixels.length!==count*4)throw Error('image');
  const bins=new Map();
  function sample(i){
    if(pixels[i*4+3]<=127)return;
    const k=i*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2],key=(r>>5)*64+(g>>5)*8+(b>>5);
    const bin=bins.get(key)||[0,0,0,0];
    bin[0]++;bin[1]+=r;bin[2]+=g;bin[3]+=b;bins.set(key,bin);
  }
  for(let x=0;x<width;x++){sample(x);sample((height-1)*width+x);}
  for(let y=1;y<height-1;y++){sample(y*width);sample(y*width+width-1);}
  const ranked=[...bins.values()].sort((a,b)=>b[0]-a[0]);
  const backdrop=ranked.filter(bin=>bin[0]>=ranked[0][0]*.2).slice(0,5)
    .map(([n,r,g,b])=>[r/n,g/n,b/n]);
  function near(i,c,tolerance){
    const k=i*4;
    return Math.max(Math.abs(pixels[k]-c[0]),Math.abs(pixels[k+1]-c[1]),Math.abs(pixels[k+2]-c[2]))<tolerance;
  }
  const mask=new Uint8Array(count);
  for(let i=0;i<count;i++)mask[i]=pixels[i*4+3]>127&&!backdrop.some(color=>near(i,color,32))?1:0;
  const queue=new Int32Array(count);
  function flood(start,available,match){
    let size=1;queue[0]=start;available[start]=0;
    function visit(i){if(available[i]&&match(i)){available[i]=0;queue[size++]=i;}}
    for(let j=0;j<size;j++){
      const i=queue[j],x=i%width;
      if(x)visit(i-1);
      if(x+1<width)visit(i+1);
      if(i>=width)visit(i-width);
      if(i+width<count)visit(i+width);
    }
    return size;
  }
  function region(indices){
    let x0=width,x1=0,y0=height,y1=0;
    for(const i of indices){const x=i%width,y=Math.floor(i/width);x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);}
    if(!x0||!y0||x1===width-1||y1===height-1||x1-x0<5||y1-y0<5)return;
    const w=x1-x0+1,h=y1-y0+1,local=new Uint8Array(w*h);
    for(const i of indices)local[(Math.floor(i/width)-y0)*w+i%width-x0]=1;
    const seed=indices[0],points=outlineFromMask(local,w,h,seed%width-x0,Math.floor(seed/width)-y0);
    if(points.length<3||points.hasInteriorRings)return;
    return {points:points.map(([x,y])=>[x+x0,y+y0]),area:indices.length};
  }
  const minArea=Math.max(64,Math.ceil(count*.004)),proposals=[],colored=new Uint8Array(count);
  for(let i=0;i<count;i++){
    if(!mask[i])continue;
    const size=flood(i,mask,()=>true);
    if(size<minArea)continue;
    const component=queue.slice(0,size);
    // Keep distinct, touching flat panels when most of the silhouette is
    // explained by a few sizeable connected colour regions.
    for(const p of component)colored[p]=1;
    let covered=0;
    const panels=[];
    for(const p of component){
      if(!colored[p])continue;
      const color=pixels.subarray(p*4,p*4+3);
      const n=flood(p,colored,k=>near(k,color,34));
      if(n<Math.max(minArea,size*.075))continue;
      const panel=region(queue.subarray(0,n));
      if(panel){panels.push(panel);covered+=n;}
    }
    if(panels.length>=2&&covered>=size*.86)proposals.push(...panels);
    else {const whole=region(component);if(whole)proposals.push(whole);}
  }
  return proposals.sort((a,b)=>b.area-a.area).slice(0,32);
}

if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  self.onmessage=({data})=>{
    try{self.postMessage({parts:findVisibleParts(new Uint8ClampedArray(data.pixels),data.width,data.height)});}
    catch{self.postMessage({error:true});}
  };
}
