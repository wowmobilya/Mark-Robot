/* Detect volume intersections in orthogonal rectangular panels. Face contact is allowed. */
(function(root) {
  "use strict";
  function rectangularBounds(part) {
    const p = part.outline || [];
    if (p.length !== 4 || !part.origin || !(part.thickness > 0)) return null;
    const xs = [...new Set(p.map(pt => pt[0]))].sort((a,b) => a-b);
    const ys = [...new Set(p.map(pt => pt[1]))].sort((a,b) => a-b);
    if (xs.length !== 2 || ys.length !== 2 || new Set(p.map(pt => pt.join(","))).size !== 4) return null;
    if (p.some(([x,y],i) => x !== p[(i+1)%4][0] && y !== p[(i+1)%4][1])) return null;
    const t = [0,part.thickness];
    const axes = {xy:[xs,ys,t],xz:[xs,t,ys],yz:[t,xs,ys]}[part.plane];
    if (!axes) return null;
    return axes.map(([min,max],i) => [min + part.origin[i],max + part.origin[i]]);
  }
  function inspectDesignerAssembly(parts) {
    const boxes = parts.map(part => ({id:part.id, box:rectangularBounds(part)}))
      .filter(item => item.box).sort((a,b) => a.box[0][0]-b.box[0][0]);
    const overlaps = [], tolerance = 0.01;
    for (let i=0;i<boxes.length;i++) {
      const a=boxes[i];
      for (let j=i+1;j<boxes.length;j++) {
        const b=boxes[j];
        if (b.box[0][0] >= a.box[0][1]-tolerance) break;
        if (a.box.every(([lo,hi],k) => Math.min(hi,b.box[k][1])-Math.max(lo,b.box[k][0])>tolerance)) {
          overlaps.push([a.id,b.id]);
          if (overlaps.length === 20) return {overlaps,truncated:true};
        }
      }
    }
    return {overlaps,truncated:false};
  }
  root.inspectDesignerAssembly=inspectDesignerAssembly;
})(globalThis);
