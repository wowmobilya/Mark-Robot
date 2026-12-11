const starwoodSource='https://www.starwood.com.tr/detay.php?PageName=urunler&sayfa=boyalilevha';
const yildizSite='https://www.yildizentegre.com';

// Starwood lists the names on its painted-board page without individual codes or swatches.
const starwood=[
  ['beyaz','Beyaz','#efeee8',null],
  ['bej','Bej','#cbbb9f',null],
  ['antrasit-gri','Antrasit Gri','#454749',null],
  ['ceviz','Ceviz','#836348','turkish-walnut']
].map(([key,name,color,texture])=>({
  id:'back-starwood-'+key,supplier:'starwood',brand:'Starwood',name,color,texture,
  source:starwoodSource,sku:null,sampleSource:null,colorMethod:'illustrative'
}));

// Yıldız Ürün Kodu is specific to its painted-panel catalog. Colors are mean sRGB
// values from the central half of its thumbnail, not physical color measurements.
// Texture keys reference local representative wood scans, not licensed decor images.
const yildiz=[
  ['sedef-krem','Sedef Krem','568','#fefff2',null],
  ['sis-gri','Sis Gri','828','#b0afab',null],
  ['safir-mese','Safir Meşe','539','#c8a276','oak'],
  ['avanos-ceviz','Avanos Ceviz','275','#a47f57','turkish-walnut']
].map(([key,name,sku,color,texture])=>({
  id:'back-yildiz-'+key,supplier:'yildiz',brand:'Yıldız Entegre',name,sku,color,texture,
  source:yildizSite+'/urunler/boyali-panel/'+key+'-'+sku,
  sampleSource:yildizSite+'/uploads/products/previews/small/'+sku+'.jpg',colorMethod:'manufacturer-thumbnail'
}));

// A decor identifies the visible finish only. Workshop stock thickness is a separate choice.
export const backDecors=Object.freeze([...starwood,...yildiz].map(row=>Object.freeze({
  ...row,label:row.brand+' · '+row.name,surface:'painted',colorAccuracy:'approximate'
})));
export const wardrobeBackDecors=Object.freeze(Object.fromEntries(backDecors.map(row=>[row.id,row])));
export function findBackDecor(id){
  return Object.hasOwn(wardrobeBackDecors,id)?wardrobeBackDecors[id]:null;
}
