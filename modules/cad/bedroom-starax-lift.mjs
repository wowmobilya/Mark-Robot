// Starax's 15 kg lift is purchased as a complete kit. Dimensions are millimetres.
export const staraxLift=Object.freeze({
  id:'starax-6014-g',sku:'S-6014-G',retailerSku:'STMS.6014.G',barcode:'8699415511816',
  minWidth:850,maxWidth:1150,depth:290,minDepth:320,height:900,loadKg:15,
  source:'https://www.starax.com.tr/urunler?product_cat_hierarchy=02.03&product_cat_level=3',
  retailer:'https://www.starwoodyapimarket.com/starax-6014-gri-gardrop-asansoru-gri-15-kg',
  instructions:'https://www.starax.com.tr/documents/archive/597839877e1eaa06ce541cbb1f738ab2.pdf'
});

export function staraxLiftFit({width,depth,height}={}){
  if(![width,depth,height].every(Number.isFinite))return {ok:false,reason:'dimensions'};
  if(width<staraxLift.minWidth||width>staraxLift.maxWidth)return {ok:false,reason:'width'};
  if(depth<staraxLift.minDepth)return {ok:false,reason:'depth'};
  if(height<staraxLift.height)return {ok:false,reason:'height'};
  return {ok:true,reason:null};
}

// Stowed installation. X starts at the left mounting face, Y points back and Z up.
// Visual sections follow the assembly sketch; the manufacturer template controls shop drilling.
export function staraxLiftLayout(width){
  if(!Number.isFinite(width)||width<staraxLift.minWidth||width>staraxLift.maxWidth)throw new RangeError('staraxLiftWidth');
  return {
    housing:[[0,497],[9,502],[113,502],[122,497],[158,332],[160,294],[149,259],
      [118,220],[98,204],[76,199],[13,199],[4,206],[0,220],[0,284],[9,298],[54,312],
      [66,323],[67,347],[55,404],[45,416],[9,425],[0,436]],
    arm:{pivot:[25,98,295],top:[25,277,887]},
    rail:{start:[25,277,887],end:[width-25,277,887],radius:12},
    pull:{start:[width/2,274,876],end:[width/2,247,0]}
  };
}

const minus=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function unit(vector){const length=Math.hypot(...vector);return vector.map(n=>n/length);}
const along=(point,axis,distance)=>point.map((n,i)=>n+axis[i]*distance);

// Produce our parametric mesh rather than distributing the supplier's illustration.
export function staraxLiftGeometry(width){
  const {housing,arm,rail,pull}=staraxLiftLayout(width),groups=[];
  function group(part,material){
    const g={part,material,positions:[],normals:[],indices:[]};groups.push(g);return g;
  }
  function face(g,vertices){
    const offset=g.positions.length/3,normal=unit(cross(minus(vertices[1],vertices[0]),minus(vertices[2],vertices[0])));
    for(const vertex of vertices){g.positions.push(...vertex);g.normals.push(...normal);}
    for(let i=1;i<vertices.length-1;i++)g.indices.push(offset,offset+i,offset+i+1);
  }
  function tube(g,a,b,r1,r2=r1,segments=16){
    const axis=unit(minus(b,a)),u=unit(cross(axis,Math.abs(axis[2])<.88?[0,0,1]:[0,1,0])),v=cross(axis,u);
    const circle=(center,radius)=>Array.from({length:segments},(_,k)=>{
      const t=k*2*Math.PI/segments;
      return center.map((n,i)=>n+radius*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));
    });
    const first=circle(a,r1),last=circle(b,r2),offset=g.positions.length/3;
    const slope=(r1-r2)/Math.hypot(...minus(b,a));
    for(const [k,p] of first.entries()){
      const radial=unit(minus(p,a)),n=unit(along(radial,axis,slope));
      g.positions.push(...p,...last[k]);g.normals.push(...n,...n);
      const j=(k+1)%segments;
      g.indices.push(offset+2*k,offset+2*j,offset+2*j+1,offset+2*k,offset+2*j+1,offset+2*k+1);
    }
    face(g,first.reverse());face(g,last);
  }
  for(const hand of [1,-1]){
    const side=hand===1?'left':'right',x=a=>hand===1?a:width-a;
    const body=group('housing-'+side,'grey'),accent=group('pivot-'+side,'dark'),lever=group('arm-'+side,'grey');
    // A bevelled C-shaped pressed enclosure. Its recessed waist remains open in side view.
    const ends=[0,22,25],rings=ends.map((depth,i)=>housing.map(([y,z])=>[x(depth),i===2?78+(y-78)*.974:y,i===2?350+(z-350)*.99:z]));
    for(let i=0;i<2;i++)for(let k=0;k<housing.length;k++){
      const j=(k+1)%housing.length,quad=[rings[i][k],rings[i][j],rings[i+1][j],rings[i+1][k]];
      face(body,hand===1?quad:quad.reverse());
    }
    // A scanline fill preserves the concave waist without a triangulation dependency.
    const levels=[...new Set(housing.map(p=>p[1]))].sort((a,b)=>a-b);
    for(let i=1;i<levels.length;i++){
      const z0=levels[i-1],z1=levels[i],mid=(z0+z1)/2;
      const edges=housing.flatMap((a,k)=>{
        const b=housing[(k+1)%housing.length];
        if(mid<=Math.min(a[1],b[1])||mid>=Math.max(a[1],b[1]))return [];
        return [z=>a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1])];
      }).sort((a,b)=>a(mid)-b(mid));
      for(let j=0;j<edges.length;j+=2){
        const [lo,hi]=edges.slice(j,j+2),points=[[lo(z0),z0],[hi(z0),z0],[hi(z1),z1],[lo(z1),z1]];
        for(const depth of [0,25]){
          let corners=points.map(([y,z])=>[x(depth),depth?78+(y-78)*.974:y,depth?350+(z-350)*.99:z]);
          corners=corners.filter((p,k)=>Math.hypot(...minus(p,corners[(k+3)%4]))>.001);
          if(corners.length>=3)face(body,(depth===25)===(hand===1)?corners:corners.reverse());
        }
      }
    }
    tube(accent,[x(23),98,295],[x(32),98,295],23,23,24);
    tube(body,[x(31),98,295],[x(34),98,295],13,12,24);
    const pivot=[x(arm.pivot[0]),...arm.pivot.slice(1)],top=[x(arm.top[0]),...arm.top.slice(1)];
    const axis=unit(minus(top,pivot)),across=unit(cross([1,0,0],axis));
    const section=[[-7,-11],[-5,-13],[5,-13],[7,-11],[7,11],[5,13],[-5,13],[-7,11]];
    const stations=[pivot,along(top,axis,-7)].map(c=>section.map(([dx,r])=>along([c[0]+dx,c[1],c[2]],across,r)));
    for(let i=0;i<section.length;i++){const j=(i+1)%section.length;face(lever,[stations[0][i],stations[1][i],stations[1][j],stations[0][j]]);}
    tube(body,[x(14),277,887],[x(43),277,887],13,13,24);
    tube(accent,[x(14),277,887],[x(16),277,887],8.5);
  }
  const chrome=group('telescopic-rail','metal'),collar=group('rail-collars','grey');
  const at=x=>[x,rail.start[1],rail.start[2]];
  const joint=width*.58;
  tube(chrome,at(39),at(joint),rail.radius);
  tube(chrome,at(joint),at(width-39),10.8);
  tube(collar,at(joint-3),at(joint+3),12.5);
  const hook=group('pull-socket','grey'),handle=group('pull-handle','grey'),grip=group('pull-grip','dark');
  tube(hook,at(width/2-9),at(width/2+9),13,13,24);
  const pullAxis=unit(minus(pull.start,pull.end));
  tube(handle,along(pull.end,pullAxis,72),pull.start,4.4);
  tube(grip,along(pull.end,pullAxis,1),along(pull.end,pullAxis,8),10,12.5);
  tube(grip,along(pull.end,pullAxis,8),along(pull.end,pullAxis,64),12.5,7);
  tube(handle,along(pull.end,pullAxis,64),along(pull.end,pullAxis,76),7,5);
  return groups;
}
