// Dimensions and stock numbers from SAMET SO CLASS drawer systems, pp. 8–11.
const sources=['https://www.samet.com.tr/uploads/products/files/1585290447a738.pdf#page=8'];
// Retail listing codes are matched individually. Similar finishes and bundled locks have different codes.
const starwoodPaths=new Map([
  ['11651453000','teleskopik-bilyali-ray-43x350-galvaniz'],['11651454000','teleskopik-bilyali-ray-43x400-galvaniz'],
  ['11651455000','teleskopik-bilyali-ray-43x450-galvaniz'],['11651456000','teleskopik-bilyali-ray-43x500-galvaniz'],
  ['11651457000','teleskopik-bilyali-ray-43x550-galvaniz'],['11651458000','teleskopik-bilyali-ray-43x600-galvaniz'],
  ['11662454000','teleskopik-bilyali-ray-46x400-frenli-galvanizli'],
  ['127240232','smart-slide-300mm-tam-acilim-oilbreak-senk'],['127240233','smart-slide-350mm-tam-acilim-oilbreak-senk'],
  ['127240234','smart-slide-400mm-tam-acilim-oilbreak-senk'],['127240235','smart-slide-450mm-tam-acilim-oilbreak-senk'],
  ['127240236','smart-slide-500mm-tam-acilim-oilbreak-senk'],['127240237','smart-slide-550mm-tam-acilim-oilbreak-senk'],
  ['12790773','smart-slide-mandal-sag'],['12790774','smart-slide-mandal-sol']
]);
export function starwoodSametListing(code){
  const path=starwoodPaths.get(code);
  return path?{retailer:'Starwood Yapı Market',code:'SMT.'+code,url:'https://www.starwoodyapimarket.com/samet-'+path}:undefined;
}
const fullTravel=[250,295,354,404,447,503,560,610,660,710];
const families=[
  ['46',46,45,'116614',1,fullTravel],
  ['46-soft',46,30,'116624',2,[252,335,385,450,500,550,600,650,700]],
  ['43',43,25,'116514',1,fullTravel],
  ['35',35,25,'116414',1,[254,295,354,404,447,503,554,610,660,710]],
  ['35-soft',35,20,'116424',2,[252,316,392,424,492,548,596,646,696]]
];
export const sideRunners=families.flatMap(([family,height,capacityKg,prefix,start,travels])=>
  travels.map((travel,index)=>{
    const sequence=start+index,length=200+50*sequence,code=prefix+String(50+sequence)+'000';
    return {family,id:'samet-so-class-'+family+'-'+length,code,retailListing:starwoodSametListing(code),
      name:'SAMET SO CLASS · '+height+' × '+length+' mm'+(family.endsWith('soft')?' · Soft Close':''),
      height,length,travel,capacityKg,minDepth:length+3,sideClearance:13,frontSetback:2,sideThickness:18,
      screw:{diameter:3.5,length:16},sources};
  }));
const latchLengths=[310,342,374,406,438,502];
for(const [index,length] of latchLengths.entries()){
  const code=['11621405000','11621406000','11621407000','11621408000','11621409000','11621411000'][index];
  sideRunners.push({family:'27-latch',id:'samet-so-class-27-latch-'+length,code,name:'SAMET SO CLASS · 27 × '+length+' mm',
    height:27,length,travel:[204,236,268,300,332,396][index],capacityKg:15,minDepth:length+3,
    sideClearance:10,frontSetback:1,sideThickness:18,screw:{diameter:3.5,length:16},sources});
}
export const defaultRunners=sideRunners.filter(profile=>profile.family==='46');
export function longestFittingRunner(profiles,depth){
  return profiles.reduce((best,p)=>p.minDepth<=depth+.001&&(!best||p.length>best.length)?p:best,undefined);
}
