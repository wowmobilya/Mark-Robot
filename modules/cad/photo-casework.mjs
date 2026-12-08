/* Recognize a regular frontal grid. Dimensions and hidden construction are reviewed in the storage editor. */
const copy={
  ar:['اقتراح هيكل خزانة من الواجهة','اقتراح من الخطوط الظاهرة. أدخل العرض والعمق المقاسَين وراجع الارتفاع وعدد الرفوف والفواصل وسماكة الألواح والظهر.'],
  en:['Model a cabinet from this front view','Suggested from visible lines. Enter the measured width and depth, then check height, shelves, dividers, panel and back thickness.'],
  tr:['Ön görünüşten dolap taslağı','Görünen çizgilerden önerildi. Ölçülen genişlik ve derinliği girin. Yüksekliği, rafları, bölmeleri ve levha kalınlıklarını kontrol edin.'],
  fr:['Modéliser un meuble depuis cette façade','Proposition issue des lignes visibles. Saisissez la largeur et la profondeur mesurées puis vérifiez la hauteur, les étagères, les séparations et les épaisseurs.'],
  ru:['Построить шкаф по фасаду','Предложение по видимым линиям. Введите измеренные ширину и глубину, проверьте высоту, полки, перегородки и толщину панелей и задней стенки.']
};

// Require a long continuous edge. Short, unrelated details in a textured photo
// should not vote together to create an imaginary divider.
function edgeLines(rgba,width,height,vertical){
  const length=vertical?width:height, span=vertical?height:width;
  const step=vertical?4:width*4;
  const peaks=[];
  const merge=Math.max(3,Math.round(length*.035));
  for(let axis=1;axis<length;axis++){
    let run=0,longest=0,last=-span;
    for(let across=0;across<span;across++){
      const i=4*(vertical?across*width+axis:axis*width+across);
      const delta=Math.max(Math.abs(rgba[i]-rgba[i-step]),Math.abs(rgba[i+1]-rgba[i-step+1]),Math.abs(rgba[i+2]-rgba[i-step+2]));
      if(delta<22)continue;
      run=across-last<=Math.max(3,Math.ceil(span*.04))?run+(across-last):1;
      longest=Math.max(longest,run);last=across;
    }
    if(longest<span*.32)continue;
    const prior=peaks.at(-1);
    if(prior && axis-prior.last<=merge){
      prior.last=axis;prior.strength=Math.max(prior.strength,longest);
    }else peaks.push({first:axis,last:axis,strength:longest});
  }
  return peaks.map(p=>({at:(p.first+p.last)/2,strength:p.strength}));
}

export function inferCasework({data,width,height}){
  if(!data || width<24 || height<24 || data.length!==4*width*height)return null;
  const xs=edgeLines(data,width,height,true),ys=edgeLines(data,width,height,false);
  if(xs.length<2 || ys.length<2)return null;
  const extent=lines=>lines.at(-1).at-lines[0].at;
  const w=extent(xs),h=extent(ys);
  const strong=(lines,span)=>lines.filter(line=>line.strength>=span*.60);
  const x=strong(xs,h),y=strong(ys,w);
  if(x.length<2 || x.length>7 || y.length<2 || y.length>10 || x.length+y.length<5)return null;
  if(extent(x)<width*.35 || extent(y)<height*.35)return null;
  const regular=lines=>{
    const mean=extent(lines)/(lines.length-1);
    return lines.slice(1).every((line,i)=>Math.abs(line.at-lines[i].at-mean)<mean*.24);
  };
  if(!regular(x)||!regular(y))return null;
  return {bays:x.length-1,shelves:y.length-2,ratio:extent(y)/extent(x)};
}

export function mountPhotoCasework({bitmap,host,language,active,onChoose}){
  if(!active()||!bitmap?.width||!bitmap.height)return;
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,192/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return;
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const proposal=inferCasework(ctx.getImageData(0,0,canvas.width,canvas.height));
  if(!proposal)return;
  const [label,notice]=copy[language]||copy.en;
  const action=document.createElement('button');
  action.type='button';action.className='cad-button';action.dataset.cadAction='photoCasework';action.textContent=label;
  action.onclick=()=>{if(active())onChoose({...proposal,notice});};
  host.append(action);
}
