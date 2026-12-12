import {usableJambDepth} from './bedroom-rebate.mjs?v=592';
// SAMET Smart Slide Full Extension Soft Close Lock Fix, brochure pp. 6, 9–10.
import {starwoodSametListing} from './bedroom-runner-catalog.mjs?v=585';
export const smartSlideDrawing='https://sma.samet.com.tr/storage/uploads/product-files/brochure-en-12.pdf';
export const smartLocks=Object.freeze({right:'12790773',left:'12790774'});
export const smartSlideRunners=[
  [250,'127240231'],[300,'127240232'],[350,'127240233'],[400,'127240234'],
  [450,'127240235'],[500,'127240236'],[550,'127240237'],[600,'127240238']
].map(([length,code])=>Object.freeze({family:'concealed',id:'samet-smart-slide-'+length,name:'SAMET Smart Slide · '+length+' mm',
  code,length,retailListing:starwoodSametListing(code),minDepth:length+3,drawerDepth:length-10,sideThickness:18,sideClearance:4.5,
  innerWidthDeduction:45,bottomRecess:12,frontSetback:2,sources:[smartSlideDrawing]}));
export const findSmartSlide=id=>smartSlideRunners.find(runner=>runner.id===id);

export function planSmartSlide({runner,drawerCount,n,left,right,byId,item,mounts,issues}){
  const front=Math.max(left.pose.origin[1],right.pose.origin[1]),rear=Math.min(left.pose.origin[1]+usableJambDepth(left),right.pose.origin[1]+usableJambDepth(right));
  const clear=right.pose.origin[0]-left.pose.origin[0]-left.thickness;
  for(let d=1;d<=drawerCount;d++){
    const prefix='bay-'+n+'-drawer-'+d+'-',bottom=byId.get(prefix+'bottom');
    const one=byId.get(prefix+'side-1'),two=byId.get(prefix+'side-2'),back=byId.get(prefix+'back');
    const available=one?rear-Math.max(front,one.pose.origin[1]):0;
    if(available+.001<runner.minDepth){
      issues.push({code:'sametRunnerDepth',bay:n,partId:left.id,requiredMm:runner.minDepth,availableMm:available});return;
    }
    if(!bottom||!back||!one||!two||[one,two].some(p=>p.thickness!==runner.sideThickness||
      Math.abs(p.width-runner.drawerDepth)>.001||Math.abs(bottom.pose.origin[2]-p.pose.origin[2]-runner.bottomRecess)>.001)||
      Math.abs(bottom.width-clear+runner.innerWidthDeduction)>.001||
      Math.abs(one.pose.origin[0]-left.pose.origin[0]-left.thickness-runner.sideClearance)>.001||
      Math.abs(right.pose.origin[0]-two.pose.origin[0]-two.thickness-runner.sideClearance)>.001){
      issues.push({code:'sametRunnerFit',bay:n,partId:left.id});return;
    }
    item(runner.code,1);item(smartLocks.right,1);item(smartLocks.left,1);
    mounts.push({family:'concealed',run:'main',bay:n,drawer:d,partId:bottom.id,leftPanel:left.id,rightPanel:right.id,
      sku:runner.code,clearWidthMm:clear,boxWidthMm:clear-2*runner.sideClearance,insideWidthMm:bottom.width,
      boxDepthMm:runner.drawerDepth,availableDepthMm:available,bottomRecessMm:runner.bottomRecess});
  }
}

// Local section coordinates on either upright or drawer side. Cabinet brackets remain on the
// upright; the travelling channel, SmartLock and synchronised extension follow the drawer.
export function drawSmartSlide(member,extension,draw){
  const {member:kind,length}=member;
  const section=(surface,from,to,ring,middle=false)=>{
    const at=(x,p)=>[x,...p];
    for(let j=0;j<ring.length;j++){
      const a=ring[j],b=ring[(j+1)%ring.length];
      draw(surface,[at(from,a),at(to,a),at(to,b),at(from,b)],middle);
    }
  };
  const block=(surface,x0,x1,y0,y1,h0,h1)=>{
    const ring=[[y0,h0],[y1,h0],[y1,h1],[y0,h1]];
    section(surface,x0,x1,ring);for(const x of [x0,x1])draw(surface,ring.map(p=>[x,...p]));
  };
  if(kind==='cabinet'){
    // The datum is the bottom panel underside. The U-channel sits below the box,
    // and the back of its mounting flange lies on the actual cabinet side.
    section('steel',0,length-3,[[9,0],[9,1.4],[-32,1.4],[-32,29],[-20,29],[-20,30.4],[-33.4,30.4],[-33.4,0]]);
    return;
  }
  // Coordinates now reference the *inner* face of the 18 mm drawer side.
  section('steel',extension/2,extension/2+length-8,[[-18,1.4],[-18,3],[-28,3],[-28,13],[-17,13],[-17,14.4],[-29.4,14.4],[-29.4,1.4]],true);
  section('steel',0,length-10,[[-2,.5],[-2,1.8],[-15.5,1.8],[-15.5,12],[-1.4,12],[-1.4,15],[0,15],[0,10.5],[-14,10.5],[-14,.5]]);
  // The rear hook reaches the back from behind. Its horizontal nose engages
  // the supplier's 6 × 10 mm manual bore, 7 mm from the inside drawer side.
  block('steel',length-10,length-7.8,-1.5,11.9,5.9,8.1);
  block('steel',length-18,length-8,9.8,12.2,5.9,8.1);
  block('lock',4,48,-9,-.15,16,42);
  block('lock',4,17,-7,-.15,39,55);
  block('lever',8,36,-6,-1.4,43,51);
}
