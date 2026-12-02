/* Room-fit preview for Mark Designer. Original implementation; no external assets.
   All coordinates are millimetres. Projected boxes are conservative envelopes,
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
    return {width,depth,boxes:raw.map(b=>({...b,x:b.x-minX,y:b.y-minY}))};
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
    const margins={left:x,top:y,right:rw-x-width,bottom:rd-y-depth};
    const minimum=Math.min(...Object.values(margins));
    return {room:{width:rw,depth:rd},width,depth,x,y,rotation,boxes,margins,minimum,
      fits:minimum>=-eps,clearanceOk:minimum+eps>=gap};
  }
  return Object.freeze({footprint,layout});
});
