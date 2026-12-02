export function planSheets(parts, {width, height, kerf, margin}, core = globalThis.WFCadCore) {
  if (![width,height,kerf,margin].every(Number.isFinite) || margin < 0 || kerf < 0 || width <= margin*2 || height <= margin*2) throw Error('badGeometry');
  const items = parts.filter(part=>part.fabrication!==false).map(part => ({part, ...core.size(part)}));
  if (items.some(item => item.width > width-2*margin || item.height > height-2*margin)) throw Error('badGeometry');
  if (items.reduce((sum,item) => sum + item.part.quantity,0) > 4096) throw Error('tooLarge');
  const byHeight = packSheets([...items].sort((a,b) => b.height-a.height || b.width-a.width));
  const byWidth = packSheets([...items].sort((a,b) => b.width-a.width || b.height-a.height));
  return byWidth.length < byHeight.length ? byWidth : byHeight;

  function packSheets(ordered) {
    const groups = new Map();
    for (const item of ordered) {
      const material = item.part.material;
      const thickness = item.part.thickness;
      const key = JSON.stringify([material, thickness]);
      if (!groups.has(key)) groups.set(key, []);
      const sheets = groups.get(key);
      for (let copy=0; copy<item.part.quantity; copy++) {
        let best, row, waste=Infinity;
        for (const sheet of sheets) {
          if (sheet.placements.length >= core.limits.parts-1 || sheet.vertices+(item.part.points?.length||0)>core.limits.totalVertices) continue;
          for (const candidate of sheet.rows) {
            if (candidate.height>=item.height && candidate.x+item.width<=width-margin && candidate.height-item.height<waste) {
              best=sheet; row=candidate; waste=candidate.height-item.height;
            }
          }
        }
        if (!row) {
          best=sheets.find(s => s.nextY+item.height<=height-margin && s.placements.length<core.limits.parts-1 && s.vertices+(item.part.points?.length||0)<=core.limits.totalVertices);
          if (!best) { best={material,thickness,placements:[],rows:[],nextY:margin,vertices:0}; sheets.push(best); }
          row={x:margin,y:best.nextY,height:item.height};
          best.rows.push(row);
          best.nextY+=item.height+kerf;
        }
        best.placements.push({...item,x:row.x,y:row.y});
        best.vertices+=item.part.points?.length||0;
        row.x+=item.width+kerf;
      }
  }
  return [...groups.values()].flat();
  }
}
export function sheetDxf(sheet,width,height,core=globalThis.WFCadCore) {
  const project=core.emptyProject('Sheet layout');
  project.parts=[{type:'panel',id:'stock',name:'Stock',material:sheet.material,x:0,y:0,width,height,quantity:1},
    ...sheet.placements.map(({part,x,y},i)=>{
      const outline={type:part.type,id:'piece'+i,name:part.name,material:part.material,x,y,quantity:1};
      if(part.type==='outline')outline.points=part.points;
      else if(part.type==='circle')outline.diameter=part.diameter;
      else{
        outline.width=part.width;outline.height=part.height;
        if(part.type==='rounded')outline.radius=part.radius;
      }
      return outline;
    })];
  return core.exportDxf(project);
}
