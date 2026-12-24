// Render only the authorized snapshot supplied by the accounting dashboard.
(()=>{
  'use strict';
  const labels={
    ar:['تبديل المخطط','أعمدة','خطي','مساحي','حلقي','أشرطة','التالي'],
    en:['Change chart','Columns','Line','Area','Ring','Bars','Next'],
    tr:['Grafiği değiştir','Sütun','Çizgi','Alan','Halka','Çubuk','Sonraki'],
    fr:['Changer de graphique','Colonnes','Courbe','Aire','Anneau','Barres','Suivant'],
    ru:['Сменить диаграмму','Столбцы','Линия','Область','Кольцо','Полосы','Далее']
  };
  const icons={
    columns:'M4 20V11h3v9zm7 0V4h3v16zm7 0V8h3v12z',
    line:'M3 18l6-9 5 5 7-10',
    area:'M3 20v-5l6-8 5 5 7-9v17z',
    ring:'M12 3a9 9 0 1 0 9 9h-5a4 4 0 1 1-4-4zM16 3.8a9 9 0 0 1 4.2 4.2H16z',
    bars:'M4 4h16v3H4zm0 7h9v3H4zm0 7h13v3H4z'
  };
  function svg(name,attrs){
    const node=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  }
  // Linear segments cannot overshoot an observation. The area closes at real
  // zero, including on weeks with both sales and returns.
  function graph(values,marks){
    const max=Math.max(0,...values),min=Math.min(0,...values);
    const y=n=>100*(max-n)/(max-min||1);
    const zero=max===min?100:y(0);
    const points=values.map((n,i)=>{
      const top=max===min?100:y(n);
      marks[i].style.setProperty('--point',top+'%');
      marks[i].toggleAttribute('data-below',n<0);
      return [(i+.5)*100,top];
    });
    const picture=svg('svg',{class:'mk-trend','aria-hidden':'true',viewBox:'0 0 '+(values.length*100)+' 100',preserveAspectRatio:'none'});
    const line='M'+points.map(p=>p.join(' ')).join('L');
    picture.append(
      svg('path',{class:'mk-chart-area',d:line+'L'+points.at(-1)[0]+' '+zero+'H50Z'}),
      svg('path',{class:'mk-chart-zero',d:'M0 '+zero+'H'+values.length*100}),
      svg('path',{class:'mk-chart-line',d:line})
    );
    return picture;
  }
  function mount(head,body,values,kind,allowed){
    if(document.documentElement.dataset.markApp!=='accounting'||!values.length||!values.every(Number.isFinite))return;
    const aging=kind==='aging',activity=kind==='activity';
    if(aging&&values.some(n=>n<0))return;
    const modes=aging?['ring','bars','columns']:['columns','line','area'];
    const names=labels[document.documentElement.lang]||labels.en;
    const name=mode=>names[1+Object.keys(icons).indexOf(mode)];
    const control=head.querySelector('.mk-chart-cycle')||document.createElement('button');
    control.type='button';control.className='mk-chart-cycle';
    const marks=[...body.querySelectorAll(aging?'.mk-breakdown > div':activity?':scope > div':'.mk-bar-track')];
    if(marks.length!==values.length)return;
    if(activity)marks.forEach(col=>{const dot=document.createElement('span');dot.className='mk-activity-point';col.append(dot)});
    if(aging){
      const sum=values.reduce((total,n)=>total+n,0);
      marks.forEach((row,i)=>{
        row.style.setProperty('--share',(sum?100*values[i]/sum:0)+'%');
        const target=document.createElement('button');
        target.type='button';target.className='mk-segment';
        target.setAttribute('aria-label',row.querySelector('dt').textContent+' · '+row.querySelector('dd').textContent);
        target.setAttribute('aria-pressed','false');
        target.onclick=()=>{
          if(!target.isConnected||!allowed())return;
          const pressed=target.getAttribute('aria-pressed')!=='true';
          marks.forEach((entry,j)=>entry.querySelector('button').setAttribute('aria-pressed',String(pressed&&i===j)));
        };
        row.querySelector('dt').append(target);
      });
    }
    let mode=0,trend=null,animation=null;
    function paint(){
      const current=modes[mode],next=modes[(mode+1)%modes.length];
      if(!aging&&mode!==0&&!trend){trend=graph(values,marks);body.append(trend)}
      body.dataset.chart=current;
      const icon=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true',width:20,height:20});
      icon.append(svg('path',{d:icons[current]}));
      control.replaceChildren(icon,document.createTextNode(name(current)));
      control.title=names[0]+' · '+name(current)+' · '+names[6]+' '+name(next);
      control.setAttribute('aria-label',control.title);
    }
    function activate(){
      if(control.parentElement!==head)head.append(control);
      control.onclick=()=>{
        if(!control.isConnected||!body.isConnected||!allowed())return;
        mode=(mode+1)%modes.length;
        paint();
        animation?.cancel();
        if(body.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&
            !document.documentElement.matches('[data-wf-motion=reduced],[data-wf-calm]')){
          animation=body.animate([{opacity:.64,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:155,easing:'ease-out'});
        }
      };
      paint();
    }
    activate();
    return activate;
  }
  window.WFAccountingCharts=Object.freeze({mount});
})();
