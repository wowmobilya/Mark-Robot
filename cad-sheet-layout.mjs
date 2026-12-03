export const maxBatchPieces=4096;

export const sheetStockKey=part=>JSON.stringify([part.material||'',part.thickness??null,part.finish||'']);

function normalizeMaterial(material){
  return (material||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[أإآ]/g,'ا');
}
export function isWoodStock(part){
  const material=normalizeMaterial(part.material);
  if(part.fabrication===false||part.finish==='foam'||/foam|fabric|upholster|sunger|kumas|mousse|tissu|поролон|ткан|обивк|اسفنج|قماش|تنجيد/.test(material))return false;
  if(['oak','walnut','plywood','american-walnut','turkish-walnut','veined-veneer','striped-veneer','marble-veneer'].includes(part.finish))return true;
  return /mdf|мдф|ام\s*دي\s*اف|خشب|كونتر|قشر|plywood|wood|timber|oak|walnut|veneer|birch|boardstock|contreplaque|bois|chene|noyer|placage|kontrplak|ahsap|ceviz|mese|sunta|фанер|древес|дерев|шпон|орех|дуб/.test(material);
}
function plainMdf(part){
  return !part.finish&&/^(?:mdf|мдф|ام\s*دي\s*اف)(?:\s*\d+(?:[.,]\d+)?\s*(?:mm|мм|مم)?)?$/.test(normalizeMaterial(part.material).trim());
}

function turned(item){
  const part={...item.part};
  const rotatedEnd={dRight:'dTop',dTop:'dLeft',dLeft:'dBottom',dBottom:'dRight'}[part.profile];
  if(rotatedEnd)part.profile=rotatedEnd;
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
  for(const part of parts){
    const key=sheetStockKey(part);
    if(part.fabrication===false||(woodOnly&&!isWoodStock(part))||(stockKey&&key!==stockKey))continue;
    if(!Number.isSafeInteger(part.quantity)||part.quantity<1)throw Error('badQuantity');
    total+=part.quantity*sets;if(total>maxBatchPieces)throw Error('tooLarge');
    const item={part,...core.size(part),rotated:false},options=[item];
    if(rotateMdf&&item.width!==item.height&&plainMdf(part))options.push(turned(item));
    const fits=options.filter(o=>o.width<=workWidth&&o.height<=workHeight);
    if(!fits.length)throw Error('badGeometry');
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
export function sheetDxf(sheet,width,height,core=globalThis.WFCadCore) {
  const project=core.emptyProject('Sheet layout');
  project.parts=[{type:'panel',id:'stock',name:'Stock',material:sheet.material,x:0,y:0,width,height,quantity:1},
    ...sheet.placements.map(({part,x,y},i)=>{
      const outline={type:part.type,id:'piece'+i,name:part.name,material:part.material,x,y,quantity:1};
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
  let batch=[],vertices=0,nextHandle=256;
  function flush(){
    const text=core.exportDxf({...project,parts:batch});
    const entities=text.slice(text.indexOf(entityStart)+entityStart.length,-end.length);
    sections.push(entities.replace(/\r\n5\r\n[0-9A-F]+\r\n100\r\nAcDbEntity\r\n8\r\n0\r\n/g,()=>{
      const handle=nextHandle++;
      return '\r\n5\r\n'+handle.toString(16).toUpperCase()+'\r\n100\r\nAcDbEntity\r\n8\r\n'+(handle===256?'STOCK_REFERENCE':'CUT_PROFILES')+'\r\n';
    }));
    batch=[];vertices=0;
  }
  for(const part of project.parts){
    const added=part.points?.length||0;
    if(batch.length>=core.limits.parts||vertices+added>core.limits.totalVertices)flush();
    batch.push(part);vertices+=added;
  }
  if(batch.length)flush();
  const header=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','4','9','$HANDSEED','5',nextHandle.toString(16).toUpperCase(),'0','ENDSEC'];
  const layerTable=['0','SECTION','2','TABLES','0','TABLE','2','LAYER','5','2','330','0','100','AcDbSymbolTable','70','3'];
  for(const [layer,color,handle] of [['0','7','10'],['STOCK_REFERENCE','8','11'],['CUT_PROFILES','7','12']]){
    layerTable.push('0','LAYER','5',handle,'330','2','100','AcDbSymbolTableRecord','100','AcDbLayerTableRecord','2',layer,'70','0','62',color,'6','CONTINUOUS');
  }
  layerTable.push('0','ENDTAB','0','ENDSEC');
  return [...header,...layerTable].join('\r\n')+'\r\n'+entityStart+sections.join('')+end;
}
