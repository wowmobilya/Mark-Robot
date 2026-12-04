const maxPanels=4096;
const maxPreviewPanels=256;
const maxDimension=10000;
const minimumIncrement=.001;
const tolerance=1e-8;

function dimension(value,minimum,maximum=maxDimension){
  return Number.isFinite(value)&&value>=minimum&&value<=maximum;
}

function align(position,repeat){
  return repeat&&position?Math.ceil((position-tolerance)/repeat)*repeat:position;
}

/**
 * Estimates usable roll length in millimetres from two face bounding
 * rectangles and four separate boxing rectangles per cushion. Dimensions
 * include seam allowance on each edge. Each panel keeps its defined
 * orientation relative to the roll, including when rotating would save fabric.
 *
 * Pattern repeats match each panel's starting point to the same grid, with
 * the roll starting on a full repeat. The last shelf ends on a full repeat.
 * Fit, upholstery ease, piping, zippers, selvedges and sewing patterns have
 * to be established separately. Rounded faces retain their bounding sizes.
 * An optional placement limit samples the first packed rectangles for a preview.
 */
export function estimateCushionFabric(cushions,{
  rollWidth=1400,seamAllowance=15,repeatWidth=0,repeatLength=0,placementLimit=0
}={}){
  if(!Array.isArray(cushions)||!dimension(rollWidth,minimumIncrement)||
     !dimension(seamAllowance,0,100)||
     ![repeatWidth,repeatLength].every(value=>value===0||dimension(value,minimumIncrement)))throw Error('badGeometry');
  if(!Number.isSafeInteger(placementLimit)||placementLimit<0||placementLimit>maxPreviewPanels)throw Error('badQuantity');
  if(cushions.length*6>maxPanels)throw Error('tooLarge');

  const grouped=new Map();
  let cushionCount=0;
  function add(kind,width,length,quantity){
    const key=JSON.stringify([kind,width,length]);
    const group=grouped.get(key);
    if(group)group.quantity+=quantity;
    else grouped.set(key,{kind,width,length,quantity});
  }

  for(const cushion of cushions){
    if(!cushion||typeof cushion!=='object')throw Error('badGeometry');
    const {width,height,thickness,radius=0,quantity}=cushion;
    if(![width,height,thickness].every(value=>dimension(value,minimumIncrement))||
       !dimension(radius,0,Math.min(width,height)/2))throw Error('badGeometry');
    if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('badQuantity');
    cushionCount+=quantity;
    if(cushionCount*6>maxPanels)throw Error('tooLarge');

    const allowance=2*seamAllowance;
    add('face',width+allowance,height+allowance,2*quantity);
    add('widthBoxing',width+allowance,thickness+allowance,2*quantity);
    add('lengthBoxing',thickness+allowance,height+allowance,2*quantity);
  }

  const groups=[...grouped.values()].sort((a,b)=>b.length-a.length||b.width-a.width);
  const unfitPanels=[],placements=[];
  let usedWidth=0,shelfY=0,shelfLength=0,shelfCount=0,placedPanelCount=0;
  for(const group of groups){
    if(group.width>rollWidth+tolerance){
      unfitPanels.push(group);
      continue;
    }
    for(let copy=0;copy<group.quantity;copy++){
      let x=align(usedWidth,repeatWidth);
      if(!shelfLength||x+group.width>rollWidth+tolerance){
        shelfY=align(shelfY+shelfLength,repeatLength);
        shelfLength=group.length;
        shelfCount++;
        x=0;
      }
      usedWidth=x+group.width;
      if(placements.length<placementLimit)
        placements.push({x,y:shelfY,width:group.width,length:group.length,kind:group.kind});
      placedPanelCount++;
    }
  }

  const partialRollLength=align(shelfY+shelfLength,repeatLength);
  return {
    cushionCount,panelCount:cushionCount*6,placedPanelCount,
    rollLength:unfitPanels.length?null:partialRollLength,partialRollLength,shelfCount,groups,unfitPanels,placements
  };
}

export function fabricPurchaseLength(rollLength,reservePercent){
  if(!Number.isFinite(rollLength)||rollLength<0||!dimension(reservePercent,0,50))throw Error('badGeometry');
  return Math.max(0,Math.ceil((rollLength*(1+reservePercent/100)-tolerance)/100)*100);
}
