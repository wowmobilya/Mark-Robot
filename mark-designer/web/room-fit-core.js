/* Room-fit preview for Mark Designer. Original implementation; no external assets.
   All coordinates are millimetres. Projected hulls are conservative envelopes,
   not a navigation, doorway, structural or collision certification. */
(function(root,factory){
  "use strict";
  if(typeof module==="object"&&module.exports)module.exports=factory();
  else root.MarkRoomFit=factory();
})(globalThis,function(){
  "use strict";
  const max=100000,eps=1e-6;
  function finite(n){return typeof n==="number"&&Number.isFinite(n);}
  function size(n){if(!finite(n)||n<=0||n>max)throw Error("roomDimension");return n;}
  function offset(n){if(!finite(n)||n<0||n>max)throw Error("roomOffset");return n;}
  // Convex projection of each solid's top/bottom rings. A concave solid may
  // occupy less space than this conservative hull; it is not an exact collision model.
  function hull(points){
    const sorted=points.map(p=>[p[0],p[1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
      .filter((p,i,a)=>!i||p[0]!==a[i-1][0]||p[1]!==a[i-1][1]);
    if(sorted.length<3)return sorted;
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const half=seq=>{const out=[];for(const p of seq){while(out.length>=2&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p);}return out;};
    const lower=half(sorted),upper=half([...sorted].reverse());return [...lower.slice(0,-1),...upper.slice(0,-1)];
  }
  function footprint(mesh){
    if(!Array.isArray(mesh?.parts)||!mesh.parts.length||mesh.parts.length>256)throw Error("roomModel");
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    const raw=mesh.parts.map(p=>{
      if(!Array.isArray(p.center)||!Array.isArray(p.half)||p.center.length!==3||p.half.length!==3||
         !p.center.every(finite)||!p.half.every(n=>finite(n)&&n>0))throw Error("roomModel");
      const x=p.center[0]-p.half[0],y=p.center[1]-p.half[1],right=p.center[0]+p.half[0],bottom=p.center[1]+p.half[1];
      if(![x,y,right,bottom].every(finite))throw Error("roomModel");
      minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,right);maxY=Math.max(maxY,bottom);
      return {x,y,width:right-x,depth:bottom-y};
    });
    const width=size(maxX-minX),depth=size(maxY-minY);
    const boxes=raw.map(b=>({...b,x:b.x-minX,y:b.y-minY}));
    const polygons=mesh.parts.map((p,i)=>{
      const b=boxes[i],fallback=[[b.x,b.y],[b.x+b.width,b.y],[b.x+b.width,b.y+b.depth],[b.x,b.y+b.depth]];
      if(!Array.isArray(p.rings)||p.rings.length!==2||p.rings.some(r=>!Array.isArray(r)||r.length<3||r.length>40000))return fallback;
      const points=p.rings.flat();
      if(points.some(v=>!Array.isArray(v)||v.length!==3||!v.every(finite)))throw Error("roomModel");
      const projected=hull(points.map(([x,y])=>[x-minX,y-minY]));
      if(projected.length<3)return fallback;
      if(projected.some(([x,y])=>x<b.x-eps||x>b.x+b.width+eps||y<b.y-eps||y>b.y+b.depth+eps))throw Error("roomModel");
      return projected;
    });
    return {width,depth,boxes,polygons};
  }
  function layout(model,room){
    const rw=size(room.width),rd=size(room.depth),x=offset(room.x),y=offset(room.y),gap=offset(room.clearance);
    const w=size(model.width),d=size(model.depth),rotation=room.rotation;
    if(![0,90,180,270].includes(rotation))throw Error("roomRotation");
    const turned=rotation===90||rotation===270,width=turned?d:w,depth=turned?w:d;
    const boxes=model.boxes.map(b=>{
      let p=b;
      if(rotation===90)p={x:d-b.y-b.depth,y:b.x,width:b.depth,depth:b.width};
      if(rotation===180)p={x:w-b.x-b.width,y:d-b.y-b.depth,width:b.width,depth:b.depth};
      if(rotation===270)p={x:b.y,y:w-b.x-b.width,width:b.depth,depth:b.width};
      return {...p,x:p.x+x,y:p.y+y};
    });
    const polygons=(model.polygons||[]).map(poly=>poly.map(([u,v])=>{
      if(rotation===90)return [x+d-v,y+u];
      if(rotation===180)return [x+w-u,y+d-v];
      if(rotation===270)return [x+v,y+w-u];
      return [x+u,y+v];
    }));
    const margins={left:x,top:y,right:rw-x-width,bottom:rd-y-depth};
    const minimum=Math.min(...Object.values(margins));
    return {room:{width:rw,depth:rd},width,depth,x,y,rotation,boxes,polygons,margins,minimum,
      fits:minimum>=-eps,clearanceOk:minimum+eps>=gap};
  }
  // Center within the room. For oversized objects, keep the top-left offset
  // nonnegative and report overflow instead of shrinking the geometry.
  function centered(model,room,autoRotate=false){
    const width=size(room.width),depth=size(room.depth),clearance=offset(room.clearance);
    if(![0,90,180,270].includes(room.rotation))throw Error("roomRotation");
    const rotations=autoRotate?[room.rotation,(room.rotation+90)%360]:[room.rotation];
    const candidates=rotations.map(rotation=>{
      const turned=rotation%180!==0,w=turned?model.depth:model.width,d=turned?model.width:model.depth;
      return layout(model,{width,depth,clearance,rotation,x:Math.max(0,(width-w)/2),y:Math.max(0,(depth-d)/2)});
    });
    return candidates.reduce((best,next)=>next.minimum>best.minimum+eps?next:best);
  }
  function parseNumber(value){
    if(typeof value!=="string")return NaN;
    const s=value.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660))
      .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x6f0)).replace(/[٫,]/g,".");
    return /^\d+(?:\.\d+)?$/.test(s)?Number(s):NaN;
  }
  return Object.freeze({footprint,layout,centered,parseNumber});
});
