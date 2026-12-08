const translations={
  en:['Choose a wardrobe shape','Straight wardrobe','Fits along one wall.','Corner wardrobe','Connects two runs at a right angle.','Cancel','Start designing','Close','Switching to straight removes the return wing and keeps the main wardrobe.'],
  ar:['اختر شكل الخزانة','خزانة مستقيمة','تمتد على حائط واحد.','خزانة زاوية','جناحان يلتقيان بزاوية قائمة.','إلغاء','ابدأ التصميم','إغلاق','عند اختيار الخزانة المستقيمة يُحذف الجناح الجانبي وتبقى الخزانة الرئيسية.'],
  tr:['Dolap şeklini seçin','Düz dolap','Tek bir duvar boyunca uzanır.','Köşe dolap','İki kol dik açıyla birleşir.','İptal','Tasarıma başla','Kapat','Düz dolabı seçmek yan kolu kaldırır ve ana dolabı korur.'],
  fr:['Choisir la forme de l’armoire','Armoire droite','Le long d’un seul mur.','Armoire d’angle','Deux côtés se rejoignent à angle droit.','Annuler','Commencer','Fermer','Passer au modèle droit supprime le retour et conserve l’armoire principale.'],
  ru:['Выберите форму шкафа','Прямой шкаф','Вдоль одной стены.','Угловой шкаф','Две секции образуют прямой угол.','Отмена','Начать проект','Закрыть','При переходе к прямой форме боковая секция будет удалена, а основная сохранится.']
};

const guidance={
  en:'Choose how your wardrobe will fit against the walls of your room.',
  ar:'حدّد كيف ستمتد الخزانة على جدران غرفتك.',
  tr:'Dolabın odanızın duvarlarına nasıl yerleşeceğini seçin.',
  fr:'Choisissez comment disposer votre armoire le long des murs.',
  ru:'Выберите, как шкаф расположится вдоль стен комнаты.'
};
const productImages={
  straight:new URL('../../assets/cad-home/wardrobe-cutout.webp',import.meta.url).href,
  corner:new URL('../../assets/cad-home/wardrobe-corner-cutout.webp',import.meta.url).href
};

let sequence=0;
export function mountWardrobeTypePicker(root,{lang='en',onChoose}){
  const doc=root.ownerDocument,t=translations[lang]||translations.en;
  const id='cad-wardrobe-type-'+(++sequence),options=new Map();
  const element=(tag,cls,text)=>{
    const node=doc.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  };
  const dialog=element('dialog','cad-wardrobe-type-dialog');
  dialog.dataset.wardrobeTypePicker='';dialog.setAttribute('aria-labelledby',id);
  const header=element('header'),heading=element('h3','',t[0]);
  heading.id=id;
  const intro=element('div','cad-wardrobe-type-intro'),subtitle=element('p','',guidance[lang]||guidance.en);
  subtitle.id=id+'-context';dialog.setAttribute('aria-describedby',subtitle.id);
  intro.append(heading,subtitle);
  const close=element('button','cad-button cad-wardrobe-type-close','×');
  close.type='button';close.dataset.wardrobeTypeClose='';close.setAttribute('aria-label',t[7]);
  header.append(intro,close);
  const cards=element('div','cad-wardrobe-type-cards');
  cards.setAttribute('role','radiogroup');cards.setAttribute('aria-labelledby',id);
  const warning=element('p','cad-wardrobe-type-note',t[8]);warning.hidden=true;
  warning.setAttribute('role','status');
  let current='straight',trigger=null;
  function sync(){
    for(const [key,{radio,label}] of options)label.dataset.selected=String(radio.checked);
    warning.hidden=current!=='corner'||!options.get('straight').radio.checked;
  }
  for(const [key,name,description] of [['straight',t[1],t[2]],['corner',t[3],t[4]]]){
    const label=element('label','cad-wardrobe-type-card'),radio=element('input');
    radio.type='radio';radio.name=id;radio.value=key;radio.dataset.wardrobeTypeOption=key;
    const title=element('strong','',name),detail=element('span','',description);
    title.id=id+'-'+key;detail.id=title.id+'-detail';
    radio.setAttribute('aria-labelledby',title.id);radio.setAttribute('aria-describedby',detail.id);
    const stage=element('div','cad-wardrobe-type-image'),image=element('img');
    image.alt='';image.width=560;image.height=376;image.decoding='async';image.loading='lazy';
    stage.append(image);stage.append(radio);
    label.append(stage,title,detail);
    radio.addEventListener('change',sync);cards.append(label);
    options.set(key,{radio,label,image});
  }
  const footer=element('footer'),cancel=element('button','cad-button',t[5]),start=element('button','cad-button cad-primary',t[6]);
  cancel.type=start.type='button';cancel.dataset.wardrobeTypeCancel='';start.dataset.wardrobeTypeConfirm='';
  footer.append(cancel,start);dialog.append(header,cards,warning,footer);root.append(dialog);
  function dismiss(){dialog.close();}
  close.onclick=cancel.onclick=dismiss;
  start.onclick=()=>{
    const chosen=options.get('corner').radio.checked?'corner':'straight';
    dismiss();onChoose(chosen);
  };
  dialog.addEventListener('close',()=>{if(!dialog.open&&trigger?.isConnected)trigger.focus({preventScroll:true});});
  return {
    open(type,opener=doc.activeElement){
      if(dialog.open)return;
      current=type==='corner'?'corner':'straight';trigger=opener;
      for(const [key,{image}] of options){
        if(!image.hasAttribute('src'))image.src=productImages[key];
      }
      const radio=options.get(current).radio;radio.checked=true;sync();
      dialog.showModal();radio.focus({preventScroll:true});
    },
    destroy(){if(dialog.open)dismiss();dialog.remove();trigger=null;}
  };
}
