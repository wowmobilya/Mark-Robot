// Bake short-range diffuse visibility from the assembled boards, once per edit.
// Moving leaves and drawers do not cast permanent shade into open compartments.
const fixedPanel=/^(?:base|back(?:-\d+)?|top|upright-\d+|bay-\d+-shelf-\d+|plinth-.+)$/;
const reach=.42;
const hemisphere=Array.from({length:16},(_,i)=>{
  const r=Math.sqrt((i+.5)/16),angle=(i+.5)*2.39996323;
  return [r*Math.cos(angle),r*Math.sin(angle),Math.sqrt(1-r*r)];
});

function intersectsAt(point,inverse,box){
  let entry=0,exit=reach;
  for(let k=0;k<3;k++){
    const near=(box.min[k]-point[k])*inverse[k],far=(box.max[k]-point[k])*inverse[k];
    entry=Math.max(entry,Math.min(near,far));exit=Math.min(exit,Math.max(near,far));
    if(exit<=entry)return reach;
  }
  return entry;
}

export function shadeWardrobePanels(model,bin,parts,append){
  function floats(id){
    const a=model.accessors[id],v=model.bufferViews[a.bufferView];
    return new Float32Array(bin.buffer,bin.byteOffset+v.byteOffset+(a.byteOffset||0),v.byteLength/4);
  }
  const boards=[];
  for(const [i,part] of parts.entries()){
    if(part.type!=='panel'||!fixedPanel.test(part.wardrobeLocalId||part.id))continue;
    const primitive=model.meshes[i].primitives[0],position=model.accessors[primitive.attributes.POSITION];
    // A bored or rebated panel still blocks diffuse light. Preserve its
    // exact mesh and holes; only retessellate the plain rectangular faces.
    if(position.count!==24||primitive.attributes.COLOR_0!==undefined){
      if(!part.atticCut&&!part.atticProfile&&!part.outline?.length)
        boards.push({min:position.min,max:position.max});
      continue;
    }
    const xyz=floats(primitive.attributes.POSITION),normal=floats(primitive.attributes.NORMAL);
    // Sloped/tapered panels keep their true mesh without introducing an oversized box.
    const axial=[0,1,2].every(k=>[0,1,2,3,4,5,6,7].every(j=>
      Math.min(Math.abs(xyz[3*j+k]-position.min[k]),Math.abs(xyz[3*j+k]-position.max[k]))<.00001));
    if(axial)boards.push({primitive,position,xyz,normal,min:position.min,max:position.max});
  }
  function attribute(data,type,count,extra={}){
    return model.accessors.push({bufferView:append(data,34962),componentType:data instanceof Uint8Array?5121:5126,
      type,count,...extra})-1;
  }
  for(const board of boards){
    if(!board.primitive)continue;
    const {primitive,position,xyz,normal}=board,uv=floats(primitive.attributes.TEXCOORD_0);
    const others=boards.filter(b=>b!==board&&[0,1,2].every(k=>b.min[k]<=board.max[k]+reach&&b.max[k]>=board.min[k]-reach));
    if(!others.length)continue;
    const positions=Array.from(xyz),normals=Array.from(normal),coords=Array.from(uv),colors=Array(24*4).fill(255);
    const oldIndex=model.accessors[primitive.indices],oldView=model.bufferViews[oldIndex.bufferView];
    const indices=Array.from(new Uint32Array(bin.buffer,bin.byteOffset+oldView.byteOffset,oldIndex.count).subarray(12));
    for(const start of [0,4]){
      const origin=xyz.slice(start*3,start*3+3),n=normal.slice(start*3,start*3+3);
      const axis=offset=>[0,1,2].map(k=>xyz[(start+offset)*3+k]-origin[k]);
      const u=axis(1),v=axis(3),width=Math.hypot(...u),height=Math.hypot(...v);
      const nx=Math.min(36,Math.max(2,Math.ceil(width/.095))),ny=Math.min(36,Math.max(2,Math.ceil(height/.095)));
      const directions=hemisphere.map(([x,y,z])=>[0,1,2].map(k=>1/(u[k]/width*x+v[k]/height*y+n[k]*z)));
      const first=positions.length/3;
      for(let row=0;row<=ny;row++)for(let col=0;col<=nx;col++){
        const a=col/nx,b=row/ny,point=origin.map((value,k)=>value+a*u[k]+b*v[k]);
        positions.push(...point);normals.push(...n);
        // A 1 mm bias along the surface and into its boundary avoids rays hitting
        // the wrong side of a shared, exactly coplanar CAD edge.
        const rayOrigin=point.map((value,k)=>value+n[k]*.001+(.5-a)*.002*u[k]/width+(.5-b)*.002*v[k]/height);
        let blocked=0;
        for(const inverse of directions){
          let dist=reach;
          for(const other of others)dist=Math.min(dist,intersectsAt(rayOrigin,inverse,other));
          blocked+=(1-dist/reach)**2;
        }
        const shade=Math.round(255*(1-.58*blocked/directions.length));
        colors.push(shade,shade,shade,255);
        for(let k=0;k<2;k++)coords.push(uv[2*start+k]+a*(uv[2*(start+1)+k]-uv[2*start+k])+b*(uv[2*(start+3)+k]-uv[2*start+k]));
        if(row===ny||col===nx)continue;
        const i=first+row*(nx+1)+col,j=i+nx+1;
        if(start===0)indices.push(i,j,i+1,i+1,j,j+1);
        else indices.push(i,i+1,j,i+1,j+1,j);
      }
    }
    const count=positions.length/3;
    primitive.attributes={POSITION:attribute(new Float32Array(positions),'VEC3',count,{min:position.min,max:position.max}),
      NORMAL:attribute(new Float32Array(normals),'VEC3',count),TEXCOORD_0:attribute(new Float32Array(coords),'VEC2',count),
      COLOR_0:attribute(new Uint8Array(colors),'VEC4',count,{normalized:true})};
    primitive.indices=model.accessors.push({bufferView:append(new Uint16Array(indices),34963),componentType:5123,type:'SCALAR',count:indices.length})-1;
  }
}
