const locales=['ar','en','tr','fr','ru'];
const pickerNames=['عينات الإسفنج التوضيحية','Illustrated foam samples','Açıklayıcı sünger örnekleri','Échantillons de mousse illustrés','Иллюстрации видов пены'];
const kinds=[
  ['PU','إسفنج بولي يوريثان عادي|Standard polyurethane foam|Standart poliüretan sünger|Mousse polyuréthane standard|Стандартный пенополиуретан','#f6dfa3','#cdae73','fine'],
  ['HR','إسفنج عالي المرونة|High-resilience foam|Yüksek esnek sünger|Mousse haute résilience|Высокоэластичная пена','#b4d4c9','#729c8c','open'],
  ['VISCO','إسفنج الذاكرة|Memory foam|Visco sünger|Mousse à mémoire de forme|Пена с эффектом памяти','#f0c4b1','#c68e7c','fine'],
  ['REBONDED','إسفنج مفروم ومكبوس|Rebonded foam|Kırpıntı sünger|Mousse agglomérée|Вторично вспененный ППУ','#c7af7d','#947e61','chips'],
  ['RETICULATED','إسفنج شبكي مفتوح|Reticulated foam|Açık gözenekli filtre süngeri|Mousse réticulée|Крупнопористая сетчатая пена','#a6bcc0','#637e85','net'],
  ['LATEX','لاتكس مثقّب|Perforated latex|Delikli lateks|Latex perforé|Перфорированный латекс','#f5e6bb','#c5b580','latex'],
  ['HYPER SOFT','إسفنج فائق النعومة|Super-soft foam|Ekstra yumuşak sünger|Mousse très souple|Сверхмягкая пена','#d6c9df','#a995bb','soft']
];
function sample(kind){
  const [, ,top,side,texture]=kind;
  const graphic=document.createElementNS('http://www.w3.org/2000/svg','svg');
  graphic.setAttribute('viewBox','0 0 80 52');graphic.setAttribute('aria-hidden','true');graphic.setAttribute('focusable','false');
  function draw(tag,props){
    const e=document.createElementNS(graphic.namespaceURI,tag);
    for(const [k,v] of Object.entries(props))e.setAttribute(k,String(v));
    graphic.append(e);
  }
  draw('path',{d:'M5 21 52 8 75 17 29 32Z',fill:top});
  draw('path',{d:'M5 21 29 32 29 46 5 35Z',fill:side});
  draw('path',{d:'M29 32 75 17 75 31 29 46Z',fill:side});
  draw('path',{d:'M29 32 75 17 75 31 29 46Z',fill:'#fff',opacity:.23});
  const colors=['#988cab','#c4d5cb','#e4a889','#6c7978','#e3c96f'];
  for(let a=0;a<9;a++)for(let b=0;b<3;b++){
    const x=31+a*4.9,y=34-a*1.58+b*3.5,off=(a*7+b*11)%5;
    if(texture==='chips'){
      draw('path',{d:`M${x} ${y}l3 -1 1 1.7 -2.6 1.2z`,fill:colors[(a+2*b)%5]});
    }else if(texture==='net'){
      draw('path',{d:`M${x} ${y}l2 -2 2 1 -.5 2 -2 1z`,fill:'#43575c',opacity:.64});
    }else draw('ellipse',{cx:x+off/4,cy:y,rx:texture==='open'?.9+off/8:.55,ry:texture==='soft'?.3:.57,fill:side,opacity:.82});
  }
  if(texture==='latex'){
    for(let i=0;i<6;i++)for(let j=0;j<3;j++)draw('ellipse',{cx:14+i*7+4*j,cy:21-i*2+1.8*j,rx:1.8,ry:.9,fill:'#ab996b'});
  }else if(texture==='soft'){
    draw('path',{d:'M12 21q16 5 26 -1t28 -2',fill:'none',stroke:'#bba7c7','stroke-width':1});
  }
  return graphic;
}
export function mountFoamPicker(host,{language,materialInput,onChange}){
  const index=Math.max(0,locales.indexOf(language));
  const picker=document.createElement('details'),summary=document.createElement('summary'),choices=document.createElement('div');
  picker.className='cad-foam-picker';choices.className='cad-foam-choices';
  const cards=kinds.map(kind=>{
    const button=document.createElement('button'),label=kind[1].split('|')[index];
    button.type='button';button.className='cad-button';button.dataset.foamKind=kind[0];
    button.append(sample(kind),document.createTextNode(label));
    button.onclick=()=>{materialInput.value=kind[0];refresh();picker.open=false;onChange?.();summary.focus({preventScroll:true});};
    choices.append(button);return button;
  });
  function refresh(){
    const value=materialInput.value.trim().toUpperCase();
    const selected=kinds.findIndex(([code])=>code===value);
    cards.forEach((card,i)=>card.setAttribute('aria-pressed',String(i===selected)));
    summary.replaceChildren();
    if(selected>=0)summary.append(sample(kinds[selected]));
    summary.append(document.createTextNode(pickerNames[index]+(selected>=0?' · '+kinds[selected][1].split('|')[index]:'')));
  }
  materialInput.addEventListener('input',refresh);
  picker.append(summary,choices);host.append(picker);refresh();return refresh;
}
