// The P01 package is millimetre-based. Its preview images come from the released CAD model.
const stageAssets = {
  '00_design': ['01_hero_front.png', [0, 1, 2]],
  '01_wood_parts': ['11_exploded_wood.png', [3, 4, 5, 6, 7, 8]],
  '02_frame': ['06_frame.png', [3, 4, 5]],
  '03_webbing': ['07_webbing.png', [9]],
  '04_foam': ['08_foam.png', [10]],
  '05_padding': ['09_padding.png', [10, 11]],
  '06_finished': ['10_finished.png', [11, 12, 13]]
};
const files = [
  'deliverables/MUATAZ-ARC-01-overall-dimensions.pdf',
  'cad/MUATAZ_ARC_01_COMPLETE.step',
  'deliverables/MUATAZ-ARC-01-catalogue.pdf',
  'cad/MUATAZ_ARC_01_WOOD_FRAME.step',
  'deliverables/MUATAZ-ARC-01-part-drawings.pdf',
  'data/wood_cutlist.csv',
  'drawings/dxf/ARM_INNER_RIB_PLY18.dxf',
  'drawings/dxf/ARM_OUTER_RIB_PLY18.dxf',
  'drawings/dxf/REAR_CURVED_BRIDGE_PLY18.dxf',
  'data/bom.csv',
  'docs/material-estimate.json',
  'docs/patterns/pattern-index.json',
  'docs/sewing-panel-register.csv',
  'deliverables/MUATAZ-ARC-01-manufacturing-guide.pdf'
];
const stageNames = {
  en: ['Design', 'Wood cutting', 'Frame assembly', 'Webbing', 'Foam', 'Padding', 'Upholstery'],
  tr: ['Tasarım', 'Ahşap kesimi', 'İskelet montajı', 'Kolonlar', 'Sünger', 'Dolgu', 'Döşeme'],
  fr: ['Conception', 'Débit', 'Ossature', 'Sangles', 'Mousse', 'Garnissage', 'Tapisserie'],
  ru: ['Проект', 'Раскрой', 'Каркас', 'Ленты', 'Пена', 'Набивка', 'Обивка']
};

export async function openArc01({host,trigger,base,language,labels,allowed}) {
  async function read(path) {
    const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('ARC-01 file unavailable');
    return response.json();
  }
  const [model,route]=await Promise.all([read('data/manifest.json'),read('data/manufacturing_route.json')]);
  if(!allowed()||!trigger.isConnected||!trigger.getClientRects().length)return;
  if(model.revision!=='P01'||route.revision!==model.revision||
    !Array.isArray(model.stages)||model.stages.length!==Object.keys(stageAssets).length||
    model.stages.some(stage=>!Object.hasOwn(stageAssets,stage.id))||
    !Array.isArray(route.operations)||route.operations.length!==16)throw Error('Invalid ARC-01 package');
  function make(tag,className='',value=''){
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(value)node.textContent=value;
    return node;
  }
  function download(path,label=path.split('/').at(-1)){
    const a=make('a','cad-button',label);
    a.href=new URL(path,base).href;a.download='';
    return a;
  }
  const dialog=make('dialog','cad-sheet-dialog cad-arc01-dialog');
  dialog.setAttribute('aria-label','MUATAZ ARC 01');
  const title=make('h3','','MUATAZ ARC 01');
  const close=make('button','cad-button',labels.close);
  close.type='button';close.onclick=()=>dialog.close();
  const header=make('header');header.append(title,close);
  const size=model.nominal_dimensions_mm;
  const dimensions=make('p','cad-muted',`P01 · ${size.width} × ${size.depth} × ${size.height} mm`);dimensions.dir='ltr';
  const status=make('p','cad-muted',labels.prototype);
  const stagePicker=make('select');stagePicker.dataset.arcStage='';
  const stageLabel=make('label','cad-field');stageLabel.append(make('span','',labels.stages),stagePicker);
  const figure=make('figure','cad-sofa-figure');
  const image=make('img');image.style.width='100%';image.style.maxHeight='55dvh';image.style.objectFit='contain';
  const caption=make('figcaption','cad-muted');
  figure.append(image,caption);
  const links=make('div','cad-tools');
  const operations=make('section');operations.lang='ar';operations.dir='rtl';
  const routeList=make('details','cad-seating-stock');
  routeList.append(make('summary','','مسار التصنيع الكامل · 16 عملية'));
  for(const operation of route.operations){
    const item=make('details','cad-seating-stock');
    item.append(make('summary','',operation.operation_id+' · '+operation.title_ar));
    for(const [heading,checks] of [['قبل التنفيذ',operation.input_checks],['بعد التنفيذ',operation.output_checks]]){
      const list=make('ul');
      for(const check of checks)list.append(make('li','',check.description_ar));
      item.append(make('h5','',heading),list);
    }
    item.append(make('p','cad-muted',operation.prototype_note_ar));
    routeList.append(item);
  }
  operations.append(routeList);
  const order=Object.keys(stageAssets);
  for(const [index,id] of order.entries()){
    const stage=model.stages.find(stage=>stage.id===id);
    if(!stage)throw Error('Incomplete ARC-01 stages');
    const label=language==='ar'?stage.title_ar:(stageNames[language]||stageNames.en)[index];
    const option=make('option','',label);option.value=id;stagePicker.append(option);
  }
  function selectStage(){
    const [preview,indices]=stageAssets[stagePicker.value];
    const label=stagePicker.selectedOptions[0].textContent;
    image.alt=label;
    image.src=new URL('renders/'+preview,base).href;
    caption.textContent=label;
    links.replaceChildren(...indices.map(index=>download(files[index])),download('renders/'+preview,labels.image));
  }
  stagePicker.onchange=selectStage;
  selectStage();
  const primaryFiles=make('div','cad-tools');
  primaryFiles.append(download('MUATAZ-ARC-01-complete-package.zip',labels.package),download(files[13],labels.guide));
  dialog.append(header,dimensions,status,stageLabel,figure,links,primaryFiles,operations);
  dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});
  host.append(dialog);dialog.showModal();
}
