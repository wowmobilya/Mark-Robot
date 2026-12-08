// Starting proportions are estimated from unobstructed front views. Width is the
// published module size; 2250 × 600 is Mark's editable starting height and depth.
// Shelf datums are fractions of the clear height measured up from the base.
const recipes={
  tower:{boards:[.14,.285,.43,.57,.715,.86]},
  'shoe-rail':{boards:[.15,.86],hanging:[.86]},
  'drawer-rail':{boards:[.30,.86],hanging:[.86],drawers:[0,.30,3]},
  'two-rails':{boards:[.43,.86],hanging:[.43,.86]},
  'two-rails-full':{boards:[.43],hanging:[.43,1]},
  'raised-drawers':{boards:[.38,.585,.725,.86],hanging:[.38],drawers:[.38,.585,2],cubbies:[[.585,.725],[.725,.86]]},
  'long-shelves':{boards:[.15,.30,.445,.59,.73,.86]},
  'short-hang':{boards:[.30,.86],hanging:[.30,.86]},
  'shoe-rail-two':{boards:[.15,.30,.86],hanging:[.86]}
};
// Left/right profile pairs share a single open loft over the lower partition.
recipes['v4-left']=recipes['shoe-rail'];
export function bridgedLoft(bays,left){
  for(let i=0;i<=left;i++){
    const a=bays[i]?.moduleLayout,b=bays[i+1]?.moduleLayout;
    const compatible=(a==='straight-long-shelves'&&b==='straight-short-hang')||(b==='straight-long-shelves'&&a==='straight-short-hang')||
      (a==='straight-v4-left'&&b==='straight-shoe-rail-two')||(b==='straight-v4-left'&&a==='straight-shoe-rail-two');
    if(compatible){if(i===left)return true;i++;}
  }
  return false;
}
export const straightLayoutById=new Map(Object.entries(recipes).map(([slug,recipe])=>{
  const id='straight-'+slug,rails=recipe.hanging?.length??0;
  return [id,{id,shelves:recipe.boards.length,drawers:recipe.drawers?.[2]??0,rails,rail:rails>0,dividers:recipe.cubbies?.length??0,recipe}];
}));

export function straightStations(preset,height,gauge){
  const {recipe}=preset,inside=height-2*gauge,at=r=>gauge+r*inside;
  const shelves=recipe.boards.map(at),rails=(recipe.hanging||[]).map(r=>at(r)-65),drawers=[],dividers=[];
  const invalid=()=>{throw Object.assign(new RangeError('bayHeight'),{code:'bayHeight'});};
  if(rails.some(z=>z-gauge-Math.max(gauge,...shelves.filter(s=>s<z))<430))invalid();
  if(shelves.some((z,i)=>z-(shelves[i-1]??0)-gauge<55))invalid();
  if(recipe.drawers){
    const [low,high,n]=recipe.drawers,start=at(low)+(low?gauge:0),pitch=(at(high)-start)/n;
    if(pitch<95)invalid();
    for(let i=0;i<n;i++)drawers.push({z:start+i*pitch,pitch,external:false});
  }
  for(const [low,high] of recipe.cubbies||[])dividers.push({z:at(low)+gauge,height:at(high)-at(low)-gauge});
  return {shelves,rails,drawers,dividers,externalTop:0};
}
function bay(slug,weight=1){
  const {id:moduleLayout,shelves,drawers,rail}=straightLayoutById.get('straight-'+slug);
  return {moduleLayout,weight,shelves,drawers,rail,doors:0};
}
const product=(id,width,bays)=>({id,width,height:2250,depth:600,bays});
export const straightStarts=[
  product('25',250,[bay('tower')]),product('35',350,[bay('tower')]),product('50',500,[bay('shoe-rail')]),
  product('v1',1000,[bay('drawer-rail')]),
  product('v2',1000,[bay('two-rails-full',.75),bay('raised-drawers')]),
  product('v3',1000,[bay('long-shelves',.75),bay('short-hang')]),
  product('v4',1000,[bay('v4-left',.75),bay('shoe-rail-two')]),
  product('v5',1000,[bay('shoe-rail')]),product('v6',1000,[bay('two-rails')])
];
