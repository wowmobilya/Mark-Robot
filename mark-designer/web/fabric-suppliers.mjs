// Order references use the maker's printed codes. The preview scan and its digital dye are selected independently.
const collections=[
  {key:'ahsen',brand:'BY Anadolu',collection:'Ahsen',widthCm:140,href:'https://byanadolutekstil.com/tr/urun/ahsen',
    colors:[['01','Kırık beyaz'],['02','Kumtaşı'],['03','Şampanya'],['04','Vizon'],['05','Karamel'],['09','Yeşil'],['13','Antrasit'],['16','Lacivert']]},
  {key:'ronda',brand:'BY Anadolu',collection:'Ronda',widthCm:140,href:'https://byanadolutekstil.com/tr/urun/ronda-ve-tapas',
    colors:[['1','Beyaz'],['2','Kirli krem'],['3','Kahve tonlu'],['4','Yeşil'],['5','Kiremit'],['6','Mavi'],['7','Koyu gri']]},
  {key:'soleil',brand:'Rubelli',collection:'Velours Soleil',widthCm:130,href:'https://pdf.rubelli.com/A17189_1',
    colors:[['A17189-1','Gris clair']]}
];
export const supplierColors=collections.flatMap(({key,colors,...collection})=>colors.map(([code,label])=>({
  ...collection,id:key+'-'+code.toLowerCase(),code,label
})));
const indexed=new Map(supplierColors.map(item=>[item.id,item]));
export const supplierColor=id=>indexed.get(id);
export const isSupplierColor=id=>indexed.has(id);
