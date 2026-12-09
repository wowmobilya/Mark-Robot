const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
const at=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const tau=Math.PI*2,epsilon=.00006;

function readGeometry(buffer,images){
  const dv=new DataView(buffer),size=dv.getUint32(12,true),base=28+size;
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,size)));
  function data(id){
    const a=model.accessors[id],v=model.bufferViews[a.bufferView];
    const type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType];
    return new type(buffer,base+(v.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type]));
  }
  const materials=model.materials.map((m,id)=>{
    const p=m.pbrMetallicRoughness;
    return {id:id+3,base:p.baseColorFactor.slice(0,3),metal:p.metallicFactor,rough:p.roughnessFactor,maps:images[m.name],transmission:m.extensions?.KHR_materials_transmission?.transmissionFactor??0,emit:m.emissiveFactor||[0,0,0]};
  });
  const list=[],scale=model.nodes[0].scale,subjectMin=[Infinity,Infinity,Infinity],subjectMax=[-Infinity,-Infinity,-Infinity];
  let studio=false;
  for(const mesh of model.meshes)for(const p of mesh.primitives){
    const architecture=mesh.extras?.previewOnly&&mesh.extras.roomPreset==='studio';
    if(architecture)studio=true;
    const basis=architecture?[1,1,1]:scale;
    const pos=data(p.attributes.POSITION),normal=data(p.attributes.NORMAL),uv=p.attributes.TEXCOORD_0!==undefined?data(p.attributes.TEXCOORD_0):null;
    const indices=data(p.indices),colorId=p.attributes.COLOR_0;
    const colours=colorId===undefined?null:data(colorId);
    const stride=model.accessors[colorId]?.type==='VEC4'?4:3,range=colours instanceof Uint8Array?255:colours instanceof Uint16Array?65535:1;
    const colourAt=idx=>[0,1,2].map(k=>colours[idx*stride+k]/range);
    function vertex(idx,arr){return [arr[idx*3]*basis[0],arr[idx*3+1]*basis[1],arr[idx*3+2]*basis[2]];}
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2],origin=vertex(a,pos),bPos=vertex(b,pos),cPos=vertex(c,pos);
      const first=sub(bPos,origin),second=sub(cPos,origin);
      if(dot(cross(first,second),cross(first,second))<1e-21)continue;
      const na=vertex(a,normal),nb=vertex(b,normal),nc=vertex(c,normal);
      let tex=null,tangent=null,bitangent=null;
      if(uv&&materials[p.material].maps){
        tex=[uv[a*2],uv[a*2+1],uv[b*2]-uv[a*2],uv[b*2+1]-uv[a*2+1],uv[c*2]-uv[a*2],uv[c*2+1]-uv[a*2+1]];
        const det=tex[2]*tex[5]-tex[4]*tex[3];
        if(Math.abs(det)>1e-12){
          tangent=unit(mul(sub(mul(first,tex[5]),mul(second,tex[3])),1/det));
          bitangent=unit(mul(sub(mul(second,tex[2]),mul(first,tex[4])),1/det));
        }
      }
      const lo=origin.map((v,k)=>Math.min(v,bPos[k],cPos[k])-1e-7),hi=origin.map((v,k)=>Math.max(v,bPos[k],cPos[k])+1e-7);
      if(!architecture){
        for(let k=0;k<3;k++){subjectMin[k]=Math.min(subjectMin[k],lo[k]);subjectMax[k]=Math.max(subjectMax[k],hi[k]);}
      }
      const ca=colours?colourAt(a):null;
      list.push({origin,first,second,na,nb:sub(nb,na),nc:sub(nc,na),tex,tangent,bitangent,lo,hi,
        color:ca?[ca,sub(colourAt(b),ca),sub(colourAt(c),ca)]:null,mid:mul(add(lo,hi),.5),mat:materials[p.material]});
    }
  }
  if(!list.length)throw Error('PHOTO_EMPTY');
  function branch(tris){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(const t of tris)for(let k=0;k<3;k++){lo[k]=Math.min(t.lo[k],lo[k]);hi[k]=Math.max(t.hi[k],hi[k]);}
    if(tris.length<=6)return {lo,hi,tris};
    const span=sub(hi,lo),axis=span.indexOf(Math.max(...span));tris.sort((a,b)=>a.mid[axis]-b.mid[axis]);
    const middle=tris.length>>1;return {lo,hi,a:branch(tris.slice(0,middle)),b:branch(tris.slice(middle))};
  }
  const extension='KHR_lights_punctual',source=model.extensions?.[extension]?.lights??[];
  const spots=model.nodes.flatMap(node=>{
    const light=source[node.extensions?.[extension]?.light];
    if(light?.type!=='spot')return [];
    const [x,y,z,w]=node.rotation;
    const direction=[-2*(x*z+w*y),-2*(y*z-w*x),2*(x*x+y*y)-1].map((n,i)=>n*scale[i]);
    return [{...light,direction,position:node.translation.map((n,i)=>n*scale[i]),
      inner:Math.cos(light.spot.innerConeAngle),outer:Math.cos(light.spot.outerConeAngle)}];
  });
  return {...branch(list),spots,studio,subjectMin,subjectMax};
}

function intersect(tree,o,d,limit=Infinity,shadow=false){
  const inv=[1/(d[0]||1e-24),1/(d[1]||1e-24),1/(d[2]||1e-24)];
  let best=null,nearest=limit;
  function visit(node){
    let near=0,far=nearest;
    for(let k=0;k<3;k++){
      const a=(node.lo[k]-o[k])*inv[k],b=(node.hi[k]-o[k])*inv[k];
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));if(near>far)return false;
    }
    if(!node.tris){
      if(visit(node.a)&&shadow)return true;
      return visit(node.b);
    }
    for(const tri of node.tris){
      if(shadow&&tri.mat.transmission>.8)continue;
      const e=tri.first,f=tri.second,px=d[1]*f[2]-d[2]*f[1],py=d[2]*f[0]-d[0]*f[2],pz=d[0]*f[1]-d[1]*f[0];
      const det=e[0]*px+e[1]*py+e[2]*pz;if(Math.abs(det)<1e-12)continue;
      const tx=o[0]-tri.origin[0],ty=o[1]-tri.origin[1],tz=o[2]-tri.origin[2],u=(tx*px+ty*py+tz*pz)/det;
      if(u<0||u>1)continue;
      const qx=ty*e[2]-tz*e[1],qy=tz*e[0]-tx*e[2],qz=tx*e[1]-ty*e[0],v=(d[0]*qx+d[1]*qy+d[2]*qz)/det;
      if(v<0||v+u>1)continue;
      const dist=(f[0]*qx+f[1]*qy+f[2]*qz)/det;
      if(dist>epsilon&&dist<nearest){
        if(shadow){best=true;return true;}
        nearest=dist;best={tri,dist,u,v};
      }
    }
    return false;
  }
  visit(tree);return best;
}

// Decode the same locally licensed RGBE photograph as the interactive PBR studio.
// Radiance uses scanline RLE for each component, followed by a shared exponent.
function readEnvironment(buffer){
  const bytes=new Uint8Array(buffer),header=new TextDecoder().decode(bytes.subarray(0,400));
  const match=/-Y (\d+) \+X (\d+)\r?\n/.exec(header);if(!match)throw Error('PHOTO_LIGHT');
  const h=Number(match[1]),w=Number(match[2]),pixels=new Float32Array(w*h*3),row=new Uint8Array(w*4);
  let cursor=match.index+match[0].length;
  for(let y=0;y<h;y++){
    if(bytes[cursor]!==2||bytes[cursor+1]!==2)throw Error('PHOTO_LIGHT');cursor+=4;
    for(let c=0;c<4;c++){
      let x=0;while(x<w){
        const code=bytes[cursor++],repeat=code>128,n=repeat?code-128:code;
        if(!n||x+n>w||cursor>=bytes.length)throw Error('PHOTO_LIGHT');
        if(repeat){row.fill(bytes[cursor++],c*w+x,c*w+x+n);x+=n;}
        else{row.set(bytes.subarray(cursor,cursor+n),c*w+x);cursor+=n;x+=n;}
      }
    }
    for(let x=0;x<w;x++){
      const exp=row[w*3+x],factor=exp?2**(exp-136):0;
      for(let c=0;c<3;c++)pixels[(y*w+x)*3+c]=(row[c*w+x]+.5)*factor;
    }
  }
  return dir=>{
    const phi=(Math.atan2(dir[2],dir[0])/tau+.92)%1,theta=Math.acos(clamp(dir[1],-1,1))/Math.PI;
    const i=(Math.min(h-1,Math.floor(theta*h))*w+Math.floor((phi+1)%1*w))*3;
    return [pixels[i],pixels[i+1],pixels[i+2]];
  };
}

const srgb=Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
function texture(image,u,v,linear){
  const x=(u-Math.floor(u))*image.width,y=(v-Math.floor(v))*image.height,ix=Math.floor(x),iy=Math.floor(y);
  const fx=x-ix,fy=y-iy,nx=(ix+1)%image.width,ny=(iy+1)%image.height,data=image.data;
  const indices=[(iy*image.width+ix)*4,(iy*image.width+nx)*4,(ny*image.width+ix)*4,(ny*image.width+nx)*4];
  const ch=c=>{const s=indices.map(i=>linear?srgb[data[i+c]]:data[i+c]/255);return (s[0]*(1-fx)+s[1]*fx)*(1-fy)+(s[2]*(1-fx)+s[3]*fx)*fy;};
  return [ch(0),ch(1),ch(2)];
}
function surface(hit,d){
  const {tri:t,u,v}=hit,m=t.mat;
  let n=unit(add(at(t.na,t.nb,u),mul(t.nc,v))),base=m.base,rough=m.rough;
  if(dot(n,d)>0)n=mul(n,-1);
  const geometric=n;
  if(t.tex){
    const uv=t.tex,x=uv[0]+uv[2]*u+uv[4]*v,y=uv[1]+uv[3]*u+uv[5]*v;
    base=texture(m.maps.color,x,y,true);rough=texture(m.maps.orm,x,y,false)[1];
    if(t.tangent&&t.bitangent){
      const bump=texture(m.maps.normal,x,y,false);
      n=unit(add(add(n,mul(t.tangent,(2*bump[0]-1)*.42)),mul(t.bitangent,(2*bump[1]-1)*.42)));
    }
  }
  if(t.color){
    const rgb=add(at(t.color[0],t.color[1],u),mul(t.color[2],v));
    base=base.map((value,i)=>value*rgb[i]);
  }
  return {id:m.id,n,geometric,base,rough,metal:m.metal,transmission:m.transmission,emit:m.emit};
}

function render({geometry,images,environment,width,height,corner}){
  const world=readGeometry(geometry,images),studio=readEnvironment(environment);
  const lo=world.subjectMin,hi=world.subjectMax;
  const span=sub(hi,lo),mid=mul(add(hi,lo),.5),floor=lo[1]-.00015;
  const size=Math.max(...span),turn=(corner?207:world.studio?164:158)*Math.PI/180,elev=(world.studio?9:7)*Math.PI/180;
  const outward=[Math.sin(turn)*Math.cos(elev),Math.sin(elev),Math.cos(turn)*Math.cos(elev)];
  const front=mul(outward,-1),right=unit(cross(front,[0,1,0])),up=cross(right,front);
  const slope=Math.tan(25*Math.PI/360),aspect=width/height;
  let distance=0;
  for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]]){
    const p=sub([x,y,z],mid),forward=dot(p,outward);
    distance=Math.max(distance,forward+Math.max(Math.abs(dot(p,up))/(slope*.82),Math.abs(dot(p,right))/(aspect*slope*.85)));
  }
  const eye=at(mid,outward,distance),floorSurface={id:2,n:[0,1,0],geometric:[0,1,0],base:[.70,.65,.58],rough:.85,metal:0,emit:[0,0,0]};
  const lights=[
    {pos:add(mid,mul([-.90,1.10,-1.18],size)),u:mul([.66,0,0],size),v:mul([0,.58,0],size),radiance:[3.8,3.52,3.15]},
    {pos:add(mid,mul([1.28,.55,-.48],size)),u:mul([0,0,.42],size),v:mul([0,.65,0],size),radiance:[1.02,1.13,1.28]}
  ];
  let seed=1;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function first(o,d){
    const floorT=!world.studio&&d[1]<-1e-6?(floor-o[1])/d[1]:Infinity;
    const hit=intersect(world,o,d,floorT>epsilon?floorT:Infinity);
    if(hit)return {p:at(o,d,hit.dist),s:surface(hit,d),dist:hit.dist};
    if(floorT>epsilon&&Number.isFinite(floorT))return {p:at(o,d,floorT),s:floorSurface,dist:floorT,ground:true};
    return null;
  }
  function hemisphere(n){
    const t=unit(cross(Math.abs(n[1])>.96?[1,0,0]:[0,1,0],n)),b=cross(n,t);
    const r=Math.sqrt(random()),phi=random()*tau;
    return add(add(mul(t,r*Math.cos(phi)),mul(b,r*Math.sin(phi))),mul(n,Math.sqrt(1-r*r)));
  }
  function backdrop(y){const t=clamp(.57+y*.45);return [.91+t*.19,.85+t*.21,.77+t*.23];}
  const total=width*height,materialIds=new Int16Array(total),normalGuide=new Int8Array(total*3),depthGuide=new Float32Array(total);
  const albedo=new Float32Array(total*3),reflective=new Uint8Array(total);
  let guidePixel=0,guideSample=0;
  function guide(hit){
    const i=guidePixel,s=hit?.s,id=s?.id||1;
    if(guideSample!==0){if(materialIds[i]!==id)materialIds[i]=-1;return;}
    materialIds[i]=id;depthGuide[i]=hit?.dist||0;reflective[i]=s?.transmission>0?2:s?.metal>.5?1:0;
    for(let c=0;c<3;c++){
      normalGuide[3*i+c]=Math.round((s?.geometric[c]||0)*127);
      albedo[3*i+c]=s&&s.metal<.5?Math.max(.035,s.base[c]):1;
    }
  }
  function shade(o,d,depth=0){
    const hit=first(o,d);
    if(!depth)guide(hit);
    if(!hit)return depth?studio(d):backdrop(d[1]);
    const {s,p,ground}=hit,n=s.n,orig=at(p,s.geometric,epsilon*3),v=mul(d,-1),nv=clamp(dot(n,v),.00001,1);
    // Reflected rays see the photographed walls beyond the edge of the finite
    // product sweep. Nearby boards and the actual floor still occlude that panorama.
    const reach=ground?Math.hypot(p[0]-mid[0],p[2]-mid[2])/size:0;
    if(depth&&ground&&reach>2.8)return studio(d);
    if(ground&&(Math.abs(p[0]-mid[0])>size*4||Math.abs(p[2]-mid[2])>size*4))return backdrop(d[1]);
    if(s.transmission>0&&depth<4){
      const through=shade(at(p,d,epsilon*4),d,depth+1);
      const reflected=studio(sub(d,mul(n,2*dot(d,n))));
      const fresnel=.04+.96*(1-nv)**5;
      return through.map((value,c)=>value*s.base[c]*s.transmission*(1-fresnel)+reflected[c]*fresnel);
    }
    const f0=s.base.map(c=>.039*(1-s.metal)+c*s.metal);
    const sum=[...s.emit],a2=Math.max(.008,s.rough*s.rough)**2;
    for(let l=0;l<lights.length;l++){
      const box=lights[l],count=depth?1:(l===0?4:2);
      for(let i=0;i<count;i++){
        const u=(i%2+random())/2*2-1,vv=count>2?(Math.floor(i/2)+random())-1:random()*2-1;
        const to=sub(add(at(box.pos,box.u,u),mul(box.v,vv)),p),r2=dot(to,to),r=Math.sqrt(r2),dir=mul(to,1/r),nl=dot(n,dir);
        if(nl<=0||intersect(world,orig,dir,r-epsilon,true))continue;
        const half=unit(add(v,dir)),nh=clamp(dot(n,half)),vh=clamp(dot(v,half)),fres=(1-vh)**5;
        const denom=nh*nh*(a2-1)+1,ggx=a2/(Math.PI*denom*denom);
        const visibility=.5/(nl*Math.sqrt(nv*nv*(1-a2)+a2)+nv*Math.sqrt(nl*nl*(1-a2)+a2)+.00001);
        const gain=nl*size*size/(r2*count);
        for(let c=0;c<3;c++){
          const F=f0[c]+(1-f0[c])*fres;
          // Polished metal's narrow highlight is importance-sampled by the reflection
          // below; adding it again through a sparse box sample makes isolated fireflies.
          const specular=s.metal>.9&&s.rough<.12?0:Math.PI*ggx*visibility*F;
          sum[c]+=box.radiance[c]*gain*(s.base[c]*(1-F)*(1-s.metal)+specular);
        }
      }
    }
    for(const light of world.spots){
      if(Math.abs(light.position[1]-p[1])>=light.range||Math.abs(light.position[0]-p[0])>=light.range)continue;
      const to=sub(light.position,p),r2=dot(to,to);
      if(r2>light.range**2||r2<epsilon)continue;
      const r=Math.sqrt(r2),dir=mul(to,1/r),nl=dot(n,dir),angle=-dot(dir,light.direction);
      if(nl<=0||angle<=light.outer||intersect(world,orig,dir,r-epsilon,true))continue;
      const t=clamp((angle-light.outer)/(light.inner-light.outer));
      const gain=light.intensity*nl*t*t*(3-2*t)*(1-(r/light.range)**4)**2/(Math.PI*r2);
      for(let c=0;c<3;c++)sum[c]+=s.base[c]*(1-s.metal)*light.color[c]*gain;
    }
    // A cosine-sampled diffuse bounce gives recessed shelves real occlusion and
    // lets light reflected from a neighbouring board tint the receiving surface.
    const rays=depth?1:3,ambient=[0,0,0];
    for(let i=0;i<rays;i++){
      const dir=hemisphere(n),other=intersect(world,orig,dir,size*1.5);
      if(other){
        const mat=other.tri.mat;
        for(let c=0;c<3;c++)ambient[c]+=.12+.16*(mat.maps?[.46,.33,.20][c]:mat.base[c]);
      }else{
        const sky=clamp(.68+.33*dir[1]);
        ambient[0]+=.67*sky;ambient[1]+=.70*sky;ambient[2]+=.74*sky;
      }
    }
    for(let c=0;c<3;c++)sum[c]+=s.base[c]*(1-s.metal)*ambient[c]/rays;
    if(s.metal>.24||s.rough<.25){
      let ray=unit(sub(d,mul(n,2*dot(d,n))));
      if(s.rough>.02)ray=unit(add(ray,mul(hemisphere(n),s.rough*s.rough*.8)));
      const reflection=depth?studio(ray):shade(orig,ray,depth+1);
      for(let c=0;c<3;c++)sum[c]+=reflection[c]*(f0[c]+(1-f0[c])*(1-nv)**5);
    }
    if(ground){
      const fog=clamp((reach-.35)/3.6);const bg=backdrop(d[1]);
      for(let c=0;c<3;c++)sum[c]+=fog*(bg[c]-sum[c]);
      if(depth&&reach>1){
        const env=studio(d),f=clamp((reach-1)/1.8),blend=f*f*(3-2*f);
        for(let c=0;c<3;c++)sum[c]+=blend*(env[c]-sum[c]);
      }
    }
    return sum;
  }
  function display(x){
    x=Math.max(0,x)*.92;
    const film=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14));
    return (film<=.0031308?film*12.92:1.055*film**(1/2.4)-.055)*255;
  }
  const pixels=new Uint8ClampedArray(total*4);
  let illumination=new Float32Array(total*3),filtered=new Float32Array(total*3);
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      // Supersampling is deterministic, so an identical design is repeatable.
      seed=((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0)||1;
      const rgb=[0,0,0];guidePixel=y*width+x;
      for(let sample=0;sample<4;sample++){
        guideSample=sample;
        const xx=(2*(x+((sample%2)+.5)/2)/width-1)*slope*aspect;
        const yy=(1-2*(y+(Math.floor(sample/2)+.5)/2)/height)*slope;
        const dir=unit(add(at(front,right,xx),mul(up,yy))),color=shade(eye,dir);
        for(let c=0;c<3;c++)rgb[c]+=color[c]*.25;
      }
      const q=guidePixel*3;
      for(let c=0;c<3;c++)illumination[q+c]=rgb[c]/albedo[q+c];
    }
    if(y%32===0)postMessage({progress:Math.floor((y+1)/height*92)});
  }
  // Edge-aware à trous filtering in linear irradiance space. Keep photographed grain in
  // a separate albedo guide, so additional shadow samples do not smear wood or door gaps.
  for(const step of [1,2,4]){
    for(let i=0;i<total;i++){
      const k=i*3,id=materialIds[i],x=i%width,y=Math.floor(i/width);
      let r=illumination[k]*4,g=illumination[k+1]*4,b=illumination[k+2]*4,sum=4;
      if(id>1&&(!reflective[i]||reflective[i]===1&&step===1)){
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          if(!dx&&!dy)continue;
          const nx=x+dx*step,ny=y+dy*step;if(nx<0||nx>=width||ny<0||ny>=height)continue;
          const j=ny*width+nx,h=j*3;
          if(id!==materialIds[j]||Math.abs(depthGuide[i]-depthGuide[j])>size*.006*step+.007*depthGuide[i])continue;
          const normal=normalGuide[k]*normalGuide[h]+normalGuide[k+1]*normalGuide[h+1]+normalGuide[k+2]*normalGuide[h+2];
          if(normal<15400)continue;
          const delta=Math.abs(illumination[k]-illumination[h])+Math.abs(illumination[k+1]-illumination[h+1])+Math.abs(illumination[k+2]-illumination[h+2]);
          const w=(dx&&dy?1:2)/(1+delta*(reflective[i]?12:step*.55));
          r+=w*illumination[h];g+=w*illumination[h+1];b+=w*illumination[h+2];sum+=w;
        }
      }
      filtered[k]=r/sum;filtered[k+1]=g/sum;filtered[k+2]=b/sum;
    }
    [illumination,filtered]=[filtered,illumination];
  }
  for(let i=0;i<total;i++){
    for(let c=0;c<3;c++)pixels[i*4+c]=display(illumination[i*3+c]*albedo[i*3+c]);
    pixels[i*4+3]=255;
  }
  return pixels;
}
self.onmessage=event=>{
  try{
    const pixels=render(event.data);
    postMessage({pixels:pixels.buffer},[pixels.buffer]);
  }catch{postMessage({error:'PHOTO_RENDER'});}
};
