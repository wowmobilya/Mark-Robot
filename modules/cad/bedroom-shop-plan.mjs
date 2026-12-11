import {isWoodStock} from '../../cad-sheet-layout.mjs?v=573';
import {wardrobeEdgeBands} from './bedroom-edgeband.mjs?v=588';
import {edgeBoreFrame} from './bedroom-joinery.mjs?v=588';

export const shopStages=['base','case','back','interior','drawers','doors'];

function stageFor(partId){
  const id=partId.replace(/^wing-/,'');
  if(/^(?:base$|plinth-)/.test(id))return 'base';
  if(/^(?:top$|upright-|corner-|bay-\d+-roof-cleat-)/.test(id))return 'case';
  if(id==='back'||/^back-/.test(id))return 'back';
  if(/-drawer-/.test(id))return 'drawers';
  if(/-door-/.test(id))return 'doors';
  return 'interior';
}

export function wardrobeShopPlan(core,parts,spec,joints=[]){
  const byPart=new Map();
  for(const band of wardrobeEdgeBands(core,parts,spec)){
    if(!byPart.has(band.id))byPart.set(band.id,[]);
    byPart.get(band.id).push(band);
  }
  const mates=new Map();
  for(const {cam,receiver,station} of joints){
    for(const [source,target] of [[cam,receiver],[receiver,cam]]){
      if(!mates.has(source.partId))mates.set(source.partId,[]);
      mates.get(source.partId).push({id:target.partId,station,face:source.face,x:source.x,y:source.y});
    }
  }
  return parts.map(part=>{
    const {width,height}=core.size(part),cut=isWoodStock(part),quantity=part.quantity??1;
    const face=(part.drilling||[]).map(op=>({
      ...op,setup:op.face==='bottom'?'back':'front',
      entry:[op.face==='bottom'?width-op.x:op.x,op.y,0],axis:[0,0,1]
    }));
    const through=(part.holes||[]).map(op=>({...op,setup:'front',role:'through',depth:part.thickness,
      entry:[op.x,op.y,0],axis:[0,0,1]}));
    const edge=(part.edgeDrilling||[]).map(op=>({...op,setup:'edge',...edgeBoreFrame(op,part)}));
    const operations=cut?[...through,...face,...edge]:[];
    return {part,cut,width,height,quantity,operations,bands:byPart.get(part.id)||[],mates:mates.get(part.id)||[],stage:stageFor(part.id),
      run:part.id.startsWith('wing-')?'return':'main'};
  });
}

export function shopCsv(rows){
  const cell=value=>{
    const raw=String(value??'');
    const safe=typeof value==='string'&&/^\s*[=+@-]/.test(raw)?"'"+raw:raw;
    return '"'+safe.replaceAll('"','""')+'"';
  };
  return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}

export function shopCardCsv(cards){
  return shopCsv([
    ['part_id','run','assembly_stage','name','action','profile','material','finish','width_mm','length_mm','thickness_or_rod_length_mm','quantity','grain_axis','front_bores','back_bores','edge_bores','band_edges_per_piece','band_net_mm_total'],
    ...cards.map(({part,width,height,quantity,stage,cut,run,operations,bands})=>[
      part.id,run,stage,part.name,cut?'cut':'supply',part.type,part.material,part.finish,width,height,part.thickness,quantity,part.grainAxis,
      ...['front','back','edge'].map(setup=>operations.filter(op=>op.setup===setup).length),bands.length,
      Number((bands.reduce((mm,band)=>mm+band.length,0)*quantity).toFixed(3))
    ])
  ]);
}

export function shopSetupCsv(cards){
  return shopCsv([
    ['part_id','quantity','setup','entry_edge','x_mm','y_mm','z_mm','inward_x','inward_y','inward_z','diameter_mm','depth_mm','role','hardware'],
    ...cards.flatMap(({part,quantity,operations})=>operations.map(op=>[
      part.id,quantity,op.setup,op.edge,...op.entry,...op.axis,op.diameter,op.depth,op.role,op.hardware
    ]))
  ]);
}

export function cutInspection(core,{part,cut,width,height,bands}){
  if(!cut)return null;
  const outline=core.partVertices(part);
  const straight=part.type==='panel'||part.type==='outline';
  const edges=straight?outline.map(([x,y],index)=>{
    const [endX,endY]=outline[(index+1)%outline.length];
    return {index:index+1,x,y,endX,endY,length:Math.hypot(endX-x,endY-y),band:bands.some(edge=>edge.index===index)};
  }):[];
  return {diagonal:part.type==='panel'?Math.hypot(width,height):null,edges};
}

export function shopInspectionCsv(core,cards){
  const round=n=>n==null?'':Number(n.toFixed(3));
  return shopCsv([
    ['part_id','run','quantity','profile','width_mm','length_mm','rectangular_diagonal_mm','edge_number','start_x_mm','start_y_mm','end_x_mm','end_y_mm','edge_length_mm','edge_band'],
    ...cards.filter(card=>card.cut).flatMap(card=>{
      const inspection=cutInspection(core,card);
      const fields=[card.part.id,card.run,card.quantity,card.part.type,round(card.width),round(card.height),round(inspection.diagonal)];
      return inspection.edges.length?inspection.edges.map(e=>[
        ...fields,e.index,round(e.x),round(e.y),round(e.endX),round(e.endY),round(e.length),e.band
      ]):[fields];
    })
  ]);
}
