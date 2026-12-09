const svgNS='http://www.w3.org/2000/svg';

// The same visual vocabulary is used across the editor. The button's localised
// label supplies its accessible name, so the drawing remains decorative.
export function wardrobeCardArt(doc,kind,options={}){
  const svg=doc.createElementNS(svgNS,'svg');
  svg.setAttribute('viewBox','0 0 96 88');
  svg.setAttribute('role','presentation');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('focusable','false');
  svg.dataset.wardrobeCardArt=kind;
  svg.classList.add('cad-wardrobe-card-art');
  function shape(tag,attrs,style='line',detail){
    const element=doc.createElementNS(svgNS,tag);
    for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
    element.setAttribute('class','ward-art-'+style);
    if(detail)element.dataset.wardrobeArtDetail=detail;
    svg.append(element);
  }
  const path=(d,style,detail)=>shape('path',{d},style,detail);
  const rect=(x,y,width,height,style,detail)=>shape('rect',{x,y,width,height,rx:1.8},style,detail);
  const cabinet=()=>rect(26,7,44,74,'body');
  const shelf=(y,detail)=>path('M27 '+y+'h42','line',detail);

  if(kind==='layout'){
    cabinet();
    const {stations,height,lift}=options;
    if(!stations)return svg;
    const y=z=>81-(z+lift)*74/height;
    for(const z of stations.shelves)shelf(y(z),'shelf');
    for(const divider of stations.dividers??[])path('M48 '+y(divider.z)+'V'+y(divider.z+divider.height),'line','divider');
    for(const z of stations.rails)path('M30 '+y(z)+'h36','rail','rail');
    for(const {z,pitch,external} of stations.drawers){
      const top=y(z+pitch)+.8,bottom=y(z)-.8;
      rect(28,top,40,bottom-top,external?'outside':'inset',external?'outer-drawer':'inner-drawer');
      path('M43 '+((top+bottom)/2)+'h10',external?'inverse':'rail');
    }
  }else if(kind==='light'){
    cabinet();
    const {mounts,height,key}=options,y=z=>81-z*74/height;
    for(const {center,key:id} of mounts){
      if(id.startsWith('shelf-'))shelf(y(center[2]+2),'shelf');
    }
    for(const {center,axis,length,key:id} of mounts){
      if(key!==id&&!(key==='allShelves'&&id.startsWith('shelf-')))continue;
      if(axis[2]){
        const x=id==='left'?30:66;
        path('M'+x+' '+y(center[2]+length/2)+'V'+y(center[2]-length/2),'light',id);
      }else path('M31 '+(y(center[2])+2)+'h34','light',id);
    }
  }else if(kind==='base'){
    path('M12 72h72','guide');
    rect(20,15,56,options.recessed?42:48,'body');
    path('M48 16v42','line');
    if(options.recessed){
      rect(26,57,44,15,'outside','plinth');
      path('M20 60v12m56-12v12','guide');
    }else rect(20,63,56,9,'outside','plinth');
  }else if(kind==='doors'){
    cabinet();
    if(options.count===0){
      shelf(26,'shelf');shelf(46,'shelf');shelf(64,'shelf');
    }else{
      const shared=options.count===2;
      rect(28,9,shared?19:40,70,'inset','leaf');
      if(shared)rect(49,9,19,70,'inset','leaf');
      path(shared?'M43 42v9m10-9v9':'M62 42v9','rail');
    }
  }else if(kind==='leaf'){
    rect(28,7,40,74,'body','frame');
    rect(33,12,30,64,options.finish==='smoked-glass'?'glass':'inset','panel');
    const motif={
      wood:'M40 16c-4 14 7 18 3 31s-1 17 0 24m7-55c-6 10 9 24 4 36s-2 16-1 19',
      aluminium:'M36 24h24m-24 12h24m-24 12h24m-24 12h24',
      'smoked-glass':'M37 29h22m-22 16h22m-22 16h22',
      mirror:'M38 33l15-15m-9 24 12-12m-16 27 13-13'
    };
    path(motif[options.finish],options.finish==='mirror'?'rail':'detail');
    path('M63 43v9','rail');
  }else if(kind==='storageItem'){
    const motif={
      folded:'M22 62h52q4 0 4-6t-4-6H22q-4 0-4 6t4 6zM24 49h48q4 0 4-6t-4-6H24q-4 0-4 6t4 6zM28 36h40q4 0 4-6t-4-6H28q-4 0-4 6t4 6z',
      box:'M22 35h52v30H22zM18 27h60v10H18zM40 45h16v8H40z',
      hanging:'M48 25v-5a5 5 0 1 1 5-5M48 25 23 37h50zM38 38l-7 6-4 18 10 4 4-12v19h16V54l4 12 10-4-4-18-7-6',
      shoes:'M25 54c7-3 11-9 15-20l14 4v10l17 5c5 2 5 10 0 11H27c-8 0-8-7-2-10zM26 59h45'
    };
    path(motif[options.kind],'inset');
  }else if(kind==='action'){
    const paths={
      report:'M29 17h34l8 8v46H29zM63 17v11h8M37 39h25M37 50h25M37 61h15',
      save:'M48 17v34m-11-11 11 11 11-11M27 53v15h42V53',
      share:'M48 55V18m-11 11 11-11 11 11M35 42H25v28h46V42H61',
      close:'m34 31 28 28m0-28L34 59'
    };
    path(paths[options.action],'rail');
  }else if(kind==='contents'){
    cabinet();
    shelf(30,'shelf');shelf(55,'shelf');
    if(options.filled){
      rect(36,17,24,12,'inset','box');
      path('M42 21h12','rail');
      rect(33,48,29,6,'outside','folded');
      rect(36,41,24,7,'inset','folded');
      rect(36,66,24,14,'outside','box');
      path('M43 70h10','inverse');
    }
  }else if(kind==='shape'){
    const corner=options.shape==='corner';
    path(corner?'M12 26h70v42':'M12 37h72','guide');
    if(corner){
      path('M16 30h62v36H64V44H16z','outside','footprint');
      path('M32 30v14m16-14v14m16-14v14m0 9h14','inverse');
    }else{
      rect(16,41,64,15,'outside','footprint');
      path('M32 41v15m16-15v15m16-15v15','inverse');
    }
  }else if(kind==='measure'){
    rect(31,15,40,56,'body');
    const arrows={
      width:'M31 77h40m-36-4-4 4 4 4m32-8 4 4-4 4',
      height:'M23 15v56m-4-52 4-4 4 4m-8 48 4 4 4-4',
      depth:'M71 15l9-8v56l-9 8m-28 2 12-10m-6 0h6v6m-12-2v6h6'
    };
    path(arrows[options.axis],'rail',options.axis);
  }else if(kind==='bays'){
    const total=options.weights.reduce((sum,w)=>sum+w,0);
    let x=8;
    options.weights.forEach((weight,i)=>{
      const width=80*weight/total;
      rect(x,22,width,44,i===options.index?'outside':'body',i===options.index?'selected-bay':null);
      x+=width;
    });
  }
  return svg;
}
