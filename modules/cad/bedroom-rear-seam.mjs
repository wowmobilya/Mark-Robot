import {exteriorBackSeamGapMm} from './bedroom-rebate.mjs?v=592';
/** Mesan 110-42-25 RYSB, dimensions from the manufacturer's section drawing. */
export const rearSeamScrew=Object.freeze({
  code:'110-42-25',name:'MESAN RYSB Arkalık Vidası',diameterMm:3.5,headDiameterMm:8.5,lengthMm:25,underHeadMm:23,
  source:'https://mesan.com.tr/Products/Detail?culture=tr&id=622',
  drawing:'https://www.mesan.com.tr/upload/product/pdf/product_pdf_35x25mmrysbarkalikvidasi03122025095808.pdf'
});
const close=(a,b)=>Math.abs(a-b)<.002;
const mm=n=>Math.round(n*1000)/1000;

// Calculate in the assembled run frame before turning the return wing or exploding panels.
// Spacing is a proposed workshop layout. The product drawing defines the screw only.
export function rearSeamSchedule(spec,parts,operations=[],edgeOperations=[]){
  const mounts=[],issues=[];
  if(!spec.back||spec.backPanel?.type!=='melamine-rebate-4.5'||!['auto','manual'].includes(spec.backPanel.splitMode))return {mounts,issues};
  const sheets=parts.filter(p=>p.backSegment).sort((a,b)=>a.backSegment.index-b.backSegment.index);
  const byId=new Map(parts.map(p=>[p.id,p]));
  const base=byId.get('base'),top=byId.get('top');
  for(let i=1;i<sheets.length;i++){
    const left=sheets[i-1],right=sheets[i],id=left.backSegment.rightSupportId,support=byId.get(id);
    const fail=()=>issues.push({code:'rearSeamSupport',partId:left.id,bay:left.backSegment.lastBay});
    const [lx,ly,lz]=left.pose.origin,[rx,ry,rz]=right.pose.origin;
    const gap=rx-(lx+left.width),seam=rx-gap/2,embed=rearSeamScrew.underHeadMm-left.thickness;
    if(!base||!top||!support||support.type!=='panel'||!close(gap,exteriorBackSeamGapMm)||!close(ly,ry)||!close(left.thickness,right.thickness)||
       right.backSegment.leftSupportId!==id||!close(seam,support.pose.origin[0]+support.thickness/2)||
       !close(ly-left.thickness,support.pose.origin[1]+support.width)||!close(support.pose.origin[2],base.pose.origin[2]+base.thickness)||
       !close(support.pose.origin[2]+support.height,top.pose.origin[2])||embed<=0||support.width<=embed||support.thickness<rearSeamScrew.headDiameterMm){
      fail();continue;
    }
    const supportZ=support.pose.origin[2];
    const low=Math.max(lz,rz,supportZ)+80,high=Math.min(lz+left.height,rz+right.height,supportZ+support.height)-80;
    if(high<=low){fail();continue;}
    const count=Math.ceil((high-low)/250)+1,staged=[];
    const rad=rearSeamScrew.diameterMm/2;
    const touches=(z)=>{
      const local=z-supportZ,tip=support.width-embed;
      if(operations.some(op=>op.partId===id&&op.x+(op.diameter/2+rad)>=tip&&Math.abs(op.y-local)<=op.diameter/2+rad))return true;
      return edgeOperations.some(op=>{
        if(op.partId!==id)return false;
        const margin=op.diameter/2+rad;
        if(op.edge==='yMin'||op.edge==='yMax')
          return op.x+margin>=tip&&(op.edge==='yMin'?local<=op.depth+margin:local>=support.height-op.depth-margin);
        return (op.edge==='xMax'||op.depth+margin>=tip)&&Math.abs(op.y-local)<=margin;
      });
    };
    for(let j=0;j<count;j++){
      const nominal=low+(high-low)*j/(count-1);
      const candidate=[0,-12,12,-24,24].map(shift=>nominal+shift).find(z=>z>=low&&z<=high&&!touches(z));
      if(candidate===undefined)break;
      staged.push({run:'main',partId:left.id,adjacentPartId:right.id,supportId:id,face:'bottom',x:seam-lx,y:candidate-lz,
        centerInRunMm:[mm(seam),mm(ly),mm(candidate)],embedMm:mm(embed),seamGapMm:mm(gap),headOverlapOnEachSheetMm:mm((rearSeamScrew.headDiameterMm-gap)/2),
        flangeOverhangBeyondThreadMm:(rearSeamScrew.headDiameterMm-rearSeamScrew.diameterMm)/2,
        hardware:rearSeamScrew.code,role:'rear-seam-screw'});
    }
    if(staged.length!==count)fail();
    else mounts.push(...staged);
  }
  return {mounts,issues};
}
