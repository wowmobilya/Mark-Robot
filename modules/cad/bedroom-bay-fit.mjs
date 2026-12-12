import {wardrobeLimits} from './bedroom-wardrobe.mjs?v=593';

// Change one clear opening without changing a run's outer envelope or the
// relative widths of its other bays. Retain the original, dimensionless format.
export function bayFit(run,index,gauge){
  const count=run.bays.length;
  if(!run.bays[index]||count<2||!(gauge>0))return null;
  const widths=run.bays.map(b=>b.weight??1),total=widths.reduce((a,b)=>a+b,0);
  const free=run.width-gauge*(count+1),rest=total-widths[index];
  const shares=widths.filter((_,i)=>i!==index).map(w=>w/rest);
  const [lo,hi]=wardrobeLimits.weight,factor=hi/lo;
  const small=Math.min(...shares),large=Math.max(...shares);
  const min=Math.max(160,free*large/(factor+large));
  const max=Math.min(free-160/small,free*small*factor/(1+small*factor));
  if(!Number.isFinite(min+max)||min>max+1e-7)return null;
  const current=free*widths[index]/total;
  function propose(target){
    if(!Number.isFinite(target)||target<min-1e-7||target>max+1e-7)return null;
    const openings=widths.map((w,i)=>i===index?target:(free-target)*w/rest);
    const divisor=Math.max(Math.max(...openings)/hi,Math.min(free/count,Math.min(...openings)/lo));
    const bays=run.bays.map((b,i)=>({...b,weight:Math.min(hi,Math.max(lo,openings[i]/divisor))}));
    return {bays,openings};
  }
  return {current,min,max,propose,equal:()=>run.bays.map(b=>({...b,weight:1}))};
}

export function readBayMeasure(text){
  const n=String(text).trim().replace(/[٠-٩۰-۹]/g,s=>s.charCodeAt(0)&15).replace(/[,٫]/g,'.');
  return /^\d+(?:\.\d+)?$/.test(n)?Number(n):NaN;
}

const words={
  title:['Clear bay width','عرض الخانة الصافي','Net bölme eni','Largeur utile du module','Ширина секции внутри'],
  hint:['Other bays share the remaining space in proportion.','تتوزّع المساحة المتبقية على الخانات الأخرى بنفس نسبها.','Kalan alan diğer bölmelere orantılı dağılır.','Le reste est réparti proportionnellement entre les autres modules.','Остаток распределится пропорционально между другими секциями.'],
  apply:['Apply width','تطبيق العرض','Genişliği uygula','Appliquer','Применить'],
  equal:['Equal widths','تساوي الخانات','Eşit genişlik','Égaliser','Выровнять'],
  range:['Allowed','المجال المتاح','Aralık','Plage possible','Диапазон'],
  conflict:['The fittings or layout do not fit. Try another width.','المقاس يتعارض مع العُدّة أو التوزيع. جرّب عرضاً آخر.','Aksesuar veya yerleşim sığmıyor. Başka bir genişlik deneyin.','Disposition ou ferrures incompatibles. Essayez une autre largeur.','Фурнитура или наполнение не помещаются. Измените ширину.'],
  done:['Updated','تمّ التعديل','Güncellendi','Modifié','Готово']
};

export function mountBayFit({node,button,decorate,icon,label,locale,format,uid,source,select,commit,motion,diagram}){
  const text=key=>words[key][locale],panel=node('details','cad-wardrobe-door-section cad-wardrobe-assist cad-bay-fit');
  panel.dataset.wardrobeBayFit='';
  const head=node('summary'),value=node('bdi','cad-wardrobe-door-current');
  head.append(icon('sliders'),node('span','cad-wardrobe-door-label',text('title')),value);
  const body=node('div','cad-wardrobe-assist-body'),tiles=node('div','cad-fit-tiles');
  const fields=node('div','cad-fit-fields'),input=node('input'),slider=node('input'),unitLabel=node('bdi');
  input.type='text';input.dir='ltr';input.inputMode='decimal';input.autocomplete='off';input.dataset.bayMeasure='';
  slider.type='range';slider.dir='ltr';slider.dataset.baySlide='';
  const range=node('p','cad-muted'),tip=node('p','cad-muted',text('hint')),status=node('p','cad-wardrobe-assist-status');
  range.id=uid+'-width-range';input.setAttribute('aria-describedby',range.id);status.setAttribute('role','status');
  const actions=node('div','cad-fit-actions');
  const apply=decorate(button(text('apply'),()=>save(false)),'check'),equal=decorate(button(text('equal'),()=>save(true)),'grid');
  apply.dataset.bayApply='';equal.dataset.bayEqual='';
  fields.append(slider,input,unitLabel);actions.append(apply,equal);
  body.append(tiles,fields,actions,range,status,tip);panel.append(head,body);
  let fit,scale,unit,index,signature,artKey,outputs=[],draft=null;
  const measure=n=>format(n/scale)+' '+unit;
  const decimal=n=>Number((n/scale).toFixed(6)).toString();
  function preview(){
    const mm=readBayMeasure(input.value)*scale;
    draft=fit.propose(mm);
    apply.disabled=!draft||Math.abs(mm-fit.current)<.00001;
    input.setAttribute('aria-invalid',String(!draft));
    range.classList.toggle('cad-fit-error',!draft);
    status.textContent='';
    const widths=(draft||fit.propose(fit.current)).openings;
    slider.value=decimal(widths[index]);slider.setAttribute('aria-valuetext',measure(widths[index]));
    const largest=Math.max(...widths);
    widths.forEach((n,i)=>{
      outputs[i].textContent=measure(n);
      const tile=outputs[i].parentElement;
      tile.style.setProperty('--span-share',String(n/largest));
      tile.setAttribute('aria-label',label('bay')+' '+format(i+1)+' · '+measure(n));
    });
  }
  function sync(force=false){
    const s=source();
    fit=bayFit(s.run,s.index,s.gauge);
    panel.hidden=!fit;
    if(!fit){signature=null;return;}
    scale=s.scale;unit=s.unit;index=s.index;
    const name=label('bay')+' '+format(index+1);
    value.textContent=measure(fit.current);
    head.setAttribute('aria-label',text('title')+' · '+name+' · '+value.textContent);
    if(!panel.open)return;
    const layout=[s.side,s.run.width,s.gauge,s.height,s.lift,JSON.stringify(s.roof),
      ...s.run.bays.map(b=>[b.weight??1,b.shelves,b.drawers,b.rail,b.moduleLayout].join(':'))].join('|');
    const key=layout+'|'+unit+'|'+index;
    if(!force&&key===signature)return;
    signature=key;
    if(outputs.length!==s.run.bays.length){
      outputs=[];artKey=null;tiles.replaceChildren();
      tiles.style.setProperty('--fit-columns',s.run.bays.length===4?2:Math.min(s.run.bays.length,3));
      s.run.bays.forEach((_,i)=>{
        const tile=button('',()=>select(i)),num=node('span','cad-fit-figure'),width=node('bdi');
        num.append(node('strong','cad-fit-index',format(i+1)));
        tile.dataset.bayPreview=i;tile.append(num,width);outputs.push(width);tiles.append(tile);
      });
    }
    for(const [i,tile] of Array.from(tiles.children).entries()){
      tile.setAttribute('aria-pressed',String(i===index));
      if(layout!==artKey){
        const pic=diagram(s,i);
        pic.setAttribute('viewBox','19 2 58 84');
        const figure=tile.firstElementChild;
        figure.querySelector('svg')?.remove();figure.prepend(pic);
      }
    }
    artKey=layout;
    slider.min=String(Math.ceil(fit.min/scale*1e6-1e-7)/1e6);
    slider.max=String(Math.floor(fit.max/scale*1e6+1e-7)/1e6);
    slider.step='any';slider.disabled=fit.max-fit.min<.00001;
    unitLabel.textContent=unit;
    for(const f of [slider,input])f.setAttribute('aria-label',name+' · '+text('title')+' · '+unit);
    const precision=unit==='mm'?1:unit==='cm'?10:1000;
    const from=Math.ceil(fit.min/scale*precision-1e-7)/precision,to=Math.floor(fit.max/scale*precision+1e-7)/precision;
    range.replaceChildren(text('range')+' ',node('bdi','',from<=to?format(from)+' – '+format(to)+' '+unit:measure(fit.current)));
    equal.disabled=s.run.bays.every(b=>(b.weight??1)===(s.run.bays[0].weight??1));
    input.value=decimal(fit.current);
    preview();
    if(!draft||slider.disabled){input.setAttribute('aria-invalid','false');range.classList.remove('cad-fit-error');apply.disabled=true;}
  }
  function save(balance){
    if(!fit||(!balance&&apply.disabled))return;
    // Read the latest shelves and fittings even if a fast edit is awaiting paint.
    const s=source(),now=bayFit(s.run,s.index,s.gauge);
    if(!now||s.index!==index||s.unit!==unit){sync(true);return;}
    const bays=balance?now.equal():now.propose(readBayMeasure(input.value)*scale)?.bays;
    if(!bays||!commit(s.side,bays)){status.textContent=text('conflict');return;}
    sync(true);status.textContent=text('done')+' · '+measure(fit.current);
    motion.play(head.firstElementChild,{transform:['scale(.8)','scale(1.12)','scale(1)']});
  }
  slider.addEventListener('input',()=>{
    if(!fit)return;
    const mm=Math.round(slider.valueAsNumber*scale);
    input.value=mm<fit.min?slider.min:mm>fit.max?slider.max:decimal(mm);preview();
  });
  input.addEventListener('input',()=>{if(fit)preview();});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();save(false);}});
  panel.addEventListener('toggle',()=>{
    if(!panel.open)return;
    sync(true);
    motion.reveal(tiles.querySelectorAll('.cad-fit-figure'));
  });
  return {panel,sync};
}
