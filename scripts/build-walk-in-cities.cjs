'use strict';
// Compact cross-country suggestions derived from the same GeoNames data
// and translations as data/cities (CC BY 4.0, see location-data.js).
// Lower ranks in each country come first. The full list is only read for
// the selected destination, never by fetching all country files on a phone.
const fs=require('node:fs'),path=require('node:path');
const data=path.resolve(__dirname,'../data'),dir=path.join(data,'cities');
const limits={TR:120,SY:60,IQ:45,SA:35,DE:35};
const rows=[];
for(const file of fs.readdirSync(dir).filter(name=>/^[A-Z]{2}\.json$/.test(name)).sort()){
  const [code,,places]=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
  if(code+'.json'!==file||!places.length)throw Error(file);
  places.slice(0,limits[code]||16).forEach(([name,,aliases,labels],rank)=>{
    rows.push({rank,data:[code,name,aliases,labels||'']});
  });
}
rows.sort((a,b)=>a.rank-b.rank);
const content=JSON.stringify(rows.map(row=>row.data));
fs.writeFileSync(path.join(data,'walk-in-cities.json'),content+'\n');
console.log(rows.length,'quick destinations,',Buffer.byteLength(content)+1,'bytes');
