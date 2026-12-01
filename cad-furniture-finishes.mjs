// All fields tile on the unit square. Prebaked JPEGs keep synthesis off the phone's render path.
export const furnitureFinishes = Object.freeze([
  'american-walnut','turkish-walnut','veined-veneer','striped-veneer','marble-veneer','travertine'
]);

const tau = Math.PI * 2;
const clamp = n => Math.max(0,Math.min(1,n));
const mix = (a,b,t) => a + (b-a)*t;
const wrap = (n,period) => (n%period+period)%period;
const smooth = t => t*t*(3-2*t);

function randomCorner(x,y,seed) {
  let n = Math.imul(x,1597334677) ^ Math.imul(y,3812015801) ^ Math.imul(seed,2798796415);
  n = Math.imul(n ^ (n >>> 16),2246822507);
  n = Math.imul(n ^ (n >>> 13),3266489909);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function field(u,v,nx,ny,seed) {
  const x=u*nx,y=v*ny,ix=Math.floor(x),iy=Math.floor(y);
  const ax=wrap(ix,nx),bx=wrap(ix+1,nx),ay=wrap(iy,ny),by=wrap(iy+1,ny);
  const tx=smooth(x-ix),ty=smooth(y-iy);
  return mix(mix(randomCorner(ax,ay,seed),randomCorner(bx,ay,seed),tx),
             mix(randomCorner(ax,by,seed),randomCorner(bx,by,seed),tx),ty);
}

const woods = Object.freeze({
  'american-walnut':{dark:[54,35,28],light:[160,118,87],warp:.061,rings:22,contrast:.62,seed:11},
  'turkish-walnut':{dark:[48,27,16],light:[200,148,87],warp:.089,rings:19,contrast:.85,seed:24},
  'veined-veneer':{dark:[73,43,24],light:[214,166,106],warp:.148,rings:16,contrast:.92,seed:37},
  'striped-veneer':{dark:[42,28,23],light:[185,134,84],warp:.018,rings:28,contrast:.8,seed:49}
});

function tone(rgb1,rgb2,t) {
  return rgb1.map((a,i)=>Math.round(mix(a,rgb2[i],clamp(t))));
}

function timber(u,v,w) {
  const broad=field(u,v,3,2,w.seed),curl=field(u,v,6,3,w.seed+1);
  const axis=u + w.warp*(broad-.5)*2 + w.warp*.35*(curl-.5) + .002*field(u,v,37,9,8);
  const figure=field(axis,v,30,3,w.seed+2),fibre=field(axis,v,211,9,7);
  const layer=w.rings*axis+1.4*field(axis,v,7,2,w.seed+3);
  const ring=1-Math.pow(.5+.5*Math.cos(tau*layer),8);
  const pore=Math.pow(field(axis,v,230,47,w.seed+4),5);
  const ribbon=field(axis,v,18,2,w.seed+7);
  return tone(w.dark,w.light,.47+w.contrast*(.43*(figure-.5)+.38*(ribbon-.5)+.25*(ring-.5))
    +.28*(fibre-.5)+.21*(broad-.5)-.42*pore+.04*field(u,v,280,280,52));
}

function marble(u,v) {
  const cloud=field(u,v,4,4,44),fine=field(u,v,49,49,45);
  const fault=u+v*.5+(.65*field(u,v,3,4,42)+.16*field(u,v,8,8,43)+.045*field(u,v,21,21,47)+.009*fine);
  const fracture=Math.abs(Math.sin(tau*2*fault));
  const lode=Math.exp(-30*fracture*fracture),hairline=Math.exp(-350*fracture*fracture);
  const minor=Math.exp(-180*Math.pow(Math.sin(tau*(3*u-v+cloud+fine*.035)),2));
  return tone([75,76,78],[246,244,239],.90+.095*(cloud-.5)+.045*(fine-.5)-.22*lode-.34*hairline-.12*minor);
}

function travertine(u,v) {
  const undulation=v+.052*(field(u,v,3,3,70)-.5)+.011*(field(u,v,14,6,71)-.5);
  const layer=field(u,undulation,4,47,72),crystals=field(u,undulation,66,61,73);
  const pinhole=field(u,undulation,130,249,75),cavity=field(u,undulation,53,89,76);
  const pores=clamp((pinhole-.57)*4)*clamp((cavity-.40)*4);
  const lens=clamp((field(u,undulation,24,125,77)-.6)*4)*clamp((layer-.37)*3);
  return tone([111,87,62],[239,224,194],.77+.29*(layer-.5)+.16*(crystals-.5)-.28*pores-.35*lens);
}

export function sampleFinish(id,u,v) {
  if (!Number.isFinite(u)||!Number.isFinite(v)) throw new RangeError('Invalid texture coordinates');
  if (Object.hasOwn(woods,id)) return timber(u,v,woods[id]);
  if (id==='marble-veneer') return marble(u,v);
  if (id==='travertine') return travertine(u,v);
  throw new RangeError('Unknown furniture finish');
}

export function generateFinishTile(id,size=512) {
  if (!Number.isInteger(size)||size<8||size>1024) throw new RangeError('Invalid tile resolution');
  const pixels=new Uint8Array(size*size*3);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)pixels.set(sampleFinish(id,x/size,y/size),3*(y*size+x));
  return pixels;
}
