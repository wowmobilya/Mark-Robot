import {estimateCushionFabric,fabricPurchaseLength} from './cad-cushion-fabric.mjs?v=474';

const svgns='http://www.w3.org/2000/svg';
const kinds={face:'cushionFabricFace',widthBoxing:'cushionFabricWidthBand',lengthBoxing:'cushionFabricLengthBand'};
const specifications=[
  ['rollWidth','cushionRollWidth',1400,1,10000],['seamAllowance','cushionSeam',15,0,100],
  ['repeatWidth','cushionRepeatWidth',0,0,10000],['repeatLength','cushionRepeatLength',0,0,10000],
  ['reservePercent','cushionReserve',10,0,50]
];

export function buildCushionFabricOrder(parts,core,values={},placementLimit=0){
  const spec=Object.fromEntries(specifications.map(([key,,initial])=>[key,values[key]??initial]));
  const cushions=parts.filter(part=>part.finish==='foam').map(part=>{
    const {width,height}=core.size(part);
    return {width,height,thickness:part.thickness,quantity:part.quantity};
  });
  if(!cushions.length)throw Error('cushionFabricEmpty');
  const estimate=estimateCushionFabric(cushions,{...spec,placementLimit});
  const purchaseLength=estimate.rollLength===null?null:fabricPurchaseLength(estimate.rollLength,spec.reservePercent);
  return {spec,estimate,purchaseLength};
}

export function cushionFabricCsv({spec,estimate,purchaseLength},t){
  if(estimate.rollLength===null)throw Error('cushionFabricTooWide');
  const measure=value=>Math.round(value*1000)/1000;
  const lines=[
    [t('cushionFabricEstimate')],
    ...specifications.map(([key,label])=>[t(label),spec[key]]),
    [t('cushionFabricTotal')+' (m)',measure(estimate.rollLength/1000)],
    [t('cushionFabricPurchase')+' (m)',measure(purchaseLength/1000)],
    [t('cushionFabricNote')],
    [],
    [t('cushionFabricPiece'),t('cushionPanelWidth'),t('cushionPanelLength'),t('quantity')],
    ...estimate.groups.map(piece=>[t(kinds[piece.kind]),measure(piece.width),measure(piece.length),piece.quantity])
  ];
  return '\ufeff'+lines.map(row=>row.map(cell=>'"'+String(cell).replaceAll('"','""')+'"').join(',')).join('\r\n');
}

export function mountCushionFabricView({body,core,t,lang,readParts,isActive}){
  const document=body.ownerDocument;
  const numeric=new Intl.NumberFormat(lang,{maximumFractionDigits:3});
  const number=value=>numeric.format(value);
  const el=(name,text)=>{
    const node=document.createElement(name);
    if(text)node.textContent=text;
    return node;
  };
  const fields=el('div');fields.className='cad-sheet-settings';
  const status=el('p');status.className='cad-status';status.setAttribute('role','status');
  const plan=document.createElementNS(svgns,'svg');
  plan.setAttribute('class','cad-cushion-roll-plan');plan.setAttribute('role','img');
  plan.setAttribute('aria-label',t('cushionFabricPlan'));plan.hidden=true;
  const table=el('table'),head=el('thead'),labels=el('tr'),rows=el('tbody');
  const actions=el('div'),download=el('button',t('cushionFabricExport'));
  actions.className='cad-photo-actions';download.className='cad-button';download.type='button';download.disabled=true;
  download.dataset.fabricExport='';actions.append(download);
  table.className='cad-cushion-roll-table';
  for(const key of ['cushionFabricPiece','cushionFabricSize','quantity'])labels.append(el('th',t(key)));
  head.append(labels);table.append(head,rows);table.hidden=true;
  const panelFields={};
  for(const [key,caption,value,min,max] of specifications){
    const label=el('label',t(caption)),input=el('input');label.className='cad-field';
    input.type='number';input.inputMode='decimal';input.min=String(min);input.max=String(max);
    input.step='any';input.value=String(value);input.required=true;input.dataset.fabricField=key;
    label.append(input);fields.append(label);panelFields[key]=input;
  }
  body.replaceChildren(fields,status,actions,plan,table,el('p',t('cushionFabricNote')));
  let frame=0,order=null;
  function settings(){
    return Object.fromEntries(Object.entries(panelFields).map(([key,input])=>{
      if(!input.validity.valid)throw Error('arcInvalidDimensions');
      return [key,input.valueAsNumber];
    }));
  }

  function draw(){
    frame=0;
    if(!isActive()||!body.isConnected)return;
    let estimate,error,purchaseLength;
    order=null;download.disabled=true;
    try{
      const current=buildCushionFabricOrder(readParts(),core,settings(),96);
      ({estimate,purchaseLength}=current);
      if(purchaseLength!==null){order=current;download.disabled=false;}
    }catch(failure){error=failure.message;}
    const text=!estimate?t(error==='cushionFabricEmpty'?'cushionFabricEmpty':error==='tooLarge'?'tooLarge':'arcInvalidDimensions'):
      estimate.rollLength===null?t('cushionFabricTooWide')+' · '+number(estimate.panelCount-estimate.placedPanelCount):
        t('cushionFabricTotal')+' '+number(estimate.rollLength/1000)+' m · '+number(estimate.panelCount)+' '+t('parts')
        +' · '+t('cushionFabricPurchase')+' '+number(purchaseLength/1000)+' m';
    if(status.textContent!==text)status.textContent=text;
    rows.replaceChildren();plan.replaceChildren();
    table.hidden=!estimate;plan.toggleAttribute('hidden',!estimate?.placements.length);
    if(!estimate)return;

    const list=estimate.rollLength===null?estimate.unfitPanels:estimate.groups;
    for(const piece of list.slice(0,64)){
      const row=el('tr');row.append(el('td',t(kinds[piece.kind])),el('td',number(piece.width)+' × '+number(piece.length)+' mm'),el('td',number(piece.quantity)));
      row.children[1].dir='ltr';rows.append(row);
    }
    if(estimate.placements.length){
      const width=panelFields.rollWidth.valueAsNumber;
      const end=Math.max(...estimate.placements.map(piece=>piece.y+piece.length));
      plan.setAttribute('viewBox',[0,0,width,end].join(' '));
      for(const piece of estimate.placements){
        const rect=document.createElementNS(svgns,'rect');
        for(const [name,value] of Object.entries({x:piece.x,y:piece.y,width:piece.width,height:piece.length}))rect.setAttribute(name,String(value));
        rect.setAttribute('data-kind',piece.kind);plan.append(rect);
      }
    }
  }
  download.addEventListener('click',()=>{
    if(frame){document.defaultView.cancelAnimationFrame(frame);draw();}
    if(!order||!isActive())return;
    const url=URL.createObjectURL(new Blob([cushionFabricCsv(order,t)],{type:'text/csv;charset=utf-8'}));
    const link=el('a');link.href=url;link.download='Mark-CAD-upholstery-order.csv';body.append(link);
    try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  });
  function update(){if(isActive()&&!frame)frame=document.defaultView.requestAnimationFrame(draw);}
  fields.addEventListener('input',update);
  update();
  return {update,settings};
}
