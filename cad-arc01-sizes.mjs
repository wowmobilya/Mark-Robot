// Published catalog. Every entry has a verified fabrication archive and a phone preview.
export const arcSizes=Object.freeze([
  [2600,1020,780],[2600,1000,760],[2675,1020,780],[2675,1040,800],[2700,1020,780],[2800,1020,780]
].map(([width,depth,height])=>{
  const original=width===2700&&depth===1020&&height===780;
  const variant=depth!==1020||height!==780;
  const id=variant?`${width}-D${depth}-H${height}`:String(width);
  const suffix=variant?`-w${width}-d${depth}-h${height}`:`-w${width}`;
  return Object.freeze({id,width,depth,height,original,
    archive:original?'MUATAZ-ARC-01-complete-package.zip':`production/MUATAZ-ARC-01-W${id}.zip`,
    model:original?'preview/muataz-arc-01':'production/preview/muataz-arc-01'+suffix});
}));
export const findArcSize=(width,depth,height)=>arcSizes.find(size=>size.width===width&&size.depth===depth&&size.height===height);
