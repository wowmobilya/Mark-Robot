const starwood='https://www.starwood.com.tr/detay.php?PageName=koleksiyonlar&sayfa=global&id=';
const yildiz='https://www.yildizentegre.com/urunler/mdflam-suntalam/';
export const supplierNames=Object.freeze({mark:'Mark',starwood:'Starwood',yildiz:'Yıldız Entegre'});

// Approximate sRGB means from the central 60% of the manufacturers’ published swatches.
// Grain images are local representative timber scans, not reproductions of printed decors.
const entries=[
  ['sw-102','starwood','102/FREZE','Safir Meşe','#c8a881','oak',starwood+'97'],
  ['sw-53','starwood','53/BUTE','Açık Hareli Ceviz','#856c54','turkish-walnut',starwood+'81'],
  ['sw-72','starwood','72/BUTE','Hareli Ceviz','#624533','american-walnut',starwood+'80'],
  ['sw-28','starwood','28/DERİN','Batum Venge','#23150c','smoked-walnut',starwood+'99'],
  ['ye-vt-014','yildiz','VT_014','Ceviz','#945730','american-walnut',yildiz+'ceviz-vt-014'],
  ['ye-vt-275','yildiz','VT_275','Avanos Ceviz','#825737','turkish-walnut',yildiz+'avanos-ceviz-vt-275'],
  ['ye-vt-302','yildiz','VT_302','Hareli Ceviz','#7c5433','american-walnut',yildiz+'hareli-ceviz-vt-302'],
  ['ye-vt-068','yildiz','VT_068','Beyaz','#fffffd',null,yildiz+'beyaz-vt-068'],
  ['ye-yt-10v','yildiz','YT_10V','Moka Kahve','#9f7a6a',null,yildiz+'moka-kahve-yt-10v']
];
export const supplierFinishes=Object.freeze(Object.fromEntries(entries.map(([id,supplier,code,name,color,grain,source])=>[
  id,Object.freeze({supplier,code,name,color,grain,source,label:supplierNames[supplier]+' · '+name+' · '+code})
])));
