import {supplierFinishes} from './modules/cad/bedroom-suppliers.mjs?v=555';
import {wardrobeBackDecors} from './modules/cad/bedroom-back-decors.mjs?v=591';
export const maxBatchPieces=4096;

export const sheetStockKey=part=>JSON.stringify([part.material||'',part.thickness??null,part.finish||'']);

function normalizeMaterial(material){
  return (material||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[أإآ]/g,'ا');
}
export function isWoodStock(part){
  const material=normalizeMaterial(part.material);
  if(part.fabrication!==false&&Object.hasOwn(wardrobeBackDecors,part.finish))return true;
  if(part.fabrication===false||part.finish==='foam'||/foam|fabric|upholster|sunger|kumas|mousse|tissu|поролон|ткан|обивк|اسفنج|قماش|تنجيد/.test(material))return false;
  if(Object.hasOwn(supplierFinishes,part.finish)||['melamine-white','raw-mdf','smoked-walnut','matte-sage','matte-rose','matte-ivory','matte-greige','matte-graphite','oak','walnut','plywood','american-walnut','turkish-walnut','veined-veneer','striped-veneer','marble-veneer'].includes(part.finish))return true;
  return /mdf|мдф|ام\s*دي\s*اف|خشب|كونتر|قشر|plywood|wood|timber|oak|walnut|veneer|birch|boardstock|contreplaque|bois|chene|noyer|placage|kontrplak|ahsap|ceviz|mese|sunta|фанер|древес|дерев|шпон|орех|дуб/.test(material);
}
function plainMdf(part){
  return part.finish==='raw-mdf'||!part.finish&&/^(?:mdf|мдф|ام\s*دي\s*اف)(?:\s*\d+(?:[.,]\d+)?\s*(?:mm|мм|مم)?)?$/.test(normalizeMaterial(part.material).trim());
}

// Used by both the sheet picker and the packer. Never suggest a rotated
// blank when its edge operations would move to the wrong machine face.
export function sheetFootprint(part,rotateMdf,core=globalThis.WFCadCore){
  const {width,height}=core.size(part);
  const canTurn=rotateMdf&&width!==height&&!part.edgeDrilling?.length&&!part.rearRebate&&!part.rearGroove&&plainMdf(part);
  return {width,height,canTurn};
}
function turned(item){
  const part={...item.part};
  const rotatedEnd={dRight:'dTop',dTop:'dLeft',dLeft:'dBottom',dBottom:'dRight'}[part.profile];
  if(rotatedEnd)part.profile=rotatedEnd;
  if(part.drilling){
    part.drilling=part.drilling.map(op=>({...op,x:item.height-op.y,y:op.x}));
    part.drillingStock={width:item.height,height:item.width,thickness:part.thickness};
  }
  if(part.holes)part.holes=part.holes.map(h=>({...h,x:item.height-h.y,y:h.x}));
  if(part.type==='outline')part.points=part.points.map(([x,y])=>[item.height-y,x]);
  else if(part.type!=='circle'){part.width=item.height;part.height=item.width;}
  return {...item,part,width:item.height,height:item.width,rotated:true};
}

export function planSheets(parts,{width,height,kerf,margin,sets=1,stockKey,woodOnly=false,rotateMdf=false},core=globalThis.WFCadCore){
  if(![width,height,kerf,margin].every(Number.isFinite)||margin<0||kerf<0||width<=2*margin||height<=2*margin||
    width>core.limits.coordinate||height>core.limits.coordinate)throw Error('badGeometry');
  if(!Number.isSafeInteger(sets)||sets<1)throw Error('badQuantity');
  const workWidth=width-2*margin,workHeight=height-2*margin;
  const groups=new Map();let total=0;
  for(const source of parts){
    const part=(source.drilling?.length||source.edgeDrilling?.length||source.rearRebate||source.rearGroove)?core.validatePart(source):source;
    const key=sheetStockKey(part);
    if(part.fabrication===false||(woodOnly&&!isWoodStock(part))||(stockKey&&key!==stockKey))continue;
    if(!Number.isSafeInteger(part.quantity)||part.quantity<1)throw Error('badQuantity');
    total+=part.quantity*sets;if(total>maxBatchPieces)throw Error('tooLarge');
    const {width,height,canTurn}=sheetFootprint(part,rotateMdf,core);
    const item={part,width,height,rotated:false},options=[item];
    if(canTurn)options.push(turned(item));
    const fits=options.filter(o=>o.width<=workWidth&&o.height<=workHeight);
    if(!fits.length)throw Object.assign(Error('badGeometry'),{unfitPart:{id:part.id,name:part.name,width:item.width,height:item.height}});
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({item,options:fits});
  }
  const result=[];
  for(const stock of groups.values()){
    const byHeight=stock.slice().sort((a,b)=>b.item.height-a.item.height||b.item.width-a.item.width);
    const byArea=stock.slice().sort((a,b)=>b.item.width*b.item.height-a.item.width*a.item.height);
    const byWidth=stock.slice().sort((a,b)=>b.item.width-a.item.width||b.item.height-a.item.height);
    const runs=[pack(byHeight,'row'),pack(byWidth,'row'),pack(byArea,'short'),pack(byHeight,'long')];
    // Among equally short plans, keep the largest rectangular offcut accessible.
    const offcut=sheets=>sheets.reduce((largest,s)=>s.free.reduce((n,r)=>Math.max(n,r.w*r.h),largest),0);
    runs.sort((a,b)=>a.length-b.length||offcut(b)-offcut(a));
    result.push(...runs[0]);
  }
  return result;

  function pack(sorted,mode){
    const sheets=[];
    for(const {item,options} of sorted){
      // DXF encoding is batched separately from the physical stock layout.
      for(let set=1;set<=sets;set++)for(let copy=1;copy<=item.part.quantity;copy++){
        let best=null;
        function consider(sheet){
          if(!sheet.free.length)return;
          for(let i=0;i<sheet.free.length;i++){
            const r=sheet.free[i];
            for(const shape of options){
              const dw=r.w-shape.width,dh=r.h-shape.height;if(dw<0||dh<0)continue;
              const score=mode==='row'?dh:Math.min(dw,dh);
              const waste=r.w*r.h-shape.width*shape.height;
              if(!best||score<best.score||(score===best.score&&waste<best.waste))best={sheet,i,r,shape,score,waste};
            }
          }
        }
        for(const sheet of sheets)consider(sheet);
        if(!best){
          const sheet={material:item.part.material,thickness:item.part.thickness,finish:item.part.finish,placements:[],
            free:[{x:margin,y:margin,w:workWidth,h:workHeight}]};
          sheets.push(sheet);consider(sheet);
        }
        const {sheet,i,r,shape}=best;
        sheet.placements.push({...shape,x:r.x,y:r.y,set,copy});

        const right=r.w-shape.width-kerf,bottom=r.h-shape.height-kerf;
        const across=mode==='row'||(mode==='short'?right<bottom:right>=bottom);
        const free=[];
        if(right>0)free.push({x:r.x+shape.width+kerf,y:r.y,w:right,h:across?shape.height:r.h});
        if(bottom>0)free.push({x:r.x,y:r.y+shape.height+kerf,w:across?r.w:shape.width,h:bottom});
        sheet.free.splice(i,1,...free);
      }
    }
    return sheets;
  }
}
export function sheetDrills(sheet,width){
  return sheet.placements.flatMap(({part,x,y,set,copy},i)=>(part.drilling||[]).map(op=>({
    ...op,piece:i+1,partId:part.id,name:part.name,set,copy,
    setupX:op.face==='bottom'?width-x-op.x:x+op.x,setupY:y+op.y
  })));
}

// Finished pocket boundary; front and back setups refer to the same registered
// sheet as the drilling layers. Cutter radius, stepover and leads belong to CAM.
export function localRearPocketBounds(part,cut){
  const land=cut.rearLandMm??0,band=cut.grooveWidthMm??cut.recessMm;
  const start=cut.startInsetMm??0,end=cut.endInsetMm??0;
  if(cut.edge==='xMax')return {xMin:part.width-land-band,xMax:part.width-land,yMin:start,yMax:part.height-end};
  return {xMin:start,xMax:part.width-end,yMin:part.height-land-band,yMax:part.height-land};
}

function rearPockets(sheet,width,key){
  return sheet.placements.flatMap(({part,x,y,set,copy})=>{
    const cut=part[key];if(!cut)return [];
    const box=localRearPocketBounds(part,cut),back=cut.face==='bottom';
    return [{partId:part.id,set,copy,...cut,
      xMin:back?width-(x+box.xMax):x+box.xMin,xMax:back?width-(x+box.xMin):x+box.xMax,
      yMin:y+box.yMin,yMax:y+box.yMax}];
  });
}
export const sheetRebates=(sheet,width)=>rearPockets(sheet,width,'rearRebate');
export const sheetGrooves=(sheet,width)=>rearPockets(sheet,width,'rearGroove');

function mirrorContourGroups(entities,width){
  const lines=entities.split('\r\n');
  for(let i=0;i+1<lines.length;i+=2){
    const code=lines[i],value=Number(lines[i+1]);
    if(code==='10')lines[i+1]=String(width-value);
    if(code==='42')lines[i+1]=String(-value);
  }
  return lines.join('\r\n');
}

export function sheetDxf(sheet,width,height,core=globalThis.WFCadCore,face='top') {
  if(!['top','bottom'].includes(face))throw Error('badGeometry');
  const flipped=face==='bottom';
  const project=core.emptyProject('Sheet layout');
  project.parts=[{type:'panel',id:'stock',name:'Stock',material:sheet.material,x:0,y:0,width,height,quantity:1},
    ...sheet.placements.map(({part,x,y,rotated},i)=>{
      if(part.rearRebate||part.rearGroove){
        if(rotated)throw Error('badGeometry');
        core.validatePart(part);
      }
      const outline={type:part.type,id:'piece'+i,name:part.name,material:part.material,x,y,quantity:1};
      if(part.holes&&!flipped)outline.holes=part.holes;
      if(part.type==='outline')outline.points=part.points;
      else if(part.type==='circle')outline.diameter=part.diameter;
      else{
        outline.width=part.width;outline.height=part.height;
        if(part.type==='rounded'){outline.radius=part.radius;if(part.profile)outline.profile=part.profile;}
      }
      return outline;
    })];
  // Keep the CAD core's exact arcs and closed contours; identify its stock rectangle separately for CAM selection.
  const sections=[],entityStart='0\r\nSECTION\r\n2\r\nENTITIES\r\n',end='0\r\nENDSEC\r\n0\r\nEOF\r\n';
  let batch=[],vertices=0,nextHandle=256;const layers=new Map([['0',7],['STOCK_REFERENCE',8],[flipped?'PIECE_REFERENCE':'CUT_PROFILES',7]]);
  function flush(){
    const text=core.exportDxf({...project,parts:batch},{firstHandle:nextHandle});
    const entities=text.slice(text.indexOf(entityStart)+entityStart.length,-end.length);
    const contours=flipped?mirrorContourGroups(entities,width):entities;
    sections.push(contours.replace(/\r\n5\r\n([0-9A-F]+)\r\n100\r\nAcDbEntity\r\n8\r\n([^\r\n]+)\r\n/g,(_,id,layer)=>{
      nextHandle=parseInt(id,16)+1;
      if(layer==='0')layer=id==='100'?'STOCK_REFERENCE':flipped?'PIECE_REFERENCE':'CUT_PROFILES';
      else layers.set(layer,3);
      return '\r\n5\r\n'+id+'\r\n100\r\nAcDbEntity\r\n8\r\n'+layer+'\r\n';
    }));
    batch=[];vertices=0;
  }
  for(const part of project.parts){
    const added=(part.points?.length||0)+(part.holes?.length||0);
    if(batch.length>=core.limits.parts||vertices+added>core.limits.totalVertices)flush();
    batch.push(part);vertices+=added;
  }
  if(batch.length)flush();
  for(const cut of [...sheetRebates(sheet,width),...sheetGrooves(sheet,width)]){
    if(cut.face!==face)continue;
    const layer=cut.grooveWidthMm!==undefined?'GROOVE_'+face.toUpperCase()+'_W'+cut.grooveWidthMm+'_Z'+cut.grooveDepthMm+'_L'+cut.rearLandMm:'REBATE_'+face.toUpperCase()+'_W'+cut.recessMm+'_Z'+cut.overlapMm;
    layers.set(layer,4);
    const corners=[[cut.xMin,cut.yMin],[cut.xMax,cut.yMin],[cut.xMax,cut.yMax],[cut.xMin,cut.yMax]];
    sections.push([0,'LWPOLYLINE',5,(nextHandle++).toString(16).toUpperCase(),100,'AcDbEntity',8,layer,100,'AcDbPolyline',90,4,70,1,
      ...corners.flatMap(([x,y])=>[10,x,20,y])].join('\r\n')+'\r\n');
  }
  for(const op of sheetDrills(sheet,width)){
    if(op.face!==face)continue;
    const family=op.role.startsWith('minifix')?'MINIFIX':op.role==='shelf-pin'?'MESAN':'BLUM';
    const layer=family+'_'+face.toUpperCase()+'_D'+op.diameter+'_Z'+op.depth;
    layers.set(layer,flipped?6:5);
    sections.push([0,'CIRCLE',5,(nextHandle++).toString(16).toUpperCase(),100,'AcDbEntity',8,layer,
      100,'AcDbCircle',10,op.setupX,20,op.setupY,30,0,40,op.diameter/2].join('\r\n')+'\r\n');
  }
  const header=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','4','9','$HANDSEED','5',(nextHandle+layers.size).toString(16).toUpperCase(),'0','ENDSEC'];
  const layerTable=core.dxfLayerTable(layers,nextHandle);
  return [...header,...layerTable].join('\r\n')+'\r\n'+entityStart+sections.join('')+end;
}
