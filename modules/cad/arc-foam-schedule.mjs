const words=[
 ['طبقات الإسفنج · من الأسفل إلى الأعلى','Foam layers · bottom to top','Sünger katları · alttan üste','Couches de mousse · de bas en haut','Слои пены · снизу вверх'],
 ['نوع الإسفنج','Foam type','Sünger türü','Type de mousse','Тип пены'],
 ['السماكة (مم)','Thickness (mm)','Kalınlık (mm)','Épaisseur (mm)','Толщина (мм)'],
 ['إضافة طبقة','Add layer','Katman ekle','Ajouter une couche','Добавить слой'],
 ['مجموع السماكات','Total thickness','Toplam kalınlık','Épaisseur totale','Общая толщина'],
 ['إلى أسفل الترتيب','Move toward base','Tabana yaklaştır','Vers la base','Ближе к основанию'],
 ['إلى أعلى الترتيب','Move toward top','Üste yaklaştır','Vers le haut','Ближе к верху'],
 ['حذف الطبقة','Remove layer','Katmanı kaldır','Supprimer la couche','Удалить слой'],
 ['وصفة للورشة، تُحفظ مع القطعة في المشروع.','Workshop specification saved with this project part.','Atölye reçetesi bu proje parçasıyla kaydedilir.','Fiche atelier enregistrée avec cette pièce du projet.','Спецификация мастерской сохраняется вместе с деталью проекта.']
];
export function validateFoamRecipes(raw,parts){
  if(raw===undefined)return {};
  if(!raw||Object.getPrototypeOf(raw)!==Object.prototype)throw Error('Invalid foam specifications');
  const known=new Set(parts.filter(p=>p.group==='foam').map(p=>p.part_id)),recipes={};
  for(const [id,layers] of Object.entries(raw)){
    if(!known.has(id)||!Array.isArray(layers)||layers.length<1||layers.length>32)throw Error('Invalid foam layers');
    recipes[id]=layers.map(layer=>{
      if(!layer||typeof layer.material!=='string'||!layer.material.trim()||layer.material.length>96||
         !Number.isFinite(layer.mm)||layer.mm<=0||layer.mm>1000)throw Error('Invalid foam layer');
      return {material:layer.material.trim(),mm:layer.mm};
    });
  }
  return Object.keys(recipes).length?{foamRecipes:recipes}:{};
}
export function foamSchedule(language,make,picker,changed){
  const loc=Math.max(0,['ar','en','tr','fr','ru'].indexOf(language)),t=i=>words[i][loc];
  const panel=make('details','cad-arc-fields cad-arc-foam'),list=make('div'),add=make('button','cad-button',t(3)),total=make('output');
  panel.hidden=true;add.type='button';
  panel.append(make('summary','',t(0)),make('p','cad-muted',t(8)),list,add,total);
  let partId='',rows=[];
  const fmt=new Intl.NumberFormat(language,{maximumFractionDigits:2});
  function sync(){
    let sum=0;
    rows.forEach((r,i)=>{r.title.textContent=fmt.format(i+1);r.down.disabled=i===0;r.up.disabled=i===rows.length-1;sum+=r.thickness.valueAsNumber;});
    total.textContent=t(4)+' · '+(Number.isFinite(sum)?fmt.format(sum)+' mm':'—');add.disabled=rows.length>=32;
  }
  function append(layer){
    const box=make('fieldset','cad-arc-fields'),title=make('legend'),controls=make('div','cad-tools');
    function input(caption,type,value){
      const label=make('label','cad-field'),i=make('input');i.type=type;i.value=value;
      label.append(make('span','',caption),i);box.append(label);return i;
    }
    box.append(title);const material=input(t(1),'text',layer.material),thickness=input(t(2),'number',layer.mm);
    material.maxLength=96;thickness.min='.01';thickness.max='1000';thickness.step='any';
    picker(box,{language,materialInput:material,onChange:changed});
    function action(caption,glyph,fn){const b=make('button','cad-button',glyph);b.type='button';b.title=caption;b.setAttribute('aria-label',caption);b.onclick=fn;controls.append(b);return b;}
    function move(delta){const i=rows.indexOf(row),j=i+delta;
      if(j<0||j>=rows.length)return;
      const other=rows[j];if(delta<0)other.box.before(box);else other.box.after(box);
      [rows[i],rows[j]]=[rows[j],rows[i]];sync();changed();}
    const down=action(t(5),'↑',()=>move(-1)),up=action(t(6),'↓',()=>move(1));
    action(t(7),'×',()=>{rows.splice(rows.indexOf(row),1);box.remove();sync();changed();});
    const row={box,title,material,thickness,down,up};rows.push(row);box.append(controls);list.append(box);
  }
  add.onclick=()=>{if(rows.length>=32)return;append({material:'',mm:20});sync();changed();rows.at(-1).material.focus();};
  panel.addEventListener('input',e=>{e.stopPropagation();sync();changed();});
  return {panel,select(id,initial){
    if(id===partId)return;partId=id;rows=[];list.replaceChildren();panel.hidden=!id;
    for(const layer of initial||[])append(layer);sync();
  },read(previous){
    const result={...previous};if(partId){delete result[partId];if(rows.length)result[partId]=rows.map(r=>({material:r.material.value,mm:r.thickness.valueAsNumber}));}
    return result;
  }};
}
