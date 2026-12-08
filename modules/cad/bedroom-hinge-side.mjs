// Earlier Mark boards identify a paired right leaf by ID. Single leaves can select either jamb.
export function isRightHinged(part){
  return part.hingeSide==='right'||part.id.endsWith('door-2');
}
