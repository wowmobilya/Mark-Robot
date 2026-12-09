const labels={
  ar:['ألواح القص','قطعة مورّدة','الكمية','ملم','السماكة','ثقوب الوجه','ثقوب الحافة','اتجاه العروق','العرض','الطول'],
  en:['Cut panel','Purchased part','Qty','mm','Thickness','Face bores','Edge bores','Grain','Width','Length'],
  tr:['Kesim parçası','Hazır parça','Adet','mm','Kalınlık','Yüz delikleri','Kenar delikleri','Damar yönü','En','Boy'],
  fr:['Pièce à découper','Pièce achetée','Qté','mm','Épaisseur','Perçages de face','Perçages de chant','Fil du bois','Largeur','Longueur'],
  ru:['Деталь раскроя','Покупная деталь','Кол-во','мм','Толщина','Отверстия пласти','Отверстия кромки','Волокна','Ширина','Длина']
};
const svgNS='http://www.w3.org/2000/svg';

function drawPart(doc,part,core){
  const svg=doc.createElementNS(svgNS,'svg');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  svg.classList.add('cad-wardrobe-cut-drawing');
  const points=core.partVertices(part),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const pad=Math.max(x1-x0,y1-y0,1)*.12;
  svg.setAttribute('viewBox',[x0-pad,y0-pad,x1-x0+2*pad,y1-y0+2*pad].join(' '));
  const polygon=doc.createElementNS(svgNS,'polygon');
  const invert=y=>y1+y0-y;
  polygon.setAttribute('points',points.map(([x,y])=>x+','+invert(y)).join(' '));
  svg.append(polygon);
  for(const h of [...(part.holes||[]),...(part.drilling||[])]){
    if(![h.x,h.y,h.diameter].every(Number.isFinite))continue;
    const spot=doc.createElementNS(svgNS,'circle');
    spot.setAttribute('cx',h.x);spot.setAttribute('cy',invert(h.y));spot.setAttribute('r',h.diameter/2);svg.append(spot);
  }
  return svg;
}

export function renderWardrobeCutCards(list,parts,core,lang){
  const doc=list.ownerDocument,text=labels[lang]||labels.en,format=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
  const number=n=>format.format(n),mm=n=>number(n)+' '+text[3];
  const node=(tag,caption)=>{const el=doc.createElement(tag);el.textContent=caption;return el;};
  list.classList.add('cad-wardrobe-cut-cards');
  const rows=parts.map(part=>{
    const row=doc.createElement('li'),body=doc.createElement('div'),info=doc.createElement('div');
    const purchased=part.fabrication===false;
    row.dataset.wardrobeCutPart=part.id;row.dataset.wardrobePurchased=String(purchased);
    const title=node('strong',part.name),role=node('small',[purchased?text[1]:text[0],part.material].filter(Boolean).join(' · '));
    const {width,height}=core.size(part),quantity=part.quantity??1;
    const dims=node('bdi',[width,height].map(number).join(' × ')+' '+text[3]);dims.dir='ltr';
    info.className='cad-wardrobe-cut-meta';
    info.append(node('span',text[purchased&&part.type==='circle'?9:4]+' '+mm(part.thickness)),
      node('span',text[2]+' '+number(quantity)));
    const face=(part.holes?.length||0)+(part.drilling?.length||0),edge=part.edgeDrilling?.length||0;
    if(face)info.append(node('span',text[5]+' '+number(face)));
    if(edge)info.append(node('span',text[6]+' '+number(edge)));
    const grain=part.grainAxis;
    if(grain==='x'||grain==='y')info.append(node('span',text[7]+' · '+text[grain==='x'?8:9]));
    body.append(title,role,dims,info);row.append(drawPart(doc,part,core),body);return row;
  });
  list.replaceChildren(...rows);
}
